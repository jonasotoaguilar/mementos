import { useCallback, useEffect, useRef, useState } from "react";
import { Button, InputField, Pill, Plate, Sheet, TextAreaField } from "@mementos/ui";
import { isLocalCacheEnabled } from "./cache-prefs.js";
import { api } from "./api.js";
import { listOutbox, removeFromOutbox, type OutboxItem } from "./outbox.js";
import { errorText } from "./util.js";

export interface ApiCaptureProps {
  onCaptured?: () => void;
  initialText?: string;
}

/** Quick capture (titleless) with offline outbox queue + share-target prefill (P1.7, UX-NAV-05). */
export function CaptureBox({ onCaptured, initialText = "" }: ApiCaptureProps) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    api.projects
      .list({ limit: 50 })
      .then((r: any) => setProjects(r.items))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (initialText) setText((prev) => (prev.length === 0 ? initialText : prev));
  }, [initialText]);

  async function save() {
    if (!text.trim()) return;
    const idempotencyKey = crypto.randomUUID().replace(/-/g, "");
    const payload = { markdown: text, idempotencyKey, ...(projectId ? { projectId } : {}) };
    try {
      if (typeof navigator !== "undefined" && navigator.onLine === false)
        throw new Error("offline");
      await api.notes.capture(payload);
      setStatus("Captured to Inbox");
    } catch (error) {
      const isNetwork =
        error instanceof TypeError || (error instanceof Error && error.message === "offline");
      if (isNetwork) {
        if (!isLocalCacheEnabled()) {
          setStatus("Offline queue disabled — local caching is off in Settings");
          setText("");
          onCaptured?.();
          return;
        }
        await import("./outbox.js").then((m) =>
          m.addToOutbox({
            id: idempotencyKey,
            markdown: text,
            idempotencyKey,
            createdAt: new Date().toISOString(),
            projectId: projectId || undefined,
          } as OutboxItem),
        );
        setStatus("Offline — queued for sync");
        window.dispatchEvent(new Event("mementos:outbox"));
      } else {
        setStatus(errorText(error));
      }
    }
    setText("");
    onCaptured?.();
  }

  return (
    <section className="capture-box" aria-label="Quick capture">
      <label className="m-label" htmlFor="quick-capture">
        Capture
      </label>
      <textarea
        id="quick-capture"
        className="m-input"
        rows={2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Write anything… capture first, organize later"
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            void save();
          }
        }}
      />
      <div className="m-row">
        <select
          className="m-input capture-box__project"
          aria-label="Optional project"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
        >
          <option value="">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} · {p.name}
            </option>
          ))}
        </select>
        <Button onClick={() => void save()}>Save to Inbox</Button>
        <span role="status" className="status-line">
          {status}
        </span>
      </div>
    </section>
  );
}

export async function flushOutbox(): Promise<{ synced: number; remaining: number }> {
  const items = await listOutbox();
  let synced = 0;
  for (const item of items) {
    try {
      await api.notes.capture({
        markdown: item.markdown,
        idempotencyKey: item.idempotencyKey,
        ...(item.projectId ? { projectId: item.projectId } : {}),
      });
      await removeFromOutbox(item.id);
      synced += 1;
    } catch {
      // Keep remaining items for the next reconnect; idempotency key prevents duplicates.
    }
  }
  const remaining = (await listOutbox()).length;
  window.dispatchEvent(new Event("mementos:outbox"));
  return { synced, remaining };
}

export function OutboxBanner() {
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("");
  const refresh = useCallback(() => {
    listOutbox()
      .then((items) => setCount(items.length))
      .catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const onOnline = async () => {
      const result = await flushOutbox();
      setMessage(`Synced ${result.synced} queued capture(s)`);
      refresh();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("mementos:outbox", refresh);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("mementos:outbox", refresh);
    };
  }, [refresh]);
  if (count === 0 && !message) return null;
  return (
    <div className="outbox-banner" role="status">
      {count > 0
        ? `${count} capture(s) queued offline — will sync automatically when online.`
        : message}
      {count > 0 && (
        <Button
          variant="secondary"
          onClick={async () => {
            const r = await flushOutbox();
            setMessage(`Synced ${r.synced}`);
            refresh();
          }}
        >
          Sync now
        </Button>
      )}
    </div>
  );
}

