import { useEffect, useState } from "react";
import { Button, InputField, SelectField, Sheet, TextAreaField } from "@mementos/ui";
import { api } from "../api.js";
import { errorText } from "../util.js";
import type { NewAction } from "../new-menu-types.js";

export const NEW_ACTIONS: { id: NewAction; label: string }[] = [
  { id: "quick", label: "Quick note" },
  { id: "note", label: "Note" },
  { id: "checklist", label: "Checklist" },
  { id: "task", label: "Task" },
  { id: "reminder", label: "Reminder" },
  { id: "study", label: "Study card" },
];

interface SharedFields {
  projectId: string;
  notebookId: string;
  tags: string;
}

function TaggedFields({
  value,
  onChange,
  projects,
  notebooks,
}: {
  value: SharedFields;
  onChange: (next: SharedFields) => void;
  projects: any[];
  notebooks: any[];
}) {
  return (
    <>
      <SelectField
        label="Related project"
        value={value.projectId}
        onChange={(event) => onChange({ ...value, projectId: event.target.value })}
      >
        <option value="">None</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.key} · {project.name}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Notebook / deck"
        value={value.notebookId}
        onChange={(event) => onChange({ ...value, notebookId: event.target.value })}
      >
        <option value="">None</option>
        {notebooks.map((notebook) => (
          <option key={notebook.id} value={notebook.id}>
            {notebook.title}
          </option>
        ))}
      </SelectField>
      <InputField
        label="Tags"
        value={value.tags}
        onChange={(event) => onChange({ ...value, tags: event.target.value })}
        hint="Comma separated; nothing is orphaned"
      />
    </>
  );
}

export interface NewMenuProps {
  action: NewAction | null;
  onClose: () => void;
  onCreated?: (result: { type: string; id?: string }) => void;
}

/**
 * UX-NAV-04: web top-bar New and mobile Notes FAB share these six actions in the same order.
 * Quick note is the titleless capture sheet; the other types open a typed form with shared
 * Related Project / Notebook / Tags fields, plus a Sync to Calendar toggle and calendar preview
 * for Task and Reminder, and a DRAFT study card (front/back).
 */
export function NewMenuSheet({ action, onClose, onCreated }: NewMenuProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [shared, setShared] = useState<SharedFields>({ projectId: "", notebookId: "", tags: "" });
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [reminderAt, setReminderAt] = useState("");
  const [syncToCalendar, setSyncToCalendar] = useState(true);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!action) return;
    setError("");
    setText("");
    setTitle("");
    setFront("");
    setBack("");
    setDueDate(
      action === "task" || action === "reminder" ? new Date().toISOString().slice(0, 10) : "",
    );
    setDueTime("");
    setReminderAt("");
    setSyncToCalendar(true);
    Promise.all([api.projects.list({ limit: 50 }), api.study.notebooks()])
      .then(([p, n]: any[]) => {
        setProjects(p.items);
        const flat: any[] = [];
        const walk = (nodes: any[]) => {
          for (const node of nodes) {
            flat.push(node);
            walk(node.children ?? []);
          }
        };
        walk(n);
        setNotebooks(flat);
      })
      .catch(() => {});
  }, [action]);

  if (!action) return null;
  const tags = shared.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  const labels: Record<NewAction, string> = {
    quick: "Quick note",
    note: "Note",
    checklist: "Checklist",
    task: "Task",
    reminder: "Reminder",
    study: "Study card",
  };

  async function submit() {
    setSaving(true);
    setError("");
    try {
      if (action === "quick") {
        if (!text.trim()) throw new Error("Write something to capture");
        const note: any = await api.notes.capture({
          markdown: text,
          projectId: shared.projectId || null,
          tags,
        });
        onCreated?.({ type: "note", id: note.id });
      } else if (action === "note" || action === "checklist") {
        const markdown =
          action === "checklist"
            ? `# ${title || "Checklist"}\n\n- [ ] First item\n- [ ] Second item\n`
            : `# ${title || "Note"}\n\n`;
        const note: any = await api.notes.create({
          title: title || undefined,
          markdown,
          projectId: shared.projectId || null,
          tags,
          capabilities: [],
        });
        onCreated?.({ type: "note", id: note.id });
      } else if (action === "task" || action === "reminder") {
        if (!title.trim()) throw new Error("A title is required");
        const task: any = await api.planning.createTask({
          title: title.trim(),
          projectId: shared.projectId || null,
          tags,
          dueDate: dueDate || null,
          dueTime: dueTime || null,
          reminderAt:
            action === "reminder"
              ? reminderAt
                ? new Date(reminderAt).toISOString()
                : dueDate
                  ? new Date(`${dueDate}T${dueTime || "09:00"}:00`).toISOString()
                  : null
              : null,
          syncToCalendar,
        });
        onCreated?.({ type: "task", id: task.id });
      } else if (action === "study") {
        if (!front.trim() || !back.trim()) throw new Error("Front and back are required");
        const card: any = await api.study.createCard({
          front: front.trim(),
          back: back.trim(),
          notebookId: shared.notebookId || null,
          source: "manual",
          state: "draft",
        });
        onCreated?.({ type: "card", id: card.id });
      }
      onClose();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setSaving(false);
    }
  }

  const calendarPreview = dueDate
    ? `${dueDate}${dueTime ? ` at ${dueTime}` : " (all day)"}`
    : reminderAt
      ? new Date(reminderAt).toLocaleString()
      : "No date yet — add a date to preview the calendar event";

  return (
    <Sheet
      open={action !== null}
      title={labels[action]}
      onClose={onClose}
      variant={action === "quick" ? "sheet" : "dialog"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      {action === "quick" && (
        <TextAreaField
          label="Capture"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Write anything…"
          autoFocus
        />
      )}
      {(action === "note" || action === "checklist") && (
        <InputField
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      )}
      {(action === "task" || action === "reminder") && (
        <>
          <InputField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="m-row">
            <InputField
              label="Date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
            <InputField
              label="Time"
              type="time"
              value={dueTime}
              onChange={(event) => setDueTime(event.target.value)}
            />
          </div>
          {action === "reminder" && (
            <InputField
              label="Remind at"
              type="datetime-local"
              value={reminderAt}
              onChange={(event) => setReminderAt(event.target.value)}
            />
          )}
          <label className="m-label" htmlFor="new-sync-cal">
            <input
              id="new-sync-cal"
              type="checkbox"
              checked={syncToCalendar}
              onChange={(event) => setSyncToCalendar(event.target.checked)}
            />{" "}
            Sync to Calendar
          </label>
          <p className="section-hint" role="status">
            Calendar preview: {calendarPreview}
          </p>
        </>
      )}
      {action === "study" && (
        <>
          <TextAreaField
            label="Front"
            value={front}
            onChange={(event) => setFront(event.target.value)}
          />
          <TextAreaField
            label="Back"
            value={back}
            onChange={(event) => setBack(event.target.value)}
          />
          <p className="section-hint">New cards start as DRAFT until reviewed and approved.</p>
        </>
      )}
      <TaggedFields value={shared} onChange={setShared} projects={projects} notebooks={notebooks} />
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </Sheet>
  );
}
