/* POS · supabase/functions/pos/runtime.js
   Runs the SAME backend code as Google Apps Script (apps-script/*.gs, bundled into backend.js) on Supabase.
   It gives that code Google-like services (SpreadsheetApp, CacheService, PropertiesService, ...) backed by the database:

   - Every "sheet" is a set of rows in the pos_rows table. A request reads the sheets it needs into memory,
     the unchanged backend code works on them, and at the end only the rows that changed are written back,
     all in ONE database transaction (a sale is saved completely or not at all).
   - The backend code is synchronous, the database is not. So the code first runs with empty placeholders for
     anything not loaded yet; the runtime notes what was missing, loads it, and runs the request again.
     Nothing is saved until a run finishes without missing anything, so these extra runs are harmless.
   - Requests that change data take a database lock, so two sales can never get the same invoice number. */

const TZ = 'Asia/Colombo';
const NO_STORE = k => k === 'dbv' || k.indexOf('rc_') === 0 || k.indexOf('u_') === 0; // speed caches: not needed here
const notHere = what => { const e = new Error(what + ' is not available on the new database. Your data is copied to Google Sheets every night instead.'); e.user = true; return e; };

/* ---------- small helpers ---------- */
function fmtDate(d, tz, f) {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz || TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d instanceof Date ? d : new Date(d)).forEach(x => { p[x.type] = x.value; });
  return String(f).replace(/'([^']*)'|yyyy|MM|dd|HH|mm|ss/g, (m, lit) => lit !== undefined ? lit : ({ yyyy: p.year, MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second })[m]);
}
// SHA-256 (synchronous, like Utilities.computeDigest). Returns bytes; the backend turns them into hex.
function sha256(str) {
  const b = new TextEncoder().encode(String(str)), K = [], H = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225];
  let n = 2; for (let c = 0; c < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break } if (p) K[c++] = (Math.cbrt(n) % 1) * 4294967296 | 0 }
  const l = b.length, w = new Uint8Array(((l + 9 + 63) >> 6) << 6); w.set(b); w[l] = 0x80;
  const bits = l * 8, dv = new DataView(w.buffer); dv.setUint32(w.length - 4, bits >>> 0); dv.setUint32(w.length - 8, Math.floor(bits / 4294967296));
  const W = new Int32Array(64), r = (x, s) => (x >>> s) | (x << (32 - s));
  for (let o = 0; o < w.length; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0 }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  const out = []; H.forEach(x => { out.push((x >> 24) & 255, (x >> 16) & 255, (x >> 8) & 255, x & 255) }); return out.map(v => v > 127 ? v - 256 : v);
}

