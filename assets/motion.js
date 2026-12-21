/* =====================================================================
   Motion layer — makes the console feel smooth without changing pages.
   - Page enter: sections rise in with a short stagger.
   - Tabs: a sliding ink bar follows the selected tab (survives re-renders).
   - Segmented controls: a sliding thumb follows the pressed option.
   - KPI numbers count up once per page visit.
   Everything is skipped when the user prefers reduced motion.
   ===================================================================== */
(function () {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inkMemory = new Map(); // tabs id -> {x, w} so the ink slides across re-renders

  /* ---------- sliding tab ink ---------- */
  function placeInk(tabs, animate = true) {
    const sel = tabs.querySelector('[role="tab"][aria-selected="true"]');
    let ink = tabs.querySelector(':scope > .tabs__ink');
    if (!sel) { ink && (ink.style.opacity = 0); return; }
    if (!ink) {
      ink = document.createElement('span'); ink.className = 'tabs__ink'; ink.setAttribute('aria-hidden', 'true');
      tabs.append(ink); tabs.classList.add('has-ink');
      const prev = inkMemory.get(tabs.dataset.tabs || tabs.id);
      if (prev && !reduced()) { ink.style.transition = 'none'; ink.style.transform = `translateX(${prev.x}px)`; ink.style.width = prev.w + 'px'; ink.getBoundingClientRect(); ink.style.transition = ''; }
      else animate = false;
    }
    const x = sel.offsetLeft, w = sel.offsetWidth;
    if (!animate) ink.style.transition = 'none';
    ink.style.opacity = 1; ink.style.transform = `translateX(${x}px)`; ink.style.width = w + 'px';
    if (!animate) { ink.getBoundingClientRect(); ink.style.transition = ''; }
    inkMemory.set(tabs.dataset.tabs || tabs.id, { x, w });
  }

  /* ---------- sliding segmented thumb ---------- */
  function placeThumb(seg, animate = true) {
    const on = seg.querySelector('button[aria-pressed="true"]');
    let th = seg.querySelector(':scope > .seg__thumb');
    if (!on) { th && (th.style.opacity = 0); return; }
    if (!th) { th = document.createElement('span'); th.className = 'seg__thumb'; th.setAttribute('aria-hidden', 'true'); seg.prepend(th); seg.classList.add('has-thumb'); animate = false; }
    if (!animate || reduced()) th.style.transition = 'none';
    th.style.opacity = 1; th.style.width = on.offsetWidth + 'px'; th.style.height = on.offsetHeight + 'px';
    th.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    if (!animate || reduced()) { th.getBoundingClientRect(); th.style.transition = ''; }
  }

  function enhance(root) {
    root.querySelectorAll('.tabs').forEach((t) => placeInk(t, true));
    root.querySelectorAll('.segmented').forEach((s) => placeThumb(s, false));
  }

  /* ---------- count-up for KPI values ---------- */
  function countUp(root) {
    if (reduced()) return;
    root.querySelectorAll('.kpi__value').forEach((el) => {
      const node = [...el.childNodes].find((n) => n.nodeType === 3 && /\d/.test(n.nodeValue));
      if (!node) return;
      const m = node.nodeValue.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s);
      if (!m || /^\.\d/.test(m[3]) || /\d\.\d+\./.test(node.nodeValue)) return; // skip versions like 1.7.0
      const [, pre, num, post] = m;
      const target = parseFloat(num.replace(/,/g, ''));
      const decimals = (num.split('.')[1] || '').length;
      const comma = num.includes(',');
      const fmt = (v) => { const s = v.toFixed(decimals); return comma ? Number(s).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : s; };
      const t0 = performance.now(), dur = 900;
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        node.nodeValue = pre + fmt(target * e) + post;
        if (p < 1 && node.isConnected) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- page enter ---------- */
  function enter(main) {
    enhance(main);
    if (reduced()) return;
    main.classList.remove('is-entering'); void main.offsetWidth; main.classList.add('is-entering');
    clearTimeout(enter._t); enter._t = setTimeout(() => main.classList.remove('is-entering'), 1100);
    countUp(main);
  }

  /* ---------- keep indicators in sync with whatever pages do ---------- */
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      const el = m.target;
      if (m.type === 'attributes') {
        if (m.attributeName === 'aria-selected' && el.closest) { const t = el.closest('.tabs'); if (t && el.getAttribute('aria-selected') === 'true') placeInk(t, true); }
        if (m.attributeName === 'aria-pressed' && el.closest) { const s = el.closest('.segmented'); if (s && el.getAttribute('aria-pressed') === 'true') placeThumb(s, true); }
      } else if (m.type === 'childList') {
        m.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          if (n.matches?.('.tabs')) placeInk(n, false); if (n.matches?.('.segmented')) placeThumb(n, false);
          n.querySelectorAll?.('.tabs').forEach((t) => placeInk(t, false));
          n.querySelectorAll?.('.segmented').forEach((s) => placeThumb(s, false));
        });
      }
    }
  });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-pressed'] }));
  addEventListener('scroll', () => { const tb = document.querySelector('.topbar'); if (tb) tb.classList.toggle('is-scrolled', scrollY > 4); }, { passive: true });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => enhance(document), 120); });
  document.fonts?.ready.then(() => enhance(document));

  window.KDNG = window.KDNG || {};
  KDNG.motion = { enter, enhance };
})();
