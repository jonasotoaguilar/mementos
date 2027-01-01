export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  sessionCookie?: string;
  csrfToken?: string;
  fetchImpl?: typeof fetch;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string[]>,
    readonly current?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface MementosClient {
  request<T>(
    method: string,
    path: string,
    options?: { query?: Record<string, unknown>; body?: unknown; form?: FormData },
  ): Promise<T>;
  setCsrfToken(token: string | undefined): void;
  setToken(token: string | undefined): void;
  auth: {
    bootstrap(input: {
      username: string;
      password: string;
      displayName?: string;
    }): Promise<unknown>;
    login(input: {
      username: string;
      password: string;
    }): Promise<{ csrfToken: string; user: { id: string; username: string } }>;
    me(): Promise<{ user: { id: string; username: string }; csrfToken: string; authMode: string }>;
    config(): Promise<{ devAuth: boolean; userExists: boolean; authenticated: boolean }>;
    devLogin(): Promise<{
      user: { id: string; username: string; displayName: string; createdAt: string };
      csrfToken: string;
      authMode: string;
    }>;
    logout(): Promise<unknown>;
    tokens(): Promise<unknown[]>;
    createToken(input: { name: string; scopes: string[] }): Promise<{ token: string }>;
    revokeToken(id: string): Promise<unknown>;
  };
  notes: Record<string, (...args: any[]) => Promise<any>>;
  collections: Record<string, (...args: any[]) => Promise<any>>;
  templates: Record<string, (...args: any[]) => Promise<any>>;
  search: Record<string, (...args: any[]) => Promise<any>>;
  workspace: Record<string, (...args: any[]) => Promise<any>>;
  projects: Record<string, (...args: any[]) => Promise<any>>;
  tickets: Record<string, (...args: any[]) => Promise<any>>;
  integrations: Record<string, (...args: any[]) => Promise<any>>;
  progression: Record<string, (...args: any[]) => Promise<any>>;
  study: Record<string, (...args: any[]) => Promise<any>>;
  planning: Record<string, (...args: any[]) => Promise<any>>;
}

