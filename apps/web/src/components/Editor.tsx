import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, highlightActiveLine } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown as markdownLang } from "@codemirror/lang-markdown";
import { syntaxHighlighting, defaultHighlightStyle } from "@codemirror/language";
import {
  autocompletion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { Button, Pill } from "@mementos/ui";
import { api, ApiError } from "../api.js";
import { renderMarkdown, extractOutline } from "../markdown.js";
import { InteractiveCells } from "./cells-panel.js";
import { isLocalCacheEnabled } from "../cache-prefs.js";
import { parseCornell } from "../editor-helpers.js";

const MODES = ["source", "split", "preview", "reading"] as const;
type EditorMode = (typeof MODES)[number];

function draftKey(id: string): string {
  return `mementos:draft:${id}`;
}

export function CornellRecall({ markdown }: { markdown: string }) {
  const parsed = parseCornell(markdown);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  useEffect(() => {
    setRevealed({});
  }, [markdown]);
  if (!parsed) return null;
  return (
    <section className="cornell-recall" aria-label="Cornell recall">
      <h2 className="section-title">Cornell recall</h2>
      <ul className="cornell-recall__list">
        {parsed.pairs.map((pair, i) => {
          const open = Boolean(revealed[i]);
          return (
            <li key={i} className="cornell-recall__item">
              <span className="cornell-recall__cue">{pair.cue}</span>
              <button
                type="button"
                className="link-btn"
                aria-expanded={open}
                aria-controls={`cornell-answer-${i}`}
                onClick={() => setRevealed((r) => ({ ...r, [i]: !r[i] }))}
              >
                {open ? "Hide answer" : "Reveal answer"}
              </button>
              {open && (
                <p id={`cornell-answer-${i}`} className="cornell-recall__answer">
                  {pair.answer}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {parsed.summary && (
        <div className="cornell-recall__summary">
          <h3>Summary</h3>
          <p>{parsed.summary}</p>
        </div>
      )}
    </section>
  );
}

function MarkdownPreview({ source }: { source: string }) {
  const [html, setHtml] = useState("");
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setFolded({});
  }, [source]);
  useEffect(() => {
    let alive = true;
    renderMarkdown(source)
      .then((result) => alive && setHtml(result))
      .catch(() => alive && setHtml("<p>Preview unavailable</p>"));
    return () => {
      alive = false;
    };
  }, [source]);
  // Mermaid diagrams render lazily on the client (mermaid source is shown as text in the markdown package).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const nodes = Array.from(host.querySelectorAll<HTMLElement>(".mermaid"));
    if (nodes.length === 0) return;
    let cancelled = false;
    void import("mermaid")
      .then(async (module) => {
        const mermaid = module.default;
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "dark" });
        let index = 0;
        for (const node of nodes) {
          if (cancelled) return;
          const sourceCode = node.textContent ?? "";
          try {
            const rendered = await mermaid.render(
              `mementos-mermaid-${Date.now()}-${index++}`,
              sourceCode,
            );
            if (!cancelled) node.innerHTML = rendered.svg;
          } catch {
            if (!cancelled) node.setAttribute("data-mermaid-error", "true");
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [html]);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const headings = Array.from(host.querySelectorAll<HTMLElement>("h2, h3"));
    headings.forEach((heading, idx) => {
      const level = heading.tagName === "H2" ? 2 : 3;
      const text = (heading.textContent ?? "").replace(/[▾▸]\s*$/, "").trim();
      const key = `${level}:${text}:${idx}`;
      let btn = heading.querySelector<HTMLButtonElement>("button.section-fold");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "section-fold";
        btn.textContent = "▾";
        btn.setAttribute("aria-label", `Collapse section ${text}`);
        btn.addEventListener("click", () => setFolded((f) => ({ ...f, [key]: !f[key] })));
        heading.appendChild(btn);
      }
      const isFolded = Boolean(folded[key]);
      btn.setAttribute("aria-expanded", String(!isFolded));
      btn.setAttribute("aria-label", `${isFolded ? "Expand" : "Collapse"} section ${text}`);
      btn.textContent = isFolded ? "▸" : "▾";
      let sib = heading.nextElementSibling;
      while (sib) {
        if (sib.tagName === "H2" || sib.tagName === "H3") {
          const sibLevel = sib.tagName === "H2" ? 2 : 3;
          if (sibLevel <= level) break;
          if (!(sib instanceof HTMLElement)) break;
          sib.style.display = isFolded ? "none" : "";
        } else {
          (sib as HTMLElement).style.display = isFolded ? "none" : "";
        }
        sib = sib.nextElementSibling;
      }
    });
  }, [html, folded]);
  return (
    <div
      ref={hostRef}
      className="m-preview md-preview"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

interface CodeMirrorProps {
  value: string;
  onChange: (value: string) => void;
  noteTitles: string[];
  ariaLabel: string;
}

function CodeMirrorEditor({ value, onChange, noteTitles, ariaLabel }: CodeMirrorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const titlesRef = useRef(noteTitles);
  titlesRef.current = noteTitles;

  useEffect(() => {
    if (!hostRef.current) return;
    const linkCompletion = (context: CompletionContext): CompletionResult | null => {
      const before = context.matchBefore(/\[\[[^\]]*$/);
      if (!before) return null;
      const prefix = before.text.slice(2);
      const options = titlesRef.current
        .filter((title) => title.toLowerCase().includes(prefix.toLowerCase()))
        .slice(0, 20)
        .map((title) => ({ label: title, apply: `[[${title}]]`, type: "text" }));
      return { from: before.from + 2, options };
    };
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          highlightActiveLine(),
          markdownLang(),
          syntaxHighlighting(defaultHighlightStyle),
          autocompletion({ override: [linkCompletion] }),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ "aria-label": ariaLabel, spellcheck: "true" }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
      parent: hostRef.current,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div className="cm-host" ref={hostRef} />;
}

export function NoteEditor({
  noteId,
  navigate,
}: {
  noteId: string;
  navigate: (to: string) => void;
}) {
  const [note, setNote] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [mode, setMode] = useState<EditorMode>("split");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<any | null>(null);
  const [revisions, setRevisions] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [backlinks, setBacklinks] = useState<any[]>([]);
  const [noteTitles, setNoteTitles] = useState<string[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [draftRestored, setDraftRestored] = useState(false);
  const [recallMode, setRecallMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const loaded: any = await api.notes.get(noteId);
      setNote(loaded);
      setTitle(loaded.title);
      setMarkdown(loaded.markdown);
      setConflict(null);
      const draftRaw = isLocalCacheEnabled() ? localStorage.getItem(draftKey(noteId)) : null;
      if (draftRaw) {
        try {
          const draft = JSON.parse(draftRaw) as {
            title?: string;
            markdown?: string;
            revision?: number;
          };
          if (
            draft.revision === loaded.revision &&
            (draft.markdown !== loaded.markdown || draft.title !== loaded.title)
          ) {
            if (draft.markdown !== undefined) setMarkdown(draft.markdown);
            if (draft.title !== undefined) setTitle(draft.title);
            setDraftRestored(true);
          } else {
            localStorage.removeItem(draftKey(noteId));
          }
        } catch {
          /* ignore corrupt drafts */
        }
      }
      setDraftRestored(false);
      Promise.all([
        api.notes.revisions(noteId, { limit: 20 }),
        api.notes.attachments(noteId),
        api.notes.backlinks(noteId, { limit: 20 }),
        api.notes.list({ limit: 200 }),
      ])
        .then(([rev, att, back, list]) => {
          setRevisions((rev as any).items ?? []);
          setAttachments(att as any[]);
          setBacklinks((back as any).items ?? []);
          setNoteTitles(((list as any).items ?? []).map((n: any) => n.title));
        })
        .catch(() => {});
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }, [noteId]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    api.projects
      .list({ limit: 50 })
      .then((r: any) => setProjects(r.items))
      .catch(() => {});
  }, [noteId]);

  // Autosave local draft (debounced) so reloads/conflicts never lose text.
  useEffect(() => {
    if (!note) return;
    if (!isLocalCacheEnabled()) return;
    const timer = setTimeout(() => {
      if (markdown !== note.markdown || title !== note.title) {
        localStorage.setItem(
          draftKey(noteId),
          JSON.stringify({ title, markdown, revision: note.revision }),
        );
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [title, markdown, note, noteId]);

  const outline = useMemo(() => extractOutline(markdown), [markdown]);

  async function save(propertiesOverride?: Record<string, unknown>) {
    if (!note) return;
    setSaving(true);
    setMessage("");
    try {
      const updated: any = await api.notes.update(note.id, {
        expectedRevision: note.revision,
        title,
        markdown,
        ...(propertiesOverride ? { properties: propertiesOverride } : {}),
      });
      setNote(updated);
      localStorage.removeItem(draftKey(noteId));
      setDraftRestored(false);
      setMessage(`Saved revision ${updated.revision}`);
      setRevisions(((await api.notes.revisions(noteId, { limit: 20 })) as any).items ?? []);
    } catch (error) {
      if (error instanceof ApiError && error.code === "revision_conflict") {
        setConflict(error.current ?? { revision: "unknown" });
        setMessage(
          "Conflict: this note changed elsewhere. Reload the server version or keep your text as a new copy.",
        );
      } else if (error instanceof ApiError) {
        setMessage(
          error.fields
            ? `${error.message}: ${Object.values(error.fields).flat().join("; ")}`
            : error.message,
        );
      } else {
        setMessage(String(error));
      }
    } finally {
      setSaving(false);
    }
  }

  async function keepBoth() {
    try {
      const created: any = await api.notes.create({ title: `${title} (copy)`, markdown });
      localStorage.removeItem(draftKey(noteId));
      setConflict(null);
      navigate(`/notes/${created.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  function reloadServer() {
    const current = conflict;
    if (!current || typeof current !== "object") {
      void load();
      return;
    }
    setNote(current);
    setTitle(current.title);
    setMarkdown(current.markdown);
    setConflict(null);
    localStorage.removeItem(draftKey(noteId));
  }

  async function restoreRevision(revisionRowId: string) {
    if (!note) return;
    try {
      const updated: any = await api.notes.restoreRevision(note.id, revisionRowId, note.revision);
      setNote(updated);
      setTitle(updated.title);
      setMarkdown(updated.markdown);
      setMessage(`Restored into revision ${updated.revision} (later history preserved)`);
      setRevisions(((await api.notes.revisions(note.id, { limit: 20 })) as any).items ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function uploadAttachment(file: File) {
    if (!note) return;
    try {
      await api.notes.uploadAttachment(note.id, file, file.name);
      setAttachments(await api.notes.attachments(note.id));
      setMessage(`Attached ${file.name}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function promote() {
    if (!note) return;
    const project = projects.find((p) => p.id === note.projectId) ?? projects[0];
    if (!project) {
      setMessage("Create a project first in Projects before promoting this note.");
      return;
    }
    try {
      const ticket: any = await api.notes.promote(note.id, {
        projectId: project.id,
        expectedRevision: note.revision,
      });
      setMessage(`Promoted to ${ticket.key} (body stays in this note)`);
      navigate(`/projects?project=${project.id}&ticket=${ticket.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function deletePermanently() {
    if (!note) return;
    if (!window.confirm("Permanently delete this note? This cannot be undone.")) return;
    try {
      await api.notes.delete(note.id, true);
      navigate("/notes");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  if (!note) return <p className="muted">{message || "Loading note…"}</p>;

  return (
    <div className="note-editor">
      <header className="note-editor__bar">
        <div className="m-row">
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button variant="secondary" onClick={() => navigate("/notes")}>
            Back
          </Button>
          <Button
            variant="secondary"
            onClick={() => api.notes.archive(note.id).then(() => navigate("/notes"))}
          >
            Archive
          </Button>
          <Button
            variant="secondary"
            onClick={() => api.notes.trash(note.id).then(() => navigate("/notes"))}
          >
            Trash
          </Button>
          {note.state === "trash" && (
            <Button onClick={() => api.notes.restore(note.id).then((n: any) => setNote(n))}>
              Restore
            </Button>
          )}
          <Button variant="secondary" onClick={promote}>
            Promote to ticket
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              await api.notes.knowledgeMilestone(note.id, "verified_source");
              setMessage("Verified source recorded (+3 Knowledge XP once)");
            }}
          >
            Verified source
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const exp: any = await api.notes.export(note.id);
              const blob = new Blob([exp.markdown], { type: "text/markdown" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = exp.filename;
              a.click();
            }}
          >
            Export .md
          </Button>
          <Button variant="secondary" onClick={deletePermanently}>
            Delete
          </Button>
        </div>
        <div className="m-row note-editor__modes" role="group" aria-label="Editor mode">
          {parseCornell(markdown) && (
            <button
              type="button"
              className="seg-btn"
              aria-pressed={recallMode}
              onClick={() => setRecallMode((v) => !v)}
            >
              Recall mode
            </button>
          )}
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={`seg-btn${mode === m ? " is-active" : ""}`}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </header>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      {draftRestored && (
        <p role="status" className="status-line">
          Restored local draft for this revision.
        </p>
      )}
      {conflict && (
        <div className="conflict-banner" role="alert">
          <strong>Revision conflict.</strong> Server revision is {String(conflict.revision)}. Your
          local text was not overwritten.
          <div className="m-row">
            <Button onClick={reloadServer}>Load server version</Button>
            <Button variant="secondary" onClick={keepBoth}>
              Keep both (save as copy)
            </Button>
          </div>
        </div>
      )}
      <label className="m-label" htmlFor="note-title-input">
        Title
      </label>
      <input
        id="note-title-input"
        className="m-input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="m-row note-editor__meta">
        <Pill tone="ink">rev {note.revision}</Pill>
        {note.state !== "active" && <Pill tone="red">{note.state}</Pill>}
        {note.tags.map((tag: string) => (
          <Pill key={tag} tone="cyan">
            {tag}
          </Pill>
        ))}
        {note.capabilities.map((cap: string) => (
          <Pill key={cap} tone="gold">
            {cap}
          </Pill>
        ))}
      </div>
      <div className={`editor-grid editor-grid--${mode}`}>
        {(mode === "source" || mode === "split") && (
          <section className="editor-pane" aria-label="Markdown source">
            <CodeMirrorEditor
              value={markdown}
              onChange={setMarkdown}
              noteTitles={noteTitles}
              ariaLabel="Markdown source editor"
            />
          </section>
        )}
        {(mode === "split" || mode === "preview" || mode === "reading") && (
          <section
            className={`editor-pane preview-pane preview-pane--${mode}`}
            aria-label="Rendered preview"
          >
            <MarkdownPreview source={markdown} />
          </section>
        )}
      </div>
      {recallMode && parseCornell(markdown) && <CornellRecall markdown={markdown} />}
      {outline.length > 0 && (
        <nav className="outline" aria-label="Outline">
          <h2 className="section-title">Outline</h2>
          <ul>
            {outline.map((item) => (
              <li key={item.id} style={{ marginLeft: `${(item.level - 1) * 12}px` }}>
                <a href={`#${item.id}`}>{item.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <InteractiveCells
        markdown={markdown}
        properties={note.properties ?? {}}
        onChangeProperties={(next) => setNote({ ...note, properties: next })}
        onPersist={(next) => {
          void save(next);
        }}
      />
      <section className="attachments" aria-label="Attachments">
        <h2 className="section-title">Attachments</h2>
        <input
          ref={fileInputRef}
          type="file"
          hidden
          aria-label="Upload attachment"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadAttachment(file);
            event.target.value = "";
          }}
        />
        <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
          Attach file
        </Button>
        <ul className="attachments__list">
          {attachments.map((a) => (
            <li key={a.id}>
              <a href={`/api/v1/attachments/${a.id}/file`} target="_blank" rel="noreferrer">
                {a.filename}
              </a>
              <span className="muted">
                {" "}
                · {a.mime} · {a.size} bytes{a.textExtracted ? " · indexed" : ""}
              </span>
              <Button
                variant="secondary"
                onClick={async () => {
                  await api.request("DELETE", `/attachments/${a.id}`);
                  setAttachments(await api.notes.attachments(note.id));
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      </section>
      {backlinks.length > 0 && (
        <section aria-label="Backlinks">
          <h2 className="section-title">Backlinks</h2>
          <ul>
            {backlinks.map((b) => (
              <li key={b.noteId}>
                <a href={`#/notes/${b.noteId}`}>{b.title}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Revision history">
        <h2 className="section-title">Revisions</h2>
        <ul className="revisions">
          {revisions.map((rev) => (
            <li key={rev.id}>
              <span>
                r{rev.revision} · {rev.reason} · {new Date(rev.createdAt).toLocaleString()}
              </span>
              {rev.revision !== note.revision && (
                <Button variant="secondary" onClick={() => void restoreRevision(rev.id)}>
                  Restore
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
