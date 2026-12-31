import { extractCodeBlocks } from "@mementos/markdown";
import { interactiveCellSchema } from "@mementos/contracts";
import type { InteractiveCell } from "@mementos/contracts";

export type CellLanguage = "js" | "html" | "sqlite" | "python";

export interface RunnableBlock {
  index: number;
  language: CellLanguage;
  sourceLanguage: string;
  code: string;
}

const LANGUAGE_ALIASES: Record<string, CellLanguage> = {
  js: "js",
  javascript: "js",
  html: "html",
  css: "html",
  sql: "sqlite",
  sqlite: "sqlite",
  python: "python",
  py: "python",
};

export function runnableLanguage(language: string): CellLanguage | null {
  return LANGUAGE_ALIASES[language.trim().toLowerCase()] ?? null;
}

/** List code blocks in a note that can be enabled as interactive cells. */
export function listRunnableBlocks(markdown: string): RunnableBlock[] {
  return extractCodeBlocks(markdown).flatMap((block) => {
    const language = runnableLanguage(block.language);
    if (!language) return [];
    return [{ index: block.index, language, sourceLanguage: block.language, code: block.code }];
  });
}

/** Read the per-note interactive cell configuration from note properties (`cells`). */
export function parseCellConfig(properties: Record<string, unknown>): InteractiveCell[] {
  const raw = properties.cells;
  if (!Array.isArray(raw)) return [];
  const cells: InteractiveCell[] = [];
  for (const item of raw) {
    const parsed = interactiveCellSchema.safeParse(item);
    if (parsed.success) cells.push(parsed.data);
  }
  return cells;
}

export function isCellEnabled(cells: InteractiveCell[], index: number): boolean {
  return cells.some((cell) => cell.index === index && cell.enabled);
}

/** Toggle one code block's executable flag, keeping the rest of the note properties intact. */
export function setCellEnabled(
  properties: Record<string, unknown>,
  block: { index: number; language: CellLanguage },
  enabled: boolean,
  options: { timeoutMs?: number } = {},
): Record<string, unknown> {
  const existing = parseCellConfig(properties).filter((cell) => cell.index !== block.index);
  const next: InteractiveCell[] = enabled
    ? [
        ...existing,
        {
          index: block.index,
          enabled: true,
          runner: block.language,
          timeoutMs: options.timeoutMs ?? defaultTimeout(block.language),
        },
      ]
    : existing;
  return { ...properties, cells: next };
}

export function defaultTimeout(language: CellLanguage): number {
  if (language === "python") return 15000;
  if (language === "sqlite") return 8000;
  return 5000;
}

export const MAX_OUTPUT_CHARS = 10_000;
export const MAX_SQL_ROWS = 200;

const RESULT_TYPE = "mementos-cell-result";

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function cspFor(language: CellLanguage, origin: string | null): string {
  const scriptSrc =
    language === "python" && origin
      ? `'unsafe-inline' 'unsafe-eval' ${origin}`
      : "'unsafe-inline' 'unsafe-eval'";
  const connectSrc = language === "python" && origin ? origin : "'none'";
  return `default-src 'none'; script-src ${scriptSrc}; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src ${connectSrc}; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
}

export interface CellDocumentDeps {
  /** sql.js loader source (inlined so SQL runs without network access). */
  sqlJsSource?: string;
  /** Base64-encoded sql.js WASM binary. */
  sqlWasmBase64?: string;
  /** Self-hosted Pyodide base URL (e.g. "/pyodide/"), empty when unavailable. */
  pyodideBaseUrl?: string;
  origin?: string | null;
}

const RESULT_BRIDGE = `
function __post(payload) {
  parent.postMessage(Object.assign({ type: "${RESULT_TYPE}", nonce: window.__CELL_NONCE }, payload), "*");
}
function __fmt(value) {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
}
function __truncate(text) {
  return text.length > ${MAX_OUTPUT_CHARS} ? text.slice(0, ${MAX_OUTPUT_CHARS}) + "\\n… output truncated at ${MAX_OUTPUT_CHARS} characters" : text;
}
`;

function baseDocument(options: {
  nonce: string;
  csp: string;
  body: string;
  script: string;
}): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${options.csp.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"><script>window.__CELL_NONCE = ${jsonForScript(options.nonce)};</script><script>${RESULT_BRIDGE}</script><style>body{font-family:system-ui,sans-serif;margin:8px;background:#0a0a0a;color:#f5f1e8}pre,code{white-space:pre-wrap;word-break:break-word}table{border-collapse:collapse}td,th{border:1px solid #f5f1e8;padding:2px 6px}input,button,select{font:inherit}</style></head><body>${options.body}<script>${options.script}</script></body></html>`;
}

