// Story 1.8: AD-9 identity helpers.
import { describe, expect, it } from "vitest";
import {
  bareNoteHash,
  cacheKey,
  demoKey,
  flashcardId,
  isDemoKey,
  keyConceptId,
  lookupKey,
  quizQuestionId,
  summaryPointId,
  uuidFromBytes,
} from "./ids";

describe("keyConceptId", () => {
  it("builds k- + slug: lowercased, non-letter/digit runs → -, ends trimmed", () => {
    expect(keyConceptId("Fotosyntese i C4-planter")).toBe("k-fotosyntese-i-c4-planter");
    expect(keyConceptId("  Celle-ånding  ")).toBe("k-celle-ånding");
    expect(keyConceptId("(Mitose) – fase 2!")).toBe("k-mitose-fase-2");
  });

  it("gives colliding names the same ID", () => {
    expect(keyConceptId("Celle-ånding")).toBe(keyConceptId("celle ånding"));
  });

  it("normalizes first (NFKC): full-width letters and ligatures fold", () => {
    expect(keyConceptId("ＡＢＣ ﬁ")).toBe("k-abc-fi");
  });

  it("returns null for an empty slug", () => {
    expect(keyConceptId("???")).toBeNull();
    expect(keyConceptId("")).toBeNull();
    expect(keyConceptId(" - ")).toBeNull();
  });
});

describe("Item IDs and cache key", () => {
  it("builds .fc{n}, .qq{n}, sp{n}", () => {
    expect(flashcardId("k-a", 2)).toBe("k-a.fc2");
    expect(quizQuestionId("k-a", 1)).toBe("k-a.qq1");
    expect(summaryPointId(6)).toBe("sp6");
  });

  it("builds {noteHash}:{promptVersion}:{model}", () => {
    expect(cacheKey("abc", "v1", "anthropic/claude-haiku-5.5")).toBe("abc:v1:anthropic/claude-haiku-5.5");
  });
});

describe("demoKey / bareNoteHash (Story 1.14)", () => {
  const hash = "a".repeat(64);
  it("prefixes demo: to a Note Hash and to a cache key", () => {
    expect(demoKey(hash)).toBe(`demo:${hash}`);
    expect(demoKey(cacheKey(hash, "2", "anthropic/claude-haiku-5.5"))).toBe(`demo:${hash}:2:anthropic/claude-haiku-5.5`);
  });

  it("strips demo: back to the bare Note Hash; a live key is unchanged", () => {
    expect(bareNoteHash(demoKey(hash))).toBe(hash);
    expect(bareNoteHash(hash)).toBe(hash);
  });

  it("isDemoKey (Story 3.1): true only for a demo: key", () => {
    expect(isDemoKey(demoKey(hash))).toBe(true);
    expect(isDemoKey(hash)).toBe(false);
  });
});

describe("uuidFromBytes (Story 2.1)", () => {
  it("formats 16 bytes as a version 4, variant 1 UUID", () => {
    const bytes = Uint8Array.from({ length: 16 }, (_, i) => i * 17);
    expect(uuidFromBytes(bytes)).toBe("00112233-4455-4677-8899-aabbccddeeff");
    expect(uuidFromBytes(new Uint8Array(16).fill(255))).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(uuidFromBytes(new Uint8Array(16))).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("does not mutate its input and rejects another length", () => {
    const bytes = new Uint8Array(16).fill(255);
    uuidFromBytes(bytes);
    expect([...bytes].every((b) => b === 255)).toBe(true);
    expect(() => uuidFromBytes(new Uint8Array(15))).toThrow(RangeError);
  });
});

describe("lookupKey (Story 3.3)", () => {
  const H = "a".repeat(64);
  const STATUS = { promptVersion: "2", model: "m/x" };

  it("live: the Note Hash and the cache key from the status", () => {
    expect(lookupKey(H, "live", STATUS)).toEqual({ noteKey: H, cacheKey: `${H}:2:m/x` });
  });

  it("live without a status: no lookup", () => {
    expect(lookupKey(H, "live", null)).toBeNull();
  });

  it("demo: the demo: Note key and any cache key (null), status or not", () => {
    expect(lookupKey(H, "demo", null)).toEqual({ noteKey: `demo:${H}`, cacheKey: null });
    expect(lookupKey(H, "demo", STATUS)).toEqual({ noteKey: `demo:${H}`, cacheKey: null });
  });
});
