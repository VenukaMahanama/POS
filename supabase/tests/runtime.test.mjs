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
// 3. the public customer site (no login): catalogue + web orders
r = await call('getPublicCatalog', {}); check(r.success && r.data.products.length === 1, 'public catalogue lists the product');
check(r.data.products[0].cost === undefined && r.data.products[0].stock === 'in', 'public catalogue hides cost and exact stock');
r = await call('publicOrder', { name: 'Nimal', phone: '071 234 5678', items: [{ id: p.id, qty: 3, price: 1 }] });
check(r.success && r.data.orderNo === 'WO-0001' && r.data.total === 42384, 'web order saved with the real price (3 x 14128): ' + JSON.stringify(r));
r = await call('publicOrder', { name: 'Bot', phone: '0712345678', website: 'spam', items: [{ id: p.id, qty: 1 }] }); check(r.success && db.rows.filter(x => x.sheet === 'WebOrders').length === 1, 'honeypot order not saved');
r = await call('publicOrder', { name: 'Nimal', phone: '12345', items: [{ id: p.id, qty: 1 }] }); check(!r.success && /phone/.test(r.error), 'bad phone refused');
r = await call('publicOrder', { name: 'Nimal', phone: '0712345678', items: [{ id: 'nope', qty: 1 }] }); check(!r.success, 'unknown product refused');
r = await call('publicOrder', { name: 'Nimal', phone: '0712345678', items: [{ id: p.id, qty: 1.5 }] }); check(!r.success, 'half quantity refused');
await call('publicOrder', { name: 'Nimal', phone: '+94712345678', items: [{ id: p.id, qty: 1 }] }); await call('publicOrder', { name: 'Nimal', phone: '0712345678', items: [{ id: p.id, qty: 1 }] });
r = await call('publicOrder', { name: 'Nimal', phone: '0712345678', items: [{ id: p.id, qty: 1 }] }); check(!r.success && /hour/.test(r.error), '4th order from one phone in an hour refused: ' + r.error);
r = await call('getWebOrders', {}); check(!r.success, 'web orders need a login');
r = await call('getWebOrders', { token: T }); check(r.success && r.data.length === 3 && r.data[2].items[0].qty === 3, 'staff see the web orders');
r = await call('setWebOrderStatus', { token: T, id: r.data[0].id, status: 'Contacted' }); check(r.success, 'status changed');
r = await call('saveSettings', { token: T, settings: { businessName: 'Ceylon Volt', whatsapp: '071-818 2732' } }); r = await call('getPublicCatalog', {}); check(r.data.business.whatsapp === '0718182732', 'WhatsApp number saved: ' + r.data.business.whatsapp);
console.log('public site checks ok');
// 4. Google Sheets as a copy of Supabase (Mirror.gs): needs the key; apply changed rows; replace a whole sheet; read-only mode
const KEY = 'k'.repeat(40); db.props.ROBOT_KEY = KEY;
r = await call('mirrorApply', { robotKey: 'wrong', ops: [] }); check(!r.success, 'mirror actions refuse a wrong key');
const cust = (o) => ({ id: o.id, name: o.name, phone: '', email: '', address: '', createdAt: '2026-12-08 10:00:00', updatedAt: '', discountPercent: 0, route: '' });
const before = db.rows.filter(x => x.sheet === 'Customers').length;
r = await call('mirrorApply', { robotKey: KEY, ops: [{ sheet: 'Customers', key: 'CM1', data: cust({ id: 'CM1', name: 'Mirror A' }) }, { sheet: 'Customers', key: 'CM2', data: cust({ id: 'CM2', name: 'Mirror B' }) }] });
check(r.success && r.data.upserts === 2 && db.rows.filter(x => x.sheet === 'Customers').length === before + 2, 'mirrorApply adds rows: ' + JSON.stringify(r));
r = await call('mirrorApply', { robotKey: KEY, ops: [{ sheet: 'Customers', key: 'CM1', data: cust({ id: 'CM1', name: 'Mirror A2' }) }, { sheet: 'Customers', key: 'CM2', data: null }] });
check(r.success && r.data.deletes === 1 && db.rows.find(x => x.key === 'CM1').data.name === 'Mirror A2' && !db.rows.find(x => x.key === 'CM2'), 'mirrorApply updates and deletes');
r = await call('mirrorApply', { robotKey: KEY, ops: [{ sheet: 'NoSuchSheet', key: 'x', data: {} }] }); check(!r.success, 'unknown sheet refused');
r = await call('mirrorReplace', { robotKey: KEY, sheet: 'Expenses', rows: [] }); check(r.success && db.rows.filter(x => x.sheet === 'Expenses').length === 0, 'mirrorReplace empties a sheet');
r = await call('mirrorReplace', { robotKey: KEY, sheet: 'Customers', rows: [cust({ id: 'CZ1', name: 'Only one' })] });
check(r.success && db.rows.filter(x => x.sheet === 'Customers').length === 1, 'mirrorReplace leaves exactly the rows sent: ' + db.rows.filter(x => x.sheet === 'Customers').length);
r = await call('mirrorSetMode', { robotKey: KEY, on: true }); check(r.success, 'mirror mode on');
r = await call('getProducts', { token: T }); check(!r.success && r.error === 'MOVED' && r.data.to === 'supabase', 'read-only copy sends browsers to Supabase');
r = await call('createSale', { token: T, items: [] }); check(!r.success && r.error === 'MOVED', 'no sales on the read-only copy');
r = await call('mirrorApply', { robotKey: KEY, ops: [] }); check(r.success, 'the copy still accepts changes from Supabase');
r = await call('exportAll', { token: T }); check(r.success, 'export still works for the move');
r = await call('mirrorSetMode', { robotKey: KEY, on: false }); r = await call('getProducts', { token: T }); check(r.success, 'mirror mode off: normal again');
console.log('mirror checks ok');
// 5. edit invoice prices before receiving; new products are created from the edited values
{ r = await call('saveSupplierInvoice', { token: T, invoiceNo: 'K-900', date: '2026-12-01', supplier: 'Kelani Cables', noNewProducts: true,
    items: [{ code: '203-100', description: 'Wire', qty: 2, uom: 'Rolls', unitPrice: 1000, disc: 10, amount: 2000 }, { code: 'NEW-1', description: 'New cable', qty: 4, uom: 'Rolls', unitPrice: 500, disc: 0, amount: 2000 }] });
  check(r.success, 'invoice saved: ' + r.error); const vid = r.data.id;
  let v = (await call('getSupplierInvoices', { token: T })).data.find(x => x.id === vid); check(v.total === 3800, 'total 2000-200+2000 = 3800, got ' + v.total);
  r = await call('updateInvoiceLines', { token: T, id: vid, lines: [{ index: 1, unitPrice: 600, discPct: 25 }] }); check(r.success, 'lines updated: ' + r.error);
  v = (await call('getSupplierInvoices', { token: T })).data.find(x => x.id === vid);
  check(v.items[1].netUnitCost === 450 && v.items[1].amount === 2400, 'new net cost 600 x 0.75 = 450, amount 2400: ' + JSON.stringify(v.items[1]));
  check(v.total === 3600 && v.subtotal === 4400 && v.discount === 800, 'invoice totals follow (3600 / 4400 / 800): ' + [v.total, v.subtotal, v.discount]);
  r = await call('updateInvoiceLines', { token: T, id: vid, lines: [{ index: 0, unitPrice: 1000, discPct: 120 }] }); check(!r.success, 'discount over 100% refused');
  r = await call('receiveSupplierInvoice', { token: T, id: vid, receivedDate: '2026-12-02' }); check(r.success && r.data.created === 1, 'received: ' + JSON.stringify(r));
  const np = db.rows.find(x => x.sheet === 'Products' && x.data.sku === 'NEW-1').data; check(Number(np.price) === 600 && Number(np.cost) === 450 && Number(np.stock) === 4, 'new product uses edited price 600 / cost 450: ' + JSON.stringify(np));
  r = await call('updateInvoiceLines', { token: T, id: vid, lines: [{ index: 1, unitPrice: 700, discPct: 0 }] }); check(!r.success && /received/.test(r.error), 'no edits after receiving');
  console.log('invoice price edit checks ok'); }
