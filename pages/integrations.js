/* Integrations & MCP: the extension platform. Modules, per-tenant MCP servers, tool registry, API keys, webhooks. */
KDNG.css('integrations', `
.pg-integrations .mod-ic { width: 36px; height: 36px; border-radius: var(--r); display: grid; place-items: center; background: var(--brand-soft); color: var(--brand-text); flex: none; }
.pg-integrations .mod-ic--off { background: var(--surface-sunken); color: var(--text-3); }
.pg-integrations .sect { padding: 18px 0; border-top: 1px solid var(--border); }
.pg-integrations .sect:first-child { border-top: 0; padding-top: 0; }
.pg-integrations .sect > h3 { font-size: var(--fs-md); margin: 0 0 4px; }
.pg-integrations .sect > .sub { color: var(--text-3); font-size: var(--fs-sm); margin-bottom: 12px; }
.pg-integrations .ep { display: inline-flex; align-items: center; gap: 4px; }
.pg-integrations .ep code { font-family: var(--font-mono); font-size: 12px; color: var(--text-2); }
.pg-integrations .cp { border: 0; background: transparent; color: var(--text-3); cursor: pointer; padding: 4px; border-radius: var(--r-sm); display: inline-flex; }
.pg-integrations .cp:hover { color: var(--text); background: var(--surface-hover); }
.pg-integrations .scope-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-bottom: 1px solid var(--border); }
.pg-integrations .scope-row:last-child { border-bottom: 0; }
.pg-integrations .box { border: 1px solid var(--border); border-radius: var(--r); }
.pg-integrations .box__h { padding: 8px 12px; background: var(--surface-2); border-bottom: 1px solid var(--border); font-size: var(--fs-xs); font-weight: 600; color: var(--text-3); text-transform: uppercase; letter-spacing: .04em; display: flex; justify-content: space-between; align-items: center; }
.pg-integrations .num-in { width: 76px; height: 28px; text-align: center; padding: 0 6px; }
.pg-integrations .tagrow { display: flex; flex-wrap: wrap; gap: 4px; }
.pg-integrations .mono-ta { font-family: var(--font-mono); font-size: 12.5px; min-height: 220px; }
`);