/** Build the isolated iframe document for an interactive cell. Everything runs inside a sandboxed opaque origin. */
export function buildCellDocument(
  block: RunnableBlock,
  nonce: string,
  deps: CellDocumentDeps = {},
): string {
  const csp = cspFor(block.language, deps.origin ?? null);
  if (block.language === "html") {
    return baseDocument({
      nonce,
      csp,
      body: block.code,
      script: "",
    });
  }
  if (block.language === "js") {
    return baseDocument({
      nonce,
      csp,
      body: '<pre id="out"></pre>',
      script: `
const logs = [];
const originalLog = console.log;
const push = (...args) => { logs.push(args.map(__fmt).join(" ")); };
console.log = push; console.warn = push; console.error = push; console.info = push;
(async () => {
  let value;
  try {
    value = await (new Function("return (async () => { " + ${jsonForScript(block.code)} + " })()"))();
    if (value !== undefined) push(value);
    __post({ ok: true, output: __truncate(logs.join("\\n")) });
  } catch (error) {
    __post({ ok: false, output: __truncate(logs.join("\\n") + (logs.length ? "\\n" : "") + (error && error.stack ? error.stack : String(error))) });
  } finally {
    console.log = originalLog;
  }
})();
`,
    });
  }
  if (block.language === "sqlite") {
    if (!deps.sqlJsSource || !deps.sqlWasmBase64) {
      return baseDocument({
        nonce,
        csp,
        body: "",
        script: `__post({ ok: false, output: "SQLite runner assets are unavailable." });`,
      });
    }
    return baseDocument({
      nonce,
      csp,
      body: "",
      script: `
const SQL_JS_SOURCE = ${jsonForScript(deps.sqlJsSource)};
const SQL_WASM_BASE64 = ${jsonForScript(deps.sqlWasmBase64)};
function __b64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
(function () {
  try {
    const moduleScope = { exports: {}, module: { exports: {} } };
    const factory = new Function("module", "exports", SQL_JS_SOURCE + "\\n;return module.exports;");
    const sqlJsModule = factory(moduleScope.module, moduleScope.exports);
    const initSqlJs = sqlJsModule && sqlJsModule.default ? sqlJsModule.default : (moduleScope.module.exports && moduleScope.module.exports.default) || sqlJsModule;
    Promise.resolve(initSqlJs({ wasmBinary: __b64ToBytes(SQL_WASM_BASE64) })).then((SQL) => {
      const db = new SQL.Database();
      try {
        const results = db.exec(${jsonForScript(block.code)});
        if (results.length === 0) {
          __post({ ok: true, output: "Statement executed (no rows returned)." });
        } else {
          const parts = [];
          for (const result of results) {
            const rows = result.values.slice(0, ${MAX_SQL_ROWS});
            parts.push([result.columns.join(" | "), ...rows.map((row) => row.map((cell) => (cell === null ? "NULL" : String(cell))).join(" | "))].join("\\n"));
            if (result.values.length > ${MAX_SQL_ROWS}) parts.push("… " + (result.values.length - ${MAX_SQL_ROWS}) + " more rows not shown");
          }
          __post({ ok: true, output: __truncate(parts.join("\\n\\n")) });
        }
      } catch (error) {
        __post({ ok: false, output: String(error && error.message ? error.message : error) });
      } finally {
        db.close();
      }
    }).catch((error) => __post({ ok: false, output: String(error) }));
  } catch (error) {
    __post({ ok: false, output: String(error && error.message ? error.message : error) });
  }
})();
`,
    });
  }
  if (block.language === "python") {
    if (!deps.pyodideBaseUrl) {
      return baseDocument({
        nonce,
        csp,
        body: "",
        script: `__post({ ok: false, output: "Python runtime is not vendored. Run pnpm vendor:pyodide." });`,
      });
    }
    const relativeBase = deps.pyodideBaseUrl.endsWith("/")
      ? deps.pyodideBaseUrl
      : `${deps.pyodideBaseUrl}/`;
    // Inside a sandboxed opaque-origin frame relative URLs cannot be resolved, so use the parent's absolute origin.
    const base =
      relativeBase.startsWith("/") && deps.origin ? `${deps.origin}${relativeBase}` : relativeBase;
    return baseDocument({
      nonce,
      csp,
      body: '<pre id="out"></pre>',
      script: `
(function () {
  const script = document.createElement("script");
  script.src = ${jsonForScript(`${base}pyodide.js`)};
  script.onload = async () => {
    const lines = [];
    try {
      const pyodide = await window.loadPyodide({ indexURL: ${jsonForScript(base)} });
      pyodide.setStdout({ batched: (text) => lines.push(text) });
      pyodide.setStderr({ batched: (text) => lines.push(text) });
      const result = await pyodide.runPythonAsync(${jsonForScript(block.code)});
      if (result !== undefined) lines.push(String(result));
      __post({ ok: true, output: __truncate(lines.join("\\n")) });
    } catch (error) {
      __post({ ok: false, output: __truncate(lines.join("\\n") + (lines.length ? "\\n" : "") + String(error && error.message ? error.message : error)) });
    }
  };
  script.onerror = () => __post({ ok: false, output: "Could not load the local Python runtime." });
  document.head.appendChild(script);
})();
`,
    });
  }
  return baseDocument({
    nonce,
    csp,
    body: "",
    script: `__post({ ok: false, output: "Unsupported language" });`,
  });
}

