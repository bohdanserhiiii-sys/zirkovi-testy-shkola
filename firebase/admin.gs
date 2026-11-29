/**
 * «Зіркові тести» — адмін-скрипт для бази Firebase нового додатка (НЕ сервер 2-А).
 *
 * Що робить:
 *  - кожні 5 хв: ховає повідомлення чату, на які поскаржились; надсилає сповіщення
 *    «нові повідомлення в чаті класу» і «твій хід / запрошення в гру»;
 *  - щогодини: оновлює статистику для екрана «📊 Статистика» (бачить лише той, хто знає код);
 *  - щосуботи о 16:00 (після щотижневої задачі Claude): сповіщення «нові питання вже в додатку», якщо питання оновилися;
 *  - щосуботи о 6:00 і щосереди: оновлює покажчик тек з матеріалами Інтелекту (файл «Зіркові тести — покажчик матеріалів.json»
 *    на вашому Диску, бачите лише ви). Сам PDF не копіюється: щотижнева задача Claude читає теки за цим покажчиком.
 *
 * Як встановити (один раз):
 *  1. script.google.com → Новий проєкт → назва «Зіркові тести — адмін».
 *  2. Вставити цей файл у Code.gs. Налаштування проєкту → «Показувати appsscript.json» → вставити firebase/appsscript.json.
 *  3. Обрати функцію setup → Виконати → дозволити доступ (обліковий запис — власник проєкту Firebase).
 *  4. Налаштування проєкту → «Властивості скрипта» → додати INTELLECT_LOGIN і INTELLECT_PASSWORD
 *     (логін і пароль до розділу матеріалів на сайті; вписуєте самі, нікуди не передаються).
 *  5. У журналі виконання з'явиться код доступу до статистики. Його вводять у додатку:
 *     тестовий акаунт «Тест» → Для батьків → Статистика додатку.
 * Працює від імені власника проєкту, тому правила доступу Firestore його не обмежують.
 */
const PROJECT = 'zirkovi-testy-shkola';
const DOCS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
const FCM = 'https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send';
const DATA_URL = 'https://bohdanserhiiii-sys.github.io/zirkovi-testy-shkola/data.js';
const CHAT_PUSH_GAP = 30 * 60e3;   // не частіше ніж раз на 30 хв на клас
const ONLINE_GAP = 3 * 60e3;       // якщо учень щойно був у додатку — не турбуємо

const props = PropertiesService.getScriptProperties();

/* ---------- встановлення ---------- */
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('buildStats').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('weeklyPush').timeBased().onWeekDay(ScriptApp.WeekDay.SATURDAY).atHour(16).inTimezone('Europe/Kyiv').create();
  ScriptApp.newTrigger('refreshMaterials').timeBased().onWeekDay(ScriptApp.WeekDay.SATURDAY).atHour(6).inTimezone('Europe/Kyiv').create();
  ScriptApp.newTrigger('refreshMaterials').timeBased().onWeekDay(ScriptApp.WeekDay.WEDNESDAY).atHour(18).inTimezone('Europe/Kyiv').create();
  if (!props.getProperty('STATS_CODE')) {
    let c = ''; for (let i = 0; i < 12; i++) c += Math.floor(Math.random() * 10);
    props.setProperty('STATS_CODE', c);
  }
  if (!props.getProperty('LAST_CHAT')) props.setProperty('LAST_CHAT', String(Date.now()));
  if (!props.getProperty('LAST_GAME')) props.setProperty('LAST_GAME', String(Date.now()));
  buildStats();
  try { refreshMaterials(); } catch (e) { console.warn('Покажчик матеріалів: ' + e.message); }
  console.log('Готово. Код доступу до статистики: ' + props.getProperty('STATS_CODE'));
}
function showStatsCode() { console.log('Код доступу до статистики: ' + props.getProperty('STATS_CODE')); }
function newStatsCode() {
  const old = props.getProperty('STATS_CODE'); if (old) try { del('stats/' + old) } catch (e) {}
  props.deleteProperty('STATS_CODE'); setup();
}

