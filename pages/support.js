/* Support */
KDNG.css('support', `
.pg-support .sla{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap}
.pg-support .sla--breach{background:var(--danger-soft);color:var(--danger)}
.pg-support .sla--warn{background:var(--warning-soft);color:var(--warning)}
.pg-support .sla--ok{background:var(--surface-2,var(--bg));color:var(--text-2);border:1px solid var(--border)}
.pg-support .thread{display:flex;flex-direction:column;gap:12px}
.pg-support .msg{display:flex;gap:10px;max-width:92%}
.pg-support .msg--staff{align-self:flex-end;flex-direction:row-reverse}
.pg-support .msg__bubble{padding:10px 12px;border-radius:var(--radius);border:1px solid var(--border);background:var(--surface,var(--bg));font-size:13px;line-height:1.5}
.pg-support .msg--staff .msg__bubble{background:var(--brand-soft);border-color:transparent}
.pg-support .msg--note .msg__bubble{background:var(--warning-soft);border:1px dashed var(--warning)}
.pg-support .msg__meta{font-size:12px;color:var(--text-3);margin-bottom:2px}
.pg-support .tk-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:20px}
.pg-support .tk-side{border-left:1px solid var(--border);padding-left:16px;font-size:13px}
.pg-support .tk-side h3{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--text-3);margin:0 0 6px}
@media (max-width:860px){.pg-support .tk-layout{grid-template-columns:1fr}.pg-support .tk-side{border-left:0;padding-left:0}}
`);

