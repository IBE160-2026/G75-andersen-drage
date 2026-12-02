// Story 1.9: IndexedDB records (AD-21) on fake-indexeddb. A fresh factory per test. Story 2.1: Round start.
// Story 2.2: Flashcard marks. Story 2.3: Quiz answers. Story 2.5: consecutive Rounds.
// Story 3.1: listNotes and the completing answer's lastPractisedAt. Story 3.2: listNotes entries.
// Story 3.5: readInterruptedRound and startRound's cache key check (F2a).
// Story 3.3: reopenStoredNote, saveGeneratedNote un-archives, and the Round's own Quiz Question copy.
// Story 3.7: migration on read, the per-Note reset, the memory fallback (no IndexedDB, quota) and last write wins.
// Epic-3 retro item 17: one reset rule for every path (newer records skipped, missing current set reset).
// Story 4.5: exportNote and importNote (replace in one transaction, abort keeps the old records, memory fallback).
// Epic-4 retro item 23: import un-archives (D-41), refuses a foreign roundId, readRoundStatus, setArchived's record,
// and V2: non-default user fields (importanceLevel, lastPractisedAt, an active panic Round) survive each path.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildExport } from "../core/exportFile";
import { cacheKey } from "../core/ids";
import { noteHash } from "../core/noteHash";
import { composeRound, type RoundComposition } from "../core/round";
import { verifyStudySet } from "../core/verifyStudySet";
import { MIGRATIONS } from "./migrate";
import type { Note, VerifiedStudySet } from "../core/types";
import {
  __resetStorageForTests,
  DB_NAME,
  DB_VERSION,
  exportNote,
  importNote,
  listNotes,
  NoteRecordSchema,
  openDb,
  parseImportFile,
  readConceptProgress,
  readInterruptedRound,
  readNote,
  readRound,
  readRoundStatus,
  readStudySet,
  isStorageUnavailable,
  deleteNote,
  setArchived,
  setImportanceLevel,
  resetNoteIfInvalid,
  subscribeStorage,
  recordFlashcardMark,
  recordQuizAnswer,
  reopenStoredNote,
  saveGeneratedNote,
  startRound,
  STORES,
  type ConceptProgressRecord,
  type FlashcardMark,
  type NoteExport,
  type QuizAnswerInput,
  type RoundRecord,
} from "./db";

const HASH = "a".repeat(64);

const SET: VerifiedStudySet = {
  concepts: [
    {
      id: "k-scrum",
      name: "Scrum",
      centralityRank: 1,
      covered: true,
      flashcards: [{ id: "k-scrum.fc1", front: "Hva er Scrum?", back: "Et rammeverk.", passageId: "p1", quote: "Scrum er et rammeverk for team." }],
      quizQuestions: [
        {
          id: "k-scrum.qq1",
          question: "Hva er Scrum?",
          options: ["Et rammeverk", "Et språk", "En database", "Et verktøy"],
          correctIndex: 0,
          passageId: "p1",
          quote: "Scrum er et rammeverk for team.",
        },
      ],
    },
  ],
  summaryPoints: [{ id: "sp1", text: "Scrum er et rammeverk.", passageId: "p1", quote: "Scrum er et rammeverk for team." }],
  model: "anthropic/claude-haiku-5.5",
  promptVersion: "2",
  language: "nb",
  cacheKey: `${HASH}:2:anthropic/claude-haiku-5.5`,
};

const NOTE: Note = {
  noteHash: HASH,
  title: "Scrum",
  sourceType: "md",
  wordCount: 6,
  passages: [{ id: "p1", text: "Scrum er et rammeverk for team." }],
  normalizationVersion: 1,
  currentCacheKey: SET.cacheKey,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt: null,
};

async function counts() {
  const db = await openDb();
  try {
    return { notes: await db.count("notes"), studySets: await db.count("studySets") };
  } finally {
    db.close();
  }
}

const savedIndexedDb = globalThis.indexedDB;
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
afterEach(() => {
  globalThis.indexedDB = savedIndexedDb;
  __resetStorageForTests();
});

describe("schema", () => {
  it("creates the four AD-21 stores, each with a noteHash index", async () => {
    const db = await openDb();
    expect(db.name).toBe(DB_NAME);
    expect(db.version).toBe(DB_VERSION);
    expect([...db.objectStoreNames].sort()).toEqual([...STORES].sort());
    const tx = db.transaction([...STORES], "readonly");
    for (const name of STORES) expect([...tx.objectStore(name).indexNames], name).toEqual(["noteHash"]);
    expect(tx.objectStore("notes").keyPath).toBe("noteHash");
    expect(tx.objectStore("studySets").keyPath).toBe("cacheKey");
    expect(tx.objectStore("conceptProgress").keyPath).toEqual(["noteHash", "keyConceptId"]);
    expect(tx.objectStore("rounds").keyPath).toBe("roundId");
    db.close();
  });
});

describe("saveGeneratedNote", () => {
  it("round trip: both records carry schemaVersion 1 and read back validated", async () => {
    expect(await saveGeneratedNote(NOTE, SET)).toEqual({ ok: true, value: undefined });
    expect(await readNote(HASH)).toEqual({ ok: true, value: { ...NOTE, schemaVersion: 1 } });
    expect(await readStudySet(SET.cacheKey)).toEqual({ ok: true, value: { ...SET, schemaVersion: 1, noteHash: HASH } });
  });

  it("the same Note again: the Note is merged (stored title kept) and the set replaced", async () => {
    await saveGeneratedNote(NOTE, SET);
    const next = { ...SET, language: "en" };
    expect((await saveGeneratedNote({ ...NOTE, wordCount: 7, title: "Ny tittel" }, next)).ok).toBe(true);
    expect(await counts()).toEqual({ notes: 1, studySets: 1 });
    const note = await readNote(HASH);
    expect(note.ok && note.value.wordCount).toBe(7);
    expect(note.ok && note.value.title).toBe("Scrum");
    const set = await readStudySet(SET.cacheKey);
    expect(set.ok && set.value.language).toBe("en");
  });

  it("a pasted Note (Story 3.4): saved and read back validated with sourceType paste", async () => {
    const pasted: Note = { ...NOTE, title: "Kapittel 3. Normalformer", sourceType: "paste" };
    expect((await saveGeneratedNote(pasted, SET)).ok).toBe(true);
    expect(await readNote(HASH)).toEqual({ ok: true, value: { ...pasted, schemaVersion: 1 } });
    expect(NoteRecordSchema.safeParse({ ...pasted, schemaVersion: 1 }).success).toBe(true);
    expect(NoteRecordSchema.safeParse({ ...pasted, sourceType: "html", schemaVersion: 1 }).success).toBe(false);
  });

  it("a rejected write aborts the transaction: both stores stay empty", async () => {
    // No key at the studySets keyPath: the second put fails after the Note's put was queued.
    const broken = { ...SET, cacheKey: undefined } as unknown as VerifiedStudySet;
    expect(await saveGeneratedNote(NOTE, broken)).toEqual({ ok: false, code: "err.generation" });
    expect(await counts()).toEqual({ notes: 0, studySets: 0 });
  });

  it("a value that cannot be cloned aborts the transaction too", async () => {
    const broken = { ...SET, extra: () => 1 } as unknown as VerifiedStudySet;
    expect((await saveGeneratedNote(NOTE, broken)).ok).toBe(false);
    expect(await counts()).toEqual({ notes: 0, studySets: 0 });
  });

  it("without IndexedDB (Story 3.7): falls back to memory, so the save and the read still work", async () => {
    // The browser may have no indexedDB (blocked storage, some private modes).
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect(isStorageUnavailable()).toBe(false);
    expect(await saveGeneratedNote(NOTE, SET)).toEqual({ ok: true, value: undefined });
    expect(await readNote(HASH)).toEqual({ ok: true, value: { ...NOTE, schemaVersion: 1 } });
    expect(isStorageUnavailable()).toBe(true);
  });
});

describe("reads", () => {
  it("a missing Note is not ok", async () => {
    expect(await readNote(HASH)).toEqual({ ok: false, code: "err.generation" });
  });

  it("an invalid record is not ok", async () => {
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1, importanceLevel: "high" } as never);
    await db.put("studySets", { ...SET, schemaVersion: 2, noteHash: HASH } as never);
    db.close();
    expect((await readNote(HASH)).ok).toBe(false);
    expect((await readStudySet(SET.cacheKey)).ok).toBe(false);
  });

  it("unknown fields are kept", async () => {
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1, later: true } as never);
    db.close();
    const note = await readNote(HASH);
    expect(note.ok && (note.value as Record<string, unknown>).later).toBe(true);
  });
});

// ---- Story 2.1: conceptProgress and rounds ----

const DEMO_HASH = `demo:${HASH}`;
const T1 = "2026-11-25T10:00:00.000Z";
const T2 = "2026-11-25T11:00:00.000Z";

/** Three covered concepts (k-a with two Quiz Questions, k-c with none) and one not covered. */
const CONCEPTS = [
  { id: "k-a", rank: 1, quiz: 2 },
  { id: "k-b", rank: 2, quiz: 1 },
  { id: "k-c", rank: 3, quiz: 0 },
].map(({ id, rank, quiz }) => ({
  id,
  name: id,
  centralityRank: rank,
  covered: true,
  flashcards: [{ id: `${id}.fc1`, front: "F", back: "B", passageId: "p1", quote: "q" }],
  quizQuestions: Array.from({ length: quiz }, (_, i) => ({
    id: `${id}.qq${i + 1}`,
    question: "Q",
    options: ["A", "B", "C", "D"],
    correctIndex: 0,
    passageId: "p1",
    quote: "q",
  })),
}));
const ALL_CONCEPTS = [...CONCEPTS, { id: "k-x", name: "x", centralityRank: 4, covered: false, flashcards: [], quizQuestions: [] }];

/** Story 3.5 (F2a): `startRound` needs the Note on the Round's cache key; stores one when none is stored. */
async function ensureNote(noteHash: string) {
  const db = await openDb();
  try {
    if (!(await db.get("notes", noteHash))) {
      await db.put("notes", { ...NOTE, noteHash, currentCacheKey: `${noteHash}:2:m`, schemaVersion: 1 });
    }
  } finally {
    db.close();
  }
}

async function compose(roundId: string, now: string, noteHash = DEMO_HASH): Promise<RoundComposition> {
  await ensureNote(noteHash);
  const progress = await readConceptProgress(noteHash);
  if (!progress.ok) throw new Error("read failed");
  return composeRound({
    roundId,
    noteHash,
    cacheKey: `${noteHash}:2:m`,
    now,
    random: () => 0.3,
    concepts: ALL_CONCEPTS,
    progress: progress.value,
  })!;
}

async function all() {
  const db = await openDb();
  try {
    return { progress: await db.getAll("conceptProgress"), rounds: await db.getAll("rounds") };
  } finally {
    db.close();
  }
}

