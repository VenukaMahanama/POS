// POS · supabase/functions/pos/index.ts — the POS backend on Supabase (replaces the Google Apps Script web app).
// The website sends the same {action, payload} requests here; runtime.js runs the same backend code (backend.js).
import postgres from 'npm:postgres@3.4.5';
import { createRuntime } from './runtime.js';
import { makeBackend } from './backend.js';

// The old backend, used once to copy the data across (action "importFromSheets").
const GOOGLE_URL = 'https://script.google.com/macros/s/AKfycbwC4fMhc-NTsI6RN4nNZpEHgED7RSMS9PoVIOwwyxG3Tw5Ehuszp05HoTsjqicKsfc5MA/exec';
const LOCK_ID = 4242; // one write at a time, like LockService in Apps Script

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
const handle = createRuntime(makeBackend, store);

// One-time copy from Google Sheets. Needs an Admin login token of the OLD system (checked by the old system itself).
// Refused once the new database is live, so newer data can never be overwritten by old sheet data.
async function importFromSheets(payload: any) {
  const live = await sql`select value from pos_props where key = 'liveSince'`;
  if (live.length) return { success: false, error: 'The new database is already live since ' + live[0].value + '. Copying from Google Sheets is switched off.' };
  const r = await fetch(GOOGLE_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'exportAll', payload: { token: payload.token } }) }).then(x => x.json());
  if (!r.success) return { success: false, error: 'Google Sheets refused the copy: ' + r.error };
  const sheets = r.data.sheets || {}, counts: Record<string, number> = {};
  await sql.begin(async (tx: any) => {
    await tx`select pg_advisory_xact_lock(${LOCK_ID})`;
    await tx`delete from pos_rows`;
    await tx`delete from pos_cache`;
    for (const n of Object.keys(sheets)) {
      const L = (sheets[n] || []).filter((o: any) => o && String(o[Object.keys(o)[0]] ?? '') !== '');
      const first = r.data.keys[n], seen = new Set<string>(), rows: any[] = [];
      L.forEach((o: any) => { const k = String(o[first]); if (k && !seen.has(k)) { seen.add(k); rows.push({ k, o }) } });
      for (let i = 0; i < rows.length; i += 500) {
        const part = rows.slice(i, i + 500);
        await tx`insert into pos_rows (sheet, key, data) select s, k, d::jsonb from unnest(${part.map(() => n)}::text[], ${part.map(x => x.k)}::text[], ${part.map(x => JSON.stringify(x.o))}::text[]) as t(s, k, d)`;
      }
      counts[n] = rows.length;
    }
    for (const k of Object.keys(r.data.props || {})) await tx`insert into pos_props (key, value) values (${k}, ${String(r.data.props[k])}) on conflict (key) do update set value = excluded.value`;
    await tx`insert into pos_props (key, value) values ('copiedFromSheetsAt', ${new Date().toISOString()}) on conflict (key) do update set value = excluded.value`;
  });
  return { success: true, data: { counts, totals: r.data.totals } };
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info' };
const json = (t: string, status = 200) => new Response(t, { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method === 'GET') return json(JSON.stringify({ success: true, data: 'POS backend is running (Supabase).' }));
  const body = await req.text();
  try {
    const p = JSON.parse(body || '{}');
    if (p.action === 'importFromSheets') return json(JSON.stringify(await importFromSheets(p.payload || {})));
    if (p.action === 'dbUsage') { // for the usage box in Settings (no login needed, numbers only)
      const u = await sql`select pg_database_size(current_database()) as bytes, (select count(*) from pos_rows) as rows`;
      return json(JSON.stringify({ success: true, data: { bytes: Number(u[0].bytes), rows: Number(u[0].rows) } }));
    }
    return json(await handle(body));
  } catch (e) {
    console.error(e);
    return json(JSON.stringify({ success: false, error: 'Server error. Please try again.' }));
  }
});
