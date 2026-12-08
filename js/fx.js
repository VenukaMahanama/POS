/* POS · fx.js — small motion touches that make the POS feel alive, without slowing anyone down.
   1. Spotlight: the borders of cards and product tiles near the mouse light up (Kelani blue; green in dark mode).
   2. Tilt: the dashboard number cards lean slightly toward the mouse.
   3. Magnetic: the big "Complete sale" button pulls a few pixels toward the mouse and springs back.
   4. Reveal: when you open a page, its cards fade in one after another (once, not on background refreshes).
   5. Top bar: shrinks and turns to frosted glass when you scroll.
   6. Back to top: a round button appears on long pages.
   Mouse effects only run on computers with a mouse (not touch screens). Nothing moves if the device asks for
   reduced motion. All styles are in style.css ("motion" section). */
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
  const SPOT = '.card, .kpi, .prod', R = document.documentElement;
  let mx = -9999, my = -9999, frame = 0;

  // 1 + 2 + 3: follow the mouse, at most once per screen refresh
  function paint() {
    frame = 0;
    if (calm.matches || !fine.matches) return;
    document.querySelectorAll(SPOT).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -300 || r.top > innerHeight + 300) return; // off screen
      el.style.setProperty('--mx', (mx - r.left) + 'px'); el.style.setProperty('--my', (my - r.top) + 'px');
    });
    document.querySelectorAll('.kpi').forEach(el => {
      const r = el.getBoundingClientRect(), inside = mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom;
      el.style.transform = inside ? 'perspective(700px) rotateX(' + (((my - r.top) / r.height - .5) * -6).toFixed(2) + 'deg) rotateY(' + (((mx - r.left) / r.width - .5) * 6).toFixed(2) + 'deg) translateY(-2px)' : '';
    });
    document.querySelectorAll('.btn.go:not(:disabled)').forEach(el => {
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = mx - cx, dy = my - cy;
      const near = Math.abs(dx) < r.width / 2 + 40 && Math.abs(dy) < r.height / 2 + 40;
      el.style.transform = near ? 'translate(' + (dx * .06).toFixed(1) + 'px,' + (dy * .18).toFixed(1) + 'px)' : '';
    });
  }
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; R.classList.add('fx-mouse'); if (!frame) frame = requestAnimationFrame(paint); }, { passive: true });
  document.addEventListener('pointerleave', () => { R.classList.remove('fx-mouse'); mx = my = -9999; if (!frame) frame = requestAnimationFrame(paint); });

  // 4: reveal the cards of a page you just opened (not when the same page refreshes in the background)
  let opened = 0;
  const baseGo = window.go;
  if (typeof baseGo === 'function') window.go = function () { opened = Date.now(); return baseGo.apply(this, arguments); };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('fx-in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
  function reveal() {
    if (calm.matches || Date.now() - opened > 1500) return;
    let i = 0;
    document.querySelectorAll('#app .card:not(.fx-rv), #app .kpi:not(.fx-rv)').forEach(el => {
      el.classList.add('fx-rv'); el.style.setProperty('--d', Math.min(i++, 8) * 45 + 'ms'); seen.observe(el);
    });
  }
  const app = document.getElementById('app');
  if (app) new MutationObserver(() => reveal()).observe(app, { childList: true });

  // 5 + 6: frosted, smaller top bar and the back-to-top button once you scroll down
  const up = document.createElement('button');
  up.className = 'totop'; up.type = 'button'; up.setAttribute('aria-label', 'Back to top'); up.title = 'Back to top';
  up.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  up.onclick = () => scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  document.body.appendChild(up);
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { ticking = false; const y = scrollY; R.classList.toggle('fx-scrolled', y > 8); up.classList.toggle('show', y > 380); });
  }, { passive: true });
})();