// 6. quotations: totals, numbering, editing, statuses, no stock change
{ const P = db.rows.filter(x => x.sheet === 'Products').map(x => x.data), p0 = P[0], stock0 = Number(p0.stock);
  r = await call('saveQuote', { token: T, customerName: 'Lanka Electricals', phone: '0771234567', date: '2026-12-28', validUntil: '2027-01-04',
    items: [{ productId: p0.id, qty: 10, price: 1000, discPct: 10, asked: 'wire 10' }, { name: 'Special cable (order)', qty: 2, price: 500 }], billDiscount: 100 });
  check(r.success, 'quote saved: ' + r.error); const q = r.data;
  check(q.quoteNo === 'Q-2612-001', 'first number Q-2612-001: ' + q.quoteNo);
  check(q.subtotal === 11000 && q.discount === 1100 && q.total === 9900, 'totals 11000 - (1000+100) = 9900: ' + [q.subtotal, q.discount, q.total]);
  check(q.items[0].amount === 9000 && q.items[0].name === p0.name && q.items[1].productId === '', 'lines: ' + JSON.stringify(q.items));
  r = await call('saveQuote', { token: T, customerName: 'B', date: '2026-12-29', items: [{ name: 'X', qty: 1, price: 1 }] }); check(r.data.quoteNo === 'Q-2612-002', 'second number: ' + r.data.quoteNo);
  r = await call('saveQuote', { token: T, id: q.id, customerName: 'Lanka Electricals', date: '2026-12-28', items: [{ productId: p0.id, qty: 5, price: 1000 }] });
  check(r.success && r.data.quoteNo === q.quoteNo && r.data.total === 5000, 'edit keeps number: ' + JSON.stringify(r.error || r.data.total));
  r = await call('saveQuote', { token: T, customerName: 'C', date: '2026-12-28', validUntil: '2026-12-01', items: [{ name: 'X', qty: 1, price: 1 }] }); check(!r.success, 'valid-until before date refused');
  r = await call('saveQuote', { token: T, customerName: 'C', items: [] }); check(!r.success, 'empty refused');
  r = await call('setQuoteStatus', { token: T, id: q.id, status: 'Billed', saleId: 'S1' }); check(r.success, 'billed');
  r = await call('saveQuote', { token: T, id: q.id, customerName: 'x', items: [{ name: 'X', qty: 1, price: 1 }] }); check(!r.success, 'billed quote locked');
  const list = (await call('getQuotes', { token: T })).data; check(list.length === 2 && list[1].status === 'Billed' && list[1].saleId === 'S1', 'list: ' + list.map(x => x.status));
  check(Number(db.rows.find(x => x.sheet === 'Products' && x.data.id === p0.id).data.stock) === stock0, 'stock unchanged by quotes');
  r = await call('deleteQuote', { token: T, id: list[0].id }); check(r.success && (await call('getQuotes', { token: T })).data.length === 1, 'deleted');
  console.log('quotation checks ok'); }
