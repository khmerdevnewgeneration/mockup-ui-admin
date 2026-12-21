/* =====================================================================
   UI kit — pure string builders + a few imperative overlays.
   Pages call these to stay visually consistent. See docs/BUILD_GUIDE.md.
   ===================================================================== */
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`)).join(' ');

  function icon(name, cls = '') {
    const p = (window.ICONS || {})[name] || window.ICONS.info;
    return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${p}</svg>`;
  }

  /* ---------- formatters ---------- */
  const fmt = {
    money(cents, cur = 'USD') {
      if (cur === 'KHR') return '៛' + Math.round(cents).toLocaleString('en-US');
      return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    moneyShort(cents) {
      const v = cents / 100;
      if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
      if (v >= 1e4) return '$' + (v / 1e3).toFixed(1) + 'k';
      return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    },
    num: (n) => Number(n).toLocaleString('en-US'),
    pct: (n, d = 1) => `${Number(n).toFixed(d)}%`,
    bytes(b) {
      const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
      while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
      return `${b.toFixed(b < 10 && i > 0 ? 1 : 0)} ${u[i]}`;
    },
    /** relative time from minutes-ago number or Date */
    ago(mins) {
      if (mins < 1) return 'just now';
      if (mins < 60) return `${Math.round(mins)} min ago`;
      if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
      return `${Math.round(mins / 1440)} d ago`;
    },
    date(iso) { const d = new Date(iso); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); },
    datetime(iso) { const d = new Date(iso); return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) + ' ICT'; },
  };

  /* ---------- primitives ---------- */
  const TONES = ['success', 'warning', 'danger', 'info', 'brand', 'violet', 'outline'];
  function badge(text, tone = '', { dot = false, square = false } = {}) {
    const t = TONES.includes(tone) ? `badge--${tone}` : '';
    return `<span class="badge ${t} ${square ? 'badge--square' : ''}">${dot ? `<span class="dot dot--${tone}"></span>` : ''}${esc(text)}</span>`;
  }
  /** Map a domain status string to a tone, so every page colours statuses the same way. */
  const STATUS_TONE = {
    active: 'success', healthy: 'success', operational: 'success', paid: 'success', succeeded: 'success', online: 'success', enabled: 'success', approved: 'success', resolved: 'success', ga: 'success', connected: 'success', passed: 'success',
    trial: 'info', trialing: 'info', scheduled: 'info', 'in progress': 'info', open: 'info', running: 'info', pending: 'warning', beta: 'violet', canary: 'violet', invited: 'info',
    past_due: 'warning', 'past due': 'warning', degraded: 'warning', overdue: 'warning', warning: 'warning', waiting: 'warning', 'awaiting approval': 'warning', stale: 'warning', draft: 'outline', planned: 'outline', paused: 'outline',
    suspended: 'danger', failed: 'danger', down: 'danger', revoked: 'danger', cancelled: 'outline', critical: 'danger', offline: 'danger', rejected: 'danger', disabled: 'outline', locked: 'danger', expired: 'danger', urgent: 'danger', high: 'warning', normal: 'outline', low: 'outline',
  };
  function status(text) {
    const tone = STATUS_TONE[String(text).toLowerCase()] || '';
    const label = String(text).replace(/_/g, ' ');
    return badge(label.charAt(0).toUpperCase() + label.slice(1), tone, { dot: tone && tone !== 'outline' });
  }
  const initials = (name) => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const AVATAR_TONES = [['var(--brand-soft)', 'var(--brand-text)'], ['var(--info-soft)', 'var(--info)'], ['var(--violet-soft)', 'var(--violet)'], ['var(--warning-soft)', 'var(--warning)']];
  function avatar(name, size = '', square = false) {
    const h = [...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length;
    const [bg, fg] = AVATAR_TONES[h];
    return `<span class="avatar ${size ? 'avatar--' + size : ''} ${square ? 'avatar--square' : ''}" style="background:${bg};color:${fg}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  function btn(label, { variant = 'secondary', size = '', icon: ic = '', iconRight = '', attrs: a = {}, iconOnly = false } = {}) {
    const cls = `btn btn--${variant} ${size ? 'btn--' + size : ''} ${iconOnly ? 'btn--icon' : ''}`;
    const aria = iconOnly ? { 'aria-label': label, 'data-tip': label } : {};
    return `<button type="button" class="${cls}" ${attrs({ ...aria, ...a })}>${ic ? icon(ic) : ''}${iconOnly ? '' : esc(label)}${iconRight ? icon(iconRight) : ''}</button>`;
  }
  function switchEl({ id, checked = false, label = '', disabled = false, srLabel = '' } = {}) {
    return `<label class="switch"><input type="checkbox" ${attrs({ id, checked, disabled, 'aria-label': srLabel || undefined })}><span class="switch__track"></span>${label ? `<span class="switch__label">${esc(label)}</span>` : ''}</label>`;
  }
  function field({ label, id, type = 'text', value = '', placeholder = '', hint = '', required = false, mono = false, options = null, textarea = false, full = false, error = '' }) {
    let control;
    if (options) control = `<select class="select" id="${id}">${options.map((o) => { const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label; return `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    else if (textarea) control = `<textarea class="textarea" id="${id}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
    else control = `<input class="input ${mono ? 'input--mono' : ''}" id="${id}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''} ${error ? 'aria-invalid="true"' : ''}>`;
    return `<div class="field ${full ? 'full' : ''}"><label for="${id}">${esc(label)}${required ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>${control}${error ? `<span class="error-text">${icon('alert', 'icon--sm')}${esc(error)}</span>` : hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
  }
  function callout(tone, title, body = '', ic) {
    const icn = ic || { info: 'info', warning: 'alert', danger: 'alert', success: 'check-circle', neutral: 'info' }[tone];
    return `<div class="callout callout--${tone}" role="${tone === 'danger' ? 'alert' : 'status'}">${icon(icn)}<div><div class="callout__title">${esc(title)}</div>${body ? `<div class="callout__body">${body}</div>` : ''}</div></div>`;
  }
  function empty({ icon: ic = 'inbox', title, body = '', action = '' }) {
    return `<div class="empty"><div class="empty__icon">${icon(ic, 'icon--lg')}</div><h3>${esc(title)}</h3>${body ? `<p>${esc(body)}</p>` : ''}${action}</div>`;
  }
  function progress(pct, tone = '') {
    const t = tone || (pct >= 90 ? 'danger' : pct >= 75 ? 'warning' : '');
    return `<div class="progress" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><div class="progress__bar ${t ? 'progress__bar--' + t : ''}" style="width:${Math.min(100, pct)}%"></div></div>`;
  }

  /* ---------- layout blocks ---------- */
  function pageHeader({ title, desc = '', actions = '', crumbs = [] }) {
    const bc = crumbs.length ? `<nav class="breadcrumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c.href}">${esc(c.label)}</a>${icon('chevron-right', 'icon--sm')}` : `<span aria-current="page">${esc(c.label)}</span>`)).join('')}</nav>` : '';
    return `<header class="page-head"><div class="page-head__title">${bc}<h1 tabindex="-1" data-page-title>${esc(title)}</h1>${desc ? `<p class="page-head__desc">${desc}</p>` : ''}</div>${actions ? `<div class="page-head__actions">${actions}</div>` : ''}</header>`;
  }
  function card({ title = '', sub = '', actions = '', body = '', flush = false, foot = '', cls = '' }) {
    const head = title ? `<div class="card__head"><div><h2>${esc(title)}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="row">${actions}</div>` : ''}</div>` : '';
    return `<section class="card ${cls}">${head}<div class="card__body ${flush ? 'card__body--flush' : ''}">${body}</div>${foot ? `<div class="card__foot">${foot}</div>` : ''}</section>`;
  }
  function kpi({ label, value, delta = null, deltaLabel = 'vs last month', icon: ic = '', spark = null, tone = 'brand', invert = false, foot = '' }) {
    let d = '';
    if (delta !== null) {
      const up = delta > 0, flat = delta === 0;
      const good = invert ? !up : up;
      d = `<span class="delta ${flat ? 'is-flat' : good ? 'is-up' : 'is-down'}">${icon(up ? 'arrow-up' : 'arrow-down', 'icon--sm')}${Math.abs(delta)}%</span> <span>${esc(deltaLabel)}</span>`;
    }
    return `<div class="card kpi"><div class="kpi__label">${ic ? icon(ic, 'icon--sm') : ''}${esc(label)}</div><div class="row row--between" style="align-items:flex-end"><div class="kpi__value">${value}</div>${spark ? sparkline(spark, { tone }) : ''}</div><div class="kpi__foot"><span class="row" style="--gap:4px">${d || foot}</span></div></div>`;
  }
  function tabs(id, items, active) {
    return `<div class="tabs" role="tablist" data-tabs="${id}">${items.map((t) => `<button role="tab" id="tab-${id}-${t.id}" aria-controls="panel-${id}-${t.id}" aria-selected="${t.id === active}" tabindex="${t.id === active ? 0 : -1}" data-tab="${t.id}">${t.icon ? icon(t.icon, 'icon--sm') : ''}${esc(t.label)}${t.count !== undefined ? `<span class="count">${t.count}</span>` : ''}</button>`).join('')}</div>`;
  }
  function tabPanel(id, tabId, active, html) {
    return `<div class="tab-panel" role="tabpanel" id="panel-${id}-${tabId}" aria-labelledby="tab-${id}-${tabId}" ${tabId === active ? '' : 'hidden'}>${html}</div>`;
  }
  /** Wire up all [data-tabs] inside root. onChange(tabId) optional. */
  function bindTabs(root, onChange) {
    root.querySelectorAll('[data-tabs]').forEach((list) => {
      const id = list.dataset.tabs;
      const tabsEls = [...list.querySelectorAll('[role=tab]')];
      const select = (t) => {
        tabsEls.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; const p = root.querySelector(`#panel-${id}-${x.dataset.tab}`); if (p) p.hidden = !on; });
        onChange && onChange(t.dataset.tab, id);
      };
      tabsEls.forEach((t, i) => {
        t.addEventListener('click', () => select(t));
        t.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabsEls[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabsEls.length) % tabsEls.length]; n.focus(); select(n); }
        });
      });
    });
  }

  /**
   * Data table.
   * columns: [{ key, label, render?(row) → html, num?, width?, sortable? }]
   * opts: { id, selectable, rowAttrs?(row) → {}, compact, toolbar (html), empty (html), footer (html) }
   */
  function table(columns, rows, opts = {}) {
    const { id = 'tbl', selectable = false, rowAttrs = () => ({}), compact = false, toolbar = '', emptyHtml = '', footer = '' } = opts;
    const head = `<tr>${selectable ? `<th class="col-check"><input type="checkbox" aria-label="Select all rows" data-select-all="${id}"></th>` : ''}${columns.map((c) => `<th class="${c.num ? 'num' : ''} ${c.sortable ? 'sortable' : ''}" ${c.width ? `style="width:${c.width}"` : ''} scope="col">${esc(c.label)}${c.sortable ? ' ' + icon('chevron-down', 'icon--sm') : ''}</th>`).join('')}</tr>`;
    const body = rows.length ? rows.map((r, i) => {
      const ra = rowAttrs(r, i);
      const cls = [ra.class, ra['data-href'] ? 'is-clickable' : ''].filter(Boolean).join(' ');
      return `<tr ${attrs({ ...ra, class: cls || undefined })}>${selectable ? `<td class="col-check"><input type="checkbox" aria-label="Select row" data-row-check="${id}" value="${esc(r.id ?? i)}"></td>` : ''}${columns.map((c) => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.render ? c.render(r, i) : esc(r[c.key])}</td>`).join('')}</tr>`;
    }).join('') : `<tr><td colspan="${columns.length + (selectable ? 1 : 0)}">${emptyHtml || empty({ title: 'Nothing here yet', body: 'Try changing filters.' })}</td></tr>`;
    return `${toolbar}<div class="bulkbar" data-bulkbar="${id}" hidden></div><div class="table-wrap"><table class="table ${compact ? 'table--compact' : ''}" id="${id}">${`<thead>${head}</thead>`}<tbody>${body}</tbody></table></div>${footer}`;
  }
  /** Wires select-all, row checkboxes → bulk bar. actionsHtml shown when ≥1 selected. */
  function bindTable(root, id, actionsHtml = '') {
    const all = root.querySelector(`[data-select-all="${id}"]`);
    const bar = root.querySelector(`[data-bulkbar="${id}"]`);
    const checks = () => [...root.querySelectorAll(`[data-row-check="${id}"]`)];
    const update = () => {
      const sel = checks().filter((c) => c.checked);
      checks().forEach((c) => c.closest('tr').classList.toggle('is-selected', c.checked));
      if (bar) { bar.hidden = !sel.length; bar.innerHTML = `<span>${sel.length} selected</span><span class="grow"></span>${actionsHtml}<button class="btn btn--ghost btn--sm" data-clear>Clear</button>`; bar.querySelector('[data-clear]')?.addEventListener('click', () => { checks().forEach((c) => (c.checked = false)); if (all) all.checked = false; update(); }); }
      if (all) { all.checked = sel.length && sel.length === checks().length; all.indeterminate = sel.length > 0 && sel.length < checks().length; }
    };
    all?.addEventListener('change', () => { checks().forEach((c) => (c.checked = all.checked)); update(); });
    checks().forEach((c) => { c.addEventListener('change', update); c.addEventListener('click', (e) => e.stopPropagation()); });
    root.querySelectorAll(`#${id} tr[data-href]`).forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('button,a,input,label')) return; location.hash = tr.dataset.href; }));
    return { selected: () => checks().filter((c) => c.checked).map((c) => c.value) };
  }
  function pagination(from, to, total) {
    return `<div class="pagination"><span>Showing <strong class="text-2">${from}–${to}</strong> of ${fmt.num(total)}</span><div class="row">${btn('Previous page', { size: 'sm', icon: 'chevron-left', iconOnly: true, attrs: { disabled: from <= 1 } })}${btn('Next page', { size: 'sm', icon: 'chevron-right', iconOnly: true, attrs: { disabled: to >= total } })}</div></div>`;
  }
  function searchInput(placeholder = 'Search…', id = '') {
    return `<div class="input-group">${icon('search')}<input class="input input--sm" type="search" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" ${id ? `id="${id}"` : ''}></div>`;
  }
  function filterChip(label, value = '', active = false) {
    return `<button type="button" class="chip ${active ? 'is-active' : ''}">${icon(active ? 'x' : 'plus', 'icon--sm')}${esc(label)}${value ? `<span class="chip__value">${esc(value)}</span>` : ''}</button>`;
  }

  /* ---------- charts (inline SVG) ---------- */
  function sparkline(values, { w = 96, h = 32, tone = 'brand' } = {}) {
    const color = `var(--${tone === 'brand' ? 'chart-1' : tone})`;
    const min = Math.min(...values), max = Math.max(...values), r = max - min || 1;
    const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / r) * (h - 6)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ch-area" d="${d} L${w} ${h} L0 ${h}Z" fill="${color}" opacity=".1"/><path class="ch-line" pathLength="1" d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }
  /**
   * Line/area chart. series: [{ name, values:[], color? }]; labels: x labels.
   * opts: { h, area, yFmt(v), title }
   */
  function lineChart(series, labels, { h = 220, area = true, yFmt = (v) => fmt.num(Math.round(v)), title = 'Chart' } = {}) {
    const W = 640, pad = { l: 44, r: 8, t: 10, b: 24 };
    const all = series.flatMap((s) => s.values); const max = Math.max(...all) * 1.1 || 1; const min = 0;
    const x = (i) => pad.l + (i / (labels.length - 1)) * (W - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b);
    const ticks = 4; let grid = '';
    for (let i = 0; i <= ticks; i++) { const v = min + ((max - min) * i) / ticks; grid += `<line class="grid-line" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${yFmt(v)}</text>`; }
    const step = Math.ceil(labels.length / 8);
    const xl = labels.map((l, i) => (i % step === 0 || i === labels.length - 1 ? `<text x="${x(i)}" y="${h - 6}" text-anchor="middle">${esc(l)}</text>` : '')).join('');
    const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'];
    const paths = series.map((s, si) => {
      const c = s.color || colors[si % 4];
      const d = s.values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
      const a = area && si === 0 ? `<path class="ch-area" d="${d} L${x(s.values.length - 1)} ${y(min)} L${x(0)} ${y(min)}Z" fill="${c}" opacity=".08"/>` : '';
      return `${a}<path ${s.dashed ? 'class="ch-dash" stroke-dasharray="4 4"' : 'class="ch-line" pathLength="1"'} d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
    }).join('');
    const cw = (W - pad.l - pad.r) / (labels.length - 1);
    const hovers = labels.map((l, i) => `<rect class="hover-col" x="${x(i) - cw / 2}" y="${pad.t}" width="${cw}" height="${h - pad.t - pad.b}" data-tip="${esc(l)} — ${series.map((s) => `${esc(s.name)}: ${esc(yFmt(s.values[i]))}`).join(' · ')}"/>`).join('');
    const legend = series.length > 1 ? `<div class="legend" style="margin-bottom:8px">${series.map((s, si) => `<span><i style="background:${s.color || colors[si % 4]}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    return `${legend}<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(title)}">${grid}${xl}${paths}${hovers}</svg>`;
  }
  function barChart(values, labels, { h = 200, yFmt = (v) => fmt.num(Math.round(v)), title = 'Chart', color = 'var(--chart-1)', highlightLast = false } = {}) {
    const W = 640, pad = { l: 44, r: 8, t: 10, b: 24 };
    const max = Math.max(...values) * 1.1 || 1;
    const bw = (W - pad.l - pad.r) / values.length;
    const y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
    let grid = ''; for (let i = 0; i <= 4; i++) { const v = (max * i) / 4; grid += `<line class="grid-line" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${yFmt(v)}</text>`; }
    const step = Math.ceil(labels.length / 12);
    const bars = values.map((v, i) => `<rect class="ch-bar" style="--i:${i}" x="${pad.l + i * bw + bw * 0.18}" y="${y(v)}" width="${bw * 0.64}" height="${Math.max(0, h - pad.b - y(v))}" rx="3" fill="${color}" opacity="${highlightLast && i < values.length - 1 ? .45 : 1}" data-tip="${esc(labels[i])}: ${esc(yFmt(v))}"/>${i % step === 0 ? `<text x="${pad.l + i * bw + bw / 2}" y="${h - 6}" text-anchor="middle">${esc(labels[i])}</text>` : ''}`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(title)}">${grid}${bars}</svg>`;
  }
  /** Horizontal segmented meter. parts: [{ label, value, color }] */
  function meter(parts) {
    const total = parts.reduce((a, p) => a + p.value, 0) || 1;
    return `<div class="meter" role="img" aria-label="${esc(parts.map((p) => `${p.label} ${p.value}`).join(', '))}">${parts.map((p) => `<span style="width:${(p.value / total) * 100}%;background:${p.color}" data-tip="${esc(p.label)}: ${fmt.num(p.value)}"></span>`).join('')}</div><div class="legend mt-2">${parts.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.label)} <strong>${fmt.num(p.value)}</strong></span>`).join('')}</div>`;
  }

  /* ---------- overlays ---------- */
  function trapFocus(el) {
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = [...el.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
      if (!f.length) return; const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  /* Layer stack: a modal (e.g. a confirm) can open on top of a drawer without closing it.
     Opening a drawer replaces everything; opening a modal replaces only a modal on top. */
  const layers = [];
  function openLayer(kind, html, { wide = false, onClose } = {}) {
    if (kind === 'drawer') closeAll(true);
    else if (layers.length && layers[layers.length - 1].kind !== 'drawer') closeLayer(true);
    const z = 80 + layers.length * 2;
    const scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.dataset.layer = '1'; scrim.style.zIndex = z;
    const el = document.createElement('div'); el.className = `${kind} ${wide ? kind + '--wide' : ''}`; el.dataset.layer = '1'; el.style.zIndex = z + 1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.innerHTML = html;
    document.body.append(scrim, el);
    const entry = { kind, scrim, el, focus: document.activeElement, onClose };
    layers.push(entry);
    const titleEl = el.querySelector('h2'); if (titleEl) { titleEl.id = titleEl.id || 'layer-title-' + layers.length; el.setAttribute('aria-labelledby', titleEl.id); }
    requestAnimationFrame(() => { scrim.classList.add('is-open'); el.classList.add('is-open'); (el.querySelector('[autofocus]') || el.querySelector('input,select,textarea,button:not([data-close])') || el).focus(); });
    const close = () => { removeLayer(entry, false); onClose && onClose(); };
    scrim.addEventListener('click', close);
    el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    trapFocus(el);
    return el;
  }
  function removeLayer(entry, instant) {
    const i = layers.indexOf(entry); if (i < 0) return;
    layers.splice(i, 1);
    [entry.scrim, entry.el].forEach((e) => { e.classList.remove('is-open'); setTimeout(() => e.remove(), instant ? 0 : 260); });
    if (!instant && entry.focus && entry.focus.isConnected) entry.focus.focus?.();
    // Closing an action deep link (#/tenants/new, #/admins/invite…) returns the URL to its list without re-rendering.
    if (!instant && !layers.length) {
      const m = location.hash.match(/^#\/([\w-]+)\/(new|invite|record|backup)\b/);
      if (m) history.replaceState(null, '', '#/' + m[1]);
    }
  }
  /** Close the top-most overlay (a confirm closes; the drawer under it stays). */
  function closeLayer(instant) { if (layers.length) removeLayer(layers[layers.length - 1], instant); }
  /** Close every overlay (used on navigation). */
  function closeAll(instant) { while (layers.length) removeLayer(layers[layers.length - 1], instant); }
  /** Side drawer. Returns the element so the caller can wire buttons. */
  function drawer({ title, sub = '', body, foot = '', wide = false, onClose }) {
    return openLayer('drawer', `<div class="drawer__head"><div><h2>${esc(title)}</h2>${sub ? `<div class="muted small mt-2">${sub}</div>` : ''}</div>${btn('Close', { variant: 'ghost', icon: 'x', iconOnly: true, attrs: { 'data-close': true } })}</div><div class="drawer__body">${body}</div>${foot ? `<div class="drawer__foot">${foot}</div>` : ''}`, { wide, onClose });
  }
  function modal({ title, body, foot = '', wide = false, tone = '', icon: ic = '', onClose }) {
    const iconHtml = tone ? `<div class="modal__icon modal__icon--${tone}">${icon(ic || (tone === 'danger' ? 'alert' : 'info'))}</div>` : '';
    return openLayer('modal', `<div class="modal__head">${iconHtml}<div class="grow"><h2>${esc(title)}</h2></div>${btn('Close', { variant: 'ghost', size: 'sm', icon: 'x', iconOnly: true, attrs: { 'data-close': true } })}</div><div class="modal__body">${body}</div>${foot ? `<div class="modal__foot">${foot}</div>` : ''}`, { wide, onClose });
  }
  /**
   * Confirmation for destructive / sensitive actions.
   * { title, body, confirmLabel, cancelLabel, danger, typeToConfirm: 'tenant-slug', requireApproval: bool, reason: bool, onConfirm(reasonText) }
   * - typeToConfirm: user must type the exact resource name (GitHub-style).
   * - requireApproval: action becomes a request that a second Super Admin must approve.
   * - reason: audit-log reason textarea is required.
   */
  function confirm({ title, body = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, typeToConfirm = '', requireApproval = false, reason = false, onConfirm, successMsg }) {
    const extra = `${requireApproval ? callout('warning', 'Two-person approval required', 'This creates a request. Another Super Admin must approve it before it runs. Requests expire after 24 h.') : ''}
      ${reason ? `<div class="field mt-4"><label for="cf-reason">Reason (saved to audit log)<span class="req">*</span></label><textarea class="textarea" id="cf-reason" placeholder="e.g. Ticket #1042: owner asked for a reactivation"></textarea></div>` : ''}
      ${typeToConfirm ? `<div class="field mt-4"><label for="cf-type">Type <code>${esc(typeToConfirm)}</code> to confirm</label><input class="input input--mono" id="cf-type" autocomplete="off"></div>` : ''}`;
    const label = requireApproval ? 'Request approval' : confirmLabel;
    const el = modal({ title, tone: danger ? 'danger' : 'warning', body: `<div class="stack" style="--gap:12px"><div>${body}</div>${extra}</div>`, foot: `${btn(cancelLabel, { attrs: { 'data-close': true } })}${btn(label, { variant: danger ? 'danger' : 'primary', attrs: { 'data-ok': true, disabled: !!(typeToConfirm || reason) } })}` });
    const ok = el.querySelector('[data-ok]'); const t = el.querySelector('#cf-type'); const r = el.querySelector('#cf-reason');
    const check = () => { ok.disabled = (t && t.value !== typeToConfirm) || (r && r.value.trim().length < 5); };
    t?.addEventListener('input', check); r?.addEventListener('input', check);
    ok.addEventListener('click', () => { closeLayer(); onConfirm && onConfirm(r?.value || ''); if (successMsg !== false) toast(requireApproval ? 'Approval request sent to Super Admins' : successMsg || `${confirmLabel}: done`); });
    return el;
  }
  function toast(msg, { undo = null, tone = 'success' } = {}) {
    let wrap = document.querySelector('.toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); document.body.append(wrap); }
    const t = document.createElement('div'); t.className = `toast ${tone === 'danger' ? 'toast--danger' : ''}`;
    t.innerHTML = `${icon(tone === 'danger' ? 'alert' : 'check-circle')}<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`;
    wrap.append(t);
    if (undo) t.querySelector('button').addEventListener('click', () => { undo(); t.remove(); });
    setTimeout(() => t.remove(), undo ? 6000 : 3500);
  }
  /** Dropdown menu anchored to a button. items: [{label, icon, danger, onClick} | 'sep' | {header}] */
  function menu(anchor, items) {
    document.querySelectorAll('.menu').forEach((m) => m.remove());
    const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = items.map((it, i) => it === 'sep' ? '<div class="menu__sep"></div>' : it.header ? `<div class="menu__label">${esc(it.header)}</div>` : `<button role="menuitem" class="menu__item ${it.danger ? 'menu__item--danger' : ''}" data-i="${i}" ${it.disabled ? 'aria-disabled="true"' : ''} ${it.note ? `data-tip="${esc(it.note)}"` : ''}>${it.icon ? icon(it.icon) : ''}${esc(it.label)}</button>`).join('');
    document.body.append(m);
    const r = anchor.getBoundingClientRect(); const mw = m.offsetWidth;
    m.style.top = `${Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8)}px`; m.style.left = `${Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8))}px`;
    m.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') === 'true') return; m.remove(); items[+b.dataset.i].onClick?.(); }));
    m.querySelector('button')?.focus();
    const off = (e) => { if (!m.contains(e.target) && e.target !== anchor) { m.remove(); document.removeEventListener('mousedown', off); } };
    setTimeout(() => document.addEventListener('mousedown', off));
    m.addEventListener('keydown', (e) => {
      const bs = [...m.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement);
      if (e.key === 'Escape') { m.remove(); anchor.focus(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    });
    return m;
  }

  /* ---------- global tooltip for [data-tip] ---------- */
  const tip = document.createElement('div'); tip.className = 'tooltip'; tip.setAttribute('role', 'tooltip');
  document.addEventListener('DOMContentLoaded', () => document.body.append(tip));
  const showTip = (el) => {
    if (!tip.isConnected) document.body.append(tip);
    tip.textContent = el.getAttribute('data-tip'); tip.classList.add('is-visible');
    const r = el.getBoundingClientRect(); const tw = tip.offsetWidth, th = tip.offsetHeight;
    let top = r.top - th - 8; if (top < 4) top = r.bottom + 8;
    tip.style.top = `${top}px`; tip.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - tw / 2, innerWidth - tw - 4))}px`;
  };
  const hideTip = () => tip.classList.remove('is-visible');
  document.addEventListener('mouseover', (e) => { const el = e.target.closest('[data-tip]'); el ? showTip(el) : hideTip(); });
  document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); el ? showTip(el) : hideTip(); });
  document.addEventListener('scroll', hideTip, true);

  window.UI = { esc, attrs, icon, fmt, badge, status, avatar, initials, btn, switchEl, field, callout, empty, progress, pageHeader, card, kpi, tabs, tabPanel, bindTabs, table, bindTable, pagination, searchInput, filterChip, sparkline, lineChart, barChart, meter, drawer, modal, confirm, toast, menu, closeLayer, closeAll };
})();
