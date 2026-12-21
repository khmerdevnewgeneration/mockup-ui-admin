/* Features & Plans: the switchboard for what every POS tenant gets. */
KDNG.css('features', `
.pg-features .rng { width: 100%; accent-color: var(--brand); height: 24px; }
.pg-features .num-in { width: 84px; height: 28px; text-align: center; padding: 0 6px; }
.pg-features .num-in--wide { width: 96px; }
.pg-features .savebar { position: sticky; bottom: 16px; z-index: 5; display: flex; align-items: center; gap: 12px; padding: 10px 16px; margin-top: 16px; background: var(--surface); border: 1px solid var(--brand); border-radius: var(--r); box-shadow: var(--shadow-md); }
.pg-features .grp td { background: var(--surface-2); font-size: var(--fs-xs); font-weight: 600; color: var(--text-3); text-transform: uppercase; letter-spacing: .04em; height: 30px; text-align: left !important; }
.pg-features .sect { padding: 18px 0; border-top: 1px solid var(--border); }
.pg-features .sect:first-child { border-top: 0; padding-top: 0; }
.pg-features .sect > h3 { font-size: var(--fs-md); margin: 0 0 4px; }
.pg-features .sect > .sub { color: var(--text-3); font-size: var(--fs-sm); margin-bottom: 12px; }
.pg-features .chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pg-features .chips .chip { border-style: solid; height: 28px; }
.pg-features .envcol { border: 1px solid var(--border); border-radius: var(--r); padding: 12px 14px; background: var(--surface-2); }
.pg-features .envcol h4 { margin: 0 0 6px; font-size: var(--fs-sm); display: flex; align-items: center; justify-content: space-between; }
.pg-features .eval { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; counter-reset: ev; }
.pg-features .eval li { counter-increment: ev; display: grid; grid-template-columns: 24px 1fr; gap: 10px; align-items: start; font-size: var(--fs-sm); }
.pg-features .eval li::before { content: counter(ev); width: 22px; height: 22px; border-radius: 50%; background: var(--brand-soft); color: var(--brand-text); font-weight: 600; display: grid; place-items: center; font-size: var(--fs-xs); }
.pg-features .rcard { display: flex; flex-direction: column; gap: 12px; }
.pg-features .stages { display: flex; gap: 4px; align-items: center; font-size: var(--fs-xs); color: var(--text-3); }
.pg-features .stages span { padding: 2px 8px; border-radius: var(--r-sm); border: 1px solid var(--border); }
.pg-features .stages span.is-done { background: var(--brand-soft); color: var(--brand-text); border-color: transparent; }
.pg-features .stages span.is-next { border-color: var(--brand); color: var(--brand-text); }
.pg-features .radio-card { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--r); cursor: pointer; }
.pg-features .radio-card:has(input:checked) { border-color: var(--brand); background: var(--brand-soft); }
.pg-features .radio-card input { margin-top: 3px; accent-color: var(--brand); }
.pg-features .lockic { display: inline-flex; align-items: center; gap: 6px; color: var(--text-3); font-size: var(--fs-sm); }
.pg-features .rm { border: 0; background: transparent; color: var(--text-3); cursor: pointer; padding: 0 0 0 4px; display: inline-flex; }
.pg-features .rm:hover { color: var(--danger); }
.pg-features .diff { color: var(--warning); font-weight: 600; }
`);

