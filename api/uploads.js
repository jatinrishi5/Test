// /api/uploads: documents a client adds to the booking form.
//
//   GET  ?step=config    → { enabled, preview }  (uploads are on once the Google keys are set and work;
//                        preview: show the box anyway on a preview link, without uploading)
//   POST ?step=start     { token, name, size } → { sid, chunkSize }
//   POST ?step=chunk&sid=…&offset=…  raw file bytes (≤ 4 MiB per request)
//   POST ?step=complete  { token } → alerts the firm with a link to the folder
//   POST ?step=attach    { token, startTime } → attaches the files to the Google
//                        Calendar event Cal.com created and shares them with the client
//
// The token comes from /api/consultation after the request is saved. Files go
// to the firm's Google Drive, one folder per request, and never touch Supabase.
// Bytes are relayed in chunks because Vercel caps a request body at 4.5 MB.
const { cors, send, clean, EMAIL } = require('./_supabase');
const { sendAlert, oneLine } = require('./_notify');
const g = require('./_google');

const MAX_FILES = 10;
const MAX_FILE = 10 * 1024 * 1024;     // 10 MB per file
const MAX_TOTAL = 25 * 1024 * 1024;    // 25 MB per request
const CHUNK = 4 * 1024 * 1024;         // a multiple of 256 KiB, as Google requires
const TYPES = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', heif: 'image/heif',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv', txt: 'text/plain'
};
const FAILED = 'We couldn’t upload this file just now.';

function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('too large'), { tooLarge: true })); req.destroy(); return; }
      chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  try { return JSON.parse((await readRaw(req, 16 * 1024)).toString('utf8') || '{}'); } catch (e) { return {}; }
}

// "../My T4 2025?.pdf" -> "My T4 2025_.pdf"; returns null for types we don't accept.
function cleanName(raw) {
  const name = String(raw || '').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, '_').replace(/\s+/g, ' ').trim();
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(name);
  const ext = m && m[1].toLowerCase();
  if (!ext || !TYPES[ext]) return null;
  const base = name.slice(0, -(ext.length + 1)).replace(/^[.\s_]+/, '').slice(0, 100) || 'Document';
  return { name: `${base}.${ext}`, mimeType: TYPES[ext] };
}

function folderName(t) {
  const day = new Date(t.i || Date.now()).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
  return `${day} – ${oneLine(t.n || t.e, 80)}`;
}

function uploadToken(req, b) {
  const t = g.verify(b.token);
  return t && t.t === 'u' && typeof t.r === 'string' && /^[0-9a-f-]{36}$/.test(t.r) && EMAIL.test(t.e || '') ? t : null;
}

function logError(step, err) {
  // Step and Google's status/reason only; never names, emails or file names.
  console.error('uploads', step, err && (err.message || err.name));
}

async function start(req, res) {
  const b = await readJson(req);
  const t = uploadToken(req, b);
  if (!t) return send(res, 401, { error: 'Your upload link has expired. Please refresh the page and try again.' });
  const file = cleanName(clean(b.name, 255));
  const size = Number(b.size);
  if (!file) return send(res, 400, { error: 'Please upload a PDF, photo, Word, Excel, CSV or text file.' });
  if (!Number.isInteger(size) || size < 1) return send(res, 400, { error: 'This file is empty.' });
  if (size > MAX_FILE) return send(res, 400, { error: 'Each file must be 10 MB or smaller.' });

  const folder = await g.requestFolder(t.r, folderName(t));
  const files = await g.listFiles(folder.id);
  if (files.length >= MAX_FILES) return send(res, 400, { error: `You can upload up to ${MAX_FILES} files.` });
  const used = files.reduce((n, f) => n + Number(f.size || 0), 0);
  if (used + size > MAX_TOTAL) return send(res, 400, { error: 'Your files can add up to 25 MB in total.' });

  const session = await g.startUpload({ folderId: folder.id, name: file.name, mimeType: file.mimeType, size });
  const sid = g.sign({ t: 's', u: session, s: size, x: Date.now() + 2 * 3600 * 1000 });
  return send(res, 200, { ok: true, sid, chunkSize: CHUNK });
}

async function chunk(req, res, query) {
  const s = g.verify(String(query.sid || ''));
  if (!s || s.t !== 's' || typeof s.u !== 'string' || !s.u.startsWith('https://www.googleapis.com/upload/drive/v3/files')) {
    return send(res, 401, { error: 'Your upload link has expired. Please try again.' });
  }
  const offset = Number(query.offset);
  if (!Number.isInteger(offset) || offset < 0 || offset >= s.s) return send(res, 400, { error: FAILED });
  let buf;
  try { buf = await readRaw(req, CHUNK); } catch (e) { return send(res, 413, { error: FAILED }); }
  const last = offset + buf.length === s.s;
  if (!buf.length || offset + buf.length > s.s || (!last && buf.length !== CHUNK)) return send(res, 400, { error: FAILED });
  const r = await g.uploadChunk(s.u, buf, offset, s.s);
  return send(res, 200, { ok: true, done: r.done, next: r.done ? s.s : r.next });
}

