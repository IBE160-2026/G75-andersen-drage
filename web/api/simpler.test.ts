// Story 3.6: the Explain Simpler client (gate, single-flight, 20 s abort, every error → simpler.fail, demo body).
// Epic-3 retro F2: the mode comes from the Note key, and single-flight is keyed per Note.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Settings } from "../storage/settings";
import { requestSimpler, SIMPLER_TIMEOUT_MS, simplerNeedsStatus, type SimplerExplanation } from "./simpler";
import type { Status } from "./status";

let settings: Settings = { schemaVersion: 1, consent: "accepted" };
vi.mock("../storage/settings", () => ({ readSettings: () => settings }));

const STATUS: Status = { keyConfigured: true, model: "m", provider: "OpenRouter", promptVersion: "2" };
const HASH = "a".repeat(64);
const DEMO_KEY = `demo:${HASH}`;
const PASSAGE = { id: "p1", text: "Fotosyntese er prosessen der planter lager sukker." };
const ITEM = { question: "Hva?", answer: "Sukker.", quote: "prosessen der planter lager sukker" };
const EXPLANATION: SimplerExplanation = {
  text: "Planter lager mat.",
  passageId: "p1",
  quote: ITEM.quote,
  language: "nb",
  model: "m",
  promptVersion: "1",
};
const FAIL = { ok: false, code: "simpler.fail" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let n = 0;
/** A fresh Item ID per test, so the module's single-flight map never leaks between tests. */
const itemId = () => `k-a.fc${++n}`;

const hanging = () =>
  vi.fn<typeof fetch>(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }),
  );

const call = (fetchImpl: typeof fetch, extra: Partial<Parameters<typeof requestSimpler>[0]> = {}) =>
  requestSimpler({ noteKey: HASH, itemId: itemId(), passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl, ...extra });

beforeEach(() => {
  settings = { schemaVersion: 1, consent: "accepted" };
});
afterEach(() => {
  vi.useRealTimers();
});

