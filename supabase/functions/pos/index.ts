// POS · supabase/functions/pos/index.ts — the POS backend on Supabase (the main database since the move).
// The website sends the same {action, payload} requests here; runtime.js runs the same backend code (backend.js).
/* Google Sheets stay a live copy (see apps-script/Mirror.gs):
   - every save also writes its changed rows to pos_outbox, in the SAME transaction (so nothing is ever missed);
   - after answering, the queue is sent to Google in the background (flush); anything Google could not take
     stays queued and is sent by the next request or by the 10-minute job (pg_cron → action mirrorFlush);
   - every night the whole database is sent again (pg_cron → mirrorFull), so the sheets always end up identical;
   - Backup buttons run the Google Drive backup on the Google side (after sending the queue).
   Before the move (no liveSince) every normal request is answered 'MOVED' to Google, and the other way round,
   so every browser follows the live database by itself. */
import postgres from 'npm:postgres@3.4.5';
import { createRuntime } from './runtime.js';
import { makeBackend } from './backend.js';

const GOOGLE_URL = 'https://script.google.com/macros/s/AKfycbwC4fMhc-NTsI6RN4nNZpEHgED7RSMS9PoVIOwwyxG3Tw5Ehuszp05HoTsjqicKsfc5MA/exec';
const LOCK_ID = 4242;   // one write at a time, like LockService in Apps Script
const FLUSH_LOCK = 4243; // one sender to Google at a time, so rows arrive in order
const ALWAYS = ['importFromSheets', 'goLive', 'goBackToSheets', 'dbUsage', 'mirrorFlush', 'mirrorFull', 'mirrorStatus'];

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 4, idle_timeout: 20 });

const store = {
  transaction(write: boolean, fn: (tx: any) => Promise<string>) {
    return sql.begin(async (tx: any) => {
      if (write) await tx`select pg_advisory_xact_lock(${LOCK_ID})`;
      return fn({
        async loadProps() { const o: Record<string, string> = {}; (await tx`select key, value from pos_props`).forEach((r: any) => { o[r.key] = r.value }); return o },
        async loadSheets(names: string[]) {
          const o: Record<string, any[]> = {}; names.forEach(n => { o[n] = [] });
          (await tx`select sheet, key, seq, data from pos_rows where sheet = any(${names}) order by seq`).forEach((r: any) => {
            let d = r.data; if (typeof d === 'string') { try { d = JSON.parse(d) } catch (e) { } }
            // SAFETY: a row we cannot read must never look "empty" (that would delete it). Stop instead.
            if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Unreadable row ' + r.sheet + '/' + r.key);
            o[r.sheet].push({ key: r.key, seq: Number(r.seq), data: d });
          });
          return o;
        },
        async loadCache(keys: string[]) { const o: Record<string, string> = {}; (await tx`select key, value from pos_cache where key = any(${keys}) and expires_at > now()`).forEach((r: any) => { o[r.key] = r.value }); return o },
        async commit(d: any) {
          for (const x of d.deletes) await tx`delete from pos_rows where sheet = ${x.sheet} and key = ${x.key}`;
          if (d.upserts.length) {
            // the data goes in as text and is turned into JSON by Postgres (passing jsonb[] stored it as a quoted string)
            await tx`insert into pos_rows (sheet, key, data)
              select s, k, d::jsonb from unnest(${d.upserts.map((x: any) => x.sheet)}::text[], ${d.upserts.map((x: any) => x.key)}::text[], ${d.upserts.map((x: any) => JSON.stringify(x.data))}::text[]) as t(s, k, d)
              on conflict (sheet, key) do update set data = excluded.data, updated_at = now()`;
          }
          // the same changes, queued for the Google Sheets copy (only once the shop runs on this database)
          if ((d.upserts.length || d.deletes.length) && (await tx`select 1 from pos_props where key = 'liveSince'`).length) {
            const ops = d.upserts.map((x: any) => ({ sheet: x.sheet, key: x.key, data: x.data })).concat(d.deletes.map((x: any) => ({ sheet: x.sheet, key: x.key, data: null })));
            await tx`insert into pos_outbox (ops) values (${JSON.stringify(ops)}::jsonb)`;
            dirty = true;
          }
          for (const c of d.cacheW) await tx`insert into pos_cache (key, value, expires_at) values (${c.key}, ${c.value}, now() + make_interval(secs => ${c.ttl}))
            on conflict (key) do update set value = excluded.value, expires_at = excluded.expires_at`;
          if (d.cacheDel.length) await tx`delete from pos_cache where key = any(${d.cacheDel})`;
          for (const k of Object.keys(d.propsW)) await tx`insert into pos_props (key, value) values (${k}, ${d.propsW[k]}) on conflict (key) do update set value = excluded.value, updated_at = now()`;
          if (d.propsDel.length) await tx`delete from pos_props where key = any(${d.propsDel})`;
          if (Math.random() < 0.02) await tx`delete from pos_cache where expires_at < now()`;
        }
      });
    });
  }
};
const handle: any = createRuntime(makeBackend, store);
let dirty = false; // something was queued for Google during this request

