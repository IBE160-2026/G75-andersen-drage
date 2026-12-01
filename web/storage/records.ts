// Record base (epic-3 retro item 20): store names, key paths, the record schemas and types, and the
// shared result helpers. Imports nothing from the other storage modules except `migrate.ts`, which takes
// only a type back from here. db.ts re-exports the public names.
import type { DBSchema } from "idb";
import { z } from "zod";
import type { ConceptProgress, Round } from "../core/round";
import type { Note, VerifiedStudySet } from "../core/types";
import { migrateRecord } from "./migrate";

export const DB_NAME = "torsa";
export const DB_VERSION = 1;
export const RECORD_SCHEMA_VERSION = 1;

/** All four AD-21 stores exist from version 1; `conceptProgress` and `rounds` are filled by Epic 2. */
export const STORES = ["notes", "studySets", "conceptProgress", "rounds"] as const;
export type StoreName = (typeof STORES)[number];

export const KEY_PATHS: Record<StoreName, string | string[]> = {
  notes: "noteHash",
  studySets: "cacheKey",
  conceptProgress: ["noteHash", "keyConceptId"],
  rounds: "roundId",
};

// ---- Record schemas (validated on read). Unknown top-level fields are kept, as in settings.ts. ----

const PassageSchema = z.object({ id: z.string(), text: z.string() });
const QuoteRef = { passageId: z.string(), quote: z.string() };
const QuizQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().int(),
  ...QuoteRef,
});

export const NoteRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  noteHash: z.string().min(1),
  title: z.string(),
  sourceType: z.enum(["txt", "md", "docx", "pdf", "paste"]),
  wordCount: z.number().int().nonnegative(),
  passages: z.array(PassageSchema),
  normalizationVersion: z.number().int(),
  currentCacheKey: z.string().min(1),
  archived: z.boolean(),
  importanceLevel: z.number().int().min(1).max(3),
  lastPractisedAt: z.string().nullable(),
});

export const StudySetRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  noteHash: z.string().min(1),
  cacheKey: z.string().min(1),
  model: z.string(),
  promptVersion: z.string(),
  language: z.string(),
  summaryPoints: z.array(z.object({ id: z.string(), text: z.string(), ...QuoteRef })),
  concepts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      centralityRank: z.number().int(),
      covered: z.boolean(),
      flashcards: z.array(z.object({ id: z.string(), front: z.string(), back: z.string(), ...QuoteRef })),
      quizQuestions: z.array(QuizQuestionSchema),
    }),
  ),
});

/** ISO 8601 UTC (`…Z`): `lastShownAt` is compared as a string, so the format must be fixed. */
const Timestamp = z.iso.datetime();

export const ConceptProgressRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  noteHash: z.string().min(1),
  keyConceptId: z.string().min(1),
  state: z.enum(["new", "shaky", "known"]),
  lastShownAt: Timestamp.nullable(),
  lastUsedQuizQuestionId: z.string().nullable(),
});

export const RoundRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  roundId: z.string().min(1),
  noteHash: z.string().min(1),
  cacheKey: z.string().min(1),
  number: z.number().int().positive(),
  review: z.boolean(),
  conceptIds: z.array(z.string()),
  itemIds: z.array(z.string()),
  optionOrder: z.record(z.string(), z.array(z.number().int().nonnegative())),
  // A Flashcard mark (Story 2.2) or a Quiz answer (Story 2.3, `choice` = the original option index).
  answers: z.array(
    z.union([
      z.looseObject({ itemId: z.string(), knew: z.boolean(), answeredAt: Timestamp }),
      z.looseObject({ itemId: z.string(), choice: z.number().int().nonnegative(), answeredAt: Timestamp }),
    ]),
  ),
  status: z.enum(["active", "complete", "abandoned"]),
  startedAt: Timestamp,
  completedAt: Timestamp.nullable(),
  // Story 3.3 (F1): the Round's own copy of its Quiz Questions, in Round order. Optional, so no
  // schemaVersion bump; a Round stored before 3.3 has none and reads its questions from the Study Set.
  quizQuestions: z.array(QuizQuestionSchema).optional(),
  // Story 4.6 (D-34): true on a Panic Round. Optional, so no schemaVersion bump; older Rounds have none.
  panic: z.boolean().optional(),
});