describe("send gate (AD-20)", () => {
  it("Consent declined or missing, no key, no status: simpler.fail and no request", async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    settings = { schemaVersion: 1, consent: "declined" };
    expect(await call(fetchImpl)).toEqual(FAIL);
    settings = { schemaVersion: 1 };
    expect(await call(fetchImpl)).toEqual(FAIL);
    settings = { schemaVersion: 1, consent: "accepted" };
    expect(await call(fetchImpl, { status: null })).toEqual(FAIL);
    expect(await call(fetchImpl, { status: { ...STATUS, keyConfigured: false } })).toEqual(FAIL);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("reads the settings on every call (Consent withdrawn after the first)", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => json(EXPLANATION));
    expect(await call(fetchImpl)).toEqual({ ok: true, explanation: EXPLANATION });
    settings = { schemaVersion: 1, consent: "declined" };
    expect(await call(fetchImpl)).toEqual(FAIL);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("request body", () => {
  it("live: the Passage and the Item", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => json(EXPLANATION));
    const id = itemId();
    await requestSimpler({ noteKey: HASH, itemId: id, passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/simpler");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ mode: "live", noteHash: HASH, itemId: id, passage: PASSAGE, item: ITEM });
  });

  it("demo Note: no Note text, no Consent or status needed, the bare Note Hash", async () => {
    settings = { schemaVersion: 1, demoMode: true };
    const fetchImpl = vi.fn<typeof fetch>(async () => json(EXPLANATION));
    const id = itemId();
    expect(await requestSimpler({ noteKey: DEMO_KEY, itemId: id, passage: PASSAGE, item: ITEM, status: null, fetchImpl })).toEqual({
      ok: true,
      explanation: EXPLANATION,
    });
    const body = String(fetchImpl.mock.calls[0][1]?.body);
    expect(JSON.parse(body)).toEqual({ mode: "demo", noteHash: HASH, itemId: id, passage: null, item: null });
    expect(body).not.toContain("Fotosyntese");
    expect(body).not.toContain("Sukker");
  });
});

describe("mode from the Note, not the Demo Mode setting (epic-3 retro F2)", () => {
  it("a demo Note with Demo Mode off sends a demo request", async () => {
    settings = { schemaVersion: 1 };
    const fetchImpl = vi.fn<typeof fetch>(async () => json(EXPLANATION));
    const id = itemId();
    expect(await call(fetchImpl, { noteKey: DEMO_KEY, itemId: id, status: null })).toEqual({ ok: true, explanation: EXPLANATION });
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toEqual({ mode: "demo", noteHash: HASH, itemId: id, passage: null, item: null });
  });

  it("a live Note with Demo Mode on sends a live request through the gate", async () => {
    settings = { schemaVersion: 1, consent: "accepted", demoMode: true };
    const fetchImpl = vi.fn<typeof fetch>(async () => json(EXPLANATION));
    const id = itemId();
    expect(await call(fetchImpl, { itemId: id })).toEqual({ ok: true, explanation: EXPLANATION });
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toMatchObject({ mode: "live", noteHash: HASH, itemId: id, passage: PASSAGE });
    settings = { schemaVersion: 1, demoMode: true };
    expect(await call(fetchImpl)).toEqual(FAIL);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("simplerNeedsStatus: a live Note with Consent accepted, whatever Demo Mode says", () => {
    settings = { schemaVersion: 1, consent: "accepted", demoMode: true };
    expect(simplerNeedsStatus(HASH)).toBe(true);
    expect(simplerNeedsStatus(DEMO_KEY)).toBe(false);
    settings = { schemaVersion: 1, consent: "declined" };
    expect(simplerNeedsStatus(HASH)).toBe(false);
    expect(simplerNeedsStatus(DEMO_KEY)).toBe(false);
    settings = { schemaVersion: 1 };
    expect(simplerNeedsStatus(HASH)).toBe(false);
    expect(simplerNeedsStatus(DEMO_KEY)).toBe(false);
  });
});

describe("single-flight", () => {
  it("a second call for the same Item while pending sends nothing and shares the result", async () => {
    let answer!: (res: Response) => void;
    const fetchImpl = vi.fn<typeof fetch>(() => new Promise((resolve) => (answer = resolve)));
    const id = itemId();
    const first = requestSimpler({ noteKey: HASH, itemId: id, passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl });
    const second = requestSimpler({ noteKey: HASH, itemId: id, passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl });
    expect(second).toBe(first);
    answer(json(EXPLANATION));
    expect(await first).toEqual({ ok: true, explanation: EXPLANATION });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    // Settled: the next press is a new request (one press = one request).
    await requestSimpler({ noteKey: HASH, itemId: id, passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl: vi.fn(async () => json(EXPLANATION)) });
  });

  it("the same Item ID in two Notes is two flights", async () => {
    const fetchImpl = hanging();
    const controller = new AbortController();
    const id = itemId();
    const other = "b".repeat(64);
    const first = call(fetchImpl, { itemId: id, signal: controller.signal });
    const second = call(fetchImpl, { itemId: id, noteKey: other, signal: controller.signal });
    const demo = call(fetchImpl, { itemId: id, noteKey: DEMO_KEY, signal: controller.signal });
    expect(second).not.toBe(first);
    expect(demo).not.toBe(first);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const bodies = fetchImpl.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(bodies[1]).toMatchObject({ mode: "live", noteHash: other });
    // Same Note Hash and Item ID, live vs demo: the mode in the flight key keeps them apart.
    expect(bodies[2]).toEqual({ mode: "demo", noteHash: HASH, itemId: id, passage: null, item: null });
    controller.abort();
    expect(await Promise.all([first, second, demo])).toEqual([FAIL, FAIL, FAIL]);
  });

  it("aborting the caller's signal resolves simpler.fail and frees the Item ID", async () => {
    const fetchImpl = hanging();
    const controller = new AbortController();
    const id = itemId();
    const first = requestSimpler({ noteKey: HASH, itemId: id, passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl, signal: controller.signal });
    controller.abort();
    expect(await first).toEqual(FAIL);
    const again = vi.fn<typeof fetch>(async () => json(EXPLANATION));
    expect(await requestSimpler({ noteKey: HASH, itemId: id, passage: PASSAGE, item: ITEM, status: STATUS, fetchImpl: again })).toEqual({
      ok: true,
      explanation: EXPLANATION,
    });
  });

  it("an already aborted signal sends nothing", async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    expect(await call(fetchImpl, { signal: AbortSignal.abort() })).toEqual(FAIL);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("failures → simpler.fail, never a retry", () => {
  it("aborts after 20 s", async () => {
    vi.useFakeTimers();
    const fetchImpl = hanging();
    const result = call(fetchImpl);
    await vi.advanceTimersByTimeAsync(SIMPLER_TIMEOUT_MS - 1);
    expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual(FAIL);
    expect(SIMPLER_TIMEOUT_MS).toBe(20_000);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["502 simpler.fail", () => json({ code: "simpler.fail" }, 502)],
    ["504 simpler.fail", () => json({ code: "simpler.fail" }, 504)],
    ["503 err.noKey-shaped", () => json({ code: "err.noKey" }, 503)],
    ["429", () => json({ code: "err.generation" }, 429)],
    ["404", () => json({ code: "simpler.fail" }, 404)],
    ["200 non-JSON", () => new Response("nope", { status: 200 })],
    ["200 wrong shape", () => json({ text: "x" })],
  ])("%s", async (_name, response) => {
    const fetchImpl = vi.fn<typeof fetch>(async () => response());
    expect(await call(fetchImpl)).toEqual(FAIL);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("network error", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError("network");
    });
    expect(await call(fetchImpl)).toEqual(FAIL);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
