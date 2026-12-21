(function () {
  const D = KDNG.data;
/* Audit Log (id: audit). Read-only, hash-chained. Filters, chain verification, CSV export, entry drawer.
   Rows: [ts (ICT), actor id, action, category, target, env, ip, result, request id, user agent, reason, before, after] */
KDNG.css('audit', `
.pg-audit .audit-ts { font-family: var(--font-mono); font-size: 12px; color: var(--text-2); white-space: nowrap; }
.pg-audit .audit-hash { font-family: var(--font-mono); font-size: 12px; word-break: break-all; color: var(--text-2); }
`);

const AUD_CATS = [['tenant', 'Tenant'], ['billing', 'Billing'], ['feature', 'Feature'], ['staff', 'Staff'], ['database', 'Database'], ['impersonation', 'Impersonation'], ['auth', 'Auth']];
const AUD_RANGES = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['all', 'All']];
const AUD_RANGE_FROM = { today: '2026-12-21', '7d': '2026-12-14', '30d': '2026-11-21', all: '' };
const AUD_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const AUD_SYSTEM = 'KDNG scheduler';

const AUD_RAW = [
  ['2026-12-21 09:26:40', 'st_03', 'database.restore.request', 'database', 'BKK Care Pharmacy', 'prod', '203.0.113.77', 'success', 'apr_311', 'Firefox 133 · Ubuntu 24.04', 'Ticket #1039: sales missing after 19 Dec sync', { status: 'none' }, { status: 'awaiting_approval', approval: 'apr_311' }],
  ['2026-12-21 09:32:07', 'st_02', 'feature.override.set', 'feature', 'Kampot Pepper Café', 'prod', '203.0.113.52', 'success', 'req_a41c09', 'Edge 131 · Windows 11', 'Ticket #1042: pilot MCP access for the owner', { 'ai.mcp_server': false }, { 'ai.mcp_server': true }],
  ['2026-12-21 09:25:10', 'st_05', 'auth.login.passkey', 'auth', 'Rachana Heng (self)', 'prod', '203.0.113.60', 'success', 'auth_0c18', 'Chrome 131 · Windows 10', '', null, { session: 'started', factor: 'passkey' }],
  ['2026-12-21 09:03:12', 'st_07', 'billing.payment.record', 'billing', 'Mekong Hardware', 'prod', '203.0.113.102', 'success', 'pay_5531', 'Safari 18 · macOS 15', 'Bank transfer, KHQR ref 4417', { open_balance_usd: 69 }, { open_balance_usd: 0 }],
  ['2026-12-21 08:40:17', 'st_05', 'impersonation.start', 'impersonation', 'Riverside Noodle House', 'prod', '203.0.113.60', 'success', 'imp_7f21', 'Chrome 131 · Windows 10', 'Ticket #1046: cashier cannot see KHQR settlements', { session: null }, { session: 'started', mode: 'read-only', ttl_min: 15 }],
  ['2026-12-21 08:14:52', 'st_01', 'auth.login.passkey', 'auth', 'Vannak Chea (self)', 'prod', '203.0.113.14', 'success', 'auth_0b92', 'Chrome 131 · macOS 15', '', null, { session: 'started', factor: 'passkey' }],
  ['2026-12-21 08:09:22', 'st_02', 'staff.role.change.request', 'staff', 'Kimheng Tan', 'prod', '203.0.113.52', 'success', 'apr_310', 'Edge 131 · Windows 11', 'Needs loyalty fixes shipped on production', { role: 'developer' }, { role: 'ops', status: 'awaiting_approval' }],
  ['2026-12-21 07:58:30', 'st_05', 'impersonation.start', 'impersonation', 'Kampot Pepper Café', 'prod', '203.0.113.60', 'denied', 'imp_7f19', 'Chrome 131 · Windows 10', 'Ticket #1041: payment screen blank', { session: null }, { session: null, error: 'consent_missing' }],
  ['2026-12-21 07:12:44', 'st_09', 'auth.login.passkey', 'auth', 'Nimol Seng (self)', 'prod', '198.51.100.23', 'denied', 'auth_0a77', 'Chrome 131 · Windows 11', 'Invite not yet accepted', null, { error: 'no_factor_enrolled' }],
  ['2026-12-20 22:18:05', 'system', 'invoice.overdue.flag', 'billing', 'BKK Care Pharmacy', 'prod', 'internal', 'success', 'job_nightly_billing', 'scheduler/billing 4.2', 'Invoice 6 days unpaid, grace period running', { status: 'active' }, { status: 'past_due', days_overdue: 6 }],
  ['2026-12-20 19:31:40', 'st_03', 'database.backup.run', 'database', 'pg-primary', 'prod', '203.0.113.77', 'success', 'bkp_20261220', 'Ubuntu 24.04 · ops-cli 2.4', 'Nightly backup, manual retry after timeout', null, { artifact: 'kdng-2026-12-20.dump.gz', size_mb: 2210 }],
  ['2026-12-20 16:02:11', 'st_08', 'release.publish', 'feature', 'POS 1.8.2', 'staging', '203.0.113.88', 'success', 'rel_182', 'MacBook Air M3 · Safari 18', 'Canary rollout on Staging QA', { rollout_pct: 0 }, { rollout_pct: 10 }],
  ['2026-12-20 11:24:03', 'st_01', 'licence.revoke', 'tenant', 'Takhmao Phone Shop', 'prod', '203.0.113.14', 'success', 'lic_0412', 'Chrome 131 · macOS 15', 'Subscription cancelled 30 days ago', { licence: 'active' }, { licence: 'revoked' }],
  ['2026-12-19 14:21:55', 'st_02', 'feature.override.set', 'feature', 'Sihanoukville Seafood', 'prod', '203.0.113.52', 'success', 'req_9e10', 'Edge 131 · Windows 11', 'Table ordering for the pilot floor plan', { 'fnb.table_ordering': false }, { 'fnb.table_ordering': true }],
  ['2026-12-19 09:02:18', 'st_04', 'auth.login.totp', 'auth', 'Vuthy Sok (self)', 'prod', '203.0.113.44', 'success', 'auth_0a02', 'Firefox 133 · Ubuntu 24.04', '', null, { session: 'started', factor: 'totp' }],
  ['2026-12-19 08:47:30', 'st_05', 'impersonation.end', 'impersonation', 'Riverside Noodle House', 'prod', '203.0.113.60', 'success', 'imp_7f08', 'Chrome 131 · Windows 10', 'Ticket #1038 closed', { session: 'started' }, { session: 'ended', duration_min: 11 }],
  ['2026-12-18 16:12:37', 'st_01', 'staff.role.change', 'staff', 'Bopha Ouk', 'prod', '203.0.113.14', 'success', 'apr_308', 'Chrome 131 · macOS 15', 'Approved request from Sreyneang Phan', { role: 'support' }, { role: 'billing' }],
  ['2026-12-18 09:17:02', 'st_07', 'billing.plan.change', 'billing', 'Angkor Fresh Bakery', 'prod', '203.0.113.102', 'success', 'plan_0319', 'Safari 18 · macOS 15', 'Shop added a second branch', { plan: 'starter' }, { plan: 'business' }],
  ['2026-12-17 13:55:04', 'st_06', 'auth.login.passkey', 'auth', 'Piseth Long (self)', 'prod', '198.51.100.8', 'denied', 'auth_0981', 'Chrome 131 · Android 15', 'Passkey not recognised on this device', null, { error: 'credential_unknown' }],
  ['2026-12-15 11:04:20', 'st_01', 'database.restore.execute', 'database', 'Sovann Mini Mart', 'prod', '203.0.113.14', 'success', 'apr_307', 'Chrome 131 · macOS 15', 'Point-in-time restore to 15 Dec 10:30 ICT', { sales_last_at: '2026-12-15 10:31' }, { sales_last_at: '2026-12-15 10:30', restored_rows: 1842 }],
  ['2026-12-15 10:12:04', 'st_03', 'database.restore.request', 'database', 'Sovann Mini Mart', 'prod', '203.0.113.77', 'success', 'apr_307', 'Firefox 133 · Ubuntu 24.04', 'Ticket #1033: duplicate sale deleted by cashier', { status: 'none' }, { status: 'awaiting_approval' }],
  ['2026-12-14 09:20:41', 'st_01', 'staff.mfa.reset', 'staff', 'Vuthy Sok', 'prod', '203.0.113.14', 'success', 'apr_306', 'Chrome 131 · macOS 15', 'Lost authenticator device, verified in person', { mfa: 'totp' }, { mfa: 'none', sessions_ended: 2 }],
  ['2026-12-12 17:48:09', 'st_02', 'approval.reject', 'staff', 'Hard-delete · Kandal Print House', 'prod', '203.0.113.52', 'success', 'apr_305', 'Edge 131 · Windows 11', 'Owner has not confirmed the export', { status: 'pending' }, { status: 'rejected' }],
  ['2026-12-09 10:30:02', 'st_02', 'approval.approve', 'staff', 'Rotate signing key', 'prod', '203.0.113.52', 'success', 'apr_304', 'Edge 131 · Windows 11', 'Scheduled December rotation', { status: 'pending' }, { status: 'approved', kid: '2026-12' }],
  ['2026-12-08 09:10:12', 'st_07', 'billing.invoice.void', 'billing', 'Angkor Fresh Bakery', 'prod', '203.0.113.102', 'success', 'inv_0412', 'Safari 18 · macOS 15', 'Duplicate of INV-2026-0411', { status: 'open' }, { status: 'void' }],
];

/* Newest first, sequence numbers counting down from the head of the chain. */
const AUD = [...AUD_RAW].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map((r, i) => ({
  seq: 48213 - i, ts: r[0], actor: r[1], action: r[2], cat: r[3], target: r[4], env: r[5], ip: r[6], result: r[7],
  req: r[8], ua: r[9], reason: r[10], before: r[11], after: r[12],
}));

/* Fake but stable hash chain: each entry hashes its content plus the previous entry's hash. */
function audHash(seed) {
  let h = 0x811c9dc5;
  let out = '';
  for (let round = 0; round < 8; round++) {
    for (const ch of `${seed}|${round}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
    out += h.toString(16).padStart(8, '0');
  }
  return out;
}
{
  let prev = '0'.repeat(64);
  [...AUD].reverse().forEach((e) => {
    e.prev = prev;
    e.hash = audHash(`${e.ts}|${e.actor}|${e.action}|${e.target}|${e.result}|${prev}`);
    prev = e.hash;
  });
}

const AUD_FILTER = { q: '', actor: '', cat: '', range: 'all', asc: false };

const audEsc = (s) => window.UI.esc(s);
const audActorName = (id) => (id === 'system' ? AUD_SYSTEM : (D.findStaff(id)?.name || id));
const audFmt = (ts) => {
  const [d, t] = ts.split(' ');
  const [, m, dd] = d.split('-');
  return `${dd} ${AUD_MON[+m - 1]} ${t}`;
};
const audJson = (v) => audEsc(JSON.stringify(v, null, 2) ?? 'null');

function audRows() {
  const q = AUD_FILTER.q.trim().toLowerCase();
  const from = AUD_RANGE_FROM[AUD_FILTER.range];
  const rows = AUD.filter((e) => (!AUD_FILTER.actor || e.actor === AUD_FILTER.actor)
    && (!AUD_FILTER.cat || e.cat === AUD_FILTER.cat)
    && (!from || e.ts >= from)
    && (!q || e.target.toLowerCase().includes(q)));
  return AUD_FILTER.asc ? [...rows].reverse() : rows;
}

function actorCell(id) {
  const name = audActorName(id);
  return `<div class="row" style="--gap:8px">${UI.avatar(name, 'sm')}<span>${audEsc(name)}</span></div>`;
}

function auditTable(rows) {
  const cols = [
    { key: 'ts', label: 'Time (ICT)', sortable: true, render: (e) => `<span class="audit-ts">${audFmt(e.ts)}</span>` },
    { key: 'actor', label: 'Actor', render: (e) => actorCell(e.actor) },
    { key: 'action', label: 'Action', render: (e) => `<span class="tag">${audEsc(e.action)}</span>` },
    { key: 'target', label: 'Target', render: (e) => audEsc(e.target) },
    { key: 'env', label: 'Environment', render: (e) => (e.env === 'prod' ? UI.badge('Production', 'danger') : UI.badge('Staging', 'warning')) },
    { key: 'ip', label: 'IP', render: (e) => `<span class="mono small">${audEsc(e.ip)}</span>` },
    { key: 'result', label: 'Result', render: (e) => (e.result === 'success' ? UI.badge('Success', 'success') : UI.badge('Denied', 'danger')) },
  ];
  return UI.table(cols, rows, {
    id: 'aud-tbl',
    rowAttrs: (e) => ({ class: 'is-clickable', 'data-entry': e.seq }),
    emptyHtml: UI.empty({ icon: 'history', title: 'No entries match these filters', body: 'Widen the date range or clear the tenant search.' }),
    footer: `<div class="pagination"><span>Showing ${rows.length} of ${AUD.length} loaded entries · 48,213 in the chain</span><span class="muted">Newest first</span></div>`,
  });
}

function paintAudit(wrap) {
  const box = wrap.querySelector('#aud-table');
  if (!box) return;
  box.innerHTML = auditTable(audRows());
  const th = box.querySelector('th.sortable');
  if (th) {
    th.setAttribute('aria-sort', AUD_FILTER.asc ? 'ascending' : 'descending');
    if (AUD_FILTER.asc) th.querySelector('svg').style.transform = 'rotate(180deg)';
  }
}

function chainCallout(lastCheck) {
  return UI.callout('success', `Hash chain verified · 48,213 entries · last check ${lastCheck}`, 'Each entry carries the hash of the entry before it. Changing or removing any past entry would break the chain.');
}

function auditExportCsv() {
  const rows = audRows();
  const head = ['time_ict', 'actor', 'action', 'target', 'environment', 'ip', 'result', 'request_id', 'reason', 'entry_hash', 'previous_hash'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((e) => [`${e.ts} ICT`, audActorName(e.actor), e.action, e.target, e.env === 'prod' ? 'production' : 'staging', e.ip, e.result, e.req, e.reason, e.hash, e.prev].map(esc).join(','));
  const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kdng-audit-export.csv';
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  UI.toast(`Exported ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} to CSV`);
}

function openEntry(seq) {
  const e = AUD.find((x) => x.seq === seq);
  if (!e) return;
  const el = UI.drawer({
    title: e.action,
    sub: `Entry #${e.seq} · ${audEsc(audFmt(e.ts))} ICT`,
    body: `<dl class="dl">
        <dt>Request ID</dt><dd class="mono small">${audEsc(e.req)}</dd>
        <dt>Actor</dt><dd>${actorCell(e.actor)}</dd>
        <dt>Target</dt><dd>${audEsc(e.target)}</dd>
        <dt>Environment</dt><dd>${e.env === 'prod' ? UI.badge('Production', 'danger') : UI.badge('Staging', 'warning')}</dd>
        <dt>IP address</dt><dd class="mono small">${audEsc(e.ip)}</dd>
        <dt>User agent</dt><dd class="small">${audEsc(e.ua)}</dd>
        <dt>Result</dt><dd>${e.result === 'success' ? UI.badge('Success', 'success') : UI.badge('Denied', 'danger')}</dd>
        <dt>Reason</dt><dd>${e.reason ? audEsc(e.reason) : '<span class="muted">None given</span>'}</dd>
      </dl>
      <h3 class="mt-6" style="margin-bottom:10px">Change</h3>
      <div class="grid grid-2" style="--gap:12px">
        <div><div class="label" style="margin-bottom:6px">Before</div><pre class="codeblock">${audJson(e.before)}</pre></div>
        <div><div class="label" style="margin-bottom:6px">After</div><pre class="codeblock">${audJson(e.after)}</pre></div>
      </div>
      <h3 class="mt-6" style="margin-bottom:10px">Integrity</h3>
      <dl class="dl" style="grid-template-columns:120px 1fr">
        <dt>Entry hash</dt><dd class="audit-hash">${audEsc(e.hash)}</dd>
        <dt>Previous hash</dt><dd class="audit-hash">${audEsc(e.prev)}</dd>
      </dl>
      <p class="small muted mt-4">Read-only. Staff cannot edit or delete entries.</p>`,
  });
  return el;
}

