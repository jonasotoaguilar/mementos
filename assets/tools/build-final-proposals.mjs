#!/usr/bin/env node
// Builds artboards 25 (web final v2), 26 (mobile final v2) and 27 (calendar v2).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calendarMobileJs } from './calendar-mobile.mjs';
import { ANIM_CSS } from './anim-css.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DESIGN = join(HERE, '..', '..', 'design', 'mementos-p5');
const ASSETS = join(HERE, '..');
const assetCss = readFileSync(join(ASSETS, 'mementos-assets.css'), 'utf8');
let uid = 0;
function inlineSvg(rel, cls = '') {
  let raw = readFileSync(join(ASSETS, rel), 'utf8').replace(/<\?xml[^>]*\?>/g, '').trim();
  for (const id of [...raw.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])) {
    const nid = `u${++uid}_${id}`;
    raw = raw.replaceAll(`id="${id}"`, `id="${nid}"`).replaceAll(`url(#${id})`, `url(#${nid})`).replaceAll(`href="#${id}"`, `href="#${nid}"`);
  }
  raw = raw.replace(/<svg([^>]*?)\swidth="[^"]*"\sheight="[^"]*"/, '<svg$1');
  return raw.replace(/<svg([^>]*?)>/, (m, a) => `<svg${a.replace(/\s*role="img"/, '').replace(/\s*aria-label="[^"]*"/, '')}${cls ? ` class="${cls}"` : ''} aria-hidden="true" focusable="false">`);
}

const BASE = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
:root{--ink:#0a0a0a;--paper:#f5f1e8;--white:#fff;--red:#e60012;--red-deep:#b00010;--cyan:#35ddf0;--gold:#ffd23f;--meta-paper:#5a5752;--meta-ink:#b8b4ab;--display:Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif;--serif:Georgia,"Times New Roman",serif;--body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:"Courier New",ui-monospace,SFMono-Regular,Menlo,monospace}
html,body{margin:0;padding:0}
body{background:var(--ink);color:var(--paper);font-family:var(--body);font-size:15px;line-height:1.5}
:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;box-shadow:0 0 0 2px var(--ink)}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
code{font-family:var(--mono);font-size:12px;color:var(--red-deep)}
.intro code,.mz-note code,.p.ink code,.capture-inner code{color:var(--gold)}
.wrap{width:1440px;margin:0 auto;padding:24px 40px 40px;position:relative}
.head{display:flex;gap:20px;align-items:flex-start;border-bottom:2px solid var(--red);padding-bottom:16px}
.letter{flex:0 0 auto;width:78px;height:78px;display:grid;place-items:center;background:var(--red);color:var(--white);border:3px solid var(--paper);box-shadow:5px 5px 0 var(--paper);font-family:var(--display);font-size:50px;line-height:1;transform:rotate(-4deg) skewX(-6deg)}
.kicker{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--meta-ink);margin:0 0 7px}
.final-tag{display:inline-block;background:var(--red);color:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--paper);font-family:var(--display);font-size:14px;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;transform:rotate(-1.5deg);margin:0 0 8px}
.h1{font-family:var(--display);font-size:58px;line-height:.92;margin:0;text-transform:uppercase;letter-spacing:.02em;color:var(--white)}
.h1 em{font-family:var(--serif);font-style:italic;color:var(--gold);text-transform:none;font-size:.86em}
.intro{max-width:820px;margin:10px 0 0;color:var(--meta-ink);font-size:15px}
.intro b{color:var(--white)}
.note{flex:0 0 330px;margin-left:auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:12px 14px;transform:rotate(1.2deg)}
.note b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.09em;text-transform:uppercase;color:var(--red-deep);margin-bottom:3px}
.note p{margin:0;font-size:13px;line-height:1.45}
.moves{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0;padding:0}
.moves li{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);padding:6px 11px;font-family:var(--display);font-size:13px;letter-spacing:.06em;text-transform:uppercase}
.moves li:nth-child(2n){transform:rotate(-1.2deg)}
.moves li:nth-child(2n+1){transform:rotate(1deg)}
.foot{margin-top:18px;border-top:2px solid var(--red);padding-top:10px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:var(--mono);font-size:11px;letter-spacing:.05em;color:var(--meta-ink);text-transform:uppercase}
`;

// ===========================================================================
// 25 — WEB FINAL V2
// ===========================================================================
const viewIds = ['today', 'inbox', 'notes', 'projects', 'study', 'calendar', 'profile', 'workspace'];
const railItems = [['today', 'Today', 'today', '3'], ['inbox', 'Inbox', 'inbox', '12'], ['notes', 'Notes', 'notes', '48'], ['projects', 'Projects', 'projects', '4'], ['study', 'Study', 'study', '5 due'], ['calendar', 'Calendar', 'calendar', '31'], ['profile', 'Profile', 'profile', 'LV 12'], ['workspace', 'Workspace', 'workspace', '']];
const rail = railItems.map(([id, label, icon, meta], i) => `<a href="#${id}" class="rail-link" data-view-link="${id}" ${i === 0 ? 'aria-current="page"' : ''}>${inlineSvg(`icons/${icon}.svg`)}<span class="rail-txt">${label}</span>${meta ? `<span class="rail-meta">${meta}</span>` : ''}</a>`).join('');

const holidays = `
<section class="view" data-view="calendar" hidden>
  <div class="cols-2">
    <div class="p paper">
      <div class="p-head"><h3>December 2026</h3><span class="tag gold">MONTH</span></div>
      <div class="minical">
        ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<span class="mc-w ${i === 5 ? 'sat' : i === 6 ? 'sun' : ''}">${d}</span>`).join('')}
        ${(() => { const hol = [8, 25]; const fonts = ['var(--display)', 'var(--serif)', 'var(--body)']; let cells = '<span class="mc-d dim">30</span>'; for (let d = 1; d <= 31; d++) { const dow = new Date(Date.UTC(2026, 11, d)).getUTCDay(); const cls = hol.includes(d) || dow === 0 ? 'red' : dow === 6 ? 'cyan' : 'white'; cells += `<span class="mc-d ${cls}${d === 31 ? ' now' : ''}" style="--rot:${((d * 7) % 11) - 5}deg;font-family:${fonts[d % 3]};font-style:${d % 3 === 1 ? 'italic' : 'normal'};font-weight:${d % 3 === 2 ? '800' : '400'}">${d}</span>`; } return cells + '<span class="mc-d dim">1</span><span class="mc-d dim">2</span><span class="mc-d dim">3</span>'; })()}
      </div>
      <p class="p-note">Digits follow the rule: white weekday, cyan Saturday, red Sunday / holiday. Full proposal: artboard 27.</p>
    </div>
    <div class="col">
      <div class="p ink"><div class="p-head"><h3>Wed 31 · Schedule</h3><span class="tag red">TODAY</span></div>
        <ul class="sched"><li><b>09:00</b><span>Study · 12 cards due</span><i>18 min</i></li><li><b>11:30</b><span>Triage inbox captures</span><i>12 new</i></li><li><b>15:00</b><span>Sprint 14 review</span><i>4 tickets</i></li></ul>
      </div>
      <div class="p paper"><div class="p-head"><h3>Upcoming</h3><span class="tag">JAN</span></div><ul class="sched dark"><li><b>Jan 04</b><span>Project kickoff · Mementos CLI</span><i>Mon</i></li><li><b>Jan 08</b><span>Review flashcards · 32 due</span><i>Fri</i></li></ul></div>
    </div>
  </div>
</section>`;

const viewsHtml = `
<section class="view" data-view="today">
  <div class="cols-2">
    <div class="col">
      <div class="p paper">
        <div class="p-head"><h3>Next up</h3><span class="tag gold">TODAY · WED 31</span></div>
        <div class="task-row"><span class="tickbox" aria-hidden="true"></span><div><b>Study · Zettelkasten deck</b><p>12 cards due · 18 min · FSRS</p></div><span class="tag red">STUDY</span></div>
        <div class="task-row"><span class="tickbox done" aria-hidden="true">✓</span><div><b>Capture triage — 12 items</b><p>4 ready to promote into Notes</p></div><span class="tag">INBOX</span></div>
        <div class="task-row"><span class="tickbox" aria-hidden="true"></span><div><b>Sprint 14 · review tickets</b><p>2 in progress · 1 blocked</p></div><span class="tag gold">SCRUM</span></div>
        <div class="row"><button class="m-btn" type="button">Start study · 18 min</button><span class="mini-tag gold">+12 XP</span></div>
        <div class="bar-row"><span class="bar"><i style="width:64%"></i></span><span class="mono">64% of today's plan</span></div>
      </div>
      <div class="p ink">
        <div class="p-head"><h3>Recent notes</h3><span class="tag">3 OPEN</span></div>
        <ul class="noteslist"><li><b>Zettelkasten workflow</b><span>#study · edited 20 min ago</span></li><li><b>Sprint 14 — scope</b><span>#projects · edited yesterday</span></li><li><b>Mementos agent notes</b><span>#workspace · edited Tue</span></li></ul>
      </div>
    </div>
    <div class="col">
      <div class="p ink">
        <div class="p-head"><h3>Agenda · Wed 31</h3><span class="tag gold">3 EVENTS</span></div>
        <ul class="sched"><li><b>09:00</b><span>Study · 12 reviews due</span><i>18 min</i></li><li><b>11:30</b><span>Triage inbox captures</span><i>12 new</i></li><li><b>15:00</b><span>Sprint 14 · review tickets</span><i>4 tickets</i></li></ul>
      </div>
      <div class="p paper">
        <div class="p-head"><h3>Inbox triage</h3><span class="tag red">12 NEW</span></div>
        <ul class="noteslist dark"><li><b>Reading queue — local-first sync</b><span>captured 2h ago</span></li><li><b>Ticket: JSON export</b><span>capture → project</span></li><li><b>FSRS tuning note</b><span>linked to Study</span></li></ul>
        <div class="row"><span class="mini-tag">TRIAGE</span><span class="mini-tag gold">KEEP</span><span class="mini-tag red">ARCHIVE</span></div>
      </div>
    </div>
  </div>
</section>

<section class="view" data-view="inbox" hidden>
  <div class="cols-2">
    <div class="p paper"><div class="p-head"><h3>Inbox · 12 captures</h3><span class="tag red">TRIAGE</span></div>
      <ul class="noteslist dark"><li><b>Reading queue — local-first sync</b><span>note · captured 2h ago</span></li><li><b>Ticket: JSON export</b><span>promote → Projects</span></li><li><b>"Deformed type" reference</b><span>photo · Workshop</span></li><li><b>FSRS tuning note</b><span>link → Study deck</span></li></ul>
      <div class="row"><span class="mini-tag">TRIAGE</span><span class="mini-tag gold">KEEP</span><span class="mini-tag red">ARCHIVE</span></div>
    </div>
    <div class="p ink"><div class="p-head"><h3>Preview</h3><span class="tag gold">CAPTURE</span></div><p class="ink-copy"><b>Reading queue — local-first sync</b></p><p class="ink-copy">Keep captures one-tap; sorting can wait. Three things to promote this week: sync model, export ticket, FSRS tuning.</p><div class="row"><span class="mini-tag paper">#reading</span><span class="mini-tag paper">#sync</span></div></div>
  </div>
</section>

<section class="view" data-view="notes" hidden>
  <div class="cols-3">
    <div class="p ink"><div class="p-head"><h3>Collections</h3><span class="tag">48</span></div><ul class="noteslist"><li><b>Study</b><span>18 notes</span></li><li><b>Projects</b><span>14 notes</span></li><li><b>Workspace</b><span>9 notes</span></li><li><b>Inbox</b><span>7 notes</span></li></ul></div>
    <div class="p paper"><div class="p-head"><h3>Zettelkasten workflow</h3><span class="tag gold">EDITING</span></div><div class="editor"><p class="mono">#study · updated 20 min ago</p><h4>Capture first, organize later</h4><p>Permanent notes are written in your own words and linked to at least one existing note. Fleeting captures stay in the inbox until triage.</p><p>Review prompts convert into flashcards linked back to the source note — the note keeps its identity.</p></div><div class="row"><span class="mini-tag paper">#study</span><span class="mini-tag paper">#method</span><span class="mini-tag paper">#zettel</span></div></div>
    <div class="p ink"><div class="p-head"><h3>Inspector</h3><span class="tag">PROPS</span></div><ul class="noteslist"><li><b>Backlinks</b><span>4 notes</span></li><li><b>Flashcards</b><span>12 linked</span></li><li><b>Project</b><span>none</span></li></ul></div>
  </div>
</section>

<section class="view" data-view="projects" hidden>
  <div class="viewhead"><span class="vtab">Overview</span><span class="vtab">Notes</span><span class="vtab on">Issues</span><span class="vtab">Roadmap</span><span class="vtab">Activity</span><span class="vtab">Settings</span><span class="vlens on">Board</span><span class="vlens">Backlog</span><span class="vlens">Roadmap</span><span class="vlens">Ticket</span></div>
  <div class="cols-4">
    <div class="p ink"><div class="p-head"><h3>Backlog</h3><span class="tag">3</span></div><ul class="tickets"><li><b>JSON export</b><span>SPK-09 · M · note API</span></li><li><b>Weekly review template</b><span>SPK-08 · S · workspace</span></li><li><b>Offline queue</b><span>SPK-06 · M · sync</span></li></ul></div>
    <div class="p paper"><div class="p-head"><h3>Ready</h3><span class="tag">2</span></div><ul class="tickets dark"><li><b>Agent tool scopes</b><span>SPK-13 · L · auth</span></li><li><b>Icon raster export</b><span>SPK-15 · S · design</span></li></ul></div>
    <div class="p paper" style="box-shadow:6px 6px 0 var(--gold)"><div class="p-head"><h3>In Progress</h3><span class="tag red">WIP 2 / 3</span></div><ul class="tickets dark"><li style="box-shadow:0 0 0 2px var(--cyan),3px 3px 0 var(--gold)"><div class="tr-top"><b>P5 asset system</b><span class="hazard">BLOCKED</span></div><span>SPK-14 · L · design</span></li><li><b>FSRS tuning</b><span>SPK-12 · M · study</span></li></ul><p class="p-note">WIP limit 3 · explicit text counter, never colour alone.</p></div>
    <div class="p ink"><div class="p-head"><h3>Review</h3><span class="tag gold">WIP 2 / 3</span></div><ul class="tickets"><li><b>Bottom nav spec</b><span>SPK-11 · S · mobile</span></li><li><b>Study modes</b><span>SPK-16 · M · study</span></li></ul></div>
  </div>
</section>

<section class="view" data-view="study" hidden>
  <div class="vmodes" aria-label="Session modes"><span class="vmode on">Review</span><span class="vmode">Quiz</span><span class="vmode">Free recall</span><span class="vmode">Practice</span><span class="vmode">Focus</span><span class="vmode">Mixed</span><span class="vmode">Exam sim</span></div>
  <div class="cols-2">
    <div class="p paper"><div class="p-head"><h3>Session preview · Review</h3><span class="tag gold">FSRS</span></div>
      <p class="flash-src">${inlineSvg('icons/link.svg')} FSRS scheduler · ch. 3 · p. 142</p>
      <div class="flash"><span class="mini-tag">QUESTION 1 / 12</span><p>What makes a note "<i>permanent</i>" in a Zettelkasten workflow?</p></div>
      <div class="row"><button class="m-btn m-btn--secondary" type="button" id="s25Reveal" aria-expanded="false" aria-controls="s25Ans">Reveal answer</button></div>
      <div class="flash-ans" id="s25Ans" hidden><b>Answer:</b> written in your own words and linked to at least one existing note.</div>
      <div class="row ratings"><span class="rate r1">AGAIN<i>1d · 0 XP</i></span><span class="rate r2">HARD<i>3d · 4 XP</i></span><span class="rate r3">GOOD<i>7d · 8 XP</i></span><span class="rate r4">EASY<i>14d · 12 XP</i></span></div>
      <p class="p-note">Active recall · spaced repetition · practice testing · self-explanation · interleaving. No XP for time spent.</p></div>
    <div class="col"><div class="p ink"><div class="p-head"><h3>Deck health</h3><span class="tag gold">78% MATURE</span></div><div class="bar-row"><span class="bar"><i style="width:78%;background:var(--gold)"></i></span><span class="mono">78%</span></div><p class="p-note light">5 leech cards · progress from review records, never time spent.</p></div>
      <div class="p paper"><div class="p-head"><h3>Progress by topic</h3><span class="tag">3 DECKS</span></div><div class="bar-row"><span class="bar"><i style="width:82%"></i></span><span class="mono">Retention 82%</span></div><div class="bar-row"><span class="bar"><i style="width:71%"></i></span><span class="mono">Recall 71%</span></div><div class="bar-row"><span class="bar"><i style="width:64%"></i></span><span class="mono">Practice 64%</span></div></div></div>
  </div>
</section>

${holidays}

<section class="view" data-view="profile" hidden>
  <div class="pv-wrap">
    <div class="p paper pv-id"><span class="tag gold">DOSSIER · ARTBOARD 29</span>
      <h3 class="pv-name">A. Rivera</h3>
      <p class="pv-sub">@arivera · LV 12 · Seeker · age 30</p>
      <div class="pv-chip"><b>Birthday</b><span>14 March 1996</span></div>
      <div class="pv-chip"><b>Timezone</b><span>Buenos Aires · GMT−3</span></div>
      <div class="pv-chip"><b>Member since</b><span>Jan 2026 · private local-first</span></div>
      <div class="row"><button class="m-btn" type="button">Edit profile</button></div>
      <p class="p-note">Name, handle, birthday, age, timezone and bio are editable; full interactive prototype in artboard 29.</p>
    </div>
    <div class="pv-cmd">
      <div class="pv-menu" role="tablist" aria-orientation="vertical" aria-label="Profile sections">
        <button class="pv-tab is-active" type="button" role="tab" id="pv25-tab-identity" aria-controls="pv25-panel-identity" aria-selected="true" data-pv25="identity">${inlineSvg('icons/profile.svg')}<span>Identity</span></button>
        <button class="pv-tab" type="button" role="tab" id="pv25-tab-attributes" aria-controls="pv25-panel-attributes" aria-selected="false" tabindex="-1" data-pv25="attributes">${inlineSvg('icons/star.svg')}<span>Attributes</span></button>
        <button class="pv-tab" type="button" role="tab" id="pv25-tab-progression" aria-controls="pv25-panel-progression" aria-selected="false" tabindex="-1" data-pv25="progression">${inlineSvg('icons/spark.svg')}<span>Progression</span></button>
        <button class="pv-tab" type="button" role="tab" id="pv25-tab-medals" aria-controls="pv25-panel-medals" aria-selected="false" tabindex="-1" data-pv25="medals">${inlineSvg('icons/flag.svg')}<span>Medals</span></button>
        <button class="pv-tab" type="button" role="tab" id="pv25-tab-ledger" aria-controls="pv25-panel-ledger" aria-selected="false" tabindex="-1" data-pv25="ledger">${inlineSvg('icons/list.svg')}<span>Ledger</span></button>
      </div>
      <div class="pv-detail">
        <div class="p paper" role="tabpanel" id="pv25-panel-identity" aria-labelledby="pv25-tab-identity" data-pv25p="identity"><div class="p-head"><h3>Identity</h3><span class="tag">PROFILE DATA</span></div><dl class="pv-facts"><div><dt>Display name</dt><dd>A. Rivera</dd></div><div><dt>Handle</dt><dd>@arivera</dd></div><div><dt>Birthday</dt><dd>14 March 1996</dd></div><div><dt>Age</dt><dd>30 (derived)</dd></div><div><dt>Timezone</dt><dd>Buenos Aires · GMT−3</dd></div><div><dt>Member since</dt><dd>Jan 2026</dd></div></dl><div class="row"><button class="m-btn" type="button">Edit profile</button></div><p class="p-note">Birthday derives age automatically; profile data stays private to this workspace.</p></div>
        <div class="p paper" role="tabpanel" id="pv25-panel-attributes" aria-labelledby="pv25-tab-attributes" data-pv25p="attributes" hidden><div class="p-head"><h3>Attributes</h3><span class="tag">5 SKILLS</span></div><ul class="pv-skills"><li><b>Knowledge</b><span class="bar"><i style="width:72%"></i></span>72</li><li><b>Recall</b><span class="bar"><i style="width:58%"></i></span>58</li><li><b>Practice</b><span class="bar"><i style="width:64%"></i></span>64</li><li><b>Craft</b><span class="bar"><i style="width:46%"></i></span>46</li><li><b>Consistency</b><span class="bar"><i style="width:81%"></i></span>81</li></ul><p class="p-note">Skills come from the append-only XP ledger; ranks never claim mastery.</p></div>
        <div class="p paper" role="tabpanel" id="pv25-panel-progression" aria-labelledby="pv25-tab-progression" data-pv25p="progression" hidden><div class="p-head"><h3>Progression</h3><span class="tag gold">1,240 XP</span></div><div class="lv-row"><span class="big-lv">${inlineSvg('numbers/ink-1.svg')}${inlineSvg('numbers/ink-2.svg')}</span><div><b>LV 12 → 13 · Seeker</b><p class="p-note">240 XP to go · 4-day streak · level curve 100 + 50(L−1) + 10(L−1)².</p></div></div><div class="bar-row"><span class="bar"><i style="width:72%;background:var(--gold)"></i></span><span class="mono">72% · +12 XP</span></div><p class="p-note">No XP loss, no streak guilt; progression can be turned off in Settings.</p></div>
        <div class="p paper" role="tabpanel" id="pv25-panel-medals" aria-labelledby="pv25-tab-medals" data-pv25p="medals" hidden><div class="p-head"><h3>Medals</h3><span class="tag gold">3 OF 5</span></div><div class="pv-medals"><div class="on"><b>First light</b><span>Jan 2026</span></div><div class="on"><b>7-day scholar</b><span>Feb 2026</span></div><div class="on"><b>Clean sweep</b><span>Nov 2026</span></div></div><p class="p-note">Locked medals show honest progress (30-day streak 18/30 · Scribe at LV 13).</p></div>
        <div class="p paper" role="tabpanel" id="pv25-panel-ledger" aria-labelledby="pv25-tab-ledger" data-pv25p="ledger" hidden><div class="p-head"><h3>Ledger</h3><span class="tag">APPEND-ONLY</span></div><ul class="noteslist dark"><li><b>+12 Review · Easy</b><span>Wed 31 · 08:42</span></li><li><b>+30 Ticket done · M</b><span>Tue 30 · 17:10</span></li><li><b>+8 Review · Good</b><span>Tue 30 · 08:05</span></li><li><b>0 Review · Again</b><span>Tue 30 · 08:04 · no penalty</span></li></ul><p class="p-note">Idempotent awards from canonical events; agents never self-claim XP.</p></div>
      </div>
    </div>
  </div>
</section>

<section class="view" data-view="workspace" hidden>
  <div class="cols-2">
    <div class="p ink"><div class="p-head"><h3>Spaces</h3><span class="tag gold">3 ACTIVE</span></div><ul class="noteslist"><li><b>Personal workspace</b><span>this device · synced</span></li><li><b>Agents</b><span>2 tools online · scoped access</span></li><li><b>Templates</b><span>6 workspace templates</span></li></ul></div>
    <div class="p paper"><div class="p-head"><h3>Agent activity</h3><span class="tag red">READ-ONLY</span></div><p class="p-note">Agents use the same API and permissions as you. Reads are open; writes require explicit authorization.</p><div class="row"><span class="mini-tag paper">#api</span><span class="mini-tag paper">#markdown</span><span class="mini-tag gold">EXPORT</span></div></div>
  </div>
</section>`;

