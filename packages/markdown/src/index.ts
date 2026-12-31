import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import { visit } from "unist-util-visit";
import { toString as mdastToString } from "mdast-util-to-string";
import type { Root as MdastRoot } from "mdast";
import type { Element, ElementContent, Root as HastRoot, Text } from "hast";

/* ------------------------------------------------------------------ slug */

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** Shared dedupe so renderer heading ids and extractOutline agree. */
function slugAssigner(): (text: string) => string {
  const counts = new Map<string, number>();
  return (text: string) => {
    const base = slugify(text) || "section";
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    return n === 0 ? base : `${base}-${n}`;
  };
}

/* -------------------------------------------------------------- mdast parse */

function parse(markdown: string): MdastRoot {
  return unified().use(remarkParse).use(remarkGfm).use(remarkMath).parse(markdown) as MdastRoot;
}

export interface OutlineItem {
  id: string;
  text: string;
  level: number;
}

export function extractOutline(markdown: string): OutlineItem[] {
  const tree = parse(markdown);
  const assign = slugAssigner();
  const out: OutlineItem[] = [];
  visit(tree, "heading", (node) => {
    const text = mdastToString(node).trim();
    out.push({ id: assign(text), text, level: node.depth });
  });
  return out;
}

const WIKILINK_RE = /\[\[([^\]|]+?)(?:\|([^\]]*?))?\]\]/g;

export function extractInternalLinks(markdown: string): string[] {
  const tree = parse(markdown);
  const seen = new Set<string>();
  const out: string[] = [];
  visit(tree, "text", (node) => {
    for (const m of node.value.matchAll(WIKILINK_RE)) {
      const title = (m[1] ?? "").trim();
      if (title && !seen.has(title)) {
        seen.add(title);
        out.push(title);
      }
    }
  });
  return out;
}

function collectText(node: unknown, parts: string[]): void {
  if (!node || typeof node !== "object") return;
  const n = node as { type?: string; value?: string; children?: unknown[] };
  if (n.type === "code" || n.type === "html") return;
  if ((n.type === "text" || n.type === "inlineCode") && typeof n.value === "string") {
    parts.push(n.value);
  }
  if (Array.isArray(n.children)) for (const c of n.children) collectText(c, parts);
}

export function extractExcerpt(markdown: string, maxLength = 180): string {
  if (maxLength <= 0) return "";
  const tree = parse(markdown);
  const parts: string[] = [];
  collectText(tree, parts);
  const text = parts.join(" ").replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) return text;
  if (maxLength === 1) return "…";
  let cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > maxLength / 2) cut = cut.slice(0, lastSpace);
  return cut.trimEnd() + "…";
}

export interface CodeBlock {
  language: string;
  code: string;
  index: number;
}

export function extractCodeBlocks(markdown: string): CodeBlock[] {
  const tree = parse(markdown);
  const out: CodeBlock[] = [];
  visit(tree, "code", (node) => {
    out.push({ language: node.lang ?? "", code: node.value, index: out.length });
  });
  return out;
}

/* ---------------------------------------------------------- hast transforms */

function hastText(node: Element | HastRoot): string {
  let out = "";
  const walk = (n: ElementContent | HastRoot): void => {
    if (n.type === "text") out += n.value;
    else if (n.type === "element") n.children.forEach(walk);
    else if ("children" in n) n.children.forEach((c) => walk(c as ElementContent));
  };
  walk(node);
  return out;
}

function transformMermaid(node: Element | HastRoot): void {
  if (!("children" in node)) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === "element" && child.tagName === "pre") {
      const code = child.children.find((c) => c.type === "element" && c.tagName === "code");
      const cls = code?.type === "element" ? code.properties?.className : undefined;
      const classes = Array.isArray(cls) ? cls.map(String) : cls ? [String(cls)] : [];
      if (classes.includes("language-mermaid")) {
        return [
          {
            type: "element",
            tagName: "div",
            properties: { className: ["mermaid"] },
            children: [{ type: "text", value: hastText(child) }],
          } as Element,
        ];
      }
    }
    if (child.type === "element") transformMermaid(child);
    return [child];
  }) as ElementContent[];
}

function firstTextNode(el: Element): Text | null {
  for (const c of el.children) {
    if (c.type === "text" && c.value.trim() !== "") return c;
    if (c.type === "element") {
      const t = firstTextNode(c);
      if (t) return t;
    }
  }
  return null;
}

function transformCallouts(node: Element | HastRoot): void {
  const children = "children" in node ? node.children : [];
  for (const child of children) {
    if (child.type !== "element") continue;
    if (child.tagName === "blockquote") {
      const first = firstTextNode(child);
      const m = first?.value.match(/^\s*\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\][ \t]*(\r?\n)?/i);
      if (first && m && m[1]) {
        const kind = m[1].toLowerCase();
        first.value = first.value.slice(m[0].length).replace(/^[ \t]+/, "");
        const existing = child.properties?.className;
        const existingClasses = Array.isArray(existing)
          ? existing.map(String)
          : existing
            ? [String(existing)]
            : [];
        child.tagName = "div";
        child.properties = {
          ...child.properties,
          className: ["callout", `callout-${kind}`, ...existingClasses],
        };
      }
    }
    transformCallouts(child);
  }
}

