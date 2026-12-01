---
title: "Epic-3 retro F7: write the Note's lastPractisedAt on every answer"
type: 'bugfix'
created: '2026-12-01'
status: 'done'
route: 'oneshot'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `lastPractisedAt` is written only by the answer that completes a Round (Story 3.1 AC, `epics.md` 'Given a Round is completed'). Since Story 3.5 a Round can be interrupted and resumed, so a Note can read "Ikke øvd ennå · Klar for eksamen 40 %" on 'Dine notater' and sort with the never-practised Notes (epic-3 retro F7).

**Approach:** Tor decided (2026-12-01, retro open question F7) that every stored answer counts as practice: the shared answer transaction in `web/storage/db.ts` (`recordAnswer`, used by `recordFlashcardMark` and `recordQuizAnswer`) sets the Note's `lastPractisedAt` to `answeredAt` on every answer it writes, not only the completing one. A repeat of the last answered Item still writes nothing, a missing or invalid Note is still skipped without failing the answer, and nothing else about the transaction changes. Record the change as deviation D-36 (Story 3.1 AC) in `.docs/deviations.md`, and update the doc comments and tests that state "completing answer only".

</frozen-after-approval>

## Implementation Notes

- `web/storage/db.ts` › `recordAnswer`: the Note is now read on every answer (it was read only when `finished`), and put with `lastPractisedAt: answeredAt` when it parses. The repeat path returns before the read, so a double press still writes nothing; the Note put is in the same transaction, so a failed Note write still aborts the answer (as before on the completing answer, now on every answer).
- `web/storage/db.test.ts` › "lastPractisedAt on every answer": the two tests that asserted earlier answers leave it null now assert each answer sets it (first mark at T1 with the Round still `active`; a Quiz answer at T2 after the marks at T3, since the value is the answer's own `answeredAt`, not a maximum). Missing/invalid Note tests check the first answer too.
- No UI file changes, so no Manual checks section (manual-checks.md); `e2e/round.spec.ts` Story 3.1 test still holds (the completing answer is the last write). Header comment updated.
- `.docs/deviations.md` D-36. Docs to update later: epics.md Story 3.1 AC, architecture spine AD-21 › Answering.
- `lastPractisedAt` follows the answer's `answeredAt` as written; a Round answered with an older clock in another tab could move it back. Same last-write-wins rule as the rest of storage (AD-21), so no maximum is taken.
- Verification: `docker compose --profile test build` then `docker compose run --rm test`: Vitest 892, pytest 221, Playwright 202 passed; `tsc --noEmit` clean.

## Review Triage Log

Pass 1: Blind Hunter (oneshot route: the only layer).

- No e2e for an interrupted Round reading 'Sist øvd i dag' on 'Dine notater': low, rejected. The storage write is unit-tested (first mark sets it with the Round `active`); the label and sort read `lastPractisedAt` unchanged and are covered by the Story 3.1 e2e and `notesList.test.ts`.
- No test for a failed Note write on a non-completing answer: low, rejected. It is the same transaction and abort path the existing "Note write fails" test covers; only the answer index differs.
- Every answer now puts the whole Note record (with `passages`), and a failed Note write blocks the answer: low, rejected. One put per tap is small for IndexedDB; a quota error switches to memory and retries (D-32), and any other failed request already aborted the answer.
- `lastPractisedAt` can move back (a Quiz answer at T2 after marks at T3), and the test fixes that: low, rejected. `answeredAt` comes from the same tab's clock in order; only cross-tab clock skew moves it back, which AD-21 last-write-wins accepts. The intent says "sets it to `answeredAt`".
- Spec lacks the full template sections and says `in-progress` while D-36 says `done`: false. The oneshot route keeps only Intent and Implementation Notes; status is set to done here; `done` in deviations.md marks the decision.
- epics.md 3.1 AC not updated, and AD-21 › Answering does not name `lastPractisedAt`: false/low. D-36 lists both under Docs to update, as every deviation row does; Answering ("each mark or answer is one transaction with the resulting Mastery State") is the sentence that now also covers the Note write.
- Retro F7 question and `issues.md` line not closed: real, low. Closed in the session log commit (issues.md).
- No test that a Note with a newer `schemaVersion` is not written by `recordAnswer`: low, rejected. `NoteRecordSchema` requires `schemaVersion: 1`, so a newer Note fails `parseRecord` and takes the existing skip branch (tested with an invalid Note); the D-35 deferred entry already covers `recordAnswer` and skipped Notes.
- `recordAnswer` doc comment is dense: low, rejected. Cosmetic.
- e2e test title "completing a Round sets the Note's lastPractisedAt" is misleading: false. The completing answer still sets it (last write), which is what the test asserts.
