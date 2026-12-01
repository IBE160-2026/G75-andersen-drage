"use client";

import { useRouter } from "next/navigation";
import { contentLang, hasCoveredConcept, sortConcepts } from "../../core/overview";
import { readiness } from "../../core/readiness";
import { composePanicRound, type MasteryState } from "../../core/round";
import { resumable } from "../../core/roundItems";
import { roundPath } from "../../core/routes";
import { features } from "../../features";
import { t } from "../../i18n/messages";
import { readRound, type ConceptProgressRecord, type NoteRecord, type RoundRecord, type StudySetRecord } from "../../storage/db";
import { Button } from "../Button/Button";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { InterruptedBanner } from "../InterruptedBanner/InterruptedBanner";
import { MasteryChip } from "../MasteryChip/MasteryChip";
import { QuoteBlock } from "../QuoteBlock/QuoteBlock";
import { ReadinessScore } from "../ReadinessScore/ReadinessScore";
import { SourceRef, type ReturnContext } from "../ReferenceJump/ReferenceJump";
import { useStartRound } from "../Round/useStartRound";
import { Screen, ScreenHeading } from "../Screen/Screen";
import { StudyLayout } from "../StudyLayout/StudyLayout";
import styles from "./NoteOverview.module.css";

const START_HINT_ID = "start-hint";
const START_ERROR_ID = "start-error";
const NO_CONCEPTS_ID = "no-concepts-error";

/**
 * Notatoversikt (FR-6, FR-12, UX-DR6–9): 'Start runde', summary and Key Concepts in the study panel,
 * in the shared StudyLayout (split from 768 px, tabs below). Generated content carries `lang` from
 * `StudySet.language`. Story 2.1: 'Start runde' reads the progress rows, composes the Round in core/
 * (Round ID and time from here) and stores it in one transaction, then opens the Round screen. While it
 * runs the button is pending; a failure keeps the student here with `err.generation` inline.
 * Story 2.5: that path is `useStartRound`, shared with Resultat's 'Ny runde'.
 * Story 2.4: each covered concept's Mastery chip shows its stored state from `progress` (no row → 'ny').
 * Story 3.2: the Readiness Score + gap note in `headline` size lead the study panel, above the start block
 * (plain text, no Tab stop); with zero eligible concepts nothing shows there (`err.noConcepts` does).
 * Story 3.5: with an interrupted Round (`interrupted`, `core/roundItems` › `resumable`), the banner takes the start
 * block's slot under the score: 'Fortsett' opens the Round URL (which resumes at the first unanswered Item),
 * 'Ny runde' is the same `useStartRound` path as 'Start runde', which is not rendered meanwhile.
 * Epic-3 retro item 19 (F3): 'Fortsett' re-reads the Round first. Ended in another tab (no longer `active`),
 * the page reloads its records in place (`onReload`): no navigation, the banner goes. A failed re-read opens
 * the Round URL as before.
 * Story 4.6 (FR-20): with `features.panicMode`, a secondary 'Eksamen om en time' sits beside 'Start runde'
 * (never with the banner or with no covered concept). It is the same `useStartRound` path with
 * `composePanicRound`, sharing `pending` and the inline failure with 'Start runde'.
 */
export function NoteOverview({
  note,
  studySet,
  progress,
  wide,
  onRetry,
  onReload,
  interrupted = null,
}: {
  note: NoteRecord;
  studySet: StudySetRecord;
  /** The Note's `conceptProgress` rows; empty when the read failed (every chip then reads 'ny'). */
  progress: readonly Pick<ConceptProgressRecord, "keyConceptId" | "state">[];
  wide: boolean;
  /** Story 3.5: the Note's interrupted Round, its Items all in `studySet`; null for none. */
  interrupted?: Pick<RoundRecord, "roundId" | "cacheKey" | "status" | "answers" | "itemIds"> | null;
  /** 'Prøv igjen' after `err.noConcepts`. */
  onRetry: () => void;
  /** Item 19: reload the page's records in place ('Fortsett' on a Round ended in another tab). */
  onReload: () => void;
}) {
  const lang = contentLang(studySet.language);
  const { start, pending, failed } = useStartRound(note, studySet);
  const router = useRouter();
  // A stale Round (another key, or Items gone from this set) or one no longer active shows no banner.
  const resume = interrupted && resumable(interrupted, studySet) ? interrupted : null;

  async function onContinue() {
    if (!resume) return;
    let active = true;
    try {
      const current = await readRound(resume.roundId);
      active = !current.ok || current.value.status === "active";
    } catch {
      // A failed re-read opens the Round URL as before.
    }
    if (active) router.push(roundPath(note.noteHash, resume.roundId));
    else onReload();
  }

  return (
    <Screen note={note.title}>
      <ScreenHeading>{note.title}</ScreenHeading>
      <StudyLayout
        note={note}
        lang={lang}
        wide={wide}
        study={
          <StudyPanel
            studySet={studySet}
            progress={progress}
            lang={lang}
            onRetry={onRetry}
            onStart={() => void start()}
            onPanic={() => void start(composePanicRound)}
            pending={pending}
            failed={failed}
            interrupted={resume}
            onContinue={() => void onContinue()}
          />
        }
      />
    </Screen>
  );
}

