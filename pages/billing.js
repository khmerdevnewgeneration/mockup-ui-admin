/* Subscriptions & Billing */
KDNG.css('billing', `
.pg-billing .lifecycle{display:grid;grid-template-columns:repeat(5,1fr);gap:0}
.pg-billing .lc-step{padding:12px 16px;border-right:1px solid var(--border);min-width:0}
.pg-billing .lc-step:last-child{border-right:0}
.pg-billing .lc-step__top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.pg-billing .lc-step__n{font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}
.pg-billing .lc-step__rule{font-size:12px;color:var(--text-2);line-height:1.45}
.pg-billing .khr{display:block;font-size:12px;color:var(--text-3)}
.pg-billing .file-drop{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px dashed var(--border-strong);border-radius:var(--radius);cursor:pointer;font-size:13px;color:var(--text-2)}
.pg-billing .file-drop:focus-within{outline:2px solid var(--brand);outline-offset:2px}
.pg-billing .file-drop input{position:absolute;opacity:0;width:1px;height:1px}
.pg-billing .prorate{display:grid;grid-template-columns:1fr auto;gap:6px 16px;font-size:13px}
.pg-billing .prorate .total{border-top:1px solid var(--border);padding-top:6px;font-weight:600}
@media (max-width:1200px){.pg-billing .lifecycle{grid-template-columns:repeat(2,1fr)}.pg-billing .lc-step{border-bottom:1px solid var(--border)}}
`);

