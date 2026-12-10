/* POS · offline.js — selling without internet (on ONE device).
   How it works:
   1. While online, a copy of settings, products, categories, customers and special prices is kept on this device.
   2. Without internet the POS screen keeps working from that copy. A sale is stored on the device ("waiting"),
      its receipt prints with a normal invoice number ending in -OFF, and the stock on screen goes down.
   3. When the internet is back (and someone is logged in), waiting sales are sent one by one. Every sale carries
      a unique reference, so a sale can never be saved twice, even if sending is interrupted.
   Do not clear this browser's data while sales are waiting. */
const OFF_DATA = 'pos_off_data', OFF_Q = 'pos_off_queue', OFF_SEQ = 'pos_off_seq';
const lsJ = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } }
};
const offUid = () => 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const offQueue = () => lsJ.get(OFF_Q, []);
const offSaveQ = q => { if (!lsJ.set(OFF_Q, q)) toast('This device is out of storage space: offline sales may not be kept!', 'err') };
const isNetErr = e => /^Could not reach the server/.test(String(e && e.message || ''));
S.offline = false;

/* ---- reads that work offline, answered from the copy on this device ---- */
const OFF_READS = {
  getBoot: d => ({ settings: d.settings, products: d.products, categories: d.categories, customers: d.customers, prices: d.prices || [] }),
  getSettings: d => d.settings, getProducts: d => d.products, getCategories: d => d.categories, getCustomers: d => d.customers,
  getCustomerPrices: (d, p) => (d.prices || []).filter(x => !p.customerId || x.customerId === p.customerId),
  getProductSales: () => ({}), getCustomerSales: () => ({}), getPayments: () => [], getSupplierInvoices: () => []
};
function offKeep(action, payload, r) { // keep the copy up to date with every successful read
  const k = { getSettings: 'settings', getProducts: 'products', getCategories: 'categories', getCustomers: 'customers' }[action];
  if (!k && action !== 'getBoot' && !(action === 'getCustomerPrices' && !payload.customerId)) return;
  const d = lsJ.get(OFF_DATA, {}) || {};
  if (action === 'getBoot') ['settings', 'products', 'categories', 'customers', 'prices'].forEach(x => { d[x] = r[x] });
  else if (k) d[k] = r; else d.prices = r;
  d.user = S.user; d.at = new Date().toISOString();
  lsJ.set(OFF_DATA, d);
  if (action === 'getCustomers') api('getCustomerPrices', {}).catch(() => {}); // all special prices, for offline selling
}
function offSeq(inv) { // remember the highest invoice number seen per day, so offline numbers carry on from it
  const m = /^INV-(\d{8})-(\d{4})/.exec(String(inv || '')); if (!m) return;
  const s = lsJ.get(OFF_SEQ, {}); if ((s[m[1]] || 0) < Number(m[2])) { s[m[1]] = Number(m[2]); lsJ.set(OFF_SEQ, s) }
}
function offNextInv(date) {
  const k = date.replace(/-/g, ''), s = lsJ.get(OFF_SEQ, {}), n = (s[k] || 0) + 1; s[k] = n; lsJ.set(OFF_SEQ, s);
  return 'INV-' + k + '-' + ('000' + n).slice(-4) + '-OFF';
}

/* ---- SPEED: screens open at once from the last answer, then update ----
   A read ("get…") that was answered before is shown straight away from memory / this device, and asked again in the
   background when the saved answer is older than 15 seconds. If the new answer is different, the screen is redrawn
   (or, if you already started typing or clicking on it, a small "New data" button appears instead).
   After any change (a sale, a payment, an edit…) reads wait for Google again until they have been refreshed, so you never
   see old figures right after saving something. */