/** Summary Point references return to the summary (decided by Tor 2026-11-24). */
function summaryReturn(): ReturnContext {
  return { from: t("return.from.summary"), action: t("return.summary") };
}

function StudyPanel({
  studySet,
  progress,
  lang,
  onRetry,
  onStart,
  onPanic,
  pending,
  failed,
  interrupted,
  onContinue,
}: {
  studySet: StudySetRecord;
  progress: readonly Pick<ConceptProgressRecord, "keyConceptId" | "state">[];
  lang: string;
  onRetry: () => void;
  onStart: () => void;
  onPanic: () => void;
  pending: boolean;
  failed: boolean;
  interrupted: Pick<RoundRecord, "answers" | "itemIds"> | null;
  onContinue: () => void;
}) {
  const concepts = sortConcepts(studySet.concepts);
  const states = new Map<string, MasteryState>(progress.map((p) => [p.keyConceptId, p.state]));
  return (
    <div className={styles.studyPanel}>
      {/* D-25: the start block leads the study panel, so the primary action shows without scrolling.
          Story 3.2 puts the Readiness Score above it; the Story 3.5 banner replaces it. */}
      <ReadinessScore value={readiness(studySet.concepts, progress)} variant="headline" />
      {interrupted ? (
        <InterruptedBanner
          answered={interrupted.answers.length}
          total={interrupted.itemIds.length}
          onContinue={onContinue}
          onNewRound={onStart}
          pending={pending}
          failed={failed}
        />
      ) : hasCoveredConcept(studySet.concepts) ? (
        <div className={styles.start}>
          <Button
            variant="primary"
            pending={pending}
            aria-describedby={failed ? `${START_HINT_ID} ${START_ERROR_ID}` : START_HINT_ID}
            onClick={onStart}
          >
            {t("overview.start")}
          </Button>
          {features.panicMode ? (
            <Button
              variant="secondary"
              pending={pending}
              aria-describedby={failed ? START_ERROR_ID : undefined}
              onClick={onPanic}
            >
              {t("panic.button")}
            </Button>
          ) : null}
          <p id={START_HINT_ID} className={styles.hint}>
            {t("overview.start.hint")}
          </p>
          {failed ? <ErrorMessage id={START_ERROR_ID} text={t("err.generation")} /> : null}
        </div>
      ) : (
        <ErrorMessage
          id={NO_CONCEPTS_ID}
          text={t("err.noConcepts")}
          actions={
            <Button variant="primary" onClick={onRetry}>
              {t("gen.retry")}
            </Button>
          }
        />
      )}

      <section className={styles.section} aria-labelledby="overview-summary">
        <h2 id="overview-summary" className={styles.h2}>
          {t("overview.summary")}
        </h2>
        <ul className={styles.points}>
          {studySet.summaryPoints.map((point) => (
            <li key={point.id} className={styles.point}>
              <p lang={lang}>{point.text}</p>
              <QuoteBlock quote={point.quote} lang={lang}>
                <SourceRef
                  id={`ref-${point.id}`}
                  passageId={point.passageId}
                  quote={point.quote}
                  returnContext={summaryReturn()}
                />
              </QuoteBlock>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="overview-concepts">
        <h2 id="overview-concepts" className={styles.h2}>
          {t("overview.concepts")}
        </h2>
        <ul className={styles.concepts}>
          {concepts.map((concept) => (
            <li key={concept.id} className={styles.concept}>
              <span lang={lang}>{concept.name}</span>
              {concept.covered ? (
                <MasteryChip state={states.get(concept.id) ?? "new"} />
              ) : (
                <span className={styles.notCovered}>{t("overview.notCovered")}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
