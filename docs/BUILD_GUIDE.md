# KDNG Admin Console: page build guide

This is a static HTML/JS mockup of the internal admin console for the **KDNG POS Platform**,
a multi-tenant SaaS POS for Cambodian retail and F&B shops. KDNG stands for Khmer Dev New Generation.
The users are KDNG staff (Super Admin, Ops, Support, Billing, Developer, Auditor), not shop owners.
The goal is **full control of the product**: tenants, the features each POS gets, integrations
(MCP), releases, maintenance, infrastructure, logs, backups, admins, and audit.

Open `index.html` directly (file://). No build step and no framework.

## Files

| File | Owner | Notes |
|---|---|---|
| `assets/styles.css` | lead | Design tokens + all components. **Do not edit.** |
| `assets/icons.js` | lead | `window.ICONS` map. **Do not edit.** Use only names that exist there. |
| `assets/ui.js` | lead | `window.UI` kit. **Do not edit.** |
| `assets/data.js` | lead | `KDNG.data` shared mock data. **Do not edit.** Read from it. |
| `assets/app.js` | lead | Shell, router, command palette. **Do not edit.** |
| `pages/overview.js` | lead | **Reference page: read it first and copy its patterns.** |
| `pages/<id>.js` | you | One file per page. You own only the files you were assigned. |

If you need something added to a shared file, don't edit it. List the request in your final report.

## Registering a page

```js
KDNG.page('tenants', {
  title: 'Tenants',
  render(params, query) { return '<html string>'; }, // params = hash segments after the id
  mount(root, params, query) { /* attach listeners; root = <main> */ },
});
```
Routes are hash-based: `#/tenants`, `#/tenants/sovann-mart`, `#/tenants/new`, `#/tenants/sovann-mart?tab=features`.
`render` runs on every hash change. For in-page state (filters, the selected tab), re-render a sub-container
inside `mount` instead of changing the hash, unless the state should be deep-linkable (tabs, detail views).

**Deep links the shell already uses. Your page must handle them:**
- `#/tenants/new` opens the provisioning wizard. `#/tenants/<slug>` opens tenant detail.
- `#/admins/invite`, `#/admins/<staffId>`
- `#/features/new`, `#/features/<feature.key>`
- `#/integrations/new`
- `#/maintenance/new`, `#/releases/new`, `#/billing/record`, `#/logs/live`, `#/database/backup`

A handler like `new` can render the list page and then open a drawer or modal in `mount`.

## Page-scoped CSS

Prefer the existing classes. If you truly need more, call `KDNG.css('<page-id>', \`...\`)` once at the top of your file.
Prefix every selector with `.pg-<page-id>` and wrap your page in `<div class="pg-<page-id>">`.
**Use only `var(--token)` colors.** Never write raw hex (the log viewer in styles.css is the one exception).

## UI kit (`window.UI`): use it, don't reinvent it

- `UI.pageHeader({ title, desc, actions, crumbs:[{label,href}] })`: every page starts with this.
- `UI.card({ title, sub, actions, body, flush, foot, cls })`. Use `flush: true` when the body is a table or list.
- `UI.kpi({ label, value, delta, deltaLabel, icon, spark:[...], tone, invert, foot })`
- `UI.table(columns, rows, { id, selectable, rowAttrs:(r)=>({'data-href':'#/...'}), compact, toolbar, emptyHtml, footer })`
  then `UI.bindTable(root, id, bulkActionsHtml)` in mount. Columns are `{ key, label, render:(row)=>html, num, width, cls }`.
- `UI.searchInput(placeholder, id)`, `UI.filterChip(label, value, active)`, `UI.pagination(from, to, total)`
- Toolbar markup: `<div class="toolbar">${UI.searchInput(...)} ${chips} <span class="grow"></span> ${buttons}</div>`
- `UI.tabs(id, [{id,label,icon,count}], active)` + `UI.tabPanel(id, tabId, active, html)` then `UI.bindTabs(root, onChange)`.
- `UI.status('past_due')` renders a colored badge from a domain status. **Always use it for statuses.** `UI.badge(text, tone)` takes the tones success|warning|danger|info|brand|violet|outline.
- `UI.btn(label, { variant: primary|secondary|ghost|danger|danger-ghost, size:'sm', icon, iconOnly, attrs })`. Icon-only buttons get aria-label and tooltip automatically.
- `UI.switchEl({ id, checked, label, disabled, srLabel })`, `UI.field({ label, id, type, value, placeholder, hint, required, mono, options, textarea, full, error })`
- `UI.callout(tone, title, bodyHtml)`, `UI.empty({ icon, title, body, action })`, `UI.progress(pct, tone)`, `UI.meter(parts)`
- Charts: `UI.lineChart(series, labels, {h, yFmt, title})`, `UI.barChart(values, labels, {...})`, `UI.sparkline(values)`
- `UI.avatar(name, 'sm'|'lg', square)`, `UI.icon(name, 'icon--sm'|'icon--lg')`, `UI.esc(str)`. **Escape all data you interpolate.**
- `UI.fmt.money(cents)`, `.moneyShort`, `.num`, `.pct`, `.bytes`, `.ago(minutes)`, `.date(iso)`, `.datetime(iso)`
- Overlays: `UI.drawer({title, sub, body, foot, wide})` returns its element (wire buttons on it). `UI.modal({title, body, foot, tone, icon, wide})`.
  Buttons with `data-close` close the overlay. `UI.closeLayer()`.
- `UI.confirm({ title, body, confirmLabel, danger, typeToConfirm, requireApproval, reason, onConfirm })`. **This is mandatory for destructive or sensitive actions** (see the safety rules below).
- `UI.toast(msg, { undo: fn, tone })`: confirm every successful action. Use `undo` for reversible actions.
- `UI.menu(anchorEl, [{label, icon, danger, onClick}, 'sep', {header}])`: row overflow ("⋯") menus.
- Shell helpers: `KDNG.startImpersonation(tenant)` shows the support "view as" banner. `KDNG.env` is `'production'|'staging'`.

Layout classes: `stack` (vertical, `--gap`), `row`, `row--between`, `grid grid-2|3|4|5`, `grid-main-side`, `grid-side-main`,
`form-grid` (+ `.full`), `form-section`, `list`, `dl`, `timeline`, `key-value`, `danger-zone` + `danger-row`,
`codeblock`, `logview` (+ `.log-line` with `.lv-ts .lv-INFO .lv-svc .lv-msg`), `stepper` (li.is-done/.is-current),
`matrix` (centered table cells), `tag` (mono pill for keys and versions), `kbd`, `muted`, `small`, `xs`, `strong`, `mono`, `num`, `nowrap`, `truncate`.

## Visual system (soft cards, Aurora palette)

- **Type:** Plus Jakarta Sans for text, Spline Sans Mono for code.
- **Color:** accent `#3385F0` for charts and active states. Buttons and links use `--brand #1F6FDC`, which meets AA contrast.
- **Surfaces:** white cards on a tinted `--canvas`. Depth comes from `--shadow-card` / `--shadow-hover` / `--shadow-pop`, not borders.
- **Radii:** 16 for cards, 12 for tiles and callouts, 10 for controls.
- **No outlines on cards, badges, tags, chips or callouts.** Separate table rows and list rows with `--border-soft` only.
- **Nested cards** (a card inside a card, or inside a drawer) render as quiet `--surface-2` tiles automatically.
- **Tabs** are a pill bar with a sliding highlight. **Tables** have a quiet uppercase header, 58px rows, and custom checkboxes. Row actions fade in on hover.
- **Selection** is shown with an inset accent ring (`box-shadow: inset 0 0 0 1.5px var(--accent)`), never a border.

## Selects (assets/select.js)

Every `<select>` is upgraded to a styled dropdown automatically. Keep writing a normal `<select class="select">` or `UI.field({ options })`. The native element stays hidden in the DOM: `.value`, setting `.value`, and `change` listeners all keep working, and labels are re-pointed for accessibility. Add `data-native` to keep a browser select.

## Motion (assets/motion.js + MOTION block in styles.css)

Motion is automatic. Pages must not add their own entrance animations.
- Sections rise in with a stagger.
- Tab panels fade.
- `.tabs` get a sliding ink and `.segmented` a sliding thumb. Just keep `aria-selected` / `aria-pressed` correct.
- Charts draw in, and bars, progress and meters grow.
- KPI numbers count up.

Use the easing tokens `--ease-out` and `--ease-in-out`. Everything turns off under `prefers-reduced-motion`.

## Spacing scale

- **Page gutter:** `--page-px` (32px, 16px on phones).
- **Card padding:** `--card-px` (24px).
- **Gap between cards:** 20px.
- **Spacing scale:** 8 · 12 · 16 · 20 · 24 · 32.

## Design and UX rules (quality bar)

1. **The data must look real.** Use Cambodian context: shop names from `KDNG.data.tenants`, Khmer `nameKm` where it fits,
   regions (Phnom Penh, Siem Reap…), USD with KHR as secondary currency, the ICT timezone, and KHQR / Bakong / ABA PayWay.
   Write no lorem ipsum, and no "Item 1" or "Test user".
2. **Every list needs:** search, at least one filter, a sort indication, a count, row click to detail (when detail exists), a row ⋯ menu,
   bulk actions where it makes sense, an empty state, and pagination for long lists.
3. **Every page answers "what needs my attention?" first** (callouts and counts), then shows the data.
4. **Safety for destructive and sensitive actions:**
   - Reversible actions (pause, disable a flag): run them immediately, then show `UI.toast(msg, { undo })`.
   - Irreversible actions or anything touching a live tenant: `UI.confirm` with a specific title naming the item, and buttons that name the action ("Suspend tenant", not "Yes").
   - Hard delete, data restore, staff role change, rotating signing keys: `requireApproval: true` (two-person rule) plus `reason: true`.
   - Deleting or overwriting anything: `typeToConfirm: '<slug>'`.
   - On Production, show what the blast radius is (number of shops or devices affected).
5. **State clarity:** use badges via `UI.status`, timestamps with relative time, and owner or actor names. Never use color alone; always pair it with a text label.
6. **Forms:** visible labels, hints, required markers, and inline errors (`error:` in `UI.field`). Long forms use `form-section` with intro text.
   Wizards use `.stepper`.
7. **Accessibility:** use real `<button>` and `<a>` elements, label every icon-only button, keep focus visible, support Esc on overlays (already built in),
   and use `aria-pressed` on segmented toggles. Text must stay ≥ 12px.
8. **No emoji icons. No gradients (except the brand mark). No decorative illustrations.** Calm, airy, soft cards.
9. Keep copy short and specific. Buttons are verbs ("Suspend tenant", "Issue licence"). Helper text explains consequences.
10. Responsive: grids collapse at 1200px and 860px automatically. Tables scroll horizontally inside `.table-wrap`.

## Verify your work (required before you report)

```bash
cd /home/cachewraith/SWE/KDNG/EPOS/mockup-ui
node --check pages/<file>.js
# Screenshot. Use a private profile dir per agent so runs don't collide:
google-chrome-stable --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
  --user-data-dir=/tmp/kdng-chrome-<yourname> --window-size=1440,2000 --virtual-time-budget=4000 \
  --screenshot=/tmp/kdng-shots/<page>.png "file://$PWD/index.html#/<route>"
# Console errors:
google-chrome-stable --headless=new --no-sandbox --disable-gpu --user-data-dir=/tmp/kdng-chrome-<yourname> \
  --enable-logging=stderr --v=0 --virtual-time-budget=4000 --dump-dom "file://$PWD/index.html#/<route>" 2>&1 \
  | grep -E "CONSOLE|Uncaught" | grep -v chrome-extension
```
Read every screenshot with the Read tool. Check each route you own (list, detail, and `new` deep links).
Fix overflow, misalignment, empty areas, and wrapping, then re-shoot. Note that 404s for page files owned by
other agents may appear while they are still working. Ignore those.
