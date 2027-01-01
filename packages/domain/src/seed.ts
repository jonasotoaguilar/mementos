import type { Domain } from "./index.js";

export interface SeedResult {
  seeded: boolean;
  projectId?: string;
  noteIds?: string[];
}

/**
 * Idempotent demo workspace for local/manual testing. If a DEMO project
 * already exists nothing is created. Nothing is completed, so XP starts at 0.
 */
export function seedDemoData(domain: Domain): SeedResult {
  const existing = domain.projects.listProjects({ limit: 200 }).items.find((p) => p.key === "DEMO");
  if (existing) return { seeded: false };

  const project = domain.projects.createProject({
    name: "Mementos Demo",
    key: "DEMO",
    description: "Demo workspace for local testing",
  });

  const welcome = domain.notes.create({
    title: "Welcome to Mementos",
    projectId: project.id,
    markdown: [
      "# Welcome to Mementos",
      "",
      "This is a demo workspace seeded for local testing. Explore notes, tickets, study cards, tasks and the calendar — everything here is safe to edit or delete.",
      "",
      "Start with the [[Cornell study guide]] or try runnable code in [[Interactive cells demo]].",
      "",
      "- Capture quick thoughts from Inbox",
      "- Promote a note to a ticket in the DEMO project",
      "- Review flashcards in the Algorithms notebook",
    ].join("\n"),
  });

  const cells = domain.notes.create({
    title: "Interactive cells demo",
    projectId: project.id,
    markdown: [
      "# Interactive cells demo",
      "",
      "Each fenced block below is runnable in the editor.",
      "",
      "```js",
      "console.log(6 * 7);",
      "```",
      "",
      "```html",
      "<button onclick=\"this.textContent = 'Clicked!'\">Click me</button>",
      "```",
      "",
      "```sql",
      "CREATE TABLE notes (id INTEGER PRIMARY KEY, title TEXT);",
      "INSERT INTO notes (title) VALUES ('demo');",
      "SELECT * FROM notes;",
      "```",
      "",
      "```python",
      "print(sum(range(10)))",
      "```",
    ].join("\n"),
  });

  const cornell = domain.notes.create({
    title: "Cornell study guide",
    projectId: project.id,
    markdown: [
      "# Cornell study guide",
      "",
      "## Cue",
      "",
      "- What does FSRS schedule?",
      "- Why use cues separate from notes?",
      "",
      "## Notes",
      "",
      "- FSRS schedules reviews using estimated stability and difficulty (answers: spaced repetition).",
      "- Separating cues from notes makes recall practice possible (answers: active recall).",
      "",
      "## Summary",
      "",
      "Cornell layout turns notes into prompts for active recall, and spaced repetition schedules the practice.",
    ].join("\n"),
  });

  const meeting = domain.notes.create({
    title: "Meeting notes — Weekly sync",
    projectId: project.id,
    markdown: [
      "# Meeting notes — Weekly sync",
      "",
      "## Agenda",
      "",
      "- Review last week's tickets",
      "- Plan the demo workspace",
      "- Decide release timing",
      "",
      "## Decisions",
      "",
      "- Ship the demo seed for local testing",
      "- Keep dev auth opt-in and disabled in production",
      "",
      "## Follow-ups",
      "",
      "- [ ] Review today's agenda",
      "- [ ] Water the plants",
      "- [ ] Send the meeting summary",
    ].join("\n"),
  });

  const inbox = domain.notes.capture("Quick idea: try FSRS tuning next week");

  const seedTicket = (
    title: string,
    update: Parameters<Domain["projects"]["updateTicket"]>[1] extends infer U
      ? Omit<U, "expectedRevision">
      : never,
  ) => {
    const ticket = domain.projects.createTicket({ projectId: project.id, title, kind: "task" });
    return domain.projects.updateTicket(ticket.id, {
      ...update,
      expectedRevision: ticket.revision,
    });
  };

  seedTicket("Design review pass", {
    status: "in_progress",
    priority: "L",
    labels: ["demo", "design"],
  });
  seedTicket("Blocked on API credentials", {
    status: "ready",
    blocked: true,
    blockedReason: "Waiting on design review",
    labels: ["demo"],
  });
  seedTicket("Write onboarding guide", { status: "backlog", priority: "M" });
  seedTicket("Tighten keyboard shortcuts", {
    status: "review",
    labels: ["demo", "a11y"],
  });

  const notebook = domain.study.createNotebook({ title: "Algorithms", kind: "book" });
  const now = domain.ctx.now();
  domain.study.createCard({
    notebookId: notebook.id,
    front: "What is the average time complexity of binary search?",
    back: "O(log n)",
    state: "active",
    source: "manual",
  });
  domain.study.createCard({
    notebookId: notebook.id,
    front: "What does Big-O describe?",
    back: "Upper bound on growth rate of an algorithm's running time",
    state: "active",
    source: "manual",
  });
  domain.study.createCard({
    notebookId: notebook.id,
    front: "Draft: explain Dijkstra's algorithm",
    back: "Shortest paths with non-negative weights",
    source: "agent",
  });

  const today = now.toISOString().slice(0, 10);
  domain.planning.createTask({ title: "Review today's agenda", dueDate: today });
  domain.planning.createTask({
    title: "Water the plants",
    dueDate: today,
    reminderAt: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
    syncToCalendar: true,
  });

  domain.planning.createEvent({
    title: "Team sync",
    description: "",
    start: `${today}T10:00:00.000Z`,
    end: `${today}T11:00:00.000Z`,
    allDay: false,
    noteId: meeting.id,
  });

  return {
    seeded: true,
    projectId: project.id,
    noteIds: [welcome.id, cells.id, cornell.id, meeting.id, inbox.id],
  };
}