describe("startRound", () => {
  it("creates a new row per eligible concept, stamps the included ones, stores the Round as number 1", async () => {
    const composition = await compose("r-1", T1);
    const saved = await startRound(composition);
    expect(saved.ok).toBe(true);
    const { progress, rounds } = await all();
    const byId = Object.fromEntries(progress.map((p) => [p.keyConceptId, p]));
    expect(Object.keys(byId).sort()).toEqual(["k-a", "k-b", "k-c"]);
    expect(byId["k-a"]).toEqual({
      schemaVersion: 1,
      noteHash: DEMO_HASH,
      keyConceptId: "k-a",
      state: "new",
      lastShownAt: T1,
      lastUsedQuizQuestionId: "k-a.qq1",
    });
    expect(byId["k-c"]).toMatchObject({ lastShownAt: T1, lastUsedQuizQuestionId: null });
    expect(rounds).toHaveLength(1);
    expect(rounds[0]).toEqual({ ...composition.round, number: 1, schemaVersion: 1 });
    expect(rounds[0]).toMatchObject({ noteHash: DEMO_HASH, cacheKey: `${DEMO_HASH}:2:m`, status: "active", answers: [], completedAt: null });
    expect(saved.ok && saved.value).toEqual(rounds[0]);
    const read = await readRound("r-1");
    expect(read.ok && read.value).toEqual(rounds[0]);
  });

  it("not covered: no progress row", async () => {
    await startRound(await compose("r-1", T1));
    const progress = await readConceptProgress(DEMO_HASH);
    expect(progress.ok && progress.value.map((p) => p.keyConceptId)).not.toContain("k-x");
  });

  it("a second Round: number 2, the first becomes abandoned, the Quiz Question rotates, states are kept", async () => {
    await startRound(await compose("r-1", T1));
    const db = await openDb();
    const row = (await db.get("conceptProgress", [DEMO_HASH, "k-b"])) as ConceptProgressRecord;
    await db.put("conceptProgress", { ...row, state: "known" });
    db.close();

    const second = await startRound(await compose("r-2", T2));
    expect(second.ok && second.value.number).toBe(2);
    const first = await readRound("r-1");
    expect(first.ok && first.value.status).toBe("abandoned");
    const progress = await readConceptProgress(DEMO_HASH);
    const byId = Object.fromEntries((progress.ok ? progress.value : []).map((p) => [p.keyConceptId, p]));
    expect(byId["k-a"]).toMatchObject({ lastShownAt: T2, lastUsedQuizQuestionId: "k-a.qq2" });
    expect(byId["k-b"].state).toBe("known");
  });

  it("counts and abandons only the same Note's Rounds (live and demo: keys are separate)", async () => {
    await startRound(await compose("live-1", T1, HASH));
    const demo = await startRound(await compose("demo-1", T1));
    expect(demo.ok && demo.value.number).toBe(1);
    const live = await readRound("live-1");
    expect(live.ok && live.value.status).toBe("active");
  });

  it("a stored concept left out of the Round keeps its row untouched", async () => {
    const untouched: ConceptProgressRecord = {
      schemaVersion: 1,
      noteHash: DEMO_HASH,
      keyConceptId: "k-a",
      state: "known",
      lastShownAt: T2,
      lastUsedQuizQuestionId: "k-a.qq2",
    };
    const db = await openDb();
    await db.put("conceptProgress", untouched);
    // k-b is known and shown longer ago, so it is the one known concept added to k-c (new); k-a is left out.
    await db.put("conceptProgress", { ...untouched, keyConceptId: "k-b", lastShownAt: "2026-11-24T10:00:00.000Z", lastUsedQuizQuestionId: null });
    db.close();
    const composition = await compose("r-1", T1);
    expect(composition.round.conceptIds).toEqual(["k-c", "k-b"]);
    await startRound(composition);
    const after = await openDb();
    expect(await after.get("conceptProgress", [DEMO_HASH, "k-a"])).toEqual(untouched);
    after.close();
  });

  it("write fails: the transaction aborts and nothing is stored", async () => {
    const composition = await compose("r-1", T1);
    // No key at the rounds keyPath: the last put fails after the progress puts were queued.
    const broken = { ...composition, round: { ...composition.round, roundId: undefined as unknown as string } };
    expect(await startRound(broken)).toEqual({ ok: false, code: "err.generation" });
    expect(await all()).toEqual({ progress: [], rounds: [] });
  });

  it("write fails on a value that cannot be cloned: nothing changes, the earlier Round stays active", async () => {
    await startRound(await compose("r-1", T1));
    const before = await all();
    const composition = await compose("r-2", T2);
    const broken = { ...composition, round: { ...composition.round, extra: () => 1 } } as unknown as RoundComposition;
    expect((await startRound(broken)).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("without IndexedDB (Story 3.7): memory fallback, no throw", async () => {
    const composition = await compose("r-1", T1);
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    // Story 3.7: an empty memory database, so the Note is missing and the start fails as usual.
    expect(await startRound(composition)).toEqual({ ok: false, code: "err.generation" });
    expect(await readRound("r-1")).toEqual({ ok: false, code: "err.generation" });
    expect(await readConceptProgress(DEMO_HASH)).toEqual({ ok: true, value: [] });
    expect(isStorageUnavailable()).toBe(true);
  });
});

describe("startRound cache key check (Story 3.5, F2a)", () => {
  async function putNote(currentCacheKey: string) {
    const db = await openDb();
    await db.put("notes", { ...NOTE, noteHash: DEMO_HASH, currentCacheKey, schemaVersion: 1 });
    db.close();
  }

  it("match: the Round is stored", async () => {
    const composition = await compose("r-1", T1);
    expect((await startRound(composition)).ok).toBe(true);
  });

  it("mismatch (another tab replaced the set): nothing is written, the earlier Round stays active", async () => {
    await startRound(await compose("r-1", T1));
    const before = await all();
    const composition = await compose("r-2", T2);
    await putNote(`${DEMO_HASH}:3:m`);
    expect(await startRound(composition)).toEqual({ ok: false, code: "err.generation" });
    expect(await all()).toEqual(before);
  });

  it("a missing or invalid Note: nothing is written", async () => {
    const composition = await compose("r-1", T1);
    const db = await openDb();
    await db.delete("notes", DEMO_HASH);
    db.close();
    expect((await startRound(composition)).ok).toBe(false);
    const bad = await openDb();
    await bad.put("notes", { ...NOTE, noteHash: DEMO_HASH, currentCacheKey: composition.round.cacheKey, schemaVersion: 1, importanceLevel: "high" } as never);
    bad.close();
    expect((await startRound(composition)).ok).toBe(false);
    expect(await all()).toEqual({ progress: [], rounds: [] });
  });
});

describe("readInterruptedRound (Story 3.5)", () => {
  const T0 = "2026-11-25T09:00:00.000Z";
  const T3 = "2026-11-25T12:00:00.000Z";
  function roundRow(
    roundId: string,
    { status = "active", answers = 1, startedAt = T1, noteHash = DEMO_HASH }: { status?: string; answers?: number; startedAt?: string; noteHash?: string } = {},
  ) {
    return {
      schemaVersion: 1 as const,
      roundId,
      noteHash,
      cacheKey: `${noteHash}:2:m`,
      number: 1,
      review: false,
      conceptIds: ["k-a"],
      itemIds: ["k-a.fc1", "k-a.qq1"],
      optionOrder: { "k-a.qq1": [0, 1, 2, 3] },
      answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: startedAt }].slice(0, answers),
      status,
      startedAt,
      completedAt: status === "complete" ? startedAt : null,
    };
  }
  async function put(...rows: object[]) {
    const db = await openDb();
    for (const row of rows) await db.put("rounds", row as never);
    db.close();
  }

  it("none stored: null", async () => {
    expect(await readInterruptedRound(DEMO_HASH)).toEqual({ ok: true, value: null });
  });

  it("an active Round with 0 answers is not interrupted", async () => {
    await put(roundRow("r-1", { answers: 0 }));
    expect(await readInterruptedRound(DEMO_HASH)).toEqual({ ok: true, value: null });
  });

  it("complete and abandoned Rounds are ignored, and another Note's Round too", async () => {
    await put(roundRow("r-1", { status: "complete" }), roundRow("r-2", { status: "abandoned" }), roundRow("r-3", { noteHash: HASH }));
    expect(await readInterruptedRound(DEMO_HASH)).toEqual({ ok: true, value: null });
  });

  it("an active Round with an answer is returned; with several, the newest startedAt wins", async () => {
    await put(roundRow("r-old", { startedAt: T0 }), roundRow("r-new", { startedAt: T3 }), roundRow("r-mid", { startedAt: T2 }));
    const read = await readInterruptedRound(DEMO_HASH);
    expect(read.ok && read.value?.roundId).toBe("r-new");
    expect(read.ok && read.value).toEqual(roundRow("r-new", { startedAt: T3 }));
  });

  it("an invalid row is skipped", async () => {
    await put({ ...roundRow("r-bad", { startedAt: T3 }), number: "x" }, roundRow("r-ok"));
    const read = await readInterruptedRound(DEMO_HASH);
    expect(read.ok && read.value?.roundId).toBe("r-ok");
  });

  it("without IndexedDB (Story 3.7): memory fallback, no throw", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect(await readInterruptedRound(DEMO_HASH)).toEqual({ ok: true, value: null });
    expect(isStorageUnavailable()).toBe(true);
  });
});

describe("readRound / readConceptProgress", () => {
  it("an unknown roundId is not ok", async () => {
    expect(await readRound("nope")).toEqual({ ok: false, code: "err.generation" });
  });

  it("readRoundStatus (retro-4 item 23 F3): missing, a valid Round's status, an invalid row not ok", async () => {
    expect(await readRoundStatus("nope")).toEqual({ ok: true, value: "missing" });
    await startRound(await compose("r-1", T1));
    expect(await readRoundStatus("r-1")).toEqual({ ok: true, value: "active" });
    const db = await openDb();
    await db.put("rounds", { roundId: "r-bad", noteHash: DEMO_HASH, schemaVersion: 1, status: "paused" } as never);
    db.close();
    expect(await readRoundStatus("r-bad")).toEqual({ ok: false, code: "err.generation" });
  });

  it("timestamps must be ISO 8601 UTC: a row or Round with another format is invalid", async () => {
    await startRound(await compose("r-1", T1));
    const db = await openDb();
    const round = await db.get("rounds", "r-1");
    await db.put("rounds", { ...round!, startedAt: "25.11.2026 10:00" });
    const row = (await db.get("conceptProgress", [DEMO_HASH, "k-a"]))!;
    await db.put("conceptProgress", { ...row, lastShownAt: "2026-11-25T10:00:00+01:00" });
    db.close();
    expect((await readRound("r-1")).ok).toBe(false);
    const progress = await readConceptProgress(DEMO_HASH);
    expect(progress.ok && progress.value.map((p) => p.keyConceptId)).not.toContain("k-a");
  });

  it("an invalid Round is not ok; an invalid progress row is left out", async () => {
    const db = await openDb();
    await db.put("rounds", { roundId: "r-bad", noteHash: DEMO_HASH, schemaVersion: 1, status: "paused" } as never);
    await db.put("conceptProgress", { noteHash: DEMO_HASH, keyConceptId: "k-a", schemaVersion: 1, state: "great" } as never);
    await db.put("conceptProgress", {
      noteHash: DEMO_HASH,
      keyConceptId: "k-b",
      schemaVersion: 1,
      state: "shaky",
      lastShownAt: null,
      lastUsedQuizQuestionId: null,
    });
    db.close();
    expect((await readRound("r-bad")).ok).toBe(false);
    const progress = await readConceptProgress(DEMO_HASH);
    expect(progress.ok && progress.value.map((p) => p.keyConceptId)).toEqual(["k-b"]);
  });

  it("an invalid row is replaced by a new one when its concept is eligible", async () => {
    const db = await openDb();
    await db.put("conceptProgress", { noteHash: DEMO_HASH, keyConceptId: "k-c", schemaVersion: 1, state: "great" } as never);
    db.close();
    await startRound(await compose("r-1", T1));
    const progress = await readConceptProgress(DEMO_HASH);
    const c = progress.ok ? progress.value.find((p) => p.keyConceptId === "k-c") : undefined;
    expect(c).toEqual({
      schemaVersion: 1,
      noteHash: DEMO_HASH,
      keyConceptId: "k-c",
      state: "new",
      lastShownAt: T1,
      lastUsedQuizQuestionId: null,
    });
  });
});

// ---- AD-21 › "Replacing a Study Set": saveGeneratedNote on a stored Note ----

