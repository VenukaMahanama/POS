// POS · Quotes.gs — quotations: a priced list for a customer. No stock moves until it is billed in the POS.
const QUOTE_STATUS = ['Draft', 'Sent', 'Accepted', 'Lost', 'Billed'];
function quoteOut_(q) {
  const c = pub_(q); try { c.items = JSON.parse(q.itemsJson || '[]'); } catch (e) { c.items = []; }
  delete c.itemsJson; return c;
}
function getQuotes_() { return readAll_('Quotations').map(quoteOut_).reverse(); }
// Line amount = qty × price × (1 − disc %); total = sum of lines − bill discount.
function saveQuote_(p) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw UErr('The system is busy. Please try again.');
  try {
    const all = readAll_('Quotations'), id = p.id ? str_(p.id, 40, true, 'Quotation') : '';
    const old = id ? all.filter(function (x) { return x.id === id; })[0] : null;
    if (id && !old) throw UErr('Quotation not found.');
    if (old && old.status === 'Billed') throw UErr('This quotation was already billed, so it can no longer be changed.');
    const date = p.date ? checkDate_(p.date) : today_();
    const validUntil = p.validUntil ? checkDate_(p.validUntil) : '';
    if (validUntil && validUntil < date) throw UErr('"Valid until" cannot be before the quotation date.');
    let cust = null;
    if (p.customerId) { cust = readAll_('Customers').filter(function (c) { return c.id === p.customerId; })[0]; if (!cust) throw UErr('Customer not found.'); }
    const name = cust ? cust.name : str_(p.customerName, 120, true, 'Customer name');
    if (!Array.isArray(p.items) || !p.items.length) throw UErr('Add at least one item.');
    if (p.items.length > 300) throw UErr('Too many items (300 at most).');
    const prods = {}; readAll_('Products').forEach(function (x) { prods[x.id] = x; });
    let sub = 0, lineDisc = 0;
    const items = p.items.map(function (it, k) {
      const pr = it.productId ? prods[it.productId] : null;
      if (it.productId && !pr) throw UErr('Line ' + (k + 1) + ': product not found.');
      const q = num_(it.qty, 'Line ' + (k + 1) + ' quantity', 0.0001), price = num_(it.price, 'Line ' + (k + 1) + ' price', 0), d = num_(it.discPct || 0, 'Line ' + (k + 1) + ' discount', 0, 100);
      const gross = r2_(q * price), net = r2_(gross * (1 - d / 100));
      sub += gross; lineDisc += gross - net;
      return { productId: pr ? pr.id : '', code: pr ? String(pr.sku || '') : str_(it.code || '', 60, false, 'Code'), name: pr ? pr.name : str_(it.name, 160, true, 'Line ' + (k + 1) + ' item'),
        asked: str_(it.asked || '', 200, false, 'Asked'), qty: q, unit: str_(it.unit || '', 20, false, 'Unit'), price: r2_(price), discPct: Math.round(d * 10000) / 10000, amount: net };
    });
    sub = r2_(sub); const billDisc = r2_(num_(p.billDiscount || 0, 'Bill discount', 0));
    const discount = r2_(lineDisc + billDisc), total = r2_(sub - discount);
    if (total < 0) throw UErr('The discount is larger than the quotation.');
    const st = p.status && QUOTE_STATUS.indexOf(p.status) > -1 && p.status !== 'Billed' ? p.status : (old ? old.status : 'Draft');
    let quoteNo = old ? old.quoteNo : '';
    if (!quoteNo) { // Q-2612-001: year+month, then a running number for that month
      const pre = 'Q-' + date.slice(2, 4) + date.slice(5, 7) + '-';
      const n = all.reduce(function (m, x) { const s = String(x.quoteNo || ''); return s.indexOf(pre) === 0 ? Math.max(m, Number(s.slice(pre.length)) || 0) : m; }, 0);
      quoteNo = pre + ('00' + (n + 1)).slice(-3);
    }
    const row = { id: old ? old.id : uid_('Q'), quoteNo: quoteNo, date: date, validUntil: validUntil, customerId: cust ? cust.id : '', customerName: name,
      phone: cust ? String(cust.phone || '') : str_(p.phone || '', 30, false, 'Phone'), note: str_(p.note || '', 1000, false, 'Note'), itemsJson: JSON.stringify(items),
      subtotal: sub, lineDiscount: r2_(lineDisc), billDiscount: billDisc, discount: discount, total: total, status: st, createdBy: old ? old.createdBy : who_(), saleId: old ? old.saleId : '',
      createdAt: old ? old.createdAt : now_(), updatedAt: now_() };
    if (old) setRow_('Quotations', old._row, row); else appendRow_('Quotations', row);
    return quoteOut_(row);
  } finally { lock.releaseLock(); }
}
function setQuoteStatus_(p) {
  const id = str_(p.id, 40, true, 'Quotation'), st = str_(p.status, 20, true, 'Status');
  if (QUOTE_STATUS.indexOf(st) < 0) throw UErr('Invalid status.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw UErr('The system is busy. Please try again.');
  try {
    const q = readAll_('Quotations').filter(function (x) { return x.id === id; })[0];
    if (!q) throw UErr('Quotation not found.');
    const saleId = st === 'Billed' ? str_(p.saleId || '', 40, false, 'Sale') : q.saleId;
    setRow_('Quotations', q._row, Object.assign({}, q, { status: st, saleId: saleId, updatedAt: now_() }));
    return { id: id, status: st };
  } finally { lock.releaseLock(); }
}
function deleteQuote_(p) {
  const id = str_(p.id, 40, true, 'Quotation');
  const q = readAll_('Quotations').filter(function (x) { return x.id === id; })[0];
  if (!q) throw UErr('Quotation not found.');
  sh_('Quotations').deleteRow(q._row); return { id: id };
}
