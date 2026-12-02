"use client";

import { Switch } from "radix-ui";
import { features } from "../../features";
import { t } from "../../i18n/messages";
import { useAppSettings } from "../AppSettings/AppSettings";
import demoStyles from "../DemoSettings/DemoSettings.module.css";

const SWITCH_ID = "settings-delete-switch";

/**
 * Innstillinger › Sletting (Story 4.3, EXPERIENCE.md › Settings row; DESIGN.md › Toggle). 'Spør før notater
 * slettes for godt' (`settings.deleteWarning`, default on) as a Radix Switch, built like the Studier section's
 * 'Demomodus' (same styles): takes effect at once and is persisted; the visible 'På' / 'Av' carries the state.
 * 'Ikke spør igjen' in the delete dialog turns the same setting off. Renders nothing with features.archive off.
 */
export function DeleteSettings() {
  const { settings, setDeleteWarning } = useAppSettings();
  if (!features.archive) return null;
  const on = settings.deleteWarning !== false;

  return (
    <section className={demoStyles.section} aria-labelledby="settings-delete">
      <h2 id="settings-delete" className={demoStyles.heading}>
        {t("settings.delete.h2")}
      </h2>
      <div className={demoStyles.row}>
        <div className={demoStyles.text}>
          <label htmlFor={SWITCH_ID} className={demoStyles.label}>
            {t("settings.deleteWarning")}
          </label>
        </div>
        <div className={demoStyles.control}>
          <Switch.Root id={SWITCH_ID} className={demoStyles.switch} checked={on} onCheckedChange={setDeleteWarning}>
            <Switch.Thumb className={demoStyles.thumb} />
          </Switch.Root>
          <span className={demoStyles.state} aria-hidden="true">
            {t(on ? "toggle.on" : "toggle.off")}
          </span>
        </div>
      </div>
    </section>
  );
}
