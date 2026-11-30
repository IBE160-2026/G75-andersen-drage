"use client";

import { useEffect, useSyncExternalStore } from "react";
import { t } from "../../i18n/messages";
import { checkStorage, isStorageUnavailable, subscribeStorage } from "../../storage/db";
import styles from "./StorageNotice.module.css";

/**
 * Story 3.7 (FR-21, decided by Tor 2026-11-30): `storage.unavailable` in a strip under the top bar on every
 * screen while records live in memory only, until the page reloads. The `role="status"` region is always in
 * the page, so a switch mid-session (a quota error) is announced; it holds no control. On mount it opens
 * storage once, so a missing IndexedDB shows on any screen, not only after the first read.
 */
export function StorageNotice() {
  const unavailable = useSyncExternalStore(subscribeStorage, isStorageUnavailable, () => false);
  useEffect(() => {
    void checkStorage();
  }, []);
  return (
    <div role="status" className={unavailable ? styles.strip : undefined}>
      {unavailable ? <p className={styles.text}>{t("storage.unavailable")}</p> : null}
    </div>
  );
}
