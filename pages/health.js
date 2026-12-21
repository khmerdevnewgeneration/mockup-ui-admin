/* System Health: status, uptime, latency, servers, queues, slow queries. */
KDNG.css('health', `
.pg-health .uptime-row { display: grid; grid-template-columns: 150px minmax(0, 1fr) 72px; gap: 14px; align-items: center; padding: 8px 0; }
.pg-health .uptime-row + .uptime-row { border-top: 1px solid var(--border); }
.pg-health .uptime-row .status-grid span { cursor: default; }
.pg-health .uptime-axis { display: grid; grid-template-columns: 150px minmax(0, 1fr) 72px; gap: 14px; font-size: var(--fs-xs); color: var(--text-3); }
.pg-health .uptime-axis div { display: flex; justify-content: space-between; }
.pg-health .res { display: grid; grid-template-columns: 34px 1fr; gap: 6px; align-items: center; font-size: var(--fs-xs); color: var(--text-2); }
.pg-health .res + .res { margin-top: 4px; }
.pg-health .res .num { text-align: right; }
.pg-health .kpi__value { white-space: nowrap; }
.pg-health .kpi .spark { width: 60px; }
.pg-health .res { line-height: 1.2; }
.pg-health #srv td { padding-top: 12px; padding-bottom: 12px; }
.pg-health .res + .res { margin-top: 6px; }
.pg-health .sq { max-width: 360px; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pg-health .incident-meta { display: flex; gap: 16px; flex-wrap: wrap; font-size: var(--fs-sm); color: var(--text-2); }
`);