export interface CellRunResult {
  ok: boolean;
  output: string;
  durationMs: number;
  timedOut: boolean;
  cancelled: boolean;
}

export interface CellRunHandle {
  promise: Promise<CellRunResult>;
  cancel: () => void;
  iframe: HTMLIFrameElement;
}

export interface RunCellOptions extends CellDocumentDeps {
  timeoutMs?: number;
  /** Where to mount the sandboxed iframe (for HTML preview the iframe must be visible). */
  mount: HTMLElement;
  /** Resolve lazy runtime assets (sql.js source / wasm) only when a SQLite cell runs. */
  loadDeps?: () => Promise<CellDocumentDeps>;
  nonce?: string;
}

const CELL_SANDBOX = "allow-scripts";

/**
 * Execute a cell inside a sandboxed iframe with an opaque origin (no allow-same-origin, no credentials,
 * no storage, no top navigation, no forms). The parent enforces the timeout and terminates the iframe
 * (cancellation boundary); runtime messages are verified by iframe window identity plus a per-run nonce.
 */
export function runCellInSandbox(block: RunnableBlock, options: RunCellOptions): CellRunHandle {
  const nonce =
    options.nonce ?? `c_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
  const timeoutMs = options.timeoutMs ?? defaultTimeout(block.language);
  const started = performance.now();
  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", CELL_SANDBOX);
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.setAttribute("title", `Interactive ${block.language} cell`);
  iframe.style.width = "100%";
  iframe.style.border = "2px solid #0a0a0a";
  iframe.style.background = "#0a0a0a";
  iframe.style.minHeight = block.language === "html" ? "160px" : "48px";

  let settled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolveFn!: (result: CellRunResult) => void;
  const cleanup = (keepIframe = false) => {
    if (timer) clearTimeout(timer);
    window.removeEventListener("message", onMessage);
    if (!keepIframe && iframe.parentElement) iframe.parentElement.removeChild(iframe);
  };
  const settle = (result: CellRunResult, keepIframe = false) => {
    if (settled) return;
    settled = true;
    cleanup(keepIframe);
    resolveFn(result);
  };
  const onMessage = (event: MessageEvent) => {
    if (event.source !== iframe.contentWindow) return;
    const data = event.data as {
      type?: string;
      nonce?: string;
      ok?: boolean;
      output?: string;
    } | null;
    if (!data || data.type !== RESULT_TYPE || data.nonce !== nonce) return;
    settle({
      ok: Boolean(data.ok),
      output: String(data.output ?? ""),
      durationMs: Math.round(performance.now() - started),
      timedOut: false,
      cancelled: false,
    });
  };
  const promise = new Promise<CellRunResult>((resolve) => {
    resolveFn = resolve;
    window.addEventListener("message", onMessage);
    timer = setTimeout(() => {
      settle({
        ok: false,
        output: `Execution timed out after ${timeoutMs}ms and the sandbox was terminated.`,
        durationMs: Math.round(performance.now() - started),
        timedOut: true,
        cancelled: false,
      });
    }, timeoutMs);
    options.mount.appendChild(iframe);
    const activate = (deps: CellDocumentDeps) => {
      if (settled) return;
      const documentText = buildCellDocument(block, nonce, {
        ...deps,
        origin: options.origin ?? (typeof window !== "undefined" ? window.location.origin : null),
      });
      if (block.language === "html") {
        iframe.addEventListener("load", () => {
          setTimeout(
            () =>
              settle(
                {
                  ok: true,
                  output: "Rendered HTML/CSS preview in an isolated sandbox.",
                  durationMs: Math.round(performance.now() - started),
                  timedOut: false,
                  cancelled: false,
                },
                true,
              ),
            30,
          );
        });
      }
      iframe.srcdoc = documentText;
    };
    if (block.language === "sqlite" && options.loadDeps) {
      options
        .loadDeps()
        .then((deps) => activate(deps))
        .catch(() => activate({}));
    } else {
      activate(options);
    }
  });
  return {
    promise,
    iframe,
    cancel: () =>
      settle({
        ok: false,
        output: "Execution cancelled by the user.",
        durationMs: Math.round(performance.now() - started),
        timedOut: false,
        cancelled: true,
      }),
  };
}
