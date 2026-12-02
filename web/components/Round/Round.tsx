"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { requestSimpler, simplerNeedsStatus } from "../../api/simpler";
import { updateMastery } from "../../core/mastery";
import { contentLang } from "../../core/overview";
import { isQuizAnswer, type MasteryState } from "../../core/round";
import { displayOrder, roundFlashcards, roundPosition, roundQuizQuestions } from "../../core/roundItems";
import { notePath, resultPath } from "../../core/routes";
import type { ShortcutAction } from "../../core/shortcuts";
import { acceptSimpler, simplerRequestItem } from "../../core/simpler";
import type { VerifiedFlashcard, VerifiedQuizQuestion } from "../../core/types";
import { features } from "../../features";
import { format, t } from "../../i18n/messages";
import {
  readRoundStatus,
  recordFlashcardMark,
  recordQuizAnswer,
  type ConceptProgressRecord,
  type NoteRecord,
  type RoundRecord,
  type StudySetRecord,
} from "../../storage/db";
import { useAppSettings } from "../AppSettings/AppSettings";
import { Flashcard, type SimplerSlot } from "../Flashcard/Flashcard";
import { MasteryChip } from "../MasteryChip/MasteryChip";
import { mergeProgress, useNoteSession } from "../NoteSession/NoteSession";
import { QuizQuestion } from "../QuizQuestion/QuizQuestion";
import type { ReturnContext } from "../ReferenceJump/ReferenceJump";
import { SimplerButton, SimplerResult, type SimplerView } from "../Simpler/Simpler";
import { Screen, ScreenHeading } from "../Screen/Screen";
import { StudyLayout } from "../StudyLayout/StudyLayout";
import styles from "./Round.module.css";
import { useShortcuts } from "./useShortcuts";

const ITEM_HEADING_ID = "round-item-heading";
/** Story 4.1: the 'Runde n' h1, in shortcut scope so Space works on the first card as mounted. */
const ROUND_HEADING_ID = "round-heading";

/**
 * Round screen (Stories 2.1–2.3; UX-DR7, UX-DR8, UX-DR13–UX-DR15): rendered from the stored Round, never
 * recomposed. The progress line is the focused `h1` "Runde {n}" (": quiz" visually hidden in the Quiz
 * part) and the Item `h2` ("Kort {x} av {y}", or "Spørsmål {x} av {y}") set inline, then the 6 px
 * `aria-hidden` bar (filled per part: x / y) and the current concept's Mastery chip; a review Round shows
 * `round.review`, a Panic Round (Story 4.6) `panic.start` in the same slot. Below, in the Notatoversikt
 * split / tabs (reset to 'Studier' per Item): the current Flashcard or Quiz Question.
 *
 * The shown Item is local state (`shown`, an index into `itemIds`), not the answer count: an answered
 * Quiz Question stays on screen until `quiz.next`. It starts at the first unanswered Item. Focus moves to
 * the Item `h2` when the shown Item changes, never on an answer.
 *
 * A mark or an answer runs `updateMastery` and `recordFlashcardMark` / `recordQuizAnswer` (one
 * transaction); on success the stored Round and row replace the local ones. A mark shows the next Item
 * at once; an answer shows its feedback, and `quiz.next` the next question. When a mark completes the
 * Round (no Quiz Questions), the screen goes back to Notatoversikt; after the answer that completes it,
 * the control reads `quiz.result` and opens Resultat (Story 2.4). Story 3.2: every stored row is also
 * merged into the NoteSession (`updateProgress`), so the Readiness Score recomputes on the next render.
 * Story 3.5 (F2b): when a mark or an answer fails, the Round is read again. If it is no longer `active`
 * (abandoned or completed in another tab), the screen replaces to Notatoversikt with no new text, which
 * then shows the true state; while it is still `active` (or the read fails), `err.generation` and retry.
 *
 * Story 3.6 (FR-16): 'Forklar enklere' on the revealed Flashcard and the answered Quiz Question. Its state
 * lives here, keyed by Item ID (it survives the mobile 'Kilde' tab, like `revealedId`), and is never
 * stored. One press sends one request (`api/simpler`, single-flight); a press while pending sends
 * nothing. The result is shown only if it passes `acceptSimpler` against the Note's stored Passages, else
 * `simpler.fail`. A new Item drops the state and aborts its request; a late response is discarded.
 *
 * Story 4.1 (NFR-6, WCAG 2.1.4): while `features.shortcuts` is on and 'Hurtigtaster' is not off, `useShortcuts`
 * maps Space / 1 / 2 on the Flashcard and 1–4 on an unanswered Quiz Question to the same handlers as the
 * buttons (so the `pending` guards apply), scoped to focus on the Round `h1`, the Item `h2` or inside the
 * Item's region.
 */