const WEB_REL = `<div class="cs-rel"><h4>Relate &amp; tag</h4><div class="cs-row"><label class="cs-field"><span class="cs-lbl">Project</span><select><option>No project</option><option>Mementos 2.0</option><option selected>Sprint 14</option><option>Personal</option></select></label><label class="cs-field"><span class="cs-lbl">Notebook / deck</span><select><option>No notebook</option><option selected>Zettelkasten</option><option>TypeScript patterns</option><option>Linear algebra</option></select></label></div><label class="cs-field"><span class="cs-lbl">Tags</span><input type="text" placeholder="design, mobile"></label></div>`;
const WEB_DATE = `<div class="cs-row"><label class="cs-field"><span class="cs-lbl">Date</span><input type="date" value="2026-12-31"></label><label class="cs-field"><span class="cs-lbl">Time</span><input type="time" value="09:00"></label></div><label class="cs-sync"><input type="checkbox" checked><span><b>Sync to Calendar</b>Calendar event · Wed 31 Dec, 09:00</span></label>`;
const WEB_TYPES = [
  { id: 'quick', label: 'Quick note', icon: 'edit', primary: true, title: 'Quick note', submit: 'Save to Inbox', hint: 'Lands in Inbox · triage later; can be promoted to a note, task or study card.', fields: `<label class="cs-field"><span class="cs-lbl">Quick note</span><textarea placeholder="Write a thought, paste a link…">Read queue — local-first sync notes…</textarea></label>${WEB_REL}` },
  { id: 'note', label: 'Note', icon: 'notes', title: 'Note', submit: 'Create note', fields: `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" value="Sprint 14 — scope"></label><label class="cs-field"><span class="cs-lbl">Body</span><textarea placeholder="Markdown…">2 in progress · 1 blocked · review Wednesday.</textarea></label>${WEB_REL}` },
  { id: 'checklist', label: 'Checklist', icon: 'list', title: 'Checklist', submit: 'Create checklist', fields: `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" placeholder="List title"></label><label class="cs-field"><span class="cs-lbl">Items — one per line</span><textarea>- [ ] Triage inbox captures&#10;- [ ] Review 12 cards&#10;- [ ] Prep Sprint 14 demo</textarea></label>${WEB_REL}` },
  { id: 'task', label: 'Task', icon: 'check', title: 'Task', submit: 'Create task', fields: `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" value="Ship P5 asset system"></label><label class="cs-field"><span class="cs-lbl">Details</span><textarea placeholder="Optional context…"></textarea></label>${WEB_DATE}${WEB_REL}` },
  { id: 'reminder', label: 'Reminder', icon: 'bell', title: 'Reminder', submit: 'Save reminder', hint: 'Reminders with date + time sync to Calendar; choose Project / Notebook and tags so it lands in context.', fields: `<label class="cs-field"><span class="cs-lbl">Remind me about</span><input type="text" value="Study block — FSRS scheduler"></label>${WEB_DATE}${WEB_REL}` },
  { id: 'study', label: 'Study card', icon: 'study', title: 'Study card', submit: 'Create card', hint: 'Agent-generated cards stay DRAFT until reviewed; source reference links back to the note.', fields: `<label class="cs-field"><span class="cs-lbl">Front · question</span><textarea placeholder="Question or cue…">What makes a note “permanent” in a Zettelkasten workflow?</textarea></label><label class="cs-field"><span class="cs-lbl">Back · answer</span><textarea placeholder="Answer…">Written in your own words and linked to at least one existing note.</textarea></label>${WEB_REL}` }
];
function webForm(t, show = false) {
  return `<form class="cs-form" data-cs-type="${t.id}"${show ? '' : ' hidden'}>
    <div class="cs-head"><span class="ic">${inlineSvg('icons/' + t.icon + '.svg')}</span><div class="ttl"><span class="cs-kicker">NEW · ${t.id.toUpperCase()}</span><h3>${t.title}</h3></div><button class="cs-x" type="button" data-new-close aria-label="Close">×</button></div>
    <div class="cs-body">${t.fields}${t.hint ? '' : ''}</div>
    <div class="cs-foot"><span class="cs-status" role="status"></span><button class="m-btn m-btn--secondary" type="button" data-new-close>Cancel</button><button class="m-btn" type="submit">${t.submit}</button></div>
    ${t.hint ? `<p class="cs-hint">${t.hint}</p>` : ''}
  </form>`;
}
const art25 = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Final proposal v2 (web)</title>
<style>
${BASE}
${assetCss}
.stage{position:relative;width:1360px;height:820px;margin:16px auto 0;border:2px solid var(--paper);overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.stage-bg{position:absolute;inset:0;background:url('../../assets/backgrounds/bg-today-subway-wide.png') center/cover no-repeat;transition:background-image 200ms ease}
.stage-scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,10,10,.94) 0%,rgba(10,10,10,.86) 22%,rgba(10,10,10,.70) 55%,rgba(10,10,10,.40) 100%)}
.app{position:absolute;inset:0;display:grid;grid-template-columns:270px 1fr;grid-template-rows:minmax(0,1fr);transition:grid-template-columns 160ms ease}
.stage.collapsed .app{grid-template-columns:76px 1fr}
.rail{position:relative;z-index:3;background:rgba(10,10,10,.94);border-right:2px solid var(--paper);padding:16px 12px 14px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.brand{display:flex;align-items:center;gap:10px;border-bottom:2px solid var(--red);padding-bottom:10px;min-height:56px}
.brand svg{width:44px;height:44px;flex:0 0 auto}
.brand b{font-family:var(--display);font-size:25px;letter-spacing:.06em;text-transform:uppercase;line-height:1;transform:rotate(-2deg)}
.brand b em{font-family:var(--serif);font-style:italic;text-transform:none;color:var(--gold)}
.stage.collapsed .brand b{display:none}
.side-toggle{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:6px 10px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);font-family:var(--display);font-size:13px;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transform:skewX(-6deg)}
.side-toggle:hover{box-shadow:5px 5px 0 var(--red)}
.stage.collapsed .side-toggle span{display:none}
.rail-links{display:flex;flex-direction:column;gap:5px}
.rail-link{display:flex;align-items:center;gap:10px;min-height:44px;padding:7px 10px;color:var(--paper);text-decoration:none;font-family:var(--display);font-size:18px;letter-spacing:.05em;text-transform:uppercase;border:2px solid transparent;transform:skewX(-4deg);position:relative}
.rail-link svg{width:22px;height:22px;flex:0 0 auto}
.rail-link:hover{background:var(--paper);color:var(--ink);border-color:var(--ink);box-shadow:4px 4px 0 var(--red)}
.rail-link[aria-current="page"]{background:var(--red);color:var(--white);border-color:var(--ink);box-shadow:4px 4px 0 var(--paper)}
.rail-link:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.rail-link .rail-txt{transform:skewX(4deg)}
.rail-meta{margin-left:auto;font-family:var(--mono);font-size:10.5px;letter-spacing:.05em}
.stage.collapsed .rail-txt,.stage.collapsed .rail-meta{display:none}
.stage.collapsed .rail-link{justify-content:center;padding:8px 4px}
.rail-foot{margin-top:auto;border-top:2px solid rgba(245,241,232,.25);padding-top:10px;display:flex;align-items:center;gap:10px}
.rail-foot .who{display:flex;flex-direction:column;font-family:var(--mono);font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--meta-ink);line-height:1.4}
.stage.collapsed .rail-foot .who{display:none}
.rail-foot .who b{color:var(--paper);font-size:12.5px}
.main{position:relative;z-index:2;display:flex;flex-direction:column;min-width:0}
.topbar{display:flex;align-items:center;gap:14px;padding:14px 22px 0;min-height:66px}
.stamp{flex:0 0 auto;display:grid;grid-template-rows:auto auto;background:var(--paper);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);transform:rotate(-2deg);text-align:center;overflow:hidden;width:64px}
.stamp .m{background:var(--red);color:var(--white);font-family:var(--display);font-size:11px;letter-spacing:.1em;padding:2px 4px}
.stamp .d{font-family:var(--display);font-size:24px;line-height:1;color:var(--ink);padding:2px 4px 3px}
.stamp .w{background:var(--ink);color:var(--paper);font-family:var(--display);font-size:10px;letter-spacing:.14em;padding:1px 4px}
.page-sticker{font-family:var(--display);font-size:26px;letter-spacing:.04em;text-transform:uppercase;line-height:1;padding:8px 16px 6px;background:var(--red);color:var(--white);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--paper);transform:skewX(-8deg) rotate(-1deg)}
.top-actions{margin-left:auto;display:flex;align-items:center;gap:10px}
.search{display:flex;align-items:center;gap:8px;min-height:44px;width:300px;padding:6px 12px;background:rgba(10,10,10,.86);border:2px solid var(--paper);color:var(--meta-ink);font-family:var(--mono);font-size:12px;transform:skewX(-4deg);white-space:nowrap}
.search span{overflow:hidden;text-overflow:ellipsis}
.search svg{width:18px;height:18px;color:var(--paper)}
.search kbd{margin-left:auto;font-family:var(--mono);font-size:10.5px;color:var(--paper);border:1.5px solid var(--meta-ink);padding:0 5px}
.top-actions .m-btn{min-height:44px;padding:8px 16px;font-size:14px}
.top-actions .m-fab{width:44px;height:44px;transform:none;clip-path:none;border-radius:50%}
.top-actions .m-fab svg{width:20px;height:20px}
.viewhost{flex:1;overflow:hidden;padding:16px 22px 18px;position:relative}
.view{height:100%;overflow:hidden}
.view h3{margin:0;font-family:var(--display);font-size:22px;letter-spacing:.05em;text-transform:uppercase;line-height:1}
.cols-2{display:grid;grid-template-columns:1.12fr 1fr;gap:16px;height:100%;align-content:start}
.cols-3{display:grid;grid-template-columns:0.82fr 1.36fr 0.82fr;gap:16px;height:100%;align-content:start}
.col{display:flex;flex-direction:column;gap:16px;min-width:0}
.p{border:2px solid var(--ink);padding:14px 16px;position:relative;min-width:0}
.p.paper{background:var(--paper);color:var(--ink);box-shadow:6px 6px 0 var(--red)}
.p.ink{background:rgba(10,10,10,.93);color:var(--paper);border-color:var(--paper);box-shadow:6px 6px 0 var(--gold)}
.p.red{background:var(--red-deep);color:var(--white);border-color:var(--ink);box-shadow:6px 6px 0 var(--ink)}
.p-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border-bottom:2px solid currentColor;padding-bottom:8px;margin-bottom:10px}
.p-head.light h3{color:var(--white)}
.tag{font-family:var(--mono);font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;background:var(--ink);color:var(--paper);padding:3px 7px;white-space:nowrap}
.tag.gold{background:var(--gold);color:var(--ink)}
.tag.red{background:var(--red);color:var(--white)}
.tag.paper{background:var(--paper);color:var(--ink)}
.p-note{margin:8px 0 0;font-size:12.5px;line-height:1.42;color:var(--meta-paper)}
.p-note.light{color:var(--meta-ink)}
.p.paper .p-note{color:var(--meta-paper)}
.p.ink .p-note,.p.ink .noteslist li b{color:var(--paper)}
.task-row{display:flex;gap:12px;align-items:flex-start;padding:9px 0;border-bottom:1px dashed rgba(90,87,82,.35)}
.task-row b{display:block;font-size:14.5px}
.task-row p{margin:2px 0 0;font-size:12px;color:var(--meta-paper)}
.task-row .tag{margin-left:auto;flex:0 0 auto}
.tickbox{width:22px;height:22px;flex:0 0 auto;border:2px solid var(--ink);background:var(--white);display:grid;place-items:center;font-size:13px;font-weight:900;margin-top:1px}
.tickbox.done{background:var(--ink);color:var(--gold)}
.bar-row{display:flex;align-items:center;gap:10px;margin-top:10px}
.bar{flex:1;height:14px;background:rgba(10,10,10,.12);border:2px solid currentColor;display:block;padding:1px}
.bar i{display:block;height:100%;background:var(--red)}
.mono{font-family:var(--mono);font-size:11px;letter-spacing:.04em;text-transform:uppercase}
.noteslist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.noteslist li{border-left:4px solid var(--red);padding:2px 0 2px 10px;display:flex;flex-direction:column}
.p.ink .noteslist li{border-left-color:var(--gold)}
.noteslist b{font-size:13.5px}
.noteslist span{font-family:var(--mono);font-size:10.5px;color:var(--meta-paper);letter-spacing:.03em}
.p.ink .noteslist span{color:var(--meta-ink)}
.noteslist.dark b{font-size:14px}
.red-copy{margin:0;font-size:13.5px;line-height:1.45;color:var(--white)}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.mini-tag{font-family:var(--mono);font-size:10.5px;font-weight:700;letter-spacing:.07em;background:var(--ink);color:var(--paper);padding:3px 8px}
.mini-tag.gold{background:var(--gold);color:var(--ink)}
.mini-tag.red{background:var(--red);color:var(--white)}
.mini-tag.paper{background:var(--paper);color:var(--ink);border:1.5px solid var(--ink)}
.editor h4{font-family:var(--display);font-size:20px;letter-spacing:.03em;margin:8px 0 6px;color:var(--red-deep)}
.editor p{margin:0 0 8px;font-size:13px;line-height:1.5}
.editor .mono{color:var(--meta-paper);margin-bottom:4px}
.sched{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px}
.sched li{display:flex;align-items:baseline;gap:12px;border-bottom:1px dashed rgba(245,241,232,.25);padding-bottom:7px;font-size:13px}
.sched.dark li{border-bottom-color:rgba(10,10,10,.25);color:var(--ink)}
.sched b{font-family:var(--mono);font-size:12px;min-width:52px}
.sched i{margin-left:auto;font-family:var(--mono);font-size:10.5px;font-style:normal;opacity:.75;white-space:nowrap}
.minical{display:grid;grid-template-columns:repeat(7,1fr);gap:5px 4px;text-align:center}
.mc-w{font-family:var(--mono);font-size:10px;letter-spacing:.05em;color:var(--meta-paper)}
.mc-w.sat{color:#0a6b78}
.mc-w.sun{color:var(--red-deep)}
.mc-d{display:inline-block;transform:rotate(var(--rot,0deg));font-size:28px;line-height:1;color:var(--ink);padding:2px 0}
.mc-d.white{color:var(--ink)}
.mc-d.cyan{color:#0a6b78}
.mc-d.red{color:var(--red-deep)}
.mc-d.dim{opacity:.25}
.mc-d.now{color:var(--ink);background:var(--gold);border:2px solid var(--red);box-shadow:3px 3px 0 var(--ink);transform:rotate(-3deg)}
.tickets{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.tickets li{border:2px solid var(--ink);padding:9px 11px;display:flex;flex-direction:column;gap:3px;background:var(--paper);color:var(--ink);box-shadow:3px 3px 0 var(--ink)}
.p.ink .tickets li{background:var(--ink);color:var(--paper);border-color:var(--paper);box-shadow:3px 3px 0 var(--red)}
.tickets b{font-size:14px}
.tickets span{font-family:var(--mono);font-size:10.5px;letter-spacing:.04em;opacity:.78}
.flash{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:18px 18px 20px;margin-bottom:12px;position:relative;min-height:148px;display:flex;flex-direction:column;gap:10px}
.flash p{margin:0;font-family:var(--display);font-size:26px;line-height:1.06;letter-spacing:.02em;text-transform:uppercase}
.flash p i{font-family:var(--serif);text-transform:none;color:var(--red-deep);font-size:1.05em}
.ratings{gap:10px}
.rate{font-family:var(--display);font-size:16px;letter-spacing:.05em;padding:7px 12px 5px;border:2px solid var(--ink);transform:skewX(-8deg)}
.rate.r1{background:var(--red-deep);color:var(--white)}
.rate.r2{background:var(--red);color:var(--white)}
.rate.r3{background:var(--gold);color:var(--ink)}
.rate.r4{background:var(--cyan);color:var(--ink)}
.stat-row{display:flex;align-items:baseline;gap:10px;padding:6px 0;border-bottom:1px dashed rgba(90,87,82,.35)}
.stat-row b{font-family:var(--display);font-size:38px;line-height:1;color:var(--red-deep)}
.stat-row span{font-family:var(--mono);font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--meta-paper)}
.lv-row{display:flex;align-items:center;gap:16px}
.big-lv{display:flex;align-items:center;flex:0 0 auto}
.big-lv svg{height:74px;width:auto}
.lv-row b{font-size:15px}
.skills{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.skills label{display:flex;align-items:center;gap:10px;font-family:var(--mono);font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--ink)}
.skills .bar{max-width:220px}
.capture-sheet{position:absolute;inset:0;z-index:9;display:grid;place-items:center;background:rgba(10,10,10,.82);backdrop-filter:blur(6px) saturate(.7)}
.capture-card{width:620px;background:url('../../assets/backgrounds/bg-capture-zap-wide.png') right center/cover no-repeat #0a0a0a;border:2px solid var(--paper);box-shadow:8px 8px 0 var(--red);position:relative;overflow:hidden}
.capture-card .cc-scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,10,10,.94),rgba(10,10,10,.7))}
.capture-inner{position:relative;z-index:2;padding:18px 20px 20px;display:flex;flex-direction:column;gap:10px}
.capture-inner h3{margin:0;font-family:var(--display);font-size:28px;letter-spacing:.05em;text-transform:uppercase;color:var(--white)}
.capture-inner p{margin:0;font-size:13px;color:var(--meta-ink)}
.capture-inner textarea{width:100%;min-height:108px;resize:none;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);font-family:var(--body);font-size:14px;padding:10px 12px}
.capture-inner textarea:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.capture-actions{display:flex;gap:10px;justify-content:flex-end}
.proposal-tag{display:inline-block;background:var(--gold);color:var(--ink);font-family:var(--mono);font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:3px 8px;margin-left:10px;vertical-align:middle}
/* profile 25 compact command menu */
.pv-wrap{display:grid;grid-template-columns:320px 1fr;gap:14px;height:100%}
.pv-id{display:flex;flex-direction:column;gap:9px;min-width:0}
.pv-name{margin:0;font-family:var(--display);font-size:46px;line-height:.9;letter-spacing:.02em;text-transform:uppercase;color:var(--ink);text-shadow:3px 3px 0 var(--red);transform:rotate(-1deg)}
.pv-sub{margin:0;font-family:var(--mono);font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.pv-chip{border-bottom:1px dashed rgba(90,87,82,.45);padding-bottom:4px}
.pv-chip b{display:block;font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper);font-weight:400}
.pv-chip span{font-size:14px;font-weight:700}
.pv-cmd{display:grid;grid-template-columns:236px 1fr;gap:12px;align-items:start;min-width:0}
.pv-menu{display:flex;flex-direction:column;gap:8px}
.pv-tab{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 8px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);font-family:var(--display);font-size:19px;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;text-align:left;transform:rotate(-1deg) skewX(-5deg)}
.pv-tab:nth-child(2n){transform:rotate(.8deg) skewX(-5deg);margin-left:8px}
.pv-tab svg{width:24px;height:24px;padding:3px;background:var(--red);color:var(--white);border:2px solid var(--ink);box-sizing:border-box;transform:skewX(5deg);flex:0 0 auto}
.pv-tab span{transform:skewX(5deg)}
.pv-tab.is-active{background:var(--red);color:var(--white);box-shadow:0 0 0 3px var(--cyan),5px 5px 0 var(--gold);transform:rotate(0) skewX(-5deg)}
.pv-tab.is-active svg{background:var(--ink);color:var(--gold);border-color:var(--paper)}
.pv-detail .p{min-height:330px;padding:12px 14px}
.pv-facts{display:grid;grid-template-columns:1fr 1fr;gap:7px 14px;margin:0}
.pv-facts div{border-bottom:1px dashed rgba(90,87,82,.45);padding-bottom:5px}
.pv-facts dt{font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.pv-facts dd{margin:2px 0 0;font-size:14px;font-weight:700}
.pv-skills{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;font-family:var(--mono);font-size:11px;letter-spacing:.04em;text-transform:uppercase}
.pv-skills li{display:flex;align-items:center;gap:9px}
.pv-skills b{min-width:92px;font-family:var(--body);font-size:13px;text-transform:none;letter-spacing:0}
.pv-skills .bar{height:12px;flex:1}
.pv-medals{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.pv-medals div{border:2px solid var(--ink);padding:8px;background:var(--white);box-shadow:3px 3px 0 var(--ink);font-size:12px}
.pv-medals div.on{background:var(--ink);color:var(--paper);box-shadow:3px 3px 0 var(--gold)}
.pv-medals b{display:block;font-family:var(--display);font-size:15px;letter-spacing:.04em;text-transform:uppercase;line-height:1.05}
.pv-medals span{font-family:var(--mono);font-size:8.5px;letter-spacing:.04em;text-transform:uppercase}
/* projects lenses */
.cols-4{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;height:100%;align-content:start}
.viewhead{display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
.vtab{font-family:var(--display);font-size:14px;letter-spacing:.05em;text-transform:uppercase;padding:5px 10px 4px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);transform:rotate(-1deg)}
.vtab.on{background:var(--red);color:var(--white);box-shadow:0 0 0 2px var(--cyan),3px 3px 0 var(--gold);transform:none}
.vlens{font-family:var(--mono);font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:4px 8px;border:2px solid var(--paper);color:var(--paper);background:var(--ink);transform:skewX(-6deg)}
.vlens.on{background:var(--red);color:var(--white);border-color:var(--ink);box-shadow:2px 2px 0 var(--paper)}
.tickets li .tr-top{display:flex;align-items:center;gap:6px;justify-content:space-between}
.tickets li .hazard{font-family:var(--mono);font-size:8px;font-weight:700;padding:1px 4px 1px 9px;color:var(--ink);background:var(--gold);background-image:repeating-linear-gradient(135deg,var(--red) 0 3px,var(--ink) 3px 6px);background-size:6px 100%;background-repeat:no-repeat;background-position:left;border:1.5px solid var(--ink)}
/* study modes */
.vmodes{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
.vmode{font-family:var(--display);font-size:14px;letter-spacing:.04em;text-transform:uppercase;padding:5px 10px 4px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink)}
.vmode.on{background:var(--red);color:var(--white);box-shadow:2px 2px 0 var(--gold);transform:rotate(-2deg)}
.rate i{display:block;font-family:var(--mono);font-size:8.5px;font-style:normal;letter-spacing:.02em;margin-top:2px}
.flash-src{display:flex;align-items:center;gap:6px;font-family:var(--mono);font-size:9.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--meta-paper);margin:0 0 8px}
.flash-src svg{width:13px;height:13px}
.flash-ans{margin-top:10px;background:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--gold);padding:8px 10px;font-size:13px;line-height:1.45}
.view[data-view="study"] .flash{min-height:110px;padding:12px 14px}
.view[data-view="study"] .flash p{font-size:21px}
.view[data-view="study"] .vmodes{margin-bottom:6px}
.view[data-view="study"] .cols-2, .view[data-view="projects"] .cols-4{height:auto;align-content:start}
.view[data-view="projects"] .cols-4 .p{padding:10px 11px}
.view[data-view="projects"] .tickets li{padding:7px 9px}
.view[data-view="projects"] .cols-4 .p-note{display:none}
/* Web new-creation menu + dialog (matches mobile Notes FAB menu / create sheet) */
.top-actions{position:relative}
.new-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 15px;background:var(--red);color:var(--white);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);font-family:var(--display);font-size:15px;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;transition:transform 140ms ease,box-shadow 140ms ease,background-color 140ms ease,color 140ms ease}
.new-btn:hover{transform:translateY(-2px) rotate(-1deg);box-shadow:6px 6px 0 var(--ink);background:#f01426}
.new-btn:active{transform:translate(1px,1px);box-shadow:2px 2px 0 var(--ink)}
.new-btn:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.new-btn .nb-ic{display:grid;place-items:center;width:18px;height:18px}
.new-btn .nb-ic svg{width:17px;height:17px;display:block}
.new-btn .nb-open{display:none}
.new-btn.is-open{background:var(--ink);color:var(--white);box-shadow:4px 4px 0 var(--gold)}
.new-btn.is-open .nb-closed{display:none}
.new-btn.is-open .nb-open{display:grid}
.new-menu{position:absolute;top:56px;right:88px;width:356px;z-index:30;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:6px 6px 0 var(--red);padding:11px 12px 10px;transform:rotate(.5deg)}
.new-menu[hidden]{display:none!important}
.new-menu-k{display:block;font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--red-deep);margin-bottom:8px}
.new-menu-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px 8px}
.new-action{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:6px 3px 5px;background:transparent;border:0;cursor:pointer;transition:transform 140ms ease}
.new-action .na-ic{width:38px;height:38px;display:grid;place-items:center;background:var(--white);color:var(--ink);border:2px solid var(--ink);border-radius:50%;box-shadow:2px 2px 0 var(--ink);transition:transform 140ms ease,background-color 140ms ease,box-shadow 140ms ease}
.new-action .na-ic svg{width:17px;height:17px}
.new-action.primary .na-ic{background:var(--gold);box-shadow:2px 2px 0 var(--red)}
.new-action:hover{transform:translateY(-2px) rotate(-1.5deg)}
.new-action:hover .na-ic{background:var(--gold);box-shadow:3px 4px 0 var(--ink)}
.new-action:active{transform:scale(.95)}
.new-action:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.new-action .na-lbl{font-family:var(--mono);font-size:8.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--ink)}
.new-menu-hint{margin:9px 0 0;font-family:var(--mono);font-size:8px;letter-spacing:.02em;line-height:1.45;text-transform:uppercase;color:var(--meta-paper)}
.new-menu-hint kbd{font-family:var(--mono);font-size:8px;border:1.5px solid var(--ink);padding:0 3px}
.new-overlay{position:absolute;inset:0;z-index:24;display:grid;place-items:center;background:rgba(10,10,10,.84);backdrop-filter:blur(5px) saturate(.65);-webkit-backdrop-filter:blur(5px) saturate(.65)}
.new-overlay[hidden]{display:none!important}
.new-overlay .create-sheet{position:relative;left:auto;right:auto;top:auto;bottom:auto;width:620px;max-height:730px;transform:rotate(-.3deg);z-index:1;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5);background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:8px 8px 0 var(--red)}
.create-sheet[hidden]{display:none!important}
.cs-form{margin:0;display:block}
.cs-form[hidden]{display:none!important}
.cs-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;background:var(--ink);color:var(--white);padding:9px 12px;border-bottom:3px solid var(--ink)}
.cs-head .ic{width:36px;height:36px;display:grid;place-items:center;flex:0 0 auto;background:var(--red);border:2px solid var(--paper)}
.cs-head .ic svg{width:20px;height:20px;color:var(--white)}
.cs-head .ttl{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0}
.cs-kicker{font-family:var(--mono);font-size:8.5px;letter-spacing:.12em;color:var(--gold)}
.cs-head h3{margin:0;font-family:var(--display);font-size:24px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:var(--white)}
.cs-x{width:44px;height:44px;display:grid;place-items:center;flex:0 0 auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);font-family:var(--display);font-size:20px;line-height:1;cursor:pointer;transition:transform 130ms ease,background-color 130ms ease}
.cs-x:hover{background:var(--gold);transform:rotate(6deg) scale(1.05)}
.cs-body{padding:12px 14px 6px;display:flex;flex-direction:column;gap:9px}
.cs-field{display:flex;flex-direction:column;gap:4px;min-width:0}
.cs-lbl{font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.cs-field input[type="text"],.cs-field input[type="date"],.cs-field input[type="time"],.cs-field select,.cs-field textarea{font-family:var(--body);font-size:13px;color:var(--ink);background:var(--white);border:2px solid var(--ink);padding:8px 9px;min-height:44px;width:100%;box-sizing:border-box}
.cs-field textarea{min-height:66px;resize:none;line-height:1.4}
.cs-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cs-sync{display:flex;align-items:center;gap:9px;background:var(--ink);color:var(--paper);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--gold);padding:8px 10px;font-size:12px;line-height:1.35;cursor:pointer}
.cs-sync input{width:24px;height:24px;flex:0 0 auto;accent-color:var(--gold)}
.cs-sync{min-height:44px}
.cs-sync b{display:block;font-family:var(--display);font-size:15px;letter-spacing:.04em;text-transform:uppercase;color:var(--gold);line-height:1.1;font-weight:400}
.cs-rel{background:rgba(10,10,10,.06);border:2px dashed var(--ink);padding:9px 10px;display:flex;flex-direction:column;gap:7px}
.cs-rel h4{margin:0;font-family:var(--mono);font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.cs-foot{display:flex;align-items:center;gap:9px;justify-content:flex-end;padding:6px 14px 10px}
.cs-status{flex:1;font-family:var(--mono);font-size:9px;letter-spacing:.04em;text-transform:uppercase;color:var(--red-deep)}
.cs-foot .m-btn{min-height:44px;font-size:13px;padding:8px 14px}
.cs-hint{margin:0;padding:0 14px 12px;font-family:var(--mono);font-size:8.5px;letter-spacing:.03em;line-height:1.45;color:var(--meta-paper);text-transform:uppercase}
.showcase{display:grid;grid-template-columns:1fr 1fr;gap:22px;width:1360px;margin:26px auto 0}
.showcase-card{background:#111;border:2px solid var(--paper);box-shadow:6px 6px 0 var(--red);padding:14px 16px 16px;position:relative}
.showcase-card:nth-child(2){box-shadow:6px 6px 0 var(--gold)}
.showcase-card h3{margin:0 0 4px;font-family:var(--display);font-size:24px;letter-spacing:.05em;text-transform:uppercase;color:var(--white);line-height:1}
.showcase-card p.sc-lede{margin:0 0 12px;font-size:12.5px;color:var(--meta-ink);line-height:1.45}
.sc-topbar{display:flex;align-items:center;gap:10px;background:rgba(10,10,10,.92);border:2px solid var(--paper);padding:10px 14px;margin-bottom:4px;position:relative;justify-content:center}
.sc-topbar .new-menu{position:relative;top:auto;right:auto;width:338px;margin:0 auto;box-shadow:5px 5px 0 var(--red)}
.sc-sheet{width:100%;background:var(--paper);border:3px solid var(--ink);box-shadow:6px 6px 0 var(--red);transform:rotate(-.3deg);overflow:hidden}
/* liveliness: hover / active feedback for clickable elements */
.rail-link,.m-btn,.side-toggle,.pv-tab,.sv-mode,.pj-lens,.rate,.hub-plate,.fab-action,.cal-cell,.cal-arrow,.pm-nav{transition:transform 150ms cubic-bezier(.2,.9,.25,1),box-shadow 150ms ease,background-color 150ms ease,color 150ms ease,border-color 150ms ease}
.rail-link:active,.m-btn:active,.side-toggle:active,.pv-tab:active,.sv-mode:active,.pj-lens:active{transform:translateY(1px) scale(.98)}
.cal-cell{transition:transform 150ms cubic-bezier(.2,.9,.25,1),background-color 150ms ease,border-color 150ms ease,box-shadow 150ms ease}
.cal-cell:hover{transform:translateY(-2px) scale(1.06);z-index:3}
.cal-cell:active{transform:scale(.94)}
.cal-arrow:hover{transform:translateY(-2px) scale(1.06);background:var(--gold);box-shadow:4px 5px 0 var(--red)}
.pv-tab:hover{transform:rotate(0) skewX(-5deg) translateX(5px) scale(1.02)}
.sv-mode:hover{transform:rotate(0) skewX(-5deg) translateX(5px) scale(1.02);background:var(--white)}
.pj-lens:hover{transform:skewX(-6deg) translateY(-2px);background:var(--paper);color:var(--ink)}
.rate:hover{transform:skewX(-6deg) translateY(-2px) scale(1.04)}
.m-btn:hover{transform:skewX(-6deg) translate(-2px,-2px);box-shadow:6px 6px 0 var(--ink)}
.pv-medals div{transition:transform 140ms ease,box-shadow 140ms ease}
.pv-medals div:hover{transform:translateY(-2px) rotate(-1deg)}
${ANIM_CSS}

@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<main class="wrap">
  <header class="head">
    <div class="letter" aria-hidden="true">W</div>
    <div>
      <p class="kicker">Mementos · Final proposal v2 · web desktop · 2026-12-31</p>
      <span class="final-tag">Final v2 proposal · web</span>
      <h1 class="h1">Split Command <em>v2</em></h1>
      <p class="intro"><b>The final web direction, dressed with the new system — all eight rail views.</b> Collapsible Split Command sidebar (270 ↔ 76px, <code>#sideToggle</code>, <code>aria-expanded</code>), Mk II icon in the brand lockup, per-page wide backdrops switched from the rail (Today, Inbox, Notes, Projects, Study, Calendar, Profile, Workspace), ink scrim + hard-shadow paper/ink plates, sticker chrome, ransom numerals and a top-bar <b>New</b> button opening the same six-action creation menu as the mobile Notes FAB: Quick note, Note, Checklist, Task, Reminder and Study card — same icons, same order, same typed forms with date/time → Calendar sync and Project / Notebook / tags relations. Profile and Study/Projects are full interactive prototypes in artboards 29–30.</p>
    </div>
    <aside class="note">
      <b>Try it</b>
      <p>Click the rail items to switch page + backdrop; click the chevron button to collapse the rail. Press <b>+ New</b> (or <kbd>C</kbd> for Quick note) to open the creation menu — Quick note, Note, Checklist, Task, Reminder, Study card — then pick a type; the dialog fields match mobile (date/time → Calendar sync, Project / Notebook / tags). Web has no FAB: the top-bar New menu is its equivalent.</p>
    </aside>
  </header>
  <ul class="moves" aria-label="What this proposal changes">
    <li>Collapsible 270 ↔ 76 rail</li>
    <li>Per-page wide backdrop + ink scrim</li>
    <li>Mk II icon lockup</li>
    <li>Paper &amp; ink hard-shadow plates</li>
    <li>Top-bar New menu (no web FAB)</li>
    <li>Same 6 create types as mobile FAB</li>
    <li>Sticker chrome only</li>
  </ul>

  <h2 class="sr-only">Web app views</h2>
  <div class="stage" id="stage">
    <div class="stage-bg" id="stageBg" aria-hidden="true"></div>
    <div class="stage-scrim" aria-hidden="true"></div>
    <div class="app">
      <aside class="rail" aria-label="Mementos command rail">
        <div class="brand">${inlineSvg('icon/mementos-icon-v2.svg')}<b>Mementos<em>.</em></b></div>
        <button class="side-toggle" id="sideToggle" type="button" aria-expanded="true" aria-controls="railLinks"><span aria-hidden="true">«</span><span>Collapse</span></button>
        <nav class="rail-links" id="railLinks" aria-label="Primary">${rail}</nav>
        <div class="rail-foot"><span class="who"><b>LV 12 · Seeker</b>1,240 XP · 4-day streak</span></div>
      </aside>
      <div class="main">
        <header class="topbar">
          <div class="stamp" aria-hidden="true"><span class="m">WED</span><span class="d">31</span><span class="w">DEC</span></div>
          <span class="page-sticker" id="pageSticker">Today</span>
          <div class="top-actions">
            <div class="search" role="search" aria-label="Search workspace (demo)">${inlineSvg('icons/search.svg')}<span>Search notes, tickets, cards…</span><kbd>⌘K</kbd></div>
            <button class="new-btn" type="button" id="newBtn" aria-haspopup="true" aria-expanded="false" aria-controls="newMenu"><span class="nb-ic nb-closed">${inlineSvg('icons/plus.svg')}</span><span class="nb-ic nb-open">${inlineSvg('icons/close.svg')}</span><span id="newBtnTxt">New</span></button>
            <div class="new-menu" id="newMenu" role="menu" aria-label="Create new" hidden>
              <span class="new-menu-k">NEW · CHOOSE TYPE</span>
              <div class="new-menu-grid">
                ${WEB_TYPES.map(t => `<button class="new-action${t.primary ? ' primary' : ''}" type="button" role="menuitem" data-new-action="${t.id}"><span class="na-ic">${inlineSvg('icons/' + t.icon + '.svg')}</span><span class="na-lbl">${t.label}</span></button>`).join('\n                ')}
              </div>
              <p class="new-menu-hint"><kbd>C</kbd> Quick note · Tasks &amp; Reminders sync to Calendar · every type relates to Project / Notebook and tags</p>
            </div>
            <button class="m-fab m-fab--ink" type="button" aria-label="Audio toggle (demo)" aria-pressed="false">${inlineSvg('icons/music.svg')}</button>
          </div>
        </header>
        <div class="viewhost">
          ${viewsHtml}
        </div>
      </div>
    </div>
    <div class="new-overlay" id="createDialog" hidden role="dialog" aria-modal="true" aria-label="Create new">
      <section class="create-sheet">
        ${WEB_TYPES.map(t => webForm(t, false)).join('\n        ')}
      </section>
    </div>
  </div>

  <section class="showcase" aria-label="Web creation menu and dialog states">
    <div class="showcase-card">
      <h3>Top-bar New · open state</h3>
      <p class="sc-lede">Same component language as the mobile Notes FAB menu: the button swaps from red plus plate to ink X plate, and a 3×2 grid offers the same six creation types in the same order. <kbd>C</kbd> still jumps straight to Quick note.</p>
      <div class="sc-topbar">
        <span class="new-btn is-open" aria-hidden="true"><span class="nb-ic nb-closed">${inlineSvg('icons/plus.svg')}</span><span class="nb-ic nb-open">${inlineSvg('icons/close.svg')}</span><span>Close</span></span>
        <div class="new-menu" role="presentation">
          <span class="new-menu-k">NEW · CHOOSE TYPE</span>
          <div class="new-menu-grid">
            ${WEB_TYPES.map(t => `<span class="new-action${t.primary ? ' primary' : ''}"><span class="na-ic">${inlineSvg('icons/' + t.icon + '.svg')}</span><span class="na-lbl">${t.label}</span></span>`).join('\n            ')}
          </div>
          <p class="new-menu-hint"><kbd>C</kbd> Quick note · Tasks &amp; Reminders sync to Calendar · all types link Project / Notebook + tags</p>
        </div>
      </div>
      <p class="sc-lede" style="margin:10px 0 0">Quick note opens the Capture sheet (titleless, Save to Inbox); Note / Checklist / Task / Reminder / Study card open the create dialog below. Tasks &amp; Reminders carry date + time and a Sync to Calendar checkbox; every type exposes Project, Notebook / deck and tags.</p>
    </div>
    <div class="showcase-card">
      <h3>Reminder · create dialog (web)</h3>
      <p class="sc-lede">One paper dialog for all six types, sharing fields and visual tokens with the mobile bottom sheet. Date + time sync to Calendar; Project / Notebook / tags keep every item related.</p>
      <div class="sc-sheet">${webForm(WEB_TYPES[4], true)}</div>
    </div>
  </section>

  <section class="capture-sheet" id="captureSheet" hidden role="dialog" aria-modal="true" aria-labelledby="captureTitle">
    <div class="capture-card">
      <span class="cc-scrim" aria-hidden="true"></span>
      <div class="capture-inner">
        <h3 id="captureTitle">Quick note</h3>
        <p>Titleless capture to Inbox — triage later; the note keeps its identity when promoted.</p>
        <label for="captureText" class="sr-only" hidden>Capture text</label>
        <textarea id="captureText" placeholder="Write a thought, paste a link, or drop a Markdown fragment…"></textarea>
        <div class="capture-actions">
          <button class="m-btn m-btn--secondary" type="button" id="captureCancel">Cancel</button>
          <button class="m-btn" type="button" id="captureSave">Save to Inbox</button>
        </div>
      </div>
    </div>
  </section>

  <footer class="foot">
    <span>design/mementos-p5/25-web-final-v2.html · supersedes 09 visually · assets: icon, backgrounds, text, numbers, buttons, decor, CSS</span>
    <span>Local assets only · no external URLs</span>
  </footer>
</main>
<script>
(function () {
  var stage = document.getElementById('stage');
  var bg = document.getElementById('stageBg');
  var sticker = document.getElementById('pageSticker');
  var toggle = document.getElementById('sideToggle');
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-view-link]'));
  var views = Array.prototype.slice.call(document.querySelectorAll('.view[data-view]'));
  var bgs = {
    today: '../../assets/backgrounds/bg-today-subway-wide.png',
    inbox: '../../assets/backgrounds/bg-inbox-letters-wide.png',
    notes: '../../assets/backgrounds/bg-notes-notebook-wide.png',
    projects: '../../assets/backgrounds/bg-projects-blueprint-wide.png',
    study: '../../assets/backgrounds/bg-study-classroom-wide.png',
    calendar: '../../assets/backgrounds/bg-calendar-skyline-wide.png',
    profile: '../../assets/backgrounds/bg-profile-burst-wide.png',
    workspace: '../../assets/backgrounds/bg-workspace-train-wide.png'
  };
  var labels = { today: 'Today', inbox: 'Inbox', notes: 'Notes', projects: 'Projects', study: 'Study', calendar: 'Calendar', profile: 'Profile', workspace: 'Workspace' };

  function go(id) {
    if (!bgs[id]) return;
    bg.style.backgroundImage = 'url("' + bgs[id] + '")';
    sticker.textContent = labels[id];
    views.forEach(function (v) { v.hidden = v.getAttribute('data-view') !== id; });
    links.forEach(function (a) {
      if (a.getAttribute('data-view-link') === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
  links.forEach(function (a) {
    a.addEventListener('click', function (ev) { ev.preventDefault(); go(a.getAttribute('data-view-link')); });
  });
  toggle.addEventListener('click', function () {
    var collapsed = stage.classList.toggle('collapsed');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.querySelector('span').textContent = collapsed ? '»' : '«';
  });

  var sheet = document.getElementById('captureSheet');
  var textarea = document.getElementById('captureText');
  var opener = null;
  function openSheet(from) { opener = from; sheet.hidden = false; textarea.focus(); }
  function closeSheet() { if (sheet.hidden) return; sheet.hidden = true; if (opener) opener.focus(); }
  var newBtn = document.getElementById('newBtn');
  var newMenu = document.getElementById('newMenu');
  var createDialog = document.getElementById('createDialog');
  var dialogForms = Array.prototype.slice.call(createDialog.querySelectorAll('.cs-form'));
  function closeNewMenu() {
    newMenu.hidden = true;
    newBtn.classList.remove('is-open');
    newBtn.setAttribute('aria-expanded', 'false');
    document.getElementById('newBtnTxt').textContent = 'New';
  }
  function openNewMenu() {
    newMenu.hidden = false;
    newBtn.classList.add('is-open');
    newBtn.setAttribute('aria-expanded', 'true');
    document.getElementById('newBtnTxt').textContent = 'Close';
    var first = newMenu.querySelector('.new-action');
    if (first) first.focus();
  }
  function closeCreate() {
    if (createDialog.hidden) return;
    createDialog.hidden = true;
    newBtn.focus();
  }
  function openCreate(type) {
    closeNewMenu();
    createDialog.hidden = false;
    dialogForms.forEach(function (f) { f.hidden = f.getAttribute('data-cs-type') !== type; });
    var form = dialogForms.filter(function (f) { return f.getAttribute('data-cs-type') === type; })[0];
    if (form) { var first = form.querySelector('input, textarea, select'); if (first) first.focus(); }
  }
  newBtn.addEventListener('click', function (ev) {
    ev.stopPropagation();
    if (newMenu.hidden) openNewMenu(); else closeNewMenu();
  });
  newMenu.querySelectorAll('[data-new-action]').forEach(function (b) {
    b.addEventListener('click', function () {
      var act = b.getAttribute('data-new-action');
      if (act === 'quick') { closeNewMenu(); openSheet(newBtn); }
      else openCreate(act);
    });
  });
  createDialog.addEventListener('click', function (ev) {
    if (ev.target === createDialog || ev.target.closest('[data-new-close]')) { ev.preventDefault(); closeCreate(); }
  });
  dialogForms.forEach(function (form) {
    form.addEventListener('submit', function (ev) { ev.preventDefault(); closeCreate(); });
  });
  document.addEventListener('click', function (ev) {
    if (!newMenu.hidden && !ev.target.closest('.new-menu') && !ev.target.closest('#newBtn')) closeNewMenu();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !createDialog.hidden) { closeCreate(); return; }
    if (ev.key === 'Escape' && !newMenu.hidden) { closeNewMenu(); newBtn.focus(); return; }
    if ((ev.key === 'c' || ev.key === 'C') && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !/INPUT|TEXTAREA|SELECT/.test((ev.target.tagName || '')) && sheet.hidden && createDialog.hidden) openSheet(newBtn);
  });
  document.getElementById('captureCancel').addEventListener('click', closeSheet);
  document.getElementById('captureSave').addEventListener('click', function () {
    textarea.value = ''; closeSheet();
  });
  sheet.addEventListener('click', function (ev) { if (ev.target === sheet) closeSheet(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !sheet.hidden) closeSheet();
  });

  // Profile command menu (25 compact version of artboard 29)
  var pvTabs = Array.prototype.slice.call(document.querySelectorAll('[data-pv25]'));
  var pvPanels = Array.prototype.slice.call(document.querySelectorAll('[data-pv25p]'));
  function pvSelect(id, focus) {
    pvTabs.forEach(function (t) {
      var on = t.getAttribute('data-pv25') === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    pvPanels.forEach(function (p) { p.hidden = p.getAttribute('data-pv25p') !== id; });
  }
  pvTabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pvSelect(t.getAttribute('data-pv25'), false); });
    t.addEventListener('keydown', function (ev) {
      var n = null;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') n = (i + 1) % pvTabs.length;
      else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') n = (i - 1 + pvTabs.length) % pvTabs.length;
      if (n !== null) { ev.preventDefault(); pvSelect(pvTabs[n].getAttribute('data-pv25'), true); }
    });
  });
  var s25R = document.getElementById('s25Reveal'), s25A = document.getElementById('s25Ans');
  if (s25R && s25A) {
    s25R.addEventListener('click', function () {
      var open = s25A.hidden;
      s25A.hidden = !open;
      s25R.setAttribute('aria-expanded', String(open));
      s25R.textContent = open ? 'Hide answer' : 'Reveal answer';
    });
  }
})();
</script>
</body>
</html>
`;
writeFileSync(join(DESIGN, '25-web-final-v2.html'), art25);
console.log('wrote 25-web-final-v2.html', art25.length);

// ===========================================================================
// 26 — MOBILE FINAL V2
// ===========================================================================
const HUB_DESTS = { projects: ['Projects', 'projects.svg'], knowledge: ['Knowledge', 'list.svg'], calendar: ['Calendar', 'calendar.svg'], profile: ['Profile', 'profile.svg'], workspace: ['Workspace', 'workspace.svg'] };
const HUB_ORDER = { projects: 1, knowledge: 2, calendar: 3, profile: 4, capture: 5, workspace: 6 };
function navItem(id, label, icon, cur, extra = '') {
  return `<a class="m-nav__item" href="#${id}" data-nav-id="${id}"${cur}${extra}>${inlineSvg(`icons/${icon}`)}<span class="m-nav__label">${label}</span></a>`;
}
function phoneNav(active) {
  const dest = HUB_DESTS[active] ? active : null;
  const last = dest ? { id: dest, label: HUB_DESTS[dest][0], icon: HUB_DESTS[dest][1] } : { id: 'notes', label: 'Notes', icon: 'notes.svg' };
  const cur = id => (id === active ? ' aria-current="page"' : '');
  const lastCur = (dest || active === 'notes') ? ' aria-current="page"' : '';
  return `<nav class="m-nav" aria-label="Mobile primary navigation" data-phone-nav data-initial-slot="${dest || 'notes'}">
    ${navItem('today', 'Today', 'today.svg', cur('today'))}
    ${navItem('inbox', 'Inbox', 'inbox.svg', cur('inbox'))}
    <button class="m-nav__item" type="button" data-nav-id="hub" aria-haspopup="true" aria-expanded="${active === 'hub' ? 'true' : 'false'}"${cur('hub')}>${inlineSvg('icons/menu.svg')}<span class="m-nav__label">Menu</span></button>
    ${navItem('study', 'Study', 'study.svg', cur('study'))}
    ${navItem(last.id, last.label, last.icon, lastCur, ' data-slot="last"')}
  </nav>`;
}
function hubPlate(id, label, icon, order, hidden) {
  return `<a class="hub-plate" href="#${id}" data-hub-plate data-dest="${id}" style="order:${order}"${hidden ? ' hidden' : ''}>${inlineSvg(`icons/${icon}`)}<span>${label}</span></a>`;
}
function hubLayer(opts = {}) {
  const slot = opts.slot && HUB_DESTS[opts.slot] ? opts.slot : 'notes';
  const hide = id => id === slot;
  return `<div class="hub-layer" data-hub${opts.open ? '' : ' hidden'}>
    <div class="hub-scrim" data-hub-close aria-hidden="true"></div>
    <nav class="hub-menu" aria-label="More sections">
      ${hubPlate('projects', 'Projects', 'projects.svg', 1, hide('projects'))}
      ${hubPlate('knowledge', 'Knowledge', 'list.svg', 2, hide('knowledge'))}
      ${hubPlate('calendar', 'Calendar', 'calendar.svg', 3, hide('calendar'))}
      ${hubPlate('profile', 'Profile', 'profile.svg', 4, hide('profile'))}
      <button class="hub-plate red" type="button" data-hub-plate data-dest="capture" style="order:5">${inlineSvg('icons/plus.svg')}<span>Capture</span></button>
      ${hubPlate('workspace', 'Workspace', 'workspace.svg', 6, hide('workspace'))}
      ${hubPlate('notes', 'Notes', 'notes.svg', HUB_ORDER[slot] || 1, slot === 'notes')}
    </nav>
  </div>`;
}
function hubCss(sel) {
  return `
${sel} .hub-layer{position:absolute;inset:0;z-index:8}
${sel} .hub-scrim{position:absolute;inset:0;z-index:1;background:rgba(8,8,8,.8);backdrop-filter:blur(2px) saturate(.55);-webkit-backdrop-filter:blur(2px) saturate(.55);cursor:pointer}
${sel} .hub-menu{position:absolute;left:12px;right:12px;bottom:120px;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:9px 8px}
${sel} .hub-plate[hidden]{display:none!important}
${sel} .hub-plate{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:64px;padding:8px 4px 7px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));box-shadow:4px 4px 0 var(--ink);font-family:var(--display);font-size:14px;letter-spacing:.04em;line-height:1;text-transform:uppercase;cursor:pointer;text-decoration:none;text-align:center;transform:rotate(-.7deg)}
${sel} .hub-plate:nth-child(3n+2){transform:rotate(.7deg)}
${sel} .hub-plate svg{width:22px;height:22px;flex:0 0 auto}
${sel} .hub-plate.red{background:var(--red);color:var(--white);box-shadow:4px 4px 0 var(--gold)}
${sel} .hub-plate.ink{background:var(--ink);color:var(--paper);border-color:var(--paper);box-shadow:4px 4px 0 var(--red)}
${sel} .hub-plate.ink svg{color:var(--gold)}
${sel} .hub-plate:hover{transform:translateY(-2px) rotate(0deg)}
${sel} .hub-plate:focus-visible{outline:3px solid var(--cyan);outline-offset:3px;box-shadow:0 0 0 5px var(--ink)}
${sel} .m-nav{z-index:12}
`;
}
function hubJs(sel) {
  return `
  document.querySelectorAll('${sel}').forEach(function (phone) {
    var nav = phone.querySelector('.m-nav');
    var layer = phone.querySelector('[data-hub]');
    if (!nav || !layer) return;
    var hubBtn = nav.querySelector('[data-nav-id="hub"]');
    if (!hubBtn) return;
    var bgEls = Array.prototype.slice.call(phone.querySelectorAll('.p-content, .p-fab, .pf-phone .p-content, .sp-phone .p-content'));
    function setOpen(open, refocus) {
      layer.hidden = !open;
      phone.classList.toggle('hub-open', open);
      hubBtn.setAttribute('aria-expanded', String(open));
      bgEls.forEach(function (el) { el.inert = open; });
      if (open) {
        var cur = nav.querySelector('[aria-current="page"]');
        if (cur && cur !== hubBtn) phone.dataset.prevNav = cur.getAttribute('data-nav-id');
        nav.querySelectorAll('[data-nav-id]').forEach(function (n) { n.removeAttribute('aria-current'); });
        hubBtn.setAttribute('aria-current', 'page');
        var first = layer.querySelector('.hub-plate');
        if (first) first.focus();
      } else {
        if (hubBtn.getAttribute('aria-current') === 'page') {
          hubBtn.removeAttribute('aria-current');
          var prev = phone.dataset.prevNav || 'hub';
          var t = nav.querySelector('[data-nav-id="' + prev + '"]');
          if (t) t.setAttribute('aria-current', 'page');
        }
        if (refocus) hubBtn.focus();
      }
    }
    if (!layer.hidden) {
      phone.classList.add('hub-open');
      hubBtn.setAttribute('aria-expanded', 'true');
      bgEls.forEach(function (el) { el.inert = true; });
    }
    hubBtn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      setOpen(layer.hidden, !layer.hidden);
    });
    layer.querySelector('[data-hub-close]').addEventListener('click', function () { setOpen(false, true); });
    layer.querySelectorAll('.hub-plate').forEach(function (p) {
      p.addEventListener('click', function (ev) {
        if (p.tagName === 'A') ev.preventDefault();
        setOpen(false, true);
      });
    });
    nav.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-nav-id]');
      if (!item || !nav.contains(item) || item === hubBtn) return;
      if (item.tagName === 'A') ev.preventDefault();
      nav.querySelectorAll('[data-nav-id]').forEach(function (n) { n.removeAttribute('aria-current'); });
      item.setAttribute('aria-current', 'page');
      phone.dataset.prevNav = item.getAttribute('data-nav-id');
      if (!layer.hidden) setOpen(false, false);
    });
    phone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !layer.hidden) { ev.preventDefault(); setOpen(false, true); }
    });
  });
  `;
}
function hubJsV2(sel) {
  return `
  var HUB_ORDER = { projects: 1, knowledge: 2, calendar: 3, profile: 4, capture: 5, workspace: 6 };
  document.querySelectorAll('${sel}').forEach(function (phone) {
    var nav = phone.querySelector('.m-nav');
    var layer = phone.querySelector('[data-hub]');
    if (!nav || !layer) return;
    var hubBtn = nav.querySelector('[data-nav-id="hub"]');
    var slotEl = nav.querySelector('[data-slot="last"]');
    if (!hubBtn || !slotEl) return;
    var plates = Array.prototype.slice.call(layer.querySelectorAll('[data-hub-plate]'));
    var plateByDest = {};
    plates.forEach(function (p) { plateByDest[p.getAttribute('data-dest')] = p; });
    var slotDest = nav.getAttribute('data-initial-slot') || 'notes';
    phone.dataset.slotDest = slotDest;
    phone.dataset.prevNav = slotDest;
    var bgEls = Array.prototype.slice.call(phone.querySelectorAll('.p-content, .p-fab, .pm-content, .pf-phone .p-content, .sp-phone .p-content'));
    function syncPlates() {
      plates.forEach(function (p) {
        var dest = p.getAttribute('data-dest');
        p.hidden = dest === slotDest;
        if (dest === 'notes') p.style.order = String(HUB_ORDER[slotDest] || 1);
      });
    }
    function setCurrent(el) {
      nav.querySelectorAll('[data-nav-id]').forEach(function (n) { n.removeAttribute('aria-current'); });
      if (el) el.setAttribute('aria-current', 'page');
    }
    function setOpen(open, refocus) {
      layer.hidden = !open;
      phone.classList.toggle('hub-open', open);
      hubBtn.setAttribute('aria-expanded', String(open));
      bgEls.forEach(function (el) { el.inert = open; });
      if (open) {
        var cur = nav.querySelector('[aria-current="page"]');
        if (cur && cur !== hubBtn) phone.dataset.prevNav = cur.getAttribute('data-nav-id');
        setCurrent(hubBtn);
        var first = plates.filter(function (p) { return !p.hidden; })[0];
        if (first) first.focus();
      } else {
        if (hubBtn.getAttribute('aria-current') === 'page') {
          var prev = phone.dataset.prevNav || slotDest;
          var t = nav.querySelector('[data-nav-id="' + prev + '"]');
          setCurrent(t || slotEl);
        }
        if (refocus) hubBtn.focus();
      }
    }
    function setSlot(dest) {
      if (!plateByDest[dest]) return false;
      if (dest === slotDest) return true;
      var plate = plateByDest[dest];
      var svg = plate.querySelector('svg');
      var label = plate.querySelector('span').textContent;
      slotEl.innerHTML = (svg ? svg.outerHTML : '') + '<span class="m-nav__label">' + label + '</span>';
      slotEl.setAttribute('data-nav-id', dest);
      slotEl.setAttribute('href', '#' + dest);
      slotDest = dest;
      phone.dataset.slotDest = dest;
      phone.dataset.prevNav = dest;
      syncPlates();
      return true;
    }
    syncPlates();
    if (!layer.hidden) {
      phone.classList.add('hub-open');
      hubBtn.setAttribute('aria-expanded', 'true');
      bgEls.forEach(function (el) { el.inert = true; });
    }
    hubBtn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      setOpen(layer.hidden, !layer.hidden);
    });
    layer.querySelector('[data-hub-close]').addEventListener('click', function () { setOpen(false, true); });
    plates.forEach(function (p) {
      p.addEventListener('click', function (ev) {
        ev.preventDefault();
        var dest = p.getAttribute('data-dest');
        if (dest === 'capture') {
          setOpen(false, false);
          var t = nav.querySelector('[aria-current="page"]') || slotEl;
          if (t) t.focus();
          return;
        }
        setSlot(dest);
        setOpen(false, false);
        setCurrent(slotEl);
        slotEl.focus();
      });
    });
    nav.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-nav-id]');
      if (!item || !nav.contains(item) || item === hubBtn) return;
      if (item.tagName === 'A') ev.preventDefault();
      setCurrent(item);
      phone.dataset.prevNav = item.getAttribute('data-nav-id');
      if (item === slotEl) phone.dataset.slotDest = slotEl.getAttribute('data-nav-id');
      if (!layer.hidden) setOpen(false, false);
    });
    phone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !layer.hidden) { ev.preventDefault(); setOpen(false, true); }
    });
  });
  `;
}
const FAB_CLOSED = `<svg viewBox="0 0 64 64" class="fab-ic fab-ic-closed" aria-hidden="true"><path d="M16 12H54L66 24V64H24L8 48V16Z" fill="#0a0a0a"/><path d="M10 6H50L62 18V58H20L4 42V12Z" fill="#f5f1e8" stroke="#0a0a0a" stroke-width="4" stroke-linejoin="miter"/><path d="M13 10H48L57 19V54H22L9 41V14Z" fill="#e60012"/><path d="M33 22V44M22 33H44" stroke="#ffffff" stroke-width="7" stroke-linecap="square"/></svg>`;
const FAB_OPEN = `<svg viewBox="0 0 64 64" class="fab-ic fab-ic-open" aria-hidden="true"><path d="M16 12H54L66 24V64H24L8 48V16Z" fill="#0a0a0a"/><path d="M10 6H50L62 18V58H20L4 42V12Z" fill="#f5f1e8" stroke="#0a0a0a" stroke-width="4" stroke-linejoin="miter"/><path d="M13 10H48L57 19V54H22L9 41V14Z" fill="#0a0a0a"/><path d="M24 23L44 45M44 23L24 45" stroke="#ffffff" stroke-width="7" stroke-linecap="square"/></svg>`;
function fabNoteBtn(open = false) {
  return `<button class="fab-note" type="button" data-fab-btn aria-label="${open ? 'Close create menu' : 'Create new'}" aria-haspopup="menu" aria-expanded="${open}">${FAB_CLOSED}${FAB_OPEN}</button>`;
}
const fab = fabNoteBtn(false);
const FAB_ACTIONS = [['quick', 'Quick note', 'edit', 'primary'], ['note', 'Note', 'notes', ''], ['checklist', 'Checklist', 'list', ''], ['task', 'Task', 'check', ''], ['reminder', 'Reminder', 'bell', ''], ['study', 'Study card', 'study', '']];
const CS_REL = `<div class="cs-rel"><h4>Relate &amp; tag</h4><div class="cs-row"><label class="cs-field"><span class="cs-lbl">Project</span><select><option>No project</option><option>Mementos 2.0</option><option selected>Sprint 14</option><option>Personal</option></select></label><label class="cs-field"><span class="cs-lbl">Notebook / deck</span><select><option>No notebook</option><option selected>Zettelkasten</option><option>TypeScript patterns</option><option>Linear algebra</option></select></label></div><label class="cs-field"><span class="cs-lbl">Tags</span><input type="text" placeholder="design, mobile"></label></div>`;
const CS_DATE = `<div class="cs-row"><label class="cs-field"><span class="cs-lbl">Date</span><input type="date" value="2026-12-31"></label><label class="cs-field"><span class="cs-lbl">Time</span><input type="time" value="09:00"></label></div><label class="cs-sync"><input type="checkbox" checked><span><b>Sync to Calendar</b>Calendar event · Wed 31 Dec, 09:00</span></label>`;
function csForm(type, title, icon, fields, submitLabel, hint) {
  return `<form class="cs-form" data-cs-type="${type}" hidden>
    <div class="cs-head"><span class="ic">${inlineSvg('icons/' + icon + '.svg')}</span><div class="ttl"><span class="cs-kicker">NEW · ${type.toUpperCase()}</span><h3>${title}</h3></div><button class="cs-x" type="button" data-fab-close aria-label="Close">×</button></div>
    <div class="cs-body">${fields}</div>
    <div class="cs-foot"><span class="cs-status" data-cs-status role="status"></span><button class="m-btn m-btn--secondary" type="button" data-fab-close>Cancel</button><button class="m-btn" type="submit">${submitLabel}</button></div>
    ${hint ? `<p class="cs-hint">${hint}</p>` : ''}
  </form>`;
}
function fabOverlay(menuOpen = false, sheetType = null) {
  const open = menuOpen || Boolean(sheetType);
  return `<div class="fab-layer" data-fab-layer${open ? '' : ' hidden'}>
    <div class="fab-scrim" data-fab-close aria-hidden="true"></div>
    <div class="fab-menu" role="menu" aria-label="Create new"${menuOpen ? '' : ' hidden'}>
      ${FAB_ACTIONS.map(([id, label, icon, cls]) => `<button class="fab-action${cls ? ' primary' : ''}" type="button" role="menuitem" data-fab-action="${id}"><span class="fab-action-lbl">${label}</span><span class="fab-action-ic">${inlineSvg('icons/' + icon + '.svg')}</span></button>`).join('')}
    </div>
    <section class="create-sheet" data-create-sheet aria-label="Create new"${sheetType ? '' : ' hidden'}>
      ${csForm('quick', 'Quick note', 'edit', `<label class="cs-field"><span class="cs-lbl">Quick note</span><textarea placeholder="Write a thought, paste a link…">Read queue — local-first sync notes…</textarea></label>${CS_REL}`, 'Save to Inbox', 'Lands in Inbox · triage later; can be promoted to a note, task or study card.')}
      ${csForm('note', 'Note', 'notes', `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" value="Sprint 14 — scope"></label><label class="cs-field"><span class="cs-lbl">Body</span><textarea placeholder="Markdown…">2 in progress · 1 blocked · review Wednesday.</textarea></label>${CS_REL}`, 'Create note')}
      ${csForm('checklist', 'Checklist', 'list', `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" placeholder="List title"></label><label class="cs-field"><span class="cs-lbl">Items — one per line</span><textarea>- [ ] Triage inbox captures&#10;- [ ] Review 12 cards&#10;- [ ] Prep Sprint 14 demo</textarea></label>${CS_REL}`, 'Create checklist')}
      ${csForm('task', 'Task', 'check', `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" value="Ship P5 asset system"></label><label class="cs-field"><span class="cs-lbl">Details</span><textarea placeholder="Optional context…"></textarea></label>${CS_DATE}${CS_REL}`, 'Create task')}
      ${csForm('reminder', 'Reminder', 'bell', `<label class="cs-field"><span class="cs-lbl">Remind me about</span><input type="text" value="Study block — FSRS scheduler"></label>${CS_DATE}${CS_REL}<p class="cs-hint">Reminders with date + time sync to Calendar; choose Project / Notebook and tags so it lands in context.</p>`, 'Save reminder')}
      ${csForm('study', 'Study card', 'study', `<label class="cs-field"><span class="cs-lbl">Front · question</span><textarea placeholder="Question or cue…">What makes a note “permanent” in a Zettelkasten workflow?</textarea></label><label class="cs-field"><span class="cs-lbl">Back · answer</span><textarea placeholder="Answer…">Written in your own words and linked to at least one existing note.</textarea></label>${CS_REL}<p class="cs-hint">Agent-generated cards stay DRAFT until reviewed; source reference links back to the note.</p>`, 'Create card')}
    </section>
  </div>`;
}
const FAB_CSS = `
.fab-note{position:absolute;right:14px;bottom:128px;z-index:5;width:56px;height:56px;padding:0;border:0;background:transparent;cursor:pointer;display:block;filter:drop-shadow(0 5px 8px rgba(0,0,0,.5))}
.fab-open .fab-note{z-index:15}
.fab-note .fab-ic{width:56px;height:56px;display:block;transition:transform 130ms ease}
.fab-note .fab-ic-open{display:none}
.fab-note[aria-expanded="true"] .fab-ic-closed{display:none}
.fab-note[aria-expanded="true"] .fab-ic-open{display:block;transform:rotate(4deg) scale(.96)}
.fab-note:hover .fab-ic-closed{transform:translateY(-2px) rotate(-3deg)}
.fab-note:focus-visible{outline:3px solid var(--cyan);outline-offset:4px}
.sheet-open .fab-note{display:none}
.fab-layer{position:absolute;inset:0;z-index:14}
.fab-layer[hidden]{display:none!important}
.fab-scrim{position:absolute;inset:0;z-index:1;background:rgba(8,8,8,.8);backdrop-filter:blur(2px) saturate(.55);-webkit-backdrop-filter:blur(2px) saturate(.55);cursor:pointer}
.fab-menu{position:absolute;right:18px;bottom:198px;z-index:2;display:flex;flex-direction:column;align-items:flex-end;gap:9px}
.fab-menu[hidden]{display:none!important}
.fab-menu::before{content:"";position:absolute;right:19px;top:18px;bottom:18px;width:2px;background:rgba(245,241,232,.45);z-index:-1}
.fab-action{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0;border:0;background:transparent;cursor:pointer;transform:rotate(var(--tilt,0deg))}
.fab-action:nth-child(odd){--tilt:-1.6deg}
.fab-action:nth-child(even){--tilt:1.4deg}
.fab-action-lbl{font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;background:var(--ink);color:var(--paper);border:1.5px solid var(--paper);padding:3px 7px;box-shadow:2px 2px 0 var(--red);white-space:nowrap}
.fab-action-ic{width:38px;height:38px;display:grid;place-items:center;flex:0 0 auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);border-radius:50%;box-shadow:2px 2px 0 var(--ink)}
.fab-action-ic svg{width:17px;height:17px}
.fab-action.primary .fab-action-ic{background:var(--gold);color:var(--ink);box-shadow:2px 2px 0 var(--red)}
.fab-action:hover .fab-action-ic{transform:scale(1.06)}
.fab-action:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.create-sheet{position:absolute;left:12px;right:12px;top:auto;bottom:92px;max-height:680px;z-index:3;background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:8px 8px 0 var(--red);transform:rotate(-.4deg);overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5)}
.create-sheet[hidden],.cs-form[hidden]{display:none!important}
.cs-form{margin:0;display:block}
.cs-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;background:var(--ink);color:var(--white);padding:8px 10px;border-bottom:3px solid var(--ink)}
.cs-head .ic{width:34px;height:34px;display:grid;place-items:center;flex:0 0 auto;background:var(--red);border:2px solid var(--paper)}
.cs-head .ic svg{width:19px;height:19px;color:var(--white)}
.cs-head .ttl{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0}
.cs-kicker{font-family:var(--mono);font-size:8px;letter-spacing:.12em;color:var(--gold)}
.cs-head h3{margin:0;font-family:var(--display);font-size:22px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:var(--white)}
.cs-x{width:44px;height:44px;display:grid;place-items:center;flex:0 0 auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);font-family:var(--display);font-size:20px;line-height:1;cursor:pointer}
.cs-body{padding:10px 12px 6px;display:flex;flex-direction:column;gap:8px}
.cs-field{display:flex;flex-direction:column;gap:3px;min-width:0}
.cs-lbl{font-family:var(--mono);font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.cs-field input[type="text"],.cs-field input[type="date"],.cs-field input[type="time"],.cs-field select,.cs-field textarea{font-family:var(--body);font-size:12.5px;color:var(--ink);background:var(--white);border:2px solid var(--ink);padding:7px 8px;min-height:44px;width:100%;box-sizing:border-box}
.cs-field textarea{min-height:58px;resize:none;line-height:1.4}
.cs-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cs-sync{display:flex;align-items:center;gap:8px;background:var(--ink);color:var(--paper);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--gold);padding:7px 9px;font-size:11px;line-height:1.35;cursor:pointer}
.cs-sync input{width:24px;height:24px;flex:0 0 auto;accent-color:var(--gold)}
.cs-sync{min-height:44px}
.cs-sync b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.04em;text-transform:uppercase;color:var(--gold);line-height:1.1;font-weight:400}
.cs-rel{background:rgba(10,10,10,.06);border:2px dashed var(--ink);padding:8px 9px;display:flex;flex-direction:column;gap:6px}
.cs-rel h4{margin:0;font-family:var(--mono);font-size:8.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.cs-foot{display:flex;align-items:center;gap:8px;justify-content:flex-end;padding:6px 12px 10px}
.cs-status{flex:1;font-family:var(--mono);font-size:8px;letter-spacing:.04em;text-transform:uppercase;color:var(--red-deep)}
.cs-foot .m-btn{min-height:44px;font-size:12px;padding:8px 13px}
.cs-hint{margin:0;padding:0 12px 12px;font-family:var(--mono);font-size:8px;letter-spacing:.03em;line-height:1.45;color:var(--meta-paper);text-transform:uppercase}
`;
function fabJs(sel) {
  return `
  document.querySelectorAll('${sel}').forEach(function (phone) {
    var fabBtn = phone.querySelector('[data-fab-btn]');
    var fabLayer = phone.querySelector('[data-fab-layer]');
    if (!fabBtn || !fabLayer) return;
    var fabMenu = fabLayer.querySelector('.fab-menu');
    var sheet = fabLayer.querySelector('.create-sheet');
    var forms = Array.prototype.slice.call(fabLayer.querySelectorAll('.cs-form'));
    var bgEls = Array.prototype.slice.call(phone.querySelectorAll('.p-content'));
    function setFab(open) {
      fabBtn.setAttribute('aria-expanded', String(open));
      fabBtn.setAttribute('aria-label', open ? 'Close create menu' : 'Create new');
      phone.classList.toggle('fab-open', open);
    }
    function closeAll(refocus) {
      fabLayer.hidden = true; fabMenu.hidden = true; sheet.hidden = true;
      phone.classList.remove('sheet-open'); bgEls.forEach(function (el) { el.inert = false; });
      setFab(false); if (refocus) fabBtn.focus();
    }
    function openMenu() {
      fabLayer.hidden = false; fabMenu.hidden = false; sheet.hidden = true;
      phone.classList.remove('sheet-open'); bgEls.forEach(function (el) { el.inert = true; });
      setFab(true); var first = fabMenu.querySelector('.fab-action'); if (first) first.focus();
    }
    function openSheet(type) {
      fabLayer.hidden = false; fabMenu.hidden = true; sheet.hidden = false;
      phone.classList.add('sheet-open'); bgEls.forEach(function (el) { el.inert = true; }); setFab(true);
      var target = forms.filter(function (f) { return f.getAttribute('data-cs-type') === type; })[0];
      forms.forEach(function (f) { f.hidden = f !== target; });
      if (target) { var first = target.querySelector('input, textarea, select'); if (first) first.focus(); }
    }
    setFab(false);
    fabBtn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); if (fabLayer.hidden) openMenu(); else closeAll(true); });
    fabLayer.addEventListener('click', function (ev) { if (ev.target.closest('[data-fab-close]')) { ev.preventDefault(); closeAll(true); } });
    fabLayer.querySelectorAll('[data-fab-action]').forEach(function (b) { b.addEventListener('click', function () { openSheet(b.getAttribute('data-fab-action')); }); });
    forms.forEach(function (form) { form.addEventListener('submit', function (ev) { ev.preventDefault(); closeAll(true); }); });
    phone.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !fabLayer.hidden) { ev.preventDefault(); closeAll(true); } });
  });
  `;
}

const phoneToday = `
<article class="phone" aria-label="Mobile Today screen">
  <div class="p-bg" style="background-image:url('../../assets/backgrounds/bg-today-subway.png')" aria-hidden="true"></div>
  <span class="p-scrim" aria-hidden="true"></span>
  <div class="p-content">
    <div class="p-top">
      <span class="m-sticker m-sticker--red">Today</span>
      <span class="p-meta">WED 31 DEC</span>
    </div>
    <section class="p-card paper">
      <div class="p-card-head"><h3>Next up</h3><span class="mini-tag red">STUDY</span></div>
      <p class="p-line"><b>Zettelkasten deck</b> · 12 cards due · 18 min</p>
      <div class="bar-row"><span class="bar"><i style="width:42%"></i></span><span class="mono">5 of 12 reviewed</span></div>
      <div class="p-btn-row"><button class="m-btn" type="button">Start</button><button class="m-btn m-btn--secondary" type="button">Later</button></div>
    </section>
    <div class="p-stack" aria-hidden="true">
      <div class="p-strip">${inlineSvg('icons/inbox.svg')}<span>Inbox</span><small>12 new</small></div>
      <div class="p-strip">${inlineSvg('icons/notes.svg')}<span>Notes</span><small>48 docs</small></div>
    </div>
    <section class="p-card ink">
      <div class="p-card-head light"><h3>Today's pace</h3><span class="mini-tag gold">4-DAY STREAK</span></div>
      <p class="p-line light">7 of 12 planned items done · study reviews due later today. No penalties for missed days.</p>
    </section>
  </div>
  ${phoneNav('today')}
  ${hubLayer({ slot: 'notes' })}
