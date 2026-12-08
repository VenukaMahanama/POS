// POS · Mirror.gs — after the move to Supabase, these Google Sheets are a live COPY of the Supabase database.
/* How it works
   - Supabase is the main database. After every save it sends the changed rows here (mirrorApply), and once a
     night it sends every sheet in full (mirrorReplace), so the sheets always match.
   - The Backup button on Supabase runs the normal Google Drive backup here (mirrorBackup / mirrorBackupInfo).
   - MIRROR_MODE = 'on' (script property): the sheets are read-only for people. Every normal request is answered
     with error 'MOVED' (data.to = 'supabase'), and the POS in every browser then switches to Supabase by itself.
   - These actions need the ROBOT_KEY (a long secret both databases share), never a normal login.
   - Turned on by Supabase's goLive (with an Admin's login), off again by goBackToSheets. */
const MIRROR_ACTIONS = ['mirrorApply', 'mirrorReplace', 'mirrorBackup', 'mirrorBackupInfo', 'mirrorBackupTrigger', 'mirrorSetMode'];
const MIRROR_ALLOWED_ = MIRROR_ACTIONS.concat(['exportAll']); // still answered in mirror mode (exportAll: Admin, read only)
function mirrorOn_() { return PropertiesService.getScriptProperties().getProperty('MIRROR_MODE') === 'on'; }
function mirrorSheet_(n) { if (!Object.prototype.hasOwnProperty.call(SCHEMAS, n)) throw UErr('Unknown sheet ' + n); return n; }
// ops: [{sheet, key, data}] in save order; data = null means the row was deleted. The last op for a key wins.
function mirrorApply_(p) {
  const ops = Array.isArray(p.ops) ? p.ops : [], by = {};
  ops.forEach(function (o) { const n = mirrorSheet_(String(o.sheet)); (by[n] = by[n] || {})[String(o.key)] = o.data || null; });
  const lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) throw UErr('Busy, try again.');
  let up = 0, del = 0;
  try {
    Object.keys(by).forEach(function (n) {
      const first = SCHEMAS[n][0], at = {}, gone = [];
      readSheet_(n).forEach(function (r) { const k = String(r[first]); if (k !== '' && !at[k]) at[k] = r._row; });
      Object.keys(by[n]).forEach(function (k) {
        const d = by[n][k];
        if (d) { if (at[k]) setRow_(n, at[k], d); else at[k] = appendRow_(n, d); up++; }
        else if (at[k]) gone.push(at[k]);
      });
      gone.sort(function (a, b) { return b - a; }).forEach(function (r) { sh_(n).deleteRow(r); del++; });
    });
  } finally { lock.releaseLock(); }
  return { upserts: up, deletes: del };
}
// Whole sheet in one go (the nightly copy): rows = every row of that sheet, in order.
function mirrorReplace_(p) {
  const n = mirrorSheet_(String(p.sheet)), rows = Array.isArray(p.rows) ? p.rows : [];
  const lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) throw UErr('Busy, try again.');
  try {
    const s = sh_(n), w = SCHEMAS[n].length, last = s.getLastRow();
    const vals = rows.map(function (o) { return rowVals_(n, o || {}); });
    if (vals.length) s.getRange(2, 1, vals.length, w).setValues(vals);
    if (last > vals.length + 1) s.deleteRows(vals.length + 2, last - vals.length - 1);
    return { sheet: n, rows: vals.length };
  } finally { lock.releaseLock(); }
}
function mirrorBackup_() { return backupNow_(); }
function mirrorBackupInfo_() { return getBackupInfo_(); }
function mirrorBackupTrigger_(p) { return setBackupTrigger_(p); }
function mirrorSetMode_(p) {
  const pr = PropertiesService.getScriptProperties();
  if (p.on) { pr.setProperty('MIRROR_MODE', 'on'); pr.setProperty('MIRROR_SINCE', now_()); }
  else { pr.deleteProperty('MIRROR_MODE'); pr.deleteProperty('MIRROR_SINCE'); }
  return { mirror: !!p.on };
}
