/* Logs: structured log search, live tail, and alert rules. */
KDNG.css('logs', `
.pg-logs .qbar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.pg-logs .qbar .input { height: 38px; }
.pg-logs .qrow { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin-top: 12px; }
.pg-logs .qrow .select { width: 170px; }
.pg-logs .qhint { font-size: var(--fs-xs); color: var(--text-3); margin-top: 8px; }
.pg-logs .qhint code { font-family: var(--font-mono); color: var(--text-2); }
.pg-logs .saved { list-style: none; margin: 0; padding: 6px; }
.pg-logs .saved button { width: 100%; text-align: left; border: 0; background: transparent; font: inherit; padding: 8px 10px; border-radius: var(--r); cursor: pointer; color: var(--text); }
.pg-logs .saved button:hover { background: var(--surface-hover); }
.pg-logs .saved .q { display: block; font-family: var(--font-mono); font-size: var(--fs-xs); color: var(--text-3); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pg-logs .logview { max-height: 520px; min-height: 160px; }
.pg-logs .logview .log-line { grid-template-columns: 100px 56px 110px 1fr; }
.pg-logs .logview .log-line.is-new { animation: lvflash 1.2s ease-out; }
@keyframes lvflash { from { background: #1E2A3A; } to { background: transparent; } }
.pg-logs .logctl { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.pg-logs .livedot { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-sm); font-weight: 600; color: var(--success); }
.pg-logs .livedot i { width: 8px; height: 8px; border-radius: 50%; background: var(--success); animation: lvpulse 1.2s infinite; }
@keyframes lvpulse { 50% { opacity: .25; } }
.pg-logs .custom-range { display: flex; gap: 8px; align-items: center; }
.pg-logs .custom-range .input { width: 190px; }
`);

