/* =====================================================================
   Custom select — progressively enhances every native <select>.
   The native element stays in the DOM (hidden) and remains the source of
   truth: page code can keep reading .value and listening for 'change'.
   Opt out with <select data-native>. Multi-selects are left alone.
   ===================================================================== */
(function () {
  const { icon, esc } = window.UI;
  const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const indexDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  let open = null; // { sel, trigger, pop, items, active }
  let uid = 0;

  const eligible = (s) => !s.multiple && !(s.size > 1) && !s.hasAttribute('data-native') && !s.dataset.enhanced;

  function labelOf(sel) {
    const o = sel.options[sel.selectedIndex];
    return o ? o.textContent : '';
  }
  function sync(sel) {
    const t = sel._cs; if (!t) return;
    t.querySelector('.cselect__value').textContent = labelOf(sel);
    t.disabled = sel.disabled;
  }

  function enhance(sel) {
    if (!eligible(sel)) return;
    sel.dataset.enhanced = '1';
    const id = sel.id || `cs-${++uid}`;
    const t = document.createElement('button');
    t.type = 'button';
    t.className = `${sel.className} cselect`;
    t.id = `${id}__btn`;
    if (sel.getAttribute('style')) t.setAttribute('style', sel.getAttribute('style'));
    t.setAttribute('aria-haspopup', 'listbox');
    t.setAttribute('aria-expanded', 'false');
    const aria = sel.getAttribute('aria-label');
    if (aria) t.setAttribute('aria-label', aria);
    t.innerHTML = `<span class="cselect__value"></span>${icon('chevron-down', 'cselect__chev')}`;
    sel.after(t);
    sel.classList.add('cselect-native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    sel._cs = t;
    // labels pointing at the select now point at the trigger
    if (sel.id) document.querySelectorAll(`label[for="${CSS.escape(sel.id)}"]`).forEach((l) => { l.htmlFor = t.id; t.setAttribute('aria-labelledby', (l.id ||= `${t.id}__lbl`)); });

    // keep the trigger label in sync with programmatic changes
    Object.defineProperty(sel, 'value', { configurable: true, get() { return valueDesc.get.call(sel); }, set(v) { valueDesc.set.call(sel, v); sync(sel); } });
    Object.defineProperty(sel, 'selectedIndex', { configurable: true, get() { return indexDesc.get.call(sel); }, set(v) { indexDesc.set.call(sel, v); sync(sel); } });
    sel.addEventListener('change', () => sync(sel));
    new MutationObserver(() => sync(sel)).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });

    t.addEventListener('click', () => (open && open.sel === sel ? close() : show(sel)));
    t.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(sel); }
    });
    sync(sel);
  }

  function show(sel) {
    close(true);
    const t = sel._cs; if (t.disabled) return;
    const pop = document.createElement('div');
    pop.className = 'cselect-pop';
    pop.setAttribute('role', 'listbox');
    pop.id = `${t.id}__list`;
    pop.tabIndex = -1;
    const items = [];
    let html = '';
    [...sel.children].forEach((node) => {
      const opts = node.tagName === 'OPTGROUP' ? [...node.children] : [node];
      if (node.tagName === 'OPTGROUP') html += `<div class="cselect-pop__group">${esc(node.label)}</div>`;
      opts.forEach((o) => {
        const i = items.length; items.push(o);
        const on = o.selected;
        html += `<div class="cselect-pop__opt" role="option" id="${pop.id}-${i}" data-i="${i}" aria-selected="${on}" ${o.disabled ? 'aria-disabled="true"' : ''}><span>${esc(o.textContent)}</span>${on ? icon('check', 'cselect-pop__check') : ''}</div>`;
      });
    });
    pop.innerHTML = html;
    document.body.append(pop);
    position(t, pop);
    t.setAttribute('aria-expanded', 'true');
    t.setAttribute('aria-controls', pop.id);
    t.classList.add('is-open');
    open = { sel, trigger: t, pop, items, active: Math.max(0, sel.selectedIndex) };
    highlight(open.active, true);
    pop.focus({ preventScroll: true });

    pop.addEventListener('mousemove', (e) => { const o = e.target.closest('[data-i]'); if (o && !o.hasAttribute('aria-disabled')) highlight(+o.dataset.i); });
    pop.addEventListener('click', (e) => { const o = e.target.closest('[data-i]'); if (o && !o.hasAttribute('aria-disabled')) choose(+o.dataset.i); });
    pop.addEventListener('keydown', onKey);
  }

  function position(t, pop) {
    const r = t.getBoundingClientRect();
    pop.style.minWidth = `${r.width}px`;
    const h = pop.offsetHeight, below = innerHeight - r.bottom - 8, up = below < Math.min(h, 240) && r.top > below;
    pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8))}px`;
    pop.style.top = up ? `${Math.max(8, r.top - h - 6)}px` : `${r.bottom + 6}px`;
    pop.classList.toggle('is-up', up);
    if (!up) pop.style.maxHeight = `${Math.max(160, Math.min(320, below - 6))}px`;
  }

  function highlight(i, center) {
    if (!open) return;
    open.active = i;
    open.pop.querySelectorAll('.is-active').forEach((x) => x.classList.remove('is-active'));
    const el = open.pop.querySelector(`[data-i="${i}"]`);
    if (el) {
      el.classList.add('is-active'); open.pop.setAttribute('aria-activedescendant', el.id);
      const p = open.pop; // scroll only inside the list, never the page
      if (center) p.scrollTop = el.offsetTop - p.clientHeight / 2 + el.offsetHeight / 2;
      else if (el.offsetTop < p.scrollTop) p.scrollTop = el.offsetTop - 6;
      else if (el.offsetTop + el.offsetHeight > p.scrollTop + p.clientHeight) p.scrollTop = el.offsetTop + el.offsetHeight - p.clientHeight + 6;
    }
  }

  function step(dir) {
    const n = open.items.length; let i = open.active;
    for (let k = 0; k < n; k++) { i = (i + dir + n) % n; if (!open.items[i].disabled) break; }
    highlight(i);
  }

  let typed = '', typedT;
  function onKey(e) {
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'Home') { e.preventDefault(); highlight(0); }
    else if (e.key === 'End') { e.preventDefault(); highlight(open.items.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(open.active); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') { close(); }
    else if (e.key.length === 1) {
      typed += e.key.toLowerCase(); clearTimeout(typedT); typedT = setTimeout(() => (typed = ''), 600);
      const i = open.items.findIndex((o) => !o.disabled && o.textContent.trim().toLowerCase().startsWith(typed));
      if (i >= 0) highlight(i);
    }
  }

  function choose(i) {
    const { sel, items } = open;
    const changed = sel.selectedIndex !== i;
    indexDesc.set.call(sel, i);
    sync(sel);
    close();
    if (changed) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
  }

  function close(instant) {
    if (!open) return;
    const { pop, trigger } = open;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.classList.remove('is-open');
    if (instant) pop.remove(); else { pop.classList.add('is-closing'); setTimeout(() => pop.remove(), 120); trigger.focus({ preventScroll: true }); }
    open = null;
  }

  document.addEventListener('mousedown', (e) => { if (open && !open.pop.contains(e.target) && !open.trigger.contains(e.target)) close(true); });
  addEventListener('resize', () => close(true));
  document.addEventListener('scroll', (e) => {
    if (!open || open.pop.contains(e.target)) return;
    const r = open.trigger.getBoundingClientRect(); // follow the trigger; close only if it leaves the screen
    if (r.bottom < 0 || r.top > innerHeight) close(true); else position(open.trigger, open.pop);
  }, true);
  addEventListener('hashchange', () => close(true));

  function scan(root) { (root.querySelectorAll ? root.querySelectorAll('select') : []).forEach(enhance); if (root.tagName === 'SELECT') enhance(root); }
  new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n)))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => scan(document));
})();