export function createMementosClient(options: ClientOptions = {}): MementosClient {
  const baseUrl = (options.baseUrl ?? process.env.MEMENTOS_URL ?? "http://127.0.0.1:8787").replace(
    /\/$/,
    "",
  );
  const fetchImpl = options.fetchImpl ?? fetch;
  let csrfToken = options.csrfToken;
  let bearerToken = options.token;

  async function request<T>(
    method: string,
    path: string,
    opts: { query?: Record<string, unknown>; body?: unknown; form?: FormData } = {},
  ): Promise<T> {
    const url = new URL(baseUrl + "/api/v1" + path);
    for (const [key, value] of Object.entries(opts.query ?? {})) {
      if (value !== undefined && value !== null && value !== "")
        url.searchParams.set(key, String(value));
    }
    const headers: Record<string, string> = {};
    if (bearerToken) headers.authorization = `Bearer ${bearerToken}`;
    if (options.sessionCookie) headers.cookie = options.sessionCookie;
    if (csrfToken && !["GET", "HEAD", "OPTIONS"].includes(method))
      headers["x-csrf-token"] = csrfToken;
    let body: BodyInit | undefined;
    if (opts.form) body = opts.form;
    else if (opts.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.body);
    }
    const response = await fetchImpl(url.toString(), {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
    });
    const text = await response.text();
    let data: any = null;
    try {
      data = text.length > 0 ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!response.ok) {
      const err = data?.error ?? {};
      throw new ApiError(
        response.status,
        err.code ?? "unknown",
        err.message ?? `Request failed with ${response.status}`,
        err.fields,
        err.current,
        err.requestId,
      );
    }
    return data as T;
  }

  const qs = (id: string) => encodeURIComponent(id);

  const notes: MementosClient["notes"] = {
    create: (input) => request("POST", "/notes", { body: input }),
    capture: (input) =>
      request("POST", "/notes/capture", {
        body: typeof input === "string" ? { markdown: input } : input,
      }),
    get: (id) => request("GET", `/notes/${qs(id)}`),
    list: (query = {}) => request("GET", "/notes", { query }),
    update: (id, input) => request("PATCH", `/notes/${qs(id)}`, { body: input }),
    archive: (id) => request("POST", `/notes/${qs(id)}/archive`),
    trash: (id) => request("POST", `/notes/${qs(id)}/trash`),
    restore: (id) => request("POST", `/notes/${qs(id)}/restore`),
    delete: (id, confirm = false) => request("DELETE", `/notes/${qs(id)}`, { query: { confirm } }),
    revisions: (id, query = {}) => request("GET", `/notes/${qs(id)}/revisions`, { query }),
    restoreRevision: (id, revisionId, expectedRevision) =>
      request("POST", `/notes/${qs(id)}/revisions/${qs(revisionId)}/restore`, {
        body: { expectedRevision },
      }),
    export: (id) => request("GET", `/notes/${qs(id)}/export`),
    backlinks: (id) => request("GET", `/notes/${qs(id)}/backlinks`),
    promote: (id, input) => request("POST", `/notes/${qs(id)}/promote`, { body: input }),
    knowledgeMilestone: (id, kind) =>
      request("POST", `/notes/${qs(id)}/knowledge-milestone`, { body: { kind } }),
    fromTemplate: (input) => request("POST", "/notes/from-template", { body: input }),
    importMarkdown: (input) => request("POST", "/notes/import-markdown", { body: input }),
    attachments: (id) => request("GET", `/notes/${qs(id)}/attachments`),
    uploadAttachment: (id, file: Blob, filename: string) => {
      const form = new FormData();
      form.append("file", file, filename);
      return request("POST", `/notes/${qs(id)}/attachments`, { form });
    },
  };

  const collections: MementosClient["collections"] = {
    list: () => request("GET", "/collections"),
    create: (input) => request("POST", "/collections", { body: input }),
    update: (id, input) => request("PATCH", `/collections/${qs(id)}`, { body: input }),
    delete: (id) => request("DELETE", `/collections/${qs(id)}`),
  };

  const templates: MementosClient["templates"] = {
    list: (query = {}) => request("GET", "/templates", { query }),
    get: (id) => request("GET", `/templates/${qs(id)}`),
    create: (input) => request("POST", "/templates", { body: input }),
    update: (id, input) => request("PATCH", `/templates/${qs(id)}`, { body: input }),
    delete: (id) => request("DELETE", `/templates/${qs(id)}`),
    export: (id) => request("GET", `/templates/${qs(id)}/export`),
    import: (json) => request("POST", "/templates/import", { body: { json } }),
  };

  const search: MementosClient["search"] = {
    query: (query) => request("GET", "/search", { query }),
    rebuild: () => request("POST", "/search/rebuild"),
  };

  const workspace: MementosClient["workspace"] = {
    export: () => request("GET", "/export"),
    import: (input) => request("POST", "/import", { body: input }),
  };

  const projects: MementosClient["projects"] = {
    list: (query = {}) => request("GET", "/projects", { query }),
    create: (input) => request("POST", "/projects", { body: input }),
    get: (id) => request("GET", `/projects/${qs(id)}`),
    update: (id, input) => request("PATCH", `/projects/${qs(id)}`, { body: input }),
    archive: (id) => request("POST", `/projects/${qs(id)}/archive`),
    board: (id) => request("GET", `/projects/${qs(id)}/board`),
    activity: (id, query = {}) => request("GET", `/projects/${qs(id)}/activity`, { query }),
    tickets: (id, query = {}) => request("GET", `/projects/${qs(id)}/tickets`, { query }),
  };

  const tickets: MementosClient["tickets"] = {
    create: (input) => request("POST", "/tickets", { body: input }),
    list: (query = {}) => request("GET", "/tickets", { query }),
    get: (id) => request("GET", `/tickets/${qs(id)}`),
    update: (id, input) => request("PATCH", `/tickets/${qs(id)}`, { body: input }),
    previewPublish: (id, input = {}) =>
      request("POST", `/tickets/${qs(id)}/publish/preview`, { body: input }),
    publish: (id, input) => request("POST", `/tickets/${qs(id)}/publish`, { body: input }),
  };

  const integrations: MementosClient["integrations"] = {
    githubImport: (input, projectId) =>
      request("POST", "/integrations/github/import", { body: input, query: { projectId } }),
    githubSync: (input) => request("POST", "/integrations/github/sync", { body: input }),
    githubTemplates: (repo) =>
      request("GET", "/integrations/github/templates", { query: { repo } }),
    googleConnect: (input) =>
      request("POST", "/integrations/google-calendar/connect", { body: input }),
    googleConnection: () => request("GET", "/integrations/google-calendar/connection"),
    googleSync: (input = {}) =>
      request("POST", "/integrations/google-calendar/sync", { body: input }),
    googleOAuthUrl: (redirectUri, clientId) =>
      request("GET", "/integrations/google-calendar/oauth/url", {
        query: { redirectUri, clientId },
      }),
    googleOAuthExchange: (input) =>
      request("POST", "/integrations/google-calendar/oauth/exchange", { body: input }),
    githubProjectsSync: (input) =>
      request("POST", "/integrations/github/projects-v2/sync", { body: input }),
    jobs: () => request("GET", "/jobs"),
    runJobs: () => request("POST", "/jobs/run"),
  };

  const progression: MementosClient["progression"] = {
    profile: () => request("GET", "/profile"),
    updateProfile: (input) => request("PATCH", "/profile", { body: input }),
    summary: () => request("GET", "/progression"),
    ledger: (query = {}) => request("GET", "/progression/ledger", { query }),
    achievements: () => request("GET", "/achievements"),
    challenges: () => request("GET", "/challenges"),
    createChallenge: (input) => request("POST", "/challenges", { body: input }),
    updateChallenge: (id, input) => request("PATCH", `/challenges/${qs(id)}`, { body: input }),
  };

  const study: MementosClient["study"] = {
    notebooks: () => request("GET", "/notebooks"),
    createNotebook: (input) => request("POST", "/notebooks", { body: input }),
    updateNotebook: (id, input) => request("PATCH", `/notebooks/${qs(id)}`, { body: input }),
    completeNotebook: (id) => request("POST", `/notebooks/${qs(id)}/complete`),
    deleteNotebook: (id) => request("DELETE", `/notebooks/${qs(id)}`),
    cards: (query = {}) => request("GET", "/cards", { query }),
    createCard: (input) => request("POST", "/cards", { body: input }),
    updateCard: (id, input) => request("PATCH", `/cards/${qs(id)}`, { body: input }),
    review: (id, input) => request("POST", `/cards/${qs(id)}/reviews`, { body: input }),
    createSession: (input) => request("POST", "/sessions", { body: input }),
    sessions: (query = {}) => request("GET", "/sessions", { query }),
    session: (id) => request("GET", `/sessions/${qs(id)}`),
    completeSession: (id, input) =>
      request("POST", `/sessions/${qs(id)}/complete`, { body: input }),
    progress: () => request("GET", "/study/progress"),
  };

  const planning: MementosClient["planning"] = {
    tasks: (query = {}) => request("GET", "/tasks", { query }),
    createTask: (input) => request("POST", "/tasks", { body: input }),
    updateTask: (id, input) => request("PATCH", `/tasks/${qs(id)}`, { body: input }),
    deleteTask: (id) => request("DELETE", `/tasks/${qs(id)}`),
    events: (query = {}) => request("GET", "/events", { query }),
    createEvent: (input) => request("POST", "/events", { body: input }),
    updateEvent: (id, input) => request("PATCH", `/events/${qs(id)}`, { body: input }),
    deleteEvent: (id) => request("DELETE", `/events/${qs(id)}`),
    pushEventToGoogle: (id, input) =>
      request("POST", `/events/${qs(id)}/google-push`, { body: input }),
    today: () => request("GET", "/today"),
    calendar: (from: string, to: string) => request("GET", "/calendar", { query: { from, to } }),
  };

  return {
    request,
    setCsrfToken(token) {
      csrfToken = token;
    },
    setToken(token) {
      bearerToken = token;
    },
    auth: {
      bootstrap: (input) => request("POST", "/auth/bootstrap", { body: input }),
      login: (input) => request("POST", "/auth/login", { body: input }),
      me: () => request("GET", "/auth/me"),
      config: () => request("GET", "/auth/config"),
      devLogin: () => request("POST", "/auth/dev-login"),
      logout: () => request("POST", "/auth/logout"),
      tokens: () => request("GET", "/auth/tokens"),
      createToken: (input) => request("POST", "/auth/tokens", { body: input }),
      revokeToken: (id) => request("DELETE", `/auth/tokens/${qs(id)}`),
    },
    notes,
    collections,
    templates,
    search,
    workspace,
    projects,
    tickets,
    integrations,
    progression,
    study,
    planning,
  };
}
