// @vitest-environment happy-dom
// Story 4.3: the archive toast. One `role="status"` region, empty until a message; the message, then 'Angre'
// (a button) and 'Vis arkiv' (a link) when given; a new message replaces the old one in the same region.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../../i18n/messages";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { Toast } = await import("./Toast");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Toast (Story 4.3)", () => {
  it("an empty status region without a message", () => {
    act(() => root.render(<Toast message={null} />));
    const region = container.querySelector("[role=status]")!;
    expect(region).not.toBeNull();
    expect(region.textContent).toBe("");
  });

  it("message, 'Angre' and 'Vis arkiv'; then a message alone in the same region", () => {
    const onUndo = vi.fn();
    act(() => root.render(<Toast message="A er arkivert." onUndo={onUndo} showHref="/arkiv" />));
    const region = container.querySelector("[role=status]")!;
    expect(region.textContent).toContain("A er arkivert.");
    const undo = region.querySelector("button")!;
    expect(undo.textContent).toBe(t("archive.undo"));
    expect(region.querySelector("a")?.textContent).toBe(t("archive.show"));
    expect(region.querySelector("a")?.getAttribute("href")).toBe("/arkiv");
    act(() => undo.click());
    expect(onUndo).toHaveBeenCalledTimes(1);

    act(() => root.render(<Toast message="A er gjenopprettet." />));
    expect(container.querySelector("[role=status]")).toBe(region);
    expect(region.textContent).toBe("A er gjenopprettet.");
    expect(region.querySelector("button, a")).toBeNull();
  });
});