KDNG.page('health', {
  title: 'System Health',
  render() {
    const u = window.UI; const { icon, esc, fmt } = u;

    /* deterministic day-by-day uptime (90 days, last = today) */
    const comps = [
      { name: 'API', pct: '99.97', warn: [14, 51], down: [] },
      { name: 'Sync', pct: '99.93', warn: [8, 33, 70], down: [] },
      { name: 'Admin console', pct: '99.99', warn: [62], down: [] },
      { name: 'KHQR / Bakong', pct: '99.81', warn: [22, 41, 77], down: [58] },
      { name: 'Webhooks', pct: '99.88', warn: [12, 29, 66, 84], down: [] },
      { name: 'MCP gateway', pct: '99.95', warn: [47], down: [] },
      { name: 'Backups', pct: '99.40', warn: [5, 30], down: [89] },
    ];
    const dayLabel = (i) => { const d = new Date(Date.UTC(2026, 11, 21) - (89 - i) * 864e5); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }); };
    const bars = (c) => `<div class="status-grid" role="img" aria-label="${esc(c.name)} 90-day uptime ${c.pct}%">${Array.from({ length: 90 }, (_, i) => {
      const cls = c.down.includes(i) ? 'is-down' : c.warn.includes(i) ? 'is-warn' : '';
      const txt = c.down.includes(i) ? 'outage' : c.warn.includes(i) ? 'degraded' : 'operational';
      return `<span class="${cls}" data-tip="${esc(dayLabel(i))}: ${txt}"></span>`;
    }).join('')}</div>`;
    const uptime = u.card({ title: '90-day uptime', sub: 'Per component · SLO 99.5% for the API · day cells show the worst state that day',
      actions: `<div class="legend"><span><i style="background:var(--success)"></i>Operational</span><span><i style="background:var(--warning)"></i>Degraded</span><span><i style="background:var(--danger)"></i>Outage</span></div>`,
      body: `<div>${comps.map((c) => `<div class="uptime-row"><span class="strong">${esc(c.name)}</span>${bars(c)}<span class="mono num strong">${c.pct}%</span></div>`).join('')}
        <div class="uptime-axis"><span></span><div><span>${dayLabel(0)}</span><span>${dayLabel(45)}</span><span>Today</span></div><span></span></div></div>` });

    /* incident */
    const incident = `<section class="card" aria-labelledby="inc-h"><div class="card__head"><div><h2 id="inc-h">Active incident</h2><div class="sub">INC-2026-087 · opened 09:42 ICT · owner Dara Kim</div></div><div class="row">${u.badge('Degraded', 'warning', { dot: true })}${u.btn('Update status page', { size: 'sm', icon: 'megaphone', attrs: { id: 'hl-update' } })}</div></div>
      <div class="card__body"><div class="stack" style="--gap:12px">
        <div><div class="strong">Report rollup queue backlog, 1,204 jobs</div><div class="small muted mt-2">Nightly rollups for the Reports page are delayed. POS selling, sync and payments are not affected. Shops see yesterday's totals until the queue drains.</div></div>
        <div class="incident-meta"><span>${icon('clock', 'icon--sm')} Oldest job 38 min</span><span>${icon('layers', 'icon--sm')} Affects <strong>rollup.reports</strong></span><span>${icon('store', 'icon--sm')} ~96 shops see stale reports</span><span>${icon('activity', 'icon--sm')} Drain rate 41 jobs/min · ETA 29 min</span></div>
        <ol class="timeline"><li><span class="tl-dot tl-dot--warning"></span><div class="tl-title">Worker-1 scaled to 6 concurrent rollup jobs</div><div class="tl-meta">10:05 ICT · Dara Kim</div></li><li><span class="tl-dot tl-dot--info"></span><div class="tl-title">Slow query on <code>pos.sale_items</code> identified as the cause</div><div class="tl-meta">09:58 ICT · Dara Kim</div></li><li><span class="tl-dot tl-dot--danger"></span><div class="tl-title">Alert: queue depth above 1,000 for 10 min</div><div class="tl-meta">09:42 ICT · Alertmanager</div></li></ol>
      </div></div></section>`;

    const banner = u.callout('warning', 'Partially degraded: 1 of 7 components affected', 'API, sync, KHQR and backups are within SLO. The report rollup queue is backed up. The backup verification failure on pg-replica-1 is tracked on <a href="#/database"><u>Database &amp; Backups</u></a>.');

    /* KPIs */
    const kpis = `<div class="grid grid-5">
      ${u.kpi({ label: 'Requests / min', icon: 'activity', value: '1,842', delta: 6.2, deltaLabel: 'vs last Monday', spark: [1210, 1380, 1520, 1490, 1710, 1650, 1790, 1842], tone: 'info' })}
      ${u.kpi({ label: '5xx error rate', icon: 'alert', value: '0.21%', delta: -0.04, deltaLabel: 'pts vs 1 h ago', invert: true, spark: [0.3, 0.26, 0.24, 0.28, 0.22, 0.25, 0.21, 0.21], tone: 'success' })}
      ${u.kpi({ label: 'API p95', icon: 'zap', value: '182<span class="muted" style="font-size:15px"> ms</span>', foot: 'Target < 400 ms', spark: [160, 171, 176, 190, 205, 188, 179, 182], tone: 'info' })}
      ${u.kpi({ label: 'Sync p95', icon: 'refresh', value: '2.4<span class="muted" style="font-size:15px"> s</span>', foot: 'SLO < 5 s', spark: [2.1, 2.3, 2.2, 2.6, 2.8, 2.5, 2.4, 2.4], tone: 'info' })}
      ${u.kpi({ label: 'DB connections', icon: 'database', value: '148<span class="muted" style="font-size:15px"> / 200</span>', foot: 'PgBouncer pool · 74% used', spark: [96, 110, 122, 130, 138, 141, 150, 148], tone: 'warning' })}
    </div>`;

    /* charts */
    const hrs = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
    const curve = (base, amp, ph) => hrs.map((_, i) => Math.round(base + amp * Math.sin((i - 6 + ph) / 24 * Math.PI * 2) + ((i * 37) % 11)));
    const p50 = curve(62, 14, 0), p95 = curve(172, 38, 0.8).map((v, i) => (i === 9 || i === 10 ? v + 46 : v));
    const rph = hrs.map((_, i) => Math.round(38000 + 52000 * Math.max(0, Math.sin((i - 5) / 15 * Math.PI)) + ((i * 53) % 7) * 900));
    const lat = u.card({ title: 'API latency, last 24 h', sub: 'p50 and p95 · ms · 1 h buckets', body: u.lineChart([{ name: 'p95', values: p95 }, { name: 'p50', values: p50 }], hrs, { h: 220, yFmt: (v) => Math.round(v) + ' ms', title: 'API latency p50 and p95 over 24 hours' }) });
    const rq = u.card({ title: 'Requests per hour', sub: 'All API instances · last 24 h', body: u.barChart(rph, hrs, { h: 240, yFmt: (v) => (v >= 1000 ? (v / 1000).toFixed(0) + 'k' : Math.round(v)), title: 'Requests per hour' }) });

    /* servers */
    const res = (label, pct) => `<div class="res"><span>${label}</span>${u.progress(pct)}</div>`;
    const servers = [
      { name: 'app-1', role: 'API (NestJS)', cpu: 46, ram: 61, disk: 38, load: '1.84', up: '41 d', ver: 'api 2.14.3', st: 'healthy' },
      { name: 'app-2', role: 'API (NestJS)', cpu: 44, ram: 58, disk: 36, load: '1.71', up: '41 d', ver: 'api 2.14.3', st: 'healthy' },
      { name: 'worker-1', role: 'pg-boss worker', cpu: 88, ram: 72, disk: 44, load: '5.92', up: '12 d', ver: 'worker 2.14.3', st: 'degraded' },
      { name: 'pg-primary', role: 'PostgreSQL 16 primary', cpu: 41, ram: 78, disk: 64, load: '2.30', up: '97 d', ver: 'PG 16.4', st: 'healthy' },
      { name: 'pg-replica-1', role: 'PostgreSQL 16 replica', cpu: 22, ram: 69, disk: 66, load: '0.94', up: '97 d', ver: 'PG 16.4', st: 'warning' },
      { name: 'pgbouncer', role: 'Connection pooler', cpu: 9, ram: 14, disk: 21, load: '0.22', up: '97 d', ver: 'PgBouncer 1.23', st: 'healthy' },
    ];
    const srvTable = u.table([
      { key: 'name', label: 'Server', render: (s) => `<span class="mono strong">${esc(s.name)}</span>` },
      { key: 'role', label: 'Role', render: (s) => `<span class="small text-2">${esc(s.role)}</span>` },
      { key: 'res', label: 'CPU / RAM / disk', width: '240px', render: (s) => res('CPU', s.cpu) + res('RAM', s.ram) + res('Disk', s.disk) },
      { key: 'load', label: 'Load (1 m)', num: true, render: (s) => `<span class="mono">${s.load}</span>` },
      { key: 'up', label: 'Uptime', render: (s) => esc(s.up) },
      { key: 'ver', label: 'Version', render: (s) => `<span class="tag">${esc(s.ver)}</span>` },
      { key: 'st', label: 'Status', render: (s) => u.status(s.st === 'warning' ? 'warning' : s.st) },
    ], servers, { id: 'srv', compact: true });
    const srvCard = u.card({ title: 'Servers', sub: '6 hosts · metrics from Prometheus, 15 s scrape', flush: true, body: srvTable,
      actions: `<span class="small muted">worker-1 CPU above 85% for 20 min</span>` });

    /* queues */
    const queues = [
      { q: 'rollup.reports', w: 1204, a: 6, f: 3, old: '38 min', paused: false },
      { q: 'sync.reconcile', w: 12, a: 4, f: 0, old: '9 s', paused: false },
      { q: 'khqr.poll', w: 31, a: 8, f: 2, old: '6 s', paused: false },
      { q: 'webhooks.deliver', w: 87, a: 5, f: 41, old: '4 min', paused: false },
      { q: 'receipts.render', w: 3, a: 1, f: 0, old: '2 s', paused: false },
      { q: 'billing.invoice', w: 0, a: 0, f: 1, old: 'none', paused: false },
      { q: 'backup.verify', w: 1, a: 0, f: 1, old: '2 h', paused: false },
    ];
    const qTable = u.table([
      { key: 'q', label: 'Queue', render: (r) => `<span class="mono strong">${esc(r.q)}</span>` },
      { key: 'w', label: 'Waiting', num: true, render: (r) => `<span class="${r.w > 1000 ? 'strong' : ''}" ${r.w > 1000 ? 'style="color:var(--warning)"' : ''}>${fmt.num(r.w)}</span>` },
      { key: 'a', label: 'Active', num: true },
      { key: 'f', label: 'Failed (24 h)', num: true, render: (r) => `<span ${r.f > 20 ? 'style="color:var(--danger)" class="strong"' : ''}>${r.f}</span>` },
      { key: 'old', label: 'Oldest job', num: true, render: (r) => esc(r.old) },
      { key: 'st', label: 'State', render: (r) => `<span data-qstate="${esc(r.q)}">${u.status(r.w > 1000 ? 'degraded' : 'healthy')}</span>` },
      { key: 'act', label: 'Actions', cls: 'nowrap', render: (r) => `<div class="row" style="--gap:6px">${u.btn('Retry failed', { size: 'sm', icon: 'refresh', attrs: { 'data-retry': r.q, 'data-n': r.f, disabled: !r.f } })}${u.btn('Pause', { size: 'sm', icon: 'pause', attrs: { 'data-pause': r.q } })}</div>` },
    ], queues, { id: 'queues', compact: true });
    const qCard = u.card({ title: 'Job queues (pg-boss)', sub: 'Backed by the primary database · 7 queues', flush: true, body: qTable });

    /* slow queries */
    const sq = [
      ['SELECT date_trunc($1, s.created_at) AS d, sum(si.qty * si.unit_price) FROM pos.sale_items si JOIN pos.sales s ON s.id = si.sale_id WHERE s.tenant_id = $2 GROUP BY 1', 1840.2, 1204, 'pos'],
      ['SELECT * FROM pos.stock_movements WHERE tenant_id = $1 AND product_id = ANY($2) ORDER BY created_at DESC LIMIT $3', 412.7, 9310, 'pos'],
      ['SELECT t.id, t.slug, count(d.id) FROM platform.tenants t LEFT JOIN platform.devices d ON d.tenant_id = t.id GROUP BY t.id', 188.4, 2870, 'platform'],
      ['UPDATE pos.sync_cursors SET last_seq = $1, updated_at = now() WHERE tenant_id = $2 AND device_id = $3', 96.3, 48210, 'pos'],
      ['SELECT * FROM platform.admin_audit_log WHERE created_at > $1 AND actor_id = $2 ORDER BY id DESC LIMIT $3', 74.8, 640, 'platform'],
    ];
    const sqTable = u.table([
      { key: 'q', label: 'Query', render: (r) => `<code class="mono small sq" data-tip="${esc(r[0])}">${esc(r[0])}</code>` },
      { key: 'm', label: 'Mean', num: true, render: (r) => `<span class="mono ${r[1] > 1000 ? 'strong' : ''}">${r[1].toFixed(1)} ms</span>` },
      { key: 'c', label: 'Calls (24 h)', num: true, render: (r) => fmt.num(r[2]) },
      { key: 's', label: 'Schema', render: (r) => `<span class="tag">${esc(r[3])}</span>` },
    ], sq, { id: 'slowq', compact: true });
    const sqCard = u.card({ title: 'Top slow queries', sub: 'pg_stat_statements · sorted by total time', flush: true, body: sqTable });

    const ext = u.card({ title: 'External dashboards', sub: 'Opens in a new tab. Access follows your staff role.',
      body: `<div class="row" style="flex-wrap:wrap">
        <a class="btn btn--secondary" href="#/health" data-ext="Grafana">${icon('external')}Open Grafana</a>
        <a class="btn btn--secondary" href="#/health" data-ext="Sentry">${icon('external')}Open Sentry</a>
        <a class="btn btn--secondary" href="#/health" data-ext="Cloudflare">${icon('external')}Open Cloudflare</a></div>` });

    return `<div class="pg-health">
      ${u.pageHeader({ title: 'System Health', desc: 'Live platform state. Targets: API SLO 99.5%, sync p95 &lt; 5 s, RPO ≤ 5 min, RTO ≤ 4 h.',
        actions: `<span class="small muted">Updated 12 s ago</span>${u.btn('Refresh', { icon: 'refresh', attrs: { id: 'hl-refresh' } })}${u.btn('Declare incident', { variant: 'danger', icon: 'megaphone', attrs: { id: 'hl-declare' } })}` })}
      <div class="stack" style="--gap:16px">
        ${banner}
        ${incident}
        ${kpis}
        <div class="grid grid-2">${lat}${rq}</div>
        ${uptime}
        ${srvCard}
        ${qCard}${ext}
        ${sqCard}
      </div></div>`;
  },
  mount(root) {
    const u = UI; const { esc } = u;
    root.querySelector('#hl-refresh')?.addEventListener('click', () => u.toast('Metrics refreshed'));
    root.querySelector('#hl-update')?.addEventListener('click', () => u.toast('Status page updated: "Investigating" to "Identified"'));
    root.querySelectorAll('[data-ext]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); u.toast(`Opening ${a.dataset.ext} in a new tab (mockup)`); }));
    root.querySelectorAll('[data-retry]').forEach((b) => b.addEventListener('click', () => u.confirm({
      title: `Retry ${b.dataset.n} failed jobs in ${b.dataset.retry}?`, body: 'Failed jobs are re-queued with their original payload. Jobs that are not idempotent may run twice.', confirmLabel: 'Retry failed jobs' })));
    root.querySelectorAll('[data-pause]').forEach((b) => b.addEventListener('click', () => {
      const q = b.dataset.pause; const cell = root.querySelector(`[data-qstate="${q}"]`);
      const prev = cell.innerHTML; const set = (paused) => { cell.innerHTML = paused ? u.status('paused') : prev; b.innerHTML = paused ? `${u.icon('play')}Resume` : `${u.icon('pause')}Pause`; b.dataset.on = paused ? '1' : ''; };
      const paused = !b.dataset.on; set(paused);
      u.toast(paused ? `${q} paused. New jobs wait, active jobs finish.` : `${q} resumed`, { undo: () => set(!paused) });
    }));

    root.querySelector('#hl-declare')?.addEventListener('click', () => {
      const comps = ['API', 'Sync', 'Admin console', 'KHQR / Bakong', 'Webhooks', 'MCP gateway', 'Backups', 'Job queue'];
      const d = u.drawer({ title: 'Declare incident', sub: 'Creates an incident, pages on-call and optionally posts to the public status page.', wide: true,
        body: `<div class="form-grid">
          ${u.field({ label: 'Title', id: 'inc-title', required: true, full: true, placeholder: 'Short, factual, no blame', hint: 'Shown in the admin console and Telegram #kdng-ops.' })}
          ${u.field({ label: 'Severity', id: 'inc-sev', required: true, value: 'SEV2 · Major (partial outage)', options: ['SEV1 · Critical (full outage or data risk)', 'SEV2 · Major (partial outage)', 'SEV3 · Minor (degraded)', 'SEV4 · Notice'], hint: 'SEV1 and SEV2 page the on-call engineer.' })}
          ${u.field({ label: 'Status', id: 'inc-st', value: 'Investigating', options: ['Investigating', 'Identified', 'Monitoring'] })}
          <div class="field full"><label>Affected components<span class="req" aria-hidden="true">*</span></label><div class="row" style="flex-wrap:wrap;gap:8px 18px">${comps.map((c, i) => `<label class="row" style="--gap:6px"><input type="checkbox" ${c === 'Job queue' ? 'checked' : ''} data-comp="${i}"> ${esc(c)}</label>`).join('')}</div><span class="hint">Selected components show as degraded on the public status page.</span></div>
          ${u.field({ label: 'Public status message (English)', id: 'inc-en', textarea: true, full: true, required: true, value: 'Some reports may show yesterday’s totals. Selling, payments and sync are working normally. We are working on a fix.' })}
          ${u.field({ label: 'Public status message (ខ្មែរ)', id: 'inc-km', textarea: true, full: true, required: true, value: 'របាយការណ៍មួយចំនួនអាចបង្ហាញទិន្នន័យម្សិលមិញ។ ការលក់ ការទូទាត់ និងការធ្វើសមកាលកម្មដំណើរការធម្មតា។ យើងកំពុងដោះស្រាយ។' })}
          <div class="field full"><label class="row" style="--gap:8px"><input type="checkbox" id="inc-pub" checked> Publish to public status page</label><span class="hint">Shops see the message in the POS banner and at status.kdng.dev.</span></div>
        </div>`,
        foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Declare incident', { variant: 'danger', icon: 'megaphone', attrs: { id: 'inc-go' } })}` });
      d.querySelector('#inc-go').addEventListener('click', () => {
        const t = d.querySelector('#inc-title');
        if (!t.value.trim()) { t.setAttribute('aria-invalid', 'true'); t.focus(); u.toast('Add an incident title first', { tone: 'danger' }); return; }
        u.closeLayer(); u.toast('Incident declared. On-call paged.');
      });
    });
  },
});
