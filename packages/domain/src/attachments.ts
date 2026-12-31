import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join, basename } from "node:path";
import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { Attachment } from "@mementos/contracts";
import type { NotesService } from "./notes.js";

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

const MIME_BY_EXTENSION: Record<string, string> = {
  ".md": "text/markdown",
  ".markdown": "text/markdown",
  ".txt": "text/plain",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".json": "application/json",
  ".csv": "text/csv",
};

const TEXT_MIMES = new Set(["text/markdown", "text/plain", "application/json", "text/csv"]);

function rowToAttachment(row: Row): Attachment {
  return {
    id: row.id as string,
    noteId: (row.note_id as string | null) ?? null,
    filename: row.filename as string,
    mime: row.mime as string,
    size: row.size as number,
    sha256: row.sha256 as string,
    textExtracted: Boolean(row.text_extracted),
    createdAt: row.created_at as string,
  };
}

function sanitizeFilename(filename: string): string {
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    throw validation("Invalid filename", { filename: ["Path traversal is not allowed"] });
  }
  const cleaned = Array.from(basename(filename.replace(/\\/g, "/")))
    .filter((ch) => ch.charCodeAt(0) >= 32)
    .join("")
    .trim();
  if (cleaned.length === 0 || cleaned === "." || cleaned === "..") {
    throw validation("Invalid filename", { filename: ["Filename is empty or unsafe"] });
  }
  if (
    cleaned.includes("/") ||
    cleaned.includes("\\") ||
    cleaned.includes("\0") ||
    cleaned.includes("..")
  ) {
    throw validation("Invalid filename", { filename: ["Path traversal is not allowed"] });
  }
  return cleaned.slice(0, 200);
}

function extensionOf(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index >= 0 ? filename.slice(index).toLowerCase() : "";
}

export class AttachmentsService {
  constructor(
    private readonly ctx: Ctx,
    private readonly notes: NotesService,
  ) {}

  private uploadsPath(): string {
    const dir = this.ctx.uploadsDir;
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  async attach(
    noteId: string,
    input: { filename: string; mime?: string; data: Uint8Array },
  ): Promise<Attachment> {
    const note = this.notes.get(noteId);
    const filename = sanitizeFilename(input.filename);
    const ext = extensionOf(filename);
    const expectedMime = MIME_BY_EXTENSION[ext];
    if (!expectedMime) {
      throw new DomainError(
        "unsupported_media_type",
        `File type '${ext || "(none)"}' is not allowed`,
        {
          fields: {
            filename: [`Allowed extensions: ${Object.keys(MIME_BY_EXTENSION).join(", ")}`],
          },
        },
      );
    }
    if (input.data.byteLength === 0)
      throw validation("Uploaded file is empty", { file: ["Empty file"] });
    if (input.data.byteLength > MAX_ATTACHMENT_BYTES) {
      throw new DomainError(
        "too_large",
        `Attachment exceeds the ${MAX_ATTACHMENT_BYTES} byte limit`,
      );
    }
    const mime = expectedMime;
    const sha256 = createHash("sha256").update(input.data).digest("hex");
    const id = this.ctx.id();
    const dir = join(this.uploadsPath(), sha256.slice(0, 2));
    mkdirSync(dir, { recursive: true });
    const storagePath = join(dir, `${id}${ext}`);
    writeFileSync(storagePath, input.data);

    let extracted = false;
    let text = "";
    let pages: { page: number; text: string }[] = [];
    try {
      const extractedResult = await this.extractText(input.data, mime);
      text = extractedResult.text;
      pages = extractedResult.pages;
      extracted = text.length > 0;
    } catch {
      extracted = false;
    }

    return tx(this.ctx.db, () => {
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          "INSERT INTO attachments (id, note_id, filename, mime, size, sha256, storage_path, text_extracted, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          id,
          note.id,
          filename,
          mime,
          input.data.byteLength,
          sha256,
          storagePath,
          extracted ? 1 : 0,
          now,
        );
      if (extracted) {
        this.ctx.db
          .prepare(
            "INSERT OR REPLACE INTO attachment_texts (attachment_id, text, pages) VALUES (?, ?, ?)",
          )
          .run(id, text, JSON.stringify(pages));
      }
      const attachment: Attachment = {
        id,
        noteId: note.id,
        filename,
        mime,
        size: input.data.byteLength,
        sha256,
        textExtracted: extracted,
        createdAt: now,
      };
      this.notes.reindex(note.id);
      return attachment;
    });
  }

  private async extractText(
    data: Uint8Array,
    mime: string,
  ): Promise<{ text: string; pages: { page: number; text: string }[] }> {
    if (TEXT_MIMES.has(mime)) {
      return { text: Buffer.from(data).toString("utf8"), pages: [] };
    }
    if (mime === "application/pdf") {
      const pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as {
        getDocument: (options: Record<string, unknown>) => {
          promise: Promise<{
            numPages: number;
            getPage: (
              n: number,
            ) => Promise<{ getTextContent: () => Promise<{ items: { str?: string }[] }> }>;
          }>;
        };
      };
      const doc = await pdfjs.getDocument({
        data: new Uint8Array(data),
        useSystemFonts: false,
        disableFontFace: true,
        isEvalSupported: false,
      }).promise;
      const pages: { page: number; text: string }[] = [];
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
        const page = await doc.getPage(pageNumber);
        const content = await page.getTextContent();
        const text = content.items.map((item) => item.str ?? "").join(" ");
        pages.push({ page: pageNumber, text });
      }
      return { text: pages.map((p) => p.text).join("\n"), pages };
    }
    return { text: "", pages: [] };
  }

  getRow(id: string): Row {
    const row = this.ctx.db.prepare("SELECT * FROM attachments WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Attachment", id);
    return row;
  }

  get(id: string): Attachment {
    return rowToAttachment(this.getRow(id));
  }

  listForNote(noteId: string): Attachment[] {
    const rows = this.ctx.db
      .prepare("SELECT * FROM attachments WHERE note_id = ? ORDER BY created_at ASC")
      .all(noteId) as Row[];
    return rows.map(rowToAttachment);
  }

  readFile(id: string): { attachment: Attachment; data: Buffer } {
    const row = this.getRow(id);
    const path = row.storage_path as string;
    if (!existsSync(path)) throw notFound("Attachment file", id);
    return { attachment: rowToAttachment(row), data: readFileSync(path) };
  }

  text(id: string): {
    attachmentId: string;
    text: string;
    pages: { page: number; text: string }[];
  } {
    this.getRow(id);
    const row = this.ctx.db
      .prepare("SELECT text, pages FROM attachment_texts WHERE attachment_id = ?")
      .get(id) as Row | undefined;
    return {
      attachmentId: id,
      text: (row?.text as string) ?? "",
      pages: row ? (JSON.parse(row.pages as string) as { page: number; text: string }[]) : [],
    };
  }

  delete(id: string): { ok: true } {
    return tx(this.ctx.db, () => {
      const row = this.getRow(id);
      const noteId = row.note_id as string | null;
      this.ctx.db.prepare("DELETE FROM attachments WHERE id = ?").run(id);
      const path = row.storage_path as string;
      if (path && existsSync(path)) unlinkSync(path);
      if (noteId) {
        const noteRow = this.ctx.db.prepare("SELECT * FROM notes WHERE id = ?").get(noteId) as
          | Row
          | undefined;
        if (noteRow) {
          // Re-index note so removed attachment text leaves the search index.
          this.notes.reindex(noteId);
        }
      }
      return { ok: true as const };
    });
  }
}
