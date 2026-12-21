/* =====================================================================
   App shell: navigation, hash router, command palette, theme, environment,
   impersonation banner. Pages register with KDNG.page(id, def).
   ===================================================================== */
(function () {
  const { icon, esc, avatar, btn, menu, toast } = UI;
  const D = KDNG.data;

  KDNG.NAV = [
    { group: '', items: [{ id: 'overview', label: 'Overview', icon: 'dashboard' }] },
    { group: 'Customers', items: [
      { id: 'tenants', label: 'Tenants', icon: 'store', count: D.tenants.length },
      { id: 'billing', label: 'Subscriptions & Billing', icon: 'card', count: D.kpis.pastDue, alert: true },
      { id: 'licenses', label: 'Licenses & Devices', icon: 'key' },
      { id: 'support', label: 'Support', icon: 'lifebuoy', count: D.kpis.openTickets },
    ] },
    { group: 'Product', items: [
      { id: 'features', label: 'Features & Plans', icon: 'toggle' },
      { id: 'integrations', label: 'Integrations & MCP', icon: 'plug' },
      { id: 'releases', label: 'Releases', icon: 'rocket' },
    ] },
    { group: 'Operations', items: [
      { id: 'health', label: 'System Health', icon: 'activity' },
      { id: 'logs', label: 'Logs', icon: 'terminal' },
      { id: 'database', label: 'Database & Backups', icon: 'database' },
      { id: 'maintenance', label: 'Maintenance', icon: 'wrench' },
    ] },
    { group: 'Governance', items: [
      { id: 'admins', label: 'Admins & Roles', icon: 'users' },
      { id: 'approvals', label: 'Approvals', icon: 'user-check', count: D.approvals.length, alert: true },
      { id: 'audit', label: 'Audit Log', icon: 'history' },
      { id: 'settings', label: 'Settings', icon: 'settings' },
    ] },
  ];
  KDNG.ACTIONS = [
    { label: 'Create tenant', icon: 'plus', href: '#/tenants/new', hint: 'Provision tenant, shop, owner, licence' },
    { label: 'Invite admin', icon: 'user-plus', href: '#/admins/invite' },
    { label: 'Create feature flag', icon: 'flag', href: '#/features/new' },
    { label: 'Connect MCP server / integration', icon: 'plug', href: '#/integrations/new' },
    { label: 'Schedule maintenance window', icon: 'calendar', href: '#/maintenance/new' },
    { label: 'Publish release', icon: 'rocket', href: '#/releases/new' },
    { label: 'Record payment', icon: 'dollar', href: '#/billing/record' },
    { label: 'Live tail production logs', icon: 'terminal', href: '#/logs/live' },
    { label: 'Run backup now', icon: 'database', href: '#/database/backup' },
  ];

  /* ---------- page registry ---------- */
  KDNG.pages = {};
  KDNG.page = (id, def) => { KDNG.pages[id] = def; };
  /** Page-scoped extra CSS (injected once). Use semantic tokens only, prefix selectors with .pg-<id>. */
  KDNG.css = (id, text) => { if (document.getElementById('css-' + id)) return; const s = document.createElement('style'); s.id = 'css-' + id; s.textContent = text; document.head.append(s); };

  /* ---------- prefs ---------- */
  const pref = (k, v) => { if (v === undefined) return localStorage.getItem('kdng.' + k); localStorage.setItem('kdng.' + k, v); };
  const setTheme = (t, animate) => {
    const html = document.documentElement;
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) { html.classList.add('theme-anim'); setTimeout(() => html.classList.remove('theme-anim'), 400); }
    html.dataset.theme = t; pref('theme', t);
  };
  setTheme(pref('theme') || 'light');
  KDNG.env = pref('env') || 'production';

  /* ---------- shell ---------- */
  function navHtml(active) {
    return KDNG.NAV.map((g) => `<div class="nav-group">${g.group ? `<div class="nav-group__label">${g.group}</div>` : ''}${g.items.map((it) => `<a class="nav-item" href="#/${it.id}" ${it.id === active ? 'aria-current="page"' : ''} data-tip-collapsed="${esc(it.label)}">${icon(it.icon)}<span class="nav-item__label">${esc(it.label)}</span>${it.count ? `<span class="nav-item__count ${it.alert ? 'is-alert' : ''}">${it.count}</span>` : ''}</a>`).join('')}</div>`).join('');
  }
  function shellHtml() {
    const me = D.me;
    const prod = KDNG.env === 'production';
    return `
    <a class="skip-link" href="#main">Skip to content</a>
    <div class="app ${pref('collapsed') === '1' ? 'is-collapsed' : ''}" id="app">
      <aside class="sidebar" aria-label="Primary">
        <div class="sidebar__brand">
          <div class="brand-mark" aria-hidden="true">KD</div>
          <div class="brand-text"><div class="brand-name">KDNG Admin</div><div class="brand-sub">POS Platform Console</div></div>
        </div>
        <nav class="sidebar__nav" id="nav"></nav>
        <div class="sidebar__footer">
          <button class="user-card" id="user-btn" aria-haspopup="menu">${avatar(me.name)}<div class="user-card__meta"><div class="user-card__name">${esc(me.name)}</div><div class="user-card__role">Super Admin · Passkey</div></div>${icon('chevron-up', 'icon--sm')}</button>
        </div>
      </aside>
      <div class="main">
        <div id="impersonation"></div>
        <header class="topbar">
          <button class="btn btn--ghost btn--icon hide-mobile" id="collapse-btn" aria-label="Collapse sidebar" data-tip="Collapse sidebar">${icon('sidebar')}</button>
          <button class="btn btn--ghost btn--icon show-mobile" id="mobile-nav-btn" aria-label="Open navigation">${icon('menu')}</button>
          <button class="topbar__search" id="cmdk-btn" aria-label="Search or run a command">${icon('search')}<span>Search tenants, admins, features, or run a command…</span><span class="kbd hide-mobile">Ctrl K</span></button>
          <span class="topbar__spacer"></span>
          <a class="status-pill hide-mobile" href="#/health"><span class="dot dot--success dot--pulse"></span>All systems operational</a>
          <button class="env-switch ${prod ? 'is-prod' : 'is-staging'}" id="env-btn" aria-label="Environment: ${KDNG.env}. Change environment">${icon(prod ? 'lock' : 'branch', 'icon--sm')}${prod ? 'Production' : 'Staging'}${icon('chevron-down', 'icon--sm')}</button>
          <a class="btn btn--ghost btn--icon icon-btn-badge" href="#/approvals" data-count="${D.approvals.length}" aria-label="${D.approvals.length} approvals waiting" data-tip="Approvals waiting for you">${icon('user-check')}</a>
          <button class="btn btn--ghost btn--icon icon-btn-badge" id="notif-btn" data-count="4" aria-label="Notifications, 4 unread" data-tip="Notifications">${icon('bell')}</button>
          <button class="btn btn--ghost btn--icon" id="theme-btn" aria-label="Toggle dark mode" data-tip="Toggle theme">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}</button>
        </header>
        <main class="content" id="main" tabindex="-1"></main>
      </div>
    </div>`;
  }

  function bindShell() {
    const app = document.getElementById('app');
    document.getElementById('collapse-btn').addEventListener('click', () => { app.classList.toggle('is-collapsed'); pref('collapsed', app.classList.contains('is-collapsed') ? '1' : '0'); });
    document.getElementById('mobile-nav-btn').addEventListener('click', () => app.classList.toggle('is-mobile-open'));
    document.getElementById('theme-btn').addEventListener('click', (e) => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(t, true); e.currentTarget.innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); });
    document.getElementById('cmdk-btn').addEventListener('click', openPalette);
    document.getElementById('env-btn').addEventListener('click', (e) => menu(e.currentTarget, [
      { header: 'Environment' },
      { label: 'Production · api.kdng.com', icon: 'lock', onClick: () => switchEnv('production') },
      { label: 'Staging · fake data only', icon: 'branch', onClick: () => switchEnv('staging') },
    ]));
    document.getElementById('notif-btn').addEventListener('click', (e) => menu(e.currentTarget, [
      { header: 'Notifications' },
      { label: 'Backup verify failed · pg-replica-1', icon: 'alert', onClick: () => (location.hash = '#/database') },
      { label: 'BKK Care Pharmacy is 6 days past due', icon: 'card', onClick: () => (location.hash = '#/billing') },
      { label: 'Ticket #1042 breached SLA (Premium)', icon: 'lifebuoy', onClick: () => (location.hash = '#/support') },
      { label: 'POS 1.8.2 rollout reached 100%', icon: 'rocket', onClick: () => (location.hash = '#/releases') },
    ]));
    document.getElementById('user-btn').addEventListener('click', (e) => menu(e.currentTarget, [
      { header: D.me.email },
      { label: 'My profile & passkeys', icon: 'fingerprint', onClick: () => (location.hash = '#/admins/' + D.me.id) },
      { label: 'Active sessions', icon: 'monitor', onClick: () => (location.hash = '#/settings') },
      'sep',
      { label: 'Sign out', icon: 'logout', danger: true, onClick: () => (location.hash = '#/login') },
    ]));
    document.getElementById('nav').addEventListener('click', () => app.classList.remove('is-mobile-open'));
  }
  function switchEnv(env) {
    if (env === KDNG.env) return;
    KDNG.env = env; pref('env', env); mountShell(); route();
    toast(`Switched to ${env === 'production' ? 'Production' : 'Staging'}`);
  }

  /* ---------- impersonation (support "view as tenant") ---------- */
  KDNG.startImpersonation = (tenant, minutes = 15) => {
    const el = document.getElementById('impersonation'); if (!el) return;
    el.innerHTML = `<div class="impersonation-banner" role="status">${icon('eye')}<span>Viewing <strong>${esc(tenant.name)}</strong> as Support · read-only · owner consented · ends in ${minutes} min · logged in both audit logs</span><span class="grow"></span><button class="btn btn--sm" style="background:#fff;color:var(--violet)" id="end-imp">End session</button></div>`;
    el.querySelector('#end-imp').addEventListener('click', () => { el.innerHTML = ''; toast('Impersonation session ended'); });
  };

  /* ---------- command palette ---------- */
  function openPalette() {
    const pages = KDNG.NAV.flatMap((g) => g.items.map((i) => ({ label: i.label, icon: i.icon, href: '#/' + i.id, group: 'Go to' })));
    const tenants = D.tenants.map((t) => ({ label: t.name, icon: 'store', href: '#/tenants/' + t.slug, group: 'Tenants', hint: `${D.planName(t.plan)} · ${t.region}` }));
    const staff = D.staff.map((s) => ({ label: s.name, icon: 'users', href: '#/admins/' + s.id, group: 'Admins', hint: D.roleName(s.role) }));
    const feats = D.features.map((f) => ({ label: f.name, icon: 'flag', href: '#/features/' + f.key, group: 'Features', hint: f.key }));
    const actions = KDNG.ACTIONS.map((a) => ({ ...a, group: 'Actions' }));
    const all = [...actions, ...pages, ...tenants, ...feats, ...staff];
    const el = UI.modal({ title: 'Command palette', body: '' });
    el.classList.add('cmdk');
    el.innerHTML = `<h2 class="sr-only">Command palette</h2><div class="cmdk__input">${icon('search', 'icon--lg')}<input id="cmdk-q" placeholder="Type a tenant, page, feature key or action…" aria-label="Search" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="cmdk-list"></div><div class="cmdk__list" id="cmdk-list" role="listbox"></div><div class="cmdk__foot"><span><span class="kbd">↑</span> <span class="kbd">↓</span> navigate</span><span><span class="kbd">Enter</span> open</span><span><span class="kbd">Esc</span> close</span></div>`;
    const q = el.querySelector('#cmdk-q'), list = el.querySelector('#cmdk-list');
    let sel = 0, shown = [];
    const draw = () => {
      const s = q.value.trim().toLowerCase();
      shown = (s ? all.filter((i) => (i.label + ' ' + (i.hint || '')).toLowerCase().includes(s)) : [...actions.slice(0, 5), ...pages]).slice(0, 40);
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      let g = ''; list.innerHTML = shown.length ? shown.map((i, n) => { const h = i.group !== g ? `<div class="cmdk__group">${i.group}</div>` : ''; g = i.group; return `${h}<div class="cmdk__item" role="option" id="cmdk-${n}" aria-selected="${n === sel}" data-n="${n}">${icon(i.icon)}<span>${esc(i.label)}</span>${i.hint ? `<span class="cmdk__hint">${esc(i.hint)}</span>` : ''}</div>`; }).join('') : `<div class="empty"><p>No results for “${esc(q.value)}”</p></div>`;
      q.setAttribute('aria-activedescendant', 'cmdk-' + sel);
      list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    };
    const go = (i) => { if (!i) return; UI.closeAll(); location.hash = i.href; };
    q.addEventListener('input', () => { sel = 0; draw(); });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % shown.length; draw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % shown.length; draw(); }
      if (e.key === 'Enter') go(shown[sel]);
      if (e.key === 'Escape') UI.closeLayer();
    });
    list.addEventListener('click', (e) => { const it = e.target.closest('[data-n]'); if (it) go(shown[+it.dataset.n]); });
    draw(); setTimeout(() => q.focus(), 30);
  }
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
    if (e.key === '/' && !e.target.closest('input,textarea,select')) { e.preventDefault(); openPalette(); }
  });

  /* ---------- router ---------- */
  function parse() {
    const raw = location.hash.replace(/^#\/?/, '') || 'overview';
    const [path, qs] = raw.split('?');
    const [id, ...params] = path.split('/');
    return { id, params, query: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  let shellMounted = false;
  function mountShell() { document.body.innerHTML = shellHtml(); bindShell(); shellMounted = true; }
  function route() {
    const { id, params, query } = parse();
    const page = KDNG.pages[id];
    UI.closeAll(true);
    if (page && page.bare) { shellMounted = false; document.body.innerHTML = page.render(params, query); page.mount?.(document.body, params, query); document.title = `${page.title} · KDNG Admin`; return; }
    if (!shellMounted || !document.getElementById('app')) mountShell();
    document.getElementById('nav').innerHTML = navHtml(id);
    const main = document.getElementById('main');
    if (!page) {
      main.innerHTML = UI.pageHeader({ title: 'Page not found' }) + UI.card({ body: UI.empty({ icon: 'search', title: `No page at “#/${esc(id)}”`, body: 'Check the address or use the sidebar.', action: `<a class="btn btn--primary" href="#/overview">Go to Overview</a>` }) });
      return;
    }
    try {
      main.innerHTML = page.render(params, query);
      page.mount?.(main, params, query);
      KDNG.motion.enter(main);
    } catch (err) {
      console.error(err);
      main.innerHTML = UI.pageHeader({ title: page.title }) + UI.callout('danger', 'This page failed to render', esc(err.message));
    }
    document.title = `${page.title} · KDNG Admin`;
    window.scrollTo(0, 0);
    main.querySelector('[data-page-title]')?.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('DOMContentLoaded', route);
  KDNG.route = route;
})();