KDNG.page('support', {
  title: 'Support',
  render(params, query) {
    const u = UI, { icon } = u;
    const tab = ['open', 'waiting', 'resolved'].includes(query.tab) ? query.tab : 'open';
    return `<div class="pg-support">
      ${u.pageHeader({ title: 'Support', desc: 'First-response targets by plan: Starter 24 h, Business 8 h, Premium 2 h.', actions: `${u.btn('Macros', { icon: 'list' })}${u.btn('New ticket', { variant: 'primary', icon: 'plus', attrs: { id: 'new-tk' } })}` })}
      <div class="stack" style="--gap:16px">
        <div id="sp-attn"></div>
        <div class="grid grid-4" id="sp-kpi"></div>
        <section class="card"><div class="card__head" style="padding-bottom:0;border-bottom:0" id="sp-tabs"></div><div class="card__body card__body--flush" id="sp-body"></div></section>
        <div id="sp-imp"></div>
      </div></div>`;
  },
  mount(root, params, query) {
    const u = UI, D = KDNG.data, { icon, esc, fmt } = u;
    const staffBy = (id) => D.findStaff(id);
    /* sla: minutes left (negative = breached), null = paused/closed */
    const T = (id, subject, slug, pr, ch, as, sla, upd, st, extra = {}) => ({ id, subject, t: D.findTenant(slug), pr, ch, as, sla, upd, st, ...extra });
    const tickets = [
      T(1042, 'KHQR payments not confirming', 'kampot-pepper-cafe', 'urgent', 'Telegram', 'st_05', -34, 6, 'open'),
      T(1043, 'Duplicate receipt numbers after reconnecting', 'kep-crab-shack', 'normal', 'Telegram', 'st_06', 150, 12, 'open'),
      T(1041, 'Receipt printer prints Khmer text as boxes', 'sovann-mart', 'high', 'Phone', 'st_06', 18, 22, 'open'),
      T(1040, 'Cannot transfer stock between branches', 'mekong-hardware', 'normal', 'Email', 'st_05', 96, 95, 'open'),
      T(1039, 'Add a 4th counter device', 'riverside-noodle', 'normal', 'Telegram', 'st_06', 210, 140, 'open'),
      T(1038, 'Sales report totals differ from cash drawer', 'bkk-pharmacy', 'high', 'Phone', 'st_05', 41, 33, 'open'),
      T(1037, 'Import products from Excel failed on row 214', 'sreypov-fashion', 'low', 'Email', 'st_06', 760, 410, 'open'),
      T(1036, 'Kitchen display not showing new orders', 'snv-seafood', 'high', 'Telegram', 'st_05', null, 55, 'waiting'),
      T(1035, 'Request invoice in Khmer for GDT filing', 'phsar-thmey-electronics', 'normal', 'Email', 'st_06', null, 300, 'waiting'),
      T(1034, 'Forgot owner PIN', 'angkor-fresh-bakery', 'normal', 'Phone', 'st_05', null, 1500, 'waiting'),
      T(1033, 'Sunmi T2 stuck on update screen', 'btb-rice-supply', 'high', 'Phone', 'st_06', null, 2900, 'resolved'),
      T(1032, 'How to set up KHQR static code per counter', 'ttp-books', 'low', 'Telegram', 'st_05', null, 4300, 'resolved'),
      T(1031, 'Loyalty points not applied to old customers', 'mekong-hardware', 'normal', 'Email', 'st_06', null, 5800, 'resolved'),
    ];
    const open = tickets.filter((x) => x.st === 'open'), breaching = open.filter((x) => x.sla < 0);
    const slaBadge = (x) => x.sla === null ? '<span class="muted small">Paused</span>' : x.sla < 0 ? `<span class="sla sla--breach">${icon('alert', 'icon--sm')}Breached ${-x.sla < 120 ? -x.sla + ' min' : Math.round(-x.sla / 60) + ' h'}</span>` : `<span class="sla ${x.sla <= 60 ? 'sla--warn' : 'sla--ok'}">${icon('clock', 'icon--sm')}${x.sla < 120 ? x.sla + ' min' : Math.round(x.sla / 60) + ' h'} left</span>`;
    const chIcon = { Telegram: 'send', Phone: 'phone', Email: 'mail' };

    root.querySelector('#sp-attn').innerHTML = u.callout('danger', `${breaching.length} ticket breached its SLA`, `<a href="#/support/1042"><strong>#1042 KHQR payments not confirming</strong></a> for Kampot Pepper Café (Premium, 2 h target). Four more tickets reach their target within the hour.`);
    root.querySelector('#sp-kpi').innerHTML = [
      u.kpi({ label: 'Open tickets', icon: 'inbox', value: open.length, delta: 16.7, invert: true, deltaLabel: 'vs last week' }),
      u.kpi({ label: 'Breaching SLA', icon: 'alert', value: breaching.length, tone: 'danger', foot: `${open.filter((x) => x.sla >= 0 && x.sla <= 60).length} more within 1 hour` }),
      u.kpi({ label: 'Avg first response', icon: 'clock', value: '1 h 12 min', delta: -9, invert: true, deltaLabel: 'vs last week' }),
      u.kpi({ label: 'CSAT (30 d)', icon: 'trend-up', value: '94%', delta: 2, deltaLabel: 'pts · 61 ratings' }),
    ].join('');

    const cnt = (s) => tickets.filter((x) => x.st === s).length;
    root.querySelector('#sp-tabs').innerHTML = u.tabs('sp', [{ id: 'open', label: 'Open', count: cnt('open') }, { id: 'waiting', label: 'Waiting on customer', count: cnt('waiting') }, { id: 'resolved', label: 'Resolved', count: cnt('resolved') }], ['open', 'waiting', 'resolved'].includes(query.tab) ? query.tab : 'open');
    const activeTab = ['open', 'waiting', 'resolved'].includes(query.tab) ? query.tab : 'open';
    const fstate = { q: '', pr: '' };
    function tbl(st) {
      const rows = tickets.filter((x) => x.st === st && (!fstate.pr || x.pr === fstate.pr) && (!fstate.q || (x.subject + x.t.name + x.id).toLowerCase().includes(fstate.q)));
      return u.table([
        { key: 'id', label: 'Ticket', sortable: true, render: (x) => `<span class="mono strong">#${x.id}</span>` },
        { key: 'subject', label: 'Subject', render: (x) => `<div class="strong">${esc(x.subject)}</div><div class="xs muted">${esc(x.t.name)} · ${esc(D.planName(x.t.plan))}</div>` },
        { key: 'pr', label: 'Priority', render: (x) => u.status(x.pr) },
        { key: 'ch', label: 'Channel', render: (x) => `<span class="row small" style="--gap:6px">${icon(chIcon[x.ch], 'icon--sm')}${esc(x.ch)}</span>` },
        { key: 'as', label: 'Assignee', render: (x) => `<span class="row" style="--gap:6px">${u.avatar(staffBy(x.as).name, 'sm')}<span class="small">${esc(staffBy(x.as).name.split(' ')[0])}</span></span>` },
        { key: 'sla', label: 'SLA', render: slaBadge },
        { key: 'upd', label: 'Updated', render: (x) => `<span class="small">${fmt.ago(x.upd)}</span>` },
        { key: 'm', label: '', cls: 'col-actions', render: (x) => `<button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-menu="${x.id}" aria-label="Actions for ticket #${x.id}" data-tip="Actions for ticket #${x.id}">${icon('more')}</button>` },
      ], rows, { id: 'tbl-' + st, compact: true, rowAttrs: (x) => ({ 'data-ticket': x.id, class: x.sla !== null && x.sla < 0 ? 'is-clickable' : '' }), emptyHtml: u.empty({ icon: 'inbox', title: 'No tickets here', body: 'Nothing matches this view.' }) });
    }
    function paint() {
      const toolbar = `<div class="toolbar">${u.searchInput('Search subject, tenant or #id', 'sp-q')}<select class="select input--sm" id="sp-pr" aria-label="Filter by priority" style="width:auto"><option value="">All priorities</option>${['urgent', 'high', 'normal', 'low'].map((p) => `<option ${p === fstate.pr ? 'selected' : ''}>${p}</option>`).join('')}</select><span class="grow"></span><span class="muted small">Sorted by SLA</span></div>`;
      root.querySelector('#sp-body').innerHTML = toolbar + ['open', 'waiting', 'resolved'].map((s) => u.tabPanel('sp', s, activeTabNow, tbl(s))).join('');
      const q = root.querySelector('#sp-q'); q.value = fstate.q;
      q.addEventListener('input', (e) => { fstate.q = e.target.value.trim().toLowerCase(); const pos = e.target.selectionStart; paint(); const n = root.querySelector('#sp-q'); n.focus(); n.setSelectionRange(pos, pos); });
      root.querySelector('#sp-pr').addEventListener('change', (e) => { fstate.pr = e.target.value; paint(); });
    }
    let activeTabNow = activeTab;
    paint();
    u.bindTabs(root, (t) => { activeTabNow = t; });

    /* ---------- impersonation log ---------- */
    const sessions = [
      ['Rachana Heng', 'riverside-noodle', 'Ticket #1029 · printer settings', '20 Dec 16:42', '12 min', 'Assisted'],
      ['Piseth Long', 'mekong-hardware', 'Owner consent via Telegram', '19 Dec 10:05', '8 min', 'Read-only'],
      ['Rachana Heng', 'sovann-mart', 'Ticket #1022 · stock mismatch', '17 Dec 14:30', '15 min', 'Assisted'],
      ['Vannak Chea', 'bkk-pharmacy', 'Ticket #1018 · restore verification', '15 Dec 09:12', '10 min', 'Read-only'],
    ];
    root.querySelector('#sp-imp').innerHTML = u.card({ title: 'Recent support sessions', sub: 'Impersonation needs owner consent or a ticket, shows a banner to the shop, expires in minutes, and is written to both audit logs.', flush: true,
      actions: `<a class="btn btn--ghost btn--sm" href="#/audit">Audit log${icon('arrow-right', 'icon--sm')}</a>`,
      body: u.table([
        { key: 'a', label: 'Staff', render: (s) => `<span class="row" style="--gap:6px">${u.avatar(s[0], 'sm')}<span class="small">${esc(s[0])}</span></span>` },
        { key: 't', label: 'Tenant', render: (s) => `<a href="#/tenants/${esc(s[1])}">${esc(D.findTenant(s[1]).name)}</a>` },
        { key: 'r', label: 'Reason / ticket', render: (s) => `<span class="small">${esc(s[2])}</span>` },
        { key: 's', label: 'Started', render: (s) => `<span class="small nowrap">${esc(s[3])} ICT</span>` },
        { key: 'd', label: 'Duration', render: (s) => `<span class="small">${esc(s[4])}</span>` },
        { key: 'm', label: 'Mode', render: (s) => u.badge(s[5], s[5] === 'Assisted' ? 'warning' : 'info') },
      ], sessions, { id: 'tbl-imp', compact: true }) });

    /* ---------- ticket drawer ---------- */
    const threads = {
      1042: [
        ['c', 'Lina Meas', 'Telegram', 'Today 09:12', 'សួស្តី! អតិថិជនស្កេន KHQR បង់ប្រាក់រួច ប៉ុន្តែ POS មិនបង្ហាញថា "បានទទួលប្រាក់" ទេ។ ចាប់ពីម៉ោង ៨ ព្រឹកមក។'],
        ['c', 'Lina Meas', 'Telegram', 'Today 09:14', 'Customers pay, money arrives in our ABA, but the counter keeps spinning. 6 sales waiting.'],
        ['s', 'Rachana Heng', '', 'Today 09:31', 'សូមអភ័យទោសចំពោះការរំខាន។ We are checking the Bakong callback for your shop now.'],
        ['n', 'Rachana Heng', '', 'Today 09:40', 'Bakong webhook to /v1/khqr/callback returning 401 since 07:58. Looks like merchant secret rotated on their side. Asked Dara (ops) to confirm in logs.'],
        ['c', 'Lina Meas', 'Telegram', 'Today 10:02', 'ឥឡូវនេះមានអតិថិជនរង់ចាំច្រើន សូមជួយបន្ទាន់ណា។'],
      ],
      1041: [['c', 'Sovann Keo', 'Phone', 'Today 08:40', 'Khmer product names print as empty boxes on the Sunmi receipt printer since the update.'], ['s', 'Piseth Long', '', 'Today 08:55', 'Thanks, we can reproduce on 1.8.2 with the 58 mm font setting. Checking.']],
    };
    const generic = (x) => [['c', x.t.owner, x.ch, `${fmt.ago(x.upd + 20)}`, `${x.subject}. Please help when you can.`], ['s', staffBy(x.as).name, '', `${fmt.ago(x.upd)}`, 'Thanks for reaching out. We are looking into this and will update you shortly.']];
    const macros = [['', 'Insert macro…'], ['ack', 'Acknowledged, investigating'], ['info', 'Ask for device logs'], ['khqr', 'KHQR: check Bakong merchant secret'], ['close', 'Resolved: confirm and close']];
    const macroText = { ack: 'សូមអរគុណ។ យើងកំពុងពិនិត្យបញ្ហានេះ ហើយនឹងប្រាប់ពីលទ្ធផលក្នុងពេលឆាប់ៗ។\nThanks, we are investigating and will update you soon.', info: 'Could you open Settings > About > Send diagnostic logs on the affected counter? It helps us find the cause faster.', khqr: 'Please confirm whether your Bakong merchant secret was changed recently. If so, we will update it on our side now.', close: 'We have fixed this. Please confirm payments now show as received. If all is well we will close the ticket.' };
    const priMenu = (x, btn) => u.menu(btn, ['urgent', 'high', 'normal', 'low'].map((p) => ({ label: p[0].toUpperCase() + p.slice(1), onClick: () => { x.pr = p; paint(); u.toast(`#${x.id} priority set to ${p}`); openTicket(x.id); } })));
    function openTicket(id) {
      const x = tickets.find((y) => y.id === +id); if (!x) return;
      const msgs = threads[x.id] || generic(x);
      const thread = msgs.map(([k, who, ch, when, text]) => `<div class="msg ${k === 's' ? 'msg--staff' : ''} ${k === 'n' ? 'msg--note' : ''}">${u.avatar(who, 'sm')}<div><div class="msg__meta"><strong>${esc(who)}</strong> · ${k === 'n' ? 'Internal note, hidden from customer' : k === 's' ? 'Staff reply' : 'via ' + esc(ch)} · ${esc(when)}</div><div class="msg__bubble" style="white-space:pre-wrap">${esc(text)}</div></div></div>`).join('');
      const errs = x.id === 1042 ? ['401 /v1/khqr/callback · 07:58', '401 /v1/khqr/callback · 08:03', 'Timeout bakong.poll · 08:10'] : x.id === 1041 ? ['Font glyph missing: Noto Sans Khmer 58mm'] : [];
      const body = `<div class="pg-support"><div class="tk-layout"><div class="stack" style="--gap:16px">
        <div class="row row--wrap" style="--gap:8px">${u.status(x.pr)}${slaBadge(x)}<span class="badge badge--outline">${icon(chIcon[x.ch], 'icon--sm')}${esc(x.ch)}</span><span class="small muted">Opened ${fmt.ago(x.upd + 90)}</span></div>
        <div class="thread" aria-label="Conversation">${thread}</div>
        <div class="stack" style="--gap:8px"><div class="row" style="--gap:8px"><label class="sr-only" for="tk-macro">Macro</label><select class="select input--sm" id="tk-macro" style="width:auto">${macros.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select><span class="muted small">Replies go back through ${esc(x.ch)}.</span></div>
          <label class="sr-only" for="tk-reply">Reply</label><textarea class="textarea" id="tk-reply" rows="4" placeholder="Write a reply in Khmer or English…"></textarea>
          <div class="row" style="--gap:8px">${u.btn('Send reply', { variant: 'primary', icon: 'send', attrs: { id: 'tk-send' } })}${u.btn('Add internal note', { icon: 'edit', attrs: { id: 'tk-note' } })}</div></div></div>
        <aside class="tk-side stack" style="--gap:16px" aria-label="Tenant context">
          <div><h3>Tenant</h3><a class="strong" href="#/tenants/${esc(x.t.slug)}">${esc(x.t.name)}</a><div class="muted">${esc(x.t.nameKm)}</div><div class="mt-2">${u.status(x.t.status)} <span class="badge badge--outline">${esc(D.planName(x.t.plan))}</span></div></div>
          <div>${[['Owner', esc(x.t.owner)], ['POS version', `<span class="tag">${esc(x.t.version)}</span>`], ['Last sync', fmt.ago(x.t.syncMins)], ['Devices', x.t.devices + ' in ' + x.t.shops + ' shops'], ['SLA target', esc(D.plans.find((p) => p.id === x.t.plan).support.split('·')[1].trim())]].map(([k, v]) => `<div class="key-value"><span>${k}</span><span>${v}</span></div>`).join('')}</div>
          <div><h3>Recent errors</h3>${errs.length ? `<div class="stack" style="--gap:6px">${errs.map((e) => `<a class="xs mono" href="#/logs?tenant=${esc(x.t.slug)}">${esc(e)}</a>`).join('')}</div>` : '<div class="muted small">No errors in the last 24 h.</div>'}<a class="small" href="#/logs">Open logs ${icon('arrow-right', 'icon--sm')}</a></div>
        </aside></div></div>`;
      const d = u.drawer({ title: `#${x.id} ${x.subject}`, sub: `${esc(x.t.name)} · assigned to ${esc(staffBy(x.as).name)}`, wide: true, body,
        foot: `${u.btn('Assign', { icon: 'user-plus', attrs: { id: 'a-as' } })}${u.btn('Priority', { icon: 'flag', iconRight: 'chevron-down', attrs: { id: 'a-pr' } })}${u.btn('Mark billable extra', { icon: 'dollar', attrs: { id: 'a-bill' } })}<span class="grow"></span>${u.btn('Start support session', { icon: 'eye', attrs: { id: 'a-sess' } })}${u.btn('Resolve', { variant: 'primary', icon: 'check', attrs: { id: 'a-res' } })}` });
      const $ = (s) => d.querySelector(s);
      $('#tk-macro').addEventListener('change', (e) => { if (macroText[e.target.value]) $('#tk-reply').value = macroText[e.target.value]; });
      $('#tk-send').addEventListener('click', () => { const v = $('#tk-reply').value.trim(); if (!v) { $('#tk-reply').setAttribute('aria-invalid', 'true'); $('#tk-reply').focus(); return u.toast('Write a reply first', { tone: 'danger' }); } (threads[x.id] = threads[x.id] || generic(x)).push(['s', D.me.name, '', 'Just now', v]); u.toast(`Reply sent to ${x.t.owner} via ${x.ch}`); openTicket(x.id); });
      $('#tk-note').addEventListener('click', () => { const v = $('#tk-reply').value.trim(); if (!v) return u.toast('Write a note first', { tone: 'danger' }); (threads[x.id] = threads[x.id] || generic(x)).push(['n', D.me.name, '', 'Just now', v]); u.toast('Internal note added'); openTicket(x.id); });
      $('#a-as').addEventListener('click', (e) => u.menu(e.currentTarget, D.staff.filter((s) => s.role === 'support' && s.status === 'active').map((s) => ({ label: s.name, onClick: () => { x.as = s.id; paint(); u.toast(`#${x.id} assigned to ${s.name}`); openTicket(x.id); } }))));
      $('#a-pr').addEventListener('click', (e) => priMenu(x, e.currentTarget));
      $('#a-bill').addEventListener('click', () => u.confirm({ title: `Mark #${x.id} as billable extra?`, confirmLabel: 'Mark billable', body: `<p class="small">Adds a one-off line item (on-site or custom work) to the next invoice for ${esc(x.t.name)}. Billing is notified.</p>` }));
      $('#a-res').addEventListener('click', () => u.confirm({ title: `Resolve #${x.id}?`, confirmLabel: 'Resolve ticket', body: `<p class="small">${esc(x.t.owner)} gets a satisfaction survey by ${esc(x.ch)}. The ticket can be reopened by replying.</p>`, onConfirm: () => { x.st = 'resolved'; x.sla = null; paint(); } }));
      $('#a-sess').addEventListener('click', () => {
        const m = u.modal({ title: `Start support session: ${x.t.name}`, tone: 'warning', icon: 'eye', body: `<div class="stack" style="--gap:12px">
          <div class="small">Consent source: <strong>Ticket #${x.id}</strong> (customer asked for help). The shop sees a banner for the whole session and both audit logs record it.</div>
          ${u.field({ label: 'Duration', id: 'ss-d', options: [{ value: '15', label: '15 minutes' }, { value: '30', label: '30 minutes' }] })}
          ${u.field({ label: 'Mode', id: 'ss-m', options: [{ value: 'ro', label: 'Read-only: view screens and settings' }, { value: 'as', label: 'Assisted: may change settings, never void or refund sales' }] })}</div>`,
          foot: `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Start session', { variant: 'primary', attrs: { 'data-ok': true } })}` });
        m.querySelector('[data-ok]').addEventListener('click', () => { const mins = +m.querySelector('#ss-d').value; u.closeLayer(); KDNG.startImpersonation(x.t, mins); });
      });
    }

    root.addEventListener('click', (e) => {
      const mn = e.target.closest('[data-row-menu]');
      if (mn) { const x = tickets.find((y) => y.id === +mn.dataset.rowMenu); return u.menu(mn, [{ label: 'Open ticket', icon: 'eye', onClick: () => openTicket(x.id) }, { label: 'Assign to me', icon: 'user-check', onClick: () => { x.as = 'st_05'; paint(); u.toast(`#${x.id} assigned to Rachana Heng`); } }, { label: 'Change priority', icon: 'flag', onClick: () => priMenu(x, mn) }, 'sep', { label: 'Resolve', icon: 'check', onClick: () => u.confirm({ title: `Resolve #${x.id}?`, confirmLabel: 'Resolve ticket', onConfirm: () => { x.st = 'resolved'; x.sla = null; paint(); } }) }]); }
      const tr = e.target.closest('tr[data-ticket]'); if (tr && !e.target.closest('button,a,input,select')) openTicket(tr.dataset.ticket);
    });
    root.querySelector('#new-tk')?.addEventListener('click', () => u.toast('Ticket form opens in the shared inbox (not in this mockup)'));
    if (params[0] && /^\d+$/.test(params[0])) openTicket(params[0]);
  },
});
