/* Tenants: list, detail (with the Features switchboard), and the provisioning wizard. */
(function () {
  const { esc, icon, fmt } = UI;
  const D = KDNG.data;
  const TODAY = new Date('2026-12-21T09:00:00+07:00');
  const isoAgo = (days) => new Date(TODAY.getTime() - days * 864e5).toISOString();
  const planOf = (id) => D.plans.find((p) => p.id === id) || D.plans[0];

  KDNG.css('tenants', `
    .pg-tenants .tn-tabs { padding: 0; }
    .pg-tenants .tn-tabs .tabs { border-bottom: 0; }
    .pg-tenants .col-actions { width: 44px; text-align: right; }
    .pg-tenants .tn-mini { width: 76px; margin-top: 4px; }
    .pg-tenants .km { font-size: var(--fs-xs); color: var(--text-3); }
    .pg-tenants .head-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
    .pg-tenants .copy-id { cursor: pointer; border: 1px solid var(--border); background: var(--surface-2); }
    .pg-tenants .copy-id:hover { background: var(--surface-hover); }
    .pg-tenants .usage-row { display: grid; grid-template-columns: 80px 1fr 190px; gap: 12px; align-items: center; padding: 8px 0; }
    .pg-tenants .usage-row .progress { height: 8px; }
    .pg-tenants .fr { display: grid; grid-template-columns: minmax(0, 1fr) 80px 220px 150px; gap: 16px; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--border); }
    .pg-tenants .fr:last-child { border-bottom: 0; }
    .pg-tenants .fr--head { padding: 8px 16px; background: var(--surface-2); font-size: var(--fs-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--text-3); }
    .pg-tenants .fr.is-changed { background: var(--brand-soft); box-shadow: inset 3px 0 0 var(--brand); }
    .pg-tenants .fr.is-locked { background: var(--surface-2); }
    .pg-tenants .fgroup { padding: 8px 16px; font-size: var(--fs-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--text-2); background: var(--surface-sunken); border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; }
    .pg-tenants .fr .segmented button:disabled { opacity: .45; cursor: not-allowed; }
    .pg-tenants .fr .segmented button { padding: 0 10px; }
    .pg-tenants .fr-name { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .pg-tenants .fbar { position: sticky; bottom: 12px; z-index: 5; display: flex; align-items: center; gap: 12px; padding: 10px 14px; margin-top: 12px; background: var(--surface); border: 1px solid var(--brand); border-radius: var(--r-lg); box-shadow: var(--shadow-lg); }
    .pg-tenants .plancard { text-align: left; font: inherit; color: inherit; cursor: pointer; background: var(--surface); border: 1px solid var(--border-strong); border-radius: var(--r-lg); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
    .pg-tenants .plancard:hover { background: var(--surface-hover); }
    .pg-tenants .plancard[aria-checked="true"] { border-color: var(--brand); box-shadow: 0 0 0 2px var(--brand-soft), inset 0 0 0 1px var(--brand); background: var(--brand-soft); }
    .pg-tenants .plancard__price { font-size: var(--fs-2xl); font-weight: 700; letter-spacing: -.01em; }
    .pg-tenants .plancard ul { margin: 0; padding: 0; list-style: none; font-size: var(--fs-sm); color: var(--text-2); display: grid; gap: 4px; }
    .pg-tenants .wz { max-width: 1040px; }
    .pg-tenants .wz-foot { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
    .pg-tenants .chk { display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--border); }
    .pg-tenants .chk:last-child { border-bottom: 0; }
    .pg-tenants .chk--wait { color: var(--text-3); }
    .pg-tenants .chk .icon { flex-shrink: 0; }
    .pg-tenants .linkbox { display: flex; gap: 8px; }
    .pg-tenants .linkbox .input { flex: 1; }
    .pg-tenants .consent { display: flex; gap: 10px; align-items: flex-start; padding: 12px; border: 1px solid var(--border); border-radius: var(--r); background: var(--surface-2); }
    @media (max-width: 1100px) { .pg-tenants .fr { grid-template-columns: minmax(0, 1fr) 70px 200px; } .pg-tenants .fr > :nth-child(4) { grid-column: 1 / -1; } }
  `);

  /* ---------------- deterministic mock helpers ---------------- */
  const hash = (s) => Math.abs([...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7));
  const rng = (seed) => {
    let a = hash(seed) + 1;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const REGION_CODE = { 'Phnom Penh': 'PP', 'Siem Reap': 'SR', Battambang: 'BB', Kampot: 'KT', Kep: 'KP', 'Kampong Cham': 'KC', 'Preah Sihanouk': 'SH', Kandal: 'KD' };
  const PROVINCES = ['Phnom Penh', 'Siem Reap', 'Battambang', 'Kampot', 'Kep', 'Kampong Cham', 'Preah Sihanouk', 'Kandal', 'Takeo', 'Kampong Speu', 'Kampong Chhnang', 'Kampong Thom', 'Pursat', 'Banteay Meanchey', 'Svay Rieng', 'Prey Veng', 'Koh Kong', 'Kratie', 'Mondulkiri', 'Ratanakiri', 'Stung Treng', 'Preah Vihear', 'Oddar Meanchey', 'Pailin', 'Tboung Khmum'];
  const BRANCHES = ['Main store', 'Riverside', 'Central Market', 'Boulevard', 'Night Market', 'Airport Road'];
  const STREETS = ['St 63, Boeung Keng Kang 1', 'Preah Norodom Blvd, Phsar Thmey 3', 'St 271, Toul Tom Poung 2', 'Mao Tse Toung Blvd, Tuek Thla', 'St 110, Phsar Kandal 1', 'National Road 4, Chbar Ampov'];
  const DEVICE_MODELS = ['Sunmi T2', 'Sunmi V2 Pro', 'iPad 10th gen', 'Imin Falcon 1', 'Lenovo Tab M10'];
  const NAMES = ['Sokha Chan', 'Sreymom Heng', 'Vibol Nget', 'Channary Pich', 'Rithy Sao', 'Maly Touch', 'Sokunthea Mao', 'Dara Phal', 'Pisey Lay', 'Chenda Koy', 'Vichea Sem', 'Kunthea Oun', 'Bunna Khem', 'Sreyleak Chhoun', 'Rotha Ek', 'Sophea Men'];
  const phone = (r) => `+855 ${pick(r, ['12', '17', '85', '92', '96', '77', '78', '89'])} ${100 + Math.floor(r() * 899)} ${100 + Math.floor(r() * 899)}`;

  const cache = {};
  function derive(t) {
    if (cache[t.slug] && cache[t.slug].shops.length === t.shops && cache[t.slug].devices.length === t.devices) return cache[t.slug];
    const r = rng(t.slug); const code = REGION_CODE[t.region] || t.region.slice(0, 2).toUpperCase();
    const dead = ['suspended', 'cancelled'].includes(t.status);
    const shops = Array.from({ length: t.shops }, (_, i) => {
      const devs = Math.max(1, Math.round(t.devices / t.shops));
      return { code: `${code}${String(i + 1).padStart(2, '0')}`, name: i === 0 ? 'Flagship · ' + BRANCHES[0] : BRANCHES[(i + hash(t.slug) % 3 + 1) % BRANCHES.length], address: `#${12 + Math.floor(r() * 300)}, ${STREETS[(i + Math.abs(hash(t.slug))) % STREETS.length]}, ${t.region}`, devices: i === t.shops - 1 ? Math.max(0, t.devices - devs * (t.shops - 1)) : devs, cashiers: Math.max(1, Math.round(t.users / t.shops) - 1), status: dead ? 'suspended' : t.status === 'trial' ? 'trial' : 'active' };
    });
    const devices = Array.from({ length: t.devices }, (_, i) => {
      const shop = shops[i % shops.length]; const old = r() < 0.18;
      const major = t.version.split('.'); const prev = `${major[0]}.${major[1]}.${Math.max(0, +major[2] - 1)}`;
      const offline = dead || r() < 0.08;
      return { id: `dv_${(hash(t.slug + i) >>> 0).toString(36).slice(0, 6)}`, name: `${i % 4 === 3 ? 'Tablet' : 'Counter'} ${Math.floor(i / 2) + 1} · ${DEVICE_MODELS[(i + hash(t.slug)) % DEVICE_MODELS.length].replace(/^-/, '')}`, shop: shop.code, version: old ? prev : t.version, seen: dead ? t.syncMins + Math.floor(r() * 90) : offline ? 120 + Math.floor(r() * 600) : Math.max(0.3, t.syncMins + r() * 6), queue: dead ? Math.floor(r() * 40) : offline ? 5 + Math.floor(r() * 60) : Math.floor(r() * 3), lic: t.status === 'suspended' ? 'suspended' : t.status === 'cancelled' ? 'revoked' : 'active' };
    });
    const roles = ['Manager', 'Stock Manager', 'Cashier'];
    const users = Array.from({ length: Math.min(t.users, 12) }, (_, i) => ({ id: 'u' + i, name: i === 0 ? t.owner : NAMES[(i * 3 + Math.abs(hash(t.slug))) % NAMES.length], role: i === 0 ? 'Owner' : i <= t.shops ? 'Manager' : i === t.shops + 1 ? 'Stock Manager' : 'Cashier', shop: shops[i % shops.length].code, phone: phone(r), login: dead ? t.syncMins + 100 + Math.floor(r() * 300) : Math.floor(r() * (i === 0 ? 300 : 4000)), locked: i > 1 && r() < 0.12 }));
    void roles;
    const price = planOf(t.plan).priceMonthly;
    const inv = [0, 1, 2, 3].map((n) => ({ no: `INV-2026-${String(1180 - n * 31 - Math.floor(r() * 9)).padStart(4, '0')}`, date: new Date(Date.UTC(2026, 11 - n, 1)).toISOString(), amount: price || planOf(t.plan).priceMonthly, status: 'paid', method: pick(r, ['ABA PayWay', 'KHQR · Bakong', 'ACLEDA transfer']) }));
    if (t.status === 'past_due') inv[0].status = 'overdue';
    if (t.status === 'suspended') { inv[0].status = 'overdue'; inv[1].status = 'overdue'; }
    const out = { shops, devices, users, inv: t.status === 'trial' ? [] : t.status === 'cancelled' ? inv.slice(1) : inv, phone: phone(r), email: `${t.owner.toLowerCase().replace(/^dr\.\s*/, '').split(' ')[0]}@${t.slug.split('-')[0]}.com.kh` };
    cache[t.slug] = out; return out;
  }
  const trialDays = (t) => (t.trialEnds == null ? null : t.trialEnds);
  const createdIso = (t) => isoAgo(t.ageDays);

  /* ---------------- feature logic (shared by detail + wizard) ---------------- */
  function effective(f, planId, ov) {
    if (f.locked) return { on: true, src: 'Locked on' };
    if (f.status === 'planned') return { on: false, src: 'Not released' };
    if (ov[f.key] === true) return { on: true, src: 'Override: on' };
    if (ov[f.key] === false) return { on: false, src: 'Override: off' };
    return { on: !!f.plans[planId], src: 'Plan default' };
  }
  const ovState = (ov, key) => (ov[key] === true ? 'on' : ov[key] === false ? 'off' : 'inherit');
  const statusBadge = (f) => UI.badge(f.status === 'ga' ? 'GA' : f.status === 'beta' ? 'Beta' : 'Planned', f.status === 'ga' ? 'success' : f.status === 'beta' ? 'violet' : 'outline');
  function featureRows(planId, ov, base) {
    const cats = [...new Set(D.features.map((f) => f.category))];
    const head = `<div class="fr fr--head" role="row"><div>Feature</div><div>Plan</div><div>Override</div><div>Effective</div></div>`;
    return head + cats.map((c) => {
      const fs = D.features.filter((f) => f.category === c);
      return `<div class="fgroup"><span>${esc(c)}</span><span>${fs.length}</span></div>` + fs.map((f) => {
        const locked = f.locked, planned = f.status === 'planned'; const dis = locked || planned;
        const st = ovState(ov, f.key); const eff = effective(f, planId, ov); const planOn = f.locked || !!f.plans[planId];
        const changed = base && ovState(base, f.key) !== st;
        const seg = dis
          ? `<span class="row small muted" style="--gap:6px">${icon('lock', 'icon--sm')}${locked ? 'Core feature, always on' : 'Planned, cannot be enabled'}</span>`
          : `<div class="segmented" role="group" aria-label="Override for ${esc(f.name)}">${['inherit', 'on', 'off'].map((v) => `<button type="button" data-fkey="${esc(f.key)}" data-fv="${v}" aria-pressed="${st === v}">${v === 'inherit' ? 'Inherit' : v === 'on' ? 'On' : 'Off'}</button>`).join('')}</div>`;
        return `<div class="fr ${changed ? 'is-changed' : ''} ${dis ? 'is-locked' : ''}" role="row">
          <div><div class="fr-name"><span class="strong">${esc(f.name)}</span>${statusBadge(f)}<span class="tag">${esc(f.key)}</span></div><div class="small muted" style="margin-top:2px">${esc(f.desc)}${f.status === 'beta' ? ` Rollout ${f.rollout}%.` : ''}</div></div>
          <div>${UI.badge(planOn ? 'On' : 'Off', planOn ? 'success' : 'outline')}</div>
          <div>${seg}</div>
          <div class="row" style="--gap:8px">${UI.badge(eff.on ? 'On' : 'Off', eff.on ? 'success' : 'outline', { dot: eff.on })}<span class="xs muted">${changed ? '<strong>Unsaved</strong> · ' : ''}${esc(eff.src)}</span></div>
        </div>`;
      }).join('');
    }).join('');
  }

  /* ---------------- shared actions ---------------- */
  function copy(text, label = 'Copied') {
    const done = () => UI.toast(`${label}: ${text.length > 40 ? text.slice(0, 40) + '…' : text}`);
    if (navigator.clipboard && window.isSecureContext !== false) navigator.clipboard.writeText(text).then(done, done); else done();
  }
  function viewAs(t, after) {
    const el = UI.modal({
      title: `View ${t.name} as tenant`, tone: 'warning', icon: 'eye', wide: false,
      body: `<div class="stack" style="--gap:14px">
        ${UI.callout('info', 'Read-only support session', 'You see what the owner sees. You cannot change data or take payments. The session is written to both the KDNG audit log and the tenant’s own activity log.')}
        ${UI.field({ label: 'Linked support ticket', id: 'vi-ticket', placeholder: 'e.g. #1042', mono: true, hint: 'Required unless the owner has consented.' })}
        <label style="display:flex;gap:10px;align-items:flex-start;padding:12px;border:1px solid var(--border);border-radius:var(--r);background:var(--surface-2)"><input type="checkbox" id="vi-consent" style="width:16px;height:16px;margin-top:2px;accent-color:var(--brand)"><span><span class="strong">Owner consent given</span><span class="small muted" style="display:block">${esc(t.owner)} agreed by phone or Telegram. Record it in the ticket.</span></span></label>
        <div class="field"><span class="label" id="vi-dur-l">Session length</span><div class="segmented" role="group" aria-labelledby="vi-dur-l" id="vi-dur">${[15, 30, 60].map((m) => `<button type="button" data-min="${m}" aria-pressed="${m === 15}">${m} min</button>`).join('')}</div></div>
      </div>`,
      foot: `${UI.btn('Cancel', { attrs: { 'data-close': true } })}${UI.btn('Start session', { variant: 'primary', icon: 'eye', attrs: { 'data-start': true, disabled: true } })}`,
    });
    let mins = 15; const go = el.querySelector('[data-start]'); const tk = el.querySelector('#vi-ticket'); const cs = el.querySelector('#vi-consent');
    const check = () => { go.disabled = !(tk.value.trim().length >= 3 || cs.checked); };
    tk.addEventListener('input', check); cs.addEventListener('change', check);
    el.querySelector('#vi-dur').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; mins = +b.dataset.min; el.querySelectorAll('#vi-dur button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    go.addEventListener('click', () => { UI.closeLayer(); KDNG.startImpersonation(t, mins); UI.toast(`Support session started: ${mins} min, read-only`); after && after(); });
  }
  function changePlan(ts, after) {
    const multi = ts.length > 1; const cur = multi ? '' : ts[0].plan;
    const opts = D.plans.map((p) => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.name)} · ${fmt.money(p.priceMonthly)}/mo · ${p.shops} shops, ${p.devices} devices</option>`).join('');
    const el = UI.confirm({
      title: multi ? `Change plan for ${ts.length} tenants` : `Change plan for ${ts[0].name}`, confirmLabel: 'Change plan', reason: true,
      body: `<div class="stack" style="--gap:10px"><div class="field"><label for="cp-plan">New plan</label><select class="select" id="cp-plan">${opts}</select></div><div class="small muted" id="cp-note">Takes effect immediately. Billing is prorated on the next invoice. Feature overrides are kept.</div></div>`,
      onConfirm: () => { const v = el.querySelector('#cp-plan').value; ts.forEach((t) => { t.plan = v; if (t.status === 'active') t.mrr = planOf(v).priceMonthly; }); after && after(); },
    });
    const sel = el.querySelector('#cp-plan'), note = el.querySelector('#cp-note');
    sel.addEventListener('change', () => {
      if (multi) return; const t = ts[0], np = planOf(sel.value); const over = [['shops', t.shops], ['devices', t.devices], ['users', t.users]].filter(([k, v]) => v > np[k]);
      note.textContent = over.length ? `Over the new limits: ${over.map(([k, v]) => `${v} ${k} (limit ${np[k]})`).join(', ')}. Existing data stays; adding more is blocked.` : 'Takes effect immediately. Billing is prorated on the next invoice. Feature overrides are kept.';
    });
  }
  function suspend(ts, after) {
    const shops = ts.reduce((a, t) => a + t.shops, 0), devs = ts.reduce((a, t) => a + t.devices, 0);
    UI.confirm({
      title: ts.length > 1 ? `Suspend ${ts.length} tenants` : `Suspend ${ts[0].name}`, danger: true, confirmLabel: 'Suspend tenant', reason: true,
      body: `Affects <strong>${shops} shop${shops === 1 ? '' : 's'}</strong> and <strong>${devs} device${devs === 1 ? '' : 's'}</strong>. POS devices switch to read-only at their next licence refresh (≤5 min). Owners can still view reports and export their data. Selling stops.`,
      onConfirm: (why) => { ts.forEach((t) => { t._prev = t.status; t.status = 'suspended'; t.suspendedReason = why; }); after && after(); },
    });
  }
  function reactivate(t, after) {
    const prev = t.status; t.status = t._prev && t._prev !== 'suspended' ? t._prev : 'active'; after && after();
    UI.toast(`${t.name} reactivated`, { undo: () => { t.status = prev; after && after(); } });
  }
  function exportData(t) {
    UI.confirm({ title: `Export all data for ${t.name}`, confirmLabel: 'Start export', body: 'Builds a ZIP of sales, products, customers, stock and users as CSV plus a JSON manifest. A signed download link (valid 7 days) is emailed to the owner and logged.', onConfirm: () => {} });
  }
  function deleteTenant(t, after) {
    UI.confirm({
      title: `Delete tenant ${t.name}`, danger: true, requireApproval: true, reason: true, typeToConfirm: t.slug, confirmLabel: 'Delete tenant',
      body: `Permanently deletes <strong>${t.shops} shop${t.shops === 1 ? '' : 's'}</strong>, ${t.devices} device licences and ${fmt.bytes(t.storageMB * 1048576)} of data after a 30-day grace period. A full export must be delivered to the owner first.`,
      onConfirm: after,
    });
  }
  function announce(ts) {
    const el = UI.modal({
      title: `Send announcement to ${ts.length} tenant${ts.length === 1 ? '' : 's'}`,
      body: `<div class="stack" style="--gap:12px">${UI.field({ label: 'Title', id: 'an-title', value: 'POS 1.8.2 is available', required: true })}${UI.field({ label: 'Message', id: 'an-msg', textarea: true, value: 'A new POS version is ready. It will install tonight after closing time. No action needed.', hint: 'Shown in the POS notification centre and emailed to owners. Khmer translation is added automatically.' })}</div>`,
      foot: `${UI.btn('Cancel', { attrs: { 'data-close': true } })}${UI.btn('Send announcement', { variant: 'primary', icon: 'send', attrs: { 'data-send': true } })}`,
    });
    el.querySelector('[data-send]').addEventListener('click', () => { UI.closeLayer(); UI.toast(`Announcement sent to ${ts.length} tenant${ts.length === 1 ? '' : 's'}`); });
  }
  function csvOf(ts) {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['id', 'slug', 'name', 'name_km', 'owner', 'plan', 'status', 'shops', 'devices', 'region', 'mrr_usd', 'pos_version', 'created']];
    ts.forEach((t) => rows.push([t.id, t.slug, t.name, t.nameKm, t.owner, t.plan, t.status, t.shops, t.devices, t.region, (t.mrr / 100).toFixed(2), t.version, createdIso(t).slice(0, 10)]));
    return rows.map((r) => r.map(q).join(',')).join('\n');
  }
  function downloadCsv(ts) {
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csvOf(ts)], { type: 'text/csv' })); a.download = 'kdng-tenants.csv'; document.body.append(a); a.click(); a.remove();
    } catch (e) { /* download blocked: the toast still confirms the export */ }
    UI.toast(`Exported ${ts.length} tenant${ts.length === 1 ? '' : 's'} to CSV`);
  }
  const rowMenu = (anchor, t, redraw) => UI.menu(anchor, [
    { label: 'View', icon: 'eye', onClick: () => { location.hash = '#/tenants/' + t.slug; } },
    { label: 'View as tenant', icon: 'user-check', onClick: () => viewAs(t) },
    { label: 'Change plan', icon: 'layers', onClick: () => changePlan([t], redraw) },
    t.status === 'suspended' ? { label: 'Reactivate', icon: 'play', onClick: () => reactivate(t, redraw) } : { label: 'Suspend', icon: 'pause', onClick: () => suspend([t], redraw) },
    { label: 'Export data', icon: 'download', onClick: () => exportData(t) },
    'sep',
    { label: 'Delete tenant', icon: 'trash', danger: true, onClick: () => deleteTenant(t, redraw) },
  ]);

  /* =====================================================================
     LIST
     ===================================================================== */
  function renderList() {
    const ts = D.tenants; const next = ts.filter((t) => t.status === 'trial').sort((a, b) => a.trialEnds - b.trialEnds)[0];
    const endingSoon = ts.filter((t) => t.status === 'trial' && t.trialEnds <= 7).length;
    const kpis = `<div class="grid grid-5">
      ${UI.kpi({ label: 'Total tenants', icon: 'store', value: fmt.num(ts.length), foot: `${ts.reduce((a, t) => a + t.shops, 0)} shops · ${ts.reduce((a, t) => a + t.devices, 0)} devices` })}
      ${UI.kpi({ label: 'Active', icon: 'check-circle', value: fmt.num(ts.filter((t) => t.status === 'active').length), foot: `MRR ${fmt.money(ts.reduce((a, t) => a + t.mrr, 0))}` })}
      ${UI.kpi({ label: 'Trials ending ≤ 7 days', icon: 'clock', value: String(endingSoon), foot: next ? `Next: ${next.name} in ${next.trialEnds} d` : 'No trials running' })}
      ${UI.kpi({ label: 'Past due', icon: 'card', value: String(ts.filter((t) => t.status === 'past_due').length), foot: 'Grace period ends at 7 days' })}
      ${UI.kpi({ label: 'Suspended', icon: 'ban', value: String(ts.filter((t) => t.status === 'suspended').length), foot: 'Read-only, export available' })}
    </div>`;
    return `<div class="pg-tenants">${UI.pageHeader({
      title: 'Tenants', desc: 'Every shop business on the KDNG POS platform. Open one to control its plan, features, devices and billing.',
      actions: `${UI.btn('Export CSV', { icon: 'download', attrs: { id: 'tn-export' } })}<a class="btn btn--primary" href="#/tenants/new">${icon('plus')}Create tenant</a>`,
    })}<div class="stack" style="--gap:16px">${kpis}
      <section class="card"><div class="tn-tabs" id="tn-tabs"></div>
        <div class="toolbar">${UI.searchInput('Search tenants…', 'tn-q')}<span id="tn-chips" class="row row--wrap" style="--gap:8px"></span><span class="grow"></span><span class="small muted" id="tn-count"></span></div>
        <div id="tn-table"></div>
      </section></div></div>`;
  }
  function mountList(root) {
    const st = { tab: 'all', q: '', plan: '', region: '', ver: '' };
    const TABS = [['all', 'All'], ['active', 'Active'], ['trial', 'Trial'], ['past_due', 'Past due'], ['suspended', 'Suspended'], ['cancelled', 'Cancelled']];
    const tabsHost = root.querySelector('#tn-tabs'), chips = root.querySelector('#tn-chips'), host = root.querySelector('#tn-table'), count = root.querySelector('#tn-count');
    let sel = null;
    const matches = (t) => (st.tab === 'all' || t.status === st.tab) && (!st.plan || t.plan === st.plan) && (!st.region || t.region === st.region) && (!st.ver || t.version === st.ver)
      && (!st.q || [t.name, t.nameKm, t.slug, t.owner].some((s) => s.toLowerCase().includes(st.q)));
    const cols = [
      { key: 'name', label: 'Tenant', sortable: true, render: (t) => `<div class="cell-primary">${UI.avatar(t.name, '', true)}<div style="min-width:0"><div class="cell-primary__title">${esc(t.name)}</div><div class="cell-primary__sub"><span lang="km">${esc(t.nameKm)}</span> · <span class="mono">${esc(t.slug)}</span></div></div></div>` },
      { key: 'plan', label: 'Plan', render: (t) => UI.badge(D.planName(t.plan), t.plan === 'premium' ? 'violet' : t.plan === 'business' ? 'info' : 'outline') },
      { key: 'status', label: 'Status', render: (t) => UI.status(t.status) + (t.status === 'trial' ? `<div class="xs muted">${t.trialEnds} d left</div>` : '') },
      { key: 'shops', label: 'Shops', num: true, render: (t) => `${t.shops}<span class="muted"> / ${planOf(t.plan).shops}</span>` },
      { key: 'devices', label: 'Devices', render: (t) => { const lim = planOf(t.plan).devices; return `<div class="small"><strong>${t.devices}</strong><span class="muted"> / ${lim}</span></div><div class="tn-mini">${UI.progress((t.devices / lim) * 100)}</div>`; } },
      { key: 'mrr', label: 'MRR', num: true, render: (t) => (t.mrr ? fmt.money(t.mrr) : '<span class="muted">$0.00</span>') },
      { key: 'sync', label: 'Last sync', render: (t) => (t.neverSynced ? '<span class="muted small">Never</span>' : `<span class="small" style="${t.syncMins > 1440 ? 'color:var(--danger)' : t.syncMins > 60 ? 'color:var(--warning)' : ''}">${fmt.ago(t.syncMins)}</span>`) },
      { key: 'version', label: 'POS', render: (t) => `<span class="tag">${esc(t.version)}</span>` },
      { key: 'created', label: 'Created', render: (t) => `<span class="small nowrap">${fmt.date(createdIso(t))}</span>` },
      { key: 'act', label: '', cls: 'col-actions', render: (t) => UI.btn(`Actions for ${t.name}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-act': t.slug } }) },
    ];
    const bulk = `${UI.btn('Change plan', { size: 'sm', icon: 'layers', attrs: { 'data-bulk': 'plan' } })}${UI.btn('Send announcement', { size: 'sm', icon: 'megaphone', attrs: { 'data-bulk': 'announce' } })}${UI.btn('Export', { size: 'sm', icon: 'download', attrs: { 'data-bulk': 'export' } })}${UI.btn('Suspend', { size: 'sm', variant: 'danger-ghost', icon: 'pause', attrs: { 'data-bulk': 'suspend' } })}`;
    function drawTabs() {
      tabsHost.innerHTML = UI.tabs('tn', TABS.map(([id, label]) => ({ id, label, count: id === 'all' ? D.tenants.length : D.tenants.filter((t) => t.status === id).length })), st.tab);
      UI.bindTabs(tabsHost, (id) => { st.tab = id; draw(); });
    }
    function drawChips() {
      const defs = [['plan', 'Plan', D.plans.map((p) => [p.id, p.name])], ['region', 'Region', [...new Set(D.tenants.map((t) => t.region))].sort().map((r) => [r, r])], ['ver', 'POS version', [...new Set(D.tenants.map((t) => t.version))].sort().reverse().map((v) => [v, v])]];
      chips.innerHTML = defs.map(([k, label, opts]) => UI.filterChip(label, st[k] ? (opts.find((o) => o[0] === st[k]) || [])[1] : '', !!st[k]).replace('<button', `<button data-chip="${k}"`)).join('');
      chips.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
        const [k, , opts] = defs.find((d) => d[0] === b.dataset.chip);
        if (st[k]) { st[k] = ''; drawChips(); draw(); return; }
        UI.menu(b, opts.map(([v, l]) => ({ label: l, onClick: () => { st[k] = v; drawChips(); draw(); } })));
      }));
    }
    function draw() {
      const rows = D.tenants.filter(matches).sort((a, b) => a.name.localeCompare(b.name)); count.textContent = `${rows.length} of ${D.tenants.length} tenants · sorted by name A–Z`;
      const emptyHtml = UI.empty({ icon: 'search', title: 'No tenants match', body: st.q ? `Nothing matches “${st.q}” with the current filters.` : 'No tenants in this view.', action: UI.btn('Clear filters', { attrs: { 'data-clear-all': true } }) });
      host.innerHTML = UI.table(cols, rows, { id: 'tn-tbl', selectable: true, emptyHtml, rowAttrs: (t) => ({ 'data-href': '#/tenants/' + t.slug }), footer: UI.pagination(rows.length ? 1 : 0, rows.length, rows.length) });
      sel = UI.bindTable(host, 'tn-tbl', bulk);
      host.querySelector('[data-clear-all]')?.addEventListener('click', () => { Object.assign(st, { tab: 'all', q: '', plan: '', region: '', ver: '' }); root.querySelector('#tn-q').value = ''; drawTabs(); drawChips(); draw(); });
    }
    const redrawAll = () => { drawTabs(); draw(); };
    host.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (a) { e.stopPropagation(); rowMenu(a, D.findTenant(a.dataset.act), redrawAll); return; }
      const b = e.target.closest('[data-bulk]'); if (!b || !sel) return;
      const picked = sel.selected().map((id) => D.findTenant(id)).filter(Boolean);
      const k = b.dataset.bulk;
      if (k === 'plan') changePlan(picked, redrawAll); else if (k === 'announce') announce(picked); else if (k === 'export') downloadCsv(picked); else suspend(picked.filter((t) => t.status !== 'suspended'), redrawAll);
    });
    root.querySelector('#tn-q').addEventListener('input', (e) => { st.q = e.target.value.trim().toLowerCase(); draw(); });
    root.querySelector('#tn-export').addEventListener('click', () => downloadCsv(D.tenants.filter(matches)));
    drawTabs(); drawChips(); draw();
  }

  /* =====================================================================
     DETAIL
     ===================================================================== */
  const TAB_IDS = ['overview', 'shops', 'features', 'users', 'devices', 'billing', 'integrations', 'activity', 'danger'];
  function renderDetail(t, query) {
    const plan = planOf(t.plan); const d = derive(t);
    const active = TAB_IDS.includes(query.tab) ? query.tab : 'overview';
    const ovCount = Object.keys(t.overrides || {}).length;
    let callout = '';
    if (t.status === 'suspended') callout = UI.callout('danger', `Suspended: ${t.suspendedReason || 'by KDNG staff'}`, `POS devices are read-only and cannot sell. The owner can still view reports and export all data. Reactivate once the balance is settled. ${UI.btn('Reactivate tenant', { size: 'sm', variant: 'secondary', attrs: { 'data-act': 'reactivate', style: 'margin-left:8px' } })}`);
    else if (t.status === 'past_due') callout = UI.callout('warning', `Past due: invoice ${d.inv[0].no} unpaid for ${({ 'bkk-pharmacy': 6, 'phsar-thmey-electronics': 9 })[t.slug] || 3} days`, `Grace period ends at 7 days, then the tenant is auto-suspended. Owner ${esc(t.owner)} was reminded by email and Telegram. <a href="#/billing">Open billing</a>`);
    else if (t.status === 'trial') callout = UI.callout('info', `Free trial: ${t.trialEnds} days left`, `Started ${fmt.date(createdIso(t))} on the ${esc(plan.name)} plan. No card on file. ${UI.btn('Convert to paid', { size: 'sm', attrs: { 'data-act': 'plan', style: 'margin-left:8px' } })}`);
    else if (t.status === 'cancelled') callout = UI.callout('neutral', `Cancelled ${t.cancelledDaysAgo} days ago`, 'Data is retained for 60 days after cancellation, then queued for deletion. The export was delivered to the owner.');
    const header = UI.pageHeader({
      title: t.name, crumbs: [{ label: 'Tenants', href: '#/tenants' }, { label: t.name }],
      desc: `<span class="head-meta"><span lang="km">${esc(t.nameKm)}</span>${UI.status(t.status)}${UI.badge(plan.name + ' plan', t.plan === 'premium' ? 'violet' : t.plan === 'business' ? 'info' : 'outline')}<button type="button" class="tag copy-id" data-copy="${esc(t.id)}" aria-label="Copy tenant id ${esc(t.id)}" data-tip="Copy tenant id">${esc(t.id)} ${icon('copy', 'icon--sm')}</button></span>`,
      actions: `${UI.btn('View as tenant', { icon: 'eye', attrs: { 'data-act': 'viewas' } })}${UI.btn('Change plan', { icon: 'layers', attrs: { 'data-act': 'plan' } })}${UI.btn('More actions', { icon: 'more', iconOnly: true, attrs: { 'data-act': 'more' } })}`,
    });
    const tabs = [
      { id: 'overview', label: 'Overview', icon: 'gauge' }, { id: 'shops', label: 'Shops', icon: 'store', count: t.shops }, { id: 'features', label: 'Features', icon: 'flag', count: ovCount || undefined },
      { id: 'users', label: 'Users', icon: 'users', count: t.users }, { id: 'devices', label: 'Devices', icon: 'monitor', count: t.devices }, { id: 'billing', label: 'Billing', icon: 'card' },
      { id: 'integrations', label: 'Integrations', icon: 'plug' }, { id: 'activity', label: 'Activity', icon: 'history' }, { id: 'danger', label: 'Danger zone', icon: 'alert' },
    ];
    const P = (id, html) => UI.tabPanel('td', id, active, html);
    return `<div class="pg-tenants">${header}<div class="stack" style="--gap:16px">${callout}${UI.tabs('td', tabs, active)}
      ${P('overview', overviewTab(t, d, plan))}${P('shops', shopsTab(t, d))}${P('features', '<div id="fx-host"></div>')}${P('users', '<div id="us-host"></div>')}${P('devices', '<div id="dv-host"></div>')}
      ${P('billing', billingTab(t, d, plan))}${P('integrations', '<div id="ig-host"></div>')}${P('activity', activityTab(t))}${P('danger', dangerTab(t))}
    </div></div>`;
  }

  function overviewTab(t, d, plan) {
    const r = rng(t.slug + 'sales'); const dead = ['suspended', 'cancelled'].includes(t.status);
    const base = 180 * t.shops + t.devices * 25; const quiet = t.status === 'cancelled' ? 0 : t.status === 'suspended' ? Math.ceil(t.syncMins / 1440) : 0;
    const days = Array.from({ length: 30 }, (_, i) => new Date(TODAY.getTime() - (29 - i) * 864e5));
    const vals = days.map((dt, i) => (t.status === 'cancelled' || (t.status === 'suspended' && i >= 30 - quiet) || t.status === 'trial' && i < 30 - t.ageDays ? 0 : Math.round(base * (0.8 + r() * 0.35) * ([0, 6].includes(dt.getDay()) ? 1.25 : 1))));
    const labels = days.map((dt) => dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })); labels[28] = '';
    const total = vals.reduce((a, b) => a + b, 0);
    const prods = Math.round(plan.products * (0.12 + (hash(t.slug) % 40) / 100) * Math.min(1, t.shops / 3 + 0.4));
    const usage = [['Shops', t.shops, plan.shops, fmt.num], ['Devices', t.devices, plan.devices, fmt.num], ['Users', t.users, plan.users, fmt.num], ['Products', prods, plan.products, fmt.num], ['Storage', t.storageMB / 1024, plan.storageGB, (v) => v.toFixed(1) + ' GB']];
    const usageHtml = usage.map(([l, v, lim, f]) => { const pct = (v / lim) * 100; return `<div class="usage-row"><span class="strong">${l}</span>${UI.progress(pct)}<span class="small nowrap text-right" style="text-align:right"><strong>${f(v)}</strong><span class="muted"> / ${f(lim)} · ${Math.round(pct)}%</span></span></div>`; }).join('');
    const vcount = {}; d.devices.forEach((x) => { vcount[x.version] = (vcount[x.version] || 0) + 1; });
    const vcolors = ['var(--chart-1)', 'var(--chart-3)', 'var(--chart-4)'];
    const queue = d.devices.reduce((a, x) => a + x.queue, 0);
    const syncState = t.syncMins > 1440 ? 'failed' : t.syncMins > 60 ? 'degraded' : 'healthy';
    const side = [
      UI.card({ title: 'Owner contact', body: `<dl class="dl" style="grid-template-columns:96px 1fr"><dt>Owner</dt><dd class="strong">${esc(t.owner)}</dd><dt>Phone</dt><dd class="mono">${esc(d.phone)}</dd><dt>Email</dt><dd>${esc(d.email)}</dd><dt>Region</dt><dd>${esc(t.region)}</dd><dt>Created</dt><dd>${fmt.date(createdIso(t))}</dd><dt>Language</dt><dd>Khmer, English receipts</dd></dl>` }),
      UI.card({ title: 'Sync health', actions: UI.status(syncState), body: `<div class="key-value"><span>Last sync</span><span class="strong">${t.neverSynced ? 'Never' : fmt.ago(t.syncMins)}</span></div><div class="key-value"><span>Offline queue</span><span class="strong">${queue} events</span></div><div class="key-value"><span>Devices online</span><span class="strong">${d.devices.filter((x) => x.seen < 30).length} of ${t.devices}</span></div><div class="key-value"><span>Failed syncs (24 h)</span><span class="strong">${dead ? '—' : Math.floor(r() * 3)}</span></div>` }),
      UI.card({ title: 'POS version spread', sub: `Latest release 1.8.2`, body: t.devices ? UI.meter(Object.entries(vcount).sort().reverse().map(([v, n], i) => ({ label: v, value: n, color: vcolors[i % 3] }))) : '<span class="muted small">No devices registered.</span>' }),
    ].join('');
    const sales = UI.card({ title: 'Sales, last 30 days', sub: total ? `${fmt.money(total * 100)} gross · ${fmt.num(Math.round(total / 6.2))} orders across ${t.shops} shop${t.shops === 1 ? '' : 's'}` : 'No sales in this period', body: total ? UI.lineChart([{ name: 'Gross sales', values: vals }], labels, { h: 200, yFmt: (v) => '$' + fmt.num(Math.round(v)), title: 'Gross sales per day, last 30 days' }) : UI.empty({ icon: 'receipt', title: 'No sales recorded', body: t.status === 'trial' ? 'The trial has just started.' : 'This tenant has not synced any sales recently.' }) });
    return `<div class="grid grid-main-side"><div class="stack" style="--gap:16px">${UI.card({ title: 'Usage vs plan limits', sub: `${esc(plan.name)} plan`, body: usageHtml })}${sales}</div><div class="stack" style="--gap:16px">${side}</div></div>`;
  }

  function shopsTab(t, d) {
    const cols = [
      { key: 'code', label: 'Code', render: (s) => `<span class="tag">${esc(s.code)}</span>` },
      { key: 'name', label: 'Shop', render: (s) => `<span class="strong">${esc(s.name)}</span>` },
      { key: 'address', label: 'Address', render: (s) => `<span class="small text-2">${esc(s.address)}</span>` },
      { key: 'devices', label: 'Devices', num: true }, { key: 'cashiers', label: 'Cashiers', num: true },
      { key: 'status', label: 'Status', render: (s) => UI.status(s.status) },
    ];
    return UI.card({ title: 'Branches', sub: `${t.shops} of ${planOf(t.plan).shops} allowed on ${esc(planOf(t.plan).name)}`, flush: true, body: UI.table(cols, d.shops, { id: 'shops-tbl', compact: true }) });
  }

  function billingTab(t, d, plan) {
    const cycle = hash(t.slug) % 4 === 0 ? 'Yearly' : 'Monthly'; const price = cycle === 'Yearly' ? plan.priceYearly : plan.priceMonthly;
    const dl = `<dl class="dl" style="grid-template-columns:140px 1fr"><dt>Plan</dt><dd class="strong">${esc(plan.name)}</dd><dt>Billing cycle</dt><dd>${cycle}</dd><dt>Price</dt><dd>${fmt.money(price)} / ${cycle === 'Yearly' ? 'year' : 'month'}</dd><dt>MRR</dt><dd>${t.mrr ? fmt.money(t.mrr) : '$0.00'}</dd><dt>Status</dt><dd>${UI.status(t.status)}</dd><dt>${t.status === 'trial' ? 'Trial ends' : 'Next renewal'}</dt><dd>${t.status === 'trial' ? `in ${t.trialEnds} days` : ['suspended', 'cancelled'].includes(t.status) ? 'None' : fmt.date(new Date(Date.UTC(2027, 0, 1)).toISOString())}</dd><dt>Payment method</dt><dd>${esc(t.status === 'trial' ? 'None on file' : d.inv[0] ? d.inv[0].method : 'ABA PayWay')}</dd></dl>`;
    const cols = [
      { key: 'no', label: 'Invoice', render: (i) => `<span class="mono">${esc(i.no)}</span>` }, { key: 'date', label: 'Issued', render: (i) => fmt.date(i.date) },
      { key: 'amount', label: 'Amount', num: true, render: (i) => fmt.money(i.amount) }, { key: 'method', label: 'Method', render: (i) => esc(i.method) }, { key: 'status', label: 'Status', render: (i) => UI.status(i.status) },
    ];
    const inv = UI.card({ title: 'Recent invoices', actions: `<a class="btn btn--ghost btn--sm" href="#/billing">Open billing${icon('arrow-right', 'icon--sm')}</a>`, flush: true, body: d.inv.length ? UI.table(cols, d.inv, { id: 'inv-tbl', compact: true }) : UI.empty({ icon: 'receipt', title: 'No invoices yet', body: 'The first invoice is issued when the trial converts.' }) });
    return `<div class="grid grid-side-main">${UI.card({ title: 'Subscription', body: dl })}${inv}</div>`;
  }

  function integrationsTab(t) {
    const plan = t.plan; const mcp = effective(D.features.find((f) => f.key === 'ai.mcp_server'), plan, t.overrides || {}); const api = effective(D.features.find((f) => f.key === 'api.webhooks'), plan, t.overrides || {});
    const r = rng(t.slug + 'int');
    const mcpCard = UI.card({ title: 'MCP server', sub: 'AI assistant access with scoped tools', actions: UI.status(mcp.on ? 'enabled' : 'disabled'),
      body: mcp.on ? `<div class="stack" style="--gap:10px"><div class="key-value"><span>Endpoint</span><span class="mono small">mcp.kdng.dev/t/${esc(t.slug)}</span></div><div class="key-value"><span>Scopes</span><span>reports:read, stock:read, products:read</span></div><div class="key-value"><span>Connected clients</span><span>${1 + Math.floor(r() * 2)} (Claude Desktop)</span></div><div class="key-value"><span>Tool calls (24 h)</span><span>${40 + Math.floor(r() * 300)}</span></div><div class="key-value"><span>Source</span><span>${esc(mcp.src)}</span></div></div>` : `<p class="small muted">Not enabled. ${esc(mcp.src === 'Plan default' ? `The ${planOf(plan).name} plan does not include it.` : mcp.src)} Turn it on under the Features tab.</p>` });
    const apiCard = UI.card({ title: 'API keys and webhooks', sub: 'Public REST API', actions: UI.status(api.on ? 'enabled' : 'disabled'),
      body: api.on ? `<div class="stack" style="--gap:10px"><div class="key-value"><span>Active API keys</span><span class="strong">${2 + Math.floor(r() * 2)}</span></div><div class="key-value"><span>Webhook endpoints</span><span class="strong">${1 + Math.floor(r() * 3)}</span></div><div class="key-value"><span>Deliveries (24 h)</span><span>${200 + Math.floor(r() * 1400)} · ${(98.5 + r() * 1.4).toFixed(1)}% succeeded</span></div><div class="key-value"><span>Rate limit</span><span>600 req / min</span></div></div>` : `<p class="small muted">Not available on the ${esc(planOf(plan).name)} plan. Premium includes the public API and webhooks.</p>` });
    return `<div class="grid grid-2">${mcpCard}${apiCard}</div><div class="row" style="margin-top:12px"><a class="btn btn--secondary btn--sm" href="#/integrations">Manage in Integrations${icon('arrow-right', 'icon--sm')}</a></div>`;
  }

  function activityTab(t) {
    const S = (id) => (D.findStaff(id) || {}).name;
    const items = [
      ['info', `${S('st_05')} viewed this tenant’s Overview`, 6, 'Support'], ['brand', `Plan is <strong>${esc(D.planName(t.plan))}</strong>; ${(t.overrides && Object.keys(t.overrides).length) ? 'overrides: ' + Object.entries(t.overrides).map(([k, v]) => `<code>${esc(k)}</code> ${v ? 'on' : 'off'}`).join(', ') : 'no feature overrides'}`, 3 * 1440, 'System'],
      ['success', `${esc(t.owner)} signed in to the owner dashboard from Phnom Penh`, 95, 'Tenant'], ['info', `Licence refreshed for ${t.devices} device${t.devices === 1 ? '' : 's'}`, 240, 'System'],
      ['warning', `${S('st_03')} force-synced a device after 3 failed uploads`, 2 * 1440 + 60, 'Ops'], ['success', `${S('st_07')} recorded a payment`, 9 * 1440, 'Billing'],
      ['info', `${esc(t.owner)} added a cashier`, 14 * 1440, 'Tenant'], ['brand', `Tenant created and first shop provisioned`, t.ageDays * 1440, 'System'],
    ];
    return UI.card({ title: 'Tenant activity', sub: 'Audit entries scoped to this tenant, newest first', actions: `<a class="btn btn--ghost btn--sm" href="#/audit">Full audit log${icon('arrow-right', 'icon--sm')}</a>`, body: `<ol class="timeline">${items.map(([tone, txt, m, who]) => `<li><span class="tl-dot tl-dot--${tone}"></span><div class="tl-title">${txt}</div><div class="tl-meta">${fmt.ago(m)} · ${esc(who)}</div></li>`).join('')}</ol>` });
  }

  function dangerTab(t) {
    const row = (title, text, btn) => `<div class="danger-row"><div><div class="strong">${esc(title)}</div><div class="small muted" style="max-width:640px">${text}</div></div>${btn}</div>`;
    return UI.card({ cls: 'danger-zone', title: 'Danger zone', sub: 'Every action here is logged. Sensitive ones need a reason and a second approver.', flush: true,
      body: [
        t.status === 'suspended'
          ? row('Reactivate tenant', 'Restores selling on all devices at the next licence refresh (≤5 min).', UI.btn('Reactivate tenant', { attrs: { 'data-act': 'reactivate' } }))
          : row('Suspend tenant', 'Devices become read-only and stop selling. The owner can still view reports and export all of their data. Reversible at any time.', UI.btn('Suspend tenant', { variant: 'danger', icon: 'pause', attrs: { 'data-act': 'suspend' } })),
        row('Transfer ownership', `Make another person the account owner. ${esc(t.owner)} keeps access as a Manager unless removed.`, UI.btn('Transfer ownership', { attrs: { 'data-act': 'transfer' } })),
        row('Export all data', 'ZIP of sales, products, customers, stock and users (CSV + JSON). Emailed to the owner as a signed link valid for 7 days.', UI.btn('Export all data', { icon: 'download', attrs: { 'data-act': 'export' } })),
        row('Delete tenant', 'Removes the tenant after a 30-day grace period. Data is never held hostage: a full export is always delivered to the owner first, even if invoices are unpaid.', UI.btn('Delete tenant', { variant: 'danger', icon: 'trash', attrs: { 'data-act': 'delete' } })),
      ].join('') });
  }

  function mountDetail(root, t) {
    const d = derive(t); const refresh = () => KDNG.route();
    /* header + callout actions (delegated, they live outside the panels) */
    const act = (a, anchor) => {
      if (a === 'viewas') viewAs(t); else if (a === 'plan') changePlan([t], refresh); else if (a === 'suspend') suspend([t], refresh); else if (a === 'reactivate') reactivate(t, refresh);
      else if (a === 'export') exportData(t); else if (a === 'delete') deleteTenant(t, () => { location.hash = '#/tenants'; });
      else if (a === 'transfer') UI.confirm({ title: `Transfer ownership of ${t.name}`, confirmLabel: 'Transfer ownership', requireApproval: true, reason: true, body: `<div class="stack" style="--gap:10px"><p>The new owner receives a one-time activation link. ${esc(t.owner)} is demoted to Manager.</p>${UI.field({ label: 'New owner email', id: 'tr-email', type: 'email', placeholder: 'owner@example.com.kh' })}</div>`, onConfirm: () => {} });
      else if (a === 'more') UI.menu(anchor, [
        { label: 'Copy tenant id', icon: 'copy', onClick: () => copy(t.id, 'Copied') }, { label: 'Send announcement', icon: 'megaphone', onClick: () => announce([t]) }, { label: 'Export data', icon: 'download', onClick: () => exportData(t) }, 'sep',
        { label: 'Open danger zone', icon: 'alert', danger: true, onClick: () => root.querySelector('#tab-td-danger').click() }]);
    };
    root.querySelector('.pg-tenants').addEventListener('click', (e) => {
      const c = e.target.closest('[data-copy]'); if (c) { copy(c.dataset.copy, 'Tenant id copied'); return; }
      const b = e.target.closest('[data-act]'); if (b && root.contains(b)) act(b.dataset.act, b);
    });
    UI.bindTabs(root, (id) => { history.replaceState(null, '', `#/tenants/${t.slug}${id === 'overview' ? '' : '?tab=' + id}`); });

    /* ---- Features ---- */
    const fx = root.querySelector('#fx-host');
    t.overrides = t.overrides || {}; let work = { ...t.overrides }; let lastFocus = null;
    const diff = () => D.features.filter((f) => ovState(work, f.key) !== ovState(t.overrides, f.key));
    const planName = planOf(t.plan).name;
    function drawFx() {
      const ch = diff(); const nOn = D.features.filter((f) => effective(f, t.plan, work).on).length;
      fx.innerHTML = `<div class="stack" style="--gap:12px">
        ${UI.callout('neutral', `Features for ${t.name}: ${nOn} of ${D.features.length} effective`, `Each feature follows the <strong>${esc(planName)}</strong> plan unless overridden. Core features are locked on and planned features cannot be enabled. Overrides win over the plan, in both directions.`)}
        <section class="card"><div class="card__body card__body--flush" role="table" aria-label="Feature switchboard">${featureRows(t.plan, work, t.overrides)}</div></section>
        ${ch.length ? `<div class="fbar" role="region" aria-label="Unsaved changes"><span class="badge badge--brand">${ch.length}</span><span class="strong">${ch.length} unsaved change${ch.length === 1 ? '' : 's'}</span><span class="small muted">Not applied until you save.</span><span class="grow"></span>${UI.btn('Discard', { attrs: { 'data-fx': 'discard' } })}${UI.btn('Save changes', { variant: 'primary', icon: 'check', attrs: { 'data-fx': 'save' } })}</div>` : ''}</div>`;
      if (lastFocus) { fx.querySelector(`[data-fkey="${lastFocus[0]}"][data-fv="${lastFocus[1]}"]`)?.focus(); lastFocus = null; }
    }
    fx.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fv]');
      if (b) { const k = b.dataset.fkey, v = b.dataset.fv; if (v === 'inherit') delete work[k]; else work[k] = v === 'on'; lastFocus = [k, v]; drawFx(); return; }
      const a = e.target.closest('[data-fx]'); if (!a) return;
      if (a.dataset.fx === 'discard') { work = { ...t.overrides }; drawFx(); UI.toast('Changes discarded'); return; }
      const ch = diff(); const lbl = (o, k) => { const s = ovState(o, k); return s === 'inherit' ? 'Inherit' : s === 'on' ? 'On' : 'Off'; };
      const eff = (o, f) => (effective(f, t.plan, o).on ? 'on' : 'off');
      UI.confirm({
        title: `Save ${ch.length} feature change${ch.length === 1 ? '' : 's'} for ${t.name}`, confirmLabel: 'Save changes', reason: true,
        body: `<ul class="list list--compact" style="border:1px solid var(--border);border-radius:var(--r)">${ch.map((f) => `<li><span class="grow"><span class="strong">${esc(f.name)}</span> <span class="tag">${esc(f.key)}</span></span><span class="small">${lbl(t.overrides, f.key)} → <strong>${lbl(work, f.key)}</strong></span>${UI.badge('effective ' + eff(t.overrides, f) + ' → ' + eff(work, f), eff(work, f) === 'on' ? 'success' : 'outline')}</li>`).join('')}</ul>
          <p class="small muted" style="margin-top:10px">Enforced server-side immediately; POS devices receive it in the next licence refresh (≤5 min). Affects ${t.shops} shop${t.shops === 1 ? '' : 's'} and ${t.devices} device${t.devices === 1 ? '' : 's'}.</p>`,
        onConfirm: () => { t.overrides = { ...work }; drawFx(); const cnt = Object.keys(t.overrides).length; const c = root.querySelector('#tab-td-features .count'); if (c) c.textContent = cnt || ''; },
      });
    });
    drawFx();

    /* ---- Users ---- */
    const us = root.querySelector('#us-host');
    function drawUsers() {
      const cols = [
        { key: 'name', label: 'User', render: (u) => `<div class="cell-primary">${UI.avatar(u.name, 'sm')}<div><div class="cell-primary__title">${esc(u.name)}</div><div class="cell-primary__sub mono">${esc(u.phone)}</div></div></div>` },
        { key: 'role', label: 'Role', render: (u) => UI.badge(u.role, u.role === 'Owner' ? 'brand' : u.role === 'Manager' ? 'info' : 'outline') },
        { key: 'shop', label: 'Shop', render: (u) => `<span class="tag">${esc(u.shop)}</span>` },
        { key: 'login', label: 'Last login', render: (u) => `<span class="small">${fmt.ago(u.login)}</span>` },
        { key: 'pin', label: 'PIN', render: (u) => (u.locked ? `<span class="row" style="--gap:4px">${UI.status('locked')}<span class="xs muted">5 wrong attempts</span></span>` : `<span class="row small muted" style="--gap:4px">${icon('check', 'icon--sm')}OK</span>`) },
        { key: 'act', label: '', cls: 'col-actions', render: (u) => `<span class="row nowrap" style="--gap:4px;justify-content:flex-end">${u.locked ? UI.btn(`Unlock PIN for ${u.name}`, { variant: 'ghost', size: 'sm', icon: 'unlock', iconOnly: true, attrs: { 'data-u': 'unlock', 'data-id': u.id } }) : ''}${UI.btn(`Send password reset link to ${u.name}`, { variant: 'ghost', size: 'sm', icon: 'mail', iconOnly: true, attrs: { 'data-u': 'reset', 'data-id': u.id } })}</span>` },
      ];
      us.innerHTML = UI.card({ title: 'Shop users', sub: `${t.users} of ${planOf(t.plan).users} seats${t.users > d.users.length ? ` · showing first ${d.users.length}` : ''}`, flush: true, body: UI.table(cols, d.users, { id: 'us-tbl', compact: true, footer: t.users > d.users.length ? `<div class="card__foot small muted">${t.users - d.users.length} more users not shown. Search is available in the tenant’s own console.</div>` : '' }) });
    }
    us.addEventListener('click', (e) => {
      const b = e.target.closest('[data-u]'); if (!b) return; const u = d.users.find((x) => x.id === b.dataset.id);
      if (b.dataset.u === 'unlock') { u.locked = false; drawUsers(); UI.toast(`PIN unlocked for ${u.name}`); } else UI.toast(`Password reset link sent to ${u.name}`);
    });
    drawUsers();

    /* ---- Devices ---- */
    const dv = root.querySelector('#dv-host');
    function drawDevices() {
      const cols = [
        { key: 'name', label: 'Device', render: (x) => `<div class="cell-primary__title">${esc(x.name)}</div><div class="xs muted mono">${esc(x.id)}</div>` },
        { key: 'shop', label: 'Shop', render: (x) => `<span class="tag">${esc(x.shop)}</span>` },
        { key: 'version', label: 'App version', render: (x) => `<span class="tag">${esc(x.version)}</span>` },
        { key: 'seen', label: 'Last seen', render: (x) => `<span class="small" style="${x.seen > 1440 ? 'color:var(--danger)' : x.seen > 60 ? 'color:var(--warning)' : ''}">${fmt.ago(x.seen)}</span>` },
        { key: 'queue', label: 'Offline queue', num: true, render: (x) => (x.queue ? `<span class="${x.queue > 20 ? 'strong' : ''}">${x.queue} event${x.queue === 1 ? '' : 's'}</span>` : '<span class="muted">Empty</span>') },
        { key: 'lic', label: 'Licence', render: (x) => UI.status(x.lic) },
        { key: 'act', label: '', cls: 'col-actions', render: (x) => `<span class="row nowrap" style="--gap:4px;justify-content:flex-end">${UI.btn(`Force sync ${x.name}`, { variant: 'ghost', size: 'sm', icon: 'refresh', iconOnly: true, attrs: { 'data-d': 'sync', 'data-id': x.id } })}${UI.btn(`Revoke licence for ${x.name}`, { variant: 'danger-ghost', size: 'sm', icon: 'ban', iconOnly: true, attrs: { 'data-d': 'revoke', 'data-id': x.id } })}</span>` },
      ];
      dv.innerHTML = UI.card({ title: 'Registered devices', sub: `${t.devices} of ${planOf(t.plan).devices} licences used`, flush: true, body: UI.table(cols, d.devices, { id: 'dv-tbl', compact: true, emptyHtml: UI.empty({ icon: 'monitor', title: 'No devices', body: 'This tenant has no registered POS devices.' }) }) });
    }
    dv.addEventListener('click', (e) => {
      const b = e.target.closest('[data-d]'); if (!b) return; const x = d.devices.find((v) => v.id === b.dataset.id);
      if (b.dataset.d === 'sync') { x.queue = 0; x.seen = 0.3; drawDevices(); UI.toast(`Sync requested for ${x.name}`); }
      else UI.confirm({ title: `Revoke licence for ${x.name}`, danger: true, confirmLabel: 'Revoke licence', reason: true, body: `This device (${esc(x.id)}, shop ${esc(x.shop)}) stops selling at its next licence check. ${x.queue ? `<strong>${x.queue} unsynced events</strong> may be lost if the device is not synced first. ` : ''}It can be re-registered with a new pairing code.`, onConfirm: () => { x.lic = 'revoked'; drawDevices(); } });
    });
    drawDevices();

    /* ---- Integrations (re-evaluated so it follows saved overrides) ---- */
    const ig = root.querySelector('#ig-host'); const drawIg = () => { ig.innerHTML = integrationsTab(t); };
    drawIg(); root.querySelector('#tab-td-integrations').addEventListener('click', drawIg);
  }

  /* =====================================================================
     WIZARD
     ===================================================================== */
  const STEPS = ['Business', 'Plan & billing', 'First shop & owner', 'Features', 'Review'];
  const freshWizard = () => ({ step: 0, errs: {}, name: '', nameKm: '', type: 'Retail', region: 'Phnom Penh', tin: '', plan: 'business', cycle: 'monthly', trial: true, shopName: '', shopCode: '', address: '', owner: '', phone: '', email: '', ov: {}, run: null, done: null });
  let W = freshWizard();
  const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'new-tenant';

  function renderWizard() {
    return `<div class="pg-tenants">${UI.pageHeader({ title: 'Create tenant', crumbs: [{ label: 'Tenants', href: '#/tenants' }, { label: 'New tenant' }], desc: 'Provision a shop business, its first shop and owner invite in one transaction.' })}<div class="wz" id="wz"></div></div>`;
  }
  function mountWizard(root) {
    W = freshWizard(); const host = root.querySelector('#wz');
    const val = (id) => (host.querySelector('#' + id) || {}).value || '';
    const collect = () => {
      if (W.step === 0) { W.name = val('w-name').trim(); W.nameKm = val('w-km').trim(); W.type = host.querySelector('[data-type][aria-pressed="true"]')?.dataset.type || W.type; W.region = val('w-region') || W.region; W.tin = val('w-tin').trim(); }
      if (W.step === 1) W.trial = !!host.querySelector('#w-trial')?.checked;
      if (W.step === 2) { W.shopName = val('w-shop').trim(); W.shopCode = val('w-code').trim().toUpperCase(); W.address = val('w-addr').trim(); W.owner = val('w-owner').trim(); W.phone = val('w-phone').trim(); W.email = val('w-email').trim(); }
    };
    const validate = () => {
      const e = {};
      if (W.step === 0) {
        if (!W.name) e.name = 'Enter the business name in English.'; if (!W.nameKm) e.nameKm = 'Enter the business name in Khmer. It prints on receipts.';
        if (W.tin && !/^[KL]\d{3}-?\d{9}$/i.test(W.tin)) e.tin = 'Use the format K001-901234567.';
      }
      if (W.step === 2) {
        if (!W.shopName) e.shopName = 'Enter the first shop’s name.'; if (!/^[A-Z]{2,4}\d{2}$/.test(W.shopCode)) e.shopCode = 'Use 2–4 letters and 2 digits, like PP01.';
        if (!W.address) e.address = 'Enter the street address.'; if (!W.owner) e.owner = 'Enter the owner’s full name.';
        if (!/^\d{8,9}$/.test(W.phone.replace(/\s/g, '').replace(/^0/, ''))) e.phone = 'Enter 8 or 9 digits, without +855.';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(W.email)) e.email = 'Enter a valid email address.';
      }
      W.errs = e; return !Object.keys(e).length;
    };
    const body = () => {
      const E = W.errs; const p = planOf(W.plan);
      if (W.step === 0) return `<div class="form-grid">${UI.field({ label: 'Business name (English)', id: 'w-name', value: W.name, required: true, placeholder: 'e.g. Phsar Leu Mini Mart', error: E.name })}${UI.field({ label: 'Business name (Khmer)', id: 'w-km', value: W.nameKm, required: true, placeholder: 'ឧ. ផ្សារលើ មីនីម៉ាត', error: E.nameKm })}
        <div class="field"><span class="label" id="w-type-l">Business type</span><div class="segmented" role="group" aria-labelledby="w-type-l">${['Retail', 'F&B', 'Pharmacy', 'Other'].map((x) => `<button type="button" data-type="${esc(x)}" aria-pressed="${W.type === x}">${esc(x)}</button>`).join('')}</div><span class="hint">Sets default categories and receipt template.</span></div>
        ${UI.field({ label: 'Region', id: 'w-region', value: W.region, options: PROVINCES, hint: 'Province or capital where the business is based.' })}
        ${UI.field({ label: 'VAT TIN (optional)', id: 'w-tin', value: W.tin, mono: true, placeholder: 'e.g. K001-901234567', hint: 'Printed on tax invoices. Can be added later.', error: E.tin, full: true })}</div>`;
      if (W.step === 1) {
        const save = (q) => q.priceMonthly * 12 - q.priceYearly;
        return `<div class="stack" style="--gap:16px"><div class="row row--between row--wrap"><div class="segmented" role="group" aria-label="Billing cycle"><button type="button" data-cycle="monthly" aria-pressed="${W.cycle === 'monthly'}">Monthly</button><button type="button" data-cycle="yearly" aria-pressed="${W.cycle === 'yearly'}">Yearly</button></div><span class="small muted">Yearly saves ${fmt.money(save(p))} a year on ${esc(p.name)} (about 2 months free).</span></div>
          <div class="grid grid-3" role="radiogroup" aria-label="Plan">${D.plans.map((q) => `<button type="button" class="plancard" role="radio" aria-checked="${W.plan === q.id}" data-plan="${q.id}"><div class="row row--between"><span class="strong">${esc(q.name)}</span>${q.id === 'business' ? UI.badge('Most chosen', 'brand') : ''}</div><div><span class="plancard__price">${fmt.money(W.cycle === 'yearly' ? q.priceYearly : q.priceMonthly)}</span><span class="muted small"> / ${W.cycle === 'yearly' ? 'year' : 'month'}</span></div><ul><li>${q.shops} shop${q.shops > 1 ? 's' : ''} · ${q.devices} devices</li><li>${q.users} users · ${fmt.num(q.products)} products</li><li>${q.storageGB} GB storage</li><li>${esc(q.support)}</li></ul></button>`).join('')}</div>
          <div class="card"><div class="card__body row row--between">${UI.switchEl({ id: 'w-trial', checked: W.trial, label: '14-day free trial' })}<span class="small muted">${W.trial ? 'No card needed. The first invoice is issued after the trial ends.' : 'The first invoice is issued today.'}</span></div></div></div>`;
      }
      if (W.step === 2) return `<div class="form-grid">${UI.field({ label: 'First shop name', id: 'w-shop', value: W.shopName, required: true, placeholder: 'e.g. Phsar Leu · Main branch', error: E.shopName })}${UI.field({ label: 'Shop code', id: 'w-code', value: W.shopCode, required: true, mono: true, placeholder: 'PP01', error: E.shopCode, hint: 'Short and unique within the tenant. Appears on receipts.' })}${UI.field({ label: 'Address', id: 'w-addr', value: W.address, required: true, full: true, placeholder: '#23, St 63, Boeung Keng Kang 1, Phnom Penh', error: E.address })}</div>
        <div class="divider" style="margin:20px 0"></div>
        <div class="form-grid">${UI.field({ label: 'Owner full name', id: 'w-owner', value: W.owner, required: true, placeholder: 'Sovann Keo', error: E.owner })}
        <div class="field"><label for="w-phone">Owner phone<span class="req" aria-hidden="true">*</span></label><div class="input-affix"><span class="affix">+855</span><input class="input input--mono" id="w-phone" value="${esc(W.phone)}" placeholder="12 345 678" inputmode="tel" ${W.errs.phone ? 'aria-invalid="true"' : ''}></div>${E.phone ? `<span class="error-text">${icon('alert', 'icon--sm')}${esc(E.phone)}</span>` : '<span class="hint">Used for Telegram and SMS alerts.</span>'}</div>
        ${UI.field({ label: 'Owner email', id: 'w-email', type: 'email', value: W.email, required: true, full: true, placeholder: 'sovann@example.com.kh', error: E.email })}</div>
        ${UI.callout('info', 'No password is set or shown', 'The owner receives a one-time activation link by email and chooses their own password and PIN. The link expires in 72 hours.')}`;
      if (W.step === 3) return `<div class="stack" style="--gap:12px">${UI.callout('neutral', `Defaults from the ${esc(p.name)} plan`, 'Leave everything on Inherit unless sales agreed something special. Overrides can be changed later from the tenant’s Features tab.')}<div class="card" style="overflow:hidden"><div role="table" aria-label="Feature preview">${featureRows(W.plan, W.ov, null)}</div></div></div>`;
      const q = W.cycle === 'yearly' ? p.priceYearly : p.priceMonthly; const ovN = Object.keys(W.ov).length;
      const kv = (k, v) => `<div class="key-value"><span>${esc(k)}</span><span class="strong" style="text-align:right">${v}</span></div>`;
      return `<div class="stack" style="--gap:16px"><div class="grid grid-3">${UI.card({ title: 'Business', body: kv('Name', esc(W.name)) + kv('Khmer', esc(W.nameKm)) + kv('Type', esc(W.type)) + kv('Region', esc(W.region)) + kv('VAT TIN', W.tin ? `<span class="mono">${esc(W.tin)}</span>` : '<span class="muted">Not set</span>') }
        )}${UI.card({ title: 'Plan & billing', body: kv('Plan', esc(p.name)) + kv('Price', `${fmt.money(q)} / ${W.cycle === 'yearly' ? 'year' : 'month'}`) + kv('Trial', W.trial ? '14 days, no card' : 'None') + kv('Feature overrides', ovN ? ovN : 'None') }
        )}${UI.card({ title: 'First shop & owner', body: kv('Shop', `${esc(W.shopName)} <span class="tag">${esc(W.shopCode)}</span>`) + kv('Owner', esc(W.owner)) + kv('Phone', `<span class="mono">+855 ${esc(W.phone)}</span>`) + kv('Email', esc(W.email)) }
        )}</div>${UI.callout('info', 'Created in one transaction', 'Tenant, subscription, first shop, owner invite, signed licence, seed data (categories, tax, receipt template). If any step fails, nothing is created.')}</div>`;
    };
    function drawRun() {
      const r = W.run; const stepsHtml = r.steps.map((s, i) => `<div class="chk ${i > r.at ? 'chk--wait' : ''}">${i < r.at ? icon('check-circle').replace('class="icon ', 'class="icon text-success ') : i === r.at ? '<span class="dot dot--pulse dot--success"></span>' : icon('clock')}<span class="${i === r.at ? 'strong' : ''}">${esc(s)}</span></div>`).join('');
      host.innerHTML = UI.card({ title: `Provisioning ${W.name}`, sub: 'Running in one database transaction', flush: true, body: stepsHtml });
    }
    function drawDone() {
      const t = W.done; const link = `https://app.kdng.dev/activate/${W.token}`;
      host.innerHTML = `<div class="stack" style="--gap:16px">${UI.callout('success', `${t.name} is live`, `Subscription ${W.trial ? 'trial started (14 days)' : 'active'}, first shop <span class="tag">${esc(W.shopCode)}</span> created, licence signed.`)}
        ${UI.card({ title: 'Owner activation link', sub: `Send this to ${esc(W.owner)}. One-time use, expires in 72 hours. It will not be shown again after you leave this page.`, body: `<div class="linkbox"><input class="input input--mono" readonly value="${esc(link)}" aria-label="Activation link"><button type="button" class="btn btn--secondary" data-copy-link>${icon('copy')}Copy link</button></div><p class="small muted" style="margin-top:8px">An email with the same link was sent to ${esc(W.email)}.</p>`, foot: `<span class="row" style="justify-content:flex-end;gap:8px"><a class="btn btn--ghost" href="#/tenants">All tenants</a><a class="btn btn--primary" href="#/tenants/${esc(t.slug)}">Open tenant${icon('arrow-right')}</a></span>` })}</div>`;
      host.querySelector('[data-copy-link]').addEventListener('click', () => copy(link, 'Activation link copied'));
    }
    function provision() {
      const names = ['Create tenant record', 'Create subscription', `Create first shop ${W.shopCode}`, `Create owner invite for ${W.email}`, 'Sign licence (Ed25519)', 'Seed categories, tax and receipt template'];
      W.run = { steps: names, at: 0 }; W.token = Array.from({ length: 24 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
      drawRun();
      const tick = () => {
        if (!host.isConnected) return;
        W.run.at++;
        if (W.run.at < names.length) { drawRun(); setTimeout(tick, 520); return; }
        let slug = slugify(W.name); while (D.findTenant(slug)) slug += '-2';
        const p = planOf(W.plan);
        W.done = { id: 'tn_01JG' + Math.random().toString(36).slice(2, 5).toUpperCase(), slug, name: W.name, nameKm: W.nameKm, owner: W.owner, plan: W.plan, status: W.trial ? 'trial' : 'active', shops: 1, devices: 0, users: 1, region: W.region, mrr: W.trial ? 0 : (W.cycle === 'yearly' ? Math.round(p.priceYearly / 12) : p.priceMonthly), ageDays: 0, syncMins: 0, storageMB: 0, version: '—', neverSynced: true, overrides: { ...W.ov }, trialEnds: W.trial ? 14 : undefined };
        D.tenants.unshift(W.done); drawDone();
      };
      setTimeout(tick, 520);
    }
    function draw() {
      const last = W.step === STEPS.length - 1;
      host.innerHTML = `<ol class="stepper" aria-label="Provisioning steps">${STEPS.map((s, i) => `<li class="${i < W.step ? 'is-done' : i === W.step ? 'is-current' : ''}" ${i === W.step ? 'aria-current="step"' : ''}>${esc(s)}</li>`).join('')}</ol>
        ${UI.card({ title: STEPS[W.step], sub: `Step ${W.step + 1} of ${STEPS.length}`, body: body(), foot: `<div class="wz-foot"><span>${W.step ? UI.btn('Back', { icon: 'chevron-left', attrs: { 'data-wz': 'back' } }) : `<a class="btn btn--ghost" href="#/tenants">Cancel</a>`}</span>${last ? UI.btn('Provision tenant', { variant: 'primary', icon: 'rocket', attrs: { 'data-wz': 'go' } }) : UI.btn('Next', { variant: 'primary', iconRight: 'chevron-right', attrs: { 'data-wz': 'next' } })}</div>` })}`;
      host.querySelector('input:not([type=checkbox]),select')?.focus?.({ preventScroll: true });
    }
    host.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || W.run) return;
      if (b.dataset.type) { host.querySelectorAll('[data-type]').forEach((x) => x.setAttribute('aria-pressed', x === b)); return; }
      if (b.dataset.plan) { collect(); W.plan = b.dataset.plan; draw(); return; }
      if (b.dataset.cycle) { collect(); W.cycle = b.dataset.cycle; draw(); return; }
      if (b.dataset.fv) { const k = b.dataset.fkey; if (b.dataset.fv === 'inherit') delete W.ov[k]; else W.ov[k] = b.dataset.fv === 'on'; const y = window.scrollY; draw(); window.scrollTo(0, y); host.querySelector(`[data-fkey="${k}"][data-fv="${b.dataset.fv}"]`)?.focus(); return; }
      const w = b.dataset.wz; if (!w) return;
      collect();
      if (w === 'back') { W.errs = {}; W.step--; draw(); return; }
      if (w === 'next') { if (!validate()) { draw(); host.querySelector('[aria-invalid="true"]')?.focus(); return; } W.errs = {}; W.step++; draw(); window.scrollTo(0, 0); return; }
      if (w === 'go') provision();
    });
    host.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input.input')) { e.preventDefault(); host.querySelector('[data-wz="next"],[data-wz="go"]')?.click(); } });
    draw();
  }

  /* ---------------- page ---------------- */
  KDNG.page('tenants', {
    title: 'Tenants',
    render(params, query) {
      const seg = params[0];
      if (!seg) return renderList();
      if (seg === 'new') return renderWizard();
      const t = D.findTenant(seg);
      if (!t) return `<div class="pg-tenants">${UI.pageHeader({ title: 'Tenant not found', crumbs: [{ label: 'Tenants', href: '#/tenants' }, { label: 'Not found' }] })}${UI.card({ body: UI.empty({ icon: 'search', title: `No tenant “${seg}”`, body: 'It may have been deleted or the slug changed.', action: '<a class="btn btn--primary" href="#/tenants">Back to tenants</a>' }) })}</div>`;
      return renderDetail(t, query || {});
    },
    mount(root, params) {
      const seg = params[0];
      if (!seg) return mountList(root);
      if (seg === 'new') return mountWizard(root);
      const t = D.findTenant(seg); if (t) mountDetail(root, t);
    },
  });
})();