(function () {
  const BASE = Date.UTC(2026, 11, 21, 3, 24, 0); /* 10:24:00 ICT = 03:24 UTC */
  const DEFAULT_Q = 'service:api level:error';
  const SERVICES = ['api', 'sync', 'worker', 'admin-api', 'mcp-gateway'];
  const TENANTS = ['sovann-mart', 'kampot-pepper-cafe', 'bkk-pharmacy', 'mekong-hardware', 'snv-seafood', 'riverside-noodle', 'phsar-thmey-electronics'];
  const HOSTS = { api: ['app-1', 'app-2'], sync: ['app-1', 'app-2'], worker: ['worker-1'], 'admin-api': ['app-1'], 'mcp-gateway': ['app-2'] };

  /* [seconds ago, level, service, message] oldest first */
  const SEED = [
    [2860, 'INFO', 'api', 'request completed req_id=req_1a90c2e1 tenant=sovann-mart route=/v1/sales status=201 dur_ms=84'],
    [2790, 'INFO', 'sync', 'push accepted tenant=sovann-mart device=pos-pp-02 ops=14 applied=14 dur_ms=612 req_id=req_1a90c3b7'],
    [2711, 'DEBUG', 'worker', 'job fetched queue=khqr.poll job=3f9c1d02 attempt=1 tenant=kampot-pepper-cafe'],
    [2650, 'INFO', 'worker', 'khqr poll md5=9b2f61c0e4a7d3158ea0c4b7f21d6a90 tenant=kampot-pepper-cafe status=PENDING attempt=3 job=3f9c1d02'],
    [2590, 'INFO', 'api', 'request completed req_id=req_77de0a14 tenant=mekong-hardware route=/v1/products status=200 dur_ms=47'],
    [2504, 'WARN', 'sync', 'client_sale_id conflict resolved=keep_server tenant=bkk-pharmacy client_sale_id=cs_01JFB4X9 device=pos-pp-01 req_id=req_77de0b33'],
    [2433, 'INFO', 'admin-api', 'admin login ok route=/admin/auth/login status=200 staff=dara@kdng.dev mfa=passkey ip=203.0.113.24 req_id=req_adm_0412'],
    [2370, 'INFO', 'api', 'request completed req_id=req_3c1e9fa0 tenant=snv-seafood route=/v1/sales status=201 dur_ms=121'],
    [2301, 'WARN', 'api', 'slow request req_id=req_3c1ea114 tenant=mekong-hardware route=/v1/reports/stock-valuation status=200 dur_ms=1342'],
    [2244, 'INFO', 'worker', 'job completed queue=receipts.render job=a71b0e55 dur_ms=238 tenant=riverside-noodle'],
    [2190, 'INFO', 'mcp-gateway', 'tool call tool=get_sales_summary tenant=kampot-pepper-cafe scope=reports:read status=200 dur_ms=173 req_id=req_mcp_5521'],
    [2122, 'ERROR', 'api', 'upstream timeout req_id=req_9d4a77c2 tenant=phsar-thmey-electronics route=/v1/khqr/callback status=504 dur_ms=10003 upstream=bakong'],
    [2060, 'INFO', 'api', 'request completed req_id=req_9d4a7810 tenant=sovann-mart route=/v1/sales status=201 dur_ms=79'],
    [1990, 'WARN', 'sync', 'client_sale_id conflict resolved=merge tenant=sovann-mart client_sale_id=cs_01JFB4Z2 device=pos-pp-03 req_id=req_9d4a79e4'],
    [1931, 'INFO', 'worker', 'khqr poll md5=71c04be93a5d2f80c6e91b04aa7d5e13 tenant=snv-seafood status=PAID attempt=2 job=b02e5a91'],
    [1870, 'INFO', 'api', 'request completed req_id=req_c20b31d8 tenant=riverside-noodle route=/v1/sales status=201 dur_ms=96'],
    [1805, 'ERROR', 'worker', 'job failed queue=webhooks.deliver job=d8e41f07 attempt=4 tenant=mekong-hardware endpoint=https://erp.mekonghw.example/hook error="connect ETIMEDOUT"'],
    [1742, 'INFO', 'sync', 'pull served tenant=kampot-pepper-cafe device=pos-kp-04 since_seq=884201 rows=212 dur_ms=388 req_id=req_c20b3470'],
    [1688, 'WARN', 'worker', 'queue depth high queue=rollup.reports waiting=412 oldest_s=640 job=rollup-2026-12-21'],
    [1620, 'ERROR', 'api', 'pool wait exceeded req_id=req_e51a0c92 tenant=sovann-mart route=/v1/sales status=503 dur_ms=5004 pool=pgbouncer waiting=37'],
    [1561, 'INFO', 'api', 'request completed req_id=req_e51a0f01 tenant=sovann-mart route=/v1/sales status=201 dur_ms=88'],
    [1500, 'INFO', 'admin-api', 'tenant feature override staff=sreyneang@kdng.dev tenant=kampot-pepper-cafe feature=ai.mcp_server value=true route=/admin/tenants/overrides status=200 req_id=req_adm_0419'],
    [1440, 'DEBUG', 'sync', 'cursor advanced tenant=snv-seafood device=pos-sh-01 last_seq=551870'],
    [1377, 'WARN', 'api', 'slow request req_id=req_f01c4d6a tenant=bkk-pharmacy route=/v1/inventory/valuation status=200 dur_ms=1187'],
    [1310, 'ERROR', 'api', 'unhandled exception req_id=req_f01c4e02 tenant=kampot-pepper-cafe route=/v1/khqr/callback status=500 dur_ms=212 err="invalid signature header"'],
    [1244, 'INFO', 'worker', 'khqr poll md5=9b2f61c0e4a7d3158ea0c4b7f21d6a90 tenant=kampot-pepper-cafe status=PAID attempt=4 job=3f9c1d02'],
    [1180, 'WARN', 'admin-api', 'admin login failed route=/admin/auth/login status=401 staff=unknown@example.com reason=bad_credentials ip=198.51.100.77 req_id=req_adm_0423'],
    [1121, 'INFO', 'api', 'request completed req_id=req_0b7d1a55 tenant=mekong-hardware route=/v1/purchases status=201 dur_ms=143'],
    [1050, 'ERROR', 'api', 'rollup request failed req_id=req_0b7d1c08 tenant=mekong-hardware route=/v1/reports/rollup status=500 dur_ms=30001 err="statement timeout"'],
    [988, 'INFO', 'sync', 'push accepted tenant=riverside-noodle device=pos-rn-02 ops=6 applied=6 dur_ms=204 req_id=req_0b7d1e90'],
    [921, 'WARN', 'sync', 'client_sale_id conflict resolved=keep_server tenant=sovann-mart client_sale_id=cs_01JFB52M device=pos-pp-02 req_id=req_1fa2c0d4'],
    [860, 'INFO', 'mcp-gateway', 'tool call tool=low_stock_items tenant=kampot-pepper-cafe scope=inventory:read status=200 dur_ms=94 req_id=req_mcp_5534'],
    [802, 'INFO', 'api', 'request completed req_id=req_2c30e7b1 tenant=snv-seafood route=/v1/sales status=201 dur_ms=102'],
    [744, 'ERROR', 'api', 'upstream error req_id=req_2c30e911 tenant=snv-seafood route=/v1/khqr/callback status=502 dur_ms=1834 upstream=bakong err="bad gateway"'],
    [690, 'INFO', 'worker', 'job completed queue=sync.reconcile job=c91d2e7a dur_ms=1120 tenant=bkk-pharmacy'],
    [631, 'INFO', 'admin-api', 'impersonation started staff=rachana@kdng.dev tenant=riverside-noodle consent=owner route=/admin/support/sessions status=201 req_id=req_adm_0431'],
    [570, 'WARN', 'worker', 'job retry scheduled queue=webhooks.deliver job=d8e41f07 attempt=5 backoff_s=900 tenant=mekong-hardware'],
    [512, 'INFO', 'api', 'request completed req_id=req_3a9f0b66 tenant=sovann-mart route=/v1/sales status=201 dur_ms=91'],
    [455, 'ERROR', 'api', 'pool wait exceeded req_id=req_3a9f0d1c tenant=phsar-thmey-electronics route=/v1/sales status=503 dur_ms=5002 pool=pgbouncer waiting=29'],
    [391, 'INFO', 'sync', 'pull served tenant=sovann-mart device=pos-pp-02 since_seq=1204332 rows=48 dur_ms=164 req_id=req_41cc8e02'],
    [320, 'WARN', 'api', 'slow request req_id=req_41cc9a17 tenant=kampot-pepper-cafe route=/v1/reports/sales-by-hour status=200 dur_ms=1604'],
    [256, 'INFO', 'worker', 'khqr poll md5=c4e7a90b1d2f5836be0a7c19d4f2e861 tenant=bkk-pharmacy status=PENDING attempt=1 job=e5a2b7c0'],
    [190, 'ERROR', 'mcp-gateway', 'tool call rejected tool=export_customers tenant=kampot-pepper-cafe scope=customers:export status=403 reason=scope_not_granted req_id=req_mcp_5549'],
    [128, 'INFO', 'api', 'request completed req_id=req_5d12aa40 tenant=mekong-hardware route=/v1/sales status=201 dur_ms=110'],
    [77, 'WARN', 'sync', 'client_sale_id conflict resolved=keep_server tenant=bkk-pharmacy client_sale_id=cs_01JFB5AF device=pos-pp-01 req_id=req_5d12ab9e'],
    [31, 'INFO', 'api', 'request completed req_id=req_6e83c2d1 tenant=sovann-mart route=/v1/sales status=201 dur_ms=82'],
  ];
  const LIVE_TPL = [
    ['INFO', 'api', () => `request completed req_id=${rid()} tenant=${pick(TENANTS)} route=/v1/sales status=201 dur_ms=${ri(55, 180)}`],
    ['INFO', 'api', () => `request completed req_id=${rid()} tenant=${pick(TENANTS)} route=/v1/products status=200 dur_ms=${ri(20, 90)}`],
    ['INFO', 'sync', () => `push accepted tenant=${pick(TENANTS)} device=pos-${pick(['pp', 'kp', 'sh', 'rn'])}-0${ri(1, 4)} ops=${ri(1, 20)} applied=${ri(1, 20)} dur_ms=${ri(120, 900)} req_id=${rid()}`],
    ['INFO', 'worker', () => `khqr poll md5=${hex(32)} tenant=${pick(TENANTS)} status=${pick(['PENDING', 'PAID'])} attempt=${ri(1, 4)} job=${hex(8)}`],
    ['INFO', 'worker', () => `job completed queue=rollup.reports job=${hex(8)} dur_ms=${ri(800, 4200)} tenant=${pick(TENANTS)}`],
    ['WARN', 'sync', () => `client_sale_id conflict resolved=keep_server tenant=${pick(TENANTS)} client_sale_id=cs_01JFB${hex(3).toUpperCase()} req_id=${rid()}`],
    ['WARN', 'api', () => `slow request req_id=${rid()} tenant=${pick(TENANTS)} route=/v1/reports/sales-by-hour status=200 dur_ms=${ri(1010, 1900)}`],
    ['ERROR', 'api', () => `pool wait exceeded req_id=${rid()} tenant=${pick(TENANTS)} route=/v1/sales status=503 dur_ms=5003 pool=pgbouncer waiting=${ri(18, 40)}`],
    ['ERROR', 'worker', () => `job failed queue=webhooks.deliver job=${hex(8)} attempt=${ri(2, 5)} tenant=${pick(TENANTS)} error="connect ETIMEDOUT"`],
    ['INFO', 'mcp-gateway', () => `tool call tool=get_sales_summary tenant=${pick(TENANTS)} scope=reports:read status=200 dur_ms=${ri(80, 240)} req_id=${rid()}`],
  ];
  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function hex(n) { let s = ''; while (s.length < n) s += Math.floor(Math.random() * 16).toString(16); return s; }
  function rid() { return 'req_' + hex(8); }

  const pad = (n, l = 2) => String(n).padStart(l, '0');
  function fmtTs(ms) { const d = new Date(ms + 7 * 3600e3); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}`; }
  function parseKv(msg) {
    const kv = {}; const re = /(\w+)=("[^"]*"|\S+)/g; let m;
    while ((m = re.exec(msg))) kv[m[1]] = m[2].replace(/^"|"$/g, '');
    return kv;
  }
  let seq = 0;
  function mk(t, level, svc, msg) {
    const kv = parseKv(msg); seq++;
    return { id: seq, t, level, svc, msg, kv, host: HOSTS[svc][seq % HOSTS[svc].length], ts: fmtTs(t) };
  }
  const state = { lines: null, query: DEFAULT_Q, range: '1h', tab: 'search', live: false, paused: false, auto: true, timer: null, custom: false };
  function initLines() {
    if (state.lines) return;
    state.lines = SEED.map(([s, l, svc, m], i) => mk(BASE - s * 1000 - ((i * 137) % 900), l, svc, m));
  }

  /* ---- query parsing ---- */
  function tokens(q) { return q.trim().split(/\s+/).filter(Boolean); }
  const isField = (t) => /^[a-z_]+:.+/.test(t) && !t.startsWith('http');
  function fieldsOf(l) { return { ...l.kv, service: l.svc, level: l.level.toLowerCase(), request_id: l.kv.req_id || '', tenant: l.kv.tenant || '', route: l.kv.route || '', status: l.kv.status || '' }; }
  function matchTok(l, t, ignoreKeys) {
    if (!isField(t)) return l.msg.toLowerCase().includes(t.toLowerCase());
    const i = t.indexOf(':'); const k = t.slice(0, i).toLowerCase(); let v = t.slice(i + 1);
    if (ignoreKeys.includes(k)) return true;
    const f = fieldsOf(l)[k]; if (f === undefined || f === '') return false;
    const m = v.match(/^([<>])(\d+(?:\.\d+)?)$/);
    if (m) return m[1] === '>' ? Number(f) > Number(m[2]) : Number(f) < Number(m[2]);
    return v.split(',').some((x) => { x = x.toLowerCase(); const fv = String(f).toLowerCase(); return /^\dxx$/.test(x) ? fv[0] === x[0] : fv === x; });
  }
  function filtered(ignoreKeys = []) {
    const toks = tokens(state.query); const maxAge = { '15m': 900, '1h': 3600, '24h': 86400, '7d': 604800, custom: 86400 }[state.range];
    return state.lines.filter((l) => (BASE - l.t) / 1000 <= maxAge + 1800 * (state.live ? 99 : 0) && toks.every((t) => matchTok(l, t, ignoreKeys)));
  }
  function tokenValue(key) { const t = tokens(state.query).find((x) => x.toLowerCase().startsWith(key + ':')); return t ? t.slice(key.length + 1) : ''; }
  function setToken(key, val) {
    const t = tokens(state.query).filter((x) => !x.toLowerCase().startsWith(key + ':'));
    if (val) t.push(`${key}:${val}`);
    state.query = t.join(' ');
  }

  /* ---- rendering helpers ---- */
  function lineHtml(l, isNew) {
    const u = window.UI; const msg = u.esc(l.msg).replace(/(^|\s)(\w+)=/g, '$1<span class="lv-kv">$2</span>=');
    return `<div class="log-line ${l.level === 'ERROR' ? 'is-error' : l.level === 'WARN' ? 'is-warn' : ''} ${isNew ? 'is-new' : ''}" role="button" tabindex="0" data-id="${l.id}"><span class="lv-ts">${u.esc(l.ts.slice(11))}</span><span class="lv-${l.level}">${l.level}</span><span class="lv-svc">${u.esc(l.svc)}</span><span class="lv-msg">${msg}</span></div>`;
  }
  function jsonOf(l) {
    const o = { timestamp: l.ts.replace(' ', 'T') + '+07:00', level: l.level.toLowerCase(), service: l.svc, host: l.host, version: '2.14.3', message: l.msg.split(/\s\w+=/)[0] };
    Object.entries(l.kv).forEach(([k, v]) => { o[k] = /^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v) && k !== 'md5' ? Number(v) : v; });
    o.trace_id = 'tr_' + (l.kv.req_id || String(l.id)).replace(/\W/g, '').slice(-10).padEnd(10, '0');
    o.timezone = 'Asia/Phnom_Penh';
    if (l.level === 'ERROR') o.sentry_event = 'KDNG-API-' + (1000 + l.id * 7);
    return o;
  }
  function openLine(root, l) {
    const u = window.UI; const { esc, icon } = u; const tenant = l.kv.tenant;
    const d = u.drawer({ title: `${l.level} · ${l.svc}`, sub: `<span class="mono">${esc(l.ts)} ICT</span> · ${esc(l.host)}`, wide: true,
      body: `<div class="stack" style="--gap:14px">
        ${l.level === 'ERROR' ? u.callout('danger', 'Error line', 'Grouped in Sentry as ' + esc(jsonOf(l).sentry_event) + '. Request body is not stored.') : ''}
        <div><div class="label" style="margin-bottom:6px">Structured fields</div><pre class="codeblock">${esc(JSON.stringify(jsonOf(l), null, 2))}</pre></div>
        <p class="small muted" style="margin:0">Passwords, tokens, PINs and personal data are redacted at source.</p></div>`,
      foot: `${l.kv.req_id ? u.btn('Open trace', { icon: 'activity', attrs: { id: 'ld-trace' } }) : ''}${l.kv.req_id ? u.btn('Filter by request_id', { icon: 'filter', attrs: { id: 'ld-filter' } }) : ''}${u.btn('Copy link', { icon: 'link', attrs: { id: 'ld-copy' } })}${tenant ? u.btn('Open tenant', { icon: 'store', variant: 'primary', attrs: { id: 'ld-tenant' } }) : ''}` });
    d.querySelector('#ld-trace')?.addEventListener('click', () => u.toast(`Opening trace for ${l.kv.req_id} in Grafana Tempo (mockup)`));
    d.querySelector('#ld-filter')?.addEventListener('click', () => { state.query = `request_id:${l.kv.req_id}`; u.closeLayer(); state.range = '24h'; renderSearch(root); });
    d.querySelector('#ld-copy')?.addEventListener('click', () => { const url = `${location.origin}${location.pathname}#/logs?line=${l.id}`; try { navigator.clipboard.writeText(url); } catch (e) { /* ignore */ } u.toast('Link copied'); });
    d.querySelector('#ld-tenant')?.addEventListener('click', () => { u.closeLayer(); location.hash = '#/tenants/' + tenant; });
  }

  function volumeCard() {
    const u = window.UI; const n = 24; const r = state.range;
    const labels = Array.from({ length: n }, (_, i) => { const stepMin = { '15m': 0.625, '1h': 2.5, '24h': 60, '7d': 420, custom: 60 }[r]; const t = BASE - (n - 1 - i) * stepMin * 60000; const d = new Date(t + 7 * 3600e3); return r === '7d' ? `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)} ${pad(d.getUTCHours())}h` : `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; });
    const scale = { '15m': 160, '1h': 640, '24h': 15000, '7d': 105000, custom: 15000 }[r];
    const errOnly = tokenValue('level').toLowerCase() === 'error';
    const vals = labels.map((_, i) => Math.round((scale / 24) * (0.7 + 0.5 * Math.abs(Math.sin(i * 1.7)) + (i === 17 ? 0.9 : 0)) * (errOnly ? 0.25 : 1)));
    return u.card({ title: 'Log volume', sub: `${errOnly ? 'Errors only' : 'All levels'} · ${r === 'custom' ? 'custom range' : 'last ' + r} · ${state.live ? 'live' : 'ICT'}`, body: u.barChart(vals, labels, { h: 150, color: errOnly ? 'var(--danger)' : 'var(--chart-1)', title: 'Log volume histogram' }) });
  }
  function levelChips() {
    const lv = ['DEBUG', 'INFO', 'WARN', 'ERROR']; const tone = { DEBUG: 'outline', INFO: 'success', WARN: 'warning', ERROR: 'danger' };
    const counts = {}; const base = filtered(['level']); lv.forEach((x) => (counts[x] = base.filter((l) => l.level === x).length));
    const sel = tokenValue('level') ? tokenValue('level').toLowerCase().split(',') : lv.map((x) => x.toLowerCase());
    return lv.map((x) => `<button type="button" class="chip ${sel.includes(x.toLowerCase()) ? 'is-active' : ''}" aria-pressed="${sel.includes(x.toLowerCase())}" data-level="${x}"><span class="dot dot--${tone[x]}"></span>${x}<span class="chip__value">${counts[x]}</span></button>`).join('');
  }
  function searchBodyInner() {
    const u = window.UI; const { esc, icon } = u; const rows = filtered(); const total = state.lines.length;
    const body = rows.length ? rows.map((l) => lineHtml(l)).join('') : `<div style="padding:40px 16px;text-align:center;color:#8D98A8">No lines match <span class="mono">${esc(state.query || '(empty query)')}</span> in this range.<br>Remove a filter or widen the time range.</div>`;
    return { rows, total, html: body };
  }

  function renderSearch(root) {
    const u = window.UI; const { esc, icon } = u;
    const host = root.querySelector('#lg-search'); if (!host) return;
    const svc = tokenValue('service'); const ten = tokenValue('tenant');
    const { rows, total, html } = searchBodyInner();
    host.innerHTML = `
      <div class="card"><div class="card__body">
        <div class="qbar"><div class="input-group" style="width:100%">${icon('terminal')}<input class="input input--mono" id="lg-q" value="${esc(state.query)}" aria-label="Log query" spellcheck="false" autocomplete="off" style="padding-left:34px"></div>${u.btn('Run query', { variant: 'primary', icon: 'search', attrs: { id: 'lg-run' } })}</div>
        <div class="qhint">Syntax: <code>service:</code> <code>level:</code> <code>tenant:</code> <code>route:</code> <code>status:</code> <code>request_id:</code> · values can be lists (<code>level:warn,error</code>), <code>5xx</code> or <code>dur_ms:&gt;1000</code> · bare words search the message</div>
        <div class="qrow">
          <div class="segmented" role="group" aria-label="Time range">${['15m', '1h', '24h', '7d', 'custom'].map((r) => `<button type="button" data-range="${r}" aria-pressed="${state.range === r}">${r === 'custom' ? 'Custom' : r}</button>`).join('')}</div>
          ${state.range === 'custom' ? `<div class="custom-range"><input class="input input--sm input--mono" type="text" value="2026-12-21 06:00" aria-label="From (ICT)"><span class="muted small">to</span><input class="input input--sm input--mono" type="text" value="2026-12-21 10:24" aria-label="To (ICT)"></div>` : ''}
          <span class="grow"></span>
          <div class="row" style="--gap:8px" role="group" aria-label="Level filter">${levelChips()}</div>
        </div>
        <div class="qrow">
          <select class="select select--sm" id="lg-svc" aria-label="Service"><option value="">All services</option>${SERVICES.map((s) => `<option ${svc === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <select class="select select--sm" id="lg-ten" aria-label="Tenant" style="width:220px"><option value="">All tenants</option>${TENANTS.map((s) => `<option ${ten === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <button type="button" class="btn btn--ghost btn--sm" id="lg-reset">${icon('x')}Reset filters</button>
        </div>
      </div></div>
      <div class="grid grid-side-main">
        <div class="stack" style="--gap:16px">
          ${u.card({ title: 'Saved queries', flush: true, body: `<ul class="saved">${SAVED.map((s, i) => `<li><button type="button" data-saved="${i}"><span class="strong small">${esc(s.name)}</span><span class="q">${esc(s.q)}</span></button></li>`).join('')}</ul>`, foot: `<button type="button" class="btn btn--ghost btn--sm" id="lg-save">${icon('plus')}Save current query</button>` })}
        </div>
        <div class="stack" style="--gap:16px">
          ${volumeCard()}
          <section class="card"><div class="card__head"><div><h2>Log stream</h2><div class="sub" id="lg-count">${rows.length} of ${total} buffered lines${state.live ? ' · tailing' : ''}</div></div>
            <div class="logctl">${state.live ? `<span class="livedot" id="lg-livedot"><i></i>${state.paused ? 'Paused' : 'Live'}</span>${u.btn(state.paused ? 'Resume' : 'Pause', { size: 'sm', icon: state.paused ? 'play' : 'pause', attrs: { id: 'lg-pause' } })}` : ''}
              ${u.switchEl({ id: 'lg-live', checked: state.live, label: 'Live', srLabel: 'Live tail' })}
              ${u.switchEl({ id: 'lg-auto', checked: state.auto, label: 'Auto-scroll', srLabel: 'Auto-scroll' })}
              ${u.btn('Download', { size: 'sm', icon: 'download', attrs: { id: 'lg-dl' } })}</div></div>
            <div class="card__body card__body--flush"><div class="logview" id="lg-view" role="log" aria-label="Log lines">${html}</div></div></section>
          ${u.callout('info', 'Passwords, tokens, PINs and personal data are redacted at source.', 'Redaction runs in the API logger before lines leave the host. Request bodies are never logged. Staff reads of production logs are written to the audit log.', 'lock')}
        </div>
      </div>`;
    bindSearch(root);
    const v = root.querySelector('#lg-view'); if (v) v.scrollTop = v.scrollHeight;
  }

  const SAVED = [
    { name: 'Sync conflicts last 24 h', q: 'service:sync conflict', range: '24h' },
    { name: 'KHQR callback failures', q: 'route:/v1/khqr/callback level:error', range: '24h' },
    { name: '5xx by tenant', q: 'status:5xx', range: '1h' },
    { name: 'Slow requests > 1 s', q: 'dur_ms:>1000', range: '1h' },
    { name: 'Admin logins', q: 'service:admin-api route:/admin/auth/login', range: '24h' },
  ];

  function bindSearch(root) {
    const u = window.UI; const q = root.querySelector('#lg-q');
    const run = () => { state.query = q.value.trim(); renderSearch(root); };
    root.querySelector('#lg-run').addEventListener('click', run);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    root.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { state.range = b.dataset.range; renderSearch(root); }));
    root.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
      const all = ['debug', 'info', 'warn', 'error']; const cur = tokenValue('level') ? tokenValue('level').toLowerCase().split(',') : all.slice(); const x = b.dataset.level.toLowerCase();
      let next; if (cur.length === all.length) next = [x]; else next = cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x];
      setToken('level', next.length === 0 || next.length === all.length ? '' : all.filter((y) => next.includes(y)).join(',')); renderSearch(root);
    }));
    root.querySelector('#lg-svc').addEventListener('change', (e) => { setToken('service', e.target.value); renderSearch(root); });
    root.querySelector('#lg-ten').addEventListener('change', (e) => { setToken('tenant', e.target.value); renderSearch(root); });
    root.querySelector('#lg-reset').addEventListener('click', () => { state.query = ''; renderSearch(root); });
    root.querySelectorAll('[data-saved]').forEach((b) => b.addEventListener('click', () => { const s = SAVED[+b.dataset.saved]; state.query = s.q; state.range = s.range; renderSearch(root); }));
    root.querySelector('#lg-save').addEventListener('click', () => u.toast('Query saved to your workspace'));
    root.querySelector('#lg-dl').addEventListener('click', () => u.toast('Exporting matching lines as NDJSON (mockup)'));
    root.querySelector('#lg-auto').addEventListener('change', (e) => { state.auto = e.target.checked; });
    root.querySelector('#lg-live').addEventListener('change', (e) => { if (e.target.checked) { state.live = true; state.paused = false; if (state.query === DEFAULT_Q) state.query = ''; location.hash = '#/logs/live'; } else { stopLive(); state.live = false; location.hash = '#/logs'; } });
    root.querySelector('#lg-pause')?.addEventListener('click', () => { state.paused = !state.paused; renderSearch(root); });
    const view = root.querySelector('#lg-view');
    const open = (e) => { const el = e.target.closest('.log-line'); if (!el) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); openLine(root, state.lines.find((l) => l.id === +el.dataset.id)); };
    view.addEventListener('click', open); view.addEventListener('keydown', open);
    view.addEventListener('wheel', () => { /* manual scroll up pauses auto-scroll visually only */ }, { passive: true });
  }

  function stopLive() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
  function startLive(root) {
    stopLive();
    state.timer = setInterval(() => {
      const view = root.querySelector('#lg-view');
      if (!view || !view.isConnected) { stopLive(); return; }
      if (state.paused) return;
      const tpl = pick(LIVE_TPL); const l = mk(Date.now() > BASE ? BASE + (state.lines.length * 1000) : BASE, tpl[0], tpl[1], tpl[2]());
      l.t = (state.lines[state.lines.length - 1].t || BASE) + ri(700, 1300); l.ts = fmtTs(l.t);
      state.lines.push(l); if (state.lines.length > 400) state.lines.shift();
      const toks = tokens(state.query);
      if (toks.every((t) => matchTok(l, t, []))) {
        if (view.querySelector('.log-line') === null) view.innerHTML = '';
        view.insertAdjacentHTML('beforeend', lineHtml(l, true));
        while (view.children.length > 300) view.removeChild(view.firstChild);
        if (state.auto) view.scrollTop = view.scrollHeight;
        const c = root.querySelector('#lg-count'); if (c) c.textContent = `${view.children.length} of ${state.lines.length} buffered lines · tailing`;
      }
    }, 1000);
  }
  if (!window.__kdngLogsHash) { window.__kdngLogsHash = true; window.addEventListener('hashchange', () => { if (!/^#\/logs\/live/.test(location.hash)) { stopLive(); state.live = false; state.paused = false; } }); }

  /* ---- alert rules ---- */
  const RULES = [
    { id: 'r1', name: 'API 5xx rate', cond: '5xx rate > 2% for 5 min', ch: 'Telegram #kdng-ops', st: 'ok', last: '14 Dec, 03:12 ICT', on: true },
    { id: 'r2', name: 'Backup verification', cond: 'Backup verify failed', ch: 'Page on-call', st: 'firing', last: 'Today, 02:14 ICT', on: true },
    { id: 'r3', name: 'Sync latency', cond: 'Sync p95 > 5 s for 10 min', ch: 'Telegram #kdng-ops + email', st: 'ok', last: '2 Dec, 16:40 ICT', on: true },
    { id: 'r4', name: 'Queue backlog', cond: 'pg-boss waiting jobs > 1,000 for 10 min', ch: 'Telegram #kdng-ops', st: 'firing', last: 'Today, 09:42 ICT', on: true },
    { id: 'r5', name: 'Replication lag', cond: 'Replica lag > 30 s for 5 min', ch: 'Page on-call', st: 'ok', last: '9 Nov, 21:05 ICT', on: true },
    { id: 'r6', name: 'KHQR callbacks', cond: 'KHQR callback failure rate > 5% for 5 min', ch: 'Telegram #kdng-payments', st: 'ok', last: '19 Dec, 11:27 ICT', on: true },
    { id: 'r7', name: 'Disk usage', cond: 'Disk used > 80% on any host', ch: 'Email ops@kdng.dev', st: 'ok', last: '28 Oct, 08:10 ICT', on: true },
    { id: 'r8', name: 'Admin login failures', cond: 'Failed admin logins > 10 in 5 min', ch: 'Telegram #kdng-security', st: 'ok', last: 'Never', on: false },
  ];
  function alertsHtml() {
    const u = window.UI; const { esc, icon } = u;
    const firing = RULES.filter((r) => r.st === 'firing' && r.on).length;
    const table = u.table([
      { key: 'name', label: 'Rule', render: (r) => `<div class="strong">${esc(r.name)}</div>` },
      { key: 'cond', label: 'Condition', render: (r) => `<code class="mono small">${esc(r.cond)}</code>` },
      { key: 'ch', label: 'Channel', render: (r) => esc(r.ch) },
      { key: 'st', label: 'State', render: (r) => (r.on ? (r.st === 'firing' ? u.badge('Firing', 'danger', { dot: true }) : u.badge('OK', 'success', { dot: true })) : u.badge('Muted', 'outline')) },
      { key: 'last', label: 'Last fired', render: (r) => `<span class="small">${esc(r.last)}</span>` },
      { key: 'on', label: 'Enabled', render: (r) => u.switchEl({ checked: r.on, srLabel: `Enable ${r.name}`, id: 'sw-' + r.id }) },
      { key: 'm', label: '', cls: 'col-actions', render: (r) => u.btn('Rule actions for ' + r.name, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-rule': r.id } }) },
    ], RULES, { id: 'rules', compact: true, toolbar: `<div class="toolbar">${u.searchInput('Search rules', 'rule-q')}<span class="small muted">${RULES.length} rules · ${firing} firing</span><span class="grow"></span>${u.btn('New alert rule', { variant: 'primary', icon: 'plus', attrs: { id: 'rule-new' } })}</div>` });
    return `<div class="stack" style="--gap:16px">${firing ? u.callout('danger', `${firing} alert rules firing`, 'Backup verification (02:14 ICT) and Queue backlog (09:42 ICT). Both are linked to open incidents.') : ''}${u.card({ title: 'Alert rules', sub: 'Evaluated every 30 s by Prometheus Alertmanager. Changes are audit-logged.', flush: true, body: table })}</div>`;
  }
  function newRuleDrawer(root) {
    const u = window.UI;
    const d = u.drawer({ title: 'New alert rule', sub: 'Fires when the condition holds for the full window.', wide: true,
      body: `<div class="form-grid">
        ${u.field({ label: 'Rule name', id: 'ar-name', required: true, full: true, placeholder: 'e.g. Webhook delivery failures' })}
        ${u.field({ label: 'Source', id: 'ar-src', value: 'Metric (Prometheus)', options: ['Metric (Prometheus)', 'Log query', 'Job queue', 'Uptime check'] })}
        ${u.field({ label: 'Severity', id: 'ar-sev', value: 'Warning', options: ['Info', 'Warning', 'Critical (pages on-call)'] })}
        ${u.field({ label: 'Condition', id: 'ar-cond', mono: true, full: true, required: true, value: 'rate(webhook_failures_total[5m]) > 0.05', hint: 'For log rules use the query syntax, e.g. service:worker level:error queue:webhooks.deliver' })}
        ${u.field({ label: 'For (minutes)', id: 'ar-for', type: 'number', value: '5', hint: 'Condition must hold this long before firing.' })}
        ${u.field({ label: 'Repeat every (minutes)', id: 'ar-rep', type: 'number', value: '60', hint: 'Re-notify while still firing.' })}
        ${u.field({ label: 'Channel', id: 'ar-ch', value: 'Telegram #kdng-ops', options: ['Telegram #kdng-ops', 'Telegram #kdng-payments', 'Telegram #kdng-security', 'Page on-call', 'Email ops@kdng.dev'] })}
        ${u.field({ label: 'Runbook link', id: 'ar-run', placeholder: 'https://wiki.kdng.dev/runbooks/…', hint: 'Included in the notification.' })}
      </div>`,
      foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Test rule', { icon: 'play', attrs: { id: 'ar-test' } })}${u.btn('Create rule', { variant: 'primary', attrs: { id: 'ar-go' } })}` });
    d.querySelector('#ar-test').addEventListener('click', () => u.toast('Dry run: would not have fired in the last 24 h'));
    d.querySelector('#ar-go').addEventListener('click', () => {
      const n = d.querySelector('#ar-name'); if (!n.value.trim()) { n.setAttribute('aria-invalid', 'true'); n.focus(); u.toast('Give the rule a name', { tone: 'danger' }); return; }
      u.closeLayer(); u.toast(`Rule "${n.value.trim()}" created`);
    });
  }
  function bindAlerts(root) {
    const u = window.UI;
    root.querySelector('#rule-new')?.addEventListener('click', () => newRuleDrawer(root));
    root.querySelector('#rule-q')?.addEventListener('input', (e) => { const v = e.target.value.toLowerCase(); root.querySelectorAll('#rules tbody tr').forEach((tr) => { tr.hidden = !tr.textContent.toLowerCase().includes(v); }); });
    root.querySelectorAll('[id^="sw-r"]').forEach((sw) => sw.addEventListener('change', () => u.toast(sw.checked ? 'Rule enabled' : 'Rule muted', { undo: () => { sw.checked = !sw.checked; } })));
    root.querySelectorAll('[data-rule]').forEach((b) => b.addEventListener('click', () => {
      const r = RULES.find((x) => x.id === b.dataset.rule);
      u.menu(b, [{ label: 'Edit rule', icon: 'edit', onClick: () => newRuleDrawer(root) }, { label: 'Mute for 1 hour', icon: 'pause', onClick: () => u.toast(`${r.name} muted for 1 hour`, { undo: () => {} }) }, { label: 'View history', icon: 'history', onClick: () => u.toast('Opening rule history (mockup)') }, 'sep',
        { label: 'Delete rule', icon: 'trash', danger: true, onClick: () => u.confirm({ title: `Delete alert rule "${r.name}"?`, body: 'The rule stops evaluating immediately. Its history is kept in the audit log.', confirmLabel: 'Delete rule', danger: true }) }]);
    }));
  }

  KDNG.page('logs', {
    title: 'Logs',
    render(params, query) {
      initLines(); const u = window.UI; const live = params[0] === 'live';
      state.live = live; if (live) { state.paused = false; if (state.query === DEFAULT_Q) state.query = ''; if (state.range === '15m' || true) state.range = '1h'; }
      const tab = query.tab === 'alerts' ? 'alerts' : 'search'; state.tab = tab;
      const firing = RULES.filter((r) => r.st === 'firing' && r.on).length;
      return `<div class="pg-logs">
        ${u.pageHeader({ title: live ? 'Logs: live tail' : 'Logs', desc: 'Structured logs from api, sync, worker, admin-api and mcp-gateway. 30 days hot, 1 year archived. All times ICT.',
          actions: `${u.btn('Open Grafana Loki', { icon: 'external', attrs: { id: 'lg-loki' } })}` })}
        ${u.tabs('lg', [{ id: 'search', label: 'Log search', icon: 'terminal' }, { id: 'alerts', label: 'Alert rules', icon: 'bell', count: RULES.length }], tab)}
        ${u.tabPanel('lg', 'search', tab, '<div class="stack" style="--gap:16px;margin-top:16px" id="lg-search"></div>')}
        ${u.tabPanel('lg', 'alerts', tab, `<div style="margin-top:16px" id="lg-alerts">${alertsHtml()}</div>`)}
      </div>`;
    },
    mount(root, params) {
      initLines(); const u = window.UI; stopLive();
      renderSearch(root); bindAlerts(root);
      root.querySelector('#lg-loki')?.addEventListener('click', () => u.toast('Opening Grafana Loki in a new tab (mockup)'));
      u.bindTabs(root, (id) => { if (id === 'alerts') { stopLive(); } else if (state.live) startLive(root); });
      if (state.live && state.tab === 'search') startLive(root);
    },
  });
})();