const SWR_FRESH = 15000, SWR_MAX = 300000, swrMem = new Map(), SWR_NOSTORE = { getBoot: 1, getSettings: 1, getProducts: 1, getCategories: 1, getCustomers: 1, getCustomerPrices: 1 };
let swrLastWrite = 0;
const swrKey = (a, p) => ((S.user && S.user.id) || '') + '|' + a + '|' + JSON.stringify(p || {});
function swrGet(k, a) {
  let e = swrMem.get(k);
  if (!e && !SWR_NOSTORE[a]) { e = lsJ.get('swr:' + k, null); if (e) swrMem.set(k, e) }
  return e;
}
function swrPut(k, a, d) {
  const e = { t: Date.now(), d }; swrMem.set(k, e);
  if (SWR_NOSTORE[a]) return;
  const txt = JSON.stringify(e);
  if (txt.length > SWR_MAX) return;
  try { localStorage.setItem('swr:' + k, txt) } catch (x) { Object.keys(localStorage).filter(n => n.indexOf('swr:') === 0).forEach(n => localStorage.removeItem(n)) }
}
function swrRefresh(a, p, k, e) {
  if (e.busy) return; e.busy = true; swrBusy(1);
  apiOnline(a, p).then(r => { swrPut(k, a, r); offKeep(a, p, r); if (JSON.stringify(r) !== JSON.stringify(e.d)) swrChanged() })
    .catch(() => {}).finally(() => { e.busy = false; swrBusy(-1) });
}
let swrN = 0;
function swrBusy(n) { swrN = Math.max(0, swrN + n); let el = document.getElementById('swrbar');
  if (!el) { el = document.createElement('div'); el.id = 'swrbar'; el.style.cssText = 'position:fixed;right:14px;bottom:12px;z-index:60;padding:5px 11px;border-radius:99px;background:var(--soft);color:var(--t2);font:600 12px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.12);display:none'; document.body.appendChild(el) }
  el.textContent = '↻ updating…'; el.style.display = swrN ? '' : 'none' }
function swrChanged() { // newer data arrived for the screen that is showing
  if (!S.touched && !document.getElementById('modal')) { S.swrRedraw = true; render(); return }
  let el = document.getElementById('swrnew');
  if (!el) { el = document.createElement('button'); el.id = 'swrnew'; el.className = 'btn'; el.style.cssText = 'position:fixed;right:14px;bottom:46px;z-index:61;box-shadow:0 4px 14px rgba(0,0,0,.18)'; el.textContent = '↻ New data: tap to update'; el.onclick = () => { el.remove(); render() }; document.body.appendChild(el) }
}
const renderBase = render;
render = function () { S.touched = false; const n = document.getElementById('swrnew'); if (n) n.remove(); const keep = S.swrRedraw, y = window.scrollY; S.swrRedraw = false; const r = renderBase.apply(this, arguments); if (keep) setTimeout(() => window.scrollTo(0, y), 0); return r };
['input', 'change', 'click', 'keydown'].forEach(t => document.addEventListener(t, () => { S.touched = true }, true));

/* ---- every request goes through here: saved answer first (reads), Google next, the device copy when there is no internet ---- */
const apiOnline = api;
api = async function (action, payload = {}) {
  const read = action.indexOf('get') === 0, k = read ? swrKey(action, payload) : '', e = read ? swrGet(k, action) : null;
  if (e && e.t > swrLastWrite && navigator.onLine !== false && !S.offline) {
    if (Date.now() - e.t > SWR_FRESH) swrRefresh(action, payload, k, e);
    return JSON.parse(JSON.stringify(e.d));
  }
  if (!read) swrLastWrite = Date.now();
  if (navigator.onLine !== false) {
    try {
      const r = await apiOnline(action, payload);
      if (!read) swrLastWrite = Date.now();
      if (S.offline) { S.offline = false; offBar(); setTimeout(offSync, 500) }
      if (read) swrPut(k, action, r);
      offKeep(action, payload, r); if (action === 'createSale') offSeq(r.invoiceId);
      return r;
    } catch (x) { if (!isNetErr(x)) throw x }
  }
  if (!S.offline) { S.offline = true; offBar() }
  const d = lsJ.get(OFF_DATA, null), f = OFF_READS[action];
  if (f && d && d.products) return JSON.parse(JSON.stringify(f(d, payload) || []));
  throw new Error('No internet. Only the POS screen works offline.');
};
/* the copy used to open the POS instantly (same user only) */
function bootSnap() {
  const d = lsJ.get(OFF_DATA, null);
  if (!d || !d.settings || !d.products || !d.customers || !d.user || !S.user || d.user.id !== S.user.id) return null;
  return OFF_READS.getBoot(d);
}

