// Availability for the free consultation, worked out from the firm's Google
// Calendar. Edit the rules below to change when people can book.
const g = require('./_google');

const TZ = 'America/Toronto';     // the firm's time zone; hours below are in it
const DURATION_MIN = 20;          // length of the call
const STEP_MIN = 30;              // start times every 30 minutes (9:00, 9:30, …)
const NOTICE_MIN = 4 * 60;        // earliest booking: 4 hours from now
const DAYS_AHEAD = 30;            // how far ahead people can book
// Weekly hours, Toronto time. 0 = Sunday … 6 = Saturday. Leave a day out to close it.
const HOURS = {
  1: [['09:00', '17:00']],
  2: [['09:00', '17:00']],
  3: [['09:00', '17:00']],
  4: [['09:00', '17:00']],
  5: [['09:00', '17:00']]
};
// No bookings on Ontario's public holidays (or the next weekday when one falls on a
// weekend). Set to false to take calls on holidays.
const CLOSED_ON_HOLIDAYS = true;

// ---------- Time zone arithmetic (no libraries) ----------
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hourCycle: 'h23', weekday: 'short',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
});
const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// Wall-clock parts of an instant in Toronto.
function parts(ms) {
  const p = {};
  for (const x of fmt.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second, wd: WEEKDAYS[p.weekday] };
}
// Minutes Toronto is ahead of UTC at an instant (e.g. -300 in winter).
function offsetMin(ms) {
  const p = parts(ms);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60000);
}
// Toronto wall-clock time -> UTC milliseconds (handles the DST switch).
function toUtc(y, m, d, h, mi) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = guess - offsetMin(guess) * 60000;
  const second = guess - offsetMin(first) * 60000;
  return second;
}
const hm = (s) => s.split(':').map(Number);

// ---------- Ontario public holidays, worked out for any year ----------
const iso = (d) => d.toISOString().slice(0, 10);
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
// The nth given weekday of a month, e.g. nth(2027, 2, 1, 3) = third Monday of February.
function nth(y, m, wd, n) {
  const first = utc(y, m, 1).getUTCDay();
  return utc(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7);
}
function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g0 = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g0 + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return utc(y, Math.floor(n / 31), (n % 31) + 1);
}
// Weekdays the firm is closed for a public holiday, as 'YYYY-MM-DD'.
function holidays(y) {
  const easter = easterSunday(y);
  const victoria = utc(y, 5, 24);                                   // Monday before May 25
  victoria.setUTCDate(24 - ((victoria.getUTCDay() + 6) % 7));
  const out = new Set();
  const days = [
    utc(y, 1, 1),                                                   // New Year's Day
    nth(y, 2, 1, 3),                                                // Family Day
    new Date(easter.getTime() - 2 * 86400000),                      // Good Friday
    victoria,                                                       // Victoria Day
    utc(y, 7, 1),                                                   // Canada Day
    nth(y, 9, 1, 1),                                                // Labour Day
    nth(y, 10, 1, 2),                                               // Thanksgiving
    utc(y, 12, 25),                                                 // Christmas Day
    utc(y, 12, 26)                                                  // Boxing Day
  ];
  // Weekday holidays first, so a weekend one moves to a day that isn't already off.
  const weekend = (d) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
  days.filter((d) => !weekend(d)).forEach((d) => out.add(iso(d)));
  days.filter(weekend).forEach((d) => {
    while (weekend(d) || out.has(iso(d))) d = new Date(d.getTime() + 86400000);
    out.add(iso(d));
  });
  return out;
}
const isHoliday = (day) => CLOSED_ON_HOLIDAYS && holidays(day.getUTCFullYear()).has(iso(day));
// Holidays inside the booking window (the preview's example calendar skips them too).
function closedDays(now) {
  const today = parts(now);
  const out = [];
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const day = utc(today.y, today.m, today.d + i);
    if (isHoliday(day)) out.push(iso(day));
  }
  return out;
}

// Every start time the weekly hours allow, from now + notice to the end of the window.
function candidates(now) {
  const earliest = now + NOTICE_MIN * 60000;
  const today = parts(now);
  const out = [];
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const day = new Date(Date.UTC(today.y, today.m - 1, today.d + i));
    if (isHoliday(day)) continue;
    const ranges = HOURS[day.getUTCDay()] || [];
    for (const [from, to] of ranges) {
      const [fh, fm] = hm(from); const [th, tm] = hm(to);
      for (let min = fh * 60 + fm; min + DURATION_MIN <= th * 60 + tm; min += STEP_MIN) {
        const start = toUtc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), Math.floor(min / 60), min % 60);
        if (start >= earliest) out.push(start);
      }
    }
  }
  return out;
}

// Calendar events -> busy [start, end) intervals. Events marked "Free", cancelled
// or declined don't block time. All-day events block the whole Toronto day.
function busyFrom(items) {
  const at = (t) => {
    if (!t) return null;
    if (t.dateTime) return Date.parse(t.dateTime);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t.date || '');
    return m ? toUtc(+m[1], +m[2], +m[3], 0, 0) : null;
  };
  const out = [];
  for (const ev of items || []) {
    if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
    const me = (ev.attendees || []).find((a) => a.self);
    if (me && me.responseStatus === 'declined') continue;
    const s = at(ev.start); const e = at(ev.end);
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) out.push([s, e]);
  }
  return out;
}

function free(starts, busy) {
  const len = DURATION_MIN * 60000;
  return starts.filter((s) => !busy.some(([b0, b1]) => s < b1 && s + len > b0));
}

async function busyBetween(from, to) {
  const extra = String(process.env.GOOGLE_BUSY_CALENDARS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ids = [...new Set([g.calendarId(), ...extra])];
  const lists = await Promise.all(ids.map((id) => g.listEvents(id, from, to)));
  return busyFrom(lists.flat());
}

// Open start times (UTC ms) for the whole booking window. Cached briefly per
// server instance so a busy page doesn't call Google on every view.
let cache = { at: 0, slots: [] };
async function openSlots(now) {
  if (cache.at && now - cache.at < 60000) return cache.slots.filter((s) => s >= now + NOTICE_MIN * 60000);
  const starts = candidates(now);
  const slots = starts.length ? free(starts, await busyBetween(now, starts[starts.length - 1] + DURATION_MIN * 60000)) : [];
  cache = { at: now, slots };
  return slots;
}

// Fresh check (no cache) right before booking one time.
async function isOpen(start, now) {
  if (!candidates(now).includes(start)) return false;
  return free([start], await busyBetween(start, start + DURATION_MIN * 60000)).length === 1;
}

module.exports = {
  TZ, DURATION_MIN, openSlots, isOpen, closedDays,
  clearCache: () => { cache = { at: 0, slots: [] }; },
  _test: { parts, offsetMin, toUtc, candidates, busyFrom, free, holidays, HOURS, STEP_MIN, NOTICE_MIN, DAYS_AHEAD }
};