</article>`;

const phoneNotes = `
<article class="phone" aria-label="Mobile Notes screen">
  <div class="p-bg" style="background-image:url('../../assets/backgrounds/bg-notes-notebook.png')" aria-hidden="true"></div>
  <span class="p-scrim" aria-hidden="true"></span>
  <div class="p-content">
    <div class="p-top">
      <span class="m-sticker m-sticker--red">Notes</span>
      <span class="p-meta">48 DOCS · 3 OPEN</span>
    </div>
    <div class="p-search" role="search">${inlineSvg('icons/search.svg')}<span>Filter notes…</span></div>
    <div class="p-scroll">
      <section class="p-card paper">
        <div class="p-card-head"><h3>Zettelkasten workflow</h3><span class="mini-tag">#STUDY</span></div>
        <p class="p-line">Permanent notes are written in your own words and linked to at least one existing note.</p>
      </section>
      <section class="p-card ink">
        <div class="p-card-head light"><h3>Sprint 14 — scope</h3><span class="mini-tag gold">#PROJECTS</span></div>
        <p class="p-line light">2 in progress · 1 blocked · review on Wednesday.</p>
      </section>
      <section class="p-card paper">
        <div class="p-card-head"><h3>Mementos agent notes</h3><span class="mini-tag paper">#WORKSPACE</span></div>
        <p class="p-line">Agents read through the same API; writes require explicit authorization.</p>
      </section>
    </div>
  </div>
  ${fabNoteBtn(false)}
  ${phoneNav('notes')}
  ${hubLayer({ slot: 'notes' })}
  ${fabOverlay(false, null)}