export type NoteRecord = Note & { schemaVersion: typeof RECORD_SCHEMA_VERSION };
export type StudySetRecord = VerifiedStudySet & { schemaVersion: typeof RECORD_SCHEMA_VERSION; noteHash: string };
export type ConceptProgressRecord = ConceptProgress & { schemaVersion: typeof RECORD_SCHEMA_VERSION };
export type RoundRecord = Round & { schemaVersion: typeof RECORD_SCHEMA_VERSION };

// Compile-time: the schemas' output is the stored shape, so a field added to core/types.ts must be added here.
const _noteSchemaMatches: z.ZodType<NoteRecord> = NoteRecordSchema;
const _studySetSchemaMatches: z.ZodType<StudySetRecord> = StudySetRecordSchema;
const _progressSchemaMatches: z.ZodType<ConceptProgressRecord> = ConceptProgressRecordSchema;
const _roundSchemaMatches: z.ZodType<RoundRecord> = RoundRecordSchema;
void _noteSchemaMatches;
void _studySetSchemaMatches;
void _progressSchemaMatches;
void _roundSchemaMatches;

export interface TorsaDb extends DBSchema {
  notes: { key: string; value: NoteRecord; indexes: { noteHash: string } };
  studySets: { key: string; value: StudySetRecord; indexes: { noteHash: string } };
  conceptProgress: { key: [string, string]; value: ConceptProgressRecord; indexes: { noteHash: string } };
  rounds: { key: string; value: RoundRecord; indexes: { noteHash: string } };
}

const SCHEMAS = {
  notes: NoteRecordSchema,
  studySets: StudySetRecordSchema,
  conceptProgress: ConceptProgressRecordSchema,
  rounds: RoundRecordSchema,
} as const;

/** Story 3.7 (AD-10): every stored row is migrated to the current `schemaVersion`, then validated. */
type RecordOf = { notes: NoteRecord; studySets: StudySetRecord; conceptProgress: ConceptProgressRecord; rounds: RoundRecord };

export function parseRecord<S extends StoreName>(store: S, row: unknown): z.ZodSafeParseResult<RecordOf[S]> {
  const schema = SCHEMAS[store] as unknown as z.ZodType<RecordOf[S]>;
  return schema.safeParse(migrateRecord(store, row, RECORD_SCHEMA_VERSION));
}

/** Message keys only (AD-16). A failed read or write is shown as `err.generation`. */
export type StorageResult<T> = { ok: true; value: T } | { ok: false; code: "err.generation" };
export const FAILED = { ok: false, code: "err.generation" } as const;
/** Same shape as FAILED; `withDb` tells them apart by identity and switches to memory (Story 3.7). */
export const QUOTA = { ok: false, code: "err.generation" } as const;

function isQuota(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "QuotaExceededError";
}

/** A failed transaction's result: QUOTA when the disk is full (the error or the transaction's own error). */
export function failure(error: unknown, tx?: { error?: unknown }): typeof FAILED | typeof QUOTA {
  let txError: unknown = null;
  try {
    txError = tx?.error ?? null;
  } catch {
    // Reading `error` on a live transaction can throw in some engines.
  }
  return isQuota(error) || isQuota(txError) ? QUOTA : FAILED;
}

/**
 * A put can throw synchronously (DataError, DataCloneError) without aborting the transaction, so abort it
 * here; nothing it queued is then written. Silences the pending requests, which reject on abort.
 */
export async function abortQuietly(tx: { abort(): void; done: Promise<void> }, pending: Promise<unknown>[]): Promise<void> {
  for (const p of pending) p.catch(() => {});
  try {
    tx.abort();
  } catch {
    // Already aborted or finished.
  }
  await tx.done.catch(() => {});
}

/** The stores whose rows carry a Note's `noteHash` besides `notes` itself. */
export const CHILD_STORES = ["studySets", "conceptProgress", "rounds"] as const;

/**
 * Epic-3 retro item 17 (D-35): a record written by newer code: an object whose `schemaVersion` is an integer
 * above `RECORD_SCHEMA_VERSION`. Such a Note is skipped (left alone), never reset, so older code never
 * deletes newer data.
 */
export function isNewerRecord(row: unknown): boolean {
  if (typeof row !== "object" || row === null || Array.isArray(row)) return false;
  const version = (row as { schemaVersion?: unknown }).schemaVersion;
  return typeof version === "number" && Number.isInteger(version) && version > RECORD_SCHEMA_VERSION;
}
