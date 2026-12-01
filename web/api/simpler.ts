// POST /api/simpler (Story 3.6; FR-16, FR-23, AD-6, AD-11, AD-20, NFR-4, NFR-5). Never throws, never retries.
// Order: mode from the Note key, send gate from freshly read settings → single-flight per mode, Note Hash
// and Item ID (epic-3 retro F2) → POST with a 20 s browser timeout merged with the caller's signal →
// guarded parse of the SimplerExplanation.
// Every failure is `simpler.fail`: the screen then shows the Item's own Quote.
import { z } from "zod";
import { canSend, type SendMode } from "../core/gate";
import { bareNoteHash, isDemoKey } from "../core/ids";
import type { SimplerRequestItem } from "../core/simpler";
import { readSettings } from "../storage/settings";
import type { components } from "./schema";
import type { Status } from "./status";

export type SimplerExplanation = components["schemas"]["SimplerExplanation"];
type SimplerRequest = components["schemas"]["SimplerRequest"];
type Passage = components["schemas"]["Passage"];

/** NFR-4: the Proxy gives the model 15 s; the browser gives up after 20 s. */
export const SIMPLER_TIMEOUT_MS = 20_000;

export type SimplerResult = { ok: true; explanation: SimplerExplanation } | { ok: false; code: "simpler.fail" };

const FAILED: SimplerResult = { ok: false, code: "simpler.fail" };

/** Runtime guard for the contract type; typed against schema.d.ts so the two cannot drift silently. */
const SimplerExplanationSchema: z.ZodType<SimplerExplanation> = z.object({
  text: z.string(),
  passageId: z.string(),
  quote: z.string(),
  language: z.string(),
  model: z.string(),
  promptVersion: z.string(),
});

type RequestOptions = {
  /** The stored Note key (`note.noteHash`): a `demo:` prefix makes the request a demo one (epic-3 retro F2). */
  noteKey: string;
  itemId: string;
  /** The Item's own Passage and the Item; never sent for a demo Note (D-21). */
  passage: Passage;
  item: SimplerRequestItem;
  /** The settled status from `useAppSettings().waitForStatus()`; null counts as no key. */
  status: Status | null;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

const pending = new Map<string, Promise<SimplerResult>>();

/** Live or demo by the Note, not by the Demo Mode setting (epic-3 retro F2). */
function noteMode(noteKey: string): SendMode {
  return isDemoKey(noteKey) ? "demo" : "live";
}

/** True when the gate's answer for this Note depends on /api/status: a live Note with Consent accepted. */
export function simplerNeedsStatus(noteKey: string): boolean {
  return noteMode(noteKey) === "live" && readSettings().consent === "accepted";
}

/**
 * One Simpler Explanation, live or demo by the Note key. A second call for the same mode, Note and Item
 * ID while one is in flight returns the pending promise (no second request). Aborting the caller's signal
 * aborts the request and frees the Item ID. A closed gate, a network error, a timeout, any non-2xx and an
 * invalid body all resolve to `simpler.fail`.
 */
export function requestSimpler({
  noteKey,
  itemId,
  passage,
  item,
  status,
  signal,
  fetchImpl = fetch,
  timeoutMs = SIMPLER_TIMEOUT_MS,
}: RequestOptions): Promise<SimplerResult> {
  const mode = noteMode(noteKey);
  const noteHash = bareNoteHash(noteKey);
  if (!canSend(readSettings(), status, mode).ok) return Promise.resolve(FAILED);
  if (signal?.aborted) return Promise.resolve(FAILED);

  const flightKey = `${mode}:${noteHash}:${itemId}`;
  const inFlight = pending.get(flightKey);
  if (inFlight) return inFlight;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const release = () => {
    if (pending.get(flightKey) === promise) pending.delete(flightKey);
  };
  const onAbort = () => {
    release();
    controller.abort();
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  // A demo Note sends no Note text (D-21): the Proxy finds the Fixture entry by Note Hash and Item ID.
  const body: SimplerRequest =
    mode === "demo"
      ? { mode, noteHash, itemId, passage: null, item: null }
      : {
          mode,
          noteHash,
          itemId,
          passage: { id: passage.id, text: passage.text },
          item: { question: item.question, answer: item.answer, quote: item.quote },
        };
  const promise: Promise<SimplerResult> = post(fetchImpl, body, controller.signal).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
    release();
  });
  pending.set(flightKey, promise);
  return promise;
}

async function post(fetchImpl: typeof fetch, body: SimplerRequest, signal: AbortSignal): Promise<SimplerResult> {
  try {
    const res = await fetchImpl("/api/simpler", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) return FAILED;
    const parsed = SimplerExplanationSchema.safeParse(await res.json());
    if (signal.aborted) return FAILED;
    return parsed.success ? { ok: true, explanation: parsed.data } : FAILED;
  } catch {
    // Network error, abort (caller or timeout), non-JSON body.
    return FAILED;
  }
}