// 7. delete a customer (admin): refused while they owe money; special prices go with them
{ r = await call('saveCustomer', { token: T, name: 'Delete Me Stores', phone: '0711111111' }); check(r.success, 'customer: ' + r.error); const cu = r.data;
  const P0 = db.rows.find(x => x.sheet === 'Products').data;
  r = await call('saveCustomerPrice', { token: T, customerId: cu.id, productId: P0.id, price: 10 }); check(r.success, 'special price: ' + r.error);
  db.rows.push({ sheet: 'Payments', key: 'PAYX', seq: ++db.seq, data: { id: 'PAYX', type: 'Credit', customerId: cu.id, customerName: cu.name, amount: 5000, paidAmount: 1000, status: 'Outstanding', date: '2027-01-10' } });
  r = await call('deleteCustomer', { token: T, id: cu.id }); check(!r.success && /owes Rs 4,000\.00/.test(r.error), 'refused while owing: ' + r.error);
  db.rows.find(x => x.key === 'PAYX').data.status = 'Paid';
  r = await call('deleteCustomer', { token: T, id: cu.id }); check(r.success, 'deleted: ' + r.error);
  check(!db.rows.some(x => x.sheet === 'Customers' && x.data.id === cu.id), 'customer row gone');
  check(!db.rows.some(x => x.sheet === 'CustomerPrices' && x.data.customerId === cu.id), 'special prices gone');
  r = await call('deleteCustomer', { token: T, id: cu.id }); check(!r.success, 'second delete: not found');
  console.log('delete customer checks ok'); }
console.log('ALL CHECKS PASSED');
