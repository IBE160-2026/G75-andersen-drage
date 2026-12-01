"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Generating } from "../../../components/Generating/Generating";
import { NoteOverview } from "../../../components/NoteOverview/NoteOverview";
import { useNoteSession } from "../../../components/NoteSession/NoteSession";
import { useWide } from "../../../components/StudyLayout/StudyLayout";
import { bareNoteHash } from "../../../core/ids";
import { extractedFromNote } from "../../../core/overview";
import { resumable } from "../../../core/roundItems";
import { notePath } from "../../../core/routes";
import { format } from "../../../i18n/messages";
import {
  readConceptProgress,
  readInterruptedRound,
  readNote,
  readStudySet,
  resetNoteIfInvalid,
  type ConceptProgressRecord,
  type NoteRecord,
  type RoundRecord,
  type StudySetRecord,
} from "../../../storage/db";
import { decodeParam, NoteMissing } from "../shared";

type Records = {
  note: NoteRecord;
  studySet: StudySetRecord;
  progress: ConceptProgressRecord[];
  /** Story 3.5: the interrupted Round whose Items all resolve in `studySet`, or null. */
  interrupted: RoundRecord | null;
};
type State = { kind: "loading" } | ({ kind: "found" } & Records) | { kind: "missing" } | { kind: "reset" };

/**
 * Both validated records, or null if either is missing or invalid, plus the Note's progress rows for the
 * Mastery chips (Story 2.4). A failed progress read is never an error: every chip then reads 'ny'.
 * Story 3.5: also the Note's interrupted Round, kept only when it is on the shown set's key and its Items all resolve in it (a
 * stale Round shows no banner); a failed read is no banner, never an error.
 */
async function loadRecords(noteHash: string): Promise<Records | null> {
  const note = await readNote(noteHash);
  if (!note.ok) return null;
  const studySet = await readStudySet(note.value.currentCacheKey);
  if (!studySet.ok) return null;
  const progress = await readConceptProgress(noteHash).catch(() => null);
  const round = await readInterruptedRound(noteHash).catch(() => null);
  const stored = round?.ok ? round.value : null;
  const interrupted = stored && resumable(stored, studySet.value) ? stored : null;
  return { note: note.value, studySet: studySet.value, progress: progress?.ok ? progress.value : [], interrupted };
}

const number = new Intl.NumberFormat("nb-NO");

// Notatoversikt (Story 1.11): the stored Note and its Study Set, both validated, in the NoteSession
// context while this page shows them, with the Note's progress rows (Story 3.2). A missing record gets the
// `note.missing` empty state; an unreadable one is reset first and gets `storage.reset` (Story 3.7; since
// epic-3 retro item 17 by the same rule as Start, before the load; a Note with a newer record gets `note.missing`).
// After `err.noConcepts`, 'Prøv igjen' renders Genererer in place; once it has saved, the records reload.
// Epic-3 retro item 19: 'Fortsett' on a Round ended in another tab reloads them in place too.
export default function NoteOverviewPage() {
  const params = useParams<{ noteHash: string }>();
  const noteHash = decodeParam(params?.noteHash);
  const router = useRouter();
  const { setSession } = useNoteSession();
  const wide = useWide();
  const [loaded, setLoaded] = useState<State>({ kind: "loading" });
  const [regenerating, setRegenerating] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setLoaded({ kind: "loading" });
    // Story 3.7 (epic-1 retro R4), epic-3 retro item 17: the reset rule runs first, as on Start, so an
    // invalid child row resets the Note here too. A newer Note is left alone and reads as missing.
    void resetNoteIfInvalid(noteHash)
      .then(async (outcome): Promise<State> => {
        if (!outcome.ok || outcome.value === "skipped") return { kind: "missing" };
        if (outcome.value === "reset") return { kind: "reset" };
        const records = await loadRecords(noteHash);
        return records ? { kind: "found", ...records } : { kind: "missing" };
      })
      .then((next) => {
        if (!live) return;
        setLoaded(next);
        setRegenerating(false);
      });
    return () => {
      live = false;
    };
  }, [noteHash, reload]);

  // A different Note in the URL: the records on screen belong to the previous one until it loads.
  const state: State = loaded.kind === "found" && loaded.note.noteHash !== noteHash ? { kind: "loading" } : loaded;
  // The session holds what is on screen; Genererer is a single-column screen without it.
  const shownNote = state.kind === "found" && !regenerating ? state.note : null;
  const shownSet = state.kind === "found" && !regenerating ? state.studySet : null;
  // Story 3.2: the progress rows ride along for the Readiness Score in the top bar and Status strip.
  const shownProgress = state.kind === "found" && !regenerating ? state.progress : null;
  useEffect(() => {
    setSession(shownNote && shownSet && shownProgress ? { note: shownNote, studySet: shownSet, progress: shownProgress } : null);
  }, [shownNote, shownSet, shownProgress, setSession]);
  useEffect(() => () => setSession(null), [setSession]);

  if (state.kind === "loading") return null;
  if (state.kind === "missing") return <NoteMissing />;
  if (state.kind === "reset") return <NoteMissing reset />;
  if (regenerating) {
    const extracted = extractedFromNote(state.note);
    return (
      <Generating
        note={extracted}
        noteHash={bareNoteHash(state.note.noteHash)}
        meta={format("note.meta", {
          filnavn: extracted.fileName,
          ord: number.format(extracted.wordCount),
          avsnitt: number.format(extracted.passages.length),
        })}
        onBack={() => router.push("/")}
        onSaved={(saved) => {
          // Demo Mode may have changed since this Note was stored: the answer then lives under the other key.
          if (saved === noteHash) setReload((n) => n + 1);
          else router.push(notePath(saved));
        }}
      />
    );
  }
  return (
    <NoteOverview
      key={state.studySet.cacheKey + reload}
      note={state.note}
      studySet={state.studySet}
      progress={state.progress}
      wide={wide}
      onRetry={() => setRegenerating(true)}
      onReload={() => setReload((n) => n + 1)}
      interrupted={state.interrupted}
    />
  );
}