describe("saveGeneratedNote on a stored Note (AD-21)", () => {
  const KEY_A = `${HASH}:2:model-a`;
  const KEY_B = `${HASH}:2:model-b`;
  const DEMO_KEY_A = `demo:${KEY_A}`;

  function setWith(cacheKey: string, ids: string[]): VerifiedStudySet {
    return { ...SET, cacheKey, concepts: ids.map((id, i) => ({ ...SET.concepts[0], id, name: id, centralityRank: i + 1 })) };
  }

  const STORED: Note = {
    ...NOTE,
    title: "A",
    currentCacheKey: KEY_A,
    archived: true,
    importanceLevel: 3,
    lastPractisedAt: T1,
  };

  function progressRow(noteHash: string, keyConceptId: string): ConceptProgressRecord {
    return { schemaVersion: 1, noteHash, keyConceptId, state: "shaky", lastShownAt: T1, lastUsedQuizQuestionId: `${keyConceptId}.qq1` };
  }

  function roundRow(roundId: string, noteHash: string, cacheKey: string, status: "active" | "complete" | "abandoned" = "active") {
    return {
      schemaVersion: 1 as const,
      roundId,
      noteHash,
      cacheKey,
      number: 1,
      review: false,
      conceptIds: ["k-a"],
      itemIds: ["k-a.fc1", "k-a.qq1"],
      optionOrder: { "k-a.qq1": [0, 1, 2, 3] },
      answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T1 }],
      status,
      startedAt: T1,
      completedAt: null,
    };
  }

  /** A stored live Note on KEY_A with user fields, progress rows for k-a and k-x, an active Round, and its `demo:` twin. */
  async function seed() {
    expect((await saveGeneratedNote(STORED, setWith(KEY_A, ["k-a", "k-x"]))).ok).toBe(true);
    const demoNote = { ...STORED, noteHash: DEMO_HASH, currentCacheKey: DEMO_KEY_A };
    expect((await saveGeneratedNote(demoNote, setWith(DEMO_KEY_A, ["k-a", "k-x"]))).ok).toBe(true);
    const db = await openDb();
    for (const h of [HASH, DEMO_HASH]) {
      await db.put("conceptProgress", progressRow(h, "k-a"));
      await db.put("conceptProgress", progressRow(h, "k-x"));
    }
    await db.put("rounds", roundRow("live-old", HASH, KEY_A));
    await db.put("rounds", roundRow("demo-old", DEMO_HASH, DEMO_KEY_A));
    db.close();
  }

  async function snapshot() {
    const db = await openDb();
    try {
      return {
        notes: await db.getAll("notes"),
        studySets: await db.getAll("studySets"),
        progress: await db.getAll("conceptProgress"),
        rounds: await db.getAll("rounds"),
      };
    } finally {
      db.close();
    }
  }

  const NEW_FILE: Note = { ...NOTE, title: "Fra ny fil", wordCount: 9, sourceType: "pdf", currentCacheKey: KEY_B };

  it("first save: Note and set written as given", async () => {
    expect((await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a"]))).ok).toBe(true);
    expect(await readNote(HASH)).toEqual({ ok: true, value: { ...NEW_FILE, schemaVersion: 1 } });
    expect((await readStudySet(KEY_B)).ok).toBe(true);
  });

  it("same cache key: user fields and title kept, un-archived, set replaced, no set deleted, the active Round abandoned, the row pruned", async () => {
    await seed();
    const next = { ...setWith(KEY_A, ["k-a", "k-b"]), language: "en" };
    expect((await saveGeneratedNote({ ...NEW_FILE, currentCacheKey: KEY_A }, next)).ok).toBe(true);
    const note = await readNote(HASH);
    expect(note.ok && note.value).toMatchObject({ title: "A", archived: false, importanceLevel: 3, lastPractisedAt: T1, wordCount: 9 });
    const set = await readStudySet(KEY_A);
    expect(set.ok && set.value.language).toBe("en");
    expect((await snapshot()).studySets).toHaveLength(2);
    const live = await readRound("live-old");
    expect(live.ok && live.value).toEqual({ ...roundRow("live-old", HASH, KEY_A), status: "abandoned" });
    const progress = await readConceptProgress(HASH);
    expect(progress.ok && progress.value).toEqual([progressRow(HASH, "k-a")]);
  });

  it("new cache key: old set deleted, new set written, currentCacheKey updated", async () => {
    await seed();
    expect((await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).ok).toBe(true);
    expect((await readStudySet(KEY_A)).ok).toBe(false);
    expect((await readStudySet(KEY_B)).ok).toBe(true);
    const note = await readNote(HASH);
    expect(note.ok && note.value.currentCacheKey).toBe(KEY_B);
  });

  it("new cache key: an earlier orphaned set of the Note is deleted too; other Notes' sets stay", async () => {
    await seed();
    const KEY_C = `${HASH}:1:model-c`;
    const db = await openDb();
    await db.put("studySets", { ...setWith(KEY_C, ["k-a"]), schemaVersion: 1, noteHash: HASH });
    db.close();
    expect((await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).ok).toBe(true);
    const keys = (await snapshot()).studySets.map((s) => s.cacheKey).sort();
    expect(keys).toEqual([KEY_B, DEMO_KEY_A].sort());
  });

  it("user fields: importanceLevel, lastPractisedAt, title and sourceType kept; the new ones are ignored; archived becomes false (Story 3.3, item 19)", async () => {
    await seed();
    await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]));
    const note = await readNote(HASH);
    expect(note.ok && note.value).toEqual({
      ...NEW_FILE,
      schemaVersion: 1,
      title: "A",
      sourceType: "md",
      archived: false,
      importanceLevel: 3,
      lastPractisedAt: T1,
    });
  });

  it("replace file → paste (item 19): the stored file Note keeps title and sourceType together", async () => {
    await seed();
    const pasted: Note = { ...NOTE, title: "Første linje", sourceType: "paste", currentCacheKey: KEY_B };
    expect((await saveGeneratedNote(pasted, setWith(KEY_B, ["k-a"]))).ok).toBe(true);
    const note = await readNote(HASH);
    expect(note.ok && note.value).toMatchObject({ title: "A", sourceType: "md", currentCacheKey: KEY_B });
  });

  it("replace paste → file (item 19): the stored pasted Note keeps sourceType paste and its bare title", async () => {
    const stored: Note = { ...STORED, title: "Første linje", sourceType: "paste" };
    expect((await saveGeneratedNote(stored, setWith(KEY_A, ["k-a"]))).ok).toBe(true);
    const file: Note = { ...NOTE, title: "notat", sourceType: "txt", currentCacheKey: KEY_B };
    expect((await saveGeneratedNote(file, setWith(KEY_B, ["k-a"]))).ok).toBe(true);
    const note = await readNote(HASH);
    expect(note.ok && note.value).toMatchObject({ title: "Første linje", sourceType: "paste", currentCacheKey: KEY_B });
  });

  it("prune: the row for a vanished concept is deleted, the others unchanged, none created", async () => {
    await seed();
    await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]));
    const progress = await readConceptProgress(HASH);
    expect(progress.ok && progress.value).toEqual([progressRow(HASH, "k-a")]);
  });

  it("prune: an invalid row for a vanished concept is deleted; item 17: an invalid row for a kept concept is deleted too", async () => {
    await seed();
    const badKept = { schemaVersion: 1, noteHash: HASH, keyConceptId: "k-a", state: "great" };
    const badGone = { schemaVersion: 1, noteHash: HASH, keyConceptId: "k-x", state: "great" };
    const db = await openDb();
    await db.put("conceptProgress", badKept as never);
    await db.put("conceptProgress", badGone as never);
    db.close();
    expect((await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).ok).toBe(true);
    const after = await openDb();
    expect(await after.get("conceptProgress", [HASH, "k-a"])).toBeUndefined();
    expect(await after.get("conceptProgress", [HASH, "k-x"])).toBeUndefined();
    after.close();
  });

  it("active Round on the old cache key: abandoned, answers kept", async () => {
    await seed();
    await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]));
    const round = await readRound("live-old");
    expect(round.ok && round.value).toEqual({ ...roundRow("live-old", HASH, KEY_A), status: "abandoned" });
  });

  it("active Round on the new cache key (an earlier set on that key): abandoned too", async () => {
    await seed();
    const db = await openDb();
    await db.put("rounds", roundRow("live-new", HASH, KEY_B));
    db.close();
    await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]));
    const round = await readRound("live-new");
    expect(round.ok && round.value).toEqual({ ...roundRow("live-new", HASH, KEY_B), status: "abandoned" });
  });

  it("other Rounds: a complete and an abandoned Round of the Note, and the demo: twin's records stay untouched", async () => {
    await seed();
    const db = await openDb();
    await db.put("rounds", roundRow("live-new", HASH, KEY_B, "abandoned"));
    await db.put("rounds", roundRow("live-done", HASH, KEY_A, "complete"));
    db.close();
    const before = await snapshot();
    await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]));
    const after = await snapshot();
    const demoOnly = <T extends { noteHash: string }>(rows: T[]) => rows.filter((r) => r.noteHash === DEMO_HASH);
    expect(demoOnly(after.notes)).toEqual(demoOnly(before.notes));
    expect(demoOnly(after.studySets)).toEqual(demoOnly(before.studySets));
    expect(demoOnly(after.progress)).toEqual(demoOnly(before.progress));
    expect(demoOnly(after.rounds)).toEqual(demoOnly(before.rounds));
    for (const id of ["live-new", "live-done"]) {
      const round = await readRound(id);
      expect(round.ok && round.value).toEqual(before.rounds.find((r) => r.roundId === id));
    }
  });

  it("invalid stored Note: written fresh; Story 3.7: its old sets, progress rows and Rounds are dropped with it", async () => {
    await seed();
    const db = await openDb();
    const stored = await db.get("notes", HASH);
    await db.put("notes", { ...stored!, importanceLevel: "high" } as never);
    db.close();
    expect((await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).ok).toBe(true);
    expect(await readNote(HASH)).toEqual({ ok: true, value: { ...NEW_FILE, schemaVersion: 1 } });
    expect((await readStudySet(KEY_A)).ok).toBe(false);
    expect((await readStudySet(KEY_B)).ok).toBe(true);
    expect(await readConceptProgress(HASH)).toEqual({ ok: true, value: [] });
    expect((await readRound("live-old")).ok).toBe(false);
    // Nothing left for the next sweep to reset.
    const listed = await listNotes();
    expect(listed.ok && listed.value.reset).toEqual([]);
  });

  it("write fails: the transaction aborts; Note, set, rows and Rounds unchanged", async () => {
    await seed();
    const before = await snapshot();
    // The set's put is queued last, after the Note put, the deletes and the abandon; it cannot be cloned.
    const broken = { ...setWith(KEY_B, ["k-a", "k-b"]), extra: () => 1 } as unknown as VerifiedStudySet;
    expect(await saveGeneratedNote(NEW_FILE, broken)).toEqual({ ok: false, code: "err.generation" });
    expect(await snapshot()).toEqual(before);
  });

  it("item 17: an invalid Round row of the Note is deleted in the save", async () => {
    await seed();
    const bad = { ...roundRow("live-bad", HASH, KEY_A), startedAt: "i går" };
    const db = await openDb();
    await db.put("rounds", bad as never);
    db.close();
    expect((await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).ok).toBe(true);
    const after = await openDb();
    expect(await after.get("rounds", "live-bad")).toBeUndefined();
    after.close();
    const live = await readRound("live-old");
    expect(live.ok && live.value.status).toBe("abandoned");
  });

  it("an earlier request rejects asynchronously (the old-set delete): everything rolls back", async () => {
    await seed();
    const before = await snapshot();
    const original = IDBObjectStore.prototype.delete;
    // The old-set delete becomes an `add` of an existing key: that request fails later with ConstraintError,
    // after the Note put, the prune, the abandon and the set put have all been queued.
    const spy = vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(function (this: IDBObjectStore, key) {
      if (this.name === "studySets") return this.add({ cacheKey: key, noteHash: HASH }) as unknown as IDBRequest<undefined>;
      return original.call(this, key);
    });
    try {
      expect(await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).toEqual({ ok: false, code: "err.generation" });
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
    expect(await snapshot()).toEqual(before);
  });

  it("one call on a new cache key: every outcome at once, and readNote returns the merged Note", async () => {
    await seed();
    expect(await saveGeneratedNote(NEW_FILE, setWith(KEY_B, ["k-a", "k-b"]))).toEqual({ ok: true, value: undefined });
    const after = await snapshot();
    const live = <T extends { noteHash: string }>(rows: T[]) => rows.filter((r) => r.noteHash === HASH);
    expect(live(after.studySets).map((s) => s.cacheKey)).toEqual([KEY_B]);
    expect(live(after.progress)).toEqual([progressRow(HASH, "k-a")]);
    expect(live(after.rounds).map((r) => [r.roundId, r.status])).toEqual([["live-old", "abandoned"]]);
    expect(await readNote(HASH)).toEqual({
      ok: true,
      value: { ...NEW_FILE, schemaVersion: 1, title: "A", sourceType: "md", archived: false, importanceLevel: 3, lastPractisedAt: T1 },
    });
  });
});

describe("reopenStoredNote (Story 3.3)", () => {
  const KEY = SET.cacheKey;
  const DEMO_KEY = `demo:${KEY}`;

  async function store(note: Record<string, unknown>, set?: Record<string, unknown>) {
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1, ...note } as never);
    if (set) await db.put("studySets", { ...SET, schemaVersion: 1, noteHash: HASH, ...set } as never);
    db.close();
  }

  async function rawNote(noteKey: string) {
    const db = await openDb();
    try {
      return await db.get("notes", noteKey);
    } finally {
      db.close();
    }
  }

  it("hit: a valid Note at the given key with a valid set; nothing changes", async () => {
    await store({ lastPractisedAt: T1 }, {});
    const before = await rawNote(HASH);
    expect(await reopenStoredNote(HASH, KEY)).toEqual({ ok: true, value: true });
    expect(await rawNote(HASH)).toEqual(before);
  });

  it("wrong key (the status's prompt version changed): a miss, nothing written", async () => {
    await store({ archived: true }, {});
    expect(await reopenStoredNote(HASH, `${HASH}:3:anthropic/claude-haiku-5.5`)).toEqual({ ok: true, value: false });
    expect((await rawNote(HASH))?.archived).toBe(true);
  });

  it("invalid or missing set: a miss", async () => {
    await store({}, { language: 7 });
    expect(await reopenStoredNote(HASH, KEY)).toEqual({ ok: true, value: false });
    await store({ currentCacheKey: `${HASH}:2:other` });
    expect(await reopenStoredNote(HASH, `${HASH}:2:other`)).toEqual({ ok: true, value: false });
  });

  it("archived hit: stored with archived false, everything else kept, listed again", async () => {
    await store({ archived: true, importanceLevel: 3, lastPractisedAt: T1, later: "x" }, {});
    const hidden = await listNotes();
    expect(hidden.ok && [hidden.value.entries, hidden.value.archived.map((e) => e.note.noteHash), hidden.value.reset]).toEqual([[], [HASH], []]);
    expect(await reopenStoredNote(HASH, KEY)).toEqual({ ok: true, value: true });
    expect(await rawNote(HASH)).toEqual({ ...NOTE, schemaVersion: 1, archived: false, importanceLevel: 3, lastPractisedAt: T1, later: "x" });
    const list = await listNotes();
    expect(list.ok && list.value.entries.map((e) => e.note.noteHash)).toEqual([HASH]);
  });

  it("demo: a null key matches whatever key the stored Note has", async () => {
    await store({ noteHash: DEMO_HASH, currentCacheKey: `${DEMO_KEY}-fixture`, archived: true }, { cacheKey: `${DEMO_KEY}-fixture` });
    expect(await reopenStoredNote(DEMO_HASH, null)).toEqual({ ok: true, value: true });
    expect((await rawNote(DEMO_HASH))?.archived).toBe(false);
    expect(await reopenStoredNote(HASH, null)).toEqual({ ok: true, value: false });
  });

  it("invalid or missing Note: a miss, the invalid record left as is", async () => {
    expect(await reopenStoredNote(HASH, KEY)).toEqual({ ok: true, value: false });
    await store({ importanceLevel: "high", archived: true }, {});
    const before = await rawNote(HASH);
    expect(await reopenStoredNote(HASH, KEY)).toEqual({ ok: true, value: false });
    expect(await rawNote(HASH)).toEqual(before);
  });

  it("IndexedDB missing: a miss in the empty memory database (Story 3.7)", async () => {
    const saved = globalThis.indexedDB;
    // @ts-expect-error -- simulating a browser without IndexedDB
    delete globalThis.indexedDB;
    try {
      expect(await reopenStoredNote(HASH, KEY)).toEqual({ ok: true, value: false });
    } finally {
      globalThis.indexedDB = saved;
    }
  });
});

describe("Round Quiz Question copy (Story 3.3, F1)", () => {
  it("startRound stores the composed copy, and readRound validates it", async () => {
    const composition = await compose("r-copy", T1);
    expect(composition.round.quizQuestions?.length).toBeGreaterThan(0);
    expect((await startRound(composition)).ok).toBe(true);
    const round = await readRound("r-copy");
    expect(round.ok && round.value.quizQuestions).toEqual(composition.round.quizQuestions);
  });

  it("a Round without the copy (stored before 3.3) still reads; a malformed copy does not", async () => {
    const composition = await compose("r-old", T1);
    const { quizQuestions: _drop, ...old } = composition.round;
    void _drop;
    const db = await openDb();
    await db.put("rounds", { ...old, number: 1, schemaVersion: 1 });
    await db.put("rounds", { ...old, roundId: "r-bad", number: 2, schemaVersion: 1, quizQuestions: [{ id: 1 }] } as never);
    db.close();
    const round = await readRound("r-old");
    expect(round.ok && "quizQuestions" in round.value).toBe(false);
    expect((await readRound("r-bad")).ok).toBe(false);
  });
});

