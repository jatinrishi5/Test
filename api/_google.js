// Google Drive + Google Calendar helpers: client document uploads and the
// website's own booking calendar.
//
// Uses the firm's own Google account through an OAuth refresh token:
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN
//   (scopes: https://www.googleapis.com/auth/drive.file and
//            https://www.googleapis.com/auth/calendar.events)
//   GOOGLE_CALENDAR_ID (optional, default "primary"): the calendar bookings go into.
//   GOOGLE_BUSY_CALENDARS (optional): other calendar IDs, comma-separated, whose
//   events also block booking times.
// With any of the three missing, uploads are switched off.
//
// drive.file only lets this site see files and folders it created itself, never
// the rest of the firm's Drive.
const crypto = require('crypto');

const TIMEOUT_MS = 10000;
const ROOT_FOLDER_NAME = 'JRishiCPAs – Client documents';

function enabled() {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);
}
function calendarId() { return process.env.GOOGLE_CALENDAR_ID || 'primary'; }

// ---------- Signed tokens ----------
// Stateless proof that a request came from this site (an upload token handed out
// after a consultation request is saved, or an upload session). Signed with a key
// derived from server-only secrets, so a visitor can't forge or alter one.
function signingKey() {
  return crypto.createHash('sha256')
    .update('jrishicpas-uploads\n' + (process.env.GOOGLE_CLIENT_SECRET || '') + '\n' + (process.env.GOOGLE_REFRESH_TOKEN || ''))
    .digest();
}
function b64url(buf) { return Buffer.from(buf).toString('base64url'); }
function sign(payload) {
  const body = b64url(JSON.stringify(payload));
  const mac = b64url(crypto.createHmac('sha256', signingKey()).update(body).digest());
  return body + '.' + mac;
}
function verify(token) {
  if (typeof token !== 'string' || token.length > 4000) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = b64url(crypto.createHmac('sha256', signingKey()).update(body).digest());
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!payload || typeof payload.x !== 'number' || payload.x < Date.now()) return null;
  return payload;
}

// The token /api/consultation hands out after a request is saved: proves which
// request (r), email (e) and name (n) an upload or booking belongs to.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function requestToken(token) {
  const t = verify(token);
  return t && t.t === 'u' && typeof t.r === 'string' && /^[0-9a-f-]{36}$/.test(t.r) && EMAIL_RE.test(t.e || '') ? t : null;
}

// ---------- Access token ----------
let cached = { token: '', expires: 0 };
async function accessToken() {
  if (cached.token && cached.expires - 60000 > Date.now()) return cached.token;
  const r = await timed('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    }).toString()
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) throw new GoogleError('token', r.status, data.error || '');
  cached = { token: data.access_token, expires: Date.now() + (data.expires_in || 3600) * 1000 };
  return cached.token;
}

class GoogleError extends Error {
  constructor(step, status, reason) {
    super(`google ${step} failed (${status}${reason ? ' ' + reason : ''})`);
    this.step = step; this.status = status; this.reason = reason;
  }
}

async function timed(url, opts, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms || TIMEOUT_MS);
  try { return await fetch(url, { ...opts, signal: controller.signal }); } finally { clearTimeout(timer); }
}

// JSON call to a Google API with the access token. Throws GoogleError on failure.
async function api(step, url, opts) {
  const o = opts || {};
  const headers = { Authorization: `Bearer ${await accessToken()}`, ...(o.headers || {}) };
  if (o.json !== undefined) headers['Content-Type'] = 'application/json; charset=UTF-8';
  const r = await timed(url, { method: o.method || 'GET', headers, body: o.json !== undefined ? JSON.stringify(o.json) : o.body });
  if (o.raw) return r;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = data && data.error;
    const reason = (err && err.errors && err.errors[0] && err.errors[0].reason) || (err && err.status) || '';
    const e = new GoogleError(step, r.status, reason);
    e.detail = (err && err.message) || '';
    throw e;
  }
  return data;
}

// ---------- Drive ----------
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';

async function findOne(q, fields) {
  const url = `${DRIVE}?spaces=drive&pageSize=1&fields=${encodeURIComponent('files(' + fields + ')')}&q=${encodeURIComponent(q)}`;
  const data = await api('drive find', url);
  return (data.files && data.files[0]) || null;
}

let rootId = '';
async function rootFolder() {
  if (rootId) return rootId;
  const found = await findOne("appProperties has { key='jrRoot' and value='client-documents' } and trashed=false", 'id');
  if (found) return (rootId = found.id);
  const made = await api('drive root', `${DRIVE}?fields=id`, {
    method: 'POST',
    json: { name: ROOT_FOLDER_NAME, mimeType: FOLDER, appProperties: { jrRoot: 'client-documents' } }
  });
  return (rootId = made.id);
}

// One folder per consultation request, found again by its request id.
async function requestFolder(requestId, createAs) {
  const q = `appProperties has { key='jrRequest' and value='${requestId}' } and trashed=false`;
  const found = await findOne(q, 'id,webViewLink,appProperties');
  if (found || !createAs) return found;
  const parent = await rootFolder();
  return api('drive folder', `${DRIVE}?fields=id,webViewLink`, {
    method: 'POST',
    json: { name: createAs, mimeType: FOLDER, parents: [parent], appProperties: { jrRequest: requestId } }
  });
}

async function markFolder(folderId, props) {
  return api('drive mark', `${DRIVE}/${folderId}?fields=id`, { method: 'PATCH', json: { appProperties: props } });
}

