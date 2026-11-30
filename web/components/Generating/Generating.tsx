"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { gateNeedsStatus, requestStudySet } from "../../api/studySet";
import { buildNoteRecord, recordsForMode } from "../../core/noteRecord";
import { notePath } from "../../core/routes";
import type { ExtractedNote, SourceType } from "../../core/types";
import { verifyStudySet } from "../../core/verifyStudySet";
import { fileType } from "../../extract/types";
import { t } from "../../i18n/messages";
import { saveGeneratedNote } from "../../storage/db";
import { useAppSettings } from "../AppSettings/AppSettings";
import { Button } from "../Button/Button";
import { ConsentDeclinedText } from "../ConsentNotice/ConsentNotice";
import { useBlockWindowDrop } from "../DropZone/DropZone";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { Screen, ScreenHeading } from "../Screen/Screen";
import styles from "./Generating.module.css";

const ERROR_ID = "generation-error";
/** Time-based progress (one POST has no real progress, D-11): 0 → 90 over the first 60 s, then held. */
const PROGRESS_CAP = 90;
const PROGRESS_SPAN_MS = 60_000;
const PROGRESS_TICK_MS = 500;
/** `gen.status.cards` replaces `gen.status.concepts` after 15 s; `gen.status.sources` when the answer arrives. */
const CARDS_STEP_MS = 15_000;

type Step = "gen.status.concepts" | "gen.status.cards" | "gen.status.sources";
/**
 * What the failure view shows. `consent.declined` only if Consent was withdrawn (another tab) after Start;
 * `err.demoOnly` only without `onRejected` (a sample note whose Fixture is missing).
 */
export type FailureCode = "err.generation" | "err.tooFewItems" | "err.noKey" | "consent.declined" | "err.demoOnly";

/** 'Prøv igjen' only where a fresh request can help; no key or no Consent needs the student to act first. */
export function canRetry(code: FailureCode): boolean {
  return code === "err.generation" || code === "err.tooFewItems";
}

/**
 * The stored Note's `sourceType`. A paste (Story 3.4) and a stored Note rebuilt for 'Prøv igjen' carry
 * their own (a pasted title has no extension); a file has it from its name. Null: not an accepted file.
 */
export function sourceTypeOf(note: Pick<ExtractedNote, "fileName" | "sourceType">): SourceType | null {
  return note.sourceType ?? fileType(note.fileName);
}

export function progressAt(elapsedMs: number): number {
  return Math.min(PROGRESS_CAP, Math.round((elapsedMs / PROGRESS_SPAN_MS) * PROGRESS_CAP));
}

/**
 * Genererer (FR-11, UX-DR26). Rendered on `/` in place of the Start content, so the URL does not change.
 * On mount: one POST (api/; live or demo by the settings), then verifyStudySet, then the Note and its Study
 * Set in one transaction (a demo answer under `demo:` keys, Story 1.14), then Notatoversikt. Unmounting aborts the request; an answer arriving after unmount is
 * discarded before storage. A save already under way completes, and only the navigation is skipped.
 * Any failure stores nothing and shows its message, focused, with 'Prøv igjen' (where it can help) and
 * 'Tilbake til start' (Story 1.10). 'Prøv igjen' bumps `attempt`, which restarts the run in this same
 * instance with a fresh POST; nothing ever retries on its own.
 */
