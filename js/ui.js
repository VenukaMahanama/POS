/* POS · ui.js — one look everywhere.
   1. ICONS: simple line icons (same style as the menu). Emojis written anywhere in the POS are swapped for these
      icons on screen (swapEmoji). In drop-down lists, which can't show icons, the emoji is just left out.
   2. askOk(): our own "Are you sure?" window instead of the browser's plain OK / Cancel box.
   3. skel(): grey placeholder shapes while a page loads, instead of the word "Loading…". */
const ICONS = {
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3', print: 'M6 9V3h12v6M6 18H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-2M8 14h8v7H8z',
  cash: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01', card: 'M3 6h18v12H3zM3 10h18M7 15h4', bank: 'M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10 12 3l10 7z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 1 2-2h13v2', box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  inbox: 'M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6H3v-6z', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  check: 'M5 12l5 5L20 7', alert: 'M12 4 2 20h20zM12 10v4M12 17v.5', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  clipboard: 'M9 4h6l1 2h3v15H5V6h3zM9 12h6M9 16h4', refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5', undo: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  bag: 'M3 9h18l-1.5 11h-15zM8 9V7a4 4 0 0 1 8 0v2', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  money: 'M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6', calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', pencil: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  calc: 'M5 3h14v18H5zM8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  cart: 'M3 4h2l2.5 11h10L20 8H6.5M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', wallet: 'M3 7h16a2 2 0 0 1 2 2v9H3zM3 7V5h13v2M16 13h.01',
  home: 'M3 12l9-8 9 8M5 10v10h14V10', note: 'M5 3h10l4 4v14H5zM9 12h6M9 16h4', folder: 'M3 6h6l2 2h10v11H3z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 .5-2-1.5-.5-2h-5L9 6 7 7.5 5 7l-2 4 2 1-2 1 2 4 2-.5 2 1.5.5 2h5l.5-2 2-1.5 2 .5 2-4z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18', logout: 'M15 4h4v16h-4M10 17l5-5-5-5M15 12H3',
  up: 'M12 19V5M5 12l7-7 7 7', briefcase: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', swap: 'M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4',
  rewind: 'M11 19 2 12l9-7zM22 19l-9-7 9-7z', plus: 'M12 5v14M5 12h14', sun: 'M12 3v2M12 19v2M5 5l1.4 1.4M17.6 17.6 19 19M3 12h2M19 12h2M5 19l1.4-1.4M17.6 6.4 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  offline: 'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.4-1.8M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 12 5M12 20h.01',
  key: 'M15 7a4 4 0 1 1-3.5 6L5 19.5 3.5 18l1.5-1.5L3.5 15 5 13.5l1.5 1.5 3-3A4 4 0 0 1 15 7zM16 9h.01', x: 'M6 6l12 12M18 6 6 18', tag: 'M3 12V4h8l9 9-8 8zM7.5 7.5h.01'
};
function ico(n, cls) { return ICONS[n] ? '<svg class="' + (cls || 'ui-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>' : ''; }
// which icon each emoji becomes (emojis not listed are simply left out)
const EMOJI_IC = {
  '🧾': 'receipt', '🖨': 'print', '💵': 'cash', '💳': 'card', '🏦': 'bank', '📒': 'book', '📦': 'box', '📥': 'inbox', '👤': 'user', '👥': 'users', '🚫': 'ban',
  '⏳': 'clock', '✅': 'check', '⚠': 'alert', '🚨': 'alert', '🔔': 'bell', '📋': 'clipboard', '↻': 'refresh', '↩': 'undo', '🛍': 'bag', '📈': 'trend', '📊': 'chart',
  '💲': 'money', '💰': 'money', '👛': 'wallet', '📅': 'calendar', '✎': 'pencil', '🚚': 'truck', '⚡': 'bolt', '🧮': 'calc', '🗑': 'trash', '🛒': 'cart', '🏠': 'home',
  '📝': 'note', '🗂': 'folder', '⚙': 'gear', '🌐': 'globe', '⎋': 'logout', '⬆': 'up', '💼': 'briefcase', '🔒': 'lock', '↔': 'swap', '⏪': 'rewind', '➕': 'plus',
  '☀': 'sun', '📴': 'offline', '🔑': 'key', '✕': 'x'
};
const EMOJI_RE = /([\u{1F300}-\u{1FAFF}☀-➿⬀-⯿⏩-⏺⌀-⏿↩↻↔])️?\s?/gu;
const SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, svg: 1, SVG: 1, INPUT: 1 };
function swapEmoji(root) {
  if (!root || root.nodeType === 1 && SKIP_TAGS[root.tagName]) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) { EMOJI_RE.lastIndex = 0; if (EMOJI_RE.test(n.nodeValue)) hits.push(n); }
  if (root.nodeType === 3) { EMOJI_RE.lastIndex = 0; if (EMOJI_RE.test(root.nodeValue)) hits.push(root); }
  hits.forEach(n => {
    const p = n.parentNode; if (!p || SKIP_TAGS[p.tagName] || p.closest && p.closest('svg,textarea,.rc,.inv')) return;
    if (p.tagName === 'OPTION' || p.tagName === 'TITLE') { n.nodeValue = n.nodeValue.replace(EMOJI_RE, ''); return; }
    const html = esc(n.nodeValue).replace(EMOJI_RE, (m, e) => { const k = EMOJI_IC[e]; return k ? ico(k) + (/\s$/.test(m) ? ' ' : '') : ''; });
    const t = document.createElement('template'); t.innerHTML = html; p.replaceChild(t.content, n);
  });
}
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(swapEmoji))).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('DOMContentLoaded', () => swapEmoji(document.body));

