import { openDatabase, type Db } from "./db.js";
import { createCtx, type Ctx, type DomainOptions } from "./context.js";
import { NotesService, CollectionsService, TagsService } from "./notes.js";
import { SearchService } from "./search.js";
import { TemplatesService } from "./templates.js";
import { AttachmentsService } from "./attachments.js";
import { AuthService } from "./auth.js";
import { ProjectsService } from "./projects.js";
import { ProgressionService } from "./progression.js";
import { StudyService } from "./study.js";
import { PlanningService } from "./planning.js";
import { IntegrationsService } from "./integrations.js";
import { BackupService } from "./backup.js";

export interface CreateDomainOptions extends Omit<DomainOptions, "db"> {
  db?: Db;
  dbPath?: string;
}

export interface Domain {
  ctx: Ctx;
  db: Db;
  notes: NotesService;
  collections: CollectionsService;
  tags: TagsService;
  search: SearchService;
  templates: TemplatesService;
  attachments: AttachmentsService;
  auth: AuthService;
  projects: ProjectsService;
  progression: ProgressionService;
  study: StudyService;
  planning: PlanningService;
  integrations: IntegrationsService;
  backup: BackupService;
}

export function createDomain(options: CreateDomainOptions): Domain {
  const db = options.db ?? openDatabase({ path: options.dbPath ?? ":memory:" });
  const ctx = createCtx({ ...options, db });
  const progression = new ProgressionService(ctx);
  const notes = new NotesService(ctx);
  const collections = new CollectionsService(ctx);
  const tags = new TagsService(ctx);
  const search = new SearchService(ctx);
  const templates = new TemplatesService(ctx, notes);
  const attachments = new AttachmentsService(ctx, notes);
  const auth = new AuthService(ctx);
  const projects = new ProjectsService(ctx, notes, {
    onTicketDone: (ticket) => {
      progression.awardTicketDone(ticket.id, ticket.effort);
    },
  });
  const study = new StudyService(ctx, notes, progression);
  const planning = new PlanningService(ctx, notes, progression);
  const integrations = new IntegrationsService(ctx, projects, notes, planning);
  const backup = new BackupService(ctx, search);
  return {
    ctx,
    db,
    notes,
    collections,
    tags,
    search,
    templates,
    attachments,
    auth,
    projects,
    progression,
    study,
    planning,
    integrations,
    backup,
  };
}

export { DomainError, statusFor, notFound, validation } from "./errors.js";
export { openDatabase, migrate, migrateDown, schemaVersion, latestVersion, tx } from "./db.js";
export { buildFtsQuery, splitSections, sectionText } from "./search.js";
export { parseIssueTemplates, scanPublicationContent } from "./integrations.js";
export { verifyBackupFile, restoreBackup } from "./backup.js";
export { DEV_USER, DEV_AGENT_TOKEN } from "./auth.js";
export { seedDemoData, type SeedResult } from "./seed.js";
export { createGoogleAuthUrl, createPkcePair, exchangeGoogleCode, pkceChallenge } from "./oauth.js";
export type { Ctx, DomainOptions, DomainConfig } from "./context.js";
