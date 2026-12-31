import type { TemplateCreateInput, TemplateField } from "@mementos/contracts";

const f = (key: string, label: string, type: TemplateField["type"], extra: Partial<TemplateField> = {}): TemplateField => ({
  key,
  label,
  type,
  required: false,
  ...extra
});

const tpl = (t: TemplateCreateInput): TemplateCreateInput => t;

/** §6.3 builtin templates. Fields referenced as {{key}} in markdown are
 * substituted by validateTemplateValues; unreferenced fields are appended
 * as a "## Fields" summary block. */
export const BUILTIN_TEMPLATES: TemplateCreateInput[] = [
  // General
  tpl({
    slug: "blank", name: "Blank", category: "general", description: "Empty note",
    markdown: "", fields: [], defaultTags: [], actions: [], capabilities: []
  }),
  tpl({
    slug: "quick", name: "Quick note", category: "general", description: "Fast capture",
    markdown: "# {{title}}\n\n{{body}}\n",
    fields: [f("title", "Title", "text", { required: true }), f("body", "Body", "markdown", { required: true })],
    defaultTags: ["quick"], actions: [], capabilities: []
  }),
  tpl({
    slug: "daily-note", name: "Daily note", category: "general", description: "One note per day",
    markdown: "# {{date}}\n\n## Today's focus\n\n- \n\n## Notes\n\n## Done\n\n- [ ] \n",
    fields: [f("date", "Date", "date", { required: true })],
    defaultTags: ["daily"], actions: [], capabilities: []
  }),
  // Personal
  tpl({
    slug: "reminder", name: "Reminder", category: "personal", description: "Something to remember at a time",
    markdown: "# {{title}}\n\nWhen: {{when}}\n\n{{details}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("when", "When", "date", { required: true }),
      f("details", "Details", "markdown")
    ],
    defaultTags: ["reminder"], actions: [], capabilities: ["event"]
  }),
  tpl({
    slug: "shopping-list", name: "Shopping list", category: "personal", description: "Items to buy",
    markdown: "# Shopping list\n\n{{items}}\n",
    fields: [f("items", "Items", "markdown", { required: true })],
    defaultTags: ["shopping"], actions: [], capabilities: []
  }),
  tpl({
    slug: "daily-checklist", name: "Daily checklist", category: "personal", description: "Recurring daily checks",
    markdown: "# Daily checklist — {{date}}\n\n{{checks}}\n",
    fields: [f("date", "Date", "date", { required: true }), f("checks", "Checks", "markdown", { required: true })],
    defaultTags: ["checklist"], actions: [], capabilities: ["task"]
  }),
  // Projects
  tpl({
    slug: "idea", name: "Idea", category: "projects", description: "Raw idea worth keeping",
    markdown: "# {{title}}\n\n## Idea\n\n{{idea}}\n\n## Why it matters\n\n## Next step\n",
    fields: [f("title", "Title", "text", { required: true }), f("idea", "Idea", "markdown", { required: true }), f("source", "Source", "text")],
    defaultTags: ["idea"], actions: [], capabilities: []
  }),
  tpl({
    slug: "feature-request", name: "Feature request", category: "projects", description: "Proposed feature",
    markdown: "# {{title}}\n\n## Problem\n\n{{problem}}\n\n## Proposed solution\n\n{{solution}}\n\nPriority: {{priority}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("problem", "Problem", "markdown", { required: true }),
      f("solution", "Solution", "markdown", { required: true }),
      f("priority", "Priority", "select", { options: ["low", "medium", "high"], defaultValue: "medium" })
    ],
    defaultTags: ["feature-request"], actions: [], capabilities: ["ticket"]
  }),
  tpl({
    slug: "bug-report", name: "Bug report", category: "projects", description: "Reproducible defect report",
    markdown: "# {{summary}}\n\nSeverity: {{severity}}\n\n## Steps to reproduce\n\n{{steps}}\n\n## Expected\n\n{{expected}}\n\n## Actual\n\n{{actual}}\n",
    fields: [
      f("summary", "Summary", "text", { required: true }),
      f("steps", "Steps", "markdown", { required: true, help: "Numbered reproduction steps" }),
      f("expected", "Expected", "markdown", { required: true }),
      f("actual", "Actual", "markdown", { required: true }),
      f("severity", "Severity", "select", { required: true, options: ["low", "medium", "high", "critical"] }),
      f("environment", "Environment", "text"),
      f("version", "Version", "text")
    ],
    defaultTags: ["bug"], actions: [], capabilities: ["ticket"]
  }),
  tpl({
    slug: "task", name: "Task", category: "projects", description: "Unit of work",
    markdown: "# {{title}}\n\n- [ ] {{title}}\n\nDue: {{due}}\nPriority: {{priority}}\n\n## Notes\n\n{{notes}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("due", "Due", "date"),
      f("priority", "Priority", "select", { options: ["low", "medium", "high"], defaultValue: "medium" }),
      f("estimate", "Estimate (hours)", "number"),
      f("notes", "Notes", "markdown")
    ],
    defaultTags: ["task"], actions: [], capabilities: ["task"]
  }),
  // Technical
  tpl({
    slug: "adr", name: "ADR", category: "technical", description: "Architecture decision record",
    markdown: "# ADR: {{title}}\n\nStatus: {{status}}\n\n## Context\n\n{{context}}\n\n## Decision\n\n{{decision}}\n\n## Consequences\n\n{{consequences}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("status", "Status", "select", { required: true, options: ["proposed", "accepted", "rejected", "deprecated", "superseded"], defaultValue: "proposed" }),
      f("context", "Context", "markdown", { required: true }),
      f("decision", "Decision", "markdown", { required: true }),
      f("consequences", "Consequences", "markdown")
    ],
    defaultTags: ["adr"], actions: [], capabilities: []
  }),
  tpl({
    slug: "rfc", name: "RFC", category: "technical", description: "Request for comments",
    markdown: "# RFC: {{title}}\n\nAuthor: {{author}}\nStatus: {{status}}\n\n## Summary\n\n{{summary}}\n\n## Proposal\n\n{{proposal}}\n\n## Alternatives\n\n## Open questions\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("author", "Author", "text"),
      f("status", "Status", "select", { options: ["draft", "open", "accepted", "rejected"], defaultValue: "draft" }),
      f("summary", "Summary", "markdown", { required: true }),
      f("proposal", "Proposal", "markdown", { required: true })
    ],
    defaultTags: ["rfc"], actions: [], capabilities: []
  }),
  tpl({
    slug: "technical-reference", name: "Technical reference", category: "technical", description: "Reference for a technology or API",
    markdown: "# {{title}}\n\n## Overview\n\n{{overview}}\n\n## Usage\n\n{{usage}}\n\n## Caveats\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("overview", "Overview", "markdown", { required: true }),
      f("usage", "Usage", "markdown"),
      f("version", "Version", "text")
    ],
    defaultTags: ["reference"], actions: [], capabilities: []
  }),
  tpl({
    slug: "code-snippet", name: "Code snippet", category: "technical", description: "Reusable code fragment",
    markdown: "# {{title}}\n\nLanguage: {{language}}\n\n```{{language}}\n{{code}}\n```\n\n{{notes}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("language", "Language", "text", { required: true, defaultValue: "ts" }),
      f("code", "Code", "markdown", { required: true }),
      f("notes", "Notes", "markdown")
    ],
    defaultTags: ["code"], actions: [], capabilities: []
  }),
  // Research
  tpl({
    slug: "research-note", name: "Research note", category: "research", description: "Findings on a question",
    markdown: "# {{question}}\n\n## Question\n\n{{question}}\n\n## Findings\n\n{{findings}}\n\n## Sources\n",
    fields: [
      f("question", "Question", "text", { required: true }),
      f("findings", "Findings", "markdown", { required: true }),
      f("confidence", "Confidence", "select", { options: ["low", "medium", "high"] })
    ],
    defaultTags: ["research"], actions: [], capabilities: []
  }),
  tpl({
    slug: "experiment", name: "Experiment", category: "research", description: "Experiment log",
    markdown: "# Experiment: {{title}}\n\n## Hypothesis\n\n{{hypothesis}}\n\n## Method\n\n{{method}}\n\n## Results\n\n{{results}}\n\n## Conclusion\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("hypothesis", "Hypothesis", "markdown", { required: true }),
      f("method", "Method", "markdown", { required: true }),
      f("results", "Results", "markdown"),
      f("success", "Succeeded", "boolean")
    ],
    defaultTags: ["experiment"], actions: [], capabilities: []
  }),
  tpl({
    slug: "source-note", name: "Source note", category: "research", description: "Notes on a source",
    markdown: "# {{title}}\n\nSource: {{url}}\nAuthor: {{author}}\n\n## Summary\n\n{{summary}}\n\n## Quotes\n\n## My take\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("url", "URL", "text"),
      f("author", "Author", "text"),
      f("summary", "Summary", "markdown", { required: true }),
      f("rating", "Rating (1-5)", "number")
    ],
    defaultTags: ["source"], actions: [], capabilities: []
  }),
  // Study
  tpl({
    slug: "cornell-note", name: "Cornell note", category: "study", description: "Cornell-method study note",
    markdown: "# {{title}}\n\n| Cue | Notes |\n|---|---|\n| {{cues}} | {{notes}} |\n\n## Summary\n\n{{summary}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("cues", "Cues", "markdown", { required: true }),
      f("notes", "Notes", "markdown", { required: true }),
      f("summary", "Summary", "markdown")
    ],
    defaultTags: ["cornell"], actions: [], capabilities: []
  }),
  tpl({
    slug: "concept", name: "Concept", category: "study", description: "Single concept explained",
    markdown: "# {{title}}\n\n## Definition\n\n{{definition}}\n\n## Example\n\n{{example}}\n\nRelated: [[{{related}}]]\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("definition", "Definition", "markdown", { required: true }),
      f("example", "Example", "markdown"),
      f("related", "Related note", "text")
    ],
    defaultTags: ["concept"], actions: [], capabilities: []
  }),
  tpl({
    slug: "lecture", name: "Lecture", category: "study", description: "Lecture notes",
    markdown: "# {{title}}\n\nDate: {{date}}\n\n## Main points\n\n{{main_points}}\n\n## Questions\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("date", "Date", "date"),
      f("main_points", "Main points", "markdown", { required: true }),
      f("subject", "Subject", "text")
    ],
    defaultTags: ["lecture"], actions: [], capabilities: []
  }),
  tpl({
    slug: "worked-example", name: "Worked example", category: "study", description: "Step-by-step solved example",
    markdown: "# {{title}}\n\n## Problem\n\n{{problem}}\n\n## Solution\n\n{{solution}}\n\n## Check\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("problem", "Problem", "markdown", { required: true }),
      f("solution", "Solution", "markdown", { required: true }),
      f("difficulty", "Difficulty", "select", { options: ["easy", "medium", "hard"] })
    ],
    defaultTags: ["worked-example"], actions: [], capabilities: []
  }),
  // Meetings
  tpl({
    slug: "agenda", name: "Agenda", category: "meetings", description: "Meeting agenda",
    markdown: "# Agenda — {{title}}\n\nDate: {{date}}\n\n## Topics\n\n{{topics}}\n\n## Decisions needed\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("date", "Date", "date"),
      f("topics", "Topics", "markdown", { required: true }),
      f("attendees", "Attendees", "text")
    ],
    defaultTags: ["agenda"], actions: [], capabilities: []
  }),
  tpl({
    slug: "meeting-notes", name: "Meeting notes", category: "meetings", description: "Notes and action items from a meeting",
    markdown: "# {{title}}\n\nDate: {{date}}\nAttendees: {{attendees}}\n\n## Discussion\n\n{{discussion}}\n\n## Action items\n\n- [ ] \n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("date", "Date", "date"),
      f("attendees", "Attendees", "text"),
      f("discussion", "Discussion", "markdown", { required: true })
    ],
    defaultTags: ["meeting"], actions: [], capabilities: ["task"]
  }),
  tpl({
    slug: "decisions", name: "Decisions", category: "meetings", description: "Decision log for a meeting or project",
    markdown: "# Decisions — {{title}}\n\n{{decisions}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("decisions", "Decisions", "markdown", { required: true }),
      f("date", "Date", "date")
    ],
    defaultTags: ["decisions"], actions: [], capabilities: []
  }),
  // Documentation
  tpl({
    slug: "tutorial", name: "Tutorial", category: "documentation", description: "Step-by-step tutorial",
    markdown: "# {{title}}\n\n{{intro}}\n\n## Steps\n\n{{steps}}\n\n## Next\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("intro", "Intro", "markdown", { required: true }),
      f("steps", "Steps", "markdown", { required: true }),
      f("level", "Level", "select", { options: ["beginner", "intermediate", "advanced"], defaultValue: "beginner" })
    ],
    defaultTags: ["tutorial"], actions: [], capabilities: []
  }),
  tpl({
    slug: "how-to", name: "How-to", category: "documentation", description: "Task-oriented how-to guide",
    markdown: "# How to {{task}}\n\n{{overview}}\n\n## Steps\n\n{{steps}}\n",
    fields: [
      f("task", "Task", "text", { required: true }),
      f("overview", "Overview", "markdown"),
      f("steps", "Steps", "markdown", { required: true })
    ],
    defaultTags: ["how-to"], actions: [], capabilities: []
  }),
  tpl({
    slug: "explanation", name: "Explanation", category: "documentation", description: "Conceptual explanation",
    markdown: "# {{title}}\n\n{{explanation}}\n\n## Background\n\n## Trade-offs\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("explanation", "Explanation", "markdown", { required: true }),
      f("audience", "Audience", "text")
    ],
    defaultTags: ["explanation"], actions: [], capabilities: []
  }),
  tpl({
    slug: "reference", name: "Reference", category: "documentation", description: "Reference documentation",
    markdown: "# {{title}}\n\n{{body}}\n",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("body", "Body", "markdown", { required: true }),
      f("version", "Version", "text")
    ],
    defaultTags: ["reference"], actions: [], capabilities: []
  })
];
