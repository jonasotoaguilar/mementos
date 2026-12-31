import { describe, expect, it } from "vitest";
import {
  BUILTIN_TEMPLATES,
  exportTemplate,
  importTemplates,
  validateNoteAgainstTemplate,
  validateTemplateDefinition,
  validateTemplateValues,
} from "../src/index.js";

describe("BUILTIN_TEMPLATES", () => {
  it("all validate as definitions with unique slugs", () => {
    const slugs = BUILTIN_TEMPLATES.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "blank",
        "quick",
        "daily-note",
        "reminder",
        "shopping-list",
        "daily-checklist",
        "idea",
        "feature-request",
        "bug-report",
        "task",
        "adr",
        "rfc",
        "technical-reference",
        "code-snippet",
        "research-note",
        "experiment",
        "source-note",
        "cornell-note",
        "concept",
        "lecture",
        "worked-example",
        "agenda",
        "meeting-notes",
        "decisions",
        "tutorial",
        "how-to",
        "explanation",
        "reference",
      ]),
    );
    expect(BUILTIN_TEMPLATES.length).toBe(28);
    for (const t of BUILTIN_TEMPLATES) {
      expect(validateTemplateDefinition(t).ok, t.slug).toBe(true);
    }
  });

  it("task capability and adr/bug required fields", () => {
    const task = BUILTIN_TEMPLATES.find((t) => t.slug === "task")!;
    expect(task.capabilities).toContain("task");
    const adr = BUILTIN_TEMPLATES.find((t) => t.slug === "adr")!;
    expect(adr.fields.find((f) => f.key === "status")).toMatchObject({
      required: true,
      type: "select",
    });
    const bug = BUILTIN_TEMPLATES.find((t) => t.slug === "bug-report")!;
    expect(bug.fields.find((f) => f.key === "steps")).toMatchObject({ required: true });
  });
});

describe("validateTemplateValues", () => {
  it("required field errors are explainable per field key", () => {
    const bug = BUILTIN_TEMPLATES.find((t) => t.slug === "bug-report")!;
    const res = validateTemplateValues(bug, {});
    expect(res.ok).toBe(false);
    expect(res.errors.steps?.join(" ")).toMatch(/required/i);
    expect(res.errors.summary?.join(" ")).toMatch(/required/i);
  });

  it("substitutes placeholders and leaves unknown untouched, appends unreferenced fields", () => {
    const base = BUILTIN_TEMPLATES.find((t) => t.slug === "task")!;
    const tpl = { ...base, markdown: `${base.markdown}\n{{mystery}}\n` };
    const res = validateTemplateValues(tpl, { title: "Ship it", priority: "high" });
    // task markdown references {{title}}; due/priority may be unreferenced -> summary block
    expect(res.markdown).toContain("Ship it");
    expect(res.markdown).not.toContain("{{title}}");
    expect(res.markdown).toContain("{{mystery}}");
    expect(res.normalized.title).toBe("Ship it");
    if (!tpl.markdown.includes("{{priority}}") && res.normalized.priority) {
      expect(res.markdown).toContain("Priority");
    }
    expect(validateNoteAgainstTemplate(tpl, { title: "x" }).markdown).toContain("x");
  });

  it("validates number/select/boolean/date and applies defaults", () => {
    const tpl = {
      slug: "t",
      name: "T",
      category: "general" as const,
      description: "",
      markdown: "n={{n}} b={{b}} d={{d}} s={{s}}",
      defaultTags: [],
      actions: [],
      capabilities: [] as never[],
      fields: [
        { key: "n", label: "N", type: "number" as const, required: true },
        { key: "b", label: "B", type: "boolean" as const, required: false, defaultValue: true },
        { key: "d", label: "D", type: "date" as const, required: false },
        { key: "s", label: "S", type: "select" as const, required: true, options: ["a", "b"] },
      ],
    };
    const ok = validateTemplateValues(tpl, { n: "42", d: "2026-01-15", s: "a" });
    expect(ok.ok, JSON.stringify(ok.errors)).toBe(true);
    expect(ok.normalized).toMatchObject({ n: 42, b: true, s: "a" });
    expect(ok.markdown).toContain("n=42");

    const bad = validateTemplateValues(tpl, { n: "nope", b: "maybe", d: "2026-99-99", s: "zzz" });
    expect(bad.ok).toBe(false);
    expect(bad.errors.n?.join(" ")).toMatch(/number/i);
    expect(bad.errors.b?.join(" ")).toMatch(/boolean/i);
    expect(bad.errors.d?.join(" ")).toMatch(/date/i);
    expect(bad.errors.s?.join(" ")).toMatch(/one of/i);
  });
});

describe("definition validation & import/export", () => {
  it("rejects duplicate field keys and select without options", () => {
    const dup = validateTemplateDefinition({
      slug: "x",
      name: "X",
      category: "general",
      markdown: "",
      fields: [
        { key: "a", label: "A", type: "text" },
        { key: "a", label: "A2", type: "text" },
      ],
    });
    expect(dup.ok).toBe(false);
    expect(Object.values(dup.errors).flat().join(" ")).toMatch(/duplicate/i);

    const sel = validateTemplateDefinition({
      slug: "x",
      name: "X",
      category: "general",
      markdown: "",
      fields: [{ key: "s", label: "S", type: "select" }],
    });
    expect(sel.ok).toBe(false);
    expect(Object.values(sel.errors).flat().join(" ")).toMatch(/options/i);

    const badCat = validateTemplateDefinition({
      slug: "x",
      name: "X",
      category: "nope",
      markdown: "",
    });
    expect(badCat.ok).toBe(false);
  });

  it("export/import round-trip", () => {
    const task = BUILTIN_TEMPLATES.find((t) => t.slug === "task")!;
    const json = exportTemplate(task);
    const res = importTemplates(json);
    expect(res.ok).toBe(true);
    expect(res.templates[0]).toMatchObject({ slug: "task", name: task.name });
  });

  it("import rejects invalid JSON and invalid definitions", () => {
    const bad = importTemplates("{not json");
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);
    const badDef = importTemplates(JSON.stringify({ slug: "X BAD", name: "", category: "nope" }));
    expect(badDef.ok).toBe(false);
    expect(badDef.templates).toHaveLength(0);
  });
});
