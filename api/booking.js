// /api/booking: the website's own booking calendar, shown after the consultation form.
//
//   GET  ?step=slots[&token=…] → { enabled, preview, timeZone, duration, slots: [ISO, …],
//                                   who?, booked? }  (who/booked only with a valid token)
//   POST ?step=book { token, start, notes } → creates the meeting in the firm's Google
//        Calendar with a Google Meet link and the client's uploaded documents attached.
//        Google emails the client the invitation; the firm gets an alert.
//
// The token comes from /api/consultation (also in the confirmation email's "Choose a
// time" link), so a booking is always tied to a saved request and its email address.
const { cors, send, clean, body } = require('./_supabase');
const { sendAlert, oneLine } = require('./_notify');
const g = require('./_google');
const sched = require('./_schedule');

const EXPIRED = 'This booking link has expired. Please send the form again, or email us to book.';
const FAILED = 'We couldn’t book that time just now. Please try again, or email us.';

// Only letters, spaces and name punctuation go into the invitation Google sends,
// so the form can't be used to send other people messages from the firm's calendar.
function safeName(raw) {
  return String(raw || '')
    .replace(/\S*\.\p{L}{2,}\S*/gu, ' ')          // anything that looks like a web address
    .replace(/[^\p{L}\p{M}' ’.-]+/gu, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 60);
}
function torontoWhen(ms) {
  return new Date(ms).toLocaleString('en-CA', {
    timeZone: sched.TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
  }) + ' ET';
}
function summary(ev) {
  return {
    start: ev.start && (ev.start.dateTime || ev.start.date),
    end: ev.end && (ev.end.dateTime || ev.end.date),
    meet: ev.hangoutLink || ''
  };
}
function logError(step, err) {
  // Step and Google's status/reason only; never names or emails.
  console.error('booking', step, err && (err.message || err.name));
}

async function slots(req, res, query) {
  if (!(await g.ready())) {
    return send(res, 200, { enabled: false, preview: process.env.VERCEL_ENV !== 'production', closed: sched.closedDays(Date.now()) });
  }
  const out = { enabled: true, timeZone: sched.TZ, duration: sched.DURATION_MIN };
  if (query.token) {
    const t = g.requestToken(String(query.token));
    if (!t) return send(res, 200, { ...out, expired: true, slots: [] });
    out.who = { name: t.n, email: t.e };
    const booked = await g.findBooking(t.r);
    if (booked) return send(res, 200, { ...out, booked: summary(booked), slots: [] });
  }
  out.slots = (await sched.openSlots(Date.now())).map((ms) => new Date(ms).toISOString());
  return send(res, 200, out);
}

async function book(req, res) {
  const b = body(req);
  const t = g.requestToken(b.token);
  if (!t) return send(res, 401, { error: EXPIRED });
  const start = Date.parse(clean(b.start, 40));
  if (!Number.isFinite(start)) return send(res, 400, { error: FAILED });

  // One meeting per request: a second click (or a reused link) returns the first one.
  const existing = await g.findBooking(t.r);
  if (existing) return send(res, 200, { ok: true, already: true, ...summary(existing) });

  if (!(await sched.isOpen(start, Date.now()))) {
    sched.clearCache();
    return send(res, 409, { error: 'Sorry, that time was just taken. Please pick another.', taken: true });
  }

  const folder = await g.requestFolder(t.r);
  const files = folder ? await g.listFiles(folder.id) : [];
  // Share first so the client can open the documents from the invitation right away.
  if (files.length) { try { await g.shareFolder(folder.id, t.e); } catch (e) { logError('share', e); } }

  const name = safeName(t.n);
  const end = start + sched.DURATION_MIN * 60000;
  const event = await g.createEvent({
    summary: `Free 20-minute consultation: ${name || 'Client'} & JRishiCPAs`,
    description: [
      'Your free 20-minute consultation with JRishiCPAs.',
      'Join with the Google Meet link in this invitation.',
      files.length ? `Your ${files.length === 1 ? 'document is' : `${files.length} documents are`} attached to this invitation.` : '',
      'Need a different time? Reply to this invitation or email us and we’ll find another.'
    ].filter(Boolean).join('\n\n'),
    start: { dateTime: new Date(start).toISOString(), timeZone: sched.TZ },
    end: { dateTime: new Date(end).toISOString(), timeZone: sched.TZ },
    attendees: [{ email: t.e, displayName: name || undefined }],
    conferenceData: { createRequest: { requestId: t.r, conferenceSolutionKey: { type: 'hangoutsMeet' } } },
    attachments: files.slice(0, 25).map((f) => ({
      fileUrl: f.webViewLink, title: f.name, mimeType: f.mimeType, iconLink: f.iconLink, fileId: f.id
    })),
    extendedProperties: { private: { jrRequest: t.r, jrSource: 'website' } },
    guestsCanInviteOthers: false,
    reminders: { useDefault: true }
  });
  sched.clearCache();

  // The client's notes go to the firm only, never into the invitation.
  await sendAlert({
    subject: `Consultation booked: ${oneLine(t.n || t.e, 80)}, ${torontoWhen(start)}`,
    title: 'New consultation booked',
    replyTo: t.e,
    rows: [
      ['Name', t.n],
      ['Email', t.e],
      ['When', torontoWhen(start)],
      ['Google Meet', event.hangoutLink || 'Link in the calendar event'],
      ['Documents', files.length ? files.map((f) => f.name).join('\n') : 'None'],
      ['Notes', clean(b.notes, 1000) || null]
    ],
    link: { href: event.htmlLink, label: 'Open in Google Calendar' },
    footer: 'Google has emailed the client the invitation. Reply to this email to contact them.'
  });

  return send(res, 201, { ok: true, ...summary(event), attached: Math.min(files.length, 25) });
}

module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const query = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const step = String(query.step || '');
  try {
    if (step === 'slots' && req.method === 'GET') return await slots(req, res, query);
    if (step === 'book' && req.method === 'POST') {
      if (!g.enabled()) return send(res, 503, { error: FAILED });
      return await book(req, res);
    }
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return send(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    logError(step, err);
    return send(res, 502, step === 'slots' ? { enabled: false, error: 'unavailable' } : { error: FAILED });
  }
};
module.exports._test = { safeName, torontoWhen };
