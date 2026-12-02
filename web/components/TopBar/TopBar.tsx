"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { DropdownMenu } from "radix-ui";
import { readiness } from "../../core/readiness";
import { features } from "../../features";
import { t } from "../../i18n/messages";
import { useAppSettings } from "../AppSettings/AppSettings";
import { ButtonLink, buttonClass } from "../Button/Button";
import { useNoteSession } from "../NoteSession/NoteSession";
import { ReadinessScore } from "../ReadinessScore/ReadinessScore";
import styles from "./TopBar.module.css";

const SETTINGS_PATH = "/innstillinger";

/** Story 4.4: sun in Lesesal, moon in Kveldsmodus (DESIGN.md › Theme toggle). Decorative: the name carries it. */
function ThemeIcon({ theme }: { theme: "light" | "dark" }) {
  return (
    <svg className={styles.themeIcon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {theme === "dark" ? (
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
      ) : (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
    </svg>
  );
}

/**
 * Top bar (DESIGN.md › Top bar, EXPERIENCE.md › Component Patterns › Top bar).
 * Brand, then the Demo indicator while Demo Mode is on (Story 1.14: a link to Innstillinger, where the
 * 'Demomodus' switch turns it off), then the open Note's name (Story 1.11, from NoteSession) in `ink-muted`, then 'Innstillinger'.
 * The Note name sits outside the two nav variants, so it shows at every width.
 * Story 3.2: while a Note is open, its Readiness Score + gap note sit on the right before 'Innstillinger',
 * from 768 px only (below it the Status strip carries them). Recomputed from the session on every render.
 * Below 768 px the bar condenses to brand + 'Mer' (Radix DropdownMenu, AD-15).
 * Both variants sit in one nav landmark; CSS hides one, which also hides it from assistive tech.
 * Story 4.4: behind features.darkMode, the theme toggle sits before 'Innstillinger' (wide) and after it in
 * 'Mer' (narrow). Its name is `theme.toggle` for the target mode; the menu item shows the same text and
 * returns focus to 'Mer' (no navigation).
 */
export function TopBar() {
  const pathname = usePathname();
  const { session } = useNoteSession();
  const { settings, theme, toggleTheme } = useAppSettings();
  const toggleLabel = theme === "dark" ? t("theme.toggle.light") : t("theme.toggle.dark");
  // A menu item that navigates hands focus to the new screen's h1, not back to 'Mer'.
  const navigated = useRef(false);

  return (
    <header className={styles.topBar}>
      <Link href="/" className={styles.brand}>
        {t("app.brand")}
      </Link>
      {settings.demoMode ? (
        <Link href={SETTINGS_PATH} className={styles.demoIndicator}>
          <span>{t("demo.indicator")}</span>
        </Link>
      ) : null}
      {session ? <span className={styles.noteName}>{session.note.title}</span> : null}
      {session ? (
        <span className={styles.readiness}>
          <ReadinessScore value={readiness(session.studySet.concepts, session.progress)} variant="bar" />
        </span>
      ) : null}

      <nav className={styles.nav} aria-label={t("nav.label")}>
        <div className={styles.wide}>
          {features.darkMode ? (
            <button type="button" className={buttonClass("ghost")} aria-label={toggleLabel} onClick={toggleTheme}>
              <ThemeIcon theme={theme} />
            </button>
          ) : null}
          <ButtonLink href={SETTINGS_PATH} variant="ghost">
            {t("nav.settings")}
          </ButtonLink>
        </div>

        <div className={styles.narrow}>
          <DropdownMenu.Root
            onOpenChange={(open) => {
              if (open) navigated.current = false;
            }}
          >
            <DropdownMenu.Trigger className={buttonClass("ghost", styles.moreTrigger)}>
              <svg className={styles.moreIcon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="19" cy="12" r="2" />
              </svg>
              {t("topbar.more")}
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                className={styles.menu}
                align="end"
                sideOffset={4}
                onCloseAutoFocus={(event) => {
                  if (navigated.current) event.preventDefault();
                }}
              >
                <DropdownMenu.Item
                  asChild
                  className={styles.menuItem}
                  onSelect={() => {
                    // Already on Innstillinger: no Screen remounts, so let Radix refocus 'Mer'.
                    navigated.current = pathname !== SETTINGS_PATH;
                  }}
                >
                  <Link href={SETTINGS_PATH}>{t("nav.settings")}</Link>
                </DropdownMenu.Item>
                {features.darkMode ? (
                  <DropdownMenu.Item className={styles.menuItem} onSelect={toggleTheme}>
                    {toggleLabel}
                  </DropdownMenu.Item>
                ) : null}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </nav>
    </header>
  );
}