</article>`;

const phoneStudy = `
<article class="phone" aria-label="Mobile Study screen">
  <div class="p-bg" style="background-image:url('../../assets/backgrounds/bg-study-classroom.png')" aria-hidden="true"></div>
  <span class="p-scrim" aria-hidden="true"></span>
  <div class="p-content">
    <div class="p-top">
      <span class="m-sticker m-sticker--gold">Study</span>
      <span class="p-meta">12 DUE · FSRS</span>
    </div>
    <section class="p-card paper p-flash">
      <div class="p-card-head"><h3>Question 1 / 12</h3><span class="mini-tag red">RECALL</span></div>
      <p class="p-question">What makes a note “permanent” in a Zettelkasten workflow?</p>
      <div class="p-btn-row"><button class="m-btn m-btn--secondary" type="button">Reveal answer</button></div>
    </section>
    <div class="p-ratings" aria-label="Review ratings (demo)">
      <span class="p-rate r1">Again</span><span class="p-rate r2">Hard</span><span class="p-rate r3">Good</span><span class="p-rate r4">Easy</span>
    </div>
    <section class="p-card ink">
      <div class="p-card-head light"><h3>Deck health</h3><span class="mini-tag gold">78% MATURE</span></div>
      <div class="bar-row"><span class="bar"><i style="width:78%;background:var(--gold)"></i></span><span class="mono" style="color:var(--paper)">78%</span></div>
    </section>
  </div>
  ${phoneNav('study')}
  ${hubLayer({ slot: 'notes' })}
