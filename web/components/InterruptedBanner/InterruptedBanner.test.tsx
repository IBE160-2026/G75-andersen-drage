// @vitest-environment happy-dom
// Story 3.5: the interrupted Round banner: the text with its counts, the region label, 'Fortsett'
// (primary) before 'Ny runde' (secondary) as its only controls, pending and the inline failure.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../../i18n/messages";
import { InterruptedBanner } from "./InterruptedBanner";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const onContinue = vi.fn();
const onNewRound = vi.fn();

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  onContinue.mockReset();
  onNewRound.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render({ pending = false, failed = false } = {}) {
  act(() =>
    root.render(
      <InterruptedBanner answered={2} total={8} onContinue={onContinue} onNewRound={onNewRound} pending={pending} failed={failed} />,
    ),
  );
}

const buttons = () => [...container.querySelectorAll("button")];

describe("InterruptedBanner (Story 3.5)", () => {
  it("a region named 'Uferdig runde' with the counts in banner.interrupted", () => {
    render();
    const region = container.querySelector('[role="region"]');
    expect(region?.getAttribute("aria-label")).toBe("Uferdig runde");
    expect(region?.querySelector("p")?.textContent).toBe("Du har en uferdig runde (2 av 8 besvart).");
  });

  it("'Fortsett' (primary) then 'Ny runde' (secondary): the only focusable controls", () => {
    render();
    expect(buttons().map((b) => [b.textContent, b.getAttribute("data-variant")])).toEqual([
      [t("banner.continue"), "primary"],
      [t("result.next"), "secondary"],
    ]);
    expect(container.querySelectorAll("a, input, [tabindex]:not([tabindex='-1'])")).toHaveLength(0);
  });

  it("each button calls its handler", () => {
    render();
    act(() => buttons()[0].click());
    expect(onContinue).toHaveBeenCalledTimes(1);
    act(() => buttons()[1].click());
    expect(onNewRound).toHaveBeenCalledTimes(1);
  });

  it("pending: both buttons are aria-disabled and ignore a press", () => {
    render({ pending: true });
    for (const b of buttons()) expect(b.getAttribute("aria-disabled")).toBe("true");
    act(() => buttons()[0].click());
    act(() => buttons()[1].click());
    expect(onContinue).not.toHaveBeenCalled();
    expect(onNewRound).not.toHaveBeenCalled();
  });

  it("failed: err.generation inline, described by 'Ny runde'", () => {
    render({ failed: true });
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(t("err.generation"));
    expect(buttons()[1].getAttribute("aria-describedby")).toBe(alert?.id);
  });
});
