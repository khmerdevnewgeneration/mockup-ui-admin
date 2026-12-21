/* Overview — the reference page. Copy its structure when building other pages. */
KDNG.page('overview', {
  title: 'Overview',
  render() {
    const { UI: u } = window; const D = KDNG.data; const k = D.kpis;
    const { icon, esc, fmt } = u;

    /* 1. What needs a decision right now: ranked, each with one clear action */
    const attention = [
      { tone: 'danger', icon: 'user-check', title: `${D.approvals.length} approval requests waiting`, body: 'Includes a hard-delete of Takhmao Phone Shop (critical).', href: '#/approvals', cta: 'Review' },
      { tone: 'danger', icon: 'database', title: 'Backup verification failed on pg-replica-1', body: 'Nightly restore test exited with code 3 at 02:14 ICT. Last good: 20 Dec.', href: '#/database', cta: 'Investigate' },
      { tone: 'warning', icon: 'card', title: `${k.pastDue} tenants past due`, body: 'BKK Care Pharmacy (6 d), Phsar Thmey Electronics (9 d). Grace ends at 7 days.', href: '#/billing', cta: 'Open billing' },
      { tone: 'warning', icon: 'lifebuoy', title: 'Ticket #1042 breached its 2 h SLA', body: 'Kampot Pepper Café: KHQR payments not confirming.', href: '#/support', cta: 'Open ticket' },
    ];
    const attentionHtml = `<section class="card" aria-labelledby="att-h"><div class="card__head"><div><h2 id="att-h">Needs your attention</h2><div class="sub">Sorted by risk. Clear these before routine work.</div></div>${u.badge(attention.length + ' items', 'danger')}</div>
      <div class="card__body card__body--flush"><ul class="list">${attention.map((a) => `<li><span class="modal__icon modal__icon--${a.tone === 'danger' ? 'danger' : 'warning'}" style="width:32px;height:32px">${icon(a.icon)}</span><div class="grow"><div class="strong">${esc(a.title)}</div><div class="small muted">${esc(a.body)}</div></div><a class="btn btn--secondary btn--sm" href="${a.href}">${esc(a.cta)}${icon('arrow-right', 'icon--sm')}</a></li>`).join('')}</ul></div></section>`;

    /* 2. KPIs */
    const kpis = `<div class="grid grid-5">
      ${u.kpi({ label: 'MRR', icon: 'dollar', value: fmt.moneyShort(k.mrrCents), delta: k.mrrDelta, spark: k.mrrSeries.map((v) => v / 100) })}
      ${u.kpi({ label: 'Active tenants', icon: 'store', value: fmt.num(k.activeTenants), delta: k.tenantsDelta, spark: [88, 91, 94, 96, 99, 101, 104, 105, 109] })}
      ${u.kpi({ label: 'Devices online', icon: 'monitor', value: `${k.devicesOnline}<span class="muted" style="font-size:15px"> / ${k.devicesTotal}</span>`, foot: `${Math.round((k.devicesOnline / k.devicesTotal) * 100)}% online now` })}
      ${u.kpi({ label: 'Sales today', icon: 'receipt', value: fmt.num(k.salesToday), delta: 3.1, deltaLabel: 'vs last Monday', spark: [12, 15, 14, 18, 16, 17, 18.3], tone: 'info' })}
      ${u.kpi({ label: 'API uptime · 30 d', icon: 'activity', value: k.apiAvail + '%', foot: `SLO 99.5% · sync p95 ${k.syncP95}s` })}
    </div>`;

    /* 3. Growth + mix */
    const mrr = u.card({ title: 'Monthly recurring revenue', sub: '2026 · USD · paid subscriptions only', actions: `<div class="segmented" role="group" aria-label="Range"><button aria-pressed="false">6M</button><button aria-pressed="true">12M</button><button aria-pressed="false">All</button></div>`,
      body: u.lineChart([{ name: 'MRR', values: k.mrrSeries.map((v) => v / 100) }, { name: 'Target', values: k.mrrSeries.map((_, i) => 3800 + i * 130), dashed: true }], k.months, { yFmt: (v) => '$' + (v / 1000).toFixed(1) + 'k', title: 'MRR by month' }) });
    const statusCount = (s) => D.tenants.filter((t) => t.status === s).length;
    const mix = u.card({ title: 'Tenant mix', sub: '123 tenants total',
      body: `<div class="stack" style="--gap:20px">
        <div><div class="label" style="margin-bottom:8px">By lifecycle</div>${u.meter([
          { label: 'Active', value: 109, color: 'var(--success)' }, { label: 'Trial', value: 7, color: 'var(--info)' },
          { label: 'Past due', value: statusCount('past_due'), color: 'var(--warning)' }, { label: 'Suspended', value: 3, color: 'var(--danger)' }, { label: 'Cancelled', value: 2, color: 'var(--border-strong)' }])}</div>
        <div><div class="label" style="margin-bottom:8px">By plan</div>${u.meter(D.plans.map((p, i) => ({ label: p.name, value: p.tenants, color: ['var(--chart-2)', 'var(--chart-1)', 'var(--chart-4)'][i] })))}</div>
        <div class="callout callout--neutral">${icon('trend-up')}<div><div class="callout__title" style="color:var(--text)">4 Starter → Business upgrades this month</div><div class="callout__body">Most cited reason: multi-branch stock.</div></div></div>
      </div>` });

    /* 4. Services + recent activity */
    const services = [
      ['API (2 instances)', 'operational', 'p95 182 ms'], ['Sync service', 'operational', 'p95 2.4 s'], ['PostgreSQL primary', 'operational', 'CPU 41%'],
      ['Job queue (pg-boss)', 'degraded', '1,204 queued'], ['KHQR / Bakong', 'operational', '99.9%'], ['Backups', 'failed', 'verify failed'],
    ];
    const health = u.card({ title: 'Platform health', sub: 'Live · refreshes every 30 s', actions: `<a class="btn btn--ghost btn--sm" href="#/health">Details${icon('arrow-right', 'icon--sm')}</a>`, flush: true,
      body: `<ul class="list list--compact">${services.map(([n, s, m]) => `<li><span class="grow">${esc(n)}</span><span class="muted small mono">${esc(m)}</span>${u.status(s)}</li>`).join('')}</ul>` });
    const activity = [
      ['brand', 'Sreyneang Phan enabled <code>ai.mcp_server</code> for Kampot Pepper Café', 12],
      ['info', 'Dara Kim requested a data restore for BKK Care Pharmacy', 18],
      ['success', 'Bopha Ouk recorded a $69.00 payment from Mekong Hardware', 41],
      ['warning', 'Rachana Heng started a support session as Riverside Noodle House', 64],
      ['danger', 'Auto-suspended Chantrea Cosmetics (37 days unpaid)', 180],
    ];
    const recent = u.card({ title: 'Recent admin activity', sub: 'From admin_audit_log (append-only)', actions: `<a class="btn btn--ghost btn--sm" href="#/audit">Audit log${icon('arrow-right', 'icon--sm')}</a>`,
      body: `<ol class="timeline">${activity.map(([t, txt, m]) => `<li><span class="tl-dot tl-dot--${t}"></span><div class="tl-title">${txt}</div><div class="tl-meta">${fmt.ago(m)}</div></li>`).join('')}</ol>` });

    /* 5. Tenants at risk */
    const risky = D.tenants.filter((t) => ['past_due', 'suspended'].includes(t.status) || t.syncMins > 60 || t.version < '1.8.1');
    const riskTable = u.table([
      { key: 'name', label: 'Tenant', render: (t) => `<div class="cell-primary">${u.avatar(t.name, 'sm', true)}<div><div class="cell-primary__title">${esc(t.name)}</div><div class="cell-primary__sub">${esc(t.region)} · ${esc(D.planName(t.plan))}</div></div></div>` },
      { key: 'status', label: 'Status', render: (t) => u.status(t.status) },
      { key: 'reason', label: 'Why it’s here', render: (t) => `<span class="small text-2">${esc(t.status === 'suspended' ? t.suspendedReason : t.status === 'past_due' ? 'Invoice unpaid' : t.syncMins > 60 ? 'No sync for ' + fmt.ago(t.syncMins).replace(' ago', '') : 'Outdated POS ' + t.version)}</span>` },
      { key: 'version', label: 'POS version', render: (t) => `<span class="tag">${esc(t.version)}</span>` },
      { key: 'sync', label: 'Last sync', render: (t) => `<span class="small">${fmt.ago(t.syncMins)}</span>` },
      { key: 'go', label: '', render: () => icon('chevron-right', 'muted'), cls: 'col-actions' },
    ], risky, { id: 'risk', compact: true, rowAttrs: (t) => ({ 'data-href': '#/tenants/' + t.slug }) });

    return `
      ${u.pageHeader({ title: 'Overview', desc: `Monday, 21 December 2026 · Asia/Phnom_Penh. ${KDNG.env === 'production' ? 'You are on <strong>Production</strong>: changes affect live shops.' : 'You are on <strong>Staging</strong>.'}`,
        actions: `<div class="segmented" role="group" aria-label="Date range"><button aria-pressed="true">Today</button><button aria-pressed="false">7 days</button><button aria-pressed="false">30 days</button></div>${u.btn('Export', { icon: 'download' })}<a class="btn btn--primary" href="#/tenants/new">${icon('plus')}Create tenant</a>` })}
      <div class="stack" style="--gap:16px">
        ${attentionHtml}
        ${kpis}
        <div class="grid grid-main-side">${mrr}${mix}</div>
        <div class="grid grid-2">${health}${recent}</div>
        ${u.card({ title: 'Tenants at risk', sub: 'Past due, suspended, not syncing, or running an outdated POS', actions: `<a class="btn btn--ghost btn--sm" href="#/tenants">All tenants${icon('arrow-right', 'icon--sm')}</a>`, flush: true, body: riskTable })}
      </div>`;
  },
  mount(root) {
    UI.bindTable(root, 'risk');
    root.querySelectorAll('.segmented').forEach((g) => g.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
  },
});
