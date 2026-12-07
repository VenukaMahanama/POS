// POS · Settings.gs — business settings and daily backups
/* ---------- settings ---------- */
// Everything the POS needs to start, in ONE request (each request to Google costs about 1.5-2 seconds by itself).
function getBoot_() {
  return { settings: getSettings_(), products: getProducts_(), categories: getCategories_(), customers: getCustomers_(), prices: getCustomerPrices_({}) };
}
function getSettings_() {
  const o = {};
  readAll_('Settings').forEach(function (r) { o[r.key] = String(r.value); });
  return o;
}
function saveSettings_(p) {
  const s = p.settings;
  if (!s || typeof s !== 'object') throw UErr('Invalid settings.');
  const clean = {};
  Object.keys(DEFAULTS).forEach(function (k) {
    if (s[k] === undefined) return;
    let v = s[k];
    if (BOOL_KEYS.indexOf(k) > -1) v = (v === true || v === 'true') ? 'true' : 'false';
    else if (k === 'taxRate') v = String(num_(v, 'Tax rate', 0, 100));
    else if (k === 'repMaxDiscount') v = String(v).trim() === '' ? '' : String(num_(v, 'Highest discount for cashiers', 0, 100)); // empty = no limit
    else if (k === 'primaryColor') { v = String(v).trim(); if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw UErr('Primary color must look like #71a5d6.'); }
    else if (k === 'logo' || k === 'website' || k === 'businessSiteUrl') v = safeUrl_(v);
    else if (k === 'whatsapp') { v = String(v).replace(/[^\d+]/g, '').slice(0, 15); }
    else v = str_(v, 200, k === 'businessName', 'Business name');
    clean[k] = v;
  });
  const rows = readAll_('Settings');
  Object.keys(clean).forEach(function (k) {
    const r = rows.filter(function (x) { return x.key === k; })[0];
    const o = { key: k, value: clean[k], updatedAt: now_() };
    if (r) setRow_('Settings', r._row, o); else appendRow_('Settings', o);
  });
  return getSettings_();
}

/* ---------- backups ---------- */
function backupNow_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const it = DriveApp.getFoldersByName('POS Backups'), folder = it.hasNext() ? it.next() : DriveApp.createFolder('POS Backups');
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' backup ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm'), folder);
  const files = [], fi = folder.getFiles();
  while (fi.hasNext()) { const f = fi.next(); files.push({ f: f, t: f.getDateCreated().getTime() }); }
  files.sort(function (a, b) { return b.t - a.t; });
  files.slice(30).forEach(function (x) { x.f.setTrashed(true); }); // keep the newest 30
  const last = now_();
  PropertiesService.getScriptProperties().setProperty('lastBackup', last);
  return { last: last };
}
function dailyBackup() { backupNow_(); } // run by the daily trigger
function getBackupInfo_() {
  const on = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'dailyBackup'; });
  return { last: PropertiesService.getScriptProperties().getProperty('lastBackup') || '', enabled: on };
}
function setBackupTrigger_(p) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyBackup') ScriptApp.deleteTrigger(t); });
  const on = p.enable === true || p.enable === 'true';
  if (on) ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(2).create();
  return getBackupInfo_();
}
// Run ONCE from the Apps Script editor (select installDailyBackup > Run) to switch the daily 2 AM backup on.
function installDailyBackup() { return setBackupTrigger_({ enable: true }); }
// Run this once from the Apps Script editor so Google asks you to allow Drive and triggers.
function authorizeAll() { DriveApp.getRootFolder(); ScriptApp.getProjectTriggers(); return 'Authorized'; }

/* ---------- yearly archive ----------
   Old sales are moved to a separate "POS Archive" spreadsheet so this one stays fast.
   - Kept here: this year and last year (the cut-off is 1 January of last year).
   - Never moved: a sale that still has an unpaid credit bill, an unbanked/rejected cheque, or any amount owed.
   - A full backup is saved first, rows are copied to the archive, the copy is checked, and only then removed here. */
