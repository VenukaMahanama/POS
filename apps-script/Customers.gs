// POS · Customers.gs — customers, purchases per customer, special prices
/* ---------- customers ---------- */
function getCustomers_() { return readAll_('Customers').map(function (x) { const o = pub_(x); o.discountPercent = Number(o.discountPercent) || 0; return o; }); }
function saveCustomer_(p) {
  const id = str_(p.id, 40);
  if (id && !isAdmin_()) throw UErr('Only an admin can change customer details. You can add new customers.');
  const o = {
    name: str_(p.name, 100, true, 'Name'), phone: String(p.phone || '').replace(/[^0-9+\-\s()]/g, '').slice(0, 25),
    email: str_(p.email, 100), address: str_(p.address, 200), route: str_(p.route, 60)
  };
  if (o.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) throw UErr('Enter a valid email address.');
  if (id) {
    const r = readAll_('Customers').filter(function (x) { return x.id === id; })[0];
    if (!r) throw UErr('Customer not found.');
    const n = Object.assign({}, r, o, { updatedAt: now_() });
    setRow_('Customers', r._row, n);
    return pub_(n);
  }
  const n = Object.assign({ id: uid_('U'), createdAt: now_(), updatedAt: now_(), discountPercent: 0 }, o);
  appendRow_('Customers', n);
  return n;
}

// Admin: delete a customer. Refused while they still owe anything (unpaid or rejected cheques / credit),
// so no debt is lost. Their past bills, receipts and returns stay, under the name written on them.
function deleteCustomer_(p) {
  const id = str_(p.id, 40, true, 'Customer');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw UErr('The system is busy. Please try again.');
  try {
    const c = readAll_('Customers').filter(function (x) { return x.id === id; })[0];
    if (!c) throw UErr('Customer not found.');
    const owed = readAll_('Payments').filter(function (x) { return x.customerId === id && x.status !== 'Paid' && r2_((Number(x.amount) || 0) - (Number(x.paidAmount) || 0)) > 0; });
    if (owed.length) {
      const t = r2_(owed.reduce(function (a, x) { return a + (Number(x.amount) || 0) - (Number(x.paidAmount) || 0); }, 0));
      throw UErr(c.name + ' still owes Rs ' + t.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' (' + owed.length + ' cheque/credit). Collect or clear it first, then delete.');
    }
    // special prices belong to this customer only: remove them (bottom row first so row numbers stay right)
    readAll_('CustomerPrices').filter(function (x) { return x.customerId === id; }).sort(function (a, b) { return b._row - a._row; })
      .forEach(function (x) { sh_('CustomerPrices').deleteRow(x._row); });
    sh_('Customers').deleteRow(c._row);
    return { id: id, name: c.name };
  } finally { lock.releaseLock(); }
}

/* ---------- purchases per customer ---------- */
function getCustomerSales_(p) {
  const from = str_(p.from, 10), to = str_(p.to, 10), out = {};
  readAll_('Sales').forEach(function (s) {
    if (!s.customerId || (from && s.date < from) || (to && s.date > to)) return;
    const o = out[s.customerId] = out[s.customerId] || { orders: 0, total: 0 };
    o.orders++; o.total += Number(s.total) || 0;
  });
  Object.keys(out).forEach(function (k) { out[k].total = r2_(out[k].total); });
  return out;
}

/* ---------- customer special prices ---------- */
function getCustomerPrices_(p) {
  const cid = str_(p.customerId, 40); // no customer = every special price (the POS keeps a copy for selling offline)
  return readAll_('CustomerPrices').filter(function (x) { return !cid || x.customerId === cid; }).map(pub_);
}
function saveCustomerPrice_(p) {
  const cid = str_(p.customerId, 40, true, 'Customer'), pr = findProduct_(p.productId), price = num_(p.price, 'Price');
  if (!readAll_('Customers').some(function (c) { return c.id === cid; })) throw UErr('Customer not found.');
  const old = readAll_('CustomerPrices').filter(function (x) { return x.customerId === cid && x.productId === pr.id; })[0];
  const o = { id: old ? old.id : uid_('X'), customerId: cid, productId: pr.id, productName: pr.name, price: price, updatedAt: now_() };
  if (old) setRow_('CustomerPrices', old._row, o); else appendRow_('CustomerPrices', o);
  return o;
}
function deleteCustomerPrice_(p) {
  const id = str_(p.id, 40, true, 'Price');
  const r = readAll_('CustomerPrices').filter(function (x) { return x.id === id; })[0];
  if (!r) throw UErr('Price not found.');
  sh_('CustomerPrices').deleteRow(r._row);
  return { id: id };
}
