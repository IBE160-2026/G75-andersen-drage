// Record migrations (AD-10, Story 3.7). A `schemaVersion` bump needs one tested step `vN → vN+1` per store
// here; every read runs `migrateRecord` (via `parseRecord` in records.ts) before Zod validation. Version 1 is the only shipped
// version, so the registry is empty. A migrated record is stored in its new shape by the next normal write.
import type { StoreName } from "./records";

/** One step: takes a record at version N and returns its fields at version N + 1 (`schemaVersion` is set here). */
export type Migration = (record: Record<string, unknown>) => Record<string, unknown>;
/** Per store, keyed by the version a step migrates from. */
export type MigrationRegistry = Partial<Record<StoreName, Readonly<Record<number, Migration>>>>;

export const MIGRATIONS: MigrationRegistry = {};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * `raw` at `target`: chains the registry's steps from its `schemaVersion`. Anything that cannot be
 * migrated (not an object, a missing, non-integer or newer version, a gap in the chain, a throwing step)
 * comes back unchanged, so the caller's schema rejects it and the Note is reset.
 */
export function migrateRecord(
  store: StoreName,
  raw: unknown,
  target: number,
  registry: MigrationRegistry = MIGRATIONS,
): unknown {
  if (!isRecord(raw)) return raw;
  const from = raw.schemaVersion;
  if (typeof from !== "number" || !Number.isInteger(from) || from >= target) return raw;
  const steps = registry[store];
  let record = raw;
  try {
    for (let version = from; version < target; version++) {
      const step = steps?.[version];
      if (!step) return raw;
      record = { ...step(record), schemaVersion: version + 1 };
    }
  } catch {
    return raw;
  }
  return record;
}
