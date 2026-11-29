// «Зіркові тести»: рейтинг класу, привітання між учнями і статистика використання.
// Таблиця «Рейтинг класу — Зіркові тести» у папці «Тести Інтелект».
// Аркуші: перший — рейтинг; «Використання» — запуски й хвилини по днях;
// «Привітання» — готові фрази, які діти надсилають одне одному; «Підсумок» — статистика для Сергія;
// «Резерв» — резервна копія прогресу кожної дитини (для відновлення на новому пристрої).
var SHEET_ID = '1PMbF4EEBXutPE3ometx1nO-wrO5aezpDyZx55FPPs48';
var COLS = ['id','first','last','cls','world','face','lvl','xp','stars','m','u','s','mp','up','sp','v','updated','bd','ws','wk'];
var NUMS = {lvl:1,xp:1,stars:1,m:1,u:1,s:1,mp:1,up:1,sp:1,ws:1};
var USE_COLS = ['key','day','id','first','last','cls','launches','minutes','v','updated'];
var MSG_COLS = ['time','day','cls','from','fromName','to','k'];
var GREET_COUNT = 8;
var BK_COLS = ['id','updated','data'];
var CHAT_COLS = ['time','msgId','cls','id','name','face','text','reports','hidden'];
// Чат: модерація — видаліть рядок на аркуші «Чат» або поставте 1 у стовпці hidden.
// Вимкнути весь чат: аркуш «Налаштування», клітинка B1 = НІ.
var BAD = /(^|[^а-яіїєґёa-z])(за|на|по|від|от|у|в|при|роз|рас|з|с|ви|вы|до|пере|не|под|під|об|о)?(ху[йяеюїё]|п[иі]зд|бля(?![шх])|[еєё]б(а|ат|ан|ну|л|у)|[йи]об|сук[аиуое](?![пн])|сучк|муда|мудил|п[иі]д[оа]р|г[ао]ндон|залуп|шлюх|д[еи]б[іи]л|[іи]д[іи]от|лох(?!ин)|урод(?!ж)|вирод|срак|сран|жоп|дурн|дурен|дурак|дура\b|туп(ий|а\b|ак|орил|иц)|кретин|придур|г[іо]вн)/i;
var CONTACT = /(\d[\d\s\-().]{6,}\d|https?:|www\.|\.(com|ua|ru|net|org|me)\b|t\.me|@\w|viber|telegram|телеграм|вайбер|інстаграм|instagram|tiktok|тікток)/i;

function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function sheet_() { return ss_().getSheets()[0]; }
function tab_(name, cols) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, cols.length).setValues([cols]); sh.setFrozenRows(1); }
  return sh;
}

function txt_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function num_(v) { var n = Math.round(Number(v)); return isFinite(n) ? Math.max(0, Math.min(n, 10000000)) : 0; }
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function kyivDay_(d) { return Utilities.formatDate(d || new Date(), 'Europe/Kiev', 'yyyy-MM-dd'); }

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_({ok:false}); }
  var id = txt_(d.id || d.from, 64);
  if (!id) return out_({ok:false});
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (d.t === 'use') return out_(logUse_(d, id));
    if (d.t === 'msg') return out_(addMsg_(d, id));
    if (d.t === 'chat') return out_(addChat_(d, id));
    if (d.t === 'report') return out_(reportChat_(d));
    return out_(upsertPlayer_(d, id));
  } finally { lock.releaseLock(); }
}