describe("recordFlashcardMark (Story 2.2)", () => {
  const T3 = "2026-11-25T12:00:00.000Z";
  const mark = (itemId: string, knew: boolean, state: FlashcardMark["state"] = knew ? "known" : "shaky"): FlashcardMark => ({
    roundId: "r-1",
    itemId,
    keyConceptId: itemId.split(".")[0],
    knew,
    state,
    answeredAt: T3,
  });
  const started = async () => {
    const saved = await startRound(await compose("r-1", T1));
    if (!saved.ok) throw new Error("start failed");
    return saved.value;
  };

  it("appends the answer and puts the concept's state in one go; the other progress fields stay", async () => {
    const round = await started();
    expect(round.itemIds[0]).toBe("k-a.fc1");
    const saved = await recordFlashcardMark(mark("k-a.fc1", true));
    expect(saved.ok).toBe(true);
    const { progress, rounds } = await all();
    const row = progress.find((p) => p.keyConceptId === "k-a");
    expect(row).toEqual({
      schemaVersion: 1,
      noteHash: DEMO_HASH,
      keyConceptId: "k-a",
      state: "known",
      lastShownAt: T1,
      lastUsedQuizQuestionId: "k-a.qq1",
    });
    expect(rounds[0]).toEqual({ ...round, answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T3 }] });
    expect(saved.ok && saved.value).toEqual({ round: rounds[0], progress: row });
  });

  it("'Kunne det ikke' stores shaky; each mark puts only its own concept's state", async () => {
    await started();
    expect((await recordFlashcardMark(mark("k-a.fc1", false))).ok).toBe(true);
    let progress = await readConceptProgress(DEMO_HASH);
    expect(progress.ok && progress.value.find((p) => p.keyConceptId === "k-a")?.state).toBe("shaky");
    expect((await recordFlashcardMark(mark("k-b.fc1", true))).ok).toBe(true);
    progress = await readConceptProgress(DEMO_HASH);
    const states = Object.fromEntries((progress.ok ? progress.value : []).map((p) => [p.keyConceptId, p.state]));
    expect(states).toEqual({ "k-a": "shaky", "k-b": "known", "k-c": "new" });
  });

  it("the same Item twice (double press): one answer, the second call resolves to the stored records", async () => {
    await started();
    const first = await recordFlashcardMark(mark("k-a.fc1", true));
    const second = await recordFlashcardMark(mark("k-a.fc1", false));
    expect(second).toEqual(first);
    const { rounds, progress } = await all();
    expect(rounds[0].answers).toHaveLength(1);
    expect(progress.find((p) => p.keyConceptId === "k-a")?.state).toBe("known");
  });

  it("rejects, writing nothing: an Item out of order, a concept that does not own the Item, an unknown Round", async () => {
    await started();
    const before = await all();
    expect(await recordFlashcardMark(mark("k-b.fc1", true))).toEqual({ ok: false, code: "err.generation" });
    expect((await recordFlashcardMark({ ...mark("k-a.fc1", true), keyConceptId: "k-b" })).ok).toBe(false);
    expect((await recordFlashcardMark({ ...mark("k-a.fc1", true), roundId: "nope" })).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("rejects a mark on a Round that is not active, also a repeat of its last answer", async () => {
    await started();
    await recordFlashcardMark(mark("k-a.fc1", true));
    await startRound(await compose("r-2", T2));
    const before = await all();
    expect((await recordFlashcardMark(mark("k-b.fc1", true))).ok).toBe(false);
    expect((await recordFlashcardMark(mark("k-a.fc1", true))).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("rejects a Quiz Question ID, and a repeat of an earlier (not the last) answer", async () => {
    const round = await started();
    let db = await openDb();
    await db.put("rounds", { ...round, itemIds: ["k-a.qq1", "k-a.fc1"] });
    db.close();
    expect((await recordFlashcardMark(mark("k-a.qq1", true))).ok).toBe(false);
    db = await openDb();
    await db.put("rounds", round);
    db.close();
    await recordFlashcardMark(mark("k-a.fc1", true));
    await recordFlashcardMark(mark("k-b.fc1", true));
    expect((await recordFlashcardMark(mark("k-a.fc1", false))).ok).toBe(false);
    const read = await readRound("r-1");
    expect(read.ok && read.value.answers).toHaveLength(2);
  });

  it("the mark that answers the last Item completes the Round in the same transaction", async () => {
    const round = await started();
    const onlyCards: RoundRecord = { ...round, itemIds: ["k-a.fc1", "k-b.fc1"], optionOrder: {} };
    const db = await openDb();
    await db.put("rounds", onlyCards);
    db.close();
    const first = await recordFlashcardMark(mark("k-a.fc1", true));
    expect(first.ok && first.value.round).toMatchObject({ status: "active", completedAt: null });
    const last = await recordFlashcardMark(mark("k-b.fc1", false));
    expect(last.ok && last.value.round).toMatchObject({ status: "complete", completedAt: T3 });
    const read = await readRound("r-1");
    expect(read.ok && read.value).toMatchObject({ status: "complete", completedAt: T3 });
    expect(read.ok && read.value.answers.map((a) => a.itemId)).toEqual(["k-a.fc1", "k-b.fc1"]);
  });

  it("the last Flashcard of a Round with Quiz Questions leaves it active", async () => {
    await started();
    for (const id of ["k-a.fc1", "k-b.fc1", "k-c.fc1"]) await recordFlashcardMark(mark(id, true));
    const read = await readRound("r-1");
    expect(read.ok && read.value).toMatchObject({ status: "active", completedAt: null });
  });

  it("a missing progress row is created with the new state", async () => {
    await started();
    const db = await openDb();
    await db.delete("conceptProgress", [DEMO_HASH, "k-a"]);
    db.close();
    const saved = await recordFlashcardMark(mark("k-a.fc1", false));
    expect(saved.ok && saved.value.progress).toEqual({
      schemaVersion: 1,
      noteHash: DEMO_HASH,
      keyConceptId: "k-a",
      state: "shaky",
      lastShownAt: T1,
      lastUsedQuizQuestionId: null,
    });
  });

  it("write fails (a value that cannot be cloned): nothing changes", async () => {
    await started();
    const before = await all();
    const broken = { ...mark("k-a.fc1", true), answeredAt: (() => 1) as unknown as string };
    expect((await recordFlashcardMark(broken)).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("without IndexedDB (Story 3.7): memory fallback, no throw", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    // Story 3.7: the memory database has no such Round.
    expect(await recordFlashcardMark(mark("k-a.fc1", true))).toEqual({ ok: false, code: "err.generation" });
    expect(isStorageUnavailable()).toBe(true);
  });
});

describe("recordQuizAnswer (Story 2.3)", () => {
  const T3 = "2026-11-25T12:00:00.000Z";
  const T4 = "2026-11-25T12:05:00.000Z";
  const answer = (itemId: string, choice: number, state: QuizAnswerInput["state"] = "known"): QuizAnswerInput => ({
    roundId: "r-1",
    itemId,
    keyConceptId: itemId.split(".")[0],
    choice,
    state,
    answeredAt: T4,
  });
  const started = async () => {
    const saved = await startRound(await compose("r-1", T1));
    if (!saved.ok) throw new Error("start failed");
  };
  /** A started Round with every Flashcard marked: next Item k-a.qq1, then k-b.qq1 (the last). */
  const inQuiz = async (knew = true) => {
    await started();
    for (const itemId of ["k-a.fc1", "k-b.fc1", "k-c.fc1"]) {
      const marked = await recordFlashcardMark({
        roundId: "r-1",
        itemId,
        keyConceptId: itemId.split(".")[0],
        knew,
        state: knew ? "known" : "shaky",
        answeredAt: T3,
      });
      if (!marked.ok) throw new Error("mark failed");
    }
    const read = await readRound("r-1");
    if (!read.ok) throw new Error("read failed");
    expect(read.value.itemIds.slice(3)).toEqual(["k-a.qq1", "k-b.qq1"]);
    return read.value;
  };
  const stateOf = async (keyConceptId: string) => (await all()).progress.find((p) => p.keyConceptId === keyConceptId)?.state;

  it("a right answer appends {itemId, choice, answeredAt} and puts the state in one go; the other fields stay", async () => {
    const round = await inQuiz(false);
    const saved = await recordQuizAnswer(answer("k-a.qq1", 0, "known"));
    expect(saved.ok).toBe(true);
    const { progress, rounds } = await all();
    const row = progress.find((p) => p.keyConceptId === "k-a");
    expect(row).toEqual({
      schemaVersion: 1,
      noteHash: DEMO_HASH,
      keyConceptId: "k-a",
      state: "known",
      lastShownAt: T1,
      lastUsedQuizQuestionId: "k-a.qq1",
    });
    expect(rounds[0]).toEqual({ ...round, answers: [...round.answers, { itemId: "k-a.qq1", choice: 0, answeredAt: T4 }] });
    expect(saved.ok && saved.value).toEqual({ round: rounds[0], progress: row });
  });

  it("a wrong answer stores shaky; opposite signals (card known, question wrong): the latest wins", async () => {
    await inQuiz(true);
    expect(await stateOf("k-a")).toBe("known");
    expect((await recordQuizAnswer(answer("k-a.qq1", 2, "shaky"))).ok).toBe(true);
    expect(await stateOf("k-a")).toBe("shaky");
    expect(await stateOf("k-b")).toBe("known");
  });

  it("the same Item twice (double press): one answer, the second call resolves to the stored records", async () => {
    await inQuiz();
    const first = await recordQuizAnswer(answer("k-a.qq1", 1, "shaky"));
    const second = await recordQuizAnswer(answer("k-a.qq1", 0, "known"));
    expect(second).toEqual(first);
    const { rounds } = await all();
    expect(rounds[0].answers.filter((a) => a.itemId === "k-a.qq1")).toHaveLength(1);
    expect(await stateOf("k-a")).toBe("shaky");
  });

  it("rejects a question before the Flashcards are marked, writing nothing", async () => {
    await started();
    const before = await all();
    expect(await recordQuizAnswer(answer("k-a.qq1", 0))).toEqual({ ok: false, code: "err.generation" });
    expect(await all()).toEqual(before);
  });

  it("rejects, writing nothing: out of order, a Flashcard ID, another concept, an unknown Round", async () => {
    await inQuiz();
    const before = await all();
    expect((await recordQuizAnswer(answer("k-b.qq1", 0))).ok).toBe(false);
    expect((await recordQuizAnswer(answer("k-a.fc1", 0))).ok).toBe(false);
    expect((await recordQuizAnswer({ ...answer("k-a.qq1", 0), keyConceptId: "k-b" })).ok).toBe(false);
    expect((await recordQuizAnswer({ ...answer("k-a.qq1", 0), roundId: "nope" })).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it.each([4, -1, 1.5, Number.NaN])("rejects choice %s, writing nothing", async (choice) => {
    await inQuiz();
    const before = await all();
    expect(await recordQuizAnswer(answer("k-a.qq1", choice))).toEqual({ ok: false, code: "err.generation" });
    expect(await all()).toEqual(before);
  });

  it("rejects a question without an optionOrder entry", async () => {
    const round = await inQuiz();
    const db = await openDb();
    await db.put("rounds", { ...round, optionOrder: {} });
    db.close();
    const before = await all();
    expect((await recordQuizAnswer(answer("k-a.qq1", 0))).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("rejects an answer on an abandoned Round, also a repeat of its last answer", async () => {
    await inQuiz();
    await recordQuizAnswer(answer("k-a.qq1", 0));
    await startRound(await compose("r-2", T2));
    const before = await all();
    expect((await recordQuizAnswer(answer("k-b.qq1", 0))).ok).toBe(false);
    expect((await recordQuizAnswer(answer("k-a.qq1", 0))).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("the answer to the last question completes the Round in the same transaction; a repeat resolves ok", async () => {
    await inQuiz();
    const first = await recordQuizAnswer(answer("k-a.qq1", 0));
    expect(first.ok && first.value.round).toMatchObject({ status: "active", completedAt: null });
    const last = await recordQuizAnswer(answer("k-b.qq1", 3, "shaky"));
    expect(last.ok && last.value.round).toMatchObject({ status: "complete", completedAt: T4 });
    expect(await recordQuizAnswer(answer("k-b.qq1", 3, "shaky"))).toEqual(last);
    const read = await readRound("r-1");
    expect(read.ok && read.value).toMatchObject({ status: "complete", completedAt: T4 });
    expect(read.ok && read.value.answers.slice(3)).toEqual([
      { itemId: "k-a.qq1", choice: 0, answeredAt: T4 },
      { itemId: "k-b.qq1", choice: 3, answeredAt: T4 },
    ]);
  });

  it("write fails (a value that cannot be cloned): nothing changes", async () => {
    await inQuiz();
    const before = await all();
    const broken = { ...answer("k-a.qq1", 0), answeredAt: (() => 1) as unknown as string };
    expect((await recordQuizAnswer(broken)).ok).toBe(false);
    expect(await all()).toEqual(before);
  });

  it("saveGeneratedNote abandons an active Round with Quiz answers (the schema reads both answer kinds)", async () => {
    const set = { ...SET, cacheKey: `${DEMO_HASH}:2:m` };
    const note = { ...NOTE, noteHash: DEMO_HASH, currentCacheKey: set.cacheKey };
    await saveGeneratedNote(note, set);
    await inQuiz();
    await recordQuizAnswer(answer("k-a.qq1", 1, "shaky"));
    expect((await saveGeneratedNote(note, set)).ok).toBe(true);
    const read = await readRound("r-1");
    expect(read.ok && read.value.status).toBe("abandoned");
    expect(read.ok && read.value.answers).toHaveLength(4);
  });

  it("without IndexedDB (Story 3.7): memory fallback, no throw", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect(await recordQuizAnswer(answer("k-a.qq1", 0))).toEqual({ ok: false, code: "err.generation" });
    expect(isStorageUnavailable()).toBe(true);
  });
});

describe("consecutive Rounds (Story 2.5)", () => {
  const T3 = "2026-11-25T12:00:00.000Z";
  /** Answers every Item of the stored Round in order: `wrong` concepts 'Kunne det ikke' / a wrong choice, the rest right. */
  const play = async (roundId: string, wrong: readonly string[], at: string) => {
    const read = await readRound(roundId);
    if (!read.ok) throw new Error("read failed");
    for (const itemId of read.value.itemIds) {
      const keyConceptId = itemId.split(".")[0];
      const right = !wrong.includes(keyConceptId);
      const state = right ? "known" : "shaky";
      const saved = itemId.includes(".fc")
        ? await recordFlashcardMark({ roundId, itemId, keyConceptId, knew: right, state, answeredAt: at })
        : await recordQuizAnswer({ roundId, itemId, keyConceptId, choice: right ? 0 : 1, state, answeredAt: at });
      if (!saved.ok) throw new Error(`answer failed: ${itemId}`);
    }
    const done = await readRound(roundId);
    expect(done.ok && done.value.status).toBe("complete");
  };
  const begin = async (roundId: string, now: string) => {
    const saved = await startRound(await compose(roundId, now));
    if (!saved.ok) throw new Error("start failed");
    return saved.value;
  };

  it("after a mixed Round: Round 2 is number 2, the shaky concept's card comes first, Round 1 stays complete", async () => {
    const first = await begin("r-1", T1);
    expect(first.conceptIds).toEqual(["k-a", "k-b", "k-c"]);
    await play("r-1", ["k-c"], T1);
    const second = await begin("r-2", T2);
    expect(second.number).toBe(2);
    expect(second.review).toBe(false);
    // k-c shaky first; then max(1, round(0.2 × 1)) = 1 known, least recently shown, ties by rank → k-a.
    expect(second.conceptIds).toEqual(["k-c", "k-a"]);
    expect(second.itemIds[0]).toBe("k-c.fc1");
    const first2 = await readRound("r-1");
    expect(first2.ok && first2.value.status).toBe("complete");
  });

  it("a concept with two Quiz Questions: three Rounds use qq1, qq2, qq1; numbers 1, 2, 3", async () => {
    const used: string[] = [];
    const numbers: number[] = [];
    for (const [i, now] of [T1, T2, T3].entries()) {
      const round = await begin(`r-${i + 1}`, now);
      numbers.push(round.number);
      used.push(round.itemIds.find((id) => id.startsWith("k-a.qq"))!);
      await play(round.roundId, ["k-a", "k-b", "k-c"], now);
    }
    expect(numbers).toEqual([1, 2, 3]);
    expect(used).toEqual(["k-a.qq1", "k-a.qq2", "k-a.qq1"]);
  });

  it("all known: the next Round is a review Round of every covered concept", async () => {
    await begin("r-1", T1);
    await play("r-1", [], T1);
    const progress = await readConceptProgress(DEMO_HASH);
    expect(progress.ok && progress.value.map((p) => p.state)).toEqual(["known", "known", "known"]);
    const second = await begin("r-2", T2);
    expect(second).toMatchObject({ number: 2, review: true });
    expect([...second.conceptIds].sort()).toEqual(["k-a", "k-b", "k-c"]);
  });
});

// ---- Story 3.1: 'Dine notater' ----

describe("listNotes (Story 3.1)", () => {
  const other = { ...NOTE, noteHash: "b".repeat(64), title: "Annet", currentCacheKey: `${"b".repeat(64)}:2:m` };
  const demo = { ...NOTE, noteHash: DEMO_HASH, currentCacheKey: `${DEMO_HASH}:2:m` };

  it("an empty store: ok, no Notes", async () => {
    expect(await listNotes()).toEqual({ ok: true, value: { entries: [], archived: [], reset: [] } });
  });

  it("lists every valid non-archived Note, live and demo: alike; archived rows are left out, invalid ones reset", async () => {
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1 });
    await db.put("notes", { ...demo, schemaVersion: 1 });
    await db.put("notes", { ...other, schemaVersion: 1, archived: true });
    await db.put("notes", { ...other, noteHash: "c".repeat(64), schemaVersion: 1, importanceLevel: "high" } as never);
    // Item 17: a listed Note needs its current Study Set (a missing one resets the Note).
    for (const n of [NOTE, demo, other]) await db.put("studySets", { ...SET, cacheKey: n.currentCacheKey, noteHash: n.noteHash, schemaVersion: 1 });
    db.close();
    const listed = await listNotes();
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash).sort()).toEqual([HASH, DEMO_HASH].sort());
    expect(listed.ok && listed.value.entries.find((e) => e.note.noteHash === HASH)?.note).toEqual({ ...NOTE, schemaVersion: 1 });
    expect(listed.ok && listed.value.reset).toEqual(["c".repeat(64)]);
    // Story 4.3: the archived Note comes back in `archived`, in the entry shape.
    expect(listed.ok && listed.value.archived.map((e) => e.note)).toEqual([{ ...other, schemaVersion: 1, archived: true }]);
    expect(listed.ok && listed.value.archived[0].concepts).toEqual([{ id: "k-scrum", covered: true }]);
  });

  it("Story 3.2: each entry carries its Study Set's {id, covered} and its progress rows", async () => {
    const twoConcepts = {
      ...SET,
      concepts: [SET.concepts[0], { ...SET.concepts[0], id: "k-gap", name: "Gap", covered: false, flashcards: [], quizQuestions: [] }],
    };
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1 });
    await db.put("studySets", { ...twoConcepts, schemaVersion: 1, noteHash: HASH });
    await db.put("conceptProgress", { schemaVersion: 1, noteHash: HASH, keyConceptId: "k-scrum", state: "known", lastShownAt: null, lastUsedQuizQuestionId: null });
    // Another Note's row never leaks into this entry.
    await db.put("conceptProgress", { schemaVersion: 1, noteHash: DEMO_HASH, keyConceptId: "k-scrum", state: "shaky", lastShownAt: null, lastUsedQuizQuestionId: null });
    db.close();
    expect(await listNotes()).toEqual({
      ok: true,
      value: {
        reset: [],
        archived: [],
        entries: [
          {
            note: { ...NOTE, schemaVersion: 1 },
            concepts: [
              { id: "k-scrum", covered: true },
              { id: "k-gap", covered: false },
            ],
            progress: [{ keyConceptId: "k-scrum", state: "known" }],
          },
        ],
      },
    });
  });

  it("Story 3.2: no rows give []. Story 3.7: an invalid Study Set resets its Note; item 17: a missing one too", async () => {
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1 });
    await db.put("notes", { ...demo, schemaVersion: 1 });
    await db.put("notes", { ...other, schemaVersion: 1 });
    await db.put("studySets", { ...SET, cacheKey: other.currentCacheKey, schemaVersion: 1, noteHash: other.noteHash });
    await db.put("studySets", { ...SET, cacheKey: demo.currentCacheKey, schemaVersion: 1, noteHash: DEMO_HASH, concepts: "x" } as never);
    db.close();
    const listed = await listNotes();
    expect(listed.ok && listed.value.entries.map((e) => [e.note.noteHash, e.progress])).toEqual([[other.noteHash, []]]);
    expect(listed.ok && [...listed.value.reset].sort()).toEqual([HASH, DEMO_HASH].sort());
  });

  it("only an archived Note stored: an empty list", async () => {
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1, archived: true });
    db.close();
    expect(await listNotes()).toEqual({ ok: true, value: { entries: [], archived: [], reset: [] } });
  });

  it("without IndexedDB (Story 3.7): memory fallback, no throw", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect(await listNotes()).toEqual({ ok: true, value: { entries: [], archived: [], reset: [] } });
    expect(isStorageUnavailable()).toBe(true);
  });
});

describe("lastPractisedAt on every answer (Story 3.1; epic-3 retro F7, D-36)", () => {
  const T3 = "2026-11-25T12:00:00.000Z";
  const T4 = "2026-11-25T12:05:00.000Z";
  const demoNote = { ...NOTE, noteHash: DEMO_HASH, currentCacheKey: `${DEMO_HASH}:2:m` };
  const demoSet = { ...SET, cacheKey: `${DEMO_HASH}:2:m` };
  const markOf = (itemId: string): FlashcardMark => ({
    roundId: "r-1",
    itemId,
    keyConceptId: itemId.split(".")[0],
    knew: true,
    state: "known",
    answeredAt: T3,
  });
  const answerOf = (itemId: string): QuizAnswerInput => ({
    roundId: "r-1",
    itemId,
    keyConceptId: itemId.split(".")[0],
    choice: 0,
    state: "known",
    answeredAt: T4,
  });
  const storedNote = async () => {
    const db = await openDb();
    try {
      return await db.get("notes", DEMO_HASH);
    } finally {
      db.close();
    }
  };
  const snapshot = async () => ({ ...(await all()), note: await storedNote() });
  /** A started Round of the stored demo Note; `cardsOnly` trims it to two Flashcards. */
  const started = async ({ cardsOnly = false, withNote = true } = {}) => {
    await saveGeneratedNote(demoNote, demoSet);
    const saved = await startRound(await compose("r-1", T1));
    if (!saved.ok) throw new Error("start failed");
    const db = await openDb();
    if (cardsOnly) await db.put("rounds", { ...saved.value, itemIds: ["k-a.fc1", "k-b.fc1"], optionOrder: {} });
    // startRound needs the Note (Story 3.5); a test without one removes it once the Round is stored.
    if (!withNote) await db.delete("notes", DEMO_HASH);
    db.close();
  };

  it("a Flashcard-only Round: every mark sets lastPractisedAt = answeredAt; the last also completes the Round", async () => {
    await started({ cardsOnly: true });
    expect((await storedNote())?.lastPractisedAt).toBeNull();
    // F7: the first mark already counts, so an interrupted Round reads as practised.
    expect((await recordFlashcardMark({ ...markOf("k-a.fc1"), answeredAt: T1 })).ok).toBe(true);
    expect((await storedNote())?.lastPractisedAt).toBe(T1);
    const midway = await readRound("r-1");
    expect(midway.ok && midway.value.status).toBe("active");
    expect((await recordFlashcardMark(markOf("k-b.fc1"))).ok).toBe(true);
    expect(await storedNote()).toEqual({ ...demoNote, schemaVersion: 1, lastPractisedAt: T3 });
    const read = await readRound("r-1");
    expect(read.ok && read.value).toMatchObject({ status: "complete", completedAt: T3 });
  });

  it("a Round with Quiz Questions: Flashcard marks and Quiz answers each set it to their answeredAt", async () => {
    await started();
    for (const itemId of ["k-a.fc1", "k-b.fc1", "k-c.fc1"]) await recordFlashcardMark(markOf(itemId));
    expect((await storedNote())?.lastPractisedAt).toBe(T3);
    expect((await recordQuizAnswer({ ...answerOf("k-a.qq1"), answeredAt: T2 })).ok).toBe(true);
    expect((await storedNote())?.lastPractisedAt).toBe(T2);
    expect((await recordQuizAnswer(answerOf("k-b.qq1"))).ok).toBe(true);
    expect((await storedNote())?.lastPractisedAt).toBe(T4);
  });

  it("a repeat of the completing answer (double press) writes nothing", async () => {
    await started({ cardsOnly: true });
    await recordFlashcardMark(markOf("k-a.fc1"));
    await recordFlashcardMark(markOf("k-b.fc1"));
    const before = await snapshot();
    expect((await recordFlashcardMark({ ...markOf("k-b.fc1"), answeredAt: T4 })).ok).toBe(true);
    expect(await snapshot()).toEqual(before);
    expect(before.note?.lastPractisedAt).toBe(T3);
  });

  it("a missing Note record: every answer still stores and the Round completes, no Note is created", async () => {
    await started({ cardsOnly: true, withNote: false });
    expect((await recordFlashcardMark(markOf("k-a.fc1"))).ok).toBe(true);
    expect(await storedNote()).toBeUndefined();
    expect((await recordFlashcardMark(markOf("k-b.fc1"))).ok).toBe(true);
    const read = await readRound("r-1");
    expect(read.ok && read.value.status).toBe("complete");
    expect(await storedNote()).toBeUndefined();
  });

  it("an invalid Note record: every answer still stores and the Round completes, the record is left as is", async () => {
    await started({ cardsOnly: true, withNote: false });
    const bad = { ...demoNote, schemaVersion: 1, importanceLevel: "high" };
    const db = await openDb();
    await db.put("notes", bad as never);
    db.close();
    expect((await recordFlashcardMark(markOf("k-a.fc1"))).ok).toBe(true);
    expect(await storedNote()).toEqual(bad);
    expect((await recordFlashcardMark(markOf("k-b.fc1"))).ok).toBe(true);
    expect(await storedNote()).toEqual(bad);
  });

  it("the Note write fails: the transaction aborts, neither the Round nor lastPractisedAt changes", async () => {
    await started({ cardsOnly: true });
    await recordFlashcardMark({ ...markOf("k-a.fc1"), answeredAt: T1 });
    const before = await snapshot();
    expect(before.note?.lastPractisedAt).toBe(T1);
    const original = IDBObjectStore.prototype.put;
    // The Note put becomes an `add` of an existing key: it fails later with ConstraintError, after the
    // progress and Round puts were queued.
    const spy = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value, key) {
      if (this.name === "notes") return this.add(value, key);
      return original.call(this, value, key);
    });
    try {
      expect(await recordFlashcardMark(markOf("k-b.fc1"))).toEqual({ ok: false, code: "err.generation" });
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
    expect(await snapshot()).toEqual(before);
    const read = await readRound("r-1");
    expect(read.ok && read.value.status).toBe("active");
  });
});

// ---- Story 3.7: robust storage (FR-21, AD-10) ----

describe("robust storage (Story 3.7)", () => {
  const OTHER = "b".repeat(64);
  const otherNote = { ...NOTE, noteHash: OTHER, title: "Annet", currentCacheKey: `${OTHER}:2:m` };
  const otherSet = { ...SET, cacheKey: otherNote.currentCacheKey, noteHash: OTHER, schemaVersion: 1 };

  async function putRaw(store: (typeof STORES)[number], value: unknown) {
    const db = await openDb();
    await db.put(store, value as never);
    db.close();
  }

  async function seedTwo() {
    await putRaw("notes", { ...NOTE, schemaVersion: 1 });
    await putRaw("studySets", { ...SET, noteHash: HASH, schemaVersion: 1 });
    await putRaw("conceptProgress", {
      schemaVersion: 1,
      noteHash: HASH,
      keyConceptId: "k-scrum",
      state: "known",
      lastShownAt: null,
      lastUsedQuizQuestionId: null,
    });
    await putRaw("notes", { ...otherNote, schemaVersion: 1 });
    await putRaw("studySets", otherSet);
  }

  async function storeCounts() {
    const db = await openDb();
    try {
      return Object.fromEntries(await Promise.all(STORES.map(async (name) => [name, await db.count(name)])));
    } finally {
      db.close();
    }
  }

  it("migration on read: a v0 record goes through the registry's step and reads valid", async () => {
    MIGRATIONS.notes = { 0: ({ name, ...rest }) => ({ ...rest, title: name }) };
    try {
      const { title, ...rest } = NOTE;
      await putRaw("notes", { ...rest, name: title, schemaVersion: 0 });
      expect(await readNote(HASH)).toEqual({ ok: true, value: { ...NOTE, schemaVersion: 1 } });
    } finally {
      delete MIGRATIONS.notes;
    }
  });

  it("listNotes: a Note with an unknown older schemaVersion (no migration step) is reset with all its records; the other Note stays", async () => {
    await seedTwo();
    // Item 17 (D-35): a newer version is skipped, not reset; an older one without a step still resets.
    await putRaw("notes", { ...NOTE, schemaVersion: 0 });
    const listed = await listNotes();
    expect(listed.ok && listed.value.reset).toEqual([HASH]);
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toEqual([OTHER]);
    expect(await storeCounts()).toEqual({ notes: 1, studySets: 1, conceptProgress: 0, rounds: 0 });
    // Swept once: the next read finds nothing to reset.
    const again = await listNotes();
    expect(again.ok && again.value.reset).toEqual([]);
  });

  it("listNotes: one invalid child row (a Round) resets the whole Note", async () => {
    await seedTwo();
    await putRaw("rounds", { schemaVersion: 1, roundId: "r-bad", noteHash: HASH, status: "weird" });
    const listed = await listNotes();
    expect(listed.ok && listed.value.reset).toEqual([HASH]);
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toEqual([OTHER]);
    expect(await storeCounts()).toEqual({ notes: 1, studySets: 1, conceptProgress: 0, rounds: 0 });
  });

  it("listNotes: an invalid row of no stored Note is deleted but not counted", async () => {
    await seedTwo();
    await putRaw("conceptProgress", { schemaVersion: 1, noteHash: "z".repeat(64), keyConceptId: "k", state: "great" });
    const listed = await listNotes();
    expect(listed.ok && listed.value.reset).toEqual([]);
    expect(listed.ok && listed.value.entries).toHaveLength(2);
    expect((await storeCounts()).conceptProgress).toBe(1);
  });

  it("the current Study Set is invalid and carries a wrong noteHash: found by its key, the Note is still reset", async () => {
    await seedTwo();
    await putRaw("studySets", { ...SET, noteHash: "elsewhere", schemaVersion: 1, concepts: "x" });
    expect(await resetNoteIfInvalid(HASH)).toEqual({ ok: true, value: "reset" });
    await seedTwo();
    await putRaw("studySets", { ...SET, noteHash: "elsewhere", schemaVersion: 1, concepts: "x" });
    const listed = await listNotes();
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toEqual([OTHER]);
    expect(listed.ok && listed.value.reset).toEqual([HASH]);
  });

  it("resetNoteIfInvalid: invalid record → reset; valid or missing → kept, nothing written", async () => {
    await seedTwo();
    expect(await resetNoteIfInvalid(HASH)).toEqual({ ok: true, value: "kept" });
    expect(await resetNoteIfInvalid("x".repeat(64))).toEqual({ ok: true, value: "kept" });
    await putRaw("studySets", { ...SET, noteHash: HASH, schemaVersion: 1, concepts: "x" });
    expect(await resetNoteIfInvalid(HASH)).toEqual({ ok: true, value: "reset" });
    expect(await readNote(HASH)).toEqual({ ok: false, code: "err.generation" });
    expect(await storeCounts()).toEqual({ notes: 1, studySets: 1, conceptProgress: 0, rounds: 0 });
  });

  it("no IndexedDB: subscribers hear the switch once; later calls stay in memory", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    let calls = 0;
    const off = subscribeStorage(() => calls++);
    await listNotes();
    await readNote(HASH);
    off();
    expect(calls).toBe(1);
    expect(isStorageUnavailable()).toBe(true);
  });

  // ---- Epic-3 retro item 17: one reset rule (D-35). One test per spec matrix row. ----

  async function rawAll() {
    const db = await openDb();
    try {
      return Object.fromEntries(await Promise.all(STORES.map(async (name) => [name, await db.getAll(name)])));
    } finally {
      db.close();
    }
  }

  const progressOf = (keyConceptId: string, state = "known") => ({
    schemaVersion: 1,
    noteHash: HASH,
    keyConceptId,
    state,
    lastShownAt: null,
    lastUsedQuizQuestionId: null,
  });

  function roundOf(roundId: string, status = "active", schemaVersion = 1) {
    return {
      schemaVersion,
      roundId,
      noteHash: HASH,
      cacheKey: SET.cacheKey,
      number: 1,
      review: false,
      conceptIds: ["k-scrum"],
      itemIds: ["k-scrum.fc1"],
      optionOrder: {},
      answers: [],
      status,
      startedAt: T1,
      completedAt: null,
    };
  }

  it("item 17, save over invalid child: invalid Round, progress and set rows are dropped in the save; the next listNotes resets nothing", async () => {
    await seedTwo();
    await putRaw("rounds", { ...roundOf("r-bad"), startedAt: "i går" });
    await putRaw("conceptProgress", progressOf("k-scrum", "great"));
    await putRaw("studySets", { ...SET, cacheKey: `${HASH}:1:old`, noteHash: HASH, schemaVersion: 1, concepts: "x" });
    expect(await saveGeneratedNote(NOTE, SET)).toEqual({ ok: true, value: undefined });
    const after = await rawAll();
    expect(after.rounds).toEqual([]);
    expect(after.conceptProgress).toEqual([]);
    expect(after.studySets.map((r: { cacheKey: string }) => r.cacheKey).sort()).toEqual([SET.cacheKey, otherSet.cacheKey].sort());
    const listed = await listNotes();
    expect(listed.ok && listed.value.reset).toEqual([]);
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash).sort()).toEqual([HASH, OTHER].sort());
  });

  it("item 17, save over newer Note: any record of the Note at schemaVersion 2 → not ok, nothing written", async () => {
    const newer: [(typeof STORES)[number], Record<string, unknown>][] = [
      ["notes", { ...NOTE, schemaVersion: 2 }],
      ["studySets", { ...SET, noteHash: HASH, schemaVersion: 2 }],
      // The current set found only by `currentCacheKey` (not by the noteHash index).
      ["studySets", { ...SET, noteHash: "elsewhere", schemaVersion: 2 }],
      ["conceptProgress", { ...progressOf("k-scrum"), schemaVersion: 2 }],
      ["rounds", roundOf("r-new", "active", 2)],
    ];
    for (const [store, row] of newer) {
      globalThis.indexedDB = new IDBFactory();
      await seedTwo();
      await putRaw(store, row);
      const before = await rawAll();
      expect(await saveGeneratedNote(NOTE, { ...SET, language: "en" }), store).toEqual({ ok: false, code: "err.generation" });
      expect(await rawAll(), store).toEqual(before);
    }
    // A newer row of a Note with no Note record blocks the save too.
    globalThis.indexedDB = new IDBFactory();
    await putRaw("rounds", roundOf("r-new", "active", 2));
    expect(await saveGeneratedNote(NOTE, SET)).toEqual({ ok: false, code: "err.generation" });
    expect(await counts()).toEqual({ notes: 0, studySets: 0 });
  });

  it("item 17, startRound siblings: only valid and migrated Rounds count and are abandoned (migrated shape); an invalid row is untouched", async () => {
    MIGRATIONS.rounds = {
      0: (record) => {
        const { legacy, ...rest } = record;
        void legacy;
        return rest;
      },
    };
    try {
      const composition = await compose("r-new", T2, HASH);
      const base = { ...roundOf("x"), noteHash: HASH, cacheKey: composition.round.cacheKey };
      const invalid = { ...base, roundId: "r-bad", status: "weird" };
      await putRaw("rounds", { ...base, roundId: "r-valid" });
      await putRaw("rounds", invalid);
      await putRaw("rounds", { ...base, roundId: "r-old", schemaVersion: 0, legacy: true });
      const started = await startRound(composition);
      expect(started.ok && started.value.number).toBe(3);
      const db = await openDb();
      expect(await db.get("rounds", "r-valid")).toEqual({ ...base, roundId: "r-valid", status: "abandoned" });
      expect(await db.get("rounds", "r-old")).toEqual({ ...base, roundId: "r-old", status: "abandoned", schemaVersion: 1 });
      expect(await db.get("rounds", "r-bad")).toEqual(invalid);
      db.close();
    } finally {
      delete MIGRATIONS.rounds;
    }
  });

  it("item 17, Notatoversikt with an invalid child: a valid Note and set with one invalid progress row is reset there too", async () => {
    await seedTwo();
    await putRaw("conceptProgress", progressOf("k-scrum", "great"));
    expect(await resetNoteIfInvalid(HASH)).toEqual({ ok: true, value: "reset" });
    expect(await storeCounts()).toEqual({ notes: 1, studySets: 1, conceptProgress: 0, rounds: 0 });
    expect(await resetNoteIfInvalid(OTHER)).toEqual({ ok: true, value: "kept" });
  });

  it("item 17, missing current set: the Note is reset by the Start sweep and by Notatoversikt", async () => {
    await seedTwo();
    const db = await openDb();
    await db.delete("studySets", SET.cacheKey);
    db.close();
    expect(await resetNoteIfInvalid(HASH)).toEqual({ ok: true, value: "reset" });
    expect(await readNote(HASH)).toEqual({ ok: false, code: "err.generation" });

    globalThis.indexedDB = new IDBFactory();
    await seedTwo();
    const again = await openDb();
    await again.delete("studySets", SET.cacheKey);
    again.close();
    const listed = await listNotes();
    expect(listed.ok && listed.value.reset).toEqual([HASH]);
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toEqual([OTHER]);
    expect(await storeCounts()).toEqual({ notes: 1, studySets: 1, conceptProgress: 0, rounds: 0 });
  });

  it("item 17, newer record: a Note whose Note, current set or child row is newer is not listed and not reset", async () => {
    const newer: [(typeof STORES)[number], Record<string, unknown>][] = [
      ["notes", { ...NOTE, schemaVersion: 2 }],
      ["studySets", { ...SET, noteHash: "elsewhere", schemaVersion: 2 }],
      ["conceptProgress", { ...progressOf("k-scrum"), schemaVersion: 2 }],
      // Skip wins over reset: an invalid row next to a newer one changes nothing.
      ["rounds", roundOf("r-new", "active", 2)],
    ];
    for (const [store, row] of newer) {
      globalThis.indexedDB = new IDBFactory();
      await seedTwo();
      await putRaw(store, row);
      await putRaw("rounds", { ...roundOf("r-bad"), status: "weird" });
      const before = await rawAll();
      const listed = await listNotes();
      expect(listed.ok && listed.value.reset, store).toEqual([]);
      expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash), store).toEqual([OTHER]);
      expect(await resetNoteIfInvalid(HASH), store).toEqual({ ok: true, value: "skipped" });
      expect(await rawAll(), store).toEqual(before);
    }
  });

  it("item 17, reset count: one live, one demo and one archived live Note swept → the two non-archived hashes", async () => {
    const ARCHIVED = "d".repeat(64);
    await putRaw("notes", { ...NOTE, schemaVersion: 1, importanceLevel: "high" });
    await putRaw("notes", { ...NOTE, noteHash: DEMO_HASH, currentCacheKey: `${DEMO_HASH}:2:m`, schemaVersion: 1 });
    await putRaw("notes", { ...NOTE, noteHash: ARCHIVED, currentCacheKey: `${ARCHIVED}:2:m`, archived: true, schemaVersion: 1 });
    const listed = await listNotes();
    expect(listed.ok && [...listed.value.reset].sort()).toEqual([HASH, DEMO_HASH].sort());
    expect(await storeCounts()).toEqual({ notes: 0, studySets: 0, conceptProgress: 0, rounds: 0 });
  });

  it("item 17, listNotes delete fails (not quota): the Notes are left out and reset is empty", async () => {
    await seedTwo();
    await putRaw("rounds", { ...roundOf("r-bad"), status: "weird" });
    const spy = vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new DOMException("broken", "UnknownError");
    });
    try {
      const listed = await listNotes();
      expect(listed).toEqual({ ok: true, value: { entries: [expect.objectContaining({ note: { ...otherNote, schemaVersion: 1 } })], archived: [], reset: [] } });
    } finally {
      spy.mockRestore();
    }
    expect(isStorageUnavailable()).toBe(false);
    expect(await storeCounts()).toEqual({ notes: 2, studySets: 2, conceptProgress: 1, rounds: 1 });
  });

  it("item 17, listNotes delete fails with a quota error: falls back to memory, where the sweep succeeds", async () => {
    await seedTwo();
    await putRaw("rounds", { ...roundOf("r-bad"), status: "weird" });
    const spy = vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      const listed = await listNotes();
      expect(listed.ok && listed.value.reset).toEqual([HASH]);
      expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toEqual([OTHER]);
      expect(isStorageUnavailable()).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  describe("quota", () => {
    const proto = globalThis.IDBObjectStore.prototype;
    const realPut = proto.put;
    function failPutsWith(name: string) {
      proto.put = function () {
        throw new DOMException("full", name);
      };
    }
    afterEach(() => {
      proto.put = realPut;
    });

    it("a quota error on save: stored records are copied to memory, the save is retried there and succeeds", async () => {
      await seedTwo();
      failPutsWith("QuotaExceededError");
      expect(await saveGeneratedNote(NOTE, { ...SET, language: "en" })).toEqual({ ok: true, value: undefined });
      expect(isStorageUnavailable()).toBe(true);
      const set = await readStudySet(SET.cacheKey);
      expect(set.ok && set.value.language).toBe("en");
      // The other Note was copied and is still listed; IndexedDB itself is unchanged.
      const listed = await listNotes();
      expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash).sort()).toEqual([HASH, OTHER].sort());
      proto.put = realPut;
      const db = await openDb();
      expect((await db.get("studySets", SET.cacheKey))?.language).toBe("nb");
      db.close();
    });

    it("a quota error on a Flashcard mark: the Round is copied and the mark is stored in memory", async () => {
      const started = await startRound(await compose("r-1", T1));
      if (!started.ok) throw new Error("start failed");
      const itemId = started.value.itemIds[0];
      failPutsWith("QuotaExceededError");
      const marked = await recordFlashcardMark({
        roundId: "r-1",
        itemId,
        keyConceptId: itemId.split(".")[0],
        knew: true,
        state: "known",
        answeredAt: T2,
      });
      expect(marked.ok && marked.value.round.answers).toHaveLength(1);
      expect(isStorageUnavailable()).toBe(true);
      const round = await readRound("r-1");
      expect(round.ok && round.value.answers).toHaveLength(1);
    });

    it("a quota error reported only on the transaction (as at commit in a browser): the save switches too", async () => {
      await seedTwo();
      proto.put = function (this: IDBObjectStore) {
        // The request fails with a generic error; the transaction carries the quota error.
        Object.defineProperty(this.transaction, "error", {
          configurable: true,
          get: () => new DOMException("full", "QuotaExceededError"),
          set: () => {},
        });
        throw new DOMException("aborted", "AbortError");
      };
      expect(await saveGeneratedNote(NOTE, { ...SET, language: "en" })).toEqual({ ok: true, value: undefined });
      expect(isStorageUnavailable()).toBe(true);
    });

    it("a quota error on startRound: the start is retried in memory and the Round reads back", async () => {
      const composition = await compose("r-q", T1);
      failPutsWith("QuotaExceededError");
      const started = await startRound(composition);
      expect(started.ok && started.value.roundId).toBe("r-q");
      expect(isStorageUnavailable()).toBe(true);
      expect((await readRound("r-q")).ok).toBe(true);
    });

    it("any other write error stays err.generation, with no switch", async () => {
      failPutsWith("UnknownError");
      expect(await saveGeneratedNote(NOTE, SET)).toEqual({ ok: false, code: "err.generation" });
      expect(isStorageUnavailable()).toBe(false);
    });
  });

  it("sequential saves of one Note: the later write wins (AD-10 has no locking; cross-tab is the README's rule)", async () => {
    await saveGeneratedNote(NOTE, { ...SET, language: "en" });
    await saveGeneratedNote(NOTE, { ...SET, language: "de" });
    const set = await readStudySet(SET.cacheKey);
    expect(set.ok && set.value.language).toBe("de");
  });
});

