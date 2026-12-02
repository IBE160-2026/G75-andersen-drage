"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchStatus, type Status } from "../../api/status";
import { DARK_QUERY } from "../../app/prePaint";
import { features } from "../../features";
import { format, t } from "../../i18n/messages";
import { readSettings, writeSettings, type ConsentDecision, type Settings, type Theme } from "../../storage/settings";
import { MAIN_ID } from "../AppShell/ids";

type AppSettingsValue = {
  settings: Settings;
  /**
   * null until /api/status answers (or for good, after 3 failed tries). For display only: the send gate
   * must use `waitForStatus()`, or a submit before the answer is reported as a missing key.
   */
  status: Status | null;
  /**
   * The settled status: the answer, or null after the last failed try. The send gate awaits this
   * instead of reading `status`, so a submit before the answer waits rather than reporting no key.
   */
  waitForStatus(): Promise<Status | null>;
  /** "OpenRouter": {leverandør} in every string except consent.body. */
  provider: string;
  /** {leverandør} in consent.body: provider plus model once status has answered. */
  providerWithModel: string;
  consentOpen: boolean;
  accept(): void;
  decline(): void;
  /** Innstillinger › 'Trekk tilbake samtykke': same state as declining, no dialog. */
  withdraw(): void;
  /** Demo Mode on/off (Story 1.14): persisted at once; api/ reads it before every POST. */
  setDemoMode(on: boolean): void;
  /** Story 3.7: stores that `storage.warning` was shown on Start, so it is not shown again. */
  markStorageWarningShown(): void;
  /** Story 4.3: 'Spør før notater slettes for godt' on/off (absent = on); persisted at once. */
  setDeleteWarning(on: boolean): void;
  /** Story 4.1: 'Hurtigtaster' on/off (absent = on); persisted at once, the Round reads it on render. */
  setShortcuts(on: boolean): void;
  /**
   * Story 4.4: the applied theme (`data-theme`), read at mount from what the pre-paint script set.
   * Always "light" while features.darkMode is off.
   */
  theme: Theme;
  /** Story 4.4: switches the theme and stores the choice, which then wins over the OS. No-op with the flag off. */
  toggleTheme(): void;
  /** Opens the Consent dialog; focus returns to `trigger` on close when it is still in the page. */
  openConsent(trigger?: HTMLElement | null): void;
  /** Where focus goes when the dialog closes (called by ConsentDialog's onCloseAutoFocus). */
  restoreFocus(): void;
};

/** Demovelger's route (Story 1.14). */
export const DEMO_PATH = "/demo";

const AppSettingsContext = createContext<AppSettingsValue | null>(null);