// "Are you sure?" — returns a Promise<boolean>.  opts: {ok:'Delete', danger:true}
function askOk(msg, opts) {
  opts = opts || {};
  const danger = opts.danger != null ? opts.danger : /^(Delete|Remove|Cancel|Discard|Undo)/i.test(msg);
  const okTxt = opts.ok || (danger ? (msg.match(/^(Delete|Remove|Cancel|Discard|Undo)/i) || ['Yes'])[0].replace(/^./, c => c.toUpperCase()) : 'Yes, continue');
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'askov'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<div class="askbox"><div class="askic ' + (danger ? 'bad' : '') + '">' + ico(danger ? 'alert' : 'check') + '</div><p class="askmsg"></p>' +
      '<div class="askbtns"><button type="button" class="btn alt" data-v="0">' + esc(opts.no || (okTxt === 'Cancel' ? 'Keep it' : 'Cancel')) + '</button><button type="button" class="btn ' + (danger ? 'red' : '') + '" data-v="1">' + esc(okTxt) + '</button></div></div>';
    o.querySelector('.askmsg').textContent = msg;
    const done = v => { document.removeEventListener('keydown', key, true); o.classList.add('out'); setTimeout(() => o.remove(), 160); res(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); done(false); } if (e.key === 'Enter') { e.preventDefault(); done(true); } };
    o.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) done(b.dataset.v === '1'); else if (e.target === o) done(false); });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(o); setTimeout(() => o.querySelector('[data-v="1"]').focus(), 30);
  });
}
// grey placeholder shapes while something loads. kind: 'cards' | 'rows' | 'line'
function skel(kind, n) {
  n = n || (kind === 'rows' ? 6 : 4);
  if (kind === 'line') return '<span class="sk sk-line" style="width:180px" aria-label="Loading"></span>';
  if (kind === 'rows') return '<div class="sk-rows" aria-label="Loading">' + Array.from({ length: n }, (_, i) => '<div class="sk-row"><span class="sk" style="width:' + (34 + (i * 13) % 30) + '%"></span><span class="sk" style="width:14%"></span><span class="sk" style="width:12%"></span></div>').join('') + '</div>';
  return '<div class="sk-cards" aria-label="Loading">' + Array.from({ length: n }, () => '<div class="sk-card"><span class="sk" style="width:45%"></span><span class="sk sk-big" style="width:70%"></span></div>').join('') + '</div>';
}

/* ---- cleaner lists ----
   • row buttons "Edit" / "Delete" / "Remove" become small icon buttons (same click, tooltip says what)
   • empty lists get an icon
   • on a computer, a table's header row stays at the top while you scroll a long list */