(function () {
  const D = KDNG.data; const u = UI; const { esc, icon, fmt } = u;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const tname = (slug) => (D.findTenant(slug) || { name: slug }).name;
  const S = { tab: 'modules', keyQ: '' };
  const copy = (txt, what) => { try { navigator.clipboard.writeText(txt); } catch (e) { /* file:// */ } u.toast(`Copied ${what}`); };
  const cpBtn = (txt, what) => `<button type="button" class="cp" data-copy="${esc(txt)}" data-what="${esc(what)}" aria-label="Copy ${esc(what)}" data-tip="Copy">${icon('copy', 'icon--sm')}</button>`;
  function bindCopy(el) { el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); copy(b.dataset.copy, b.dataset.what); })); }
  function watchClose(el, myHash, backHash) {
    const mo = new MutationObserver(() => {
      if (el.isConnected) return; mo.disconnect();
      if (!document.querySelector('[data-layer]') && location.hash.split('?')[0] === myHash) location.hash = backHash;
    });
    mo.observe(document.body, { childList: true });
  }
  /* A confirm replaces the drawer (one layer at a time), so reopen the drawer afterwards. */
  function confirmThen(opts, reopen) {
    const m = u.confirm({ ...opts, onConfirm: (r) => { opts.onConfirm(r); setTimeout(reopen, 0); } });
    m.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => setTimeout(reopen, 0)));
    return m;
  }
  const drawerOpen = () => !!document.querySelector('.drawer[data-layer]');
  let ROOT = null;

  /* ---------------------------------------------------- DATA ---- */
  const MODULES = [
    { key: 'payments.khqr_bakong', name: 'KHQR / Bakong', icon: 'qr', category: 'Payment provider', status: 'connected', tenants: 104, flag: 'payments.khqr', minPlan: 'Starter', desc: 'Dynamic and static KHQR through the National Bank of Cambodia’s Bakong network. Platform-owned merchant account.', secrets: [['BAKONG_TOKEN', '12 Nov 2026', 'Dara Kim'], ['BAKONG_SIGNING_KEY', '03 Aug 2026', 'Dara Kim']], cfg: { environment: 'production', callback_url: 'https://api.kdng.com/hooks/bakong', poll_interval_s: 5, currency: ['USD', 'KHR'] }, health: [99.9, 99.9, 99.8, 99.9, 100, 99.9, 99.9] },
    { key: 'payments.aba_payway', name: 'ABA PayWay', icon: 'card', category: 'Payment provider', status: 'beta', tenants: 11, flag: 'payments.aba_payway', minPlan: 'Business', desc: 'Card and ABA Pay checkout through PayWay. Each tenant brings its own merchant ID.', secrets: [['PAYWAY_PUBLIC_KEY', '02 Dec 2026', 'Kimheng Tan'], ['PAYWAY_API_KEY', '02 Dec 2026', 'Kimheng Tan']], cfg: { environment: 'production', return_url: 'https://pay.kdng.com/aba/return', capture: 'automatic', tenant_merchant_id: 'required' }, health: [99.1, 99.4, 98.8, 99.5, 99.6, 99.3, 99.5] },
    { key: 'notify.telegram', name: 'Telegram notifications', icon: 'send', category: 'Notification channel', status: 'connected', tenants: 57, flag: '', minPlan: 'Starter', desc: 'Daily sales summary, low-stock alerts and shift-close reports sent to the owner’s Telegram.', secrets: [['TELEGRAM_BOT_TOKEN', '19 Sep 2026', 'Vuthy Sok']], cfg: { bot: '@kdng_pos_bot', digest_time: '21:00', timezone: 'Asia/Phnom_Penh', languages: ['km', 'en'] }, health: [100, 100, 99.9, 100, 100, 100, 100] },
    { key: 'notify.sms', name: 'SMS gateway', icon: 'phone', category: 'Notification channel', status: 'degraded', tenants: 38, flag: '', minPlan: 'Business', desc: 'OTP and receipt SMS to Cambodian mobile numbers through a local aggregator (Cellcard, Smart, Metfone).', secrets: [['SMS_API_KEY', '27 Oct 2026', 'Dara Kim']], cfg: { sender_id: 'KDNG', route: 'local_aggregator', fallback: 'none', max_per_tenant_day: 500 }, health: [99.2, 98.7, 97.9, 96.4, 94.8, 95.5, 95.1] },
    { key: 'notify.email', name: 'Email (transactional)', icon: 'mail', category: 'Notification channel', status: 'connected', tenants: 109, flag: '', minPlan: 'Starter', desc: 'Invoices, receipts, password resets and staff invitations. SPF, DKIM and DMARC aligned on kdng.com.', secrets: [['SMTP_PASSWORD', '08 Oct 2026', 'Vuthy Sok']], cfg: { from: 'no-reply@kdng.com', reply_to: 'support@kdng.com', provider: 'smtp_relay', daily_cap: 20000 }, health: [100, 99.9, 100, 100, 99.9, 100, 100] },
    { key: 'ops.sentry', name: 'Sentry', icon: 'activity', category: 'Webhook source', status: 'connected', tenants: 123, flag: '', minPlan: 'Platform', desc: 'Crash and error reporting from POS apps and the API. Receives events; alerts forward to the Ops channel.', secrets: [['SENTRY_DSN', '14 Jul 2026', 'Vuthy Sok']], cfg: { org: 'kdng', projects: ['pos-android', 'pos-web', 'api'], sample_rate: 0.2, scrub_pii: true }, health: [100, 100, 100, 100, 100, 100, 100] },
    { key: 'export.accounting', name: 'Accounting export', icon: 'file', category: 'Data export', status: 'planned', tenants: 0, flag: 'accounting.export', minPlan: 'Business', desc: 'Journal export to accounting software used by Cambodian SMEs. Planned for Q1 2027.', secrets: [], cfg: { formats: ['csv', 'xlsx'], chart_of_accounts: 'per_tenant' }, health: [] },
    { key: 'compliance.gdt_einvoice', name: 'GDT e-invoicing', icon: 'receipt', category: 'Data export', status: 'planned', tenants: 0, flag: 'einvoice.gdt', minPlan: 'Premium', desc: 'Submit tax invoices to the General Department of Taxation. Waiting on the GDT sandbox credentials.', secrets: [], cfg: { endpoint: 'sandbox', submit_mode: 'on_payment' }, health: [] },
    { key: 'ai.mcp_server', name: 'MCP server', icon: 'bot', category: 'MCP tool pack', status: 'beta', tenants: 4, flag: 'ai.mcp_server', minPlan: 'Premium', desc: 'Per-tenant Model Context Protocol endpoint so AI assistants can read reports and stock with scoped, logged tools.', secrets: [['MCP_SIGNING_KEY', '30 Nov 2026', 'Sreyneang Phan']], cfg: { issuer: 'https://auth.kdng.com', token_ttl_min: 60, pkce: 'required', default_scopes: ['read'] }, health: [99.4, 99.6, 98.9, 99.1, 98.2, 97.6, 98.8] },
  ];
  const TYPES = ['Payment provider', 'Notification channel', 'MCP tool pack', 'Data export', 'Webhook source'];

  const TOOLS = [
    { name: 'reports.sales_summary', mode: 'read', minPlan: 'Premium', version: '1.2.0', limit: 30, desc: 'Sales totals by day, shop and payment method for a date range.', schema: { type: 'object', required: ['from', 'to'], properties: { from: { type: 'string', format: 'date' }, to: { type: 'string', format: 'date' }, shop_id: { type: 'string', description: 'Optional. Defaults to all shops.' }, group_by: { enum: ['day', 'shop', 'payment_method'], default: 'day' } } } },
    { name: 'inventory.stock_levels', mode: 'read', minPlan: 'Premium', version: '1.1.3', limit: 30, desc: 'Current stock per product and branch, with a low-stock filter.', schema: { type: 'object', properties: { shop_id: { type: 'string' }, sku: { type: 'string' }, low_stock_only: { type: 'boolean', default: false }, limit: { type: 'integer', maximum: 200, default: 50 } } } },
    { name: 'products.search', mode: 'read', minPlan: 'Premium', version: '1.0.4', limit: 60, desc: 'Find products by name (Khmer or English), barcode or SKU.', schema: { type: 'object', required: ['query'], properties: { query: { type: 'string', minLength: 2 }, category: { type: 'string' }, limit: { type: 'integer', maximum: 50, default: 20 } } } },
    { name: 'customers.lookup', mode: 'read', minPlan: 'Premium', version: '1.0.1', limit: 20, desc: 'Look up a customer by phone or ID. Phone and email are masked (+855 12 ••• 345).', schema: { type: 'object', oneOf: [{ required: ['phone_last4'] }, { required: ['customer_id'] }], properties: { phone_last4: { type: 'string', pattern: '^[0-9]{4}$' }, customer_id: { type: 'string' } }, 'x-pii': 'masked' } },
    { name: 'products.update_price', mode: 'write', minPlan: 'Premium', version: '0.9.0', limit: 10, desc: 'Change the selling price of one product. Logged with the AI client and the prompt context.', schema: { type: 'object', required: ['product_id', 'price_cents', 'currency'], properties: { product_id: { type: 'string' }, price_cents: { type: 'integer', minimum: 0 }, currency: { enum: ['USD', 'KHR'] }, reason: { type: 'string', maxLength: 200 } } } },
    { name: 'inventory.adjust_stock', mode: 'write', minPlan: 'Premium', version: '0.9.0', limit: 10, desc: 'Add or remove stock for one product in one shop, with a mandatory reason.', schema: { type: 'object', required: ['shop_id', 'product_id', 'delta', 'reason'], properties: { shop_id: { type: 'string' }, product_id: { type: 'string' }, delta: { type: 'integer', not: { const: 0 } }, reason: { enum: ['count_correction', 'damaged', 'received', 'expired'] } } } },
  ];
  const READ = TOOLS.filter((t) => t.mode === 'read'); const WRITE = TOOLS.filter((t) => t.mode === 'write');

  const mk = (slug, status, enabled, clients, calls24h, err, last, limits = {}) => ({ slug, status, tools: Object.fromEntries(TOOLS.map((t) => [t.name, enabled.includes(t.name)])), clients, calls24h, err, last, limits: { ...Object.fromEntries(TOOLS.map((t) => [t.name, t.limit])), ...limits }, owner: (D.findTenant(slug) || {}).owner });
  const SERVERS = [
    mk('kampot-pepper-cafe', 'active', ['reports.sales_summary', 'inventory.stock_levels', 'products.search', 'customers.lookup'], [{ id: 'c1', name: 'Claude (claude.ai connector)', user: 'Lina Meas', scopes: 'read', used: 2 }, { id: 'c2', name: 'Claude Desktop', user: 'Sokha Meas', scopes: 'read', used: 140 }], 1284, 0.6, 2),
    mk('mekong-hardware', 'active', ['reports.sales_summary', 'inventory.stock_levels', 'products.search', 'products.update_price'], [{ id: 'c1', name: 'Claude Desktop', user: 'Heng Lim', scopes: 'read, write', used: 9 }, { id: 'c2', name: 'n8n workflow “Price sync”', user: 'Heng Lim', scopes: 'read, write', used: 31 }, { id: 'c3', name: 'Cursor', user: 'Sovanna Lim', scopes: 'read', used: 4300 }], 642, 1.1, 9, { 'products.update_price': 5 }),
    mk('snv-seafood', 'paused', ['reports.sales_summary', 'inventory.stock_levels'], [{ id: 'c1', name: 'Claude (claude.ai connector)', user: 'Visal Prak', scopes: 'read', used: 2900 }], 0, 0, 2900),
    mk('sovann-mart', 'active', ['reports.sales_summary', 'products.search'], [{ id: 'c1', name: 'Claude Desktop', user: 'Sovann Keo', scopes: 'read', used: 35 }], 97, 3.1, 35),
  ];
  const srv = (slug) => SERVERS.find((s) => s.slug === slug);
  const enabledCount = (s) => Object.values(s.tools).filter(Boolean).length;
  const endpoint = (slug) => `https://mcp.kdng.com/t/${slug}`;

  function callsFor(s) {
    const names = TOOLS.filter((t) => s.tools[t.name]).map((t) => t.name); if (!names.length) return [];
    let seed = [...s.slug].reduce((a, c) => a + c.charCodeAt(0), 0); const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    let sec = s.status === 'paused' ? 0 : 9 * 3600 + 14 * 60; const out = [];
    for (let i = 0; i < 8; i++) {
      sec -= Math.round(40 + rnd() * 600); const c = s.clients[Math.floor(rnd() * s.clients.length)]; const tool = names[Math.floor(rnd() * names.length)];
      const r = rnd(); const result = r > 0.93 ? 'error' : r > 0.86 ? 'denied' : r > 0.8 ? 'rate limited' : 'ok';
      out.push({ time: `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`, client: c.name, tool, ms: Math.round(60 + rnd() * rnd() * 900), result });
    }
    if (s.status === 'paused') out.forEach((o) => { o.time = '19 Dec ' + o.time; });
    return out;
  }
  const resultBadge = (r) => u.badge(r, { ok: 'success', error: 'danger', denied: 'warning', 'rate limited': 'warning' }[r]);

  const KEYS = [
    { id: 1, prefix: 'kdng_live_7Hq…x4A2', name: 'ERP sync', tenant: 'kampot-pepper-cafe', scopes: ['orders:read', 'products:read', 'stock:write'], created: '2026-09-02', used: 3, status: 'active' },
    { id: 2, prefix: 'kdng_live_Zt3…m9Qe', name: 'Accounting bridge', tenant: 'mekong-hardware', scopes: ['orders:read', 'invoices:read'], created: '2026-10-11', used: 22, status: 'active' },
    { id: 3, prefix: 'kdng_live_c8P…2LwK', name: 'Website stock widget', tenant: 'snv-seafood', scopes: ['products:read', 'stock:read'], created: '2026-11-19', used: 1, status: 'active' },
    { id: 4, prefix: 'kdng_live_Rb5…Hn0d', name: 'Telegram bot', tenant: 'sovann-mart', scopes: ['orders:read'], created: '2026-08-24', used: 9400, status: 'active' },
    { id: 5, prefix: 'kdng_test_1Ae…vP7s', name: 'Staging experiments', tenant: 'kampot-pepper-cafe', scopes: ['orders:read', 'orders:write'], created: '2026-12-01', used: 120, status: 'active' },
    { id: 6, prefix: 'kdng_live_Wq2…Tj6y', name: 'Old POS importer', tenant: 'riverside-noodle', scopes: ['products:write'], created: '2026-03-17', used: 64000, status: 'revoked' },
  ];
  const WEBHOOKS = [
    { id: 1, url: 'https://erp.kampotpepper.com.kh/hooks/kdng', tenant: 'kampot-pepper-cafe', events: ['order.paid', 'stock.low'], rate: 99.8, last: 1, status: 'active' },
    { id: 2, url: 'https://hooks.mekonghw.com/pos/events', tenant: 'mekong-hardware', events: ['order.paid', 'order.refunded', 'shift.closed'], rate: 96.4, last: 4, status: 'degraded' },
    { id: 3, url: 'https://api.sihanoukseafood.kh/webhooks/kdng', tenant: 'snv-seafood', events: ['order.paid'], rate: 82.1, last: 18, status: 'degraded' },
    { id: 4, url: 'https://n8n.sovannmart.com/webhook/kdng-stock', tenant: 'sovann-mart', events: ['stock.low'], rate: 100, last: 340, status: 'active' },
  ];
  let FAILED = [
    { id: 1, hook: 3, event: 'order.paid', code: 503, attempt: '4 of 6', mins: 18, err: 'Service unavailable. Next retry in 32 min.' },
    { id: 2, hook: 3, event: 'order.paid', code: 'timeout', attempt: '3 of 6', mins: 41, err: 'No response within 10 s.' },
    { id: 3, hook: 2, event: 'shift.closed', code: 500, attempt: '2 of 6', mins: 66, err: 'Internal server error from receiver.' },
    { id: 4, hook: 2, event: 'order.refunded', code: 410, attempt: '1 of 6', mins: 130, err: 'Gone. Receiver says this path no longer exists.' },
  ];

  /* ------------------------------------------------ MODULES ------ */
  function modulesPanel() {
    const deg = MODULES.filter((m) => m.status === 'degraded');
    const cards = MODULES.map((m) => {
      const off = m.status === 'planned';
      return u.card({ body: `<div class="row" style="--gap:12px;align-items:flex-start"><span class="mod-ic ${off ? 'mod-ic--off' : ''}">${icon(m.icon)}</span><div class="grow"><div class="row row--between"><h3 style="margin:0;font-size:var(--fs-md)">${esc(m.name)}</h3>${u.status(m.status)}</div><div class="small muted">${esc(m.category)}</div></div></div>
        <p class="small" style="margin:12px 0;min-height:60px;color:var(--text-2)">${esc(m.desc)}</p>
        <div class="key-value"><span>Tenants using</span><span class="strong">${m.key === 'ops.sentry' ? 'All (platform)' : fmt.num(m.tenants)}</span></div>
        <div class="key-value"><span>Minimum plan</span><span>${esc(m.minPlan)}</span></div>
        <div class="key-value"><span>Feature flag</span><span>${m.flag ? `<a class="tag" href="#/features/${esc(m.flag)}">${esc(m.flag)}</a>` : '<span class="muted">None (platform-wide)</span>'}</span></div>`,
        foot: `<div class="row row--between"><span class="xs muted mono">${esc(m.key)}</span>${u.btn('Configure', { size: 'sm', icon: 'settings', attrs: { 'data-cfg': m.key, 'aria-label': `Configure ${m.name}` } })}</div>` });
    }).join('');
    return `${deg.length ? `<div style="margin-bottom:16px">${u.callout('warning', `${deg[0].name} is degraded`, 'Delivery p95 is 38 s (normally under 6 s) since 07:40 ICT. Receipt SMS may arrive late for 38 tenants. Smart and Metfone routes are slowest.')}</div>` : ''}<div class="grid grid-3">${cards}</div>`;
  }
  function openModule(key) {
    const m = MODULES.find((x) => x.key === key);
    const body = `<div class="pg-integrations"><div class="sect"><div class="row" style="--gap:12px"><span class="mod-ic">${icon(m.icon)}</span><div class="grow"><div class="strong">${esc(m.name)}</div><div class="small muted">${esc(m.category)} · <span class="mono">${esc(m.key)}</span></div></div>${u.status(m.status)}</div><p class="small" style="margin:12px 0 0">${esc(m.desc)}</p></div>
      ${m.status === 'planned' ? `<div class="sect">${u.callout('info', 'Not released yet', 'Tenants cannot enable this module. Configuration is saved but inactive until the linked flag goes live.')}</div>` : `<div class="sect"><div class="row row--between"><div><h3>Enabled for new tenants</h3><div class="sub" style="margin:0">Existing tenants keep their own setting.</div></div>${u.switchEl({ id: 'mc-on', checked: m.status !== 'planned', srLabel: `${m.name} enabled for new tenants` })}</div></div>
      <div class="sect"><h3>Health, last 7 days</h3><div class="row" style="--gap:16px">${u.sparkline(m.health, { w: 220, h: 40, tone: m.status === 'degraded' ? 'warning' : 'brand' })}<div><div class="strong">${m.health[m.health.length - 1]}%</div><div class="xs muted">Success rate today</div></div></div></div>`}
      <div class="sect"><h3>Settings</h3><div class="sub">Non-secret values, validated against the module’s config schema.</div><pre class="codeblock">${esc(JSON.stringify(m.cfg, null, 2))}</pre></div>
      <div class="sect"><h3>Secrets</h3><div class="sub">Stored encrypted, never shown again. Rotating issues a new value and keeps the old one valid for 24 hours.</div>
        ${m.secrets.length ? `<div class="box">${m.secrets.map(([n, d, by]) => `<div class="scope-row"><div class="grow"><div class="mono small strong">${esc(n)}</div><div class="xs muted">Set ${esc(d)} by ${esc(by)} · ••••••••••••</div></div>${u.btn('Rotate', { size: 'sm', attrs: { 'data-rot': n, 'aria-label': `Rotate ${n}` } })}</div>`).join('')}</div>` : '<div class="small muted">No secrets configured yet.</div>'}</div></div>`;
    const el = u.drawer({ title: m.name, sub: `Module · ${esc(m.category)}`, body, foot: `${u.btn('Close', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Save settings', { variant: 'primary', attrs: { id: 'mc-save' } })}` });
    el.querySelectorAll('[data-rot]').forEach((b) => b.addEventListener('click', () => confirmThen({ title: `Rotate ${b.dataset.rot}`, confirmLabel: 'Request rotation', requireApproval: true, reason: true, body: `<p>Rotating signing keys and provider credentials needs a second Super Admin. The old value stays valid for 24 hours after approval.</p>`, onConfirm() {} }, () => openModule(key))));
    el.querySelector('#mc-save').addEventListener('click', () => { u.closeLayer(); u.toast(`Saved ${m.name} settings`); });
  }

  function openRegister() {
    const sample = JSON.stringify({ type: 'object', required: ['merchant_id'], properties: { merchant_id: { type: 'string', title: 'Merchant ID' }, environment: { enum: ['sandbox', 'production'], default: 'sandbox' }, callback_url: { type: 'string', format: 'uri' } } }, null, 2);
    const body = `<div class="pg-integrations"><div class="stack" style="--gap:16px">
      ${u.callout('info', 'A module is a plug-in point, not code', 'Registering adds it to this catalog, gates it behind a feature flag and gives tenants a settings form from the schema. The adapter itself ships in a platform release.')}
      <div class="form-grid">
        <div class="field"><label for="rm-key">Key<span class="req" aria-hidden="true">*</span></label><input class="input input--mono" id="rm-key" placeholder="payments.wing_money" autocomplete="off"><span class="hint">Lowercase, dots and underscores. Cannot be renamed later.</span><span class="error-text" id="rm-key-err" hidden></span></div>
        ${u.field({ label: 'Name', id: 'rm-name', required: true, placeholder: 'Wing Money' })}
        ${u.field({ label: 'Type', id: 'rm-type', options: TYPES })}
        ${u.field({ label: 'Minimum plan', id: 'rm-plan', options: ['Starter', 'Business', 'Premium'], value: 'Business' })}
        ${u.field({ label: 'Linked feature flag', id: 'rm-flag', full: true, options: [{ value: '', label: 'None: available to every plan' }, ...D.features.map((f) => ({ value: f.key, label: `${f.name} (${f.key})` }))], hint: 'Tenants only see the module when this flag evaluates to on for them.' })}
        <div class="field full"><div class="row row--between"><label for="rm-schema">Config schema (JSON Schema)<span class="req" aria-hidden="true">*</span></label>${u.btn('Insert sample', { variant: 'ghost', size: 'sm', attrs: { id: 'rm-sample' } })}</div><textarea class="textarea mono-ta" id="rm-schema" spellcheck="false" placeholder="${esc(sample)}"></textarea><span class="hint">Becomes the tenant settings form. Mark credentials with <code>"x-secret": true</code>.</span><span class="error-text" id="rm-schema-err" hidden></span></div>
      </div>
      ${u.callout('warning', 'Secrets', 'Secret fields are stored encrypted, never shown again. Staff and tenant owners can only replace them.')}
    </div></div>`;
    const el = u.drawer({ title: 'Register module', sub: 'Add a pluggable integration to the catalog', wide: true, body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Register module', { variant: 'primary', attrs: { id: 'rm-save' } })}` });
    watchClose(el, '#/integrations/new', '#/integrations');
    const $ = (s) => el.querySelector(s);
    const err = (id, msg) => { const e = $(id); e.hidden = !msg; e.innerHTML = msg ? icon('alert', 'icon--sm') + esc(msg) : ''; };
    $('#rm-sample').addEventListener('click', () => { $('#rm-schema').value = sample; });
    $('#rm-save').addEventListener('click', () => {
      const key = $('#rm-key').value.trim(); const name = $('#rm-name').value.trim(); let ok = true;
      if (!/^[a-z]+(\.[a-z_]+)+$/.test(key)) { err('#rm-key-err', 'Use a key like payments.wing_money (lowercase, dot-separated).'); ok = false; } else if (MODULES.some((m) => m.key === key)) { err('#rm-key-err', 'That key is already registered.'); ok = false; } else err('#rm-key-err', '');
      if (!name) { $('#rm-name').setAttribute('aria-invalid', 'true'); ok = false; }
      let cfg = {}; try { cfg = JSON.parse($('#rm-schema').value || ''); err('#rm-schema-err', ''); } catch (e) { err('#rm-schema-err', 'Schema is not valid JSON: ' + e.message); ok = false; }
      if (!ok) return;
      MODULES.push({ key, name, icon: 'plug', category: $('#rm-type').value, status: 'planned', tenants: 0, flag: $('#rm-flag').value, minPlan: $('#rm-plan').value, desc: 'Registered by ' + D.me.name + '. Adapter not shipped yet.', secrets: [], cfg: { schema: 'registered' }, health: [] });
      u.closeLayer(); S.tab = 'modules'; u.toast(`Registered ${name}. It stays Planned until its adapter ships.`); location.hash = '#/integrations';
      if (ROOT) KDNG.route();
    });
  }

  /* ------------------------------------------------ MCP ---------- */
  function mcpPanel() {
    const bad = SERVERS.filter((s) => s.err >= 2 && s.status === 'active');
    return `<div class="stack" style="--gap:16px">${u.callout('info', 'One MCP endpoint per tenant', `Each tenant with <code>ai.mcp_server</code> gets an endpoint like <code>https://mcp.kdng.com/t/&lt;slug&gt;</code>. AI assistants connect via OAuth 2.1 with PKCE, tools are scoped per tenant, and every call is logged with the client, tool and result.`)}
      ${bad.length ? u.callout('warning', `${esc(tname(bad[0].slug))} has a ${bad[0].err}% tool error rate`, 'Above the 2% guardrail for the last 24 hours. Most failures are customers.lookup timeouts.') : ''}
      ${u.card({ flush: true, body: `<div class="toolbar"><span class="strong">${SERVERS.length} MCP servers</span><span class="muted small">${SERVERS.filter((s) => s.status === 'active').length} active · ${fmt.num(SERVERS.reduce((a, s) => a + s.calls24h, 0))} calls in 24 h</span><span class="grow"></span>${u.btn('Enable MCP for tenant', { variant: 'primary', size: 'sm', icon: 'plus', attrs: { id: 'mcp-add' } })}</div><div id="mcp-tbl"></div>` })}</div>`;
  }
  function mcpTable() {
    ROOT.querySelector('#mcp-tbl').innerHTML = u.table([
      { key: 't', label: 'Tenant', render: (s) => `<div class="cell-primary">${u.avatar(tname(s.slug), 'sm', true)}<div><div class="cell-primary__title">${esc(tname(s.slug))}</div><div class="cell-primary__sub">${esc(D.planName((D.findTenant(s.slug) || {}).plan))}</div></div></div>` },
      { key: 'e', label: 'Endpoint', render: (s) => `<span class="ep"><code>${esc(endpoint(s.slug))}</code>${cpBtn(endpoint(s.slug), 'endpoint')}</span>` },
      { key: 's', label: 'Status', render: (s) => u.status(s.status) },
      { key: 'tl', label: 'Tools', num: true, render: (s) => `${enabledCount(s)} <span class="muted">/ ${TOOLS.length}</span>` },
      { key: 'c', label: 'Clients', num: true, render: (s) => s.clients.length },
      { key: 'ca', label: 'Calls 24 h', num: true, render: (s) => fmt.num(s.calls24h) },
      { key: 'er', label: 'Error %', num: true, render: (s) => `<span style="${s.err >= 2 ? 'color:var(--danger);font-weight:600' : ''}">${s.err.toFixed(1)}%</span>` },
      { key: 'l', label: 'Last call', render: (s) => `<span class="small">${fmt.ago(s.last)}</span>` },
      { key: 'g', label: '', cls: 'col-actions', render: () => icon('chevron-right', 'muted') },
    ], SERVERS, { id: 'mcp-table', rowAttrs: (s) => ({ 'data-slug': s.slug, class: 'is-clickable' }) });
    bindCopy(ROOT);
    ROOT.querySelectorAll('#mcp-table tr[data-slug]').forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('button,a')) return; openServer(tr.dataset.slug); }));
  }
  function openServer(slug) {
    const s = srv(slug); const t = D.findTenant(slug); const calls = callsFor(s);
    const refresh = () => { mcpTable(); if (drawerOpen()) openServer(slug); };
    const toolRow = (tl) => `<div class="scope-row"><div class="grow"><div class="mono small strong">${esc(tl.name)}</div><div class="xs muted">${esc(tl.desc)}</div></div>${u.switchEl({ id: 'ts-' + tl.name, checked: s.tools[tl.name], srLabel: `Enable ${tl.name} for ${t.name}` })}</div>`;
    const body = `<div class="pg-integrations">
      <div class="sect"><div class="row row--wrap" style="--gap:12px"><span class="ep"><code>${esc(endpoint(slug))}</code>${cpBtn(endpoint(slug), 'endpoint')}</span>${u.status(s.status)}<span class="grow"></span><span class="small muted">${fmt.num(s.calls24h)} calls · ${s.err.toFixed(1)}% errors · last call ${fmt.ago(s.last)}</span></div></div>
      <div class="sect"><h3>Authentication</h3><div class="sub">OAuth 2.1 with PKCE. Tokens last 60 minutes and are bound to one client.</div>
        <div class="box">${s.clients.length ? s.clients.map((c) => `<div class="scope-row"><div class="grow"><div class="strong small">${esc(c.name)}</div><div class="xs muted">Authorised by ${esc(c.user)} · scopes: ${esc(c.scopes)} · used ${fmt.ago(c.used)}</div></div>${u.btn('Revoke', { size: 'sm', variant: 'danger-ghost', attrs: { 'data-rev': c.id, 'aria-label': `Revoke ${c.name}` } })}</div>`).join('') : '<div class="scope-row small muted">No connected clients.</div>'}</div></div>
      <div class="sect"><h3>Tool scopes</h3><div class="sub">Only tools switched on here are visible to this tenant’s AI clients.</div>
        <div class="box" style="margin-bottom:12px"><div class="box__h"><span>Read</span><span class="xs" style="text-transform:none;letter-spacing:0;font-weight:400">Safe by default. Customer data is masked.</span></div>${READ.map(toolRow).join('')}</div>
        <div class="box"><div class="box__h"><span>Write</span>${u.badge('Off by default', 'warning')}</div>${WRITE.map(toolRow).join('')}</div></div>
      <div class="sect"><h3>Rate limits</h3><div class="sub">Calls per minute, per tool. Exceeding returns 429 to the client.</div>
        <div class="box">${TOOLS.filter((x) => s.tools[x.name]).map((x) => `<div class="scope-row"><div class="grow mono small">${esc(x.name)}</div><input class="input input--sm num-in" type="number" min="1" max="600" value="${s.limits[x.name]}" data-lim="${esc(x.name)}" aria-label="Calls per minute for ${esc(x.name)}"><span class="small muted nowrap">calls / min</span></div>`).join('') || '<div class="scope-row small muted">No tools enabled.</div>'}</div></div>
      <div class="sect"><h3>Recent tool calls</h3>${calls.length ? `<div class="box" style="overflow:hidden"><table class="table table--compact"><thead><tr><th>Time (ICT)</th><th>Client</th><th>Tool</th><th class="num">Latency</th><th>Result</th></tr></thead><tbody>${calls.map((c) => `<tr><td class="mono small nowrap">${esc(c.time)}</td><td class="small">${esc(c.client)}</td><td class="mono small">${esc(c.tool)}</td><td class="num small">${c.ms} ms</td><td>${resultBadge(c.result)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="small muted">No calls yet.</div>'}</div>
      <div class="sect"><div class="box" style="border-color:color-mix(in srgb, var(--danger) 40%, var(--border))"><div class="danger-row"><div><div class="strong">${s.status === 'paused' ? 'Resume server' : 'Pause server'}</div><div class="small muted">${s.status === 'paused' ? 'Clients can call tools again.' : 'Every call returns 503 until resumed. Tokens stay valid.'}</div></div>${u.btn(s.status === 'paused' ? 'Resume server' : 'Pause server', { icon: s.status === 'paused' ? 'play' : 'pause', attrs: { id: 'sv-pause' } })}</div>
        <div class="danger-row"><div><div class="strong">Revoke all tokens</div><div class="small muted">Disconnects all ${s.clients.length} client${s.clients.length === 1 ? '' : 's'} immediately. Owners must reauthorise.</div></div>${u.btn('Revoke all tokens', { variant: 'danger', icon: 'ban', attrs: { id: 'sv-revoke' } })}</div></div></div></div>`;
    const el = u.drawer({ title: t.name, sub: `MCP server · owner ${esc(t.owner)} · ${esc(D.planName(t.plan))} plan`, wide: true, body, foot: `${u.btn('Close', { attrs: { 'data-close': true } })}` });
    bindCopy(el);
    TOOLS.forEach((tl) => el.querySelector('[id="ts-' + tl.name + '"]').addEventListener('change', (e) => {
      if (!e.target.checked) { s.tools[tl.name] = false; mcpTable(); u.toast(`${tl.name} disabled for ${t.name}`, { undo: () => { s.tools[tl.name] = true; refresh(); } }); openServer(slug); return; }
      if (tl.mode === 'read') { s.tools[tl.name] = true; mcpTable(); u.toast(`${tl.name} enabled for ${t.name}`, { undo: () => { s.tools[tl.name] = false; refresh(); } }); openServer(slug); return; }
      e.target.checked = false;
      confirmThen({ title: `Allow AI to write: ${tl.name}`, confirmLabel: 'Enable write tool', danger: true, reason: true,
        body: `<p><strong>This lets an AI assistant change live data for ${esc(t.name)}.</strong> ${esc(tl.desc)}</p><div class="callout callout--warning" style="margin-top:12px">${icon('alert')}<div><div class="callout__title">Owner consent required</div><div class="callout__body">Only enable after ${esc(t.owner)} has agreed in writing. Put the ticket or message reference in the reason below. Every write is logged with the AI client and shown in the owner’s activity feed.</div></div></div>`,
        onConfirm() { s.tools[tl.name] = true; mcpTable(); } }, () => openServer(slug));
    }));
    el.querySelectorAll('[data-lim]').forEach((i) => i.addEventListener('change', () => { s.limits[i.dataset.lim] = Math.max(1, +i.value || 1); u.toast(`Rate limit for ${i.dataset.lim} set to ${s.limits[i.dataset.lim]} calls / min`); }));
    el.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', () => { const c = s.clients.find((x) => x.id === b.dataset.rev); confirmThen({ title: `Revoke ${c.name}`, confirmLabel: 'Revoke client', danger: true, body: `<p>${esc(c.user)} will have to sign in again to reconnect <strong>${esc(c.name)}</strong> to ${esc(t.name)}.</p>`, onConfirm() { s.clients = s.clients.filter((x) => x !== c); mcpTable(); } }, () => openServer(slug)); }));
    el.querySelector('#sv-pause').addEventListener('click', () => {
      const was = s.status; s.status = was === 'paused' ? 'active' : 'paused'; mcpTable(); openServer(slug);
      u.toast(`${t.name} MCP server ${s.status === 'paused' ? 'paused' : 'resumed'}`, { undo: () => { s.status = was; refresh(); } });
    });
    el.querySelector('#sv-revoke').addEventListener('click', () => confirmThen({ title: `Revoke all tokens for ${t.name}`, confirmLabel: 'Revoke all tokens', danger: true, typeToConfirm: slug, body: `<p>Disconnects <strong>${s.clients.length} client${s.clients.length === 1 ? '' : 's'}</strong> now. In-flight tool calls may fail. This cannot be undone; owners must reauthorise each assistant.</p>`, onConfirm() { s.clients = []; mcpTable(); } }, () => openServer(slug)));
  }
  function openEnableMcp() {
    const free = D.tenants.filter((t) => !srv(t.slug) && ['active', 'trial'].includes(t.status));
    const body = `<div class="pg-integrations"><div class="stack" style="--gap:16px">
      <div class="form-grid">${u.field({ label: 'Tenant', id: 'em-t', required: true, full: true, options: free.map((t) => ({ value: t.slug, label: `${t.name} · ${D.planName(t.plan)}` })) })}</div>
      <div id="em-warn"></div>
      <div class="field"><label>Starting tools</label><div class="box">${READ.map((tl) => `<label class="scope-row"><input type="checkbox" checked data-tool="${esc(tl.name)}" style="accent-color:var(--brand)"><span class="grow"><span class="mono small strong">${esc(tl.name)}</span><br><span class="xs muted">${esc(tl.desc)}</span></span></label>`).join('')}</div><span class="hint">Write tools start off. Enable them later from the server, with owner consent.</span></div>
      <label class="row" style="--gap:8px;align-items:flex-start"><input type="checkbox" id="em-c" style="accent-color:var(--brand);margin-top:3px"><span class="small">The owner has accepted the MCP data-sharing terms (v1.1).</span></label>
      <span class="error-text" id="em-err" hidden>${icon('alert', 'icon--sm')}Confirm owner consent first.</span></div></div>`;
    const el = u.drawer({ title: 'Enable MCP for tenant', sub: 'Creates an endpoint and a first OAuth client slot', body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Enable MCP', { variant: 'primary', attrs: { id: 'em-save' } })}` });
    const warn = () => { const t = D.findTenant(el.querySelector('#em-t').value); el.querySelector('#em-warn').innerHTML = t && t.plan !== 'premium' ? u.callout('warning', `${esc(t.name)} is on ${esc(D.planName(t.plan))}`, 'MCP is a Premium feature. Saving also creates a tenant override for <code>ai.mcp_server</code>, visible under Features & Plans.') : ''; };
    warn(); el.querySelector('#em-t').addEventListener('change', warn);
    el.querySelector('#em-save').addEventListener('click', () => {
      if (!el.querySelector('#em-c').checked) { el.querySelector('#em-err').hidden = false; return; }
      const slug = el.querySelector('#em-t').value; const on = [...el.querySelectorAll('[data-tool]')].filter((c) => c.checked).map((c) => c.dataset.tool);
      SERVERS.push(mk(slug, 'active', on, [], 0, 0, 0)); u.closeLayer(); mcpTable(); u.toast(`MCP enabled for ${tname(slug)}: ${endpoint(slug)}`);
    });
  }

  /* ------------------------------------------------ TOOLS -------- */
  function toolsPanel() {
    return u.card({ flush: true, body: `<div class="toolbar"><span class="strong">${TOOLS.length} tool definitions</span><span class="muted small">${READ.length} read · ${WRITE.length} write · shared by every MCP server</span><span class="grow"></span>${u.btn('Add tool', { variant: 'primary', size: 'sm', icon: 'plus', attrs: { id: 'tl-add' } })}</div><div id="tl-tbl"></div>` });
  }
  function toolsTable() {
    ROOT.querySelector('#tl-tbl').innerHTML = u.table([
      { key: 'n', label: 'Tool', render: (x) => `<span class="mono strong small">${esc(x.name)}</span>` },
      { key: 'd', label: 'Description', render: (x) => `<span class="small" style="display:block;max-width:420px">${esc(x.desc)}</span>` },
      { key: 'm', label: 'Access', render: (x) => u.badge(x.mode === 'read' ? 'Read' : 'Write', x.mode === 'read' ? 'info' : 'warning') },
      { key: 'p', label: 'Min plan', render: (x) => esc(x.minPlan) },
      { key: 'v', label: 'Version', render: (x) => `<span class="tag">${esc(x.version)}</span>` },
      { key: 'e', label: 'Servers using', num: true, render: (x) => SERVERS.filter((s) => s.tools[x.name]).length },
      { key: 'g', label: '', cls: 'col-actions', render: () => icon('chevron-right', 'muted') },
    ], TOOLS, { id: 'tl-table', rowAttrs: (x) => ({ 'data-tool': x.name, class: 'is-clickable' }) });
    ROOT.querySelectorAll('#tl-table tr[data-tool]').forEach((tr) => tr.addEventListener('click', () => openTool(tr.dataset.tool)));
  }
  function openTool(name) {
    const x = TOOLS.find((t) => t.name === name);
    const body = `<div class="pg-integrations"><div class="sect"><div class="row row--wrap" style="--gap:8px;margin-bottom:8px"><span class="tag">${esc(x.name)}</span>${u.badge(x.mode === 'read' ? 'Read' : 'Write', x.mode === 'read' ? 'info' : 'warning')}<span class="tag">v${esc(x.version)}</span></div><p style="margin:0">${esc(x.desc)}</p></div>
      <div class="sect"><div class="grid grid-2"><div class="key-value"><span>Minimum plan</span><span>${esc(x.minPlan)}</span></div><div class="key-value"><span>Default rate limit</span><span>${x.limit} calls / min</span></div><div class="key-value"><span>Servers using</span><span>${SERVERS.filter((s) => s.tools[x.name]).length}</span></div><div class="key-value"><span>Default state</span><span>${x.mode === 'read' ? 'On at enablement' : 'Off, owner consent'}</span></div></div></div>
      ${x.mode === 'write' ? `<div class="sect">${u.callout('warning', 'Write tool', 'Calls change live shop data. Each call is logged with the AI client, tool version and arguments, and is visible to the shop owner.')}</div>` : ''}
      <div class="sect"><h3>Input schema</h3><div class="sub">JSON Schema validated before the call reaches the POS API.</div><pre class="codeblock">${esc(JSON.stringify(x.schema, null, 2))}</pre></div></div>`;
    const el = u.drawer({ title: x.name, sub: 'Tool definition', body, wide: true, foot: `${u.btn('Close', { attrs: { 'data-close': true } })}` }); void el;
  }
  function openAddTool() {
    const body = `<div class="pg-integrations"><div class="form-grid">
      <div class="field"><label for="at-n">Tool name<span class="req" aria-hidden="true">*</span></label><input class="input input--mono" id="at-n" placeholder="orders.refund_summary" autocomplete="off"><span class="error-text" id="at-n-err" hidden></span></div>
      ${u.field({ label: 'Version', id: 'at-v', value: '0.1.0', mono: true })}
      ${u.field({ label: 'Description', id: 'at-d', textarea: true, full: true, required: true, hint: 'Written for the AI model: say what it returns and when to use it.' })}
      ${u.field({ label: 'Access', id: 'at-m', options: [{ value: 'read', label: 'Read (safe by default)' }, { value: 'write', label: 'Write (off by default, owner consent)' }] })}
      ${u.field({ label: 'Minimum plan', id: 'at-p', options: ['Starter', 'Business', 'Premium'], value: 'Premium' })}
      <div class="field full"><label for="at-s">Input schema<span class="req" aria-hidden="true">*</span></label><textarea class="textarea mono-ta" id="at-s" spellcheck="false">{\n  "type": "object",\n  "properties": {}\n}</textarea><span class="error-text" id="at-s-err" hidden></span></div></div></div>`;
    const el = u.drawer({ title: 'Add tool', sub: 'Becomes available to MCP servers after review', wide: true, body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Add tool', { variant: 'primary', attrs: { id: 'at-save' } })}` });
    const err = (id, m) => { const e = el.querySelector(id); e.hidden = !m; e.innerHTML = m ? icon('alert', 'icon--sm') + esc(m) : ''; };
    el.querySelector('#at-save').addEventListener('click', () => {
      const n = el.querySelector('#at-n').value.trim(); let ok = true; let schema;
      if (!/^[a-z]+(\.[a-z_]+)+$/.test(n)) { err('#at-n-err', 'Use a name like orders.refund_summary.'); ok = false; } else if (TOOLS.some((t) => t.name === n)) { err('#at-n-err', 'A tool with this name already exists.'); ok = false; } else err('#at-n-err', '');
      try { schema = JSON.parse(el.querySelector('#at-s').value); err('#at-s-err', ''); } catch (e) { err('#at-s-err', 'Invalid JSON: ' + e.message); ok = false; }
      if (!el.querySelector('#at-d').value.trim()) { el.querySelector('#at-d').setAttribute('aria-invalid', 'true'); ok = false; }
      if (!ok) return;
      TOOLS.push({ name: n, mode: el.querySelector('#at-m').value, minPlan: el.querySelector('#at-p').value, version: el.querySelector('#at-v').value, limit: 10, desc: el.querySelector('#at-d').value.trim(), schema });
      u.closeLayer(); toolsTable(); u.toast(`Added ${n}. Off for every tenant until enabled.`);
    });
  }

  /* ------------------------------------------------ KEYS --------- */
  function keysPanel() {
    return `<div class="stack" style="--gap:16px">${u.card({ title: 'API keys', sub: 'Public API keys issued to tenants. Only the prefix is stored in readable form.', flush: true, actions: u.btn('Issue key', { size: 'sm', icon: 'key', attrs: { id: 'k-add' } }), body: '<div id="k-tbl"></div>' })}
      ${u.card({ title: 'Webhook endpoints', sub: 'Signed with HMAC-SHA256. Failed deliveries retry 6 times over 24 hours.', flush: true, body: '<div id="w-tbl"></div>' })}
      ${u.card({ title: 'Recent failed deliveries', sub: 'Retry sends the original payload again with a fresh signature.', flush: true, body: '<div id="f-tbl"></div>' })}</div>`;
  }
  function keysTable() {
    ROOT.querySelector('#k-tbl').innerHTML = u.table([
      { key: 'p', label: 'Key', render: (k) => `<div class="mono small strong">${esc(k.prefix)}</div><div class="xs muted">${esc(k.name)}</div>` },
      { key: 't', label: 'Tenant', render: (k) => esc(tname(k.tenant)) },
      { key: 's', label: 'Scopes', render: (k) => `<div class="tagrow">${k.scopes.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` },
      { key: 'c', label: 'Created', render: (k) => `<span class="small">${fmt.date(k.created)}</span>` },
      { key: 'u', label: 'Last used', render: (k) => `<span class="small">${k.status === 'revoked' ? 'Never since revoke' : fmt.ago(k.used)}</span>` },
      { key: 'st', label: 'Status', render: (k) => u.status(k.status) },
      { key: 'r', label: '', cls: 'col-actions', render: (k) => k.status === 'revoked' ? '' : u.btn('Revoke', { size: 'sm', variant: 'danger-ghost', attrs: { 'data-krev': k.id, 'aria-label': `Revoke key ${k.prefix}` } }) },
    ], KEYS, { id: 'k-table', compact: true });
    ROOT.querySelectorAll('[data-krev]').forEach((b) => b.addEventListener('click', () => { const k = KEYS.find((x) => x.id === +b.dataset.krev);
      u.confirm({ title: `Revoke ${k.prefix}`, confirmLabel: 'Revoke key', danger: true, body: `<p>Requests using this key from <strong>${esc(tname(k.tenant))}</strong> (“${esc(k.name)}”) start failing with 401 immediately. This cannot be undone; the tenant must issue a new key.</p>`, onConfirm() { k.status = 'revoked'; keysTable(); } }); }));
  }
  function hooksTables() {
    ROOT.querySelector('#w-tbl').innerHTML = u.table([
      { key: 'u', label: 'Endpoint', render: (w) => `<div class="mono small strong truncate" style="max-width:320px">${esc(w.url)}</div><div class="xs muted">${esc(tname(w.tenant))}</div>` },
      { key: 'e', label: 'Events', render: (w) => `<div class="tagrow">${w.events.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` },
      { key: 'r', label: 'Success (7 d)', num: true, render: (w) => `<span style="${w.rate < 90 ? 'color:var(--danger);font-weight:600' : w.rate < 98 ? 'color:var(--warning);font-weight:600' : ''}">${w.rate.toFixed(1)}%</span>` },
      { key: 'l', label: 'Last delivery', render: (w) => `<span class="small">${fmt.ago(w.last)}</span>` },
      { key: 's', label: 'Status', render: (w) => u.status(w.status) },
    ], WEBHOOKS, { id: 'w-table', compact: true });
    const f = ROOT.querySelector('#f-tbl');
    f.innerHTML = u.table([
      { key: 'h', label: 'Endpoint', render: (x) => { const w = WEBHOOKS.find((h) => h.id === x.hook); return `<div class="mono small truncate" style="max-width:300px">${esc(w.url)}</div><div class="xs muted">${esc(tname(w.tenant))}</div>`; } },
      { key: 'e', label: 'Event', render: (x) => `<span class="tag">${esc(x.event)}</span>` },
      { key: 'c', label: 'Response', render: (x) => u.badge(String(x.code), 'danger') },
      { key: 'a', label: 'Attempt', render: (x) => `<span class="small">${esc(x.attempt)}</span>` },
      { key: 'm', label: 'Error', render: (x) => `<span class="small">${esc(x.err)}</span><div class="xs muted">${fmt.ago(x.mins)}</div>` },
      { key: 'r', label: '', cls: 'col-actions', render: (x) => u.btn('Retry', { size: 'sm', icon: 'refresh', attrs: { 'data-retry': x.id, 'aria-label': `Retry ${x.event} delivery` } }) },
    ], FAILED, { id: 'f-table', compact: true, emptyHtml: u.empty({ icon: 'check-circle', title: 'No failed deliveries', body: 'Every webhook delivered within its retry window.' }) });
    f.querySelectorAll('[data-retry]').forEach((b) => b.addEventListener('click', () => { const x = FAILED.find((y) => y.id === +b.dataset.retry); FAILED = FAILED.filter((y) => y !== x); hooksTables(); u.toast(`Retry queued for ${x.event}`, { undo: () => { FAILED.push(x); FAILED.sort((a, c) => a.id - c.id); hooksTables(); } }); }));
  }
  function openIssueKey() {
    const scopes = ['orders:read', 'orders:write', 'products:read', 'products:write', 'stock:read', 'stock:write', 'invoices:read'];
    const body = `<div class="pg-integrations"><div class="stack" style="--gap:16px"><div class="form-grid">${u.field({ label: 'Tenant', id: 'ik-t', required: true, full: true, options: D.tenants.filter((t) => ['active', 'trial'].includes(t.status) && t.plan === 'premium').map((t) => ({ value: t.slug, label: t.name })) })}${u.field({ label: 'Key name', id: 'ik-n', required: true, full: true, placeholder: 'e.g. Website stock widget' })}</div>
      <div class="field"><label>Scopes</label><div class="row row--wrap" style="--gap:12px">${scopes.map((s) => `<label class="row" style="--gap:6px"><input type="checkbox" data-sc="${s}" ${s.endsWith(':read') ? 'checked' : ''} style="accent-color:var(--brand)"><span class="mono small">${s}</span></label>`).join('')}</div></div>
      ${u.callout('warning', 'Shown once', 'The full key is displayed a single time after creation. It is stored hashed and cannot be recovered.')}</div></div>`;
    const el = u.drawer({ title: 'Issue API key', body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}<span class="grow"></span>${u.btn('Issue key', { variant: 'primary', attrs: { id: 'ik-save' } })}` });
    el.querySelector('#ik-save').addEventListener('click', () => {
      const n = el.querySelector('#ik-n').value.trim(); if (!n) { el.querySelector('#ik-n').setAttribute('aria-invalid', 'true'); return; }
      KEYS.unshift({ id: Date.now(), prefix: 'kdng_live_Nk8…d3Fh', name: n, tenant: el.querySelector('#ik-t').value, scopes: [...el.querySelectorAll('[data-sc]')].filter((c) => c.checked).map((c) => c.dataset.sc), created: '2026-12-21', used: 0, status: 'active' });
      u.closeLayer(); keysTable(); u.toast(`Issued key for ${tname(el.querySelector('#ik-t').value)}`);
    });
  }

  /* ------------------------------------------------ PAGE -------- */
  const TABS = ['modules', 'mcp', 'tools', 'keys'];
  KDNG.page('integrations', {
    title: 'Integrations & MCP',
    render(params, query) {
      if (TABS.includes(query.tab)) S.tab = query.tab;
      const tabs = u.tabs('itabs', [{ id: 'modules', label: 'Modules', count: MODULES.length }, { id: 'mcp', label: 'MCP servers', count: SERVERS.length }, { id: 'tools', label: 'Tool registry', count: TOOLS.length }, { id: 'keys', label: 'API keys & webhooks' }], S.tab);
      return `<div class="pg-integrations">${u.pageHeader({ title: 'Integrations & MCP', desc: 'The extension platform: register modules, expose scoped MCP tools per tenant, and manage API keys and webhooks. New capabilities plug in here without a POS release.',
        actions: `<a class="btn btn--primary" href="#/integrations/new">${icon('plus')}Register module</a>` })}
        <div class="stack" style="--gap:16px">${tabs}${u.tabPanel('itabs', 'modules', S.tab, modulesPanel())}${u.tabPanel('itabs', 'mcp', S.tab, mcpPanel())}${u.tabPanel('itabs', 'tools', S.tab, toolsPanel())}${u.tabPanel('itabs', 'keys', S.tab, keysPanel())}</div></div>`;
    },
    mount(root, params, query) {
      ROOT = root;
      u.bindTabs(root, (t) => { S.tab = t; });
      root.querySelectorAll('[data-cfg]').forEach((b) => b.addEventListener('click', () => openModule(b.dataset.cfg)));
      mcpTable(); toolsTable(); keysTable(); hooksTables();
      root.querySelector('#mcp-add').addEventListener('click', openEnableMcp);
      root.querySelector('#tl-add').addEventListener('click', openAddTool);
      root.querySelector('#k-add').addEventListener('click', openIssueKey);
      if (params[0] === 'new') openRegister();
      else if (query.server && srv(query.server)) openServer(query.server);
      else if (query.tool) openTool(query.tool);
    },
  });
})();