export function useAppSettings(): AppSettingsValue {
  const value = useContext(AppSettingsContext);
  if (!value) throw new Error("useAppSettings outside AppSettingsProvider");
  return value;
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

function initialTheme(): Theme {
  return features.darkMode && document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function focusMainHeading() {
  document.querySelector<HTMLElement>(`#${MAIN_ID} h1`)?.focus();
}

/**
 * Settings, startup status and the Consent dialog state (spec 1.3). Mounted by AppShell
 * after mount, so localStorage is never read on the server.
 */
export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [settings, setSettings] = useState<Settings>(() => readSettings());
  const [status, setStatus] = useState<Status | null>(null);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const settled = useRef<{ promise: Promise<Status | null>; resolve: (s: Status | null) => void } | null>(null);
  if (settled.current === null) {
    let resolve!: (s: Status | null) => void;
    const promise = new Promise<Status | null>((r) => (resolve = r));
    settled.current = { promise, resolve };
  }
  // First open: the gate shows until a decision is stored (AD-10, FR-5).
  const [consentOpen, setConsentOpen] = useState(() => settings.consent === undefined);
  const trigger = useRef<HTMLElement | null>(null);
  // True when the gate was shown without a trigger (first open): accept lands on Start, decline on
  // Demovelger (Story 1.14). A dialog reopened from a trigger returns focus there instead.
  const gate = useRef(consentOpen);
  const decision = useRef<ConsentDecision | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchStatus({ signal: controller.signal }).then((s) => {
      if (controller.signal.aborted) return;
      setStatus(s);
      settled.current?.resolve(s);
    });
    return () => controller.abort();
  }, []);

  const waitForStatus = useCallback(() => settled.current!.promise, []);

  useEffect(() => {
    document.documentElement.dataset.consent = settings.consent ?? "unset";
  }, [settings.consent]);

  /** Fresh read, patch, write: never drops a field another tab or screen wrote. */
  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...readSettings(), ...patch };
    writeSettings(next);
    setSettings(next);
  }, []);

  // Story 4.4: while no choice is stored, the theme follows the OS live (AD-15). A stored choice
  // (also the in-memory one when storage is blocked) detaches the listener.
  useEffect(() => {
    if (!features.darkMode) return;
    if (settings.theme !== undefined) {
      // A stored choice wins: also one another tab stored that update() just merged in.
      applyTheme(settings.theme);
      setTheme(settings.theme);
      return;
    }
    let query: MediaQueryList;
    try {
      query = window.matchMedia(DARK_QUERY);
    } catch {
      return;
    }
    const follow = () => {
      const next: Theme = query.matches ? "dark" : "light";
      applyTheme(next);
      setTheme(next);
    };
    follow();
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [settings.theme]);

  const toggleTheme = useCallback(() => {
    if (!features.darkMode) return;
    const next: Theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
    update({ theme: next });
  }, [update]);

  const decide = useCallback((consent: ConsentDecision) => update({ consent }), [update]);
  const setDemoMode = useCallback((demoMode: boolean) => update({ demoMode }), [update]);
  const markStorageWarningShown = useCallback(() => update({ storageWarningShown: true }), [update]);
  const setDeleteWarning = useCallback((deleteWarning: boolean) => update({ deleteWarning }), [update]);
  const setShortcuts = useCallback((shortcuts: boolean) => update({ shortcuts }), [update]);

  const close = useCallback(
    (consent: ConsentDecision) => {
      decide(consent);
      decision.current = consent;
      setConsentOpen(false);
    },
    [decide],
  );

  const restoreFocus = useCallback(() => {
    const target = trigger.current;
    trigger.current = null;
    const decided = decision.current;
    decision.current = null;
    if (gate.current) {
      gate.current = false;
      // First open (Story 1.14, decided by Tor 2026-11-24): 'Nei takk, vis demo' → Demovelger, accept → Start.
      const landing = decided === "declined" ? DEMO_PATH : "/";
      if (pathname !== landing) {
        router.push(landing);
        return;
      }
    }
    if (target && target.isConnected) target.focus();
    else focusMainHeading();
  }, [pathname, router]);

  const openConsent = useCallback((from?: HTMLElement | null) => {
    trigger.current = from ?? null;
    gate.current = false;
    setConsentOpen(true);
  }, []);

  const value = useMemo<AppSettingsValue>(() => {
    // Spec 1.3, Decisions: outside consent.body, {leverandør} is always just "OpenRouter".
    const provider = t("consent.provider.fallback");
    const providerWithModel = status
      ? format("consent.provider.model", { provider: status.provider, model: status.model })
      : t("consent.provider.fallback");
    return {
      settings,
      status,
      waitForStatus,
      provider,
      providerWithModel,
      consentOpen,
      accept: () => close("accepted"),
      decline: () => close("declined"),
      withdraw: () => decide("declined"),
      setDemoMode,
      markStorageWarningShown,
      setDeleteWarning,
      setShortcuts,
      theme,
      toggleTheme,
      openConsent,
      restoreFocus,
    };
  }, [
    settings,
    status,
    waitForStatus,
    consentOpen,
    close,
    decide,
    setDemoMode,
    markStorageWarningShown,
    setDeleteWarning,
    setShortcuts,
    theme,
    toggleTheme,
    openConsent,
    restoreFocus,
  ]);

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}