describe("exportNote / importNote (Story 4.5)", () => {
  const OTHER = "c".repeat(64);
  const OTHER_KEY = `${OTHER}:2:anthropic/claude-haiku-5.5`;
  /** V2 (retro-4 item 23): user fields away from their defaults, so a dropped field shows. */
  const USER_NOTE: Note = { ...NOTE, importanceLevel: 3, lastPractisedAt: T2 };

  function progress(noteHash: string, keyConceptId: string, state: "new" | "shaky" | "known"): ConceptProgressRecord {
    return { schemaVersion: 1, noteHash, keyConceptId, state, lastShownAt: T1, lastUsedQuizQuestionId: null };
  }

  function round(roundId: string, noteHash: string, cacheKey: string): RoundRecord {
    return {
      schemaVersion: 1,
      roundId,
      noteHash,
      cacheKey,
      number: 1,
      review: false,
      conceptIds: ["k-scrum"],
      itemIds: ["k-scrum.fc1", "k-scrum.qq1"],
      optionOrder: { "k-scrum.qq1": [3, 2, 1, 0] },
      answers: [{ itemId: "k-scrum.fc1", knew: true, answeredAt: T1 }],
      status: "complete",
      startedAt: T1,
      completedAt: T1,
    };
  }

  /** An active Panic Round of the Note (V2: `panic` and `active` survive). */
  function panicRound(): RoundRecord {
    return { ...round("r-panic", HASH, SET.cacheKey), answers: [], status: "active", completedAt: null, panic: true };
  }

  /** The Note (with progress, a complete and an active Panic Round) and another Note that must never change. */
  async function seed() {
    expect((await saveGeneratedNote(USER_NOTE, SET)).ok).toBe(true);
    expect((await saveGeneratedNote({ ...NOTE, noteHash: OTHER, currentCacheKey: OTHER_KEY }, { ...SET, cacheKey: OTHER_KEY })).ok).toBe(true);
    const db = await openDb();
    await db.put("conceptProgress", progress(HASH, "k-scrum", "known"));
    await db.put("conceptProgress", progress(HASH, "k-gone", "shaky"));
    await db.put("rounds", round("r-old", HASH, SET.cacheKey));
    await db.put("rounds", panicRound());
    await db.put("conceptProgress", progress(OTHER, "k-scrum", "shaky"));
    await db.put("rounds", round("r-other", OTHER, OTHER_KEY));
    db.close();
  }

  async function snapshot() {
    const db = await openDb();
    try {
      return Object.fromEntries(await Promise.all(STORES.map(async (name) => [name, await db.getAll(name)] as const)));
    } finally {
      db.close();
    }
  }

  async function deleteAll(noteHash: string) {
    const db = await openDb();
    await db.delete("notes", noteHash);
    for (const name of ["studySets", "conceptProgress", "rounds"] as const) {
      for (const key of await db.getAllKeysFromIndex(name, "noteHash", noteHash)) await db.delete(name, key);
    }
    db.close();
  }

  async function exported(): Promise<NoteExport> {
    const result = await exportNote(HASH);
    if (!result.ok) throw new Error("export failed");
    return result.value;
  }

  const mine = (rows: unknown[], hash = HASH) => (rows as { noteHash: string }[]).filter((r) => r.noteHash === hash);

  it("exportNote: the Note, its current set, its progress rows and Rounds; another Note's left out", async () => {
    await seed();
    expect(await exportNote(HASH)).toEqual({
      ok: true,
      value: {
        note: { ...USER_NOTE, schemaVersion: 1 },
        studySet: { ...SET, schemaVersion: 1, noteHash: HASH },
        conceptProgress: [progress(HASH, "k-gone", "shaky"), progress(HASH, "k-scrum", "known")],
        rounds: [round("r-old", HASH, SET.cacheKey), panicRound()],
      },
    });
  });

  it("exportNote: a missing Note, or a Note without its current set, is not ok", async () => {
    expect((await exportNote(HASH)).ok).toBe(false);
    await seed();
    const db = await openDb();
    await db.delete("studySets", SET.cacheKey);
    db.close();
    expect((await exportNote(HASH)).ok).toBe(false);
  });

  it("round trip: export, delete the Note's records, import → every store as before", async () => {
    await seed();
    const before = await snapshot();
    const file = await exported();
    await deleteAll(HASH);
    expect(mine((await snapshot()).notes)).toEqual([]);
    expect(await importNote(file)).toEqual({ ok: true, value: undefined });
    expect(await snapshot()).toEqual(before);
    // V2: each user field survives, field by field.
    const note = await readNote(HASH);
    expect(note.ok && note.value).toMatchObject({ importanceLevel: 3, lastPractisedAt: T2, archived: false });
    expect(await readRound("r-panic")).toEqual({ ok: true, value: panicRound() });
  });

  it("D-41: import over an archived Note writes it with archived false; level and lastPractisedAt from the file", async () => {
    await seed();
    const file = await exported();
    expect((await setImportanceLevel(HASH, 1)).ok).toBe(true);
    expect((await setArchived(HASH, true)).ok).toBe(true);
    expect(await importNote(file)).toEqual({ ok: true, value: undefined });
    expect(await readNote(HASH)).toEqual({ ok: true, value: { ...USER_NOTE, schemaVersion: 1, archived: false } });
    const listed = await listNotes();
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toContain(HASH);
    expect(listed.ok && listed.value.archived).toEqual([]);
  });

  it("D-41: a file whose Note says archived true is imported with archived false", async () => {
    await seed();
    const file = await exported();
    expect((await importNote({ ...file, note: { ...file.note, archived: true } })).ok).toBe(true);
    const note = await readNote(HASH);
    expect(note.ok && note.value.archived).toBe(false);
  });

  it("F2: a file roundId stored under another Note Hash: not ok, every store unchanged (both Notes)", async () => {
    await seed();
    const file = await exported();
    const before = await snapshot();
    const foreign: NoteExport = { ...file, rounds: [...file.rounds, round("r-other", HASH, SET.cacheKey)] };
    expect(await importNote(foreign)).toEqual({ ok: false, code: "err.generation" });
    expect(await snapshot()).toEqual(before);
  });

  it("F2: a corrupt stored Round under a file roundId (no string noteHash) is not foreign: overwritten, import ok", async () => {
    await seed();
    const file = await exported();
    const db = await openDb();
    await db.put("rounds", { roundId: "r-old", schemaVersion: 1, status: "kaputt" } as never);
    db.close();
    expect(await importNote(file)).toEqual({ ok: true, value: undefined });
    expect(await readRound("r-old")).toEqual({ ok: true, value: round("r-old", HASH, SET.cacheKey) });
  });

  it("replace: the stored Note's records are replaced by the file's; nothing merged; the other Note untouched", async () => {
    await seed();
    const old = await exported();
    // After the export the student practises on: a new Round, other states, an extra row.
    const db = await openDb();
    await db.put("rounds", round("r-new", HASH, SET.cacheKey));
    await db.put("conceptProgress", progress(HASH, "k-scrum", "shaky"));
    await db.put("conceptProgress", progress(HASH, "k-extra", "new"));
    db.close();
    const file: NoteExport = { ...old, conceptProgress: [progress(HASH, "k-scrum", "known")] };
    expect(await importNote(file)).toEqual({ ok: true, value: undefined });
    const after = await snapshot();
    expect(mine(after.notes)).toEqual([file.note]);
    expect(mine(after.studySets)).toEqual([file.studySet]);
    expect(mine(after.conceptProgress)).toEqual([progress(HASH, "k-scrum", "known")]);
    expect(mine(after.rounds)).toEqual(file.rounds);
    expect(mine(after.notes, OTHER)).toHaveLength(1);
    expect(mine(after.conceptProgress, OTHER)).toEqual([progress(OTHER, "k-scrum", "shaky")]);
    expect(mine(after.rounds, OTHER)).toEqual([round("r-other", OTHER, OTHER_KEY)]);
  });

  it("a put throws (a value that cannot be cloned): the transaction aborts and every store is unchanged", async () => {
    await seed();
    const file = await exported();
    const before = await snapshot();
    const broken = { ...file, rounds: [...file.rounds, { ...round("r-x", HASH, SET.cacheKey), extra: () => 1 }] } as unknown as NoteExport;
    expect(await importNote(broken)).toEqual({ ok: false, code: "err.generation" });
    expect(await snapshot()).toEqual(before);
  });

  it("a request rejects asynchronously, after the deletes and puts were queued: everything rolls back", async () => {
    await seed();
    const file = await exported();
    const before = await snapshot();
    const original = IDBObjectStore.prototype.put;
    // The Rounds' put becomes an `add` of an existing key: that request fails later with ConstraintError.
    const spy = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value, key) {
      if (this.name === "rounds") {
        this.add(value, key);
        return this.add(value, key);
      }
      return original.call(this, value, key);
    });
    try {
      expect(await importNote(file)).toEqual({ ok: false, code: "err.generation" });
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
    expect(await snapshot()).toEqual(before);
  });

  it("D-35: a stored row with a newer schemaVersion → importNote not ok, every store unchanged", async () => {
    await seed();
    const file = await exported();
    const db = await openDb();
    await db.put("rounds", { ...round("r-newer", HASH, SET.cacheKey), schemaVersion: 2 } as never);
    db.close();
    const before = await snapshot();
    expect(await importNote(file)).toEqual({ ok: false, code: "err.generation" });
    expect(await snapshot()).toEqual(before);
  });

  it("exportNote leaves out an invalid progress row and an invalid Round; the file passes parseImportFile", async () => {
    // A Note whose Study Set passes verifyStudySet (five of each), so the export can be re-imported.
    const passages = [1, 2, 3, 4, 5].map((n) => ({ id: `p${n}`, text: `Avsnitt ${n} forklarer tema nummer ${n} grundig. Mer tekst her.` }));
    const quote = (n: number) => `Avsnitt ${n} forklarer tema nummer ${n} grundig.`;
    const hash = noteHash(passages);
    const verified = verifyStudySet(
      {
        concepts: [1, 2, 3, 4, 5].map((n) => ({
          name: `Begrep ${n}`,
          centralityRank: n,
          flashcards: [{ front: `F${n}`, back: `B${n}`, passageId: `p${n}`, quote: quote(n) }],
          quizQuestions: [{ question: `Q${n}`, options: ["A", "B", "C", "D"], correctIndex: 0, passageId: `p${n}`, quote: quote(n) }],
        })),
        summaryPoints: [1, 2, 3, 4, 5].map((n) => ({ text: `S${n}`, passageId: `p${n}`, quote: quote(n) })),
        language: "nb",
        model: "m",
        promptVersion: "2",
      },
      passages,
    );
    if (!verified.ok) throw new Error("fixture must verify");
    expect(verified.set.cacheKey).toBe(cacheKey(hash, "2", "m"));
    const note: Note = { ...NOTE, noteHash: hash, passages, currentCacheKey: verified.set.cacheKey };
    expect((await saveGeneratedNote(note, verified.set)).ok).toBe(true);
    const db = await openDb();
    await db.put("conceptProgress", progress(hash, "k-begrep-1", "known"));
    await db.put("conceptProgress", { ...progress(hash, "k-begrep-2", "known"), state: "god" } as never);
    await db.put("rounds", {
      ...round("r-valid", hash, verified.set.cacheKey),
      conceptIds: ["k-begrep-1"],
      itemIds: ["k-begrep-1.fc1", "k-begrep-1.qq1"],
      optionOrder: { "k-begrep-1.qq1": [3, 2, 1, 0] },
      answers: [{ itemId: "k-begrep-1.fc1", knew: true, answeredAt: T1 }],
    });
    await db.put("rounds", { ...round("r-invalid", hash, verified.set.cacheKey), startedAt: "i går" } as never);
    db.close();

    const result = await exportNote(hash);
    if (!result.ok) throw new Error("export failed");
    expect(result.value.conceptProgress).toEqual([progress(hash, "k-begrep-1", "known")]);
    expect(result.value.rounds.map((r) => r.roundId)).toEqual(["r-valid"]);
    expect(parseImportFile(JSON.stringify(buildExport(result.value))).ok).toBe(true);
  });

  /** Retro-4 item 23: a Note whose Study Set passes verifyStudySet, so its export passes parseImportFile. */
  const VERIFIED_PASSAGES = [1, 2, 3, 4, 5].map((n) => ({ id: `p${n}`, text: `Avsnitt ${n} forklarer tema nummer ${n} grundig. Mer tekst her.` }));
  const VERIFIED_HASH = noteHash(VERIFIED_PASSAGES);
  function verifiedSet(question: string, correctIndex: number): VerifiedStudySet {
    const quote = (n: number) => `Avsnitt ${n} forklarer tema nummer ${n} grundig.`;
    const verified = verifyStudySet(
      {
        concepts: [1, 2, 3, 4, 5].map((n) => ({
          name: `Begrep ${n}`,
          centralityRank: n,
          flashcards: [{ front: `F${n}`, back: `B${n}`, passageId: `p${n}`, quote: quote(n) }],
          quizQuestions: [{ question: `${question}${n}`, options: ["A", "B", "C", "D"], correctIndex, passageId: `p${n}`, quote: quote(n) }],
        })),
        summaryPoints: [1, 2, 3, 4, 5].map((n) => ({ text: `S${n}`, passageId: `p${n}`, quote: quote(n) })),
        language: "nb",
        model: "m",
        promptVersion: "2",
      },
      VERIFIED_PASSAGES,
    );
    if (!verified.ok) throw new Error("fixture must verify");
    return verified.set;
  }

  it("retro-4 item 23 F2: a real active Round with its quizQuestions copy exports and passes parseImportFile", async () => {
    const set = verifiedSet("Q", 0);
    const note: Note = { ...NOTE, noteHash: VERIFIED_HASH, passages: VERIFIED_PASSAGES, currentCacheKey: set.cacheKey };
    expect((await saveGeneratedNote(note, set)).ok).toBe(true);
    const progress = await readConceptProgress(VERIFIED_HASH);
    if (!progress.ok) throw new Error("read failed");
    const composition = composeRound({
      roundId: "r-active",
      noteHash: VERIFIED_HASH,
      cacheKey: set.cacheKey,
      now: T1,
      random: () => 0.3,
      concepts: set.concepts,
      progress: progress.value,
    })!;
    expect((await startRound(composition)).ok).toBe(true);

    const result = await exportNote(VERIFIED_HASH);
    if (!result.ok) throw new Error("export failed");
    expect(result.value.rounds).toHaveLength(1);
    expect(result.value.rounds[0].status).toBe("active");
    expect(result.value.rounds[0].quizQuestions?.length).toBeGreaterThan(0);
    expect(parseImportFile(JSON.stringify(buildExport(result.value))).ok).toBe(true);
  });

  it("retro-4 item 23 F2: after a same-key replace with changed questions, the app's own export imports", async () => {
    const passages = VERIFIED_PASSAGES;
    const hash = VERIFIED_HASH;
    const verify = verifiedSet;
    const first = verify("Q", 0);
    const second = verify("Nytt spørsmål ", 2);
    expect(second.cacheKey).toBe(first.cacheKey);
    const note: Note = { ...NOTE, noteHash: hash, passages, currentCacheKey: first.cacheKey };
    expect((await saveGeneratedNote(note, first)).ok).toBe(true);
    const copy = first.concepts[0].quizQuestions[0];
    const db = await openDb();
    await db.put("rounds", {
      ...round("r-history", hash, first.cacheKey),
      conceptIds: ["k-begrep-1"],
      itemIds: ["k-begrep-1.fc1", copy.id],
      optionOrder: { [copy.id]: [3, 2, 1, 0] },
      answers: [
        { itemId: "k-begrep-1.fc1", knew: true, answeredAt: T1 },
        { itemId: copy.id, choice: 3, answeredAt: T1 },
      ],
      quizQuestions: [{ ...copy, options: [...copy.options] }],
    } as RoundRecord);
    db.close();
    expect((await saveGeneratedNote(note, second)).ok).toBe(true);

    const result = await exportNote(hash);
    if (!result.ok) throw new Error("export failed");
    expect(result.value.studySet.concepts[0].quizQuestions[0].question).toBe("Nytt spørsmål 1");
    expect(result.value.rounds.map((r) => r.quizQuestions?.[0].question)).toEqual(["Q1"]);
    expect(parseImportFile(JSON.stringify(buildExport(result.value))).ok).toBe(true);
  });

  it("without IndexedDB (memory fallback): the import writes to memory and exportNote reads it back", async () => {
    await seed();
    const file = await exported();
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect(await importNote(file)).toEqual({ ok: true, value: undefined });
    expect(isStorageUnavailable()).toBe(true);
    expect(await exportNote(HASH)).toEqual({ ok: true, value: file });
    expect((await readNote(HASH)).ok).toBe(true);
  });

  it("memory fallback: a replace works there, and a failing import aborts and keeps the stored records", async () => {
    await seed();
    const file = await exported();
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect((await importNote({ ...file, conceptProgress: [] })).ok).toBe(true);
    expect((await importNote(file)).ok).toBe(true);
    expect(await exportNote(HASH)).toEqual({ ok: true, value: file });
    const broken = { ...file, conceptProgress: [], rounds: [{ ...round("r-x", HASH, SET.cacheKey), extra: () => 1 }] } as unknown as NoteExport;
    expect((await importNote(broken)).ok).toBe(false);
    expect(await exportNote(HASH)).toEqual({ ok: true, value: file });
  });
});

