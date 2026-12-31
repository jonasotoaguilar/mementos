import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderMarkdown } from "@mementos/markdown";
import { createMementosClient, ApiError } from "@mementos/client";
import { addToOutbox, listOutbox, removeFromOutbox } from "./outbox.js";
import "./styles.css";

const origin = typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:8787";
let csrf = localStorage.getItem("mementos:csrf") ?? undefined;
const api = createMementosClient({ baseUrl: origin, csrfToken: csrf });

function useHashRoute(): [string, (to: string) => void] {
  const [hash, setHash] = useState(() => window.location.hash.slice(1) || "/today");
  useEffect(() => {
    const onChange = () => setHash(window.location.hash.slice(1) || "/today");
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const navigate = useCallback((to: string) => {
    window.location.hash = to;
  }, []);
  return [hash, navigate];
}

const NAV = [
  ["/today", "Today"], ["/inbox", "Inbox"], ["/notes", "Notes"], ["/search", "Search"],
  ["/projects", "Projects"], ["/study", "Study"], ["/calendar", "Calendar"], ["/profile", "Profile"],
  ["/templates", "Templates"], ["/settings", "Settings"]
] as const;

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.fields ? `${error.message}: ${Object.entries(error.fields).map(([k, v]) => `${k} ${v.join(", ")}`).join("; ")}` : error.message;
  return error instanceof Error ? error.message : String(error);
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "bootstrap">("login");
  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const info: any = mode === "bootstrap" ? await api.auth.bootstrap({ username, password }) : await api.auth.login({ username, password });
      csrf = info.csrfToken;
      localStorage.setItem("mementos:csrf", csrf ?? "");
      onDone();
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <main className="m-main" style={{ maxWidth: 420, margin: "8vh auto" }}>
      <h1 className="m-title">Mementos</h1>
      <form className="m-card" onSubmit={submit}>
        <label className="m-label" htmlFor="u">Username</label>
        <input id="u" className="m-input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        <label className="m-label" htmlFor="p" style={{ marginTop: 10 }}>Password</label>
        <input id="p" className="m-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        {error && <p role="alert" style={{ color: "var(--red-deep)" }}>{error}</p>}
        <div className="m-row" style={{ marginTop: 12 }}>
          <button className="m-btn" type="submit">{mode === "bootstrap" ? "Create local account" : "Sign in"}</button>
          <button className="m-btn secondary" type="button" onClick={() => setMode(mode === "login" ? "bootstrap" : "login")}>
            {mode === "login" ? "First run? Create account" : "Back to sign in"}
          </button>
        </div>
      </form>
      <p style={{ marginTop: 14, opacity: 0.8, fontSize: 13 }}>Private workspace · loopback + Tailscale only</p>
    </main>
  );
}

function MarkdownView({ source }: { source: string }) {
  const [html, setHtml] = useState("");
  useEffect(() => {
    let alive = true;
    renderMarkdown(source)
      .then((result) => alive && setHtml(result))
      .catch(() => alive && setHtml("<p>Preview unavailable</p>"));
    return () => { alive = false; };
  }, [source]);
  return <div className="m-preview m-card" dangerouslySetInnerHTML={{ __html: html }} />;
}

function CaptureBar({ onCaptured }: { onCaptured: () => void }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  async function save() {
    if (!text.trim()) return;
    const idempotencyKey = crypto.randomUUID().replace(/-/g, "");
    try {
      if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("offline");
      await api.notes.capture({ markdown: text, idempotencyKey });
      setStatus("Saved to Inbox");
    } catch {
      await addToOutbox({ id: idempotencyKey, markdown: text, idempotencyKey, createdAt: new Date().toISOString() });
      setStatus("Offline: queued for sync");
    }
    setText("");
    onCaptured();
  }
  return (
    <section className="m-card" aria-label="Quick capture">
      <label className="m-label" htmlFor="capture">Capture</label>
      <textarea id="capture" className="m-input" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write anything…" />
      <div className="m-row" style={{ marginTop: 8 }}>
        <button className="m-btn" type="button" onClick={save}>Save to Inbox</button>
        {status && <span role="status">{status}</span>}
      </div>
    </section>
  );
}

