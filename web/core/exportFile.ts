// Story 4.5 (FR-22, AD-21, D-37): the progress export file. Pure. `buildExport` writes one Note's four
// record types as `torsa-export` JSON; `parseImport` runs every import check before anything is written.
// The record schemas live in storage/ (Zod), so the caller passes them in as `ImportValidators`.
import { cacheKey, isDemoKey } from "./ids";
import { noteHash } from "./noteHash";
import type { Round } from "./round";
import type { Note, Passage, RawStudySet, VerifiedQuizQuestion, VerifiedStudySet } from "./types";
import { quoteCheck, verifyStudySet } from "./verifyStudySet";

export const EXPORT_FORMAT = "torsa-export";
export const EXPORT_VERSION = 1;

/** The `studySet` record as stored: the `VerifiedStudySet` with its Note's `noteHash`. */
type StoredSet = VerifiedStudySet & { noteHash: string };
type Child = { noteHash: string };
/** The Round fields the import checks (retro-4 item 23 F2). */
type RoundChild = Child & Pick<Round, "cacheKey" | "status" | "itemIds" | "optionOrder" | "quizQuestions">;

/** One Note's records, as stored (Note, its current Study Set, its progress rows and its Rounds). */
export type ExportRecords<N extends Note = Note, S extends StoredSet = StoredSet, P extends Child = Child, R extends Child = Child> = {
  note: N;
  studySet: S;
  conceptProgress: P[];
  rounds: R[];
};

export type ExportFile<N extends Note = Note, S extends StoredSet = StoredSet, P extends Child = Child, R extends Child = Child> = {
  format: typeof EXPORT_FORMAT;
  exportVersion: typeof EXPORT_VERSION;
} & ExportRecords<N, S, P, R>;

/** Per record type: the validated record, or null when the row fails its schema. */
export type ImportValidators<N extends Note, S extends StoredSet, P extends Child, R extends Child> = {
  note: (row: unknown) => N | null;
  studySet: (row: unknown) => S | null;
  conceptProgress: (row: unknown) => P | null;
  rounds: (row: unknown) => R | null;
};

export type ImportResult<N extends Note, S extends StoredSet, P extends Child, R extends Child> =
  | { ok: true; records: ExportRecords<N, S, P, R> }
  | { ok: false };

export function buildExport<N extends Note, S extends StoredSet, P extends Child, R extends Child>(
  records: ExportRecords<N, S, P, R>,
): ExportFile<N, S, P, R> {
  const { note, studySet, conceptProgress, rounds } = records;
  return { format: EXPORT_FORMAT, exportVersion: EXPORT_VERSION, note, studySet, conceptProgress, rounds };
}

/** Characters Windows, macOS or Linux reject in a file name; control characters are replaced too. */
const INVALID_FILE_CHARS = '<>:"/\\|?*';

/**
 * The export's file name: the Note title with every character invalid in file names replaced by `_`,
 * trailing dots and spaces dropped (Windows), plus `.json`. An empty result falls back to `torsa-export`.
 */