describe("setImportanceLevel (Story 4.2)", () => {
  async function snapshot() {
    const db = await openDb();
    try {
      return Object.fromEntries(await Promise.all(STORES.map(async (name) => [name, await db.getAll(name)] as const)));
    } finally {
      db.close();
    }
  }

  async function seed() {
    expect((await saveGeneratedNote(NOTE, SET)).ok).toBe(true);
    const db = await openDb();
    await db.put("conceptProgress", { schemaVersion: 1, noteHash: HASH, keyConceptId: "k-scrum", state: "known", lastShownAt: T1, lastUsedQuizQuestionId: null });
    db.close();
  }

  it("changes only `importanceLevel`: every other field and every other store stay", async () => {
    await seed();
    const before = await snapshot();
    expect(await setImportanceLevel(HASH, 1)).toEqual({ ok: true, value: undefined });
    const after = await snapshot();
    expect(after.notes).toEqual([{ ...NOTE, schemaVersion: 1, importanceLevel: 1 }]);
    for (const name of ["studySets", "conceptProgress", "rounds"] as const) expect(after[name]).toEqual(before[name]);
    const listed = await listNotes();
    expect(listed.ok && listed.value.entries[0]?.note.importanceLevel).toBe(1);
  });

  it("a missing or invalid Note: not ok, nothing written", async () => {
    expect((await setImportanceLevel(HASH, 1)).ok).toBe(false);
    expect((await snapshot()).notes).toEqual([]);
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1, archived: "no" } as never);
    db.close();
    const before = await snapshot();
    expect((await setImportanceLevel(HASH, 1)).ok).toBe(false);
    expect(await snapshot()).toEqual(before);
  });

  it("a level outside 1–3: not ok, nothing written", async () => {
    await seed();
    const before = await snapshot();
    for (const level of [0, 4, 1.5]) expect((await setImportanceLevel(HASH, level as never)).ok).toBe(false);
    expect(await snapshot()).toEqual(before);
  });
});

