// POS · Core.gs — database setup, helpers (dates, ids, validation, reading and writing rows)
/* ---------- setup ---------- */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SCHEMAS).forEach(function (n) {
    const h = SCHEMAS[n];
    let sh = ss.getSheetByName(n);
    if (!sh) sh = ss.insertSheet(n);
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
    h.forEach(function (c, i) {
      if (TEXT_COLS.indexOf(c) > -1 && sh.getMaxRows() > 1) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    });
  });
  const d = ss.getSheetByName('Sheet1');
  if (d && d.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(d);
  const have = readAll_('Settings').map(function (r) { return r.key; });
  Object.keys(DEFAULTS).forEach(function (k) {
    if (have.indexOf(k) < 0) appendRow_('Settings', { key: k, value: String(DEFAULTS[k]), updatedAt: now_() });
  });
  return 'Database ready';
}

/* ---------- helpers ---------- */
const SCHEMA_VER = 'r10'; // change this text whenever columns are added, so every sheet is upgraded once, automatically
function ensureDb_() {
  // SPEED: the sheet-by-sheet check is slow, so once it passes we remember that for 30 minutes.
  const cache = CacheService.getScriptCache(), flag = 'dbok_' + SCHEMA_VER;
  if (cache.get(flag)) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet(), pr = PropertiesService.getScriptProperties();
  if (Object.keys(SCHEMAS).some(function (n) { return !ss.getSheetByName(n); }) || pr.getProperty('schemaVer') !== SCHEMA_VER) { setupDatabase(); pr.setProperty('schemaVer', SCHEMA_VER); bumpDbVer_(); }
  cache.put(flag, '1', 1800);
}
function sh_(n) { const s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); if (!s) throw new Error('Missing sheet ' + n); return s; }
let TZ_ = null; // SPEED: ask Google for the time zone once per request, not once per date cell
function tz_() { return TZ_ || (TZ_ = Session.getScriptTimeZone()); }
function now_() { return Utilities.formatDate(new Date(), tz_(), "yyyy-MM-dd'T'HH:mm:ss"); }
function today_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function uid_(p) { return p + Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function r2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function isAct_(x) { return x.active === true || String(x.active).toUpperCase() === 'TRUE'; }
function pub_(o) { const c = Object.assign({}, o); delete c._row; return c; }
function UErr(m) { const e = new Error(m); e.user = true; return e; }
/* ---------- read cache (SPEED) ----------
   The small, often-read sheets are kept in Google's script cache for a few minutes.
   - Only read-only requests (actions starting with "get") may use it; anything that saves data always reads the sheet itself.
   - Every save/edit/delete changes dbVer_(), which makes all cached copies unusable straight away.
   - If you type into the Google Sheet by hand, the change shows within about 5 minutes (or run clearAllCaches). */
const CACHED_SHEETS_ = { Products: 1, Categories: 1, Customers: 1, Settings: 1, CustomerPrices: 1 };
const READ_CACHE_TTL_ = 360; // seconds
let READ_CACHE_ON_ = false;
function dbVer_() { return CacheService.getScriptCache().get('dbv') || '0'; }
function bumpDbVer_() { CacheService.getScriptCache().put('dbv', String(Date.now()), 21600); }
function cacheKey_(n, v) { return 'rc_' + v + '_' + n; }
function cacheRead_(n, v) {
  const c = CacheService.getScriptCache(), base = cacheKey_(n, v), cnt = Number(c.get(base + '_n'));
  if (!cnt) return null;
  const keys = [];
  for (let i = 0; i < cnt; i++) keys.push(base + '_' + i);
  const got = c.getAll(keys);
  let s = '';
  for (let i = 0; i < keys.length; i++) { if (got[keys[i]] == null) return null; s += got[keys[i]]; }
  try { return JSON.parse(s); } catch (e) { return null; }
}
function cacheWrite_(n, rows, v) {
  try {
    const s = JSON.stringify(rows), size = 30000, parts = Math.max(1, Math.ceil(s.length / size));
    if (parts > 90) return; // too big for the cache: this sheet is simply read each time
    const base = cacheKey_(n, v), o = {};
    for (let i = 0; i < parts; i++) o[base + '_' + i] = s.substr(i * size, size);
    o[base + '_n'] = String(parts);
    CacheService.getScriptCache().putAll(o, READ_CACHE_TTL_);
  } catch (e) { /* the cache is only a shortcut: ignore problems */ }
}
function readAll_(n) {
  if (READ_CACHE_ON_ && CACHED_SHEETS_[n]) {
    const v = dbVer_(), hit = cacheRead_(n, v);
    if (hit) return hit;
    const rows = readSheet_(n);
    cacheWrite_(n, rows, v);
    return rows;
  }
  return readSheet_(n);
}
// Run by the 5-minute keep-warm trigger: refreshes the cache so the first click of the day is fast.
function warmCache_() {
  ensureDb_();
  const v = dbVer_();
  Object.keys(CACHED_SHEETS_).forEach(function (n) { cacheWrite_(n, readSheet_(n), v); });
}
function keepWarm() { warmCache_(); }
// Run ONCE from the Apps Script editor (select installKeepWarm > Run). Run removeKeepWarm to switch it off.
function installKeepWarm() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'keepWarm') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('keepWarm').timeBased().everyMinutes(5).create();
  keepWarm();
  return 'Keep-warm is on (every 5 minutes).';
}
function removeKeepWarm() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'keepWarm') ScriptApp.deleteTrigger(t); });
  return 'Keep-warm is off.';
}
// Run this after editing the Google Sheet by hand if you want the change to show immediately.
function clearAllCaches() { bumpDbVer_(); CacheService.getScriptCache().remove('dbok_' + SCHEMA_VER); return 'Caches cleared.'; }
function readSheet_(n) {
  const s = sh_(n), h = SCHEMAS[n], lr = s.getLastRow();
  if (lr < 2) return [];
  return s.getRange(2, 1, lr - 1, h.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    h.forEach(function (k, j) {
      let v = r[j];
      if (v instanceof Date) v = Utilities.formatDate(v, tz_(), (k === 'date' || k === 'paidDate' || k === 'billDate' || k === 'rejectedDate' || k === 'deletedDate' || k === 'receivedDate' || k === 'sentDate' || k === 'creditedDate') ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm:ss");
      o[k] = v;
    });
    return o;
  });
}
function rowVals_(n, o) { return SCHEMAS[n].map(function (k) { return o[k] === undefined ? '' : o[k]; }); }
function appendRow_(n, o) { const s = sh_(n); s.appendRow(rowVals_(n, o)); return s.getLastRow(); }
function setRow_(n, row, o) { sh_(n).getRange(row, 1, 1, SCHEMAS[n].length).setValues([rowVals_(n, o)]); }
function str_(v, max, req, label) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(s)) s = s.replace(/^[=+\-@]+/, '').trim(); // block spreadsheet formulas
  if (req && !s) throw UErr(label + ' is required.');
  return s;
}
function num_(v, label, min, max) {
  const n = Number(v);
  if (v === '' || v == null || !isFinite(n)) throw UErr(label + ' must be a number.');
  if (n < (min === undefined ? 0 : min)) throw UErr(label + ' cannot be negative.');
  if (max !== undefined && n > max) throw UErr(label + ' is too large.');
  return r2_(n);
}
function safeUrl_(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u.slice(0, 500) : ''; }
function checkDate_(d) {
  d = str_(d, 10, true, 'Date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(new Date(d + 'T00:00:00Z'))) throw UErr('Enter a valid date.');
  return d;
}
