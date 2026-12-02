// @vitest-environment happy-dom
// Story 4.3: the permanent delete dialog. Opens with `delete.confirm` as its h2 and focus on 'Avbryt'; Esc
// and 'Avbryt' cancel; 'Slett' confirms with the 'Ikke spør igjen' checkbox state (labelled, unchecked on
// every open); `onClosed` runs when it closes, so the page places focus.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../../i18n/messages";

const { DeleteDialog } = await import("./DeleteDialog");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const onCancel = vi.fn();
const onConfirm = vi.fn();
const onClosed = vi.fn();

function render(title: string | null) {
  act(() => root.render(<DeleteDialog title={title} onCancel={onCancel} onConfirm={onConfirm} onClosed={onClosed} />));
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const button = (name: string) => [...dialog()!.querySelectorAll("button")].find((b) => b.textContent === name)!;
const checkbox = () => dialog()!.querySelector<HTMLInputElement>("input[type=checkbox]")!;

beforeEach(() => {
  for (const fn of [onCancel, onConfirm, onClosed]) fn.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  // Radix's unmount focus handling runs in a timeout; let it finish before the next test.
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe("DeleteDialog (Story 4.3)", () => {
  it("closed: nothing rendered", () => {
    render(null);
    expect(dialog()).toBeNull();
  });

  it("open: delete.confirm as the h2 title, focus on 'Avbryt', a labelled unchecked checkbox", () => {
    render("Forelesning 7");
    const h2 = dialog()!.querySelector("h2")!;
    expect(h2.textContent).toBe("Slette Forelesning 7 for godt? Notatet og fremgangen din blir borte.");
    expect(dialog()!.getAttribute("aria-labelledby")).toBe(h2.id);
    expect(document.activeElement).toBe(button(t("delete.cancel")));
    expect(checkbox().checked).toBe(false);
    expect(document.querySelector(`label[for="${checkbox().id}"]`)?.textContent).toBe(t("delete.dontAsk"));
  });

  it("'Slett' confirms with the checkbox state", () => {
    render("A");
    act(() => button(t("delete.submit")).click());
    expect(onConfirm).toHaveBeenLastCalledWith(false);
    act(() => checkbox().click());
    expect(checkbox().checked).toBe(true);
    act(() => button(t("delete.submit")).click());
    expect(onConfirm).toHaveBeenLastCalledWith(true);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("'Avbryt' and Esc cancel; closing runs onClosed", async () => {
    render("A");
    act(() => button(t("delete.cancel")).click());
    expect(onCancel).toHaveBeenCalledTimes(1);
    act(() => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(onCancel).toHaveBeenCalledTimes(2);
    render(null);
    expect(dialog()).toBeNull();
    // Radix hands focus back on unmount in a timeout.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it("reopened: the checkbox starts unchecked again", () => {
    render("A");
    act(() => checkbox().click());
    render(null);
    render("B");
    expect(checkbox().checked).toBe(false);
  });
});