</article>`;

const art26 = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Final proposal v2 (mobile)</title>
<style>
${BASE}
${assetCss}
.phones{display:flex;gap:44px;justify-content:center;margin-top:18px;align-items:flex-start}
.phone{position:relative;width:390px;height:844px;border:2px solid var(--paper);border-radius:26px;overflow:hidden;background:var(--ink);box-shadow:8px 8px 0 var(--red);flex:0 0 auto}
.phone:nth-child(2){box-shadow:8px 8px 0 var(--gold)}
.phone:nth-child(3){box-shadow:8px 8px 0 var(--cyan)}
.p-bg{position:absolute;inset:0;background-size:cover;background-position:center;z-index:0}
.p-scrim{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,10,10,.52) 0%,rgba(10,10,10,.78) 46%,rgba(10,10,10,.94) 100%)}
.p-content{position:absolute;inset:0;z-index:2;padding:18px 16px 146px;display:flex;flex-direction:column;gap:12px;overflow:hidden}
.p-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.p-top .m-sticker{font-size:22px;padding:5px 12px 4px}
.p-meta{font-family:var(--mono);font-size:10px;letter-spacing:.09em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:3px 7px;transform:rotate(1.5deg);white-space:nowrap}
.p-card{border:2px solid var(--ink);padding:12px 13px;background:var(--paper);color:var(--ink);box-shadow:5px 5px 0 var(--red)}
.p-card.ink{background:rgba(10,10,10,.94);color:var(--paper);border-color:var(--paper);box-shadow:5px 5px 0 var(--red-deep)}
.p-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;border-bottom:2px solid currentColor;padding-bottom:6px;margin-bottom:8px}
.p-card-head h3{margin:0;font-family:var(--display);font-size:18px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--red-deep)}
.p-card.ink .p-card-head h3{color:var(--gold)}
.p-line{margin:0;font-size:13px;line-height:1.45}
.p-line.light{color:var(--meta-ink)}
.p-line b{font-weight:700}
.mini-tag{font-family:var(--mono);font-size:9.5px;font-weight:700;letter-spacing:.07em;background:var(--ink);color:var(--paper);padding:2px 6px;white-space:nowrap}
.mini-tag.red{background:var(--red);color:var(--white)}
.mini-tag.gold{background:var(--gold);color:var(--ink)}
.mini-tag.paper{background:var(--paper);color:var(--ink);border:1.5px solid var(--ink)}
.bar-row{display:flex;align-items:center;gap:8px;margin-top:8px}
.bar{flex:1;height:12px;background:rgba(10,10,10,.12);border:2px solid currentColor;display:block;padding:1px}
.p-card.ink .bar{background:rgba(245,241,232,.12)}
.bar i{display:block;height:100%;background:var(--red)}
.mono{font-family:var(--mono);font-size:10px;letter-spacing:.04em;text-transform:uppercase}
.p-btn-row{display:flex;gap:8px;margin-top:10px}
.p-btn-row .m-btn{min-height:44px;font-size:13px;padding:8px 14px}
.p-stack{display:flex;flex-direction:column;gap:8px}
.p-strip{display:flex;align-items:center;gap:10px;background:var(--ink);border:2px solid var(--paper);padding:8px 11px;color:var(--paper);font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;min-height:44px}
.p-strip:nth-child(1){transform:rotate(-1deg)}
.p-strip:nth-child(2){transform:rotate(1deg);margin-left:12px;background:var(--red);border-color:var(--ink);color:var(--white);box-shadow:3px 3px 0 var(--ink)}
.p-strip svg{width:20px;height:20px;flex:0 0 auto}
.p-strip small{margin-left:auto;font-family:var(--mono);font-size:10px;letter-spacing:.05em}
.p-search{display:flex;align-items:center;gap:8px;min-height:44px;background:rgba(10,10,10,.88);border:2px solid var(--paper);padding:6px 11px;font-family:var(--mono);font-size:11px;color:var(--meta-ink);transform:skewX(-4deg)}
.p-search svg{width:17px;height:17px;color:var(--paper)}
.p-scroll{display:flex;flex-direction:column;gap:11px;overflow:hidden}
.p-flash .p-question{margin:0;font-family:var(--display);font-size:25px;line-height:1.08;letter-spacing:.02em;text-transform:uppercase}
.p-ratings{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.p-rate{display:flex;align-items:center;justify-content:center;min-height:44px;font-family:var(--display);font-size:14px;letter-spacing:.04em;border:2px solid var(--ink);transform:skewX(-7deg);cursor:default}
.p-rate.r1{background:var(--red-deep);color:var(--white)}
.p-rate.r2{background:var(--red);color:var(--white)}
.p-rate.r3{background:var(--gold);color:var(--ink)}
.p-rate.r4{background:var(--cyan);color:var(--ink)}
/* Mobile nav — locked Mementos spec from assets/mementos-assets.css (matches 19-view-profile.html), positioned inside the mock phone */
.phone .m-nav{position:absolute;left:0;right:0;bottom:0;z-index:6}
.p-fab{position:absolute;right:14px;bottom:128px;z-index:5;width:56px;height:56px}
.p-fab svg{width:24px;height:24px;color:var(--white)}
.p-fab .m-fab__spark{color:var(--gold)}
${hubCss('.phone')}
.notes-row{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:22px}
.notes-row .ncard{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:13px 15px}
.notes-row .ncard:nth-child(2){box-shadow:5px 5px 0 var(--gold)}
.notes-row .ncard:nth-child(3){box-shadow:5px 5px 0 var(--cyan)}
.notes-row h3{margin:0 0 6px;font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep)}
.notes-row ul{margin:0;padding-left:18px;font-size:13px}
.notes-row li{margin-bottom:4px}
${FAB_CSS}
${ANIM_CSS}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<main class="wrap">
  <header class="head">
    <div class="letter" aria-hidden="true">M</div>
    <div>
      <p class="kicker">Mementos · Final proposal v2 · mobile · 2026-12-31</p>
      <span class="final-tag">Final v2 proposal · mobile</span>
      <h1 class="h1">Mementos Mobile <em>v2</em></h1>
      <p class="intro"><b>Three phones, three rooms.</b> Portrait backdrops per page, strong ink scrims under content, paper/ink cards for data, the locked Mementos navigation (straight full-width paper bar, single floating red focus circle raised above the bar with the ink cut-out behind it, label always visible), ransom/sticker typography on chrome only, and on Notes a quick-create FAB that turns from a red plus plate into an ink X plate to fan out six typed actions — Quick note, Note, Checklist, Task, Reminder and Study card — with Calendar sync and Project / Notebook / tags relations.</p>
    </div>
    <aside class="note">
      <b>Try it</b>
      <p>Click the bottom-nav items on each phone to move the floating red focus circle; press <kbd>Menu</kbd> to open the 3×2 centre hub over a dark scrim — only its plates or the navbar stay clickable, and tapping outside closes it.</p>
    </aside>
  </header>
  <ul class="moves" aria-label="What this proposal changes">
    <li>Portrait backdrop per page</li>
    <li>Locked 80px paper bar</li>
    <li>56px floating red focus circle</li>
    <li>68px ink cut-out disk</li>
    <li>Label always visible</li>
    <li>Notes FAB → 6 typed create actions</li>
  </ul>

  <h2 class="sr-only">Mobile final views</h2>
  <div class="phones">
    ${phoneToday}
    ${phoneNotes}
    ${phoneStudy}
  </div>

  <section class="notes-row">
    <div class="ncard">
      <h3>Per-page backdrops</h3>
      <ul>
        <li>Today → subway platform · Notes → notebook desk · Study → night classroom (Calendar → skyline in artboard 27).</li>
        <li>Portrait 941×1672, <code>background-size: cover</code>; every content card is opaque paper/ink.</li>
        <li>Scrim ≥70% under body copy; decoration stays in the edges.</li>
      </ul>
    </div>
    <div class="ncard">
      <h3>Navbar &amp; FAB rules</h3>
      <ul>
        <li>Bar: 80px straight paper panel, top radius 20px, flush bottom, safe-area inset.</li>
        <li>Focus: 56px red circle floating at <code>top:-28px</code> (centred on the bar edge), 68px ink cut-out behind it, no ring/border/shadow.</li>
        <li>Label always visible: focused label turns red-deep and shifts down 14px; every target ≥44×48px.</li>
        <li>Centre <b>Menu</b> deploys a dark scrim with 3×2 cut-corner plates for the sections outside the navbar (Projects, Knowledge, Calendar, Profile, Capture, Workspace; Notes joins when another section takes the last slot). Only plates or the navbar stay clickable, and tapping outside / Esc closes it.</li>
        <li>Notes FAB (56px, bottom:128px) is the quick-create component: closed = red plus plate, open = ink X plate; it fans out Quick note, Note, Checklist, Task, Reminder and Study card. Task/Reminder set date + time and sync to Calendar; every type relates to Project / Notebook and tags. FAB appears only on Notes; absent on web and all other pages.</li>
      </ul>
    </div>
    <div class="ncard">
      <h3>Mobile typography</h3>
      <ul>
        <li>Display stack for stickers/labels; body stays system sans at 13–14px for notes copy.</li>
        <li>Cyan = state/selection only (Saturdays in calendar too); gold = reward/XP.</li>
        <li><code>prefers-reduced-motion</code> disables hover/press transitions.</li>
      </ul>
    </div>
  </section>

  <footer class="foot">
    <span>design/mementos-p5/26-mobile-final-v2.html · supersedes 02 visually · assets: backgrounds, icons, buttons/FAB, sticker text, CSS</span>
    <span>Local assets only · no external URLs</span>
  </footer>
</main>
<script>
(function () {
${hubJsV2('.phone')}
${fabJs('.phone')}
})();
</script>
</body>
</html>
`;
writeFileSync(join(DESIGN, '26-mobile-final-v2.html'), art26);
console.log('wrote 26-mobile-final-v2.html', art26.length);