/* ---------- helpers ---------- */
const prop = async (k: string) => { const r = await sql`select value from pos_props where key = ${k}`; return r.length ? String(r[0].value) : '' };
let liveC = { at: 0, v: '' };
async function liveSince() { if (Date.now() - liveC.at > 15000) liveC = { at: Date.now(), v: await prop('liveSince') }; return liveC.v }
async function google(action: string, payload: any) {
  try {
    const r = await fetch(GOOGLE_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload }), signal: AbortSignal.timeout(60000) });
    const t = await r.text();
    try { return JSON.parse(t) } catch (e) { return { success: false, error: 'Google Sheets did not answer properly (HTTP ' + r.status + ').' } }
  } catch (e) { return { success: false, error: 'Could not reach Google Sheets: ' + String((e as Error).message || e) } }
}
async function keyOk(k: unknown) { const key = await prop('ROBOT_KEY'); return key.length >= 24 && String(k || '') === key }
async function isAdmin(token: unknown) { // an Admin login on THIS database (getUsers is Admin-only)
  try { return !!JSON.parse(await handle(JSON.stringify({ action: 'getUsers', payload: { token } }))).success } catch (e) { return false }
}

// Send queued changes to Google Sheets, oldest first. Only one sender at a time.
async function flush(maxRounds = 20) {
  const key = await prop('ROBOT_KEY'); if (!key) return { sent: 0, error: 'No ROBOT_KEY' };
  const c = await sql.reserve();
  try {
    if (!(await c`select pg_try_advisory_lock(${FLUSH_LOCK}) as ok`)[0].ok) return { sent: 0, busy: true };
    try {
      let sent = 0;
      for (let i = 0; i < maxRounds; i++) {
        const rows = await c`select id, ops from pos_outbox where sent_at is null order by id limit 25`;
        if (!rows.length) break;
        const ids = rows.map((x: any) => String(x.id)), ops = rows.flatMap((x: any) => typeof x.ops === 'string' ? JSON.parse(x.ops) : x.ops);
        const r = await google('mirrorApply', { robotKey: key, ops });
        if (!r.success) { await c`update pos_outbox set tries = tries + 1, last_error = ${String(r.error).slice(0, 500)} where id = any(${ids}::bigint[])`; return { sent, error: r.error } }
        await c`update pos_outbox set sent_at = now(), last_error = null where id = any(${ids}::bigint[])`;
        sent += rows.length;
      }
      if (Math.random() < 0.05) await c`delete from pos_outbox where sent_at < now() - interval '14 days'`;
      return { sent };
    } finally { await c`select pg_advisory_unlock(${FLUSH_LOCK})` }
  } finally { c.release() }
}
// The whole database to Google Sheets, sheet by sheet (nightly, and before going back to Sheets).
async function mirrorFull() {
  const f = await flush(); if (f.error) return { success: false, error: 'Queued changes could not be sent first: ' + f.error };
  const key = await prop('ROBOT_KEY'), out: Record<string, number> = {};
  for (const n of Object.keys(handle.SCHEMAS)) {
    const rows = (await sql`select data from pos_rows where sheet = ${n} order by seq`).map((r: any) => typeof r.data === 'string' ? JSON.parse(r.data) : r.data);
    const r = await google('mirrorReplace', { robotKey: key, sheet: n, rows });
    if (!r.success) return { success: false, error: n + ': ' + r.error, done: out };
    out[n] = rows.length;
  }
  await sql`insert into pos_props (key, value) values ('lastFullCopyAt', ${new Date().toISOString()}) on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return { success: true, data: out };
}

/* ---------- copying from Google Sheets ---------- */
async function importData(data: any) {
  const sheets = data.sheets || {}, counts: Record<string, number> = {};
  await sql.begin(async (tx: any) => {
    await tx`select pg_advisory_xact_lock(${LOCK_ID})`;
    await tx`delete from pos_rows`; await tx`delete from pos_cache`; await tx`delete from pos_outbox`;
    for (const n of Object.keys(sheets)) {
      const L = (sheets[n] || []).filter((o: any) => o && String(o[Object.keys(o)[0]] ?? '') !== '');
      const first = data.keys[n], seen = new Set<string>(), rows: any[] = [];
      L.forEach((o: any) => { const k = String(o[first]); if (k && !seen.has(k)) { seen.add(k); rows.push({ k, o }) } });
      for (let i = 0; i < rows.length; i += 500) {
        const part = rows.slice(i, i + 500);
        await tx`insert into pos_rows (sheet, key, data) select s, k, d::jsonb from unnest(${part.map(() => n)}::text[], ${part.map(x => x.k)}::text[], ${part.map(x => JSON.stringify(x.o))}::text[]) as t(s, k, d)`;
      }
      counts[n] = rows.length;
    }
    for (const k of Object.keys(data.props || {})) await tx`insert into pos_props (key, value) values (${k}, ${String(data.props[k])}) on conflict (key) do update set value = excluded.value`;
    await tx`insert into pos_props (key, value) values ('copiedFromSheetsAt', ${new Date().toISOString()}) on conflict (key) do update set value = excluded.value`;
  });
  return counts;
}
// Test copy (before the move). Needs an Admin login token of the Google system.
async function importFromSheets(payload: any) {
  if (await prop('liveSince')) return { success: false, error: 'The shop already runs on the new database. Copying from Google Sheets is switched off.' };
  const r = await google('exportAll', { token: payload.token });
  if (!r.success) return { success: false, error: 'Google Sheets refused the copy: ' + r.error };
  return { success: true, data: { counts: await importData(r.data), totals: r.data.totals } };
}
// THE MOVE. With an Admin login of the Google system: lock Google (read-only copy), take a final copy, go live here.
async function goLive(payload: any) {
  if (await prop('liveSince')) return { success: false, error: 'The shop already runs on the new database.' };
  const first = await google('exportAll', { token: payload.token });
  if (!first.success) return { success: false, error: 'Google Sheets refused: ' + first.error };
  const key = String((first.data.props || {}).ROBOT_KEY || '');
  if (key.length < 24) return { success: false, error: 'The ROBOT_KEY is not set in Google Apps Script. Set it up first (Settings > Kelani robot).' };
  const lock = await google('mirrorSetMode', { robotKey: key, on: true });
  if (!lock.success) return { success: false, error: 'Could not switch Google Sheets to read-only: ' + lock.error };
  try {
    const fin = await google('exportAll', { token: payload.token }); // nothing can change on Google any more
    if (!fin.success) throw new Error(fin.error);
    const counts = await importData(fin.data);
    await sql`insert into pos_props (key, value) values ('liveSince', ${new Date().toISOString()}) on conflict (key) do update set value = excluded.value`;
    liveC = { at: 0, v: '' };
    return { success: true, data: { counts, totals: fin.data.totals } };
  } catch (e) {
    await google('mirrorSetMode', { robotKey: key, on: false }); // undo: the shop stays on Google Sheets
    return { success: false, error: 'The move was cancelled, the shop stays on Google Sheets: ' + String((e as Error).message || e) };
  }
}
// Undo the move (Admin login on THIS database): bring the sheets fully up to date, unlock Google, stop here.
async function goBackToSheets(payload: any) {
  if (!(await isAdmin(payload.token))) return { success: false, error: 'Only an Admin can do this.' };
  if (!(await prop('liveSince'))) return { success: false, error: 'The shop already runs on Google Sheets.' };
  const m = await mirrorFull(); if (!m.success) return { success: false, error: 'Google Sheets could not be brought up to date, so nothing was changed: ' + m.error };
  const off = await google('mirrorSetMode', { robotKey: await prop('ROBOT_KEY'), on: false });
  if (!off.success) return { success: false, error: 'Could not unlock Google Sheets: ' + off.error };
  await sql`delete from pos_props where key = 'liveSince'`; liveC = { at: 0, v: '' };
  return { success: true, data: m.data };
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info' };
const json = (t: string, status = 200) => new Response(t, { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const J = (o: unknown) => json(JSON.stringify(o));
const later = (p: Promise<unknown>) => { try { (globalThis as any).EdgeRuntime.waitUntil(p.catch(e => console.error('flush', e))) } catch (e) { p.catch(() => { }) } };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method === 'GET') return J({ success: true, data: 'POS backend is running (Supabase).' });
  const body = await req.text();
  try {
    const p = JSON.parse(body || '{}'), a = String(p.action || ''), pl = p.payload || {};
    if (a === 'importFromSheets') return J(await importFromSheets(pl));
    if (a === 'goLive') return J(await goLive(pl));
    if (a === 'goBackToSheets') return J(await goBackToSheets(pl));
    if (a === 'dbUsage') { // for the usage box in Settings (no login needed, numbers only)
      const u = await sql`select pg_database_size(current_database()) as bytes, (select count(*) from pos_rows) as rows`;
      return J({ success: true, data: { bytes: Number(u[0].bytes), rows: Number(u[0].rows) } });
    }
    if (a === 'mirrorFlush') { if (!(await keyOk(pl.robotKey))) return J({ success: false, error: 'Wrong key.' }); return J({ success: true, data: await flush() }) }
    if (a === 'mirrorFull') { // SAFETY: only once the shop runs here — before that this database is an old test copy and must never overwrite the sheets
      if (!(await keyOk(pl.robotKey))) return J({ success: false, error: 'Wrong key.' });
      if (!(await prop('liveSince'))) return J({ success: false, error: 'Not live: the full copy to Google Sheets is off.' });
      return J(await mirrorFull());
    }
    if (!(await liveSince()) && ALWAYS.indexOf(a) < 0) return J({ success: false, error: 'MOVED', data: { to: 'google' } });
    if (a === 'mirrorStatus') { // Settings: how up to date the Google Sheets copy is (Admin)
      if (!(await isAdmin(pl.token))) return J({ success: false, error: 'Only an Admin can see this.' });
      const q = await sql`select count(*) filter (where sent_at is null) as waiting, max(sent_at) as last_sent, max(last_error) filter (where sent_at is null) as err from pos_outbox`;
      return J({ success: true, data: { waiting: Number(q[0].waiting), lastSent: q[0].last_sent, error: q[0].err, lastFull: await prop('lastFullCopyAt'), liveSince: await liveSince() } });
    }
    // Backups are made on the Google side (Google Drive), after the copy there is up to date.
    if (a === 'backupNow' || a === 'getBackupInfo' || a === 'setBackupTrigger') {
      if (!(await isAdmin(pl.token))) return J({ success: false, error: 'Only an Admin can do this.' });
      if (a === 'backupNow') { const f = await flush(); if (f.error) return J({ success: false, error: 'The latest changes could not be copied to Google Sheets yet (' + f.error + '). Try again in a minute.' }) }
      const key = await prop('ROBOT_KEY'), m = { backupNow: 'mirrorBackup', getBackupInfo: 'mirrorBackupInfo', setBackupTrigger: 'mirrorBackupTrigger' } as Record<string, string>;
      return J(await google(m[a], Object.assign({}, pl, { token: undefined, robotKey: key })));
    }
    dirty = false;
    const out = await handle(body);
    if (dirty || Math.random() < 0.1) later(flush(3)); // also now and then, to pick up anything a missed send left in the queue
    return json(out);
  } catch (e) {
    console.error(e);
    return J({ success: false, error: 'Server error. Please try again.' });
  }
});
