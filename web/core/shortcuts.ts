// Story 4.1 (NFR-6, WCAG 2.1.4, UX-DR16): which Round action a single key stands for, if any. Pure; the
// scoping (setting, dialogs, focus, modifiers) is done by components/Round/useShortcuts.ts first.

/** The shown Item as the shortcuts see it. */
export type ShortcutItem =
  | { kind: "card"; revealed: boolean }
  | { kind: "quiz"; answered: boolean; optionCount: number };

export type ShortcutAction =
  | { type: "reveal" }
  | { type: "mark"; knew: boolean }
  /** 0-based index in display order (A = 0). */
  | { type: "answer"; displayIndex: number };

/** `aria-keyshortcuts` values (the KeyboardEvent.key names, Space spelled out). */
export const SHORTCUT_KEYS = { reveal: "Space", unknown: "1", known: "2" } as const;

/**
 * Space reveals a Flashcard's front; 1 = 'Kunne det ikke' and 2 = 'Kunne det' on its back; 1–4 pick
 * options A–D of an unanswered Quiz Question. Every other key, and these keys in the wrong state
 * (1/2 on a front, Space on a back, 1–4 after answering or beyond the option count), give null.
 */
export function shortcutAction(key: string, item: ShortcutItem): ShortcutAction | null {
  if (item.kind === "card") {
    if (!item.revealed) return key === " " ? { type: "reveal" } : null;
    if (key === "1") return { type: "mark", knew: false };
    if (key === "2") return { type: "mark", knew: true };
    return null;
  }
  if (item.answered || !/^[1-4]$/.test(key)) return null;
  const displayIndex = Number(key) - 1;
  return displayIndex < item.optionCount ? { type: "answer", displayIndex } : null;
}
