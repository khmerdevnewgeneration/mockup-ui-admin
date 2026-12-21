(function () {
  const D = KDNG.data;
/* Approvals (id: approvals). Two-person rule: pending requests, passkey-confirmed approval, rejection with reason, history, policy.
   #/approvals?tab=pending|history */
KDNG.css('approvals', `
.pg-approvals .apr-card .card__foot { gap: 12px; flex-wrap: wrap; }
.pg-approvals .apr-card .card__foot > span { flex-wrap: wrap; }
`);

const APR_NOW = '21 Dec 2026, 09:44 ICT';
const APR_POLICY = [
  'Restore tenant data',
  'Hard-delete a tenant',
  'Change a staff role',
  'Reset a staff member’s MFA',
  'Rotate the signing key',
];
const APR = {
  pending: D.approvals.map((a) => ({ ...a, requestedBy: a.id === 'apr_310' ? D.me.id : a.requestedBy })),
  decided: [
    { id: 'apr_308', action: 'Change staff role', target: 'Bopha Ouk', detail: 'Support Agent → Billing', requestedBy: 'st_02', status: 'approved', approverId: 'st_01', decidedAt: '18 Dec 2026, 16:12 ICT' },
    { id: 'apr_307', action: 'Restore tenant data', target: 'Sovann Mini Mart', detail: 'Point-in-time restore to 15 Dec 10:30 ICT', requestedBy: 'st_03', status: 'approved', approverId: 'st_02', decidedAt: '15 Dec 2026, 11:03 ICT' },
    { id: 'apr_306', action: 'Reset staff MFA', target: 'Vuthy Sok', detail: 'Lost authenticator device, verified in person', requestedBy: 'st_02', status: 'approved', approverId: 'st_01', decidedAt: '14 Dec 2026, 09:20 ICT' },
    { id: 'apr_305', action: 'Hard-delete tenant', target: 'Kandal Print House', detail: 'Cancelled, export not yet delivered', requestedBy: 'st_01', status: 'rejected', approverId: 'st_02', decidedAt: '12 Dec 2026, 17:48 ICT', reason: 'Owner has not confirmed the export. Ask again first.' },
    { id: 'apr_304', action: 'Rotate signing key', target: 'Licence signing key', detail: 'Scheduled December rotation', requestedBy: 'st_01', status: 'approved', approverId: 'st_02', decidedAt: '9 Dec 2026, 10:30 ICT' },
    { id: 'apr_303', action: 'Restore tenant data', target: 'Riverside Noodle House', detail: 'Restore to 8 Dec 14:05 ICT', requestedBy: 'st_03', status: 'expired', approverId: null, decidedAt: '9 Dec 2026, 14:05 ICT' },
  ],
};

const aEsc = (s) => window.UI.esc(s);
const personCell = (s) => (s ? `<span class="row" style="--gap:8px">${UI.avatar(s.name, 'sm')}<span>${aEsc(s.name)}</span></span>` : '<span class="muted">No decision</span>');

function targetHref(a) {
  if (a.action === 'Change staff role') {
    const s = D.staff.find((x) => x.name === a.target);
    return s ? '#/admins/' + s.id : null;
  }
  const t = D.tenants.find((x) => x.name === a.target);
  return t ? '#/tenants/' + t.slug : null;
}

function blastLine(a) {
  if (a.id === 'apr_310') return 'Affects 1 staff account. Ops Engineer gets server, backup, release and maintenance access. Developer access ends at approval.';
  const t = D.tenants.find((x) => x.name === a.target);
  const base = t ? `${t.shops} ${t.shops === 1 ? 'shop' : 'shops'} · ${t.devices} ${t.devices === 1 ? 'device' : 'devices'} · ${t.users} ${t.users === 1 ? 'user' : 'users'}` : '';
  if (a.action === 'Restore tenant data') return `${base}. Live data is replaced with the snapshot, so sales after the snapshot time are lost unless exported first.`;
  if (a.action === 'Hard-delete tenant') return `${base}. Deletes all data for good. There is no undo after approval.`;
  return base;
}

function aprCard(a) {
  const req = D.findStaff(a.requestedBy);
  const self = a.requestedBy === D.me.id;
  const risk = { critical: ['Critical', 'danger'], high: ['High', 'warning'], medium: ['Medium', 'info'] }[a.risk];
  const href = targetHref(a);
  const hours = Math.max(0, Math.floor((1440 - a.mins) / 60));
  return `<article class="card apr-card" data-apr="${aEsc(a.id)}" aria-label="${aEsc(a.action)} for ${aEsc(a.target)}">
    <div class="card__head">
      <div class="stack" style="--gap:8px">
        <div class="row" style="--gap:8px"><span class="tag">${aEsc(a.id)}</span>${UI.badge(`${risk[0]} risk`, risk[1])}</div>
        <h2>${aEsc(a.action)}</h2>
      </div>
    </div>
    <div class="card__body stack" style="--gap:10px">
      <div class="small text-2">Target ${href ? `<a class="strong" href="${href}">${aEsc(a.target)}</a>` : `<span class="strong">${aEsc(a.target)}</span>`}</div>
      <p class="text-2">${aEsc(a.detail)}</p>
      <p class="small"><span class="strong">Blast radius:</span> <span class="muted">${aEsc(blastLine(a))}</span></p>
    </div>
    <div class="card__foot">
      <span class="stack" style="--gap:4px">
        <span class="row" style="--gap:8px">${UI.avatar(req.name, 'sm')}<span class="text-2">${aEsc(req.name)}</span><span>requested ${UI.fmt.ago(a.mins)} · expires in ${hours} h</span></span>
        ${self ? `<span class="small" style="color:var(--warning)" id="self-${aEsc(a.id)}">${UI.icon('info', 'icon--sm')} You can't approve your own request</span>` : ''}
      </span>
      <span class="row" style="--gap:8px;justify-content:flex-end">
        ${UI.btn('Reject', { variant: 'danger-ghost', attrs: { 'data-reject': a.id } })}
        ${UI.btn('Approve', { variant: 'primary', icon: 'check', attrs: { 'data-approve': a.id, disabled: self, 'aria-describedby': self ? `self-${a.id}` : undefined } })}
      </span>
    </div>
  </article>`;
}

function pendingListHtml() {
  if (!APR.pending.length) {
    return UI.card({ body: UI.empty({ icon: 'check-circle', title: 'No requests waiting', body: 'Two-person requests show up here. Nothing needs your approval right now.' }) });
  }
  return APR.pending.map(aprCard).join('');
}

function policyCard() {
  return UI.card({
    title: 'Approval policy',
    sub: 'These actions run only after a second Super Admin approves.',
    body: `<ul class="list list--compact">${APR_POLICY.map((p) => `<li>${UI.icon('shield', 'icon--sm text-2')}<span class="grow">${aEsc(p)}</span></li>`).join('')}</ul>`,
    foot: '<span>Requests expire after 24 h. Requesters never approve their own.</span>',
  });
}

function pendingPanel() {
  return `<div class="grid grid-main-side">
    <div id="apr-list" class="stack" style="--gap:16px">${pendingListHtml()}</div>
    <div class="stack" style="--gap:16px">${policyCard()}</div>
  </div>`;
}

const APR_DECISIONS = ['all', 'approved', 'rejected', 'expired'];
const APR_FILTER = { q: '', decision: 'all' };

function historyRows() {
  const q = APR_FILTER.q.trim().toLowerCase();
  return APR.decided.filter((d) => (APR_FILTER.decision === 'all' || d.status === APR_FILTER.decision)
    && (!q || `${d.id} ${d.action} ${d.target} ${D.findStaff(d.requestedBy)?.name || ''}`.toLowerCase().includes(q)));
}

function historyTable() {
  const rows = historyRows();
  const cols = [
    { key: 'id', label: 'Request', render: (d) => `<span class="tag">${aEsc(d.id)}</span>` },
    { key: 'action', label: 'Action', render: (d) => `<div class="strong">${aEsc(d.action)}</div><div class="small muted">${aEsc(d.target)}${d.reason ? ` · “${aEsc(d.reason)}”` : ''}</div>` },
    { key: 'req', label: 'Requested by', render: (d) => personCell(D.findStaff(d.requestedBy)) },
    { key: 'status', label: 'Decision', render: (d) => UI.status(d.status) },
    { key: 'approver', label: 'Approver', render: (d) => personCell(d.approverId ? D.findStaff(d.approverId) : null) },
    { key: 'at', label: 'Decided at', render: (d) => `<span class="small nowrap">${aEsc(d.decidedAt)}</span>` },
  ];
  return UI.table(cols, rows, {
    id: 'apr-hist',
    emptyHtml: UI.empty({ icon: 'search', title: 'No past requests match', body: 'Clear the search or pick another decision.' }),
  });
}

function historyPanel() {
  const seg = APR_DECISIONS.map((v) => `<button type="button" data-decision="${v}" aria-pressed="${APR_FILTER.decision === v}">${v === 'all' ? 'All' : v.charAt(0).toUpperCase() + v.slice(1)}</button>`).join('');
  return UI.card({
    flush: true,
    body: `<div class="toolbar"><div class="input-group" style="width:280px;max-width:100%">${UI.icon('search')}<input class="input input--sm" type="search" id="apr-hq" value="${aEsc(APR_FILTER.q)}" placeholder="Search request, action or target" aria-label="Search past requests"></div>
      <div class="segmented" role="group" aria-label="Decision">${seg}</div><span class="grow"></span></div>
      <div id="apr-htable">${historyTable()}</div>`,
  });
}

function paintHistory() {
  const box = document.getElementById('apr-htable');
  if (box) box.innerHTML = historyTable();
}

function setTabCount(tabId, n) {
  const c = document.querySelector(`#tab-apr-${tabId} .count`);
  if (c) c.textContent = n;
}

function refreshApprovals() {
  const list = document.getElementById('apr-list');
  if (list) list.innerHTML = pendingListHtml();
  setTabCount('pending', APR.pending.length);
  setTabCount('history', APR.decided.length);
  paintHistory();
}

function approve(id) {
  const a = APR.pending.find((x) => x.id === id);
  if (!a) return;
  const req = D.findStaff(a.requestedBy);
  const el = UI.modal({
    title: 'Confirm with your passkey',
    body: `<div class="stack" style="--gap:12px;align-items:center;text-align:center">
      <span aria-hidden="true" style="display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:var(--brand-soft);color:var(--brand)">${UI.icon('fingerprint', 'icon--xl')}</span>
      <p>Approve <strong>${aEsc(a.action.toLowerCase())}</strong> for <strong>${aEsc(a.target)}</strong>?</p>
      <p class="small muted">Requested by ${aEsc(req.name)}. Your name and this approval go into the audit log.</p>
      <p class="small strong" id="apr-pk-status" role="status" aria-live="polite">&nbsp;</p>
    </div>`,
    foot: `${UI.btn('Cancel', { attrs: { 'data-close': true } })}${UI.btn('Confirm with passkey', { variant: 'primary', icon: 'fingerprint', attrs: { 'data-ok': true } })}`,
  });
  const ok = el.querySelector('[data-ok]');
  ok.addEventListener('click', () => {
    ok.disabled = true;
    el.querySelector('#apr-pk-status').textContent = 'Waiting for passkey…';
    setTimeout(() => {
      UI.closeLayer();
      APR.pending = APR.pending.filter((x) => x.id !== id);
      APR.decided.unshift({ id: a.id, action: a.action, target: a.target, detail: a.detail, requestedBy: a.requestedBy, status: 'approved', approverId: D.me.id, decidedAt: APR_NOW });
      refreshApprovals();
      UI.toast(`Approved ${a.id}: ${a.action.toLowerCase()} for ${a.target}`);
    }, 1000);
  });
}

function reject(id) {
  const a = APR.pending.find((x) => x.id === id);
  if (!a) return;
  const req = D.findStaff(a.requestedBy);
  const el = UI.modal({
    title: `Reject ${a.id}`,
    body: `<div class="stack" style="--gap:12px">
      <p class="text-2">${aEsc(a.action)} for ${aEsc(a.target)} will not run. ${aEsc(req.name)} is notified with your reason.</p>
      <div class="field"><label for="apr-rj">Reason<span class="req">*</span></label><textarea class="textarea" id="apr-rj" placeholder="e.g. Owner has not confirmed the export yet"></textarea><span class="hint">Saved to the audit log. At least 5 characters.</span></div>
    </div>`,
    foot: `${UI.btn('Cancel', { attrs: { 'data-close': true } })}${UI.btn('Reject request', { variant: 'danger', attrs: { 'data-ok': true, disabled: true } })}`,
  });
  const ta = el.querySelector('#apr-rj');
  const ok = el.querySelector('[data-ok]');
  ta.addEventListener('input', () => { ok.disabled = ta.value.trim().length < 5; });
  ok.addEventListener('click', () => {
    const reason = ta.value.trim();
    UI.closeLayer();
    APR.pending = APR.pending.filter((x) => x.id !== id);
    APR.decided.unshift({ id: a.id, action: a.action, target: a.target, detail: a.detail, requestedBy: a.requestedBy, status: 'rejected', approverId: D.me.id, decidedAt: APR_NOW, reason });
    refreshApprovals();
    UI.toast(`Rejected ${a.id}. ${req.name} is notified.`, { tone: 'danger' });
  });
}

KDNG.page('approvals', {
  title: 'Approvals',
  render(params, query) {
    const tab = query.tab === 'history' ? 'history' : 'pending';
    return `<div class="pg-approvals">
      ${UI.pageHeader({ title: 'Approvals', desc: 'Sensitive changes wait here until a second Super Admin approves them.' })}
      <div class="stack" style="--gap:16px">
        ${UI.callout('info', 'Two-person rule', 'A second Super Admin must approve restores, hard deletes, staff role and MFA changes, and signing key rotations. Requesters can never approve their own request. Unapproved requests expire after 24 h.')}
        ${UI.tabs('apr', [
          { id: 'pending', label: 'Pending', icon: 'user-check', count: APR.pending.length },
          { id: 'history', label: 'History', icon: 'history', count: APR.decided.length },
        ], tab)}
        ${UI.tabPanel('apr', 'pending', tab, pendingPanel())}
        ${UI.tabPanel('apr', 'history', tab, historyPanel())}
      </div>
    </div>`;
  },
  mount(root) {
    const wrap = root.querySelector('.pg-approvals');
    if (!wrap) return;
    UI.bindTabs(wrap, (t) => history.replaceState(null, '', '#/approvals?tab=' + t));
    wrap.addEventListener('click', (e) => {
      const ap = e.target.closest('[data-approve]');
      if (ap && !ap.disabled) return approve(ap.dataset.approve);
      const rj = e.target.closest('[data-reject]');
      if (rj) return reject(rj.dataset.reject);
      const seg = e.target.closest('[data-decision]');
      if (seg) {
        APR_FILTER.decision = seg.dataset.decision;
        wrap.querySelectorAll('[data-decision]').forEach((b) => b.setAttribute('aria-pressed', String(b === seg)));
        paintHistory();
      }
    });
    wrap.querySelector('#apr-hq').addEventListener('input', (e) => { APR_FILTER.q = e.target.value; paintHistory(); });
  },
});
})();
