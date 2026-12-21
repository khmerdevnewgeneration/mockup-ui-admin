(function () {
  const D = KDNG.data;
/* Admins & Roles (id: admins).
   #/admins?tab=staff|roles|sessions · #/admins/invite opens the invite drawer · #/admins/<staffId> is the profile. */
KDNG.css('admins', `
.pg-admins .perm-group th { background: var(--surface-sunken); color: var(--text-2); text-transform: none; letter-spacing: 0; font-size: var(--fs-sm); font-weight: 600; }
.pg-admins .perm-key { font-family: var(--font-mono); font-size: 12px; color: var(--text); }
.pg-admins .perm-desc { font-size: var(--fs-xs); color: var(--text-3); }
.pg-admins .role-card .card__body { display: flex; flex-direction: column; gap: 8px; }
.pg-admins .role-card .card__foot { justify-content: space-between; }
.pg-admins .profile-strip { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.pg-admins .perm-list li { padding: 6px 12px; }
`);

const ADMIN_ROLE_ORDER = ['super_admin', 'ops', 'support', 'billing', 'developer', 'auditor'];
/* [permission key, what it allows, grants per role in ADMIN_ROLE_ORDER (1 = granted)] */
const ADMIN_PERMS = [
  { area: 'Tenants', rows: [
    ['tenants.read', 'See tenant records, devices and sync status', [1, 1, 1, 1, 0, 1]],
    ['tenants.write', 'Edit tenant details, owners and plans', [1, 0, 0, 0, 0, 0]],
    ['tenants.suspend', 'Suspend and reactivate a tenant', [1, 1, 0, 0, 0, 0]],
    ['tenants.delete', 'Hard-delete a tenant (two-person approval)', [1, 0, 0, 0, 0, 0]],
  ] },
  { area: 'Billing', rows: [
    ['billing.read', 'View subscriptions, invoices and payments', [1, 0, 1, 1, 0, 1]],
    ['billing.write', 'Change plans, record payments, void invoices', [1, 0, 0, 1, 0, 0]],
  ] },
  { area: 'Product', rows: [
    ['features.manage', 'Toggle feature flags and tenant overrides', [1, 1, 0, 0, 1, 0]],
    ['integrations.manage', 'Connect MCP servers and integrations', [1, 1, 0, 0, 1, 0]],
    ['releases.publish', 'Publish POS releases and rollout steps', [1, 1, 0, 0, 0, 0]],
    ['maintenance.manage', 'Schedule maintenance windows', [1, 1, 0, 0, 0, 0]],
  ] },
  { area: 'Operations', rows: [
    ['logs.read', 'Read production logs and live tail', [1, 1, 0, 0, 1, 1]],
    ['database.backup', 'Run and download backups', [1, 1, 0, 0, 0, 0]],
    ['database.restore', 'Request a data restore (two-person approval)', [1, 1, 0, 0, 0, 0]],
  ] },
  { area: 'Governance', rows: [
    ['staff.manage', 'Invite admins, change roles, reset MFA', [1, 0, 0, 0, 0, 0]],
    ['audit.read', 'Read the audit log', [1, 0, 0, 0, 0, 1]],
    ['impersonate', 'Start consented view-as sessions', [1, 0, 1, 0, 0, 0]],
  ] },
];

const SESSION_IDLE_MIN = 30;
const SESSION_ABS_MIN = 480;

const PASSKEYS = {
  st_01: ['MacBook Pro 14 · Touch ID', 'iPhone 15 Pro · Face ID'],
  st_02: ['Surface Laptop 6 · Windows Hello'],
  st_03: ['Ubuntu desktop · YubiKey 5C NFC'],
  st_06: ['Pixel 8 · fingerprint'],
  st_08: ['MacBook Air M3 · Touch ID'],
};

const ACTIVITY = {
  st_02: [['brand', 'Enabled ai.mcp_server for Kampot Pepper Café', 12], ['info', 'Requested a role change for Kimheng Tan (apr_310)', 95], ['success', 'Approved signing key rotation (apr_304)', 5760]],
  st_03: [['info', 'Requested a data restore for BKK Care Pharmacy (apr_311)', 18], ['brand', 'Verified the nightly backup on pg-replica-1', 310], ['success', 'Published POS 1.8.2 to 100% of tenants', 2880]],
  st_05: [['warning', 'Started a support session as Riverside Noodle House', 64], ['info', 'Replied to ticket #1042', 70], ['success', 'Closed ticket #1038', 1210]],
  st_08: [['brand', 'Turned on loyalty.points on staging', 480], ['info', 'Opened logs for pg-replica-1 (read-only)', 500]],
};

const ADMIN = {
  staff: D.staff.map((s) => ({ ...s })),
  sessions: [
    { id: 'ss_01', staffId: 'st_01', device: 'MacBook Pro · Chrome 131', ip: '203.0.113.14', started: 38, active: 0, current: true },
    { id: 'ss_02', staffId: 'st_01', device: 'iPhone 15 Pro · Safari', ip: '203.0.113.91', started: 212, active: 9 },
    { id: 'ss_03', staffId: 'st_02', device: 'Surface Laptop 6 · Edge 131', ip: '203.0.113.52', started: 124, active: 14 },
    { id: 'ss_04', staffId: 'st_03', device: 'Ubuntu 24.04 · Firefox 133', ip: '203.0.113.77', started: 61, active: 3 },
    { id: 'ss_05', staffId: 'st_03', device: 'Pixel 8 · Chrome Android', ip: '203.0.113.79', started: 300, active: 12 },
    { id: 'ss_06', staffId: 'st_05', device: 'Dell Latitude · Chrome 131', ip: '203.0.113.60', started: 19, active: 1 },
    { id: 'ss_07', staffId: 'st_08', device: 'MacBook Air M3 · Safari 18', ip: '203.0.113.88', started: 200, active: 8 },
  ],
  filters: { q: '', role: '', status: '', sort: 'name', dir: 1 },
  sessQ: '',
};
const ADMIN_STAFF_COLS = ['name', 'role', 'mfa', 'status', 'lastSeen', 'menu'];

const findStaff = (id) => ADMIN.staff.find((s) => s.id === id);
const hasPerm = (roleId, key) => {
  const row = ADMIN_PERMS.flatMap((g) => g.rows).find((r) => r[0] === key);
  const i = ADMIN_ROLE_ORDER.indexOf(roleId);
  return !!row && i >= 0 && row[2][i] === 1;
};
const mfaBadge = (s) => (s.mfa === 'passkey' ? UI.badge('Passkey', 'success') : s.mfa === 'totp' ? UI.badge('TOTP', 'info') : UI.badge('None', 'danger'));
const lastSeenText = (s) => (s.lastSeen === null ? 'never' : UI.fmt.ago(s.lastSeen));
const staffCell = (s) => `<div class="cell-primary">${UI.avatar(s.name, 'sm')}<div><div class="cell-primary__title">${UI.esc(s.name)}${s.id === D.me.id ? ' ' + UI.badge('You', 'brand') : ''}</div><div class="cell-primary__sub">${UI.esc(s.email)}</div></div></div>`;
const expiresText = (ss) => {
  const idle = SESSION_IDLE_MIN - ss.active;
  const abs = SESSION_ABS_MIN - ss.started;
  return `${Math.max(0, Math.min(idle, abs))} min ${abs < idle ? 'to 8 h limit' : 'idle'}`;
};
const searchField = (id, placeholder, value) => `<div class="input-group" style="width:260px;max-width:100%">${UI.icon('search')}<input class="input input--sm" type="search" id="${id}" value="${UI.esc(value)}" placeholder="${UI.esc(placeholder)}" aria-label="${UI.esc(placeholder)}"></div>`;

/* A row menu with items that are visible but disabled, each with its reason. UI.menu has no disabled option. */
function openMenu(anchor, items) {
  const m = UI.menu(anchor, items.map((it) => (typeof it === 'object' && it.disabled ? { ...it, onClick: undefined } : it)));
  items.forEach((it, i) => {
    if (!it || typeof it !== 'object' || !it.disabled) return;
    const b = m.querySelector(`[data-i="${i}"]`);
    if (!b) return;
    b.disabled = true;
    b.setAttribute('aria-disabled', 'true');
    b.style.opacity = '.5';
    b.style.cursor = 'not-allowed';
    const note = document.createElement('div');
    note.className = 'small muted';
    note.style.cssText = 'padding:0 10px 6px 34px;margin-top:-4px';
    note.textContent = it.disabled;
    b.after(note);
  });
}

function refresh() {
  const wrap = document.querySelector('.pg-admins');
  if (!wrap) return;
  if (wrap.dataset.view === 'profile') return KDNG.route();
  paintStaff(wrap);
  paintSessions(wrap);
}

/* ---------- actions ---------- */
function openStaffMenu(anchor, s) {
  const supers = ADMIN.staff.filter((x) => x.role === 'super_admin' && x.status === 'active').length;
  let why = '';
  if (s.id === D.me.id) why = "You can't disable your own account";
  else if (s.status === 'disabled') why = 'Already disabled';
  else if (s.role === 'super_admin' && supers <= 2) why = 'Policy keeps at least 2 active Super Admins';
  openMenu(anchor, [
    { header: s.name },
    { label: 'Open profile', icon: 'users', onClick: () => (location.hash = '#/admins/' + s.id) },
    { label: 'Change role', icon: 'user-check', onClick: () => openChangeRole(s) },
    { label: 'Reset MFA', icon: 'fingerprint', onClick: () => openResetMfa(s), disabled: s.mfa === 'none' ? 'Nothing enrolled to reset' : '' },
    { label: 'Resend invite', icon: 'mail', onClick: () => UI.toast(`Invite re-sent to ${s.email}. Link valid 48 h.`), disabled: s.status === 'invited' ? '' : 'Only for invites not yet accepted' },
    'sep',
    { label: 'Disable account', icon: 'ban', danger: true, onClick: () => openDisable(s), disabled: why },
  ]);
}

function openChangeRole(s) {
  const options = D.roles.filter((r) => r.id !== s.role).map((r) => `<option value="${UI.esc(r.id)}">${UI.esc(r.name)}</option>`).join('');
  const el = UI.confirm({
    title: `Change role for ${s.name}`,
    body: `<div class="field"><label for="cr-role">New role<span class="req">*</span></label><select class="select" id="cr-role">${options}</select><span class="hint" id="cr-desc"></span></div>
      <p class="small muted mt-4">Currently ${UI.esc(D.roleName(s.role))}. The change applies only after a second Super Admin approves it.</p>`,
    confirmLabel: 'Change role',
    requireApproval: true,
    reason: true,
    onConfirm: () => {},
  });
  const sel = el.querySelector('#cr-role');
  const desc = el.querySelector('#cr-desc');
  const show = () => { desc.textContent = D.roles.find((r) => r.id === sel.value)?.desc || ''; };
  sel.addEventListener('change', show);
  show();
}

function openResetMfa(s) {
  UI.confirm({
    title: `Reset MFA for ${s.name}?`,
    body: `Removes ${s.mfa === 'passkey' ? 'their registered passkeys' : 'their authenticator app'} and ends all of their sessions. They register MFA again on next sign-in.`,
    confirmLabel: 'Reset MFA',
    danger: true,
    requireApproval: true,
    reason: true,
    onConfirm: () => {},
  });
}

function openDisable(s) {
  const n = ADMIN.sessions.filter((x) => x.staffId === s.id).length;
  UI.confirm({
    title: `Disable ${s.name}?`,
    body: `This ends ${n} active ${n === 1 ? 'session' : 'sessions'} immediately and blocks sign-in. Their audit history stays. A Super Admin can re-enable the account later.`,
    confirmLabel: 'Disable account',
    danger: true,
    onConfirm: () => {
      s.status = 'disabled';
      ADMIN.sessions = ADMIN.sessions.filter((x) => x.staffId !== s.id);
      refresh();
    },
  });
}

function openRevoke(id) {
  const ss = ADMIN.sessions.find((x) => x.id === id);
  if (!ss) return;
  const who = findStaff(ss.staffId);
  UI.confirm({
    title: 'Revoke this session?',
    body: `${UI.esc(who.name)} is signed out of <strong>${UI.esc(ss.device)}</strong> immediately. Their other sessions stay active.`,
    confirmLabel: 'Revoke session',
    danger: true,
    onConfirm: () => {
      ADMIN.sessions = ADMIN.sessions.filter((x) => x.id !== id);
      refresh();
    },
  });
}

function setErr(input, msg) {
  input.setAttribute('aria-invalid', 'true');
  const p = document.createElement('span');
  p.className = 'error-text';
  p.dataset.err = '1';
  p.innerHTML = `${UI.icon('alert', 'icon--sm')}${UI.esc(msg)}`;
  input.closest('.field').append(p);
}
function clearErrors(root) {
  root.querySelectorAll('[data-err]').forEach((n) => n.remove());
  root.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
}

function openInvite() {
  const roleOpts = D.roles.map((r) => `<option value="${UI.esc(r.id)}"${r.id === 'support' ? ' selected' : ''}>${UI.esc(r.name)}</option>`).join('');
  const el = UI.drawer({
    title: 'Invite admin',
    sub: 'Creates a staff account. Nothing is sent until you choose Send invite.',
    body: `<div class="stack" style="--gap:16px">
      ${UI.callout('info', 'Passkey required on first sign-in', 'The invite link is valid for 48 h. The new admin registers a passkey before anything else. An authenticator app is the fallback.')}
      <div class="field"><label for="iv-name">Full name<span class="req">*</span></label><input class="input" id="iv-name" autocomplete="off" placeholder="e.g. Sokha Meas"></div>
      <div class="field"><label for="iv-email">Work email<span class="req">*</span></label><input class="input input--mono" id="iv-email" type="email" autocomplete="off" placeholder="name@kdng.dev"><span class="hint">Must be a kdng.dev address.</span></div>
      <div class="field"><label for="iv-role">Role<span class="req">*</span></label><select class="select" id="iv-role">${roleOpts}</select><span class="hint" id="iv-role-desc"></span></div>
      <div class="field"><span class="label">Access expiry</span>
        <label class="checkbox"><input type="checkbox" id="iv-temp"> Temporary access (contractor)</label>
        <div class="field" id="iv-exp-wrap" hidden><label for="iv-exp">Access ends on</label><input class="input" type="date" id="iv-exp" min="2026-12-22"><span class="hint">The account is disabled automatically at 23:59 ICT on this date.</span></div>
      </div>
    </div>`,
    foot: `${UI.btn('Cancel', { attrs: { 'data-close': true } })}${UI.btn('Send invite', { variant: 'primary', icon: 'send', attrs: { id: 'iv-send' } })}`,
  });
  const roleSel = el.querySelector('#iv-role');
  const roleDesc = el.querySelector('#iv-role-desc');
  const showDesc = () => { roleDesc.textContent = D.roles.find((r) => r.id === roleSel.value)?.desc || ''; };
  roleSel.addEventListener('change', showDesc);
  showDesc();
  el.querySelector('#iv-temp').addEventListener('change', (e) => { el.querySelector('#iv-exp-wrap').hidden = !e.target.checked; });
  el.querySelector('#iv-send').addEventListener('click', () => {
    clearErrors(el);
    const name = el.querySelector('#iv-name');
    const email = el.querySelector('#iv-email');
    const mail = email.value.trim().toLowerCase();
    let bad = null;
    if (!name.value.trim()) bad = [name, 'Enter the full name'];
    else if (!/^[^\s@]+@kdng\.dev$/.test(mail)) bad = [email, 'Use a kdng.dev work address'];
    else if (ADMIN.staff.some((s) => s.email === mail)) bad = [email, 'This address already has an admin account'];
    if (bad) { setErr(bad[0], bad[1]); bad[0].focus(); return; }
    ADMIN.staff.push({ id: 'st_' + String(ADMIN.staff.length + 1).padStart(2, '0'), name: name.value.trim(), email: mail, role: roleSel.value, mfa: 'none', status: 'invited', lastSeen: null });
    UI.closeLayer();
    UI.toast(`Invite sent to ${mail}. Link valid 48 h.`);
    refresh();
  });
}

function openNewRole() {
  const base = D.roles.map((r) => `<option value="${UI.esc(r.id)}">${UI.esc(r.name)}</option>`).join('');
  const perms = ADMIN_PERMS.map((g) => `<div class="stack" style="--gap:6px;margin-bottom:14px"><div class="small strong">${UI.esc(g.area)}</div>${g.rows.map((r) => `<label class="checkbox"><input type="checkbox" data-perm="${r[0]}"><span class="mono small">${r[0]}</span><span class="small muted">${UI.esc(r[1])}</span></label>`).join('')}</div>`).join('');
  const el = UI.drawer({
    title: 'Create custom role',
    sub: 'Custom roles are assigned like any other role. Permissions take effect on save.',
    body: `<div class="stack" style="--gap:16px">
      <div class="field"><label for="nr-name">Role name<span class="req">*</span></label><input class="input" id="nr-name" autocomplete="off" placeholder="e.g. Shift Lead"></div>
      <div class="field"><label for="nr-desc">Description</label><textarea class="textarea" id="nr-desc" placeholder="What this role is for, in one sentence"></textarea></div>
      <div class="field"><label for="nr-base">Start from</label><select class="select" id="nr-base"><option value="">Nothing selected</option>${base}</select><span class="hint">Copies a role's permissions. Edit the list below before saving.</span></div>
      <div><div class="label" style="margin-bottom:10px">Permissions</div>${perms}</div>
    </div>`,
    foot: `${UI.btn('Cancel', { attrs: { 'data-close': true } })}${UI.btn('Create role', { variant: 'primary', icon: 'plus', attrs: { id: 'nr-save' } })}`,
  });
  const baseSel = el.querySelector('#nr-base');
  baseSel.addEventListener('change', () => el.querySelectorAll('[data-perm]').forEach((c) => (c.checked = hasPerm(baseSel.value, c.dataset.perm))));
  el.querySelector('#nr-save').addEventListener('click', () => {
    clearErrors(el);
    const name = el.querySelector('#nr-name');
    if (!name.value.trim()) { setErr(name, 'Give the role a name'); name.focus(); return; }
    const n = el.querySelectorAll('[data-perm]:checked').length;
    UI.closeLayer();
    UI.toast(`Custom role "${name.value.trim()}" created with ${n} permission${n === 1 ? '' : 's'}`);
  });
}

/* ---------- staff table ---------- */
function staffRows() {
  const F = ADMIN.filters;
  const needle = F.q.trim().toLowerCase();
  const val = (s) => (F.sort === 'name' ? s.name : F.sort === 'role' ? D.roleName(s.role) : (s.lastSeen ?? Infinity));
  return ADMIN.staff
    .filter((s) => !needle || `${s.name} ${s.email}`.toLowerCase().includes(needle))
    .filter((s) => !F.role || s.role === F.role)
    .filter((s) => !F.status || s.status === F.status)
    .sort((a, b) => { const x = val(a); const y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * F.dir; });
}

function staffTable(rows) {
  const cols = [
    { key: 'name', label: 'Name', sortable: true, render: staffCell },
    { key: 'role', label: 'Role', sortable: true, render: (s) => UI.esc(D.roleName(s.role)) },
    { key: 'mfa', label: 'MFA', render: mfaBadge },
    { key: 'status', label: 'Status', render: (s) => UI.status(s.status) },
    { key: 'lastSeen', label: 'Last seen', sortable: true, render: (s) => (s.lastSeen === null ? '<span class="muted">Never</span>' : UI.fmt.ago(s.lastSeen)) },
    { key: 'menu', label: '', cls: 'col-actions', render: (s) => UI.btn(`Actions for ${s.name}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-act': 'menu', 'data-id': s.id } }) },
  ];
  return UI.table(cols, rows, {
    id: 'staff-tbl',
    rowAttrs: (s) => ({ 'data-href': '#/admins/' + s.id }),
    emptyHtml: UI.empty({ icon: 'users', title: 'No staff match these filters', body: 'Clear the search or change the role or status filter.' }),
  });
}

function paintStaff(wrap) {
  const box = wrap.querySelector('#staff-table');
  if (!box) return;
  const rows = staffRows();
  box.innerHTML = staffTable(rows);
  const F = ADMIN.filters;
  box.querySelectorAll('th.sortable').forEach((th) => {
    const key = ADMIN_STAFF_COLS[th.cellIndex];
    th.setAttribute('aria-sort', key === F.sort ? (F.dir === 1 ? 'ascending' : 'descending') : 'none');
    if (key === F.sort && F.dir === -1) th.querySelector('svg').style.transform = 'rotate(180deg)';
  });
  UI.bindTable(box, 'staff-tbl');
  const c = wrap.querySelector('#staff-count');
  if (c) c.textContent = `${rows.length} of ${ADMIN.staff.length} staff`;
}

function sortStaff(key) {
  const F = ADMIN.filters;
  if (F.sort === key) F.dir *= -1;
  else { F.sort = key; F.dir = 1; }
  paintStaff(document.querySelector('.pg-admins'));
}

/* ---------- sessions ---------- */
function sessionTable(list, { showStaff = true, id = 'sess-tbl' } = {}) {
  const cols = [
    ...(showStaff ? [{ key: 'staff', label: 'Staff', render: (ss) => staffCell(findStaff(ss.staffId)) }] : []),
    { key: 'device', label: 'Device', render: (ss) => UI.esc(ss.device) },
    { key: 'ip', label: 'IP address', render: (ss) => `<span class="mono small">${UI.esc(ss.ip)}</span>` },
    { key: 'loc', label: 'Location', render: () => 'Phnom Penh' },
    { key: 'started', label: 'Started', render: (ss) => UI.fmt.ago(ss.started) },
    { key: 'expires', label: 'Expires', render: expiresText },
    { key: 'act', label: '', render: (ss) => (ss.current ? '<span class="small muted">This device</span>'
      : UI.btn('Revoke', { variant: 'danger-ghost', size: 'sm', attrs: { 'data-act': 'revoke', 'data-id': ss.id, 'aria-label': `Revoke session on ${ss.device} for ${findStaff(ss.staffId).name}` } })) },
  ];
  return UI.table(cols, list, {
    id,
    compact: true,
    emptyHtml: UI.empty({ icon: 'monitor', title: 'No active sessions', body: 'Nobody is signed in to the console right now.' }),
  });
}

function paintSessions(wrap) {
  const box = wrap.querySelector('#sess-table');
  if (!box) return;
  const q = ADMIN.sessQ.trim().toLowerCase();
  const list = ADMIN.sessions.filter((ss) => !q || `${findStaff(ss.staffId).name} ${ss.device}`.toLowerCase().includes(q));
  box.innerHTML = sessionTable(list);
  const c = wrap.querySelector('#sess-count');
  if (c) c.textContent = `${ADMIN.sessions.length} active · ${new Set(ADMIN.sessions.map((x) => x.staffId)).size} staff`;
}

/* ---------- list view ---------- */
function staffPanel() {
  const F = ADMIN.filters;
  const roles = `<option value="">All roles</option>${D.roles.map((r) => `<option value="${UI.esc(r.id)}"${F.role === r.id ? ' selected' : ''}>${UI.esc(r.name)}</option>`).join('')}`;
  const statuses = [['', 'All statuses'], ['active', 'Active'], ['invited', 'Invited'], ['disabled', 'Disabled']]
    .map(([v, l]) => `<option value="${v}"${F.status === v ? ' selected' : ''}>${l}</option>`).join('');
  return UI.card({
    flush: true,
    body: `<div class="toolbar">${searchField('staff-q', 'Search name or email', F.q)}
      <select class="select select--sm" id="staff-role" aria-label="Filter by role" style="width:auto">${roles}</select>
      <select class="select select--sm" id="staff-status" aria-label="Filter by status" style="width:auto">${statuses}</select>
      <span class="grow"></span><span class="small muted" id="staff-count"></span></div>
      <div id="staff-table"></div>`,
  });
}

function rolesPanel() {
  const cards = D.roles.map((r) => {
    const n = ADMIN.staff.filter((s) => s.role === r.id).length;
    return `<section class="card role-card"><div class="card__body"><div class="row row--between"><h2>${UI.esc(r.name)}</h2>${r.system ? UI.badge('Built in', 'outline') : UI.badge('Custom', 'violet')}</div><p class="small text-2">${UI.esc(r.desc)}</p></div>
      <div class="card__foot"><span class="row" style="--gap:6px">${UI.icon('users', 'icon--sm')}${n} ${n === 1 ? 'member' : 'members'}</span>${r.id === 'super_admin' ? '<span class="small muted">Locked to all permissions</span>' : ''}</div></section>`;
  }).join('');
  const head = ADMIN_ROLE_ORDER.map((id) => {
    const r = D.roles.find((x) => x.id === id);
    return `<th scope="col">${UI.esc(r.name)}${id === 'super_admin' ? ` ${UI.icon('lock', 'icon--sm')}<span class="sr-only"> (locked)</span>` : ''}</th>`;
  }).join('');
  const cell = (on, id) => (on
    ? `<td><span class="text-success">${UI.icon('check')}<span class="sr-only">Granted${id === 'super_admin' ? ', locked' : ''}</span></span></td>`
    : '<td><span class="muted" aria-hidden="true">–</span><span class="sr-only">Not granted</span></td>');
  const body = ADMIN_PERMS.map((g) => `<tbody><tr class="perm-group"><th scope="rowgroup" colspan="${ADMIN_ROLE_ORDER.length + 1}">${UI.esc(g.area)}</th></tr>${g.rows.map((r) => `<tr><td><div class="perm-key">${r[0]}</div><div class="perm-desc">${UI.esc(r[1])}</div></td>${r[2].map((on, i) => cell(on === 1, ADMIN_ROLE_ORDER[i])).join('')}</tr>`).join('')}</tbody>`).join('');
  const matrix = UI.card({
    title: 'Permission matrix',
    sub: 'Rows are permissions, columns are roles. Super Admin is locked to all permissions.',
    actions: UI.btn('Create custom role', { variant: 'secondary', size: 'sm', icon: 'plus', attrs: { id: 'new-role' } }),
    flush: true,
    body: `<div class="table-wrap"><table class="table matrix"><caption class="sr-only">Permissions by role</caption><thead><tr><th scope="col">Permission</th>${head}</tr></thead>${body}</table></div>`,
  });
  return `<div class="stack" style="--gap:16px"><div class="grid grid-3">${cards}</div>${matrix}</div>`;
}

function sessionsPanel() {
  return UI.card({
    flush: true,
    foot: '<span>Idle timeout 30 min · absolute limit 8 h for every staff session</span>',
    body: `<div class="toolbar">${searchField('sess-q', 'Search staff or device', ADMIN.sessQ)}<span class="grow"></span><span class="small muted" id="sess-count"></span></div><div id="sess-table"></div>`,
  });
}

function listView(query) {
  const tab = ['staff', 'roles', 'sessions'].includes(query.tab) ? query.tab : 'staff';
  const noMfa = ADMIN.staff.filter((s) => s.mfa === 'none');
  const supers = ADMIN.staff.filter((s) => s.role === 'super_admin' && s.status === 'active').length;
  const warn = noMfa.length
    ? UI.callout('warning', `${noMfa.length} staff without MFA (invited) · Policy requires at least 2 Super Admins`, `${noMfa.map((s) => UI.esc(s.name)).join(', ')} must register a passkey on first sign-in. Active Super Admins: ${supers}.`)
    : UI.callout('success', 'All staff have MFA · Policy requires at least 2 Super Admins', `Active Super Admins: ${supers}.`);
  return `<div class="pg-admins" data-view="list">
    ${UI.pageHeader({
      title: 'Admins & Roles',
      desc: 'Staff accounts, roles and active sessions. Every change is written to the audit log.',
      actions: `<a class="btn btn--primary" id="invite-link" href="#/admins/invite">${UI.icon('user-plus')}Invite admin</a>`,
    })}
    <div class="stack" style="--gap:16px">
      ${warn}
      ${UI.tabs('adm', [
        { id: 'staff', label: 'Staff', icon: 'users', count: ADMIN.staff.length },
        { id: 'roles', label: 'Roles & permissions', icon: 'shield', count: D.roles.length },
        { id: 'sessions', label: 'Sessions', icon: 'monitor', count: ADMIN.sessions.length },
      ], tab)}
      ${UI.tabPanel('adm', 'staff', tab, staffPanel())}
      ${UI.tabPanel('adm', 'roles', tab, rolesPanel())}
      ${UI.tabPanel('adm', 'sessions', tab, sessionsPanel())}
    </div>
  </div>`;
}

/* ---------- profile view ---------- */
function profileView(id) {
  const s = findStaff(id);
  if (!s) {
    return `<div class="pg-admins" data-view="profile">${UI.pageHeader({ title: 'Staff member not found', crumbs: [{ label: 'Admins & Roles', href: '#/admins' }, { label: 'Unknown' }] })}
      ${UI.card({ body: UI.empty({ icon: 'users', title: 'No staff account with this ID', body: 'It may have been removed. Go back to the staff list.', action: '<a class="btn btn--secondary" href="#/admins">Back to Admins & Roles</a>' }) })}</div>`;
  }
  const header = UI.pageHeader({
    title: s.name,
    crumbs: [{ label: 'Admins & Roles', href: '#/admins' }, { label: s.name }],
    actions: [
      UI.btn('Change role', { icon: 'user-check', attrs: { 'data-act': 'role', 'data-id': s.id } }),
      UI.btn('Reset MFA', { icon: 'fingerprint', attrs: { 'data-act': 'mfa', 'data-id': s.id, disabled: s.mfa === 'none' } }),
      UI.btn(`More actions for ${s.name}`, { variant: 'ghost', icon: 'more', iconOnly: true, attrs: { 'data-act': 'menu', 'data-id': s.id } }),
    ].join(''),
  });
  const strip = UI.card({
    body: `<div class="profile-strip">${UI.avatar(s.name, 'lg')}
      <div class="grow"><div class="small muted">${UI.esc(s.email)}</div></div>
      <div class="row" style="--gap:8px;flex-wrap:wrap">${UI.badge(D.roleName(s.role), 'brand')}${mfaBadge(s)}${UI.status(s.status)}${s.id === D.me.id ? UI.badge('You', 'outline') : ''}<span class="small muted">Last seen ${lastSeenText(s)}</span></div></div>`,
  });
  const groups = ADMIN_PERMS.map((g) => {
    const granted = g.rows.filter((r) => hasPerm(s.role, r[0]));
    if (!granted.length) return '';
    return `<div><div class="label" style="margin-bottom:6px">${UI.esc(g.area)}</div><ul class="list perm-list" style="border:1px solid var(--border);border-radius:var(--r)">${granted.map((r) => `<li>${UI.icon('check', 'icon--sm text-success')}<span class="perm-key">${r[0]}</span><span class="perm-desc grow">${UI.esc(r[1])}</span></li>`).join('')}</ul></div>`;
  }).join('');
  const permCard = UI.card({ title: 'Effective permissions', sub: `Granted by the ${UI.esc(D.roleName(s.role))} role. Changing the role changes this list.`, body: `<div class="stack" style="--gap:14px">${groups}</div>` });
  const sessCard = UI.card({
    title: 'Active sessions',
    sub: 'Revoking signs that device out immediately',
    flush: true,
    body: sessionTable(ADMIN.sessions.filter((x) => x.staffId === s.id), { showStaff: false, id: 'prof-sess-tbl' }),
  });
  const acts = ACTIVITY[s.id] || (s.lastSeen === null ? [] : [['info', `Signed in with ${s.mfa === 'passkey' ? 'a passkey' : s.mfa === 'totp' ? 'an authenticator code' : 'the console'}`, s.lastSeen]]);
  const timeline = UI.card({
    title: 'Recent actions',
    sub: 'From the audit log, newest first',
    actions: `<a class="btn btn--ghost btn--sm" href="#/audit">Audit log${UI.icon('arrow-right', 'icon--sm')}</a>`,
    body: acts.length
      ? `<ol class="timeline">${acts.map(([t, txt, m]) => `<li><span class="tl-dot tl-dot--${t}"></span><div class="tl-title">${UI.esc(txt)}</div><div class="tl-meta">${UI.fmt.ago(m)}</div></li>`).join('')}</ol>`
      : UI.empty({ icon: 'history', title: 'No actions yet', body: 'Nothing in the audit log for this account.' }),
  });
  const details = UI.card({
    title: 'Account',
    body: `<dl class="dl"><dt>Staff ID</dt><dd class="mono small">${UI.esc(s.id)}</dd><dt>Role</dt><dd>${UI.esc(D.roleName(s.role))}</dd><dt>MFA</dt><dd>${mfaBadge(s)}</dd><dt>Status</dt><dd>${UI.status(s.status)}</dd><dt>Last seen</dt><dd>${lastSeenText(s)}</dd></dl>`,
  });
  const pks = PASSKEYS[s.id] || [];
  const passkeys = UI.card({
    title: 'Registered passkeys',
    sub: pks.length ? 'Preferred sign-in method' : 'No passkey registered',
    flush: pks.length > 0,
    body: pks.length
      ? `<ul class="list list--compact">${pks.map((n) => `<li>${UI.icon('fingerprint')}<span class="grow">${UI.esc(n)}</span>${UI.badge('Passkey', 'success')}</li>`).join('')}</ul>`
      : `<p class="small text-2">${s.mfa === 'totp' ? 'Signs in with an authenticator app (TOTP fallback).' : 'Must register a passkey on first sign-in. TOTP is the fallback.'}</p>`,
  });
  return `<div class="pg-admins" data-view="profile">
    ${header}
    <div class="stack" style="--gap:16px">
      ${strip}
      <div class="grid grid-main-side">
        <div class="stack" style="--gap:16px">${permCard}${sessCard}${timeline}</div>
        <div class="stack" style="--gap:16px">${details}${passkeys}</div>
      </div>
    </div>
  </div>`;
}

/* ---------- events ---------- */
function onAdminClick(e) {
  const act = e.target.closest('[data-act]');
  if (act) {
    const id = act.dataset.id;
    if (act.dataset.act === 'revoke') return openRevoke(id);
    const s = findStaff(id);
    if (!s) return;
    if (act.dataset.act === 'menu') return openStaffMenu(act, s);
    if (act.dataset.act === 'role') return openChangeRole(s);
    if (act.dataset.act === 'mfa') return openResetMfa(s);
    return;
  }
  const th = e.target.closest('#staff-table th.sortable');
  if (th) return sortStaff(ADMIN_STAFF_COLS[th.cellIndex]);
  if (e.target.closest('#new-role')) return openNewRole();
  if (e.target.closest('#invite-link') && location.hash === '#/admins/invite') {
    e.preventDefault();
    openInvite();
  }
}

function mountAdmins(root, params) {
  const wrap = root.querySelector('.pg-admins');
  if (!wrap) return;
  wrap.addEventListener('click', onAdminClick);
  if (wrap.dataset.view === 'list') {
    UI.bindTabs(wrap, (tab) => history.replaceState(null, '', '#/admins?tab=' + tab));
    wrap.querySelector('#staff-q').addEventListener('input', (e) => { ADMIN.filters.q = e.target.value; paintStaff(wrap); });
    wrap.querySelector('#staff-role').addEventListener('change', (e) => { ADMIN.filters.role = e.target.value; paintStaff(wrap); });
    wrap.querySelector('#staff-status').addEventListener('change', (e) => { ADMIN.filters.status = e.target.value; paintStaff(wrap); });
    wrap.querySelector('#sess-q').addEventListener('input', (e) => { ADMIN.sessQ = e.target.value; paintSessions(wrap); });
    paintStaff(wrap);
    paintSessions(wrap);
  }
  if (params[0] === 'invite') openInvite();
}

KDNG.page('admins', {
  title: 'Admins & Roles',
  render(params, query) {
    const sub = params[0];
    if (sub && sub !== 'invite') return profileView(sub);
    return listView(query);
  },
  mount(root, params) { mountAdmins(root, params); },
});
})();
