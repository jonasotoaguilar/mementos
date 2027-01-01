import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  defaultTimeout,
  buildCellDocument,
  listRunnableBlocks,
  parseCellConfig,
  setCellEnabled,
  isCellEnabled,
  MAX_OUTPUT_CHARS,
  type RunnableBlock,
} from "../src/cells.js";
import {
  AUDIO_STORAGE_KEY,
  isAudioToggleKey,
  loadAudioPrefs,
  saveAudioPrefs,
} from "../src/audio.js";
import { lastSlotTarget, hubEntries, MobileNav } from "../src/components/shell.js";
import { NEW_ACTIONS } from "../src/components/new-menu.js";
import { notifyDueReminders, notificationSupported } from "../src/notifications.js";
import {
  initialAuthStep,
  resolveInitialAuth,
  type AuthBootstrapClient,
} from "../src/auth-bootstrap.js";
import { getCsrf, setCsrf } from "../src/api.js";

describe("interactive cells", () => {
  it("lists only runnable code blocks and keeps fenced code inert until enabled", () => {
    const markdown =
      "# Demo\n\n```bash\necho hi\n```\n\n```js\n1 + 1\n```\n\n```sql\nSELECT 1;\n```\n\n```python\nprint(2)\n```\n";
    const blocks = listRunnableBlocks(markdown);
    expect(blocks.map((b) => b.language)).toEqual(["js", "sqlite", "python"]);
    expect(blocks.find((b) => b.language === "js")!.code.trim()).toBe("1 + 1");
    const properties = setCellEnabled({}, { index: blocks[0]!.index, language: "js" }, true);
    const cells = parseCellConfig(properties);
    expect(isCellEnabled(cells, blocks[0]!.index)).toBe(true);
    expect(isCellEnabled(cells, blocks[1]!.index)).toBe(false);
    const disabled = setCellEnabled(properties, { index: blocks[0]!.index, language: "js" }, false);
    expect(parseCellConfig(disabled)).toHaveLength(0);
    expect(defaultTimeout("python")).toBeGreaterThan(defaultTimeout("js"));
  });

  it("builds sandbox documents with strict CSP, nonce bridge and bounded output", () => {
    const base: Omit<RunnableBlock, "code" | "language" | "sourceLanguage"> = { index: 0 };
    const js = buildCellDocument(
      { ...base, language: "js", sourceLanguage: "js", code: "console.log('hi')" },
      "nonce-1",
    );
    expect(js).toContain("default-src 'none'");
    expect(js).toContain("connect-src 'none'");
    expect(js).toContain('window.__CELL_NONCE = "nonce-1"');
    expect(js).toContain(String(MAX_OUTPUT_CHARS));
    expect(js).not.toContain("<script srcdoc");

    const html = buildCellDocument(
      { ...base, language: "html", sourceLanguage: "html", code: "<h1>ok</h1>" },
      "nonce-2",
    );
    expect(html).toContain("<h1>ok</h1>");
    expect(html).toContain("default-src 'none'");

    const sqlMissing = buildCellDocument(
      { ...base, language: "sqlite", sourceLanguage: "sql", code: "SELECT 1" },
      "nonce-3",
    );
    expect(sqlMissing).toContain("SQLite runner assets are unavailable");

    const sql = buildCellDocument(
      { ...base, language: "sqlite", sourceLanguage: "sql", code: "SELECT 1" },
      "nonce-4",
      { sqlJsSource: "module.exports.init=1", sqlWasmBase64: "AAAA" },
    );
    expect(sql).toContain("SQL_WASM_BASE64");
    expect(sql).toContain("db.exec");

    const python = buildCellDocument(
      { ...base, language: "python", sourceLanguage: "python", code: "print(1)" },
      "nonce-5",
      { pyodideBaseUrl: "/pyodide/", origin: "http://127.0.0.1:8787" },
    );
    expect(python).toContain("/pyodide/pyodide.js");
    expect(python).toContain("http://127.0.0.1:8787");
    expect(python).toContain("loadPyodide");
  });
});

describe("audio toggle rules", () => {
  beforeEach(() => localStorage.clear());
  it("defaults to muted and persists opt-in", () => {
    expect(loadAudioPrefs().enabled).toBe(false);
    saveAudioPrefs({ enabled: true, volume: 0.4 });
    expect(loadAudioPrefs()).toEqual({ enabled: true, volume: 0.4 });
    expect(localStorage.getItem(AUDIO_STORAGE_KEY)).toContain('"enabled":true');
  });
  it("toggles only on plain M outside editable fields", () => {
    const input = document.createElement("input");
    expect(
      isAudioToggleKey({
        key: "m",
        target: document.body,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        repeat: false,
      }),
    ).toBe(true);
    expect(
      isAudioToggleKey({
        key: "M",
        target: input,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        repeat: false,
      }),
    ).toBe(false);
    expect(
      isAudioToggleKey({
        key: "m",
        target: document.body,
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        repeat: false,
      }),
    ).toBe(false);
    expect(
      isAudioToggleKey({
        key: "m",
        target: document.body,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        repeat: true,
      }),
    ).toBe(false);
    expect(
      isAudioToggleKey({
        key: "x",
        target: document.body,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        repeat: false,
      }),
    ).toBe(false);
  });
});

