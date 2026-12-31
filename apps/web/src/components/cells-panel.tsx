import { useRef, useState } from "react";
import { Button, Pill } from "@mementos/ui";
import {
  defaultTimeout,
  isCellEnabled,
  listRunnableBlocks,
  runCellInSandbox,
  type CellRunHandle,
  type CellRunResult,
  type RunnableBlock,
} from "../cells.js";
import type { CellDocumentDeps } from "../cells.js";

async function loadSqlDeps(): Promise<CellDocumentDeps> {
  const [sqlUrl, wasmUrl] = await Promise.all([
    import("sql.js/dist/sql-wasm.js?url").then((m) => m.default),
    import("sql.js/dist/sql-wasm.wasm?url").then((m) => m.default),
  ]);
  const [source, wasmBuffer] = await Promise.all([
    fetch(sqlUrl).then((r) => r.text()),
    fetch(wasmUrl).then((r) => r.arrayBuffer()),
  ]);
  const bytes = new Uint8Array(wasmBuffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return { sqlJsSource: source, sqlWasmBase64: btoa(binary), pyodideBaseUrl: "/pyodide/" };
}

interface CellState {
  running: boolean;
  result: CellRunResult | null;
}

export interface InteractiveCellsProps {
  markdown: string;
  properties: Record<string, unknown>;
  onChangeProperties: (next: Record<string, unknown>) => void;
  /** Persist cell enablement immediately when true (note already saved). */
  onPersist?: (next: Record<string, unknown>) => void;
}

/**
 * CELL-01..05: fenced code blocks stay inert until explicitly enabled per block.
 * Enabled cells execute in a sandboxed opaque-origin iframe with a strict CSP; the parent enforces
 * a timeout and cancellation by destroying the iframe. No shell commands or server-side programs.
 */
export function InteractiveCells({
  markdown,
  properties,
  onChangeProperties,
  onPersist,
}: InteractiveCellsProps) {
  const blocks = listRunnableBlocks(markdown);
  const [states, setStates] = useState<Record<number, CellState>>({});
  const handles = useRef<Record<number, CellRunHandle | undefined>>({});
  const mounts = useRef<Record<number, HTMLDivElement | null>>({});
  if (blocks.length === 0) return null;

  function toggle(block: RunnableBlock, enabled: boolean) {
    const next = { ...properties, cells: enabledCells(properties, block, enabled) };
    onChangeProperties(next);
    onPersist?.(next);
  }

  function enabledCells(
    props: Record<string, unknown>,
    block: RunnableBlock,
    enabled: boolean,
  ): unknown[] {
    const existing = Array.isArray(props.cells) ? [...(props.cells as { index: number }[])] : [];
    const without = existing.filter((cell) => cell.index !== block.index);
    if (!enabled) return without;
    return [
      ...without,
      {
        index: block.index,
        enabled: true,
        runner: block.language,
        timeoutMs: defaultTimeout(block.language),
      },
    ];
  }

  async function run(block: RunnableBlock) {
    const mount = mounts.current[block.index];
    if (!mount) return;
    handles.current[block.index]?.cancel();
    mount.innerHTML = "";
    setStates((prev) => ({ ...prev, [block.index]: { running: true, result: null } }));
    const handle = runCellInSandbox(block, {
      mount,
      timeoutMs: defaultTimeout(block.language),
      loadDeps: block.language === "sqlite" ? loadSqlDeps : undefined,
      pyodideBaseUrl: block.language === "python" ? "/pyodide/" : undefined,
    });
    handles.current[block.index] = handle;
    const result = await handle.promise;
    setStates((prev) => ({ ...prev, [block.index]: { running: false, result } }));
  }

  function cancel(block: RunnableBlock) {
    handles.current[block.index]?.cancel();
  }

  return (
    <section className="cells-panel" aria-label="Interactive cells">
      <h2 className="section-title">Interactive cells</h2>
      <p className="section-hint">
        Code blocks are inert until you explicitly enable a cell. Enabled cells run isolated in a
        sandboxed frame (no network, no credentials, bounded time).
      </p>
      {blocks.map((block) => {
        const enabled = isCellEnabled(
          Array.isArray(properties.cells)
            ? (properties.cells as Parameters<typeof isCellEnabled>[0])
            : [],
          block.index,
        );
        const state = states[block.index];
        return (
          <article
            key={`${block.index}-${block.language}`}
            className="cell-card"
            data-language={block.language}
          >
            <header className="cell-card__head">
              <div className="cell-card__meta">
                <Pill tone="ink">{block.language}</Pill>
                <span className="cell-card__preview">
                  {block.code.split("\n")[0]?.slice(0, 60)}
                </span>
              </div>
              <label className="cell-card__toggle">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(event) => toggle(block, event.target.checked)}
                />
                <span>Enable execution</span>
              </label>
            </header>
            {enabled && (
              <>
                <div className="cell-card__actions">
                  <Button onClick={() => run(block)} disabled={state?.running}>
                    {state?.running ? "Running…" : "Run cell"}
                  </Button>
                  {state?.running && (
                    <Button variant="secondary" onClick={() => cancel(block)}>
                      Cancel
                    </Button>
                  )}
                </div>
                <div
                  className="cell-card__mount"
                  ref={(el) => {
                    mounts.current[block.index] = el;
                  }}
                />
                {state?.result && (
                  <pre
                    className={`cell-card__output${state.result.ok ? "" : " is-error"}`}
                    role="status"
                  >
                    {state.result.timedOut
                      ? "⏱ "
                      : state.result.cancelled
                        ? "✕ "
                        : state.result.ok
                          ? "✓ "
                          : "✗ "}
                    {state.result.output || (state.result.ok ? "(no output)" : "(error)")}
                    {"\n"}
                    <span className="cell-card__timing">{state.result.durationMs}ms</span>
                  </pre>
                )}
              </>
            )}
          </article>
        );
      })}
    </section>
  );
}

/** Persist only the enabled cells list into note properties (helper for hosts). */
export function withEnabledCells(
  properties: Record<string, unknown>,
  cells: unknown[],
): Record<string, unknown> {
  return { ...properties, cells };
}