// ===========================================================================
// 27 — CALENDAR V2
// ===========================================================================
const HOLIDAYS = new Set([8, 25]); // demo holiday set (workspace-configurable)
function dayColor(d) {
  const dow = new Date(Date.UTC(2026, 11, d)).getUTCDay();
  if (HOLIDAYS.has(d) || dow === 0) return 'red';
  if (dow === 6) return 'cyan';
  return 'white';
}
const CAL_PAIRS = [['outline','tile'],['tile','outline'],['badge','outline'],['slab','badge'],['outline','outline'],['tile','tile'],['slab','outline'],['badge','tile'],['outline','badge'],['slab','slab'],['tile','badge']];
function dayStyles(n) {
  if (n < 10) {
    const single = ['tile','outline','badge','slab','outline','tile','badge','slab','outline'];
    return [single[(n - 1) % single.length], 'outline'];
  }
  return CAL_PAIRS[(n * 3 + 2) % CAL_PAIRS.length];
}
function digitFile(color, ch, style) {
  return style === 'outline' ? `calendar/digit-${color}-${ch}.svg` : `calendar/digit-${color}-${style}-${ch}.svg`;
}
function dayDigits(n, color) {
  const s = String(n), styles = dayStyles(n);
  return s.split('').map((ch, i) => {
    const style = styles[i % styles.length];
    const rot = ((((n * 11 + i * 17 - 3) % 27) + 27) % 27) - 13;
    const lift = ((((n * 7 + i * 5) % 9) + 9) % 9) - 4;
    const sc = (0.94 + (((n + i * 3) % 5) * 0.03)).toFixed(2);
    return `<span class="cal-dig" style="--r:${rot}deg;--y:${lift}px;--s:${sc}"><img src="../../assets/${digitFile(color, ch, style)}" alt=""></span>`;
  }).join('');
}
function calCell(d, { mobile = false } = {}) {
  const color = dayColor(d);
  const isToday = d === 31;
  const rot = ((d * 37) % 9) - 4;
  const label = new Date(Date.UTC(2026, 11, d)).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const extra = d === 31 ? '<span class="cal-event now">Study · 12</span>' : HOLIDAYS.has(d) ? '<span class="cal-event hol">Holiday</span>' : d === 12 ? '<span class="cal-event">2 events</span>' : '';
  return `<button type="button" class="cal-cell${isToday ? ' today' : ''}" aria-label="${label}${isToday ? ' · today' : ''}${HOLIDAYS.has(d) ? ' · holiday' : ''}" data-cal-color="${color}">
    <span class="cal-num" aria-hidden="true">${dayDigits(d, color)}</span>
    ${isToday ? inlineSvg('decor/spark-gold.svg', 'cal-spark') : ''}
    ${extra}
  </button>`;
}
function calGrid(opts = {}) {
  let cells = `<span class="cal-cell empty" aria-hidden="true"><span class="cal-num ghost">30</span></span>`;
  for (let d = 1; d <= 31; d++) cells += calCell(d, opts);
  cells += `<span class="cal-cell empty" aria-hidden="true"><span class="cal-num ghost">1</span></span><span class="cal-cell empty" aria-hidden="true"><span class="cal-num ghost">2</span></span><span class="cal-cell empty" aria-hidden="true"><span class="cal-num ghost">3</span></span>`;
  return `<div class="cal-grid" role="grid" aria-label="December 2026, Monday to Sunday">${cells}</div>`;
}
const weekdayRow = `<div class="weekdays" aria-hidden="true">${[['mon', 'display'], ['tue', ''], ['wed', 'sans'], ['thu', 'slab'], ['fri', 'display'], ['sat', 'slab'], ['sun', '']].map(([w, st]) => inlineSvg(st ? `calendar/weekday-${w}-${st}.svg` : `calendar/weekday-${w}.svg`)).join('')}</div>`;
const weekdaysMob = `<div class="weekdays mob" aria-hidden="true">${['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((w, i) => `<span class="wd wd-${i}${i === 5 ? ' sat' : i === 6 ? ' sun' : ''}">${w}</span>`).join('')}</div>`;

