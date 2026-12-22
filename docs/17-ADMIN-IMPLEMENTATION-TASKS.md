# Admin Overhaul Implementation Tasks

**Status:** Draft work breakdown
**Parent specification:** [`16-ADMIN-OVERHAUL-REQUIREMENTS.md`](./16-ADMIN-OVERHAUL-REQUIREMENTS.md)
**Planning basis:** Existing React/Vite storefront with `/admin/*` routes, NestJS versioned API, MongoDB, and an admin dashboard that currently contains static fallback data.

This is an ordered implementation backlog, not a commitment that every PRD feature ships in the first release. Confirm the first-release scope and the unresolved policy decisions in the parent requirements document before committing to later modules.

## Delivery sequence

| Milestone | Outcome | Depends on |
|---|---|---|
| 1. Scope and capability mapping | Approved release slice and verified API coverage | None |
| 2. Admin platform foundation | Independently deployable admin with secure session, API client, scope context, and test harness | 1 |
| 3. Organization and operational shell | Scoped navigation, role dashboards, organization management, and audit views | 2 |
| 4. Core commerce workflows | Catalogue, orders, custom orders, production, delivery | 2, 3 |
| 5. Inventory and POS | Stock operations, transfers, counts, and online POS; offline mode is separately gated | 2, 3, authoritative inventory APIs |
| 6. Finance and reporting | Payment visibility, guarded refunds, reconciliation, exports, reports | 2, 3, finance/API and policy readiness |
| 7. Growth modules and release verification | Approved promotions/support/marketing modules and release readiness | Relevant prior modules and country/legal configuration |

## Milestone 1 — Confirm release scope and map current capabilities

**Goal:** Know what can be shipped safely against the existing API before replacing the current admin.

- **PLAN-001 — Inventory current admin routes and workflows.** Record each current page, user role, available actions, dependencies, and whether it must be preserved, replaced, deferred, or retired. Include overview, orders, custom orders, products, categories, lookbook, analytics, production, currency, and shipping.
- **PLAN-002 — Map frontend operations to API contracts.** For each first-release workflow, list endpoints, request/response shapes, pagination/filter support, state transitions, error formats, and missing capabilities. Do not invent API behavior from UI mocks.
- **PLAN-003 — Agree first-release scope and launch context.** Name the initial country/store, roles, workflows, reports, and exclusions. Classify every parent requirement as release 1, later phase, or not approved.
- **PLAN-004 — Resolve security and workflow policy blockers.** Confirm session/2FA approach, user/role assignment rules, transfer/refund approval rights, staff session revocation, and audit requirements. Define shared-tablet/PIN policy before POS.
- **PLAN-005 — Resolve data/report definitions.** Confirm currencies, stock valuation basis, tax display, report date ranges/timezones, exchange-rate treatment, and CSV fields.
- **PLAN-006 — Define cutover and hostname/deployment ownership.** Decide admin hostname, routing, independent deploy pipeline, existing `/admin` redirect/retirement plan, and how users migrate without storefront disruption.

**Done when:** Approved release scope exists; each included workflow maps to an API contract or is explicitly blocked; unresolved decisions have an owner and are not silently turned into implementation assumptions.

## Milestone 2 — Establish standalone admin app and secure access foundation

**Goal:** Create the independently deployable application and shared security/data-access foundations before building protected workflows.

- **PLAT-001 — Create admin application boundary.** Set up the selected frontend app/build/deploy configuration independently from the storefront while preserving storefront routes and build behavior.
- **PLAT-002 — Implement admin design and navigation shell.** Add responsive layout, accessible navigation frame, page title/breadcrumb pattern, loading/empty/error states, and permission-aware navigation.
- **PLAT-003 — Implement staff authentication lifecycle.** Integrate approved staff sign-in, 2FA, session refresh/expiry, logout, account-disabled handling, and safe redirects. Do not treat client-held role data as authorization.
- **PLAT-004 — Build typed API client.** Centralize base URL, authenticated requests, request/correlation IDs, structured API errors, cancellation, and safe retry rules. Never retry non-idempotent mutations without an idempotency contract.
- **PLAT-005 — Implement permission and scope context.** Load effective server-issued capabilities and assigned countries/stores. Scope switcher options must be limited to assignments; API remains authoritative.
- **PLAT-006 — Establish frontend and API security tests.** Add tests for unauthenticated access, expired/disabled sessions, forbidden operations, cross-store IDs/filters, and export scope.
- **PLAT-007 — Remove mock-as-live behavior.** Replace dashboard and workflow mock fallbacks with explicit unavailable/error states; fixture data may only appear in isolated tests/story/demo mode clearly labeled as such.
- **PLAT-008 — Add independent CI and deployment checks.** Validate admin lint/type/test/build and ensure admin releases do not require storefront deployment.

