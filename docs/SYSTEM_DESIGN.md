# KDNG Admin Console: Backend and System Design

Status: draft for review. Basis: team design doc dated 18 Dec 2026 and the admin console mockup in `../pages`.
Scope: the `platform` side of the KDNG POS Platform (control plane). The POS data plane is referenced only where the console touches it.

Conventions used throughout:

- Ids are UUIDv7. Timestamps are `timestamptz` (UTC). Money is `bigint` minor units plus a `currency` char(3).
- "Enum" columns are `text` + `CHECK`, not Postgres enums, so adding a value is a one-line constraint change, not a type migration.
- Dotted names (`tenants.suspend`) are used for permissions, audit actions, and approval actions. One vocabulary, three uses.
- Numbers marked "default" are proposals to tune, not measured values. No vendor prices appear here.

---

## 1. Goals and non-goals

### Goals

| # | Goal | Design consequence |
|---|------|--------------------|
| G1 | Full operational control of the platform from one console: tenants, billing, licences, support, flags, integrations, releases, health, backups, maintenance, staff | Every mockup screen maps to a `/v1/admin/*` resource group (section 12). No "go SSH and run SQL" path for routine work. |
| G2 | Future features are pluggable without schema churn | New flag = row. New plan limit = row. New integration, notification channel, exporter, or MCP tool pack = manifest in code + rows, with config validated by JSON Schema stored in a `jsonb` column. New permission = a constant in the catalog. No `ALTER TABLE` for any of these. |
| G3 | Staff cannot silently do dangerous things | Mandatory MFA, least-privilege roles, two-person approval on irreversible actions, hash-chained audit. |
| G4 | Tenant data is protected from staff by default | `kdng_admin_svc` has no grants on `pos`. Tenant data is reachable only through audited support tools and impersonation sessions. |
| G5 | One PostgreSQL database | `platform` and `pos` schemas, two roles, one backup stream, one PITR timeline, cross-schema transactions where they help (provisioning). |
| G6 | Entitlements are consistent between the licence token (offline) and the server (online) | One resolver, two outputs (section 5). |
| G7 | The platform survives its own control plane | POS keeps selling if admin-api, MCP gateway, Loki, or Grafana are down. Admin outages must never block a till. |

### Non-goals

| Non-goal | Reason / alternative |
|----------|----------------------|
| Tenant-facing back office (that is kdng-pos) | Separate realm, separate app. |
| Per-tenant databases or schemas | One DB, RLS on `pos`. Revisit only if a single tenant outgrows shared hardware. |
| Real-time analytics on tenant sales | Admin sees aggregate platform metrics, not sales rows (G4). |
| A general workflow engine for approvals | Approval is a fixed state machine with a registry of actions. |
| A custom metrics or logging stack | Prometheus, Grafana, Loki, Sentry. The console is a controlled front-end over them. |
| Redis, Kafka, or another stateful service | pg-boss and Postgres cover queues, scheduling, locks, and `LISTEN/NOTIFY`. Revisit only when measured. |
| Multi-region active/active | Single primary, pgBackRest to a second provider (RPO <= 5 min, RTO <= 4 h). |
| Hot-loading arbitrary third-party code into the monolith | Modules are first-party code with a manifest. External extensibility goes through webhooks, API keys, and MCP. |

---

## 2. Architecture

### 2.1 Component diagram

```mermaid
flowchart LR
  subgraph Clients
    STAFF["KDNG staff browser\nadmin.kdng.com"]
    POS["kdng-pos PWA\n(offline-first)"]
    AIC["External MCP clients\n(vendor-neutral)"]
    CI["CI/CD\n(release webhooks)"]
  end

  subgraph Edge["Cloudflare edge"]
    CFA["Cloudflare Access\n(admin host only)"]
    WAF["WAF / rate limit / TLS"]
  end

  STAFF --> CFA --> WAF
  POS --> WAF
  AIC --> WAF
  CI --> WAF

  subgraph App["App tier (stateless, 2+ instances each)"]
    subgraph MONO["NestJS modular monolith (one image)"]
      PUBAPI["pos-api modules\n/v1/*\nrole: kdng_app"]
      LIC["licence module\n(Ed25519 signer, entitlement resolver)"]
      ADM["admin-api module\n/v1/admin/*\nrole: kdng_admin_svc\naud=admin"]
      WRK["worker process group\n(pg-boss consumers)"]
    end
    MCP["mcp-gateway service\n/t/{tenant}/mcp\nrole: kdng_app\nOAuth 2.1 + PKCE"]
  end

  WAF -->|"admin.kdng.com"| ADM
  WAF -->|"api.kdng.com"| PUBAPI
  WAF -->|"api.kdng.com/v1/licence"| LIC
  WAF -->|"mcp.kdng.com"| MCP
  WAF -->|"/v1/admin/hooks/ci"| ADM

  subgraph Data["Data tier"]
    PGB["PgBouncer\n(transaction mode)"]
    PGD["PgBouncer-direct / session\n(LISTEN only)"]
    subgraph PG["PostgreSQL 16 - ONE database"]
      PLAT[("schema platform\nadmin-only")]
      POSS[("schema pos\nFORCE RLS")]
      BOSS[("schema pgboss\nlibrary-owned queue tables")]
    end
    S3[("S3-compatible storage\nexports, anchors, loki chunks")]
    PGB2[("pgBackRest repo\nsecond provider")]
  end

  PUBAPI --> PGB
  LIC --> PGB
  ADM --> PGB
  WRK --> PGB
  MCP --> PGB
  PGB --> PG
  PUBAPI -. "LISTEN entitlements / runtime_state" .-> PGD
  LIC -. LISTEN .-> PGD
  MCP -. LISTEN .-> PGD
  PGD --> PG
  WRK --> S3
  PG -- "WAL archive + full/diff" --> PGB2

  subgraph Obs["Observability"]
    ALLOY["Grafana Alloy\n(log shipper)"]
    LOKI["Loki\n(chunks in S3)"]
    PROM["Prometheus"]
    GRAF["Grafana"]
    SEN["Sentry"]
  end

  MONO -- "stdout JSON" --> ALLOY
  MCP -- "stdout JSON" --> ALLOY
  ALLOY --> LOKI
  LOKI --> S3
  MONO -- "/metrics" --> PROM
  MCP -- "/metrics" --> PROM
  PGEXP["postgres_exporter\npgbouncer_exporter"] --> PROM
  PG --> PGEXP
  PROM --> GRAF
  LOKI --> GRAF
  MONO -- errors --> SEN
  ADM -- "LogQL / PromQL proxy\n(permission-checked)" --> LOKI
  ADM --> PROM
  WRK -- "sync alert_rules -> rule files" --> PROM
```

### 2.2 How admin-api sits in the monolith

| Concern | Decision | Why |
|---------|----------|-----|
| Packaging | `AdminModule` is a NestJS module in the same repo and image as the POS API. Routes live under `/v1/admin/*` only. | Shares domain services, DTOs, migrations, and CI. No second deploy pipeline for a team this size. |
| Process groups | One image, started with `PROCESS_ROLE=public\|admin\|worker`. `public` mounts POS and licence modules. `admin` mounts only `AdminModule`. `worker` mounts only pg-boss consumers. | `kdng_admin_svc` credentials and the admin signing key exist only in `admin` and `worker` processes. A remote-code-execution bug in a POS route cannot reach admin credentials. |
| Host routing | Cloudflare routes `admin.kdng.com` to the `admin` group. The `public` group returns 404 for `/v1/admin/*`. | Defence in depth: the tree is unreachable from the POS hostname even if a route is mis-registered. |
| DB roles | `public` uses `kdng_app` (NOBYPASSRLS). `admin` and `worker` use `kdng_admin_svc`. Migrations use `kdng_owner`. All three go through PgBouncer. | Matches the existing design. `kdng_owner` is never used by a running service. |
| PgBouncer | Separate pools per role. Transaction mode. No session state: tenant context is `set_config('app.tenant_id', $1, true)` inside each transaction. | Transaction-mode safe. |
| Module boundaries | `AdminModule` may import domain services (entitlements, licence signer, tenant lifecycle). Domain modules never import `AdminModule`. Lint rule (eslint `import/no-restricted-paths`) enforces this. | Keeps the monolith modular; admin can be split out later without untangling. |

### 2.3 Database boundary: who can touch what

| Role | `platform` | `pos` | Notes |
|------|-----------|-------|-------|
| `kdng_owner` | owner | owner | Migrations only. Not used at runtime. |
| `kdng_admin_svc` | SELECT/INSERT/UPDATE (no UPDATE/DELETE on audit) | none | `EXECUTE` on `platform.provision_tenant()` and on a small set of `pos.admin_*` SECURITY DEFINER functions (aggregate counters, tombstoning). |
| `kdng_app` | none on base tables. `SELECT` on `platform.runtime_*` views only. `EXECUTE` on specific `platform.*` functions. | DML under FORCE RLS | The runtime views are `security_barrier` and filter by `current_setting('app.tenant_id')`. |

Runtime views `kdng_app` may read (all tenant-filtered or non-sensitive):

| View | Content | Used by |
|------|---------|---------|
| `platform.runtime_entitlement_inputs` | plan, subscription state, overrides, rollouts, plan features and limits for the current tenant | licence resolver, API entitlement checks |
| `platform.runtime_state` | active kill switches, maintenance windows in effect, announcements for the current tenant | API middleware, POS poll |
| `platform.runtime_tenant_modules` | enabled modules + non-secret config for the current tenant | payment, notification, export adapters |
| `platform.runtime_mcp` | MCP server, clients, tools, and grants for the current tenant | mcp-gateway |

Secrets are not in any view. Adapters get ciphertext through a SECURITY DEFINER function `platform.get_module_secret_envelope(tenant_module_id, name)` that checks `app.tenant_id`, and decrypt in memory (section 6).

### 2.4 Workers (pg-boss)

pg-boss creates a `pgboss` schema in the same database. That is a third schema, owned by the library. State this in ops docs so nobody is surprised by it in backups.

| Queue / schedule | Trigger | Purpose | Idempotency |
|------------------|---------|---------|-------------|
| `approval.execute` | on approve | Run the approved action | `singletonKey = approval_id` |
| `provision.finalize` | after provisioning commit | Owner invite email, storage prefix, first licence | `singletonKey = tenant_id` |
| `licence.reissue` | override, plan change, rollout change | Recompile and sign licence on next refresh, notify device | `singletonKey = tenant_id + etag` |
| `subscription.tick` (cron, every 15 min) | schedule | trial to active/past_due, grace expiry, suspension | state transitions guarded by `WHERE state = $from` |
| `webhook.deliver` | event | Deliver outbound webhooks with backoff | `singletonKey = delivery_id` |
| `module.healthcheck` (cron) | schedule | Probe provider connectivity per `tenant_modules` | none needed |
| `backup.sync` (cron, every 5 min) | schedule | `pgbackrest info --output=json` to `backup_runs`, WAL lag to metrics | upsert on `(stanza, label)` |
| `backup.drill` (cron, monthly) | schedule | Restore to scratch, run checks | one open drill |
| `audit.verify` (cron, hourly) | schedule | Hash-chain verification (section 10) | resumes from checkpoint |
| `audit.anchor` (cron, daily) | schedule | Write chain head to object-lock bucket on second provider | key = date |
| `partition.maintain` (cron, daily) | schedule | Create next partitions for `pos.mcp_tool_calls`, detach/archive expired | `IF NOT EXISTS` |
| `alerts.sync` (on change) | rule edit | Render `alert_rules` to Prometheus rule files, reload | version column |
| `metrics.rollup` (cron) | schedule | Fill `server_metrics`, tenant counts, usage rollups | upsert by bucket |
| `releases.reconcile` (cron) | schedule | Reconcile `deployments` with CI state | upsert by `ci_run_id` |

Worker handlers that touch `pos` data (tenant restore, hard delete) go through `SECURITY DEFINER` functions, never ad hoc SQL from `kdng_admin_svc`.

### 2.5 mcp-gateway

A separate deployable, same monorepo, stateless, 2+ instances. It imports the same domain packages as the monolith (no HTTP hop) and connects as `kdng_app`. Why separate:

- Blast radius: third-party-facing OAuth and long-lived streaming connections do not share a process with POS checkout.
- Independent scaling and independent kill switch (`mcp.gateway`).
- Different auth model (OAuth 2.1 tokens, not POS sessions, not admin sessions).
- Why a library import and not an internal HTTP call: a service-to-service hop would need a trusted "act-as-tenant" header, which is exactly the spoofing risk RLS is meant to remove. Section 7 details this.

### 2.6 Log pipeline: decision

**Decision: Grafana Loki, with chunks and index in the existing S3-compatible storage. Not a Postgres partitioned table.**

| Criterion | Loki | Postgres partitioned table |
|-----------|------|----------------------------|
| Write load on primary | None | High: every request and job line is WAL, competes with POS OLTP, inflates the 5-minute RPO archive stream |
| Backup size and restore time (RTO 4 h) | Logs are outside the DB backup | Logs bloat every full backup and the restore |
| Cost shape | Object storage, label-indexed, compressed | Row + index overhead, vacuum, partition management |
| Fit with stack | Grafana is already present; Explore and live tail work natively | Needs a custom query layer and a custom live tail |
| Query | LogQL: label filter then line filter. Fast for "tenant X, last hour, level=error" | SQL is flexible but slow on free text without GIN/trgm indexes |
| Operational cost | One more stateful component | None new |
| Retention | Compactor retention per stream, hours to configure | `DROP PARTITION` (also easy) |

Rationale: logs are high-volume, append-only, and short-lived. Putting them in the primary DB trades a simple retention story for risk to the one resource the RPO and RTO targets depend on. The extra component is acceptable because Grafana already exists. What would change the decision: the team refuses to operate Loki at all, or log volume is so low (a few GB per month) that a separate small Postgres instance becomes simpler. Even then it must not be the primary.

Rules:

| Rule | Detail |
|------|--------|
| Format | `pino` JSON to stdout. Fields: `ts, level, service, instance, env, request_id, tenant_id, staff_id, route, status, latency_ms, msg`. |
| Loki labels | Low cardinality only: `service, env, level, instance`. `tenant_id`, `request_id`, `staff_id` are structured metadata or JSON fields, never labels. |
| Redaction | Done in the app logger (paths: `authorization`, `cookie`, `*.password`, `*.secret*`, `*.token`, `card*`, `phone`, `email`) before stdout. Alloy adds a second redaction stage for defence in depth. |
| Admin access | The console never exposes Loki directly. `admin-api` proxies LogQL with a server-built selector (`service` allowlist, `env`), enforces `logs.read` / `logs.live`, caps time range and line count, and writes an audit entry for every tenant-scoped query. |
| Live tail | `GET /v1/admin/logs/tail` is a WebSocket that proxies Loki tail, max duration 15 min per session (default), one tail per staff session. |
| Audit is not logging | `admin_audit_log` and `mcp_tool_calls` are Postgres tables. Loki can lose or expire lines; audit cannot. |
| Errors | Sentry for exceptions, with the same redaction. Sentry event ids are linked from log lines. |

---

## 3. Admin identity and RBAC

### 3.1 Realm separation

| Aspect | Admin realm | POS realm |
|--------|-------------|-----------|
| Host | `admin.kdng.com` behind Cloudflare Access | `app.kdng.com`, `api.kdng.com` |
| API tree | `/v1/admin/*` | `/v1/*` |
| Cookie | `__Host-kdng_admin` (Secure, HttpOnly, SameSite=Strict, Path=/, no Domain) | separate name and host |
| Token | JWS EdDSA, `aud=admin`, `iss=https://admin.kdng.com`, `kid` from the admin key set | `aud=pos` |
| Signing key | Admin key, own KMS entry, never shared with the POS or licence keys | POS key |
| Identity store | `platform.staff_users`, `staff_sessions`, `staff_passkeys` | `pos.users` |
| Validation | Verify signature with the admin key set only, then check `aud`, `exp`, then load `staff_sessions` by `sid` | admin tokens fail signature check |

Cloudflare Access is the outer gate. The API additionally validates the `Cf-Access-Jwt-Assertion` header (issuer, audience, signature, expiry) and rejects requests without it in production. Never trust Access alone.

### 3.2 Authentication and session

| Step | Rule |
|------|------|
| 1. Edge | Cloudflare Access admits the user from the staff identity provider. |
| 2. First factor | Staff credential check against `staff_users` (Argon2id password or SSO assertion, whichever the team already uses). Rate limited and locked on repeated failure. |
| 3. Second factor | WebAuthn passkey (`userVerification: required`). TOTP fallback is allowed only when no passkey is registered or the passkey is temporarily unavailable, and the session is then marked `amr=[pwd,otp]`, `acr=mfa`. |
| 4. Enrolment | First login forces enrolment. At least one passkey is required for any role holding `approvals.decide`, `staff.*`, or `keys.rotate`. |
| 5. Session row | `staff_sessions`: `absolute_expires_at = created + 8 h`, `last_seen_at`, `revoked_at`, `amr`, `mfa_at`, `stepup_at`, `ip`, `ua_hash`. |
| 6. Access token | 10 min JWT (default) carrying `sid`, `sub`, `amr`, `acr`, `stepup_at`. Refresh is a call to `/v1/admin/auth/refresh` that checks the session row. |
| 7. Idle timeout | 30 min since `last_seen_at`. `last_seen_at` is written at most once per minute per session to avoid a write per request. |
| 8. Absolute timeout | 8 h, no extension. |
| 9. Revocation | Setting `revoked_at` takes effect on the next request because the guard loads the session. Role change, disable, and MFA reset revoke all sessions of the target. |
| 10. CSRF | SameSite=Strict, `Origin` must equal the admin host, and a custom header `X-KDNG-Admin: 1` is required on mutating requests. No CORS. |

Step-up: permissions flagged `stepup` require `stepup_at` within the last 5 min (default). A step-up is a fresh WebAuthn assertion with `userVerification: required`, issued from `POST /v1/admin/auth/stepup`. The assertion challenge is server-generated and single use.

### 3.3 Permission catalog