/* ---- an offline sale: store it, print its receipt, take the stock off on this device ---- */
function offSale(payload, x) {
  const date = ymd(new Date()), inv = offNextInv(date), c = x.calc, cu = x.cu;
  const items = S.cart.map(i => { const p = S.products.find(q => q.id === i.id) || {}, pr = effPrice(p); return { productId: i.id, productName: p.name, sku: p.sku, quantity: i.qty, unitPrice: pr, lineTotal: Math.round(i.qty * pr * 100) / 100, kind: 'Sale' } });
  const full = Object.assign({}, payload, { offline: true, date, invoiceId: inv, items: payload.items.map(i => Object.assign({}, i, { unitPrice: (items.find(q => q.productId === i.productId) || {}).unitPrice })) });
  const sale = { id: '', invoiceId: inv, customerId: payload.customerId, customerName: cu ? cu.name : '', subtotal: Math.round(c.sub * 100) / 100, discount: c.disc, tax: c.tax, total: c.total, refund: c.refund, returnDeduction: c.ded,
    paymentMethod: payload.paymentMethod, date, createdAt: new Date().toISOString(), items, returns: (payload.returns || []).map(r => { const p = S.products.find(q => q.id === r.productId) || {}; return Object.assign({ productName: p.name }, r) }), offline: true };
  const pay = x.cr ? { type: x.pay, customerId: payload.customerId, customerName: cu ? cu.name : '', date: x.pay === 'Cheque' ? x.chqs[0].date : x.pd, cheques: x.pay === 'Cheque' ? x.chqs : undefined } : null;
  const q = offQueue(); q.push({ ref: payload.clientRef, payload: full, payment: pay, sale, status: 'waiting', err: '', at: sale.createdAt }); offSaveQ(q);
  // stock on this device goes down now (sold and replacement items out, good returns back in)
  const d = lsJ.get(OFF_DATA, {}), chg = {};
  items.forEach(i => { chg[i.productId] = (chg[i.productId] || 0) - i.quantity });
  (payload.returns || []).forEach(r => { if (r.resolution !== 'Cash deducted') chg[r.productId] = (chg[r.productId] || 0) - r.quantity; if (r.condition === 'Good') chg[r.productId] = (chg[r.productId] || 0) + Number(r.quantity) });
  [S.products, d.products || []].forEach(L => L.forEach(p => { if (chg[p.id]) p.stock = Math.round((Number(p.stock) + chg[p.id]) * 100) / 100 }));
  lsJ.set(OFF_DATA, d); offBar();
  return sale;
}

/* ---- sending waiting sales when the internet is back ---- */
async function offSync(force) {
  if (S.syncing) return; const q0 = offQueue(); if (!q0.some(i => i.status !== 'done')) { offBar(); return }
  if (!S.token) { offBar(); return } // someone must be logged in; it runs again after login
  if (navigator.onLine === false) return;
  S.syncing = true; offBar(); let sent = 0, renum = [];
  try {
    for (const it of offQueue()) {
      if (it.status === 'done' || (it.status === 'failed' && !force)) continue;
      try {
        if (!it.res) {
          const r = await apiOnline('createSale', it.payload);
          it.res = { id: r.id, invoiceId: r.invoiceId, total: r.total }; offSeq(r.invoiceId); offPut(it);
          if (r.invoiceId !== it.payload.invoiceId) renum.push(it.payload.invoiceId + ' → ' + r.invoiceId);
        }
        if (it.payment && !it.payDone) {
          const P = it.payment, one = !P.cheques || P.cheques.length === 1;
          await apiOnline('savePayment', Object.assign({}, P, { invoiceId: it.res.invoiceId, saleId: it.res.id, amount: it.res.total,
            cheques: P.cheques ? (one ? [Object.assign({}, P.cheques[0], { amount: it.res.total })] : P.cheques) : undefined }));
          it.payDone = true; offPut(it);
        }
        it.status = 'done'; it.err = ''; offPut(it); sent++; swrLastWrite = Date.now();
      } catch (e) {
        if (isNetErr(e)) break;
        if (e.message === 'Please log in again.') break;
        it.status = 'failed'; it.err = e.message; offPut(it);
      }
    }
  } finally {
    S.syncing = false;
    offSaveQ(offQueue().filter(i => i.status !== 'done'));
    if (sent) { toast(sent + ' offline sale(s) sent to the system', 'ok'); try { await refreshProducts() } catch (e) { } if (S.view === 'pos' && $('#pg')) drawGrid() }
    if (renum.length) toast('Invoice number changed (already used): ' + renum.join(', '), 'err');
    if (offQueue().some(i => i.status === 'failed')) toast('Some offline sales could not be sent. Click the red bar at the bottom to see why.', 'err');
    offBar();
  }
}
function offPut(it) { const q = offQueue(), i = q.findIndex(x => x.ref === it.ref); if (i > -1) { q[i] = it; offSaveQ(q) } }