**Done when:** Admin deploys independently, protected pages require a valid staff session, scope is presented correctly, API failures are honest, and the storefront still builds and serves customer flows unchanged.

## Milestone 3 — Organization, roles, dashboards, and audit

**Goal:** Deliver the controls and operational overview needed to safely operate multiple stores.

- **ORG-001 — Configure countries.** Create/edit/pause/archive country settings for currency, timezone, language, tax metadata, and enabled payment/delivery capabilities, subject to approved role and API contracts.
- **ORG-002 — Configure stores.** Create/edit/pause/archive stores under a country with store type, address, and operational settings.
- **ORG-003 — Manage user assignments.** Assign/revoke scoped roles and display the effective scope before saving; capture sensitive changes in audit history.
- **ORG-004 — Build role-based dashboards.** Provide scope/date/currency-explicit summaries and actionable queues for store operations, finance, and head office; do not aggregate currencies without the approved conversion definition.
- **ORG-005 — Add audit history views.** Surface actor, timestamp, target, action, scope, outcome, and correlation ID for covered operations; omit secrets and unnecessary personal data.
- **ORG-006 — Verify organization isolation.** Add automated tests proving a store manager cannot access other-store orders, products, stock, exports, or settings; test role revocation and changed assignments.

**Done when:** A permitted administrator can create a country/store without a deploy; users only see and access assigned scope; role-specific dashboard data has explicit definitions; sensitive configuration changes are auditable.

## Milestone 4 — Catalogue, orders, custom work, and delivery

**Goal:** Preserve and improve the day-to-day selling and fulfilment workflows.

- **CORE-001 — Build catalogue management.** Manage store catalogue entries, master reference, categories, variants/SKUs, media, and status using API-backed data.
- **CORE-002 — Build store pricing and price history.** Update store/variant prices with role checks, effective dates, history, and configured below-cost/floor-price warnings and approvals.
- **CORE-003 — Build order list and detail.** Add server-side pagination, filters, sorting, status, and order detail with immutable purchase snapshot, payment, fulfilment, and event history.
- **CORE-004 — Implement guarded order actions.** Render only valid state transitions; confirm consequential actions; show optimistic/pending/failure states without claiming success before API confirmation.
- **CORE-005 — Build custom request and quote workflow.** Review request details and attachments, create versioned quotes with validity and terms, and show accept/decline/change-request and expired-quote states.
- **CORE-006 — Build production job workflow.** Expose paid jobs, stage updates, assignment, due date, material checklist, and quality checks; prevent job creation before confirmed payment.
- **CORE-007 — Build delivery configuration and shipment tracking.** Manage permitted zones/rates/methods and show linked shipment/carrier/tracking states; support multiple shipments where the API does.
- **CORE-008 — Test storefront/admin order consistency.** Verify size, variant, price, delivery fee, tax, and currency remain on the paid order snapshot after catalogue changes.

**Done when:** Included workflows use live API data, respect scope and transitions, and preserve complete order/quote/production auditability.

## Milestone 5 — Inventory, transfers, counts, and POS

**Goal:** Make stock operations reliable before enabling store sales and movement workflows.

- **INV-001 — Build stock overview and movement ledger.** Display on-hand, reserved, available, and in-transit together; filter by store and SKU; show immutable movement history and linked documents.
- **INV-002 — Build adjustment/receiving workflow.** Preview the stock effect, validate quantity and reason, obtain permission, and record a movement without overwriting history.
- **INV-003 — Build transfer lifecycle.** Create draft/request, show eligible matching products, request/approve, ship, receive per-line actuals, resolve discrepancies, and close/cancel/reject/lost states. Preserve explicit Super Admin approval policy unless re-approved.
- **INV-004 — Build stock counts.** Create full/cycle count, support blind mode, scan/count items, show progress and uncounted list, review variance/recount, and post with authorization; posted counts lock.
- **INV-005 — Add stock integrity and concurrency tests.** Test simultaneous last-item purchases, reservation expiry, transfer in transit, partial receipt, discrepancies, idempotent retries, and ledger/summary reconciliation.
- **INV-006 — Build online POS.** Implement rapid item lookup/scan, explicit variant/quantity, customer receipt details, configured tender types, cash change, confirmation, receipt, and atomic stock/order updates.
- **INV-007 — Add POS hardware compatibility checks.** Verify approved scanners, printers, and terminal processes; provide keyboard operation and accessible error recovery.
- **INV-008 — Decide and design offline POS separately.** Threat-model device storage, shared-device access, queued sale integrity, conflicts, duplicate prevention, expiry, and sync recovery. Do not represent offline sale as durable until this work passes its own release gates.