Class: `M` = metadata/operational, `S` = sensitive (tenant data, secrets, impersonation, or staff identity). `Step-up` = fresh passkey required. `2P` = two-person approval.

| Permission | Meaning | Class | Step-up | 2P |
|------------|---------|-------|---------|----|
| `overview.read` | Overview screen aggregates | M | | |
| `tenants.read` | List and view tenants (metadata) | M | | |
| `tenants.create` | Provision a tenant | M | | |
| `tenants.update` | Edit tenant profile, contacts, tags | M | | |
| `tenants.suspend` | Suspend or reactivate | M | yes | |
| `tenants.export` | Trigger tenant data export to the owner | S | yes | |
| `tenants.restore` | Restore tenant data from backup | S | yes | yes |
| `tenants.delete` | Hard delete | S | yes | yes |
| `tenants.data.read` | Run audited support read tools against tenant data | S | | |
| `tenants.impersonate` | Start a read-only impersonation session | S | yes | |
| `tenants.impersonate.write` | Impersonation with write capability | S | yes | |
| `subscriptions.read` | View subscriptions | M | | |
| `subscriptions.update` | Change plan, extend trial, change state | M | | |
| `billing.read` | View platform invoices | M | | |
| `billing.invoice.issue` | Issue, void, or mark paid | M | yes | |
| `billing.credit` | Credit note or adjustment | M | yes | |
| `licenses.read` | View licences and devices | M | | |
| `licenses.issue` | Reissue licence | M | | |
| `licenses.revoke` | Revoke licence or device | M | yes | |
| `support.tickets.read` | View tickets | M | | |
| `support.tickets.write` | Reply, assign, close | M | | |
| `support.tools.run` | Run a whitelisted support tool (needs `tenants.data.read` for data tools) | S | | |
| `plans.read` / `plans.write` | Plans, limits | M | write: yes | |
| `features.read` | Flags, matrix, overrides, rollouts | M | | |
| `features.write` | Create/edit flags, plan matrix | M | | |
| `features.override` | Tenant overrides (must carry reason and expiry) | M | | |
| `features.rollout` | Start, pause, advance rollouts, promote staging to production | M | yes | |
| `modules.read` | Module registry | M | | |
| `modules.write` | Register/edit module definitions | M | | |
| `modules.tenant.manage` | Enable/disable a module for a tenant, edit config | M | | |
| `modules.secrets.write` | Set or rotate a module secret (write-only) | S | yes | |
| `mcp.servers.read` | MCP servers, clients, calls (metadata) | M | | |
| `mcp.servers.manage` | Enable/suspend per-tenant MCP server, revoke clients | M | yes | |
| `mcp.tools.manage` | Tool registry | M | | |
| `mcp.calls.read` | View tool-call detail for a tenant | S | | |
| `apikeys.read` / `apikeys.manage` | API keys | M | manage: yes | |
| `webhooks.read` / `webhooks.manage` | Webhook endpoints and deliveries | M | | |
| `releases.read` | View releases and deployments | M | | |
| `releases.write` | Create/publish release records, set min supported version | M | | |
| `releases.rollout` | Change POS rollout percentage or channel | M | yes | |
| `deployments.trigger` | Trigger deploy or rollback via CI | M | yes | |
| `health.read` | System health | M | | |
| `logs.read` | Log explorer | M | | |
| `logs.live` | Live tail | M | | |
| `alerts.read` / `alerts.write` | Alert rules | M | | |
| `db.read` | Database screen (sizes, connections, replication, bloat) | M | | |
| `backups.read` | Backup runs and WAL archive state | M | | |
| `backups.drill` | Trigger a restore drill to scratch | M | yes | |
| `maintenance.read` / `maintenance.write` | Windows | M | | |
| `announcements.write` | Announcements | M | | |
| `killswitch.toggle` | Activate or release a kill switch | M | yes | |
| `cron.read` / `cron.run` | Cron job list and run-now | M | | |
| `staff.read` | List staff, sessions | M | | |
| `staff.create` | Invite staff | M | yes | |
| `staff.disable` | Disable staff, revoke sessions | M | yes | |
| `staff.role.change` | Change a staff member's role | S | yes | yes |
| `staff.mfa.reset` | Reset a staff member's MFA | S | yes | yes |
| `roles.read` / `roles.write` | Role definitions and their permissions | S | write: yes | |
| `approvals.read` | See approval queue | M | | |
| `approvals.decide` | Approve or reject (further limited per action by the approver rule in 4.3) | S | yes | |
| `audit.read` | Audit log search | M | | |
| `audit.export` | Export audit log | S | yes | |
| `audit.verify` | Trigger chain verification | M | | |
| `settings.read` / `settings.write` | Console settings | M | write: yes | |
| `keys.rotate` | Rotate admin signing key, licence key, or KEK | S | yes | yes |

The catalog lives in code (`admin/permissions.catalog.ts`, a typed `const`). `role_permissions.permission` is validated against it at boot and by the `roles.write` endpoint. There is no `permissions` table, so adding a permission is a code change and never a migration.

### 3.4 Role to permission mapping

Matching rule: exact name, or a trailing wildcard on whole segments (`support.*`). `*` is allowed only for the system role `super_admin` (`is_superuser`). There are no leading wildcards, so `*.read` cannot accidentally match `tenants.data.read`.

| Role | `is_system` | Permissions |
|------|-------------|-------------|
| `super_admin` | yes | `*` |
| `platform_admin` | yes | `overview.read`, `tenants.read`, `subscriptions.read`, `licenses.read`, `features.*`, `plans.read`, `modules.*` (except `modules.secrets.write`), `mcp.servers.read`, `mcp.tools.manage`, `apikeys.read`, `webhooks.*`, `releases.*`, `deployments.trigger`, `health.read`, `logs.*`, `alerts.*`, `db.read`, `backups.*`, `maintenance.*`, `announcements.write`, `killswitch.toggle`, `cron.*`, `approvals.read`, `approvals.decide`, `audit.read`, `settings.read` |
| `billing_admin` | yes | `overview.read`, `tenants.read`, `subscriptions.*`, `billing.*`, `plans.*`, `licenses.read`, `licenses.issue`, `approvals.read` |
| `support_lead` | yes | `overview.read`, `tenants.read`, `tenants.update`, `tenants.export`, `tenants.data.read`, `tenants.impersonate`, `tenants.impersonate.write`, `subscriptions.read`, `licenses.*`, `support.*`, `features.read`, `features.override`, `modules.read`, `modules.tenant.manage`, `mcp.servers.read`, `mcp.calls.read`, `approvals.read`, `approvals.decide`, `health.read`, `announcements.write` |
| `support_agent` | yes | `overview.read`, `tenants.read`, `tenants.data.read`, `tenants.impersonate`, `subscriptions.read`, `licenses.read`, `licenses.issue`, `support.tickets.read`, `support.tickets.write`, `support.tools.run`, `features.read`, `health.read`, `approvals.read` |
| `release_manager` | yes | `overview.read`, `releases.*`, `deployments.trigger`, `health.read`, `logs.read`, `maintenance.read`, `announcements.write`, `features.read`, `approvals.read` |
| `security_officer` | yes | `overview.read`, `staff.read`, `staff.create`, `staff.disable`, `staff.role.change`, `staff.mfa.reset`, `roles.*`, `keys.rotate`, `audit.*`, `approvals.read`, `approvals.decide`, `settings.*`, `mcp.servers.read`, `logs.read` |
| `auditor` | yes | `overview.read`, `tenants.read`, `subscriptions.read`, `billing.read`, `licenses.read`, `support.tickets.read`, `plans.read`, `features.read`, `modules.read`, `mcp.servers.read`, `apikeys.read`, `webhooks.read`, `releases.read`, `health.read`, `logs.read`, `alerts.read`, `db.read`, `backups.read`, `maintenance.read`, `cron.read`, `staff.read`, `roles.read`, `approvals.read`, `audit.read`, `audit.verify`, `settings.read` |

Notes:

- `support_agent` may impersonate only with a ticket assigned to them (policy, section 3.5). Consent-based impersonation requires `support_lead`.
- `billing_admin` cannot see tenant data and cannot suspend.
- `super_admin` is intended for two to three named people, not daily work. It is still subject to every two-person rule (no self-approval).
- Custom roles are allowed (`is_system = false`), but may not contain `*`. A custom role cannot be granted a permission the creator does not hold (no privilege escalation by role editing).

### 3.5 Enforcement: guard and policy

Three layers, evaluated in order. A failure at any layer returns RFC 9457 `403` and writes a `denied` audit entry.

| Layer | Class | Checks |
|-------|-------|--------|
| 1. Authentication | `AdminAuthGuard` (global on `/v1/admin/*`) | CF Access assertion, token signature with admin key set, `aud=admin`, `exp`, session row exists and not revoked, idle < 30 min, absolute < 8 h, `acr` is MFA. |
| 2. Permission | `PermissionGuard` + `@RequirePermission('x.y')` | The session's role permissions (cached per `sid` with a `roles_version` counter; invalidated by `NOTIFY roles_changed`) contain the permission. If catalog says `stepup`, requires `stepup_at` within 5 min, otherwise returns `403` with `type: .../step-up-required`. |
| 3. Policy | `*.policy.ts` classes via `@UsePolicy(TenantImpersonatePolicy)` | Resource and context rules that RBAC cannot express. |

```ts
// Controller usage
@Post('tenants/:id/suspend')
@RequirePermission('tenants.suspend')
@Audited('tenants.suspend', { target: 'tenant', idParam: 'id' })
async suspend(@Param('id') id: string, @Body() dto: SuspendDto, @Actor() actor: Staff) {
  return this.tenants.suspend(id, dto, actor);
}

@Post('tenants/:id/restore')
@RequirePermission('tenants.restore')
@RequiresApproval('tenant.restore')          // interceptor creates approval_request, returns 202
async restore(...) { ... }
```

```ts
// Policy example
export class ImpersonatePolicy implements Policy<{ tenantId: string; ticketId?: string }> {
  async check(actor: Staff, ctx: PolicyCtx, input) {
    if (input.tenantId === actor.tenantScope) return deny('staff-not-tenant');
    if (actor.role === 'support_agent') {
      const t = await ctx.tickets.get(input.ticketId);
      if (!t || t.tenantId !== input.tenantId || t.assigneeId !== actor.id || t.status === 'closed')
        return deny('ticket-required');
    } else if (!(await ctx.consent.valid(input.tenantId))) {
      if (!input.ticketId) return deny('consent-or-ticket-required');
    }
    return allow();
  }
}
```

Policies shipped in v1:

| Policy | Rule |
|--------|------|
| `ImpersonatePolicy` | Consent or ticket required; agents only on their assigned open ticket; duration cap; one active session per staff. |
| `StaffTargetPolicy` | Actor cannot change their own role, disable themselves, or reset their own MFA. |
| `RoleEditPolicy` | No `*` in custom roles; no granting permissions the actor lacks; system roles immutable. |
| `OverridePolicy` | Override must carry `reason` and `expires_at` (max default 90 days), except for `super_admin`. |
| `SupportToolPolicy` | Tool must be in the whitelist; tenant must have an open ticket or active consent; result rows are capped. |
| `LastSuperAdminPolicy` | See 3.6. |

### 3.6 Rule: never remove the last Super Admin

Definition: there must always be at least one staff user who is `active`, holds a role with `is_superuser = true`, and has at least one usable MFA credential. Recommended minimum is two; an alert (`staff.super_admin_count < 2`) warns because two-person approval needs two distinct humans.

Applies to: role change away from `super_admin`, disable, delete, passkey revoke or MFA reset of the last credential, and role editing that clears `is_superuser`.

Enforced in three places:

1. Service layer: friendly `409` with `type: .../last-super-admin`.
2. Database: a statement-level trigger that takes an advisory lock, then counts. Concurrent demotions serialize, and the second sees the first's commit.
3. Approval executor: re-validates at execution time (the world may have changed since the request).

```sql
CREATE OR REPLACE FUNCTION platform.guard_last_super_admin() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('platform.super_admin'));
  IF (SELECT count(*)
        FROM platform.staff_users u
        JOIN platform.staff_roles r ON r.id = u.role_id
       WHERE r.is_superuser
         AND u.status = 'active'
         AND (EXISTS (SELECT 1 FROM platform.staff_passkeys p
                       WHERE p.staff_id = u.id AND p.revoked_at IS NULL)
              OR u.totp_enrolled)) < 1
  THEN
    RAISE EXCEPTION 'cannot remove the last active super admin'
      USING ERRCODE = 'P0001', HINT = 'last-super-admin';
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER trg_staff_users_last_super
  AFTER UPDATE OR DELETE ON platform.staff_users
  FOR EACH STATEMENT EXECUTE FUNCTION platform.guard_last_super_admin();

CREATE TRIGGER trg_staff_passkeys_last_super
  AFTER UPDATE OR DELETE ON platform.staff_passkeys
  FOR EACH STATEMENT EXECUTE FUNCTION platform.guard_last_super_admin();
```

Assumption: `staff_users` has `status text` (`invited|active|disabled`) and a `totp_enrolled boolean`. Adjust to the real columns when migrating.

Break-glass if all super admins are locked out: a documented procedure that needs two named engineers using the `kdng_owner` credential in a Termius session, with the session recorded and the action written to the audit log by hand afterwards. It is intentionally awkward and is not an API.

---

## 4. Two-person approval

### 4.1 Actions covered

| Action key | Triggered by (permission) | Approver rule | TTL to decide | Executor |
|------------|---------------------------|---------------|---------------|----------|
| `tenant.restore` | `tenants.restore` | `platform_admin` or `super_admin`, not requester | 24 h | Logical restore from a scratch PITR cluster (4.6) |
| `tenant.hard_delete` | `tenants.delete` | `super_admin`, not requester | 24 h | Tombstone then purge (4.6) |
| `staff.role_change` | `staff.role.change` | `security_officer` or `super_admin`, not requester, not target | 24 h | Update `staff_users.role_id`, revoke target sessions |
| `staff.mfa_reset` | `staff.mfa.reset` | `security_officer` or `super_admin`, not requester, not target | 4 h | Revoke passkeys and TOTP, force re-enrolment, revoke sessions |
| `keys.rotate` | `keys.rotate` | `super_admin` and not requester | 24 h | Rotate admin signing key, licence key, or KEK (new `kid`, old kept for verification) |

New approvable actions are added by registering `{ key, permission, approverRule, ttl, executor, payloadSchema }` in `approval.registry.ts`. No schema change.

### 4.2 State machine

```mermaid
stateDiagram-v2
  [*] --> requested: POST (requester has permission)
  requested --> approved: approver passkey step-up OK, approver != requester
  requested --> rejected: approver rejects (reason required)
  requested --> cancelled: requester cancels
  requested --> expired: now > expires_at (sweeper)
  approved --> executing: worker claims job
  approved --> expired: now > execute_by (stale approval is never run)
  executing --> executed: executor finished all steps
  executing --> executing: retry with backoff (attempts < max)
  executing --> failed: attempts exhausted or non-retryable error
  rejected --> [*]
  cancelled --> [*]
  expired --> [*]
  executed --> [*]
  failed --> [*]
```

`executing` and `cancelled` are small additions to the requested state set. `failed` is terminal; retrying means a new request (new approval), because the world may have changed.

### 4.3 Rules

| Rule | Mechanism |
|------|-----------|
| No self-approval | DB `CHECK (approver_id IS NULL OR approver_id <> requested_by)`, plus service check, plus approver cannot be the target of `staff.*` actions. |
| Approver eligibility | Holds `approvals.decide` and satisfies the action's approver rule (4.1). Checked at decision time against current role. |
| Payload binding | `payload_sha256 = sha256(canonical_json(action, target_id, payload))` is stored at request time. The approver's UI renders from the stored payload. The executor recomputes and aborts on mismatch. Approval cannot be reused for a different payload. |
| Step-up with passkey | Approve and reject require a fresh WebAuthn assertion (UV required). The challenge is `sha256(approval_id || payload_sha256 || nonce)`, so the signature is bound to this exact request. The `credential_id` used is stored on the row. TOTP cannot approve. |
| Request step-up | The requester also needs `stepup_at` within 5 min when the permission is `stepup`. |
| One decision | `UPDATE ... WHERE status = 'requested' RETURNING`. Second decider gets `409`. |
| Staleness | Requests carry `expected_state` where relevant (e.g. current role of the target). The executor aborts with `precondition-failed` if the target changed. |
| Expiry | Sweeper (pg-boss cron, every minute) sets `expired`. Approved requests carry `execute_by = approved_at + 1 h` (default). |
| Notification | Eligible approvers are notified (email plus console badge). The requester is notified of the outcome. |
| Audit | Every transition writes an `admin_audit_log` entry with `approval_id`. The executed action's own entry also references it. |

### 4.4 Request/approve flow

```
Requester                    admin-api                                   pg-boss / worker
   | POST /tenants/{id}/restore  |                                              |
   |---------------------------->| PermissionGuard (tenants.restore, step-up)   |
   |                             | @RequiresApproval -> INSERT approval_requests|
   |<---- 202 {approval_id} -----|   status=requested, payload_sha256          |
   |                                                                            |
Approver                         |                                              |
   | GET /approvals/{id}         |                                              |
   | POST /approvals/{id}/challenge  -> returns WebAuthn options (bound challenge)
   | POST /approvals/{id}/approve {assertion}                                   |
   |---------------------------->| verify assertion, approver != requester,     |
   |                             | eligible, status requested -> approved       |
   |                             | boss.send('approval.execute',                |
   |                             |   {approval_id}, {singletonKey: approval_id, |
   |                             |    retryLimit: 5, retryBackoff: true})        |
   |<---------- 200 ------------|--------------------------------------------->|
   |                                                                            | claim + run
```

### 4.5 Idempotent execution

```sql
-- claim (worker). Returns 0 rows when already terminal or locked by a live attempt.
UPDATE platform.approval_requests
   SET status = 'executing', attempts = attempts + 1,
       locked_until = now() + interval '10 minutes', updated_at = now()
 WHERE id = $1
   AND status IN ('approved', 'executing')
   AND (locked_until IS NULL OR locked_until < now())
   AND now() < execute_by
RETURNING *;
```