KDNG.page('billing', {
  title: 'Subscriptions & Billing',
  render(params, query) {
    const u = UI, D = KDNG.data, { icon, esc, fmt } = u;
    const KHR = 4100;
    const usd = (c) => fmt.money(c);
    const khr = (c) => `<span class="khr">${fmt.money(Math.round(c / 100 * KHR), 'KHR')}</span>`;

    /* ---- mock data (page-local) ---- */
    const cycleOf = { 'sovann-mart': 'monthly', 'kampot-pepper-cafe': 'yearly', 'mekong-hardware': 'yearly', 'snv-seafood': 'yearly' };
    const methodOf = { 'sovann-mart': 'ABA transfer', 'kampot-pepper-cafe': 'ACLEDA transfer', 'bkk-pharmacy': 'KHQR', 'angkor-fresh-bakery': 'Cash', 'mekong-hardware': 'ABA transfer', 'riverside-noodle': 'KHQR', 'chantrea-cosmetics': 'Cash', 'btb-rice-supply': 'Cash', 'ttp-books': 'KHQR', 'snv-seafood': 'ACLEDA transfer', 'phsar-thmey-electronics': 'ABA transfer' };
    const renewOf = { 'sovann-mart': '12 Jan 2027', 'kampot-pepper-cafe': '03 Mar 2027', 'angkor-fresh-bakery': '09 Jan 2027', 'mekong-hardware': '18 Nov 2027', 'riverside-noodle': '28 Dec 2026', 'btb-rice-supply': '02 Jan 2027', 'ttp-books': '15 Jan 2027', 'snv-seafood': '27 Jun 2027' };
    const graceOf = { 'bkk-pharmacy': 'Grace ends 22 Dec', 'phsar-thmey-electronics': 'Grace ends 19 Dec' };
    const subs = D.tenants.map((t) => {
      const cycle = cycleOf[t.slug] || 'monthly';
      const p = D.plans.find((x) => x.id === t.plan);
      return { t, cycle, amount: cycle === 'yearly' ? p.priceYearly : p.priceMonthly, method: methodOf[t.slug] || '—',
        next: t.status === 'trial' ? `Trial ends in ${t.trialEnds} d` : t.status === 'past_due' ? graceOf[t.slug] : t.status === 'suspended' ? 'Export window to 20 Jan' : t.status === 'cancelled' ? 'Export offered' : renewOf[t.slug] };
    });
    const invoices = [
      ['INV-2026-0431', 'bkk-pharmacy', '14 Dec 2026', '21 Dec 2026', 3500, 'overdue'],
      ['INV-2026-0430', 'phsar-thmey-electronics', '12 Dec 2026', '19 Dec 2026', 3500, 'overdue'],
      ['INV-2026-0428', 'riverside-noodle', '21 Dec 2026', '28 Dec 2026', 3500, 'open'],
      ['INV-2026-0427', 'sovann-mart', '12 Dec 2026', '19 Dec 2026', 3500, 'paid'],
      ['INV-2026-0425', 'kampot-pepper-cafe', '03 Dec 2026', '10 Dec 2026', 6900, 'paid'],
      ['INV-2026-0421', 'mekong-hardware', '01 Dec 2026', '08 Dec 2026', 6900, 'paid'],
      ['INV-2026-0419', 'angkor-fresh-bakery', '09 Dec 2026', '16 Dec 2026', 1500, 'paid'],
      ['INV-2026-0416', 'btb-rice-supply', '02 Dec 2026', '09 Dec 2026', 1500, 'paid'],
      ['INV-2026-0412', 'chantrea-cosmetics', '04 Nov 2026', '11 Nov 2026', 3500, 'overdue'],
      ['INV-2026-0409', 'ttp-books', '15 Dec 2026', '22 Dec 2026', 1500, 'open'],
      ['INV-2026-0405', 'snv-seafood', '27 Nov 2026', '04 Dec 2026', 6900, 'paid'],
      ['INV-2026-0398', 'takhmao-phone', '20 Oct 2026', '27 Oct 2026', 1500, 'void'],
    ].map(([no, slug, issued, due, cents, st]) => ({ no, t: D.findTenant(slug), issued, due, cents, st }));
    const payments = [
      ['21 Dec 2026', 'sovann-mart', 'INV-2026-0427', 'ABA transfer', 'ABA-FT26122108841', 'st_07', 3500],
      ['19 Dec 2026', 'kampot-pepper-cafe', 'INV-2026-0425', 'ACLEDA transfer', 'ACL-0098217734', 'st_07', 6900],
      ['18 Dec 2026', 'angkor-fresh-bakery', 'INV-2026-0419', 'Cash', 'Receipt book #218', 'st_02', 1500],
      ['16 Dec 2026', 'mekong-hardware', 'INV-2026-0421', 'ABA transfer', 'ABA-FT26121602355', 'st_07', 6900],
      ['12 Dec 2026', 'btb-rice-supply', 'INV-2026-0416', 'KHQR', 'KHQR-8841-0092', 'st_07', 1500],
      ['09 Dec 2026', 'snv-seafood', 'INV-2026-0405', 'ACLEDA transfer', 'ACL-0097120456', 'st_07', 6900],
      ['02 Dec 2026', 'riverside-noodle', 'INV-2026-0399', 'KHQR', 'KHQR-8790-4411', 'st_07', 3500],
    ].map(([d, slug, inv, m, ref, by, cents]) => ({ d, t: D.findTenant(slug), inv, m, ref, by: D.findStaff(by), cents }));

    const overdueC = invoices.filter((i) => i.st === 'overdue').reduce((a, i) => a + i.cents, 0);
    const collectedC = payments.filter((p) => /Dec/.test(p.d)).reduce((a, p) => a + p.cents, 0) + 428600;
    const cnt = (s) => D.tenants.filter((t) => t.status === s).length;

    const cell = (t, sub) => `<div class="cell-primary">${u.avatar(t.name, 'sm', true)}<div><div class="cell-primary__title"><a href="#/tenants/${esc(t.slug)}">${esc(t.name)}</a></div><div class="cell-primary__sub">${esc(sub)}</div></div></div>`;

    const kpis = `<div class="grid grid-5">
      ${u.kpi({ label: 'MRR', icon: 'dollar', value: fmt.moneyShort(D.kpis.mrrCents), delta: D.kpis.mrrDelta, spark: D.kpis.mrrSeries.map((v) => v / 100) })}
      ${u.kpi({ label: 'ARR (run rate)', icon: 'trend-up', value: fmt.moneyShort(D.kpis.mrrCents * 12), delta: 6.4, foot: 'MRR × 12' })}
      ${u.kpi({ label: 'Overdue', icon: 'alert', value: usd(overdueC), foot: `${invoices.filter((i) => i.st === 'overdue').length} invoices · ${fmt.money(Math.round(overdueC / 100 * KHR), 'KHR')}`, tone: 'warning' })}
      ${u.kpi({ label: 'Collected in Dec', icon: 'check-circle', value: usd(collectedC), delta: 3.8, deltaLabel: 'vs Nov' })}
      ${u.kpi({ label: 'Net churn', icon: 'trend-down', value: '1.2%', delta: -0.3, invert: true, deltaLabel: 'pts vs Nov', foot: '' })}
    </div>`;

    const steps = [
      ['Trial', 'trial', 'info', '14 days, no card. Converts to Active on first payment.'],
      ['Active', 'active', 'success', 'Paid up. Full access, licence renews with each payment.'],
      ['Past due', 'past_due', 'warning', '7-day grace. Everything still works; reminders go out on day 1, 3, 6.'],
      ['Suspended', 'suspended', 'danger', 'Read-only plus export for 30 to 90 days. No new sales.'],
      ['Cancelled', 'cancelled', 'outline', 'Export offered. Data is never held hostage.'],
    ];
    const lifecycle = u.card({ title: 'Subscription lifecycle', sub: 'Current tenants per state and what happens next', flush: true,
      body: `<div class="lifecycle">${steps.map(([n, k, tone, rule], i) => `<div class="lc-step"><div class="lc-step__top">${u.status(k)}<span class="lc-step__n">${({ trial: 7, active: 109, past_due: 2, suspended: 3, cancelled: 2 })[k]}</span></div><div class="lc-step__rule"><strong>${i + 1}. ${esc(n)}.</strong> ${esc(rule)}</div></div>`).join('')}</div>` });

    const attention = u.callout('warning', '3 invoices are overdue (' + usd(overdueC) + ')', 'BKK Care Pharmacy and Phsar Thmey Electronics are inside the 7-day grace. Chantrea Cosmetics is already suspended: 37 days unpaid.');

    const chart = u.card({ title: 'Invoiced vs collected', sub: '2026 · USD',
      body: u.lineChart([
        { name: 'Invoiced', values: [3900, 4010, 4120, 4210, 4350, 4440, 4560, 4700, 4820, 4990, 5130, 5260] },
        { name: 'Collected', values: [3820, 3940, 4030, 4150, 4210, 4390, 4480, 4590, 4760, 4880, 5010, 4960] },
      ], D.kpis.months, { yFmt: (v) => '$' + (v / 1000).toFixed(1) + 'k', title: 'Invoiced vs collected by month', h: 200 }) });

    const bymethod = u.card({ title: 'Collected by method', sub: 'December 2026',
      body: `<div class="stack" style="--gap:14px">${u.meter([{ label: 'ABA transfer', value: 2210, color: 'var(--chart-1)' }, { label: 'ACLEDA', value: 1380, color: 'var(--chart-2)' }, { label: 'KHQR', value: 720, color: 'var(--chart-3)' }, { label: 'Cash', value: 283, color: 'var(--chart-4)' }])}
      <p class="small muted" style="margin:0">Amounts in USD. Bank transfers are matched by hand against the statement every morning.</p></div>` });
    const tabs = u.tabs('bl', [{ id: 'subs', label: 'Subscriptions', count: subs.length }, { id: 'inv', label: 'Invoices', count: invoices.length }, { id: 'pay', label: 'Payments', count: payments.length }], ['subs', 'inv', 'pay'].includes(query.tab) ? query.tab : 'subs');
    const active = ['subs', 'inv', 'pay'].includes(query.tab) ? query.tab : 'subs';

    const subsToolbar = `<div class="toolbar">${u.searchInput('Search tenant or plan', 'bl-q')}
      <select class="select input--sm" id="bl-status" aria-label="Filter by status" style="width:auto"><option value="">All statuses</option>${['trial', 'active', 'past_due', 'suspended', 'cancelled'].map((s) => `<option value="${s}">${esc(s.replace('_', ' '))}</option>`).join('')}</select>
      <span class="grow"></span><span class="muted small" id="bl-count"></span>${u.btn('Export CSV', { icon: 'download', size: 'sm' })}</div>`;

    return `<div class="pg-billing">
      ${u.pageHeader({ title: 'Subscriptions & Billing', desc: 'Payments are recorded manually for now: ABA / ACLEDA transfer, KHQR or cash. KHR shown at ៛4,100 per $1.',
        actions: `${u.btn('Export ledger', { icon: 'download' })}<a class="btn btn--primary" href="#/billing/record">${icon('plus')}Record payment</a>` })}
      <div class="stack" style="--gap:16px">
        ${attention}${kpis}${lifecycle}
        <div class="grid grid-main-side">${chart}${bymethod}</div>
        <section class="card">${`<div class="card__head" style="padding-bottom:0;border-bottom:0">${tabs}</div>`}
          <div class="card__body card__body--flush">
            ${u.tabPanel('bl', 'subs', active, `${subsToolbar}<div id="bl-subs"></div>`)}
            ${u.tabPanel('bl', 'inv', active, `<div id="bl-inv"></div>`)}
            ${u.tabPanel('bl', 'pay', active, `<div id="bl-pay"></div>`)}
          </div></section>
      </div></div>`;
  },

  mount(root, params, query) {
    const u = UI, D = KDNG.data, { icon, esc, fmt } = u;
    const KHR = 4100, usd = (c) => fmt.money(c), khr = (c) => `<span class="khr">${fmt.money(Math.round(c / 100 * KHR), 'KHR')}</span>`;
    const cell = (t, sub) => `<div class="cell-primary">${u.avatar(t.name, 'sm', true)}<div><div class="cell-primary__title"><a href="#/tenants/${esc(t.slug)}">${esc(t.name)}</a></div><div class="cell-primary__sub">${esc(sub)}</div></div></div>`;
    const kebab = (id, label) => `<button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-menu="${esc(id)}" aria-label="${esc(label)}" data-tip="${esc(label)}">${icon('more')}</button>`;

    /* rebuild the data (same as render) from a shared builder to keep state mutable */
    const cycleOf = { 'sovann-mart': 'monthly', 'kampot-pepper-cafe': 'yearly', 'mekong-hardware': 'yearly', 'snv-seafood': 'yearly' };
    const methodOf = { 'sovann-mart': 'ABA transfer', 'kampot-pepper-cafe': 'ACLEDA transfer', 'bkk-pharmacy': 'KHQR', 'angkor-fresh-bakery': 'Cash', 'mekong-hardware': 'ABA transfer', 'riverside-noodle': 'KHQR', 'chantrea-cosmetics': 'Cash', 'btb-rice-supply': 'Cash', 'ttp-books': 'KHQR', 'snv-seafood': 'ACLEDA transfer', 'phsar-thmey-electronics': 'ABA transfer' };
    const renewOf = { 'sovann-mart': '12 Jan 2027', 'kampot-pepper-cafe': '03 Mar 2027', 'angkor-fresh-bakery': '09 Jan 2027', 'mekong-hardware': '18 Nov 2027', 'riverside-noodle': '28 Dec 2026', 'btb-rice-supply': '02 Jan 2027', 'ttp-books': '15 Jan 2027', 'snv-seafood': '27 Jun 2027' };
    const graceOf = { 'bkk-pharmacy': 'Grace ends 22 Dec', 'phsar-thmey-electronics': 'Grace ends 19 Dec' };
    const nextFor = (t) => t.status === 'trial' ? `Trial ends in ${t.trialEnds} d` : t.status === 'past_due' ? (graceOf[t.slug] || 'Grace ends 25 Dec') : t.status === 'suspended' ? 'Export window to 20 Jan' : t.status === 'cancelled' ? 'Export offered' : (renewOf[t.slug] || '—');
    const subs = D.tenants.map((t) => ({ t: { ...t }, cycle: cycleOf[t.slug] || 'monthly', method: methodOf[t.slug] || '—' }));
    const amountOf = (s) => { const p = D.plans.find((x) => x.id === s.t.plan); return s.cycle === 'yearly' ? p.priceYearly : p.priceMonthly; };
    const invoices = [
      ['INV-2026-0431', 'bkk-pharmacy', '14 Dec 2026', '21 Dec 2026', 3500, 'overdue'],
      ['INV-2026-0430', 'phsar-thmey-electronics', '12 Dec 2026', '19 Dec 2026', 3500, 'overdue'],
      ['INV-2026-0428', 'riverside-noodle', '21 Dec 2026', '28 Dec 2026', 3500, 'open'],
      ['INV-2026-0427', 'sovann-mart', '12 Dec 2026', '19 Dec 2026', 3500, 'paid'],
      ['INV-2026-0425', 'kampot-pepper-cafe', '03 Dec 2026', '10 Dec 2026', 6900, 'paid'],
      ['INV-2026-0421', 'mekong-hardware', '01 Dec 2026', '08 Dec 2026', 6900, 'paid'],
      ['INV-2026-0419', 'angkor-fresh-bakery', '09 Dec 2026', '16 Dec 2026', 1500, 'paid'],
      ['INV-2026-0416', 'btb-rice-supply', '02 Dec 2026', '09 Dec 2026', 1500, 'paid'],
      ['INV-2026-0412', 'chantrea-cosmetics', '04 Nov 2026', '11 Nov 2026', 3500, 'overdue'],
      ['INV-2026-0409', 'ttp-books', '15 Dec 2026', '22 Dec 2026', 1500, 'open'],
      ['INV-2026-0405', 'snv-seafood', '27 Nov 2026', '04 Dec 2026', 6900, 'paid'],
      ['INV-2026-0398', 'takhmao-phone', '20 Oct 2026', '27 Oct 2026', 1500, 'void'],
    ].map(([no, slug, issued, due, cents, st]) => ({ id: no, no, t: D.findTenant(slug), issued, due, cents, st }));
    const payments = [
      ['21 Dec 2026', 'sovann-mart', 'INV-2026-0427', 'ABA transfer', 'ABA-FT26122108841', 'st_07', 3500],
      ['19 Dec 2026', 'kampot-pepper-cafe', 'INV-2026-0425', 'ACLEDA transfer', 'ACL-0098217734', 'st_07', 6900],
      ['18 Dec 2026', 'angkor-fresh-bakery', 'INV-2026-0419', 'Cash', 'Receipt book #218', 'st_02', 1500],
      ['16 Dec 2026', 'mekong-hardware', 'INV-2026-0421', 'ABA transfer', 'ABA-FT26121602355', 'st_07', 6900],
      ['12 Dec 2026', 'btb-rice-supply', 'INV-2026-0416', 'KHQR', 'KHQR-8841-0092', 'st_07', 1500],
      ['09 Dec 2026', 'snv-seafood', 'INV-2026-0405', 'ACLEDA transfer', 'ACL-0097120456', 'st_07', 6900],
      ['02 Dec 2026', 'riverside-noodle', 'INV-2026-0399', 'KHQR', 'KHQR-8790-4411', 'st_07', 3500],
    ].map(([d, slug, inv, m, ref, by, cents]) => ({ d, t: D.findTenant(slug), inv, m, ref, by: D.findStaff(by), cents }));

    const filt = { q: '', status: '' };

    /* ---------- tables ---------- */
    function paintSubs() {
      const rows = subs.filter((s) => (!filt.status || s.t.status === filt.status) && (!filt.q || (s.t.name + s.t.plan + s.t.owner).toLowerCase().includes(filt.q)));
      root.querySelector('#bl-count').textContent = `${rows.length} of ${subs.length} subscriptions`;
      root.querySelector('#bl-subs').innerHTML = u.table([
        { key: 'name', label: 'Tenant', sortable: true, render: (s) => cell(s.t, s.t.owner + ' · ' + s.t.region) },
        { key: 'plan', label: 'Plan', render: (s) => esc(D.planName(s.t.plan)) },
        { key: 'cycle', label: 'Cycle', render: (s) => `<span class="tag">${esc(s.cycle)}</span>` },
        { key: 'status', label: 'Status', render: (s) => u.status(s.t.status) },
        { key: 'amount', label: 'Amount', num: true, render: (s) => `${usd(amountOf(s))}<span class="khr muted xs">/${s.cycle === 'yearly' ? 'yr' : 'mo'}${s.t.status === 'trial' ? ' after trial' : ''}</span>` },
        { key: 'next', label: 'Renewal / grace ends', render: (s) => `<span class="small ${s.t.status === 'past_due' ? 'strong' : ''}">${esc(nextFor(s.t))}</span>` },
        { key: 'method', label: 'Payment method', render: (s) => `<span class="small">${esc(s.method)}</span>` },
        { key: 'm', label: '', cls: 'col-actions', render: (s) => kebab(s.t.slug, `Actions for ${s.t.name}`) },
      ], rows, { id: 'tbl-subs', compact: true, emptyHtml: u.empty({ icon: 'card', title: 'No subscriptions match', body: 'Clear the search or status filter.' }), footer: u.pagination(1, rows.length, rows.length) });
    }
    function paintInv() {
      root.querySelector('#bl-inv').innerHTML = u.table([
        { key: 'no', label: 'Invoice', sortable: true, render: (i) => `<span class="mono strong">${esc(i.no)}</span>` },
        { key: 't', label: 'Tenant', render: (i) => cell(i.t, D.planName(i.t.plan)) },
        { key: 'issued', label: 'Issued', render: (i) => `<span class="small">${esc(i.issued)}</span>` },
        { key: 'due', label: 'Due', render: (i) => `<span class="small ${i.st === 'overdue' ? 'strong' : ''}">${esc(i.due)}</span>` },
        { key: 'cents', label: 'Amount', num: true, render: (i) => `${usd(i.cents)}${khr(i.cents)}` },
        { key: 'st', label: 'Status', render: (i) => u.status(i.st) },
        { key: 'm', label: '', cls: 'col-actions', render: (i) => `<div class="row" style="--gap:2px;justify-content:flex-end">${u.btn('Download PDF', { variant: 'ghost', size: 'sm', icon: 'download', iconOnly: true, attrs: { 'data-inv-pdf': i.no } })}${kebab('inv:' + i.no, `Actions for ${i.no}`)}</div>` },
      ], invoices, { id: 'tbl-inv', compact: true, toolbar: `<div class="toolbar">${u.searchInput('Search invoice number or tenant')}${u.filterChip('Status', 'Overdue', false)}<span class="grow"></span><span class="muted small">${invoices.length} invoices</span></div>`, footer: u.pagination(1, invoices.length, 412) });
    }
    function paintPay() {
      root.querySelector('#bl-pay').innerHTML = u.table([
        { key: 'd', label: 'Date', sortable: true, render: (p) => `<span class="small nowrap">${esc(p.d)}</span>` },
        { key: 't', label: 'Tenant', render: (p) => cell(p.t, D.planName(p.t.plan)) },
        { key: 'inv', label: 'Invoice', render: (p) => `<span class="mono small">${esc(p.inv)}</span>` },
        { key: 'm', label: 'Method', render: (p) => esc(p.m) },
        { key: 'ref', label: 'Reference', render: (p) => `<span class="mono small">${esc(p.ref)}</span>` },
        { key: 'by', label: 'Recorded by', render: (p) => `<div class="row" style="--gap:6px">${u.avatar(p.by.name, 'sm')}<span class="small">${esc(p.by.name)}</span></div>` },
        { key: 'cents', label: 'Amount', num: true, render: (p) => `${usd(p.cents)}${khr(p.cents)}` },
      ], payments, { id: 'tbl-pay', compact: true, toolbar: `<div class="toolbar">${u.searchInput('Search reference or tenant')}${u.filterChip('Method', 'KHQR', false)}<span class="grow"></span><a class="btn btn--primary btn--sm" href="#/billing/record">${icon('plus')}Record payment</a></div>`, footer: u.pagination(1, payments.length, 188) });
    }
    paintSubs(); paintInv(); paintPay();
    u.bindTabs(root);

    root.querySelector('#bl-q').addEventListener('input', (e) => { filt.q = e.target.value.trim().toLowerCase(); paintSubs(); });
    root.querySelector('#bl-status').addEventListener('change', (e) => { filt.status = e.target.value; paintSubs(); });

    /* ---------- actions ---------- */
    const sub = (slug) => subs.find((s) => s.t.slug === slug);
    function reminder(t, inv) {
      const m = u.modal({ title: `Send reminder to ${t.name}`, body: `<div class="stack" style="--gap:12px"><div class="small muted">${inv ? `Reminder for <span class="mono">${esc(inv)}</span>.` : 'Payment reminder for the current balance.'} Sent to ${esc(t.owner)}.</div>
        ${u.field({ label: 'Channel', id: 'rm-ch', options: ['Telegram', 'SMS', 'Email'] })}
        ${u.field({ label: 'Message', id: 'rm-msg', textarea: true, value: `សួស្តី ${t.owner}, ការជាវ KDNG POS របស់ ${t.nameKm} ជិតដល់ថ្ងៃបង់ប្រាក់។ Your KDNG POS payment is due. Pay by ABA, ACLEDA or KHQR.` })}</div>`,
        foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Send reminder', { variant: 'primary', icon: 'send', attrs: { 'data-ok': true } })}` });
      m.querySelector('[data-ok]').addEventListener('click', () => { const ch = m.querySelector('#rm-ch').value; u.closeLayer(); u.toast(`Reminder sent to ${t.owner} via ${ch}`); });
    }
    function changePlan(s) {
      const cur = D.plans.find((p) => p.id === s.t.plan); const dLeft = 12, dTot = s.cycle === 'yearly' ? 365 : 30;
      const body = `<div class="pg-billing stack" style="--gap:16px">
        <div class="form-grid">${u.field({ label: 'New plan', id: 'cp-plan', options: D.plans.map((p) => ({ value: p.id, label: `${p.name} · ${usd(p.priceMonthly)}/mo` })), value: s.t.plan })}
        ${u.field({ label: 'Billing cycle', id: 'cp-cycle', options: ['monthly', 'yearly'], value: s.cycle })}</div>
        <div class="card" style="box-shadow:none"><div class="card__head"><div><h2>Proration preview</h2><div class="sub">Change takes effect today. ${dLeft} of ${dTot} days left in this cycle.</div></div></div><div class="card__body"><div class="prorate" id="cp-pre"></div></div></div>
        ${u.callout('info', 'Licence is re-issued immediately', 'Devices pick up the new entitlements on their next sync. Downgrades that exceed device limits are blocked.')}</div>`;
      const d = u.drawer({ title: `Change plan: ${s.t.name}`, sub: `Currently ${esc(cur.name)}, ${esc(s.cycle)}`, body, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Apply plan change', { variant: 'primary', attrs: { 'data-ok': true } })}` });
      const calc = () => {
        const np = D.plans.find((p) => p.id === d.querySelector('#cp-plan').value); const cy = d.querySelector('#cp-cycle').value;
        const price = (p, c) => c === 'yearly' ? p.priceYearly : p.priceMonthly; const tot = cy === 'yearly' ? 365 : 30;
        const credit = Math.round(price(cur, s.cycle) * dLeft / dTot), charge = Math.round(price(np, cy) * dLeft / tot), net = charge - credit;
        d.querySelector('#cp-pre').innerHTML = `<span>Credit for unused ${esc(cur.name)} (${dLeft} d)</span><span class="num">-${usd(credit)}</span><span>Charge for ${esc(np.name)} (${dLeft} d)</span><span class="num">${usd(charge)}</span><span class="total">${net >= 0 ? 'Due now' : 'Credit on next invoice'}</span><span class="total num">${usd(Math.abs(net))}</span><span class="muted small">Next invoice</span><span class="num muted small">${usd(price(np, cy))}</span>`;
      };
      d.querySelectorAll('select').forEach((x) => x.addEventListener('change', calc)); calc();
      d.querySelector('[data-ok]').addEventListener('click', () => { s.t.plan = d.querySelector('#cp-plan').value; s.cycle = d.querySelector('#cp-cycle').value; u.closeLayer(); paintSubs(); u.toast(`${s.t.name} moved to ${D.planName(s.t.plan)} (${s.cycle})`); });
    }
    function extendTrial(s) {
      const m = u.modal({ title: `Extend trial: ${s.t.name}`, body: `<div class="stack" style="--gap:12px">${u.field({ label: 'Extra days', id: 'et-d', options: ['7', '14', '30'], hint: `Trial currently ends in ${s.t.trialEnds} days.` })}${u.field({ label: 'Reason', id: 'et-r', placeholder: 'e.g. Owner needs more time to import products' })}</div>`, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Extend trial', { variant: 'primary', attrs: { 'data-ok': true } })}` });
      m.querySelector('[data-ok]').addEventListener('click', () => { const n = +m.querySelector('#et-d').value; s.t.trialEnds += n; u.closeLayer(); paintSubs(); u.toast(`Trial for ${s.t.name} extended by ${n} days`); });
    }
    function suspend(s) {
      u.confirm({ title: `Suspend ${s.t.name}?`, danger: true, confirmLabel: 'Suspend tenant', reason: true,
        body: `<p class="small">${s.t.devices} devices across ${s.t.shops} shop(s) become <strong>read-only</strong> after the offline grace. Data stays available for export.</p>`,
        onConfirm: () => { s.t.status = 'suspended'; paintSubs(); } });
    }
    const openMenu = (btn, key) => {
      if (key.startsWith('inv:')) {
        const i = invoices.find((x) => x.no === key.slice(4));
        return u.menu(btn, [
          { label: 'Download PDF', icon: 'download', onClick: () => u.toast(`${i.no}.pdf downloaded`) },
          { label: 'Send reminder', icon: 'send', onClick: () => reminder(i.t, i.no) },
          ...(['open', 'overdue'].includes(i.st) ? [{ label: 'Record payment', icon: 'dollar', onClick: () => recordDrawer({ tenant: i.t.slug, invoice: i.no }) }] : []),
          'sep',
          { label: 'Void invoice', icon: 'ban', danger: true, onClick: () => u.confirm({ title: `Void ${i.no}?`, danger: true, confirmLabel: 'Void invoice', reason: true, body: `<p class="small">${usd(i.cents)} billed to ${esc(i.t.name)} will be cancelled. This cannot be undone; issue a new invoice if needed.</p>`, onConfirm: () => { i.st = 'void'; paintInv(); } }) },
        ]);
      }
      const s = sub(key); const st = s.t.status;
      u.menu(btn, [
        { label: 'Change plan', icon: 'layers', onClick: () => changePlan(s) },
        ...(st === 'trial' ? [{ label: 'Extend trial', icon: 'clock', onClick: () => extendTrial(s) }] : []),
        { label: 'Send reminder', icon: 'send', onClick: () => reminder(s.t) },
        'sep',
        ...(['active', 'past_due', 'trial'].includes(st) ? [{ label: 'Suspend', icon: 'pause', danger: true, onClick: () => suspend(s) }] : []),
        ...(['suspended', 'cancelled'].includes(st) ? [{ label: 'Reactivate', icon: 'play', onClick: () => u.confirm({ title: `Reactivate ${s.t.name}?`, confirmLabel: 'Reactivate', body: '<p class="small">Full access returns on the next sync. Record the payment first if one is owed.</p>', onConfirm: () => { s.t.status = 'active'; paintSubs(); } }) }] : []),
        ...(st !== 'cancelled' ? [{ label: 'Cancel subscription', icon: 'x-circle', danger: true, onClick: () => u.confirm({ title: `Cancel ${s.t.name}?`, danger: true, confirmLabel: 'Cancel subscription', reason: true, body: '<p class="small">Billing stops at the end of the period. The owner is offered a full data export. Data is retained for 30 days.</p>', onConfirm: () => { s.t.status = 'cancelled'; paintSubs(); } }) }] : []),
      ]);
    };
    root.addEventListener('click', (e) => {
      const m = e.target.closest('[data-row-menu]'); if (m) { e.stopPropagation(); return openMenu(m, m.dataset.rowMenu); }
      const p = e.target.closest('[data-inv-pdf]'); if (p) u.toast(`${p.dataset.invPdf}.pdf downloaded`);
    });

    /* ---------- record payment ---------- */
    function recordDrawer(pre = {}) {
      const tenantsWithOpen = [...new Set(invoices.filter((i) => ['open', 'overdue'].includes(i.st)).map((i) => i.t.slug))];
      const d = u.drawer({ title: 'Record payment', sub: 'Manual entry. Saved to the billing ledger and audit log.', body: `<form class="pg-billing stack" style="--gap:16px" novalidate id="rp-form">
        <div class="form-grid">
          <div class="field full"><label for="rp-t">Tenant<span class="req" aria-hidden="true">*</span></label><select class="select" id="rp-t"><option value="">Select a tenant…</option>${tenantsWithOpen.map((s) => `<option value="${esc(s)}">${esc(D.findTenant(s).name)}</option>`).join('')}</select><span class="error-text" id="rp-t-e" hidden></span></div>
          <div class="field full"><label for="rp-i">Open invoice<span class="req" aria-hidden="true">*</span></label><select class="select" id="rp-i" disabled><option value="">Select a tenant first</option></select><span class="hint">Only open and overdue invoices are listed.</span><span class="error-text" id="rp-i-e" hidden></span></div>
          <div class="field"><label for="rp-a">Amount (USD)<span class="req" aria-hidden="true">*</span></label><input class="input" id="rp-a" inputmode="decimal" placeholder="0.00"><span class="hint" id="rp-k">&nbsp;</span><span class="error-text" id="rp-a-e" hidden></span></div>
          <div class="field"><label for="rp-d">Payment date<span class="req" aria-hidden="true">*</span></label><input class="input" id="rp-d" type="date" value="2026-12-21"><span class="error-text" id="rp-d-e" hidden></span></div>
          <div class="field"><label for="rp-m">Method<span class="req" aria-hidden="true">*</span></label><select class="select" id="rp-m"><option>ABA transfer</option><option>ACLEDA transfer</option><option>KHQR</option><option>Cash</option></select></div>
          <div class="field"><label for="rp-r">Reference / transaction ID<span class="req" aria-hidden="true">*</span></label><input class="input input--mono" id="rp-r" placeholder="e.g. ABA-FT26122108841"><span class="error-text" id="rp-r-e" hidden></span></div>
          <div class="field full"><label for="rp-f">Receipt attachment</label><label class="file-drop" style="position:relative">${icon('upload')}<span id="rp-fn">Attach bank slip or receipt photo (PNG, JPG, PDF · max 5 MB)</span><input type="file" id="rp-f" accept="image/*,.pdf"></label></div>
        </div>
        ${u.callout('info', 'A past due tenant becomes active immediately on save', 'Grace timers stop, the licence is re-issued and the tenant gets a receipt by Telegram. A suspended tenant needs Reactivate as well.')}
      </form>`, foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Save payment', { variant: 'primary', icon: 'check', attrs: { 'data-ok': true } })}` });
      const $ = (id) => d.querySelector(id);
      const tSel = $('#rp-t'), iSel = $('#rp-i');
      const fillInv = () => {
        const list = invoices.filter((i) => i.t.slug === tSel.value && ['open', 'overdue'].includes(i.st));
        iSel.disabled = !list.length;
        iSel.innerHTML = list.length ? `<option value="">Select an invoice…</option>` + list.map((i) => `<option value="${esc(i.no)}">${esc(i.no)} · ${usd(i.cents)} · due ${esc(i.due)} (${esc(i.st)})</option>`).join('') : '<option value="">Select a tenant first</option>';
        if (list.length === 1) iSel.value = list[0].no;
        fillAmt();
      };
      const fillAmt = () => { const i = invoices.find((x) => x.no === iSel.value); $('#rp-a').value = i ? (i.cents / 100).toFixed(2) : ''; $('#rp-k').innerHTML = i ? `≈ ${fmt.money(Math.round(i.cents / 100 * KHR), 'KHR')} at ៛${fmt.num(KHR)}` : '&nbsp;'; };
      tSel.addEventListener('change', fillInv); iSel.addEventListener('change', fillAmt);
      $('#rp-f').addEventListener('change', (e) => { $('#rp-fn').textContent = e.target.files[0] ? e.target.files[0].name : 'Attach bank slip or receipt photo (PNG, JPG, PDF · max 5 MB)'; });
      const err = (id, msg) => { const el = $(`#${id}-e`); el.hidden = !msg; el.innerHTML = msg ? icon('alert', 'icon--sm') + esc(msg) : ''; const inp = $(`#${id}`); inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); return !msg; };
      $('[data-ok]').addEventListener('click', () => {
        const inv = invoices.find((x) => x.no === iSel.value);
        const amt = parseFloat($('#rp-a').value);
        const ok = [
          err('rp-t', tSel.value ? '' : 'Choose the tenant that paid.'),
          err('rp-i', iSel.value ? '' : 'Choose the invoice this payment settles.'),
          err('rp-a', !isNaN(amt) && amt > 0 ? (inv && Math.round(amt * 100) !== inv.cents ? 'Amount differs from the invoice. Record the exact amount received.' : '') : 'Enter the amount received.'),
          err('rp-r', $('#rp-r').value.trim().length >= 4 ? '' : 'Enter the bank or KHQR transaction ID (at least 4 characters).'),
          err('rp-d', $('#rp-d').value && $('#rp-d').value <= '2026-12-21' ? '' : 'Date is required and cannot be in the future.'),
        ].every(Boolean);
        if (!ok) { d.querySelector('[aria-invalid="true"]')?.focus(); return; }
        const t = inv.t; inv.st = 'paid';
        payments.unshift({ d: '21 Dec 2026', t, inv: inv.no, m: $('#rp-m').value, ref: $('#rp-r').value.trim(), by: D.me, cents: inv.cents });
        const s = sub(t.slug); const was = s && s.t.status; if (s && was === 'past_due') s.t.status = 'active';
        paintInv(); paintPay(); paintSubs(); u.closeLayer();
        if (location.hash.includes('/billing/record')) history.replaceState(null, '', '#/billing');
        u.toast(`Payment of ${usd(inv.cents)} recorded for ${t.name}${was === 'past_due' ? ' · now active' : ''}`);
      });
    }
    if (params[0] === 'record') recordDrawer();
    root.querySelector('.page-head__actions a[href="#/billing/record"]')?.addEventListener('click', (e) => { if (location.hash === '#/billing/record') { e.preventDefault(); recordDrawer(); } });
  },
});
