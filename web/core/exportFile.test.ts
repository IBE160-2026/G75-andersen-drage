// Story 4.5: the export file. One test (or more) per rejection in the spec's I/O & Edge-Case Matrix and
// Always list, a set whose stored item IDs have gaps (fc1, fc3) importing intact, and tampered quiz answers.
// The record validators are the stored schemas (`storage/db` › `parseImportFile`).
import { describe, expect, it } from "vitest";
import { parseImportFile, type NoteExport } from "../storage/db";
import { buildExport, EXPORT_FORMAT, EXPORT_VERSION, exportFileName, parseImport } from "./exportFile";
import { cacheKey } from "./ids";
import { noteHash } from "./noteHash";
import type { Passage, RawStudySet } from "./types";
import { verifyStudySet } from "./verifyStudySet";

const PASSAGES: Passage[] = Array.from({ length: 6 }, (_, i) => ({
  id: `p${i + 1}`,
  text: `Avsnitt ${i + 1} forklarer tema nummer ${i + 1} grundig. Det er skrevet for studenten som leser.`,
}));
const HASH = noteHash(PASSAGES);
const MODEL = "anthropic/claude-haiku-5.5";
const KEY = cacheKey(HASH, "2", MODEL);
const T1 = "2026-12-01T10:00:00.000Z";

const q = (n: number) => `Avsnitt ${n} forklarer tema nummer ${n} grundig.`;
const fc = (n: number, quote = q(n)) => ({ front: `F${n}`, back: `B${n}`, passageId: `p${n}`, quote });
const qq = (n: number) => ({ question: `Q${n}`, options: ["A", "B", "C", "D"], correctIndex: 1, passageId: `p${n}`, quote: q(n) });

/** Five concepts; the first has a second Flashcard whose Quote fails, so its stored IDs are fc1, fc3. */
const RAW: RawStudySet = {
  concepts: [1, 2, 3, 4, 5].map((n) => ({
    name: `Begrep ${n}`,
    centralityRank: n,
    flashcards: n === 1 ? [fc(1), fc(1, "Dette sitatet finnes ikke i avsnittet."), fc(2)] : [fc(n)],
    quizQuestions: [qq(n)],
  })),
  summaryPoints: [1, 2, 3, 4, 5].map((n) => ({ text: `Punkt ${n}`, passageId: `p${n}`, quote: q(n) })),
  language: "nb",
  model: MODEL,
  promptVersion: "2",
};

function records(): NoteExport {
  const verified = verifyStudySet(RAW, PASSAGES);
  if (!verified.ok) throw new Error("fixture must verify");
  return {
    note: {
      schemaVersion: 1,
      noteHash: HASH,
      title: "Forelesning 7",
      sourceType: "md",
      wordCount: 90,
      passages: PASSAGES,
      normalizationVersion: 1,
      currentCacheKey: KEY,
      archived: false,
      importanceLevel: 2,
      lastPractisedAt: T1,
    },
    studySet: { ...verified.set, schemaVersion: 1, noteHash: HASH },
    conceptProgress: [
      { schemaVersion: 1, noteHash: HASH, keyConceptId: "k-begrep-1", state: "shaky", lastShownAt: T1, lastUsedQuizQuestionId: "k-begrep-1.qq1" },
    ],
    rounds: [
      {
        schemaVersion: 1,
        roundId: "r1",
        noteHash: HASH,
        cacheKey: KEY,
        number: 1,
        review: false,
        conceptIds: ["k-begrep-1"],
        itemIds: ["k-begrep-1.fc1", "k-begrep-1.fc3", "k-begrep-1.qq1"],
        optionOrder: { "k-begrep-1.qq1": [2, 0, 1, 3] },
        answers: [{ itemId: "k-begrep-1.fc3", knew: false, answeredAt: T1 }],
        status: "active",
        startedAt: T1,
        completedAt: null,
      },
    ],
  };
}

/** The file text, after `edit` changes the (deep-copied) file object. */
function fileText(edit: (file: Record<string, any>) => void = () => {}): string {
  const file = JSON.parse(JSON.stringify(buildExport(records())));
  edit(file);
  return JSON.stringify(file);
}

const rejected = (text: string) => expect(parseImportFile(text)).toEqual({ ok: false });

describe("buildExport", () => {
  it("writes the torsa-export shape with the four record types", () => {
    const r = records();
    expect(buildExport(r)).toEqual({ format: EXPORT_FORMAT, exportVersion: EXPORT_VERSION, ...r });
    expect(Object.keys(buildExport(r))).toEqual(["format", "exportVersion", "note", "studySet", "conceptProgress", "rounds"]);
  });
});

