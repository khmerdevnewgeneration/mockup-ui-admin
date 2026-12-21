/* Releases: POS app builds (staged rollout, adoption, crash-free) and backend deployments. */
(function () {
  KDNG.css('releases', `
.pg-releases [hidden] { display: none !important; }
.pg-releases .rel-roll { display: flex; align-items: center; gap: 8px; min-width: 150px; }
.pg-releases .rel-roll .progress { flex: 1; }
.pg-releases .rel-roll .num { min-width: 36px; text-align: right; font-size: var(--fs-sm); }
.pg-releases button.tag { cursor: pointer; }
.pg-releases button.tag:hover { border-color: var(--text-3); }
.pg-releases .rel-sec + .rel-sec { margin-top: 24px; }
.pg-releases h3 { font-size: var(--fs-md); font-weight: 600; margin: 0 0 10px; }
.pg-releases [lang="km"] { font-family: "Kantumruy Pro", system-ui, sans-serif; }
.pg-releases .rel-note { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: baseline; }
.pg-releases .rel-stages .segmented button[disabled] { opacity: .45; cursor: not-allowed; }
`);

  const u = window.UI; const { esc, fmt } = u; const D = KDNG.data;
  const LATEST = '1.8.2';
  const MIN_SUPPORTED = '1.7.0';
  const TOTAL_DEVICES = 538;
  const STAGES = [1, 10, 50, 100];
  const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

  /* last 14 days ending 21 Dec 2026 */
  const DAYS = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 11, 8 + i)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }));
  const curve = (from, to) => Array.from({ length: 14 }, (_, i) => Math.round(from + ((to - from) * (1 - Math.exp(-i / 3.5))) / (1 - Math.exp(-13 / 3.5))));

  /* Page-local mock data. Mutated by the rollout actions so the mockup feels live until reload. */
  const RELEASES = [
    { v: '1.9.0-beta.2', channel: 'beta', date: '2026-12-18', rollout: 10, paused: false, devices: 14, eligible: 54, crash: 98.9, force: false, rollbackTo: '1.8.2', blast: 14,
      notes: [['Offline', 'Sales made during an outage sync in order after reconnect. Duplicate receipts on retry are removed.'], ['KHQR', 'Payment status polls Bakong every 3 s with a 90 s timeout, then offers a manual check.'], ['Stock', 'Stock count sheets export to Excel from the Inventory screen.'], ['Fix', '58 mm receipt printers no longer cut off the footer line.']],
      km: 'ការកែលម្អការលក់ពេលគ្មានអ៊ីនធឺណិត និងការបង្ហាញស្ថានភាពទូទាត់ KHQR ឲ្យច្បាស់ជាងមុន។',
      adopt: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 6, 11, 14] },
    { v: '1.8.2', channel: 'stable', date: '2026-12-08', rollout: 100, paused: false, devices: 401, crash: 99.6, force: false, rollbackTo: '1.8.1', blast: 312,
      notes: [['Sync', 'Retry backoff caps at 5 min after long offline periods. Stops a burst of duplicate sync requests.'], ['Print', 'Receipt footer alignment fixed on 58 mm and 80 mm printers.'], ['Licence', 'Licence refresh runs at 00:30 ICT so midnight rollovers do not block sales.']],
      km: 'កែបញ្ហាការផ្ញើទិន្នន័យម្តងទៀតច្រើនដង និងការបោះពុម្ពវិក្កយបត្រ។', adopt: curve(12, 401) },
    { v: '1.8.1', channel: 'stable', date: '2026-11-24', rollout: 100, paused: false, devices: 79, crash: 99.2, force: false, rollbackTo: '1.8.0', blast: 79,
      notes: [['KHQR', 'Riel amounts round the same way as Bakong output.'], ['Stock', 'Transfer requests time out after 30 s instead of hanging.']],
      km: 'កែការបង្គត់ចំនួនប្រាក់រៀល និងការផ្ទេរស្តុក។', adopt: curve(290, 79) },
    { v: '1.8.0', channel: 'stable', date: '2026-11-02', rollout: 100, paused: false, devices: 22, crash: 98.7, force: false, rollbackTo: '1.7.4', blast: 22,
      notes: [['Tables', 'Table and kitchen ordering beta for Premium tenants.'], ['Roles', 'Custom roles with per-screen permissions.']],
      km: 'បន្ថែមការបញ្ជាទិញតាមតុ (ពិសោធន៍) និងតួនាទីផ្ទាល់ខ្លួន។', adopt: curve(150, 22) },
    { v: '1.7.4', channel: 'stable', date: '2026-10-12', rollout: 100, paused: false, devices: 22, crash: 99.0, force: false, rollbackTo: null, blast: 0,
      notes: [['Security', 'PIN lock re-checks the session every 5 min.'], ['Fix', 'Discount rounding for KHR totals.']],
      km: 'ពង្រឹងសុវត្ថិភាពសោ PIN និងការគណនាការបញ្ចុះតម្លៃ។', adopt: curve(120, 22) },
  ];

  const DEPLOYS = [
    { id: 'dp_01', svc: 'api', env: 'production', sha: '3f9a1c2', prev: 'b4d2a06', branch: 'main', by: 'Dara Kim', mins: 42, status: 'succeeded', sub: '2 instances' },
    { id: 'dp_02', svc: 'sync', env: 'production', sha: '8e02b7d', prev: '51c0f8a', branch: 'main', by: 'Vuthy Sok', mins: 372, status: 'succeeded', sub: 'Ingestion workers' },
    { id: 'dp_03', svc: 'worker', env: 'production', sha: '5c71e90', prev: '8e02b7d', branch: 'hotfix/rollup-throttle', by: 'Dara Kim', mins: 98, status: 'running', sub: 'pg-boss consumers' },
    { id: 'dp_04', svc: 'admin-api', env: 'production', sha: 'b4d2a06', prev: '7a3e1bd', branch: 'main', by: 'Sreyneang Phan', mins: 4320, status: 'succeeded', sub: 'Staff console API' },
    { id: 'dp_05', svc: 'mcp-gateway', env: 'production', sha: 'e19c3d8', prev: '0c7f2aa', branch: 'release/2026.12', by: 'Kimheng Tan', mins: 1500, status: 'succeeded', sub: 'AI tool access' },
    { id: 'dp_06', svc: 'api', env: 'staging', sha: '9d0f512', prev: '3f9a1c2', branch: 'feat/kh-tools', by: 'Kimheng Tan', mins: 25, status: 'succeeded', sub: 'staging-api' },
    { id: 'dp_07', svc: 'mcp-gateway', env: 'staging', sha: '0c3a7f9', prev: 'e19c3d8', branch: 'feat/tool-scopes', by: 'Kimheng Tan', mins: 130, status: 'failed', sub: 'Failed health check' },
  ];
  const BLAST = {
    api: 'All 123 tenants lose API calls for about 40 s.',
    sync: '538 devices sync through this service. Offline sales queue locally.',
    worker: 'Rollup and KHQR reconciliation jobs restart.',
    'admin-api': 'All 10 staff accounts lose the admin console for about 40 s.',
    'mcp-gateway': '19 Premium tenants with MCP access lose AI tool calls.',
  };

  const S = { tab: 'pos', ch: 'all', st: 'all', q: '', sort: 'date', bq: '', bEnv: 'all' };
  let rerenderPos = () => {};
  let rerenderDeploys = () => {};

  const relState = (r) => {
    if (r.paused) return { key: 'paused', html: u.badge('Paused', 'warning', { dot: true }) };
    if (r.rollout < 100) return { key: 'rolling', html: u.badge('Rolling out', 'info', { dot: true }) };
    if (r.v === LATEST) return { key: 'current', html: u.badge('Current', 'success', { dot: true }) };
    return { key: 'superseded', html: u.badge('Superseded', 'outline') };
  };
  const CH_TONE = { stable: 'success', beta: 'violet', canary: 'warning' };
  const chBadge = (c) => u.badge(c.charAt(0).toUpperCase() + c.slice(1), CH_TONE[c] || '');
  const rollBar = (pct, paused) => `<div class="rel-roll">${u.progress(pct, paused ? 'warning' : 'info')}<span class="num">${pct}%</span></div>`;
  const selectHtml = (id, label, opts, val) => `<label class="sr-only" for="${id}">${esc(label)}</label><select class="select select--sm" id="${id}" style="width:auto">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const setErr = (input, msg, hint = '') => {
    const f = input.closest('.field'); f.querySelectorAll('.error-text,.hint').forEach((n) => n.remove());
    const s = document.createElement('span');
    if (msg) { input.setAttribute('aria-invalid', 'true'); s.className = 'error-text'; s.innerHTML = u.icon('alert', 'icon--sm'); s.append(msg); }
    else { input.removeAttribute('aria-invalid'); s.className = 'hint'; s.textContent = hint; }
    s.id = input.id + '-msg'; input.setAttribute('aria-describedby', s.id); f.append(s);
    return !msg;
  };

  /* ---------- POS app table ---------- */
  const sorters = { date: (a, b) => b.date.localeCompare(a.date), devices: (a, b) => b.devices - a.devices, crash: (a, b) => a.crash - b.crash };
  const posRows = () => {
    const q = S.q.trim().toLowerCase();
    return RELEASES.filter((r) => (S.ch === 'all' || r.channel === S.ch) && (S.st === 'all' || relState(r).key === S.st) && (!q || r.v.toLowerCase().includes(q)))
      .sort(sorters[S.sort]);
  };
  const posTable = () => {
    const rows = posRows();
    const cols = [
      { key: 'v', label: 'Version', render: (r) => `<button type="button" class="tag" data-open="${esc(r.v)}" aria-label="Open details for ${esc(r.v)}">${esc(r.v)}</button>` },
      { key: 'channel', label: 'Channel', render: (r) => chBadge(r.channel) },
      { key: 'date', label: 'Released', render: (r) => `<span class="small">${fmt.date(r.date)}</span>` },
      { key: 'rollout', label: 'Rollout', render: (r) => rollBar(r.rollout, r.paused) },
      { key: 'devices', label: 'Adoption (devices)', num: true, render: (r) => `<span class="num">${fmt.num(r.devices)}</span>` },
      { key: 'crash', label: 'Crash-free', num: true, render: (r) => `<span class="num ${r.crash < 99 ? 'text-warning' : ''}">${r.crash.toFixed(1)}%</span>` },
      { key: 'status', label: 'Status', render: (r) => relState(r).html },
      { key: 'more', label: '', cls: 'col-actions', render: (r) => u.btn(`Actions for ${r.v}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-menu': r.v } }) },
    ];
    const sortLabel = { date: 'newest first', devices: 'most devices', crash: 'lowest crash-free first' }[S.sort];
    return `<div class="toolbar">${u.searchInput('Search versions…', 'rel-q')}
      ${selectHtml('rel-ch', 'Channel', [['all', 'All channels'], ['stable', 'Stable'], ['beta', 'Beta'], ['canary', 'Canary']], S.ch)}
      ${selectHtml('rel-st', 'Status', [['all', 'All statuses'], ['rolling', 'Rolling out'], ['paused', 'Paused'], ['current', 'Current'], ['superseded', 'Superseded']], S.st)}
      ${selectHtml('rel-sort', 'Sort', [['date', 'Sort: newest first'], ['devices', 'Sort: most devices'], ['crash', 'Sort: lowest crash-free']], S.sort)}
      <span class="grow"></span><span class="small muted">Sorted by ${sortLabel}</span></div>
      ${u.table(cols, rows, {
        id: 'rel-pos', compact: true,
        rowAttrs: (r) => ({ 'data-ver': r.v, class: 'is-clickable' }),
        emptyHtml: u.empty({ icon: 'rocket', title: 'No builds match these filters', body: 'Clear the search or set the channel back to All channels.' }),
        footer: u.pagination(rows.length ? 1 : 0, rows.length, rows.length),
      })}`;
  };

  /* ---------- backend table ---------- */
  const deployRows = () => {
    const q = S.bq.trim().toLowerCase();
    return DEPLOYS.filter((d) => (S.bEnv === 'all' || d.env === S.bEnv) && (!q || d.svc.includes(q) || d.branch.includes(q) || d.sha.startsWith(q)))
      .sort((a, b) => a.mins - b.mins);
  };
  const deployTable = () => {
    const rows = deployRows();
    const cols = [
      { key: 'svc', label: 'Service', render: (d) => `<div><div class="mono strong">${esc(d.svc)}</div><div class="small muted">${esc(d.sub)}</div></div>` },
      { key: 'sha', label: 'Git SHA', render: (d) => `<span class="mono">${esc(d.sha)}</span>` },
      { key: 'branch', label: 'Branch', render: (d) => `<span class="tag">${esc(d.branch)}</span>` },
      { key: 'by', label: 'Deployed by', render: (d) => `<div class="row" style="--gap:8px">${u.avatar(d.by, 'sm')}<span class="small">${esc(d.by)}</span></div>` },
      { key: 'env', label: 'Environment', render: (d) => d.env === 'production' ? u.badge('Production', 'brand') : u.badge('Staging', 'violet') },
      { key: 'mins', label: 'Deployed', render: (d) => `<span class="small">${fmt.ago(d.mins)}</span>` },
      { key: 'status', label: 'Status', render: (d) => u.status(d.status) },
      { key: 'rb', label: '', render: (d) => u.btn('Roll back', { variant: 'secondary', size: 'sm', icon: 'refresh', attrs: { 'data-redeploy': d.id, 'aria-label': `Roll back ${d.svc} in ${d.env}`, disabled: d.status === 'running' } }) },
      { key: 'more', label: '', cls: 'col-actions', render: (d) => u.btn(`More actions for ${d.svc}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-dmenu': d.id } }) },
    ];
    return `<div class="toolbar">${u.searchInput('Search service, branch or SHA…', 'dep-q')}
      ${selectHtml('dep-env', 'Environment', [['all', 'All environments'], ['production', 'Production'], ['staging', 'Staging']], S.bEnv)}
      <span class="grow"></span><span class="small muted">Newest first</span></div>
      ${u.table(cols, rows, {
        id: 'dep-tbl', compact: true,
        emptyHtml: u.empty({ icon: 'server', title: 'No deployments match', body: 'Try another service name, branch or SHA prefix.' }),
        footer: u.pagination(rows.length ? 1 : 0, rows.length, rows.length),
      })}`;
  };

  /* ---------- POS release drawer ---------- */
  const relBody = (r) => {
    const st = relState(r);
    const next = STAGES.find((s) => s > r.rollout) || 100;
    const eligibleNow = Math.round((TOTAL_DEVICES * r.rollout) / 100);
    const pausedNote = r.paused ? `<div class="callout callout--warning" style="margin-bottom:12px">${u.icon('pause')}<div><div class="callout__title">Rollout paused</div><div class="callout__body">No new devices receive ${esc(r.v)}. Devices that already have it keep it.</div></div></div>` : '';
    const advance = r.rollout >= 100 ? `<p class="small muted" style="margin:0">Rollout complete. Every eligible device has this build.</p>` : `
      <div class="rel-stages">
        <div class="field"><span class="label" id="adv-l">Advance to</span>
          <div class="segmented" role="group" aria-labelledby="adv-l">${STAGES.map((s) => `<button type="button" data-stage="${s}" aria-pressed="${s === next}" ${s <= r.rollout ? 'disabled' : ''}>${s}%</button>`).join('')}</div>
          <span class="hint">Stages: 1% → 10% → 50% → 100%. Moving to 100% asks for confirmation.</span>
        </div>
        <div class="row" style="margin-top:12px">${u.btn('Advance rollout', { variant: 'primary', icon: 'arrow-up', attrs: { 'data-advance': true } })}</div>
      </div>`;
    return `<div class="pg-releases">
      <div class="rel-sec row row--wrap" style="--gap:8px">${chBadge(r.channel)}${st.html}<span class="small muted">Released ${fmt.date(r.date)} · ${fmt.num(r.devices)} devices on this build · crash-free ${r.crash.toFixed(1)}%</span></div>
      <div class="rel-sec"><h3>Changelog</h3>
        <ul class="list list--compact">${r.notes.map(([t, txt]) => `<li class="rel-note"><span class="tag">${esc(t)}</span><span>${esc(txt)}</span></li>`).join('')}</ul>
        <p class="small muted" style="margin:12px 0 4px">Khmer summary</p>
        <p lang="km" style="margin:0">${esc(r.km)}</p>
      </div>
      <div class="rel-sec"><h3>Adoption</h3>
        ${u.lineChart([{ name: r.v, values: r.adopt }], DAYS, { h: 180, yFmt: (v) => fmt.num(Math.round(v)), title: `Devices on ${r.v} by day, last 14 days` })}
        <p class="small muted" style="margin:8px 0 0">Devices reporting this build from the POS heartbeat, last 14 days.</p>
      </div>
      <div class="rel-sec"><h3>Rollout</h3>
        ${pausedNote}
        <div class="row row--between" style="margin-bottom:8px"><span class="small">${r.rollout}% of eligible devices (about ${fmt.num(eligibleNow)})</span><span class="small muted">${r.paused ? 'Paused' : r.rollout < 100 ? 'Next stage ' + next + '%' : 'Complete'}</span></div>
        ${u.progress(r.rollout, r.paused ? 'warning' : 'info')}
        <div class="row row--wrap" style="margin:12px 0 16px">${r.rollout < 100 ? u.btn(r.paused ? 'Resume rollout' : 'Pause rollout', { icon: r.paused ? 'play' : 'pause', attrs: { 'data-pause': true } }) : ''}</div>
        ${advance}
      </div>
      <div class="rel-sec card danger-zone"><div class="card__body">
        <div class="danger-row row row--between" style="gap:16px;padding:8px 0"><div><div class="strong">Roll back</div><div class="small muted">Devices on ${esc(r.v)} ${r.rollbackTo ? 'move to ' + esc(r.rollbackTo) + ' at next launch' : 'have no earlier build to move to'}.</div></div>
          ${u.btn('Roll back', { variant: 'danger-ghost', icon: 'refresh', attrs: { 'data-rollback': true, disabled: !r.rollbackTo } })}</div>
        <div class="danger-row row row--between" style="gap:16px;padding:8px 0;border-top:1px solid var(--border)"><div><div class="strong">Force update</div><div class="small muted">Devices below ${esc(r.v)} must update before they can sell.</div></div>
          ${u.switchEl({ id: 'rel-force', checked: r.force, srLabel: `Force update to ${r.v}` })}</div>
      </div></div>
    </div>`;
  };

  function refreshAll(v) {
    rerenderPos();
    const d = document.querySelector(`.drawer[data-rel="${CSS.escape(v)}"]`);
    const r = RELEASES.find((x) => x.v === v);
    if (d && r) { d.querySelector('.drawer__body').innerHTML = relBody(r); bindRelease(d, r); }
  }
  function togglePause(r) {
    const was = r.paused; r.paused = !was; refreshAll(r.v);
    u.toast(`Rollout ${r.paused ? 'paused' : 'resumed'} for ${r.v}`, { undo: () => { r.paused = was; refreshAll(r.v); } });
  }
  function bindRelease(el, r) {
    const body = el.querySelector('.drawer__body');
    const next = STAGES.find((s) => s > r.rollout) || 100;
    let target = next;
    body.querySelectorAll('[data-stage]').forEach((b) => b.addEventListener('click', () => {
      target = +b.dataset.stage;
      body.querySelectorAll('[data-stage]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
    body.querySelector('[data-pause]')?.addEventListener('click', () => togglePause(r));
    body.querySelector('[data-advance]')?.addEventListener('click', () => {
      const from = r.rollout, to = target;
      const apply = () => { r.rollout = to; if (to >= 100) r.paused = false; refreshAll(r.v); };
      if (to === 100) {
        u.confirm({ title: `Advance ${r.v} to 100%?`, body: `Every eligible device gets ${esc(r.v)} at its next launch. About ${fmt.num(TOTAL_DEVICES - r.devices)} devices on other builds are included.`, confirmLabel: 'Advance to 100%', onConfirm: apply });
        return;
      }
      apply();
      u.toast(`${r.v} advanced from ${from}% to ${to}%`, { undo: () => { r.rollout = from; refreshAll(r.v); } });
    });
    body.querySelector('[data-rollback]')?.addEventListener('click', () => {
      u.confirm({
        title: `Roll back ${r.v}?`, danger: true, reason: true, confirmLabel: `Roll back to ${r.rollbackTo}`,
        body: u.callout('danger', `${fmt.num(r.blast)} devices will downgrade at next launch`, `Devices move from ${r.v} to ${r.rollbackTo}. Shops keep their local data. Offline devices downgrade when they reconnect.`),
      });
    });
    const sw = body.querySelector('#rel-force');
    sw?.addEventListener('change', () => {
      const want = sw.checked; sw.checked = !want; // revert until the change is confirmed
      if (want) {
        u.confirm({ title: `Force update to ${r.v}?`, danger: true, confirmLabel: 'Force update',
          body: `Devices below ${esc(r.v)} must update before they can sell. Devices that stay offline keep their current licence for 14 days.`,
          onConfirm: () => { r.force = true; refreshAll(r.v); } });
      } else {
        r.force = false; refreshAll(r.v);
        u.toast(`Force update is off for ${r.v}`, { undo: () => { r.force = true; refreshAll(r.v); } });
      }
    });
  }
  function openRelease(v) {
    const r = RELEASES.find((x) => x.v === v); if (!r) return;
    const el = u.drawer({ title: r.v, sub: `${esc(r.channel)} channel · released ${fmt.date(r.date)}`, body: relBody(r), wide: true });
    el.dataset.rel = r.v;
    bindRelease(el, r);
  }

  /* ---------- deployments ---------- */
  function rollbackDeploy(d) {
    const prod = d.env === 'production';
    const blast = prod ? (BLAST[d.svc] || 'Downstream services restart.') : 'Staging only. No shops are affected.';
    u.confirm({
      title: `Roll back ${d.svc} in ${d.env}?`, danger: prod, reason: true, confirmLabel: `Roll back to ${d.prev}`,
      body: u.callout(prod ? 'danger' : 'info', `${d.svc} moves from ${d.sha} to ${d.prev}`, esc(blast)),
      onConfirm: () => { const old = d.sha; d.sha = d.prev; d.prev = old; d.by = D.me.name; d.mins = 0; d.status = 'succeeded'; rerenderDeploys(); },
    });
  }

  function publishBody() {
    return `<div class="pg-releases"><form id="pub-form" novalidate>
      <div class="form-grid">
        <div class="field"><label for="pub-ver">Version<span class="req" aria-hidden="true">*</span></label>
          <input class="input input--mono" id="pub-ver" value="1.9.0-beta.3" required><span class="hint">Semver: MAJOR.MINOR.PATCH, optional -beta.N</span></div>
        <div class="field"><label for="pub-ch">Channel</label>
          <select class="select" id="pub-ch"><option value="stable">Stable</option><option value="beta" selected>Beta</option><option value="canary">Canary</option></select>
          <span class="hint">Beta and canary never reach shops on stable.</span></div>
        <div class="field"><label for="pub-min">Minimum supported version<span class="req" aria-hidden="true">*</span></label>
          <input class="input input--mono" id="pub-min" value="${MIN_SUPPORTED}" required><span class="hint">Devices below this must update before they can sell.</span></div>
        <div class="field"><span class="label" id="pub-stage-l">Staged rollout start</span>
          <div class="segmented" role="group" aria-labelledby="pub-stage-l" id="pub-stage">${STAGES.map((s) => `<button type="button" data-start="${s}" aria-pressed="${s === 1}">${s}%</button>`).join('')}</div>
          <span class="hint">Advance later from the release drawer.</span></div>
        <div class="field full"><label for="pub-target">Target tenants</label>
          <select class="select" id="pub-target"><option value="all">All tenants (123)</option><option value="plan">By plan</option><option value="allow">Allowlist</option></select></div>
        <fieldset class="field full" id="pub-plan-wrap" hidden style="border:0;padding:0;margin:0">
          <legend class="label" style="margin-bottom:6px">Plans</legend>
          <div class="row row--wrap" style="--gap:20px"><label class="checkbox"><input type="checkbox" checked> Starter (41)</label><label class="checkbox"><input type="checkbox" checked> Business (63)</label><label class="checkbox"><input type="checkbox"> Premium (19)</label></div>
        </fieldset>
        <div class="field full" id="pub-allow-wrap" hidden><label for="pub-allow">Tenant slugs</label>
          <textarea class="textarea input--mono" id="pub-allow" rows="2" placeholder="sovann-mart, kampot-pepper-cafe"></textarea><span class="hint">Comma-separated. Each slug must exist in Tenants.</span></div>
        <div class="field full"><label for="pub-en">Changelog (English)<span class="req" aria-hidden="true">*</span></label>
          <textarea class="textarea" id="pub-en" rows="5" placeholder="One line per change. Start with the area: Sync, KHQR, Print…"></textarea><span class="hint">Shown in the POS “What’s new” sheet after update.</span></div>
        <div class="field full"><label for="pub-km">Khmer summary</label>
          <textarea class="textarea" id="pub-km" lang="km" rows="3" placeholder="សរុបការផ្លាស់ប្តូរជាភាសាខ្មែរ"></textarea><span class="hint">Recommended. Support checks the Khmer text before production.</span></div>
        <label class="checkbox full" style="align-items:flex-start"><input type="checkbox" id="pub-stg" checked><span>Publish to Staging first<span class="hint" style="display:block">Staging uses fake data. Test on a staging POS before you promote.</span></span></label>
      </div></form></div>`;
  }
  function openPublish() {
    const foot = `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Publish to Staging', { variant: 'primary', icon: 'send', attrs: { id: 'pub-go' } })}`;
    const el = u.drawer({ title: 'Publish release', sub: 'Builds go to Staging first, then to a staged production rollout.', body: publishBody(), foot, wide: true });
    const $ = (s) => el.querySelector(s);
    const ver = $('#pub-ver'), min = $('#pub-min'), en = $('#pub-en');
    let start = 1;
    $('#pub-target').addEventListener('change', (e) => {
      $('#pub-plan-wrap').hidden = e.target.value !== 'plan';
      $('#pub-allow-wrap').hidden = e.target.value !== 'allow';
    });
    el.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
      start = +b.dataset.start;
      el.querySelectorAll('[data-start]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
    ver.addEventListener('input', () => { const v = ver.value.trim(); if (!v) return; setErr(ver, SEMVER.test(v) ? '' : 'Use semver, for example 1.9.0 or 1.9.0-beta.3', 'Semver: MAJOR.MINOR.PATCH, optional -beta.N'); });
    min.addEventListener('input', () => setErr(min, SEMVER.test(min.value.trim()) ? '' : 'Use semver, for example 1.7.0', 'Devices below this must update before they can sell.'));
    $('#pub-stg').addEventListener('change', (e) => { $('#pub-go').lastChild.textContent = e.target.checked ? 'Publish to Staging' : 'Publish to production'; });
    $('#pub-go').addEventListener('click', () => {
      const v = ver.value.trim(), m = min.value.trim();
      const okVer = setErr(ver, !SEMVER.test(v) ? 'Use semver, for example 1.9.0 or 1.9.0-beta.3' : RELEASES.some((r) => r.v === v) ? `${v} already exists. Versions are never reused.` : '', 'Semver: MAJOR.MINOR.PATCH, optional -beta.N');
      const okMin = setErr(min, SEMVER.test(m) ? '' : 'Use semver, for example 1.7.0', 'Devices below this must update before they can sell.');
      const okEn = !!en.value.trim();
      if (!okEn) { en.setAttribute('aria-invalid', 'true'); en.focus(); }
      else en.removeAttribute('aria-invalid');
      if (!okVer) ver.focus(); else if (!okMin) min.focus();
      if (!okVer || !okMin || !okEn) return;
      if ($('#pub-stg').checked) {
        u.closeLayer();
        u.toast(`${v} published to Staging. Test on a staging POS before you promote.`);
      } else {
        const n = Math.round((TOTAL_DEVICES * start) / 100);
        u.confirm({ title: `Publish ${v} to production?`, confirmLabel: `Publish ${v}`,
          body: `Rollout starts at ${start}% of eligible devices (about ${fmt.num(n)} devices). Devices pick the build up at their next launch.`,
          onConfirm: () => {} });
      }
    });
  }

  KDNG.page('releases', {
    title: 'Releases',
    render(params, query) {
      if (query.tab === 'pos' || query.tab === 'backend') S.tab = query.tab;
      const attention = [
        u.callout('warning', '123 devices run builds older than 1.8.2', '79 on 1.8.1, 22 on 1.8.0 and 22 on 1.7.4. Force update is off, so they keep selling until they reconnect.'),
        u.callout('danger', 'mcp-gateway failed its health check on staging', 'Deploy 0c3a7f9 (feat/tool-scopes) by Kimheng Tan, 2 h ago. Production is on e19c3d8 and unaffected.'),
        u.callout('info', '1.9.0-beta.2 holds at 10%', 'Crash-free is 98.9% on 14 devices. Stable promotion needs 99.5% for 48 h.'),
      ].join('');
      const outdated = RELEASES.filter((r) => r.v !== LATEST && r.channel === 'stable').reduce((a, r) => a + r.devices, 0);
      const onLatest = RELEASES.find((r) => r.v === LATEST).devices;
      const kpis = `<div class="grid grid-4">
        ${u.kpi({ label: 'Devices on latest (1.8.2)', icon: 'monitor', value: `${fmt.num(onLatest)}<span class="muted" style="font-size:15px"> / ${fmt.num(TOTAL_DEVICES)}</span>`, foot: `${Math.round((onLatest / TOTAL_DEVICES) * 100)}% of devices` })}
        ${u.kpi({ label: 'Outdated devices', icon: 'alert', value: fmt.num(outdated), foot: '79 on 1.8.1 · 44 on 1.8.0 or 1.7.4' })}
        ${u.kpi({ label: 'Crash-free sessions (7 d)', icon: 'activity', value: '99.4%', delta: 0.3, deltaLabel: 'pts vs last week', spark: [99.1, 99.2, 99.0, 99.3, 99.3, 99.2, 99.4], tone: 'success' })}
        ${u.kpi({ label: 'Minimum supported version', icon: 'lock', value: MIN_SUPPORTED, foot: '0 devices below it' })}
      </div>`;
      const tabs = u.tabs('rel', [
        { id: 'pos', label: 'POS app', icon: 'rocket', count: RELEASES.length },
        { id: 'backend', label: 'Backend deployments', icon: 'server', count: DEPLOYS.length },
      ], S.tab === 'backend' ? 'backend' : 'pos');
      return `${u.pageHeader({ title: 'Releases',
        desc: 'POS builds ship as staged rollouts to shops. Backend services deploy from git and roll back in one step.',
        actions: `<a class="btn btn--primary" href="#/releases/new">${u.icon('plus')}Publish release</a>` })}
        <div class="pg-releases"><div class="stack" style="--gap:16px">
          <div class="stack" style="--gap:8px">${attention}</div>
          ${kpis}
          ${tabs}
          ${u.tabPanel('rel', 'pos', S.tab === 'backend' ? 'backend' : 'pos', u.card({ flush: true, body: `<div data-slot="pos">${posTable()}</div>` }))}
          ${u.tabPanel('rel', 'backend', S.tab === 'backend' ? 'backend' : 'pos', u.card({ flush: true, body: `<div data-slot="deploys">${deployTable()}</div>` }))}
        </div></div>`;
    },
    mount(root, params) {
      const posSlot = root.querySelector('[data-slot="pos"]');
      const depSlot = root.querySelector('[data-slot="deploys"]');
      u.bindTabs(root, (id) => { S.tab = id; });
      rerenderPos = () => {
        posSlot.innerHTML = posTable();
        bindPos();
      };
      rerenderDeploys = () => {
        depSlot.innerHTML = deployTable();
        bindDeploys();
      };
      function bindPos() {
        const q = posSlot.querySelector('#rel-q');
        q?.addEventListener('input', () => { S.q = q.value; const pos = q.selectionStart; rerenderPos(); const again = posSlot.querySelector('#rel-q'); again.focus(); again.setSelectionRange(pos, pos); });
        posSlot.querySelector('#rel-ch')?.addEventListener('change', (e) => { S.ch = e.target.value; rerenderPos(); });
        posSlot.querySelector('#rel-st')?.addEventListener('change', (e) => { S.st = e.target.value; rerenderPos(); });
        posSlot.querySelector('#rel-sort')?.addEventListener('change', (e) => { S.sort = e.target.value; rerenderPos(); });
        u.bindTable(posSlot, 'rel-pos');
      }
      function bindDeploys() {
        const q = depSlot.querySelector('#dep-q');
        q?.addEventListener('input', () => { S.bq = q.value; const pos = q.selectionStart; rerenderDeploys(); const again = depSlot.querySelector('#dep-q'); again.focus(); again.setSelectionRange(pos, pos); });
        depSlot.querySelector('#dep-env')?.addEventListener('change', (e) => { S.bEnv = e.target.value; rerenderDeploys(); });
        u.bindTable(depSlot, 'dep-tbl');
      }
      bindPos();
      bindDeploys();

      /* delegated row actions; slots persist across re-renders so bind once here */
      posSlot.addEventListener('click', (e) => {
        const open = e.target.closest('[data-open]');
        if (open) { openRelease(open.dataset.open); return; }
        const more = e.target.closest('[data-menu]');
        if (more) {
          const r = RELEASES.find((x) => x.v === more.dataset.menu);
          const items = [
            { label: 'Open details', icon: 'list', onClick: () => openRelease(r.v) },
            ...(r.rollout < 100 ? [{ label: r.paused ? 'Resume rollout' : 'Pause rollout', icon: r.paused ? 'play' : 'pause', onClick: () => togglePause(r) }] : []),
            'sep',
            { label: 'Copy version', icon: 'copy', onClick: () => u.toast(`Copied ${r.v}`) },
          ];
          u.menu(more, items);
          return;
        }
        const tr = e.target.closest('tr[data-ver]');
        if (tr && !e.target.closest('button,a,input,label')) openRelease(tr.dataset.ver);
      });
      depSlot.addEventListener('click', (e) => {
        const rb = e.target.closest('[data-redeploy]');
        if (rb) { const d = DEPLOYS.find((x) => x.id === rb.dataset.redeploy); if (d) rollbackDeploy(d); return; }
        const more = e.target.closest('[data-dmenu]');
        if (more) {
          const d = DEPLOYS.find((x) => x.id === more.dataset.dmenu);
          u.menu(more, [
            { label: 'View logs for this service', icon: 'terminal', onClick: () => (location.hash = '#/logs') },
            { label: 'Copy git SHA', icon: 'copy', onClick: () => u.toast(`Copied ${d.sha}`) },
            'sep',
            { label: 'Roll back', icon: 'refresh', danger: true, onClick: () => rollbackDeploy(d) },
          ]);
        }
      });

      if (params[0] === 'new') openPublish();
    },
  });
})();
