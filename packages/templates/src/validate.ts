import {
  templateCreateInputSchema,
  templateCategorySchema,
  type Template,
  type TemplateCreateInput,
  type TemplateField,
} from "@mementos/contracts";

export type TemplateLike = TemplateCreateInput | Template;
export type TemplateValues = Record<string, string | number | boolean>;

export interface ValidateTemplateValuesResult {
  ok: boolean;
  errors: Record<string, string[]>;
  normalized: Record<string, string | number | boolean>;
  markdown: string;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

function isValidDateValue(v: string): boolean {
  const m = DATE_RE.exec(v);
  if (!m) return false;
  const [, y, mo, d] = m as unknown as [string, string, string, string];
  const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(mo) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

type Coerced = { value: string | number | boolean } | { error: string };

function coerceField(field: TemplateField, raw: unknown): Coerced {
  const label = field.label;
  switch (field.type) {
    case "text":
    case "markdown":
      return typeof raw === "string" ? { value: raw } : { error: `${label} must be text` };
    case "number": {
      if (typeof raw === "number" && Number.isFinite(raw)) return { value: raw };
      if (typeof raw === "string" && raw.trim() !== "" && Number.isFinite(Number(raw)))
        return { value: Number(raw) };
      return { error: `${label} must be a number` };
    }
    case "boolean": {
      if (typeof raw === "boolean") return { value: raw };
      if (raw === "true") return { value: true };
      if (raw === "false") return { value: false };
      return { error: `${label} must be true or false (boolean)` };
    }
    case "date":
      return typeof raw === "string" && isValidDateValue(raw)
        ? { value: raw }
        : { error: `${label} must be a valid date (YYYY-MM-DD)` };
    case "select": {
      if (typeof raw !== "string")
        return { error: `${label} must be one of the available options` };
      if (field.options && field.options.length > 0 && !field.options.includes(raw))
        return { error: `${label} must be one of: ${field.options.join(", ")}` };
      return { value: raw };
    }
  }
}

export function validateTemplateValues(
  template: TemplateLike,
  values: TemplateValues,
): ValidateTemplateValuesResult {
  const errors: Record<string, string[]> = {};
  const normalized: Record<string, string | number | boolean> = {};
  const fields = template.fields ?? [];
  const addError = (key: string, msg: string) => {
    (errors[key] ??= []).push(msg);
  };

  for (const field of fields) {
    const has =
      Object.prototype.hasOwnProperty.call(values, field.key) && values[field.key] !== undefined;
    const raw: unknown = has ? values[field.key] : field.defaultValue;
    const present = raw !== undefined;
    const emptyString = typeof raw === "string" && raw.trim() === "";
    if (!present || emptyString) {
      if (field.required) addError(field.key, `${field.label} is required`);
      continue;
    }
    const r = coerceField(field, raw);
    if ("error" in r) addError(field.key, r.error);
    else normalized[field.key] = r.value;
  }

  // Pass through extra primitive values untouched by any field definition.
  const fieldKeys = new Set(fields.map((fld) => fld.key));
  for (const [k, v] of Object.entries(values)) {
    if (
      !fieldKeys.has(k) &&
      (typeof v === "string" || typeof v === "number" || typeof v === "boolean")
    ) {
      normalized[k] = v;
    }
  }

  let markdown = template.markdown ?? "";
  markdown = markdown.replace(/\{\{([a-zA-Z0-9_-]+)\}\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(normalized, key) ? String(normalized[key]) : whole,
  );

  const unreferenced = fields.filter(
    (fld) =>
      Object.prototype.hasOwnProperty.call(normalized, fld.key) &&
      !(template.markdown ?? "").includes(`{{${fld.key}}}`),
  );
  if (unreferenced.length > 0) {
    const lines = unreferenced.map((fld) => `- ${fld.label}: ${String(normalized[fld.key])}`);
    markdown = `${markdown.trimEnd()}${markdown.trimEnd() ? "\n\n" : ""}## Fields\n\n${lines.join("\n")}${markdown.endsWith("\n") ? "\n" : ""}`;
  }

  return { ok: Object.keys(errors).length === 0, errors, normalized, markdown };
}

/** Alias: a note is created from a template by validating its field values. */
export const validateNoteAgainstTemplate = validateTemplateValues;

/* ------------------------------------------------------- definition check */

export interface ValidateTemplateDefinitionResult {
  ok: boolean;
  errors: Record<string, string[]>;
  template?: TemplateCreateInput;
}

const FIELD_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

export function validateTemplateDefinition(input: unknown): ValidateTemplateDefinitionResult {
  const errors: Record<string, string[]> = {};
  const add = (key: string, msg: string) => {
    (errors[key] ??= []).push(msg);
  };
  const parsed = templateCreateInputSchema.safeParse(input);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path.length > 0 ? String(issue.path[0]) : "template";
      add(key, issue.message);
    }
    return { ok: false, errors };
  }
  const template = parsed.data;
  if (!templateCategorySchema.safeParse(template.category).success)
    add("category", `Category must be one of: ${templateCategorySchema.options.join(", ")}`);
  if (!template.name?.trim()) add("name", "Name is required");
  if (!template.slug?.trim()) add("slug", "Slug is required");

  const seen = new Set<string>();
  for (const field of template.fields) {
    if (!FIELD_KEY_RE.test(field.key))
      add(
        "fields",
        `Field key "${field.key}" must start with a letter and contain only letters, digits, "-" and "_"`,
      );
    if (seen.has(field.key)) add("fields", `Duplicate field key "${field.key}"`);
    seen.add(field.key);
    if (field.type === "select" && (!field.options || field.options.length === 0))
      add("fields", `Select field "${field.key}" (${field.label}) requires options`);
    if (field.defaultValue !== undefined) {
      if (field.type === "number" && typeof field.defaultValue !== "number")
        add("fields", `Field "${field.key}" defaultValue must be a number`);
      if (
        (field.type === "text" || field.type === "markdown" || field.type === "date") &&
        typeof field.defaultValue !== "string"
      )
        add("fields", `Field "${field.key}" defaultValue must be text`);
      if (field.type === "boolean" && typeof field.defaultValue !== "boolean")
        add("fields", `Field "${field.key}" defaultValue must be a boolean`);
      if (
        field.type === "select" &&
        field.options &&
        field.options.length > 0 &&
        !field.options.includes(String(field.defaultValue))
      )
        add("fields", `Field "${field.key}" defaultValue must be one of its options`);
      if (
        field.type === "date" &&
        typeof field.defaultValue === "string" &&
        !isValidDateValue(field.defaultValue)
      )
        add("fields", `Field "${field.key}" defaultValue must be a valid date (YYYY-MM-DD)`);
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, errors, template };
}

/* ------------------------------------------------------------ import/export */

export function exportTemplate(template: TemplateLike): string {
  return JSON.stringify(template, null, 2);
}

export interface ImportTemplatesResult {
  ok: boolean;
  templates: TemplateCreateInput[];
  errors: string[];
}

export function importTemplates(json: string): ImportTemplatesResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (e) {
    return {
      ok: false,
      templates: [],
      errors: [`Invalid JSON: ${e instanceof Error ? e.message : String(e)}`],
    };
  }
  const list = Array.isArray(data) ? data : [data];
  const templates: TemplateCreateInput[] = [];
  const errors: string[] = [];
  const slugs = new Set<string>();
  list.forEach((item, i) => {
    const res = validateTemplateDefinition(item);
    if (!res.ok || !res.template) {
      for (const [k, msgs] of Object.entries(res.errors))
        for (const m of msgs) errors.push(`templates[${i}].${k}: ${m}`);
      return;
    }
    if (slugs.has(res.template.slug)) {
      errors.push(`templates[${i}].slug: Duplicate slug "${res.template.slug}"`);
      return;
    }
    slugs.add(res.template.slug);
    templates.push(res.template);
  });
  return { ok: errors.length === 0, templates, errors };
}
