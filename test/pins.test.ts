import { beforeEach, describe, expect, test } from "bun:test";
import { isPinned, renderPins, reorderPins, togglePin } from "../src/app/pins";
import { prefs } from "../src/app/store";
import { STARTER } from "../src/shared/starter";

describe("pins unit tests", () => {
  beforeEach(() => {
    prefs.pins = [];
    prefs.own = true; // most cases are about a shelf the reader already owns
    prefs.icons = false; // the mock DOM has no Image; favicons are layered on top of the monogram anyway
  });

  test("togglePin adds and removes pins and tracks isPinned", () => {
    expect(isPinned("https://example.com/")).toBe(false);

    const added = togglePin("https://example.com/", "Example");
    expect(added).toBe(true);
    expect(isPinned("https://example.com/")).toBe(true);
    expect(prefs.pins).toEqual([["https://example.com/", "Example"]]);

    const removed = togglePin("https://example.com/", "Example");
    expect(removed).toBe(false);
    expect(isPinned("https://example.com/")).toBe(false);
    expect(prefs.pins.length).toBe(0);
  });

  test("renderPins shows the starter set until the shelf is changed, then exactly what the reader keeps", () => {
    const sec = { hidden: false };
    const edit = {
      hidden: false,
      pressed: "true",
      setAttribute(k: string, v: string) {
        if (k === "aria-pressed") this.pressed = v;
      },
    };
    const container = {
      _text: "something",
      get textContent() {
        return this._text;
      },
      set textContent(v: string) {
        this._text = v;
        if (!v) this.children = [];
      },
      classList: {
        classes: new Set(["edit"]),
        remove(c: string) {
          this.classes.delete(c);
        },
      },
      children: [] as unknown[],
      append(...items: unknown[]) {
        this.children.push(...items);
      },
    };

    // Mock minimal DOM for renderPins
    (globalThis as any).document = {
      getElementById(id: string) {
        if (id === "pins-sec") return sec;
        if (id === "edit") return edit;
        return null;
      },
      createElement(tag: string) {
        return {
          tag,
          className: "",
          href: "",
          rel: "",
          dataset: {} as Record<string, string>,
          children: [] as unknown[],
          append(...children: unknown[]) {
            this.children.push(...children);
          },
          setAttribute(k: string, v: string) {
            (this as any)[k] = v;
          },
        };
      },
    };

    // 1. Untouched: the starter set plus the Add tile, editable, nothing stored
    prefs.own = false;
    renderPins(container as any);
    expect(sec.hidden).toBe(false);
    expect(edit.hidden).toBe(false);
    expect(container.children.length).toBe(STARTER.length + 1);
    expect((container.children.at(-1) as any).className).toBe("pin add");
    expect(prefs.pins.length).toBe(0);
    expect(isPinned(STARTER[0]!.u)).toBe(true);

    // 2. The first pin keeps the starter tiles instead of replacing them
    togglePin("https://test.example/", "Test");
    renderPins(container as any);
    expect(container.children.length).toBe(STARTER.length + 2);
    const pinWrap = container.children[STARTER.length] as any;
    expect(pinWrap.tag).toBe("div");
    expect(pinWrap.className).toBe("pin-wrap");
    const [pinAnchor, removeBtn] = pinWrap.children;
    expect(pinAnchor.tag).toBe("a");
    expect(pinAnchor.className).toBe("pin");
    expect(pinAnchor.href).toBe("https://test.example/");
    const [plateEl, label] = pinAnchor.children;
    expect(plateEl.className).toBe("plate");
    expect(plateEl.children[0].className).toBe("mono");
    expect(plateEl.children[0].textContent).toBe("T");
    expect(label.textContent).toBe("Test");
    expect(removeBtn.className).toBe("rm");

    // 3. Order is insertion order; clicking does not reshuffle tiles, dragging does
    togglePin("https://second.example/", "Second");
    expect(prefs.pins.slice(-2).map((p) => p[1])).toEqual(["Test", "Second"]);
    reorderPins(["https://second.example/", ...prefs.pins.map((p) => p[0]).filter((u) => u !== "https://second.example/")]);
    expect(prefs.pins[0]![1]).toBe("Second");

    // 4. An emptied shelf stays empty: only the Add tile, nothing to edit
    for (const [u, n] of [...prefs.pins]) togglePin(u, n);
    renderPins(container as any);
    expect(edit.hidden).toBe(true);
    expect(edit.pressed).toBe("false");
    expect(container.classList.classes.has("edit")).toBe(false);
    expect(container.children.length).toBe(1);
  });
});