describe("mobile navigation (UX-NAV-01..03)", () => {
  it("fifth slot defaults to Notes and moves into hub when displaced", () => {
    expect(lastSlotTarget("notes")).toEqual({ label: "Notes", path: "/notes" });
    expect(lastSlotTarget("projects")).toEqual({ label: "Projects", path: "/projects" });
    const hubWithNotes = hubEntries("notes");
    expect(hubWithNotes.map((e) => e.id)).toEqual([
      "projects",
      "knowledge",
      "calendar",
      "profile",
      "workspace",
    ]);
    const hubWithProjects = hubEntries("projects");
    expect(hubWithProjects.map((e) => e.id)).toContain("notes");
    expect(hubWithProjects.map((e) => e.id)).not.toContain("projects");
    expect(hubEntries("notes").map((e) => e.id)).not.toContain("today");
    expect(hubEntries("notes").map((e) => e.id)).not.toContain("inbox");
    expect(hubEntries("notes").map((e) => e.id)).not.toContain("study");
  });

  it("renders five slots, opens hub with Escape restore and Capture action", () => {
    cleanup();
    const navigated: string[] = [];
    let captured = 0;
    render(
      <MobileNav
        route="/today"
        navigate={(to) => navigated.push(to)}
        lastSlot="notes"
        onChooseSlot={() => {}}
        onCapture={() => {
          captured += 1;
        }}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Mobile primary navigation" });
    expect(nav.children).toHaveLength(5);
    const menu = screen.getByRole("button", { name: "Menu" });
    fireEvent.click(menu);
    expect(screen.getByRole("menu", { name: "All sections" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Capture" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Calendar" }));
    expect(navigated).toEqual(["/calendar"]);
    fireEvent.click(menu);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "All sections" })).toBeNull();
    fireEvent.click(menu);
    fireEvent.click(screen.getByRole("menuitem", { name: "Capture" }));
    expect(captured).toBe(1);
  });
});

describe("note creation menu and reminders", () => {
  it("keeps the six actions in PRD order", () => {
    expect(NEW_ACTIONS.map((a) => a.id)).toEqual([
      "quick",
      "note",
      "checklist",
      "task",
      "reminder",
      "study",
    ]);
    expect(NEW_ACTIONS.map((a) => a.label)).toEqual([
      "Quick note",
      "Note",
      "Checklist",
      "Task",
      "Reminder",
      "Study card",
    ]);
  });

  it("notifies only due reminders and is best-effort when unsupported", () => {
    expect(typeof notificationSupported()).toBe("boolean");
    expect(
      notifyDueReminders(
        [{ id: "1", title: "Later", reminderAt: "2030-01-01T00:00:00.000Z" }],
        new Date("2026-01-01T00:00:00.000Z"),
      ),
    ).toEqual([]);
  });
});

import {
  isLocalCacheEnabled,
  setLocalCacheEnabled,
  clearLocalDrafts,
  CACHE_KEY,
} from "../src/cache-prefs.js";
import { parseCornell, computeFoldRanges } from "../src/editor-helpers.js";
import { CornellRecall } from "../src/components/Editor.js";