const ARCHIVE_SHEETS_ = ['Sales', 'SaleItems', 'DeletedSales'];
function archiveCutoff_() { return (Number(today_().slice(0, 4)) - 1) + '-01-01'; }
function setSetting_(k, v) {
  const r = readAll_('Settings').filter(function (x) { return x.key === k; })[0], o = { key: k, value: String(v), updatedAt: now_() };
  if (r) setRow_('Settings', r._row, o); else appendRow_('Settings', o);
}
function archivePlan_() {
  const cut = archiveCutoff_(), owed = {};
  readAll_('Payments').forEach(function (x) {
    const n = payNorm_(x);
    if (n.status !== 'Paid') { if (x.saleId) owed['s' + x.saleId] = 1; if (x.invoiceId) owed['i' + x.invoiceId] = 1; }
  });
  const move = {}, keepOwed = [];
  readAll_('Sales').forEach(function (s) {
    if (!(String(s.date) < cut)) return;
    if (owed['s' + s.id] || owed['i' + s.invoiceId]) keepOwed.push(s.invoiceId); else move[s.id] = 1;
  });
  return { cutoff: cut, move: move, keepOwed: keepOwed };
}
function getArchiveInfo_() {
  const pl = archivePlan_(), pr = PropertiesService.getScriptProperties();
  return { cutoff: pl.cutoff, salesToMove: Object.keys(pl.move).length, keptOwed: pl.keepOwed.length, keptOwedBills: pl.keepOwed.slice(0, 20),
    deletedToMove: readAll_('DeletedSales').filter(function (d) { return String(d.date) < pl.cutoff; }).length,
    archiveUrl: pr.getProperty('archiveUrl') || '', lastRun: pr.getProperty('archiveLastRun') || '', lastMoved: Number(pr.getProperty('archiveLastMoved')) || 0 };
}
function archiveBook_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('archiveId');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* deleted: make a new one */ } }
  const main = SpreadsheetApp.getActiveSpreadsheet(), book = SpreadsheetApp.create(main.getName() + ' - Archive');
  try { const f = DriveApp.getFileById(book.getId()), par = DriveApp.getFileById(main.getId()).getParents(); if (par.hasNext()) f.moveTo(par.next()); } catch (e) { /* stays in My Drive */ }
  pr.setProperty('archiveId', book.getId()); pr.setProperty('archiveUrl', book.getUrl());
  return book;
}
function archiveSheet_(book, n) {
  const h = SCHEMAS[n]; let s = book.getSheetByName(n);
  if (!s) { s = book.insertSheet(n); s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold'); s.setFrozenRows(1); }
  if (s.getMaxColumns() < h.length) s.insertColumnsAfter(s.getMaxColumns(), h.length - s.getMaxColumns());
  h.forEach(function (c, i) { if (TEXT_COLS.indexOf(c) > -1) s.getRange(1, i + 1, s.getMaxRows(), 1).setNumberFormat('@'); });
  s.getRange(1, 1, 1, h.length).setValues([h]);
  const d = book.getSheetByName('Sheet1'); if (d && d.getLastRow() === 0 && book.getSheets().length > 1) book.deleteSheet(d);
  return s;
}
function archiveOldSales_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw UErr('The system is busy. Please try again.');
  try {
    const pl = archivePlan_(), saleIds = pl.move;
    const pick = {
      Sales: function (o) { return !!saleIds[o.id]; },
      SaleItems: function (o) { return !!saleIds[o.saleId]; },
      DeletedSales: function (o) { return String(o.date) < pl.cutoff; }
    };
    const plan = ARCHIVE_SHEETS_.map(function (n) {
      const rows = readAll_(n), moveRows = {};
      rows.forEach(function (o) { if (pick[n](o)) moveRows[o._row] = 1; });
      return { n: n, moveRows: moveRows, count: Object.keys(moveRows).length };
    });
    const total = plan.reduce(function (a, x) { return a + x.count; }, 0);
    if (!total) return { moved: 0, cutoff: pl.cutoff, keptOwed: pl.keepOwed.length, archiveUrl: PropertiesService.getScriptProperties().getProperty('archiveUrl') || '' };
    backupNow_(); // a full copy first, whatever happens next
    const book = archiveBook_(), out = {};
    plan.forEach(function (x) {
      if (!x.count) return;
      const src = sh_(x.n), w = SCHEMAS[x.n].length, last = src.getLastRow();
      const all = src.getRange(2, 1, last - 1, w).getValues(), mv = [], keep = [];
      all.forEach(function (r, i) { (x.moveRows[i + 2] ? mv : keep).push(r); });
      if (mv.length !== x.count) throw UErr('The ' + x.n + ' sheet changed while archiving. Nothing was removed. Please try again.');
      const dst = archiveSheet_(book, x.n), before = dst.getLastRow();
      dst.getRange(before + 1, 1, mv.length, w).setValues(mv);
      SpreadsheetApp.flush();
      if (dst.getLastRow() !== before + mv.length) throw UErr('Copying ' + x.n + ' to the archive could not be checked. Nothing was removed from this sheet.');
      src.getRange(2, 1, last - 1, w).clearContent();
      if (keep.length) {
        src.getRange(2, 1, keep.length, w).setValues(keep);
        const extra = (last - 1) - keep.length; if (extra > 0) src.deleteRows(keep.length + 2, extra);
      }
      out[x.n] = mv.length;
    });
    const pr = PropertiesService.getScriptProperties();
    pr.setProperty('archiveLastRun', now_()); pr.setProperty('archiveLastMoved', String(out.Sales || 0));
    setSetting_('archivedBefore', pl.cutoff);
    return { moved: out.Sales || 0, items: out.SaleItems || 0, deleted: out.DeletedSales || 0, cutoff: pl.cutoff, keptOwed: pl.keepOwed.length, archiveUrl: pr.getProperty('archiveUrl') };
  } finally { lock.releaseLock(); }
}

/* ---------- one-time copy to the new database (Supabase) ----------
   Admin only (not in CASHIER_ACTIONS). The new backend calls this with the admin's login to copy every sheet. */
function exportAll_() {
  const sheets = {}, keys = {}, totals = {};
  Object.keys(SCHEMAS).forEach(function (n) {
    sheets[n] = readAll_(n).map(pub_); keys[n] = SCHEMAS[n][0];
    totals[n] = { rows: sheets[n].length };
    if (n === 'Sales' || n === 'Payments' || n === 'SupplierInvoices') totals[n].total = r2_(sheets[n].reduce(function (a, x) { return a + (Number(x.total || x.amount) || 0); }, 0));
    if (n === 'Products') totals[n].stock = r2_(sheets[n].reduce(function (a, x) { return a + (Number(x.stock) || 0); }, 0));
  });
  const pr = PropertiesService.getScriptProperties(), props = {};
  ['ROBOT_KEY'].forEach(function (k) { const v = pr.getProperty(k); if (v) props[k] = v; });
  return { sheets: sheets, keys: keys, props: props, totals: totals, at: now_() };
}