const ROWBTN = { Edit: 'pencil', Delete: 'trash', Remove: 'trash' };
function tidyLists(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('td button.btn:not(.ibtn)').forEach(b => {
    const t = b.textContent.trim(), ic = ROWBTN[t]; if (!ic) return;
    b.classList.add('ibtn'); if (ic === 'trash') b.classList.add('red');
    b.title = t; b.setAttribute('aria-label', t); b.innerHTML = ico(ic);
  });
  root.querySelectorAll('.empty:not([data-ic])').forEach(e => { if (e.closest('#login')) return; e.dataset.ic = 1; e.insertAdjacentHTML('afterbegin', '<span class="emptyic">' + ico('inbox') + '</span>'); });
}
function stickHeads() {
  const wide = matchMedia('(min-width:900px)').matches;
  document.querySelectorAll('#app .tw').forEach(w => { const t = w.querySelector('table'); if (!t) return; w.classList.toggle('stick', wide && !w.closest('.cartpane,.modal') && t.offsetWidth <= w.clientWidth + 40); });
}
let tidyQ = 0;
new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && tidyLists(n))); if (!tidyQ) tidyQ = requestAnimationFrame(() => { tidyQ = 0; stickHeads(); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
addEventListener('resize', () => stickHeads());
function topH() { const t = document.querySelector('.top'); if (t) document.documentElement.style.setProperty('--toph', Math.round(t.getBoundingClientRect().bottom) + 'px'); }
addEventListener('scroll', () => requestAnimationFrame(topH), { passive: true });
document.addEventListener('DOMContentLoaded', () => { tidyLists(document.body); topH(); });

/* ---- phone bottom bar: Home · POS · Products · Cheques · More ---- */
const BNAV = [['dashboard', 'Home'], ['pos', 'POS'], ['products', 'Products'], ['payments', 'Cheques']];
function bnavRender() {
  let b = document.getElementById('bnav');
  if (!b) { b = document.createElement('nav'); b.id = 'bnav'; b.className = 'bnav'; b.setAttribute('aria-label', 'Quick menu'); document.body.appendChild(b); }
  const ok = v => isAdmin() || CASH_NAV.indexOf(v) > -1;
  b.innerHTML = BNAV.filter(n => ok(n[0])).map(n => '<button data-v="' + n[0] + '" onclick="bsheetClose();go(\'' + n[0] + '\')"><span class="bi">' + navIc(n[0]) + '<span class="nb" data-nb="' + n[0] + '" style="display:none"></span></span><span>' + n[1] + '</span></button>').join('') +
    '<button data-v="more" onclick="bsheetTog()"><span class="bi">' + ico('folder') + '<span class="nb dot" id="bmore" style="display:none"></span></span><span>More</span></button>';
  bnavSync(); bnavBadges();
}
function bnavSync() { const b = document.getElementById('bnav'); if (!b) return; const pv = (typeof PARENT !== 'undefined' && PARENT[S.view]) || S.view, inBar = BNAV.some(n => n[0] === pv);
  b.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === pv || (x.dataset.v === 'more' && !inBar))); }
function bnavBadges() { const m = document.getElementById('bmore'); if (!m) return;
  const any = [...document.querySelectorAll('.side nav .nb')].some(e => e.style.display !== 'none' && !BNAV.some(n => 'nb-' + n[0] === e.id));
  m.style.display = any ? '' : 'none'; }
function bsheetClose() { const s = document.getElementById('bsheet'); if (s) { s.classList.add('out'); setTimeout(() => s.remove(), 180); } }
function bsheetTog() {
  if (document.getElementById('bsheet')) return bsheetClose();
  const s = document.createElement('div'); s.id = 'bsheet'; s.className = 'bsheet';
  const L = NAV.filter(n => (isAdmin() || CASH_NAV.indexOf(n[0]) > -1) && !BNAV.some(b => b[0] === n[0]));
  s.innerHTML = '<div class="bsbox"><div class="bsgrab"></div><div class="bsgrid">' + L.map(n => { const e = document.getElementById('nb-' + n[0]), c = e && e.style.display !== 'none' ? e.textContent : '';
    return '<button onclick="bsheetClose();go(\'' + n[0] + '\')"><span class="bi">' + (navIc(n[0]) || '') + (c ? '<span class="nb">' + esc(c) + '</span>' : '') + '</span><span>' + esc(n[1]) + '</span></button>'; }).join('') + '</div></div>';
  s.addEventListener('click', e => { if (e.target === s) bsheetClose(); });
  document.body.appendChild(s);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') bsheetClose(); });