| Property | How |
|----------|-----|
| At-most-one queued job | pg-boss `singletonKey = approval_id`. |
| At-most-one runner | The claim above plus `locked_until` lease. |
| Safe replay | Executors are step-based. Each step records completion in `approval_requests.result.steps[]` and each step is itself idempotent (upsert, `IF NOT EXISTS`, or guarded by `WHERE state = $from`). A retry resumes after the last completed step. |
| Downstream idempotency | External calls (storage, email) use `idempotency_key = approval_id:step`. |
| Terminal write | `executed` or `failed` is set in the same transaction as the final step's DB effects where possible. |
| Observability | `approval.execute` failures page via the `approvals.failed` alert rule. |

### 4.6 Executors in more detail

**Tenant restore.** One database means PITR is cluster-wide, so "restore a tenant" is a logical restore, not a pgBackRest restore over production:

1. Set tenant to read-only (kill switch scoped to the tenant). Record the restore point `T`.
2. Restore a scratch cluster from pgBackRest to `T` (worker-driven runbook, isolated network, no outbound).
3. Export the tenant's rows from every `pos` table filtered by `tenant_id` (a registry of tenant-scoped tables is generated from the catalog and checked in CI so a new table cannot be forgotten).
4. In one transaction on production: archive current rows (to S3), delete, load restored rows, verify row counts and FK integrity.
5. Release the read-only switch, destroy the scratch cluster, write the audit entry.

**Hard delete.** Phase 1: tenant `status = 'deleting'`, licence revoked, MCP server and API keys disabled, final export offered. Phase 2 (after the retention period, configurable, default proposed 30 days): purge `pos` rows by `tenant_id` in batches, delete object prefixes, destroy module secrets, scrub PII on the `platform.tenants` tombstone while retaining what invoicing law requires. Backups keep the data until their expiry; this must be stated in the customer terms.

**Staff role change.** Revalidates `LastSuperAdminPolicy`, updates `role_id`, bumps `roles_version`, revokes the target's sessions so the new permissions apply on next login.

**Key rotation.** Generate a new key in KMS, publish the new `kid` to the verifier set (admin JWKS, licence key list served at `/.well-known/kdng-licence-keys`), start signing with it, keep the old one in the verify set until the maximum token lifetime has passed (14 days for licences), then retire it.

---

## 5. Entitlements and feature-flag engine

### 5.1 Concepts

| Concept | Definition |
|---------|------------|
| Feature | A named, typed, versioned capability or switch (`features` row). Types: `boolean`, `integer`, `string`, `enum`, `json`. |
| Limit | A numeric quota (`shops`, `devices`, `users`, `products`, `mcp_calls_per_day`). Keyed by `limit_key`, held in `plan_limits`, overridable per tenant. Limits skip the flag order below: override then plan. `NULL` means unlimited. |
| Plan default | `plan_features` row per `(plan, feature, environment)`. |
| Override | `tenant_feature_overrides` row. Carries reason, optional ticket, and expiry. |
| Rollout | `feature_rollouts` row: percentage and targeting for a feature in an environment. |
| Kill switch | `kill_switches` row that forces a feature, module, or whole capability to its off/safe state. Highest priority. |
| Environment | `staging` or `production`. Every value-bearing row is keyed by environment. A tenant has `tenants.environment` (`production` by default; internal, demo, and QA tenants are `staging`). The resolver uses the tenant's environment. One database, no cross-contamination. |

### 5.2 Resolution order

Evaluated per `(tenant, feature)`. First hit wins.

| Step | Source | Applies when | Result |
|------|--------|--------------|--------|
| 1 | Kill switch | An active `kill_switches` row matches by feature, module, or global scope, and `auto_release_at` has not passed | Feature's off value (`false`, `0`, or the feature's `kill_value`) |
| 2 | Tenant override | Row exists in the tenant's environment, `revoked_at IS NULL`, and `expires_at IS NULL OR expires_at > now()` | Override `value` |
| 3 | Targeting / rollout | A `running` rollout exists for the feature+environment, the tenant matches the targeting rules, the tenant's plan is eligible for the feature, and the tenant's bucket is below the percentage | Rollout `value` |
| 4 | Plan default | `plan_features` row for the tenant's plan and environment | Plan value |
| 5 | Feature default | `features.default_value` | Default |

Plan eligibility in step 3: a rollout can raise a feature only for plans that have a `plan_features` row for it (even with `value = false`). This stops a percentage rollout from handing a paid feature to a free-plan tenant.

Deterministic bucket:

```ts
// bucket in [0, 10000). Same tenant + feature + salt always gives the same bucket.
function bucket(featureKey: string, salt: string, tenantId: string): number {
  const h = sha256(`${featureKey}:${salt}:${tenantId}`);   // 32 bytes
  return h.readUInt32BE(0) % 10000;
}
const inRollout = bucket(key, rollout.salt, tenantId) < rollout.percentageBp;  // bp = basis points
```

Properties: raising the percentage only adds tenants (monotonic), never reshuffles who is in. Changing `salt` reshuffles deliberately (for a fresh experiment). `percentageBp` has 0.01% granularity.

Targeting rules (`feature_rollouts.targeting` jsonb, validated by schema):

```json
{
  "include": { "plans": ["pro", "business"], "tags": ["beta"], "countries": ["KH"], "tenant_ids": [] },
  "exclude": { "tenant_ids": ["0194..."], "tags": ["do-not-touch"] }
}
```

`exclude` wins over `include`. Empty `include` means everyone eligible by plan.

Resolver pseudocode (pure function over loaded inputs, unit-tested with table-driven cases):

```ts
export function resolve(f: Feature, ctx: TenantCtx, inp: Inputs, now: Date): Resolved {
  const ks = inp.killSwitches.find(k => k.active && matches(k, f) && !released(k, now));
  if (ks) return { value: f.killValue ?? offOf(f), source: 'kill_switch', ref: ks.key };

  const ov = inp.overrides.find(o => o.featureId === f.id && !o.revokedAt && (!o.expiresAt || o.expiresAt > now));
  if (ov) return { value: ov.value, source: 'override', ref: ov.id, until: ov.expiresAt };

  const ro = inp.rollouts.find(r => r.featureId === f.id && r.status === 'running');
  if (ro && planEligible(f, ctx.plan, inp) && targets(ro.targeting, ctx)
        && bucket(f.key, ro.salt, ctx.tenantId) < ro.percentageBp)
    return { value: ro.value, source: 'rollout', ref: ro.id };

  const pf = inp.planFeatures.find(p => p.featureId === f.id);
  if (pf) return { value: pf.value, source: 'plan' };

  return { value: f.defaultValue, source: 'default' };
}
```

The resolver returns `source` and `ref`, which the Tenant detail "Features" tab displays ("why is this on?"). That explanation is a first-class output, not a debug aid.

### 5.3 Compilation to the licence token

The compiler runs `resolve` over every feature whose `audience` includes `pos`, and every limit, then produces a compact claim set.

```json
{
  "iss": "https://api.kdng.com",
  "sub": "0194f2e6-...-tenant",
  "jti": "0194f2e6-...-licence",
  "iat": 1766300000,
  "nbf": 1766300000,
  "exp": 1767509600,
  "ref": 1766386400,
  "plan": "pro",
  "env": "production",
  "state": "active",
  "mode": "full",
  "grace_until": null,
  "lim": { "shops": 3, "devices": 8, "users": 25 },
  "ft":  { "pos.split_bill": true, "pos.loyalty": true, "inv.batch_tracking": false, "pos.release_channel": "stable" },
  "etag": "b3c1...",
  "did": "device-uuid"
}
```

| Claim | Rule |
|-------|------|
| Format | JWS Compact, `alg: EdDSA` (Ed25519), header `kid`. |
| `exp` | `iat + 14 days`. This is the offline validity. |
| `ref` | `iat + 24 h` (default). POS tries to refresh after `ref` when online; failure is not an error until `exp`. |
| `state`, `mode` | `trial\|active\|past_due\|suspended\|cancelled` and `full\|warn\|read_only`. `past_due` yields `mode=warn` with `grace_until = past_due_at + 7 d`. `suspended` yields `read_only`. |
| `did` | Per-device token (device activation recorded in `licenses`). Limits are checked at activation and at sync, not on every sale. |
| `ft` | Only features with `audience` containing `pos`. Server-only and admin-only flags are never serialized. |
| `etag` | Hash of the canonical claim set without `iat/exp/jti`. POS sends `If-None-Match`; unchanged state returns `304` plus a re-signed envelope only when close to `ref`. |
| Keys | Public key set shipped with the app and refreshable from `/.well-known/kdng-licence-keys` (cached). Rotation overlap is at least the max token lifetime. |
| Revocation | Offline devices cannot learn about revocation until they sync. Hard bound is `exp` (14 d). Server-side enforcement (5.4) is authoritative whenever the device is online or syncing. |

What the POS does with it: at launch, verify signature and `nbf/exp`, apply `mode`, gate UI by `ft` and `lim`. At `exp`, the till goes read-only, never data-destroying; sales captured offline stay queued until a valid licence is back.

### 5.4 Server-side enforcement and cache

The licence is a convenience for offline UX. The API never trusts it for entitlement decisions.

```ts
@RequireEntitlement('inv.batch_tracking')       // boolean feature
@RequireLimit('devices', { onExceed: 'block' })  // numeric, checked on activation / create
```

| Item | Design |
|------|--------|
| Cache | In-process per instance: `Map<tenantId, { etag, resolved, loadedAt }>`, capacity-bounded (LRU), TTL 60 s (default) as a safety net. |
| Load | `SELECT` from `platform.runtime_entitlement_inputs` inside a transaction with `app.tenant_id` set. One query per tenant per miss. |
| Invalidation | Writers call `SELECT pg_notify('entitlements_changed', $payload)` inside the same transaction as the change. Delivery happens at commit. Payload is `{"t":"<tenant_id>"}` or `{"t":"*","f":"<feature_key>"}` (well under the 8000-byte limit). Instances evict the tenant (or everything touching the feature). |
| PgBouncer | `LISTEN` does not work in transaction mode. Each instance opens one dedicated connection through a session-mode listener (or directly to Postgres) used only for `LISTEN`. On reconnect, flush the whole cache to cover missed notifications. |
| Fan-out cost | Plan or rollout changes notify `*` and rely on lazy recompute; no mass licence re-signing. Licences are re-signed on the next device refresh when `etag` differs. |
| Failure mode | If the DB is unreachable, serve stale cache and fail the request only when the cache has no entry. Never default to "allow everything" for paid features. |

Notification sources:

| Change | Notification |
|--------|--------------|
| `tenant_feature_overrides` insert/update/revoke | `entitlements_changed {t: tenant}` |
| `plan_features`, `plan_limits` edit | `{t: "*"}` |
| `feature_rollouts` status or percentage change | `{t: "*", f: feature_key}` |
| `kill_switches` toggle | also `runtime_state_changed` (section 9) and `entitlements_changed {t: "*"}` |
| Subscription state change | `{t: tenant}` |

Override expiry does not rely on a sweeper: the resolver filters on `expires_at > now()`. A cron only marks expired rows for display and schedules a `licence.reissue` for the affected tenant, and the cache TTL covers the gap.

### 5.5 Staging vs Production values

| Aspect | Rule |
|--------|------|
| Storage | `plan_features`, `tenant_feature_overrides`, `feature_rollouts`, and `kill_switches` all carry `environment`. The console shows two columns (staging, production) for every feature. |
| Evaluation | By `tenants.environment`. A staging tenant never sees production values or vice versa. |
| Promote | `POST /v1/admin/features/{id}/promote` copies staging values (plan matrix and default) to production as a diff the staff member reviews and confirms (permission `features.rollout`, step-up). The audit entry stores the diff. |
| Overrides and rollouts | Not promoted automatically. They are intentionally per environment. |
| Staging deployments | A separate staging deployment may use a separate database from production. The same migrations and console apply. The per-environment columns exist so the production console can still configure and rehearse flags on staging-flagged internal tenants. |

### 5.6 Flag lifecycle

| Status | Meaning | Allowed next | Constraint |
|--------|---------|--------------|------------|
| `draft` | Defined, not evaluated for anyone (value is `default_value`) | `staging` | Needs `key`, `kind`, `value_schema`, owner. |
| `staging` | Values editable and evaluated for staging tenants only | `active`, `draft` | Promotion requires at least one staging value set. |
| `active` | Evaluated in production | `deprecated` | |
| `deprecated` | Rolled to 100% or retired; code removal scheduled; `sunset_at` required | `archived`, `active` | UI shows "remove code by". |
| `archived` | Not evaluated; resolver returns `default_value`; row kept for audit | none | Key cannot be reused. |

Flag kinds and their expected lifetimes:

| Kind | Purpose | Lifetime | Hygiene |
|------|---------|----------|---------|
| `release` | Ship dark, roll out gradually | Temporary | Report: `active` and 100% for more than 90 days (default) is "stale, remove the flag" |
| `plan_gate` | Differentiates plans | Permanent | None |
| `ops` | Operational switch (kill value, degrade mode) | Permanent | Must have a kill switch row seeded |
| `experiment` | A/B | Temporary | Needs `sunset_at` |

Validation: values are validated against `features.value_schema` (JSON Schema) on every write, in override, plan, and rollout paths.

---

## 6. Module and integration registry

### 6.1 Model

A module is a first-party capability that plugs into a named extension point. New capabilities need a manifest in code and rows in three tables. No DDL.

| Kind | Extension point | Examples |
|------|-----------------|----------|
| `payment_provider` | `PaymentProvider` interface (create intent, capture, refund, webhook verify) | local bank QR, card acquirer |
| `notification_channel` | `NotificationChannel` (send, delivery receipt) | SMS, email, chat messaging |
| `mcp_tool_pack` | `McpToolPack` (tool definitions + handlers) | sales analytics, inventory |
| `exporter` | `Exporter` (stream rows to a target) | accounting export, CSV, BI |
| `tax_scheme`, `receipt_printer`, `loyalty_provider` | reserved | later |

Module manifest (code):

```ts
export const manifest: ModuleManifest = {
  key: 'payment.example_bank_qr',          // ^[a-z][a-z0-9_.]*$
  kind: 'payment_provider',
  version: '1.2.0',
  name: 'Example Bank QR',
  requiredFeature: 'module.payment.example_bank_qr',   // gate: flag + plan matrix
  configSchema: { /* JSON Schema 2020-12 */
    type: 'object', additionalProperties: false,
    required: ['merchantId', 'currency'],
    properties: {
      merchantId: { type: 'string', minLength: 4, maxLength: 64 },
      currency:   { enum: ['KHR', 'USD'] },
      settlementAccountLast4: { type: 'string', pattern: '^[0-9]{4}$' }
    }
  },
  secrets: [
    { name: 'api_key',        required: true },
    { name: 'webhook_secret', required: true }
  ],
  handler: () => import('./example-bank-qr.provider')
};
```

On deploy, a startup task upserts manifests into `platform.modules` by `(key, version)`: `config_schema`, `secrets`, `required_feature_id`, `status`. The console reads the table and renders the config form from the schema, so the UI also needs no change per module.

### 6.2 Gating

A module can be enabled for a tenant only if all hold. The same check runs on enable and on every use (adapter factory), because plans change.

1. `modules.status = 'active'`.
2. The `required_feature_id` resolves truthy for the tenant (section 5), which already encodes plan matrix, overrides, rollout, and kill switch.
3. `tenant_modules.config` validates against `modules.config_schema` (Ajv, `additionalProperties: false`).
4. All `required` secrets exist.
5. A passing connectivity check (`module.healthcheck`) before status becomes `active`.

A kill switch targeting the module (or its feature) forces the adapter factory to return a "disabled" adapter; callers handle that explicitly.

### 6.3 Secrets and envelope encryption

| Item | Design |
|------|--------|
| Algorithm | AES-256-GCM per-secret data key (DEK). |
| Key hierarchy | DEK wrapped by a key-encryption key (KEK) held in a KMS-like interface (`KeyWrapper`). Implementations: cloud KMS, Vault transit, or a sealed local key for early stages. The code depends only on the interface. |
| AAD | `tenant_module_id || name || version` is bound as additional authenticated data, so a ciphertext cannot be moved to another tenant or name. |
| Stored | `ciphertext, nonce, wrapped_dek, kek_id, alg, version`. No plaintext, no reversible hint beyond an optional `last4` the staff member typed. |
| Write path | `PUT /v1/admin/tenants/{id}/modules/{key}/secrets/{name}` is write-only. Responses never contain the value. Requires `modules.secrets.write` plus step-up. Audit entry records name and version, never the value. |
| Read path | Only the adapter factory in `worker` and `public` processes, through `platform.get_module_secret_envelope()`, then unwrap via KMS, then hold in memory for the request or job. Admin staff have no read path at all. |
| Rotation | New `version` row, old row `retired_at` set after the adapter confirms the new secret works. KEK rotation re-wraps DEKs in a worker job without touching ciphertext. |
| Blast radius | A DB dump alone yields nothing usable; the KMS grant is held by runtime service identities, not by staff and not by `kdng_admin_svc`'s SQL role. |
| Logging | Secret fields are redacted by path in the logger and in Sentry scrubbing. |

### 6.4 Why this avoids schema churn

| Change | What is touched |
|--------|-----------------|
| New payment provider | Manifest file, adapter class, a feature row `module.payment.x`, plan matrix rows |
| New notification channel | Same, kind `notification_channel` |
| New exporter | Same, kind `exporter` |
| New MCP tool pack | Manifest plus tools listed in `mcp_tools` (section 7); grants and calls tables unchanged |
| New config option | Edit `config_schema`; old `tenant_modules.config` rows keep working if the field is optional, or are flagged `status = 'needs_attention'` by the healthcheck job |
| Per-tenant different config | `tenant_modules.config` jsonb |

---

## 7. Per-tenant MCP gateway

The gateway exposes a tenant's data to AI clients through the Model Context Protocol. It follows the public MCP specification and OAuth standards; no specific AI vendor is assumed or required.

