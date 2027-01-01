import { z } from "zod";
import { idSchema, isoTimestampSchema } from "./common.js";

export const userSchema = z.object({
  id: idSchema,
  username: z.string().min(1).max(80),
  displayName: z.string().max(120),
  createdAt: isoTimestampSchema,
});
export type User = z.infer<typeof userSchema>;

export const loginInputSchema = z.object({
  username: z.string().min(1).max(80),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const sessionInfoSchema = z.object({
  user: userSchema,
  csrfToken: z.string(),
  authMode: z.enum(["session", "agent_token", "dev"]).default("session"),
});
export type SessionInfo = z.infer<typeof sessionInfoSchema>;

export const publicAuthConfigSchema = z.object({
  devAuth: z.boolean(),
  userExists: z.boolean(),
  /** True when the request carries a valid session cookie (lets the web app avoid a noisy 401 probe). */
  authenticated: z.boolean(),
});
export type PublicAuthConfig = z.infer<typeof publicAuthConfigSchema>;

export const agentTokenScopeSchema = z.enum(["read", "write", "publish"]);
export type AgentTokenScope = z.infer<typeof agentTokenScopeSchema>;

export const agentTokenSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(80),
  scopes: z.array(agentTokenScopeSchema).min(1),
  prefix: z.string(),
  createdAt: isoTimestampSchema,
  lastUsedAt: isoTimestampSchema.nullable(),
  revokedAt: isoTimestampSchema.nullable(),
});
export type AgentToken = z.infer<typeof agentTokenSchema>;

export const agentTokenCreateInputSchema = z.object({
  name: z.string().min(1).max(80),
  scopes: z.array(agentTokenScopeSchema).min(1),
});
export const agentTokenCreatedSchema = z.object({ token: z.string(), meta: agentTokenSchema });
export const agentTokenListSchema = z.array(agentTokenSchema);

export const auditEntrySchema = z.object({
  id: idSchema,
  actor: z.string(),
  actorType: z.enum(["user", "agent", "system"]),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string().nullable(),
  outcome: z.enum(["ok", "denied", "error"]),
  detail: z.string().default(""),
  createdAt: isoTimestampSchema,
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;
