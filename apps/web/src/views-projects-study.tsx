import { useCallback, useEffect, useMemo, useState } from "react";
import { DndContext, useDraggable, useDroppable, type DragEndEvent } from "@dnd-kit/core";
import { Button, Pill, Plate } from "@mementos/ui";
import { modeMeta } from "@mementos/study";
import { api } from "./api.js";
import { errorText } from "./util.js";

export interface ProjectsViewProps {
  navigate: (to: string) => void;
  initialProjectId?: string;
  initialTicketId?: string;
}

const TABS = ["overview", "notes", "issues", "roadmap", "activity", "settings"] as const;
const LENSES = ["board", "backlog", "roadmap", "ticket"] as const;
const STATUS_ORDER = ["backlog", "ready", "in_progress", "review", "done"] as const;

function DraggableTicket({ ticket, onOpen }: { ticket: any; onOpen: (t: any) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: ticket.id,
    data: { ticket },
  });
  return (
    <article
      ref={setNodeRef}
      className={`kanban-card${isDragging ? " is-dragging" : ""}`}
      style={
        transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
      }
    >
      <div className="m-row">
        <button type="button" className="kanban-card__open" onClick={() => onOpen(ticket)}>
          {ticket.key}
        </button>
        <button
          type="button"
          className="kanban-card__grab"
          aria-label={`Drag ${ticket.key}`}
          {...listeners}
          {...attributes}
        >
          ⋮⋮
        </button>
        {ticket.blocked && <Pill tone="gold">BLOCKED</Pill>}
        <Pill tone="ink">{ticket.priority}</Pill>
      </div>
      <strong>{ticket.title}</strong>
      {ticket.labels.length > 0 && (
        <div className="m-row">
          {ticket.labels.map((label: string) => (
            <Pill key={label}>{label}</Pill>
          ))}
        </div>
      )}
      {ticket.deadline && <span className="muted">Due {ticket.deadline}</span>}
    </article>
  );
}

function DroppableColumn({ column, onOpen }: { column: any; onOpen: (t: any) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.key });
  return (
    <section
      ref={setNodeRef}
      className={`kanban-col${isOver ? " is-over" : ""}`}
      aria-label={`${column.name} column`}
    >
      <header className="kanban-col__head">
        <strong>{column.name}</strong>
        <Pill tone="ink">
          {column.wipCount}
          {column.wipLimit ? ` / ${column.wipLimit}` : ""} WIP
        </Pill>
      </header>
      {column.wipExceeded && (
        <p className="wip-warning" role="alert">
          WIP limit exceeded
        </p>
      )}
      {column.tickets.map((ticket: any) => (
        <DraggableTicket key={ticket.id} ticket={ticket} onOpen={onOpen} />
      ))}
    </section>
  );
}