describe("setArchived / deleteNote (Story 4.3)", () => {
  const OTHER = "d".repeat(64);
  const OTHER_KEY = `${OTHER}:2:anthropic/claude-haiku-5.5`;
  /** V2 (retro-4 item 23): user fields away from their defaults, so a dropped field shows. */
  const USER_NOTE: Note = { ...NOTE, importanceLevel: 1, lastPractisedAt: T2 };

  function progress(noteHash: string, keyConceptId: string): ConceptProgressRecord {
    return { schemaVersion: 1, noteHash, keyConceptId, state: "known", lastShownAt: T1, lastUsedQuizQuestionId: null };
  }

  function round(roundId: string, noteHash: string, cacheKey: string): RoundRecord {
    return {
      schemaVersion: 1,
      roundId,
      noteHash,
      cacheKey,
      number: 1,
      review: false,
      conceptIds: ["k-scrum"],
      itemIds: ["k-scrum.fc1", "k-scrum.qq1"],
      optionOrder: { "k-scrum.qq1": [3, 2, 1, 0] },
      answers: [{ itemId: "k-scrum.fc1", knew: true, answeredAt: T1 }],
      status: "active",
      startedAt: T1,
      completedAt: null,
    };
  }

  /** The Note with a progress row, a Round and an old Study Set, and another Note that must never change. */
  async function seed() {
    expect((await saveGeneratedNote(USER_NOTE, SET)).ok).toBe(true);
    expect((await saveGeneratedNote({ ...NOTE, noteHash: OTHER, currentCacheKey: OTHER_KEY }, { ...SET, cacheKey: OTHER_KEY })).ok).toBe(true);
    const db = await openDb();
    await db.put("conceptProgress", progress(HASH, "k-scrum"));
    await db.put("rounds", { ...round("r-1", HASH, SET.cacheKey), panic: true });
    await db.put("studySets", { ...SET, cacheKey: `${HASH}:1:old`, schemaVersion: 1, noteHash: HASH });
    await db.put("conceptProgress", progress(OTHER, "k-scrum"));
    await db.put("rounds", round("r-other", OTHER, OTHER_KEY));
    db.close();
  }

  async function snapshot() {
    const db = await openDb();
    try {
      return Object.fromEntries(await Promise.all(STORES.map(async (name) => [name, await db.getAll(name)] as const)));
    } finally {
      db.close();
    }
  }

  const mine = (rows: unknown[], hash = HASH) => (rows as { noteHash: string }[]).filter((r) => r.noteHash === hash);

  it("archive flips only `archived`: every other field and every record stay; restore flips it back", async () => {
    await seed();
    const before = await snapshot();
    expect(await setArchived(HASH, true)).toEqual({ ok: true, value: { ...USER_NOTE, schemaVersion: 1, archived: true } });
    const archived = await snapshot();
    expect(mine(archived.notes)).toEqual([{ ...USER_NOTE, schemaVersion: 1, archived: true }]);
    expect(mine(archived.rounds)).toEqual([{ ...round("r-1", HASH, SET.cacheKey), panic: true }]);
    for (const name of ["studySets", "conceptProgress", "rounds"] as const) expect(archived[name]).toEqual(before[name]);
    expect(mine(archived.notes, OTHER)).toEqual(mine(before.notes, OTHER));

    const listed = await listNotes();
    expect(listed.ok && listed.value.entries.map((e) => e.note.noteHash)).toEqual([OTHER]);
    expect(listed.ok && listed.value.archived.map((e) => e.note.noteHash)).toEqual([HASH]);

    expect(await setArchived(HASH, false)).toEqual({ ok: true, value: { ...USER_NOTE, schemaVersion: 1, archived: false } });
    expect(await snapshot()).toEqual(before);
  });

  it("restore returns the level stored at restore time (retro-4 item 23 F4)", async () => {
    await seed();
    expect((await setArchived(HASH, true)).ok).toBe(true);
    expect((await setImportanceLevel(HASH, 3)).ok).toBe(true);
    const restored = await setArchived(HASH, false);
    expect(restored.ok && restored.value).toMatchObject({ importanceLevel: 3, lastPractisedAt: T2, archived: false });
  });

  it("archive of a missing or invalid Note: not ok, nothing written", async () => {
    expect((await setArchived(HASH, true)).ok).toBe(false);
    const db = await openDb();
    await db.put("notes", { ...NOTE, schemaVersion: 1, importanceLevel: "high" } as never);
    db.close();
    const before = await snapshot();
    expect((await setArchived(HASH, true)).ok).toBe(false);
    expect(await snapshot()).toEqual(before);
  });

  it("delete: no record of the Note in any store; the other Note untouched", async () => {
    await seed();
    const before = await snapshot();
    expect(await deleteNote(HASH)).toEqual({ ok: true, value: undefined });
    const after = await snapshot();
    for (const name of STORES) {
      expect(mine(after[name]), name).toEqual([]);
      expect(mine(after[name], OTHER), name).toEqual(mine(before[name], OTHER));
    }
    expect((await readStudySet(SET.cacheKey)).ok).toBe(false);
  });

  it("delete of an archived Note works the same; a missing Note is ok and writes nothing", async () => {
    await seed();
    expect((await setArchived(HASH, true)).ok).toBe(true);
    expect((await deleteNote(HASH)).ok).toBe(true);
    const after = await snapshot();
    for (const name of STORES) expect(mine(after[name]), name).toEqual([]);
    expect(await deleteNote(HASH)).toEqual({ ok: true, value: undefined });
    expect(await snapshot()).toEqual(after);
  });

  it.each(["notes", "rounds"] as const)("D-35: a %s row with a newer schemaVersion → not ok, every store unchanged", async (store) => {
    await seed();
    const db = await openDb();
    if (store === "notes") await db.put("notes", { ...NOTE, schemaVersion: 2 } as never);
    else await db.put("rounds", { ...round("r-newer", HASH, SET.cacheKey), schemaVersion: 2 } as never);
    db.close();
    const before = await snapshot();
    expect(await deleteNote(HASH)).toEqual({ ok: false, code: "err.generation" });
    expect(await snapshot()).toEqual(before);
  });

  it("a delete request that fails: the transaction aborts and every record stays", async () => {
    await seed();
    const before = await snapshot();
    const original = IDBObjectStore.prototype.delete;
    const spy = vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(function (this: IDBObjectStore, key) {
      if (this.name === "rounds") throw new DOMException("boom", "UnknownError");
      return original.call(this, key);
    });
    try {
      expect((await deleteNote(HASH)).ok).toBe(false);
    } finally {
      spy.mockRestore();
    }
    expect(await snapshot()).toEqual(before);
  });

  it("without IndexedDB (memory fallback): archive, restore and delete work there", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;
    expect((await saveGeneratedNote(NOTE, SET)).ok).toBe(true);
    expect((await setArchived(HASH, true)).ok).toBe(true);
    expect((await readNote(HASH)).ok && (await readNote(HASH))).toMatchObject({ value: { archived: true } });
    expect((await deleteNote(HASH)).ok).toBe(true);
    expect((await readNote(HASH)).ok).toBe(false);
    expect((await readStudySet(SET.cacheKey)).ok).toBe(false);
  });
});