### 7.1 Endpoint and discovery

| Item | Design |
|------|--------|
| MCP endpoint | `https://mcp.kdng.com/t/{tenant_slug}/mcp` (Streamable HTTP transport). One logical server per tenant (`mcp_servers`, unique on `tenant_id`). |
| Resource metadata | `/.well-known/oauth-protected-resource/t/{tenant_slug}` (RFC 9728). Lists the authorization server and scopes. |
| Authorization server | `/.well-known/oauth-authorization-server` (RFC 8414), served by the gateway. Endpoints: `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`. |
| Disabled tenant | `404` on discovery and `503` on `/mcp` when the server is disabled, the feature gate is off, or the `mcp.gateway` kill switch is active. |
| Gate | `mcp.enabled` feature (plan matrix) and `mcp_servers.status = 'enabled'`. Enabled only by the tenant owner (consent) or by staff with `mcp.servers.manage` on the owner's request. |

### 7.2 OAuth 2.1 with PKCE

| Aspect | Rule |
|--------|------|
| Grant | Authorization code only. PKCE `S256` is mandatory for all clients. No implicit, no password grant. |
| Client registration | Dynamic registration (RFC 7591) creates an `mcp_clients` row in `pending`. It becomes usable only after the tenant owner approves it in the consent screen. Owners can also pre-register. Redirect URIs are exact-match, `https` or loopback only. |
| Resource indicator | `resource` (RFC 8707) must equal the tenant's MCP endpoint. Access tokens carry `aud = that URL`. A token for tenant A is rejected at tenant B's endpoint. |
| Authentication of the human | Redirect to the POS realm login. Only a user with the tenant `owner` role can approve. The owner sees client name, redirect host, requested scopes, and write-tool toggles. |
| Tokens | Access token: 10 min (default), JWS, `sub = client_id`, `tid = tenant_id`, `scope`, `jti`. Refresh token: opaque, stored hashed, rotated on use, reuse of a rotated token revokes the family. Signing key separate from the POS, admin, and licence keys. |
| Scopes | `mcp:read`, `mcp:write`, `pii:read` plus per-tool scopes (`tool:sales.summary`). The token scope is the intersection of requested scope, consented scope, and current tool grants. |
| Revocation | Owner or staff revokes a client: `mcp_clients.revoked_at` set, refresh family killed, access tokens die within 10 min; the gateway also checks `revoked_at` per call from a short cache invalidated by `NOTIFY`. |

### 7.3 Tools, access classes, and consent

| Rule | Detail |
|------|--------|
| Registry | `mcp_tools` is the catalogue (`key`, `access`, JSON Schemas, `module_id`, `risk`). Tool packs are modules (section 6) and register their tools there. |
| Access classes | `read` and `write`. |
| Read tools | On by default for a consented client within granted scopes. |
| Write tools | Off by default, enforced by `CHECK (access = 'read' OR default_enabled = false)`. Enabled only when all hold: tenant feature `mcp.write_tools`, `mcp_servers.write_tools_enabled`, an explicit owner-consented `mcp_tool_grants` row for that client and tool, and the token carries `mcp:write`. Consent record stores owner user id, timestamp, IP, and the exact tool list. |
| High-risk tools | Refunds, deletions, and user-management are not exposed in v1. `risk = 'high'` tools require a per-call confirmation parameter and are unavailable until a later phase. |
| Idempotency | Write tools require an `idempotency_key` argument. Replays return the stored result. |
| Dry run | Write tools support `dry_run: true` returning the planned change. Recommended first call for clients. |
| Prompt-injection posture | Tool output is data, not instructions. Free-text fields (product names, notes) are returned inside a structured envelope and length-capped. Write tools never accept free-form SQL or arbitrary record ids outside their schema. |
| Implementation | Tools call the same domain services the POS API uses. There is no raw SQL from tool arguments. |

### 7.4 Tenant context through RLS

The gateway uses the same role and the same mechanism as the POS API. There is no second authorization path.

```ts
await db.transaction(async (tx) => {
  await tx.query(`SELECT set_config('app.tenant_id', $1, true)`, [claims.tid]);
  await tx.query(`SELECT set_config('app.actor', $1, true)`, [`mcp:${claims.sub}`]);
  const out = await tool.handler(tx, validatedArgs);          // domain service, RLS applies
  const masked = masker.apply(tool.outputSchema, out, policy); // PII masking
  await tx.query(INSERT_TOOL_CALL, [/* pos.mcp_tool_calls row */]);
  return masked;
});
```

- `tid` comes only from the verified token, never from the URL or a header. The URL slug is resolved to `tenant_id` and must equal `tid`, otherwise `403`.
- `kdng_app` is `NOBYPASSRLS` and tables are `FORCE ROW LEVEL SECURITY`, so a bug in a tool handler cannot read another tenant's rows.
- The tool call row is inserted in the same transaction as the tool's effects, so a committed write always has its audit row and a rolled-back one does not leave a false trail. Denied and rate-limited calls are recorded by a separate short transaction.

### 7.5 Rate limits and quotas

| Limit | Mechanism |
|-------|-----------|
| Edge | Cloudflare rate-limit rule on `mcp.kdng.com` (coarse, per IP and per path). |
| Per client per minute | In-process token bucket; the configured limit is divided by the live instance count, so it is approximate by design (stateless instances, no Redis). Values in `mcp_clients.rate_limit_per_min` with a server-level cap in `mcp_servers.rate_limit_per_min`. |
| Concurrency | Cap on in-flight calls per tenant (default 4). |
| Daily quota | `mcp_servers.daily_quota`, checked against a per-instance cached count of today's rows in `pos.mcp_tool_calls` (refreshed every 30 s). Exceeding returns `429` with `Retry-After`. The limit key `mcp_calls_per_day` also lives in `plan_limits`. |
| Payload | Max request size, max result rows (default 200), max result bytes; truncation is flagged in the response. |
| Timeouts | Per-tool statement timeout via `SET LOCAL statement_timeout` in the same transaction. |

### 7.6 PII masking

| Aspect | Rule |
|--------|------|
| Classification | Tool output JSON Schemas carry `x-pii: "phone"\|"email"\|"name"\|"address"\|"id_number"\|"card"`. The masker is schema-driven, not regex over arbitrary text. |
| Default | `mcp_servers.pii_policy = 'mask'`. Phones become `+855 ** *** 123`, emails `a***@example.com`, names initials, ids and card data fully removed. |
| Reveal | Only when `pii_policy = 'reveal'`, the token has `pii:read`, and the owner consented (recorded). Card data is never revealable. |
| Inputs | Arguments are logged in redacted form (`args_redacted`), applying the same classification to input schemas. |
| Free text | Free-text fields are not scanned; tools that return them (customer notes) are classed `risk = medium` and masked entirely unless `pii:read`. |

### 7.7 Audit table: `pos.mcp_tool_calls`

Every call, including denied, rate-limited, and failed ones, is written. Columns are in section 11.

**Why it lives in `pos`, not `platform`** (the one exception to "everything in `platform`"):

| Reason | Detail |
|--------|--------|
| It is tenant data | Arguments and result digests describe the tenant's business. It belongs under the same isolation as the data it refers to. |
| RLS | `FORCE ROW LEVEL SECURITY`, `tenant_id = current_setting('app.tenant_id')`. The gateway (`kdng_app`) writes it in the same transaction as the tool's effects. The tenant owner can view it in kdng-pos ("what has my AI assistant done?"). |
| Admin default | `kdng_admin_svc` cannot read it, which matches the rule that staff cannot read tenant rows by default. Staff see aggregates through `pos.admin_mcp_usage(tenant_id, from, to)` (SECURITY DEFINER, returns counts, error rates, and top tools only). Detail needs `mcp.calls.read`, a ticket or consent, and goes through the audited support tool. |
| Lifecycle | Tenant export, tenant restore, and hard delete already iterate `pos` tables by `tenant_id`. The table is included automatically. |
| Volume | It is the highest-volume table in the design. It is partitioned monthly and managed by `partition.maintain`, without growing `platform`. |
| Immutability | `kdng_app` has `INSERT, SELECT` only. `REVOKE UPDATE, DELETE, TRUNCATE`. Partition drop is done by `kdng_owner` under retention policy. |

---

## 8. Provisioning transaction

Because there is one database, tenant creation across both schemas can be one atomic transaction. It runs as a SECURITY DEFINER function owned by `kdng_owner`, executable by `kdng_admin_svc`, with a pinned `search_path`. It inserts seed rows only and returns ids; it does not give staff any read access to `pos`.

### 8.1 Steps

