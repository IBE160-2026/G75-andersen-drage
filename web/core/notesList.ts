// Story 3.1: 'Dine notater' (FR-25, AD-10). Which stored Notes Start lists, in which order, and the
// `row.lastPractised` meta line of each row. Pure: `now` is passed in.
import { isDemoKey } from "./ids";
import type { Note } from "./types";

type ListedNote = Pick<Note, "noteHash" | "title" | "lastPractisedAt">;

/**
 * Only the current mode's Notes (decided by Tor 2026-11-29, option B): Demo Mode on → only `demo:` Note
 * keys, off → only live keys.
 */
export function notesForMode<T extends Pick<Note, "noteHash">>(notes: readonly T[], demoMode: boolean): T[] {
  return notes.filter((note) => isDemoKey(note.noteHash) === demoMode);
}

const collator = new Intl.Collator("nb");

/** A practised Note's time, or null when never practised. An unparseable timestamp sorts as the oldest practised. */
function practisedTime(note: ListedNote): number | null {
  if (note.lastPractisedAt === null) return null;
  const time = Date.parse(note.lastPractisedAt);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

/**
 * `lastPractisedAt` newest first, never practised last; ties by title (`localeCompare` "nb"), then by
 * `noteHash`. Returns a new array.
 */
export function sortNotes<T extends ListedNote>(notes: readonly T[]): T[] {
  return [...notes].sort(byPractised);
}

/** The `sortNotes` order of two Notes. */
function byPractised(a: ListedNote, b: ListedNote): number {
  const ta = practisedTime(a);
  const tb = practisedTime(b);
  if (ta !== tb) {
    if (ta === null) return 1;
    if (tb === null) return -1;
    return tb - ta;
  }
  return collator.compare(a.title, b.title) || (a.noteHash < b.noteHash ? -1 : a.noteHash > b.noteHash ? 1 : 0);
}

/** Story 4.2 (FR-27): the Importance Levels, 1 = most important. */
export const IMPORTANCE_LEVELS = [1, 2, 3] as const;
export type ImportanceLevel = (typeof IMPORTANCE_LEVELS)[number];

/** Story 4.2: whether `value` is one of the Importance Levels. */
export const isImportanceLevel = (value: number): value is ImportanceLevel =>
  (IMPORTANCE_LEVELS as readonly number[]).includes(value);

/**
 * Story 4.2 ('Dine notater' with features.importance on): Importance Level first (1 first), then the
 * `sortNotes` order. The level orders the list only; Arkiv and the export list keep `sortNotes`. Returns a new array.
 */
export function sortNotesByImportance<T extends ListedNote & Pick<Note, "importanceLevel">>(notes: readonly T[]): T[] {
  return [...notes].sort((a, b) => a.importanceLevel - b.importanceLevel || byPractised(a, b));
}

/**
 * Story 4.3 (EXPERIENCE.md › Focus management, archive / restore / delete): after `removedId` leaves the list
 * `ids` (in display order, before the removal), focus goes to the next row, else the previous one; null means
 * the list is now empty (or `removedId` was not in it), so focus goes to the list's `h1`.
 */
export function focusTargetAfterRemoval<T>(ids: readonly T[], removedId: T): T | null {
  const index = ids.indexOf(removedId);
  if (index === -1) return null;
  return ids[index + 1] ?? ids[index - 1] ?? null;
}

export type LastPractisedKey =
  | "row.lastPractised.today"
  | "row.lastPractised.yesterday"
  | "row.lastPractised.days"
  | "row.lastPractised.never";

/** A message key with its values; the same shape as i18n's `FormattedMessage` (core/ does not import i18n). */
export type LastPractisedMessage = { key: LastPractisedKey; vars: Record<string, string> };

const DAY_MS = 24 * 60 * 60 * 1000;

/** `date`'s local calendar day as an exact day number: its local Y-M-D read as a UTC date, so no UTC offset or DST shift enters. */
function localDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

/**
 * `row.lastPractised`: days = the local calendar-date difference between `iso` and `now` (23:50 yesterday
 * at 00:10 today is "i går"). Never practised (`null`) → `never`; a future or unparseable timestamp → `today`.
 */
export function lastPractisedLabel(iso: string | null, now: Date): LastPractisedMessage {
  if (iso === null) return { key: "row.lastPractised.never", vars: {} };
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return { key: "row.lastPractised.today", vars: {} };
  const days = localDay(now) - localDay(then);
  if (days <= 0) return { key: "row.lastPractised.today", vars: {} };
  if (days === 1) return { key: "row.lastPractised.yesterday", vars: {} };
  return { key: "row.lastPractised.days", vars: { n: String(days) } };
}
