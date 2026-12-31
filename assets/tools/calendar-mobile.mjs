// Shared inline script for interactive mobile calendar (artboards 27 & 28).
// Behaviour: default = remaining items from today onward in the current month;
// click a day = only that day (may be empty); click same day again OR click the
// month-notes title = whole current month; prev/next month buttons switch months.
export function calendarMobileJs({ rootSel = '.phone' } = {}) {
  const EVENTS = [
    { date: '2026-12-08', time: '', title: 'Holiday — rest day', meta: 'HOLIDAY · NO REVIEW SCHEDULED', red: false },
    { date: '2026-12-12', time: '09:00', title: 'Study block — FSRS scheduler', meta: 'SATURDAY · 6 CARDS DUE', red: false },
    { date: '2026-12-17', time: '13:00', title: 'Weekly review', meta: 'REFLECTION NOTE · LINKED PROJECT', red: false },
    { date: '2026-12-22', time: '', title: 'Ship incremental indexing', meta: 'DEADLINE · PROJECT SPARK-14', red: false },
    { date: '2026-12-25', time: '', title: 'Holiday — light day', meta: 'HOLIDAY · NO REVIEW SCHEDULED', red: false },
    { date: '2026-12-29', time: '18:00', title: 'Review flashcards', meta: 'TASK · 12 DUE · ZETTELKASTEN', red: false },
    { date: '2026-12-31', time: '09:00', title: 'Study block — FSRS scheduler', meta: 'TODAY · 12 DUE · LINKED NOTE “FSRS SCHEDULER”', red: true },
    { date: '2026-12-31', time: '11:30', title: 'Triage inbox captures', meta: 'TODAY · 12 NEW · INBOX', red: false },
    { date: '2026-12-31', time: '15:00', title: 'Sprint 14 review', meta: 'TODAY · 4 TICKETS · DUE JAN 08', red: false },
    { date: '2027-01-04', time: '10:00', title: 'Sprint 15 kickoff', meta: 'REMINDER · SYNCED TO CALENDAR', red: false },
    { date: '2027-01-08', time: '09:00', title: 'Review 32 due cards', meta: 'STUDY · FSRS', red: false },
    { date: '2027-01-12', time: '09:30', title: 'Renew domain', meta: 'REMINDER · #ADMIN', red: false },
    { date: '2027-01-22', time: '16:00', title: 'Sprint 15 ends', meta: 'MILESTONE · SPRINT 15', red: false }
  ];
  return `
  (function () {
    var CAL_EVENTS = ${JSON.stringify(EVENTS)};
    var CAL_TODAY = '2026-12-31';
    var CAL_HOLIDAYS = { '2026-12-08': true, '2026-12-25': true };
    var CAL_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    var CAL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var CAL_PAIRS = [['outline', 'tile'], ['tile', 'outline'], ['badge', 'outline'], ['slab', 'badge'], ['outline', 'outline'], ['tile', 'tile'], ['slab', 'outline'], ['badge', 'tile'], ['outline', 'badge'], ['slab', 'slab'], ['tile', 'badge']];
    var CAL_SINGLE = ['tile', 'outline', 'badge', 'slab', 'outline', 'tile', 'badge', 'slab', 'outline'];
    function pad2(n) { return String(n).padStart(2, '0'); }
    function isoOf(y, m, d) { return y + '-' + pad2(m + 1) + '-' + pad2(d); }
    function dayStyles(n) {
      if (n < 10) return [CAL_SINGLE[(n - 1) % CAL_SINGLE.length], 'outline'];
      return CAL_PAIRS[(n * 3 + 2) % CAL_PAIRS.length];
    }
    function dayColor(y, m, d) {
      var iso = isoOf(y, m, d);
      var dow = new Date(Date.UTC(y, m, d)).getUTCDay();
      if (CAL_HOLIDAYS[iso] || dow === 0) return 'red';
      if (dow === 6) return 'cyan';
      return 'white';
    }
    function digitsHtml(n, color) {
      var styles = dayStyles(n);
      return String(n).split('').map(function (ch, i) {
        var style = styles[i % styles.length];
        var file = style === 'outline' ? 'digit-' + color + '-' + ch + '.svg' : 'digit-' + color + '-' + style + '-' + ch + '.svg';
        var rot = ((((n * 11 + i * 17 - 3) % 27) + 27) % 27) - 13;
        var lift = ((((n * 7 + i * 5) % 9) + 9) % 9) - 4;
        var sc = (0.94 + (((n + i * 3) % 5) * 0.03)).toFixed(2);
        return '<span class="cal-dig" style="--r:' + rot + 'deg;--y:' + lift + 'px;--s:' + sc + '"><img src="../../assets/calendar/' + file + '" alt=""></span>';
      }).join('');
    }
    function eventsFor(y, m) {
      var prefix = y + '-' + pad2(m + 1);
      return CAL_EVENTS.filter(function (ev) { return ev.date.indexOf(prefix) === 0; });
    }
    document.querySelectorAll('${rootSel}').forEach(function (root) {
      var grid = root.querySelector('.cal-grid');
      if (!grid) return;
      var notesEl = root.querySelector('.pm-notes, .m-notes');
      var scrollEl = root.querySelector('.pm-scroll, .m-scroll');
      var titleBtn = root.querySelector('[data-cal-month-title]');
      var countEl = root.querySelector('[data-cal-count]');
      var monthImg = root.querySelector('[data-cal-month-img]');
      var yearEl = root.querySelector('[data-cal-year]');
      var prevBtn = root.querySelector('[data-cal-prev]');
      var nextBtn = root.querySelector('[data-cal-next]');
      if (!notesEl || !scrollEl) return;
      var noteCls = notesEl.classList.contains('pm-notes') ? 'pm-note' : 'm-note';
      var viewY = 2026, viewM = 11;
      var mode = 'remaining';
      var selectedDay = null;
      function isRealMonth() { return viewY === 2026 && viewM === 11; }
      function parseDate(iso) { var p = iso.split('-').map(Number); return { y: p[0], m: p[1] - 1, d: p[2] }; }
      function renderGrid() {
        var firstDow = new Date(Date.UTC(viewY, viewM, 1)).getUTCDay();
        var lead = (firstDow + 6) % 7;
        var daysInMonth = new Date(Date.UTC(viewY, viewM + 1, 0)).getUTCDate();
        var prevDays = new Date(Date.UTC(viewY, viewM, 0)).getUTCDate();
        var monthPrefix = viewY + '-' + pad2(viewM + 1);
        var evs = eventsFor(viewY, viewM);
        var cells = '';
        for (var i = 0; i < lead; i++) cells += '<span class="cal-cell empty" aria-hidden="true"><span class="cal-ghost">' + (prevDays - lead + 1 + i) + '</span></span>';
        for (var d = 1; d <= daysInMonth; d++) {
          var iso = isoOf(viewY, viewM, d);
          var color = dayColor(viewY, viewM, d);
          var today = iso === CAL_TODAY;
          var picked = selectedDay === iso;
          var label = CAL_DAYS[new Date(Date.UTC(viewY, viewM, d)).getUTCDay()] + ' ' + d + ' ' + CAL_MONTHS[viewM].charAt(0).toUpperCase() + CAL_MONTHS[viewM].slice(1) + ' ' + viewY + (today ? ' · today' : '') + (CAL_HOLIDAYS[iso] ? ' · holiday' : '');
          var extra = today ? '<span class="cal-ev now">STUDY · 12</span>' : CAL_HOLIDAYS[iso] ? '<span class="cal-ev hol">HOLIDAY</span>' : '';
          var spark = today ? '<img class="cal-spark" src="../../assets/decor/spark-gold.svg" alt="">' : '';
          cells += '<button class="cal-cell' + (today ? ' today' : '') + (picked ? ' selected' : '') + '" type="button" aria-label="' + label + '" aria-pressed="' + picked + '" data-cal-day="' + iso + '" data-cal-color="' + color + '"><span class="cal-num">' + digitsHtml(d, color) + '</span>' + spark + extra + '</button>';
        }
        var used = lead + daysInMonth;
        var trail = (7 - (used % 7)) % 7;
        for (var g = 1; g <= trail; g++) cells += '<span class="cal-cell empty" aria-hidden="true"><span class="cal-ghost">' + g + '</span></span>';
        grid.innerHTML = cells;
        grid.setAttribute('aria-label', CAL_MONTHS[viewM].charAt(0).toUpperCase() + CAL_MONTHS[viewM].slice(1) + ' ' + viewY);
        grid.querySelectorAll('[data-cal-day]').forEach(function (cell) {
          cell.addEventListener('click', function () {
            var iso = cell.getAttribute('data-cal-day');
            if (mode === 'day' && selectedDay === iso) { mode = 'all'; selectedDay = null; }
            else { mode = 'day'; selectedDay = iso; }
            render();
          });
        });
      }
      function renderList() {
        var monthName = CAL_MONTHS[viewM].charAt(0).toUpperCase() + CAL_MONTHS[viewM].slice(1);
        var evs = eventsFor(viewY, viewM);
        var list;
        if (mode === 'day' && selectedDay) {
          list = evs.filter(function (ev) { return ev.date === selectedDay; });
        } else if (mode === 'all' || !isRealMonth()) {
          list = evs.slice();
        } else {
          list = evs.filter(function (ev) { return ev.date >= CAL_TODAY; });
        }
        list.sort(function (a, b) { return (a.date + ' ' + a.time).localeCompare(b.date + ' ' + b.time); });
        if (titleBtn) {
          titleBtn.textContent = monthName + ' notes';
          titleBtn.setAttribute('aria-pressed', String(mode === 'all'));
        }
        if (countEl) {
          if (mode === 'day' && selectedDay) {
            var pd = parseDate(selectedDay);
            countEl.textContent = CAL_DAYS[new Date(Date.UTC(pd.y, pd.m, pd.d)).getUTCDay()].slice(0, 3).toUpperCase() + ' ' + pd.d + ' · ' + list.length;
          } else if (mode === 'all' || !isRealMonth()) {
            countEl.textContent = 'WHOLE MONTH · ' + list.length;
          } else {
            countEl.textContent = 'FROM TODAY · ' + list.length;
          }
        }
        if (!list.length) {
          var msg1, msg2;
          if (mode === 'day' && selectedDay) {
            var dt = parseDate(selectedDay);
            msg1 = 'Nothing on ' + CAL_DAYS[new Date(Date.UTC(dt.y, dt.m, dt.d)).getUTCDay()] + ' ' + dt.d + ' ' + CAL_MONTHS[dt.m].slice(0, 3).replace(/^./, function (c) { return c.toUpperCase(); }) + '.';
            msg2 = 'Tap the day again or the month title to see the whole month.';
          } else {
            msg1 = 'Nothing scheduled in ' + monthName + ' ' + viewY + '.';
            msg2 = 'Use the arrows to change month, or create a task / reminder from Notes.';
          }
          scrollEl.innerHTML = '<div class="cal-empty-card"><b>' + msg1 + '</b><span>' + msg2 + '</span></div>';
        } else {
          scrollEl.innerHTML = list.map(function (ev) {
            var isToday = ev.date === CAL_TODAY;
            var p = parseDate(ev.date);
            var when = CAL_DAYS[new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay()].slice(0, 3) + ' ' + p.d + (ev.time ? ' · ' + ev.time : '');
            return '<article class="' + noteCls + (ev.red ? ' red' : '') + (isToday ? ' is-today' : '') + '">' +
              (isToday ? '<span class="note-flag">★ TODAY</span>' : '') +
              '<b>' + when + ' ' + ev.title + '</b><span>' + ev.meta + '</span></article>';
          }).join('');
        }
        scrollEl.scrollTop = 0;
      }
      function renderHeader() {
        var name = CAL_MONTHS[viewM];
        if (monthImg) { monthImg.src = '../../assets/calendar/month-' + name + '.svg'; monthImg.alt = name.charAt(0).toUpperCase() + name.slice(1); }
        if (yearEl) yearEl.textContent = String(viewY);
      }
      function render() { renderHeader(); renderGrid(); renderList(); }
      if (titleBtn) {
        titleBtn.addEventListener('click', function () {
          if (mode !== 'all') { mode = 'all'; selectedDay = null; }
          else if (isRealMonth()) { mode = 'remaining'; selectedDay = null; }
          render();
        });
      }
      function shiftMonth(delta) {
        viewM += delta;
        if (viewM < 0) { viewM = 11; viewY -= 1; }
        if (viewM > 11) { viewM = 0; viewY += 1; }
        selectedDay = null;
        mode = isRealMonth() ? 'remaining' : 'all';
        render();
      }
      if (prevBtn) prevBtn.addEventListener('click', function () { shiftMonth(-1); });
      if (nextBtn) nextBtn.addEventListener('click', function () { shiftMonth(1); });
      render();
    });
  })();
  `;
}