export function RoundScreen({
  note,
  studySet,
  round: initialRound,
  progress: initialProgress,
  wide,
}: {
  note: NoteRecord;
  studySet: StudySetRecord;
  round: RoundRecord;
  progress: readonly ConceptProgressRecord[];
  wide: boolean;
}) {
  const router = useRouter();
  const { updateProgress } = useNoteSession();
  const { waitForStatus, settings } = useAppSettings();
  const shortcuts = features.shortcuts && settings.shortcuts !== false;
  const [round, setRound] = useState(initialRound);
  const [progress, setProgress] = useState(initialProgress);
  const [shown, setShown] = useState(initialRound.answers.length);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  // The revealed card's Item ID: a new card starts on its front.
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const pendingRef = useRef(false);
  const lastShown = useRef(shown);
  // Explain Simpler for one Item at a time (never stored); the in-flight request's Item and abort.
  const [simpler, setSimpler] = useState<{ itemId: string; view: SimplerView } | null>(null);
  const simplerFlight = useRef<{ itemId: string; controller: AbortController } | null>(null);
  const passagesById = useMemo(() => new Map(note.passages.map((p) => [p.id, p] as const)), [note.passages]);

  // Item change → focus the new Item's h2. On mount the h1 has focus (from Screen); comparing with the
  // last shown Item, not a first-run flag, keeps that true when Strict Mode runs the effect twice.
  useEffect(() => {
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    document.getElementById(ITEM_HEADING_ID)?.focus();
  }, [shown]);

  const lang = contentLang(studySet.language);
  const n = String(round.number);
  const cards = roundFlashcards(round, studySet);
  const questions = roundQuizQuestions(round, studySet);
  const position = roundPosition(shown, cards.length, questions.length);
  const card = position.part === "cards" ? cards[position.index] : null;
  const question = position.part === "quiz" ? questions[position.index] : null;
  const conceptId = card?.conceptId ?? question?.conceptId ?? round.conceptIds[0];
  const state: MasteryState = progress.find((p) => p.keyConceptId === conceptId)?.state ?? "new";
  const conceptName = studySet.concepts.find((c) => c.id === conceptId)?.name ?? "";
  const itemId = card?.card.id ?? question?.question.id ?? "done";
  /** 1-based "x" of the shown "Kort/Spørsmål x av y". */
  const x = position.part === "done" ? 0 : position.index + 1;
  const fill = position.part === "done" ? 100 : (x / position.total) * 100;
  const quizPart = position.part === "quiz";
  const heading =
    position.part === "cards"
      ? format("round.item.card", { x: String(position.index + 1), y: String(position.total) })
      : position.part === "quiz"
        ? format("round.item.question", { x: String(position.index + 1), y: String(position.total) })
        : null;
  const stored = question ? round.answers.find((a) => a.itemId === question.question.id) : undefined;
  const choice = stored && isQuizAnswer(stored) ? stored.choice : null;
  const order = question ? displayOrder(round.optionOrder[question.question.id], question.question.options.length) : [];
  const revealed = card !== null && revealedId === card.card.id;

  useShortcuts({
    active: shortcuts,
    roundHeadingId: ROUND_HEADING_ID,
    itemHeadingId: ITEM_HEADING_ID,
    item: card
      ? { kind: "card", revealed }
      : question
        ? { kind: "quiz", answered: choice !== null, optionCount: order.length }
        : null,
    run: runShortcut,
  });

  // Item change (or leaving the screen): drop another Item's explanation and abort its request.
  useEffect(() => {
    setSimpler((current) => (current && current.itemId !== itemId ? null : current));
    if (simplerFlight.current && simplerFlight.current.itemId !== itemId) {
      simplerFlight.current.controller.abort();
      simplerFlight.current = null;
    }
  }, [itemId]);
  useEffect(() => () => simplerFlight.current?.controller.abort(), []);

  async function explainSimpler(target: VerifiedFlashcard | VerifiedQuizQuestion) {
    if (simplerFlight.current?.itemId === target.id) return; // pending: a press sends nothing
    const controller = new AbortController();
    simplerFlight.current = { itemId: target.id, controller };
    setSimpler({ itemId: target.id, view: { phase: "pending" } });
    let view: SimplerView = { phase: "failed" };
    const passage = passagesById.get(target.passageId);
    if (passage) {
      const status = simplerNeedsStatus(note.noteHash) ? await waitForStatus() : null;
      const result = await requestSimpler({
        noteKey: note.noteHash,
        itemId: target.id,
        passage,
        item: simplerRequestItem(target),
        status,
        signal: controller.signal,
      });
      const accepted = result.ok ? acceptSimpler(result.explanation, target, passagesById) : null;
      if (accepted) view = { phase: "done", explanation: accepted };
    }
    // Late: the Item is no longer shown (aborted on change) or the screen is gone. Discard.
    if (controller.signal.aborted || simplerFlight.current?.controller !== controller) return;
    simplerFlight.current = null;
    setSimpler((current) => (current?.itemId === target.id ? { itemId: target.id, view } : current));
  }

  function simplerSlot(target: VerifiedFlashcard | VerifiedQuizQuestion, returnContext: ReturnContext): SimplerSlot {
    const view = simpler?.itemId === target.id ? simpler.view : null;
    return {
      button: <SimplerButton view={view} onPress={() => void explainSimpler(target)} />,
      result: (
        <SimplerResult
          view={view}
          itemId={target.id}
          passageId={target.passageId}
          itemQuote={target.quote}
          lang={lang}
          returnContext={returnContext}
        />
      ),
    };
  }

  function keep(next: RoundRecord, row: ConceptProgressRecord) {
    setRound(next);
    setProgress((rows) => mergeProgress(rows, row));
    // Story 3.2: the session row too, so the top bar and Status strip Readiness Score change at once.
    updateProgress(row);
  }

  /**
   * F2b: true when the stored Round is no longer `active`, or (retro-4 item 23 F3) no longer stored (deleted or
   * replaced by an import in another tab); the screen then leaves for Notatoversikt.
   */
  async function leftElsewhere(): Promise<boolean> {
    let active = true;
    try {
      const current = await readRoundStatus(round.roundId);
      active = !current.ok || current.value === "active";
    } catch {
      // An unreadable Round counts as still active: err.generation and retry.
    }
    if (active) return false;
    // Replace: this Round's URL must not stay in the history. Stays pending while the screen leaves.
    router.replace(notePath(note.noteHash));
    return true;
  }

  async function mark(knew: boolean) {
    if (!card || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setFailed(false);
    const saved = await recordFlashcardMark({
      roundId: round.roundId,
      itemId: card.card.id,
      keyConceptId: card.conceptId,
      knew,
      state: updateMastery(state, knew ? "correct" : "wrong"),
      answeredAt: new Date().toISOString(),
    });
    if (saved.ok && saved.value.round.status === "complete") {
      updateProgress(saved.value.progress);
      // Stays pending while the screen leaves: the marks must not fire again during navigation.
      // Replace: a finished Round's URL must not stay in the history, so Back from Notatoversikt skips it.
      router.replace(notePath(note.noteHash));
      return;
    }
    if (!saved.ok && (await leftElsewhere())) return;
    pendingRef.current = false;
    setPending(false);
    if (!saved.ok) {
      setFailed(true);
      return;
    }
    keep(saved.value.round, saved.value.progress);
    setShown(saved.value.round.answers.length);
  }

  async function answer(original: number) {
    if (!question || choice !== null || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setFailed(false);
    const correct = original === question.question.correctIndex;
    const saved = await recordQuizAnswer({
      roundId: round.roundId,
      itemId: question.question.id,
      keyConceptId: question.conceptId,
      choice: original,
      state: updateMastery(state, correct ? "correct" : "wrong"),
      answeredAt: new Date().toISOString(),
    });
    if (!saved.ok && (await leftElsewhere())) return;
    pendingRef.current = false;
    setPending(false);
    if (!saved.ok) {
      setFailed(true);
      return;
    }
    // The question stays shown with its feedback; focus stays on the chosen option.
    keep(saved.value.round, saved.value.progress);
  }

  /** The same handlers as the buttons: reveal, mark (pending-guarded) and answer (display → original index). */
  function runShortcut(action: ShortcutAction) {
    if (action.type === "reveal") {
      if (card) setRevealedId(card.card.id);
    } else if (action.type === "mark") {
      void mark(action.knew);
    } else {
      const original = order[action.displayIndex];
      if (original !== undefined && !pending) void answer(original);
    }
  }

  function next() {
    if (round.status === "complete") {
      // Replace: Back from Resultat goes to Notatoversikt, not to the Round URL (which replaces to Resultat).
      router.replace(resultPath(note.noteHash, round.roundId));
      return;
    }
    setFailed(false);
    setShown(round.answers.length);
  }

  return (
    <Screen title={{ key: quizPart ? "round.title.quiz" : "round.title", vars: { n } }} note={note.title}>
      <div className={styles.progress}>
        <ScreenHeading id={ROUND_HEADING_ID} className={styles.h1}>
          {format("round.title", { n })}
          {quizPart ? <span className="visually-hidden">{t("round.h1.quiz")}</span> : null}
        </ScreenHeading>
        {heading ? (
          <>
            <span aria-hidden="true" className={styles.separator}>
              ·
            </span>
            <h2 id={ITEM_HEADING_ID} tabIndex={-1} className={styles.h2}>
              {heading}
            </h2>
          </>
        ) : null}
        <div className={styles.bar} aria-hidden="true">
          <div className={styles.fill} style={{ width: `${fill}%` }} />
        </div>
        <MasteryChip state={state} />
      </div>
      {round.review ? <p className={styles.review}>{t("round.review")}</p> : null}
      {round.panic ? (
        <p className={styles.panic}>
          {round.conceptIds.length === 1
            ? t("panic.startOne")
            : format("panic.start", { n: String(round.conceptIds.length) })}
        </p>
      ) : null}
      <StudyLayout
        key={itemId}
        note={note}
        lang={lang}
        wide={wide}
        study={
          card ? (
            <Flashcard
              key={card.card.id}
              card={card.card}
              conceptName={conceptName}
              position={x}
              headingId={ITEM_HEADING_ID}
              lang={lang}
              revealed={revealed}
              onReveal={() => setRevealedId(card.card.id)}
              pending={pending}
              failed={failed}
              onMark={(knew) => void mark(knew)}
              simpler={simplerSlot(card.card, {
                from: format("return.from.card", { x: String(x) }),
                action: t("return.card"),
              })}
              shortcuts={shortcuts}
            />
          ) : question ? (
            <QuizQuestion
              key={question.question.id}
              question={question.question}
              conceptName={conceptName}
              position={x}
              headingId={ITEM_HEADING_ID}
              lang={lang}
              order={order}
              choice={choice}
              pending={pending}
              failed={failed}
              onAnswer={(original) => void answer(original)}
              nextLabel={round.status === "complete" ? t("quiz.result") : t("quiz.next")}
              onNext={next}
              simpler={simplerSlot(question.question, {
                from: format("return.from.question", { x: String(x) }),
                action: t("return.question"),
              })}
              shortcuts={shortcuts}
            />
          ) : null
        }
      />
    </Screen>
  );
}