export function ProjectsView({ navigate, initialProjectId, initialTicketId }: ProjectsViewProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState(initialProjectId ?? "");
  const [board, setBoard] = useState<any>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("issues");
  const [lens, setLens] = useState<(typeof LENSES)[number]>("board");
  const [activity, setActivity] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [repo, setRepo] = useState("");
  const [newTicketTitle, setNewTicketTitle] = useState("");
  const [newProject, setNewProject] = useState({ name: "", key: "", repo: "" });
  const [publishBody, setPublishBody] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [additionalBlocked, setAdditionalBlocked] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      const result: any = await api.projects.list({ limit: 100 });
      setProjects(result.items);
      if (!projectId && result.items.length > 0) setProjectId(result.items[0].id);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, [projectId]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    try {
      const boardView: any = await api.projects.board(projectId);
      setBoard(boardView);
      setRepo(boardView.project.githubRepo ?? "");
      setTickets(((await api.projects.tickets(projectId, { limit: 200 })) as any).items);
      setActivity(((await api.projects.activity(projectId, { limit: 50 })) as any).items);
      setNotes(((await api.notes.list({ projectId, limit: 100 })) as any).items);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (initialTicketId) {
      const found = tickets.find((t) => t.id === initialTicketId);
      if (found) openTicket(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTicketId, tickets.length]);

  async function createProject() {
    try {
      const created: any = await api.projects.create({
        name: newProject.name,
        key: newProject.key.toUpperCase(),
        ...(newProject.repo ? { githubRepo: newProject.repo } : {}),
      });
      setNewProject({ name: "", key: "", repo: "" });
      setProjectId(created.id);
      await loadProjects();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function createTicket() {
    if (!projectId || !newTicketTitle.trim()) return;
    try {
      const created: any = await api.tickets.create({ projectId, title: newTicketTitle.trim() });
      setNewTicketTitle("");
      await loadProject();
      setSelectedTicket(created);
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function moveTicket(ticket: any, status: string) {
    try {
      await api.tickets.update(ticket.id, { expectedRevision: ticket.revision, status });
      await loadProject();
      if (selectedTicket?.id === ticket.id)
        setSelectedTicket({ ...selectedTicket, status, revision: selectedTicket.revision + 1 });
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function onDragEnd(event: DragEndEvent) {
    const ticketId = String(event.active.id);
    const status = event.over ? String(event.over.id) : null;
    if (!status) return;
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket || ticket.status === status) return;
    await moveTicket(ticket, status);
  }

  function openTicket(ticket: any) {
    setSelectedTicket(ticket);
    setLens("ticket");
    setTab("issues");
    setPreview(null);
    setPublishBody("");
  }

  async function saveTicket(patch: Record<string, unknown>) {
    if (!selectedTicket) return;
    try {
      const updated: any = await api.tickets.update(selectedTicket.id, {
        expectedRevision: selectedTicket.revision,
        ...patch,
      });
      setSelectedTicket(updated);
      setMessage(`Saved ${updated.key}`);
      await loadProject();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function runPublish(dryRun: boolean) {
    if (!selectedTicket) return;
    try {
      const result: any = await api.tickets.publish(selectedTicket.id, {
        expectedRevision: selectedTicket.revision,
        body: publishBody,
        confirm: !dryRun,
        dryRun,
        idempotencyKey: crypto.randomUUID().replace(/-/g, ""),
      });
      setMessage(
        dryRun
          ? "Dry run: nothing was published."
          : `Published to ${result.github?.url ?? "GitHub"}`,
      );
      setSelectedTicket(result.ticket);
      await loadProject();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function previewPublish() {
    if (!selectedTicket) return;
    try {
      setPreview(
        (await api.tickets.previewPublish(selectedTicket.id, {
          body: publishBody,
          title: selectedTicket.title,
        })) as any,
      );
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function githubImport() {
    if (!repo) return;
    try {
      const result: any = await api.integrations.githubImport({ repo }, projectId);
      setMessage(
        `Imported ${result.imported}, updated ${result.updated}, skipped ${result.skipped}`,
      );
      await loadProject();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function githubSync() {
    if (!repo) return;
    try {
      const result: any = await api.integrations.githubSync({ repo });
      setMessage(
        `Sync: imported ${result.imported}, updated ${result.updated}${result.errors.length ? `, errors: ${result.errors.join("; ")}` : ""}`,
      );
      await loadProject();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function projectsV2Sync() {
    const owner = repo.split("/")[0] ?? prompt("GitHub owner") ?? "";
    const number = Number(prompt("Project V2 number") ?? "0");
    if (!owner || !number) return;
    try {
      const result: any = await api.integrations.githubProjectsSync({
        projectId,
        owner,
        projectNumber: number,
      });
      setMessage(
        `Projects V2: updated ${result.updated}, skipped ${result.skipped}, items ${result.items}`,
      );
      await loadProject();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  const project = board?.project;
  const currentTicket = selectedTicket
    ? (tickets.find((t) => t.id === selectedTicket.id) ?? selectedTicket)
    : null;

  const groupedByMilestone = useMemo(() => {
    const groups: Record<string, any[]> = {};
    for (const ticket of tickets) {
      const key = ticket.milestone ?? "No milestone";
      (groups[key] ??= []).push(ticket);
    }
    return groups;
  }, [tickets]);

  if (projects.length === 0) {
    return (
      <div>
        <h1 className="m-title">Projects</h1>
        <Plate heading="Create your first project">
          <label className="m-label" htmlFor="p-name">
            Name
          </label>
          <input
            id="p-name"
            className="m-input"
            value={newProject.name}
            onChange={(event) => setNewProject({ ...newProject, name: event.target.value })}
          />
          <label className="m-label" htmlFor="p-key">
            Key (e.g. MEM)
          </label>
          <input
            id="p-key"
            className="m-input"
            value={newProject.key}
            onChange={(event) =>
              setNewProject({
                ...newProject,
                key: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
              })
            }
          />
          <label className="m-label" htmlFor="p-repo">
            GitHub repo (optional)
          </label>
          <input
            id="p-repo"
            className="m-input"
            value={newProject.repo}
            onChange={(event) => setNewProject({ ...newProject, repo: event.target.value })}
            placeholder="owner/repo"
          />
          <Button onClick={() => void createProject()}>Create project</Button>
          {message && <p role="alert">{message}</p>}
        </Plate>
      </div>
    );
  }

  return (
    <div>
      <h1 className="m-title">Projects</h1>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      <div className="m-row project-picker" role="group" aria-label="Projects">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === projectId}
            className={`seg-btn${p.id === projectId ? " is-active" : ""}`}
            onClick={() => {
              setProjectId(p.id);
              setSelectedTicket(null);
            }}
          >
            {p.key} · {p.name}
          </button>
        ))}
        <NewProjectInline onCreate={createProject} onMessage={setMessage} />
      </div>
      {project && (
        <>
          <div className="m-row tabs" role="tablist" aria-label="Project tabs">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={`seg-btn${tab === t ? " is-active" : ""}`}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "overview" && (
            <div className="m-grid">
              <Plate heading="Overview">
                <p>{project.description || "No description yet."}</p>
                <p>
                  <Pill tone="ink">{project.key}</Pill>{" "}
                  {project.githubRepo && <Pill tone="cyan">{project.githubRepo}</Pill>}
                </p>
              </Plate>
              <Plate heading="Quick actions">
                <label className="m-label" htmlFor="new-ticket-title">
                  New ticket
                </label>
                <input
                  id="new-ticket-title"
                  className="m-input"
                  value={newTicketTitle}
                  onChange={(event) => setNewTicketTitle(event.target.value)}
                />
                <Button onClick={() => void createTicket()}>Create ticket</Button>
              </Plate>
            </div>
          )}
          {tab === "notes" && (
            <Plate heading="Project notes">
              <ul>
                {notes.map((n) => (
                  <li key={n.id}>
                    <a href={`#/notes/${n.id}`}>{n.title}</a>{" "}
                    <span className="muted">rev {n.revision}</span>
                  </li>
                ))}
              </ul>
            </Plate>
          )}
          {tab === "issues" && (
            <>
              <div className="m-row lenses" role="group" aria-label="Issue lenses">
                {LENSES.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`seg-btn${lens === l ? " is-active" : ""}`}
                    aria-pressed={lens === l}
                    onClick={() => setLens(l)}
                  >
                    {l}
                  </button>
                ))}
                <input
                  className="m-input"
                  style={{ maxWidth: 220 }}
                  aria-label="New ticket title"
                  placeholder="New ticket title"
                  value={newTicketTitle}
                  onChange={(event) => setNewTicketTitle(event.target.value)}
                />
                <Button onClick={() => void createTicket()}>New ticket</Button>
              </div>
              {lens === "board" && board && (
                <DndContext onDragEnd={(event) => void onDragEnd(event)}>
                  <div className="kanban">
                    {board.columns.map((column: any) => (
                      <DroppableColumn key={column.key} column={column} onOpen={openTicket} />
                    ))}
                  </div>
                </DndContext>
              )}
              {lens === "backlog" && (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Key</th>
                        <th>Title</th>
                        <th>Status</th>
                        <th>Priority</th>
                        <th>Effort</th>
                        <th>Blocked</th>
                        <th>Deadline</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.map((t) => (
                        <tr key={t.id}>
                          <td>
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() => openTicket(t)}
                            >
                              {t.key}
                            </button>
                          </td>
                          <td>{t.title}</td>
                          <td>{t.status}</td>
                          <td>{t.priority}</td>
                          <td>{t.effort}</td>
                          <td>{t.blocked ? "Yes" : "No"}</td>
                          <td>{t.deadline ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {lens === "roadmap" && (
                <div className="m-grid">
                  {Object.entries(groupedByMilestone).map(([milestone, list]) => (
                    <Plate key={milestone} heading={milestone}>
                      <ul>
                        {(list as any[])
                          .sort((a, b) =>
                            (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"),
                          )
                          .map((t) => (
                            <li key={t.id}>
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => openTicket(t)}
                              >
                                {t.key}
                              </button>{" "}
                              {t.title}{" "}
                              {t.deadline && <span className="muted">· {t.deadline}</span>}
                            </li>
                          ))}
                      </ul>
                    </Plate>
                  ))}
                </div>
              )}
              {lens === "ticket" && currentTicket && (
                <Plate
                  heading={`${currentTicket.key} · ${currentTicket.title}`}
                  className="ticket-detail"
                >
                  <div className="ticket-detail__grid">
                    <label className="m-label" htmlFor="tk-title">
                      Title
                    </label>
                    <input
                      id="tk-title"
                      className="m-input"
                      defaultValue={currentTicket.title}
                      key={`${currentTicket.id}-${currentTicket.revision}-title`}
                      onBlur={(event) => {
                        if (event.target.value !== currentTicket.title)
                          void saveTicket({ title: event.target.value });
                      }}
                    />
                    <label className="m-label" htmlFor="tk-status">
                      Status
                    </label>
                    <select
                      id="tk-status"
                      className="m-input"
                      value={currentTicket.status}
                      onChange={(event) => void saveTicket({ status: event.target.value })}
                    >
                      {(project.statuses ?? []).map((s: any) => (
                        <option key={s.key} value={s.key}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <label className="m-label" htmlFor="tk-prio">
                      Priority
                    </label>
                    <select
                      id="tk-prio"
                      className="m-input"
                      value={currentTicket.priority}
                      onChange={(event) => void saveTicket({ priority: event.target.value })}
                    >
                      {["S", "M", "L"].map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <label className="m-label" htmlFor="tk-effort">
                      Effort
                    </label>
                    <select
                      id="tk-effort"
                      className="m-input"
                      value={currentTicket.effort}
                      onChange={(event) => void saveTicket({ effort: event.target.value })}
                    >
                      {["S", "M", "L"].map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <label className="m-label" htmlFor="tk-deadline">
                      Deadline
                    </label>
                    <input
                      id="tk-deadline"
                      className="m-input"
                      type="date"
                      defaultValue={currentTicket.deadline ?? ""}
                      key={`${currentTicket.id}-${currentTicket.revision}-deadline`}
                      onBlur={(event) => {
                        const value = event.target.value || null;
                        if (value !== currentTicket.deadline) void saveTicket({ deadline: value });
                      }}
                    />
                    <label className="m-label" htmlFor="tk-blocked">
                      <input
                        id="tk-blocked"
                        type="checkbox"
                        checked={currentTicket.blocked}
                        onChange={(event) =>
                          void saveTicket({
                            blocked: event.target.checked,
                            blockedReason: event.target.checked
                              ? (currentTicket.blockedReason ?? "")
                              : null,
                          })
                        }
                      />{" "}
                      Blocked (independent of status)
                    </label>
                    {currentTicket.blocked && (
                      <>
                        <label className="m-label" htmlFor="tk-reason">
                          Blocked reason
                        </label>
                        <input
                          id="tk-reason"
                          className="m-input"
                          defaultValue={currentTicket.blockedReason ?? ""}
                          key={`${currentTicket.id}-${currentTicket.revision}-reason`}
                          onBlur={(event) => {
                            if (event.target.value !== (currentTicket.blockedReason ?? ""))
                              void saveTicket({ blockedReason: event.target.value });
                          }}
                        />
                      </>
                    )}
                    <p>
                      <a href={`#/notes/${currentTicket.noteId}`}>Open linked note (ticket body)</a>
                    </p>
                  </div>
                  <section className="publish-section" aria-label="GitHub publication">
                    <h3 className="section-title">Publish selected public content</h3>
                    <p className="section-hint">
                      Only the text you type below is sent to GitHub. Private note content is never
                      included automatically.
                    </p>
                    <textarea
                      className="m-input"
                      rows={4}
                      aria-label="Public issue body"
                      value={publishBody}
                      onChange={(event) => setPublishBody(event.target.value)}
                      placeholder="Public issue body (explicit selection)"
                    />
                    <div className="m-row">
                      <Button variant="secondary" onClick={() => void previewPublish()}>
                        Preview & safety scan
                      </Button>
                      <Button variant="secondary" onClick={() => void runPublish(true)}>
                        Dry run
                      </Button>
                      <Button onClick={() => void runPublish(false)}>Publish to GitHub</Button>
                    </div>
                    {preview && (
                      <div
                        className={`publish-preview${preview.ok ? "" : " is-blocked"}`}
                        role="status"
                      >
                        <strong>
                          {preview.ok
                            ? "Preview ready"
                            : "Blocked: resolve warnings before publishing"}
                        </strong>
                        {preview.warnings.length > 0 && (
                          <ul>
                            {preview.warnings.map((warning: string) => (
                              <li key={warning}>{warning}</li>
                            ))}
                          </ul>
                        )}
                        {preview.duplicateCandidates.length > 0 && (
                          <p>
                            Possible duplicates:{" "}
                            {preview.duplicateCandidates
                              .map((d: any) => `${d.title} (${Math.round(d.score * 100)}%)`)
                              .join(", ")}
                          </p>
                        )}
                        <pre>{preview.body}</pre>
                      </div>
                    )}
                    {currentTicket.github && (
                      <p>
                        GitHub:{" "}
                        <a href={currentTicket.github.url} target="_blank" rel="noreferrer">
                          #{currentTicket.github.number}
                        </a>{" "}
                        · {currentTicket.github.state}
                      </p>
                    )}
                  </section>
                </Plate>
              )}
            </>
          )}
          {tab === "roadmap" && (
            <div className="m-grid">
              {Object.entries(groupedByMilestone).map(([milestone, list]) => (
                <Plate key={milestone} heading={milestone}>
                  <ul>
                    {(list as any[])
                      .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"))
                      .map((t) => (
                        <li key={t.id}>
                          {t.key} · {t.title} {t.deadline ? `· ${t.deadline}` : ""}{" "}
                          <Pill tone="ink">{t.status}</Pill>
                        </li>
                      ))}
                  </ul>
                </Plate>
              ))}
            </div>
          )}
          {tab === "activity" && (
            <Plate heading="Activity">
              <ul>
                {activity.map((entry) => (
                  <li key={entry.id}>
                    <span className="muted">{new Date(entry.createdAt).toLocaleString()}</span> ·{" "}
                    {entry.actor} · {entry.action} · {entry.detail}
                  </li>
                ))}
              </ul>
            </Plate>
          )}
          {tab === "settings" && (
            <div className="m-grid">
              <Plate heading="Project settings">
                <label className="m-label" htmlFor="proj-name">
                  Name
                </label>
                <input
                  id="proj-name"
                  className="m-input"
                  defaultValue={project.name}
                  key={`${project.id}-name`}
                  onBlur={(event) => {
                    if (event.target.value !== project.name)
                      void api.projects
                        .update(project.id, { name: event.target.value })
                        .then(loadProject);
                  }}
                />
                <label className="m-label" htmlFor="proj-repo">
                  GitHub repo
                </label>
                <input
                  id="proj-repo"
                  className="m-input"
                  value={repo}
                  onChange={(event) => setRepo(event.target.value)}
                  placeholder="owner/repo"
                />
                <Button
                  onClick={async () => {
                    await api.projects.update(project.id, { githubRepo: repo || null });
                    await loadProject();
                  }}
                >
                  Save repo
                </Button>
                <div className="m-row" style={{ marginTop: 10 }}>
                  <Button variant="secondary" onClick={() => void githubImport()}>
                    Import issues
                  </Button>
                  <Button variant="secondary" onClick={() => void githubSync()}>
                    Sync issues
                  </Button>
                  <Button variant="secondary" onClick={() => void projectsV2Sync()}>
                    Sync Projects V2 (GraphQL)
                  </Button>
                </div>
              </Plate>
              <Plate heading="WIP limits">
                <p className="section-hint">
                  {additionalBlocked
                    ? ""
                    : "WIP counters are shown in text on each column; exceeding a limit shows a warning."}
                </p>
                {project.statuses.map((status: any, index: number) => (
                  <div key={status.key} className="m-row">
                    <span style={{ minWidth: 110 }}>{status.name}</span>
                    <input
                      className="m-input"
                      style={{ maxWidth: 100 }}
                      type="number"
                      min={1}
                      max={99}
                      aria-label={`${status.name} WIP limit`}
                      defaultValue={status.wipLimit ?? ""}
                      onBlur={(event) => {
                        const value = event.target.value === "" ? null : Number(event.target.value);
                        const statuses = project.statuses.map((s: any, i: number) =>
                          i === index ? { ...s, wipLimit: value } : s,
                        );
                        void api.projects.update(project.id, { statuses }).then(loadProject);
                      }}
                    />
                  </div>
                ))}
              </Plate>
              <Plate heading="Danger zone">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await api.projects.archive(project.id);
                    await loadProjects();
                  }}
                >
                  Archive project
                </Button>
              </Plate>
            </div>
          )}
        </>
      )}
      <button type="button" hidden onClick={() => navigate("/projects")}>
        .
      </button>
      <span hidden aria-hidden="true" onClick={() => setAdditionalBlocked(true)} />
    </div>
  );
}

function NewProjectInline({
  onCreate,
  onMessage,
}: {
  onCreate: () => Promise<void>;
  onMessage: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  useEffect(() => {
    void onMessage;
  }, [onMessage]);
  if (!open)
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        New project
      </Button>
    );
  return (
    <span className="m-row">
      <input
        className="m-input"
        style={{ maxWidth: 140 }}
        placeholder="Name"
        aria-label="New project name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <input
        className="m-input"
        style={{ maxWidth: 90 }}
        placeholder="KEY"
        aria-label="New project key"
        value={key}
        onChange={(event) => setKey(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
      />
      <Button
        onClick={async () => {
          try {
            await api.projects.create({ name, key });
            setName("");
            setKey("");
            setOpen(false);
            await onCreate();
          } catch (error) {
            onMessage(errorText(error));
          }
        }}
      >
        Create
      </Button>
    </span>
  );
}

/* ------------------------------------------------------------------ study */

const STUDY_MODES = [
  "review",
  "quiz",
  "free_recall",
  "practice",
  "focus",
  "mixed",
  "exam_simulation",
] as const;
const RATING_PLATES = [
  { rating: 1, label: "Again", hint: "1d · 0 XP" },
  { rating: 2, label: "Hard", hint: "3d · 4 XP" },
  { rating: 3, label: "Good", hint: "7d · 8 XP" },
  { rating: 4, label: "Easy", hint: "14d · 12 XP" },
] as const;

export function StudyView() {
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [progress, setProgress] = useState<any>(null);
  const [notebookId, setNotebookId] = useState("");
  const [newNotebook, setNewNotebook] = useState("");
  const [focusedMode, setFocusedMode] = useState<(typeof STUDY_MODES)[number]>("review");
  const [session, setSession] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");
  const [newCard, setNewCard] = useState({ front: "", back: "", noteId: "" });
  const [notes, setNotes] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      const [nb, cardList, prog, noteList] = await Promise.all([
        api.study.notebooks(),
        api.study.cards({ limit: 200, ...(notebookId ? { notebookId } : {}) }),
        api.study.progress(),
        api.notes.list({ limit: 100 }),
      ]);
      setNotebooks(nb as any[]);
      setCards((cardList as any).items);
      setProgress(prog);
      setNotes((noteList as any).items);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, [notebookId]);
  useEffect(() => {
    void load();
  }, [load]);

  const meta = modeMeta(focusedMode) as unknown as {
    label?: string;
    description?: string;
    revealsAnswers?: boolean;
    feedback?: boolean;
  };
  const currentItem = session && session.items[index] ? session.items[index] : null;
  const currentCard = currentItem
    ? (cards.find((card) => card.id === currentItem.cardId) ?? null)
    : null;

  async function addNotebook() {
    if (!newNotebook.trim()) return;
    try {
      await api.study.createNotebook({ title: newNotebook.trim(), kind: "notebook" });
      setNewNotebook("");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function addCard() {
    if (!newCard.front.trim() || !newCard.back.trim()) return;
    try {
      await api.study.createCard({
        front: newCard.front.trim(),
        back: newCard.back.trim(),
        state: "active",
        noteId: newCard.noteId || null,
        notebookId: notebookId || null,
        source: newCard.noteId ? "note" : "manual",
      });
      setNewCard({ front: "", back: "", noteId: "" });
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function startSession() {
    try {
      const created: any = await api.study.createSession({
        mode: focusedMode,
        ...(notebookId ? { notebookId } : {}),
      });
      if (created.items.length === 0) {
        setMessage("No active cards available for this mode. Approve drafts or add cards first.");
        return;
      }
      setSession(created);
      setAnswers({});
      setIndex(0);
      setRevealed(false);
      setMessage("");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  function answer(cardId: string, rating: number) {
    const nextAnswers = { ...answers, [cardId]: rating };
    setAnswers(nextAnswers);
    setRevealed(false);
    if (index + 1 < session.items.length) {
      setIndex(index + 1);
    } else {
      setIndex(session.items.length);
    }
  }

  async function finishSession() {
    if (!session) return;
    try {
      const payload = {
        answers: Object.entries(answers).map(([cardId, rating]) => ({
          cardId,
          rating: rating as 1 | 2 | 3 | 4,
          revealed: true,
        })),
        idempotencyKey: `web-session-${session.id}`,
      };
      const result: any = await api.study.completeSession(session.id, payload);
      setSession(null);
      setMessage(
        `Session complete: +${result.xpAwarded} XP (${result.progress.reviewed} reviewed, ${result.progress.correct} confident)`,
      );
      window.dispatchEvent(new Event("mementos:progression"));
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  const expectsReveal = meta.revealsAnswers !== false && focusedMode !== "exam_simulation";

  return (
    <div>
      <h1 className="m-title">Study</h1>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      {progress && (
        <p>
          <Pill tone="cyan">{progress.totals.due} due</Pill>{" "}
          <Pill tone="ink">{progress.totals.active} active</Pill>{" "}
          <Pill tone="red">{progress.totals.draft} drafts</Pill>{" "}
          <Pill tone="gold">{progress.totals.reviews} reviews</Pill>
        </p>
      )}
      <section className="mode-plates" aria-label="Study modes">
        {STUDY_MODES.map((mode) => {
          const modeInfo = modeMeta(mode) as unknown as { label?: string; description?: string };
          return (
            <button
              key={mode}
              type="button"
              className={`mode-plate${focusedMode === mode ? " is-focused" : ""}`}
              aria-pressed={focusedMode === mode}
              onFocus={() => setFocusedMode(mode)}
              onClick={() => setFocusedMode(mode)}
            >
              <strong>{modeInfo.label ?? mode}</strong>
              <span>{modeInfo.description ?? ""}</span>
            </button>
          );
        })}
      </section>
      <Plate heading="Session preview" tone="ink">
        <p>{meta.description ?? "Start a session with the focused mode."}</p>
        <p className="section-hint">
          {expectsReveal
            ? "Answers are revealed after each card; rate with the FSRS plates."
            : "No feedback until you submit the whole session."}
        </p>
        <Button onClick={() => void startSession()}>
          Start {focusedMode.replace("_", " ")} session
        </Button>
      </Plate>
      {session && (
        <Plate
          heading={`${session.mode.replace("_", " ")} session · card ${Math.min(index + 1, session.items.length)} / ${session.items.length}`}
          tone="paper"
          className="session-card"
        >
          {index >= session.items.length ? (
            <div>
              <p>All cards answered. Submit to persist reviews, scheduling and session XP.</p>
              <Button onClick={() => void finishSession()}>Finish session</Button>
            </div>
          ) : currentCard ? (
            <div>
              <div className="m-row">
                {currentCard.state === "draft" && <Pill tone="red">DRAFT</Pill>}
                {currentCard.sourceRef && <Pill tone="cyan">source: {currentCard.sourceRef}</Pill>}
                {currentCard.noteId && <a href={`#/notes/${currentCard.noteId}`}>source note</a>}
              </div>
              <h3 className="flashcard-front">{currentCard.front}</h3>
              {expectsReveal ? (
                revealed ? (
                  <>
                    <p className="flashcard-back">{currentCard.back}</p>
                    <div className="rating-plates" role="group" aria-label="FSRS rating">
                      {RATING_PLATES.map((plate) => (
                        <button
                          key={plate.rating}
                          type="button"
                          className="rating-plate"
                          onClick={() => answer(currentCard.id, plate.rating)}
                        >
                          <strong>{plate.label}</strong>
                          <span>{plate.hint}</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <Button onClick={() => setRevealed(true)}>Reveal answer</Button>
                )
              ) : (
                <div className="m-row">
                  <Button onClick={() => answer(currentCard.id, 3)}>Correct (Good)</Button>
                  <Button variant="secondary" onClick={() => answer(currentCard.id, 1)}>
                    Incorrect (Again)
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <p>Loading card…</p>
          )}
          <div className="m-row" style={{ marginTop: 10 }}>
            <Button
              variant="secondary"
              onClick={() => {
                setSession(null);
                setAnswers({});
              }}
            >
              Abandon session
            </Button>
            {Object.keys(answers).length > 0 && (
              <Button onClick={() => void finishSession()}>Finish now</Button>
            )}
          </div>
        </Plate>
      )}
      <div className="m-grid" style={{ marginTop: 14 }}>
        <Plate heading="Notebooks">
          <div className="m-row">
            <input
              className="m-input"
              style={{ maxWidth: 220 }}
              aria-label="New notebook"
              value={newNotebook}
              onChange={(event) => setNewNotebook(event.target.value)}
              placeholder="Notebook title"
            />
            <Button onClick={() => void addNotebook()}>Add</Button>
          </div>
          <ul className="notebook-list">
            {notebooks.map((nb) => (
              <li key={nb.id}>
                <button
                  type="button"
                  className={`link-btn${notebookId === nb.id ? " is-active" : ""}`}
                  onClick={() => setNotebookId(notebookId === nb.id ? "" : nb.id)}
                >
                  {nb.title}
                </button>
                <Pill tone="ink">{nb.kind}</Pill>
                {nb.completedAt ? (
                  <Pill tone="gold">completed</Pill>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await api.study.completeNotebook(nb.id);
                      window.dispatchEvent(new Event("mementos:progression"));
                      await load();
                    }}
                  >
                    Mark guide complete (+10 XP)
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await api.study.deleteNotebook(nb.id);
                    await load();
                  }}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        </Plate>
        <Plate heading="New card">
          <label className="m-label" htmlFor="card-front">
            Front
          </label>
          <textarea
            id="card-front"
            className="m-input"
            rows={2}
            value={newCard.front}
            onChange={(event) => setNewCard({ ...newCard, front: event.target.value })}
          />
          <label className="m-label" htmlFor="card-back">
            Back
          </label>
          <textarea
            id="card-back"
            className="m-input"
            rows={2}
            value={newCard.back}
            onChange={(event) => setNewCard({ ...newCard, back: event.target.value })}
          />
          <label className="m-label" htmlFor="card-note">
            Source note (optional)
          </label>
          <select
            id="card-note"
            className="m-input"
            value={newCard.noteId}
            onChange={(event) => setNewCard({ ...newCard, noteId: event.target.value })}
          >
            <option value="">No source note</option>
            {notes.map((note) => (
              <option key={note.id} value={note.id}>
                {note.title}
              </option>
            ))}
          </select>
          <Button onClick={() => void addCard()}>Add card</Button>
        </Plate>
      </div>
      {progress && progress.byTopic.length > 0 && (
        <Plate heading="Progress by topic">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Notebook</th>
                  <th>Cards</th>
                  <th>Due</th>
                  <th>Reviews</th>
                  <th>Accuracy</th>
                </tr>
              </thead>
              <tbody>
                {progress.byTopic.map((topic: any) => (
                  <tr key={topic.notebookId}>
                    <td>{topic.title}</td>
                    <td>{topic.cards}</td>
                    <td>{topic.due}</td>
                    <td>{topic.reviews}</td>
                    <td>{Math.round(topic.accuracy * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Plate>
      )}
      <Plate heading={`Cards (${cards.length})`}>
        <div className="card-list">
          {cards.map((card) => (
            <article key={card.id} className="study-card">
              <div className="m-row">
                <Pill
                  tone={card.state === "draft" ? "red" : card.state === "active" ? "cyan" : "ink"}
                >
                  {card.state === "draft" ? "DRAFT" : card.state}
                </Pill>
                <span className="muted">
                  reps {card.fsrs.reps} · due {new Date(card.fsrs.due).toLocaleDateString()}
                </span>
                {card.sourceRef && <span className="muted">{card.sourceRef}</span>}
              </div>
              <strong>{card.front}</strong>
              <p>{card.back}</p>
              {card.state === "draft" && (
                <Button
                  onClick={async () => {
                    await api.study.updateCard(card.id, {
                      expectedRevision: card.revision,
                      state: "active",
                    });
                    await load();
                  }}
                >
                  Approve draft
                </Button>
              )}
            </article>
          ))}
        </div>
      </Plate>
    </div>
  );
}

export const PROJECT_STATUS_ORDER = STATUS_ORDER;
