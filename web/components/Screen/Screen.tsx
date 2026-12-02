"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { pageTitle, type FormattedMessage, type MessageKey } from "../../i18n/messages";
import { SKIP_LINK_ID } from "../AppShell/ids";
import styles from "./Screen.module.css";

/**
 * One screen (route). On mount it sets document.title and focuses its h1
 * (EXPERIENCE.md › Accessibility Floor › Focus management). Each page owns its focus;
 * there is no router listener.
 *
 * The focused h1 sits inside main, so a plain Tab would skip the skip link. The first
 * Tab after mount, while focus is still on the h1, therefore goes to the skip link,
 * which keeps it the first Tab stop on every route (spec 1.2, Implementation Notes).
 *
 * `title` is a message key; `note` adds the Note's name as a page-title segment (spec 1.9):
 * both give "{side} · {notat} · …" (Genererer), `note` alone gives "{notat} · …" (Notatoversikt).
 * `title` may carry values ("Runde {n} · {notat} · …", Story 2.1). A later title change (the Round's
 * Quiz part, "Runde {n}, quiz · …", Story 2.3) only updates document.title: focus stays where the screen
 * put it (the Item `h2`), so only the mount focuses the h1.
 */
export function Screen({
  title,
  note,
  children,
}: {
  title?: MessageKey | FormattedMessage;
  note?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const docTitle = pageTitle(title, note);

  useEffect(() => {
    document.title = docTitle;
  }, [docTitle]);

  useEffect(() => {
    const heading = ref.current?.querySelector<HTMLElement>("h1");
    if (!heading) return;
    const dialogOpen = () => !!document.querySelector('[role="dialog"]');
    // An open dialog (the Consent gate) owns focus; it hands focus to this h1 when it closes.
    if (!dialogOpen()) heading.focus();

    function onKeyDown(event: KeyboardEvent) {
      // Tabs inside an open dialog do not count as the first Tab on this screen.
      if (event.key !== "Tab" || dialogOpen()) return;
      document.removeEventListener("keydown", onKeyDown, true);
      if (event.shiftKey || document.activeElement !== heading) return;
      const skip = document.getElementById(SKIP_LINK_ID);
      if (skip) {
        event.preventDefault();
        skip.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, []);

  return (
    <div ref={ref} className={styles.screen}>
      {children}
    </div>
  );
}

/** The screen's h1: programmatically focusable, not a Tab stop. `describedBy` sets its `aria-describedby`. */
export function ScreenHeading({
  children,
  className,
  describedBy,
  id,
}: {
  children: ReactNode;
  className?: string;
  describedBy?: string;
  /** Story 4.1: the Round screen names its h1 so the shortcut scope can find it; focus is unchanged. */
  id?: string;
}) {
  return (
    <h1 id={id} tabIndex={-1} aria-describedby={describedBy} className={[styles.heading, className].filter(Boolean).join(" ")}>
      {children}
    </h1>
  );
}
