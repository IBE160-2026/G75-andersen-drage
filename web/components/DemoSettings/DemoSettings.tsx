"use client";

import { Switch } from "radix-ui";
import { features } from "../../features";
import { format, t } from "../../i18n/messages";
import { useAppSettings } from "../AppSettings/AppSettings";
import styles from "./DemoSettings.module.css";

const SWITCH_ID = "settings-demo-switch";
const DESC_ID = "settings-demo-desc";
const SHORTCUTS_SWITCH_ID = "settings-shortcuts-switch";
const SHORTCUTS_DESC_ID = "settings-shortcuts-desc";

/**
 * Innstillinger › Studier (Story 1.14, EXPERIENCE.md › Settings row, Toggle; DESIGN.md › Toggle).
 * 'Demomodus' as a Radix Switch: takes effect at once and is persisted (no save button). The visible
 * 'På' / 'Av' carries the state beside the track, so it is not color- or position-only; AT gets it from
 * `aria-checked`. Turning it off returns to live generation if Consent is given (the send gate decides).
 * Story 4.1: 'Hurtigtaster' (`settings.shortcuts`, default on) follows as a second row, built the same way;
 * it renders only with features.shortcuts on.
 */
export function DemoSettings() {
  const { settings, provider, setDemoMode, setShortcuts } = useAppSettings();
  const on = settings.demoMode === true;
  const shortcutsOn = settings.shortcuts !== false;

  return (
    <section className={styles.section} aria-labelledby="settings-studies">
      <h2 id="settings-studies" className={styles.heading}>
        {t("settings.studies.h2")}
      </h2>
      <div className={styles.row}>
        <div className={styles.text}>
          <label htmlFor={SWITCH_ID} className={styles.label}>
            {t("settings.demo")}
          </label>
          <p id={DESC_ID} className={styles.desc}>
            {format("settings.demo.desc", { leverandør: provider })}
          </p>
        </div>
        <div className={styles.control}>
          <Switch.Root
            id={SWITCH_ID}
            className={styles.switch}
            checked={on}
            onCheckedChange={setDemoMode}
            aria-describedby={DESC_ID}
          >
            <Switch.Thumb className={styles.thumb} />
          </Switch.Root>
          <span className={styles.state} aria-hidden="true">
            {t(on ? "toggle.on" : "toggle.off")}
          </span>
        </div>
      </div>
      {features.shortcuts ? (
        <div className={styles.row}>
          <div className={styles.text}>
            <label htmlFor={SHORTCUTS_SWITCH_ID} className={styles.label}>
              {t("settings.shortcuts")}
            </label>
            <p id={SHORTCUTS_DESC_ID} className={styles.desc}>
              {t("settings.shortcuts.desc")}
            </p>
          </div>
          <div className={styles.control}>
            <Switch.Root
              id={SHORTCUTS_SWITCH_ID}
              className={styles.switch}
              checked={shortcutsOn}
              onCheckedChange={setShortcuts}
              aria-describedby={SHORTCUTS_DESC_ID}
            >
              <Switch.Thumb className={styles.thumb} />
            </Switch.Root>
            <span className={styles.state} aria-hidden="true">
              {t(shortcutsOn ? "toggle.on" : "toggle.off")}
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
