import type { ReactNode } from "react";
import { AppShell } from "../components/AppShell/AppShell";
import { features } from "../features";
import { prePaintScript } from "./prePaint";
import "../styles/tokens.css";
import "../styles/global.css";

// No metadata title: each Screen sets document.title on mount (a Next.js metadata title
// would overwrite it after hydration).

// AD-15: set data-theme and data-consent before first paint (app/prePaint.ts). While
// features.darkMode is false the theme is always light (Story 4.4).
const PRE_PAINT = prePaintScript(features.darkMode);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="nb" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
