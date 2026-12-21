# KDNG Admin Console: UI mockup

The internal control portal for the **KDNG POS Platform** (Khmer Dev New Generation).
Open `index.html` in a browser. It needs no build step and no server.
Press **Ctrl K** (or `/`) to open the command palette and jump to any tenant, page, feature or action.

## Screens

| Area | Route | What you control |
|---|---|---|
| Overview | `#/overview` | Items needing attention, MRR, tenants, devices, health, recent admin activity |
| Tenants | `#/tenants`, `#/tenants/<slug>`, `#/tenants/new` | Every POS customer. Per-tenant **feature switchboard** (Inherit/On/Off), shops, users, devices, view-as-tenant, danger zone, 5-step provisioning |
| Subscriptions & Billing | `#/billing` | Lifecycle (trial → active → past due → suspended → cancelled), invoices, recording payments |
| Licenses & Devices | `#/licenses` | Signed licence tokens, device fleet, signing-key rotation |
| Support | `#/support` | Tickets with SLA timers, consented impersonation |
| Features & Plans | `#/features` | Feature flags, kill switches, plan × feature matrix, tenant overrides, staged rollouts |
| Integrations & MCP | `#/integrations` | Module registry for future features, **per-tenant MCP servers**, tool registry, API keys and webhooks |
| Releases | `#/releases` | POS app channels and rollout, backend deployments |
| System Health | `#/health` | Uptime, latency, servers, queues, slow queries |
| Logs | `#/logs`, `#/logs/live` | Log explorer, live tail, alert rules |
| Database & Backups | `#/database` | One PostgreSQL database, backups, two-person restores, migrations |
| Maintenance | `#/maintenance` | Maintenance windows, announcements (Khmer and English), kill switches, cron jobs |
| Admins & Roles | `#/admins` | Staff, Super Admin, permission matrix, sessions |
| Approvals | `#/approvals` | Two-person approvals for destructive actions |
| Audit Log | `#/audit` | Append-only, hash-chained admin activity |
| Settings | `#/settings` | Security, notifications, retention, environments |
| Sign in | `#/login` | Passkey-first staff login |

## Docs
- `docs/SYSTEM_DESIGN.md`: backend design covering RBAC, the approval state machine, the feature-flag engine, the MCP gateway, DDL for the single PostgreSQL database, and the `/v1/admin/*` API.
- `docs/BUILD_GUIDE.md`: design-system rules and UI-kit reference for adding pages.

## Structure
`assets/` holds the shared design system (`styles.css`), UI kit (`ui.js`), icons, mock data and app shell.
`pages/` holds one file per screen. Each file registers itself with `KDNG.page(id, {...})`.
To add a screen, create `pages/<id>.js`, add a `<script>` tag in `index.html`, and add a nav entry in `assets/app.js`.
