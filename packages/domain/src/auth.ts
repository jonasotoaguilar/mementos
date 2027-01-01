import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { AgentToken, AgentTokenScope, AuditEntry, User } from "@mementos/contracts";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Fixed local dev/test identity. Only used when dev auth is explicitly opted in. */
export const DEV_USER = {
  username: "tester",
  password: "mementos-dev-password",
  displayName: "Test User",
} as const;

export const DEV_AGENT_TOKEN = "mmt_dev_0123456789abcdef0123456789abcdef";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1]!, "base64url");
  const expected = Buffer.from(parts[2]!, "base64url");
  const derived = scryptSync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

function rowToUser(row: Row): User {
  return {
    id: row.id as string,
    username: row.username as string,
    displayName: row.display_name as string,
    createdAt: row.created_at as string,
  };
}

function rowToAgentToken(row: Row): AgentToken {
  return {
    id: row.id as string,
    name: row.name as string,
    scopes: JSON.parse(row.scopes as string) as AgentTokenScope[],
    prefix: row.prefix as string,
    createdAt: row.created_at as string,
    lastUsedAt: (row.last_used_at as string | null) ?? null,
    revokedAt: (row.revoked_at as string | null) ?? null,
  };
}

export class AuthService {
  constructor(private readonly ctx: Ctx) {}