export function TodayView({ navigate }: { navigate: (to: string) => void }) {
  const [today, setToday] = useState<any>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(() => {
    api.planning
      .today()
      .then(setToday)
      .catch((error) => setMessage(errorText(error)));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  if (!today) return <p className="muted">{message || "Loading Today…"}</p>;

  async function completeTask(task: any) {
    try {
      await api.planning.updateTask(task.id, { expectedRevision: task.revision, done: true });
      load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div>
      <h1 className="m-title">Today · {today.date}</h1>
      {message && <p role="alert">{message}</p>}
      <OutboxBanner />
      <CaptureBox onCaptured={load} />
      <div className="m-grid" style={{ marginTop: 14 }}>
        <Plate tone="ink" heading="Due reviews">
          <p className="stat-big">
            {today.dueReviews} <small>due</small>
          </p>
          <Button onClick={() => navigate("/study")}>Start study</Button>
        </Plate>
        <Plate heading="Tasks & deadlines">
          {today.tasks.length === 0 ? (
            <p>Nothing due today.</p>
          ) : (
            <ul className="agenda">
              {today.tasks.map((task: any) => (
                <li key={task.id} className={task.reminderAt ? "agenda__reminder" : ""}>
                  <label>
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={() => void completeTask(task)}
                      aria-label={`Complete ${task.title}`}
                    />
                    <span>{task.title}</span>
                  </label>
                  <span className="muted">
                    {task.dueDate
                      ? ` · ${task.dueDate}${task.dueTime ? ` ${task.dueTime}` : ""}`
                      : ""}
                    {task.recurrence ? " · repeats" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Plate>
        <Plate heading="Reminders">
          {today.reminders.length === 0 ? (
            <p>No reminders due.</p>
          ) : (
            <ul>
              {today.reminders.map((t: any) => (
                <li key={t.id}>
                  {t.title} · {new Date(t.reminderAt).toLocaleString()}
                </li>
              ))}
            </ul>
          )}
        </Plate>
        <Plate heading="Events today">
          {today.events.length === 0 ? (
            <p>No events today.</p>
          ) : (
            <ul>
              {today.events.map((event: any) => (
                <li key={event.id}>
                  {event.allDay ? "All day" : event.start.slice(11, 16)} · {event.title}
                  {event.noteId && (
                    <>
                      {" "}
                      · <a href={`#/notes/${event.noteId}`}>note</a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Plate>
        <Plate heading="Recent notes">
          <ul>
            {today.recentNotes.map((n: any) => (
              <li key={n.id}>
                <a href={`#/notes/${n.id}`}>{n.title}</a>{" "}
                <span className="muted">{new Date(n.updatedAt).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        </Plate>
      </div>
    </div>
  );
}

export function InboxView({ navigate }: { navigate: (to: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [message, setMessage] = useState("");
  const load = useCallback(() => {
    api.notes
      .list({ state: "active", limit: 50 })
      .then((r: any) => setItems(r.items))
      .catch((error) => setMessage(errorText(error)));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const [initialText, setInitialText] = useState("");

  async function organize(note: any, action: "archive" | "trash" | "restore") {
    try {
      await api.notes[action](note.id);
      load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div>
      <h1 className="m-title">Inbox</h1>
      {message && <p role="alert">{message}</p>}
      <CaptureBox onCaptured={load} initialText={initialText} />
      <div className="m-grid" style={{ marginTop: 14 }}>
        {items.map((note) => (
          <Plate
            as="article"
            key={note.id}
            heading={<a href={`#/notes/${note.id}`}>{note.title}</a>}
          >
            <p>{note.excerpt}</p>
            <div className="m-row">
              <Pill tone="ink">rev {note.revision}</Pill>
              {note.tags.map((tag: string) => (
                <Pill key={tag} tone="cyan">
                  {tag}
                </Pill>
              ))}
            </div>
            <div className="m-row" style={{ marginTop: 8 }}>
              <Button onClick={() => navigate(`/notes/${note.id}`)}>Open</Button>
              <Button variant="secondary" onClick={() => void organize(note, "archive")}>
                Archive
              </Button>
              <Button variant="secondary" onClick={() => void organize(note, "trash")}>
                Trash
              </Button>
            </div>
          </Plate>
        ))}
      </div>
      <ShareTargetCatcher onPrefill={setInitialText} />
    </div>
  );
}

function ShareTargetCatcher({ onPrefill }: { onPrefill: (text: string) => void }) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get("text") ?? params.get("title") ?? params.get("url");
    if (shared) onPrefill(shared);
  }, [onPrefill]);
  return null;
}

export function SearchView({ navigate }: { navigate: (to: string) => void }) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [state, setState] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<any[]>([]);
  const [result, setResult] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.projects
      .list({ limit: 50 })
      .then((r: any) => setProjects(r.items))
      .catch(() => {});
  }, []);

  async function run(cursor?: string) {
    if (!query.trim()) return;
    setBusy(true);
    setMessage("");
    try {
      const page: any = await api.search.query({
        q: query,
        ...(tag ? { tag } : {}),
        ...(state ? { state } : {}),
        ...(projectId ? { projectId } : {}),
        limit: 20,
        ...(cursor ? { cursor } : {}),
      });
      setResult((prev: any) =>
        cursor && prev
          ? { items: [...prev.items, ...page.items], nextCursor: page.nextCursor }
          : page,
      );
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="m-title">Search</h1>
      <form
        className="search-form"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <input
          className="m-input"
          aria-label="Search notes"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search titles, Markdown, tags, properties…"
        />
        <select
          className="m-input"
          aria-label="Filter by tag"
          value={tag}
          onChange={(event) => setTag(event.target.value)}
        >
          <option value="">Any tag</option>
          {Array.from(new Set(result?.items?.flatMap((h: any) => h.tags) ?? [])).map((t: any) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="m-input"
          aria-label="Filter by lifecycle"
          value={state}
          onChange={(event) => setState(event.target.value)}
        >
          <option value="">Active</option>
          <option value="archived">Archived</option>
          <option value="trash">Trash</option>
        </select>
        <select
          className="m-input"
          aria-label="Filter by project"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
        >
          <option value="">Any project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={busy}>
          {busy ? "Searching…" : "Search"}
        </Button>
      </form>
      {message && <p role="alert">{message}</p>}
      {result && (
        <>
          <div className="m-row" style={{ marginTop: 12 }}>
            <span className="muted">{result.items.length} result(s)</span>
            <Button
              variant="secondary"
              onClick={async () => {
                await api.search.rebuild();
                setMessage("Search index rebuilt");
              }}
            >
              Rebuild index
            </Button>
          </div>
          <div className="m-grid">
            {result.items.map((hit: any) => (
              <Plate
                as="article"
                key={`${hit.noteId}-${hit.sectionId ?? ""}`}
                heading={<a href={`#/notes/${hit.noteId}`}>{hit.title}</a>}
              >
                <p>{hit.excerpt}</p>
                <div className="m-row">
                  {hit.sectionTitle && <Pill tone="cyan">{hit.sectionTitle}</Pill>}
                  {hit.state !== "active" && <Pill tone="red">{hit.state}</Pill>}
                  {hit.tags.map((t: string) => (
                    <Pill key={t} tone="gold">
                      {t}
                    </Pill>
                  ))}
                  <span className="muted">{new Date(hit.updatedAt).toLocaleDateString()}</span>
                </div>
              </Plate>
            ))}
            {result.items.length === 0 && (
              <p>No matches. Try different words or rebuild the index.</p>
            )}
          </div>
          {result.nextCursor && (
            <Button variant="secondary" onClick={() => void run(result.nextCursor)}>
              Load more
            </Button>
          )}
        </>
      )}
      <button type="button" hidden onClick={() => navigate("/search")}>
        .
      </button>
    </div>
  );
}

export function TemplatesView({ navigate }: { navigate: (to: string) => void }) {
  const [templates, setTemplates] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [importText, setImportText] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    category: "general",
    description: "",
    markdown: "",
  });
  const [editError, setEditError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api.templates
      .list()
      .then(setTemplates)
      .catch((error) => setMessage(errorText(error)));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  function pick(template: any) {
    setSelected(template);
    setValues({});
    setTitle(template.name);
    setMessage("");
  }

  async function createFromTemplate() {
    if (!selected) return;
    try {
      const valuesPayload: Record<string, string | number | boolean> = {};
      for (const field of selected.fields) {
        const raw = values[field.key];
        if (raw === undefined || raw === "") continue;
        if (field.type === "number") valuesPayload[field.key] = Number(raw);
        else if (field.type === "boolean") valuesPayload[field.key] = raw === "true";
        else valuesPayload[field.key] = raw;
      }
      const note: any = await api.notes.fromTemplate({
        templateId: selected.id,
        title: title || undefined,
        values: valuesPayload,
      });
      navigate(`/notes/${note.id}`);
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function importTemplates(json: string) {
    try {
      const result: any = await api.templates.import(json);
      setMessage(`Imported ${result.imported.length} template(s)`);
      load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function createBlank() {
    const slug = prompt("Template slug (lowercase, hyphens)");
    if (!slug) return;
    const name = prompt("Template name") ?? slug;
    try {
      await api.templates.create({
        slug,
        name,
        category,
        description: "",
        markdown: `# {{title}}\n\n`,
        fields: [{ key: "title", label: "Title", type: "text", required: true }],
      });
      setMessage("Template created");
      load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  const grouped = templates.reduce<Record<string, any[]>>((acc, template) => {
    (acc[template.category] ??= []).push(template);
    return acc;
  }, {});

  return (
    <div>
      <h1 className="m-title">Templates</h1>
      {message && <p role="status">{message}</p>}
      <div className="m-row" style={{ marginBottom: 12 }}>
        <select
          className="m-input"
          style={{ maxWidth: 200 }}
          aria-label="New template category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {[
            "general",
            "personal",
            "projects",
            "technical",
            "research",
            "study",
            "meetings",
            "documentation",
          ].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Button onClick={() => void createBlank()}>New custom template</Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          Import templates JSON
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Import templates file"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (file) {
              await importTemplates(await file.text());
              event.target.value = "";
            }
          }}
        />
      </div>
      {Object.entries(grouped).map(([cat, list]) => (
        <section key={cat} className="template-group">
          <h2 className="section-title">{cat}</h2>
          <div className="m-grid">
            {list.map((template) => (
              <Plate as="article" key={template.id}>
                <button
                  className="template-pick"
                  type="button"
                  onClick={() => pick(template)}
                  aria-pressed={selected?.id === template.id}
                >
                  <strong>{template.name}</strong>
                  <span className="muted">{template.description}</span>
                </button>
                <div className="m-row">
                  {template.builtIn ? (
                    <Pill tone="ink">built-in</Pill>
                  ) : (
                    <Pill tone="gold">custom</Pill>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() =>
                      api.templates.export(template.id).then((json: unknown) => {
                        const blob = new Blob(
                          [typeof json === "string" ? json : JSON.stringify(json, null, 2)],
                          { type: "application/json" },
                        );
                        const a = document.createElement("a");
                        a.href = URL.createObjectURL(blob);
                        a.download = `${template.slug}.json`;
                        a.click();
                      })
                    }
                  >
                    Export
                  </Button>
                  {!template.builtIn && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setEditing(template);
                        setEditForm({
                          name: template.name,
                          category: template.category,
                          description: template.description ?? "",
                          markdown: template.markdown ?? "",
                        });
                        setEditError("");
                      }}
                    >
                      Edit
                    </Button>
                  )}
                  {!template.builtIn && (
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        await api.templates.delete(template.id);
                        load();
                      }}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </Plate>
            ))}
          </div>
        </section>
      ))}
      {selected && (
        <Plate heading={`Create note from “${selected.name}”`} tone="ink">
          <label className="m-label" htmlFor="tpl-title">
            Title
          </label>
          <input
            id="tpl-title"
            className="m-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          {selected.fields.map((field: any) => (
            <div key={field.key} className="m-field">
              <label className="m-field__label" htmlFor={`tpl-${field.key}`}>
                {field.label}
                {field.required ? " *" : ""}
              </label>
              {field.type === "select" ? (
                <select
                  id={`tpl-${field.key}`}
                  className="m-field__control"
                  value={values[field.key] ?? field.defaultValue ?? ""}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                >
                  <option value="">Choose…</option>
                  {(field.options ?? []).map((opt: string) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : field.type === "boolean" ? (
                <select
                  id={`tpl-${field.key}`}
                  className="m-field__control"
                  value={values[field.key] ?? "false"}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                >
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              ) : field.type === "markdown" ? (
                <textarea
                  id={`tpl-${field.key}`}
                  className="m-field__control"
                  rows={3}
                  value={values[field.key] ?? ""}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                />
              ) : (
                <input
                  id={`tpl-${field.key}`}
                  className="m-field__control"
                  type={
                    field.type === "date" ? "date" : field.type === "number" ? "number" : "text"
                  }
                  value={values[field.key] ?? ""}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                />
              )}
            </div>
          ))}
          <Button onClick={() => void createFromTemplate()}>Create from template</Button>
        </Plate>
      )}
      {editing && (
        <Sheet
          open
          title={`Edit template ${editing.slug ?? ""}`}
          onClose={() => setEditing(null)}
          variant="dialog"
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  setEditError("");
                  try {
                    await api.templates.update(editing.id, {
                      slug: editing.slug,
                      name: editForm.name,
                      category: editForm.category,
                      description: editForm.description,
                      markdown: editForm.markdown,
                      fields: editing.fields ?? [],
                      defaultTags: editing.defaultTags ?? [],
                      actions: editing.actions ?? [],
                      capabilities: editing.capabilities ?? [],
                    });
                    setEditing(null);
                    setMessage("Template updated");
                    load();
                  } catch (e) {
                    setEditError(errorText(e));
                  }
                }}
              >
                Save template
              </Button>
            </>
          }
        >
          <InputField
            label="Name"
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
          />
          <label className="m-label" htmlFor="tpl-edit-category">
            Category
          </label>
          <select
            id="tpl-edit-category"
            className="m-input"
            value={editForm.category}
            onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
          >
            {[
              "general",
              "personal",
              "projects",
              "technical",
              "research",
              "study",
              "meetings",
              "documentation",
            ].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <InputField
            label="Description"
            value={editForm.description}
            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
          />
          <TextAreaField
            label="Markdown"
            value={editForm.markdown}
            onChange={(e) => setEditForm({ ...editForm, markdown: e.target.value })}
          />
          {editError && (
            <p role="alert" className="field-error">
              {editError}
            </p>
          )}
        </Sheet>
      )}
      <details className="import-json">
        <summary>Paste template JSON to import</summary>
        <textarea
          className="m-input"
          rows={4}
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          aria-label="Template JSON"
        />
        <Button variant="secondary" onClick={() => void importTemplates(importText)}>
          Import pasted JSON
        </Button>
      </details>
    </div>
  );
}

export function WorkspaceView() {
  const [message, setMessage] = useState("");
  const [jobs, setJobs] = useState<any[]>([]);
  const importRef = useRef<HTMLInputElement>(null);
  const markdownRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");

  const loadJobs = useCallback(() => {
    api.integrations
      .jobs()
      .then(setJobs)
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  async function exportWorkspace() {
    try {
      const bundle: any = await api.workspace.export();
      const blob = new Blob([JSON.stringify(bundle)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `mementos-workspace-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setMessage("Workspace exported (Markdown + metadata + attachments)");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function importWorkspace(file: File) {
    try {
      const bundle = JSON.parse(await file.text());
      const result: any = await api.workspace.import({ bundle, mode });
      setMessage(
        `Imported ${result.imported.notes} note(s), ${result.imported.attachments} attachment(s)`,
      );
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function importMarkdown(files: FileList) {
    try {
      const notes = await Promise.all(
        Array.from(files).map(async (file) => ({
          filename: file.name,
          markdown: await file.text(),
        })),
      );
      const result: any = await api.request("POST", "/notes/import-markdown", { body: { notes } });
      setMessage(`Imported ${result.imported} Markdown note(s)`);
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div>
      <h1 className="m-title">Workspace</h1>
      {message && <p role="status">{message}</p>}
      <div className="m-grid">
        <Plate heading="Export">
          <p>
            Download every note (Markdown + metadata), revisions, collections, templates,
            attachments and progression data as one documented JSON bundle.
          </p>
          <Button onClick={() => void exportWorkspace()}>Export workspace</Button>
        </Plate>
        <Plate heading="Import workspace">
          <label className="m-label" htmlFor="import-mode">
            Mode
          </label>
          <select
            id="import-mode"
            className="m-input"
            value={mode}
            onChange={(event) => setMode(event.target.value as "merge" | "replace")}
          >
            <option value="merge">Merge (keep existing)</option>
            <option value="replace">Replace (wipe then import)</option>
          </select>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Import workspace bundle"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void importWorkspace(file);
                event.target.value = "";
              }
            }}
          />
          <Button variant="secondary" onClick={() => importRef.current?.click()}>
            Import bundle…
          </Button>
        </Plate>
        <Plate heading="Import Markdown">
          <input
            ref={markdownRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            multiple
            hidden
            aria-label="Import Markdown files"
            onChange={(event) => {
              if (event.target.files?.length) {
                void importMarkdown(event.target.files);
                event.target.value = "";
              }
            }}
          />
          <Button variant="secondary" onClick={() => markdownRef.current?.click()}>
            Choose .md files…
          </Button>
        </Plate>
        <Plate heading="Background jobs">
          <ul>
            {jobs.length === 0 ? (
              <li>No jobs yet.</li>
            ) : (
              jobs.map((job) => (
                <li key={job.id}>
                  {job.kind} · {job.status} · attempts {job.attempts}
                  {job.lastError ? ` · ${job.lastError}` : ""}
                </li>
              ))
            )}
          </ul>
          <Button
            variant="secondary"
            onClick={async () => {
              await api.integrations.runJobs();
              loadJobs();
              setMessage("Ran pending jobs");
            }}
          >
            Run pending jobs
          </Button>
        </Plate>
      </div>
    </div>
  );
}