describe("S6 web UX helpers", () => {
  beforeEach(() => localStorage.clear());
  it("cache prefs default on, off clears drafts", () => {
    expect(isLocalCacheEnabled()).toBe(true);
    localStorage.setItem("mementos:draft:1", "x");
    localStorage.setItem("mementos:draft:2", "y");
    localStorage.setItem("other", "z");
    setLocalCacheEnabled(false);
    expect(localStorage.getItem(CACHE_KEY)).toBe("off");
    expect(isLocalCacheEnabled()).toBe(false);
    expect(localStorage.getItem("mementos:draft:1")).toBeNull();
    expect(localStorage.getItem("other")).toBe("z");
    setLocalCacheEnabled(true);
    expect(localStorage.getItem(CACHE_KEY)).toBe("on");
    localStorage.setItem("mementos:draft:3", "q");
    expect(clearLocalDrafts()).toBe(1);
  });
  it("cornell parser maps cues index-wise and fallback", () => {
    const p = parseCornell("## Cue\n- Q1\n- Q2\n\n## Notes\n- A1\n- A2\n\n## Summary\nSum");
    expect(p?.pairs).toEqual([
      { cue: "Q1", answer: "A1" },
      { cue: "Q2", answer: "A2" },
    ]);
    expect(p?.summary).toBe("Sum");
    const fb = parseCornell("## Cues\n- Q1\n- Q2\n\n## Notes\nOnly note");
    expect(fb?.pairs[1]?.answer).toBe("Only note");
    expect(parseCornell("# Hi\ntext")).toBeNull();
  });
  it("cornell recall hides answers until reveal", () => {
    cleanup();
    render(
      <CornellRecall markdown={"## Cue\n- Q1\n- Q2\n\n## Notes\n- A1\n- A2\n\n## Summary\nSum"} />,
    );
    expect(screen.queryByText("A1")).toBeNull();
    const buttons = screen.getAllByRole("button", { name: "Reveal answer" });
    fireEvent.click(buttons[0]!);
    expect(screen.getByText("A1")).toBeTruthy();
    expect(screen.queryByText("A2")).toBeNull();
    expect(screen.getByText("Sum")).toBeTruthy();
  });
  it("fold ranges stop at same/higher heading", () => {
    const html = "<h2>One</h2><p>a</p><h3>Sub</h3><p>b</p><h2>Two</h2><p>c</p>";
    const r = computeFoldRanges(html);
    expect(r.map((x) => x.text)).toEqual(["One", "Sub", "Two"]);
    expect(html.slice(r[0]!.start, r[0]!.end)).toContain("Sub");
    expect(html.slice(r[0]!.start, r[0]!.end)).not.toContain("c");
    expect(html.slice(r[1]!.start, r[1]!.end)).toBe("<h3>Sub</h3><p>b</p>");
  });
});

describe("initial auth bootstrap (dev auto-login)", () => {
  beforeEach(() => localStorage.clear());

  it("pure decision: session wins, then dev-login, then signed-out", () => {
    expect(initialAuthStep({ meOk: true, devAuth: true })).toBe("signed-in");
    expect(initialAuthStep({ meOk: false, devAuth: true })).toBe("dev-login");
    expect(initialAuthStep({ meOk: false, devAuth: false })).toBe("signed-out");
    expect(initialAuthStep({ meOk: false })).toBe("signed-out");
  });

  it("existing session short-circuits via config.authenticated and stores csrf without a 401 probe", async () => {
    const calls: string[] = [];
    const client: AuthBootstrapClient = {
      me: async () => {
        calls.push("me");
        return { csrfToken: "csrf-session" };
      },
      config: async () => {
        calls.push("config");
        return { devAuth: true, userExists: true, authenticated: true };
      },
      devLogin: async () => {
        calls.push("devLogin");
        return { csrfToken: "csrf-dev" };
      },
    };
    const tokens: (string | undefined)[] = [];
    const decision = await resolveInitialAuth(client, (t) => tokens.push(t));
    expect(decision).toBe("session");
    expect(tokens).toEqual(["csrf-session"]);
    expect(calls).toEqual(["config", "me"]);
  });

  it("401 then devAuth true dev-logins and stores csrf (no reload)", async () => {
    const client: AuthBootstrapClient = {
      me: async () => {
        throw new Error("401");
      },
      config: async () => ({ devAuth: true, userExists: false, authenticated: false }),
      devLogin: async () => ({ csrfToken: "csrf-dev" }),
    };
    const tokens: (string | undefined)[] = [];
    expect(await resolveInitialAuth(client, (t) => tokens.push(t))).toBe("dev");
    expect(tokens).toEqual(["csrf-dev"]);
  });

  it("devAuth false or devLogin failure falls back to signed-out", async () => {
    const off: AuthBootstrapClient = {
      me: async () => {
        throw new Error("401");
      },
      config: async () => ({ devAuth: false, userExists: true, authenticated: false }),
      devLogin: async () => {
        throw new Error("should not be called");
      },
    };
    expect(await resolveInitialAuth(off, () => {})).toBe("signed-out");
    const failing: AuthBootstrapClient = {
      me: async () => {
        throw new Error("401");
      },
      config: async () => ({ devAuth: true, userExists: true, authenticated: false }),
      devLogin: async () => {
        throw new Error("404");
      },
    };
    expect(await resolveInitialAuth(failing, () => {})).toBe("signed-out");
  });

  it("setCsrf persists the token the api client will send", () => {
    setCsrf("csrf-xyz");
    expect(getCsrf()).toBe("csrf-xyz");
    setCsrf(undefined);
    expect(getCsrf()).toBeUndefined();
  });
});