**Done when:** Inventory ledger invariants and concurrency tests pass; transfer and count states are auditable; online POS creates a single valid sale and updates stock atomically. Offline POS remains disabled unless its separate gate is accepted.

## Milestone 6 — Payments, refunds, reports, and finance

**Goal:** Give finance users accurate, permission-controlled insight and safe financial operations.

- **FIN-001 — Build payment and provider-event views.** Show provider references, verified payment status, webhook/reconciliation events, pending/failure states, and scoped filters.
- **FIN-002 — Build refund workflow.** Validate allowed amount and remaining refundable balance server-side, preview currency/payment method/effect, require configured approval, submit idempotently, and reconcile provider status before showing completion.
- **FIN-003 — Build settlement/reconciliation views.** Match provider settlement records to payments/orders and clearly expose unmatched or uncertain records; never treat browser redirects as proof.
- **FIN-004 — Build report filters and exports.** Add approved sales/orders, stock value, margin, transfers, delivery-cost reports and CSV exports; enforce field/scope permissions and timezone/currency definitions.
- **FIN-005 — Add accounting extensions only if approved.** Expenses/receipts, period close, and other records follow approved accounting policy; do not imply a full double-entry ledger.
- **FIN-006 — Test financial permissions and failures.** Cover unauthorized/over-limit refunds, duplicate request, provider timeout/uncertain result, webhook replay, exports outside scope, and multi-currency totals.

**Done when:** Financial status matches verified backend/provider state, refunds are safe to retry and appropriately authorized, and reports/exports match approved definitions and scope.

## Milestone 7 — Growth modules, migration, and release verification

**Goal:** Add approved later-phase modules and ship with safe migration and operational readiness.

- **REL-001 — Build promotions only for approved launch scope.** Sales events, coupons, gift cards, and store credit require scope, local-time preview, floor-price validation, schedule state, and auditable changes.
- **REL-002 — Build customer/support/marketing modules only when approved.** Enforce data minimization, country scope, consent source/time, immediate unsubscribe, and audited balance/consent changes.
- **REL-003 — Migrate users and operational workflows.** Document account/session migration, current admin URL behavior, training, support owner, rollback, and staged rollout. Do not copy mock records into production.
- **REL-004 — Complete end-to-end role journeys.** Verify Super Admin country/store setup and transfer approval; store staff order/POS tasks; production job updates; finance payment/refund/export tasks.
- **REL-005 — Complete responsive and accessibility review.** Check keyboard-only operation, focus, screen reader labels/status, contrast, 44px touch targets, mobile/tablet layouts, zoom, and reduced motion.
- **REL-006 — Run production-readiness checks.** Validate monitoring, request IDs, alerts, rate limiting, backups/deploy rollback, API availability, error handling, and incident ownership.
- **REL-007 — Release by store/country behind controlled enablement.** Confirm business/legal configuration, staff access, data reconciliation, and rollback conditions before enabling each location.

**Done when:** Included features meet the parent acceptance gates; training and rollback paths exist; admin can be rolled back independently; no storefront checkout regression or cross-scope access issue remains.

## Cross-cutting definition of done

Each implementation task must:

- Link back to the relevant `ADM-*` requirement(s) and API contract.
- Include loading, empty, error, permission-denied, and success states appropriate to the workflow.
- Enforce authorization on the server; client-side visibility is not a security control.
- Include tests for the changed behavior and negative authorization paths for protected operations.
- Record required audit events and avoid logging secrets or unnecessary personal data.
- Meet responsive and WCAG 2.2 AA requirements for the affected screen.
- Avoid mock-as-live data and demonstrate correct currency, timezone, and scope.
- Update API/client contracts only through reviewed, versioned changes.

## Explicitly deferred until decisions and dependencies are met

- Offline POS and device-side transaction persistence.
- New country tax/legal settings without local review.
- Cross-currency consolidated totals without an approved rate source and conversion rule.
- Double-entry accounting, automatic tax filing, marketplace integrations, loyalty, and other later-phase PRD capabilities not included in the approved release slice.
- Any feature whose required API capability or authorization policy has not been verified.
