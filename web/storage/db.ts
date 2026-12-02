// IndexedDB records (AD-10, AD-21): every record operation. This module, connection.ts, reset.ts and
// settings.ts are the only code that touches browser storage; records.ts, migrate.ts and memoryDb.ts are
// this storage module's internals and touch none. Every function here resolves to a result and never
// throws to React. Importers use this module only: it re-exports the public names of records.ts,
// connection.ts and reset.ts (epic-3 retro item 20).
import type { z } from "zod";
import { type ExportRecords, type ImportResult, type ImportValidators, parseImport } from "../core/exportFile";
import { isImportanceLevel, type ImportanceLevel } from "../core/notesList";
import type { MasteryState, RoundAnswer, RoundComposition } from "../core/round";
import type { Note, VerifiedStudySet } from "../core/types";
import { withDb } from "./connection";
import {
  abortQuietly,
  type ConceptProgressRecord,
  ConceptProgressRecordSchema,
  FAILED,
  failure,
  type NoteRecord,
  NoteRecordSchema,
  parseRecord,
  QUOTA,
  RECORD_SCHEMA_VERSION,
  type RoundRecord,
  RoundRecordSchema,
  STORES,
  type StorageResult,
  type StudySetRecord,
  StudySetRecordSchema,
} from "./records";
import { type AllStoresWriteTx, deleteNotes, invalidNoteHashes, queueNoteDeletes } from "./reset";

export {
  ConceptProgressRecordSchema,
  DB_NAME,
  DB_VERSION,
  NoteRecordSchema,
  RECORD_SCHEMA_VERSION,
  RoundRecordSchema,
  STORES,
  StudySetRecordSchema,
  type ConceptProgressRecord,
  type NoteRecord,
  type RoundRecord,
  type StorageResult,
  type StoreName,
  type StudySetRecord,
} from "./records";
export { __resetStorageForTests, checkStorage, isStorageUnavailable, openDb, subscribeStorage } from "./connection";
export { resetNoteIfInvalid } from "./reset";

/**
 * Writes the Note and its Study Set in one `readwrite` transaction (AD-21). A first save writes both as
 * given. When a valid Note is already stored under the same key, the Study Set is replaced (AD-21 ›
 * "Replacing a Study Set"): the stored `title`, `importanceLevel` and `lastPractisedAt` are kept,
 * and `sourceType` with the title (epic-3 retro item 19: a file Note re-supplied by paste, or the reverse,
 * keeps its file name whole),
 * `archived` becomes false (Story 3.3: re-supplying an archived Note restores it), and everything else
 * comes from `note`; every other `studySets` record of the Note (the old set
 * when the cache key changed, and any earlier orphan) is deleted; the Note's `conceptProgress` rows for
 * concept IDs not in `set` are deleted (the others stay unchanged); and every valid `active` Round of the
 * Note becomes `abandoned` (answers kept), same cache key or not, since the replaced Items may be gone.
 * A stored Note that fails validation is treated as missing: it is overwritten, and (Story 3.7) its other
 * `studySets`, `conceptProgress` and `rounds` rows are deleted, as a reset would.
 * Epic-3 retro item 17 (D-35): the reset rule (`invalidNoteHashes`) runs on the Note's stored rows first.
 * A Note with a record newer than this code is skipped: not ok, nothing written. Otherwise every invalid
 * `studySets`, `conceptProgress` or `rounds` row of the Note is deleted in the same transaction, so the next
 * sweep finds nothing to reset in the Note just saved.
 * If any request fails, the transaction is aborted: nothing changes.
 */