const art27 = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Calendar v2 (skyline + ransom digits)</title>
<style>
${BASE}
${assetCss}
.proposal-tag{display:inline-block;background:var(--gold);color:var(--ink);font-family:var(--mono);font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:3px 8px;margin-left:10px;vertical-align:middle}
.cal-stage{position:relative;width:1360px;height:800px;margin:16px auto 0;border:2px solid var(--paper);overflow:hidden;box-shadow:8px 8px 0 var(--red);background:#0a0a0a}
.cal-bg{position:absolute;inset:0;background:url('../../assets/backgrounds/bg-calendar-skyline-wide.png') center/cover no-repeat}
.cal-veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,10,10,.62) 0%,rgba(10,10,10,.30) 42%,rgba(10,10,10,.56) 100%)}
.cal-inner{position:relative;z-index:2;height:100%;display:grid;grid-template-columns:1fr 320px;gap:22px;padding:18px 24px 16px}
.cal-main{display:flex;flex-direction:column;min-width:0}
.cal-head{display:flex;align-items:center;gap:14px;margin-bottom:6px}
.cal-month svg{height:62px;width:auto;display:block}
.cal-year{font-family:var(--mono);font-size:13px;letter-spacing:.12em;color:var(--paper);background:var(--ink);border:2px solid var(--paper);padding:4px 9px;transform:rotate(-2deg)}
.cal-head .spacer{flex:1}
.cal-chip{font-family:var(--display);font-size:15px;letter-spacing:.06em;padding:6px 12px 4px;border:2px solid var(--ink);color:var(--white);background:var(--ink);transform:skewX(-6deg)}
.cal-chip.on{background:var(--red);border-color:var(--ink);box-shadow:3px 3px 0 var(--paper)}
.cal-arrow{display:grid;place-items:center;min-width:44px;min-height:44px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);cursor:pointer;font-family:var(--display);font-size:20px;line-height:1}
.cal-arrow:hover{background:var(--white)}
.cal-arrow:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.cal-main .weekdays{display:grid;grid-template-columns:repeat(7,1fr);gap:10px 14px;margin:6px 0 4px;align-items:center}
.cal-main .weekdays svg{height:26px;width:auto;display:block;margin:0 auto}
.cal-main .weekdays svg:nth-child(1){transform:rotate(-3deg)}
.cal-main .weekdays svg:nth-child(2){transform:rotate(2deg) translateY(1px)}
.cal-main .weekdays svg:nth-child(3){transform:rotate(-2deg)}
.cal-main .weekdays svg:nth-child(4){transform:rotate(2deg) translateY(-1px)}
.cal-main .weekdays svg:nth-child(5){transform:rotate(-2deg)}
.cal-main .weekdays svg:nth-child(6){transform:rotate(3deg)}
.cal-main .weekdays svg:nth-child(7){transform:rotate(-2deg)}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:8px 14px;flex:1;align-content:space-between;padding-bottom:2px}
.cal-cell{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:74px;min-width:44px;background:transparent;border:2px solid transparent;cursor:pointer;padding:2px 0 0}
.cal-cell:hover{border-color:var(--paper);background:rgba(10,10,10,.5)}
.cal-cell:focus-visible{outline:3px solid var(--cyan);outline-offset:3px;background:rgba(10,10,10,.6)}
.cal-num{display:flex;align-items:center;justify-content:center;line-height:0;gap:0}
.cal-dig{display:block;height:66px;line-height:0;transform:rotate(var(--r,0deg)) translateY(var(--y,0px)) scale(var(--s,1));transform-origin:50% 55%}
.cal-dig svg,.cal-dig img{height:100%;width:auto;display:block}
.cal-dig + .cal-dig{margin-left:-5px}
.cal-cell.today .cal-num{transform:scale(1.04)}
.cal-cell.today{background:rgba(10,10,10,.55);border-color:var(--gold)}
.cal-spark{position:absolute;top:-8px;right:2px;width:34px;height:34px;pointer-events:none;filter:drop-shadow(2px 2px 0 var(--ink))}
.cal-event{position:absolute;bottom:-2px;left:50%;transform:translateX(-50%) rotate(-2deg);font-family:var(--mono);font-size:9px;letter-spacing:.04em;text-transform:uppercase;background:var(--paper);color:var(--ink);border:1.5px solid var(--ink);padding:0 4px;white-space:nowrap;line-height:1.45}
.cal-event.now{background:var(--gold);color:var(--ink)}
.cal-event.hol{background:var(--red);color:var(--white)}
.cal-cell.empty{cursor:default;pointer-events:none;opacity:1}
.cal-num.ghost,.cal-ghost{font-family:var(--display);font-size:44px;line-height:1;color:#8f8b84;-webkit-text-stroke:2px var(--ink)}
.cal-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.side-paper{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:6px 6px 0 var(--red);padding:14px 14px 12px;transform:rotate(.6deg)}
.side-head{display:flex;align-items:center;gap:10px;border-bottom:2px solid var(--ink);padding-bottom:8px;margin-bottom:10px}
.side-head .stamp{width:68px;flex:0 0 auto;text-align:center;border:2px solid var(--ink);overflow:hidden;transform:rotate(-2deg)}
.stamp .m{background:var(--red);color:var(--white);font-family:var(--display);font-size:10.5px;letter-spacing:.1em;padding:2px 3px}
.stamp .d{font-family:var(--display);font-size:25px;line-height:1;padding:2px 3px 3px;letter-spacing:-.01em}
.side-head h3{margin:0;font-family:var(--display);font-size:22px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--red-deep)}
.side-head span.sub{font-family:var(--mono);font-size:10px;letter-spacing:.07em;text-transform:uppercase;color:var(--meta-paper);display:block;margin-top:3px}
.side-sched{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.side-sched li{display:flex;align-items:baseline;gap:10px;border-bottom:1px dashed rgba(90,87,82,.35);padding-bottom:7px;font-size:13.5px}
.side-sched b{font-family:var(--mono);font-size:11.5px;min-width:44px}
.side-sched span{flex:1;font-weight:600}
.side-sched i{font-family:var(--mono);font-size:10.5px;font-style:normal;color:var(--meta-paper);white-space:nowrap}
.side-tags{display:flex;flex-wrap:wrap;gap:7px;margin-top:10px}
.mini-tag{font-family:var(--mono);font-size:10px;font-weight:700;letter-spacing:.06em;background:var(--ink);color:var(--paper);padding:3px 7px}
.mini-tag.gold{background:var(--gold);color:var(--ink)}
.mini-tag.red{background:var(--red);color:var(--white)}
.mini-tag.paper{background:var(--paper);color:var(--ink);border:1.5px solid var(--ink)}
.side-ink{background:rgba(10,10,10,.9);color:var(--paper);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--gold);padding:12px 14px}
.side-ink h4{margin:0 0 6px;font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;color:var(--gold)}
.side-ink ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:12.5px;color:var(--meta-ink)}
.side-ink li{display:flex;gap:8px;align-items:baseline}
.side-ink li b{color:var(--paper);font-family:var(--mono);font-size:11px;min-width:34px}