export function Generating({
  note,
  noteHash,
  meta,
  onBack,
  onSaved,
  onRejected,
}: {
  note: ExtractedNote;
  noteHash: string;
  /** The `note.meta` line from Start. */
  meta: string;
  onBack: () => void;
  /**
   * Replaces the navigation to Notatoversikt once the records are saved. Notatoversikt passes it for
   * 'Prøv igjen' after `err.noConcepts`: a push to the same route would not remount the page.
   * Gets the saved Note key (`demo:{noteHash}` for a demo answer).
   */
  onSaved?: (noteKey: string) => void;
  /**
   * Story 1.14: an own file in Demo Mode (Proxy 404 `err.demoOnly`). Start passes it to show the error
   * inline at the drop zone instead of on Genererer.
   */
  onRejected?: (code: "err.demoOnly") => void;
}) {
  const router = useRouter();
  const { waitForStatus } = useAppSettings();
  const [step, setStep] = useState<Step>("gen.status.concepts");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<FailureCode | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Ignores a second 'Prøv igjen' press that arrives before the progress view replaces the button.
  const retryingRef = useRef(false);
  // Captured at mount. The status is awaited per run: 'Prøv igjen' on Notatoversikt right after a reload
  // can mount this before /api/status has answered, and api/ runs the gate with the settled status.
  const start = useRef({ note, noteHash, waitForStatus, router });
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  const onRejectedRef = useRef(onRejected);
  onRejectedRef.current = onRejected;
  useBlockWindowDrop();

  useEffect(() => {
    retryingRef.current = false;
    const { note, noteHash, waitForStatus, router } = start.current;
    const controller = new AbortController();
    const { signal } = controller;
    const startedAt = Date.now();
    const tick = setInterval(() => setProgress(progressAt(Date.now() - startedAt)), PROGRESS_TICK_MS);
    const cards = setTimeout(() => setStep("gen.status.cards"), CARDS_STEP_MS);
    const stop = () => {
      clearInterval(tick);
      clearTimeout(cards);
    };
    const fail = (code: FailureCode) => {
      stop();
      setError(code);
    };

    void (async () => {
      const status = gateNeedsStatus() ? await waitForStatus() : null;
      if (signal.aborted) return;
      const result = await requestStudySet({ noteHash, passages: note.passages, status, signal });
      if (signal.aborted) return;
      if (!result.ok && result.code === "err.demoOnly" && onRejectedRef.current) {
        stop();
        return onRejectedRef.current(result.code);
      }
      if (!result.ok) return fail(result.code);
      clearTimeout(cards);
      setStep("gen.status.sources");
      const verified = verifyStudySet(result.studySet, note.passages);
      const sourceType = sourceTypeOf(note);
      if (!verified.ok) return fail(verified.code);
      if (!sourceType) return fail("err.generation");
      const records = recordsForMode(
        result.mode,
        buildNoteRecord({ ...note, sourceType }, noteHash, verified.set),
        verified.set,
      );
      const saved = await saveGeneratedNote(records.note, records.set);
      if (signal.aborted) return;
      if (!saved.ok) return fail("err.generation");
      stop();
      setProgress(100);
      if (onSavedRef.current) onSavedRef.current(records.note.noteHash);
      else router.push(notePath(records.note.noteHash));
    })();

    return () => {
      stop();
      controller.abort();
    };
  }, [attempt]);

  useEffect(() => {
    if (error) document.getElementById(ERROR_ID)?.focus();
    // After 'Prøv igjen' the focused button is gone; focus the screen h1 instead of losing it to body.
    else if (attempt > 0) document.querySelector<HTMLElement>("main h1")?.focus();
  }, [error, attempt]);

  function retry() {
    if (retryingRef.current) return;
    retryingRef.current = true;
    setProgress(0);
    setStep("gen.status.concepts");
    setError(null);
    setAttempt((n) => n + 1);
  }

  return (
    <Screen title="title.generating" note={note.fileName}>
      <ScreenHeading>{t("title.generating")}</ScreenHeading>
      {error ? (
        <>
          <p className={styles.meta}>{meta}</p>
          <ErrorMessage
            key={attempt}
            id={ERROR_ID}
            text={error === "consent.declined" ? <ConsentDeclinedText /> : t(error)}
            actions={
              <>
                {canRetry(error) ? (
                  <Button variant="primary" onClick={retry}>
                    {t("gen.retry")}
                  </Button>
                ) : null}
                <Button onClick={onBack}>{t("gen.back")}</Button>
              </>
            }
          />
        </>
      ) : (
        <>
          <progress className={styles.progress} max={100} value={progress} aria-label={t("gen.progress")} />
          <p role="status" className={styles.status}>
            {t(step)}
          </p>
          <p className={styles.meta}>{meta}</p>
        </>
      )}
    </Screen>
  );
}