async function listFiles(folderId) {
  const q = `'${folderId}' in parents and trashed=false and mimeType != '${FOLDER}'`;
  const url = `${DRIVE}?spaces=drive&pageSize=50&orderBy=createdTime&fields=${encodeURIComponent('files(id,name,size,mimeType,webViewLink,iconLink)')}&q=${encodeURIComponent(q)}`;
  const data = await api('drive list', url);
  return data.files || [];
}

// Starts a resumable upload and returns the session URL that the file's bytes go to.
async function startUpload({ folderId, name, mimeType, size }) {
  const r = await api('drive upload start', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
    method: 'POST',
    raw: true,
    headers: { 'X-Upload-Content-Type': mimeType, 'X-Upload-Content-Length': String(size) },
    json: { name, parents: [folderId], mimeType }
  });
  const location = r.headers.get('location');
  if (!r.ok || !location) throw new GoogleError('drive upload start', r.status, '');
  return location;
}

// Sends one chunk. Returns { done: true } when Google has the whole file, otherwise
// { next } with the byte offset Google expects next.
async function uploadChunk(sessionUrl, buf, offset, total) {
  const end = offset + buf.length - 1;
  const r = await timed(sessionUrl, {
    method: 'PUT',
    redirect: 'manual',
    headers: { 'Content-Length': String(buf.length), 'Content-Range': `bytes ${offset}-${end}/${total}` },
    body: buf
  }, 30000);
  if (r.status === 200 || r.status === 201) return { done: true };
  if (r.status === 308) {
    const range = r.headers.get('range'); // "bytes=0-4194303"
    const m = range && /bytes=0-(\d+)/.exec(range);
    return { done: false, next: m ? Number(m[1]) + 1 : 0 };
  }
  throw new GoogleError('drive upload chunk', r.status, '');
}

// Lets the client open the documents from their invite. Google requires a
// notification email when the address has no Google account, so retry with one.
async function shareFolder(folderId, email) {
  const url = (notify) => `https://www.googleapis.com/drive/v3/files/${folderId}/permissions?fields=id&sendNotificationEmail=${notify}` +
    (notify ? '&emailMessage=' + encodeURIComponent('Documents for your JRishiCPAs consultation.') : '');
  const json = { type: 'user', role: 'reader', emailAddress: email };
  try {
    return await api('drive share', url(false), { method: 'POST', json });
  } catch (e) {
    if (e.status === 400 && e.reason === 'invalidSharingRequest') return api('drive share', url(true), { method: 'POST', json });
    throw e;
  }
}

// ---------- Calendar ----------
const CAL = 'https://www.googleapis.com/calendar/v3/calendars';

// ---------- Health check ----------
// True once the refresh token works and both APIs answer, so the upload box only
// appears when uploads will succeed. Cached per server instance: 30 minutes when
// working, 2 minutes after a failure.
let health = { ok: false, at: 0 };
async function ready() {
  if (!enabled()) return false;
  if (health.at && Date.now() - health.at < (health.ok ? 30 : 2) * 60000) return health.ok;
  try {
    await accessToken();
    const now = new Date().toISOString();
    await Promise.all([
      rootFolder(),
      api('calendar check', `${CAL}/${encodeURIComponent(calendarId())}/events?maxResults=1&timeMin=${encodeURIComponent(now)}&fields=items(id)`)
    ]);
    health = { ok: true, at: Date.now() };
  } catch (e) {
    // Status and reason only, e.g. "google token failed (400 invalid_grant)".
    console.error('uploads health', e && e.message);
    health = { ok: false, at: Date.now() };
  }
  return health.ok;
}

// Events between two instants (expanded recurring events), all pages.
async function listEvents(calId, fromMs, toMs) {
  const items = [];
  let pageToken = '';
  do {
    const params = new URLSearchParams({
      timeMin: new Date(fromMs).toISOString(),
      timeMax: new Date(toMs).toISOString(),
      singleEvents: 'true',
      maxResults: '250',
      fields: 'nextPageToken,items(status,transparency,start,end,attendees(self,responseStatus))'
    });
    if (pageToken) params.set('pageToken', pageToken);
    const data = await api('calendar busy', `${CAL}/${encodeURIComponent(calId)}/events?${params}`);
    items.push(...(data.items || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken && items.length < 2500);
  return items;
}

const BOOKING_FIELDS = 'id,status,htmlLink,hangoutLink,start,end';

// The meeting already booked for a consultation request, if any.
async function findBooking(requestId) {
  const params = new URLSearchParams({
    privateExtendedProperty: `jrRequest=${requestId}`,
    maxResults: '5',
    fields: `items(${BOOKING_FIELDS})`
  });
  const data = await api('calendar booking find', `${CAL}/${encodeURIComponent(calendarId())}/events?${params}`);
  return (data.items || []).find((ev) => ev.status !== 'cancelled') || null;
}

// Creates the meeting with a Google Meet link and any attachments. Google emails
// the invitation to the attendees.
async function createEvent(event) {
  const q = `conferenceDataVersion=1&supportsAttachments=true&sendUpdates=all&fields=${encodeURIComponent(BOOKING_FIELDS)}`;
  return api('calendar create', `${CAL}/${encodeURIComponent(calendarId())}/events?${q}`, { method: 'POST', json: event });
}

module.exports = {
  enabled, ready, calendarId, sign, verify, requestToken, requestFolder, markFolder, listFiles, startUpload, uploadChunk, shareFolder,
  listEvents, findBooking, createEvent,
  GoogleError, _reset: () => { cached = { token: '', expires: 0 }; rootId = ''; health = { ok: false, at: 0 }; }
};