/* ---------- Firestore REST ---------- */
function req(method, url, body) {
  const o = { method: method, muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT } };
  if (body) o.payload = JSON.stringify(body);
  const r = UrlFetchApp.fetch(url, o), code = r.getResponseCode(), txt = r.getContentText();
  if (code === 404 && method === 'get') return null;
  if (code >= 300) throw new Error(method + ' ' + url.replace(DOCS, '') + ' → ' + code + ' ' + txt.slice(0, 300));
  return txt ? JSON.parse(txt) : {};
}
function dec(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return decFields(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
  return null;
}
function decFields(f) { const o = {}; Object.keys(f || {}).forEach(k => o[k] = dec(f[k])); return o; }
function enc(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (typeof x === 'string') return { stringValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(enc) } };
  const f = {}; Object.keys(x).forEach(k => f[k] = enc(x[k])); return { mapValue: { fields: f } };
}
const idOf = name => name.split('/').pop();
function get(path) { const d = req('get', DOCS + '/' + path.split('/').map(encodeURIComponent).join('/')); return d ? decFields(d.fields) : null; }
function del(path) { req('delete', DOCS + '/' + path.split('/').map(encodeURIComponent).join('/')); }
function patch(path, obj, mask) {
  const q = (mask || []).map(m => 'updateMask.fieldPaths=' + encodeURIComponent(m)).join('&');
  const f = {}; Object.keys(obj).forEach(k => f[k] = enc(obj[k]));
  req('patch', DOCS + '/' + path.split('/').map(encodeURIComponent).join('/') + (q ? '?' + q : ''), { fields: f });
}
function listAll(coll) {
  const out = []; let tok = '';
  do {
    const r = req('get', DOCS + '/' + coll + '?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
    (r.documents || []).forEach(d => out.push(Object.assign({ _id: idOf(d.name) }, decFields(d.fields))));
    tok = r.nextPageToken || '';
  } while (tok);
  return out;
}
function query(coll, field, op, value) {
  const r = req('post', DOCS + ':runQuery', { structuredQuery: { from: [{ collectionId: coll }],
    where: { fieldFilter: { field: { fieldPath: field }, op: op, value: enc(value) } } } });
  return (r || []).filter(x => x.document).map(x => Object.assign({ _id: idOf(x.document.name) }, decFields(x.document.fields)));
}
const rid = r => String(r).replace(/\//g, '∕').slice(0, 200);
const kyivHour = () => +Utilities.formatDate(new Date(), 'Europe/Kyiv', 'H');
const kyivDay = d => Utilities.formatDate(d || new Date(), 'Europe/Kyiv', 'yyyy-MM-dd');

/* ---------- сповіщення ---------- */
function pushTo(tokens, title, body) {
  tokens = tokens.filter(Boolean); if (!tokens.length) return;
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT };
  for (let i = 0; i < tokens.length; i += 100) {
    const part = tokens.slice(i, i + 100);
    const res = UrlFetchApp.fetchAll(part.map(t => ({ url: FCM, method: 'post', contentType: 'application/json', headers: auth, muteHttpExceptions: true,
      payload: JSON.stringify({ message: { token: t.token, notification: { title: title, body: body },
        android: { priority: 'normal', notification: { channel_id: 'main' } } } }) })));
    res.forEach((r, j) => {   // застарілий токен — прибираємо
      if (r.getResponseCode() === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(r.getContentText()))
        try { patch('users/' + part[j].uid, {}, ['push']) } catch (e) {}
    });
  }
}
const tokensOf = uids => uids.map(u => { const d = get('users/' + u); return d && d.push ? { uid: u, token: d.push } : null; }).filter(Boolean);

/* ---------- кожні 5 хв ---------- */
function tick() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    try { moderate() } catch (e) { console.error(e) }
    try { chatPush() } catch (e) { console.error(e) }
    try { gamePush() } catch (e) { console.error(e) }
  } finally { lock.releaseLock() }
}

// скарга → повідомлення ховається для всіх (поле h.<id> у документі чату) + запис у modlog для перегляду
function moderate() {
  listAll('reports').forEach(r => {
    if (r.room && r.day && r.mid && /^[a-z0-9]{1,12}$/.test(r.mid)) {
      const path = 'chats/' + rid(r.room) + '__' + r.day, chat = get(path);
      if (chat) {
        const msg = (chat.m || []).find(x => x.mid === r.mid);
        patch(path, { h: { [r.mid]: true } }, ['h.`' + r.mid + '`']);
        if (msg) patch('modlog/' + r.mid, { room: r.room, day: r.day, author: msg.u || '', name: msg.n || '', text: msg.x || '', by: r.by || '', t: Date.now() });
      }
    }
    del('reports/' + r._id);
  });
}

function chatPush() {
  const last = +props.getProperty('LAST_CHAT') || Date.now(), now = Date.now();
  props.setProperty('LAST_CHAT', String(now));
  const h = kyivHour(); if (h < 7 || h >= 21) return;
  const sent = JSON.parse(props.getProperty('CHAT_SENT') || '{}');
  query('chats', 't', 'GREATER_THAN', last).forEach(c => {
    if (!c.room || c.room === 'TEST' || now - (sent[c.room] || 0) < CHAT_PUSH_GAP) return;
    const hid = c.h || {}, fresh = (c.m || []).filter(x => x.t > last && !hid[x.mid]);
    if (!fresh.length) return;
    const authors = new Set(fresh.map(x => x.u)), room = get('rooms/' + rid(c.room)) || {}, on = room.on || {};
    const uids = Object.keys(room.p || {}).filter(u => !authors.has(u) && !(now - (on[u] || 0) < ONLINE_GAP));
    pushTo(tokensOf(uids), '💬 Чат класу', fresh.length > 1 ? 'Нові повідомлення від однокласників' : 'Нове повідомлення від ' + (fresh[0].n || 'однокласника'));
    sent[c.room] = now;
  });
  Object.keys(sent).forEach(k => { if (now - sent[k] > 864e5) delete sent[k] });
  props.setProperty('CHAT_SENT', JSON.stringify(sent));
}