/* ---------- one run of the backend against the data loaded so far ---------- */
function makeEnv(state, SCHEMAS) {
  const run = { sheets: {}, missSheets: new Set(), missCache: new Set(), cacheW: {}, cacheDel: new Set(), propsW: {}, propsDel: new Set(), mem: {} };
  function Sheet(name, rows) { this.name = name; this.d = rows; }
  Sheet.prototype = {
    getLastRow() { let n = this.d.length; while (n > 0 && this.d[n - 1].every(v => v === '' || v == null)) n--; return n },
    getMaxColumns() { return Math.max(40, ...this.d.map(r => r.length)) }, getMaxRows() { return Math.max(1000, this.d.length) }, getName() { return this.name },
    insertColumnsAfter() { }, setFrozenRows() { }, setColumnWidth() { }, autoResizeColumns() { },
    getRange(r, c, nr = 1, nc = 1) {
      const s = this;
      const rg = {
        setValues(v) { for (let i = 0; i < nr; i++) { while (s.d.length < r + i) s.d.push([]); for (let j = 0; j < nc; j++) s.d[r + i - 1][c + j - 1] = v[i][j] } return rg },
        getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = s.d[r + i - 1] || []; o.push(Array.from({ length: nc }, (_, j) => row[c + j - 1] === undefined ? '' : row[c + j - 1])) } return o },
        getValue() { return rg.getValues()[0][0] }, setValue(v) { return rg.setValues([[v]]) },
        clearContent() { for (let i = 0; i < nr; i++) { const row = s.d[r + i - 1]; if (row) for (let j = 0; j < nc; j++) row[c + j - 1] = '' } return rg },
        setFontWeight() { return rg }, setNumberFormat() { return rg }, setBackground() { return rg }
      };
      return rg;
    },
    appendRow(v) { const n = this.getLastRow(); this.d.length = n; this.d.push(v.slice()) },
    deleteRow(r) { this.d.splice(r - 1, 1) }, deleteRows(r, n) { this.d.splice(r - 1, n) }
  };
  const book = {
    getSheetByName(n) {
      if (run.sheets[n]) return run.sheets[n];
      if (!SCHEMAS[n]) return null;
      const h = SCHEMAS[n], src = state.sheets[n];
      if (!src) run.missSheets.add(n);
      const rows = [h.slice()].concat((src || []).map(o => h.map(k => (o.data[k] === undefined || o.data[k] === null) ? '' : o.data[k])));
      return (run.sheets[n] = new Sheet(n, rows));
    },
    insertSheet(n) { return book.getSheetByName(n) || (run.sheets[n] = new Sheet(n, [])) },
    getSheets() { return Object.values(run.sheets) }, deleteSheet() { }, getId() { return 'supabase' }, getName() { return 'POS' }, getUrl() { return '' }
  };
  const cache = {
    get(k) {
      k = String(k); if (k in run.cacheW) return run.cacheW[k]; if (run.cacheDel.has(k)) return null;
      if (NO_STORE(k)) return run.mem[k] === undefined ? null : run.mem[k];
      if (k in state.cache) return state.cache[k];
      run.missCache.add(k); return null;
    },
    getAll(ks) { const o = {}; ks.forEach(k => { const v = cache.get(k); if (v !== null) o[k] = v }); return o },
    put(k, v, ttl) { k = String(k); if (NO_STORE(k)) { run.mem[k] = String(v); return } run.cacheDel.delete(k); run.cacheW[k] = String(v); run.cacheW[k + '\u0000ttl'] = ttl || 600 },
    putAll(o, ttl) { Object.keys(o).forEach(k => cache.put(k, o[k], ttl)) },
    remove(k) { k = String(k); delete run.cacheW[k]; delete run.mem[k]; if (!NO_STORE(k)) run.cacheDel.add(k) }
  };
  const props = {
    getProperty(k) { return k in run.propsW ? run.propsW[k] : run.propsDel.has(k) ? null : (state.props[k] === undefined ? null : state.props[k]) },
    setProperty(k, v) { run.propsDel.delete(k); run.propsW[k] = String(v); return props },
    deleteProperty(k) { delete run.propsW[k]; run.propsDel.add(k); return props },
    getProperties() { const o = Object.assign({}, state.props, run.propsW); run.propsDel.forEach(k => delete o[k]); return o }
  };
  const trig = { timeBased() { return trig }, everyMinutes() { return trig }, everyHours() { return trig }, everyDays() { return trig }, atHour() { return trig }, nearMinute() { return trig }, create() { return trig } };
  const G = {
    SpreadsheetApp: { getActiveSpreadsheet: () => book, flush() { }, openById() { throw notHere('The archive sheet') }, create() { throw notHere('Creating sheets') } },
    CacheService: { getScriptCache: () => cache, getUserCache: () => cache },
    PropertiesService: { getScriptProperties: () => props },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() { }, releaseLock() { }, hasLock: () => true }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), formatDate: fmtDate, computeDigest: (alg, v) => sha256(v), DigestAlgorithm: { SHA_256: 'SHA_256' },
      sleep() { }, base64Encode: s => btoa(s), newBlob: () => { throw notHere('Files') }
    },
    Session: { getScriptTimeZone: () => TZ, getActiveUser: () => ({ getEmail: () => '' }) },
    ContentService: { createTextOutput: t => ({ text: t, setMimeType() { return this }, getContent() { return t } }), MimeType: { JSON: 'json', JAVASCRIPT: 'js' } },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => trig, deleteTrigger() { } },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => false }), createFolder() { throw notHere('Google Drive backups') }, getFileById() { throw notHere('Google Drive backups') }, getRootFolder() { throw notHere('Google Drive') } }
  };
  return { run, G };
}

