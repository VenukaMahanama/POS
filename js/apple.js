/* POS · apple.js — Apple-style feel (sheets, large titles, segmented controls, switches, swipe to delete, island toasts).
   Loaded after core.js and ui.js. Everything here is presentation only: same buttons, same actions. */
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => matchMedia('(max-width: 899px)').matches;
  // Where the last press happened, so a window can grow out of the button that opened it.
  let lastPress = null;
  addEventListener('pointerdown', e => { lastPress = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);

  /* ---------- 1. Sheets: windows grow from the button you pressed; on a phone they slide up and can be pulled down to close ---------- */
  const SPRING = 'cubic-bezier(.2,.9,.25,1)'; // close to a critically damped spring, response ≈ .35 s
  window.modal = function (h) {
    closeModal();
    const m = document.createElement('div'); m.className = 'modal ap-sheet'; m.id = 'modal';
    m.innerHTML = '<div class="mbox" role="dialog" aria-modal="true"><div class="grab" aria-hidden="true"></div>' + h + '</div>';
    m.addEventListener('click', e => { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
    const box = m.firstChild;
    if (!phone() && lastPress && Date.now() - lastPress.t < 1500) {
      const r = box.getBoundingClientRect();
      box.style.transformOrigin = (lastPress.x - r.left) + 'px ' + (lastPress.y - r.top) + 'px';
    }
    if (!reduce()) { m.classList.add('enter'); requestAnimationFrame(() => requestAnimationFrame(() => m.classList.remove('enter'))); }
    if (phone()) dragToClose(m, box);
  };
  window.closeModal = function () {
    const m = document.getElementById('modal'); if (!m) return;
    m.id = ''; m.classList.add('leave'); m.style.pointerEvents = 'none';
    setTimeout(() => m.remove(), reduce() ? 0 : 230);
  };
  function dragToClose(m, box) {
    let y0 = 0, dy = 0, hist = [], drag = false, id = null;
    box.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      const onGrab = e.target.closest('.grab') || (box.scrollTop <= 0 && !e.target.closest('input,select,textarea,button,a,label'));
      if (!onGrab) return;
      drag = true; id = e.pointerId; y0 = e.clientY; dy = 0; hist = [{ y: e.clientY, t: e.timeStamp }];
    });
    box.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== id) return;
      const d = e.clientY - y0;
      if (Math.abs(d) > 8 && !box.hasPointerCapture(id)) box.setPointerCapture(id);
      // pulled up past the top: resist like rubber
      dy = d >= 0 ? d : -(Math.abs(d) * 60) / (60 + Math.abs(d));
      box.style.transition = 'none'; box.style.transform = 'translateY(' + dy + 'px)';
      m.style.setProperty('--dim', Math.max(0, 1 - Math.max(0, dy) / box.offsetHeight));
      hist.push({ y: e.clientY, t: e.timeStamp }); if (hist.length > 5) hist.shift();
    });
    const end = e => {
      if (!drag || e.pointerId !== id) return; drag = false;
      const a = hist[0], b = hist[hist.length - 1], v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) * 1000 : 0; // px/s
      const projected = dy + (v / 1000) * 0.998 / (1 - 0.998);                                        // where the flick is going
      box.style.transition = 'transform .32s ' + SPRING;
      if (projected > box.offsetHeight * 0.45) { box.style.transform = 'translateY(110%)'; closeModal(); }
      else { box.style.transform = ''; m.style.removeProperty('--dim'); }
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  }

  /* ---------- 2. Island toasts: one dark pill that drops from the top, with an icon ---------- */
  window.toast = function (msg, k = '') {
    const c = document.getElementById('toast'); if (!c) return;
    const e = document.createElement('div'); e.className = 't island ' + k; e.setAttribute('role', k === 'err' ? 'alert' : 'status');
    e.innerHTML = '<span class="tic">' + ico(k === 'err' ? 'alert' : k === 'ok' ? 'check' : 'bell') + '</span><span></span>';
    e.lastChild.textContent = msg; c.appendChild(e);
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 260); }, k === 'err' ? 4500 : 3000);
  };

  /* ---------- 3. Large titles: big page title at the top that shrinks into the bar as you scroll ---------- */
  function title() { const y = scrollY, k = Math.max(0, Math.min(1, y / 70)); document.documentElement.style.setProperty('--tk', k.toFixed(3)); }
  addEventListener('scroll', () => requestAnimationFrame(title), { passive: true }); title();

  /* ---------- 4. Segmented controls: the selected tab's pill slides to the new tab ---------- */
  const segMem = {};
  function segs(root) {
    (root.querySelectorAll ? root : document).querySelectorAll('.stabs,.segc').forEach(g => {
      const key = (S.view || '') + '|' + [...document.querySelectorAll('.stabs,.segc')].indexOf(g);
      let th = g.querySelector(':scope > .segth');
      if (!th) { th = document.createElement('span'); th.className = 'segth'; g.prepend(th); g.classList.add('seg'); }
      const place = (anim) => {
        const on = g.querySelector('.chip.on,.btn:not(.alt)'); if (!on) { th.style.opacity = 0; return; }
        const r = { x: on.offsetLeft, w: on.offsetWidth, y: on.offsetTop, h: on.offsetHeight };
        const prev = segMem[key];
        th.style.transition = 'none';
        if (anim && prev && !reduce() && (prev.x !== r.x || prev.w !== r.w)) {
          th.style.transform = 'translate(' + prev.x + 'px,' + r.y + 'px)'; th.style.width = prev.w + 'px'; th.style.height = r.h + 'px';
          th.getBoundingClientRect();
          th.style.transition = 'transform .34s ' + SPRING + ',width .34s ' + SPRING;
        }
        th.style.opacity = 1; th.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)'; th.style.width = r.w + 'px'; th.style.height = r.h + 'px';
        segMem[key] = r;
      };
      place(true);
      if (!g._segObs) { g._segObs = new MutationObserver(() => place(true)); g._segObs.observe(g, { attributes: true, subtree: true, attributeFilter: ['class'] }); }
    });
  }

  /* ---------- 5. Swipe a cart line left to remove it (phone / touch) ---------- */
  function swipeRows(root) {
    (root.querySelectorAll ? root : document).querySelectorAll('.ci:not(.hd):not([data-sw])').forEach(row => {
      const x = row.querySelector('.cx'); if (!x) return; row.dataset.sw = 1;
      let x0 = 0, y0 = 0, dx = 0, on = false, dir = '', id = null;
      row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || e.target.closest('input,button')) return; on = true; dir = ''; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; });
      row.addEventListener('pointermove', e => {
        if (!on || e.pointerId !== id) return;
        const mx = e.clientX - x0, my = e.clientY - y0;
        if (!dir) { if (Math.hypot(mx, my) < 10) return; dir = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (dir === 'x') row.setPointerCapture(id); }
        if (dir !== 'x') return;
        dx = mx < 0 ? mx : -(mx * 40) / (40 + mx); // only left; a little rubber to the right
        row.style.transition = 'none'; row.style.transform = 'translateX(' + dx + 'px)';
        row.style.setProperty('--swd', Math.min(1, -dx / 90));
      });
      const end = e => {
        if (!on || e.pointerId !== id) return; on = false; if (dir !== 'x') return;
        row.style.transition = 'transform .3s ' + SPRING;
        if (dx < -row.offsetWidth * 0.35) { row.style.transform = 'translateX(-110%)'; row.classList.add('gone'); setTimeout(() => x.click(), 200); }
        else { row.style.transform = ''; row.style.removeProperty('--swd'); }
      };
      row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
    });
  }

  let q = 0;
  new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; segs(document); swipeRows(document); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('resize', () => segs(document));
})();
