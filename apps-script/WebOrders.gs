// POS · WebOrders.gs — the public customer site: product list (no login) and orders sent from the site.
/* The customer site (venukamahanama.github.io) calls two OPEN actions — no login, anyone on the internet:
     getPublicCatalog  → business details, categories, active products with price and in-stock / low / out (never cost or exact stock)
     publicOrder       → saves a customer's order in the WebOrders sheet (status New). Prices are always taken from Products here,
                         never from what the browser sends. Limited: honeypot field, 3 orders per phone per hour, 40 per hour in all.
   Staff see them in the POS "Web orders" page (getWebOrders; Admin can change the status with setWebOrderStatus). */
const WEB_ORDER_STATUS = ['New', 'Contacted', 'Billed', 'Cancelled'];
function getPublicCatalog_() {
  const s = getSettings_(), cats = readAll_('Categories').filter(isAct_);
  const prods = readAll_('Products').filter(function (x) { return isAct_(x) && Number(x.price) > 0; }).map(function (x) {
    const st = Number(x.stock) || 0;
    return { id: x.id, sku: String(x.sku || ''), name: String(x.name || ''), categoryId: x.categoryId, category: String(x.categoryName || ''),
      price: r2_(x.price), stock: st <= 0 ? 'out' : (st < Number(x.lowStockLimit) ? 'low' : 'in'), imageUrl: safeUrl_(x.imageUrl) };
  }).sort(function (a, b) { return a.category.localeCompare(b.category) || a.name.localeCompare(b.name); });
  return {
    business: { name: s.businessName || '', category: s.businessCategory || '', address: s.address || '', city: s.city || '', country: s.country || '',
      phone: s.phone || '', whatsapp: s.whatsapp || '', email: s.email || '', logo: s.logo || '', currencySymbol: s.currencySymbol || 'Rs' },
    categories: cats.map(function (c) { return { id: c.id, name: String(c.name || ''), description: String(c.description || '') }; }),
    products: prods, at: now_()
  };
}
function webPhone_(v) {
  const d = String(v == null ? '' : v).replace(/[^\d+]/g, '');
  const n = d.replace(/^\+?94/, '0');
  if (!/^0\d{9}$/.test(n)) throw UErr('Please enter a valid phone number, e.g. 0712345678.');
  return n;
}
function publicOrder_(p) {
  if (String(p.website || '').trim()) return { orderNo: 'WO-0000' }; // honeypot: bots fill every field; quietly ignore
  const name = str_(p.name, 80, true, 'Your name'), phone = webPhone_(p.phone);
  if (name.length < 2) throw UErr('Please enter your name.');
  const cache = CacheService.getScriptCache(), hour = Utilities.formatDate(new Date(), tz_(), 'yyyyMMddHH');
  const kP = 'wo_p_' + phone + '_' + hour, kA = 'wo_all_' + hour;
  const nP = Number(cache.get(kP) || 0), nA = Number(cache.get(kA) || 0);
  if (nP >= 3) throw UErr('You have sent several orders in the last hour. Please call or WhatsApp us.');
  if (nA >= 40) throw UErr('We are receiving many orders right now. Please call or WhatsApp us.');
  if (!Array.isArray(p.items) || !p.items.length) throw UErr('Your basket is empty.');
  if (p.items.length > 60) throw UErr('Too many different items in one order (60 at most). Please send two orders.');
  const byId = {}; readAll_('Products').forEach(function (x) { if (isAct_(x)) byId[x.id] = x; });
  let total = 0;
  const seen = {}, items = p.items.map(function (i) {
    const id = str_(i && i.id, 40, true, 'Product'), x = byId[id];
    if (!x || !(Number(x.price) > 0)) throw UErr('One of the items is no longer available. Please refresh the page.');
    if (seen[id]) throw UErr('The same item is in the basket twice. Please refresh the page.');
    seen[id] = 1;
    const q = num_(i.qty, 'Quantity', 1, 10000);
    if (q !== Math.floor(q)) throw UErr('Quantities must be whole numbers.');
    const price = r2_(x.price), line = r2_(price * q); total += line;
    return { productId: id, sku: String(x.sku || ''), productName: String(x.name || ''), qty: q, price: price, lineTotal: line };
  });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw UErr('The system is busy. Please try again.');
  try {
    const ts = now_(), o = {
      id: uid_('W'), orderNo: 'WO-' + ('0000' + (readAll_('WebOrders').length + 1)).slice(-4), createdAt: ts,
      name: name, shop: str_(p.shop, 100), phone: phone, address: str_(p.address, 200), note: str_(p.note, 400),
      itemsJson: JSON.stringify(items), total: r2_(total), status: 'New', handledBy: '', updatedAt: ts
    };
    appendRow_('WebOrders', o);
    cache.put(kP, String(nP + 1), 3700); cache.put(kA, String(nA + 1), 3700);
    return { orderNo: o.orderNo, total: o.total, items: items.length };
  } finally { lock.releaseLock(); }
}
function getWebOrders_() {
  return readAll_('WebOrders').map(function (o) {
    const c = pub_(o); try { c.items = JSON.parse(o.itemsJson || '[]'); } catch (e) { c.items = []; }
    delete c.itemsJson; return c;
  }).reverse();
}
function setWebOrderStatus_(p) {
  const id = str_(p.id, 40, true, 'Order'), st = str_(p.status, 20, true, 'Status');
  if (WEB_ORDER_STATUS.indexOf(st) < 0) throw UErr('Invalid status.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw UErr('The system is busy. Please try again.');
  try {
    const r = readAll_('WebOrders').filter(function (x) { return x.id === id; })[0];
    if (!r) throw UErr('Order not found.');
    setRow_('WebOrders', r._row, Object.assign({}, r, { status: st, handledBy: who_(), updatedAt: now_() }));
    return { id: id, status: st };
  } finally { lock.releaseLock(); }
}