function upsertPlayer_(d, id) {
  if (!txt_(d.first, 24) || !txt_(d.last, 24)) return {ok:false};
  var bd = /^\d{2}-\d{2}$/.test(String(d.bd || '')) ? "'" + d.bd : '';
  var row = COLS.map(function (c) {
    if (c === 'updated') return new Date();
    if (c === 'bd') return bd;
    if (c === 'wk') return /^\d{4}-\d{2}-\d{2}$/.test(String(d.wk || '')) ? "'" + d.wk : '';
    if (c === 'v') return "'" + txt_(d.v, 10).replace(/^'/, '');
    return NUMS[c] ? num_(d[c]) : txt_(d[c], c === 'face' ? 16 : 40);
  });
  var sh = sheet_();
  if (sh.getRange(1, COLS.length).getValue() !== COLS[COLS.length - 1]) sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
  var n = sh.getLastRow();
  var ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [];
  var at = -1;
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { at = i + 2; break; }
  if (at < 0) at = n + 1;
  sh.getRange(at, 1, 1, COLS.length).setValues([row]);
  if (typeof d.bk === 'string' && d.bk.length > 2 && d.bk.length < 45000 && d.bk.charAt(0) === '{') saveBackup_(id, d.bk);
  return {ok:true};
}
function saveBackup_(id, data) {
  var sh = tab_('Резерв', BK_COLS), n = sh.getLastRow();
  var ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [];
  var at = -1;
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { at = i + 2; break; }
  if (at < 0) at = n + 1;
  sh.getRange(at, 1, 1, 3).setValues([[id, new Date(), data]]);
}
// Віддає резервну копію лише тому, хто знає id і точне ім'я та прізвище з рейтингу.
function restore_(p) {
  var id = txt_(p.id, 64), low = function (x) { return String(x || '').trim().toLowerCase(); };
  if (!id) return {ok:false};
  var sh = sheet_(), n = sh.getLastRow();
  var rows = n > 1 ? sh.getRange(2, 1, n - 1, COLS.length).getValues() : [];
  var me = rows.filter(function (r) { return String(r[0]) === id; })[0];
  if (!me || low(me[1]) !== low(p.first) || low(me[2]) !== low(p.last)) return {ok:false, why:'nomatch'};
  var bs = ss_().getSheetByName('Резерв'), m = bs ? bs.getLastRow() : 0;
  var b = m > 1 ? bs.getRange(2, 1, m - 1, 3).getValues().filter(function (r) { return String(r[0]) === id; })[0] : null;
  return {ok:true, bk: b ? String(b[2]) : ''};
}

// The app sends running totals for the last few days, so repeating a request is harmless.
function logUse_(d, id) {
  var sh = tab_('Використання', USE_COLS);
  var n = sh.getLastRow();
  var keys = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  (Array.isArray(d.days) ? d.days.slice(-3) : []).forEach(function (x) {
    var day = String(x && x.d || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    var key = day + '|' + id;
    var row = [key, day, id, txt_(d.first, 24), txt_(d.last, 24), txt_(d.cls, 10), Math.min(num_(x.n), 500), Math.min(num_(x.m), 1440), txt_(d.v, 10), new Date()];
    var at = keys.indexOf(key);
    if (at < 0) { keys.push(key); at = keys.length - 1; }
    sh.getRange(at + 2, 1, 1, row.length).setValues([row]);
  });
  var cache = CacheService.getScriptCache();
  if (!cache.get('sum')) { cache.put('sum', '1', 120); try { summary_(); } catch (err) {} }
  return {ok:true};
}

function addMsg_(d, from) {
  var to = txt_(d.to, 64), k = Math.round(Number(d.k));
  if (!to || to === from || !(k >= 0 && k < GREET_COUNT)) return {ok:false};
  var sh = tab_('Привітання', MSG_COLS);
  var day = kyivDay_(), n = sh.getLastRow();
  var rows = n > 1 ? sh.getRange(Math.max(2, n - 500), 1, Math.min(n - 1, 501), MSG_COLS.length).getValues() : [];
  var mine = rows.filter(function (r) { return r[1] === day && String(r[3]) === from; });
  if (mine.length >= 30) return {ok:false, limit:true};
  if (mine.some(function (r) { return String(r[5]) === to && Number(r[6]) === k; })) return {ok:true, dup:true};
  sh.appendRow([new Date(), day, txt_(d.cls, 10), from, txt_(d.fromName, 50), to, k]);
  return {ok:true};
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.t === 'restore') return out_(restore_(p));
  if (p.t === 'stats') return out_(stats_(p));
  if (p.t === 'game') return out_(game_(p));
  if (p.t === 'chat' || p.t === 'report') {
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try { return out_(p.t === 'chat' ? addChat_(p, txt_(p.id, 64)) : reportChat_(p)); }
    finally { lock.releaseLock(); }
  }
  var cls = txt_(p.cls || '', 10);
  var sh = sheet_();
  var n = sh.getLastRow();
  var rows = n > 1 ? sh.getRange(2, 1, n - 1, COLS.length).getValues() : [];
  var players = [];
  rows.forEach(function (r) {
    var o = {};
    COLS.forEach(function (c, i) { o[c] = r[i] instanceof Date ? r[i].toISOString() : r[i]; });
    o.bd = String(o.bd || '').replace(/^'/, '');
    o.wk = o.wk instanceof Date || /T/.test(String(o.wk)) ? '' : String(o.wk || '').replace(/^'/, '');
    o.v = ver_(r[15]);
    if (!cls || String(o.cls) === cls) players.push(o);
  });
  var res = {ok:true, players:players};
  var inbox = txt_(p.inbox || '', 64);
  if (inbox) {
    var ms = ss_().getSheetByName('Привітання'), m = ms ? ms.getLastRow() : 0;
    var since = Date.now() - 60 * 864e5;
    res.msgs = m > 1 ? ms.getRange(2, 1, m - 1, MSG_COLS.length).getValues()
      .filter(function (r) { return String(r[5]) === inbox && new Date(r[0]).getTime() > since; })
      .map(function (r) { return {t:new Date(r[0]).toISOString(), from:String(r[3]), name:String(r[4]), k:Number(r[6])}; }) : [];
  }
  if (p.chat) {
    res.online = presence_(txt_(p.chat, 10), txt_(p.me || '', 64), p.test === '1');
    var rooms = [txt_(p.chat, 10)];
    if (p.test === '1') rooms.push('TEST');
    res.chat = chatFor_(rooms);
    res.chatOn = chatOn_();
    res.chatHour = chatHour_();
  }
  return out_(res);
}

function norm_(t) { return String(t).toLowerCase().replace(/[aа@]/g,'а').replace(/[eе]/g,'е').replace(/[oо0]/g,'о').replace(/[pр]/g,'р').replace(/[cс]/g,'с').replace(/[xх]/g,'х').replace(/[yу]/g,'у').replace(/[iі1]/g,'і').replace(/[kк]/g,'к').replace(/[\s.*_\-]+/g,''); }
function chatOn_() {
  var sh = tab_('Налаштування', ['Чат увімкнено', 'ТАК']);
  return !/^(ні|no|false|0)$/i.test(String(sh.getRange(1, 2).getValue()).trim());
}
function chatHour_() { var h = Number(Utilities.formatDate(new Date(), 'Europe/Kiev', 'H')); return h >= 7 && h < 21; }

function addChat_(d, id) {
  if (!chatOn_()) return {ok:false, why:'off'};
  if (!chatHour_()) return {ok:false, why:'night'};
  var text = String(d.text || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!text) return {ok:false};
  if (!id) return {ok:false};
  if (BAD.test(text) || BAD.test(norm_(text))) return {ok:false, why:'bad'};
  if (CONTACT.test(text)) return {ok:false, why:'contact'};
  var sh = tab_('Чат', CHAT_COLS), n = sh.getLastRow();
  var recent = n > 1 ? sh.getRange(Math.max(2, n - 300), 1, Math.min(n - 1, 301), CHAT_COLS.length).getValues() : [];
  var now = Date.now(), day = kyivDay_();
  var mine = recent.filter(function (r) { return String(r[3]) === id; });
  if (mine.some(function (r) { return now - new Date(r[0]).getTime() < 5000; })) return {ok:false, why:'fast'};
  if (mine.filter(function (r) { return kyivDay_(new Date(r[0])) === day; }).length >= 80) return {ok:false, why:'limit'};
  var msgId = Utilities.getUuid().slice(0, 8);
  sh.appendRow([new Date(), msgId, txt_(d.cls, 10), id, txt_(d.name, 50), txt_(d.face, 16), /^[=+\-@]/.test(text) ? "'" + text : text, 0, 0]);
  return {ok:true, msgId:msgId};
}
function reportChat_(d) {
  var sh = tab_('Чат', CHAT_COLS), n = sh.getLastRow(), mid = txt_(d.msgId, 12);
  if (n < 2 || !mid) return {ok:false};
  var ids = sh.getRange(2, 2, n - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === mid) {
    var c = sh.getRange(i + 2, 8), v = (Number(c.getValue()) || 0) + 1; c.setValue(v);
    if (v >= 2) sh.getRange(i + 2, 9).setValue(1);
    sh.getRange(i + 2, 1, 1, CHAT_COLS.length).setBackground('#FCE1EA');
    return {ok:true};
  }
  return {ok:false};
}
function chatFor_(rooms) {
  var sh = ss_().getSheetByName('Чат'), n = sh ? sh.getLastRow() : 0;
  if (n < 2) return [];
  return sh.getRange(Math.max(2, n - 1500), 1, Math.min(n - 1, 1501), CHAT_COLS.length).getValues()
    .filter(function (r) { return rooms.indexOf(String(r[2])) >= 0 && !Number(r[8]) && r[1]; })
    .slice(-120)
    .map(function (r) { return {t:new Date(r[0]).toISOString(), mid:String(r[1]), cls:String(r[2]), id:String(r[3]), name:String(r[4]), face:String(r[5]), text:String(r[6]).replace(/^'/, '')}; });
}

// «Підсумок»: скільки учнів встановили додаток, як часто й скільки хвилин ним користуються.
// Тестовий акаунт (клас TEST) не враховується.
// Таблиця могла перетворити версію «1.5» на дату 1 травня — повертаємо як було.
function ver_(v) { return v instanceof Date ? v.getDate() + '.' + (v.getMonth() + 1) : String(v || '').replace(/^'/, ''); }
function statsData_() {
  var ss = ss_();
  var pr = sheet_().getDataRange().getValues().slice(1).filter(function (r) { return r[0] && String(r[3]) !== 'TEST'; });
  var us = ss.getSheetByName('Використання');
  var ur = us ? us.getDataRange().getValues().slice(1).filter(function (r) { return r[0] && String(r[5]) !== 'TEST'; }) : [];
  var today = kyivDay_(), week = kyivDay_(new Date(Date.now() - 6 * 864e5));
  var per = {}, byDay = {};
  pr.forEach(function (r) { per[r[0]] = {name: r[1] + ' ' + r[2], cls: r[3], v: ver_(r[15]), lvl: r[6], xp: r[7], days: 0, n: 0, m: 0, first: '', last: '', tn: 0, tm: 0}; });
  ur.forEach(function (r) {
    var day = r[1] instanceof Date ? kyivDay_(r[1]) : String(r[1]), id = r[2], p = per[id] || (per[id] = {name: r[3] + ' ' + r[4], cls: r[5], v: ver_(r[8]), lvl: '', xp: '', days: 0, n: 0, m: 0, first: '', last: '', tn: 0, tm: 0});
    p.days++; p.n += Number(r[6]) || 0; p.m += Number(r[7]) || 0;
    if (!p.first || day < p.first) p.first = day;
    if (!p.last || day > p.last) p.last = day;
    if (day === today) { p.tn = Number(r[6]) || 0; p.tm = Number(r[7]) || 0; }
    var b = byDay[day] || (byDay[day] = {kids: 0, n: 0, m: 0});
    b.kids++; b.n += Number(r[6]) || 0; b.m += Number(r[7]) || 0;
  });
  var list = Object.keys(per).map(function (k) { return per[k]; });
  var kidDays = ur.length, totN = 0, totM = 0;
  list.forEach(function (p) { totN += p.n; totM += p.m; });
  return {today: today, week: week, list: list, byDay: byDay, kidDays: kidDays, totN: totN, totM: totM};
}
var r1 = function (x) { return Math.round(x * 10) / 10; };
function summary_() {
  var ss = ss_(), S = statsData_(), today = S.today, week = S.week, list = S.list, byDay = S.byDay, kidDays = S.kidDays, totN = S.totN, totM = S.totM;
  var sh = ss.getSheetByName('Підсумок') || ss.insertSheet('Підсумок');
  sh.clear();
  var top = [
    ['📊 Статистика «Зіркових тестів»', ''],
    ['Оновлено', new Date()],
    ['Учнів встановили додаток', list.length],
    ['Заходили сьогодні', list.filter(function (p) { return p.last === today; }).length],
    ['Заходили за останні 7 днів', list.filter(function (p) { return p.last >= week; }).length],
    ['Запусків на день (у середньому на учня)', kidDays ? r1(totN / kidDays) : 0],
    ['Хвилин на день (у середньому на учня)', kidDays ? r1(totM / kidDays) : 0],
    ['Хвилин усього, всі учні', totM]
  ];
  sh.getRange(1, 1, top.length, 2).setValues(top);
  sh.getRange(1, 1).setFontWeight('bold').setFontSize(14);
  var head = ['Учень', 'Клас', 'Версія', 'Перший день', 'Останній день', 'Днів заходив', 'Запусків усього', 'Хвилин усього', 'Запусків на день', 'Хвилин на день', 'Сьогодні запусків', 'Сьогодні хвилин', 'Рівень', 'Досвід'];
  list.sort(function (a, b) { return b.m - a.m; });
  var body = list.map(function (p) {
    return [p.name, p.cls, "'" + p.v, p.first, p.last, p.days, p.n, p.m, p.days ? r1(p.n / p.days) : 0, p.days ? r1(p.m / p.days) : 0, p.tn, p.tm, p.lvl, p.xp];
  });
  var at = top.length + 2;
  sh.getRange(at, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#FFE7A8');
  if (body.length) sh.getRange(at + 1, 1, body.length, head.length).setValues(body);
  at += body.length + 3;
  var days = Object.keys(byDay).sort().reverse().slice(0, 60);
  sh.getRange(at, 1, 1, 4).setValues([['Дата', 'Учнів заходило', 'Запусків', 'Хвилин']]).setFontWeight('bold').setBackground('#D9ECFF');
  if (days.length) sh.getRange(at + 1, 1, days.length, 4).setValues(days.map(function (k) { return [k, byDay[k].kids, byDay[k].n, byDay[k].m]; }));
  sh.autoResizeColumns(1, head.length);
}

// Статистика для тестового режиму додатку: лише з кодом доступу (аркуш «Налаштування», клітинка B2).
function statsKey_() {
  var sh = tab_('Налаштування', ['Чат увімкнено', 'ТАК']);
  if (String(sh.getRange(2, 1).getValue()) !== 'Код статистики') sh.getRange(2, 1).setValue('Код статистики');
  var k = String(sh.getRange(2, 2).getValue()).replace(/^'/, '').trim();
  if (!/^\d{6}$/.test(k)) { k = String(100000 + Math.floor(Math.random() * 900000)); sh.getRange(2, 2).setValue("'" + k); }
  return k;
}
function stats_(p) {
  if (String(p.key || '') !== statsKey_()) return {ok:false, why:'key'};
  var S = statsData_();
  var kids = S.list.map(function (x) {
    return {name: x.name, cls: String(x.cls), v: String(x.v), first: x.first, last: x.last, days: x.days, n: x.n, m: x.m, tn: x.tn, tm: x.tm, lvl: x.lvl, xp: x.xp};
  }).sort(function (a, b) { return b.m - a.m; });
  var days = Object.keys(S.byDay).sort().reverse().slice(0, 30).map(function (k) { var b = S.byDay[k]; return {d: k, kids: b.kids, n: b.n, m: b.m}; });
  return {ok:true, at: new Date().toISOString(), today: S.today,
    total: kids.length,
    todayKids: kids.filter(function (x) { return x.last === S.today; }).length,
    weekKids: kids.filter(function (x) { return x.last >= S.week; }).length,
    avgN: S.kidDays ? r1(S.totN / S.kidDays) : 0, avgM: S.kidDays ? r1(S.totM / S.kidDays) : 0, totM: S.totM,
    kids: kids, days: days};
}

// ---------- Ігри з однокласниками: хрестики-нолики (ttt) і морський бій (bs, поле 6×6) ----------
// Аркуш «Ігри». Кораблі суперника зберігаються лише тут (стовпець secret) і не віддаються клієнту.
var GAME_COLS = ['gid','type','cls','a','aName','b','bName','status','turn','state','secret','winner','created','updated','react'];
var GAME_DAILY = 5;          // скільки ігор з однокласниками на день може почати/прийняти одна дитина
var BS_N = 6, BS_SIZES = [3,2,2,1,1,1];
function gamesSh_() { return tab_('Ігри', GAME_COLS); }
function gRows_() {
  var sh = gamesSh_(), n = sh.getLastRow();
  var vals = n > 1 ? sh.getRange(2, 1, n - 1, GAME_COLS.length).getValues() : [];
  return vals.map(function (r, i) {
    var o = {row: i + 2};
    GAME_COLS.forEach(function (c, j) { o[c] = r[j]; });
    ['state','secret','react'].forEach(function (c) { try { o[c] = o[c] ? JSON.parse(o[c]) : {}; } catch (e) { o[c] = {}; } });
    o.created = o.created instanceof Date ? o.created : new Date(o.created || 0);
    return o;
  });
}
function gSave_(g) {
  var row = GAME_COLS.map(function (c) {
    if (c === 'updated') return new Date();
    if (c === 'state' || c === 'secret' || c === 'react') return JSON.stringify(g[c] || {});
    return g[c] == null ? '' : g[c];
  });
  var sh = gamesSh_();
  if (g.row) sh.getRange(g.row, 1, 1, GAME_COLS.length).setValues([row]);
  else { sh.appendRow(row); g.row = sh.getLastRow(); }
}
function gCleanup_() {
  var sh = gamesSh_(), rows = gRows_(), old = Date.now() - 7 * 864e5;
  for (var i = rows.length - 1; i >= 0; i--) {
    var u = rows[i].updated instanceof Date ? rows[i].updated.getTime() : new Date(rows[i].updated || 0).getTime();
    if (u < old) sh.deleteRow(rows[i].row);
  }
}
function gDailyCount_(rows, id) {
  var today = kyivDay_();
  return rows.filter(function (g) {
    return kyivDay_(g.created) === today && (g.a === id || (g.b === id && g.status !== 'invite' && g.status !== 'declined'));
  }).length;
}
function bsCells_(ships) { var s = {}; ships.forEach(function (sh) { sh.forEach(function (c) { s[c] = 1; }); }); return s; }
function bsValid_(ships) {
  if (!Array.isArray(ships) || ships.length !== BS_SIZES.length) return false;
  var sizes = ships.map(function (s) { return Array.isArray(s) ? s.length : 0; }).sort().reverse().join();
  if (sizes !== BS_SIZES.slice().sort().reverse().join()) return false;
  var own = {}, ok = true;
  ships.forEach(function (s, k) {
    var rs = s.map(function (c) { return Math.floor(c / BS_N); }), cs = s.map(function (c) { return c % BS_N; });
    s.forEach(function (c) { if (!(c >= 0 && c < BS_N * BS_N) || c !== Math.floor(c) || own[c] != null) ok = false; own[c] = k; });
    var srt = s.slice().sort(function (x, y) { return x - y; });
    var horiz = rs.every(function (r) { return r === rs[0]; }), vert = cs.every(function (c) { return c === cs[0]; });
    var step = horiz ? 1 : vert ? BS_N : 0;
    if (!step) ok = false;
    for (var i = 1; i < srt.length; i++) if (srt[i] - srt[i - 1] !== step) ok = false;
  });
  if (!ok) return false;
  // кораблі не торкаються один одного (навіть кутами)
  Object.keys(own).forEach(function (c) {
    c = +c; var r = Math.floor(c / BS_N), q = c % BS_N;
    for (var dr = -1; dr <= 1; dr++) for (var dq = -1; dq <= 1; dq++) {
      var rr = r + dr, qq = q + dq; if (rr < 0 || qq < 0 || rr >= BS_N || qq >= BS_N) continue;
      var o = own[rr * BS_N + qq]; if (o != null && o !== own[c]) ok = false;
    }
  });
  return ok;
}
function tttWin_(b) {
  var L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (var i = 0; i < L.length; i++) { var l = L[i]; if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return b[l[0]]; }
  return b.every(function (x) { return x; }) ? 'draw' : '';
}
// що бачить конкретний гравець
function gView_(g, id) {
  var me = g.a === id ? 'a' : 'b', op = me === 'a' ? 'b' : 'a';
  var v = {gid: g.gid, type: g.type, me: me, a: g.a, aName: g.aName, b: g.b, bName: g.bName, status: g.status,
    turn: g.turn, winner: g.winner, react: g.react || {}, upd: (g.updated instanceof Date ? g.updated : new Date()).getTime()};
  if (g.type === 'ttt') v.board = g.state.board || [];
  else {
    var sec = g.secret || {}, st = g.state || {};
    v.myShips = sec[me] || null;
    v.shots = {me: (st.shots || {})[me] || {}, op: (st.shots || {})[op] || {}};   // {cell: 'h'|'m'|'s'}
    v.sunkOp = (st.sunk || {})[op] || [];  // кораблі суперника, які я потопив (списки клітинок)
    if (g.status === 'done') v.opShips = sec[op] || null;   // після гри можна побачити, де були кораблі
  }
  return v;
}
function game_(p) {
  var id = txt_(p.id, 64), op = String(p.op || '');
  if (!id) return {ok:false};
  if (op === 'list') {
    var rows = gRows_(), recent = Date.now() - 2 * 864e5;
    var list = rows.filter(function (g) {
      if (g.a !== id && g.b !== id) return false;
      if (g.status === 'declined') return g.a === id && g.updated.getTime() > Date.now() - 3600e3;
      return g.status !== 'done' || (g.updated instanceof Date && g.updated.getTime() > recent);
    }).map(function (g) { return gView_(g, id); });
    return {ok:true, games:list, today: gDailyCount_(rows, id), limit: GAME_DAILY};
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var rows = gRows_(), g;
    if (op === 'invite') {
      var to = txt_(p.to, 64), type = p.type === 'bs' ? 'bs' : 'ttt', cls = txt_(p.cls, 10);
      if (!to || to === id || !cls) return {ok:false, err:'bad'};
      if (gDailyCount_(rows, id) >= GAME_DAILY) return {ok:false, err:'limit'};
      var open = rows.filter(function (x) { return (x.status === 'invite' || x.status === 'active') && ((x.a === id && x.b === to) || (x.a === to && x.b === id)) && x.type === type; });
      if (open.length) return {ok:false, err:'exists', gid: open[0].gid};
      g = {gid: Utilities.getUuid().slice(0, 8), type: type, cls: cls, a: id, aName: txt_(p.name, 50), b: to, bName: txt_(p.toName, 50),
        status: 'invite', turn: 'a', state: {}, secret: {}, winner: '', created: new Date(), react: {}};
      if (type === 'ttt') g.state = {board: ['','','','','','','','','']};
      else {
        var ships; try { ships = JSON.parse(p.ships || ''); } catch (e) { ships = null; }
        if (!bsValid_(ships)) return {ok:false, err:'ships'};
        g.secret = {a: ships}; g.state = {shots: {a:{}, b:{}}, sunk: {a:[], b:[]}};
      }
      gSave_(g); if (Math.random() < 0.1) gCleanup_();
      return {ok:true, game: gView_(g, id)};
    }
    g = rows.filter(function (x) { return x.gid === String(p.gid || ''); })[0];
    if (!g || (g.a !== id && g.b !== id)) return {ok:false, err:'nogame'};
    var me = g.a === id ? 'a' : 'b', opp = me === 'a' ? 'b' : 'a';
    if (op === 'get') return {ok:true, game: gView_(g, id)};
    if (op === 'answer') {
      if (me !== 'b' || g.status !== 'invite') return {ok:false, err:'state'};
      if (p.accept !== '1') { g.status = 'declined'; gSave_(g); return {ok:true, game: gView_(g, id)}; }
      if (gDailyCount_(rows, id) >= GAME_DAILY) return {ok:false, err:'limit'};
      if (g.type === 'bs') {
        var sh2; try { sh2 = JSON.parse(p.ships || ''); } catch (e) { sh2 = null; }
        if (!bsValid_(sh2)) return {ok:false, err:'ships'};
        g.secret.b = sh2;
      }
      g.status = 'active'; g.turn = Math.random() < 0.5 ? 'a' : 'b'; g.created = new Date();
      gSave_(g); return {ok:true, game: gView_(g, id)};
    }
    if (op === 'react') { var e2 = String(p.e || ''); if (['👍','😮','😄','🤝','🎉','🤔'].indexOf(e2) >= 0) { g.react = g.react || {}; g.react[me] = {e: e2, t: Date.now()}; gSave_(g); } return {ok:true, game: gView_(g, id)}; }
    if (op === 'resign') {
      if (g.status === 'invite' && me === 'a') { g.status = 'declined'; gSave_(g); return {ok:true}; }
      if (g.status !== 'active') return {ok:false, err:'state'};
      g.status = 'done'; g.winner = opp; gSave_(g); return {ok:true, game: gView_(g, id)};
    }
    if (op === 'move') {
      if (g.status !== 'active' || g.turn !== me) return {ok:false, err:'turn', game: gView_(g, id)};
      var c = Number(p.cell);
      if (g.type === 'ttt') {
        var b = g.state.board; if (!(c >= 0 && c < 9) || b[c]) return {ok:false, err:'cell', game: gView_(g, id)};
        b[c] = me === 'a' ? 'X' : 'O';
        var w = tttWin_(b);
        if (w) { g.status = 'done'; g.winner = w === 'draw' ? 'draw' : me; } else g.turn = opp;
        gSave_(g); return {ok:true, game: gView_(g, id)};
      }
      // морський бій
      var shots = g.state.shots[me]; if (!(c >= 0 && c < BS_N * BS_N) || shots[c]) return {ok:false, err:'cell', game: gView_(g, id)};
      var ships3 = g.secret[opp], hitShip = null;
      ships3.forEach(function (s) { if (s.indexOf(c) >= 0) hitShip = s; });
      var res = 'm';
      if (hitShip) {
        shots[c] = 'h'; res = 'h';
        if (hitShip.every(function (x) { return shots[x]; })) {
          hitShip.forEach(function (x) { shots[x] = 's'; });
          g.state.sunk[opp].push(hitShip); res = 's';
          // клітинки навколо потопленого корабля — точно порожні
          hitShip.forEach(function (x) { var r = Math.floor(x / BS_N), q = x % BS_N;
            for (var dr = -1; dr <= 1; dr++) for (var dq = -1; dq <= 1; dq++) { var rr = r + dr, qq = q + dq, k = rr * BS_N + qq;
              if (rr >= 0 && qq >= 0 && rr < BS_N && qq < BS_N && !shots[k]) shots[k] = 'x'; } });
        }
        if (g.state.sunk[opp].length === ships3.length) { g.status = 'done'; g.winner = me; }
      } else { shots[c] = 'm'; g.turn = opp; }
      g.state.last = {by: me, cell: c, res: res};
      gSave_(g); return {ok:true, res: res, game: gView_(g, id)};
    }
    return {ok:false, err:'op'};
  } finally { lock.releaseLock(); }
}

// Хто зараз у додатку: відмітки в кеші (без запису в таблицю), живуть кілька хвилин
function presence_(room, me, test) {
  if (!room) return [];
  var cache = CacheService.getScriptCache(), key = 'on:' + room, now = Date.now(), map = {};
  try { map = JSON.parse(cache.get(key) || '{}') || {}; } catch (e) { map = {}; }
  if (me && !test) {
    map[me] = now;
    Object.keys(map).forEach(function (k) { if (now - map[k] > 5 * 60000) delete map[k]; });
    cache.put(key, JSON.stringify(map), 600);
  }
  return Object.keys(map).filter(function (k) { return k !== me && now - map[k] < 100000; });
}