describe("parseImport: accepted", () => {
  it("round trip: the parsed records equal the exported ones", () => {
    expect(parseImportFile(fileText())).toEqual({ ok: true, records: records() });
  });

  it("stored item IDs with gaps (fc1, fc3) import intact, IDs as in the file", () => {
    const result = parseImportFile(fileText());
    expect(result.ok && result.records.studySet.concepts[0].flashcards.map((c) => c.id)).toEqual(["k-begrep-1.fc1", "k-begrep-1.fc3"]);
  });

  it("no progress and no Rounds", () => {
    const result = parseImportFile(fileText((f) => ((f.conceptProgress = []), (f.rounds = []))));
    expect(result.ok).toBe(true);
  });

  it("takes the validators as given (core stays free of Zod)", () => {
    const r = records();
    const id = <T,>(row: unknown) => row as T;
    const result = parseImport(JSON.stringify(buildExport(r)), { note: id, studySet: id, conceptProgress: id, rounds: id });
    expect(result).toEqual({ ok: true, records: r });
  });
});

describe("parseImport: rejected (import.invalid)", () => {
  it("not JSON: random bytes, an empty file", () => {
    rejected(String.fromCharCode(0, 255, 17, 200, 3, 91));
    rejected("");
    rejected("{");
  });

  it("not an object: null, an array, a string", () => {
    rejected("null");
    rejected("[]");
    rejected('"torsa-export"');
  });

  it("wrong format or exportVersion", () => {
    rejected(fileText((f) => (f.format = "x")));
    rejected(fileText((f) => (f.exportVersion = 2)));
    rejected(fileText((f) => (f.exportVersion = "1")));
    rejected(fileText((f) => delete f.format));
  });

  it("a record fails its schema: Note, Study Set, progress row, Round; or a list is missing", () => {
    rejected(fileText((f) => (f.note.schemaVersion = 2)));
    rejected(fileText((f) => delete f.studySet.concepts));
    rejected(fileText((f) => (f.conceptProgress[0].state = "god")));
    rejected(fileText((f) => (f.rounds[0].startedAt = "i går")));
    rejected(fileText((f) => delete f.rounds));
    rejected(fileText((f) => (f.conceptProgress = {})));
    rejected(fileText((f) => (f.studySet.concepts[0].quizQuestions[0].correctIndex = 1.5)));
  });

  it("hash mismatch: a Passage text edited", () => {
    rejected(fileText((f) => (f.note.passages[5].text += " Endret.")));
  });

  it("Demo key: note.noteHash starts with demo:", () => {
    const demo = `demo:${HASH}`;
    const demoKey = `demo:${KEY}`;
    rejected(
      fileText((f) => {
        f.note.noteHash = demo;
        f.note.currentCacheKey = demoKey;
        f.studySet.noteHash = demo;
        f.studySet.cacheKey = demoKey;
        f.conceptProgress[0].noteHash = demo;
        f.rounds[0].noteHash = demo;
      }),
    );
  });

  it("cache key ≠ note.currentCacheKey, or ≠ cacheKey(noteHash, promptVersion, model)", () => {
    rejected(fileText((f) => (f.note.currentCacheKey = `${HASH}:2:other`)));
    rejected(fileText((f) => (f.studySet.model = "other")));
    const wrong = `${HASH}:3:${MODEL}`;
    rejected(fileText((f) => ((f.studySet.cacheKey = wrong), (f.note.currentCacheKey = wrong))));
  });

  it("a child record's noteHash differs from the Note's", () => {
    const other = "b".repeat(64);
    rejected(fileText((f) => (f.studySet.noteHash = other)));
    rejected(fileText((f) => (f.conceptProgress[0].noteHash = other)));
    rejected(fileText((f) => (f.rounds[0].noteHash = other)));
  });

  it("failed Quote Check: a quote edited so it no longer matches", () => {
    rejected(fileText((f) => (f.studySet.concepts[2].flashcards[0].quote = "Avsnitt 3 forklarer et helt annet tema.")));
    rejected(fileText((f) => (f.studySet.summaryPoints[0].quote = "Dette står ikke i notatet i det hele tatt.")));
    rejected(fileText((f) => (f.studySet.concepts[0].quizQuestions[0].passageId = "p9")));
  });

  it("a quote that is not in normalized form", () => {
    rejected(fileText((f) => (f.studySet.concepts[1].flashcards[0].quote = `  ${q(2)}`)));
  });

  it("tampered correctIndex: out of range, negative", () => {
    rejected(fileText((f) => (f.studySet.concepts[0].quizQuestions[0].correctIndex = 4)));
    rejected(fileText((f) => (f.studySet.concepts[0].quizQuestions[0].correctIndex = -1)));
  });

  it("tampered options: a duplicate (dropped by verify), five options, an empty option", () => {
    rejected(fileText((f) => (f.studySet.concepts[0].quizQuestions[0].options = ["A", "A", "C", "D"])));
    rejected(fileText((f) => f.studySet.concepts[0].quizQuestions[0].options.push("E")));
    rejected(fileText((f) => (f.studySet.concepts[0].quizQuestions[0].options[3] = " ")));
  });

  it("floors: a concept, summary point, Flashcard or Quiz Question removed", () => {
    rejected(fileText((f) => f.studySet.concepts.pop()));
    rejected(fileText((f) => f.studySet.summaryPoints.pop()));
    rejected(fileText((f) => (f.studySet.concepts[4].quizQuestions = [])));
  });

  it("concept fields: an ID that does not match the name, a rank, or covered changed", () => {
    rejected(fileText((f) => (f.studySet.concepts[0].name = "Nytt navn")));
    rejected(fileText((f) => (f.studySet.concepts[0].id = "k-annet")));
    rejected(fileText((f) => (f.studySet.concepts[0].centralityRank = 1.5)));
    rejected(fileText((f) => (f.studySet.concepts[0].covered = false)));
    rejected(fileText((f) => (f.studySet.language = "xx")));
  });

  it("item IDs: another concept's prefix, a non-numeric suffix, a duplicate", () => {
    rejected(fileText((f) => (f.studySet.concepts[0].flashcards[0].id = "k-begrep-2.fc1")));
    rejected(fileText((f) => (f.studySet.concepts[0].flashcards[0].id = "k-begrep-1.fcx")));
    rejected(fileText((f) => (f.studySet.concepts[0].flashcards[1].id = "k-begrep-1.fc1")));
    rejected(fileText((f) => (f.studySet.summaryPoints[1].id = "sp1")));
  });
});

