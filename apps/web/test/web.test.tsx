import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { defaultTimeout, buildCellDocument, listRunnableBlocks, parseCellConfig, setCellEnabled, isCellEnabled, MAX_OUTPUT_CHARS, type RunnableBlock } from "../src/cells.js";
import { AUDIO_STORAGE_KEY, isAudioToggleKey, loadAudioPrefs, saveAudioPrefs } from "../src/audio.js";
import { lastSlotTarget, hubEntries, MobileNav } from "../src/components/shell.js";
import { NEW_ACTIONS } from "../src/components/new-menu.js";
import { notifyDueReminders, notificationSupported } from "../src/notifications.js";

describe("interactive cells", () => {
  it("lists only runnable code blocks and keeps fenced code inert until enabled", () => {
    const markdown = "# Demo\n\n```bash\necho hi\n```\n\n```js\n1 + 1\n```\n\n```sql\nSELECT 1;\n```\n\n```python\nprint(2)\n```\n";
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
    const js = buildCellDocument({ ...base, language: "js", sourceLanguage: "js", code: "console.log('hi')" }, "nonce-1");
    expect(js).toContain("default-src 'none'");
    expect(js).toContain("connect-src 'none'");
    expect(js).toContain("window.__CELL_NONCE = \"nonce-1\"");
    expect(js).toContain(String(MAX_OUTPUT_CHARS));
    expect(js).not.toContain("<script srcdoc");

    const html = buildCellDocument({ ...base, language: "html", sourceLanguage: "html", code: "<h1>ok</h1>" }, "nonce-2");
    expect(html).toContain("<h1>ok</h1>");
    expect(html).toContain("default-src 'none'");

    const sqlMissing = buildCellDocument({ ...base, language: "sqlite", sourceLanguage: "sql", code: "SELECT 1" }, "nonce-3");
    expect(sqlMissing).toContain("SQLite runner assets are unavailable");

    const sql = buildCellDocument({ ...base, language: "sqlite", sourceLanguage: "sql", code: "SELECT 1" }, "nonce-4", { sqlJsSource: "module.exports.init=1", sqlWasmBase64: "AAAA" });
    expect(sql).toContain("SQL_WASM_BASE64");
    expect(sql).toContain("db.exec");

    const python = buildCellDocument({ ...base, language: "python", sourceLanguage: "python", code: "print(1)" }, "nonce-5", { pyodideBaseUrl: "/pyodide/", origin: "http://127.0.0.1:8787" });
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
    expect(localStorage.getItem(AUDIO_STORAGE_KEY)).toContain("\"enabled\":true");
  });
  it("toggles only on plain M outside editable fields", () => {
    const input = document.createElement("input");
    expect(isAudioToggleKey({ key: "m", target: document.body, metaKey: false, ctrlKey: false, altKey: false, repeat: false })).toBe(true);
    expect(isAudioToggleKey({ key: "M", target: input, metaKey: false, ctrlKey: false, altKey: false, repeat: false })).toBe(false);
    expect(isAudioToggleKey({ key: "m", target: document.body, metaKey: true, ctrlKey: false, altKey: false, repeat: false })).toBe(false);
    expect(isAudioToggleKey({ key: "m", target: document.body, metaKey: false, ctrlKey: false, altKey: false, repeat: true })).toBe(false);
    expect(isAudioToggleKey({ key: "x", target: document.body, metaKey: false, ctrlKey: false, altKey: false, repeat: false })).toBe(false);
  });
});

describe("mobile navigation (UX-NAV-01..03)", () => {
  it("fifth slot defaults to Notes and moves into hub when displaced", () => {
    expect(lastSlotTarget("notes")).toEqual({ label: "Notes", path: "/notes" });
    expect(lastSlotTarget("projects")).toEqual({ label: "Projects", path: "/projects" });
    const hubWithNotes = hubEntries("notes");
    expect(hubWithNotes.map((e) => e.id)).toEqual(["projects", "knowledge", "calendar", "profile", "workspace"]);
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
    render(<MobileNav route="/today" navigate={(to) => navigated.push(to)} lastSlot="notes" onChooseSlot={() => {}} onCapture={() => { captured += 1; }} />);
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
    expect(NEW_ACTIONS.map((a) => a.id)).toEqual(["quick", "note", "checklist", "task", "reminder", "study"]);
    expect(NEW_ACTIONS.map((a) => a.label)).toEqual(["Quick note", "Note", "Checklist", "Task", "Reminder", "Study card"]);
  });

  it("notifies only due reminders and is best-effort when unsupported", () => {
    expect(typeof notificationSupported()).toBe("boolean");
    expect(notifyDueReminders([{ id: "1", title: "Later", reminderAt: "2030-01-01T00:00:00.000Z" }], new Date("2026-01-01T00:00:00.000Z"))).toEqual([]);
  });
});
