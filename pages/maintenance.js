/* Maintenance: planned windows, tenant announcements, platform kill switches, cron jobs. */
(function () {
  KDNG.css('maintenance', `
.pg-maintenance [hidden] { display: none !important; }
.pg-maintenance fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
.pg-maintenance .win-meta { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: var(--fs-sm); color: var(--text-2); }
.pg-maintenance .win-meta span { display: inline-flex; align-items: center; gap: 6px; }
.pg-maintenance .banner-preview { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: var(--r); background: var(--warning-soft); color: var(--text); border: 1px solid color-mix(in srgb, var(--warning) 35%, transparent); }
.pg-maintenance .banner-preview p { margin: 0; font-size: var(--fs-sm); line-height: 1.5; }
.pg-maintenance .banner-preview [lang="km"] { font-family: "Kantumruy Pro", system-ui, sans-serif; font-size: var(--fs-md); }
.pg-maintenance .kill-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.pg-maintenance .kill-card.is-on { border-color: color-mix(in srgb, var(--danger) 50%, var(--border)); }
.pg-maintenance .kill-card h2 { font-size: 15px; font-weight: 600; margin: 0; }
.pg-maintenance .kill-card .dl { grid-template-columns: 120px minmax(0, 1fr); gap: 8px 12px; font-size: var(--fs-sm); margin-top: 14px; }
.pg-maintenance .km-sub { font-family: "Kantumruy Pro", system-ui, sans-serif; }
@media (max-width: 1200px) { .pg-maintenance .kill-grid { grid-template-columns: 1fr; } }
`);

  const u = window.UI; const { esc, fmt, icon } = u;
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const NOW = Date.UTC(2026, 11, 21, 15, 0); /* Monday 21 Dec 2026, 15:00 ICT. Matches the Overview page. */
  const pad = (n) => String(n).padStart(2, '0');
  const parseLocal = (s) => {
    const [d, t = '00:00'] = String(s || '').split('T');
    const [y, m, dd] = d.split('-').map(Number); const [hh, mm] = t.split(':').map(Number);
    return { y, m, dd, hh, mm, ms: Date.UTC(y, m - 1, dd, hh, mm) };
  };
  const dayLabel = (ms) => { const d = new Date(ms); return `${DOW[d.getUTCDay()]} ${pad(d.getUTCDate())} ${MON[d.getUTCMonth()]}`; };
  const hm = (ms) => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const windowText = (s, e) => {
    const a = parseLocal(s).ms, b = parseLocal(e).ms;
    if (Number.isNaN(a) || Number.isNaN(b)) return 'Set start and end';
    return dayLabel(a) === dayLabel(b) ? `${dayLabel(a)} ${hm(a)}–${hm(b)} ICT` : `${dayLabel(a)} ${hm(a)} → ${dayLabel(b)} ${hm(b)} ICT`;
  };
  const atText = (ms) => `${dayLabel(ms)} ${hm(ms)} ICT`;
  const inText = (ms) => { const diff = ms - NOW; const d = Math.floor(diff / 864e5), h = Math.floor((diff % 864e5) / 36e5); return d > 0 ? `${d} d ${h} h` : `${h} h`; };

  const IMPACT = {
    'no impact': { tone: 'outline', text: 'POS and admin keep working.' },
    degraded: { tone: 'warning', text: 'Admin and sync are slower. POS keeps selling and sync queues on the device.' },
    'read-only': { tone: 'info', text: 'Writes are blocked. Shops keep selling offline and sync resumes afterwards.' },
    'full outage': { tone: 'danger', text: 'Admin and sync are unavailable. Shops sell offline and sync when service returns.' },
  };
  const impactBadge = (k) => u.badge(k.charAt(0).toUpperCase() + k.slice(1), IMPACT[k].tone);
  const WSTAT = { scheduled: ['Scheduled', 'info'], 'in progress': ['In progress', 'warning'], completed: ['Completed', 'success'], cancelled: ['Cancelled', 'outline'] };
  const statBadge = (k) => u.badge(WSTAT[k][0], WSTAT[k][1], { dot: k === 'in progress' || k === 'scheduled' });

  /* ---------- data (page-local) ---------- */
  const WINDOWS = [
    { id: 'mw_41', title: 'PostgreSQL minor upgrade 16.4 → 16.6', services: ['API', 'Sync', 'Admin'], start: '2026-12-27T02:00', end: '2026-12-27T02:30', impact: 'degraded', tenants: 'All tenants', notify: 'Banner, Telegram, email', status: 'scheduled', owner: 'Dara Kim' },
    { id: 'mw_40', title: 'MCP gateway TLS certificate rotation', services: ['MCP'], start: '2026-12-21T18:30', end: '2026-12-21T19:30', impact: 'degraded', tenants: 'Premium (19)', notify: 'Banner', status: 'in progress', owner: 'Kimheng Tan' },
    { id: 'mw_39', title: 'Admin console redeploy with 1.8 layout', services: ['Admin'], start: '2026-12-15T01:30', end: '2026-12-15T01:45', impact: 'read-only', tenants: 'All tenants', notify: 'Banner, Telegram', status: 'completed', owner: 'Sreyneang Phan' },
    { id: 'mw_38', title: 'Bakong reconciliation index rebuild', services: ['KHQR'], start: '2026-12-12T23:00', end: '2026-12-12T23:20', impact: 'no impact', tenants: 'KHQR shops (96)', notify: 'Banner', status: 'completed', owner: 'Dara Kim' },
    { id: 'mw_37', title: 'Sync service rolling restart for 1.8.2 hotfix', services: ['Sync'], start: '2026-12-08T01:30', end: '2026-12-08T01:45', impact: 'degraded', tenants: 'All tenants', notify: 'Banner, Telegram, email', status: 'completed', owner: 'Vuthy Sok' },
    { id: 'mw_36', title: 'Webhook dispatcher move to new queue', services: ['Webhooks'], start: '2026-11-29T02:00', end: '2026-11-29T03:00', impact: 'degraded', tenants: 'Premium (19)', notify: 'Email', status: 'cancelled', owner: 'Kimheng Tan' },
  ];

  const ANNOUNCEMENTS = [
    { id: 'an_12', title: 'Stock take on 31 Dec: close the day by 20:00 ICT', km: 'ការរាប់ស្តុកថ្ងៃទី៣១ ធ្នូ៖ បិទការងារមុន ២០:០០ ICT', audience: 'All tenants', channels: 'In-app, email', when: '18 Dec 2026, 09:00', reach: 109, read: 71, status: 'sent' },
    { id: 'an_11', title: 'KHQR payments are back after a 6-minute Bakong delay', km: 'ការទូទាត់ KHQR ត្រឡប់មកវិញហើយ បន្ទាប់ពីពន្យារ ៦ នាទី', audience: 'KHQR shops', channels: 'In-app', when: '12 Dec 2026, 23:40', reach: 96, read: 84, status: 'sent' },
    { id: 'an_10', title: 'Table and kitchen ordering is open for Premium beta', km: 'ការបញ្ជាទិញតាមតុ និងផ្ទាំងចុងភៅ បើកសម្រាប់ពិសោធន៍ Premium', audience: 'Premium (19)', channels: 'In-app, email', when: '02 Dec 2026, 10:15', reach: 19, read: 63, status: 'sent' },
    { id: 'an_13', title: 'Year-end licence renewal reminder', km: 'ការរំលឹកការបន់ស្រាលអាជ្ញាប័ណ្ណចុងឆ្នាំ', audience: 'Business and Premium', channels: 'In-app, email', when: 'Sun 27 Dec 2026, 09:00 ICT', reach: 0, read: 0, status: 'scheduled' },
    { id: 'an_14', title: 'Receipt footer change for 80 mm printers', km: '', audience: 'Specific tenants (3)', channels: 'In-app', when: 'Not sent', reach: 0, read: 0, status: 'draft' },
  ];
  const ANN_STAT = { sent: ['Sent', 'success'], scheduled: ['Scheduled', 'info'], draft: ['Draft', 'outline'] };

  const KILL = [
    { id: 'readonly', name: 'Read-only mode (platform)', desc: 'Blocks writes in the admin API, sync and billing. Shops keep selling offline and queue changes on the device.', blast: 'All 123 tenants and 538 devices.', by: 'Dara Kim', when: '18 Dec 2026', on: false },
    { id: 'signups', name: 'Disable new sign-ups and trials', desc: 'Closes the public sign-up page and blocks new trial starts. Existing tenants and running trials are not affected.', blast: 'New sign-ups and trial starts only.', by: 'Sreyneang Phan', when: '2 Nov 2026', on: false },
    { id: 'sync', name: 'Pause sync ingestion', desc: 'The sync service stops accepting batches. POS queues sales locally until ingestion resumes.', blast: '538 devices across 109 active tenants. Reports stop updating within minutes. Offline queues last up to 14 days.', by: 'Vuthy Sok', when: '8 Dec 2026', on: false },
    { id: 'khqr', name: 'Disable KHQR payments', desc: 'Stops creating new Bakong KHQR codes. Payments already scanned still reconcile.', blast: 'About 96 shops that accept KHQR. Cash and card sales are not affected.', by: 'Bopha Ouk', when: '5 Oct 2026', on: false },
    { id: 'mcp', name: 'Disable MCP gateway', desc: 'Stops AI assistant tool calls for every tenant. Calls return an error the assistant can show to the user.', blast: '19 Premium tenants with MCP access.', by: 'Kimheng Tan', when: '9 Dec 2026', on: false },
    { id: 'webhooks', name: 'Disable outbound webhooks', desc: 'Stops delivery of webhook events to tenant endpoints. Events queue and retry for 24 h, then drop.', blast: '22 tenants with webhook subscriptions.', by: 'Dara Kim', when: '30 Sep 2026', on: false },
  ];

  const JOBS = [
    { id: 'renew', name: 'Subscription renewals', desc: 'Charges due invoices and moves overdue tenants to past due.', cron: '5 0 * * *', human: 'Daily at 00:05 ICT', last: 895, dur: '1 m 42 s', status: 'succeeded', next: '22 Dec 2026, 00:05 ICT', paused: false },
    { id: 'rollup', name: 'Report rollups', desc: 'Builds hourly sales aggregates for the Reports screen.', cron: '0 * * * *', human: 'Hourly, at minute 0', last: 60, dur: '38 min', status: 'degraded', next: '21 Dec 2026, 16:00 ICT', paused: false },
    { id: 'backup', name: 'Backup verify', desc: 'Restores last night’s backup to scratch and checks row counts.', cron: '0 2 * * *', human: 'Daily at 02:00 ICT', last: 780, dur: '14 m 9 s', status: 'failed', next: '22 Dec 2026, 02:00 ICT', paused: false },
    { id: 'licence', name: 'Licence refresh push', desc: 'Pushes refreshed signed licence tokens to active devices.', cron: '*/30 * * * *', human: 'Every 30 min', last: 30, dur: '6 s', status: 'succeeded', next: '21 Dec 2026, 15:30 ICT', paused: false },
    { id: 'khqr', name: 'KHQR reconciliation', desc: 'Matches Bakong settlement records to POS payments.', cron: '*/10 * * * *', human: 'Every 10 min', last: 10, dur: '4 s', status: 'succeeded', next: '21 Dec 2026, 15:00 ICT', paused: false },
    { id: 'metering', name: 'Usage metering', desc: 'Counts devices, products and storage per tenant for plan limits.', cron: '15 * * * *', human: 'Hourly, at minute 15', last: 45, dur: '2 m 3 s', status: 'succeeded', next: '21 Dec 2026, 16:15 ICT', paused: false },
  ];

  const S = {
    win: { q: '', st: 'all', im: 'all' },
    ann: { q: '', st: 'all' },
    jobs: { q: '', st: 'all' },
  };
  const slots = {};

  /* ---------- windows ---------- */
  const winRows = () => {
    const q = S.win.q.trim().toLowerCase();
    return WINDOWS.filter((w) => (S.win.st === 'all' || w.status === S.win.st) && (S.win.im === 'all' || w.impact === S.win.im) && (!q || w.title.toLowerCase().includes(q) || w.services.join(' ').toLowerCase().includes(q)))
      .sort((a, b) => parseLocal(b.start).ms - parseLocal(a.start).ms);
  };
  const winTable = () => {
    const rows = winRows();
    const cols = [
      { key: 'title', label: 'Window', render: (w) => `<div class="cell-primary"><div><div class="cell-primary__title">${esc(w.title)}</div><div class="cell-primary__sub">${esc(w.services.join(' · '))} · owner ${esc(w.owner)}</div></div></div>` },
      { key: 'when', label: 'When (ICT)', render: (w) => `<span class="small nowrap">${esc(windowText(w.start, w.end))}</span>` },
      { key: 'tenants', label: 'Tenants', render: (w) => `<span class="small">${esc(w.tenants)}</span>` },
      { key: 'impact', label: 'Impact', render: (w) => impactBadge(w.impact) },
      { key: 'notify', label: 'Notify', render: (w) => `<span class="small text-2">${esc(w.notify)}</span>` },
      { key: 'status', label: 'Status', render: (w) => statBadge(w.status) },
      { key: 'more', label: '', cls: 'col-actions', render: (w) => u.btn(`Actions for ${w.title}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-wmenu': w.id } }) },
    ];
    return `<div class="bulkbar-wrap">${u.table(cols, rows, {
      id: 'win-tbl', selectable: true,
      emptyHtml: u.empty({ icon: 'calendar', title: 'No windows match', body: 'Clear the filters or schedule a new window.' }),
      footer: u.pagination(rows.length ? 1 : 0, rows.length, rows.length),
    })}</div>`;
  };
  const winToolbar = () => `<div class="toolbar">${u.searchInput('Search windows or services…', 'win-q')}
    <label class="sr-only" for="win-st">Status</label><select class="select select--sm" id="win-st" style="width:auto">${[['all', 'All statuses'], ['scheduled', 'Scheduled'], ['in progress', 'In progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled']].map(([v, l]) => `<option value="${v}" ${S.win.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label class="sr-only" for="win-im">Impact</label><select class="select select--sm" id="win-im" style="width:auto">${[['all', 'All impacts'], ['no impact', 'No impact'], ['degraded', 'Degraded'], ['read-only', 'Read-only'], ['full outage', 'Full outage']].map(([v, l]) => `<option value="${v}" ${S.win.im === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="grow"></span><span class="small muted">Newest first</span></div>`;

  /* ---------- announcements ---------- */
  const annRows = () => {
    const q = S.ann.q.trim().toLowerCase();
    return ANNOUNCEMENTS.filter((a) => (S.ann.st === 'all' || a.status === S.ann.st) && (!q || a.title.toLowerCase().includes(q) || a.km.includes(q)));
  };
  const annTable = () => {
    const rows = annRows();
    const cols = [
      { key: 'title', label: 'Message', render: (a) => `<div class="cell-primary"><div><div class="cell-primary__title">${esc(a.title)}</div>${a.km ? `<div class="cell-primary__sub km-sub" lang="km">${esc(a.km)}</div>` : '<div class="cell-primary__sub">No Khmer text yet</div>'}</div></div>` },
      { key: 'aud', label: 'Audience', render: (a) => `<span class="small">${esc(a.audience)}</span>` },
      { key: 'ch', label: 'Channel', render: (a) => `<span class="small text-2">${esc(a.channels)}</span>` },
      { key: 'when', label: 'Sent or scheduled', render: (a) => `<span class="small nowrap">${esc(a.when)}</span>` },
      { key: 'reach', label: 'Reach', num: true, render: (a) => `<span class="num">${a.status === 'sent' ? fmt.num(a.reach) : '—'}</span>` },
      { key: 'read', label: 'Read', render: (a) => a.status === 'sent' ? `<div class="row" style="--gap:8px;min-width:130px">${u.progress(a.read, 'info').replace('class="progress"', 'class="progress" style="flex:1"')}<span class="small num">${a.read}%</span></div>` : '<span class="muted small">—</span>' },
      { key: 'status', label: 'Status', render: (a) => u.badge(ANN_STAT[a.status][0], ANN_STAT[a.status][1], { dot: a.status === 'scheduled' }) },
      { key: 'more', label: '', cls: 'col-actions', render: (a) => u.btn(`Actions for ${a.title}`, { variant: 'ghost', size: 'sm', icon: 'more', iconOnly: true, attrs: { 'data-amenu': a.id } }) },
    ];
    return u.table(cols, rows, {
      id: 'ann-tbl', compact: true,
      emptyHtml: u.empty({ icon: 'megaphone', title: 'No announcements here', body: 'Send one to all tenants or a plan.' }),
      footer: u.pagination(rows.length ? 1 : 0, rows.length, rows.length),
    });
  };
  const annToolbar = () => `<div class="toolbar">${u.searchInput('Search messages…', 'ann-q')}
    <label class="sr-only" for="ann-st">Status</label><select class="select select--sm" id="ann-st" style="width:auto">${[['all', 'All statuses'], ['sent', 'Sent'], ['scheduled', 'Scheduled'], ['draft', 'Drafts']].map(([v, l]) => `<option value="${v}" ${S.ann.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="grow"></span>${u.btn('New announcement', { variant: 'primary', size: 'sm', icon: 'megaphone', attrs: { id: 'ann-new' } })}</div>`;

  /* ---------- kill switches ---------- */
  const killGrid = () => `<div class="kill-grid">${KILL.map((k) => `
    <section class="card kill-card ${k.on ? 'is-on' : ''}" aria-labelledby="ks-h-${k.id}"><div class="card__body">
      <div class="row row--between" style="align-items:flex-start;gap:16px">
        <div style="min-width:0"><h2 id="ks-h-${k.id}">${esc(k.name)}</h2><p class="small muted" style="margin:6px 0 0">${esc(k.desc)}</p></div>
        ${u.switchEl({ id: 'ks-' + k.id, checked: k.on, label: k.on ? 'On' : 'Off', srLabel: k.name })}
      </div>
      <dl class="dl">
        <dt>Blast radius</dt><dd>${esc(k.blast)}</dd>
        <dt>Last changed</dt><dd>${esc(k.by)} · ${esc(k.when)}</dd>
      </dl>
    </div></section>`).join('')}</div>`;
  const killState = () => KILL.filter((k) => k.on).length;

  /* ---------- scheduled jobs ---------- */
  const jobRows = () => {
    const q = S.jobs.q.trim().toLowerCase();
    return JOBS.filter((j) => (!q || j.name.toLowerCase().includes(q) || j.cron.includes(q)) && (S.jobs.st === 'all' || (S.jobs.st === 'paused' ? j.paused : j.status === S.jobs.st && !j.paused)));
  };
  const jobTable = () => {
    const rows = jobRows();
    const cols = [
      { key: 'name', label: 'Job', render: (j) => `<div class="cell-primary"><div><div class="cell-primary__title">${esc(j.name)}</div><div class="cell-primary__sub">${esc(j.desc)}</div></div></div>` },
      { key: 'cron', label: 'Schedule', render: (j) => `<div class="mono small">${esc(j.cron)}</div><div class="small muted">${esc(j.human)}</div>` },
      { key: 'last', label: 'Last run', render: (j) => `<span class="small nowrap">${fmt.ago(j.last)}</span>` },
      { key: 'dur', label: 'Duration', render: (j) => `<span class="mono small">${esc(j.dur)}</span>` },
      { key: 'status', label: 'Status', render: (j) => j.paused ? u.status('paused') : u.status(j.status) },
      { key: 'next', label: 'Next run', render: (j) => `<span class="small nowrap">${j.paused ? 'Paused' : esc(j.next)}</span>` },
      { key: 'act', label: 'Actions', cls: 'nowrap', render: (j) => `<div class="row" style="--gap:6px">${u.btn('Run now', { size: 'sm', icon: 'play', attrs: { 'data-run': j.id } })}${u.btn(j.paused ? 'Resume' : 'Pause', { size: 'sm', variant: 'ghost', icon: j.paused ? 'play' : 'pause', attrs: { 'data-pausejob': j.id } })}</div>` },
    ];
    return u.table(cols, rows, {
      id: 'jobs-tbl', compact: true,
      emptyHtml: u.empty({ icon: 'clock', title: 'No jobs match', body: 'Clear the search or the status filter.' }),
      footer: u.pagination(rows.length ? 1 : 0, rows.length, rows.length),
    });
  };
  const jobToolbar = () => `<div class="toolbar">${u.searchInput('Search jobs or cron…', 'jobs-q')}
    <label class="sr-only" for="jobs-st">Status</label><select class="select select--sm" id="jobs-st" style="width:auto">${[['all', 'All statuses'], ['succeeded', 'Succeeded'], ['degraded', 'Degraded'], ['failed', 'Failed'], ['paused', 'Paused']].map(([v, l]) => `<option value="${v}" ${S.jobs.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="grow"></span><span class="small muted">Times are ICT</span></div>`;

  /* ---------- actions ---------- */
  function openSwitchConfirm(k, sw) {
    u.confirm({
      title: `Turn on “${k.name}”?`, danger: true, reason: true, confirmLabel: 'Turn on',
      body: `<p style="margin:0">${esc(k.desc)}</p>${u.callout('danger', 'Blast radius', esc(k.blast))}<p class="small muted" style="margin:0">Turning it off again restores the previous behaviour. The reason is saved to the audit log.</p>`,
      onConfirm: () => { k.on = true; rerenderKill(); },
    });
    if (sw) sw.checked = false;
  }
  function setKill(k, on) {
    if (on) { openSwitchConfirm(k); return; }
    k.on = false; rerenderKill();
    u.toast(`${k.name} is off`, { undo: () => openSwitchConfirm(k) });
  }
  function rerenderKill() { if (slots.kill) { slots.kill.innerHTML = killGrid(); bindKill(); } updateKillCount(); }
  function updateKillCount() { const el = document.getElementById('kill-count'); if (el) el.textContent = `${killState()} of ${KILL.length} on`; }
  function bindKill() {
    slots.kill.querySelectorAll('input[type=checkbox][id^="ks-"]').forEach((sw) => sw.addEventListener('change', () => {
      const k = KILL.find((x) => 'ks-' + x.id === sw.id);
      const want = sw.checked; sw.checked = !want;
      setKill(k, want);
    }));
  }

  function openSchedule() {
    const foot = `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Save as draft', { attrs: { id: 'sm-draft' } })}${u.btn('Schedule window', { variant: 'primary', icon: 'calendar', attrs: { id: 'sm-go' } })}`;
    const svc = ['API', 'Sync', 'Admin', 'KHQR', 'Webhooks', 'MCP'];
    const body = `<div class="pg-maintenance"><form id="sm-form" novalidate>
      <div class="stack" style="--gap:20px">
        <div class="form-grid">
          <div class="field full"><label for="sm-title">Title (English)<span class="req" aria-hidden="true">*</span></label>
            <input class="input" id="sm-title" value="PostgreSQL minor upgrade 16.4 → 16.6" required><span class="hint">Shown as the banner headline in every POS.</span></div>
          <div class="field full"><label for="sm-title-km">Title (Khmer)</label>
            <input class="input" id="sm-title-km" lang="km" value="ធ្វើឲ្យទាន់សម័យ PostgreSQL 16.4 → 16.6"><span class="hint">Optional, but shops read the Khmer banner first.</span></div>
        </div>
        <fieldset><legend class="label" style="margin-bottom:8px">Affected services</legend>
          <div class="row row--wrap" style="--gap:18px">${svc.map((s) => `<label class="checkbox"><input type="checkbox" value="${s}" ${['API', 'Sync', 'Admin'].includes(s) ? 'checked' : ''}> ${s}</label>`).join('')}</div>
        </fieldset>
        <div class="form-grid">
          <div class="field"><label for="sm-start">Start (ICT)<span class="req" aria-hidden="true">*</span></label><input class="input" type="datetime-local" id="sm-start" value="2026-12-27T02:00"></div>
          <div class="field"><label for="sm-end">End (ICT)<span class="req" aria-hidden="true">*</span></label><input class="input" type="datetime-local" id="sm-end" value="2026-12-27T02:30"><span class="hint" id="sm-end-h">Asia/Phnom_Penh, UTC+7</span></div>
        </div>
        <div class="form-grid">
          <div class="field"><label for="sm-tenants">Affected tenants</label>
            <select class="select" id="sm-tenants"><option value="all">All tenants (123)</option><option value="region">By region</option><option value="specific">Specific tenants</option></select></div>
          <div class="field"><label for="sm-impact">Impact mode</label>
            <select class="select" id="sm-impact"><option value="no impact">No impact</option><option value="degraded" selected>Degraded</option><option value="read-only">Read-only</option><option value="full outage">Full outage</option></select>
            <span class="hint" id="sm-impact-h">${esc(IMPACT.degraded.text)}</span></div>
          <div class="field full" id="sm-region-wrap" hidden><label for="sm-region">Region</label>
            <select class="select" id="sm-region"><option>Phnom Penh</option><option>Siem Reap</option><option>Battambang</option><option>Preah Sihanouk</option><option>Kampot</option></select></div>
          <div class="field full" id="sm-specific-wrap" hidden><label for="sm-specific">Tenant slugs</label>
            <textarea class="textarea input--mono" id="sm-specific" rows="2" placeholder="sovann-mart, kampot-pepper-cafe"></textarea><span class="hint">Comma-separated slugs from Tenants.</span></div>
        </div>
        <fieldset><legend class="label" style="margin-bottom:8px">Notify via</legend>
          <div class="row row--wrap" style="--gap:18px">
            <label class="checkbox"><input type="checkbox" checked> In-POS banner</label>
            <label class="checkbox"><input type="checkbox" checked> Telegram (#kdng-ops)</label>
            <label class="checkbox"><input type="checkbox"> SMS to owners</label>
            <label class="checkbox"><input type="checkbox" checked> Email to owners</label>
          </div>
          <div class="field" style="margin-top:12px;max-width:260px"><label for="sm-lead">Lead time</label>
            <select class="select" id="sm-lead"><option value="1440">24 h before</option><option value="120">2 h before</option><option value="30">30 min before</option></select></div>
        </fieldset>
        <div class="field"><span class="label">Live preview of the in-POS banner</span>
          <div class="banner-preview" role="region" aria-label="Banner preview" style="margin-top:6px">
            ${icon('alert')}
            <div class="stack" style="--gap:6px;min-width:0">
              <p class="strong" id="sm-prev-en">Scheduled maintenance: PostgreSQL minor upgrade 16.4 → 16.6 · Sun 27 Dec 02:00–02:30 ICT · POS keeps selling offline.</p>
              <p lang="km" id="sm-prev-km">ការថែទាំតាមកាលវិភាគ៖ ធ្វើឲ្យទាន់សម័យ PostgreSQL 16.4 → 16.6 · Sun 27 Dec 02:00–02:30 ICT · POS នៅតែអាចលក់បានពេលគ្មានអ៊ីនធឺណិត។</p>
            </div>
          </div>
        </div>
      </div></form></div>`;
    const el = u.drawer({ title: 'Schedule maintenance', sub: 'Shops see the banner ahead of time. Times are ICT.', body, foot, wide: true });
    const $ = (s) => el.querySelector(s);
    const preview = () => {
      const t = $('#sm-title').value.trim() || 'Untitled window';
      const tk = $('#sm-title-km').value.trim() || t;
      const win = windowText($('#sm-start').value, $('#sm-end').value);
      $('#sm-prev-en').textContent = `Scheduled maintenance: ${t} · ${win} · POS keeps selling offline.`;
      $('#sm-prev-km').textContent = `ការថែទាំតាមកាលវិភាគ៖ ${tk} · ${win} · POS នៅតែអាចលក់បានពេលគ្មានអ៊ីនធឺណិត។`;
      const s = parseLocal($('#sm-start').value).ms, e = parseLocal($('#sm-end').value).ms;
      const endErr = !Number.isNaN(s) && !Number.isNaN(e) && e <= s;
      const endEl = $('#sm-end'); endEl.toggleAttribute('aria-invalid', endErr); if (endErr) endEl.setAttribute('aria-invalid', 'true'); else endEl.removeAttribute('aria-invalid');
      $('#sm-end-h').textContent = endErr ? 'End must be after start.' : 'Asia/Phnom_Penh, UTC+7';
      $('#sm-end-h').className = endErr ? 'error-text' : 'hint';
    };
    ['#sm-title', '#sm-title-km', '#sm-start', '#sm-end'].forEach((s) => $(s).addEventListener('input', preview));
    $('#sm-tenants').addEventListener('change', (e) => { $('#sm-region-wrap').hidden = e.target.value !== 'region'; $('#sm-specific-wrap').hidden = e.target.value !== 'specific'; });
    $('#sm-impact').addEventListener('change', (e) => { $('#sm-impact-h').textContent = IMPACT[e.target.value].text; });
    $('#sm-go').addEventListener('click', () => {
      const s = parseLocal($('#sm-start').value), e = parseLocal($('#sm-end').value);
      if (!$('#sm-title').value.trim()) { $('#sm-title').focus(); u.toast('Add a title before scheduling', { tone: 'danger' }); return; }
      if (Number.isNaN(s.ms) || Number.isNaN(e.ms) || e.ms <= s.ms) { $('#sm-end').focus(); u.toast('End must be after the start time', { tone: 'danger' }); return; }
      const impact = $('#sm-impact').value, title = $('#sm-title').value.trim();
      const lead = +$('#sm-lead').value * 6e4;
      const msg = `${title} is scheduled for ${windowText($('#sm-start').value, $('#sm-end').value)}. Banner goes out ${atText(s.ms - lead)}.`;
      if (impact === 'full outage') {
        u.confirm({ title: 'Schedule a full outage?', danger: false, confirmLabel: 'Schedule outage',
          body: `${u.callout('danger', 'Admin and sync are down for the whole window', 'Shops keep selling offline and sync when service returns. The banner reaches every tenant.')}<p class="small muted" style="margin:0">${esc(msg)}</p>`,
          onConfirm: () => {} });
        return;
      }
      u.closeLayer();
      u.toast(msg);
    });
    $('#sm-draft').addEventListener('click', () => { u.closeLayer(); u.toast('Saved as draft. Nothing is sent to shops.'); });
    preview();
  }

  function openComposer() {
    const foot = `${u.btn('Cancel', { attrs: { 'data-close': true } })}${u.btn('Save draft', { attrs: { id: 'an-draft' } })}${u.btn('Send now', { variant: 'primary', icon: 'send', attrs: { id: 'an-go' } })}`;
    const body = `<div class="pg-maintenance"><form id="an-form" novalidate><div class="form-grid">
      <div class="field full"><label for="an-title">Title (English)<span class="req" aria-hidden="true">*</span></label><input class="input" id="an-title" placeholder="e.g. Stock take on 31 Dec"></div>
      <div class="field"><label for="an-aud">Audience</label>
        <select class="select" id="an-aud"><option value="all">All active tenants (109)</option><option value="plan">By plan</option><option value="region">By region</option><option value="specific">Specific tenants</option></select></div>
      <fieldset class="field"><span class="label" style="margin-bottom:-2px">Channel</span>
        <div class="row row--wrap" style="--gap:16px;margin-top:6px"><label class="checkbox"><input type="checkbox" checked> In-app banner</label><label class="checkbox"><input type="checkbox"> Email to owners</label></div></fieldset>
      <div class="field full"><label for="an-en">Message (English)</label><textarea class="textarea" id="an-en" rows="4" placeholder="What changed, what the shop needs to do, and by when."></textarea><span class="hint" id="an-en-h">Under 280 characters so it fits the POS banner.</span></div>
      <div class="field full"><label for="an-km">Message (Khmer)</label><textarea class="textarea" id="an-km" lang="km" rows="4" placeholder="សរសេរជាភាសាខ្មែរ"></textarea><span class="hint">Support reviews Khmer text before scheduled sends.</span></div>
      <fieldset class="field full"><span class="label">When</span>
        <div class="row row--wrap" style="--gap:18px;margin-top:6px"><label class="radio"><input type="radio" name="an-when" value="now" checked> Send now</label><label class="radio"><input type="radio" name="an-when" value="later"> Schedule</label></div>
        <input class="input" type="datetime-local" id="an-at" value="2026-12-28T09:00" hidden aria-label="Send at (ICT)" style="margin-top:8px;max-width:260px"></fieldset>
    </div></form></div>`;
    const el = u.drawer({ title: 'New announcement', sub: 'In-app messages to tenants. Owners and managers see them in the POS.', body, foot, wide: false });
    const $ = (s) => el.querySelector(s);
    el.querySelectorAll('input[name="an-when"]').forEach((r) => r.addEventListener('change', () => {
      const later = el.querySelector('input[name="an-when"]:checked').value === 'later';
      $('#an-at').hidden = !later; $('#an-go').lastChild.textContent = later ? 'Schedule' : 'Send now';
    }));
    $('#an-en').addEventListener('input', (e) => {
      const over = e.target.value.length > 280; $('#an-en-h').textContent = over ? `${e.target.value.length} of 280 characters. Shorten it to send.` : 'Under 280 characters so it fits the POS banner.';
      $('#an-en-h').className = over ? 'error-text' : 'hint';
    });
    $('#an-go').addEventListener('click', () => {
      const title = $('#an-title').value.trim();
      if (!title) { $('#an-title').setAttribute('aria-invalid', 'true'); $('#an-title').focus(); return; }
      $('#an-title').removeAttribute('aria-invalid');
      if ($('#an-en').value.length > 280) { $('#an-en').focus(); return; }
      const later = $('#an-at').hidden === false;
      if (later) { u.closeLayer(); u.toast(`Scheduled “${title}” for ${$('#an-at').value.replace('T', ' ')} ICT`); return; }
      u.confirm({ title: `Send “${title}” now?`, confirmLabel: 'Send now',
        body: `<p style="margin:0">Owners and managers in 109 active tenants see the banner in the POS within a minute if the shop is online.</p><p class="small muted" style="margin:0">Sent messages cannot be unsent.</p>`,
        onConfirm: () => {} });
    });
    $('#an-draft').addEventListener('click', () => { u.closeLayer(); u.toast('Draft saved. Nothing is sent to shops.'); });
  }

  KDNG.page('maintenance', {
    title: 'Maintenance',
    render(params, query) {
      const tab = ['windows', 'announce', 'kill', 'jobs'].includes(query.tab) ? query.tab : 'windows';
      const tabs = u.tabs('mnt', [
        { id: 'windows', label: 'Windows', icon: 'calendar', count: WINDOWS.filter((w) => w.status === 'scheduled' || w.status === 'in progress').length },
        { id: 'announce', label: 'Announcements', icon: 'megaphone', count: ANNOUNCEMENTS.length },
        { id: 'kill', label: 'Kill switches', icon: 'power', count: killState() },
        { id: 'jobs', label: 'Scheduled jobs', icon: 'clock', count: JOBS.length },
      ], tab);
      const upcoming = WINDOWS.find((w) => w.status === 'scheduled');
      const up = parseLocal(upcoming.start).ms;
      const upcomingCard = u.card({ title: 'Next window', sub: `Starts in ${inText(up)} · banner goes out 24 h before`, actions: '', body: `
        <div class="row" style="gap:14px;align-items:flex-start;flex-wrap:wrap">
          <span class="modal__icon modal__icon--brand" aria-hidden="true">${icon('database')}</span>
          <div class="grow" style="min-width:260px;flex:1">
            <div class="strong" style="font-size:16px">${esc(upcoming.title)}</div>
            <div class="win-meta" style="margin-top:6px">
              <span>${icon('calendar', 'icon--sm')}${esc(windowText(upcoming.start, upcoming.end))}</span>
              <span>${icon('store', 'icon--sm')}${esc(upcoming.tenants)}</span>
              <span>${icon('power', 'icon--sm')}POS keeps selling offline</span>
            </div>
            <div class="row row--wrap" style="margin-top:10px;--gap:6px">${impactBadge(upcoming.impact)}${upcoming.services.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</div>
          </div>
          <div class="row row--wrap" style="--gap:8px">
            ${u.btn('Edit window', { size: 'sm', icon: 'edit', attrs: { 'data-edit-next': true } })}
            ${u.btn('Send reminder now', { size: 'sm', icon: 'megaphone', attrs: { 'data-remind': true } })}
          </div>
        </div>` });
      const attention = u.callout('warning', 'MCP gateway is in a maintenance window until 19:30 ICT', 'AI tool calls can fail for the 19 Premium tenants with MCP access. POS selling is not affected.');

      const killPanel = `<div class="stack" style="--gap:16px">
        ${u.callout('neutral', 'Kill switches act on production immediately', 'Each switch asks for a reason and writes to the audit log. Turning one off needs no approval, but turning one on does not wait for anyone.')}
        <div class="row row--between"><span class="small muted" id="kill-count">${killState()} of ${KILL.length} on</span></div>
        <div data-slot="kill">${killGrid()}</div>
      </div>`;

      const panels = {
        windows: `${upcomingCard}<div style="height:16px"></div>${u.card({ flush: true, body: `${winToolbar()}<div data-slot="win">${winTable()}</div>` })}`,
        announce: u.card({ flush: true, body: `${annToolbar()}<div data-slot="ann">${annTable()}</div>` }),
        kill: killPanel,
        jobs: u.card({ flush: true, body: `${jobToolbar()}<div data-slot="jobs">${jobTable()}</div>` }),
      };
      const panelHtml = ['windows', 'announce', 'kill', 'jobs'].map((id) => u.tabPanel('mnt', id, tab, panels[id])).join('');

      return `${u.pageHeader({ title: 'Maintenance',
        desc: 'Planned work, notices to shops, emergency switches and scheduled jobs. Times are ICT.',
        actions: `<a class="btn btn--primary" href="#/maintenance/new">${icon('plus')}Schedule maintenance</a>` })}
        <div class="pg-maintenance"><div class="stack" style="--gap:16px">
          ${attention}
          ${tabs}
          ${panelHtml}
        </div></div>`;
    },
    mount(root, params, query) {
      u.bindTabs(root);
      slots.win = root.querySelector('[data-slot="win"]');
      slots.ann = root.querySelector('[data-slot="ann"]');
      slots.kill = root.querySelector('[data-slot="kill"]');
      slots.jobs = root.querySelector('[data-slot="jobs"]');

      /* windows */
      const rerenderWin = () => { slots.win.innerHTML = winTable(); u.bindTable(slots.win, 'win-tbl', '<button type="button" class="btn btn--secondary btn--sm" data-bulk-export>Export selected</button>'); };
      const qWin = root.querySelector('#win-q');
      qWin?.addEventListener('input', () => { S.win.q = qWin.value; const p = qWin.selectionStart; rerenderWin(); const q2 = root.querySelector('#win-q'); q2.focus(); q2.setSelectionRange(p, p); });
      root.querySelector('#win-st')?.addEventListener('change', (e) => { S.win.st = e.target.value; rerenderWin(); });
      root.querySelector('#win-im')?.addEventListener('change', (e) => { S.win.im = e.target.value; rerenderWin(); });
      rerenderWin();
      slots.win.addEventListener('click', (e) => {
        if (e.target.closest('[data-bulk-export]')) { u.toast('Export started. The CSV lands in Downloads.'); return; }
        const m = e.target.closest('[data-wmenu]'); if (!m) return;
        const w = WINDOWS.find((x) => x.id === m.dataset.wmenu);
        const items = [
          { label: 'Edit window', icon: 'edit', onClick: () => (location.hash = '#/maintenance/new') },
          { label: 'Send reminder', icon: 'megaphone', onClick: () => u.toast(`Reminder sent for “${w.title}”`) },
        ];
        if (w.status === 'scheduled') items.push('sep', { label: 'Cancel window', icon: 'ban', danger: true, onClick: () => u.confirm({ title: `Cancel “${w.title}”?`, danger: true, confirmLabel: 'Cancel window', body: `<p style="margin:0">${esc(windowText(w.start, w.end))}. Shops get a cancellation notice in the POS.</p>`, onConfirm: () => { w.status = 'cancelled'; rerenderWin(); } }) });
        u.menu(m, items);
      });
      root.querySelector('[data-edit-next]')?.addEventListener('click', () => (location.hash = '#/maintenance/new'));
      root.querySelector('[data-remind]')?.addEventListener('click', () => u.toast('Reminder sent to in-POS banner and Telegram'));

      /* announcements */
      const rerenderAnn = () => { slots.ann.innerHTML = annTable(); };
      const qAnn = root.querySelector('#ann-q');
      qAnn?.addEventListener('input', () => { S.ann.q = qAnn.value; const p = qAnn.selectionStart; rerenderAnn(); const q2 = root.querySelector('#ann-q'); q2.focus(); q2.setSelectionRange(p, p); });
      root.querySelector('#ann-st')?.addEventListener('change', (e) => { S.ann.st = e.target.value; rerenderAnn(); });
      root.querySelector('#ann-new')?.addEventListener('click', openComposer);
      slots.ann.addEventListener('click', (e) => {
        const m = e.target.closest('[data-amenu]'); if (!m) return;
        const a = ANNOUNCEMENTS.find((x) => x.id === m.dataset.amenu);
        u.menu(m, [
          { label: 'Open message', icon: 'eye', onClick: openComposer },
          { label: 'Copy Khmer text', icon: 'copy', onClick: () => u.toast('Khmer text copied') },
        ].concat(a.status === 'scheduled' ? ['sep', { label: 'Cancel send', icon: 'ban', danger: true, onClick: () => u.confirm({ title: `Cancel scheduled “${a.title}”?`, danger: true, confirmLabel: 'Cancel send', body: 'Nothing is sent. The draft stays in the list.', onConfirm: () => { a.status = 'draft'; a.when = 'Not sent'; rerenderAnn(); } }) }] : []));
      });

      /* kill switches */
      bindKill();

      /* scheduled jobs */
      const rerenderJobs = () => { slots.jobs.innerHTML = jobTable(); };
      const qJobs = root.querySelector('#jobs-q');
      qJobs?.addEventListener('input', () => { S.jobs.q = qJobs.value; const p = qJobs.selectionStart; rerenderJobs(); const q2 = root.querySelector('#jobs-q'); q2.focus(); q2.setSelectionRange(p, p); });
      root.querySelector('#jobs-st')?.addEventListener('change', (e) => { S.jobs.st = e.target.value; rerenderJobs(); });
      slots.jobs.addEventListener('click', (e) => {
        const run = e.target.closest('[data-run]');
        if (run) { const j = JOBS.find((x) => x.id === run.dataset.run); u.toast(`${j.name} started. Follow the run in Logs.`); return; }
        const pj = e.target.closest('[data-pausejob]');
        if (pj) {
          const j = JOBS.find((x) => x.id === pj.dataset.pausejob);
          const was = j.paused; j.paused = !was; rerenderJobs();
          u.toast(`${j.name} ${j.paused ? 'paused' : 'resumed'}`, { undo: () => { j.paused = was; rerenderJobs(); } });
        }
      });

      if (params[0] === 'new') openSchedule();
    },
  });
})();
