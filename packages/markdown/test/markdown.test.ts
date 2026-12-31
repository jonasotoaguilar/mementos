import { describe, expect, it } from "vitest";
import {
  extractCodeBlocks,
  extractExcerpt,
  extractInternalLinks,
  extractOutline,
  renderMarkdown,
  slugify,
} from "../src/index.js";

describe("renderMarkdown", () => {
  it("strips XSS: script, onerror, javascript: links", async () => {
    const html = await renderMarkdown(
      '# Hi\n\n<script>alert(1)</script>\n\n<img src="x" onerror="alert(1)">\n\n[click](javascript:alert(1))\n\nplain <b onclick="x()">bold</b>',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("alert(1)</script>");
    expect(html).toContain("click");
  });

  it("renders GFM table and checklist with disabled checkboxes", async () => {
    const html = await renderMarkdown("| A | B |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n- [ ] todo");
    expect(html).toContain("<table");
    expect(html).toContain("<td");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("disabled");
    expect(html).toContain("checked");
  });

  it("renders fenced code with syntax highlighting classes", async () => {
    const html = await renderMarkdown("```ts\nconst x: number = 1;\n```");
    expect(html).toContain("<code");
    expect(html).toContain("language-ts");
    expect(html).toMatch(/hljs|token|keyword/);
  });

  it("renders KaTeX math", async () => {
    const html = await renderMarkdown("Energy $E = mc^2$ and $$x^2 + y^2 = z^2$$");
    expect(html).toContain("katex");
    expect(html).not.toContain("language-math");
  });

  it("emits mermaid blocks as escaped div, no raw html", async () => {
    const html = await renderMarkdown("```mermaid\ngraph TD; A-->B; <script>x</script>\n```");
    expect(html).toContain('<div class="mermaid">');
    expect(html).toContain("graph TD");
    expect(html).not.toContain("<script>");
    expect(html).toMatch(/&lt;script&gt;|&#x3C;script>/);
  });

  it("converts callouts", async () => {
    const html = await renderMarkdown("> [!NOTE]\n> Remember this.\n\n> [!WARNING]\n> Careful.");
    expect(html).toContain("callout callout-note");
    expect(html).toContain("callout callout-warning");
    expect(html).toContain("Remember this.");
    expect(html).not.toContain("[!NOTE]");
  });

  it("converts wikilinks with alias", async () => {
    const html = await renderMarkdown("See [[My Note]] and [[Other|the other one]].");
    expect(html).toContain('href="#note/My%20Note"');
    expect(html).toContain('data-note-link="My Note"');
    expect(html).toContain(">My Note<");
    expect(html).toContain('data-note-link="Other"');
    expect(html).toContain(">the other one<");
  });

  it("gives headings stable slug ids matching extractOutline", async () => {
    const md = "# Hello World!\n\n## Hello World\n\n### Déjà Vu & More";
    const html = await renderMarkdown(md);
    const outline = extractOutline(md);
    expect(outline).toEqual([
      { id: "hello-world", text: "Hello World!", level: 1 },
      { id: "hello-world-1", text: "Hello World", level: 2 },
      { id: "deja-vu-more", text: "Déjà Vu & More", level: 3 },
    ]);
    for (const { id } of outline) expect(html).toContain(`id="${id}"`);
  });
});

describe("extractors", () => {
  it("slugify", () => {
    expect(slugify("Hello World!")).toBe("hello-world");
    expect(slugify("  Déjà Vu  ")).toBe("deja-vu");
    expect(slugify("a--b__c")).toBe("a-b__c");
  });

  it("extractInternalLinks dedupes and ignores code blocks", () => {
    expect(extractInternalLinks("[[A]] [[B|x]] [[A]]\n\n```\n[[C]]\n```")).toEqual(["A", "B"]);
  });

  it("extractExcerpt collapses whitespace and ellipsizes", () => {
    expect(extractExcerpt("# T\n\nHello   world\n\nmore   text")).toBe("T Hello world more text");
    const long = extractExcerpt("word ".repeat(100), 20);
    expect(long.length).toBeLessThanOrEqual(20);
    expect(long.endsWith("…")).toBe(true);
  });

  it("extractCodeBlocks returns language, code and index", () => {
    expect(extractCodeBlocks("```ts\nconst a=1\n```\n\ntext\n\n```\nplain\n```")).toEqual([
      { language: "ts", code: "const a=1", index: 0 },
      { language: "", code: "plain", index: 1 },
    ]);
  });
});
