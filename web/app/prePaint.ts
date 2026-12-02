// AD-15: the inline script in app/layout.tsx that sets data-theme and data-consent before first paint.
// It reads the same localStorage key as storage/settings.ts, read-only and in try/catch.
import { SETTINGS_KEY, SETTINGS_SCHEMA_VERSION } from "../storage/settings";

/** The media query the theme follows while no manual choice is stored (Story 4.4). */
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Builds the pre-paint script. With `darkMode` false (features.darkMode off) the theme is always light.
 * On: a stored `theme` of "light" or "dark" wins; anything else (absent, invalid, unreadable storage)
 * follows `prefers-color-scheme`. data-consent is informational (CSS, tests); anything invalid → unset.
 */
export function prePaintScript(darkMode: boolean): string {
  const valid = `s&&s.schemaVersion===${JSON.stringify(SETTINGS_SCHEMA_VERSION)}`;
  const theme = darkMode
    ? `if(${valid}&&(s.theme==="light"||s.theme==="dark"))m=s.theme;` +
      `else try{if(window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches)m="dark"}catch(e){}`
    : "";
  return (
    '(function(){var d=document.documentElement,m="light",c="unset",s=null;' +
    `try{s=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)}))}catch(e){}` +
    theme +
    'd.dataset.theme=m;' +
    `if(${valid}&&(s.consent==="accepted"||s.consent==="declined"))c=s.consent;` +
    "d.dataset.consent=c})();"
  );
}
