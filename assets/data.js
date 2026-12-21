/* =====================================================================
   Shared mock data. Mirrors the `platform` schema in the KDNG system design
   (tenants, plans, subscriptions, licenses, staff_users, admin_audit_log…).
   Money is integer cents (USD). Times are "minutes ago" or ISO strings (UTC, shown as ICT).
   Pages may add page-local mock data in their own file, but should reference
   tenants/staff/features from here so cross-links stay consistent.
   ===================================================================== */
window.KDNG = window.KDNG || {};
KDNG.data = (function () {
  const plans = [
    { id: 'starter', name: 'Starter', priceMonthly: 1500, priceYearly: 15000, shops: 1, devices: 2, users: 5, products: 2000, storageGB: 2, support: 'Business hours · 24 h first response', tenants: 41 },
    { id: 'business', name: 'Business', priceMonthly: 3500, priceYearly: 35000, shops: 3, devices: 8, users: 25, products: 20000, storageGB: 10, support: 'Extended hours · 8 h first response', tenants: 63 },
    { id: 'premium', name: 'Premium', priceMonthly: 6900, priceYearly: 69000, shops: 10, devices: 30, users: 100, products: 100000, storageGB: 50, support: 'Priority 7 days · 2 h first response', tenants: 19 },
  ];

  /* Feature catalog = the switchboard. Each key is checked server-side and baked into the signed license token. */
  const features = [
    { key: 'pos.checkout', name: 'Checkout & receipts', category: 'Core', status: 'ga', desc: 'Sell, take payment, print or share receipts.', plans: { starter: true, business: true, premium: true }, rollout: 100, locked: true },
    { key: 'pos.offline_mode', name: 'Offline mode', category: 'Core', status: 'ga', desc: 'Sell without internet, sync later. Licence valid offline for 14 days.', plans: { starter: true, business: true, premium: true }, rollout: 100, locked: true },
    { key: 'payments.khqr', name: 'KHQR payments', category: 'Payments', status: 'ga', desc: 'Static and dynamic KHQR via Bakong.', plans: { starter: true, business: true, premium: true }, rollout: 100 },
    { key: 'payments.aba_payway', name: 'ABA PayWay gateway', category: 'Payments', status: 'beta', desc: 'Card and ABA Pay through PayWay.', plans: { starter: false, business: true, premium: true }, rollout: 25 },
    { key: 'inventory.multi_branch', name: 'Multi-branch stock', category: 'Inventory', status: 'ga', desc: 'Transfers and stock per branch.', plans: { starter: false, business: true, premium: true }, rollout: 100 },
    { key: 'inventory.purchases', name: 'Purchases & suppliers', category: 'Inventory', status: 'ga', desc: 'Purchase orders, receiving, supplier list.', plans: { starter: true, business: true, premium: true }, rollout: 100 },
    { key: 'reports.advanced', name: 'Advanced reports', category: 'Reports', status: 'ga', desc: 'Margin, cohort and export to Excel.', plans: { starter: false, business: true, premium: true }, rollout: 100 },
    { key: 'roles.custom', name: 'Custom roles', category: 'Team', status: 'ga', desc: 'Owner-defined roles with granular permissions.', plans: { starter: false, business: true, premium: true }, rollout: 100 },
    { key: 'fnb.table_ordering', name: 'Table & kitchen ordering', category: 'F&B', status: 'beta', desc: 'Floor plan, tables, kitchen display.', plans: { starter: false, business: false, premium: true }, rollout: 40 },
    { key: 'loyalty.points', name: 'Loyalty points', category: 'Growth', status: 'beta', desc: 'Earn and redeem points per customer.', plans: { starter: false, business: true, premium: true }, rollout: 15 },
    { key: 'api.webhooks', name: 'Public API & webhooks', category: 'Integrations', status: 'beta', desc: 'REST API keys and webhook events per tenant.', plans: { starter: false, business: false, premium: true }, rollout: 100 },
    { key: 'ai.mcp_server', name: 'MCP server (AI assistant access)', category: 'Integrations', status: 'beta', desc: 'Per-tenant Model Context Protocol endpoint so AI assistants can query reports and stock with scoped tools.', plans: { starter: false, business: false, premium: true }, rollout: 10 },
    { key: 'einvoice.gdt', name: 'GDT e-invoicing', category: 'Compliance', status: 'planned', desc: 'Submit invoices to the General Department of Taxation.', plans: { starter: false, business: false, premium: false }, rollout: 0 },
    { key: 'accounting.export', name: 'Accounting export', category: 'Integrations', status: 'planned', desc: 'Export journals to accounting software.', plans: { starter: false, business: false, premium: false }, rollout: 0 },
  ];

  const T = (id, slug, name, nameKm, owner, plan, status, shops, devices, users, region, mrr, ageDays, syncMins, storageMB, version, extra = {}) =>
    ({ id, slug, name, nameKm, owner, plan, status, shops, devices, users, region, mrr, ageDays, syncMins, storageMB, version, ...extra });
  const tenants = [
    T('tn_01JF8K2', 'sovann-mart', 'Sovann Mini Mart', 'សុវណ្ណ មីនីម៉ាត', 'Sovann Keo', 'business', 'active', 3, 7, 14, 'Phnom Penh', 3500, 412, 1, 2310, '1.8.2'),
    T('tn_01JF8K3', 'kampot-pepper-cafe', 'Kampot Pepper Café', 'កាហ្វេម្រេចកំពត', 'Lina Meas', 'premium', 'active', 4, 12, 31, 'Kampot', 6900, 388, 0.4, 5120, '1.8.2', { overrides: { 'ai.mcp_server': true } }),
    T('tn_01JF8K4', 'bkk-pharmacy', 'BKK Care Pharmacy', 'ឱសថស្ថាន បឹងកេងកង', 'Dr. Ratha Nhem', 'business', 'past_due', 2, 4, 9, 'Phnom Penh', 3500, 290, 6, 1840, '1.8.1'),
    T('tn_01JF8K5', 'angkor-fresh-bakery', 'Angkor Fresh Bakery', 'នំបុ័ងអង្គរស្រស់', 'Dara Chhim', 'starter', 'active', 1, 2, 4, 'Siem Reap', 1500, 201, 3, 420, '1.8.2'),
    T('tn_01JF8K6', 'mekong-hardware', 'Mekong Hardware', 'គ្រឿងដែកមេគង្គ', 'Heng Lim', 'premium', 'active', 6, 19, 47, 'Kampong Cham', 6900, 365, 2, 8870, '1.8.2', { overrides: { 'loyalty.points': false } }),
    T('tn_01JF8K7', 'sreypov-fashion', 'Srey Pov Fashion', 'ស្រីពៅ ហ្វាស៊ិន', 'Srey Pov Ung', 'starter', 'trial', 1, 1, 2, 'Phnom Penh', 0, 6, 12, 64, '1.8.2', { trialEnds: 8 }),
    T('tn_01JF8K8', 'riverside-noodle', 'Riverside Noodle House', 'ហាងមីទឹកមាត់ទន្លេ', 'Kosal Tep', 'business', 'active', 2, 6, 18, 'Phnom Penh', 3500, 177, 1, 1390, '1.8.0'),
    T('tn_01JF8K9', 'chantrea-cosmetics', 'Chantrea Cosmetics', 'ចន្ទ្រា គ្រឿងសំអាង', 'Chantrea Sim', 'business', 'suspended', 1, 3, 6, 'Battambang', 0, 240, 4320, 710, '1.7.4', { suspendedReason: 'Unpaid 2 invoices (37 days)' }),
    T('tn_01JF8KA', 'btb-rice-supply', 'Battambang Rice Supply', 'ផ្គត់ផ្គង់អង្ករបាត់ដំបង', 'Sophal Yim', 'starter', 'active', 1, 2, 3, 'Battambang', 1500, 140, 22, 260, '1.8.2'),
    T('tn_01JF8KB', 'ttp-books', 'Toul Tom Poung Books', 'បណ្ណាគារទួលទំពូង', 'Mony Roth', 'starter', 'active', 1, 2, 5, 'Phnom Penh', 1500, 98, 5, 390, '1.8.2'),
    T('tn_01JF8KC', 'snv-seafood', 'Sihanoukville Seafood', 'អាហារសមុទ្រព្រះសីហនុ', 'Visal Prak', 'premium', 'active', 3, 11, 26, 'Preah Sihanouk', 6900, 156, 0.8, 4400, '1.8.2', { overrides: { 'fnb.table_ordering': true } }),
    T('tn_01JF8KD', 'kep-crab-shack', 'Kep Crab Shack', 'ខ្ទមក្តាមកែប', 'Thida Sar', 'business', 'trial', 1, 2, 4, 'Kep', 0, 3, 40, 52, '1.8.2', { trialEnds: 11 }),
    T('tn_01JF8KE', 'phsar-thmey-electronics', 'Phsar Thmey Electronics', 'អេឡិចត្រូនិចផ្សារថ្មី', 'Bunthoeun Ly', 'business', 'past_due', 2, 5, 11, 'Phnom Penh', 3500, 260, 9, 2010, '1.8.1'),
    T('tn_01JF8KF', 'takhmao-phone', 'Takhmao Phone Shop', 'ហាងទូរស័ព្ទតាខ្មៅ', 'Rithy Chea', 'starter', 'cancelled', 1, 0, 2, 'Kandal', 0, 330, 43200, 180, '1.6.9', { cancelledDaysAgo: 30 }),
  ];

  const roles = [
    { id: 'super_admin', name: 'Super Admin', desc: 'Everything, including staff, roles, restores and tenant deletion. Destructive actions still need a second Super Admin.', members: 2, system: true },
    { id: 'ops', name: 'Ops Engineer', desc: 'Servers, logs, backups, releases, maintenance windows. No billing.', members: 2, system: true },
    { id: 'support', name: 'Support Agent', desc: 'Tickets, tenant read access, consented impersonation. No billing changes.', members: 3, system: true },
    { id: 'billing', name: 'Billing', desc: 'Subscriptions, invoices, payments, plan changes.', members: 1, system: true },
    { id: 'developer', name: 'Developer', desc: 'Feature flags on staging, read-only logs in production.', members: 2, system: false },
    { id: 'auditor', name: 'Auditor (read-only)', desc: 'Read-only everywhere, including the audit log.', members: 1, system: false },
  ];

  const staff = [
    { id: 'st_01', name: 'Vannak Chea', email: 'vannak@kdng.dev', role: 'super_admin', mfa: 'passkey', status: 'active', lastSeen: 0, you: true },
    { id: 'st_02', name: 'Sreyneang Phan', email: 'sreyneang@kdng.dev', role: 'super_admin', mfa: 'passkey', status: 'active', lastSeen: 14 },
    { id: 'st_03', name: 'Dara Kim', email: 'dara@kdng.dev', role: 'ops', mfa: 'passkey', status: 'active', lastSeen: 3 },
    { id: 'st_04', name: 'Vuthy Sok', email: 'vuthy@kdng.dev', role: 'ops', mfa: 'totp', status: 'active', lastSeen: 52 },
    { id: 'st_05', name: 'Rachana Heng', email: 'rachana@kdng.dev', role: 'support', mfa: 'totp', status: 'active', lastSeen: 1 },
    { id: 'st_06', name: 'Piseth Long', email: 'piseth@kdng.dev', role: 'support', mfa: 'passkey', status: 'active', lastSeen: 220 },
    { id: 'st_07', name: 'Bopha Ouk', email: 'bopha@kdng.dev', role: 'billing', mfa: 'totp', status: 'active', lastSeen: 35 },
    { id: 'st_08', name: 'Kimheng Tan', email: 'kimheng@kdng.dev', role: 'developer', mfa: 'passkey', status: 'active', lastSeen: 8 },
    { id: 'st_09', name: 'Nimol Seng', email: 'nimol@kdng.dev', role: 'support', mfa: 'none', status: 'invited', lastSeen: null },
    { id: 'st_10', name: 'Chanthy Ros', email: 'chanthy@kdng.dev', role: 'auditor', mfa: 'totp', status: 'disabled', lastSeen: 12960 },
  ];

  /* Two-person approval queue (platform.approval_requests) */
  const approvals = [
    { id: 'apr_311', action: 'Restore tenant data', target: 'BKK Care Pharmacy', detail: 'Point-in-time restore of sales on 19 Dec 2026, 14:05 ICT, from scratch server', requestedBy: 'st_03', mins: 18, risk: 'high' },
    { id: 'apr_310', action: 'Change staff role', target: 'Kimheng Tan', detail: 'Developer → Ops Engineer', requestedBy: 'st_02', mins: 95, risk: 'medium' },
    { id: 'apr_309', action: 'Hard-delete tenant', target: 'Takhmao Phone Shop', detail: 'Cancelled 30 days ago. Export delivered 21 Nov 2026', requestedBy: 'st_07', mins: 300, risk: 'critical' },
  ];

  const kpis = {
    mrrCents: 512400, mrrDelta: 6.4, activeTenants: 109, tenantsDelta: 4.8, devicesOnline: 412, devicesTotal: 538,
    salesToday: 18342, gmvTodayCents: 21437500, syncP95: 2.4, apiAvail: 99.97, openTickets: 7, pastDue: 2,
    mrrSeries: [3810, 3920, 4015, 4120, 4206, 4310, 4398, 4510, 4640, 4780, 4930, 5124].map((v) => v * 100),
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  };

  const findTenant = (idOrSlug) => tenants.find((t) => t.id === idOrSlug || t.slug === idOrSlug);
  const findStaff = (id) => staff.find((s) => s.id === id);
  const planName = (id) => (plans.find((p) => p.id === id) || {}).name || id;
  const roleName = (id) => (roles.find((r) => r.id === id) || {}).name || id;
  const me = staff[0];

  return { plans, features, tenants, roles, staff, approvals, kpis, findTenant, findStaff, planName, roleName, me };
})();
