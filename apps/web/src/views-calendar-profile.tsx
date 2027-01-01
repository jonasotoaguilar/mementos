import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { Button, InputField, Pill, Plate, ProgressBar, TextAreaField } from "@mementos/ui";
import { api } from "./api.js";
import { addDays, errorText, isoDay } from "./util.js";
import { flushOutbox } from "./views-core.js";
import {
  notificationPermission,
  requestNotificationPermission,
  notifyDueReminders,
} from "./notifications.js";
import { clearLocalDrafts, isLocalCacheEnabled, setLocalCacheEnabled } from "./cache-prefs.js";
import { SelectField } from "@mementos/ui";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/* --------------------------------------------------------------- calendar */

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DIGIT_STYLES = ["outline", "tile", "badge", "slab"] as const;

function monthStart(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function monthEnd(start: string): string {
  const d = new Date(`${start}T00:00:00.000Z`);
  return isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

function monthTitle(start: string): string {
  return new Date(`${start}T00:00:00.000Z`).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function shiftMonth(start: string, delta: number): string {
  const d = new Date(`${start}T00:00:00.000Z`);
  return isoDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1)));
}

function weekdayLettering(index: number): string {
  return ["display", "serif-italic", "sans", "slab"][index % 4]!;
}

export function CalendarView() {
  const today = isoDay(new Date());
  const [month, setMonth] = useState(monthStart(new Date()));
  const [view, setView] = useState<any>(null);
  const [filterDay, setFilterDay] = useState<string | null>(null);
  const [wholeMonth, setWholeMonth] = useState(false);
  const [message, setMessage] = useState("");
  const [connection, setConnection] = useState<any>(null);
  const [newTask, setNewTask] = useState({ title: "", date: today, time: "" });
  const [newEvent, setNewEvent] = useState({ title: "", date: today, time: "10:00", noteId: "" });
  const [notes, setNotes] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [pushStatus, setPushStatus] = useState<Record<string, string>>({});
  const [googleToken, setGoogleToken] = useState("");
  const [oauth, setOauth] = useState<{ url: string; codeVerifier: string } | null>(null);
  const [oauthCode, setOauthCode] = useState("");
  const [oauthRedirect, setOauthRedirect] = useState("http://127.0.0.1:53682/callback");

  const from = month;
  const to = monthEnd(month);

  const load = useCallback(async () => {
    try {
      setView(await api.planning.calendar(from, to));
      setConnection(await api.integrations.googleConnection());
      api.notes
        .list({ limit: 100 })
        .then((r: any) => setNotes(r.items ?? []))
        .catch(() => {});
      api.planning
        .events({ from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z`, limit: 200 })
        .then((r: any) => setEvents(r.items ?? r ?? []))
        .catch(() => {});
    } catch (error) {
      setMessage(errorText(error));
    }
  }, [from, to]);
  useEffect(() => {
    void load();
  }, [load]);

  function changeMonth(delta: number) {
    setMonth(shiftMonth(month, delta));
    setFilterDay(null);
    setWholeMonth(false);
  }

  const days = view?.days ?? [];
  const isCurrentMonth = month === monthStart(new Date());
  const filterOrUpcoming = (day: any) => {
    if (filterDay) return day.date === filterDay;
    if (wholeMonth) return true;
    return isCurrentMonth ? day.date >= today : true;
  };
  const filteredDays = useMemo(() => {
    const list = days.filter(filterOrUpcoming);
    // Nearest-first for the default upcoming view; chronological otherwise.
    if (!filterDay && !wholeMonth && isCurrentMonth)
      return [...list].sort((a, b) => a.date.localeCompare(b.date));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, filterDay, wholeMonth, isCurrentMonth, today]);

  // Leading blank cells (weeks start Monday).
  const firstWeekday = new Date(`${from}T00:00:00.000Z`).getUTCDay();
  const leading = (firstWeekday + 6) % 7;

  function dayLabel(day: any): string | null {
    const holiday = day.items.find(
      (item: any) => item.type === "event" && /holiday/i.test(item.title),
    );
    if (holiday) return "HOLIDAY";
    const study = day.items.find((item: any) => item.type === "study");
    if (study) return study.title;
    const allDay = day.items.find((item: any) => item.type === "event" && item.allDay);
    if (allDay) return allDay.title.slice(0, 12).toUpperCase();
    return null;
  }

  async function addTask() {
    if (!newTask.title.trim()) return;
    try {
      await api.planning.createTask({
        title: newTask.title.trim(),
        dueDate: newTask.date,
        ...(newTask.time
          ? { dueTime: newTask.time, syncToCalendar: true }
          : { syncToCalendar: true }),
      });
      setNewTask({ title: "", date: today, time: "" });
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function addEvent() {
    if (!newEvent.title.trim()) return;
    try {
      await api.planning.createEvent({
        title: newEvent.title.trim(),
        start: `${newEvent.date}T${newEvent.time || "10:00"}:00.000Z`,
        description: "",
        allDay: false,
        ...(newEvent.noteId ? { noteId: newEvent.noteId } : {}),
      });
      setNewEvent({ title: "", date: today, time: "10:00", noteId: "" });
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function connectGoogle() {
    try {
      await api.integrations.googleConnect({
        calendarId: "primary",
        accessToken: googleToken.trim(),
      });
      setGoogleToken("");
      setConnection(await api.integrations.googleConnection());
      setMessage("Google Calendar connected");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function syncGoogle() {
    try {
      const result: any = await api.integrations.googleSync({});
      setConnection(result.status);
      setMessage(
        `Google sync: +${result.imported} imported, ${result.updated} updated, ${result.removed} removed${result.errors.length ? ` · ${result.errors.join("; ")}` : ""}`,
      );
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function startOAuth() {
    try {
      const result: any = await api.integrations.googleOAuthUrl(oauthRedirect);
      setOauth({ url: result.url, codeVerifier: result.codeVerifier });
      window.open(result.url, "_blank", "noopener");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function exchangeOAuth() {
    if (!oauth || !oauthCode.trim()) return;
    try {
      const result: any = await api.integrations.googleOAuthExchange({
        code: oauthCode.trim(),
        codeVerifier: oauth.codeVerifier,
        redirectUri: oauthRedirect,
        calendarId: "primary",
      });
      setConnection(result.connection);
      setOauth(null);
      setOauthCode("");
      setMessage("Google Calendar connected through PKCE OAuth");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div>
      <h1 className="m-title">Calendar</h1>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      <div className="cal-toolbar">
        <button
          type="button"
          className="cal-arrow"
          aria-label="Previous month"
          onClick={() => changeMonth(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="cal-month-title"
          onClick={() => {
            setWholeMonth(true);
            setFilterDay(null);
          }}
          title="Show the whole month"
        >
          {monthTitle(month)}
        </button>
        <button
          type="button"
          className="cal-arrow"
          aria-label="Next month"
          onClick={() => changeMonth(1)}
        >
          ›
        </button>
        <span className="muted">
          {filterDay
            ? `Filtered: ${filterDay}`
            : wholeMonth
              ? "Whole month"
              : isCurrentMonth
                ? "From today onward"
                : "Whole month"}
        </span>
      </div>
      <div className="cal-grid" role="group" aria-label={`Calendar ${monthTitle(month)}`}>
        {WEEKDAYS.map((label, i) => (
          <div
            key={label}
            className={`cal-weekday cal-weekday--${weekdayLettering(i)}${i === 5 ? " is-sat" : i === 6 ? " is-sun" : ""}`}
          >
            {label}
          </div>
        ))}
        {Array.from({ length: leading }).map((_, i) => (
          <div key={`blank-${i}`} className="cal-cell cal-cell--blank" />
        ))}
        {days.map((day: any) => {
          const date = new Date(`${day.date}T00:00:00.000Z`);
          const weekday = (date.getUTCDay() + 6) % 7;
          const isToday = day.date === today;
          const digits = String(date.getUTCDate());
          const chip = dayLabel(day);
          return (
            <button
              key={day.date}
              type="button"
              className={`cal-cell${isToday ? " is-today" : ""}${filterDay === day.date ? " is-selected" : ""}${weekday === 5 ? " is-sat" : weekday === 6 ? " is-sun" : ""}`}
              onClick={() => {
                setFilterDay(filterDay === day.date ? null : day.date);
                if (filterDay === day.date) setWholeMonth(true);
                else setWholeMonth(false);
              }}
            >
              <span className="cal-num">
                {digits.split("").map((digit, i) => (
                  <span
                    key={i}
                    className={`cal-digit cal-digit--${DIGIT_STYLES[(date.getUTCDate() + i) % DIGIT_STYLES.length]}`}
                    style={{
                      transform: `rotate(${(i === 0 ? -1 : 1) * (3 + ((date.getUTCDate() + i) % 5))}deg) translateY(${((date.getUTCDate() + i) % 3) - 1}px)`,
                    }}
                  >
                    {digit}
                  </span>
                ))}
              </span>
              {isToday && (
                <span className="cal-today">
                  <span aria-hidden="true">★</span> TODAY
                </span>
              )}
              {chip && <span className="cal-chip">{chip}</span>}
              <span className="sr-only">
                {day.date}, {String(date.getUTCDate())}, {day.items.length} item(s)
              </span>
            </button>
          );
        })}
      </div>
      <section className="cal-list" aria-label="Month items">
        {filteredDays.filter((d: any) => d.items.length > 0).length === 0 && (
          <p className="muted">Nothing scheduled here. Pick another day or show the whole month.</p>
        )}
        {filteredDays
          .filter((d: any) => d.items.length > 0)
          .map((day: any) => (
            <article
              key={day.date}
              className={`cal-day-card${day.date === today ? " is-today" : ""}`}
            >
              <h3>
                {day.date}
                {day.date === today && (
                  <span className="cal-today">
                    <span aria-hidden="true">★</span> TODAY
                  </span>
                )}
              </h3>
              <ul>
                {day.items.map((item: any, i: number) => (
                  <li key={`${item.type}-${item.id}-${i}`}>
                    {item.time ? <strong>{item.time}</strong> : <Pill tone="ink">all day</Pill>}{" "}
                    {item.title}
                    <Pill
                      tone={
                        item.type === "study" ? "gold" : item.type === "deadline" ? "red" : "cyan"
                      }
                    >
                      {item.type}
                    </Pill>
                    {(() => {
                      const ev = events.find((e: any) => e.id === item.id);
                      const linkedNoteId = ev?.noteId ?? item.noteId;
                      const linked = ev && (ev.googleEventId || ev.source === "google");
                      const noteTitle = notes.find((n: any) => n.id === linkedNoteId)?.title;
                      return (
                        <>
                          {linkedNoteId && (
                            <a href={`#/notes/${linkedNoteId}`}>
                              Linked note{noteTitle ? `: ${noteTitle}` : ""}
                            </a>
                          )}
                          {item.type === "event" && ev && !linked && (
                            <Button
                              variant="secondary"
                              onClick={async () => {
                                setPushStatus((s) => ({ ...s, [ev.id]: "Pushing…" }));
                                try {
                                  const result: any = await api.request(
                                    "POST",
                                    `/events/${ev.id}/google-push`,
                                    { body: { expectedRevision: ev.revision } },
                                  );
                                  const updated = {
                                    ...(result.event ?? ev),
                                    id: ev.id,
                                    googleEventId:
                                      result.googleEventId ??
                                      result.event?.googleEventId ??
                                      ev.googleEventId,
                                  };
                                  setEvents((list) =>
                                    list.map((e: any) => (e.id === ev.id ? updated : e)),
                                  );
                                  setPushStatus((s) => ({
                                    ...s,
                                    [ev.id]: "Pushed to Google Calendar",
                                  }));
                                } catch (e) {
                                  setPushStatus((s) => ({ ...s, [ev.id]: errorText(e) }));
                                }
                              }}
                            >
                              Push to Google Calendar
                            </Button>
                          )}
                          {linked && <span>Linked to Google</span>}
                          {pushStatus[ev?.id] && <span role="status">{pushStatus[ev.id]}</span>}
                        </>
                      );
                    })()}
                  </li>
                ))}
              </ul>
            </article>
          ))}
      </section>
      <div className="m-grid" style={{ marginTop: 14 }}>
        <Plate heading="New task">
          <InputField
            label="Title"
            value={newTask.title}
            onChange={(event) => setNewTask({ ...newTask, title: event.target.value })}
          />
          <div className="m-row">
            <InputField
              label="Date"
              type="date"
              value={newTask.date}
              onChange={(event) => setNewTask({ ...newTask, date: event.target.value })}
            />
            <InputField
              label="Time (optional)"
              type="time"
              value={newTask.time}
              onChange={(event) => setNewTask({ ...newTask, time: event.target.value })}
            />
          </div>
          <Button onClick={() => void addTask()}>Add task</Button>
        </Plate>
        <Plate heading="New event">
          <InputField
            label="Title"
            value={newEvent.title}
            onChange={(event) => setNewEvent({ ...newEvent, title: event.target.value })}
          />
          <div className="m-row">
            <InputField
              label="Date"
              type="date"
              value={newEvent.date}
              onChange={(event) => setNewEvent({ ...newEvent, date: event.target.value })}
            />
            <InputField
              label="Time"
              type="time"
              value={newEvent.time}
              onChange={(event) => setNewEvent({ ...newEvent, time: event.target.value })}
            />
          </div>
          <SelectField
            label="Linked note"
            value={newEvent.noteId}
            onChange={(event) => setNewEvent({ ...newEvent, noteId: event.target.value })}
          >
            <option value="">None</option>
            {notes.map((n: any) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </SelectField>
          <Button onClick={() => void addEvent()}>Add event</Button>
        </Plate>
        <Plate heading="Google Calendar (outbound sync)">
          <p className="section-hint">
            Connection status:{" "}
            <strong>{connection?.connected ? connection.status : "not connected"}</strong>
            {connection?.lastSyncAt
              ? ` · last sync ${new Date(connection.lastSyncAt).toLocaleString()}`
              : ""}
            {connection?.lastError ? ` · error: ${connection.lastError}` : ""}
          </p>
          <InputField label="Calendar id" value="primary" readOnly />
          <label className="m-label" htmlFor="google-token">
            Access token (stored server-side, never returned)
          </label>
          <input
            id="google-token"
            className="m-input"
            type="password"
            value={googleToken}
            onChange={(event) => setGoogleToken(event.target.value)}
            autoComplete="off"
          />
          <div className="m-row" style={{ marginTop: 8 }}>
            <Button onClick={() => void connectGoogle()}>Connect with token</Button>
            <Button variant="secondary" onClick={() => void syncGoogle()}>
              Sync now
            </Button>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary>OAuth PKCE (loopback, no public inbound)</summary>
            <div className="m-row">
              <input
                className="m-input"
                aria-label="OAuth redirect URI"
                value={oauthRedirect}
                onChange={(event) => setOauthRedirect(event.target.value)}
              />
              <Button variant="secondary" onClick={() => void startOAuth()}>
                Open consent URL
              </Button>
            </div>
            {oauth && (
              <div className="m-row">
                <input
                  className="m-input"
                  aria-label="Authorization code"
                  placeholder="Paste authorization code"
                  value={oauthCode}
                  onChange={(event) => setOauthCode(event.target.value)}
                />
                <Button onClick={() => void exchangeOAuth()}>Exchange code</Button>
              </div>
            )}
          </details>
        </Plate>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- profile */

const SECTIONS = ["Identity", "Attributes", "Progression", "Medals", "Ledger"] as const;

function ageFromBirthday(birthday: string | null): number | null {
  if (!birthday) return null;
  const birth = new Date(`${birthday}T00:00:00.000Z`);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const hadBirthday =
    now.getUTCMonth() > birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() >= birth.getUTCDate());
  if (!hadBirthday) age -= 1;
  return age;
}

export function ProfileView() {
  const [summary, setSummary] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [section, setSection] = useState<(typeof SECTIONS)[number]>("Identity");
  const [form, setForm] = useState({
    displayName: "",
    handle: "",
    birthday: "",
    timezone: "UTC",
    bio: "",
  });
  const [ledger, setLedger] = useState<any[]>([]);
  const [ledgerCursor, setLedgerCursor] = useState<string | null>(null);
  const [challenge, setChallenge] = useState({
    title: "",
    goalType: "custom",
    target: 3,
    window: "day",
  });
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const [sum, prof]: any[] = await Promise.all([
        api.progression.summary(),
        api.progression.profile(),
      ]);
      setSummary(sum);
      setProfile(prof);
      setForm({
        displayName: prof.displayName,
        handle: prof.handle,
        birthday: prof.birthday ?? "",
        timezone: prof.timezone,
        bio: prof.bio,
      });
      setLedger(sum.ledger.items);
      setLedgerCursor(sum.ledger.nextCursor);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function saveIdentity() {
    try {
      await api.progression.updateProfile({
        displayName: form.displayName,
        handle: form.handle,
        birthday: form.birthday || null,
        timezone: form.timezone,
        bio: form.bio,
      });
      setMessage("Identity saved");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function loadMoreLedger() {
    if (!ledgerCursor) return;
    const page: any = await api.progression.ledger({ cursor: ledgerCursor, limit: 20 });
    setLedger([...ledger, ...page.items]);
    setLedgerCursor(page.nextCursor);
  }

  async function addChallenge(template?: "clear_due_cards" | "finish_sessions" | "ship_tickets") {
    try {
      if (template === "clear_due_cards")
        await api.progression.createChallenge({
          title: "Clear due cards",
          goalType: "due_cards",
          target: 30,
          window: "day",
          template,
        });
      else if (template === "finish_sessions")
        await api.progression.createChallenge({
          title: "Finish study sessions",
          goalType: "sessions",
          target: 3,
          window: "week",
          template,
        });
      else if (template === "ship_tickets")
        await api.progression.createChallenge({
          title: "Ship tickets",
          goalType: "tickets_shipped",
          target: 2,
          window: "week",
          template,
        });
      else
        await api.progression.createChallenge({
          title: challenge.title || "Custom challenge",
          goalType: challenge.goalType as "custom",
          target: challenge.target,
          window: challenge.window as "day" | "week",
          template: "custom",
        });
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  if (!summary || !profile) return <p className="muted">{message || "Loading profile…"}</p>;
  const age = ageFromBirthday(profile.birthday);

  return (
    <div>
      <h1 className="m-title">Profile</h1>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      <div className="dossier">
        <nav className="dossier__menu" aria-label="Profile sections">
          {SECTIONS.map((item) => (
            <button
              key={item}
              type="button"
              className={`dossier__item${section === item ? " is-focused" : ""}`}
              aria-pressed={section === item}
              onFocus={() => setSection(item)}
              onClick={() => setSection(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <section className="dossier__detail" aria-label={`${section} detail`}>
          {section === "Identity" && (
            <Plate heading="Identity">
              <InputField
                label="Display name"
                value={form.displayName}
                onChange={(event) => setForm({ ...form, displayName: event.target.value })}
              />
              <InputField
                label="Handle"
                value={form.handle}
                onChange={(event) => setForm({ ...form, handle: event.target.value })}
              />
              <InputField
                label="Birthday"
                type="date"
                value={form.birthday}
                onChange={(event) => setForm({ ...form, birthday: event.target.value })}
                hint={age !== null ? `Age ${age}` : "Add a birthday to derive age"}
              />
              <InputField
                label="Timezone"
                value={form.timezone}
                onChange={(event) => setForm({ ...form, timezone: event.target.value })}
              />
              <TextAreaField
                label="Bio"
                value={form.bio}
                onChange={(event) => setForm({ ...form, bio: event.target.value })}
              />
              <Button onClick={() => void saveIdentity()}>Save identity</Button>
            </Plate>
          )}
          {section === "Attributes" && (
            <Plate heading="Attributes">
              {!summary.enabled && (
                <p className="section-hint">
                  Progression is disabled in Settings. Attribute data stays visible for export.
                </p>
              )}
              {summary.skills.map((skill: any) => (
                <div key={skill.skill} className="skill-row">
                  <div className="m-row">
                    <strong>{skill.label}</strong>
                    <Pill tone="gold">
                      {"★".repeat(skill.rank)}
                      {"☆".repeat(Math.max(0, 5 - skill.rank))}
                    </Pill>
                    <span className="muted">
                      {skill.xp} XP · {skill.rankTitle}
                    </span>
                  </div>
                  <ProgressBar
                    label={`${skill.label} rank progress`}
                    value={skill.xp}
                    max={skill.nextRankXp ?? Math.max(skill.xp, 1)}
                    tone="cyan"
                  />
                </div>
              ))}
            </Plate>
          )}
          {section === "Progression" && (
            <Plate heading="Progression" tone="ink">
              <p className="stat-big">
                LV {summary.level.level} <small>{summary.level.rankTitle}</small>
              </p>
              <ProgressBar
                label="Level progress"
                value={summary.level.xpIntoLevel}
                max={summary.level.xpForNextLevel}
              />
              <p>
                {summary.level.totalXp} total XP · {summary.level.xpIntoLevel}/
                {summary.level.xpForNextLevel} to next level
              </p>
              <p className="muted">
                Today: {summary.xpToday} XP · This week: {summary.xpThisWeek} XP
              </p>
              <p className="section-hint">XP reflects effort and activity, never mastery.</p>
            </Plate>
          )}
          {section === "Medals" && (
            <Plate heading="Medals">
              <ul className="medals">
                {summary.achievements.map((achievement: any) => (
                  <li key={achievement.key} className={achievement.unlockedAt ? "is-unlocked" : ""}>
                    <div className="m-row">
                      <span aria-hidden="true">{achievement.unlockedAt ? "★" : "☆"}</span>
                      <strong>{achievement.name}</strong>
                      {!achievement.unlockedAt && (
                        <span className="muted">
                          {achievement.progress.current}/{achievement.progress.target}
                        </span>
                      )}
                    </div>
                    <p>{achievement.description}</p>
                  </li>
                ))}
              </ul>
            </Plate>
          )}
          {section === "Ledger" && (
            <Plate heading="XP ledger">
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Skill</th>
                      <th>XP</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((event: any) => (
                      <tr key={event.id}>
                        <td>{new Date(event.createdAt).toLocaleString()}</td>
                        <td>{event.skill}</td>
                        <td>+{event.amount}</td>
                        <td>{event.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ledgerCursor && (
                <Button variant="secondary" onClick={() => void loadMoreLedger()}>
                  Load more
                </Button>
              )}
            </Plate>
          )}
        </section>
      </div>
      <Plate heading="Challenges (opt-in, no penalties)" style={{ marginTop: 14 }}>
        <div className="m-row">
          <Button onClick={() => void addChallenge("clear_due_cards")}>
            Clear 30 due cards (daily)
          </Button>
          <Button onClick={() => void addChallenge("finish_sessions")}>
            Finish 3 sessions (weekly)
          </Button>
          <Button onClick={() => void addChallenge("ship_tickets")}>Ship 2 tickets (weekly)</Button>
        </div>
        <div className="m-row" style={{ marginTop: 8 }}>
          <InputField
            label="Custom challenge title"
            value={challenge.title}
            onChange={(event) => setChallenge({ ...challenge, title: event.target.value })}
          />
          <InputField
            label="Target"
            type="number"
            min={1}
            value={challenge.target}
            onChange={(event) =>
              setChallenge({ ...challenge, target: Math.max(1, Number(event.target.value)) })
            }
          />
          <Button variant="secondary" onClick={() => void addChallenge()}>
            Add custom challenge
          </Button>
        </div>
        <ul className="challenges">
          {summary.challenges.map((item: any) => (
            <li key={item.id}>
              <strong>{item.title}</strong> · {item.progress}/{item.target} ·{" "}
              <Pill
                tone={
                  item.status === "completed" ? "gold" : item.status === "active" ? "cyan" : "ink"
                }
              >
                {item.status}
              </Pill>{" "}
              {item.status === "active" && (
                <>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await api.progression.updateChallenge(item.id, { action: "dismiss" });
                      await load();
                    }}
                  >
                    Dismiss
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await api.progression.updateChallenge(item.id, { action: "hide" });
                      await load();
                    }}
                  >
                    Hide
                  </Button>
                </>
              )}
            </li>
          ))}
          {summary.challenges.length === 0 && (
            <li className="muted">
              No challenges yet. They are optional and expiring carries no penalty.
            </li>
          )}
        </ul>
      </Plate>
    </div>
  );
}

/* -------------------------------------------------------------- knowledge */

function PdfReader({ attachmentId, title }: { attachmentId: string; title: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [extracted, setExtracted] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`/api/v1/attachments/${attachmentId}/file`);
        if (!response.ok) throw new Error(`Download failed (${response.status})`);
        const data = new Uint8Array(await response.arrayBuffer());
        const loading = pdfjsLib.getDocument({ data });
        const pdf = await loading.promise;
        if (cancelled) return;
        setDoc(pdf);
        setPageCount(pdf.numPages);
        setPage(1);
        const text: any = await api.request("GET", `/attachments/${attachmentId}/text`);
        setExtracted(text.text ?? "");
      } catch (error) {
        if (!cancelled) setMessage(errorText(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attachmentId]);

  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfPage = await doc.getPage(page);
        const viewport = pdfPage.getViewport({ scale: 1.4 });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const context = canvas.getContext("2d");
        if (context) await pdfPage.render({ canvasContext: context, viewport, canvas }).promise;
      } catch (error) {
        if (!cancelled) setMessage(errorText(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, page]);

  return (
    <div className="pdf-reader">
      <div className="m-row">
        <strong>{title}</strong>
        <Button
          variant="secondary"
          onClick={() => setPage(Math.max(1, page - 1))}
          disabled={page <= 1}
        >
          Prev
        </Button>
        <span>
          Page {page} / {pageCount || "…"}
        </span>
        <Button
          variant="secondary"
          onClick={() => setPage(Math.min(pageCount, page + 1))}
          disabled={page >= pageCount}
        >
          Next
        </Button>
      </div>
      {message && <p role="alert">{message}</p>}
      <canvas ref={canvasRef} className="pdf-canvas" aria-label={`PDF page ${page} of ${title}`} />
      {extracted && (
        <details>
          <summary>Extracted text (indexed for search)</summary>
          <pre className="pdf-text">{extracted}</pre>
        </details>
      )}
    </div>
  );
}

export function KnowledgeView() {
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [noteId, setNoteId] = useState("");
  const [notes, setNotes] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [openPdf, setOpenPdf] = useState<any>(null);
  const [newNotebook, setNewNotebook] = useState("");
  const [card, setCard] = useState({ front: "", back: "" });
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setNotebooks(await api.study.notebooks());
      setNotes(((await api.notes.list({ limit: 100 })) as any).items);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const loadAttachments = useCallback(async () => {
    if (!noteId) {
      setAttachments([]);
      return;
    }
    try {
      const list = await api.request<any[]>("GET", `/notes/${noteId}/attachments`);
      setAttachments(list);
      const pdf = list.find((a) => a.mime === "application/pdf");
      setOpenPdf(pdf ?? null);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, [noteId]);
  useEffect(() => {
    void loadAttachments();
  }, [loadAttachments]);

  async function addNotebook() {
    if (!newNotebook.trim()) return;
    try {
      await api.study.createNotebook({
        title: newNotebook.trim(),
        kind: "notebook",
        noteId: noteId || null,
      });
      setNewNotebook("");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function uploadPdf(file: File) {
    if (!noteId) {
      setMessage("Select a note first to attach the PDF.");
      return;
    }
    try {
      await api.notes.uploadAttachment(noteId, file, file.name);
      await loadAttachments();
      setMessage(`Uploaded and indexed ${file.name}`);
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function createCornellNote() {
    try {
      const template = ((await api.templates.list({ category: "study" })) as any[]).find(
        (t) => t.slug === "cornell-note",
      );
      if (!template) throw new Error("Cornell template missing");
      const note: any = await api.notes.fromTemplate({ templateId: template.id, values: {} });
      setMessage("Cornell note created");
      window.location.hash = `/notes/${note.id}`;
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function makeCardFromNote() {
    if (!noteId || !card.front.trim() || !card.back.trim()) return;
    try {
      await api.study.createCard({
        front: card.front.trim(),
        back: card.back.trim(),
        noteId,
        source: "note",
        sourceRef: `note:${noteId}`,
        notebookId: notebooks[0]?.id ?? null,
      });
      setCard({ front: "", back: "" });
      setMessage("Card created from note (source linked)");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div>
      <h1 className="m-title">Knowledge</h1>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      <div className="knowledge-grid">
        <Plate heading="Notebooks">
          <div className="m-row">
            <input
              className="m-input"
              style={{ maxWidth: 220 }}
              aria-label="New notebook"
              value={newNotebook}
              onChange={(event) => setNewNotebook(event.target.value)}
              placeholder="Notebook / book / chapter"
            />
            <Button onClick={() => void addNotebook()}>Add</Button>
          </div>
          <div className="notebook-tree">
            {notebooks.map((nb: any) => (
              <details key={nb.id} open>
                <summary>
                  <strong>{nb.title}</strong> <Pill tone="ink">{nb.kind}</Pill>{" "}
                  {nb.completedAt && <Pill tone="gold">completed</Pill>}
                </summary>
                <ul>
                  {nb.children.map((child: any) => (
                    <li key={child.id}>
                      {child.title} <Pill tone="ink">{child.kind}</Pill>
                    </li>
                  ))}
                </ul>
                {nb.noteId && <a href={`#/notes/${nb.noteId}`}>linked note</a>}
              </details>
            ))}
            {notebooks.length === 0 && (
              <p className="muted">
                No notebooks yet. Add a notebook, book, chapter, concept, reference or exercise.
              </p>
            )}
          </div>
          <Button variant="secondary" onClick={() => void createCornellNote()}>
            New Cornell note
          </Button>
        </Plate>
        <Plate heading="Source note & PDF reader">
          <label className="m-label" htmlFor="knowledge-note">
            Note
          </label>
          <select
            id="knowledge-note"
            className="m-input"
            value={noteId}
            onChange={(event) => setNoteId(event.target.value)}
          >
            <option value="">Choose a note…</option>
            {notes.map((note) => (
              <option key={note.id} value={note.id}>
                {note.title}
              </option>
            ))}
          </select>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf"
            hidden
            aria-label="Upload PDF"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void uploadPdf(file);
                event.target.value = "";
              }
            }}
          />
          <div className="m-row" style={{ marginTop: 8 }}>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={!noteId}>
              Upload PDF
            </Button>
            {attachments
              .filter((a) => a.mime === "application/pdf")
              .map((a) => (
                <Button key={a.id} variant="secondary" onClick={() => setOpenPdf(a)}>
                  {a.filename}
                </Button>
              ))}
          </div>
          {openPdf && <PdfReader attachmentId={openPdf.id} title={openPdf.filename} />}
          <div className="m-row" style={{ marginTop: 10 }}>
            <InputField
              label="Card front"
              value={card.front}
              onChange={(event) => setCard({ ...card, front: event.target.value })}
            />
            <InputField
              label="Card back"
              value={card.back}
              onChange={(event) => setCard({ ...card, back: event.target.value })}
            />
            <Button onClick={() => void makeCardFromNote()} disabled={!noteId}>
              Create card from note
            </Button>
          </div>
        </Plate>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- settings */

export interface SettingsViewProps {
  audioEnabled: boolean;
  onToggleAudio: () => void;
}

export function SettingsView({ audioEnabled, onToggleAudio }: SettingsViewProps) {
  const [profile, setProfile] = useState<any>(null);
  const [tokens, setTokens] = useState<any[]>([]);
  const [created, setCreated] = useState("");
  const [message, setMessage] = useState("");
  const [permission, setPermission] = useState(notificationPermission());
  const [cacheEnabled, setCacheEnabled] = useState(() => isLocalCacheEnabled());

  const load = useCallback(async () => {
    try {
      setProfile(await api.progression.profile());
      setTokens((await api.auth.tokens()) as any[]);
    } catch (error) {
      setMessage(errorText(error));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function createToken() {
    const name = prompt("Token name (e.g. cli-laptop)");
    if (!name) return;
    try {
      const result: any = await api.auth.createToken({ name, scopes: ["read", "write"] });
      setCreated(result.token);
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <div>
      <h1 className="m-title">Settings</h1>
      {message && (
        <p role="status" className="status-line">
          {message}
        </p>
      )}
      <div className="m-grid">
        <Plate heading="Progression">
          <p>
            Progression is feedback, not payment. Turning it off hides XP, challenges and
            celebrations; the ledger stays exportable.
          </p>
          <Button
            onClick={async () => {
              if (!profile) return;
              await api.progression.updateProfile({
                progressionEnabled: !profile.progressionEnabled,
              });
              await load();
            }}
          >
            {profile?.progressionEnabled ? "Disable progression" : "Enable progression"}
          </Button>
        </Plate>
        <Plate heading="Background music">
          <p>
            Original procedural WebAudio loop (no copyrighted assets). Default off; pauses while the
            tab is hidden. Toggle with the floating button or the M key.
          </p>
          <Button variant="secondary" aria-pressed={audioEnabled} onClick={onToggleAudio}>
            {audioEnabled ? "Music: on" : "Music: off"}
          </Button>
        </Plate>
        <Plate heading="Reminders & notifications">
          <p>
            Reminders are always shown in the Today agenda. Browser notifications are best-effort
            and depend on platform/PWA support.
          </p>
          <p>
            Permission: <strong>{permission}</strong>
          </p>
          <Button
            variant="secondary"
            onClick={async () => {
              setPermission(await requestNotificationPermission());
              const today: any = await api.planning.today();
              const notified = notifyDueReminders([...today.tasks, ...today.reminders]);
              setMessage(
                notified.length > 0
                  ? `Notified ${notified.length} due reminder(s)`
                  : "No due reminders to notify (or permission not granted).",
              );
            }}
          >
            Enable browser reminders
          </Button>
        </Plate>
        <Plate heading="Agent tokens">
          <p className="section-hint">
            Tokens are shown once at creation and stored hashed. Scopes: read, write (publish can be
            added through the API).
          </p>
          <Button onClick={() => void createToken()}>Create read/write token</Button>
          {created && (
            <p role="status">
              Copy now — shown once: <code>{created}</code>
            </p>
          )}
          <ul>
            {tokens.map((token) => (
              <li key={token.id}>
                {token.name} · {token.scopes.join(", ")} · {token.prefix}{" "}
                {token.revokedAt ? (
                  "(revoked)"
                ) : (
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await api.auth.revokeToken(token.id);
                      await load();
                    }}
                  >
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Plate>
        <Plate heading="Local cache">
          <p className="section-hint">
            Local caching stores offline captures in the IndexedDB outbox and note drafts in
            localStorage (keys mementos:draft:*). Turn it off for privacy: offline captures will not
            be queued and drafts will be cleared and not written.
          </p>
          <label className="m-label" htmlFor="cache-toggle">
            <input
              id="cache-toggle"
              type="checkbox"
              checked={cacheEnabled}
              onChange={(e) => {
                const v = e.target.checked;
                setCacheEnabled(v);
                setLocalCacheEnabled(v);
                setMessage(v ? "Local caching on" : "Local caching off — local drafts cleared");
              }}
            />{" "}
            Local drafts &amp; offline queue
          </label>
          <div className="m-row">
            <Button
              variant="secondary"
              onClick={async () => {
                const r = await flushOutbox();
                setMessage(`Synced ${r.synced}, remaining ${r.remaining}`);
              }}
            >
              Sync offline captures
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                clearLocalDrafts();
                setMessage("Local drafts cleared");
              }}
            >
              Clear local drafts
            </Button>
          </div>
        </Plate>
      </div>
    </div>
  );
}

export { addDays };