function TodayView({ navigate }: { navigate: (to: string) => void }) {
  const [today, setToday] = useState<any>(null);
  const [outbox, setOutbox] = useState(0);
  const load = useCallback(() => { api.planning.today().then(setToday).catch(() => {}); listOutbox().then((items) => setOutbox(items.length)).catch(() => {}); }, []);
  useEffect(() => {
    load();
    const sync = async () => {
      try {
        for (const item of await listOutbox()) {
          await api.notes.capture({ markdown: item.markdown, idempotencyKey: item.idempotencyKey });
          await removeFromOutbox(item.id);
        }
        load();
      } catch { /* retry on next reconnect */ }
    };
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [load]);
  if (!today) return <p>Loading…</p>;
  return (
    <div>
      <h1 className="m-title">Today · {today.date}</h1>
      {outbox > 0 && <p className="m-pill cyan" role="status">{outbox} queued offline captures</p>}
      <CaptureBar onCaptured={load} />
      <div className="m-grid" style={{ marginTop: 14 }}>
        <section className="m-card dark">
          <h2>Due reviews</h2>
          <p style={{ fontSize: 30, margin: 0 }}>{today.dueReviews} <small>due</small></p>
          <button className="m-btn" onClick={() => navigate("/study")}>Study</button>
        </section>
        <section className="m-card">
          <h2>Tasks</h2>
          {today.tasks.length === 0 ? <p>Nothing due today.</p> : <ul>{today.tasks.map((t: any) => <li key={t.id}>{t.title}{t.dueDate ? ` · ${t.dueDate}` : ""}</li>)}</ul>}
        </section>
        <section className="m-card">
          <h2>Events</h2>
          {today.events.length === 0 ? <p>No events today.</p> : <ul>{today.events.map((e: any) => <li key={e.id}>{e.title} · {e.start.slice(11, 16)}</li>)}</ul>}
        </section>
        <section className="m-card">
          <h2>Recent notes</h2>
          <ul>{today.recentNotes.map((n: any) => <li key={n.id}><a href={`#/notes/${n.id}`}>{n.title}</a></li>)}</ul>
        </section>
      </div>
    </div>
  );
}

function InboxView() {
  const [items, setItems] = useState<any[]>([]);
  const load = useCallback(() => { api.notes.list({ state: "active", limit: 50 }).then((r: any) => setItems(r.items)).catch(() => {}); }, []);
  useEffect(load, [load]);
  return (
    <div>
      <h1 className="m-title">Inbox</h1>
      <CaptureBar onCaptured={load} />
      <div className="m-grid" style={{ marginTop: 14 }}>
        {items.map((n) => (
          <article className="m-card" key={n.id}>
            <h3><a href={`#/notes/${n.id}`}>{n.title}</a></h3>
            <p>{n.excerpt}</p>
            <div className="m-row"><span className="m-pill">rev {n.revision}</span>{n.tags.map((t: string) => <span className="m-pill cyan" key={t}>{t}</span>)}</div>
          </article>
        ))}
      </div>
    </div>
  );
}

function NotesView({ noteId, navigate }: { noteId?: string; navigate: (to: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [note, setNote] = useState<any>(null);
  const [markdown, setMarkdown] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const loadList = useCallback(() => { api.notes.list({ limit: 100 }).then((r: any) => setItems(r.items)).catch(() => {}); }, []);
  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => {
    if (!noteId) { setNote(null); return; }
    api.notes.get(noteId).then((n: any) => { setNote(n); setMarkdown(n.markdown); setTitle(n.title); }).catch((err) => setMessage(errorText(err)));
  }, [noteId]);
  async function save() {
    if (!note) return;
    try {
      const updated: any = await api.notes.update(note.id, { expectedRevision: note.revision, markdown, title });
      setNote(updated);
      setMessage(`Saved revision ${updated.revision}`);
      loadList();
    } catch (err) {
      if (err instanceof ApiError && err.code === "revision_conflict") {
        setMessage("Conflict: this note changed elsewhere. Reload to see the newer version before saving.");
      } else setMessage(errorText(err));
    }
  }
  async function restore(revId: string) {
    if (!note) return;
    try {
      const updated: any = await api.notes.restoreRevision(note.id, revId, note.revision);
      setNote(updated); setMarkdown(updated.markdown); setTitle(updated.title);
      setMessage(`Restored into revision ${updated.revision}`);
    } catch (err) { setMessage(errorText(err)); }
  }
  if (noteId) {
    if (!note) return <p>{message || "Loading…"}</p>;
    return (
      <div>
        <h1 className="m-title">Note</h1>
        <div className="m-row" style={{ marginBottom: 10 }}>
          <button className="m-btn" onClick={save}>Save</button>
          <button className="m-btn secondary" onClick={() => navigate("/notes")}>Back</button>
          <button className="m-btn ghost" onClick={() => api.notes.archive(note.id).then(() => navigate("/notes"))}>Archive</button>
          <button className="m-btn ghost" onClick={() => api.notes.trash(note.id).then(() => navigate("/notes"))}>Trash</button>
          <button className="m-btn ghost" onClick={() => api.notes.export(note.id).then((e: any) => { const blob = new Blob([e.markdown], { type: "text/markdown" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = e.filename; a.click(); })}>Export .md</button>
          <span role="status">{message}</span>
        </div>
        <label className="m-label" htmlFor="note-title">Title</label>
        <input id="note-title" className="m-input" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
          <div>
            <label className="m-label" htmlFor="note-body">Markdown source</label>
            <textarea id="note-body" className="m-input" style={{ minHeight: 360, fontFamily: "'Courier New', monospace" }} value={markdown} onChange={(e) => setMarkdown(e.target.value)} />
          </div>
          <div>
            <span className="m-label">Live preview</span>
            <MarkdownView source={markdown} />
          </div>
        </div>
        <RevisionList noteId={note.id} onRestore={restore} />
      </div>
    );
  }
  return (
    <div>
      <h1 className="m-title">Notes</h1>
      <div className="m-row" style={{ marginBottom: 12 }}>
        <button className="m-btn" onClick={async () => { const n: any = await api.notes.create({ title: "Untitled", markdown: "# Untitled\n" }); navigate(`/notes/${n.id}`); }}>New note</button>
      </div>
      <div className="m-grid">
        {items.map((n) => (
          <article className="m-card" key={n.id}>
            <h3><a href={`#/notes/${n.id}`}>{n.title}</a></h3>
            <p>{n.excerpt}</p>
            <span className="m-pill">rev {n.revision}</span>
          </article>
        ))}
      </div>
    </div>
  );
}

function RevisionList({ noteId, onRestore }: { noteId: string; onRestore: (revId: string) => void }) {
  const [revs, setRevs] = useState<any[]>([]);
  useEffect(() => { api.notes.revisions(noteId).then((r: any) => setRevs(r.items)).catch(() => {}); }, [noteId]);
  return (
    <section style={{ marginTop: 16 }}>
      <h2>Revisions</h2>
      <ul>{revs.map((r) => <li key={r.id}>r{r.revision} · {r.reason} · {new Date(r.createdAt).toLocaleString()} <button className="m-btn secondary" onClick={() => onRestore(r.id)}>Restore</button></li>)}</ul>
    </section>
  );
}

function SearchView() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<any>(null);
  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setResult(await api.search.query({ q: query, limit: 20 }));
  }
  return (
    <div>
      <h1 className="m-title">Search</h1>
      <form className="m-row" onSubmit={run}>
        <input className="m-input" style={{ maxWidth: 420 }} aria-label="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes…" />
        <button className="m-btn" type="submit">Search</button>
      </form>
      {result && <div className="m-grid" style={{ marginTop: 14 }}>{result.items.map((h: any) => (
        <article className="m-card" key={h.noteId}>
          <h3><a href={`#/notes/${h.noteId}`}>{h.title}</a></h3>
          <p>{h.excerpt}</p>
          {h.sectionTitle && <span className="m-pill cyan">{h.sectionTitle}</span>}
        </article>
      ))}</div>}
    </div>
  );
}

function TemplatesView() {
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  useEffect(() => { api.templates.list().then(setItems).catch(() => {}); }, []);
  async function create() {
    if (!selected) return;
    try {
      const note: any = await api.notes.fromTemplate({ templateId: selected.id, values });
      setMessage(`Created note ${note.id}`);
      window.location.hash = `/notes/${note.id}`;
    } catch (err) { setMessage(errorText(err)); }
  }
  return (
    <div>
      <h1 className="m-title">Templates</h1>
      <div className="m-grid">
        {items.map((t) => (
          <button key={t.id} className="m-card" style={{ textAlign: "left" }} onClick={() => { setSelected(t); setValues({}); setMessage(""); }}>
            <strong>{t.name}</strong><br /><span className="m-pill">{t.category}</span>
          </button>
        ))}
      </div>
      {selected && (
        <section className="m-card" style={{ marginTop: 16 }}>
          <h2>{selected.name}</h2>
          {selected.fields.map((f: any) => (
            <div key={f.key} style={{ marginBottom: 8 }}>
              <label className="m-label" htmlFor={`f-${f.key}`}>{f.label}{f.required ? " *" : ""}</label>
              <input id={`f-${f.key}`} className="m-input" value={values[f.key] ?? ""} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
            </div>
          ))}
          <button className="m-btn" onClick={create}>Create from template</button>
          {message && <p role="status">{message}</p>}
        </section>
      )}
    </div>
  );
}

function ProjectsView() {
  const [projects, setProjects] = useState<any[]>([]);
  const [board, setBoard] = useState<any>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(() => { api.projects.list().then((r: any) => setProjects(r.items)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  async function createProject() {
    const key = `P${Math.floor(Math.random() * 900 + 100)}`;
    await api.projects.create({ name: `Project ${key}`, key });
    load();
  }
  async function createTicket(projectId: string) {
    const title = prompt("Ticket title");
    if (!title) return;
    try {
      await api.tickets.create({ projectId, title });
      setBoard(await api.projects.board(projectId));
    } catch (err) { setMessage(errorText(err)); }
  }
  async function move(ticket: any, status: string) {
    try {
      await api.tickets.update(ticket.id, { expectedRevision: ticket.revision, status });
      setBoard(await api.projects.board(ticket.projectId));
    } catch (err) { setMessage(errorText(err)); }
  }
  return (
    <div>
      <h1 className="m-title">Projects</h1>
      <div className="m-row" style={{ marginBottom: 12 }}>
        <button className="m-btn" onClick={createProject}>New project</button>
        <span role="status">{message}</span>
      </div>
      <div className="m-row">
        {projects.map((p) => <button key={p.id} className="m-btn secondary" onClick={() => api.projects.board(p.id).then(setBoard)}>{p.key} · {p.name}</button>)}
      </div>
      {board && (
        <section style={{ marginTop: 16 }}>
          <div className="m-row" style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>{board.project.key} board</h2>
            <button className="m-btn" onClick={() => createTicket(board.project.id)}>New ticket</button>
          </div>
          <div className="m-kanban">
            {board.columns.map((col: any) => (
              <div key={col.key} className="m-card dark" style={{ minHeight: 180 }}>
                <div className="m-row" style={{ justifyContent: "space-between" }}>
                  <strong>{col.name}</strong>
                  <span className="m-pill">{col.wipCount}{col.wipLimit ? ` / ${col.wipLimit}` : ""}</span>
                </div>
                {col.wipExceeded && <p role="alert" style={{ color: "var(--gold)" }}>WIP limit exceeded</p>}
                {col.tickets.map((t: any) => (
                  <article key={t.id} className="m-card" style={{ marginTop: 8 }}>
                    <div className="m-row"><span className="m-pill red">{t.key}</span>{t.blocked && <span className="m-pill">BLOCKED</span>}</div>
                    <p>{t.title}</p>
                    <select className="m-input" aria-label={`Move ${t.key}`} value={t.status} onChange={(e) => move(t, e.target.value)}>
                      {board.columns.map((c: any) => <option key={c.key} value={c.key}>{c.name}</option>)}
                    </select>
                  </article>
                ))}
              </div>
            ))}
          </div>
          {board.blocked.length > 0 && <p>Blocked (independent): {board.blocked.map((t: any) => t.key).join(", ")}</p>}
        </section>
      )}
    </div>
  );
}

function StudyView() {
  const [cards, setCards] = useState<any[]>([]);
  const [progress, setProgress] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(() => {
    api.study.cards({ limit: 100 }).then((r: any) => setCards(r.items)).catch(() => {});
    api.study.progress().then(setProgress).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  async function addCard() {
    const front = prompt("Front");
    if (!front) return;
    const back = prompt("Back");
    if (!back) return;
    await api.study.createCard({ front, back, state: "active" });
    load();
  }
  async function start(mode: string) {
    const created: any = await api.study.createSession({ mode });
    setSession(created); setIndex(0); setRevealed(false); setMessage("");
  }
  async function rate(rating: number) {
    if (!session) return;
    const item = session.items[index];
    await api.study.review(item.cardId, { rating });
    setMessage(`Rated ${rating}`);
    setIndex(index + 1); setRevealed(false);
  }
  const currentCard = session && session.items[index] ? cards.find((c: any) => c.id === session.items[index].cardId) : null;
  return (
    <div>
      <h1 className="m-title">Study</h1>
      {progress && <p><span className="m-pill">{progress.totals.due} due</span> <span className="m-pill">{progress.totals.active} active</span> <span className="m-pill">{progress.totals.draft} drafts</span> <span className="m-pill">{progress.totals.reviews} reviews</span></p>}
      <div className="m-row" style={{ marginBottom: 12 }}>
        <button className="m-btn" onClick={addCard}>New card</button>
        {["review", "quiz", "free_recall", "practice", "focus", "mixed", "exam_simulation"].map((mode) => (
          <button key={mode} className="m-btn secondary" onClick={() => start(mode)}>{mode.replace("_", " ")}</button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      {session && currentCard && (
        <section className="m-card dark">
          <div className="m-row" style={{ justifyContent: "space-between" }}><span className="m-pill">{session.mode}</span><span>Card {index + 1} / {session.items.length}</span></div>
          <h2>{currentCard.front}</h2>
          {revealed ? <p>{currentCard.back}</p> : <button className="m-btn" onClick={() => setRevealed(true)}>Reveal answer</button>}
          {revealed && (
            <div className="m-row">
              <button className="m-btn secondary" onClick={() => rate(1)}>Again · 1d · 0 XP</button>
              <button className="m-btn secondary" onClick={() => rate(2)}>Hard · 3d · 4 XP</button>
              <button className="m-btn secondary" onClick={() => rate(3)}>Good · 7d · 8 XP</button>
              <button className="m-btn secondary" onClick={() => rate(4)}>Easy · 14d · 12 XP</button>
            </div>
          )}
          {session.items[index] && index >= session.items.length - 1 && message.startsWith("Rated") && (
            <button className="m-btn" onClick={async () => { const done = await api.study.completeSession(session.id, { answers: [] }); setSession(null); setMessage(`Session complete (+${done.xpAwarded} XP)`); load(); }}>Finish session</button>
          )}
        </section>
      )}
      <div className="m-grid" style={{ marginTop: 14 }}>
        {cards.map((c) => (
          <article className="m-card" key={c.id}>
            <div className="m-row"><span className={`m-pill ${c.state === "draft" ? "red" : "cyan"}`}>{c.state}</span><span className="m-pill">reps {c.fsrs.reps}</span></div>
            <h3>{c.front}</h3><p>{c.back}</p>
            {c.state === "draft" && <button className="m-btn" onClick={async () => { await api.study.updateCard(c.id, { expectedRevision: c.revision, state: "active" }); load(); }}>Approve draft</button>}
          </article>
        ))}
      </div>
    </div>
  );
}

function CalendarView() {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(new Date(Date.now() + 13 * 86400000).toISOString().slice(0, 10));
  const [view, setView] = useState<any>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(() => { api.planning.calendar(from, to).then(setView).catch((err) => setMessage(errorText(err))); }, [from, to]);
  useEffect(() => { load(); }, [load]);
  async function addTask() {
    const title = prompt("Task title");
    if (!title) return;
    await api.planning.createTask({ title, dueDate: today });
    load();
  }
  async function addEvent() {
    const title = prompt("Event title");
    if (!title) return;
    await api.planning.createEvent({ title, start: `${today}T10:00:00.000Z`, allDay: false, description: "" });
    load();
  }
  return (
    <div>
      <h1 className="m-title">Calendar</h1>
      <div className="m-row" style={{ marginBottom: 12 }}>
        <label className="m-label" htmlFor="from">From</label><input id="from" className="m-input" style={{ maxWidth: 160 }} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <label className="m-label" htmlFor="to">To</label><input id="to" className="m-input" style={{ maxWidth: 160 }} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="m-btn" onClick={addTask}>New task</button>
        <button className="m-btn secondary" onClick={addEvent}>New event</button>
      </div>
      {message && <p role="alert">{message}</p>}
      <div className="m-grid">
        {view?.days?.map((day: any) => (
          <section key={day.date} className={`m-card ${day.date === today ? "dark" : ""}`}>
            <strong>{day.date} {day.date === today && <span className="m-pill cyan">today</span>}</strong>
            <ul>{day.items.map((item: any, i: number) => <li key={`${item.type}-${item.id}-${i}`}>{item.time ? `${item.time} · ` : ""}{item.title} <span className="m-pill">{item.type}</span></li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function ProfileView() {
  const [summary, setSummary] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [birthday, setBirthday] = useState("");
  const load = useCallback(() => {
    api.progression.summary().then(setSummary).catch(() => {});
    api.progression.profile().then((p: any) => { setProfile(p); setName(p.displayName); setBio(p.bio); setBirthday(p.birthday ?? ""); }).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  async function save() {
    await api.progression.updateProfile({ displayName: name, bio, birthday: birthday || null });
    load();
  }
  if (!summary || !profile) return <p>Loading…</p>;
  return (
    <div>
      <h1 className="m-title">Profile</h1>
      <div className="m-grid">
        <section className="m-card">
          <h2>Identity</h2>
          <label className="m-label" htmlFor="dn">Display name</label>
          <input id="dn" className="m-input" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="m-label" htmlFor="bd" style={{ marginTop: 8 }}>Birthday</label>
          <input id="bd" className="m-input" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} />
          <label className="m-label" htmlFor="bio" style={{ marginTop: 8 }}>Bio</label>
          <textarea id="bio" className="m-input" value={bio} onChange={(e) => setBio(e.target.value)} />
          <button className="m-btn" style={{ marginTop: 8 }} onClick={save}>Save identity</button>
        </section>
        <section className="m-card dark">
          <h2>Progression {summary.enabled ? "" : "(disabled)"}</h2>
          <p style={{ fontSize: 34, margin: 0 }}>LV {summary.level.level} <small>{summary.level.rankTitle}</small></p>
          <p>{summary.level.totalXp} XP · {summary.level.xpIntoLevel}/{summary.level.xpForNextLevel} to next level</p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(summary.level.progress * 100)} style={{ height: 12, background: "var(--paper)", border: "2px solid var(--ink)" }}>
            <div style={{ height: "100%", width: `${Math.round(summary.level.progress * 100)}%`, background: "var(--gold)" }} />
          </div>
          <ul>{summary.skills.map((s: any) => <li key={s.skill}>{s.label}: {s.xp} XP · rank {s.rank} {s.rankTitle}</li>)}</ul>
        </section>
        <section className="m-card">
          <h2>Medals</h2>
          <ul>{summary.achievements.map((a: any) => <li key={a.key}>{a.unlockedAt ? "★" : "☆"} <strong>{a.name}</strong> — {a.description} ({a.progress.current}/{a.progress.target})</li>)}</ul>
        </section>
        <section className="m-card">
          <h2>Challenges</h2>
          <button className="m-btn" onClick={async () => { await api.progression.createChallenge({ title: "Clear 30 due cards", goalType: "due_cards", target: 30, window: "day", template: "clear_due_cards" }); load(); }}>New challenge</button>
          <ul>{summary.challenges.map((c: any) => (
            <li key={c.id}>{c.title} — {c.progress}/{c.target} <span className="m-pill">{c.status}</span>{" "}
              {c.status === "active" && <button className="m-btn secondary" onClick={async () => { await api.progression.updateChallenge(c.id, { action: "dismiss" }); load(); }}>Dismiss</button>}
            </li>
          ))}</ul>
        </section>
        <section className="m-card">
          <h2>Ledger</h2>
          <ul>{summary.ledger.items.map((e: any) => <li key={e.id}>+{e.amount} {e.skill} · {e.reason} · {new Date(e.createdAt).toLocaleString()}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}

function SettingsView() {
  const [profile, setProfile] = useState<any>(null);
  const [templatesMessage, setTemplatesMessage] = useState("");
  useEffect(() => { api.progression.profile().then(setProfile).catch(() => {}); }, []);
  if (!profile) return <p>Loading…</p>;
  return (
    <div>
      <h1 className="m-title">Settings</h1>
      <div className="m-grid">
        <section className="m-card">
          <h2>Progression</h2>
          <p>Progression is feedback, not payment. Turning it off hides XP, challenges and celebrations; ledger data stays exportable.</p>
          <button className="m-btn" onClick={async () => { const p = await api.progression.updateProfile({ progressionEnabled: !profile.progressionEnabled }); setProfile(p); }}>
            {profile.progressionEnabled ? "Disable progression" : "Enable progression"}
          </button>
        </section>
        <section className="m-card">
          <h2>Workspace export</h2>
          <button className="m-btn" onClick={async () => {
            try {
              const bundle = await api.workspace.export();
              const blob = new Blob([JSON.stringify(bundle)], { type: "application/json" });
              const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mementos-workspace.json"; a.click();
            } catch (err) { setTemplatesMessage(errorText(err)); }
          }}>Export workspace</button>
          {templatesMessage && <p role="alert">{templatesMessage}</p>}
        </section>
        <section className="m-card">
          <h2>Agent tokens</h2>
          <AgentTokens />
        </section>
      </div>
    </div>
  );
}

function AgentTokens() {
  const [tokens, setTokens] = useState<any[]>([]);
  const [created, setCreated] = useState("");
  const load = useCallback(() => { api.auth.tokens().then(setTokens).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <div>
      <button className="m-btn" onClick={async () => {
        const name = prompt("Token name");
        if (!name) return;
        const result = await api.auth.createToken({ name, scopes: ["read", "write"] });
        setCreated(result.token); load();
      }}>Create read/write token</button>
      {created && <p role="status">Copy now — shown once: <code>{created}</code></p>}
      <ul>{tokens.map((t) => <li key={t.id}>{t.name} · {t.scopes.join(",")} {t.revokedAt ? "(revoked)" : <button className="m-btn secondary" onClick={async () => { await api.auth.revokeToken(t.id); load(); }}>Revoke</button>}</li>)}</ul>
    </div>
  );
}

function App() {
  const [route, navigate] = useHashRoute();
  const [session, setSession] = useState<any>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    api.auth.me().then((info: any) => { if (info.csrfToken) { csrf = info.csrfToken; localStorage.setItem("mementos:csrf", csrf ?? ""); } setSession(info); }).catch(() => setSession(null)).finally(() => setChecked(true));
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); navigate("/search"); }
      if (event.key.toLowerCase() === "c") navigate("/inbox");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
  if (!checked) return <p className="m-main">Loading…</p>;
  if (!session) return <SignIn onDone={() => window.location.reload()} />;
  const noteMatch = /^\/notes\/(.+)$/.exec(route);
  const page = (() => {
    if (noteMatch) return <NotesView noteId={noteMatch[1]} navigate={navigate} />;
    switch (route) {
      case "/today": return <TodayView navigate={navigate} />;
      case "/inbox": return <InboxView />;
      case "/notes": return <NotesView navigate={navigate} />;
      case "/search": return <SearchView />;
      case "/templates": return <TemplatesView />;
      case "/projects": return <ProjectsView />;
      case "/study": return <StudyView />;
      case "/calendar": return <CalendarView />;
      case "/profile": return <ProfileView />;
      case "/settings": return <SettingsView />;
      default: return <TodayView navigate={navigate} />;
    }
  })();
  const mobileNav = NAV.slice(0, 5);
  return (
    <div className="m-shell">
      <nav className="m-rail" aria-label="Primary navigation">
        <strong style={{ fontFamily: "Impact, sans-serif", fontSize: 24, color: "var(--paper)", transform: "skewX(-4deg)", padding: "6px 8px" }}>MEMENTOS</strong>
        {NAV.map(([to, label]) => (
          <a key={to} href={`#${to}`} aria-current={route === to || (to === "/notes" && noteMatch) ? "page" : undefined}>{label}</a>
        ))}
        <button className="m-btn ghost" style={{ marginTop: "auto" }} onClick={async () => { await api.auth.logout(); window.location.reload(); }}>Sign out</button>
      </nav>
      <main className="m-main">{page}</main>
      <nav className="m-nav-mobile" aria-label="Mobile navigation">
        {mobileNav.map(([to, label]) => (
          <a key={to} href={`#${to}`} aria-current={(route === to || (to === "/notes" && noteMatch)) ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
