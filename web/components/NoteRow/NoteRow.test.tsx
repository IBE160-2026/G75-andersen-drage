// @vitest-environment happy-dom
// Story 4.3: the Note row's controls. Start: without `onArchive` the link is the only control (flag off); with
// it, 'Arkiver' (name `archive.button`, decorative glyph) follows the link as a sibling. Arkiv variant: the
// title is plain text (no link), then 'Gjenopprett' and 'Slett for godt', each described by the title.
// Story 4.2: with `onImportanceChange`, the importance select comes after the link and before 'Arkiver'.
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

const { NoteRow } = await import("./NoteRow");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOTE = { noteHash: "a".repeat(64), title: "Forelesning 7", lastPractisedAt: null };
const NOW = new Date();

let container: HTMLUListElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("ul");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("NoteRow (Story 4.3)", () => {
  it("without onArchive: the link is the row's only control", () => {
    act(() => root.render(<NoteRow note={NOTE} now={NOW} />));
    expect(container.querySelectorAll("a, button")).toHaveLength(1);
    expect(container.querySelector("a")?.textContent).toBe(NOTE.title);
  });

  it("with onArchive: 'Arkiver {tittel}' after the link, outside it; a click calls onArchive with the button", () => {
    const onArchive = vi.fn();
    act(() => root.render(<NoteRow note={NOTE} now={NOW} onArchive={onArchive} />));
    const link = container.querySelector("a")!;
    const button = container.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("Arkiver Forelesning 7");
    expect(button.closest("a")).toBeNull();
    expect(link.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(button.textContent).toBe("");
    act(() => button.click());
    expect(onArchive).toHaveBeenCalledWith(button);
  });

  it("archive variant: plain title, no link; 'Gjenopprett' then 'Slett for godt', described by the title", () => {
    const onRestore = vi.fn();
    const onDelete = vi.fn();
    act(() => root.render(<NoteRow variant="archive" note={NOTE} now={NOW} onRestore={onRestore} onDelete={onDelete} />));
    expect(container.querySelector("a")).toBeNull();
    const [restore, remove] = [...container.querySelectorAll("button")];
    expect(restore.textContent).toBe(t("archive.restore"));
    expect(remove.textContent).toBe(t("archive.delete"));
    expect(restore.dataset.variant).toBe("secondary");
    expect(remove.dataset.variant).toBe("ghost");
    const title = document.getElementById(restore.getAttribute("aria-describedby")!)!;
    expect(title.textContent).toBe(NOTE.title);
    expect(remove.getAttribute("aria-describedby")).toBe(title.id);
    act(() => restore.click());
    act(() => remove.click());
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(remove);
  });
});

describe("NoteRow importance select (Story 4.2)", () => {
  it("without onImportanceChange: no select", () => {
    act(() => root.render(<NoteRow note={{ ...NOTE, importanceLevel: 1 }} now={NOW} onArchive={vi.fn()} />));
    expect(container.querySelector("select")).toBeNull();
  });

  it("link → select → 'Arkiver'; stored level selected; name importance.name; the three option labels", () => {
    act(() => root.render(<NoteRow note={{ ...NOTE, importanceLevel: 1 }} now={NOW} onArchive={vi.fn()} onImportanceChange={vi.fn()} />));
    const controls = [...container.querySelectorAll("a, select, button")];
    expect(controls.map((el) => el.tagName)).toEqual(["A", "SELECT", "BUTTON"]);
    const select = container.querySelector("select")!;
    expect(select.closest("a")).toBeNull();
    expect(select.value).toBe("1");
    expect(select.getAttribute("aria-label")).toBe("Viktighet for Forelesning 7: 1 (1 er viktigst)");
    expect([...select.options].map((o) => [o.value, o.textContent])).toEqual([
      ["1", t("importance.option.1")],
      ["2", t("importance.option.2")],
      ["3", t("importance.option.3")],
    ]);
  });

  it("no stored level: shows the default 2; a change calls onImportanceChange with the number", () => {
    const onImportanceChange = vi.fn();
    act(() => root.render(<NoteRow note={NOTE} now={NOW} onImportanceChange={onImportanceChange} />));
    const select = container.querySelector("select")!;
    expect(select.value).toBe("2");
    act(() => {
      select.value = "3";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onImportanceChange).toHaveBeenCalledWith(3);
  });
});
