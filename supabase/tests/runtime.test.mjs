// Runs real POS actions through runtime.js with an in-memory database (used by CI before deploying).
// node scripts/build-supabase.mjs && node supabase/tests/runtime.test.mjs
import { createRuntime, sha256 } from '../functions/pos/runtime.js';
import { makeBackend } from '../functions/pos/backend.js';
import crypto from 'node:crypto';
// 1. SHA-256 must match the standard one (used for passwords)
for (const s of ['abc', 'salt:pässwörd', 'x'.repeat(200)]) {
  const mine = Buffer.from(sha256(s).map(v => v & 255)).toString('hex'), ref = crypto.createHash('sha256').update(s, 'utf8').digest('hex');
  if (mine !== ref) throw new Error('sha mismatch ' + s);
}
console.log('sha256 ok');
// 2. a fake database with the same behaviour as the Postgres store
const db = { rows: [], props: {}, cache: {}, seq: 0, commits: 0, loads: 0 };
const store = { async transaction(write, fn) { return fn({
  async loadProps() { return { ...db.props } },
  async loadSheets(ns) { db.loads++; const o = {}; ns.forEach(n => o[n] = db.rows.filter(r => r.sheet === n).sort((a, b) => a.seq - b.seq).map(r => ({ key: r.key, seq: r.seq, data: JSON.parse(JSON.stringify(r.data)) }))); return o },
  async loadCache(ks) { const o = {}; ks.forEach(k => { if (db.cache[k]) o[k] = db.cache[k] }); return o },
  async commit(d) { db.commits++;
    d.deletes.forEach(x => { db.rows = db.rows.filter(r => !(r.sheet === x.sheet && r.key === x.key)) });
    d.upserts.forEach(x => { const r = db.rows.find(r => r.sheet === x.sheet && r.key === x.key); if (r) r.data = x.data; else db.rows.push({ sheet: x.sheet, key: x.key, seq: ++db.seq, data: x.data }) });
    d.cacheW.forEach(x => db.cache[x.key] = x.value); d.cacheDel.forEach(k => delete db.cache[k]);
    Object.assign(db.props, d.propsW); d.propsDel.forEach(k => delete db.props[k]);
  } }) } };
const handle = createRuntime(makeBackend, store);
const call = async (action, payload) => JSON.parse(await handle(JSON.stringify({ action, payload })));
let r = await call('authStatus', {}); console.log('authStatus:', JSON.stringify(r), '| settings rows:', db.rows.filter(x => x.sheet === 'Settings').length);
r = await call('setupAdmin', { username: 'venuka', password: 'secret123' }); console.log('setupAdmin:', r.success, r.error || '');
r = await call('login', { username: 'venuka', password: 'secret123' }); const T = r.data.token; console.log('login:', r.success, r.data.user.role);
r = await call('saveSettings', { token: T, settings: { businessName: 'Ceylon Volt', repMaxDiscount: '5' } }); console.log('saveSettings:', r.success, r.error || '');
const p = (await call('saveProduct', { token: T, name: 'Wire', sku: '203-100', price: 14128, cost: 13139.04, stock: 10, lowStockLimit: 2 })).data;
const c = (await call('saveCustomer', { token: T, name: 'Silva Stores' })).data;
r = await call('createSale', { token: T, items: [{ productId: p.id, quantity: 2 }], customerId: c.id, paymentMethod: 'Cash', clientRef: 'R1' }); console.log('sale:', r.success, r.data && r.data.invoiceId, r.data && r.data.total, r.error || '');
r = await call('createSale', { token: T, items: [{ productId: p.id, quantity: 2 }], customerId: c.id, paymentMethod: 'Cash', clientRef: 'R1' }); console.log('same sale again -> duplicate:', r.data.duplicate);
r = await call('createSale', { token: T, items: [{ productId: p.id, quantity: 99 }], customerId: c.id, paymentMethod: 'Cash' }); console.log('too much stock:', r.error);
r = await call('getBoot', { token: T }); console.log('getBoot: stock', r.data.products[0].stock, '| customers', r.data.customers.length, '| business', r.data.settings.businessName);
r = await call('getSales', { token: T, from: '2000-01-01', to: '2100-01-01' }); console.log('getSales:', r.data.length, 'sale(s), items', r.data[0].items.length);
r = await call('login', { username: 'venuka', password: 'wrong' }); console.log('wrong password:', r.error, '| counter saved:', Object.keys(db.cache).some(k => k.startsWith('f_')));
r = await call('getSales', { token: 'nope' }); console.log('bad token:', r.error);
console.log('db rows:', db.rows.length, '| commits', db.commits, '| sheet loads', db.loads);
const check = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exit(1) } };
const sales = db.rows.filter(x => x.sheet === 'Sales'), prod = db.rows.find(x => x.sheet === 'Products');
check(sales.length === 1, 'exactly one sale saved (duplicate protection)');
check(Number(prod.data.stock) === 8, 'stock went from 10 to 8');
check(db.rows.some(x => x.sheet === 'Users'), 'admin user saved');
console.log('ALL CHECKS PASSED');