function transformWikilinks(node: Element | HastRoot, inCode = false): void {
  if (!("children" in node)) return;
  const nowInCode =
    inCode || (node.type === "element" && (node.tagName === "pre" || node.tagName === "code"));
  const out: ElementContent[] = [];
  for (const child of node.children) {
    if (child.type === "text" && !nowInCode && child.value.includes("[[")) {
      let last = 0;
      let matched = false;
      for (const m of child.value.matchAll(WIKILINK_RE)) {
        matched = true;
        const idx = m.index ?? 0;
        if (idx > last) out.push({ type: "text", value: child.value.slice(last, idx) });
        const title = (m[1] ?? "").trim();
        const label = (m[2] ?? "").trim() || title;
        out.push({
          type: "element",
          tagName: "a",
          properties: { href: `#note/${encodeURIComponent(title)}`, dataNoteLink: title },
          children: [{ type: "text", value: label }],
        });
        last = idx + m[0].length;
      }
      if (matched) {
        if (last < child.value.length) out.push({ type: "text", value: child.value.slice(last) });
        continue;
      }
    }
    if (child.type === "element") transformWikilinks(child, nowInCode);
    out.push(child as ElementContent);
  }
  node.children = out;
}

function transformHeadings(tree: HastRoot): void {
  const assign = slugAssigner();
  const walk = (node: Element | HastRoot): void => {
    for (const child of "children" in node ? node.children : []) {
      if (child.type !== "element") continue;
      if (/^h[1-6]$/.test(child.tagName)) {
        const id = assign(hastText(child).trim());
        child.properties = { ...child.properties, id };
      }
      walk(child);
    }
  };
  walk(tree);
}

function customTransforms() {
  return (tree: HastRoot) => {
    transformMermaid(tree);
    transformCallouts(tree);
    transformWikilinks(tree);
    transformHeadings(tree);
  };
}

/* --------------------------------------------------------------- sanitize */

const CLASS_RE = /^[a-zA-Z0-9-_ ]+$/;
const sanitizeSchema: Parameters<typeof rehypeSanitize>[0] = {
  ancestors: {
    tbody: ["table"],
    td: ["table"],
    th: ["table"],
    thead: ["table"],
    tfoot: ["table"],
    tr: ["table"],
  },
  attributes: {
    "*": ["id", "title", "lang", "dir"],
    a: ["href", "dataNoteLink", ["className", CLASS_RE]],
    blockquote: ["cite"],
    code: [["className", CLASS_RE]],
    div: [["className", CLASS_RE]],
    img: ["src", "alt", "title"],
    input: [["type", "checkbox"], ["disabled", true], "checked"],
    li: [["className", CLASS_RE]],
    ol: [["className", CLASS_RE]],
    pre: [["className", CLASS_RE]],
    section: [["className", CLASS_RE]],
    span: [["className", CLASS_RE], "style", ["ariaHidden", true], "aria-label"],
    // MathML emitted by KaTeX
    math: ["display", "aria-label"],
    semantics: [],
    annotation: ["encoding"],
    mi: [],
    mo: [],
    mn: [],
    ms: [],
    mtext: [],
    mrow: [],
    mspace: ["width", "height"],
    mfrac: [],
    msqrt: [],
    mroot: [],
    msub: [],
    msup: [],
    msubsup: [],
    munder: [],
    mover: [],
    munderover: [],
    mtable: [],
    mtr: [],
    mtd: [],
    // KaTeX struts / sr-only helpers use these spans
    ul: [["className", CLASS_RE]],
  },
  clobber: [],
  protocols: {
    cite: ["http", "https"],
    href: ["http", "https", "mailto"],
    src: ["http", "https"],
  },
  required: { input: { disabled: true, type: "checkbox" } },
  strip: ["script", "style", "iframe", "object", "form"],
  tagNames: [
    "a",
    "b",
    "blockquote",
    "br",
    "code",
    "dd",
    "del",
    "details",
    "div",
    "dl",
    "dt",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "img",
    "input",
    "ins",
    "kbd",
    "li",
    "ol",
    "p",
    "pre",
    "q",
    "rp",
    "rt",
    "ruby",
    "s",
    "samp",
    "section",
    "span",
    "strike",
    "strong",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "ul",
    "math",
    "semantics",
    "annotation",
    "mi",
    "mo",
    "mn",
    "ms",
    "mtext",
    "mrow",
    "mspace",
    "mfrac",
    "msqrt",
    "mroot",
    "msub",
    "msup",
    "msubsup",
    "munder",
    "mover",
    "munderover",
    "mtable",
    "mtr",
    "mtd",
  ],
};

/* ------------------------------------------------------------------ render */

export async function renderMarkdown(markdown: string): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype)
    .use(customTransforms)
    .use(rehypeKatex, { strict: "ignore" })
    .use(rehypeHighlight, { detect: false })
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeStringify)
    .process(markdown);
  return String(file);
}
