"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { shortcutAction, type ShortcutAction, type ShortcutItem } from "../../core/shortcuts";

/** Marks the current Flashcard / Quiz `section`; focus inside it (or on the Item `h2`) is in scope. */
export const SHORTCUT_REGION_ATTR = "data-shortcut-region";

/** An open Radix dialog, alert dialog or the 'Mer' menu suppresses every shortcut. */
const OVERLAY = "[role=dialog], [role=alertdialog], [role=menu]";
/** Focus on any of these keeps the key's native behaviour (a focused control is never hijacked). */
const CONTROL =
  "button, a, input, select, textarea, [role=checkbox], [role=switch], [contenteditable=''], [contenteditable=true], [contenteditable=plaintext-only]";

/**
 * True when the keydown may become a shortcut: the Always conditions of spec 4.1 that need the DOM. In scope:
 * focus on one of `headingIds` (the Round h1 the screen mounts with, and the Item h2) or inside the region.
 */
export function inShortcutScope(event: KeyboardEvent, headingIds: readonly string[]): boolean {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.repeat) return false;
  if (document.querySelector(OVERLAY)) return false;
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (!headingIds.includes(target.id) && !target.closest(`[${SHORTCUT_REGION_ATTR}]`)) return false;
  if (target.matches(CONTROL)) return false;
  if (target instanceof HTMLElement && target.isContentEditable) return false;
  return true;
}

/**
 * Story 4.1: one document keydown listener while `active` (features.shortcuts and 'Hurtigtaster' not off).
 * A key in scope that maps to an action for the shown `item` is prevented (Space never scrolls) and passed
 * to `run`; anything else keeps its native behaviour. `item` and `run` are read at key time, so the
 * listener is attached once per activation and always sees the current Item.
 */
export function useShortcuts({
  active,
  roundHeadingId,
  itemHeadingId,
  item,
  run,
}: {
  active: boolean;
  /** The Round h1 ('Runde n'), focused on mount: the first card needs no Tab (Tor, 2026-12-02). */
  roundHeadingId: string;
  itemHeadingId: string;
  item: ShortcutItem | null;
  run: (action: ShortcutAction) => void;
}) {
  const latest = useRef({ item, run });
  // Layout effect: refreshed before the browser can dispatch another key, so a key never runs the previous Item.
  useLayoutEffect(() => {
    latest.current = { item, run };
  });

  useEffect(() => {
    if (!active) return;
    function onKeyDown(event: KeyboardEvent) {
      const { item: current, run: handle } = latest.current;
      if (!current || !inShortcutScope(event, [roundHeadingId, itemHeadingId])) return;
      const action = shortcutAction(event.key, current);
      if (!action) return;
      event.preventDefault();
      handle(action);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, roundHeadingId, itemHeadingId]);
}
