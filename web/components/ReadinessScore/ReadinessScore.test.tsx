// @vitest-environment happy-dom
// Story 3.2: the Readiness Score's value in <strong>, the gap note (one / many / none) in the same element,
// and nothing at all with zero eligible concepts.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Readiness } from "../../core/readiness";
import { t } from "../../i18n/messages";
import { ReadinessScore, type ReadinessVariant } from "./ReadinessScore";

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

function render(value: Readiness, variant: ReadinessVariant = "bar") {
  act(() => root.render(<ReadinessScore value={value} variant={variant} />));
}

describe("ReadinessScore", () => {
  it("renders 'Klar for eksamen 63 %' with the value in <strong> and no gap note", () => {
    render({ percent: 63, notCovered: 0 });
    expect(container.textContent).toBe("Klar for eksamen 63 %");
    expect(container.querySelector("strong")?.textContent).toBe("63 %");
    expect(container.children).toHaveLength(1);
  });

  it("many not covered: the plural gap note right after the score, in the same element", () => {
    render({ percent: 0, notCovered: 2 });
    const el = container.firstElementChild!;
    expect(el.textContent).toBe("Klar for eksamen 0 % 2 begreper uten verifiserte elementer");
    expect(el.lastElementChild?.textContent).toBe("2 begreper uten verifiserte elementer");
  });

  it("one not covered: readiness.gapOne", () => {
    render({ percent: 40, notCovered: 1 });
    expect(container.textContent).toBe(`Klar for eksamen 40 % ${t("readiness.gapOne")}`);
  });

  it("inline (a Note row): score · gap note", () => {
    render({ percent: 13, notCovered: 3 }, "inline");
    expect(container.textContent).toBe("Klar for eksamen 13 % · 3 begreper uten verifiserte elementer");
  });

  it("headline renders a <p>; bar and inline a <span>; none adds a Tab stop", () => {
    render({ percent: 50, notCovered: 1 }, "headline");
    expect(container.firstElementChild?.tagName).toBe("P");
    expect(container.querySelector("a, button, [tabindex]")).toBeNull();
    render({ percent: 50, notCovered: 1 }, "bar");
    expect(container.firstElementChild?.tagName).toBe("SPAN");
  });

  it("zero eligible (percent null) renders nothing: no score, no gap note, no '0 %' or 'NaN'", () => {
    for (const variant of ["bar", "headline", "inline"] as const) {
      render({ percent: null, notCovered: 4 }, variant);
      expect(container.innerHTML).toBe("");
    }
  });
});
