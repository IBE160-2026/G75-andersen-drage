"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { ConceptProgressRecord, NoteRecord, StudySetRecord } from "../../storage/db";

/**
 * The open Note, its Study Set and its `conceptProgress` rows (AD-11): one context, set by Notatoversikt,
 * the Round screen and Resultat on load, cleared on unmount. Story 3.2: the rows feed the Readiness Score
 * in the top bar and the Status strip; a failed read is `[]` (0 %).
 */
export type NoteSession = {
  note: NoteRecord;
  studySet: StudySetRecord;
  progress: readonly ConceptProgressRecord[];
} | null;

type NoteSessionValue = {
  session: NoteSession;
  setSession: (session: NoteSession) => void;
  /** Merges one stored row (by `keyConceptId`) into the open session; ignored without one or for another Note. */
  updateProgress: (row: ConceptProgressRecord) => void;
};

const NoteSessionContext = createContext<NoteSessionValue>({
  session: null,
  setSession: () => {},
  updateProgress: () => {},
});

/** `rows` with `row` replacing the row of the same Key Concept, or added. */
export function mergeProgress(
  rows: readonly ConceptProgressRecord[],
  row: ConceptProgressRecord,
): ConceptProgressRecord[] {
  return [...rows.filter((p) => p.keyConceptId !== row.keyConceptId), row];
}

export function NoteSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<NoteSession>(null);
  const updateProgress = useCallback((row: ConceptProgressRecord) => {
    setSession((current) =>
      current && current.note.noteHash === row.noteHash
        ? { ...current, progress: mergeProgress(current.progress, row) }
        : current,
    );
  }, []);
  const value = useMemo(() => ({ session, setSession, updateProgress }), [session, updateProgress]);
  return <NoteSessionContext.Provider value={value}>{children}</NoteSessionContext.Provider>;
}

export function useNoteSession(): NoteSessionValue {
  return useContext(NoteSessionContext);
}
