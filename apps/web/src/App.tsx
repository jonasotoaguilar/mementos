import { useCallback, useEffect, useRef, useState } from "react";
import { Button, InputField, LevelUpSplash, Pill, Plate } from "@mementos/ui";
import { api, setCsrf } from "./api.js";
import { resolveInitialAuth } from "./auth-bootstrap.js";
import {
  AudioPrefs,
  isAudioToggleKey,
  loadAudioPrefs,
  ProceduralMusic,
  saveAudioPrefs,
} from "./audio.js";
import {
  CommandPalette,
  MobileNav,
  NAV_ITEMS,
  saveDockLastSlot,
  loadDockLastSlot,
  Sidebar,
  type DockSectionId,
} from "./components/shell.js";
import { NEW_ACTIONS, NewMenuSheet } from "./components/new-menu.js";
import { NoteEditor } from "./components/Editor.js";
import { NotesFab } from "./components/notes-fab.js";
import type { NewAction } from "./new-menu-types.js";
import { InboxView, SearchView, TemplatesView, TodayView, WorkspaceView } from "./views-core.js";
import { ProjectsView, StudyView } from "./views-projects-study.js";
import {
  CalendarView,
  KnowledgeView,
  ProfileView,
  SettingsView,
} from "./views-calendar-profile.js";
import { errorText } from "./util.js";
import { flushOutbox } from "./views-core.js";

function SignIn({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "bootstrap">("login");
  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const info: any =
        mode === "bootstrap"
          ? await api.auth.bootstrap({ username, password })
          : await api.auth.login({ username, password });
      setCsrf(info.csrfToken);
      onDone();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="signin-page">
      <div className="signin-bg" aria-hidden="true" />
      <div className="signin-bg__scrim" aria-hidden="true" />
      <div className="signin-bg__halftone" aria-hidden="true" />
      <div className="signin-inner">
        <img className="signin-brand-icon" src="/icon-512.png" alt="" width="56" height="56" />
        <h1 className="m-title signin-wordmark">Mementos</h1>
        <span className="signin-sticker" aria-hidden="true">
          Local workspace
        </span>
        <form className="m-plate m-plate--paper signin-card" onSubmit={submit} aria-label="Sign in">
          <InputField
            label="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            required
          />
          <InputField
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={mode === "bootstrap" ? "new-password" : "current-password"}
            required
            hint={mode === "bootstrap" ? "At least 8 characters" : undefined}
          />
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <div className="m-row">
            <Button type="submit" disabled={busy}>
              {mode === "bootstrap" ? "Create local account" : "Sign in"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setMode(mode === "login" ? "bootstrap" : "login")}
            >
              {mode === "login" ? "First run? Create account" : "Back to sign in"}
            </Button>
          </div>
        </form>
        <p className="signin-tagline">Private workspace · loopback + Tailscale only</p>
      </div>
    </main>
  );
}

function NotesListView({ navigate }: { navigate: (to: string) => void }) {
  const [state, setState] = useState<"active" | "archived" | "trash">("active");
  const [items, setItems] = useState<any[]>([]);
  const [message, setMessage] = useState("");
  const load = useCallback(() => {
    api.notes
      .list({ state, limit: 100 })
      .then((r: any) => setItems(r.items))
      .catch((error) => setMessage(errorText(error)));
  }, [state]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="m-title">Notes</h1>
      {message && <p role="alert">{message}</p>}
      <div className="m-row" role="group" aria-label="Note lifecycle">
        {(["active", "archived", "trash"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`seg-btn${state === tab ? " is-active" : ""}`}
            aria-pressed={state === tab}
            onClick={() => setState(tab)}
          >
            {tab}
          </button>
        ))}
        <Button
          onClick={async () => {
            const note: any = await api.notes.create({
              title: "Untitled",
              markdown: "# Untitled\n",
            });
            navigate(`/notes/${note.id}`);
          }}
        >
          New note
        </Button>
      </div>
      <div className="m-grid" style={{ marginTop: 12 }}>
        {items.map((note) => (
          <Plate
            as="article"
            key={note.id}
            heading={<a href={`#/notes/${note.id}`}>{note.title}</a>}
          >
            <p>{note.excerpt}</p>
            <div className="m-row">
              <Pill tone="ink">rev {note.revision}</Pill>
              {note.favorite && <Pill tone="gold">favorite</Pill>}
              {note.tags.map((tag: string) => (
                <Pill key={tag} tone="cyan">
                  {tag}
                </Pill>
              ))}
            </div>
            <div className="m-row" style={{ marginTop: 8 }}>
              <Button onClick={() => navigate(`/notes/${note.id}`)}>Open</Button>
              {note.state === "active" && (
                <Button variant="secondary" onClick={() => api.notes.archive(note.id).then(load)}>
                  Archive
                </Button>
              )}
              {note.state !== "trash" ? (
                <Button variant="secondary" onClick={() => api.notes.trash(note.id).then(load)}>
                  Trash
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => api.notes.restore(note.id).then(load)}>
                  Restore
                </Button>
              )}
            </div>
          </Plate>
        ))}
        {items.length === 0 && <p className="muted">No notes in {state}.</p>}
      </div>
    </div>
  );
}

function AudioToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="audio-toggle" aria-pressed={enabled} onClick={onToggle}>
      <span aria-hidden="true">{enabled ? "♪" : "♪̶"}</span>
      <span className="audio-toggle__key">M</span>
      <span className="sr-only">Background music</span>
    </button>
  );
}

export default function App() {
  const [authState, setAuthState] = useState<"checking" | "signed-out" | "signed-in">("checking");
  const [route, setRoute] = useState(() => window.location.hash.slice(1) || "/today");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [newAction, setNewAction] = useState<NewAction | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [lastSlot, setLastSlotState] = useState<DockSectionId | "notes">(() => loadDockLastSlot());
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [levelUp, setLevelUp] = useState<{
    level: number;
    rankTitle: string;
    totalXp: number;
  } | null>(null);
  const musicRef = useRef<ProceduralMusic | null>(null);

  const navigate = useCallback((to: string) => {
    window.location.hash = to.startsWith("#") ? to.slice(1) : to;
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash.slice(1) || "/today");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void resolveInitialAuth(api.auth, setCsrf).then((decision) => {
      if (cancelled) return;
      setAuthState(decision === "signed-out" ? "signed-out" : "signed-in");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ------------------------------------------------------------- audio */
  useEffect(() => {
    const prefs: AudioPrefs = loadAudioPrefs();
    setAudioEnabled(prefs.enabled);
    musicRef.current = new ProceduralMusic(prefs.volume);
    if (prefs.enabled) {
      // Autoplay without a gesture may be suspended by the browser; resume on first user interaction.
      void musicRef.current.start().catch(() => {});
    }
    const onVisibility = () => {
      if (!musicRef.current) return;
      if (document.hidden) musicRef.current.pause();
      else if (loadAudioPrefs().enabled) void musicRef.current.resume().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      musicRef.current?.stop();
    };
  }, []);

  const toggleAudio = useCallback(() => {
    const next = !loadAudioPrefs().enabled;
    saveAudioPrefs({ enabled: next, volume: loadAudioPrefs().volume });
    setAudioEnabled(next);
    const music = musicRef.current;
    if (!music) return;
    if (next) {
      // Must be called from the user gesture handler so AudioContext is allowed to start.
      void music
        .start()
        .then(() => {
          if (document.hidden) music.pause();
        })
        .catch(() => {});
    } else {
      music.stop();
    }
  }, []);

  /* -------------------------------------------------- progression level-up */
  const checkProgression = useCallback(async () => {
    try {
      const summary: any = await api.progression.summary();
      if (!summary.enabled) return;
      const stored = Number(localStorage.getItem("mementos:lastLevel") ?? "0");
      const current = summary.level.level;
      if (stored === 0) {
        localStorage.setItem("mementos:lastLevel", String(current));
        return;
      }
      if (current > stored) {
        localStorage.setItem("mementos:lastLevel", String(current));
        setLevelUp({
          level: current,
          rankTitle: summary.level.rankTitle,
          totalXp: summary.level.totalXp,
        });
      }
    } catch {
      // Level-up check is best-effort and never blocks work.
    }
  }, []);

  useEffect(() => {
    if (authState !== "signed-in") return;
    void checkProgression();
    const onProgress = () => {
      void checkProgression();
    };
    window.addEventListener("mementos:progression", onProgress);
    return () => window.removeEventListener("mementos:progression", onProgress);
  }, [authState, route, checkProgression]);

  /* ------------------------------------------------------------ keybindings */
  useEffect(() => {
    if (authState !== "signed-in") return;
    const onKey = (event: KeyboardEvent) => {
      if (isAudioToggleKey(event)) {
        event.preventDefault();
        toggleAudio();
        return;
      }
      const target = event.target as HTMLElement | null;
      const inEditable = Boolean(
        target &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)),
      );
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (
        !inEditable &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.key.toLowerCase() === "c"
      ) {
        event.preventDefault();
        setNewAction("quick");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authState, toggleAudio]);

  // Flush offline outbox once signed in and when connectivity returns.
  useEffect(() => {
    if (authState !== "signed-in") return;
    const sync = () => {
      void flushOutbox()
        .then((result) => {
          if (result.synced > 0) window.dispatchEvent(new Event("mementos:outbox"));
        })
        .catch(() => {});
    };
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [authState]);

  const audioProps = { audioEnabled, onToggleAudio: toggleAudio };
  const actions = NAV_ITEMS.map(([to, label]) => ({
    id: `nav-${to}`,
    label: `Go to ${label}`,
    run: () => navigate(to),
  }));

  if (authState === "checking")
    return (
      <main className="signin-page">
        <p>Loading…</p>
      </main>
    );
  if (authState === "signed-out")
    return (
      <SignIn
        onDone={() => {
          setAuthState("signed-in");
          window.location.reload();
        }}
      />
    );

  const [pathPart, queryPart] = route.split("?");
  const routePath = pathPart ?? "/today";
  const params = new URLSearchParams(queryPart ?? "");
  const noteMatch = /^\/notes\/([^/]+)$/.exec(routePath);

  function renderPage() {
    if (noteMatch) return <NoteEditor noteId={noteMatch[1]!} navigate={navigate} />;
    switch (routePath) {
      case "/today":
        return <TodayView navigate={navigate} />;
      case "/inbox":
        return <InboxView navigate={navigate} />;
      case "/notes":
        return <NotesListView navigate={navigate} />;
      case "/search":
        return <SearchView navigate={navigate} />;
      case "/templates":
        return <TemplatesView navigate={navigate} />;
      case "/projects":
        return (
          <ProjectsView
            navigate={navigate}
            initialProjectId={params.get("project") ?? undefined}
            initialTicketId={params.get("ticket") ?? undefined}
          />
        );
      case "/knowledge":
        return <KnowledgeView />;
      case "/study":
        return <StudyView />;
      case "/calendar":
        return <CalendarView />;
      case "/profile":
        return <ProfileView />;
      case "/workspace":
        return <WorkspaceView />;
      case "/settings":
        return <SettingsView {...audioProps} />;
      default:
        return <TodayView navigate={navigate} />;
    }
  }

  function chooseLastSlot(slot: DockSectionId | "notes") {
    setLastSlotState(slot);
    saveDockLastSlot(slot);
  }

  const isNotesListPage = routePath === "/notes";

  return (
    <div className="app-shell">
      <Sidebar
        route={routePath}
        navigate={navigate}
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <div className="app-main">
        <header className="top-bar">
          <a className="top-brand" href="#/today">
            Mementos
          </a>
          <div className="top-new">
            <button
              type="button"
              className={`new-button${newMenuOpen ? " is-open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={newMenuOpen}
              onClick={() => setNewMenuOpen((open) => !open)}
            >
              <span aria-hidden="true">{newMenuOpen ? "✕" : "＋"}</span> New{" "}
              <span className="new-button__key" aria-hidden="true">
                C = Quick note
              </span>
            </button>
            {newMenuOpen && (
              <>
                <div
                  className="new-popover-scrim"
                  role="presentation"
                  onClick={() => setNewMenuOpen(false)}
                />
                <div className="new-popover" role="menu" aria-label="Create">
                  {NEW_ACTIONS.map((item) => (
                    <button
                      key={item.id}
                      role="menuitem"
                      type="button"
                      className={`new-popover__item${item.id === "quick" ? " is-primary" : ""}`}
                      onClick={() => {
                        setNewAction(item.id);
                        setNewMenuOpen(false);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </header>
        <main className="content" id="main">
          {renderPage()}
        </main>
      </div>
      {isNotesListPage && <NotesFab onAction={(action) => setNewAction(action)} />}
      <MobileNav
        route={routePath}
        navigate={navigate}
        lastSlot={lastSlot}
        onChooseSlot={chooseLastSlot}
        onCapture={() => setNewAction("quick")}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={actions} />
      <NewMenuSheet
        action={newAction}
        onClose={() => setNewAction(null)}
        onCreated={(result) => {
          window.dispatchEvent(new Event("mementos:progression"));
          if (result.type === "note" && result.id) navigate(`/notes/${result.id}`);
          else if (result.type === "card") navigate("/study");
          else if (result.type === "task") navigate("/today");
        }}
      />
      <LevelUpSplash
        open={levelUp !== null}
        level={levelUp?.level ?? 1}
        rankTitle={levelUp?.rankTitle ?? ""}
        totalXp={levelUp?.totalXp ?? 0}
        onDismiss={() => setLevelUp(null)}
      />
      <AudioToggle enabled={audioEnabled} onToggle={toggleAudio} />
    </div>
  );
}