(function () {
  const D = KDNG.data; const u = UI; const { esc, icon, fmt } = u;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const PLAN_IDS = ['starter', 'business', 'premium'];
  const REGIONS = ['Phnom Penh', 'Siem Reap', 'Battambang', 'Kampot', 'Kep', 'Preah Sihanouk', 'Kampong Cham', 'Kandal'];
  const CATS = ['Core', 'Payments', 'Inventory', 'Reports', 'Team', 'F&B', 'Growth', 'Integrations', 'Compliance'];
  const CAT_PREFIX = { Core: 'pos', Payments: 'payments', Inventory: 'inventory', Reports: 'reports', Team: 'roles', 'F&B': 'fnb', Growth: 'growth', Integrations: 'integrations', Compliance: 'compliance' };
  const TODAY = new Date('2026-12-21T09:00:00+07:00');
  const daysLeft = (iso) => Math.ceil((new Date(iso) - TODAY) / 864e5);
  const tname = (slug) => (D.findTenant(slug) || { name: slug }).name;

  /* ---------- page state (survives re-render) ---------- */
  const S = { tab: 'flags', q: '', cat: '', st: '', ovQ: '', ovFeature: '' };

  const RULES = {
    'loyalty.points': { regions: ['Phnom Penh', 'Siem Reap', 'Kampot'], minVersion: '1.8.0', allow: ['sovann-mart', 'riverside-noodle'], deny: ['bkk-pharmacy'] },
    'payments.aba_payway': { regions: ['Phnom Penh', 'Siem Reap'], minVersion: '1.8.1', allow: ['sovann-mart', 'kampot-pepper-cafe'], deny: [] },
    'ai.mcp_server': { regions: ['Phnom Penh', 'Kampot', 'Preah Sihanouk'], minVersion: '1.8.2', allow: ['kampot-pepper-cafe', 'mekong-hardware'], deny: [] },
    'fnb.table_ordering': { regions: ['Phnom Penh', 'Preah Sihanouk', 'Kep', 'Kampot'], minVersion: '1.8.0', allow: ['snv-seafood'], deny: ['kep-crab-shack'] },
  };
  const F = D.features.map((f) => ({ ...clone(f), on: f.status !== 'planned',
    rules: { regions: f.rollout >= 100 ? REGIONS.slice() : [], minVersion: '1.7.0', allow: [], deny: [], ...(RULES[f.key] || {}) } }));
  const findF = (k) => F.find((f) => f.key === k);

  const O = [
    { id: 1, tenant: 'kampot-pepper-cafe', feature: 'ai.mcp_server', value: true, reason: 'Design partner for MCP beta; agreed with owner Lina Meas', by: 'Sreyneang Phan', expires: '2027-03-31' },
    { id: 2, tenant: 'mekong-hardware', feature: 'loyalty.points', value: false, reason: 'Owner asked to hold: runs own paper card scheme until Q1', by: 'Rachana Heng', expires: null },
    { id: 3, tenant: 'snv-seafood', feature: 'fnb.table_ordering', value: true, reason: 'Pilot of kitchen display in the Ochheuteal branch', by: 'Kimheng Tan', expires: '2027-01-31' },
    { id: 4, tenant: 'sovann-mart', feature: 'payments.aba_payway', value: true, reason: 'ABA merchant contract signed 14 Dec, early access', by: 'Kimheng Tan', expires: '2027-01-15' },
    { id: 5, tenant: 'angkor-fresh-bakery', feature: 'reports.advanced', value: true, reason: 'Goodwill after 2-day sync outage (ticket #1019)', by: 'Rachana Heng', expires: '2026-12-31' },
    { id: 6, tenant: 'riverside-noodle', feature: 'inventory.multi_branch', value: true, reason: 'Opening second branch in Toul Kork in January', by: 'Bopha Ouk', expires: '2027-02-28' },
    { id: 7, tenant: 'bkk-pharmacy', feature: 'payments.aba_payway', value: false, reason: 'Account past due: no new payment gateways', by: 'Bopha Ouk', expires: '2027-01-05' },
    { id: 8, tenant: 'btb-rice-supply', feature: 'roles.custom', value: true, reason: 'Needs separate roles for weighbridge clerks', by: 'Piseth Long', expires: '2027-06-30' },
  ];
  let ovId = 100;
  const ovCount = (k) => O.filter((o) => o.feature === k).length;

  const R = [
    { key: 'payments.aba_payway', from: 25, to: 50, date: '2026-12-23', state: 'running', metric: 'Error rate', limit: 2, cur: 0.4, p95: 412, owner: 'Kimheng Tan', note: 'Business and Premium shops in Phnom Penh and Siem Reap' },
    { key: 'loyalty.points', from: 15, to: 30, date: '2026-12-28', state: 'running', metric: 'Error rate', limit: 2, cur: 0.9, p95: 238, owner: 'Kimheng Tan', note: 'Waiting on points-expiry job to finish backfill' },
    { key: 'fnb.table_ordering', from: 40, to: 60, date: '2027-01-04', state: 'running', metric: 'Error rate', limit: 2, cur: 1.7, p95: 655, owner: 'Dara Kim', note: 'Kitchen display reconnect errors are close to the guardrail' },
    { key: 'ai.mcp_server', from: 10, to: 25, date: '2027-01-06', state: 'paused', metric: 'Error rate', limit: 2, cur: 2.4, p95: 1180, owner: 'Sreyneang Phan', note: 'Auto-paused 19 Dec 16:42 ICT: OAuth token refresh failures' },
  ];
  const STAGES = [5, 10, 25, 50, 75, 100];

  const EXPO_FIX = { 'loyalty.points': [23, 84] };
  function expo(f) {
    if (EXPO_FIX[f.key]) return EXPO_FIX[f.key].map((v) => Math.round((v * f.rollout) / 15));
    const tn = D.plans.filter((p) => f.plans[p.id]).reduce((a, p) => a + p.tenants, 0);
    const t = Math.round((tn * f.rollout) / 100);
    return [t, Math.round(t * 4.4)];
  }
  const DEPS = { 'ai.mcp_server': ['api.webhooks', 'reports.advanced'], 'payments.aba_payway': ['payments.khqr'], 'fnb.table_ordering': ['pos.checkout'], 'loyalty.points': ['pos.checkout'], 'einvoice.gdt': ['reports.advanced'], 'accounting.export': ['reports.advanced'], 'inventory.multi_branch': ['inventory.purchases'], 'api.webhooks': ['pos.checkout'] };
  const requiredBy = (k) => Object.keys(DEPS).filter((x) => DEPS[x].includes(k));

  function history(f) {
    const base = {
      'loyalty.points': [['brand', 'Rollout raised 10% → 15% by Kimheng Tan', 3000], ['info', 'Tenant override: Mekong Hardware forced off by Rachana Heng', 9400], ['brand', 'Promoted Planned → Beta by Sreyneang Phan', 31000], ['', 'Created on Staging by Kimheng Tan', 60000]],
      'ai.mcp_server': [['warning', 'Rollout paused at 10% by guardrail (error rate 2.4%)', 2800], ['brand', 'Tenant override: Kampot Pepper Café forced on by Sreyneang Phan', 12], ['brand', 'Promoted Planned → Beta by Sreyneang Phan', 20000], ['', 'Created on Staging by Kimheng Tan', 52000]],
      'payments.aba_payway': [['brand', 'Rollout raised 10% → 25% by Kimheng Tan', 7200], ['info', 'Starter plan default set to off by Bopha Ouk', 18000], ['brand', 'Promoted Planned → Beta by Kimheng Tan', 43000], ['', 'Created on Staging by Kimheng Tan', 80000]],
    }[f.key];
    if (base) return base;
    const h = [];
    if (f.status === 'ga') h.push(['success', 'Promoted Beta → GA by Sreyneang Phan', 120000]);
    if (f.status === 'beta') h.push(['brand', `Rollout set to ${f.rollout}% by Kimheng Tan`, 14000]);
    h.push(['', 'Created on Staging by Kimheng Tan', 200000]);
    return h;
  }

  /* ---------- evaluation (mirrors the explainer) ---------- */
  function evalFor(f, slug) {
    const t = D.findTenant(slug);
    if (!f.on) return ['Off', 'kill switch'];
    const o = O.find((x) => x.feature === f.key && x.tenant === slug);
    if (o) return [o.value ? 'On' : 'Off', 'tenant override'];
    if (f.rules.deny.includes(slug)) return ['Off', 'denylist'];
    if (f.rules.allow.includes(slug)) return ['On', 'allowlist'];
    if (f.rules.regions.length && !f.rules.regions.includes(t.region)) return ['Off', 'region targeting'];
    const bucket = [...(slug + f.key)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100, 7);
    if (bucket >= f.rollout) return ['Off', `rollout (${f.rollout}%)`];
    return [f.plans[t.plan] ? 'On' : 'Off', 'plan default'];
  }

  const planMinis = (f) => `<span class="row" style="--gap:4px">${PLAN_IDS.map((p) => u.badge(p[0].toUpperCase(), f.plans[p] ? 'success' : 'outline').replace('<span class="badge', `<span data-tip="${esc(D.planName(p))}: ${f.plans[p] ? 'included' : 'not included'}" class="badge`)).join('')}</span>`;
  const LBL = { planned: 'Planned', beta: 'Beta', ga: 'GA', deprecated: 'Deprecated' };

  /* ======================= FLAGS TAB ======================= */
  function flagsToolbar() {
    return `<div class="toolbar">${u.searchInput('Search name or key…', 'ft-q').replace('<input', `<input value="${esc(S.q)}"`)}
      <select class="select select--sm" id="ft-cat" aria-label="Filter by category" style="width:160px"><option value="">All categories</option>${CATS.filter((c) => F.some((f) => f.category === c)).map((c) => `<option ${S.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <select class="select select--sm" id="ft-st" aria-label="Filter by status" style="width:140px"><option value="">All statuses</option>${[['ga', 'GA'], ['beta', 'Beta'], ['planned', 'Planned']].map(([v, l]) => `<option value="${v}" ${S.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <span class="grow"></span><span class="muted small" id="ft-count"></span></div>`;
  }
  function flagsTable(root) {
    const q = S.q.trim().toLowerCase();
    const rows = F.filter((f) => (!S.cat || f.category === S.cat) && (!S.st || f.status === S.st) && (!q || f.name.toLowerCase().includes(q) || f.key.includes(q)));
    const cols = [
      { key: 'name', label: 'Feature', sortable: true, render: (f) => `<div class="cell-primary__title">${esc(f.name)}</div><div><span class="tag">${esc(f.key)}</span></div>`, cls: 'ft-name' },
      { key: 'category', label: 'Category', render: (f) => esc(f.category) },
      { key: 'status', label: 'Status', render: (f) => u.status(f.status === 'ga' ? 'GA' : f.status) },
      { key: 'plans', label: 'Plans', render: planMinis },
      { key: 'rollout', label: 'Rollout', width: '150px', render: (f) => `<div class="row" style="--gap:8px"><div class="grow">${u.progress(f.rollout, 'brand')}</div><span class="small num" style="width:34px;text-align:right">${f.rollout}%</span></div>` },
      { key: 'ov', label: 'Overrides', num: true, render: (f) => (ovCount(f.key) ? `<span class="strong">${ovCount(f.key)}</span>` : '<span class="muted">0</span>') },
      { key: 'kill', label: 'Global kill switch', render: (f) => f.locked
        ? `<span class="lockic" tabindex="0" data-tip="Core feature: checkout must always work, so it cannot be killed.">${icon('lock', 'icon--sm')}Locked</span>`
        : `<div class="row" style="--gap:8px">${u.switchEl({ id: 'kill-' + f.key, checked: f.on, srLabel: `Global kill switch for ${f.name}` })}<span class="small ${f.on ? '' : 'muted'}">${f.on ? 'Live' : 'Killed'}</span></div>` },
      { key: 'm', label: '', cls: 'col-actions', render: (f) => u.btn(`Actions for ${f.name}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-menu': f.key } }) },
    ];
    const el = root.querySelector('#ft-tbl');
    el.innerHTML = u.table(cols, rows, { id: 'ft-table', rowAttrs: (f) => ({ 'data-href': '#/features/' + f.key }), emptyHtml: u.empty({ icon: 'flag', title: 'No features match', body: 'Clear the search or filters to see all flags.' }) });
    root.querySelector('#ft-count').textContent = `${rows.length} of ${F.length} features · sorted by category`;
    u.bindTable(root, 'ft-table');
    el.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const f = findF(b.dataset.menu); u.menu(b, [
      { label: 'Open details', icon: 'sliders', onClick: () => { location.hash = '#/features/' + f.key; } },
      { label: 'Copy key', icon: 'copy', onClick: () => { try { navigator.clipboard.writeText(f.key); } catch (x) { /* file:// */ } u.toast('Copied ' + f.key); } },
      { label: 'View tenant overrides', icon: 'users', onClick: () => { S.tab = 'overrides'; S.ovFeature = f.key; location.hash = '#/features?tab=overrides'; } },
      { label: 'Add tenant override', icon: 'plus', onClick: () => openOverride(f.key) },
    ]); }));
    el.querySelectorAll('input[id^="kill-"]').forEach((inp) => inp.addEventListener('change', () => onKill(root, findF(inp.id.slice(5)), inp)));
  }
  function onKill(root, f, inp) {
    const [tn, dv] = expo(f);
    const setOn = (v) => { f.on = v; flagsTable(root); };
    if (inp.checked) { setOn(true); u.toast(`${f.name} is live again`, { undo: () => setOn(false) }); return; }
    inp.checked = true; // stay on until confirmed
    if (KDNG.env === 'production') {
      u.confirm({ title: `Kill “${f.name}” on Production`, danger: true, confirmLabel: 'Kill feature', reason: true,
        body: `<p><strong>Disables ${esc(f.name)} for ${tn} tenants / ${dv} devices.</strong> Devices pick this up at their next licence refresh (within 15 minutes). Data already created is kept.</p><p class="muted small mt-2">Key: <code>${esc(f.key)}</code>. Tenant overrides do not bypass the kill switch.</p>`,
        onConfirm: () => { setOn(false); u.toast(`${f.name} killed on Production`, { undo: () => setOn(true) }); } });
    } else { setOn(false); u.toast(`${f.name} switched off on Staging`, { undo: () => setOn(true) }); }
  }

  function flagsPanel() {
    const attn = F.filter((f) => !f.on && !f.locked && f.status !== 'planned').length;
    const hot = R.filter((r) => r.cur >= r.limit * 0.8).length;
    return `${hot ? `<div style="margin-bottom:16px">${u.callout('warning', `${hot} rollout${hot > 1 ? 's are' : ' is'} near or past the error guardrail`, 'Table & kitchen ordering is at 1.7% against a 2% limit. MCP server rollout was auto-paused. <a href="#/features?tab=rollouts">Open rollouts</a>')}</div>` : ''}
      ${attn ? `<div style="margin-bottom:16px">${u.callout('info', `${attn} released feature${attn > 1 ? 's are' : ' is'} currently killed`, 'Killed features are off for every tenant regardless of plan or override.')}</div>` : ''}
      ${u.card({ flush: true, body: `${flagsToolbar()}<div id="ft-tbl"></div>` })}`;
  }

  /* ======================= FEATURE DRAWER ======================= */
  function chipBtn(label, on, attr) { return `<button type="button" class="chip ${on ? 'is-active' : ''}" aria-pressed="${on}" ${attr}>${esc(label)}</button>`; }
  const tenantChip = (slug, list) => `<span class="tag" style="height:24px">${esc(tname(slug))}<button type="button" class="rm" data-rm="${list}" data-slug="${esc(slug)}" aria-label="Remove ${esc(tname(slug))} from ${list}">${icon('x', 'icon--sm')}</button></span>`;

  function openFeature(key) {
    const f = findF(key);
    if (!f) { u.toast('Unknown feature key: ' + key, { tone: 'danger' }); return; }
    const d = clone({ status: f.status, plans: f.plans, rollout: f.rollout, rules: f.rules });
    const body = () => {
      const stg = { rollout: f.status === 'planned' ? 100 : 100, plans: { ...f.plans, starter: f.key === 'payments.aba_payway' ? true : f.plans.starter } };
      const diffRow = (label, a, b) => `<div class="key-value"><span>${label}</span><span class="${a !== b ? 'diff' : ''}">${esc(a)}${a !== b ? '' : ''}</span></div>`;
      const planStr = (p) => PLAN_IDS.filter((x) => p[x]).map((x) => D.planName(x)).join(', ') || 'None';
      const deps = DEPS[f.key] || []; const rb = requiredBy(f.key);
      const examples = ['sovann-mart', 'angkor-fresh-bakery', 'kampot-pepper-cafe'];
      const [tn, dv] = expo({ ...f, rollout: d.rollout, plans: d.plans });
      return `<div class="pg-features">
        <div class="sect"><div class="row" style="--gap:8px;margin-bottom:8px"><span class="tag">${esc(f.key)}</span>${u.badge(f.category, 'outline')}${f.locked ? u.badge('Locked core feature', 'danger') : ''}</div>
          <p style="margin:0 0 12px">${esc(f.desc)}</p>
          <div class="label" style="margin-bottom:6px" id="lc-l">Lifecycle</div>
          <div class="segmented" role="group" aria-labelledby="lc-l" id="fd-life">${[['planned', 'Planned'], ['beta', 'Beta'], ['ga', 'GA'], ['deprecated', 'Deprecated']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${d.status === v}">${l}</button>`).join('')}</div>
          <div class="hint small muted" style="margin-top:6px" id="fd-life-hint"></div></div>

        <div class="sect"><h3>Plan defaults</h3><div class="sub">What each plan gets when no override, rule or rollout decides otherwise.</div>
          <ul class="list" style="border:1px solid var(--border);border-radius:var(--r)">${D.plans.map((p) => `<li><div class="grow"><div class="strong">${esc(p.name)}</div><div class="xs muted">${p.tenants} tenants · ${fmt.money(p.priceMonthly)}/month</div></div>${u.switchEl({ id: 'fd-plan-' + p.id, checked: d.plans[p.id], srLabel: `${p.name} includes ${f.name}`, disabled: f.locked })}</li>`).join('')}</ul></div>

        <div class="sect"><h3>Rollout and targeting</h3><div class="sub">Rollout buckets tenants by a stable hash of tenant ID and key, so a tenant never flips back and forth.</div>
          <div class="row" style="--gap:12px"><input type="range" class="rng" id="fd-roll" min="0" max="100" step="5" value="${d.rollout}" aria-label="Rollout percentage" ${f.locked ? 'disabled' : ''}><strong class="num" id="fd-roll-v" style="width:48px;text-align:right">${d.rollout}%</strong></div>
          <div class="small muted" id="fd-expo" style="margin:4px 0 14px">Reaches about ${tn} tenants / ${dv} devices on Production.</div>
          <div class="stack" style="--gap:14px">
            <div><div class="label" style="margin-bottom:6px">Regions <span class="muted xs">(none selected = all regions)</span></div><div class="chips" id="fd-regions">${REGIONS.map((r) => chipBtn(r, d.rules.regions.includes(r), `data-region="${esc(r)}"`)).join('')}</div></div>
            <div class="form-grid"><div class="field"><label for="fd-minv">Minimum POS version</label><select class="select" id="fd-minv">${['1.6.0', '1.7.0', '1.8.0', '1.8.1', '1.8.2'].map((v) => `<option ${v === d.rules.minVersion ? 'selected' : ''}>${v}</option>`).join('')}</select><span class="hint">Older POS builds never see the feature.</span></div>
              <div class="field"><label>Eligible plans</label><div class="chips" id="fd-tplans">${D.plans.map((p) => chipBtn(p.name, d.plans[p.id], `data-tplan="${p.id}"`)).join('')}</div><span class="hint">Mirrors the plan defaults above.</span></div></div>
            <div class="form-grid">
              <div class="field"><label>Tenant allowlist</label><div class="chips" id="fd-allow"></div><div class="row" style="--gap:6px"><select class="select select--sm" id="fd-allow-sel" aria-label="Add tenant to allowlist"></select>${u.btn('Add', { size: 'sm', attrs: { id: 'fd-allow-add', 'aria-label': 'Add to allowlist' } })}</div><span class="hint">Always on, ignoring rollout %.</span></div>
              <div class="field"><label>Tenant denylist</label><div class="chips" id="fd-deny"></div><div class="row" style="--gap:6px"><select class="select select--sm" id="fd-deny-sel" aria-label="Add tenant to denylist"></select>${u.btn('Add', { size: 'sm', attrs: { id: 'fd-deny-add', 'aria-label': 'Add to denylist' } })}</div><span class="hint">Always off, wins over the allowlist.</span></div>
            </div></div></div>

        <div class="sect"><h3>Staging vs Production</h3><div class="sub">Promote after the Staging value has been stable for a release cycle.</div>
          <div class="grid grid-2" style="--gap:12px">
            <div class="envcol"><h4>Staging ${u.badge('Test tenants', 'info')}</h4>${diffRow('Kill switch', 'Live', f.on ? 'Live' : 'Killed')}${diffRow('Lifecycle', 'Beta', LBL[f.status])}${diffRow('Rollout', '100%', f.rollout + '%')}${diffRow('Plans', planStr(stg.plans), planStr(f.plans))}</div>
            <div class="envcol"><h4>Production ${u.badge('Live shops', 'danger')}</h4>${diffRow('Kill switch', f.on ? 'Live' : 'Killed', 'Live')}${diffRow('Lifecycle', LBL[f.status], 'Beta')}${diffRow('Rollout', f.rollout + '%', '100%')}${diffRow('Plans', planStr(f.plans), planStr(stg.plans))}</div></div>
          <div class="small muted" style="margin-top:8px">Values highlighted in amber differ between environments.</div></div>

        <div class="sect"><h3>Dependencies</h3><div class="sub">A feature cannot go live for a tenant unless everything it requires is also on.</div>
          <div class="stack" style="--gap:8px">
            <div class="row row--wrap" style="--gap:6px"><span class="small muted" style="width:90px">Requires</span>${deps.length ? deps.map((k) => `<a class="tag" href="#/features/${esc(k)}">${esc(k)}</a>`).join('') : '<span class="small muted">Nothing</span>'}</div>
            <div class="row row--wrap" style="--gap:6px"><span class="small muted" style="width:90px">Required by</span>${rb.length ? rb.map((k) => `<a class="tag" href="#/features/${esc(k)}">${esc(k)}</a>`).join('') : '<span class="small muted">Nothing</span>'}</div>
            ${deps.length ? u.callout('info', 'Dependency check', `Turning on <code>${esc(f.key)}</code> for a tenant on a plan without ${deps.map((k) => `<code>${esc(k)}</code>`).join(' and ')} is blocked in the licence builder.`) : ''}</div></div>

        <div class="sect"><h3>How a flag is evaluated</h3><div class="sub">The first rule that decides wins. Every flag is also checked server-side; hiding UI is not authorization.</div>
          <ol class="eval"><li><div><strong>Global kill switch.</strong> Off means off for everyone, including overrides.</div></li><li><div><strong>Tenant override.</strong> A forced on or off value set by staff, with a reason and an optional expiry.</div></li><li><div><strong>Targeting and rollout.</strong> Denylist, allowlist, region, minimum POS version, then the rollout % bucket.</div></li><li><div><strong>Plan default.</strong> Whether the tenant’s plan includes the feature.</div></li></ol>
          <table class="table table--compact" style="margin-top:12px"><thead><tr><th>Example tenant</th><th>Plan</th><th>Result</th><th>Decided by</th></tr></thead><tbody>${examples.map((s) => { const t = D.findTenant(s); const [r, why] = evalFor({ ...f, rollout: d.rollout, plans: d.plans, rules: d.rules }, s); return `<tr><td>${esc(t.name)}</td><td>${esc(D.planName(t.plan))}</td><td>${u.badge(r, r === 'On' ? 'success' : 'outline')}</td><td class="small">${esc(why)}</td></tr>`; }).join('')}</tbody></table></div>

        <div class="sect"><h3>Change history</h3><ol class="timeline" style="margin-top:10px">${history(f).map(([t, txt, m]) => `<li><span class="tl-dot ${t ? 'tl-dot--' + t : ''}"></span><div class="tl-title">${esc(txt)}</div><div class="tl-meta">${fmt.ago(m)} · Production</div></li>`).join('')}</ol></div>
      </div>`;
    };
    const el = u.drawer({ title: f.name, sub: `<span class="mono">${esc(f.key)}</span> · ${ovCount(f.key)} tenant override${ovCount(f.key) === 1 ? '' : 's'}`, wide: true, body: body(),
      foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Add override', { icon: 'plus', attrs: { id: 'fd-ov' } })}<span class="grow"></span>${u.btn('Save changes', { variant: 'primary', attrs: { id: 'fd-save' } })}` });
    watchClose(el, '#/features/' + key, '#/features');
    wireFeature(el, f, d);
    el.querySelector('#fd-ov').addEventListener('click', () => openOverride(f.key));
    el.querySelector('#fd-save').addEventListener('click', () => {
      f.status = d.status; f.plans = d.plans; f.rollout = d.rollout; f.rules = d.rules;
      u.closeLayer(); u.toast(`Saved ${f.name}. Production picks it up at the next licence refresh.`, {});
    });
  }
  function wireFeature(el, f, d) {
    const hint = { planned: 'Hidden from every tenant. Staff can force it on with an override.', beta: 'Visible only to tenants inside the rollout and targeting rules.', ga: 'Documented and supported. Plan defaults decide who gets it.', deprecated: 'Still works for tenants that have it. Hidden from new tenants. Remove after 90 days.' };
    const showHint = () => { el.querySelector('#fd-life-hint').textContent = hint[d.status]; };
    showHint();
    el.querySelectorAll('#fd-life button').forEach((b) => b.addEventListener('click', () => { d.status = b.dataset.v; el.querySelectorAll('#fd-life button').forEach((x) => x.setAttribute('aria-pressed', x === b)); showHint(); }));
    const expoRefresh = () => { const [tn, dv] = expo({ ...f, rollout: d.rollout, plans: d.plans }); el.querySelector('#fd-expo').textContent = `Reaches about ${tn} tenants / ${dv} devices on Production.`; };
    el.querySelector('#fd-roll').addEventListener('input', (e) => { d.rollout = +e.target.value; el.querySelector('#fd-roll-v').textContent = d.rollout + '%'; expoRefresh(); });
    D.plans.forEach((p) => el.querySelector('#fd-plan-' + p.id).addEventListener('change', (e) => { d.plans[p.id] = e.target.checked; const c = el.querySelector(`[data-tplan="${p.id}"]`); c.classList.toggle('is-active', e.target.checked); c.setAttribute('aria-pressed', e.target.checked); expoRefresh(); }));
    el.querySelectorAll('[data-tplan]').forEach((c) => c.addEventListener('click', () => { const sw = el.querySelector('#fd-plan-' + c.dataset.tplan); if (sw.disabled) return; sw.checked = !sw.checked; sw.dispatchEvent(new Event('change')); }));
    el.querySelectorAll('[data-region]').forEach((c) => c.addEventListener('click', () => { const r = c.dataset.region; const i = d.rules.regions.indexOf(r); i < 0 ? d.rules.regions.push(r) : d.rules.regions.splice(i, 1); c.classList.toggle('is-active', i < 0); c.setAttribute('aria-pressed', i < 0); }));
    el.querySelector('#fd-minv').addEventListener('change', (e) => { d.rules.minVersion = e.target.value; });
    const lists = () => ['allow', 'deny'].forEach((l) => {
      el.querySelector('#fd-' + l).innerHTML = d.rules[l].length ? d.rules[l].map((s) => tenantChip(s, l)).join('') : '<span class="small muted">No tenants</span>';
      el.querySelector(`#fd-${l}-sel`).innerHTML = D.tenants.filter((t) => !d.rules.allow.includes(t.slug) && !d.rules.deny.includes(t.slug)).map((t) => `<option value="${esc(t.slug)}">${esc(t.name)}</option>`).join('');
      el.querySelectorAll(`[data-rm="${l}"]`).forEach((b) => b.addEventListener('click', () => { d.rules[l] = d.rules[l].filter((x) => x !== b.dataset.slug); lists(); }));
    });
    lists();
    ['allow', 'deny'].forEach((l) => el.querySelector(`#fd-${l}-add`).addEventListener('click', () => { const v = el.querySelector(`#fd-${l}-sel`).value; if (v) { d.rules[l].push(v); lists(); } }));
  }

  /* close handling for deep-link drawers */
  function watchClose(el, myHash, backHash) {
    const mo = new MutationObserver(() => {
      if (el.isConnected) return;
      mo.disconnect();
      if (!document.querySelector('[data-layer]') && location.hash.split('?')[0] === myHash) location.hash = backHash;
    });
    mo.observe(document.body, { childList: true });
  }

  /* ======================= NEW FLAG DRAWER ======================= */
  function openNew() {
    let keyTouched = false;
    const body = `<div class="pg-features"><div class="stack" style="--gap:16px">
      ${u.callout('warning', 'Every flag must be checked server-side', 'Hiding UI is not authorization. The API must call the entitlement check for this key, or a tenant can still reach the feature by calling the endpoint directly.')}
      <div class="form-grid">
        ${u.field({ label: 'Name', id: 'nf-name', required: true, placeholder: 'e.g. Customer debt ledger', full: true })}
        <div class="field full"><label for="nf-key">Key<span class="req" aria-hidden="true">*</span></label><input class="input input--mono" id="nf-key" autocomplete="off" placeholder="growth.customer_debt"><span class="hint" id="nf-key-hint">Lowercase letters and underscores, with a dot between segments. Never reused or renamed.</span><span class="error-text" id="nf-key-err" hidden></span></div>
        ${u.field({ label: 'Category', id: 'nf-cat', options: CATS, value: 'Growth' })}
        ${u.field({ label: 'Type', id: 'nf-type', options: [{ value: 'bool', label: 'Boolean' }, { value: 'num', label: 'Numeric limit' }, { value: 'var', label: 'Variant' }], value: 'bool' })}
        ${u.field({ label: 'Description', id: 'nf-desc', textarea: true, full: true, placeholder: 'What does a tenant get? One or two sentences for the plan matrix.' })}
        <div class="field" id="nf-def-wrap"><label for="nf-def">Default value</label><select class="select" id="nf-def"><option>Off</option><option>On</option></select><span class="hint" id="nf-def-hint">Applied when no override or rule matches.</span></div>
        <div class="field"><label>Starting rollout</label><div class="row" style="--gap:10px"><input type="range" class="rng" min="0" max="100" value="0" disabled aria-label="Starting rollout (fixed at 0%)"><strong class="num">0%</strong></div><span class="hint">New flags always start dark. Raise it from the flag detail.</span></div>
        <div class="field full"><label>Plans that include it</label><div class="row" style="--gap:16px">${D.plans.map((p) => `<label class="row" style="--gap:6px"><input type="checkbox" id="nf-plan-${p.id}" style="accent-color:var(--brand)" ${p.id === 'premium' ? 'checked' : ''}>${esc(p.name)}</label>`).join('')}</div></div>
        <div class="field full"><label class="row" style="--gap:8px"><input type="checkbox" id="nf-stg" checked style="accent-color:var(--brand)"><span><strong>Create on Staging first</strong></span></label><span class="hint">Recommended: Production gets the flag only after you promote it from Staging.</span></div>
      </div></div></div>`;
    const el = u.drawer({ title: 'Create feature flag', sub: 'Adds a key to the catalog and the licence token', wide: true, body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Create flag', { variant: 'primary', attrs: { id: 'nf-save' } })}` });
    watchClose(el, '#/features/new', '#/features');
    const $ = (s) => el.querySelector(s);
    const re = /^[a-z]+(\.[a-z_]+)+$/;
    const slug = () => { const n = $('#nf-name').value.toLowerCase().replace(/[^a-z\s_]/g, '').trim().replace(/\s+/g, '_'); return n ? `${CAT_PREFIX[$('#nf-cat').value] || 'misc'}.${n}` : ''; };
    const validate = (show) => {
      const k = $('#nf-key').value; let err = '';
      if (!k) err = 'Key is required.'; else if (!re.test(k)) err = 'Use lowercase letters and underscores with dots, like growth.customer_debt. Digits are not allowed.'; else if (findF(k)) err = 'That key already exists.';
      const e = $('#nf-key-err'); e.hidden = !err || !show; e.innerHTML = err ? icon('alert', 'icon--sm') + esc(err) : ''; $('#nf-key').setAttribute('aria-invalid', !!err && show); $('#nf-key-hint').hidden = !!err && show;
      return !err;
    };
    $('#nf-name').addEventListener('input', () => { if (!keyTouched) { $('#nf-key').value = slug(); validate($('#nf-key').value.length > 0); } });
    $('#nf-cat').addEventListener('change', () => { if (!keyTouched) $('#nf-key').value = slug(); });
    $('#nf-key').addEventListener('input', () => { keyTouched = true; validate(true); });
    $('#nf-type').addEventListener('change', (e) => {
      const t = e.target.value; const w = $('#nf-def-wrap');
      w.innerHTML = t === 'bool' ? '<label for="nf-def">Default value</label><select class="select" id="nf-def"><option>Off</option><option>On</option></select><span class="hint">Applied when no override or rule matches.</span>'
        : t === 'num' ? '<label for="nf-def">Default limit</label><input class="input" id="nf-def" type="number" min="0" value="0"><span class="hint">Per-plan limits are set in the plan matrix. 0 means none.</span>'
          : '<label for="nf-def">Variants (first is default)</label><input class="input input--mono" id="nf-def" value="control, compact"><span class="hint">Comma separated, e.g. control, compact.</span>';
    });
    $('#nf-save').addEventListener('click', () => {
      const name = $('#nf-name').value.trim();
      if (!name) { $('#nf-name').setAttribute('aria-invalid', 'true'); $('#nf-name').focus(); return; }
      if (!validate(true)) { $('#nf-key').focus(); return; }
      const stg = $('#nf-stg').checked; const key = $('#nf-key').value;
      F.push({ key, name, category: $('#nf-cat').value, status: 'planned', desc: $('#nf-desc').value.trim() || 'No description yet.', plans: Object.fromEntries(PLAN_IDS.map((p) => [p, $('#nf-plan-' + p).checked])), rollout: 0, on: false, rules: { regions: [], minVersion: '1.7.0', allow: [], deny: [] } });
      u.closeLayer(); u.toast(`Created ${key} on ${stg ? 'Staging' : 'Staging and Production'} at 0% rollout`);
    });
  }

  /* ======================= OVERRIDE DRAWER ======================= */
  function openOverride(featureKey) {
    const reopenHash = location.hash;
    const body = `<div class="pg-features"><div class="stack" style="--gap:16px">
      ${u.callout('info', 'Overrides beat rollout and plan defaults', 'They do not beat the global kill switch. Every override is written to the audit log with your name and reason.')}
      <div class="form-grid">
        ${u.field({ label: 'Tenant', id: 'ov-tenant', required: true, full: true, options: D.tenants.filter((t) => t.status !== 'cancelled').map((t) => ({ value: t.slug, label: `${t.name} · ${D.planName(t.plan)}` })) })}
        ${u.field({ label: 'Feature', id: 'ov-feature', required: true, full: true, options: F.map((f) => ({ value: f.key, label: `${f.name} (${f.key})` })), value: featureKey || '' })}
        ${u.field({ label: 'Value', id: 'ov-value', options: [{ value: 'on', label: 'Force on' }, { value: 'off', label: 'Force off' }, { value: 'num', label: 'Numeric limit…' }] })}
        ${u.field({ label: 'Expires', id: 'ov-exp', options: [{ value: '7', label: 'In 7 days' }, { value: '30', label: 'In 30 days' }, { value: '90', label: 'In 90 days' }, { value: '0', label: 'Never' }], value: '30', hint: 'Prefer an expiry so exceptions do not pile up.' })}
        <div class="field full"><label for="ov-reason">Reason<span class="req" aria-hidden="true">*</span></label><textarea class="textarea" id="ov-reason" placeholder="e.g. Ticket #1042: owner asked for early access before opening the second branch"></textarea><span class="error-text" id="ov-err" hidden>${icon('alert', 'icon--sm')}A reason is required for the audit log.</span></div>
      </div></div></div>`;
    const el = u.drawer({ title: 'Add tenant override', sub: `Set by ${esc(D.me.name)}`, body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Add override', { variant: 'primary', attrs: { id: 'ov-save' } })}` });
    el.querySelector('#ov-save').addEventListener('click', () => {
      const reason = el.querySelector('#ov-reason').value.trim();
      if (!reason) { el.querySelector('#ov-err').hidden = false; el.querySelector('#ov-reason').setAttribute('aria-invalid', 'true'); return; }
      const v = el.querySelector('#ov-value').value; const days = +el.querySelector('#ov-exp').value;
      const feat = el.querySelector('#ov-feature').value;
      O.unshift({ id: ++ovId, tenant: el.querySelector('#ov-tenant').value, feature: feat, value: v === 'on' ? true : v === 'off' ? false : 10, reason, by: D.me.name, expires: days ? new Date(TODAY.getTime() + days * 864e5).toISOString().slice(0, 10) : null });
      u.closeLayer(); S.tab = 'overrides'; S.ovFeature = feat; u.toast(`Override added for ${tname(el.querySelector('#ov-tenant').value)}`);
      if (location.hash.startsWith('#/features?tab=overrides')) KDNG.route(); else location.hash = '#/features?tab=overrides';
    });
    if (reopenHash.startsWith('#/features/')) watchClose(el, reopenHash, reopenHash);
  }

  /* ======================= PLANS TAB ======================= */
  let PL = clone(D.plans); let ENT = {}; F.forEach((f) => { ENT[f.key] = { ...f.plans }; });
  let SNAP = clone({ PL, ENT });
  const LIMITS = [['shops', 'Shops'], ['devices', 'Devices'], ['users', 'Staff users'], ['products', 'Products'], ['storageGB', 'Storage (GB)']];
  function changes() {
    const out = [];
    PL.forEach((p) => {
      const sp = SNAP.PL.find((x) => x.id === p.id);
      if (!sp) { out.push({ plan: p.id, what: 'new plan' }); return; }
      LIMITS.forEach(([k]) => { if (p[k] !== sp[k]) out.push({ plan: p.id, what: k }); });
      ['priceMonthly', 'priceYearly'].forEach((k) => { if (p[k] !== sp[k]) out.push({ plan: p.id, what: k }); });
      Object.keys(ENT).forEach((k) => { if (SNAP.ENT[k] && !!ENT[k][p.id] !== !!SNAP.ENT[k][p.id]) out.push({ plan: p.id, what: k }); });
    });
    return out;
  }
  function plansPanelHtml() {
    const cats = CATS.filter((c) => F.some((f) => f.category === c));
    const head = `<tr><th style="width:300px">Feature</th>${PL.map((p) => `<th style="text-align:center">${esc(p.name)}<div class="xs muted" style="text-transform:none;letter-spacing:0;font-weight:400">${p.tenants} tenants</div></th>`).join('')}</tr>`;
    const grp = (t) => `<tr class="grp"><td colspan="${PL.length + 1}">${esc(t)}</td></tr>`;
    let rows = cats.map((c) => grp(c) + F.filter((f) => f.category === c).map((f) => `<tr><td><div class="strong">${esc(f.name)}</div><span class="tag">${esc(f.key)}</span></td>${PL.map((p) => `<td><input type="checkbox" data-ent="${esc(f.key)}|${p.id}" ${ENT[f.key][p.id] ? 'checked' : ''} ${f.locked ? 'disabled' : ''} aria-label="${esc(p.name)} includes ${esc(f.name)}" style="width:16px;height:16px;accent-color:var(--brand)">${f.locked ? `<span data-tip="Core feature, always included" tabindex="0" style="margin-left:6px;color:var(--text-3)">${icon('lock', 'icon--sm')}</span>` : ''}</td>`).join('')}</tr>`).join('')).join('');
    rows += grp('Limits') + LIMITS.map(([k, l]) => `<tr><td class="strong">${l}</td>${PL.map((p) => `<td><input class="input input--sm num-in" type="number" min="0" data-lim="${p.id}|${k}" value="${p[k]}" aria-label="${esc(p.name)} ${l} limit"></td>`).join('')}</tr>`).join('');
    rows += grp('Pricing (USD)') + [['priceMonthly', 'Monthly'], ['priceYearly', 'Yearly']].map(([k, l]) => `<tr><td class="strong">${l}</td>${PL.map((p) => `<td><input class="input input--sm num-in num-in--wide" type="number" min="0" step="0.5" data-lim="${p.id}|${k}" data-cents="1" value="${(p[k] / 100).toFixed(2)}" aria-label="${esc(p.name)} ${l.toLowerCase()} price in dollars"></td>`).join('')}</tr>`).join('');
    return `${u.callout('info', 'Plan changes follow the apply option you choose on save', 'Entitlements are baked into each tenant’s signed licence, so devices pick up changes at their next refresh (within 15 minutes).')}
      <div style="height:16px"></div>${u.card({ title: 'Entitlement matrix', sub: 'Tick a cell to include a feature in a plan. Limits are enforced server-side.', actions: u.btn('Create plan', { icon: 'plus', attrs: { id: 'pl-create' } }), flush: true, body: `<div class="table-wrap"><table class="table matrix"><thead>${head}</thead><tbody>${rows}</tbody></table></div>` })}<div id="pl-bar"></div>`;
  }
  function planBar(root) {
    const ch = changes(); const bar = root.querySelector('#pl-bar'); if (!bar) return;
    if (!ch.length) { bar.innerHTML = ''; return; }
    bar.innerHTML = `<div class="savebar" role="region" aria-label="Unsaved changes">${icon('alert')}<div class="grow"><strong>Unsaved changes</strong> <span class="muted small">${ch.length} edit${ch.length > 1 ? 's' : ''} across ${new Set(ch.map((c) => c.plan)).size} plan${new Set(ch.map((c) => c.plan)).size > 1 ? 's' : ''}</span></div>${u.btn('Discard', { attrs: { id: 'pl-discard' } })}${u.btn('Save changes…', { variant: 'primary', attrs: { id: 'pl-save' } })}</div>`;
    bar.querySelector('#pl-discard').addEventListener('click', () => { PL = clone(SNAP.PL); ENT = clone(SNAP.ENT); renderPlans(root); });
    bar.querySelector('#pl-save').addEventListener('click', () => {
      const affected = D.plans.filter((p) => ch.some((c) => c.plan === p.id)).reduce((a, p) => a + p.tenants, 0);
      const opt = (v, t, s, c) => `<label class="radio-card"><input type="radio" name="apply" value="${v}" ${c ? 'checked' : ''}><span><span class="strong">${t}</span><br><span class="small muted">${s}</span></span></label>`;
      const m = u.modal({ title: 'How should these changes apply?', body: `<div class="stack" style="--gap:8px" id="pl-opts">${opt('new', 'New subscriptions only', 'Existing tenants keep what they signed up for. Safest.', true)}${opt('renew', 'All tenants at next renewal', 'Applied when each subscription renews. Tenants see it in their renewal notice.')}${opt('now', `All tenants now (${affected} affected)`, 'Licences re-issue immediately. Removing a feature takes it away from live shops.')}</div>`,
        foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Apply changes', { variant: 'primary', attrs: { id: 'pl-apply' } })}` });
      m.querySelector('#pl-apply').addEventListener('click', () => {
        const v = m.querySelector('input[name=apply]:checked').value;
        u.closeLayer(); SNAP = clone({ PL, ENT }); F.forEach((f) => { f.plans = { ...f.plans, ...ENT[f.key] }; });
        planBar(root); u.toast(v === 'now' ? `Plan changes applied to ${affected} tenants now` : v === 'renew' ? 'Plan changes scheduled for each tenant’s next renewal' : 'Plan changes apply to new subscriptions only');
      });
    });
  }
  function renderPlans(root) {
    const el = root.querySelector('#pl-root'); el.innerHTML = plansPanelHtml();
    el.querySelectorAll('[data-ent]').forEach((c) => c.addEventListener('change', () => { const [k, p] = c.dataset.ent.split('|'); ENT[k][p] = c.checked; planBar(root); }));
    el.querySelectorAll('[data-lim]').forEach((c) => c.addEventListener('input', () => { const [p, k] = c.dataset.lim.split('|'); const pl = PL.find((x) => x.id === p); const v = parseFloat(c.value) || 0; pl[k] = c.dataset.cents ? Math.round(v * 100) : v; planBar(root); }));
    el.querySelector('#pl-create').addEventListener('click', () => openPlan(root));
    planBar(root);
  }
  function openPlan(root) {
    const body = `<div class="pg-features"><div class="form-grid">
      ${u.field({ label: 'Plan name', id: 'np-name', required: true, placeholder: 'e.g. Enterprise', full: true })}
      ${u.field({ label: 'Monthly price (USD)', id: 'np-m', type: 'number', value: '120', mono: true })}${u.field({ label: 'Yearly price (USD)', id: 'np-y', type: 'number', value: '1200', mono: true })}
      ${u.field({ label: 'Start from', id: 'np-from', options: PL.map((p) => ({ value: p.id, label: `Copy ${p.name}` })), value: 'premium', full: true, hint: 'Copies the limits and entitlements. You can edit every cell afterwards.' })}</div></div>`;
    const el = u.drawer({ title: 'Create plan', sub: 'New plan is hidden from signup until you publish it', body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Create plan', { variant: 'primary', attrs: { id: 'np-save' } })}` });
    el.querySelector('#np-save').addEventListener('click', () => {
      const name = el.querySelector('#np-name').value.trim(); if (!name) { el.querySelector('#np-name').setAttribute('aria-invalid', 'true'); return; }
      const src = PL.find((p) => p.id === el.querySelector('#np-from').value); const id = name.toLowerCase().replace(/[^a-z]+/g, '_');
      PL.push({ ...clone(src), id, name, tenants: 0, priceMonthly: Math.round(+el.querySelector('#np-m').value * 100), priceYearly: Math.round(+el.querySelector('#np-y').value * 100) });
      Object.keys(ENT).forEach((k) => { ENT[k][id] = ENT[k][src.id]; });
      u.closeLayer(); renderPlans(root); u.toast(`Plan ${name} added (unsaved)`);
    });
  }

  /* ======================= OVERRIDES TAB ======================= */
  function overridesPanel() {
    return u.card({ flush: true, body: `<div class="toolbar">${u.searchInput('Search tenant or feature…', 'ov-q').replace('<input', `<input value="${esc(S.ovQ)}"`)}
      ${S.ovFeature ? `<button type="button" class="chip is-active" id="ov-clear" aria-label="Clear feature filter">${icon('x', 'icon--sm')}Feature<span class="chip__value">${esc(S.ovFeature)}</span></button>` : ''}
      <span class="grow"></span><span class="muted small" id="ov-count"></span>${u.btn('Add override', { variant: 'primary', size: 'sm', icon: 'plus', attrs: { id: 'ov-add' } })}</div><div id="ov-tbl"></div>` });
  }
  function overridesTable(root) {
    const q = S.ovQ.trim().toLowerCase();
    const rows = O.filter((o) => (!S.ovFeature || o.feature === S.ovFeature) && (!q || tname(o.tenant).toLowerCase().includes(q) || o.feature.includes(q)));
    const val = (o) => (o.value === true ? u.badge('Forced on', 'success') : o.value === false ? u.badge('Forced off', 'danger') : `<span class="tag">${esc(o.value)}</span>`);
    root.querySelector('#ov-tbl').innerHTML = u.table([
      { key: 't', label: 'Tenant', render: (o) => { const t = D.findTenant(o.tenant); return `<div class="cell-primary">${u.avatar(tname(o.tenant), 'sm', true)}<div><a class="cell-primary__title" href="#/tenants/${esc(o.tenant)}">${esc(tname(o.tenant))}</a><div class="cell-primary__sub">${esc(t ? D.planName(t.plan) : '')}</div></div></div>`; } },
      { key: 'f', label: 'Feature', render: (o) => `<a href="#/features/${esc(o.feature)}"><span class="tag">${esc(o.feature)}</span></a>` },
      { key: 'v', label: 'Value', render: val },
      { key: 'r', label: 'Reason', render: (o) => `<span class="small" style="display:block;max-width:340px">${esc(o.reason)}</span>` },
      { key: 'b', label: 'Set by', cls: 'nowrap', render: (o) => esc(o.by) },
      { key: 'e', label: 'Expires', cls: 'nowrap', render: (o) => { if (!o.expires) return '<span class="muted small">Never</span>'; const d = daysLeft(o.expires); return `<div class="small">${fmt.date(o.expires)}</div><div class="xs ${d <= 14 ? '' : 'muted'}" style="${d <= 14 ? 'color:var(--warning)' : ''}">${d <= 14 ? `in ${d} days` : `in ${d} days`}</div>`; } },
      { key: 'x', label: '', cls: 'col-actions', render: (o) => u.btn(`Remove override for ${tname(o.tenant)}`, { variant: 'ghost', size: 'sm', icon: 'trash', iconOnly: true, attrs: { 'data-rm': o.id } }) },
    ], rows, { id: 'ov-table', emptyHtml: u.empty({ icon: 'toggle', title: 'No overrides', body: 'Every tenant follows plan defaults and rollout rules.' }) });
    root.querySelector('#ov-count').textContent = `${rows.length} override${rows.length === 1 ? '' : 's'} · ${O.filter((o) => o.expires && daysLeft(o.expires) <= 14).length} expiring within 14 days`;
    root.querySelectorAll('#ov-tbl [data-rm]').forEach((b) => b.addEventListener('click', () => {
      const i = O.findIndex((o) => o.id === +b.dataset.rm); const [o] = O.splice(i, 1); overridesTable(root);
      u.toast(`Removed ${o.feature} override for ${tname(o.tenant)}`, { undo: () => { O.splice(i, 0, o); overridesTable(root); } });
    }));
  }

  /* ======================= ROLLOUTS TAB ======================= */
  function rolloutsPanel() {
    return `<div class="grid grid-2">${R.map((r, i) => {
      const f = findF(r.key); const near = r.cur >= r.limit * 0.8; const breached = r.cur >= r.limit;
      const stages = STAGES.map((s) => `<span class="${s <= r.from ? 'is-done' : s === r.to ? 'is-next' : ''}">${s}%</span>`).join('');
      return u.card({ cls: 'rcard', title: f.name, sub: `<span class="tag">${esc(r.key)}</span> · owner ${esc(r.owner)}`, actions: u.status(r.state),
        body: `<div class="stack" style="--gap:12px">
          <div><div class="row row--between small" style="margin-bottom:6px"><span><strong>${r.from}%</strong> now</span><span class="muted">${r.state === 'paused' ? 'Paused' : 'Next'}: ${r.to}% on ${fmt.date(r.date + 'T09:00:00+07:00')}</span></div>${u.progress(r.from, r.state === 'paused' ? 'warning' : 'brand')}<div class="stages" style="margin-top:8px" aria-label="Rollout stages">${stages}</div></div>
          <div class="key-value"><span>Health guardrail</span><span>Auto-pause if ${esc(r.metric.toLowerCase())} &gt; ${r.limit}%</span></div>
          <div><div class="row row--between small" style="margin-bottom:4px"><span>${esc(r.metric)} (last hour)</span><span class="${breached ? 'text-danger' : near ? '' : 'text-success'}" style="${breached ? 'color:var(--danger)' : near ? 'color:var(--warning)' : ''}"><strong>${r.cur}%</strong> of ${r.limit}% limit ${breached ? '· breached' : near ? '· close' : '· healthy'}</span></div>${u.progress((r.cur / r.limit) * 100, breached ? 'danger' : near ? 'warning' : '')}</div>
          <div class="key-value"><span>p95 latency</span><span class="mono">${r.p95} ms</span></div>
          <div class="small muted">${esc(r.note)}</div></div>`,
        foot: `<div class="row" style="--gap:8px"><span class="grow small muted">${r.state === 'paused' ? 'Exposure frozen at ' + r.from + '%' : `Reaches ${expoAt(f, r.to)[0]} tenants at ${r.to}%`}</span>${r.state === 'paused' ? u.btn('Resume', { size: 'sm', icon: 'play', attrs: { 'data-act': 'resume', 'data-i': i, 'aria-label': `Resume rollout of ${f.name}` } }) : u.btn('Pause', { size: 'sm', icon: 'pause', attrs: { 'data-act': 'pause', 'data-i': i, 'aria-label': `Pause rollout of ${f.name}` } })}${u.btn(`Advance to ${r.to}%`, { size: 'sm', variant: 'primary', icon: 'arrow-right', attrs: { 'data-act': 'advance', 'data-i': i, disabled: r.state === 'paused' } })}</div>` });
    }).join('')}</div>`;
  }
  const expoAt = (f, pct) => expo({ ...f, rollout: pct });
  function wireRollouts(root) {
    const el = root.querySelector('#ro-root'); el.innerHTML = rolloutsPanel();
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const r = R[+b.dataset.i]; const f = findF(r.key); const act = b.dataset.act;
      if (act === 'pause') { r.state = 'paused'; wireRollouts(root); u.toast(`Paused ${f.name} rollout at ${r.from}%`, { undo: () => { r.state = 'running'; wireRollouts(root); } }); }
      else if (act === 'resume') { r.state = 'running'; wireRollouts(root); u.toast(`Resumed ${f.name} rollout`, { undo: () => { r.state = 'paused'; wireRollouts(root); } }); }
      else {
        const [t0, d0] = expoAt(f, r.from); const [t1, d1] = expoAt(f, r.to);
        u.confirm({ title: `Advance ${f.name} to ${r.to}%`, confirmLabel: 'Advance rollout', body: `<p>Exposes <strong>${Math.max(0, t1 - t0)} more tenants / ${Math.max(0, d1 - d0)} more devices</strong> on Production (${t1} tenants / ${d1} devices in total).</p><p class="muted small mt-2">Current ${esc(r.metric.toLowerCase())} is ${r.cur}% against a ${r.limit}% guardrail. The rollout auto-pauses if it is crossed.</p>`,
          onConfirm: () => { const prev = [r.from, r.to]; r.from = r.to; f.rollout = r.to; r.to = STAGES.find((s) => s > r.from) || 100; wireRollouts(root); } });
      }
    }));
  }

  /* ======================= PAGE ======================= */
  KDNG.page('features', {
    title: 'Features & Plans',
    render(params, query) {
      if (query.tab && ['flags', 'plans', 'overrides', 'rollouts'].includes(query.tab)) S.tab = query.tab;
      const tabs = u.tabs('ftabs', [{ id: 'flags', label: 'Feature flags', count: F.length }, { id: 'plans', label: 'Plans & entitlements' }, { id: 'overrides', label: 'Tenant overrides', count: O.length }, { id: 'rollouts', label: 'Rollouts', count: R.length }], S.tab);
      return `<div class="pg-features">${u.pageHeader({ title: 'Features & Plans', desc: `Control which capabilities each POS tenant gets. ${KDNG.env === 'production' ? 'You are on <strong>Production</strong>: kill switches affect live shops.' : 'You are on <strong>Staging</strong>.'}`,
        actions: `<a class="btn btn--primary" href="#/features/new">${icon('plus')}Create feature flag</a>` })}
        <div class="stack" style="--gap:16px">${tabs}
        ${u.tabPanel('ftabs', 'flags', S.tab, flagsPanel())}${u.tabPanel('ftabs', 'plans', S.tab, '<div id="pl-root"></div>')}${u.tabPanel('ftabs', 'overrides', S.tab, overridesPanel())}${u.tabPanel('ftabs', 'rollouts', S.tab, '<div id="ro-root"></div>')}</div></div>`;
    },
    mount(root, params) {
      u.bindTabs(root, (t) => { S.tab = t; });
      flagsTable(root);
      const q = root.querySelector('#ft-q'); q.addEventListener('input', () => { S.q = q.value; flagsTable(root); });
      root.querySelector('#ft-cat').addEventListener('change', (e) => { S.cat = e.target.value; flagsTable(root); });
      root.querySelector('#ft-st').addEventListener('change', (e) => { S.st = e.target.value; flagsTable(root); });
      renderPlans(root);
      overridesTable(root);
      const oq = root.querySelector('#ov-q'); oq.addEventListener('input', () => { S.ovQ = oq.value; overridesTable(root); });
      root.querySelector('#ov-add').addEventListener('click', () => openOverride(S.ovFeature));
      root.querySelector('#ov-clear')?.addEventListener('click', () => { S.ovFeature = ''; KDNG.route(); });
      wireRollouts(root);
      if (params[0] === 'new') openNew();
      else if (params[0]) openFeature(params[0]);
    },
  });
})();