/* ---- the status bar (bottom left) and the list of waiting sales ---- */
function offBar() {
  let el = document.getElementById('offbar');
  if (!el) { el = document.createElement('div'); el.id = 'offbar'; el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:60;padding:8px 14px;border-radius:99px;font:600 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18);display:none'; el.onclick = offList; document.body.appendChild(el) }
  const q = offQueue().filter(i => i.status !== 'done'), f = q.filter(i => i.status === 'failed').length;
  let t = '', bg = '';
  if (S.offline) { t = '📴 Offline: sales are saved on this device' + (q.length ? ' (' + q.length + ' waiting)' : ''); bg = '#5b4b00;background:#ffe58a' }
  else if (f) { t = '⚠ ' + f + ' offline sale(s) could not be sent'; bg = '#fff;background:#c0392b' }
  else if (q.length) { t = S.syncing ? '⏳ Sending ' + q.length + ' offline sale(s)…' : (S.token ? '⏳ ' + q.length + ' offline sale(s) waiting to be sent' : '🔑 Log in to send ' + q.length + ' offline sale(s)'); bg = '#10202e;background:#d6e9ff' }
  el.style.display = t ? '' : 'none'; el.textContent = t; el.style.color = bg.split(';')[0]; el.style.background = (bg.split('background:')[1] || '');
}
function offList() {
  const q = offQueue();
  modal('<h3>Offline sales on this device</h3><p style="color:var(--m);font-size:13px">These sales were made without internet. They are sent automatically when the internet is back and someone is logged in.</p>' +
    (q.length ? table(['Invoice', 'Date', 'Customer', 'Total', 'Paid by', 'Status', ''], q.map(i => [esc((i.res && i.res.invoiceId) || i.payload.invoiceId), esc(i.payload.date), esc(i.sale.customerName), money(i.sale.total), esc(i.payload.paymentMethod),
      i.status === 'failed' ? '<span class="badge bad">Not sent</span><br><small>' + esc(i.err) + '</small>' : '<span class="badge warn">Waiting</span>',
      '<button class="btn alt" onclick="showReceipt(offQueue().find(x=>x.ref===\'' + esc(i.ref) + '\').sale)">Receipt</button>' + (i.status === 'failed' && isAdmin() ? ' <button class="btn red" onclick="offDrop(\'' + esc(i.ref) + '\')">Remove</button>' : '')])) : '<div class="empty">Nothing waiting.</div>') +
    '<div class="row" style="margin-top:12px">' + (q.length && !S.offline ? '<button class="btn" onclick="closeModal();offSync(true)">Send now</button>' : '') + '<button class="btn alt" onclick="closeModal()">Close</button></div>')
}
async function offDrop(ref) {
  if (!await askOk('Remove this offline sale from this device? It will NOT be recorded in the system. Only do this if you have entered it by hand.')) return;
  offSaveQ(offQueue().filter(i => i.ref !== ref)); closeModal(); offBar(); offList()
}

/* ---- starting without internet ---- */
const startOnline = start;
start = async function () { await startOnline(); if (S.offline && S.view !== 'pos') go('pos'); offBar(); offSync() };
const showLoginOnline = showLogin;
showLogin = async function () {
  await showLoginOnline();
  const d = lsJ.get(OFF_DATA, null), el = $('#login');
  if (S.offline && d && d.user && d.products && el) el.innerHTML = '<div class="lbox"><h2>No internet</h2><p>You can keep selling on this device as <b>' + esc(d.user.username) + '</b>. Sales are saved here and sent when the internet is back (log in then).</p><p style="color:var(--m);font-size:13px">Data from ' + esc(fmtDT(d.at)) + '.</p><button class="btn" onclick="offStart()">Sell offline (POS only)</button> <button class="btn alt" onclick="location.reload()">Try again</button></div>';
};
async function offStart() { const d = lsJ.get(OFF_DATA, null); if (!d) return; S.user = d.user; S.token = ''; $('#login').style.display = 'none'; await start() }
window.addEventListener('online', () => { S.offline = false; offBar(); if (!S.token && offQueue().length && S.user) showLogin(); else offSync() });
window.addEventListener('offline', () => { S.offline = true; offBar() });
setInterval(() => { if (!S.offline && offQueue().some(i => i.status === 'waiting')) offSync() }, 60000);
