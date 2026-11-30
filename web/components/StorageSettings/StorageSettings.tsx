"use client";

import { t } from "../../i18n/messages";
import styles from "../DemoSettings/DemoSettings.module.css";

/**
 * Innstillinger › Lagring (Story 3.7, FR-21, UX-DR32): `storage.warning`, always shown here (Start shows it
 * once). Export and import (FR-22, Epic 4) join this section later. No control yet. Reuses the Studier
 * section's styles so the two sections look alike.
 */
export function StorageSettings() {
  return (
    <section className={styles.section} aria-labelledby="settings-storage">
      <h2 id="settings-storage" className={styles.heading}>
        {t("settings.storage.h2")}
      </h2>
      <p>{t("storage.warning")}</p>
    </section>
  );
}