/* ---------- what changed in this run, compared with what was loaded ---------- */
function diff(state, run, SCHEMAS) {
  const out = { upserts: [], deletes: [] };
  Object.keys(run.sheets).forEach(n => {
    const h = SCHEMAS[n]; if (!h) return;
    const before = {}; (state.sheets[n] || []).forEach(o => { before[o.key] = JSON.stringify(o.data) });
    const seen = {};
    run.sheets[n].d.slice(1).forEach(r => {
      if (!r || r.every(v => v === '' || v == null)) return;
      const data = {}; h.forEach((k, j) => { data[k] = r[j] === undefined || r[j] === null ? '' : (r[j] instanceof Date ? fmtDate(r[j], TZ, "yyyy-MM-dd'T'HH:mm:ss") : r[j]) });
      const key = String(data[h[0]]); if (!key || seen[key]) return; seen[key] = 1;
      if (before[key] !== JSON.stringify(data)) out.upserts.push({ sheet: n, key, data });
    });
    Object.keys(before).forEach(k => { if (!seen[k]) out.deletes.push({ sheet: n, key: k }) });
    // SAFETY: the POS never empties a whole sheet in one request; if that is about to happen, something is wrong. Stop.
    const nb = Object.keys(before).length, nd = out.deletes.filter(x => x.sheet === n).length;
    if (nb >= 3 && nd === nb) throw new Error('Refusing to delete every row of ' + n + '.');
  });
  out.cacheW = []; Object.keys(run.cacheW).forEach(k => { if (k.indexOf('\u0000ttl') < 0) out.cacheW.push({ key: k, value: run.cacheW[k], ttl: run.cacheW[k + '\u0000ttl'] || 600 }) });
  out.cacheDel = [...run.cacheDel]; out.propsW = run.propsW; out.propsDel = [...run.propsDel];
  return out;
}

/* ---------- the request runner ---------- */
export function createRuntime(makeBackend, store) {
  const SCHEMAS = makeBackend({}).SCHEMAS;
  const handle = async function handle(bodyText) {
    let action = ''; try { action = String(JSON.parse(bodyText).action || '') } catch (e) { }
    const write = !(action.indexOf('get') === 0 || action === 'authStatus');
    return store.transaction(write, async tx => {
      const state = { sheets: {}, cache: {}, props: await tx.loadProps() };
      for (let i = 0; i < 12; i++) {
        const { run, G } = makeEnv(state, SCHEMAS);
        const be = makeBackend(G);
        const res = be.doPost({ postData: { contents: bodyText }, parameter: {} });
        const text = res && res.text !== undefined ? res.text : JSON.stringify(res);
        if (run.missSheets.size || run.missCache.size) {
          const ns = [...run.missSheets], ks = [...run.missCache];
          if (ns.length) { const L = await tx.loadSheets(ns); ns.forEach(n => { state.sheets[n] = L[n] || [] }) }
          if (ks.length) { const C = await tx.loadCache(ks); ks.forEach(k => { state.cache[k] = C[k] === undefined ? null : C[k] }) }
          continue;
        }
        let ok = false; try { ok = !!JSON.parse(text).success } catch (e) { }
        { const d = diff(state, run, SCHEMAS); if (!ok) { d.upserts = []; d.deletes = [] } /* a failed request saves no data, only logins / wrong-password counters */ if (d.upserts.length || d.deletes.length || d.cacheW.length || d.cacheDel.length || Object.keys(d.propsW).length || d.propsDel.length) await tx.commit(d) }
        return text;
      }
      throw new Error('The request needed too many steps.');
    });
  };
  handle.SCHEMAS = SCHEMAS; // the sheet names and columns, for the copy to Google Sheets
  return handle;
}
export { sha256, fmtDate };