function gamePush() {
  const last = +props.getProperty('LAST_GAME') || Date.now(), now = Date.now();
  props.setProperty('LAST_GAME', String(now));
  const h = kyivHour(); if (h < 7 || h >= 21) return;
  const names = { ttt: 'хрестики-нулики', bs: 'морський бій' };
  query('games', 'updated', 'GREATER_THAN', last).forEach(g => {
    let to = '', body = '';
    if (g.status === 'invite') { to = g.b; body = (g.aName || 'Однокласник') + ' запрошує зіграти в ' + (names[g.type] || 'гру'); }
    else if (g.status === 'active') { to = g.turn === 'a' ? g.a : g.b; body = 'Твій хід у грі з ' + ((g.turn === 'a' ? g.bName : g.aName) || 'однокласником'); }
    if (!to) return;
    const room = g.cls ? get('rooms/' + rid(g.cls)) : null, on = (room && room.on) || {};
    if (now - (on[to] || 0) < ONLINE_GAP) return;   // і так у додатку
    pushTo(tokensOf([to]), '🎮 Гра', body);
  });
}

/* ---------- щосуботи ---------- */
function weeklyPush() {
  let upd = '';
  try { const m = UrlFetchApp.fetch(DATA_URL + '?' + Date.now()).getContentText().match(/"updated":"([^"]+)"/); upd = m ? m[1] : ''; } catch (e) {}
  if (!upd || upd === props.getProperty('LAST_DATA')) return;   // питання не оновлювались — не турбуємо
  props.setProperty('LAST_DATA', upd);
  const toks = listAll('users').filter(u => u.push && u.room !== 'TEST').map(u => ({ uid: u._id, token: u.push }));
  pushTo(toks, '⭐ Нові питання', 'Нова тема тижня вже в додатку. Заходь пройти тест!');
}

/* ---------- статистика ---------- */
function buildStats() {
  const code = props.getProperty('STATS_CODE'); if (!code) return;
  const users = listAll('users'), rooms = {};
  listAll('rooms').forEach(r => rooms[r._id] = r);
  const moved = new Set(); Object.values(rooms).forEach(r => Object.values(r.p || {}).forEach(x => { if (x && x.rf) moved.add(x.rf) }));
  const today = kyivDay(), days = {}, kids = [];
  users.forEach(u => {
    if (!u.room || u.room === 'TEST') return;
    const row = ((rooms[u.room] || {}).p || {})[u._id]; if (!row || moved.has(u._id)) return;   // moved — старий запис після відновлення на новому телефоні
    const use = u.use || {}, ds = Object.keys(use).sort();
    let n = 0, m = 0; ds.forEach(d => { n += +use[d].n || 0; m += +use[d].m || 0;
      const x = days[d] = days[d] || { d: d, kids: 0, n: 0, m: 0 }; x.kids++; x.n += +use[d].n || 0; x.m += +use[d].m || 0; });
    const cls = String(u.room).split('|').pop();
    kids.push({ name: (row.first || '') + ' ' + (row.last || ''), cls: cls, v: u.v || '', days: ds.length, n: n, m: m,
      tn: (use[today] || {}).n || 0, tm: (use[today] || {}).m || 0, last: ds[ds.length - 1] || '', lvl: row.lvl || '' });
  });
  kids.sort((a, b) => (b.last > a.last ? 1 : b.last < a.last ? -1 : b.m - a.m));
  const wk = kyivDay(new Date(Date.now() - 6 * 864e5)), sd = kids.reduce((a, k) => a + k.days, 0), totM = kids.reduce((a, k) => a + k.m, 0);
  const d = { ok: true, at: Date.now(), today: today, total: kids.length,
    todayKids: kids.filter(k => k.last === today).length, weekKids: kids.filter(k => k.last >= wk).length,
    totM: totM, avgN: sd ? Math.round(kids.reduce((a, k) => a + k.n, 0) / sd * 10) / 10 : 0, avgM: sd ? Math.round(totM / sd * 10) / 10 : 0,
    kids: kids.slice(0, 500), days: Object.values(days).sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 30) };
  patch('stats/' + code, { j: JSON.stringify(d), at: Date.now() });
}

