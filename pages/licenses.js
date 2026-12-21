/* Licenses & Devices */
KDNG.css('licenses', `
.pg-licenses .queue-old{color:var(--warning);font-weight:600}
.pg-licenses .key-card{display:grid;grid-template-columns:140px 1fr;gap:8px 16px;font-size:13px}
.pg-licenses .key-card dt{color:var(--text-3)}
.pg-licenses .key-card dd{margin:0;min-width:0;overflow-wrap:anywhere}
.pg-licenses .usage{display:flex;align-items:center;gap:8px;min-width:130px}
.pg-licenses .usage .progress{flex:1}
`);

KDNG.page('licenses', {
  title: 'Licenses & Devices',
  render(params, query) {
    const u = UI, D = KDNG.data, { icon, esc } = u;
    const tab = ['licences', 'devices', 'keys'].includes(query.tab) ? query.tab : 'licences';
    return `<div class="pg-licenses">
      ${u.pageHeader({ title: 'Licenses & Devices', desc: 'Signed entitlement tokens, the devices that hold them, and the keys that sign them.',
        actions: `${u.btn('Export', { icon: 'download' })}` })}
      <div class="stack" style="--gap:16px">
        ${u.callout('info', 'How licences work', 'Each licence is an Ed25519-signed token carrying tenant, plan, feature flags, shop and device limits and an expiry. The POS verifies it locally, so it stays <strong>valid offline for 14 days</strong>. Entitlements are also enforced server-side on every sync, so a stale token cannot unlock features the plan does not include.')}
        <div id="lc-near"></div>
        <section class="card"><div class="card__head" style="padding-bottom:0;border-bottom:0">${u.tabs('lc', [{ id: 'licences', label: 'Licences' }, { id: 'devices', label: 'Devices' }, { id: 'keys', label: 'Signing keys' }], tab)}</div>
          <div class="card__body card__body--flush">
            ${u.tabPanel('lc', 'licences', tab, '<div id="lc-lic"></div>')}
            ${u.tabPanel('lc', 'devices', tab, '<div id="lc-dev"></div>')}
            ${u.tabPanel('lc', 'keys', tab, '<div id="lc-keys" style="padding:16px"></div>')}
          </div></section>
      </div></div>`;
  },
  mount(root, params, query) {
    const u = UI, D = KDNG.data, { icon, esc, fmt } = u;
    const limitOf = (t) => D.plans.find((p) => p.id === t.plan).devices;
    const cell = (t, sub) => `<div class="cell-primary">${u.avatar(t.name, 'sm', true)}<div><div class="cell-primary__title"><a href="#/tenants/${esc(t.slug)}">${esc(t.name)}</a></div><div class="cell-primary__sub">${esc(sub)}</div></div></div>`;
    const kebab = (id, label) => `<button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-menu="${esc(id)}" aria-label="${esc(label)}" data-tip="${esc(label)}">${icon('more')}</button>`;

    /* ---------- licences ---------- */
    const lids = { 'sovann-mart': 'LIC-7F3A-91C2', 'kampot-pepper-cafe': 'LIC-2B9D-04E7', 'bkk-pharmacy': 'LIC-C018-5A63', 'angkor-fresh-bakery': 'LIC-91E4-D7B0', 'mekong-hardware': 'LIC-5D72-AA19', 'sreypov-fashion': 'LIC-0E4C-83F1', 'riverside-noodle': 'LIC-B6A1-27C8', 'chantrea-cosmetics': 'LIC-3F58-E904', 'btb-rice-supply': 'LIC-A4D9-6612', 'ttp-books': 'LIC-68C0-1BDE', 'snv-seafood': 'LIC-E713-4F2A', 'kep-crab-shack': 'LIC-D205-9A70', 'phsar-thmey-electronics': 'LIC-14AB-C35D' };
    const exp = { 'sovann-mart': ['12 Dec 2026', '11 Jan 2027'], 'kampot-pepper-cafe': ['03 Dec 2026', '02 Jan 2027'], 'bkk-pharmacy': ['14 Dec 2026', '28 Dec 2026'], 'angkor-fresh-bakery': ['09 Dec 2026', '08 Jan 2027'], 'mekong-hardware': ['01 Dec 2026', '31 Dec 2026'], 'sreypov-fashion': ['15 Dec 2026', '29 Dec 2026'], 'riverside-noodle': ['21 Nov 2026', '21 Dec 2026'], 'chantrea-cosmetics': ['04 Nov 2026', '04 Nov 2026'], 'btb-rice-supply': ['02 Dec 2026', '01 Jan 2027'], 'ttp-books': ['15 Dec 2026', '14 Jan 2027'], 'snv-seafood': ['27 Nov 2026', '27 Dec 2026'], 'kep-crab-shack': ['18 Dec 2026', '01 Jan 2027'], 'phsar-thmey-electronics': ['12 Dec 2026', '26 Dec 2026'] };
    const lics = D.tenants.filter((t) => lids[t.slug]).map((t) => ({ t, id: lids[t.slug], issued: exp[t.slug][0], expires: exp[t.slug][1], st: t.status === 'suspended' ? 'revoked' : ['bkk-pharmacy', 'sreypov-fashion', 'mekong-hardware', 'phsar-thmey-electronics', 'riverside-noodle', 'snv-seafood', 'kep-crab-shack'].includes(t.slug) ? 'expiring' : 'active' }));
    const stBadge = (s) => s === 'expiring' ? u.badge('Expiring', 'warning', { dot: true }) : u.status(s);

    const near = D.tenants.filter((t) => t.status !== 'cancelled' && limitOf(t) > 0 && t.devices / limitOf(t) >= 0.75);
    root.querySelector('#lc-near').innerHTML = near.length ? u.callout('warning', `${near.length} tenants are near their device limit`,
      near.map((t) => `<a href="#/tenants/${esc(t.slug)}"><strong>${esc(t.name)}</strong></a> ${t.devices}/${limitOf(t)}`).join(' · ') + '. A new device past the limit is refused at activation; offer a plan upgrade before it blocks a counter.') : '';

    function paintLic() {
      root.querySelector('#lc-lic').innerHTML = u.table([
        { key: 't', label: 'Tenant', sortable: true, render: (l) => cell(l.t, D.planName(l.t.plan) + ' · ' + l.t.region) },
        { key: 'id', label: 'Licence ID', render: (l) => `<button type="button" class="btn btn--ghost btn--sm mono" data-view="${esc(l.id)}" aria-label="View token for ${esc(l.id)}">${esc(l.id)}</button>` },
        { key: 'plan', label: 'Plan', render: (l) => esc(D.planName(l.t.plan)) },
        { key: 'dev', label: 'Devices', render: (l) => { const lim = limitOf(l.t), pct = l.t.devices / lim * 100; return `<div class="usage"><span class="small num nowrap">${l.t.devices}/${lim}</span>${u.progress(pct)}</div>`; } },
        { key: 'issued', label: 'Issued', render: (l) => `<span class="small">${esc(l.issued)}</span>` },
        { key: 'exp', label: 'Expires', render: (l) => `<span class="small">${esc(l.expires)}</span>` },
        { key: 'st', label: 'Status', render: (l) => stBadge(l.st) },
        { key: 'm', label: '', cls: 'col-actions', render: (l) => kebab('lic:' + l.id, `Actions for ${l.id}`) },
      ], lics, { id: 'tbl-lic', compact: true, toolbar: `<div class="toolbar">${u.searchInput('Search tenant or licence ID')}${u.filterChip('Status', 'Expiring', false)}<span class="grow"></span><span class="muted small">${lics.length} licences</span></div>` });
    }

    function tokenDrawer(l) {
      const feats = D.features.filter((f) => { const ov = (l.t.overrides || {})[f.key]; return ov !== undefined ? ov : f.plans[l.t.plan]; }).map((f) => f.key);
      const payload = { iss: 'kdng-admin', kid: 'kdng-lic-2026-01', jti: l.id, sub: l.t.id, tenant: l.t.slug, plan: l.t.plan, features: feats, limits: { shops: l.t.shops, devices: limitOf(l.t) }, iat: l.issued, exp: l.expires, offline_grace_days: 14 };
      const header = { alg: 'EdDSA', typ: 'KDNG-LIC', kid: 'kdng-lic-2026-01' };
      const d = u.drawer({ title: `Token ${l.id}`, sub: `${esc(l.t.name)} · decoded, signature verified`, wide: true, body: `<div class="stack" style="--gap:16px">
        ${u.callout('success', 'Signature valid', 'Verified with kdng-lic-2026-01 (Ed25519). The token itself is not shown; only claims are decoded here.')}
        <div><div class="label" style="margin-bottom:6px">Header</div><pre class="codeblock">${esc(JSON.stringify(header, null, 2))}</pre></div>
        <div><div class="label" style="margin-bottom:6px">Payload</div><pre class="codeblock">${esc(JSON.stringify(payload, null, 2))}</pre></div></div>`,
        foot: `${u.btn('Copy payload', { icon: 'copy', attrs: { 'data-copy': true } })}${u.btn('Close', { attrs: { 'data-close': true } })}` });
      d.querySelector('[data-copy]').addEventListener('click', () => u.toast('Payload copied'));
    }
    const reissue = (l) => u.toast(`Licence ${l.id} re-issued. Devices will fetch it on next sync`);
    function revoke(l) {
      u.confirm({ title: `Revoke licence ${l.id}?`, danger: true, confirmLabel: 'Revoke licence', reason: true, typeToConfirm: l.t.slug,
        body: `<p class="small"><strong>Blast radius: ${l.t.devices} devices</strong> across ${l.t.shops} shop(s) of ${esc(l.t.name)} will stop selling after the 14-day offline grace. Online devices stop at their next sync. Unsynced sales are kept and can still be uploaded.</p>`,
        onConfirm: () => { l.st = 'revoked'; paintLic(); } });
    }

    /* ---------- devices ---------- */
    const dv = [
      ['Counter 1 · Sunmi T2', 'sovann-mart', 'SVM-PP1', 'Android 11 (Sunmi)', '1.8.2', 1, 0, 0],
      ['Counter 2 · Sunmi T2', 'sovann-mart', 'SVM-PP1', 'Android 11 (Sunmi)', '1.8.2', 2, 0, 0],
      ['Back office · Windows Chrome', 'sovann-mart', 'SVM-PP2', 'Windows 11 · Chrome 131', '1.8.2', 4, 0, 0],
      ['Bar tablet · iPad 9', 'kampot-pepper-cafe', 'KPC-KT1', 'iPadOS 17', '1.8.2', 0.4, 0, 0],
      ['Counter 1 · Sunmi V2s', 'kampot-pepper-cafe', 'KPC-KT1', 'Android 11 (Sunmi)', '1.8.2', 1, 0, 0],
      ['Kitchen display · Samsung Tab A8', 'kampot-pepper-cafe', 'KPC-KT2', 'Android 13', '1.8.2', 0.6, 0, 0],
      ['Counter 1 · Sunmi T2', 'bkk-pharmacy', 'BKK-PP1', 'Android 11 (Sunmi)', '1.8.1', 6, 0, 0],
      ['Counter 2 · Lenovo M10', 'bkk-pharmacy', 'BKK-PP1', 'Android 12', '1.8.1', 190, 14, 190],
      ['Counter 1 · Sunmi T2', 'angkor-fresh-bakery', 'AFB-SR1', 'Android 11 (Sunmi)', '1.8.2', 3, 0, 0],
      ['Counter 1 · Windows Chrome', 'phsar-thmey-electronics', 'PTE-PP1', 'Windows 10 · Chrome 130', '1.8.1', 9, 0, 0],
      ['Back office · Windows Edge', 'phsar-thmey-electronics', 'PTE-PP1', 'Windows 11 · Edge 131', '1.8.1', 540, 38, 540],
      ['Counter 1 · Sunmi T2', 'riverside-noodle', 'RNH-PP1', 'Android 11 (Sunmi)', '1.8.0', 1, 0, 0],
      ['Counter 1 · Sunmi T2s', 'chantrea-cosmetics', 'CHC-BB1', 'Android 11 (Sunmi)', '1.7.4', 4320, 23, 4320],
      ['Warehouse scanner · Zebra TC21', 'mekong-hardware', 'MKH-KC1', 'Android 11', '1.8.2', 2, 0, 0],
      ['Counter 3 · Sunmi T2', 'mekong-hardware', 'MKH-KC2', 'Android 11 (Sunmi)', '1.8.2', 7, 3, 7],
      ['Counter 1 · Sunmi V2s', 'snv-seafood', 'SNV-SH1', 'Android 11 (Sunmi)', '1.8.2', 0.8, 0, 0],
    ].map(([name, slug, shop, platform, ver, seen, q, qAge], i) => ({ id: 'dv' + i, name, t: D.findTenant(slug), shop, platform, ver, seen, q, qAge, st: seen > 15 ? 'offline' : 'online' }));
    const dfilt = { t: '', st: '', v: '' };
    const vers = [...new Set(dv.map((x) => x.ver))].sort().reverse();
    function paintDev() {
      const rows = dv.filter((x) => (!dfilt.t || x.t.slug === dfilt.t) && (!dfilt.st || x.st === dfilt.st) && (!dfilt.v || x.ver === dfilt.v));
      const sel = (id, label, opts, val) => `<select class="select input--sm" id="${id}" aria-label="${label}" style="width:auto">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      const toolbar = `<div class="toolbar">${sel('df-t', 'Filter by tenant', [['', 'All tenants'], ...[...new Set(dv.map((x) => x.t.slug))].map((s) => [s, D.findTenant(s).name])], dfilt.t)}${sel('df-s', 'Filter by status', [['', 'All statuses'], ['online', 'Online'], ['offline', 'Offline']], dfilt.st)}${sel('df-v', 'Filter by version', [['', 'All versions'], ...vers.map((v) => [v, 'POS ' + v])], dfilt.v)}<span class="grow"></span><span class="muted small">${rows.length} of ${dv.length} devices shown · 538 total</span></div>`;
      root.querySelector('#lc-dev').innerHTML = u.table([
        { key: 'name', label: 'Device', sortable: true, render: (x) => `<div class="strong">${esc(x.name)}</div><div class="xs muted">${esc(x.platform)}</div>` },
        { key: 't', label: 'Tenant', render: (x) => `<a href="#/tenants/${esc(x.t.slug)}">${esc(x.t.name)}</a>` },
        { key: 'shop', label: 'Shop', render: (x) => `<span class="tag">${esc(x.shop)}</span>` },
        { key: 'ver', label: 'App', render: (x) => `<span class="tag">${esc(x.ver)}</span>${x.ver < '1.8.1' ? ' ' + u.badge('Outdated', 'warning') : ''}` },
        { key: 'seen', label: 'Last seen', render: (x) => `<span class="small">${fmt.ago(x.seen)}</span>` },
        { key: 'q', label: 'Offline queue', num: true, render: (x) => x.q ? `<span class="${x.qAge > 60 ? 'queue-old' : ''}">${x.q} sales</span><div class="xs ${x.qAge > 60 ? 'queue-old' : 'muted'}">oldest ${fmt.ago(x.qAge).replace(' ago', '')}</div>` : '<span class="muted small">Synced</span>' },
        { key: 'st', label: 'Status', render: (x) => u.status(x.st) },
        { key: 'm', label: '', cls: 'col-actions', render: (x) => kebab('dev:' + x.id, `Actions for ${x.name}`) },
      ], rows, { id: 'tbl-dev', compact: true, toolbar, emptyHtml: u.empty({ icon: 'monitor', title: 'No devices match', body: 'Clear a filter to see more devices.' }) });
      ['t', 's', 'v'].forEach((k) => root.querySelector('#df-' + k).addEventListener('change', (e) => { dfilt[{ t: 't', s: 'st', v: 'v' }[k]] = e.target.value; paintDev(); }));
    }

    /* ---------- signing keys ---------- */
    function paintKeys() {
      const keyCard = (title, badge, rows) => u.card({ title, actions: badge, body: `<dl class="key-card">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>` });
      root.querySelector('#lc-keys').innerHTML = `<div class="stack" style="--gap:16px">
        <div class="grid grid-2">
          ${keyCard('Current key', u.status('active'), [['Key ID (kid)', '<span class="mono">kdng-lic-2026-01</span>'], ['Algorithm', 'Ed25519'], ['Created', '05 Jan 2026 · by Sreyneang Phan'], ['Fingerprint', '<span class="mono small">SHA256:q8Yt3LmV0pKc/2hFzW9xJdR4nB7uEoA1sT6gCiXvMw4</span>'], ['Licences signed', '13 active, 0 stale'], ['Private key', 'KMS (kdng-prod-kms), never exported']])}
          ${keyCard('Next key (staged)', u.badge('Staged', 'info', { dot: true }), [['Key ID (kid)', '<span class="mono">kdng-lic-2027-01</span>'], ['Algorithm', 'Ed25519'], ['Created', '15 Dec 2026 · by Dara Kim'], ['Fingerprint', '<span class="mono small">SHA256:Zk5aN2eRb8WdQ1vHy+u3TfLxP0oGjC9sMiE7tAh4nU6</span>'], ['Public key shipped', 'In POS 1.8.2 (100% of devices)'], ['Signs licences', 'Not yet']])}
        </div>
        ${u.callout('warning', 'Rotation overlap', 'Rotating makes kdng-lic-2027-01 the signing key. The old key stays <strong>valid until every licence is re-issued</strong> (about 14 days, the offline window). Devices verify against both keys during the overlap. Revoking the old key early locks out any device that has not synced.')}
        <div class="row">${u.btn('Rotate signing key', { variant: 'danger', icon: 'refresh', attrs: { id: 'rotate' } })}<span class="muted small">Requires a second Super Admin to approve.</span></div></div>`;
      root.querySelector('#rotate').addEventListener('click', () => u.confirm({ title: 'Rotate signing key to kdng-lic-2027-01?', danger: true, confirmLabel: 'Rotate key', requireApproval: true, reason: true,
        body: '<p class="small"><strong>Blast radius: 13 licences and 538 devices.</strong> All licences are re-issued under the new key. The current key stays valid until re-issue completes.</p>' }));
    }

    paintLic(); paintDev(); paintKeys();
    u.bindTabs(root);

    /* ---------- menus ---------- */
    root.addEventListener('click', (e) => {
      const v = e.target.closest('[data-view]'); if (v) return tokenDrawer(lics.find((l) => l.id === v.dataset.view));
      const m = e.target.closest('[data-row-menu]'); if (!m) return;
      const key = m.dataset.rowMenu;
      if (key.startsWith('lic:')) {
        const l = lics.find((x) => x.id === key.slice(4));
        u.menu(m, [{ label: 'View token payload', icon: 'eye', onClick: () => tokenDrawer(l) }, { label: 'Re-issue licence', icon: 'refresh', onClick: () => reissue(l) }, 'sep', ...(l.st !== 'revoked' ? [{ label: 'Revoke licence', icon: 'ban', danger: true, onClick: () => revoke(l) }] : [])]);
      } else {
        const x = dv.find((y) => y.id === key.slice(4));
        u.menu(m, [
          { label: 'Force sync', icon: 'refresh', onClick: () => u.toast(`Sync requested for ${x.name} (${x.t.name})`) },
          { label: 'Request diagnostic logs', icon: 'file', onClick: () => u.toast(`Diagnostic logs requested from ${x.name}. They arrive in Logs when the device is online`) },
          'sep',
          { label: 'Revoke device', icon: 'ban', danger: true, onClick: () => u.confirm({ title: `Revoke ${x.name}?`, danger: true, confirmLabel: 'Revoke device', reason: true,
            body: `<p class="small">This device of ${esc(x.t.name)} (${esc(x.shop)}) stops selling at its next sync${x.q ? `. <strong>${x.q} unsynced sales</strong> stay on the device; sync them first.` : '.'} It frees one device slot.</p>` }) },
        ]);
      }
    });
  },
});