export function saveGeneratedNote(note: Note, set: VerifiedStudySet): Promise<StorageResult<void>> {
  const fresh: NoteRecord = { ...note, schemaVersion: RECORD_SCHEMA_VERSION };
  const setRecord: StudySetRecord = { ...set, schemaVersion: RECORD_SCHEMA_VERSION, noteHash: note.noteHash };
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "studySets", "conceptProgress", "rounds"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const noteStore = tx.objectStore("notes");
      const setStore = tx.objectStore("studySets");
      const progressStore = tx.objectStore("conceptProgress");
      const roundStore = tx.objectStore("rounds");
      const stored: unknown = await noteStore.get(note.noteHash);
      const storedKey = (stored as { currentCacheKey?: unknown } | undefined)?.currentCacheKey;
      // Keys and values of one index come back in the same order (index key, then primary key).
      const [setKeys, sets, progressKeys, progress, roundKeys, rounds, currentSet] = await Promise.all([
        setStore.index("noteHash").getAllKeys(note.noteHash),
        setStore.index("noteHash").getAll(note.noteHash),
        progressStore.index("noteHash").getAllKeys(note.noteHash),
        progressStore.index("noteHash").getAll(note.noteHash),
        roundStore.index("noteHash").getAllKeys(note.noteHash),
        roundStore.index("noteHash").getAll(note.noteHash),
        typeof storedKey === "string" ? setStore.get(storedKey) : Promise.resolve(undefined),
      ]);
      // Item 17: the one reset rule; a Note with a newer record is never overwritten by older code.
      const { skipped } = invalidNoteHashes(
        stored === undefined ? [] : [{ key: note.noteHash, value: stored }],
        { studySets: sets, conceptProgress: progress, rounds },
        () => currentSet,
      );
      if (skipped.has(note.noteHash)) throw new Error("newer");
      const parsed = parseRecord("notes", stored);

      // Every other set of the Note is deleted in both branches: the old set and any orphan, valid or not.
      for (const key of setKeys) if (key !== set.cacheKey) writes.push(setStore.delete(key));
      if (!parsed.success) {
        // Story 3.7: the stored Note is unreadable, so its old rows are dropped with it; otherwise the next
        // sweep would find an invalid leftover row and reset the Note just saved.
        for (const key of progressKeys) writes.push(progressStore.delete(key));
        for (const key of roundKeys) writes.push(roundStore.delete(key));
        writes.push(noteStore.put(fresh));
      } else {
        const { title, sourceType, importanceLevel, lastPractisedAt } = parsed.data;
        writes.push(noteStore.put({ ...fresh, title, sourceType, archived: false, importanceLevel, lastPractisedAt }));
        const conceptIds = new Set(set.concepts.map((c) => c.id));
        progressKeys.forEach((key, i) => {
          // Item 17: an invalid row goes too, also for a kept concept (it reads as `new` either way).
          if (!conceptIds.has(key[1]) || !parseRecord("conceptProgress", progress[i]).success) {
            writes.push(progressStore.delete(key));
          }
        });
        roundKeys.forEach((key, i) => {
          const round = parseRecord("rounds", rounds[i]);
          if (!round.success) writes.push(roundStore.delete(key));
          else if (round.data.status === "active") writes.push(roundStore.put({ ...round.data, status: "abandoned" }));
        });
      }
      writes.push(setStore.put(setRecord));
      await Promise.all([...writes, done]);
      return { ok: true, value: undefined };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/**
 * Story 3.3 (FR-4): reopens a stored Note without a request. A hit is a valid Note under `noteKey` whose
 * current Study Set is valid and, when `cacheKey` is given (live), whose `currentCacheKey` equals it; a
 * `null` key (Demo) matches whatever key the Fixture gave. On a hit the Note gets `archived: false` in the
 * same `readwrite` transaction and nothing else changes; resolves to true. A miss writes nothing and
 * resolves to false. Unreadable storage → not ok (the caller treats it as a miss).
 */
export function reopenStoredNote(noteKey: string, cacheKey: string | null): Promise<StorageResult<boolean>> {
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "studySets"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const noteStore = tx.objectStore("notes");
      const note = parseRecord("notes", await noteStore.get(noteKey));
      const hit =
        note.success &&
        (cacheKey === null || note.data.currentCacheKey === cacheKey) &&
        parseRecord("studySets", await tx.objectStore("studySets").get(note.data.currentCacheKey)).success;
      if (hit && note.data.archived) writes.push(noteStore.put({ ...note.data, archived: false }));
      await Promise.all([...writes, done]);
      return { ok: true, value: hit };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/** The stored Note, validated. Missing, invalid or unreadable → not ok. */
export function readNote(noteHash: string): Promise<StorageResult<NoteRecord>> {
  return withDb(async (db) => {
    const parsed = parseRecord("notes", await db.get("notes", noteHash));
    return parsed.success ? { ok: true, value: parsed.data } : FAILED;
  });
}

/** One 'Dine notater' row's records (Story 3.2): what `core/readiness` needs, never a stored score. */
export type NoteListEntry = {
  note: NoteRecord;
  /** The current Study Set's concepts (`currentCacheKey`). Since item 17 a listed Note always has a valid set; null stays in the type. */
  concepts: Pick<StudySetRecord["concepts"][number], "id" | "covered">[] | null;
  /** The Note's valid `conceptProgress` rows; an invalid row is left out. */
  progress: Pick<ConceptProgressRecord, "keyConceptId" | "state">[];
};

/**
 * 'Dine notater' (Story 3.1): the entries, and (epic-3 retro item 17) the Note Hashes of the Notes this read
 * reset because a record was unreadable, archived ones left out. Start counts only its own mode's hashes.
 * Story 4.3: `archived` holds the archived Notes (Arkiv), from the same read and in the same entry shape.
 */
export type NoteList = { entries: NoteListEntry[]; archived: NoteListEntry[]; reset: string[] };

/**
 * Story 3.1 ('Dine notater'): every valid, non-archived stored Note, live and `demo:` alike, in store order.
 * Story 3.2: each entry also carries its Study Set's concepts and its progress rows (no Proxy call), so the
 * row can show its Readiness Score. Story 3.7, epic-3 retro item 17 (D-35): the read also sweeps every Note
 * with the reset rule (`invalidNoteHashes`): a Note to reset (an unreadable record, or a missing or invalid
 * current Study Set) is deleted with all its records and left out; a Note with a newer record is skipped:
 * left out and left alone. `reset` lists the swept Note Hashes whose stored Note row is not `archived: true`
 * (an orphan row with no Note is deleted but not listed). If the delete fails, the Notes are still left out
 * and `reset` is empty; a quota error falls back to memory. Unreadable storage → not ok.
 * Story 4.3: a valid archived Note goes to `archived` instead of `entries`, under the same rules.
 */
export function listNotes(): Promise<StorageResult<NoteList>> {
  return withDb(async (db) => {
    const tx = db.transaction([...STORES], "readonly");
    // Captured up front and awaited with the reads, so a failed request leaves no unhandled rejection.
    const done = tx.done;
    done.catch(() => {});
    const [noteKeys, noteValues, sets, progress, rounds] = await Promise.all([
      tx.objectStore("notes").getAllKeys(),
      tx.objectStore("notes").getAll(),
      tx.objectStore("studySets").getAll(),
      tx.objectStore("conceptProgress").getAll(),
      tx.objectStore("rounds").getAll(),
      done,
    ]);
    const noteRows = noteKeys.map((key, i) => ({ key, value: noteValues[i] }));
    const setsByKey = new Map<unknown, unknown>(sets.map((set) => [(set as { cacheKey?: unknown }).cacheKey, set]));
    const { reset: bad, skipped } = invalidNoteHashes(
      noteRows,
      { studySets: sets, conceptProgress: progress, rounds },
      (k) => setsByKey.get(k),
    );

    let reset: string[] = [];
    if (bad.size > 0) {
      const shown = new Set(
        noteRows
          .filter(({ value }) => (value as { archived?: unknown } | null)?.archived !== true)
          .map(({ key }) => key),
      );
      try {
        await deleteNotes(db, bad);
        reset = [...bad].filter((hash) => shown.has(hash));
      } catch (error) {
        if (failure(error) === QUOTA) throw error;
      }
    }

    const listed = noteRows.flatMap(({ key, value }): NoteListEntry[] => {
      if (typeof key !== "string" || bad.has(key) || skipped.has(key)) return [];
      const parsed = parseRecord("notes", value);
      if (!parsed.success) return [];
      const note = parsed.data;
      const parsedSet = parseRecord("studySets", setsByKey.get(note.currentCacheKey));
      const rows = validRows(progress.filter((row) => (row as { noteHash?: unknown }).noteHash === note.noteHash));
      return [
        {
          note,
          concepts: parsedSet.success ? parsedSet.data.concepts.map(({ id, covered }) => ({ id, covered })) : null,
          progress: rows.map(({ keyConceptId, state }) => ({ keyConceptId, state })),
        },
      ];
    });
    const entries = listed.filter((entry) => !entry.note.archived);
    const archived = listed.filter((entry) => entry.note.archived);
    return { ok: true, value: { entries, archived, reset } };
  });
}

/** The stored Study Set for `cacheKey`, validated. Missing, invalid or unreadable → not ok. */
export function readStudySet(cacheKey: string): Promise<StorageResult<StudySetRecord>> {
  return withDb(async (db) => {
    const parsed = parseRecord("studySets", await db.get("studySets", cacheKey));
    return parsed.success ? { ok: true, value: parsed.data } : FAILED;
  });
}

/** The Note's valid `conceptProgress` rows; an invalid row is left out (it reads as `new`). */
export function readConceptProgress(noteHash: string): Promise<StorageResult<ConceptProgressRecord[]>> {
  return withDb(async (db) => {
    const rows = await db.getAllFromIndex("conceptProgress", "noteHash", noteHash);
    return { ok: true, value: validRows(rows) };
  });
}

function validRows(rows: unknown[]): ConceptProgressRecord[] {
  return rows.flatMap((row) => {
    const parsed = parseRecord("conceptProgress", row);
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * Story 3.5 (FR-15): the Note's interrupted Round: its valid `active` Round with ≥ 1 answer, the newest
 * `startedAt` when there are several; null when there is none. An invalid row is skipped. Whether its Items
 * still resolve in the shown Study Set is the caller's check (`core/roundItems` › `itemsResolve`).
 */
export function readInterruptedRound(noteHash: string): Promise<StorageResult<RoundRecord | null>> {
  return withDb(async (db) => {
    const rows = await db.getAllFromIndex("rounds", "noteHash", noteHash);
    let newest: RoundRecord | null = null;
    for (const row of rows) {
      const parsed = parseRecord("rounds", row);
      if (!parsed.success || parsed.data.status !== "active" || parsed.data.answers.length === 0) continue;
      if (!newest || parsed.data.startedAt > newest.startedAt) newest = parsed.data;
    }
    return { ok: true, value: newest };
  });
}

/**
 * Story 2.1 (AD-21): stores a composed Round in one `readwrite` transaction. Every eligible concept
 * without a valid row gets one as `new`; each included concept (`round.conceptIds`) gets `lastShownAt` =
 * `startedAt` and, when it has a Quiz Question (`usedQuizQuestionIds`), `lastUsedQuizQuestionId`. The Round's `number` is the Note's
 * valid Round count + 1, and any other valid `active` Round of the Note becomes `abandoned` (item 17: Rounds
 * are parsed, so a migrated one is stored in its new shape and an invalid row is neither counted nor written). If any write fails, nothing is written.
 * Story 3.5 (F2a): the Note's `currentCacheKey` must equal `round.cacheKey` inside the same transaction
 * (another tab may have replaced the Study Set); otherwise, or with a missing or invalid Note, nothing is
 * written and the start fails.
 */
export function startRound(composition: RoundComposition): Promise<StorageResult<RoundRecord>> {
  const { round, eligibleConceptIds, usedQuizQuestionIds } = composition;
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "conceptProgress", "rounds"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const note = parseRecord("notes", await tx.objectStore("notes").get(round.noteHash));
      if (!note.success || note.data.currentCacheKey !== round.cacheKey) throw new Error("cacheKey");
      const progressStore = tx.objectStore("conceptProgress");
      const roundStore = tx.objectStore("rounds");
      const [rows, noteRounds] = await Promise.all([
        progressStore.index("noteHash").getAll(round.noteHash),
        roundStore.index("noteHash").getAll(round.noteHash),
      ]);
      const existing = new Map(validRows(rows).map((row) => [row.keyConceptId, row]));
      const includedIds = new Set(round.conceptIds);

      for (const keyConceptId of eligibleConceptIds) {
        const stored = existing.get(keyConceptId);
        const included = includedIds.has(keyConceptId);
        if (stored && !included) continue;
        const base: ConceptProgressRecord = stored ?? {
          schemaVersion: RECORD_SCHEMA_VERSION,
          noteHash: round.noteHash,
          keyConceptId,
          state: "new",
          lastShownAt: null,
          lastUsedQuizQuestionId: null,
        };
        const row: ConceptProgressRecord = included
          ? {
              ...base,
              lastShownAt: round.startedAt,
              lastUsedQuizQuestionId: usedQuizQuestionIds[keyConceptId] ?? base.lastUsedQuizQuestionId,
            }
          : base;
        writes.push(progressStore.put(row));
      }

      // Epic-3 retro item 17 (F1 c): only parsed Rounds count and are abandoned, in their migrated shape;
      // an invalid row is left as is (the reset rule handles it).
      const siblings = noteRounds.flatMap((row) => {
        const parsed = parseRecord("rounds", row);
        return parsed.success ? [parsed.data] : [];
      });
      for (const other of siblings) {
        if (other.status === "active" && other.roundId !== round.roundId) {
          writes.push(roundStore.put({ ...other, status: "abandoned" }));
        }
      }
      const record: RoundRecord = { ...round, number: siblings.length + 1, schemaVersion: RECORD_SCHEMA_VERSION };
      writes.push(roundStore.put(record));
      await Promise.all([...writes, done]);
      return { ok: true, value: record };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/** The stored Round, validated. Missing, invalid or unreadable → not ok. */
export function readRound(roundId: string): Promise<StorageResult<RoundRecord>> {
  return withDb(async (db) => {
    const parsed = parseRecord("rounds", await db.get("rounds", roundId));
    return parsed.success ? { ok: true, value: parsed.data } : FAILED;
  });
}

/**
 * Retro-4 item 23 F3: the stored Round's status, or `"missing"` when no Round is stored under the ID (deleted
 * in another tab, or replaced by an import). An invalid row or unreadable storage → not ok.
 */
export function readRoundStatus(roundId: string): Promise<StorageResult<RoundRecord["status"] | "missing">> {
  return withDb(async (db) => {
    const row = await db.get("rounds", roundId);
    if (row === undefined) return { ok: true, value: "missing" };
    const parsed = parseRecord("rounds", row);
    return parsed.success ? { ok: true, value: parsed.data.status } : FAILED;
  });
}

export type FlashcardMark = {
  roundId: string;
  /** The Flashcard's Item ID; must be the Round's next unanswered Item. */
  itemId: string;
  keyConceptId: string;
  knew: boolean;
  /** The concept's new Mastery State (`core/mastery.ts` › `updateMastery`). */
  state: MasteryState;
  /** ISO 8601 UTC. */
  answeredAt: string;
};

export type QuizAnswerInput = {
  roundId: string;
  /** The Quiz Question's Item ID; must be the Round's next unanswered Item. */
  itemId: string;
  keyConceptId: string;
  /** The chosen option's original index (into the Study Set's `options`, not the display order). */
  choice: number;
  /** The concept's new Mastery State (`core/mastery.ts` › `updateMastery`). */
  state: MasteryState;
  /** ISO 8601 UTC. */
  answeredAt: string;
};

export type MarkResult = { round: RoundRecord; progress: ConceptProgressRecord };

type AnswerWrite = {
  roundId: string;
  itemId: string;
  keyConceptId: string;
  state: MasteryState;
  answeredAt: string;
  /** `.fc` or `.qq`: the Item ID must be `{keyConceptId}{kind}{n}`. */
  kind: ".fc" | ".qq";
  answer: RoundAnswer;
  /** Extra check against the stored Round (the Quiz `choice` range); false rejects. */
  valid?: (round: RoundRecord) => boolean;
};

/**
 * The shared answer transaction (AD-21 › Answering): appends `answer` to the Round's `answers` and puts
 * the concept's `conceptProgress` row with `state` (its other fields kept; a missing or invalid row is
 * created), and the Note's `lastPractisedAt` = `answeredAt`, in one `readwrite` transaction (epic-3 retro F7,
 * D-36: every stored answer counts as practice, so an interrupted Round does too; Story 3.1 wrote it only on
 * the completing answer; a missing or invalid Note record is skipped, never failing the answer). When the
 * answer is the Round's last Item, the Round also becomes `complete` with `completedAt` = `answeredAt`. Not ok, with nothing written,
 * unless the Round is valid and `active`, `itemId` is its next unanswered Item and an Item of `kind` of
 * `keyConceptId`, an included concept, and `valid` holds. A repeat of the last answered Item (a double
 * press, also on the answer that just completed the Round) writes nothing and resolves to the stored
 * records; an abandoned Round never resolves ok.
 */
function recordAnswer(write: AnswerWrite): Promise<StorageResult<MarkResult>> {
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "conceptProgress", "rounds"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const noteStore = tx.objectStore("notes");
      const progressStore = tx.objectStore("conceptProgress");
      const roundStore = tx.objectStore("rounds");
      const parsed = parseRecord("rounds", await roundStore.get(write.roundId));
      if (!parsed.success) throw new Error("round");
      const round = parsed.data;
      const key: [string, string] = [round.noteHash, write.keyConceptId];
      const storedRow = parseRecord("conceptProgress", await progressStore.get(key));

      const owned =
        round.conceptIds.includes(write.keyConceptId) && write.itemId.startsWith(`${write.keyConceptId}${write.kind}`);
      if (!owned || round.status === "abandoned" || (write.valid && !write.valid(round))) throw new Error("answer");
      if (round.answers.at(-1)?.itemId === write.itemId) {
        await done;
        if (!storedRow.success) return FAILED;
        return { ok: true, value: { round, progress: storedRow.data } };
      }
      if (round.status !== "active" || round.itemIds[round.answers.length] !== write.itemId) throw new Error("answer");

      const progress: ConceptProgressRecord = {
        ...(storedRow.success
          ? storedRow.data
          : {
              schemaVersion: RECORD_SCHEMA_VERSION,
              noteHash: round.noteHash,
              keyConceptId: write.keyConceptId,
              lastShownAt: round.startedAt,
              lastUsedQuizQuestionId: null,
            }),
        state: write.state,
      };
      const answers = [...round.answers, write.answer];
      const finished = answers.length === round.itemIds.length;
      const updated: RoundRecord = {
        ...round,
        answers,
        ...(finished ? { status: "complete" as const, completedAt: write.answeredAt } : {}),
      };
      const note = parseRecord("notes", await noteStore.get(round.noteHash));
      writes.push(progressStore.put(progress));
      writes.push(roundStore.put(updated));
      if (note.success) writes.push(noteStore.put({ ...note.data, lastPractisedAt: write.answeredAt }));
      await Promise.all([...writes, done]);
      return { ok: true, value: { round: updated, progress } };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/**
 * Story 2.2: stores one Flashcard mark (`{itemId, knew, answeredAt}`) with the concept's Mastery State
 * in one transaction (`recordAnswer`). `itemId` must be a Flashcard (`{keyConceptId}.fc{n}`).
 */
export function recordFlashcardMark(mark: FlashcardMark): Promise<StorageResult<MarkResult>> {
  const { roundId, itemId, keyConceptId, knew, state, answeredAt } = mark;
  return recordAnswer({ roundId, itemId, keyConceptId, state, answeredAt, kind: ".fc", answer: { itemId, knew, answeredAt } });
}

/**
 * Story 2.3: stores one Quiz answer (`{itemId, choice, answeredAt}`) with the concept's Mastery State in
 * one transaction (`recordAnswer`), with the same reject, repeat and complete-on-last rules as a mark.
 * `itemId` must be a Quiz Question (`{keyConceptId}.qq{n}`) and `choice` an integer in
 * `0 … optionOrder[itemId].length − 1`.
 */
export function recordQuizAnswer(input: QuizAnswerInput): Promise<StorageResult<MarkResult>> {
  const { roundId, itemId, keyConceptId, choice, state, answeredAt } = input;
  return recordAnswer({
    roundId,
    itemId,
    keyConceptId,
    state,
    answeredAt,
    kind: ".qq",
    answer: { itemId, choice, answeredAt },
    valid: (round) => {
      const order = round.optionOrder[itemId];
      return Number.isInteger(choice) && !!order && choice >= 0 && choice < order.length;
    },
  });
}

/**
 * D-35 (epic-3 retro item 17) inside a write transaction over all four stores: throws when a stored record
 * of the Note `hash` is newer than this code (`invalidNoteHashes` › skipped), so the caller aborts with
 * nothing written. Used by `importNote` and `deleteNote`.
 */
async function refuseNewer(tx: AllStoresWriteTx, hash: string): Promise<void> {
  const [stored, sets, progress, rounds] = await Promise.all([
    tx.objectStore("notes").get(hash),
    tx.objectStore("studySets").index("noteHash").getAll(hash),
    tx.objectStore("conceptProgress").index("noteHash").getAll(hash),
    tx.objectStore("rounds").index("noteHash").getAll(hash),
  ]);
  const storedKey = (stored as { currentCacheKey?: unknown } | undefined)?.currentCacheKey;
  const currentSet = typeof storedKey === "string" ? await tx.objectStore("studySets").get(storedKey) : undefined;
  const { skipped } = invalidNoteHashes(
    stored === undefined ? [] : [{ key: hash, value: stored }],
    { studySets: sets, conceptProgress: progress, rounds },
    () => currentSet,
  );
  if (skipped.has(hash)) throw new Error("newer");
}

// ---- Story 4.3 (Arkiv): archive, restore and permanent delete. ----

/**
 * Story 4.3: archives (`true`) or restores (`false`) the Note in one `notes` `readwrite` transaction. Only
 * `archived` changes; the Note's other fields and every record in the other stores stay. A missing or
 * invalid Note (also one newer than this code), or unreadable storage → not ok, nothing written. Ok carries the
 * written Note (retro-4 item 23 F4: 'Angre' shows the level stored at restore time).
 */
export function setArchived(noteHash: string, archived: boolean): Promise<StorageResult<NoteRecord>> {
  return withDb(async (db) => {
    const tx = db.transaction(["notes"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const store = tx.objectStore("notes");
      const parsed = parseRecord("notes", await store.get(noteHash));
      if (!parsed.success) throw new Error("note");
      const record: NoteRecord = { ...parsed.data, archived };
      writes.push(store.put(record));
      await Promise.all([...writes, done]);
      return { ok: true, value: record };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

// ---- Story 4.2: Importance Level. ----

/**
 * Story 4.2 (FR-27): stores the Note's Importance Level in one `notes` `readwrite` transaction. Only
 * `importanceLevel` changes; no other store is touched (the level orders 'Dine notater' only). A level outside
 * 1–3, a missing or invalid Note (also one newer than this code), or unreadable storage → not ok, nothing written.
 */
export function setImportanceLevel(noteHash: string, level: ImportanceLevel): Promise<StorageResult<void>> {
  return withDb(async (db) => {
    const tx = db.transaction(["notes"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      if (!isImportanceLevel(level)) throw new Error("level");
      const store = tx.objectStore("notes");
      const parsed = parseRecord("notes", await store.get(noteHash));
      if (!parsed.success) throw new Error("note");
      writes.push(store.put({ ...parsed.data, importanceLevel: level }));
      await Promise.all([...writes, done]);
      return { ok: true, value: undefined };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/**
 * Story 4.3: deletes every record of the Note (`notes`, `studySets`, `conceptProgress`, `rounds`) in one
 * `readwrite` transaction over all four stores (`queueNoteDeletes`, as the reset and the import do). D-35: a
 * Note with a record newer than this code is not deleted: not ok, nothing written. If any request fails,
 * the transaction is aborted and every record stays.
 */
export function deleteNote(noteHash: string): Promise<StorageResult<void>> {
  return withDb(async (db) => {
    const tx: AllStoresWriteTx = db.transaction([...STORES], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      await refuseNewer(tx, noteHash);
      await queueNoteDeletes(tx, noteHash, writes);
      await Promise.all([...writes, done]);
      return { ok: true, value: undefined };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

// ---- Story 4.5 (FR-22, AD-21, D-37): export and import of one Note's progress. ----

/** One Note's records as the export file carries them (`core/exportFile`). */
export type NoteExport = ExportRecords<NoteRecord, StudySetRecord, ConceptProgressRecord, RoundRecord>;

/** The validated record, or null: the schema as is (`schemaVersion` 1, no migration on import). */
function validator<T>(schema: z.ZodType<T>): (row: unknown) => T | null {
  return (row) => {
    const parsed = schema.safeParse(row);
    return parsed.success ? parsed.data : null;
  };
}

const IMPORT_VALIDATORS: ImportValidators<NoteRecord, StudySetRecord, ConceptProgressRecord, RoundRecord> = {
  note: validator(NoteRecordSchema),
  studySet: validator(StudySetRecordSchema),
  conceptProgress: validator(ConceptProgressRecordSchema),
  rounds: validator(RoundRecordSchema),
};

/**
 * Story 4.5: an export file's text checked with every import check (`core/exportFile` › `parseImport`), each
 * record against its stored schema. Pure; touches no storage. Not ok → `import.invalid`, nothing to write.
 */
export function parseImportFile(text: string): ImportResult<NoteRecord, StudySetRecord, ConceptProgressRecord, RoundRecord> {
  return parseImport(text, IMPORT_VALIDATORS);
}

/**
 * Story 4.5: the Note's records for an export, read in one `readonly` transaction: the valid Note, its valid
 * current Study Set (`currentCacheKey`), and its valid `conceptProgress` rows and Rounds (an invalid row is
 * left out). A missing or invalid Note or current set, or unreadable storage → not ok.
 */
export function exportNote(noteHash: string): Promise<StorageResult<NoteExport>> {
  return withDb(async (db) => {
    const tx = db.transaction([...STORES], "readonly");
    const done = tx.done;
    done.catch(() => {});
    const [noteRow, progressRows, roundRows] = await Promise.all([
      tx.objectStore("notes").get(noteHash),
      tx.objectStore("conceptProgress").index("noteHash").getAll(noteHash),
      tx.objectStore("rounds").index("noteHash").getAll(noteHash),
    ]);
    const note = parseRecord("notes", noteRow);
    const setRow = note.success ? await tx.objectStore("studySets").get(note.data.currentCacheKey) : undefined;
    await done;
    const set = parseRecord("studySets", setRow);
    if (!note.success || !set.success) return FAILED;
    const rounds = roundRows.flatMap((row) => {
      const parsed = parseRecord("rounds", row);
      return parsed.success ? [parsed.data] : [];
    });
    return {
      ok: true,
      value: { note: note.data, studySet: set.data, conceptProgress: validRows(progressRows), rounds },
    };
  });
}

/**
 * Story 4.5 (spec › Write): replaces the Note's records with `records` (from `parseImportFile`) in one
 * `readwrite` transaction over all four stores: every record with the Note Hash is deleted, then the file's
 * Note, Study Set, progress rows and Rounds are put. No merge. If any request fails, the transaction is
 * aborted and the old records stay. D-35: when a stored record of the Note is newer than this code
 * (`invalidNoteHashes` › skipped), nothing is written and the import is not ok. D-41 (retro-4 item 23 F1):
 * the Note is written with `archived: false`, so it always lands in 'Dine notater'. F2: when any file
 * `roundId` is stored under another Note Hash, nothing is written and the import is not ok.
 */
export function importNote(records: NoteExport): Promise<StorageResult<void>> {
  const hash = records.note.noteHash;
  return withDb(async (db) => {
    const tx: AllStoresWriteTx = db.transaction([...STORES], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      // D-35: a stored Note with a record newer than this code is never overwritten; the import aborts.
      await refuseNewer(tx, hash);
      // F2: a file Round ID must never overwrite another Note's Round.
      const roundStore = tx.objectStore("rounds");
      const stored = await Promise.all(records.rounds.map((row) => roundStore.get(row.roundId)));
      // A corrupt row without a string noteHash is not foreign; the import overwrites it.
      const foreign = (row: unknown) => {
        const owner = (row as { noteHash?: unknown } | undefined)?.noteHash;
        return typeof owner === "string" && owner !== hash;
      };
      if (stored.some(foreign)) {
        throw new Error("foreign round");
      }
      await queueNoteDeletes(tx, hash, writes);
      writes.push(tx.objectStore("notes").put({ ...records.note, archived: false }));
      writes.push(tx.objectStore("studySets").put(records.studySet));
      for (const row of records.conceptProgress) writes.push(tx.objectStore("conceptProgress").put(row));
      for (const row of records.rounds) writes.push(tx.objectStore("rounds").put(row));
      await Promise.all([...writes, done]);
      return { ok: true, value: undefined };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}
