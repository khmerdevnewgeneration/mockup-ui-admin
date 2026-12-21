/* Settings: platform defaults, security, notification routing, data retention, environments, admin API tokens. */
(function () {
  KDNG.css('settings', `
.pg-settings [hidden] { display: none !important; }
.pg-settings .set-nav { position: sticky; top: 76px; padding: 8px; align-self: start; }
.pg-settings .set-nav button { display: flex; align-items: center; gap: 10px; width: 100%; height: 36px; padding: 0 10px; border: 0; border-radius: var(--r-sm); background: transparent; color: var(--text-2); font: inherit; font-size: var(--fs-md); cursor: pointer; text-align: left; }
.pg-settings .set-nav button:hover { background: var(--surface-hover); color: var(--text); }
.pg-settings .set-nav button[aria-current="true"] { background: var(--brand-soft); color: var(--brand-text); font-weight: 600; }
.pg-settings .set-nav button .icon { color: var(--text-3); flex-shrink: 0; }
.pg-settings .set-nav button[aria-current="true"] .icon { color: var(--brand); }
.pg-settings fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.pg-settings .savebar { position: sticky; bottom: 16px; z-index: 15; margin-top: 16px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; border-radius: var(--r-lg); background: var(--surface); border: 1px solid var(--border-strong); box-shadow: var(--shadow-lg); }
.pg-settings .savebar .dot { margin-right: 2px; }
.pg-settings .set-kv { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: 10px 16px; margin: 0; font-size: var(--fs-md); }
.pg-settings .set-kv dt { color: var(--text-3); }
.pg-settings .set-kv dd { margin: 0; min-width: 0; }
.pg-settings .routes td { text-align: center; }
.pg-settings .routes th:first-child, .pg-settings .routes td:first-child { text-align: left; }
.pg-settings .routes th { text-align: center; }
.pg-settings .routes tbody th[scope="row"] { text-transform: none; letter-spacing: 0; font-size: var(--fs-md); font-weight: 500; color: var(--text); background: var(--surface); }
.pg-settings .env-card .set-kv { grid-template-columns: 120px minmax(0, 1fr); }
.pg-settings .ip-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.pg-settings .ip-chips .chip { cursor: default; padding-right: 4px; }
.pg-settings #tok-tbl td:first-child { white-space: nowrap; }
.pg-settings [lang="km"] { font-family: "Kantumruy Pro", system-ui, sans-serif; }
.pg-settings .input-affix { max-width: 100%; }
.pg-settings .input-affix .affix { white-space: nowrap; }
.pg-settings .input-affix .input { flex: 1; min-width: 0; }
`);

  const u = window.UI; const { esc, icon, fmt } = u;
  const clone = (x) => JSON.parse(JSON.stringify(x));

  const EVENTS = [
    ['backup', 'Backup failed', { telegram: true, email: true, pager: true }],
    ['sla', 'SLA breach (support ticket)', { telegram: true, email: false, pager: true }],
    ['payment', 'Payment received', { telegram: false, email: true, pager: false }],
    ['suspend', 'Tenant suspended', { telegram: true, email: true, pager: false }],
    ['error', 'Error-rate alert', { telegram: true, email: false, pager: true }],
    ['approval', 'New approval request', { telegram: true, email: true, pager: false }],
  ];
  const CHANNELS = [['telegram', 'Telegram'], ['email', 'Email'], ['pager', 'Pager']];

  const DEFAULTS = {
    platformName: 'KDNG POS Platform',
    timezone: 'Asia/Phnom_Penh',
    secondary: 'KHR',
    fxSource: 'manual',
    fxManual: '4100',
    lang: 'km',
    idleMin: '30',
    absHours: '8',
    mPasskey: true,
    mTotp: true,
    ipAllow: ['203.0.113.0/24|Phnom Penh office', '198.51.100.20/32|Ops VPN exit', '192.0.2.14/32|Kampot warehouse'],
    retLogs: '30',
    retMetrics: '13',
    retCancelled: '90',
  };
  EVENTS.forEach(([ev, , chans]) => CHANNELS.forEach(([ch]) => { DEFAULTS[`route_${ev}_${ch}`] = chans[ch]; }));

  let SAVED = clone(DEFAULTS);
  let DRAFT = clone(DEFAULTS);
  let SEC = 'general';
  const SECTION_IDS = ['general', 'security', 'notify', 'retention', 'envs', 'tokens'];

  const SECTIONS = [
    { id: 'general', label: 'General', icon: 'settings', sub: 'Platform name, currency, exchange rate and language.' },
    { id: 'security', label: 'Security', icon: 'lock', sub: 'Staff sessions, MFA, network access and password hashing.' },
    { id: 'notify', label: 'Notifications', icon: 'bell', sub: 'Where operations alerts go and which events reach which channel.' },
    { id: 'retention', label: 'Data retention', icon: 'database', sub: 'How long logs, metrics and cancelled tenant data are kept.' },
    { id: 'envs', label: 'Environments', icon: 'layers', sub: 'Production and staging endpoints.' },
    { id: 'tokens', label: 'Admin API tokens', icon: 'key', sub: 'Tokens for scripts and integrations that call the admin API.' },
  ];

  const changedKeys = () => Object.keys({ ...SAVED, ...DRAFT }).filter((k) => JSON.stringify(SAVED[k]) !== JSON.stringify(DRAFT[k]));

  /* ---------- field helpers (data-k binds to DRAFT) ---------- */
  const sel = (label, key, opts, hint = '', disabled = false) => `<div class="field"><label for="f-${key}">${esc(label)}</label>
    <select class="select" id="f-${key}" data-k="${key}" ${disabled ? 'disabled' : ''}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(DRAFT[key]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
  const inp = (label, key, { mono = false, full = false, hint = '', disabled = false, lang = '' } = {}) => `<div class="field ${full ? 'full' : ''}"><label for="f-${key}">${esc(label)}</label>
    <input class="input ${mono ? 'input--mono' : ''}" id="f-${key}" data-k="${key}" value="${esc(DRAFT[key])}" ${lang ? `lang="${lang}"` : ''} ${disabled ? 'disabled' : ''}>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
  const chk = (label, key, disabled = false) => `<label class="checkbox"><input type="checkbox" data-k="${key}" ${DRAFT[key] ? 'checked' : ''} ${disabled ? 'disabled' : ''}> ${esc(label)}</label>`;
  const fs = (title, desc, body) => `<div class="form-section"><div class="form-section__intro"><h3>${esc(title)}</h3><p>${esc(desc)}</p></div><div class="stack" style="--gap:16px;min-width:0">${body}</div></div>`;
  const kv = (rows) => `<dl class="set-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;

  /* ---------- sections ---------- */
  function secGeneral() {
    const manual = DRAFT.fxSource === 'manual';
    return fs('Platform identity', 'Names and defaults used across the POS platform and tenant-facing emails.',
      `<div class="form-grid">
        ${inp('Platform name', 'platformName', { full: true })}
        ${sel('Default timezone', 'timezone', [['Asia/Phnom_Penh', 'Asia/Phnom_Penh (ICT, UTC+7)'], ['UTC', 'UTC']], 'Used for report days and scheduled jobs shown in the console. Changing it moves every daily report boundary.')}
        ${sel('Default language', 'lang', [['km', 'Khmer'], ['en', 'English']], 'Default for new staff accounts and POS screens for new shops.')}
      </div>`) +
      fs('Currency', 'Subscriptions are priced in USD. Shops can display a second currency next to every total.',
        `<div class="form-grid">
          <div class="field"><label for="f-base">Base currency</label><input class="input" id="f-base" value="USD" disabled><span class="hint">Locked. Ledgers and plan prices are stored in USD cents.</span></div>
          ${sel('Secondary currency', 'secondary', [['KHR', 'KHR (riel)'], ['none', 'None']], 'Shown in brackets beside USD totals on receipts.')}
        </div>`) +
      fs('Exchange rate', 'Used to convert USD to riel on receipts and reports. The rate is stamped on each sale when it is made.',
        `<div class="form-grid">
          ${sel('Rate source', 'fxSource', [['nbc', 'NBC daily reference rate'], ['manual', 'Manual override']], 'NBC publishes its reference rate on working days around 15:00 ICT.')}
          <div class="field"><label for="f-fxManual">Manual rate${manual ? '' : ' (inactive)'}</label>
            <div class="input-affix"><span class="affix">1 USD =</span><input class="input input--mono" id="f-fxManual" data-k="fxManual" inputmode="numeric" value="${esc(DRAFT.fxManual)}" ${manual ? '' : 'disabled'}><span class="affix" lang="km">៛</span></div>
            <span class="hint">Set by Sreyneang Phan on 18 Dec 2026, 09:12 ICT.</span></div>
        </div>
        <div class="callout callout--neutral">${icon('info')}<div><div class="callout__title" style="color:var(--text)">NBC reference rate today: 4,093 <span lang="km">៛</span></div><div class="callout__body">Published 15:04 ICT. The manual override of 4,100 <span lang="km">៛</span> is currently used for all receipts.</div></div></div>`);
  }

  function secSecurity() {
    const ips = DRAFT.ipAllow.map((entry, i) => {
      const [cidr, label] = entry.split('|');
      return `<span class="chip is-active">${icon('globe', 'icon--sm')}<span class="mono">${esc(cidr)}</span><span class="chip__value">${esc(label || '')}</span>${u.btn(`Remove ${cidr}`, { variant: 'ghost', size: 'sm', icon: 'x', iconOnly: true, attrs: { 'data-rm-ip': i } })}</span>`;
    }).join('');
    return fs('Staff sessions', 'Applies to every KDNG staff account on the admin console.',
      `<div class="form-grid">
        ${sel('Idle timeout', 'idleMin', [['15', '15 minutes'], ['30', '30 minutes'], ['60', '60 minutes']], 'Signs the session out after this much inactivity.')}
        ${sel('Absolute session length', 'absHours', [['4', '4 hours'], ['8', '8 hours'], ['12', '12 hours']], 'Users sign in again after this, even if active.')}
      </div>`) +
      fs('Multi-factor authentication', 'Platform policy for every staff account.',
        `<div class="row row--wrap" style="--gap:14px">${u.switchEl({ checked: true, disabled: true, label: 'MFA required for all staff', srLabel: 'MFA required for all staff' })}<span class="badge outline">${icon('lock', 'icon--sm')}Locked by policy</span></div>
        <p class="small muted" style="margin:0">Staff without MFA cannot sign in to the admin console. Enrolment forces a passkey or authenticator app before the first sign-in.</p>
        <div><div class="label" style="margin-bottom:8px">Allowed methods</div>
          <div class="row row--wrap" style="--gap:22px">${chk('Passkey (recommended)', 'mPasskey')}${chk('Authenticator app (TOTP)', 'mTotp')}</div>
          <p class="small muted" style="margin:8px 0 0">SMS codes are not allowed for staff.</p></div>`) +
      fs('Network and edge access', 'Requests reach the admin console only through Cloudflare Access and the IP allowlist below.',
        `<div class="row row--between" style="gap:12px;flex-wrap:wrap"><div class="row" style="--gap:10px">${u.badge('Enforced', 'success', { dot: true })}<span class="small text-2">Cloudflare Access on admin.kdng.com. Identity is checked before the login page loads.</span></div></div>
        <div><div class="label" style="margin-bottom:8px">IP allowlist</div>
          <div class="ip-chips" data-slot-ips>${ips || '<span class="small muted">No ranges. Access is limited by Cloudflare Access only.</span>'}</div>
          <div class="row row--wrap" style="margin-top:12px;--gap:8px">
            <label class="sr-only" for="ip-new">IP address or CIDR range</label>
            <input class="input input--mono input--sm" id="ip-new" placeholder="203.0.113.10/32" style="width:220px">
            <input class="input input--sm" id="ip-label" placeholder="Label, for example Ops laptop" aria-label="Label for new range" style="width:240px">
            ${u.btn('Add range', { size: 'sm', icon: 'plus', attrs: { id: 'ip-add' } })}
          </div>
          <p class="small muted" style="margin:8px 0 0">Removing the range you are working from locks you out on the next request. Changes apply when saved.</p></div>`) +
      fs('Password hashing', 'Applies to tenant owner and cashier passwords in the POS. Read-only.',
        kv([['Algorithm', 'Argon2id'], ['Memory cost', '64 MiB'], ['Iterations', '3'], ['Parallelism', '2'], ['Salt', '16 bytes, per user']]) ) +
      fs('Danger zone', 'Ends every staff session at once. Use it after a suspected credential leak.',
        `<div class="card danger-zone"><div class="card__body"><div class="danger-row row row--between" style="gap:16px;flex-wrap:wrap">
          <div><div class="strong">Sign out all staff sessions</div><div class="small muted">All 8 active staff are signed out, including you. Enrolled passkeys and TOTP stay valid.</div></div>
          ${u.btn('Sign out all staff', { variant: 'danger-ghost', icon: 'logout', attrs: { id: 'sign-all' } })}</div></div></div>`);
  }

  function secNotify() {
    const rows = EVENTS.map(([ev, label]) => `<tr><th scope="row" style="text-align:left">${esc(label)}</th>${CHANNELS.map(([ch, chLabel]) => `<td><input type="checkbox" data-k="route_${ev}_${ch}" ${DRAFT[`route_${ev}_${ch}`] ? 'checked' : ''} aria-label="${esc(label)} to ${esc(chLabel)}" style="width:16px;height:16px;accent-color:var(--brand)"></td>`).join('')}</tr>`).join('');
    const chan = (name, dest, status, tone, icn) => `<li><span class="modal__icon modal__icon--brand" style="width:32px;height:32px" aria-hidden="true">${icon(icn)}</span>
      <div class="grow"><div class="strong">${esc(name)}</div><div class="small muted">${esc(dest)}</div></div>${u.badge(status, tone, { dot: true })}${u.btn('Send test', { size: 'sm', attrs: { 'data-test': name } })}</li>`;
    return fs('Channels', 'Where operations alerts are delivered. Secrets live in the vault, not in this page.',
        `<ul class="list" style="border:1px solid var(--border);border-radius:var(--r)">
          ${chan('Telegram bot', '#kdng-ops group', 'Connected', 'success', 'bot')}
          ${chan('Email', 'ops@kdng.dev, shared inbox', 'Connected', 'success', 'mail')}
          ${chan('On-call pager', 'Escalates to phone after 10 min without ack', 'Connected', 'success', 'phone')}
        </ul>`) +
      fs('Event routing', 'Tick every channel that should receive each event. Critical events always reach the pager.',
        `<div class="table-wrap" style="border:1px solid var(--border);border-radius:var(--r)"><table class="table routes">
          <thead><tr><th scope="col" style="text-align:left">Event</th>${CHANNELS.map(([, l]) => `<th scope="col">${esc(l)}</th>`).join('')}</tr></thead>
          <tbody>${rows}</tbody></table></div>`);
  }

  function secRetention() {
    return fs('Retention periods', 'How long data stays before it is deleted. Deletion jobs run nightly.',
      `<div class="form-grid">
        ${sel('Application logs', 'retLogs', [['7', '7 days'], ['14', '14 days'], ['30', '30 days']], 'Structured logs shown in Logs. Older entries are deleted nightly.')}
        ${sel('Metrics', 'retMetrics', [['6', '6 months'], ['13', '13 months'], ['25', '25 months']], 'Time-series metrics behind System Health and dashboards.')}
        <div class="field"><label for="f-audit">Audit log</label><div class="row" style="--gap:10px"><input class="input" id="f-audit" value="7 years" disabled style="max-width:200px"><span class="badge danger">${icon('lock', 'icon--sm')}Locked</span></div><span class="hint">Set by the compliance policy. Append-only and cannot be shortened here.</span></div>
        ${sel('Cancelled tenant data', 'retCancelled', [['30', '30 days'], ['60', '60 days'], ['90', '90 days']], 'After this window, hard deletion needs a second Super Admin to approve it.')}
      </div>`) +
      u.callout('neutral', 'Deletion after the cancellation window needs approval', 'Takhmao Phone Shop is past its 30-day mark and has a hard-delete request waiting in Approvals.');
  }

  function secEnvs() {
    const prod = `<section class="card env-card" aria-labelledby="env-prod"><div class="card__body stack" style="--gap:12px">
      <div class="row row--between"><div class="row" style="--gap:8px"><h3 id="env-prod" style="margin:0;font-size:15px">Production</h3></div>${u.badge('Live', 'brand', { dot: true })}</div>
      ${kv([['API', '<span class="mono">api.kdng.com</span>'], ['Admin', '<span class="mono">admin.kdng.com</span>'], ['Serves', 'Real shops, real payments, real licences'], ['Database', 'pg-primary with pg-replica-1']])}
      <div class="small muted">Changes here affect live shops. Releases and maintenance windows target this environment.</div>
    </div></section>`;
    const stg = `<section class="card env-card" aria-labelledby="env-stg"><div class="card__body stack" style="--gap:12px">
      <div class="row row--between"><div class="row" style="--gap:8px"><h3 id="env-stg" style="margin:0;font-size:15px">Staging</h3></div>${u.badge('Test', 'violet', { dot: true })}</div>
      ${kv([['API', '<span class="mono">staging-api.kdng.com</span>'], ['Serves', 'Test POS builds and integration checks'], ['Database', 'Separate instance, reset weekly']])}
      <div class="callout callout--warning">${icon('alert')}<div><div class="callout__title">Staging contains fake or anonymised data only</div><div class="callout__body">Never copy production customer records into staging. Use the seed script or anonymised exports.</div></div></div>
    </div></section>`;
    return fs('Endpoints', 'Each environment has its own database, keys and endpoints. The console header shows which one you are on.',
      `<div class="stack" style="--gap:16px">${prod}${stg}</div>`);
  }

  const TOKENS = [
    { id: 'tk_1', name: 'ci-staging-deploy', prefix: 'kdng_stg_4Hq2', scopes: ['releases:write', 'deploys:write'], by: 'Vuthy Sok', created: '2 Mar 2026', used: 14, expires: '27 Dec 2026', status: 'expiring' },
    { id: 'tk_2', name: 'grafana-metrics', prefix: 'kdng_live_r9Xa', scopes: ['metrics:read'], by: 'Dara Kim', created: '11 Jun 2026', used: 2, expires: '1 Apr 2027', status: 'active' },
    { id: 'tk_3', name: 'mcp-ops-readonly', prefix: 'kdng_live_m3Kp', scopes: ['tenants:read', 'tickets:read'], by: 'Rachana Heng', created: '3 Sep 2026', used: 3 * 1440, expires: '30 Jun 2027', status: 'active' },
    { id: 'tk_4', name: 'billing-export', prefix: 'kdng_live_b7Ld', scopes: ['invoices:read'], by: 'Bopha Ouk', created: '14 Jan 2026', used: 41 * 1440, expires: 'Revoked', status: 'revoked' },
  ];
  const tokenRows = () => TOKENS.map((t) => `<tr>
      <td><div class="strong mono" style="font-size:13px">${esc(t.name)}</div><div class="small muted">Created ${esc(t.created)} by ${esc(t.by)}</div></td>
      <td><span class="mono small">${esc(t.prefix)}…</span></td>
      <td><div class="row row--wrap" style="--gap:4px">${t.scopes.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</div></td>
      <td class="small">${t.status === 'revoked' ? '—' : fmt.ago(t.used)}</td>
      <td class="small">${esc(t.expires)}</td>
      <td>${t.status === 'expiring' ? u.badge('Expires in 6 d', 'warning', { dot: true }) : t.status === 'revoked' ? u.badge('Revoked', 'outline') : u.badge('Active', 'success', { dot: true })}</td>
      <td class="col-actions">${t.status === 'revoked' ? '' : u.btn(`Actions for ${t.name}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-tmenu': t.id } })}</td>
    </tr>`).join('');
  function secTokens() {
    const table = `<div class="table-wrap" style="border:1px solid var(--border);border-radius:var(--r)"><table class="table table--compact" id="tok-tbl">
      <thead><tr><th scope="col">Name</th><th scope="col">Prefix</th><th scope="col">Scopes</th><th scope="col">Last used</th><th scope="col">Expires</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${tokenRows()}</tbody></table></div>`;
    return `<div class="stack" style="--gap:16px">
      <div class="row row--between" style="flex-wrap:wrap;gap:12px;align-items:flex-start">
        <p class="small text-2" style="margin:0;max-width:70ch">Tokens let scripts and integrations call the admin API. Each has scopes and an expiry. Secrets are shown once, at creation.</p>
        <div class="row" style="--gap:12px;flex-shrink:0"><span class="small muted">${TOKENS.filter((t) => t.status !== 'revoked').length} active · ${TOKENS.filter((t) => t.status === 'revoked').length} revoked</span>${u.btn('Create token', { variant: 'primary', size: 'sm', icon: 'plus', attrs: { id: 'tok-new' } })}</div>
      </div>
      ${table}</div>`;
  }

  const RENDER = { general: secGeneral, security: secSecurity, notify: secNotify, retention: secRetention, envs: secEnvs, tokens: secTokens };

  function cardHtml() {
    const cur = SECTIONS.find((s) => s.id === SEC);
    return `<section class="card" aria-labelledby="set-h">
      <div class="card__head"><div><h2 id="set-h">${esc(cur.label)}</h2><div class="sub">${esc(cur.sub)}</div></div></div>
      <div class="card__body" id="set-body">${RENDER[SEC]()}</div></section>`;
  }
  function updateBar() {
    const bar = document.getElementById('savebar'); if (!bar) return;
    const n = changedKeys().length;
    bar.hidden = n === 0;
    bar.querySelector('[data-count]').textContent = n === 1 ? '1 field changed' : `${n} fields changed`;
  }
  function renderCard() {
    document.getElementById('set-card-wrap').innerHTML = cardHtml();
    updateBar();
  }
  function showSection(id) {
    SEC = id;
    document.querySelectorAll('.pg-settings .set-nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.sec === id ? 'true' : 'false'));
    renderCard();
  }

  KDNG.page('settings', {
    title: 'Settings',
    render(params, query) {
      if (SECTION_IDS.includes(query.section)) SEC = query.section;
      const nav = SECTIONS.map((s) => `<button type="button" data-sec="${s.id}" aria-current="${s.id === SEC ? 'true' : 'false'}">${icon(s.icon)}<span>${esc(s.label)}</span></button>`).join('');
      const attention = u.callout('warning', 'Two items need attention', 'The ci-staging-deploy token expires in 6 days. The Telegram bot token rotates on 9 Jan 2027.');
      return `${u.pageHeader({ title: 'Settings', desc: 'Platform-wide defaults and controls. Changes are written to the audit log when saved.' })}
        <div class="pg-settings"><div class="stack" style="--gap:16px">
          ${attention}
          <div class="grid grid-side-main" style="align-items:start">
            <nav class="card set-nav" aria-label="Settings sections">${nav}</nav>
            <div class="stack" style="--gap:0;min-width:0">
              <div id="set-card-wrap">${cardHtml()}</div>
              <div class="savebar" id="savebar" role="region" aria-label="Unsaved changes" hidden>
                ${u.badge('Unsaved', 'warning', { dot: true })}
                <span class="strong">You have unsaved changes</span><span class="small muted" data-count></span>
                <span class="grow"></span>
                ${u.btn('Discard', { variant: 'ghost', attrs: { id: 'set-discard' } })}
                ${u.btn('Save changes', { variant: 'primary', icon: 'check', attrs: { id: 'set-save' } })}
              </div>
            </div>
          </div>
        </div></div>`;
    },
    mount(root) {
      const cardWrap = root.querySelector('#set-card-wrap');
      /* card is re-rendered in place; the wrapper persists so listeners bind once */
      const body = () => document.getElementById('set-body');
      root.querySelectorAll('.set-nav button').forEach((b) => b.addEventListener('click', () => showSection(b.dataset.sec)));
      const setDraft = (el) => {
        const k = el.dataset.k; if (!k) return;
        DRAFT[k] = el.type === 'checkbox' ? el.checked : el.value;
        if (k === 'fxSource') renderCard(); else updateBar();
      };
      cardWrap.addEventListener('input', (e) => { if (e.target.matches('[data-k]') && e.target.type !== 'checkbox') setDraft(e.target); });
      cardWrap.addEventListener('change', (e) => { if (e.target.matches('[data-k]')) setDraft(e.target); });

      root.querySelector('#set-discard').addEventListener('click', () => { DRAFT = clone(SAVED); renderCard(); u.toast('Changes discarded'); });
      root.querySelector('#set-save').addEventListener('click', () => {
        SAVED = clone(DRAFT); updateBar();
        u.toast('Settings saved. Recorded in the audit log.');
      });

      cardWrap.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-rm-ip]');
        if (rm) { DRAFT.ipAllow.splice(+rm.dataset.rmIp, 1); renderCard(); return; }
        if (e.target.closest('#ip-add')) {
          const cidr = cardWrap.querySelector('#ip-new').value.trim();
          const label = cardWrap.querySelector('#ip-label').value.trim() || 'Added by ' + KDNG.data.me.name;
          if (!/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(cidr)) { u.toast('Enter an IPv4 address or CIDR range, for example 203.0.113.10/32', { tone: 'danger' }); return; }
          DRAFT.ipAllow.push(`${cidr}|${label}`);
          renderCard();
          document.getElementById('ip-new')?.focus();
          return;
        }
        if (e.target.closest('[data-test]')) { u.toast(`Test alert sent to ${e.target.closest('[data-test]').dataset.test}`); return; }
        if (e.target.closest('#sign-all')) {
          u.confirm({
            title: 'Sign out all staff sessions?', danger: true, reason: true, confirmLabel: 'Sign out all staff',
            body: `${u.callout('danger', 'Every staff session ends now', 'Eight active staff are signed out, including you. Passkeys and TOTP stay enrolled, so sign-in takes a few seconds.')}`,
          });
          return;
        }
        if (e.target.closest('#tok-new')) { openTokenCreate(); return; }
        const tm = e.target.closest('[data-tmenu]');
        if (tm) {
          const t = TOKENS.find((x) => x.id === tm.dataset.tmenu);
          u.menu(tm, [
            { label: 'Copy prefix', icon: 'copy', onClick: () => u.toast(`Copied prefix ${t.prefix}`) },
            'sep',
            { label: 'Revoke token', icon: 'ban', danger: true, onClick: () => u.confirm({
              title: `Revoke ${t.name}?`, danger: true, typeToConfirm: t.name, confirmLabel: 'Revoke token',
              body: `<p style="margin:0">Scripts using <span class="mono">${esc(t.prefix)}…</span> stop working immediately. This cannot be undone; create a new token to restore access.</p>`,
              onConfirm: () => { t.status = 'revoked'; t.expires = 'Revoked'; renderCard(); },
            }) },
          ]);
        }
      });
    },
  });

  function openTokenCreate() {
    const body = `<div class="pg-settings"><form id="tok-form" novalidate><div class="form-grid">
      <div class="field full"><label for="tok-name">Token name<span class="req" aria-hidden="true">*</span></label><input class="input input--mono" id="tok-name" placeholder="ci-production-deploy"><span class="hint">Lowercase, dashes allowed. Shown in the audit log.</span></div>
      <fieldset class="field full"><span class="label" style="margin-bottom:6px">Scopes</span>
        <div class="stack" style="--gap:8px">${['releases:write', 'deploys:write', 'tenants:read', 'metrics:read', 'tickets:read'].map((s, i) => `<label class="checkbox"><input type="checkbox" ${i === 2 ? 'checked' : ''}> <span class="mono">${s}</span></label>`).join('')}</div></fieldset>
      <div class="field"><label for="tok-exp">Expires</label><select class="select" id="tok-exp"><option>30 days</option><option selected>90 days</option><option>365 days</option></select></div>
    </div></form></div>`;
    const el = u.drawer({ title: 'Create admin API token', sub: 'Tokens are shown once. Store the secret in the vault right after creation.', body,
      foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Create token', { variant: 'primary', icon: 'key', attrs: { id: 'tok-go' } })}` });
    el.querySelector('#tok-go').addEventListener('click', () => {
      const name = el.querySelector('#tok-name').value.trim();
      const input = el.querySelector('#tok-name');
      if (!/^[a-z0-9-]+$/.test(name)) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      u.closeLayer();
      u.toast(`Token ${name} created. Copy the secret now; it is not shown again.`);
    });
  }
})();