  /** Create the single local user if none exists. Returns null when a user already exists. */
  bootstrapUser(input: { username: string; password: string; displayName?: string }): User | null {
    if (input.username.trim().length === 0)
      throw validation("Username is required", { username: ["Required"] });
    if (input.password.length < 8)
      throw validation("Password must have at least 8 characters", {
        password: ["At least 8 characters"],
      });
    const count = (this.ctx.db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c;
    if (count > 0) return null;
    const id = this.ctx.id();
    const now = this.ctx.nowIso();
    const username = input.username.trim().toLowerCase();
    this.ctx.db
      .prepare(
        "INSERT INTO users (id, username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(id, username, input.displayName ?? username, hashPassword(input.password), now);
    return { id, username, displayName: input.displayName ?? username, createdAt: now };
  }

  /** Idempotently create (or return) the named user. Dev-mode/seed only: unlike
   * bootstrapUser this is allowed even when other users already exist. */
  ensureUser(input: { username: string; password: string; displayName?: string }): User {
    const username = input.username.trim().toLowerCase();
    const existing = this.ctx.db.prepare("SELECT * FROM users WHERE username = ?").get(username) as
      | Row
      | undefined;
    if (existing) return rowToUser(existing);
    const id = this.ctx.id();
    const now = this.ctx.nowIso();
    this.ctx.db
      .prepare(
        "INSERT INTO users (id, username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(id, username, input.displayName ?? username, hashPassword(input.password), now);
    return { id, username, displayName: input.displayName ?? username, createdAt: now };
  }

  /** Idempotently ensure an agent token with the given plaintext exists (stored hashed only). */
  ensureAgentToken(input: { name: string; token: string; scopes: AgentTokenScope[] }): AgentToken {
    const tokenHash = hashToken(input.token);
    const existing = this.ctx.db
      .prepare("SELECT * FROM agent_tokens WHERE token_hash = ?")
      .get(tokenHash) as Row | undefined;
    if (existing) return rowToAgentToken(existing);
    const parts = input.token.split("_");
    const prefix = parts.length >= 2 ? `${parts[0]}_${parts[1]}` : (parts[0] ?? "mmt");
    const id = this.ctx.id();
    const now = this.ctx.nowIso();
    this.ctx.db
      .prepare(
        "INSERT INTO agent_tokens (id, name, scopes, prefix, token_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(id, input.name.trim(), JSON.stringify(input.scopes), prefix, tokenHash, now);
    return {
      id,
      name: input.name.trim(),
      scopes: [...input.scopes],
      prefix,
      createdAt: now,
      lastUsedAt: null,
      revokedAt: null,
    };
  }

  userCount(): number {
    return (this.ctx.db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c;
  }

  getUser(): User | null {
    const row = this.ctx.db.prepare("SELECT * FROM users LIMIT 1").get() as Row | undefined;
    return row ? rowToUser(row) : null;
  }

  login(
    username: string,
    password: string,
  ): { user: User; sessionToken: string; csrfToken: string; expiresAt: string } {
    const row = this.ctx.db
      .prepare("SELECT * FROM users WHERE username = ?")
      .get(username.trim().toLowerCase()) as Row | undefined;
    if (!row || !verifyPassword(password, row.password_hash as string)) {
      throw new DomainError("unauthorized", "Invalid username or password");
    }
    const sessionToken = randomBytes(32).toString("base64url");
    const csrfToken = randomBytes(24).toString("base64url");
    const now = this.ctx.now();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
    this.ctx.db
      .prepare(
        "INSERT INTO sessions (id, user_id, token_hash, csrf_token, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(
        this.ctx.id(),
        row.id as string,
        hashToken(sessionToken),
        csrfToken,
        now.toISOString(),
        expiresAt,
      );
    return { user: rowToUser(row), sessionToken, csrfToken, expiresAt };
  }

  authenticateSession(sessionToken: string): { user: User; csrfToken: string } | null {
    const row = this.ctx.db
      .prepare(
        "SELECT s.*, s.csrf_token AS session_csrf, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?",
      )
      .get(hashToken(sessionToken)) as Row | undefined;
    if (!row) return null;
    if (row.revoked_at) return null;
    if (String(row.expires_at) <= this.ctx.nowIso()) return null;
    return { user: rowToUser(row), csrfToken: row.csrf_token as string };
  }

  logout(sessionToken: string): { ok: true } {
    this.ctx.db
      .prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL")
      .run(this.ctx.nowIso(), hashToken(sessionToken));
    return { ok: true as const };
  }

  /* --------------------------------------------------------- agent tokens */

  createAgentToken(input: { name: string; scopes: AgentTokenScope[] }): {
    token: string;
    meta: AgentToken;
  } {
    if (input.scopes.length === 0)
      throw validation("At least one scope is required", {
        scopes: ["Select read, write and/or publish"],
      });
    const secret = randomBytes(32).toString("base64url");
    const prefix = `mmt_${randomBytes(4).toString("hex")}`;
    const token = `${prefix}_${secret}`;
    const id = this.ctx.id();
    const now = this.ctx.nowIso();
    this.ctx.db
      .prepare(
        "INSERT INTO agent_tokens (id, name, scopes, prefix, token_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(id, input.name.trim(), JSON.stringify(input.scopes), prefix, hashToken(token), now);
    return {
      token,
      meta: {
        id,
        name: input.name.trim(),
        scopes: [...new Set(input.scopes)],
        prefix,
        createdAt: now,
        lastUsedAt: null,
        revokedAt: null,
      },
    };
  }

  listAgentTokens(): AgentToken[] {
    const rows = this.ctx.db
      .prepare("SELECT * FROM agent_tokens ORDER BY created_at DESC")
      .all() as Row[];
    return rows.map(rowToAgentToken);
  }

  verifyAgentToken(token: string): { meta: AgentToken; scopes: AgentTokenScope[] } | null {
    const row = this.ctx.db
      .prepare("SELECT * FROM agent_tokens WHERE token_hash = ?")
      .get(hashToken(token)) as Row | undefined;
    if (!row || row.revoked_at) return null;
    this.ctx.db
      .prepare("UPDATE agent_tokens SET last_used_at = ? WHERE id = ?")
      .run(this.ctx.nowIso(), row.id as string);
    const meta = rowToAgentToken(row);
    return { meta, scopes: meta.scopes };
  }

  revokeAgentToken(id: string): AgentToken {
    const row = this.ctx.db.prepare("SELECT * FROM agent_tokens WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Agent token", id);
    this.ctx.db
      .prepare("UPDATE agent_tokens SET revoked_at = ? WHERE id = ?")
      .run(this.ctx.nowIso(), id);
    return rowToAgentToken(
      this.ctx.db.prepare("SELECT * FROM agent_tokens WHERE id = ?").get(id) as Row,
    );
  }

  /* ------------------------------------------------------------- audit */

  audit(entry: {
    actor: string;
    actorType: AuditEntry["actorType"];
    action: string;
    targetType: string;
    targetId?: string | null;
    outcome?: AuditEntry["outcome"];
    detail?: string;
  }): void {
    tx(this.ctx.db, () => {
      this.ctx.db
        .prepare(
          "INSERT INTO audit_log (id, actor, actor_type, action, target_type, target_id, outcome, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          this.ctx.id(),
          entry.actor,
          entry.actorType,
          entry.action,
          entry.targetType,
          entry.targetId ?? null,
          entry.outcome ?? "ok",
          entry.detail ?? "",
          this.ctx.nowIso(),
        );
    });
  }

  listAudit(limit: number, cursor?: string): { items: AuditEntry[]; nextCursor: string | null } {
    const params: (string | number)[] = [];
    let cursorClause = "";
    if (cursor) {
      try {
        const c = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
          createdAt: string;
          id: string;
        };
        cursorClause = "WHERE (created_at < ? OR (created_at = ? AND id < ?))";
        params.push(c.createdAt, c.createdAt, c.id);
      } catch {
        throw new DomainError("bad_request", "Invalid pagination cursor");
      }
    }
    const rows = this.ctx.db
      .prepare(`SELECT * FROM audit_log ${cursorClause} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(...params, limit + 1) as Row[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items: AuditEntry[] = page.map((row) => ({
      id: row.id as string,
      actor: row.actor as string,
      actorType: row.actor_type as AuditEntry["actorType"],
      action: row.action as string,
      targetType: row.target_type as string,
      targetId: (row.target_id as string | null) ?? null,
      outcome: row.outcome as AuditEntry["outcome"],
      detail: row.detail as string,
      createdAt: row.created_at as string,
    }));
    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ createdAt: last.createdAt, id: last.id })).toString(
              "base64url",
            )
          : null,
    };
  }
}
