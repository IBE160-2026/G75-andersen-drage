"use client";

import { ConsentSettings } from "../../components/ConsentSettings/ConsentSettings";
import { DeleteSettings } from "../../components/DeleteSettings/DeleteSettings";
import { DemoSettings } from "../../components/DemoSettings/DemoSettings";
import { Screen, ScreenHeading } from "../../components/Screen/Screen";
import { StorageSettings } from "../../components/StorageSettings/StorageSettings";
import { t } from "../../i18n/messages";

// Innstillinger. Story 1.3 adds Samtykke, Story 1.14 Studier (Demomodus), Story 3.7 Lagring, Story 4.3 Sletting
// (behind features.archive).
export default function SettingsPage() {
  return (
    <Screen title="title.settings">
      <ScreenHeading>{t("settings.h1")}</ScreenHeading>
      <ConsentSettings />
      <DemoSettings />
      <StorageSettings />
      <DeleteSettings />
    </Screen>
  );
}
