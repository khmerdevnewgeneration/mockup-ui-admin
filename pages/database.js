/* Database & Backups: topology, backups, restores, tenant storage, migrations. */
KDNG.css('database', `
.pg-database .topo .key-value:last-child { border-bottom: 0; }
.pg-database .topo .key-value > span:first-child { color: var(--text-3); }
.pg-database .topo .key-value > span:last-child { text-align: right; }
.pg-database .topo .conn { margin-top: 4px; }
.pg-database .opt { display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--r); cursor: pointer; }
.pg-database .opt:has(input:checked) { border-color: var(--brand); background: var(--brand-soft); }
.pg-database .opt input { margin-top: 3px; accent-color: var(--brand); }
.pg-database .proc { counter-reset: p; list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.pg-database .proc li { counter-increment: p; display: flex; gap: 10px; align-items: flex-start; font-size: var(--fs-md); }
.pg-database .proc li::before { content: counter(p); width: 20px; height: 20px; border-radius: 50%; background: var(--surface-sunken); border: 1px solid var(--border); font-size: 11px; font-weight: 700; display: grid; place-items: center; flex-shrink: 0; color: var(--text-2); }
.pg-database .stor { display: grid; grid-template-columns: 1fr 52px; gap: 8px; align-items: center; min-width: 170px; }
`);