function auditSegmented() {
  return `<div class="segmented" role="group" aria-label="Date range">${AUD_RANGES.map(([v, l]) => `<button type="button" data-range="${v}" aria-pressed="${AUD_FILTER.range === v}">${l}</button>`).join('')}</div>`;
}

KDNG.page('audit', {
  title: 'Audit Log',
  render() {
    const staffOpts = `<option value="">All actors</option>${D.staff.map((s) => `<option value="${audEsc(s.id)}"${AUD_FILTER.actor === s.id ? ' selected' : ''}>${audEsc(s.name)}</option>`).join('')}<option value="system"${AUD_FILTER.actor === 'system' ? ' selected' : ''}>${audEsc(AUD_SYSTEM)}</option>`;
    const catOpts = `<option value="">All categories</option>${AUD_CATS.map(([v, l]) => `<option value="${v}"${AUD_FILTER.cat === v ? ' selected' : ''}>${l}</option>`).join('')}`;
    return `<div class="pg-audit">
      ${UI.pageHeader({
        title: 'Audit Log',
        desc: 'Read-only. Staff cannot edit or delete entries. Every entry is hash-chained to the one before it.',
      })}
      <div class="stack" style="--gap:16px">
        <div class="row" style="align-items:stretch;gap:12px">
          <div class="grow" id="chain-status">${chainCallout('2 min ago')}</div>
          ${UI.btn('Verify now', { icon: 'refresh', attrs: { id: 'aud-verify' } })}
        </div>
        <section class="card">
          <div class="toolbar">
            <div class="input-group" style="width:240px;max-width:100%">${UI.icon('search')}<input class="input input--sm" type="search" id="aud-q" value="${audEsc(AUD_FILTER.q)}" placeholder="Tenant search" aria-label="Search by tenant"></div>
            <select class="select select--sm" id="aud-actor" aria-label="Filter by actor" style="width:auto;min-width:180px">${staffOpts}</select>
            <select class="select select--sm" id="aud-cat" aria-label="Filter by category" style="width:auto;min-width:160px">${catOpts}</select>
            ${auditSegmented()}
            <span class="grow"></span>
            ${UI.btn('Export CSV', { icon: 'download', attrs: { id: 'aud-export' } })}
          </div>
          <div id="aud-table"></div>
        </section>
      </div>
    </div>`;
  },
  mount(root) {
    const wrap = root.querySelector('.pg-audit');
    if (!wrap) return;
    paintAudit(wrap);
    wrap.querySelector('#aud-q').addEventListener('input', (e) => { AUD_FILTER.q = e.target.value; paintAudit(wrap); });
    wrap.querySelector('#aud-actor').addEventListener('change', (e) => { AUD_FILTER.actor = e.target.value; paintAudit(wrap); });
    wrap.querySelector('#aud-cat').addEventListener('change', (e) => { AUD_FILTER.cat = e.target.value; paintAudit(wrap); });
    wrap.addEventListener('click', (e) => {
      const seg = e.target.closest('[data-range]');
      if (seg) {
        AUD_FILTER.range = seg.dataset.range;
        wrap.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(b === seg)));
        return paintAudit(wrap);
      }
      if (e.target.closest('#aud-export')) return auditExportCsv();
      if (e.target.closest('#aud-verify')) {
        const b = wrap.querySelector('#aud-verify');
        b.disabled = true;
        b.setAttribute('aria-busy', 'true');
        setTimeout(() => {
          wrap.querySelector('#chain-status').innerHTML = chainCallout('just now');
          b.disabled = false;
          b.removeAttribute('aria-busy');
          UI.toast('Hash chain verified · 48,213 entries');
        }, 1200);
        return;
      }
      const th = e.target.closest('#aud-tbl th.sortable');
      if (th) { AUD_FILTER.asc = !AUD_FILTER.asc; return paintAudit(wrap); }
      const tr = e.target.closest('tr[data-entry]');
      if (tr && !e.target.closest('button,a,input')) openEntry(Number(tr.dataset.entry));
    });
  },
});
})();