.mobile-zone{display:grid;grid-template-columns:390px 1fr;gap:34px;align-items:start;margin-top:24px}
.cal-phone{position:relative;width:390px;height:844px;border:2px solid var(--paper);border-radius:26px;overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.cal-phone .p-bg{position:absolute;inset:0;background:url('../../assets/backgrounds/bg-calendar-skyline.png') center/cover no-repeat;z-index:0}
.cal-phone .p-veil{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,10,10,.56),rgba(10,10,10,.28) 40%,rgba(10,10,10,.82))}
.pm-content{position:relative;z-index:2;height:100%;padding:14px 12px 96px;display:flex;flex-direction:column;gap:8px}
.pm-head{display:flex;align-items:center;gap:4px;flex:0 0 auto}
.pm-head .cal-month svg,.pm-head .cal-month img{height:34px;width:auto;display:block}
.pm-year{font-family:var(--mono);font-size:10px;letter-spacing:.08em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:2px 5px}
.pm-head .spacer{flex:1}
.pm-nav{flex:0 0 auto;width:44px;height:44px;display:grid;place-items:center;background:transparent;border:0;padding:0;cursor:pointer}
.pm-nav span{display:grid;place-items:center;width:30px;height:30px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);border-radius:50%;box-shadow:2px 2px 0 var(--ink);font-family:var(--display);font-size:17px;line-height:1;transition:transform 140ms ease,background-color 140ms ease,box-shadow 140ms ease}
.pm-nav:hover span{background:var(--gold);transform:translateY(-2px) scale(1.06);box-shadow:3px 4px 0 var(--ink)}
.pm-nav:active span{transform:scale(.94)}
.pm-nav:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;border-radius:50%}
.cal-phone .weekdays.mob{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;align-items:center;margin-top:0;flex:0 0 auto}
.cal-phone .weekdays.mob .wd{display:block;font-size:10px;letter-spacing:.01em;color:#fff;text-align:center;text-shadow:1px 1px 0 var(--ink);line-height:1.2}
.cal-phone .weekdays.mob .wd-0{font-family:var(--display);transform:rotate(-4deg);letter-spacing:.03em;font-size:10.5px}
.cal-phone .weekdays.mob .wd-1{font-family:var(--serif);font-style:italic;font-weight:700;transform:rotate(2deg)}
.cal-phone .weekdays.mob .wd-2{font-family:var(--body);font-weight:800;letter-spacing:.07em}
.cal-phone .weekdays.mob .wd-3{font-family:var(--display);transform:rotate(3deg)}
.cal-phone .weekdays.mob .wd-4{font-family:var(--serif);font-style:italic;font-weight:700;transform:rotate(-2deg)}
.cal-phone .weekdays.mob .wd.sat{color:var(--cyan);font-family:var(--display);transform:rotate(4deg);letter-spacing:.05em}
.cal-phone .weekdays.mob .wd.sun{color:#ff6b70;font-family:var(--serif);font-style:italic;font-weight:700;transform:rotate(-3deg);text-shadow:1px 1px 0 var(--ink),-1px -1px 0 var(--ink),1px -1px 0 var(--ink),-1px 1px 0 var(--ink)}
.cal-phone .cal-grid{display:grid;grid-template-columns:repeat(7,1fr);grid-auto-rows:58px;gap:4px 3px;flex:0 0 auto;min-height:0;padding:2px 0 0}
.cal-phone .cal-cell{min-height:0;min-width:0;border-width:1.5px;padding:0}
.cal-phone .cal-num{height:30px}
.cal-phone .cal-num svg,.cal-phone .cal-num img{height:100%;width:auto}
.cal-phone .cal-dig{height:30px;transform:rotate(calc(var(--r,0deg)*.55)) translateY(calc(var(--y,0px)*.4)) scale(var(--s,1))}
.cal-phone .cal-dig + .cal-dig{margin-left:0}
.cal-phone .cal-cell.today .cal-num{transform:translateY(-4px) scale(1.01)}
.cal-phone .cal-ev{position:absolute;bottom:-1px;left:50%;transform:translateX(-50%) rotate(-2deg);font-family:var(--mono);font-size:7px;letter-spacing:.02em;text-transform:uppercase;background:var(--paper);color:var(--ink);border:1px solid var(--ink);padding:0 3px;white-space:nowrap;line-height:1.4}
.cal-phone .cal-ev.now{background:var(--gold);color:var(--ink)}
.cal-phone .cal-ev.hol{background:var(--red);color:var(--white)}
.cal-cell.selected{border-color:var(--cyan);box-shadow:0 0 0 3px var(--cyan),4px 4px 0 var(--gold);background:rgba(10,10,10,.65);z-index:2}
.cal-empty-card{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:11px 12px;transform:rotate(-.4deg)}
.cal-empty-card b{display:block;font-family:var(--display);font-size:17px;letter-spacing:.04em;text-transform:uppercase;line-height:1.1;color:var(--red-deep)}
.cal-empty-card span{display:block;margin-top:5px;font-family:var(--mono);font-size:9px;letter-spacing:.04em;line-height:1.45;text-transform:uppercase;color:var(--meta-paper)}
.cal-phone .cal-spark{width:15px;height:15px;top:-6px;right:-4px}
.cal-phone .cal-event{font-size:7px;bottom:1px;padding:0 3px;letter-spacing:0}
.cal-phone .cal-num.ghost,.cal-phone .cal-ghost{font-size:26px}
.pm-notes{flex:1;min-height:0;display:flex;flex-direction:column;gap:7px;margin-top:2px}
.pm-notes-head{display:flex;align-items:center;gap:8px;flex:0 0 auto}
.pm-notes-head h3{margin:0;font-family:var(--display);font-size:18px;letter-spacing:.05em;text-transform:uppercase;color:var(--white);line-height:1;text-shadow:2px 2px 0 var(--ink)}
.cal-month-toggle{display:inline-flex;align-items:center;font:inherit;color:inherit;text-shadow:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;letter-spacing:inherit;line-height:inherit;text-transform:inherit;min-height:28px}
.cal-month-toggle:hover{text-decoration:underline;text-decoration-color:var(--gold);text-decoration-thickness:2px;text-underline-offset:3px}
.cal-month-toggle:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.pm-notes-head .mini-tag{margin-left:auto}
.pm-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:9px;padding:2px 4px 8px 2px;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5)}
.pm-scroll::-webkit-scrollbar{width:6px}
.pm-scroll::-webkit-scrollbar-track{background:rgba(10,10,10,.5)}
.pm-scroll::-webkit-scrollbar-thumb{background:var(--gold);border:1px solid var(--ink)}
.pm-scroll:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.pm-note{flex:0 0 auto;border:2px solid var(--ink);padding:9px 11px;background:var(--paper);color:var(--ink);box-shadow:4px 4px 0 var(--red-deep);transform:rotate(-.4deg)}
.pm-note:nth-child(2n){transform:rotate(.4deg);box-shadow:4px 4px 0 var(--ink)}
.pm-note.red{background:var(--red-deep);color:var(--white);border-color:var(--ink);box-shadow:4px 4px 0 var(--gold)}
.pm-note.is-today{border-color:var(--ink);box-shadow:4px 4px 0 var(--gold)}
.note-flag{display:inline-flex;align-items:center;gap:3px;font-family:var(--mono);font-size:7.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:var(--gold);color:var(--ink);border:1.5px solid var(--ink);padding:1px 5px;margin-bottom:5px;transform:rotate(-1.5deg)}
.pm-note.red .note-flag{background:var(--ink);color:var(--gold);border-color:var(--paper)}
${ANIM_CSS}
.pm-note b{display:block;font-size:13.5px;line-height:1.25}
.pm-note span{display:block;font-family:var(--mono);font-size:8.5px;letter-spacing:.07em;text-transform:uppercase;margin-top:4px;opacity:.85}
.pm-note.red span{color:var(--paper);opacity:1}
/* Locked Mementos nav (assets/mementos-assets.css, same as 19-view-profile.html) */
.cal-phone .m-nav{position:absolute;left:0;right:0;bottom:0;z-index:6}
${hubCss('.cal-phone')}

.mz-side{display:flex;flex-direction:column;gap:14px;min-width:0}
.rules-2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.rule{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:13px 15px}
.rule:nth-child(2){box-shadow:5px 5px 0 var(--cyan)}
.rule:nth-child(3){box-shadow:5px 5px 0 var(--gold)}
.rule:nth-child(4){box-shadow:5px 5px 0 var(--red-deep)}
.rule h3{margin:0 0 6px;font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep)}
.rule ul{margin:0;padding-left:18px;font-size:13px}
.rule li{margin-bottom:4px}
.legend{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:0}
.legend-item{display:flex;align-items:center;gap:8px;background:var(--ink);border:2px solid var(--paper);padding:8px 12px;color:var(--paper);font-size:13px}
.legend-item .lgnum{display:flex;align-items:center}
.legend-item .lgnum svg{height:38px;width:auto}
.legend-item b{font-family:var(--display);font-size:15px;letter-spacing:.05em;text-transform:uppercase}
.legend-item.sat{border-color:var(--cyan)}
.legend-item.sun{border-color:var(--red)}
.legend-item.day{border-color:var(--paper)}
.mz-note{background:rgba(10,10,10,.92);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--gold);padding:14px 16px;color:var(--meta-ink);font-size:13px;line-height:1.5}
.mz-note h3{margin:0 0 6px;font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;color:var(--gold)}
.mz-note ul{margin:0;padding-left:18px}
.mz-note li{margin-bottom:4px}
.mz-note b{color:var(--white)}
h2.sec{font-family:var(--display);font-size:26px;letter-spacing:.05em;text-transform:uppercase;margin:28px 0 8px;display:flex;align-items:center;gap:12px}
h2.sec::after{content:"";flex:1;height:2px;background:var(--red);transform:skewX(-24deg)}
.lede{margin:0 0 12px;color:var(--meta-ink);font-size:13.5px;max-width:1100px}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<main class="wrap">
  <header class="head">
    <div class="letter" aria-hidden="true">C</div>
    <div>
      <p class="kicker">Mementos · Calendar v2 · 2026-12-31 · mobile + web</p>
      <span class="final-tag">Final v2 proposal · calendar</span>
      <h1 class="h1">Calendar, <em>rebuilt</em></h1>
      <p class="intro"><b>Numbers as protagonists over the night skyline.</b> Each day mixes ransom digit styles — outline, ink tile, badge and slab — with its own rotation and lift, so two-digit numbers can pair two looks. White stays for weekdays, cyan for Saturdays and red for Sundays/holidays; weekdays also shift between display, serif italic, sans and slab lettering. Month as a ransom tile plate, paper schedule panel for what matters today.</p>
    </div>
    <aside class="note">
      <b>Colour rule</b>
      <p>Default day = white digit. Saturday = cyan. Sunday or workspace holiday = red. Today gets a gold spark + gold frame — never colour alone.</p>
    </aside>
  </header>
  <ul class="moves" aria-label="What this proposal changes">
    <li>Night-skyline backdrop</li>
    <li>Ransom day digits: white / cyan / red</li>
    <li>Ransom December month plate</li>
    <li>Italic serif weekday labels</li>
    <li>Gold spark on today</li>
    <li>Today plan paper panel</li>
  </ul>

  <h2 class="sr-only">Desktop calendar</h2>
  <section class="cal-stage" aria-label="Desktop December 2026 calendar proposal">
    <div class="cal-bg" aria-hidden="true"></div>
    <div class="cal-veil" aria-hidden="true"></div>
    <div class="cal-inner">
      <div class="cal-main">
        <div class="cal-head">
          <span class="cal-month">${inlineSvg('calendar/month-december.svg')}</span>
          <span class="cal-year">2026</span>
          <span class="spacer"></span>
          <button class="cal-arrow" type="button" aria-label="Previous month">‹</button>
          <span class="cal-chip on">MONTH</span><span class="cal-chip">WEEK</span><span class="cal-chip">AGENDA</span>
          <button class="cal-arrow" type="button" aria-label="Next month">›</button>
        </div>
        ${weekdayRow}
        ${calGrid()}
      </div>
      <aside class="cal-side">
        <section class="side-paper">
          <div class="side-head">
            <span class="stamp" aria-hidden="true"><span class="m">WED</span><span class="d">31</span></span>
            <div><h3>Today's plan</h3><span class="sub">WED 31 DEC · 3 events</span></div>
          </div>
          <ul class="side-sched">
            <li><b>09:00</b><span>Study · Zettelkasten deck</span><i>12 cards</i></li>
            <li><b>11:30</b><span>Triage inbox captures</span><i>12 new</i></li>
            <li><b>15:00</b><span>Sprint 14 review</span><i>4 tickets</i></li>
          </ul>
          <div class="side-tags"><span class="mini-tag red">STUDY</span><span class="mini-tag gold">TRIAGE</span><span class="mini-tag paper">SPRINT 14</span></div>
        </section>
        <section class="side-ink">
          <h4>This month</h4>
          <ul>
            <li><b>Dec 08</b><span>Holiday · no review scheduled</span></li>
            <li><b>Dec 25</b><span>Holiday · light day</span></li>
            <li><b>Sat/Sun</b><span>Weekend colouring — cyan / red</span></li>
            <li><b>Dec 31</b><span>Today · 3 events · 12 cards due</span></li>
          </ul>
        </section>
      </aside>
    </div>
  </section>

  <h2 class="sec">Mobile calendar</h2>
  <div class="mobile-zone">
    <article class="cal-phone" data-cal-phone aria-label="Mobile December 2026 calendar proposal">
      <div class="p-bg" aria-hidden="true"></div>
      <span class="p-veil" aria-hidden="true"></span>
      <div class="pm-content">
        <div class="pm-head">
          <span class="cal-month"><img class="month-plate-img" data-cal-month-img src="../../assets/calendar/month-december.svg" alt="December"></span>
          <span class="pm-year" data-cal-year>2026</span>
          <span class="spacer"></span>
          <button class="pm-nav" type="button" data-cal-prev aria-label="Previous month"><span>‹</span></button>
          <button class="pm-nav" type="button" data-cal-next aria-label="Next month"><span>›</span></button>
        </div>
        ${weekdaysMob}
        ${calGrid({ mobile: true })}
        <section class="pm-notes" aria-label="Month notes">
          <div class="pm-notes-head">
            <h3><button type="button" class="cal-month-toggle" data-cal-month-title aria-pressed="false" title="Show the whole month">December notes</button></h3>
            <span class="mini-tag gold" data-cal-count>FROM TODAY · 3</span>
          </div>
          <div class="pm-scroll" tabindex="0" role="region" aria-label="Month notes, scrollable list">
            <article class="pm-note red is-today"><span class="note-flag">★ TODAY</span><b>Wed 31 · 09:00 Study block — FSRS scheduler</b><span>TODAY · 12 DUE · LINKED NOTE “FSRS SCHEDULER”</span></article>
            <article class="pm-note is-today"><span class="note-flag">★ TODAY</span><b>Wed 31 · 11:30 Triage inbox captures</b><span>TODAY · 12 NEW · INBOX</span></article>
            <article class="pm-note is-today"><span class="note-flag">★ TODAY</span><b>Wed 31 · 15:00 Sprint 14 review</b><span>TODAY · 4 TICKETS · DUE JAN 08</span></article>
          </div>
        </section>
      </div>
      <nav class="m-nav" aria-label="Mobile primary navigation example" data-initial-slot="calendar">
        <a class="m-nav__item" href="#today">${inlineSvg('icons/today.svg')}<span class="m-nav__label">Today</span></a>
        <a class="m-nav__item" href="#inbox">${inlineSvg('icons/inbox.svg')}<span class="m-nav__label">Inbox</span></a>
        <button class="m-nav__item" type="button" data-nav-id="hub" aria-haspopup="true" aria-expanded="false" aria-label="Open menu hub">${inlineSvg('icons/menu.svg')}<span class="m-nav__label">Menu</span></button>
        <a class="m-nav__item" href="#study">${inlineSvg('icons/study.svg')}<span class="m-nav__label">Study</span></a>
        <a class="m-nav__item" href="#calendar" data-nav-id="calendar" data-slot="last" aria-current="page">${inlineSvg('icons/calendar.svg')}<span class="m-nav__label">Calendar</span></a>
      </nav>
      ${hubLayer({ slot: 'calendar' })}
    </article>
    <div class="mz-side">
      <div class="legend">
        <span class="legend-item day"><span class="lgnum">${inlineSvg('calendar/digit-white-slab-3.svg')}</span><b>Weekday · white</b></span>
        <span class="legend-item sat"><span class="lgnum">${inlineSvg('calendar/digit-cyan-badge-5.svg')}</span><b>Saturday · cyan</b></span>
        <span class="legend-item sun"><span class="lgnum">${inlineSvg('calendar/digit-red-tile-6.svg')}</span><b>Sunday / holiday · red</b></span>
      </div>
      <div class="rules-2">
        <div class="rule">
          <h3>Assets</h3>
          <ul>
            <li><code>calendar/digit-{white,cyan,red}-0…9.svg</code> — outlined digits; <code>-tile-</code>, <code>-badge-</code>, <code>-slab-</code> variants add ink cards, round badges and slanted plates in the same colour.</li>
            <li><code>calendar/weekday-mon…sun.svg</code> plus <code>-display-</code>, <code>-sans-</code>, <code>-slab-</code> variants — four lettering styles per weekday in white / cyan Sat / red Sun.</li>
            <li><code>calendar/month-december.svg</code> — ransom month plate; <code>month-frame.svg</code> blank for dynamic text.</li>
            <li>Backdrops: <code>bg-calendar-skyline.png</code> (9:16) + <code>-wide.png</code> (16:9).</li>
          </ul>
        </div>
        <div class="rule">
          <h3>Runtime rule</h3>
          <ul>
            <li><code>dow === 6</code> → cyan.</li>
            <li><code>dow === 0 || holidays.has(isoDate)</code> → red.</li>
            <li>otherwise white; <code>today</code> adds gold spark + gold frame.</li>
            <li>Holidays come from workspace calendar settings (demo: Dec 8 and Dec 25).</li>
            <li>Day buttons keep <code>aria-label</code> with full date/status; SVG digits are decorative.</li>
          </ul>
        </div>
        <div class="rule">
          <h3>Contrast &amp; touch</h3>
          <ul>
            <li>Digits carry ink + paper outlines and offset shadows so they stay readable over both sky and skyline.</li>
            <li>Cell target fills its grid row (≥44px tall even at 390px width), visible cyan focus ring.</li>
            <li>Veil over the backdrop keeps skyline atmosphere while event chips sit on solid paper/gold/red tags.</li>
            <li>Weekend accents are decorative/status only — cyan never body text on paper.</li>
          </ul>
        </div>
        <div class="rule">
          <h3>Mobile structure</h3>
          <ul>
            <li><code>pm-head</code> month plate + year · 44px prev/next month buttons · weekday strip 14px · grid auto 58px rows (5 or 6 weeks).</li>
            <li><code>pm-notes</code>: default lists only items from today onward in the month, nearest first; tap a day to filter that day (tap again → whole month); tap the month title to toggle whole month; prev/next month resets the filter. Notes marked TODAY with a gold flag; no FAB here (Notes page owns it).</li>
            <li>Bar 80px with the single floating red focus circle and 68px ink cut-out; no FAB here — the quick-note FAB lives only on the mobile Notes page, and capture is reachable from the hub menu.</li>
          </ul>
        </div>
      </div>
      <div class="mz-note">
        <h3>Hierarchy check</h3>
        <ul>
          <li><b>Primary:</b> the day numerals dominate — ransom digits mixing outline, ink tile, badge and slab at <b>32px (mobile) / 66px (web)</b> over the dark skyline with ink + paper outlines, each digit with its own angle and lift.</li>
          <li><b>Secondary:</b> the month plate and weekday labels set the frame; <b>today</b> is singled out by the gold frame + spark (shape cue, never colour alone).</li>
          <li><b>Tertiary:</b> schedule and events sit on opaque paper/gold tags; the red-deep/cyan/red colouring is reserved for weekend + holiday status, so it cannot compete with actions.</li>
        </ul>
      </div>
    </div>
  </div>

  <footer class="foot">
    <span>design/mementos-p5/27-calendar-v2.html · reworks 18-view-calendar · assets: calendar digits, weekdays, month plate, skyline backdrops, CSS</span>
    <span>Local assets only · no external URLs</span>
  </footer>
</main>
<script>
(function () {
  // Interactive mobile calendar: default remaining from today; day tap filters that day; tap day again or month title shows whole month; prev/next month arrows.
${calendarMobileJs({ rootSel: '.cal-phone' })}
${hubJsV2('.cal-phone')}
})();
</script>
</body>
</html>
`;
writeFileSync(join(DESIGN, '27-calendar-v2.html'), art27);
console.log('wrote 27-calendar-v2.html', art27.length);