export function exportFileName(title: string): string {
  const safe = [...title]
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 || INVALID_FILE_CHARS.includes(ch) ? "_" : ch))
    .join("")
    .trim()
    .replace(/[. ]+$/, "");
  return `${safe === "" ? EXPORT_FORMAT : safe}.json`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sameStrings(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/** `id` is `{prefix}{n}` with n a positive integer (no leading zero). */
function hasPrefix(id: string, prefix: string): boolean {
  return id.startsWith(prefix) && /^[1-9][0-9]*$/.test(id.slice(prefix.length));
}

/** The Quiz Question contract the Proxy enforces (`schemas.py` › QuizQuestion): four options, `correctIndex` 0–3. */
const QUIZ_OPTIONS = 4;

/**
 * Re-verify (spec Design Notes): the Study Set mapped back to a `RawStudySet` in its stored order and run
 * through `verifyStudySet`. It must pass the floors, keep every item (no Quote Check drop) and give the same
 * concept IDs, names, ranks, `covered`, texts and quotes. Item IDs are compared by concept prefix only and
 * must be unique, since the stored IDs come from the original raw positions (`fc1`, `fc3`).
 */
function reverifies(set: VerifiedStudySet, passages: readonly Passage[]): boolean {
  for (const c of set.concepts) {
    for (const qq of c.quizQuestions) {
      const inRange = Number.isInteger(qq.correctIndex) && qq.correctIndex >= 0 && qq.correctIndex < qq.options.length;
      if (qq.options.length !== QUIZ_OPTIONS || !inRange || qq.options.some((o) => o.trim() === "")) return false;
    }
  }
  const raw: RawStudySet = {
    concepts: set.concepts.map((c) => ({
      name: c.name,
      centralityRank: c.centralityRank,
      flashcards: c.flashcards.map(({ front, back, passageId, quote }) => ({ front, back, passageId, quote })),
      quizQuestions: c.quizQuestions.map(({ question, options, correctIndex, passageId, quote }) => ({
        question,
        options: [...options],
        correctIndex,
        passageId,
        quote,
      })),
    })),
    summaryPoints: set.summaryPoints.map(({ text, passageId, quote }) => ({ text, passageId, quote })),
    language: set.language,
    model: set.model,
    promptVersion: set.promptVersion,
  };
  const result = verifyStudySet(raw, passages);
  if (!result.ok) return false;
  const verified = result.set;
  if (verified.language !== set.language || verified.cacheKey !== set.cacheKey) return false;
  if (verified.concepts.length !== set.concepts.length || verified.summaryPoints.length !== set.summaryPoints.length) {
    return false;
  }

  const itemIds = new Set<string>();
  const freshId = (id: string) => {
    if (itemIds.has(id)) return false;
    itemIds.add(id);
    return true;
  };
  const conceptsMatch = set.concepts.every((stored, i) => {
    const v = verified.concepts[i];
    if (
      v.id !== stored.id ||
      v.name !== stored.name ||
      v.centralityRank !== stored.centralityRank ||
      v.covered !== stored.covered ||
      v.flashcards.length !== stored.flashcards.length ||
      v.quizQuestions.length !== stored.quizQuestions.length
    ) {
      return false;
    }
    const cardsMatch = stored.flashcards.every((fc, j) => {
      const vf = v.flashcards[j];
      return (
        hasPrefix(fc.id, `${stored.id}.fc`) &&
        freshId(fc.id) &&
        vf.front === fc.front &&
        vf.back === fc.back &&
        vf.passageId === fc.passageId &&
        vf.quote === fc.quote
      );
    });
    const questionsMatch = stored.quizQuestions.every((qq, j) => {
      const vq = v.quizQuestions[j];
      return (
        hasPrefix(qq.id, `${stored.id}.qq`) &&
        freshId(qq.id) &&
        vq.question === qq.question &&
        sameStrings(vq.options, qq.options) &&
        vq.correctIndex === qq.correctIndex &&
        vq.passageId === qq.passageId &&
        vq.quote === qq.quote
      );
    });
    return cardsMatch && questionsMatch;
  });
  if (!conceptsMatch) return false;

  return set.summaryPoints.every((sp, i) => {
    const v = verified.summaryPoints[i];
    return hasPrefix(sp.id, "sp") && freshId(sp.id) && v.text === sp.text && v.passageId === sp.passageId && v.quote === sp.quote;
  });
}

/** Plain JSON values equal: same type, same keys, same values (arrays in order). */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (!isObject(a) || !isObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}

/** `order` is a permutation of `0…QUIZ_OPTIONS-1`. */
function isOptionPermutation(order: readonly number[] | undefined): boolean {
  if (!order || order.length !== QUIZ_OPTIONS) return false;
  return [...order].sort((x, y) => x - y).every((v, i) => v === i);
}

/** `optionOrder` has exactly `quizIds` as keys, each a permutation of `0…3`. */
function optionOrderMatches(optionOrder: Record<string, number[]>, quizIds: readonly string[]): boolean {
  const keys = Object.keys(optionOrder);
  return (
    new Set(quizIds).size === quizIds.length &&
    keys.length === quizIds.length &&
    quizIds.every((id) => Object.hasOwn(optionOrder, id) && isOptionPermutation(optionOrder[id]))
  );
}

/** A Quiz Question Item ID (`{conceptId}.qq{n}`, `core/ids` › `quizQuestionId`). */
const QUIZ_ITEM_ID = /\.qq[1-9][0-9]*$/;

/**
 * Retro-4 item 23 F2: every Round checked by status before anything is written.
 * An `active` Round belongs to the file's Study Set (a replace always abandons active Rounds): its
 * `cacheKey` is the set's; every Item is an item of the set; its `quizQuestions` copy, when present,
 * deep-equals the set's questions and is exactly its quiz Items in Item order; `optionOrder` has exactly
 * those quiz IDs as keys, each a permutation of `0…3`.
 * Any other Round is history: a replace keeps it with the copies and Items of the set it was composed
 * from, under a new or the same `cacheKey`. Each copied question passes the Quote Check against the
 * Note's Passages, with four non-empty options and `correctIndex` 0–3; `optionOrder` as above for its
 * quiz Items (Item IDs of the `.qq{n}` form).
 */
function roundsMatch(rounds: readonly RoundChild[], set: VerifiedStudySet, passages: readonly Passage[]): boolean {
  const cards = new Set(set.concepts.flatMap((c) => c.flashcards.map((fc) => fc.id)));
  const questions = new Map<string, VerifiedQuizQuestion>(
    set.concepts.flatMap((c) => c.quizQuestions.map((qq) => [qq.id, qq] as const)),
  );
  const passagesById = new Map(passages.map((p) => [p.id, p] as const));

  return rounds.every((round) => {
    if (round.status === "active") {
      if (round.cacheKey !== set.cacheKey) return false;
      if (!round.itemIds.every((id) => cards.has(id) || questions.has(id))) return false;
      const quizIds = round.itemIds.filter((id) => questions.has(id));
      if (round.quizQuestions !== undefined) {
        if (!sameStrings(round.quizQuestions.map((qq) => qq.id), quizIds)) return false;
        if (!round.quizQuestions.every((qq) => deepEqual(qq, questions.get(qq.id)))) return false;
      }
      return optionOrderMatches(round.optionOrder, quizIds);
    }
    const copiesValid = (round.quizQuestions ?? []).every(
      (qq) =>
        qq.options.length === QUIZ_OPTIONS &&
        qq.options.every((o) => o.trim() !== "") &&
        Number.isInteger(qq.correctIndex) &&
        qq.correctIndex >= 0 &&
        qq.correctIndex < QUIZ_OPTIONS &&
        quoteCheck(qq.passageId, qq.quote, passagesById) === qq.quote,
    );
    return copiesValid && optionOrderMatches(round.optionOrder, round.itemIds.filter((id) => QUIZ_ITEM_ID.test(id)));
  });
}

/**
 * Every import check (spec › Always) before anything is written. Not ok when: the text is not JSON, or
 * `format` / `exportVersion` is wrong; a record fails its schema (`validate`); the Note key is a Demo key;
 * `noteHash(note.passages)` ≠ `note.noteHash`; `studySet.cacheKey` ≠ `note.currentCacheKey` or ≠
 * `cacheKey(noteHash, promptVersion, model)`; any child record's `noteHash` ≠ the Note's; the Study Set
 * fails the re-verify; or a Round fails its status check (`roundsMatch`). On success the records are the
 * validated ones, item IDs as in the file.
 */
export function parseImport<N extends Note, S extends StoredSet, P extends Child, R extends RoundChild>(
  text: string,
  validate: ImportValidators<N, S, P, R>,
): ImportResult<N, S, P, R> {
  const invalid = { ok: false } as const;
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return invalid;
  }
  if (!isObject(file) || file.format !== EXPORT_FORMAT || file.exportVersion !== EXPORT_VERSION) return invalid;
  if (!Array.isArray(file.conceptProgress) || !Array.isArray(file.rounds)) return invalid;

  const note = validate.note(file.note);
  const studySet = validate.studySet(file.studySet);
  if (!note || !studySet) return invalid;
  const conceptProgress: P[] = [];
  for (const row of file.conceptProgress) {
    const parsed = validate.conceptProgress(row);
    if (!parsed) return invalid;
    conceptProgress.push(parsed);
  }
  const rounds: R[] = [];
  for (const row of file.rounds) {
    const parsed = validate.rounds(row);
    if (!parsed) return invalid;
    rounds.push(parsed);
  }

  const hash = note.noteHash;
  if (isDemoKey(hash) || noteHash(note.passages) !== hash) return invalid;
  if (studySet.cacheKey !== note.currentCacheKey) return invalid;
  if (studySet.cacheKey !== cacheKey(hash, studySet.promptVersion, studySet.model)) return invalid;
  if ([studySet, ...conceptProgress, ...rounds].some((row) => row.noteHash !== hash)) return invalid;
  if (!reverifies(studySet, note.passages)) return invalid;
  if (!roundsMatch(rounds, studySet, note.passages)) return invalid;

  return { ok: true, records: { note, studySet, conceptProgress, rounds } };
}