/** The set's own question `k-begrep-1.qq1`, as the Round copy stores it (Story 3.3). */
const QQ1_COPY = { id: "k-begrep-1.qq1", ...qq(1) };
const OLD_KEY = cacheKey(HASH, "1", MODEL);

/** A complete Round of an earlier Study Set (history kept by `saveGeneratedNote`), with its own copy. */
function oldRound(file: Record<string, any>): Record<string, any> {
  return {
    ...file.rounds[0],
    roundId: "r0",
    cacheKey: OLD_KEY,
    number: 1,
    conceptIds: ["k-gammel"],
    itemIds: ["k-gammel.fc1", "k-gammel.qq1"],
    optionOrder: { "k-gammel.qq1": [3, 1, 0, 2] },
    answers: [],
    status: "complete",
    completedAt: T1,
    quizQuestions: [{ id: "k-gammel.qq1", question: "Gammel", options: ["A", "B", "C", "D"], correctIndex: 0, passageId: "p6", quote: q(6) }],
  };
}

describe("parseImport: Rounds checked against the Study Set (retro-4 item 23 F2)", () => {
  const withCopy = (f: Record<string, any>) => (f.rounds[0].quizQuestions = [structuredClone(QQ1_COPY)]);

  it("accepted: a Round of the set with its quizQuestions copy", () => {
    expect(parseImportFile(fileText(withCopy)).ok).toBe(true);
  });

  it("accepted: a complete Round of an earlier Study Set with its own copy survives intact", () => {
    const text = fileText((f) => f.rounds.unshift(oldRound(f)));
    const result = parseImportFile(text);
    expect(result.ok).toBe(true);
    expect(result.ok && result.records.rounds[0]).toEqual(JSON.parse(text).rounds[0]);
  });

  it("accepted: a complete Round under the same key with copies and Items of the set it replaced", () => {
    // A same-key replace (regenerate with the same prompt and model) keeps non-active Rounds as they were.
    const text = fileText((f) => f.rounds.unshift({ ...oldRound(f), cacheKey: KEY }));
    const result = parseImportFile(text);
    expect(result.ok).toBe(true);
    expect(result.ok && result.records.rounds[0]).toEqual(JSON.parse(text).rounds[0]);
  });

  it("accepted: an abandoned Round under the same key whose copy differs from the set's question", () => {
    const text = fileText((f) => {
      withCopy(f);
      f.rounds[0].status = "abandoned";
      f.rounds[0].quizQuestions[0].correctIndex = 3;
      f.rounds[0].quizQuestions[0].question = "Eldre formulering";
    });
    expect(parseImportFile(text).ok).toBe(true);
  });

  it("rejected: a same-key history copy with a quote not in the Passages", () => {
    rejected(
      fileText((f) => {
        const round: Record<string, any> = { ...oldRound(f), cacheKey: KEY };
        round.quizQuestions[0].quote = "Dette sitatet finnes ikke i notatet.";
        f.rounds.unshift(round);
      }),
    );
  });

  it("rejected: an active Round's copied question differs from the set's (correctIndex, option, quote)", () => {
    rejected(fileText((f) => (withCopy(f), (f.rounds[0].quizQuestions[0].correctIndex = 2))));
    rejected(fileText((f) => (withCopy(f), (f.rounds[0].quizQuestions[0].options[0] = "Z"))));
    rejected(fileText((f) => (withCopy(f), (f.rounds[0].quizQuestions[0].quote = q(2)))));
  });

  it("rejected: the copies are not exactly the Round's quiz Items in Item order", () => {
    rejected(fileText((f) => (f.rounds[0].quizQuestions = [])));
    const qq2 = { id: "k-begrep-2.qq1", ...qq(2) };
    rejected(fileText((f) => (f.rounds[0].quizQuestions = [structuredClone(QQ1_COPY), qq2])));
    rejected(
      fileText((f) => {
        f.rounds[0].itemIds.push("k-begrep-2.qq1");
        f.rounds[0].optionOrder["k-begrep-2.qq1"] = [0, 1, 2, 3];
        f.rounds[0].quizQuestions = [qq2, structuredClone(QQ1_COPY)];
      }),
    );
  });

  it("rejected: an Item that is not in the set", () => {
    rejected(fileText((f) => (f.rounds[0].itemIds[0] = "k-begrep-1.fc2")));
    rejected(fileText((f) => f.rounds[0].itemIds.push("k-begrep-9.fc1")));
  });

  it("rejected: optionOrder not a permutation of 0…3, a key not in the Round, a quiz Item without one", () => {
    rejected(fileText((f) => (f.rounds[0].optionOrder["k-begrep-1.qq1"] = [0, 0, 1, 2])));
    rejected(fileText((f) => (f.rounds[0].optionOrder["k-begrep-1.qq1"] = [0, 1, 2])));
    rejected(fileText((f) => (f.rounds[0].optionOrder["k-begrep-1.qq1"] = [0, 1, 2, 4])));
    rejected(fileText((f) => (f.rounds[0].optionOrder["k-begrep-2.qq1"] = [0, 1, 2, 3])));
    rejected(fileText((f) => (f.rounds[0].optionOrder = {})));
  });

  it("rejected: an active Round of an earlier Study Set", () => {
    rejected(fileText((f) => f.rounds.unshift({ ...oldRound(f), status: "active", completedAt: null })));
  });

  it("rejected: an earlier set's copy with a quote not in the Passages, three options, an empty option, correctIndex 4", () => {
    const edit = (change: (qq: Record<string, any>) => void) =>
      fileText((f) => {
        const round = oldRound(f);
        change(round.quizQuestions[0]);
        f.rounds.unshift(round);
      });
    rejected(edit((qq) => (qq.quote = "Dette sitatet finnes ikke i notatet.")));
    rejected(edit((qq) => (qq.passageId = "p9")));
    rejected(edit((qq) => qq.options.pop()));
    rejected(edit((qq) => (qq.options[2] = " ")));
    rejected(edit((qq) => (qq.correctIndex = 4)));
  });

  it("rejected: an earlier set's Round with a bad optionOrder", () => {
    rejected(fileText((f) => f.rounds.unshift({ ...oldRound(f), optionOrder: { "k-gammel.qq1": [1, 1, 2, 3] } })));
    rejected(fileText((f) => f.rounds.unshift({ ...oldRound(f), optionOrder: {} })));
    rejected(
      fileText((f) => f.rounds.unshift({ ...oldRound(f), optionOrder: { "k-gammel.qq1": [0, 1, 2, 3], "k-annet.qq1": [0, 1, 2, 3] } })),
    );
  });
});

describe("exportFileName", () => {
  it("the title plus .json", () => {
    expect(exportFileName("Forelesning 7 – normalformer")).toBe("Forelesning 7 – normalformer.json");
  });

  it("characters invalid in file names are replaced", () => {
    expect(exportFileName('a/b\\c:d*e?f"g<h>i|j')).toBe("a_b_c_d_e_f_g_h_i_j.json");
    expect(exportFileName(`tab${String.fromCharCode(9)}slutt`)).toBe("tab_slutt.json");
  });

  it("trailing dots and spaces are dropped; an empty title falls back", () => {
    expect(exportFileName("Notat. ")).toBe("Notat.json");
    expect(exportFileName("")).toBe("torsa-export.json");
    expect(exportFileName("...")).toBe("torsa-export.json");
  });
});