/* ---------- покажчик матеріалів Інтелекту ---------- */
const SITE_I = 'https://intellect-ukraine.org';
const INDEX_NAME = 'Зіркові тести — покажчик матеріалів.json';

function siteCookies(resp, jar) {
  const h = resp.getAllHeaders(), sc = h['Set-Cookie'] || h['set-cookie'] || [];
  [].concat(sc).forEach(c => { const kv = String(c).split(';')[0], i = kv.indexOf('='); if (i > 0) jar[kv.slice(0, i).trim()] = kv.slice(i + 1); });
  return jar;
}
const cookieHdr = jar => Object.keys(jar).map(k => k + '=' + jar[k]).join('; ');

function refreshMaterials() {
  const login = props.getProperty('INTELLECT_LOGIN'), pass = props.getProperty('INTELLECT_PASSWORD');
  if (!login || !pass) throw new Error('Не вписано INTELLECT_LOGIN / INTELLECT_PASSWORD у властивостях скрипта');
  const jar = {};
  siteCookies(UrlFetchApp.fetch(SITE_I + '/login/', { muteHttpExceptions: true, followRedirects: false }), jar);
  const r = UrlFetchApp.fetch(SITE_I + '/auth/login.php', { method: 'post', muteHttpExceptions: true, followRedirects: false,
    headers: { Cookie: cookieHdr(jar), Referer: SITE_I + '/login/' },
    payload: { username: login, password: pass, next: '/parents/materials/' } });
  siteCookies(r, jar);
  const loc = String((r.getAllHeaders()['Location'] || r.getAllHeaders()['location'] || ''));
  if (/[?&]e=/.test(loc)) throw new Error('Сайт не прийняв логін або пароль');
  const page = UrlFetchApp.fetch(SITE_I + '/parents/materials/', { muteHttpExceptions: true, followRedirects: true, headers: { Cookie: cookieHdr(jar) } });
  const html = page.getContentText();
  const items = parseMaterials(html);
  if (items.length < 20) throw new Error('На сторінці матеріалів не знайдено посилань (' + items.length + '), можливо, змінився вхід');
  const json = JSON.stringify({ updated: new Date().toISOString(), note: 'Покажчик тек «Інтелект України». Приватний, не публікувати.', items: items });
  saveIndex(json);
  console.log('Покажчик оновлено: ' + items.length + ' посилань');
}

// <section data-group="…"> … <a data-month="…" data-grade="…" href="…drive.google.com…">текст</a>
function parseMaterials(html) {
  const out = [], secRe = /<section[^>]*data-group="([^"]*)"/g, secs = [];
  let m; while ((m = secRe.exec(html))) secs.push({ at: m.index, g: m[1] });
  const aRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/g;
  while ((m = aRe.exec(html))) {
    const attrs = m[1], href = (attrs.match(/href="([^"]+)"/) || [])[1] || '';
    if (!/google\.com/.test(href)) continue;
    const grade = +((attrs.match(/data-grade="(\d+)"/) || [])[1] || 0); if (!grade) continue;
    const month = (attrs.match(/data-month="([^"]*)"/) || [])[1] || '';
    const id = (href.match(/(?:folders\/|id=|\/d\/)([\w-]{20,})/) || [])[1] || ''; if (!id) continue;
    let grp = ''; secs.forEach(s => { if (s.at < m.index) grp = s.g; });
    const text = m[2].replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ')
      .replace('Відкрити теку на Google Диску', '').replace('Завантажити файл', '').trim();
    out.push({ g: grade, month: month, group: grp, title: text, id: id, kind: /folders/.test(href) ? 'folder' : 'file' });
  }
  return out;
}

/** Зберігає покажчик на Диск через Drive API (дозвіл drive.file: лише файли, створені цим скриптом). */
function saveIndex(json) {
  const sp = PropertiesService.getScriptProperties();
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const fid = sp.getProperty('INDEX_FILE_ID');
  if (fid) {
    const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files/' + fid + '?uploadType=media', {
      method: 'patch', contentType: 'application/json; charset=UTF-8', payload: Utilities.newBlob(json).getBytes(),
      headers: auth, muteHttpExceptions: true });
    if (r.getResponseCode() < 300) return fid;
  }
  const b = 'zt' + Date.now();
  const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify({ name: INDEX_NAME, mimeType: 'application/json' }) +
    '\r\n--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + json + '\r\n--' + b + '--';
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'post', contentType: 'multipart/related; boundary=' + b, payload: Utilities.newBlob(body).getBytes(),
    headers: auth, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('Drive: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  const id = JSON.parse(r.getContentText()).id;
  sp.setProperty('INDEX_FILE_ID', id);
  return id;
}