(function () {
  const TABS = [
    { id: 'overview', label: 'Overview', icon: 'database' }, { id: 'backups', label: 'Backups', icon: 'hard-drive' }, { id: 'restores', label: 'Restores', icon: 'history' },
    { id: 'storage', label: 'Tenant storage', icon: 'layers' }, { id: 'migrations', label: 'Migrations', icon: 'branch' },
  ];
  const runs = [
    { id: 'bk_0423', type: 'incr', started: '21 Dec, 07:00', dur: '1 m 05 s', size: '640 MB', status: 'succeeded', verify: 'pending' },
    { id: 'bk_0422', type: 'logical', started: '21 Dec, 02:00', dur: '38 s', size: '212 MB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0421', type: 'diff', started: '21 Dec, 01:00', dur: '4 m 12 s', size: '1.8 GB', status: 'succeeded', verify: 'failed' },
    { id: 'bk_0420', type: 'incr', started: '20 Dec, 19:00', dur: '58 s', size: '590 MB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0419', type: 'incr', started: '20 Dec, 13:00', dur: '1 m 12 s', size: '702 MB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0418', type: 'incr', started: '20 Dec, 07:00', dur: '49 s', size: '455 MB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0417', type: 'logical', started: '20 Dec, 02:00', dur: '36 s', size: '209 MB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0416', type: 'full', started: '20 Dec, 01:00', dur: '11 m 48 s', size: '31.2 GB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0415', type: 'diff', started: '19 Dec, 01:00', dur: '3 m 51 s', size: '2.1 GB', status: 'succeeded', verify: 'passed' },
    { id: 'bk_0414', type: 'diff', started: '18 Dec, 01:00', dur: '0 m 41 s', size: '0 B', status: 'failed', verify: 'none' },
  ];
  const TYPE = { full: 'Full', diff: 'Differential', incr: 'Incremental', logical: 'Logical (platform dump)' };
  const restores = [
    { id: 'rst_119', scope: 'Single tenant', tenant: 'mekong-hardware', pit: '20 Dec, 16:00', target: 'scratch-01', by: 'Vuthy Sok', when: '6 min ago', status: 'running', pct: 62 },
    { id: 'rst_118', scope: 'Single tenant', tenant: 'bkk-pharmacy', pit: '19 Dec, 14:05', target: 'scratch-01', by: 'Dara Kim', when: '18 min ago', status: 'awaiting approval', pct: 0 },
    { id: 'rst_117', scope: 'Single tenant', tenant: 'sovann-mart', pit: '15 Dec, 09:30', target: 'scratch-01', by: 'Dara Kim', when: '6 d ago', status: 'done', pct: 100 },
    { id: 'rst_116', scope: 'Full cluster PITR', tenant: 'All tenants', pit: '1 Dec, 04:00', target: 'scratch-02', by: 'Monthly drill (automated)', when: '20 d ago', status: 'done', pct: 100 },
    { id: 'rst_115', scope: 'Single tenant', tenant: 'riverside-noodle', pit: '24 Nov, 18:20', target: 'scratch-01', by: 'Vuthy Sok', when: '27 d ago', status: 'done', pct: 100 },
  ];
  const migrations = [
    { v: '20261214_0148', name: 'add_loyalty_points_ledger', at: '14 Dec 2026, 22:10', dur: '1.8 s', by: 'Kimheng Tan' },
    { v: '20261208_0147', name: 'pos_sales_add_client_sale_id_unique', at: '8 Dec 2026, 22:05', dur: '41.2 s', by: 'Kimheng Tan' },
    { v: '20261130_0146', name: 'platform_approval_requests_expiry', at: '30 Nov 2026, 22:12', dur: '0.4 s', by: 'CI deploy' },
    { v: '20261122_0145', name: 'pos_rls_force_on_stock_movements', at: '22 Nov 2026, 22:03', dur: '0.9 s', by: 'Dara Kim' },
    { v: '20261116_0144', name: 'platform_mcp_tokens_scopes', at: '16 Nov 2026, 22:08', dur: '0.6 s', by: 'CI deploy' },
    { v: '20261109_0143', name: 'pos_sale_items_add_discount_reason', at: '9 Nov 2026, 22:04', dur: '12.7 s', by: 'Kimheng Tan' },
  ];
  const PENDING = { v: '20261221_0151', name: 'pos_sale_items_idx_tenant_created_concurrently', sql: 'CREATE INDEX CONCURRENTLY sale_items_tenant_created_idx\n  ON pos.sale_items (tenant_id, created_at DESC);', est: '~6 min', stg: 'Staging, 20 Dec 2026 22:14 ICT, 4 m 48 s' };
  const D = () => KDNG.data;
  const state = { type: 'all' };

  const stepsHtml = (n, labels) => `<ol class="stepper" aria-label="Restore steps">${labels.map((l, i) => `<li class="${i < n ? 'is-done' : i === n ? 'is-current' : ''}" ${i === n ? 'aria-current="step"' : ''}>${UI.esc(l)}</li>`).join('')}</ol>`;
  const verifyBadge = (v) => ({ passed: UI.badge('Passed', 'success', { dot: true }), failed: UI.badge('Failed', 'danger', { dot: true }), pending: UI.badge('Pending', 'warning', { dot: true }), none: UI.badge('Not run', 'outline') }[v]);

  function topology() {
    const u = UI; const { esc } = u;
    const card = (title, sub, tone, label, rows, conn) => u.card({ cls: 'topo', title, sub, actions: u.badge(label, tone, { dot: true }),
      body: `${rows.map(([k, v]) => `<div class="key-value"><span>${esc(k)}</span><span>${v}</span></div>`).join('')}${conn ? `<div class="conn"><div class="row row--between small muted"><span>Connections</span><span class="mono">${conn[0]} / ${conn[1]}</span></div>${u.progress((conn[0] / conn[1]) * 100)}</div>` : ''}` });
    return `<div class="grid grid-3">
      ${card('pg-primary', 'PostgreSQL 16.4 · read/write', 'success', 'Healthy', [
        ['Replication lag', 'Sending to 1 replica'], ['DB size', '<span class="mono">38.4 GB</span>'], ['WAL archiving', u.badge('Archiving', 'success', { dot: true }) + ' <span class="small muted">last segment 12 s ago</span>'],
        ['Current RPO', '<strong class="mono">38 s</strong> <span class="small muted">target ≤ 5 min</span>'], ['Last full backup', '20 Dec, 01:00 ICT · 31.2 GB'], ['Region / provider', 'Singapore · Provider A']], [148, 200])}
      ${card('pg-replica-1', 'Streaming replica · read-only', 'danger', 'Verify failed', [
        ['Replication lag', '<span class="mono">0.4 s</span> <span class="small muted">(avg 0.6 s)</span>'], ['DB size', '<span class="mono">38.4 GB</span>'], ['WAL archiving', '<span class="muted">Not archiving (streams from primary)</span>'],
        ['Current RPO', '<strong class="mono">38 s</strong> <span class="small muted">via primary</span>'], ['Last verified backup', '<span style="color:var(--danger)" class="strong">20 Dec, 02:14 ICT</span> <span class="small muted">(26 h ago)</span>'], ['Region / provider', 'Singapore · Provider A, other host']], [22, 100])}
      ${card('pgbouncer', 'PgBouncer 1.23 · transaction pooling', 'success', 'Healthy', [
        ['Replication lag', '<span class="muted">Not applicable</span>'], ['Server pool', '<span class="mono">38 / 60</span> <span class="small muted">to pg-primary</span>'], ['WAL archiving', '<span class="muted">Not applicable</span>'],
        ['Clients waiting', '<span class="mono">0</span> <span class="small muted">peak 37 at 09:51</span>'], ['Avg query wait', '<span class="mono">0.3 ms</span>'], ['Region / provider', 'Singapore · Provider A']], [148, 200])}
    </div>`;
  }
  function schemasCard() {
    const u = UI; const { esc } = u;
    const sch = [
      { n: 'platform', role: 'kdng_admin_svc', note: 'Admin-only. Tenants, plans, licences, staff and audit. Not reachable by the POS API role.', tables: 46, size: '1.9 GB', tone: 'info', tag: 'Admin only' },
      { n: 'pos', role: 'kdng_app NOBYPASSRLS', note: 'Tenant data. Row-level security is FORCE on every table, keyed on app.tenant_id.', tables: 118, size: '36.5 GB', tone: 'success', tag: 'RLS FORCE' },
    ];
    return u.card({ title: 'Schemas', sub: 'One database, two schemas', body: `<div class="stack" style="--gap:14px">${sch.map((s) => `<div><div class="row row--between"><div class="row" style="--gap:8px"><span class="mono strong">${esc(s.n)}</span>${u.badge(s.tag, s.tone)}</div><span class="small muted">${s.tables} tables · <span class="mono">${esc(s.size)}</span></span></div>
      <div class="small text-2 mt-2">${esc(s.note)}</div><div class="small mt-2"><span class="muted">Role</span> <span class="tag">${esc(s.role)}</span></div></div>`).join('<hr style="border:0;border-top:1px solid var(--border);margin:0">')}</div>` });
  }
  function policyCard() {
    const u = UI;
    const rows = [['Full backup', 'Weekly, Sunday 01:00 ICT'], ['Differential', 'Daily 01:00 ICT, Monday to Saturday'], ['WAL archiving', 'Continuous, segment switch every 60 s'], ['Logical dump', 'Daily 02:00 ICT, <code>platform</code> schema'],
      ['Encryption', 'Client-side AES-256 (repo cipher). Keys are not stored at either provider'], ['Offsite copy', 'Second provider (Provider B, Tokyo), written in parallel'], ['Retention', '4 full · 14 differential · 30 days of WAL · 30 dumps']];
    return u.card({ title: 'Backup policy', sub: 'pgBackRest · targets RPO ≤ 5 min, RTO ≤ 4 h', actions: u.badge('Compliant', 'success', { dot: true }), body: rows.map(([k, v]) => `<div class="key-value"><span class="muted">${k}</span><span style="text-align:right">${v}</span></div>`).join('') });
  }
  function drillsCard() {
    const u = UI; const { esc } = u;
    const drills = [
      { n: 'Monthly restore test', c: 'Full cluster to a scratch server, then row-count checks', last: '1 Dec 2026', res: ['Passed', 'success'], note: 'RTO measured 1 h 52 m', next: '1 Jan 2027' },
      { n: 'Quarterly single-tenant drill', c: 'Restore one tenant, diff and merge', last: '28 Oct 2026', res: ['Passed', 'success'], note: 'Completed in 41 min', next: 'Due by 31 Dec', warn: true },
      { n: 'Twice-yearly DR rebuild', c: 'Rebuild everything at Provider B from offsite backups', last: '14 Jun 2026', res: ['Passed with notes', 'warning'], note: 'RTO 3 h 20 m, DNS step slow', next: 'Due by 31 Dec', warn: true },
    ];
    return u.card({ title: 'Disaster recovery drills', sub: 'Unrehearsed backups are not backups', flush: true,
      body: u.table([
        { key: 'n', label: 'Drill', render: (d) => `<div class="strong">${esc(d.n)}</div><div class="small muted">${esc(d.c)}</div>` },
        { key: 'last', label: 'Last run', render: (d) => esc(d.last) },
        { key: 'res', label: 'Result', render: (d) => `${u.badge(d.res[0], d.res[1], { dot: true })}<div class="small muted mt-2">${esc(d.note)}</div>` },
        { key: 'next', label: 'Next', render: (d) => (d.warn ? `<span class="strong" style="color:var(--warning)">${esc(d.next)}</span>` : esc(d.next)) },
        { key: 'a', label: '', render: (d) => u.btn('Schedule', { size: 'sm', icon: 'calendar', attrs: { 'data-drill': d.n } }) },
      ], drills, { id: 'drills', compact: true }) });
  }
  function overviewHtml() { return `<div class="stack" style="--gap:16px">${topology()}<div class="grid grid-2">${schemasCard()}${policyCard()}</div>${drillsCard()}</div>`; }

  function backupsTable() {
    const u = UI; const { esc } = u; const rows = runs.filter((r) => state.type === 'all' || r.type === state.type);
    const chips = ['all', 'full', 'diff', 'incr', 'logical'].map((t) => `<button type="button" class="chip ${state.type === t ? 'is-active' : ''}" data-btype="${t}" aria-pressed="${state.type === t}">${t === 'all' ? 'All types' : TYPE[t].split(' (')[0]}</button>`).join('');
    return u.table([
      { key: 'id', label: 'Run', render: (r) => `<span class="mono">${r.id}</span>` },
      { key: 'type', label: 'Type', render: (r) => `<span class="strong">${esc(TYPE[r.type])}</span>` },
      { key: 'started', label: 'Started (ICT)', sortable: true, render: (r) => esc(r.started) },
      { key: 'dur', label: 'Duration', num: true, render: (r) => esc(r.dur) },
      { key: 'size', label: 'Size', num: true, render: (r) => esc(r.size) },
      { key: 'status', label: 'Status', render: (r) => (r.status === 'running' ? u.status('running') : r.status === 'failed' ? u.status('failed') : u.badge('Done', 'success', { dot: true })) },
      { key: 'verify', label: 'Verify', render: (r) => verifyBadge(r.verify) },
      { key: 'm', label: '', cls: 'col-actions', render: (r) => u.btn('Actions for ' + r.id, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-bk': r.id } }) },
    ], rows, { id: 'backups', compact: true, toolbar: `<div class="toolbar">${chips}<span class="grow"></span><span class="small muted">${rows.length} of ${runs.length} runs · last 4 days</span></div>`, footer: u.pagination(1, rows.length, 248) });
  }
  function backupsHtml() {
    const u = UI;
    return `<div class="stack" style="--gap:16px">
      ${u.callout('warning', 'Last verified full backup is 20 Dec 01:00', 'The differential from 21 Dec 01:00 failed verification. WAL archiving and the offsite copy are healthy, so RPO is unaffected.')}
      ${u.card({ title: 'Backup runs', sub: 'platform.backup_runs · pgBackRest and logical dumps', actions: u.btn('Run backup now', { variant: 'primary', icon: 'play', attrs: { id: 'bk-run' } }), flush: true, body: `<div id="bk-table">${backupsTable()}</div>` })}</div>`;
  }
  function runBackupConfirm(root) {
    const u = UI;
    const el = u.confirm({ title: 'Run a backup on pg-primary now?', confirmLabel: 'Run backup',
      body: `<div class="stack" style="--gap:10px"><p style="margin:0">Starts an on-demand backup. It uses extra I/O on pg-primary for about 5 to 12 minutes. POS selling and sync keep working, but report queries may be slower.</p>
        <div class="field"><label for="bk-type">Backup type</label><select class="select" id="bk-type"><option value="diff">Differential (about 2 GB, ~4 min)</option><option value="incr">Incremental (about 600 MB, ~1 min)</option><option value="full">Full (about 31 GB, ~12 min)</option><option value="logical">Logical dump of platform schema (~40 s)</option></select></div>
        <p class="small muted" style="margin:0">Affects all 109 active tenants indirectly through load. The copy is also pushed to Provider B.</p></div>`,
      onConfirm: () => { const t = (document.getElementById('bk-type') || {}).value || 'diff'; runs.unshift({ id: 'bk_0' + (424 + runs.length - 10), type: t, started: '21 Dec, 10:24', dur: 'running', size: '…', status: 'running', verify: 'none' }); const h = root.querySelector('#bk-table'); if (h) { h.innerHTML = backupsTable(); bindBackups(root); } } });
    return el;
  }
  function investigate(root) {
    const u = UI; const { esc } = u;
    const log = `02:10:03  verify start     stanza=kdng target=pg-replica-1 set=20261221-010000F_20261221-010000D
02:10:04  restore          repo1 -> /var/lib/postgresql/verify (38.4 GB)
02:13:51  restore complete
02:13:58  recovery start   target=immediate
02:14:21  pg_checksums     scanning 1,204,992 blocks
02:14:22  ERROR            checksum mismatch rel=pos.sale_items_pkey block=4821
02:14:22  verify exit      code=3`;
    const d = u.drawer({ title: 'Verification failure: pg-replica-1', sub: 'Run bk_0421 · Differential · 21 Dec 2026, 01:00 ICT', wide: true,
      body: `<div class="stack" style="--gap:14px">
        ${u.callout('warning', 'Likely scope: one index block', 'The mismatch is in an index (<code>pos.sale_items_pkey</code>), not table data. The primary passed its own checksum scan at 03:00. A <code>REINDEX CONCURRENTLY</code> on the replica copy is the probable fix.')}
        <div><div class="label" style="margin-bottom:6px">verify.log</div><pre class="codeblock">${esc(log)}</pre></div>
        <div><div class="label" style="margin-bottom:6px">Suggested next steps</div><ol class="proc"><li>Re-run verification against the 20 Dec full backup to confirm the base set is clean.</li><li>If it passes, re-run the 21 Dec differential. A repeat failure points at the backup, not the replica.</li><li>If it fails twice, take a new full backup and page on-call.</li></ol></div>
      </div>`,
      foot: `${u.btn('Close', { attrs: { 'data-close': true } })}${u.btn('Open related logs', { icon: 'terminal', attrs: { id: 'inv-logs' } })}${u.btn('Re-run verify', { variant: 'primary', icon: 'refresh', attrs: { id: 'inv-rerun' } })}` });
    d.querySelector('#inv-logs').addEventListener('click', () => { u.closeLayer(); location.hash = '#/logs'; });
    d.querySelector('#inv-rerun').addEventListener('click', () => { u.closeLayer(); setTimeout(() => rerun(), 300); });
  }
  function rerun() {
    UI.confirm({ title: 'Re-run verification on pg-replica-1?', confirmLabel: 'Re-run verify', body: 'Restores the latest differential into a scratch directory and runs a checksum scan. Takes about 5 minutes and does not touch live data.' });
  }
  function bindBackups(root) {
    const u = UI;
    root.querySelectorAll('[data-btype]').forEach((b) => b.addEventListener('click', () => { state.type = b.dataset.btype; root.querySelector('#bk-table').innerHTML = backupsTable(); bindBackups(root); }));
    root.querySelectorAll('[data-bk]').forEach((b) => b.addEventListener('click', () => {
      const r = runs.find((x) => x.id === b.dataset.bk);
      u.menu(b, [{ label: 'View log', icon: 'file', onClick: () => u.toast(`Opening pgBackRest log for ${r.id} (mockup)`) }, { label: 'Verify now', icon: 'check-circle', onClick: () => rerun() }, { label: 'Restore from this backup', icon: 'history', onClick: () => restoreWizard(root, r) }, 'sep',
        { label: 'Expire backup', icon: 'trash', danger: true, onClick: () => u.confirm({ title: `Expire backup ${r.id}?`, body: 'Removes it from the repository on both providers. Later differential and incremental backups that depend on it are expired too.', confirmLabel: 'Expire backup', danger: true, typeToConfirm: r.id, requireApproval: true, reason: true }) }]);
    }));
  }

  function restoresHtml() {
    const u = UI; const { esc } = u;
    const t = u.table([
      { key: 'id', label: 'Job', render: (r) => `<span class="mono">${r.id}</span>` },
      { key: 'scope', label: 'Scope', render: (r) => `<div class="strong">${esc(r.scope)}</div><div class="small muted">${esc(r.tenant)}</div>` },
      { key: 'pit', label: 'Point in time (ICT)', render: (r) => esc(r.pit) },
      { key: 'target', label: 'Target', render: (r) => `<span class="tag">${esc(r.target)}</span>` },
      { key: 'by', label: 'Requested by', render: (r) => `<div>${esc(r.by)}</div><div class="small muted">${esc(r.when)}</div>` },
      { key: 'status', label: 'Status', render: (r) => (r.status === 'done' ? u.badge('Done', 'success', { dot: true }) : r.status === 'running' ? `${u.status('running')}<div class="mt-2" style="width:110px">${u.progress(r.pct, 'info')}</div>` : u.status(r.status)) },
      { key: 'a', label: '', cls: 'nowrap', render: (r) => (r.status === 'awaiting approval' ? `<a class="btn btn--secondary btn--sm" href="#/approvals">Review request</a>` : r.status === 'done' && r.scope === 'Single tenant' ? u.btn('View diff', { size: 'sm', icon: 'branch', attrs: { 'data-diff': r.id } }) : '') },
    ], restores, { id: 'restores', compact: true });
    return `<div class="stack" style="--gap:16px">${u.callout('info', '1 restore awaits a second approver', 'rst_118 (BKK Care Pharmacy) was requested 18 min ago. Restores never write to production directly: every job lands on a scratch server first.')}
      ${u.card({ title: 'Restore jobs', sub: 'Every restore needs two Super Admins and a recorded reason', actions: u.btn('New restore', { variant: 'primary', icon: 'plus', attrs: { id: 'rs-new' } }), flush: true, body: t })}</div>`;
  }
  function restoreWizard(root, fromRun) {
    const u = UI; const { esc } = u; const tenants = D().tenants.filter((t) => t.status !== 'cancelled');
    const S = { step: 0, scope: 'tenant', tenant: 'sovann-mart', pit: '2026-12-21 09:30' };
    const labels = ['Scope', 'Point in time', 'Target', 'Review'];
    const d = u.drawer({ title: 'New restore', sub: fromRun ? `Started from backup ${esc(fromRun.id)}` : 'Restores are staged on a scratch server and need approval.', wide: true, body: '', foot: ' ' });
    const body = d.querySelector('.drawer__body'); const foot = d.querySelector('.drawer__foot');
    const paint = () => {
      let html = stepsHtml(S.step, labels);
      if (S.step === 0) html += `<div class="stack" style="--gap:10px"><label class="opt"><input type="radio" name="rs-scope" value="cluster" ${S.scope === 'cluster' ? 'checked' : ''}><div><div class="strong">Full cluster PITR</div><div class="small muted">Every tenant, platform and pos schemas. Disaster recovery only. Takes about 2 hours.</div></div></label>
        <label class="opt"><input type="radio" name="rs-scope" value="tenant" ${S.scope === 'tenant' ? 'checked' : ''}><div><div class="strong">Single tenant</div><div class="small muted">Recover one shop's rows (for example, deleted sales or products) without touching other tenants. Takes about 40 minutes.</div></div></label></div>`;
      if (S.step === 1) html += `<div class="form-grid">${S.scope === 'tenant' ? u.field({ label: 'Tenant', id: 'rs-ten', required: true, value: S.tenant, options: tenants.map((t) => ({ value: t.slug, label: `${t.name} (${t.slug})` })), full: true }) : u.field({ label: 'Tenant', id: 'rs-ten0', value: 'All tenants', full: true, hint: 'Full cluster restores include every tenant.' }).replace('<input', '<input disabled')}
        ${u.field({ label: 'Point in time (ICT)', id: 'rs-pit', required: true, mono: true, value: S.pit, hint: 'Recoverable window: 14 Dec 2026 01:00 to now (WAL archived to 38 s ago).' })}
        ${u.field({ label: 'Timezone', id: 'rs-tz', value: 'Asia/Phnom_Penh (UTC+7)', options: ['Asia/Phnom_Penh (UTC+7)', 'UTC'] })}</div>`;
      if (S.step === 2) html += `<div class="stack" style="--gap:14px">${u.callout('info', 'Target is always a scratch server first', 'Production is never overwritten directly. The scratch server is isolated, encrypted, and destroyed 24 h after the job finishes.')}
        <div class="form-grid">${u.field({ label: 'Target server', id: 'rs-tgt', value: 'scratch-restore-01 (ephemeral, Provider A)', options: ['scratch-restore-01 (ephemeral, Provider A)', 'scratch-restore-02 (ephemeral, Provider B)'], hint: 'Choose Provider B to test the offsite copy.' })}
        ${u.field({ label: 'Source repository', id: 'rs-src', value: 'repo1 (Provider A)', options: ['repo1 (Provider A)', 'repo2 (Provider B, offsite)'] })}</div></div>`;
      if (S.step === 3) {
        const t = D().findTenant(S.tenant);
        html += `<div class="stack" style="--gap:14px"><dl class="dl"><dt>Scope</dt><dd class="strong">${S.scope === 'tenant' ? 'Single tenant: ' + esc(t ? t.name : S.tenant) : 'Full cluster PITR'}</dd><dt>Point in time</dt><dd class="mono">${esc(S.pit)} ICT</dd><dt>Target</dt><dd><span class="tag">scratch-restore-01</span></dd><dt>Estimated time</dt><dd>${S.scope === 'tenant' ? 'About 40 minutes' : 'About 2 hours (RTO budget 4 h)'}</dd></dl>
          ${S.scope === 'tenant' ? `<div><div class="label" style="margin-bottom:8px">Single-tenant procedure</div><ol class="proc"><li><span><strong>Restore to scratch.</strong> pgBackRest restores the cluster to the chosen time on the scratch server.</span></li><li><span><strong>Extract the tenant's rows.</strong> Only rows where <code>tenant_id</code> matches are exported from the <code>pos</code> schema.</span></li><li><span><strong>Review the diff.</strong> A staff member compares restored rows with live data and picks what to bring back.</span></li><li><span><strong>Merge.</strong> Approved rows are inserted into production inside one transaction, with an audit entry.</span></li></ol></div>` : `<div><div class="label" style="margin-bottom:8px">Full cluster procedure</div><ol class="proc"><li><span><strong>Restore to scratch</strong> and replay WAL to the chosen time.</span></li><li><span><strong>Verify</strong> row counts and checksums against the last backup manifest.</span></li><li><span><strong>Promote</strong> only through the DR runbook, with a separate approval.</span></li></ol></div>`}
          ${u.callout('warning', 'Needs a second Super Admin', 'Nothing is restored until another Super Admin approves. Merging into production is a separate approval.')}</div>`;
      }
      body.innerHTML = html;
      foot.innerHTML = `${S.step ? u.btn('Back', { icon: 'chevron-left', attrs: { id: 'rs-back' } }) : u.btn('Cancel', { attrs: { 'data-close': true } })}${S.step < 3 ? u.btn('Next', { variant: 'primary', iconRight: 'chevron-right', attrs: { id: 'rs-next' } }) : u.btn('Request restore', { variant: 'primary', icon: 'history', attrs: { id: 'rs-go' } })}`;
      foot.querySelector('[data-close]')?.addEventListener('click', () => u.closeLayer());
      foot.querySelector('#rs-back')?.addEventListener('click', () => { S.step--; paint(); });
      foot.querySelector('#rs-next')?.addEventListener('click', () => { collect(); S.step++; paint(); });
      foot.querySelector('#rs-go')?.addEventListener('click', () => {
        const t = D().findTenant(S.tenant); const what = S.scope === 'tenant' ? (t ? t.name : S.tenant) : 'the full cluster';
        u.confirm({ title: `Restore ${what} to ${S.pit} ICT?`, body: `Stages ${what} on <strong>scratch-restore-01</strong>. Production is not modified until the merge step is approved separately.${S.scope === 'tenant' ? ' Affects one tenant only.' : ' Affects all 109 active tenants if later promoted.'}`, confirmLabel: 'Request restore', requireApproval: true, reason: true });
      });
    };
    const collect = () => { const g = (id) => body.querySelector(id); if (S.step === 0) S.scope = (body.querySelector('[name=rs-scope]:checked') || {}).value || S.scope; if (S.step === 1) { if (g('#rs-ten')) S.tenant = g('#rs-ten').value; S.pit = g('#rs-pit').value; } };
    paint();
  }
  function bindRestores(root) {
    root.querySelector('#rs-new')?.addEventListener('click', () => restoreWizard(root));
    root.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => UI.toast('Opening row diff for ' + b.dataset.diff + ' (mockup)')));
  }

  function storageHtml() {
    const u = UI; const { esc, fmt } = u; const T = D().tenants.slice().sort((a, b) => b.storageMB - a.storageMB);
    const quota = (t) => (D().plans.find((p) => p.id === t.plan).storageGB) * 1024;
    const growth = (t, i) => ({ 'mekong-hardware': 9.4, 'kampot-pepper-cafe': 6.1, 'snv-seafood': 7.8, 'sovann-mart': 4.2, 'phsar-thmey-electronics': 2.4, 'bkk-pharmacy': 1.9, 'riverside-noodle': 3.3, 'chantrea-cosmetics': 0, 'takhmao-phone': 0 }[t.slug] ?? (1.2 + (i % 5) * 0.7));
    const rows = (t) => Math.round(t.storageMB * 470);
    const total = T.reduce((a, t) => a + t.storageMB, 0);
    const top = T[0]; const fast = T.slice().sort((a, b) => growth(b, 0) - growth(a, 0))[0];
    const tbl = u.table([
      { key: 'n', label: 'Tenant', render: (t) => `<div class="cell-primary">${u.avatar(t.name, 'sm', true)}<div><div class="cell-primary__title">${esc(t.name)}</div><div class="cell-primary__sub">${esc(t.slug)} · ${esc(D().planName(t.plan))}</div></div></div>` },
      { key: 's', label: 'Storage', sortable: true, render: (t) => { const pct = (t.storageMB / quota(t)) * 100; return `<div class="stor"><div>${u.progress(Math.max(pct, 2), pct >= 75 ? 'warning' : '')}<div class="xs muted mt-2">${fmt.bytes(t.storageMB * 1048576)} of ${quota(t) / 1024} GB</div></div><span class="mono small">${pct.toFixed(1)}%</span></div>`; } },
      { key: 'r', label: 'Rows', num: true, render: (t) => fmt.num(rows(t)) },
      { key: 'g', label: 'Growth (30 d)', num: true, render: (t, i) => { const g = growth(t, i); return g ? `<span class="${g > 8 ? 'strong' : ''}" ${g > 8 ? 'style="color:var(--warning)"' : ''}>+${g.toFixed(1)}%</span>` : '<span class="muted">0%</span>'; } },
      { key: 'st', label: 'Status', render: (t) => u.status(t.status) },
      { key: 'go', label: '', cls: 'col-actions', render: () => u.icon('chevron-right', 'muted') },
    ], T, { id: 'storage', compact: true, rowAttrs: (t) => ({ 'data-href': '#/tenants/' + t.slug }), toolbar: `<div class="toolbar">${u.searchInput('Search tenants', 'st-q')}<span class="grow"></span><span class="small muted">Sorted by size, largest first</span></div>` });
    return `<div class="stack" style="--gap:16px"><div class="grid grid-3">
      ${u.kpi({ label: 'Tenant data (pos schema)', icon: 'database', value: fmt.bytes(total * 1048576), foot: `of 36.5 GB in pos · rest is indexes and WAL` })}
      ${u.kpi({ label: 'Largest tenant', icon: 'store', value: esc(top.name), foot: `${fmt.bytes(top.storageMB * 1048576)} · ${(top.storageMB / total * 100).toFixed(0)}% of tenant data` })}
      ${u.kpi({ label: 'Fastest growing (30 d)', icon: 'trend-up', value: esc(fast.name), foot: `+${growth(fast, 0).toFixed(1)}% · watch plan quota` })}</div>
      ${u.card({ title: 'Storage by tenant', sub: 'Measured from pg_total_relation_size per tenant, refreshed hourly', flush: true, body: tbl })}</div>`;
  }

  function migrationsHtml() {
    const u = UI; const { esc } = u;
    const t = u.table([
      { key: 'v', label: 'Version', render: (m) => `<span class="tag">${esc(m.v)}</span>` }, { key: 'name', label: 'Name', render: (m) => `<span class="mono small">${esc(m.name)}</span>` },
      { key: 'at', label: 'Applied at (ICT)', render: (m) => esc(m.at) }, { key: 'dur', label: 'Duration', num: true, render: (m) => esc(m.dur) }, { key: 'by', label: 'By', render: (m) => esc(m.by) },
      { key: 's', label: 'State', render: () => u.badge('Applied', 'success', { dot: true }) },
    ], migrations, { id: 'migs', compact: true });
    return `<div class="stack" style="--gap:16px">
      ${u.card({ title: 'Pending migration', sub: '1 migration is waiting for Production', actions: u.badge('Pending', 'warning', { dot: true }),
        body: `<div class="stack" style="--gap:12px"><div class="row row--between" style="align-items:flex-start;flex-wrap:wrap"><div><div class="row" style="--gap:8px"><span class="tag">${PENDING.v}</span><span class="mono strong">${esc(PENDING.name)}</span></div><div class="small muted mt-2">Adds a covering index for per-tenant report queries. Fixes the slowest query on System Health. Estimated ${PENDING.est}. No table lock.</div></div></div>
        <pre class="codeblock">${esc(PENDING.sql)}</pre>
        <div class="row row--between" style="flex-wrap:wrap;gap:12px"><div class="row" style="--gap:8px;flex-wrap:wrap"><span class="row" style="--gap:6px;color:var(--success)">${u.icon('check-circle')}<span class="strong">Applied on Staging ✓</span></span><span class="muted small">${esc(PENDING.stg)}</span></div>${u.btn('Run on Production', { variant: 'primary', icon: 'play', attrs: { id: 'mg-run' } })}</div></div>` })}
      ${u.card({ title: 'Applied migrations', sub: 'platform.schema_migrations · newest first', flush: true, body: t })}</div>`;
  }

  KDNG.page('database', {
    title: 'Database & Backups',
    render(params, query) {
      const u = UI; const tab = params[0] === 'backup' ? 'backups' : TABS.some((t) => t.id === query.tab) ? query.tab : 'overview';
      const panels = { overview: overviewHtml, backups: backupsHtml, restores: restoresHtml, storage: storageHtml, migrations: migrationsHtml };
      return `<div class="pg-database">
        ${u.pageHeader({ title: 'Database & Backups', desc: 'One PostgreSQL 16 cluster behind PgBouncer, with one replica. pgBackRest backups to a second provider. Targets: RPO ≤ 5 min, RTO ≤ 4 h.',
          actions: `${u.btn('New restore', { icon: 'history', attrs: { id: 'hd-restore' } })}${u.btn('Run backup now', { variant: 'primary', icon: 'play', attrs: { id: 'hd-backup' } })}` })}
        <div class="stack" style="--gap:16px">
          ${u.callout('danger', 'Backup verification failed on pg-replica-1 at 02:14 ICT', `Restore test of the 21 Dec differential exited with code 3. Last good verification: 20 Dec, 02:14 ICT. WAL archiving and the offsite copy are healthy; current RPO is 38 s. <div class="row mt-2" style="--gap:8px">${u.btn('Investigate', { size: 'sm', icon: 'search', attrs: { id: 'hd-inv' } })}${u.btn('Re-run verify', { size: 'sm', icon: 'refresh', attrs: { id: 'hd-rerun' } })}</div>`)}
          <div>${u.tabs('db', TABS.map((t) => (t.id === 'restores' ? { ...t, count: 2 } : t.id === 'migrations' ? { ...t, count: 1 } : t)), tab)}</div>
          ${TABS.map((t) => u.tabPanel('db', t.id, tab, panels[t.id]())).join('')}
        </div></div>`;
    },
    mount(root, params, query) {
      const u = UI;
      u.bindTabs(root);
      root.querySelector('#hd-inv').addEventListener('click', () => investigate(root));
      root.querySelector('#hd-rerun').addEventListener('click', rerun);
      root.querySelector('#hd-backup').addEventListener('click', () => runBackupConfirm(root));
      root.querySelector('#hd-restore').addEventListener('click', () => restoreWizard(root));
      root.querySelector('#bk-run')?.addEventListener('click', () => runBackupConfirm(root));
      bindBackups(root); bindRestores(root);
      u.bindTable(root, 'storage');
      root.querySelector('#st-q')?.addEventListener('input', (e) => { const v = e.target.value.toLowerCase(); root.querySelectorAll('#storage tbody tr').forEach((tr) => { tr.hidden = !tr.textContent.toLowerCase().includes(v); }); });
      root.querySelectorAll('[data-drill]').forEach((b) => b.addEventListener('click', () => u.toast(`${b.dataset.drill} scheduled on the ops calendar`)));
      root.querySelector('#mg-run')?.addEventListener('click', () => u.confirm({ title: `Run migration ${PENDING.v} on Production?`, danger: true, confirmLabel: 'Run on Production', typeToConfirm: PENDING.v,
        body: `Runs <code>CREATE INDEX CONCURRENTLY</code> on <code>pos.sale_items</code> (about ${PENDING.est}). <strong>Blast radius: all 109 active tenants.</strong> It takes no table lock, but I/O on pg-primary rises while it runs. A failed concurrent build leaves an invalid index that must be dropped.` }));
      if (params[0] === 'backup') runBackupConfirm(root);
    },
  });
})();