async function complete(req, res) {
  const t = uploadToken(req, await readJson(req));
  if (!t) return send(res, 401, { error: 'Expired' });
  const folder = await g.requestFolder(t.r);
  if (!folder) return send(res, 200, { ok: true, count: 0 });
  const files = await g.listFiles(folder.id);
  if (files.length && !(folder.appProperties && folder.appProperties.jrAlerted)) {
    await g.markFolder(folder.id, { jrAlerted: '1' });
    const total = files.reduce((n, f) => n + Number(f.size || 0), 0);
    await sendAlert({
      subject: `Documents from ${oneLine(t.n || t.e, 80)}: ${files.length} file${files.length === 1 ? '' : 's'}`,
      title: 'Documents uploaded with a consultation request',
      replyTo: t.e,
      rows: [
        ['Name', t.n],
        ['Email', t.e],
        ['Files', files.map((f) => f.name).join('\n')],
        ['Total size', (total / 1024 / 1024).toFixed(1) + ' MB']
      ],
      link: { href: folder.webViewLink, label: 'Open in Google Drive' },
      footer: 'Once the client picks a time, the files are attached to the Google Calendar invite and shared with them.'
    });
  }
  return send(res, 200, { ok: true, count: files.length });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function attach(req, res) {
  const b = await readJson(req);
  const t = uploadToken(req, b);
  if (!t) return send(res, 401, { error: 'Expired' });
  const startMs = Date.parse(clean(b.startTime, 40));
  if (!Number.isFinite(startMs) || startMs < Date.now() - 3600 * 1000 || startMs > Date.now() + 180 * 86400 * 1000) {
    return send(res, 400, { error: 'Invalid meeting time' });
  }
  const folder = await g.requestFolder(t.r);
  if (!folder) return send(res, 200, { ok: true, attached: 0 });
  const files = await g.listFiles(folder.id);
  if (!files.length) return send(res, 200, { ok: true, attached: 0 });

  // Cal.com adds the event to Google Calendar as it confirms the booking; allow a few seconds.
  let event = null;
  for (let i = 0; i < 4 && !event; i++) {
    if (i) await wait(2500);
    event = await g.findEvent(new Date(startMs).toISOString(), t.e);
  }
  if (!event) {
    // Usually the client changed their email in the calendar. Tell the firm so the
    // files can be attached by hand.
    await sendAlert({
      subject: `Attach documents by hand: ${oneLine(t.n || t.e, 80)}`,
      title: 'Couldn’t attach documents to the meeting automatically',
      replyTo: t.e,
      rows: [
        ['Name', t.n],
        ['Email', t.e],
        ['Meeting', new Date(startMs).toLocaleString('en-CA', { timeZone: 'America/Toronto', dateStyle: 'medium', timeStyle: 'short' }) + ' ET'],
        ['Files', files.map((f) => f.name).join('\n')]
      ],
      link: { href: folder.webViewLink, label: 'Open in Google Drive' },
      footer: 'No Google Calendar event at that time lists this email as a guest. Attach the files from Drive to the event, or share the folder with the client.'
    });
    return send(res, 200, { ok: true, attached: 0, reason: 'event_not_found' });
  }

  // Share first so the client can open the files from the invite as soon as it arrives.
  try { await g.shareFolder(folder.id, t.e); } catch (e) { logError('share', e); }
  const attached = await g.attachToEvent(event, files);
  return send(res, 200, { ok: true, attached, total: files.length });
}

async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const query = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const step = String(query.step || '');

  if (step === 'config' && req.method === 'GET') {
    // Preview links show the box before Google is connected, so the form can be
    // reviewed; nothing is uploaded. The live site keeps it hidden until then.
    const on = await g.ready();
    return send(res, 200, { enabled: on, preview: !on && process.env.VERCEL_ENV !== 'production' });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return send(res, 405, { error: 'Method not allowed' });
  }
  if (!g.enabled()) return send(res, 503, { error: 'Uploads aren’t available right now.' });

  try {
    if (step === 'start') return await start(req, res);
    if (step === 'chunk') return await chunk(req, res, query);
    if (step === 'complete') return await complete(req, res);
    if (step === 'attach') return await attach(req, res);
    return send(res, 404, { error: 'Not found' });
  } catch (err) {
    logError(step, err);
    return send(res, 502, { error: step === 'start' || step === 'chunk' ? FAILED : 'Something went wrong.' });
  }
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
module.exports._test = { cleanName, folderName, CHUNK, MAX_FILE };
