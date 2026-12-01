---
title: 'Epic-3 retro item 18: Explain Simpler takes its mode from the Note'
type: 'bugfix'
created: '2026-12-01'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `requestSimpler` picks live or demo from the global Demo Mode setting (`sendMode(readSettings())`, `web/api/simpler.ts:66-67`), not from the Note being practised, and keys single-flight by `${mode}:${itemId}` with no Note Hash (`:71`). A `demo:` Note reached by URL with Demo Mode off sends a live, paid request; a live Note opened with Demo Mode on always gets `simpler.fail`; and since Item IDs repeat across Notes, a flight can be shared between two Notes (epic-3 retro F2, action `epic-3-retro-item-18`).

**Approach:** The mode comes from the Note key: `isDemoKey(note.noteHash)` → demo, else live. The single-flight key becomes `mode:noteHash:itemId`. The Consent/key gate still reads the settings fresh, but with the Note's mode. Round's "does the gate need `/api/status`" check uses the Note's mode too, so a live Note with Demo Mode on waits for the status instead of failing as `err.noKey`.

</frozen-after-approval>

## Implementation Notes

- `web/api/simpler.ts`: `requestSimpler` takes `noteKey` (the stored Note key, `demo:` prefix kept) instead of the bare `noteHash`. Mode = `isDemoKey(noteKey)`; body `noteHash` = `bareNoteHash(noteKey)`; flight key `${mode}:${bare}:${itemId}`. New export `simplerNeedsStatus(noteKey)`: live Note and Consent accepted (fresh settings).
- `web/components/Round/Round.tsx`: passes `noteKey: note.noteHash`; replaces `gateNeedsStatus()` with `simplerNeedsStatus(note.noteHash)`.
- Tests: `web/api/simpler.test.ts` (mode from the Note in both directions, flight keyed per Note, `simplerNeedsStatus` branches), `web/components/Round/RoundScreen.test.tsx` (passes the Note key, asks `simplerNeedsStatus` about the Note key).
- `SendMode` is imported from `core/gate` (studySet.ts does not export it). Comments that said "Demo Mode" for the D-21 no-text rule now say "a demo Note".

## Review Triage Log

Blind Hunter (one pass, 10 findings):
- BH1+BH2 (medium, patch): Round test mocked `simplerNeedsStatus` as a constant, so the Note-key wiring was untested. Now a spy, asserted with the Note key.
- BH3 (low, rejected): e2e for the two mismatch scenarios. The client unit tests pin both directions and the body; the manual checks cover the real app. An e2e would need a seeded `demo:` Note plus a settings flip for little extra coverage.
- BH4 (low, patch): two comments still said "Demo Mode" for the D-21 rule.
- BH5 (low, rejected): `simplerNeedsStatus` repeats `gateNeedsStatus`'s one-line rule with a different mode source; merging them changes the Study Set API for no behaviour gain.
- BH6 (maybe-false, deferred): Study Set flow may have the same Note/setting mismatch. `deferred-work.md`.
- BH7 (low, deferred): AD-20 and spec 3.6 wording. `deferred-work.md`.
- BH8 (low, patch): two-flights test now checks the demo body and aborts its hanging flights.
- BH9 (low, patch): `simplerNeedsStatus` test now covers missing and declined Consent for both Note kinds.
- BH10 (false): tracking not closed. The review ran before finalize; the sprint-status item closes once the manual checks are logged and the PR is merged, as item 19 was.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open `action_items` for "item-18", F2, "simpler", "Explain Simpler", Story 3.6, FR-16, "demo".
- `sprint-status.yaml › epic-3-retro-item-18-explain-simpler-take-the-mode-from-the-n`: this spec. Close it when done.
- `issues.md` 2026-11-24 story-1-14 (web-dev profile not started; "Demo on + key" only in Vitest) and fiks-gate-venter-pa-status (status-wait tests): about Demo Mode generally, not Explain Simpler. Not carried.

## Verification

**Commands:**
- `docker compose --profile test build` then `docker compose run --rm test` -- expected: green, no new `page.waitForTimeout`.

**Manual checks:**
- Demo Mode off, open a `demo:` Note's Round by URL (`/notat/demo:{hash}/runde/{id}`), reveal a card, press 'Forklar enklere': the Fixture explanation shows, and the network tab shows `mode: "demo"` with `passage: null`.
- Demo Mode on, open a live Note's Round by URL (Consent accepted, key configured), press 'Forklar enklere': a live request is sent (no instant `simpler.fail`).
- Keyboard and 320 px unchanged (no markup change): Tab reaches the button, focus stays on it after the result.
