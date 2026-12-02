import type { ReactNode } from "react";
import styles from "./Kbd.module.css";

/**
 * Keyboard hint (Story 4.1; DESIGN.md › Keyboard hint, EXPERIENCE.md › Keyboard hint): a decorative,
 * `aria-hidden` mirror of a button's shortcut, which the button itself exposes via `aria-keyshortcuts`.
 * Render it only while shortcuts are active; CSS hides it on touch-only devices.
 */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className={styles.kbd}>
      {children}
    </span>
  );
}