| # | Step | Where | Notes |
|---|------|-------|-------|
| 0 | Wizard computes `Idempotency-Key` (UUID) once, when the wizard opens, and sends it on every submit | client | Persisted with the wizard draft so a double click or retry reuses it |
| 1 | Validate input: slug (`^[a-z0-9-]{3,40}$`, not reserved), owner email, plan exists and is public, country, base currency (KHR/USD), timezone, locale (km/en), VAT settings | admin-api | Fails fast with `422` and field errors |
| 2 | Lookup by `provision_key`. If a tenant exists with the same key and the same `provision_hash`, return it (`200`). Same key with a different hash returns `409` | admin-api | Idempotent replay |
| 3 | `BEGIN`; `SELECT platform.provision_tenant($payload::jsonb, $key)` | one transaction | Steps 3a to 3j are inside |
| 3a | Insert `platform.tenants` (`status = 'provisioning'`, `environment`, `provision_key`, `provision_hash`) | platform | Unique on `provision_key` and `slug` |
| 3b | Insert `platform.subscriptions` (`state = 'trial'`, `trial_ends_at`, plan) | platform | |
| 3c | Insert `platform.licenses` placeholder (unsigned record; signing happens post-commit) | platform | |
| 3d | Insert default `tenant_modules` for modules marked `default_on` and gated true | platform | Config may be empty and `pending` |
| 3e | Insert `mcp_servers` row in `disabled` | platform | One per tenant, off by default |
| 3f | `pos`: insert organisation, first shop, tax settings (VAT per default), currencies, receipt template, default roles, and the owner user in `invited` state | pos | `set_config('app.tenant_id', ..., true)` is set inside the function so RLS policies are respected even though the definer is the owner |
| 3g | Insert tenant-visible audit row (`pos.audit_log`: "tenant created") | pos | |
| 3h | Set `tenants.status = 'active'` | platform | |
| 3i | Insert `admin_audit_log` entry `tenants.create` | platform | Last statement, to keep the chain lock short |
| 3j | Enqueue pg-boss job `provision.finalize` in the same transaction (pg-boss supports sending with the caller's client) | pgboss | Outbox pattern: the job exists iff the tenant committed |
| 4 | `COMMIT` | | Success returns `201 { tenant_id }` |
| 5 | Worker `provision.finalize`: sign the first licence, create the storage prefix (idempotent `PutObject` of a marker), send the owner invite (idempotency key `provision:{tenant_id}:invite`), emit `tenant.created` webhook | worker | Each step recorded in `tenants.provision_state` jsonb; retried independently; tenant stays usable if email is delayed |

### 8.2 Idempotency key

| Item | Rule |
|------|------|
| Key | `Idempotency-Key` header, UUID, required on `POST /v1/admin/tenants`. |
| Scope | Unique per tenant creation: `UNIQUE (provision_key)` on `platform.tenants`. |
| Payload check | `provision_hash = sha256(canonical_json(payload))`. Same key plus different payload returns `409`. |
| Retention | Lives as long as the tenant row. |
| Concurrent retry | The unique index serializes it. The loser receives a `23505`, re-reads, and returns the winner's tenant. |
| Failure | Any error before `COMMIT` rolls back everything in both schemas. No orphans, no cleanup job needed. |

```sql
ALTER TABLE platform.tenants
  ADD COLUMN IF NOT EXISTS provision_key  uuid,
  ADD COLUMN IF NOT EXISTS provision_hash bytea,
  ADD COLUMN IF NOT EXISTS provision_state jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'production'
        CHECK (environment IN ('staging','production'));
CREATE UNIQUE INDEX IF NOT EXISTS tenants_provision_key_uq
  ON platform.tenants (provision_key) WHERE provision_key IS NOT NULL;
```

---

## 9. Ops controls

### 9.1 Runtime state: how the POS and API read it

One document describes everything operational that can change POS and API behavior: active kill switches, maintenance windows in effect, and announcements.

```json
{
  "etag": "9f2a...",
  "server_time": "2026-12-21T10:00:00Z",
  "maintenance": [
    { "id": "...", "mode": "read_only", "starts_at": "...", "ends_at": "...", "message": { "en": "...", "km": "..." } }
  ],
  "kill_switches": [
    { "key": "pos.sync.push", "effect": "read_only", "reason_code": "incident" }
  ],
  "announcements": [ { "id": "...", "severity": "warning", "message": { "en": "...", "km": "..." }, "ends_at": "..." } ],
  "min_pos_version": "2.4.0",
  "release_channel": "stable"
}
```

| Reader | Mechanism |
|--------|-----------|
| API (server-side enforcement) | `RuntimeStateService` holds the current state in memory. Loaded from `platform.runtime_state` at boot, refreshed on `NOTIFY runtime_state_changed` (via the listener connection) and every 15 s as a fallback. A global middleware and `@RequireNotKilled('key')` apply it. Check cost is an in-memory lookup. |
| POS (client) | `GET /v1/runtime-state` (tenant-authenticated, `ETag` / `304`) polled every 60 s while online and on every sync, and stored locally. UI shows banners and disables affected features. Offline, the POS uses the last stored state; the server still enforces on the next sync. |
| Fail mode | If the API cannot load runtime state at all, it keeps the last known state and raises an alert. It never treats "unknown" as "all clear" for a kill switch that was active, and never treats it as "block everything" either. |
| Default for POS sales | Offline-first rule: **local sales are never blocked by maintenance or kill switches**. Effects apply to server-side operations (sync push, online payments, online reports). A `read_only` effect on `pos.sync.push` makes the server return `503` with `Retry-After`, and the POS keeps its outbox and retries. No sale is ever lost. |

### 9.2 Maintenance windows

| Field | Behavior |
|-------|----------|
| `scope` | `global`, `plan`, `tenant`. |
| `mode` | `announce` (banner only), `read_only` (server rejects writes with `503` + `Retry-After`; POS queues), `blocked` (reserved for DB major upgrades; server returns `503` for all but health and runtime-state). |
| Lifecycle | `scheduled` to `active` (cron every minute flips by time, also computed at read time, so a stalled cron does not extend a window) to `completed` or `cancelled`. |
| Notification | An announcement is auto-created `notify_lead_minutes` ahead (default 60, per window). |
| Overlap | Overlapping windows are allowed; the strictest mode wins. |
| Safety | A window cannot exceed a configured maximum (default 4 h) without `super_admin`. Health and `/v1/runtime-state` endpoints are always served. |

### 9.3 Kill switches

| Field | Behavior |
|-------|----------|
| Key | Namespaced string. Seeded system switches: `api.writes`, `pos.sync.push`, `pos.sync.pull`, `payments.online`, `mcp.gateway`, `mcp.write_tools`, `webhooks.outbound`, `exports`, `signup`, and per-module `module.<key>`. |
| Scope | `global`, `plan`, or `tenant`, via `(key, scope_type, scope_id)`. |
| Effect | `disable` (feature off), `read_only` (writes rejected), `block` (all rejected). |
| Link to engine | A kill switch can reference a `feature_id` or `module_id`; the resolver treats it as step 1 (section 5.2). |
| Activation | `killswitch.toggle` plus step-up. Reason required. Optional `auto_release_at` (a forgotten switch should not stay on forever). Pages the on-call channel when activated. |
| Release | Same permission, no second person (speed in incidents is a requirement). Both are audited. Activating a global `block` effect shows a confirmation dialog listing impacted tenants (count). |
| Propagation | `NOTIFY runtime_state_changed` and `entitlements_changed`. Typical effect in seconds on the API, up to the 60 s polling interval on POS devices. |

### 9.4 Releases and staged rollouts

| Component | Channels | How a device or tenant learns the version |
|-----------|----------|-------------------------------------------|
| `pos_pwa` | `internal`, `beta`, `stable` | `GET /v1/pos/release-manifest?channel=` returns `{ version, min_supported, rollout_pct_bp, release_id }`. The service worker fetches and applies on idle. The channel is the enum feature `pos.release_channel` (tenant override sets it; no new column). |
| `api`, `worker`, `mcp_gateway`, `admin_ui` | n/a | Deployed by CI. Records arrive via signed CI webhook `/v1/admin/hooks/ci` (HMAC, not staff-authenticated, tightly scoped). |

Staged POS rollout uses the same deterministic bucket as flags: `bucket('release:'+release_id, salt, tenant_id) < rollout_pct_bp`. A tenant outside the percentage keeps the previous published version. Ramp: 1% to 5% to 25% to 100% (defaults, editable), each step by hand or on a timer that halts when the error gate trips.

| Rule | Detail |
|------|--------|
| Minimum supported version | `min_supported_version` forces an update when the client is older (shows a blocking "update required" while still letting the till finish the open sale). The API supports N-1 POS versions (compat window declared in `releases.notes`). |
| Rollback | A POS rollback sets the previous release `published` with 100% and marks the bad release `withdrawn`. Backend rollback is a `deployments` row of kind `rollback`, triggered through CI with `deployments.trigger` plus step-up. |
| Migrations | Deployments list the migration files applied. Migrations follow expand/contract so a rollback of code never needs a schema rollback. |
| Auto-halt | If the new version's error rate or crash count (Sentry release health) breaches the gate within the ramp, rollout pauses and an alert fires. Metrics come from Prometheus and Sentry; the console shows both. |

### 9.5 Health metrics

Exposed to Prometheus. The System Health screen is built from these queries through `admin-api`'s PromQL proxy (allowlisted queries, not free-form).

| Area | Metric (examples) |
|------|-------------------|
| API | `http_requests_total{status}`, `http_request_duration_seconds` histogram by route, in-flight requests, event-loop lag |
| Instances | up, CPU, memory, restarts, build version |
| Postgres | connections vs max, `pg_stat_activity` waiting, replication lag (if a replica exists), transaction rate, lock waits, bloat estimate, database and table sizes, `pg_stat_archiver` (last archived age, failed count) |
| PgBouncer | `cl_active`, `cl_waiting`, `sv_active`, `maxwait` |
| Queue (pg-boss) | queue depth by name, oldest job age, failed and retry counts |
| Backups | last full age, last diff age, WAL archive lag, last drill result and age |
| Licensing | licence refresh success rate, tokens near expiry, devices not seen in over 10 days |
| Sync | POS sync push and pull success rate, p95 latency, conflict count |
| MCP | calls by status, p95 latency, denied and rate-limited counts |
| Webhooks | delivery success rate, pending age, dead-letter count |
| Edge | Cloudflare analytics (requests, 5xx, cache) pulled by a periodic job, labelled as external |
| Audit | `audit_chain_ok` gauge (1 or 0), `audit_chain_verified_seq`, `audit_chain_lag_seconds` |

### 9.6 Alert rules

Rules live in `platform.alert_rules` (so the console can list, edit, silence, and show status), are rendered to Prometheus rule files by the `alerts.sync` worker, and are delivered through Alertmanager (or Grafana alerting) to configured channels. Thresholds are starting defaults to tune against real traffic.

| Rule key | Expression (PromQL sketch) | For | Severity |
|----------|----------------------------|-----|----------|
| `api.error_rate` | `sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.02` | 5 m | critical |
| `api.latency_p95` | `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le)) > 0.8` | 10 m | warning |
| `db.connections_high` | `pg_stat_activity_count / pg_settings_max_connections > 0.8` | 5 m | warning |
| `pgbouncer.clients_waiting` | `pgbouncer_pools_client_waiting_connections > 0` | 2 m | warning |
| `wal.archive_failing` | `increase(pg_stat_archiver_failed_count[10m]) > 0` | 5 m | critical |
| `wal.archive_lag_rpo` | `time() - pg_stat_archiver_last_archive_time > 240` | 1 m | critical (protects RPO 5 min) |
| `backup.full_stale` | `time() - kdng_backup_last_full_timestamp > 93600` | 15 m | critical |
| `backup.drill_stale` | `time() - kdng_backup_last_drill_timestamp > 3024000` | 1 h | warning |
| `queue.oldest_job_age` | `kdng_boss_oldest_job_age_seconds{queue!~"cron.*"} > 300` | 5 m | warning |
| `approvals.failed` | `increase(kdng_approval_failed_total[15m]) > 0` | 0 | critical |
| `licence.refresh_failures` | `1 - (rate(kdng_licence_refresh_ok_total[15m]) / rate(kdng_licence_refresh_total[15m])) > 0.05` | 15 m | warning |
| `audit.chain_broken` | `kdng_audit_chain_ok == 0` | 0 | critical (page) |
| `audit.verify_stale` | `time() - kdng_audit_chain_verified_timestamp > 7200` | 10 m | warning |
| `disk.usage` | node filesystem free ratio under 0.2 | 10 m | warning, critical under 0.1 |
| `cert.expiry` | days to expiry under 14 | 1 h | warning |
| `staff.super_admin_count` | `kdng_staff_super_admins < 2` | 0 | warning |
| `mcp.denied_spike` | `rate(kdng_mcp_calls_total{status="denied"}[5m]) > <threshold>` | 5 m | warning |
| `webhooks.dead_letters` | `increase(kdng_webhook_dead_total[1h]) > 0` | 0 | info |

Silences: `silenced_until` on the row, written by the console and rendered as an Alertmanager silence. Alert delivery channels are generic (`email`, `chat_webhook`, `pager_webhook`) so no vendor is baked in.

---

## 10. Audit log

### 10.1 What is written

Every state-changing admin request, every denied attempt, every approval transition, every impersonation start/stop, every tenant-scoped log query, and every support-tool run writes one row. Reads of ordinary metadata screens are not audited; reads of tenant data are.

| Field | Content |
|-------|---------|
| `action` | Dotted name (`tenants.suspend`, `approvals.approve`, `impersonation.start`, `auth.login.failed`). Same vocabulary as permissions. |
| `actor_*` | Staff id, role key at that time, session id, IP, user-agent hash. `system` for workers acting on an approved request (`approval_id` set). |
| `target_*` | Type and id, and `tenant_id` where applicable. |
| `result` | `ok`, `denied`, `error`. |
| `before`, `after` | Minimal field-level diff. Secrets, tokens, and tenant PII are never stored; secrets log `name` and `version`. |
| `request_id`, `approval_id` | Correlation. |

### 10.2 Hash chain

```
hash = sha256( prev_hash || canonical_json(entry) )
```

| Item | Definition |
|------|------------|
| `prev_hash` | `hash` of the row with `seq - 1`. Genesis uses 32 zero bytes. |
| `canonical_json(entry)` | `jsonb_build_object(...)` over a fixed list of fields (`seq, id, ts, actor_id, actor_role, session_id, action, target_type, target_id, tenant_id, result, before, after, request_id, approval_id, ip`), rendered with `::text`. `jsonb` text output is deterministic (keys ordered by length then bytewise), timestamps are fixed-format UTC strings. One SQL function, `platform.audit_entry_hash(prev bytea, e platform.admin_audit_log)`, is used by both the insert trigger and the verifier, so they cannot diverge. |
| Sequence | `seq` is assigned in the trigger under an advisory lock (not an identity column), so it is gapless and equals chain order even with concurrent writers. |
| Write path | `BEFORE INSERT` trigger: take `pg_advisory_xact_lock(hashtext('platform.audit_chain'))`, read the last row's `seq` and `hash`, set `seq`, `prev_hash`, `hash`. Audit insert is the last statement in each admin transaction to keep the lock short. Admin write volume is low, so the single chain does not bottleneck. |
| Immutability | Table owned by `kdng_owner`. `REVOKE UPDATE, DELETE, TRUNCATE ... FROM kdng_admin_svc, PUBLIC`. A `BEFORE UPDATE OR DELETE` trigger raises as a second layer. |
| Verification job | `audit.verify` (hourly, default). Walks forward from the last checkpoint: checks `prev_hash = previous.hash` and recomputes `hash`. Writes `kdng_audit_chain_ok` and verified-seq gauges and a row in `audit_chain_checkpoints`. A mismatch fires `audit.chain_broken` (page) and sets the console banner. Full-chain verification runs weekly. |
| External anchor | `audit.anchor` (daily) writes `{seq, hash, ts}` as an object to a bucket on the second provider with object lock (retention mode). This is what detects a superuser who rewrites the chain end to end: the recomputed chain would no longer match a previously anchored head. |
| Limits | The chain proves tampering after the fact; it does not stop a database superuser. The anchor plus restricted `kdng_owner` use are the compensating controls. Say this in the security review. |
| Export | `audit.export` produces a signed NDJSON export (head hash in the manifest) so an external auditor can verify offline with a small script. |

---

## 11. DDL

All statements target PostgreSQL 16. Everything is in schema `platform` except `pos.mcp_tool_calls`. Run as `kdng_owner` in migrations. Existing tables from the team doc (`tenants, plans, subscriptions, platform_invoices, licenses, staff_users, staff_sessions, support_tickets, backup_runs, server_metrics, admin_audit_log`) are altered only where stated; their current columns are assumed (`id uuid`, `status text`, etc.). Check against the real DDL before running.

### 11.0 Helpers

```sql
CREATE SCHEMA IF NOT EXISTS platform;

-- UUIDv7 (time-ordered). PG 18 has uuidv7() natively; this is the PG 16 stand-in.
CREATE OR REPLACE FUNCTION platform.uuid_v7() RETURNS uuid
LANGUAGE sql VOLATILE PARALLEL SAFE AS $$
  SELECT encode(
    set_bit(set_bit(
      overlay(uuid_send(gen_random_uuid())
              placing substring(int8send((extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3)
              FROM 1 FOR 6),
      52, 1), 53, 1),
    'hex')::uuid
$$;

CREATE OR REPLACE FUNCTION platform.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- Validates that jsonb is an object (used by config/targeting columns)
CREATE OR REPLACE FUNCTION platform.is_obj(j jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT jsonb_typeof(j) = 'object' $$;
```

### 11.1 Identity and RBAC

```sql
CREATE TABLE platform.staff_roles (
  id           uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  key          text NOT NULL UNIQUE CHECK (key ~ '^[a-z][a-z0-9_]{2,40}$'),
  name         text NOT NULL,
  description  text,
  is_system    boolean NOT NULL DEFAULT false,
  is_superuser boolean NOT NULL DEFAULT false,
  version      integer NOT NULL DEFAULT 1,           -- bumped on permission change; sessions cache by it
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_superuser OR is_system)               -- only system roles can be superuser
);
CREATE TRIGGER trg_staff_roles_touch BEFORE UPDATE ON platform.staff_roles
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

CREATE TABLE platform.role_permissions (
  role_id    uuid NOT NULL REFERENCES platform.staff_roles(id) ON DELETE CASCADE,
  permission text NOT NULL
             CHECK (permission ~ '^(\*|[a-z_]+(\.[a-z_]+)*(\.\*)?)$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission)
);

-- system roles are immutable
CREATE OR REPLACE FUNCTION platform.protect_system_role() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.is_system AND (TG_OP = 'DELETE' OR NEW.is_superuser IS DISTINCT FROM OLD.is_superuser
                        OR NEW.key IS DISTINCT FROM OLD.key) THEN
    RAISE EXCEPTION 'system role is immutable' USING ERRCODE = 'P0001';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER trg_staff_roles_protect BEFORE UPDATE OR DELETE ON platform.staff_roles
  FOR EACH ROW EXECUTE FUNCTION platform.protect_system_role();

-- link staff to a role (single role per staff member; union of roles is deliberately not supported)
ALTER TABLE platform.staff_users
  ADD COLUMN IF NOT EXISTS role_id uuid REFERENCES platform.staff_roles(id),
  ADD COLUMN IF NOT EXISTS totp_enrolled boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS staff_users_role_idx ON platform.staff_users (role_id);

CREATE TABLE platform.staff_passkeys (
  id              uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  staff_id        uuid NOT NULL REFERENCES platform.staff_users(id) ON DELETE CASCADE,
  credential_id   bytea NOT NULL UNIQUE,
  public_key      bytea NOT NULL,                    -- COSE key
  sign_count      bigint NOT NULL DEFAULT 0,
  transports      text[] NOT NULL DEFAULT '{}',
  aaguid          uuid,
  label           text NOT NULL,
  backup_eligible boolean NOT NULL DEFAULT false,
  backup_state    boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_used_at    timestamptz,
  revoked_at      timestamptz,
  revoked_by      uuid REFERENCES platform.staff_users(id)
);
CREATE INDEX staff_passkeys_staff_idx ON platform.staff_passkeys (staff_id) WHERE revoked_at IS NULL;

-- trigger functions from section 3.6 are attached here
-- (platform.guard_last_super_admin + trg_staff_users_last_super + trg_staff_passkeys_last_super)
```

### 11.2 Audit log (hash chain)

```sql
-- If the table already exists, apply only the ALTERs. Greenfield shape shown.
CREATE TABLE IF NOT EXISTS platform.admin_audit_log (
  id          uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  seq         bigint,                                  -- set by trigger, gapless
  ts          timestamptz NOT NULL DEFAULT now(),
  actor_id    uuid REFERENCES platform.staff_users(id),   -- NULL = system
  actor_role  text,
  session_id  uuid,
  action      text NOT NULL CHECK (action ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  target_type text,
  target_id   text,
  tenant_id   uuid,
  result      text NOT NULL DEFAULT 'ok' CHECK (result IN ('ok','denied','error')),
  before      jsonb,
  after       jsonb,
  request_id  text,
  approval_id uuid,
  ip          inet,
  ua_hash     text
);

ALTER TABLE platform.admin_audit_log
  ADD COLUMN IF NOT EXISTS seq          bigint,
  ADD COLUMN IF NOT EXISTS prev_hash    bytea,
  ADD COLUMN IF NOT EXISTS hash         bytea,
  ADD COLUMN IF NOT EXISTS hash_version smallint NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX IF NOT EXISTS admin_audit_seq_uq ON platform.admin_audit_log (seq);
CREATE INDEX IF NOT EXISTS admin_audit_ts_idx     ON platform.admin_audit_log (ts DESC);
CREATE INDEX IF NOT EXISTS admin_audit_actor_idx  ON platform.admin_audit_log (actor_id, ts DESC);
CREATE INDEX IF NOT EXISTS admin_audit_tenant_idx ON platform.admin_audit_log (tenant_id, ts DESC) WHERE tenant_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS admin_audit_action_idx ON platform.admin_audit_log (action, ts DESC);
CREATE INDEX IF NOT EXISTS admin_audit_target_idx ON platform.admin_audit_log (target_type, target_id);

CREATE OR REPLACE FUNCTION platform.audit_entry_hash(p_prev bytea, e platform.admin_audit_log)
RETURNS bytea LANGUAGE sql IMMUTABLE AS $$
  SELECT sha256(
    p_prev || convert_to(jsonb_build_object(
      'seq', e.seq, 'id', e.id,
      'ts', to_char(e.ts AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'actor_id', e.actor_id, 'actor_role', e.actor_role, 'session_id', e.session_id,
      'action', e.action, 'target_type', e.target_type, 'target_id', e.target_id,
      'tenant_id', e.tenant_id, 'result', e.result, 'before', e.before, 'after', e.after,
      'request_id', e.request_id, 'approval_id', e.approval_id, 'ip', host(e.ip)
    )::text, 'UTF8'))
$$;

CREATE OR REPLACE FUNCTION platform.audit_chain_append() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE last_seq bigint; last_hash bytea;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('platform.audit_chain'));
  SELECT seq, hash INTO last_seq, last_hash
    FROM platform.admin_audit_log ORDER BY seq DESC NULLS LAST LIMIT 1;
  NEW.seq       := COALESCE(last_seq, 0) + 1;
  NEW.prev_hash := COALESCE(last_hash, decode(repeat('00', 32), 'hex'));
  NEW.ts        := COALESCE(NEW.ts, now());
  NEW.hash      := platform.audit_entry_hash(NEW.prev_hash, NEW);
  RETURN NEW;
END $$;

CREATE TRIGGER trg_audit_chain_append BEFORE INSERT ON platform.admin_audit_log
  FOR EACH ROW EXECUTE FUNCTION platform.audit_chain_append();

CREATE OR REPLACE FUNCTION platform.audit_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'admin_audit_log is append-only' USING ERRCODE = '42501'; END $$;
CREATE TRIGGER trg_audit_no_update BEFORE UPDATE OR DELETE ON platform.admin_audit_log
  FOR EACH ROW EXECUTE FUNCTION platform.audit_immutable();
CREATE TRIGGER trg_audit_no_truncate BEFORE TRUNCATE ON platform.admin_audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION platform.audit_immutable();

REVOKE UPDATE, DELETE, TRUNCATE ON platform.admin_audit_log FROM PUBLIC, kdng_admin_svc;
GRANT  SELECT, INSERT ON platform.admin_audit_log TO kdng_admin_svc;

-- Verification progress and anchors
CREATE TABLE platform.audit_chain_checkpoints (
  id            uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  kind          text NOT NULL CHECK (kind IN ('verify','anchor')),
  verified_seq  bigint NOT NULL,
  head_hash     bytea NOT NULL,
  ok            boolean NOT NULL,
  detail        text,                                -- first broken seq, anchor object key, etc.
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_chk_kind_idx ON platform.audit_chain_checkpoints (kind, created_at DESC);

-- Verifier query (run by audit.verify in chunks from the last verified seq)
-- SELECT seq FROM (
--   SELECT a.seq, a.hash,
--          platform.audit_entry_hash(a.prev_hash, a) AS recomputed,
--          a.prev_hash, lag(a.hash) OVER (ORDER BY a.seq) AS expected_prev
--     FROM platform.admin_audit_log a WHERE a.seq > $1 ORDER BY a.seq LIMIT 50000
-- ) s WHERE hash <> recomputed OR (expected_prev IS NOT NULL AND prev_hash <> expected_prev)
-- ORDER BY seq LIMIT 1;
```

### 11.3 Approvals

```sql
CREATE TABLE platform.approval_requests (
  id              uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  action          text NOT NULL CHECK (action ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  status          text NOT NULL DEFAULT 'requested'
                  CHECK (status IN ('requested','approved','rejected','cancelled','expired',
                                    'executing','executed','failed')),
  requested_by    uuid NOT NULL REFERENCES platform.staff_users(id),
  approver_id     uuid REFERENCES platform.staff_users(id),
  target_type     text NOT NULL,
  target_id       text NOT NULL,
  tenant_id       uuid REFERENCES platform.tenants(id),
  payload         jsonb NOT NULL CHECK (platform.is_obj(payload)),
  payload_sha256  bytea NOT NULL,
  expected_state  jsonb,                              -- preconditions the executor re-checks
  reason          text NOT NULL CHECK (length(btrim(reason)) >= 10),
  ticket_id       uuid REFERENCES platform.support_tickets(id),
  decision_note   text,
  decision_credential_id uuid REFERENCES platform.staff_passkeys(id),
  decided_at      timestamptz,
  expires_at      timestamptz NOT NULL,               -- deadline to decide
  execute_by      timestamptz,                        -- deadline to execute once approved
  attempts        integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  executed_at     timestamptz,
  result          jsonb,                              -- steps[] ledger, outputs
  error           text,
  idempotency_key text NOT NULL UNIQUE,               -- client-supplied on request creation
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT approval_no_self CHECK (approver_id IS NULL OR approver_id <> requested_by),
  CONSTRAINT approval_decided_has_approver CHECK
    (status NOT IN ('approved','rejected','executing','executed','failed') OR
     (approver_id IS NOT NULL AND decided_at IS NOT NULL AND decision_credential_id IS NOT NULL)),
  CONSTRAINT approval_expiry_sane CHECK (expires_at > created_at)
);
CREATE INDEX approval_status_idx   ON platform.approval_requests (status, expires_at)
  WHERE status IN ('requested','approved','executing');
CREATE INDEX approval_tenant_idx   ON platform.approval_requests (tenant_id, created_at DESC);
CREATE INDEX approval_requester_ix ON platform.approval_requests (requested_by, created_at DESC);
CREATE TRIGGER trg_approval_touch BEFORE UPDATE ON platform.approval_requests
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

-- Only one open request per (action, target) to prevent duplicate dangerous requests
CREATE UNIQUE INDEX approval_one_open_per_target
  ON platform.approval_requests (action, target_type, target_id)
  WHERE status IN ('requested','approved','executing');
```

### 11.4 Features, plans, overrides, rollouts

```sql
CREATE TABLE platform.features (
  id            uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  key           text NOT NULL UNIQUE CHECK (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$'),
  name          text NOT NULL,
  description   text,
  kind          text NOT NULL CHECK (kind IN ('release','plan_gate','ops','experiment')),
  value_type    text NOT NULL DEFAULT 'boolean'
                CHECK (value_type IN ('boolean','integer','string','enum','json')),
  value_schema  jsonb NOT NULL DEFAULT '{"type":"boolean"}',   -- JSON Schema for any value of this feature
  default_value jsonb NOT NULL DEFAULT 'false',
  kill_value    jsonb,                                         -- NULL = type's off value
  audience      text[] NOT NULL DEFAULT '{server}'
                CHECK (audience <@ ARRAY['pos','server','admin','mcp']),
  status        text NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','staging','active','deprecated','archived')),
  owner_id      uuid REFERENCES platform.staff_users(id),
  tags          text[] NOT NULL DEFAULT '{}',
  sunset_at     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'deprecated') = (sunset_at IS NOT NULL) OR status <> 'deprecated')
);
CREATE INDEX features_status_idx ON platform.features (status);
CREATE TRIGGER trg_features_touch BEFORE UPDATE ON platform.features
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

CREATE TABLE platform.plan_features (
  plan_id     uuid NOT NULL REFERENCES platform.plans(id) ON DELETE CASCADE,
  feature_id  uuid NOT NULL REFERENCES platform.features(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('staging','production')),
  value       jsonb NOT NULL,
  updated_by  uuid REFERENCES platform.staff_users(id),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_id, feature_id, environment)
);
CREATE INDEX plan_features_feature_idx ON platform.plan_features (feature_id, environment);

CREATE TABLE platform.plan_limits (
  plan_id        uuid NOT NULL REFERENCES platform.plans(id) ON DELETE CASCADE,
  limit_key      text NOT NULL CHECK (limit_key ~ '^[a-z][a-z0-9_]*$'),
  value          bigint CHECK (value IS NULL OR value >= 0),     -- NULL = unlimited
  overage_policy text NOT NULL DEFAULT 'block' CHECK (overage_policy IN ('block','warn','bill')),
  overage_unit_price_minor bigint CHECK (overage_unit_price_minor IS NULL OR overage_unit_price_minor >= 0),
  currency       char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  updated_by     uuid REFERENCES platform.staff_users(id),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_id, limit_key),
  CHECK (overage_policy <> 'bill' OR (overage_unit_price_minor IS NOT NULL AND currency IS NOT NULL))
);

CREATE TABLE platform.tenant_feature_overrides (
  id          uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  tenant_id   uuid NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
  feature_id  uuid REFERENCES platform.features(id),
  limit_key   text CHECK (limit_key ~ '^[a-z][a-z0-9_]*$'),
  environment text NOT NULL CHECK (environment IN ('staging','production')),
  value       jsonb NOT NULL,
  reason      text NOT NULL CHECK (length(btrim(reason)) >= 5),
  ticket_id   uuid REFERENCES platform.support_tickets(id),
  created_by  uuid NOT NULL REFERENCES platform.staff_users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz,
  revoked_at  timestamptz,
  revoked_by  uuid REFERENCES platform.staff_users(id),
  CHECK ((feature_id IS NOT NULL) <> (limit_key IS NOT NULL)),       -- exactly one subject
  CHECK (expires_at IS NULL OR expires_at > created_at)
);
CREATE UNIQUE INDEX tfo_active_feature_uq
  ON platform.tenant_feature_overrides (tenant_id, feature_id, environment)
  WHERE revoked_at IS NULL AND feature_id IS NOT NULL;
CREATE UNIQUE INDEX tfo_active_limit_uq
  ON platform.tenant_feature_overrides (tenant_id, limit_key, environment)
  WHERE revoked_at IS NULL AND limit_key IS NOT NULL;
CREATE INDEX tfo_expiry_idx ON platform.tenant_feature_overrides (expires_at)
  WHERE revoked_at IS NULL AND expires_at IS NOT NULL;

CREATE TABLE platform.feature_rollouts (
  id             uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  feature_id     uuid NOT NULL REFERENCES platform.features(id),
  environment    text NOT NULL CHECK (environment IN ('staging','production')),
  status         text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft','running','paused','completed','rolled_back')),
  percentage_bp  integer NOT NULL DEFAULT 0 CHECK (percentage_bp BETWEEN 0 AND 10000),
  salt           text NOT NULL DEFAULT encode(gen_random_bytes(8), 'hex'),
  value          jsonb NOT NULL DEFAULT 'true',               -- value served to in-bucket tenants
  targeting      jsonb NOT NULL DEFAULT '{}' CHECK (platform.is_obj(targeting)),
  schedule       jsonb,                                       -- [{"at":"...","percentage_bp":500}, ...]
  auto_halt      jsonb,                                       -- {"metric":"api.error_rate","max":0.02}
  created_by     uuid NOT NULL REFERENCES platform.staff_users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  started_at     timestamptz,
  finished_at    timestamptz,
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX rollout_one_live_uq
  ON platform.feature_rollouts (feature_id, environment) WHERE status IN ('running','paused');
CREATE INDEX rollout_feature_idx ON platform.feature_rollouts (feature_id, environment, created_at DESC);
CREATE TRIGGER trg_rollout_touch BEFORE UPDATE ON platform.feature_rollouts
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();
```

`gen_random_bytes` needs `pgcrypto`; alternatively use `md5(random()::text)`. Add `CREATE EXTENSION IF NOT EXISTS pgcrypto;` in the first migration.

### 11.5 Modules and secrets

```sql
CREATE TABLE platform.modules (
  id                  uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  key                 text NOT NULL CHECK (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  version             text NOT NULL,
  kind                text NOT NULL CHECK (kind ~ '^[a-z][a-z0-9_]*$'),   -- extensible; validated in code
  name                text NOT NULL,
  description         text,
  config_schema       jsonb NOT NULL CHECK (platform.is_obj(config_schema)),
  secret_defs         jsonb NOT NULL DEFAULT '[]',            -- [{"name":"api_key","required":true}]
  required_feature_id uuid REFERENCES platform.features(id),
  default_on          boolean NOT NULL DEFAULT false,
  status              text NOT NULL DEFAULT 'active' CHECK (status IN ('active','deprecated','disabled')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (key, version)
);
-- exactly one 'current' version per key is resolved in code: highest active semver
CREATE INDEX modules_kind_idx ON platform.modules (kind, status);

CREATE TABLE platform.tenant_modules (
  id             uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  tenant_id      uuid NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
  module_id      uuid NOT NULL REFERENCES platform.modules(id),
  instance_key   text NOT NULL DEFAULT 'default' CHECK (instance_key ~ '^[a-z0-9_-]{1,32}$'),
  enabled        boolean NOT NULL DEFAULT false,
  config         jsonb NOT NULL DEFAULT '{}' CHECK (platform.is_obj(config)),
  config_version integer NOT NULL DEFAULT 1,
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','active','error','needs_attention','disabled')),
  last_checked_at timestamptz,
  last_error     text,
  enabled_by     uuid REFERENCES platform.staff_users(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, module_id, instance_key)
);
CREATE INDEX tenant_modules_module_idx ON platform.tenant_modules (module_id) WHERE enabled;
CREATE INDEX tenant_modules_status_idx ON platform.tenant_modules (status) WHERE status <> 'active';
CREATE TRIGGER trg_tm_touch BEFORE UPDATE ON platform.tenant_modules
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

CREATE TABLE platform.module_secrets (
  id               uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  module_id        uuid NOT NULL REFERENCES platform.modules(id),
  tenant_module_id uuid REFERENCES platform.tenant_modules(id) ON DELETE CASCADE, -- NULL = platform-level secret
  name             text NOT NULL CHECK (name ~ '^[a-z][a-z0-9_]{1,63}$'),
  version          integer NOT NULL DEFAULT 1,
  alg              text NOT NULL DEFAULT 'AES-256-GCM' CHECK (alg = 'AES-256-GCM'),
  ciphertext       bytea NOT NULL,
  nonce            bytea NOT NULL CHECK (octet_length(nonce) = 12),
  wrapped_dek      bytea NOT NULL,
  kek_id           text NOT NULL,
  hint_last4       text CHECK (hint_last4 IS NULL OR length(hint_last4) <= 4),
  created_by       uuid REFERENCES platform.staff_users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  retired_at       timestamptz,
  UNIQUE NULLS NOT DISTINCT (module_id, tenant_module_id, name, version)
);
CREATE INDEX module_secrets_active_idx ON platform.module_secrets (tenant_module_id, name)
  WHERE retired_at IS NULL;
CREATE INDEX module_secrets_kek_idx ON platform.module_secrets (kek_id) WHERE retired_at IS NULL;
```

### 11.6 MCP (control plane, in `platform`)

```sql
CREATE TABLE platform.mcp_servers (
  id                  uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  tenant_id           uuid NOT NULL UNIQUE REFERENCES platform.tenants(id) ON DELETE CASCADE,
  status              text NOT NULL DEFAULT 'disabled' CHECK (status IN ('disabled','enabled','suspended')),
  pii_policy          text NOT NULL DEFAULT 'mask' CHECK (pii_policy IN ('mask','reveal')),
  write_tools_enabled boolean NOT NULL DEFAULT false,
  rate_limit_per_min  integer NOT NULL DEFAULT 60 CHECK (rate_limit_per_min > 0),
  daily_quota         integer CHECK (daily_quota IS NULL OR daily_quota > 0),
  owner_consent_by    uuid,                               -- pos.users.id (no FK across schemas by design)
  owner_consent_at    timestamptz,
  suspended_reason    text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'enabled' OR owner_consent_at IS NOT NULL),
  CHECK (NOT write_tools_enabled OR owner_consent_at IS NOT NULL)
);
CREATE TRIGGER trg_mcp_servers_touch BEFORE UPDATE ON platform.mcp_servers
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

CREATE TABLE platform.mcp_clients (
  id                 uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  mcp_server_id      uuid NOT NULL REFERENCES platform.mcp_servers(id) ON DELETE CASCADE,
  client_id          text NOT NULL UNIQUE,                 -- public OAuth client_id
  name               text NOT NULL,
  client_type        text NOT NULL DEFAULT 'public' CHECK (client_type IN ('public','confidential')),
  secret_hash        bytea,                                -- sha256 of a 256-bit random secret
  redirect_uris      text[] NOT NULL CHECK (cardinality(redirect_uris) BETWEEN 1 AND 10),
  scopes_max         text[] NOT NULL DEFAULT '{mcp:read}',
  status             text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','revoked')),
  rate_limit_per_min integer CHECK (rate_limit_per_min IS NULL OR rate_limit_per_min > 0),
  registered_via     text NOT NULL DEFAULT 'dynamic' CHECK (registered_via IN ('dynamic','owner','staff')),
  approved_by        uuid,                                 -- pos.users.id of the owner
  approved_at        timestamptz,
  last_used_at       timestamptz,
  revoked_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (client_type = 'public' OR secret_hash IS NOT NULL),
  CHECK (status <> 'active' OR approved_at IS NOT NULL)
);
CREATE INDEX mcp_clients_server_idx ON platform.mcp_clients (mcp_server_id) WHERE status <> 'revoked';

-- Not in your list, but OAuth 2.1 refresh-token rotation needs durable state.
CREATE TABLE platform.mcp_refresh_tokens (
  id            uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  mcp_client_id uuid NOT NULL REFERENCES platform.mcp_clients(id) ON DELETE CASCADE,
  family_id     uuid NOT NULL,
  token_hash    bytea NOT NULL UNIQUE,
  scope         text[] NOT NULL,
  owner_user_id uuid NOT NULL,
  expires_at    timestamptz NOT NULL,
  used_at       timestamptz,                               -- reuse of a used token revokes the family
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mcp_rt_family_idx ON platform.mcp_refresh_tokens (family_id);
CREATE INDEX mcp_rt_expiry_idx ON platform.mcp_refresh_tokens (expires_at) WHERE revoked_at IS NULL;

CREATE TABLE platform.mcp_tools (
  id                  uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  key                 text NOT NULL UNIQUE CHECK (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  name                text NOT NULL,
  description         text NOT NULL,
  access              text NOT NULL CHECK (access IN ('read','write')),
  risk                text NOT NULL DEFAULT 'low' CHECK (risk IN ('low','medium','high')),
  module_id           uuid REFERENCES platform.modules(id),
  required_feature_id uuid REFERENCES platform.features(id),
  input_schema        jsonb NOT NULL CHECK (platform.is_obj(input_schema)),
  output_schema       jsonb NOT NULL CHECK (platform.is_obj(output_schema)),   -- with x-pii annotations
  default_enabled     boolean NOT NULL DEFAULT false,
  status              text NOT NULL DEFAULT 'active' CHECK (status IN ('active','deprecated','disabled')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mcp_write_off_by_default CHECK (access = 'read' OR default_enabled = false),
  CONSTRAINT mcp_high_risk_not_default CHECK (risk <> 'high' OR default_enabled = false)
);
CREATE INDEX mcp_tools_access_idx ON platform.mcp_tools (access, status);

CREATE TABLE platform.mcp_tool_grants (
  id              uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  mcp_server_id   uuid NOT NULL REFERENCES platform.mcp_servers(id) ON DELETE CASCADE,
  mcp_client_id   uuid REFERENCES platform.mcp_clients(id) ON DELETE CASCADE,  -- NULL = server default
  tool_id         uuid NOT NULL REFERENCES platform.mcp_tools(id),
  effect          text NOT NULL DEFAULT 'allow' CHECK (effect IN ('allow','deny')),
  granted_by      uuid NOT NULL,                             -- pos.users.id (owner) or staff id when 'deny'
  granted_via     text NOT NULL CHECK (granted_via IN ('owner_consent','staff_deny','default')),
  consent_evidence jsonb,                                    -- {ip, ua_hash, tools:[...], at}
  expires_at      timestamptz,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (effect = 'deny' OR granted_via <> 'owner_consent' OR consent_evidence IS NOT NULL)
);
CREATE UNIQUE INDEX mcp_grants_uq
  ON platform.mcp_tool_grants (mcp_server_id, COALESCE(mcp_client_id, '00000000-0000-0000-0000-000000000000'), tool_id)
  WHERE revoked_at IS NULL;
CREATE INDEX mcp_grants_client_idx ON platform.mcp_tool_grants (mcp_client_id) WHERE revoked_at IS NULL;
```

Constraint that cannot be a `CHECK` (cross-table): an `allow` grant on a `write` tool requires `mcp_servers.write_tools_enabled` and `owner_consent` evidence. It is enforced by the `platform.mcp_set_grant()` SECURITY DEFINER function (the only writer for owner consent, called from the tenant API under `app.tenant_id`) and re-checked by the gateway at call time.

#### Tool-call audit: lives in `pos`, not `platform`

Reasons are in 7.7. Created by `kdng_owner`:

```sql
CREATE TABLE pos.mcp_tool_calls (
  id            uuid        NOT NULL DEFAULT platform.uuid_v7(),
  called_at     timestamptz NOT NULL DEFAULT now(),
  tenant_id     uuid        NOT NULL,
  mcp_server_id uuid        NOT NULL,                  -- no FK: platform tables are not visible to RLS context
  client_id     uuid        NOT NULL,
  actor_user_id uuid,                                  -- owner who consented to the token
  tool_key      text        NOT NULL,
  access        text        NOT NULL CHECK (access IN ('read','write')),
  status        text        NOT NULL CHECK (status IN ('ok','denied','error','rate_limited','invalid')),
  error_code    text,
  args_redacted jsonb,
  dry_run       boolean     NOT NULL DEFAULT false,
  idempotency_key text,
  result_rows   integer,
  result_bytes  integer,
  result_sha256 bytea,
  truncated     boolean     NOT NULL DEFAULT false,
  pii_masked    boolean     NOT NULL DEFAULT true,
  latency_ms    integer,
  request_id    text,
  ip            inet,
  PRIMARY KEY (called_at, id)
) PARTITION BY RANGE (called_at);

-- partitions are created by the partition.maintain worker; example:
CREATE TABLE pos.mcp_tool_calls_2026_12 PARTITION OF pos.mcp_tool_calls
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE INDEX mcp_calls_tenant_time_idx ON pos.mcp_tool_calls (tenant_id, called_at DESC);
CREATE INDEX mcp_calls_client_time_idx ON pos.mcp_tool_calls (client_id, called_at DESC);
CREATE INDEX mcp_calls_denied_idx      ON pos.mcp_tool_calls (tenant_id, called_at DESC) WHERE status <> 'ok';
CREATE UNIQUE INDEX mcp_calls_idem_uq  ON pos.mcp_tool_calls (tenant_id, client_id, idempotency_key, called_at)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE pos.mcp_tool_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE pos.mcp_tool_calls FORCE  ROW LEVEL SECURITY;
CREATE POLICY mcp_calls_tenant ON pos.mcp_tool_calls
  USING      (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

REVOKE ALL ON pos.mcp_tool_calls FROM PUBLIC, kdng_app, kdng_admin_svc;
GRANT  SELECT, INSERT ON pos.mcp_tool_calls TO kdng_app;
GRANT  EXECUTE ON FUNCTION platform.uuid_v7() TO kdng_app;

-- Aggregates for the console. No row-level access for kdng_admin_svc.
CREATE OR REPLACE FUNCTION pos.admin_mcp_usage(p_tenant uuid, p_from timestamptz, p_to timestamptz)
RETURNS TABLE (tool_key text, status text, calls bigint, p95_ms integer)
LANGUAGE sql SECURITY DEFINER SET search_path = pos, pg_temp AS $$
  SELECT tool_key, status, count(*), percentile_disc(0.95) WITHIN GROUP (ORDER BY latency_ms)::int
    FROM pos.mcp_tool_calls
   WHERE tenant_id = p_tenant AND called_at >= p_from AND called_at < p_to
   GROUP BY 1, 2
$$;
REVOKE ALL ON FUNCTION pos.admin_mcp_usage(uuid, timestamptz, timestamptz) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION pos.admin_mcp_usage(uuid, timestamptz, timestamptz) TO kdng_admin_svc;
```

The function owner (`kdng_owner`) bypasses the FORCE RLS only if it has `BYPASSRLS`; give the function a dedicated owner role `kdng_pos_agg` with `BYPASSRLS` and `SELECT` on this table only, not `kdng_owner`. Keep that role non-login.

### 11.7 API keys and webhooks

```sql
CREATE TABLE platform.api_keys (
  id           uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  owner_type   text NOT NULL CHECK (owner_type IN ('tenant','platform')),
  tenant_id    uuid REFERENCES platform.tenants(id) ON DELETE CASCADE,
  name         text NOT NULL,
  prefix       text NOT NULL UNIQUE CHECK (prefix ~ '^kdng_[a-z0-9]{8}$'),   -- shown in UI, used for lookup
  key_hash     bytea NOT NULL,                      -- sha256 of 32 random bytes; key shown once
  scopes       text[] NOT NULL DEFAULT '{}',
  ip_allowlist cidr[] NOT NULL DEFAULT '{}',
  environment  text NOT NULL DEFAULT 'production' CHECK (environment IN ('staging','production')),
  created_by_staff uuid REFERENCES platform.staff_users(id),
  created_by_user  uuid,                            -- pos.users.id when created by the tenant
  last_used_at timestamptz,
  expires_at   timestamptz,
  revoked_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK ((owner_type = 'tenant') = (tenant_id IS NOT NULL))
);
CREATE INDEX api_keys_tenant_idx ON platform.api_keys (tenant_id) WHERE revoked_at IS NULL;

CREATE TABLE platform.webhook_endpoints (
  id             uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  tenant_id      uuid REFERENCES platform.tenants(id) ON DELETE CASCADE,   -- NULL = platform-owned
  url            text NOT NULL CHECK (url ~ '^https://'),
  description    text,
  events         text[] NOT NULL CHECK (cardinality(events) >= 1),
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','disabled')),
  secret_ciphertext bytea NOT NULL,                 -- HMAC signing secret, envelope-encrypted
  secret_nonce   bytea NOT NULL,
  secret_wrapped_dek bytea NOT NULL,
  secret_kek_id  text NOT NULL,
  consecutive_failures integer NOT NULL DEFAULT 0,
  disabled_reason text,
  created_by     uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX webhook_endpoints_tenant_idx ON platform.webhook_endpoints (tenant_id) WHERE status = 'active';
CREATE INDEX webhook_endpoints_events_idx ON platform.webhook_endpoints USING gin (events);

CREATE TABLE platform.webhook_deliveries (
  id              uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  endpoint_id     uuid NOT NULL REFERENCES platform.webhook_endpoints(id) ON DELETE CASCADE,
  event_id        uuid NOT NULL,
  event_type      text NOT NULL,
  payload         jsonb NOT NULL,
  attempt         integer NOT NULL DEFAULT 0,
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','succeeded','failed','dead')),
  response_status integer,
  response_ms     integer,
  error           text,
  next_attempt_at timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (endpoint_id, event_id)
);
CREATE INDEX webhook_deliveries_due_idx  ON platform.webhook_deliveries (next_attempt_at) WHERE status IN ('pending','failed');
CREATE INDEX webhook_deliveries_ep_idx   ON platform.webhook_deliveries (endpoint_id, created_at DESC);
-- retention: a daily job deletes rows older than the configured retention (default proposed 30 d)
```

SSRF note: the delivery worker resolves the host itself, rejects private, loopback, and link-local ranges (after resolution, not only by string), pins the resolved IP for the connection, disables redirects, and sets short timeouts.

### 11.8 Releases and deployments

```sql
CREATE TABLE platform.releases (
  id                    uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  component             text NOT NULL CHECK (component IN ('pos_pwa','api','worker','mcp_gateway','admin_ui')),
  version               text NOT NULL,
  channel               text NOT NULL DEFAULT 'internal' CHECK (channel IN ('internal','beta','stable')),
  status                text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','withdrawn')),
  build_sha             text NOT NULL CHECK (build_sha ~ '^[0-9a-f]{7,64}$'),
  build_url             text,
  notes_md              text,
  min_supported_version text,
  rollout_pct_bp        integer NOT NULL DEFAULT 0 CHECK (rollout_pct_bp BETWEEN 0 AND 10000),
  rollout_salt          text NOT NULL DEFAULT encode(gen_random_bytes(8), 'hex'),
  migrations            text[] NOT NULL DEFAULT '{}',
  created_by            uuid REFERENCES platform.staff_users(id),    -- NULL = CI
  created_at            timestamptz NOT NULL DEFAULT now(),
  published_at          timestamptz,
  UNIQUE (component, version)
);
CREATE INDEX releases_comp_chan_idx ON platform.releases (component, channel, published_at DESC)
  WHERE status = 'published';

CREATE TABLE platform.deployments (
  id            uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  release_id    uuid NOT NULL REFERENCES platform.releases(id),
  environment   text NOT NULL CHECK (environment IN ('staging','production')),
  kind          text NOT NULL DEFAULT 'deploy' CHECK (kind IN ('deploy','rollback','migration')),
  status        text NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued','running','succeeded','failed','rolled_back')),
  ci_run_id     text,
  ci_run_url    text,
  rollback_of   uuid REFERENCES platform.deployments(id),
  triggered_by  uuid REFERENCES platform.staff_users(id),            -- NULL = CI
  started_at    timestamptz,
  finished_at   timestamptz,
  error         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'rollback' OR rollback_of IS NOT NULL),
  CHECK (finished_at IS NULL OR started_at IS NULL OR finished_at >= started_at)
);
CREATE UNIQUE INDEX deployments_ci_uq ON platform.deployments (environment, ci_run_id) WHERE ci_run_id IS NOT NULL;
CREATE INDEX deployments_release_idx ON platform.deployments (release_id, created_at DESC);
CREATE INDEX deployments_env_idx     ON platform.deployments (environment, created_at DESC);
```

### 11.9 Maintenance, announcements, kill switches

```sql
CREATE TABLE platform.maintenance_windows (
  id          uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  title       text NOT NULL,
  scope       text NOT NULL DEFAULT 'global' CHECK (scope IN ('global','plan','tenant')),
  plan_id     uuid REFERENCES platform.plans(id),
  tenant_id   uuid REFERENCES platform.tenants(id) ON DELETE CASCADE,
  mode        text NOT NULL DEFAULT 'announce' CHECK (mode IN ('announce','read_only','blocked')),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  status      text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','active','completed','cancelled')),
  message     jsonb NOT NULL DEFAULT '{}' CHECK (platform.is_obj(message)),   -- {"en":"...","km":"..."}
  notify_lead_minutes integer NOT NULL DEFAULT 60 CHECK (notify_lead_minutes >= 0),
  created_by  uuid NOT NULL REFERENCES platform.staff_users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK ((scope = 'global' AND plan_id IS NULL AND tenant_id IS NULL)
      OR (scope = 'plan'   AND plan_id IS NOT NULL AND tenant_id IS NULL)
      OR (scope = 'tenant' AND tenant_id IS NOT NULL AND plan_id IS NULL))
);
CREATE INDEX maint_range_idx ON platform.maintenance_windows
  USING gist (tstzrange(starts_at, ends_at)) WHERE status IN ('scheduled','active');
CREATE INDEX maint_tenant_idx ON platform.maintenance_windows (tenant_id) WHERE tenant_id IS NOT NULL;

CREATE TABLE platform.announcements (
  id          uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  title       text NOT NULL,
  message     jsonb NOT NULL CHECK (platform.is_obj(message)),                -- {"en":"...","km":"..."}
  severity    text NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','critical')),
  audience    jsonb NOT NULL DEFAULT '{"apps":["pos"]}' CHECK (platform.is_obj(audience)),
                                                                              -- {"apps":["pos","admin"],"plans":[],"tenant_ids":[]}
  starts_at   timestamptz NOT NULL DEFAULT now(),
  ends_at     timestamptz,
  dismissible boolean NOT NULL DEFAULT true,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  source_maintenance_id uuid REFERENCES platform.maintenance_windows(id) ON DELETE SET NULL,
  created_by  uuid REFERENCES platform.staff_users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX announcements_live_idx ON platform.announcements (starts_at, ends_at) WHERE status = 'published';

CREATE TABLE platform.kill_switches (
  id              uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  key             text NOT NULL CHECK (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  scope_type      text NOT NULL DEFAULT 'global' CHECK (scope_type IN ('global','plan','tenant')),
  scope_id        uuid,                                   -- plan_id or tenant_id; NULL for global
  environment     text NOT NULL DEFAULT 'production' CHECK (environment IN ('staging','production')),
  feature_id      uuid REFERENCES platform.features(id),
  module_id       uuid REFERENCES platform.modules(id),
  effect          text NOT NULL DEFAULT 'disable' CHECK (effect IN ('disable','read_only','block')),
  is_active       boolean NOT NULL DEFAULT false,
  reason          text,
  activated_by    uuid REFERENCES platform.staff_users(id),
  activated_at    timestamptz,
  auto_release_at timestamptz,
  released_by     uuid REFERENCES platform.staff_users(id),
  released_at     timestamptz,
  is_system       boolean NOT NULL DEFAULT false,         -- seeded switches cannot be deleted
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CHECK ((scope_type = 'global') = (scope_id IS NULL)),
  CHECK (feature_id IS NULL OR module_id IS NULL),
  CHECK (NOT is_active OR (reason IS NOT NULL AND activated_by IS NOT NULL AND activated_at IS NOT NULL))
);
CREATE UNIQUE INDEX kill_switch_scope_uq
  ON platform.kill_switches (key, environment, scope_type, COALESCE(scope_id, '00000000-0000-0000-0000-000000000000'));
CREATE INDEX kill_switch_active_idx ON platform.kill_switches (environment, key) WHERE is_active;
CREATE TRIGGER trg_kill_switch_touch BEFORE UPDATE ON platform.kill_switches
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();
```

### 11.10 Alert rules and impersonation

```sql
CREATE TABLE platform.alert_rules (
  id            uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  key           text NOT NULL UNIQUE CHECK (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  name          text NOT NULL,
  description   text,
  source        text NOT NULL DEFAULT 'prometheus' CHECK (source IN ('prometheus','loki','internal')),
  expr          text NOT NULL,
  for_seconds   integer NOT NULL DEFAULT 300 CHECK (for_seconds >= 0),
  severity      text NOT NULL CHECK (severity IN ('info','warning','critical')),
  labels        jsonb NOT NULL DEFAULT '{}' CHECK (platform.is_obj(labels)),
  annotations   jsonb NOT NULL DEFAULT '{}' CHECK (platform.is_obj(annotations)),
  channels      jsonb NOT NULL DEFAULT '[]',              -- [{"type":"email","to":"..."},{"type":"chat_webhook","ref":"..."}]
  enabled       boolean NOT NULL DEFAULT true,
  silenced_until timestamptz,
  is_system     boolean NOT NULL DEFAULT false,
  version       integer NOT NULL DEFAULT 1,
  deployed_version integer,                               -- set by alerts.sync once rendered and reloaded
  deployed_at   timestamptz,
  last_state    text CHECK (last_state IN ('ok','pending','firing','unknown')),
  last_state_at timestamptz,
  created_by    uuid REFERENCES platform.staff_users(id),
  updated_by    uuid REFERENCES platform.staff_users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX alert_rules_enabled_idx ON platform.alert_rules (severity) WHERE enabled;
CREATE INDEX alert_rules_drift_idx   ON platform.alert_rules (id) WHERE deployed_version IS DISTINCT FROM version;
CREATE TRIGGER trg_alert_rules_touch BEFORE UPDATE ON platform.alert_rules
  FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

CREATE TABLE platform.impersonation_sessions (
  id            uuid PRIMARY KEY DEFAULT platform.uuid_v7(),
  tenant_id     uuid NOT NULL REFERENCES platform.tenants(id),
  staff_id      uuid NOT NULL REFERENCES platform.staff_users(id),
  as_user_id    uuid,                                     -- pos.users.id acted as; NULL = synthetic support user
  basis         text NOT NULL CHECK (basis IN ('ticket','owner_consent')),
  ticket_id     uuid REFERENCES platform.support_tickets(id),
  consent_ref   jsonb,                                    -- {"given_by":uuid,"channel":"in_app|phone|email","at":"...","scope":"..."}
  mode          text NOT NULL DEFAULT 'read_only' CHECK (mode IN ('read_only','write')),
  reason        text NOT NULL CHECK (length(btrim(reason)) >= 10),
  token_jti     text NOT NULL UNIQUE,
  started_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  ended_at      timestamptz,
  ended_reason  text CHECK (ended_reason IN ('manual','expired','ticket_closed','revoked','consent_withdrawn')),
  ip            inet,
  CONSTRAINT imp_basis_evidence CHECK (
       (basis = 'ticket' AND ticket_id IS NOT NULL)
    OR (basis = 'owner_consent' AND consent_ref IS NOT NULL)),
  CONSTRAINT imp_short_lived CHECK (expires_at > started_at AND expires_at <= started_at + interval '60 minutes'),
  CONSTRAINT imp_write_needs_consent CHECK (mode = 'read_only' OR consent_ref IS NOT NULL)
);
CREATE UNIQUE INDEX imp_one_active_per_staff_uq ON platform.impersonation_sessions (staff_id) WHERE ended_at IS NULL;
CREATE INDEX imp_tenant_idx ON platform.impersonation_sessions (tenant_id, started_at DESC);
CREATE INDEX imp_open_idx   ON platform.impersonation_sessions (expires_at) WHERE ended_at IS NULL;
```

Impersonation token: `aud=pos`, `act` claim carrying the staff id, `imp_sid`, TTL equal to `expires_at` (default 30 min, hard max 60 min), signed with the POS key (so the POS runtime accepts it) but only mintable by `admin-api` through a function that first inserts the row above. The POS UI shows a non-dismissible banner ("Support session: <name>, ends HH:MM, read-only") driven by the `act` claim. Audit is written twice in one transaction: `admin_audit_log` (`impersonation.start`) and the tenant-visible `pos.audit_log` (same event, so the tenant sees that support entered). Stop and expiry write both again. Every request made with an impersonation token is tagged `actor = staff:<id> as user:<id>` in both logs for state-changing calls.

### 11.11 Runtime views (read boundary for `kdng_app`)

```sql
CREATE VIEW platform.runtime_state WITH (security_barrier = true) AS
SELECT 'kill_switch'::text AS kind, k.key AS ref, jsonb_build_object('effect', k.effect, 'scope', k.scope_type) AS data
  FROM platform.kill_switches k
  JOIN platform.tenants t ON t.id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
 WHERE k.is_active AND (k.auto_release_at IS NULL OR k.auto_release_at > now())
   AND k.environment = t.environment
   AND (k.scope_type = 'global'
        OR (k.scope_type = 'tenant' AND k.scope_id = t.id)
        OR (k.scope_type = 'plan'   AND k.scope_id = (SELECT plan_id FROM platform.subscriptions s WHERE s.tenant_id = t.id LIMIT 1)))
UNION ALL
SELECT 'maintenance', m.id::text,
       jsonb_build_object('mode', m.mode, 'starts_at', m.starts_at, 'ends_at', m.ends_at, 'message', m.message)
  FROM platform.maintenance_windows m
 WHERE m.status IN ('scheduled','active') AND now() < m.ends_at
   AND (m.scope = 'global' OR m.tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT ON platform.runtime_state TO kdng_app;
```

The other `runtime_*` views follow the same pattern: `security_barrier`, filtered by `app.tenant_id`, granted `SELECT` to `kdng_app` only. The `platform.subscriptions.plan_id` reference assumes the existing column name.

---

## 12. Admin API

Base: `https://admin.kdng.com/v1/admin`. REST, OpenAPI 3.1 generated from NestJS decorators, RFC 9457 `application/problem+json` errors. Mutating requests accept `Idempotency-Key`. Lists use cursor pagination (`?limit=&cursor=`) and `ETag`/`If-Match` on updates. `Approval` = Y means the call returns `202 Accepted` with an `approval_id` instead of executing; the action runs after approval (section 4).

Error `type` URIs used by the console: `/problems/forbidden`, `/problems/step-up-required`, `/problems/approval-required`, `/problems/last-super-admin`, `/problems/precondition-failed`, `/problems/validation`, `/problems/rate-limited`.

### Auth and session (no permission needed beyond a valid session unless noted)

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| POST | `/auth/login` | none (first factor) | N |
| POST | `/auth/webauthn/options` | session in MFA phase | N |
| POST | `/auth/webauthn/verify` | session in MFA phase | N |
| POST | `/auth/totp/verify` | session in MFA phase | N |
| POST | `/auth/stepup` | any authenticated | N |
| POST | `/auth/refresh` | any authenticated | N |
| POST | `/auth/logout` | any authenticated | N |
| GET | `/me` | any authenticated (returns role, permissions, session times) | N |
| POST | `/me/passkeys` | any authenticated (register) | N |
| DELETE | `/me/passkeys/{id}` | any authenticated (last-super-admin rule applies) | N |

### Overview

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/overview/summary` | `overview.read` | N |
| GET | `/overview/activity` | `overview.read` | N |

### Tenants

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/tenants` | `tenants.read` | N |
| POST | `/tenants` (provisioning, `Idempotency-Key` required) | `tenants.create` | N |
| POST | `/tenants/validate` (wizard step validation, slug check) | `tenants.create` | N |
| GET | `/tenants/{id}` | `tenants.read` | N |
| PATCH | `/tenants/{id}` | `tenants.update` | N |
| GET | `/tenants/{id}/features` (resolved values with `source`) | `features.read` | N |
| PUT | `/tenants/{id}/overrides/{featureKey}` | `features.override` | N |
| DELETE | `/tenants/{id}/overrides/{overrideId}` | `features.override` | N |
| GET | `/tenants/{id}/modules` | `modules.read` | N |
| GET | `/tenants/{id}/usage` (limits vs usage) | `tenants.read` | N |
| POST | `/tenants/{id}/suspend` | `tenants.suspend` | N |
| POST | `/tenants/{id}/reactivate` | `tenants.suspend` | N |
| POST | `/tenants/{id}/export` | `tenants.export` | N |
| POST | `/tenants/{id}/restore` | `tenants.restore` | Y |
| DELETE | `/tenants/{id}` (hard delete) | `tenants.delete` | Y |
| GET | `/tenants/{id}/timeline` (admin audit filtered to tenant) | `audit.read` | N |

### Subscriptions and billing

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/subscriptions` | `subscriptions.read` | N |
| GET | `/subscriptions/{id}` | `subscriptions.read` | N |
| POST | `/subscriptions/{id}/change-plan` | `subscriptions.update` | N |
| POST | `/subscriptions/{id}/extend-trial` | `subscriptions.update` | N |
| POST | `/subscriptions/{id}/transition` (`past_due`, `suspended`, `cancelled`, `active`) | `subscriptions.update` | N |
| GET | `/invoices` | `billing.read` | N |
| GET | `/invoices/{id}` | `billing.read` | N |
| POST | `/invoices` | `billing.invoice.issue` | N |
| POST | `/invoices/{id}/void` | `billing.invoice.issue` | N |
| POST | `/invoices/{id}/mark-paid` | `billing.invoice.issue` | N |
| POST | `/invoices/{id}/credit-notes` | `billing.credit` | N |
| GET | `/billing/summary` (MRR, churn, aging) | `billing.read` | N |
| GET | `/plans` | `plans.read` | N |
| POST | `/plans` | `plans.write` | N |
| PATCH | `/plans/{id}` | `plans.write` | N |

### Licences and devices

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/licenses` | `licenses.read` | N |
| GET | `/licenses/{id}` | `licenses.read` | N |
| POST | `/tenants/{id}/licenses/reissue` | `licenses.issue` | N |
| POST | `/licenses/{id}/revoke` | `licenses.revoke` | N |
| GET | `/tenants/{id}/devices` | `licenses.read` | N |
| POST | `/devices/{id}/revoke` | `licenses.revoke` | N |
| GET | `/licenses/keys` (public key set, `kid` status) | `licenses.read` | N |

### Support

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/support/tickets` | `support.tickets.read` | N |
| GET | `/support/tickets/{id}` | `support.tickets.read` | N |
| PATCH | `/support/tickets/{id}` (assign, status) | `support.tickets.write` | N |
| POST | `/support/tickets/{id}/comments` | `support.tickets.write` | N |
| GET | `/support/tools` | `support.tools.run` | N |
| POST | `/support/tools/{tool}/run` (whitelisted, audited) | `support.tools.run` (+ `tenants.data.read` for data tools) | N |
| POST | `/tenants/{id}/impersonation` | `tenants.impersonate` (`.write` for write mode) | N |
| DELETE | `/impersonation/{id}` | `tenants.impersonate` | N |
| GET | `/impersonation/sessions` | `tenants.read` | N |

### Features and plans

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/features` | `features.read` | N |
| POST | `/features` | `features.write` | N |
| PATCH | `/features/{id}` | `features.write` | N |
| POST | `/features/{id}/transition` (lifecycle) | `features.write` | N |
| POST | `/features/{id}/promote` (staging to production) | `features.rollout` | N |
| GET | `/features/matrix?environment=` | `features.read` | N |
| PUT | `/plans/{planId}/features/{featureId}?environment=` | `features.write` | N |
| PUT | `/plans/{planId}/limits/{limitKey}` | `plans.write` | N |
| GET | `/features/overrides` (all tenants, filter by expiry) | `features.read` | N |
| GET | `/features/{id}/rollouts` | `features.read` | N |
| POST | `/features/{id}/rollouts` | `features.rollout` | N |
| PATCH | `/rollouts/{id}` (percentage, targeting) | `features.rollout` | N |
| POST | `/rollouts/{id}/start`, `/pause`, `/resume`, `/rollback` | `features.rollout` | N |
| GET | `/features/{id}/evaluate?tenantId=` (explain a resolution) | `features.read` | N |

### Integrations and MCP

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/modules` | `modules.read` | N |
| GET | `/modules/{key}` | `modules.read` | N |
| PATCH | `/modules/{key}` (status only; definitions come from code) | `modules.write` | N |
| PUT | `/tenants/{id}/modules/{key}` (enable and config) | `modules.tenant.manage` | N |
| POST | `/tenants/{id}/modules/{key}/test` | `modules.tenant.manage` | N |
| PUT | `/tenants/{id}/modules/{key}/secrets/{name}` (write-only) | `modules.secrets.write` | N |
| DELETE | `/tenants/{id}/modules/{key}` | `modules.tenant.manage` | N |
| GET | `/mcp/servers` | `mcp.servers.read` | N |
| GET | `/mcp/servers/{tenantId}` | `mcp.servers.read` | N |
| PATCH | `/mcp/servers/{tenantId}` (status, quotas, rate limit) | `mcp.servers.manage` | N |
| GET | `/mcp/servers/{tenantId}/clients` | `mcp.servers.read` | N |
| POST | `/mcp/clients/{id}/revoke` | `mcp.servers.manage` | N |
| GET | `/mcp/servers/{tenantId}/usage` (aggregates) | `mcp.servers.read` | N |
| GET | `/mcp/servers/{tenantId}/calls` (detail, audited support tool) | `mcp.calls.read` | N |
| GET | `/mcp/tools` | `mcp.servers.read` | N |
| PATCH | `/mcp/tools/{key}` (status, description, feature gate) | `mcp.tools.manage` | N |
| GET | `/api-keys` | `apikeys.read` | N |
| POST | `/api-keys` (secret returned once) | `apikeys.manage` | N |
| POST | `/api-keys/{id}/revoke` | `apikeys.manage` | N |
| GET | `/webhooks` | `webhooks.read` | N |
| POST | `/webhooks` | `webhooks.manage` | N |
| PATCH | `/webhooks/{id}` | `webhooks.manage` | N |
| POST | `/webhooks/{id}/rotate-secret` | `webhooks.manage` | N |
| GET | `/webhooks/{id}/deliveries` | `webhooks.read` | N |
| POST | `/webhooks/deliveries/{id}/redeliver` | `webhooks.manage` | N |

### Releases

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/releases?component=` | `releases.read` | N |
| POST | `/releases` | `releases.write` | N |
| PATCH | `/releases/{id}` (notes, min supported) | `releases.write` | N |
| POST | `/releases/{id}/publish` | `releases.write` | N |
| POST | `/releases/{id}/withdraw` | `releases.write` | N |
| PUT | `/releases/{id}/rollout` (percentage, channel) | `releases.rollout` | N |
| GET | `/deployments` | `releases.read` | N |
| POST | `/deployments` (trigger deploy via CI) | `deployments.trigger` | N |
| POST | `/deployments/{id}/rollback` | `deployments.trigger` | N |
| POST | `/hooks/ci` (HMAC-authenticated CI webhook) | signed webhook, not a staff session | N |

### System health, logs, database, backups

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/health/services` | `health.read` | N |
| GET | `/health/metrics?panel=` (allowlisted queries) | `health.read` | N |
| GET | `/logs/query` | `logs.read` | N |
| GET | `/logs/tail` (WebSocket) | `logs.live` | N |
| GET | `/logs/labels` | `logs.read` | N |
| GET | `/alerts/rules` | `alerts.read` | N |
| POST | `/alerts/rules` | `alerts.write` | N |
| PATCH | `/alerts/rules/{id}` | `alerts.write` | N |
| POST | `/alerts/rules/{id}/silence` | `alerts.write` | N |
| GET | `/alerts/active` | `alerts.read` | N |
| GET | `/database/overview` | `db.read` | N |
| GET | `/database/activity` (top queries, locks, connections) | `db.read` | N |
| GET | `/backups/runs` | `backups.read` | N |
| GET | `/backups/status` (RPO and RTO indicators, WAL lag) | `backups.read` | N |
| POST | `/backups/drills` | `backups.drill` | N |

### Maintenance

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/maintenance/windows` | `maintenance.read` | N |
| POST | `/maintenance/windows` | `maintenance.write` | N |
| PATCH | `/maintenance/windows/{id}` | `maintenance.write` | N |
| POST | `/maintenance/windows/{id}/cancel` | `maintenance.write` | N |
| GET | `/announcements` | `maintenance.read` | N |
| POST | `/announcements` | `announcements.write` | N |
| PATCH | `/announcements/{id}` | `announcements.write` | N |
| GET | `/kill-switches` | `maintenance.read` | N |
| POST | `/kill-switches/{id}/activate` | `killswitch.toggle` | N |
| POST | `/kill-switches/{id}/release` | `killswitch.toggle` | N |
| POST | `/kill-switches` (custom switch) | `killswitch.toggle` | N |
| GET | `/cron/jobs` | `cron.read` | N |
| POST | `/cron/jobs/{name}/run` | `cron.run` | N |
| PATCH | `/cron/jobs/{name}` (enable, disable) | `cron.run` | N |

### Admins and roles

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/staff` | `staff.read` | N |
| POST | `/staff` (invite) | `staff.create` | N |
| GET | `/staff/{id}` | `staff.read` | N |
| GET | `/staff/{id}/sessions` | `staff.read` | N |
| POST | `/staff/{id}/disable` | `staff.disable` | N |
| POST | `/staff/{id}/enable` | `staff.disable` | N |
| POST | `/staff/{id}/sessions/revoke` | `staff.disable` | N |
| PUT | `/staff/{id}/role` | `staff.role.change` | Y |
| POST | `/staff/{id}/mfa/reset` | `staff.mfa.reset` | Y |
| GET | `/roles` | `roles.read` | N |
| POST | `/roles` | `roles.write` | N |
| PATCH | `/roles/{id}` | `roles.write` | N |
| PUT | `/roles/{id}/permissions` | `roles.write` | N |
| GET | `/permissions/catalog` | `roles.read` | N |

### Approvals, audit, settings

| Method | Path | Permission | Approval |
|--------|------|------------|----------|
| GET | `/approvals?status=` | `approvals.read` | N |
| GET | `/approvals/{id}` | `approvals.read` | N |
| POST | `/approvals/{id}/challenge` | `approvals.decide` | N |
| POST | `/approvals/{id}/approve` | `approvals.decide` (step-up assertion in body) | N |
| POST | `/approvals/{id}/reject` | `approvals.decide` (step-up assertion in body) | N |
| POST | `/approvals/{id}/cancel` | requester only | N |
| GET | `/audit` | `audit.read` | N |
| GET | `/audit/{id}` | `audit.read` | N |
| POST | `/audit/exports` | `audit.export` | N |
| GET | `/audit/chain/status` | `audit.read` | N |
| POST | `/audit/chain/verify` | `audit.verify` | N |
| GET | `/settings` | `settings.read` | N |
| PATCH | `/settings` (session policy, defaults, notification routes) | `settings.write` | N |
| GET | `/settings/keys` (key ids and status only) | `settings.read` | N |
| POST | `/settings/keys/{kind}/rotate` (`admin`, `licence`, `mcp`, `kek`) | `keys.rotate` | Y |

---

## 13. Rollout plan

Admin v1 is 4 to 5 weeks. The team's phase names are not in the material I was given, so this maps to the single "Admin v1" phase and what follows it. Rename to match the roadmap.

### 13.1 MVP subset (must exist before anyone uses the console on production)

| Capability | Why it is in the MVP |
|------------|----------------------|
| Admin realm: host, cookie, `aud=admin`, separate key, Cloudflare Access, `/v1/admin/*` mounted only in the admin process group | Everything else depends on it, and it is the hardest thing to retrofit. |
| Staff login with passkey + TOTP fallback, sessions (8 h / 30 min), step-up | Mandatory MFA is a launch requirement. |
| RBAC: catalog, `staff_roles`, `role_permissions`, guard, policies, last-super-admin trigger | Without it the console is a root shell. |
| Hash-chained `admin_audit_log`, REVOKE, verify job, daily anchor | Cannot be added later without a chain break. Start it from the first write. |
| Approvals: `tenant.restore`, `tenant.hard_delete`, `staff.role_change`, `staff.mfa_reset` with passkey step-up and idempotent execution (key rotation can use a manual runbook in v1) | These are the dangerous actions. |
| Tenants: list, detail, provisioning transaction, suspend and reactivate, export | Day-one operations. |
| Subscriptions and licences: state machine, 15-minute tick, licence compile, sign, issue, revoke, `/v1/licence/refresh` | The product does not run without licences. |
| Entitlement engine v1: `features`, `plan_features`, `plan_limits`, overrides with expiry, kill switches, resolver, cache and `LISTEN/NOTIFY` | Server-side enforcement and the licence compiler share it. Rollouts can come later. |
| Runtime state: maintenance windows (announce and read_only), announcements, kill switches, `/v1/runtime-state`, POS and API readers | The safety net for incidents. |
| Support: ticket list and detail, whitelisted read tools, consent or ticket impersonation with banner and double audit | Support staff cannot work without it, and impersonation is the highest-risk feature. |
| Health: Grafana-embedded or linked panels plus the core alert rules; backups screen reading `backup_runs` and WAL lag | Visibility into RPO before launch. |
| Audit log screen with search and chain status | Closes the loop for reviewers. |
| Admins and roles screen | Staff management is needed on day one. |

### 13.2 Week-by-week

| Week | Deliverables | Exit check |
|------|--------------|------------|
| 1 | Schema and roles migration (11.0 to 11.3, audit chain, `uuid_v7`); admin process group, Cloudflare Access validation, session and token plumbing, WebAuthn/TOTP; permission catalog, guard, policies; audit decorator | Staff can log in with a passkey; every call writes a verified chain row; a second tester cannot see the admin tree from the POS host |
| 2 | Tenants (list, detail, provisioning function and wizard), suspend or reactivate, subscription state machine and tick, licence compile, sign, refresh endpoint | A tenant created twice with the same key returns one tenant; a POS device activates and gets a 14-day licence |
| 3 | Features and plans (11.4), resolver and cache with `NOTIFY`, overrides, kill switches, maintenance windows, announcements, runtime-state readers in API and POS | Toggling a kill switch changes API behavior in seconds and the POS within a minute; unit tests cover the full resolution order |
| 4 | Approvals (11.3) with step-up and executors for restore, delete, role change, MFA reset; support module with impersonation; audit screen; admins and roles | Self-approval is rejected at API and DB level; a replayed `approval.execute` job runs once; impersonation appears in both audit logs |
| 5 | Health and backups screens, alert rules table and sync (core rules from 9.6), logs screen as a Grafana link or minimal query proxy, hardening, pen test checklist, restore drill, docs | Restore drill passes; `audit.chain_broken` alert tested by tampering in a copy; `kdng_admin_svc` verified to have no grants on `pos` |

Week 5 is also the buffer. If the timeline slips, cut in this order: logs explorer to a Grafana link, alert rule editor to read-only, release screens, in that order.

### 13.3 After Admin v1

| Phase | Scope | Notes |
|-------|-------|-------|
| v1.1 (2 to 3 weeks) | Feature rollouts (percentage, targeting, schedule, auto-halt), staging-to-production promotion, flag lifecycle report, Releases (records, CI webhook, POS channels and staged rollout, min supported version), log explorer with LogQL proxy and live tail, alert rule editor | Depends only on pieces built in v1. |
| v1.2 (2 to 3 weeks) | Module registry with envelope-encrypted secrets, first two modules (one payment provider, one notification channel), API keys, webhooks with delivery log | Establishes the manifest pattern before MCP uses it. |
| v2 | mcp-gateway: OAuth 2.1, per-tenant servers, read-only tool pack, consent UI in kdng-pos, `pos.mcp_tool_calls`, rate limits, PII masking. Write tools last, behind `mcp.write_tools`, after a security review | Largest new attack surface; deliberately last. |
| v2+ | Key-rotation executor, Cloudflare analytics ingest, cluster-level PITR drill automation, per-tenant billing usage metering | |

### 13.4 Risks and open questions

| Item | Risk | Mitigation or question |
|------|------|------------------------|
| Existing table columns | DDL assumes `staff_users.status`, `plans.id`, `subscriptions.plan_id`, `tenants.id` as `uuid` | Run a schema diff before the first migration. |
| One super admin on day one | Two-person approval deadlocks | Create at least two `super_admin` accounts before enabling approval-gated actions; the alert from 9.6 covers regressions. |
| Audit chain lock | Single advisory lock serializes admin writes | Admin write rate is low; if it grows, shard the chain per day with a link row. |
| `LISTEN` through PgBouncer | Silent miss of notifications | Dedicated listener connection, flush-on-reconnect, 60 s TTL as backstop; test by killing the listener. |
| Tenant restore is logical | Takes longer than a cluster PITR and needs a scratch environment | Rehearse monthly with `backup.drill`; confirm the 4 h RTO applies to cluster loss, and set a separate target for single-tenant restore. |
| Backups retain deleted tenant data | Customer-terms and privacy implications of hard delete | Decide retention wording with legal before launch. |
| Loki as a new component | Extra operational surface for a small team | Start with Grafana's logs panel behind Cloudflare Access; add the console proxy in v1.1. |
| Phase naming | The plan above uses "Admin v1" only | Confirm mapping to the team's phase names. |
| Hard delete retention period, impersonation maximum, offline licence length | Defaults proposed (30 d, 30/60 min, 14 d) | 14 d is given; the others need an owner's sign-off. |
