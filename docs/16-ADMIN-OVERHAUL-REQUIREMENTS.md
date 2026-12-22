# Admin Overhaul Requirements

**Product:** Labi Group Platform — Admin and POS  
**Status:** Draft for business and technical review  
**Source of truth:** BRD 1.0, PRD 1.0, UX Design, and current repository implementation

## 1. Purpose

Replace the current admin area with a secure, role-aware back office for operating Labi across multiple countries and stores. The overhaul must support reliable day-to-day work now while allowing new countries and stores to be configured without code changes. Admin and POS are a distinct application; the customer storefront remains a separate application.

This document defines the product and acceptance requirements for the admin overhaul. It does not authorize a backend, database, or authentication migration beyond the existing approved architecture.

## 2. Outcomes

1. Staff can complete their assigned work quickly on desktop, tablet, and mobile.
2. Users see only the countries, stores, records, and actions permitted by their role and assignments.
3. Inventory, payments, orders, pricing, and refunds remain accurate, traceable, and safe under retries or concurrent use.
4. Head office can manage the group and report across stores; store staff remain scoped to assigned stores.
5. The admin can add a country or store through configuration rather than a software deployment.
6. The admin works only with live API data in production; sample data is never presented as real business activity.

## 3. Current state and required change

The current implementation mounts `/admin/*` routes inside the storefront React/Vite SPA, protects them with a separate client-side admin auth context, and exposes a compact set of pages: overview, orders, custom orders, products, categories, lookbook, analytics, production, currency, and shipping. The overview currently falls back to static sample metrics, sales, and orders when API results are absent.

The target state is an independently routed, built, deployed, and released admin application that talks to the versioned API. The overhaul must:

- Separate admin routes, navigation, build/deployment configuration, and release ownership from the storefront.
- Preserve existing storefront behavior and customer routes while admin is extracted.
- Replace demo/mock fallbacks with explicit loading, empty, error, and unavailable states. Never disguise an API failure as live data.
- Inventory and map current admin pages and supported API operations before replacing them; retain working functionality unless a reviewed scope decision removes it.
- Treat API authorization—not hidden navigation or client route guards—as the security boundary.

## 4. Users, roles, and scope

| Role | Default scope | Primary responsibilities |
|---|---|---|
| Super Admin | Company | All settings and records; approve transfers; group-level oversight |
| Country Manager | Assigned country/countries | Local stores, delivery/returns configuration, local operations and reports |
| Store Manager | Assigned store(s) | Orders, stock, pricing where granted, staff, counts, transfers, cash-up |
| Store Staff | Assigned store | Walk-in sales and assigned order fulfilment tasks |
| Production Staff / Tailor | Assigned store and jobs | Work assigned production jobs and update permitted stages |
| Finance | Explicitly assigned company/country/store scope | Payments, refunds as authorized, settlements, accounting records, exports |

Requirements:

- A user can have scoped role assignments; scope must be derived from trusted server-side identity and policy.
- Each request must authorize both the operation and the target record within the user’s current scope. A valid session alone is insufficient.
- Store-scoped users cannot read or mutate another store’s records, including by changing an ID, filter, URL, or request payload.
- Company-wide users may report across assigned stores/countries without granting them broader mutation rights by implication.
- Navigation and actions are presented according to permissions, but API enforcement remains authoritative.
- Multi-store users receive a visible store/country context switcher limited to their assignments. A single-store user does not need a redundant switcher.
- Staff authentication must support the platform’s staff security requirements, including two-factor authentication. Shared-tablet/PIN behavior for POS requires an explicit session and audit policy before release.

## 5. Information architecture

The navigation is permission-filtered and grouped around operational tasks:

- **Home:** role-based dashboard, approvals and work queues.
- **Sales:** orders, order detail, POS/walk-in sales.
- **Custom work:** custom requests, quotes, production jobs.
- **Products:** catalogue, variants, store prices, categories, sets/bundles and media.
- **Inventory:** stock overview, movements, transfers, stock counts, suppliers, purchase orders and materials.
- **Delivery:** shipments, delivery methods, zones, rates and carriers.
- **Money:** payments, refunds, settlements, disputes and reconciliation.
- **Promotions:** sales events, coupons, gift cards and store credit (by approved phase).
- **Customers and support:** customer records, group orders and support tickets (by approved phase).
- **Marketing:** consent, segments and campaigns (by approved phase).
- **Reports and accounting:** operational reports, expenses, period controls and exports (by approved phase).
- **Administration:** countries, stores, users/roles, gateways, return policy, notifications and audit log.

Only enabled and authorized modules are shown. The release plan in section 10 controls which modules must be delivered in each phase; the IA is the target structure, not a commitment to ship every area in the first release.

## 6. Functional requirements

### 6.1 Shell, context, and dashboards

- **ADM-001** The admin has a distinct application boundary and hostname, with independent routes, build/deploy configuration, and release cadence.
- **ADM-002** Every screen displays the active country/store context when the data or action is scoped. Context changes are explicit and cannot silently broaden a user’s access.
- **ADM-003** The home dashboard is role-based: store operations see orders, stock and transfers; finance sees payments and settlements; Super Admin sees approvals and group-level summaries.
- **ADM-004** Dashboard totals state their date range, currency, and scope. Cross-currency totals must not be summed without a documented conversion basis.
- **ADM-005** If a metric or list cannot load, show an error and a retry path; do not substitute mock or stale sample data as live results.
- **ADM-006** Action queues show the next permitted action and its consequences; completed or unauthorized actions are not offered.

### 6.2 Organisation and access administration

- **ADM-010** Authorized administrators can create and configure countries, including currency, tax configuration, gateways, delivery settings, language, and time zone.
- **ADM-011** Authorized administrators can create stores under a country, with store type, address, operational status, and settings.
- **ADM-012** Countries and stores can be paused or archived but not deleted when referenced by operational or financial records.
- **ADM-013** Authorized administrators can assign users scoped roles for permitted countries/stores and revoke or change assignments.
- **ADM-014** Permission changes, country/store settings, and status changes are recorded in the append-only audit log with actor, time, target, and before/after values where appropriate.
- **Acceptance:** A newly configured country and store become available to the storefront/configuration flow without a frontend deployment. A store manager cannot retrieve another store’s order by manipulating a URL or API identifier.

### 6.3 Orders and POS

- **ADM-020** Order lists support server-side pagination, sorting, filters, and saved filters where supported by the API; filters always remain within the user’s scope.
- **ADM-021** Order details show the immutable purchase snapshot: store/country, items, variant, size, quantity, unit price, discounts, delivery fee, tax, currency, payment state, fulfilment state, and relevant events.
- **ADM-022** A paid order displays the selected size and variant; order details do not depend on current catalogue values.
- **ADM-023** Order actions follow valid state transitions, are permission-checked server-side, and show a clear confirmation before consequential changes.
- **ADM-024** Guest orders are accessible to authorized staff under the correct store/country scope without requiring a customer account.
- **ADM-025** The POS supports item search and, where hardware/API permits, barcode scanning; variant and quantity are explicit before completion.
- **ADM-026** The POS records payment method (cash, bank transfer, or card terminal as configured), calculates change for cash, and issues a receipt by the supported delivery method.
- **ADM-027** A completed walk-in sale updates stock atomically and produces an auditable order/payment record. Duplicate submission must not create duplicate sales.
- **ADM-028** Offline POS operation and later synchronization are a separate release requirement; until implemented and tested, the UI must not imply that an offline sale has been safely recorded.

### 6.4 Catalogue and pricing

- **ADM-030** Authorized users can manage store catalogue entries, variants/SKUs, categories, media, and the hidden master reference used to match products across stores.
- **ADM-031** Prices are set at the stock-item/store level as permitted by role. Currency is visible and amounts use the country’s formatting.
- **ADM-032** Price history is inspectable; price changes do not alter existing order snapshots. Scheduled pricing, where enabled, displays its effective dates and status.
- **ADM-033** Below-cost warnings and floor-price approval rules are shown when configured; the interface cannot bypass backend approval.
- **ADM-034** Product copy/sync to other stores, sets/bundles, and cross-store catalogue operations follow permissions and preserve each store’s independent price and stock.

### 6.5 Inventory, transfers, and counts

- **ADM-040** Stock views present on-hand, reserved, available, and in-transit quantities together, with store, variant, and freshness/context information.
- **ADM-041** Movement history is append-only and identifies movement type, quantity, source/destination where relevant, actor/system origin, time, and linked order/transfer/count.
- **ADM-042** Stock adjustment, receipt, return, damage/loss, reservation, sale, and transfer views display the effect before commit and require authorization.
- **ADM-043** Transfers follow draft → requested → approved → shipped → received → closed, with explicit rejected, cancelled, discrepancy, or lost states where appropriate.
- **ADM-044** Only the Super Admin approves transfers in the initial policy. A transfer can include only matching master-reference items and valid quantities.
- **ADM-045** Ship and receive confirmations explain the stock effect. In-transit quantities are not sellable at either endpoint. Receiving records per-line actual quantity and captures discrepancies for resolution.
- **ADM-046** Stock counts support full or cycle counts, optional blind count, progress and not-counted views, variance review/recount, and authorized posting. Posted counts lock; corrections use new records.
- **ADM-047** Low-stock indicators and stock valuation are shown only when supported by authoritative API data and the correct scope/currency/cost basis.
- **Acceptance:** Concurrent orders cannot sell the last unit twice; a transfer in transit is excluded from both stores’ available stock; posted movements reconcile to the displayed stock balance.

### 6.6 Custom orders and production

- **ADM-050** Staff can review custom-order requests and see submitted description, attachments, measurements, quantity, requested date, customer/contact, messages, and status within their scope.
- **ADM-051** Authorized staff can prepare versioned quotes with line items, total, currency, production time, validity, and terms; customers’ quote versions remain traceable.
- **ADM-052** The admin shows accept/decline/change-request status and blocks payment of expired quotes unless an authorized confirmation creates a valid new quote/payment path.
- **ADM-053** Production jobs are created only after confirmed payment, and show stage, assigned tailor, due date, materials, quality-check outcome, and order/quote links.
- **ADM-054** Measurements and accepted quote terms become read-only after payment confirmation; subsequent changes are recorded as authorized amendments.

### 6.7 Delivery, returns, and refunds

- **ADM-060** Authorized users configure delivery methods, zones, rates, and pickup options per country/store according to role.
- **ADM-061** Shipment records show carrier, tracking, status, timestamps, proof of delivery, and linked order; multiple shipments per order are supported when the API supports them.
- **ADM-062** Return eligibility and policy shown to staff are derived from the order’s country rules and item type, including custom-item rules.
- **ADM-063** Return workflow supports request, review/approval, receipt, inspection, and resolution: refund, exchange, store credit, repair, or rejection where enabled.
- **ADM-064** Refunds require the appropriate permission and approval, show amount/currency/payment method/effect before submission, and are idempotent against retries.
- **ADM-065** The admin distinguishes refund requested, provider pending, succeeded, and failed states; a UI confirmation or redirect is not proof of provider settlement.
- **ADM-066** Returned resaleable stock is recorded through an authorized movement; damaged goods are quarantined or written off, never silently added back to available stock.

### 6.8 Payments, finance, and reporting

- **ADM-070** Finance users can inspect payments, provider references, gateway events, refunds, settlements, disputes, and reconciliation status within assigned scope.
- **ADM-071** Payment state is based on server-verified provider/webhook state; browser return data is informational only.
- **ADM-072** Financial and stock records are not deleted. Corrections are additional traceable records.
- **ADM-073** Reports can be scoped by store, country, and company according to authorization, with dates, currencies, definitions, and timezone made explicit.
- **ADM-074** Initial report set includes sales/orders, stock value, margins, transfers, delivery cost, and CSV exports where data is available and definitions are approved.
- **ADM-075** Settlement reconciliation, expenses/receipts, period closing, and other accounting workflows ship only in their approved phase; the system does not claim to be a full double-entry accounting ledger.
- **ADM-076** CSV exports apply the same scope, field permissions, and filters as the originating report and are logged when they contain sensitive or financial data.

### 6.9 Promotions, customers, marketing, and support

- **ADM-080** Authorized users can create sales events with country/store scope, local-time start/end, discount rules, exclusions, stacking, floor-price rules, and status where this module is enabled.
- **ADM-081** Before scheduling, event previews show resulting prices and configured cost/floor warnings. Starts and ends are controlled by backend scheduling, not an open browser tab.
- **ADM-082** Event results expose sales, units, remaining stock, and margin only when backed by authoritative data.
- **ADM-083** Customer/support records and group-order details are scoped by country/store and expose only fields needed for the staff task.
- **ADM-084** Marketing consent is unticked by default, attributable to source/time, and unsubscribe status takes effect immediately. Admin tools cannot re-subscribe a customer without valid consent.
- **ADM-085** Campaigns, gift cards, store credit, loyalty, and support tooling are gated by the approved phase and country configuration; balances and consent changes are auditable.

### 6.10 Audit and operational feedback

- **ADM-090** An authorized user can view relevant audit history on orders, prices, transfers, refunds, roles, stock, and settings.
- **ADM-091** Audit events include actor or system identity, timestamp, action, target, scope, outcome, and request/correlation ID; sensitive secrets and unnecessary personal data are excluded.
- **ADM-092** Destructive, irreversible, inventory-affecting, or financial actions require a confirmation describing the actual effect. Confirmation cannot replace server authorization.
- **ADM-093** Errors use plain language, explain a safe next step, and include a request ID when available. Loading, empty, success, offline, and failure states are distinct.

## 7. Cross-cutting requirements

### Security and privacy

- Enforce authentication, current account status, role, scope, and operation-specific permissions on the server for every read and mutation.
- Use secure staff sessions and two-factor authentication per the platform security design. Do not rely on client state for identity, role, ownership, approval, or financial values.
- Validate writable fields against an operation-specific allowlist. Reject invalid quantities, monetary values, state transitions, and cross-store targets server-side.
- Use CSRF protections appropriate to the chosen session mechanism, rate-limit authentication and sensitive operations, and avoid exposing secrets in logs or browser bundles.
- Audit sensitive reads/exports where policy requires it; minimize personal information displayed by role and task.
- Meet applicable retention, access, correction, and deletion-request obligations without deleting immutable financial/stock audit records.

### Reliability and data integrity

- The API is the system of record. Admin UI mutations use authenticated versioned API operations and handle retries/idempotency safely.
- Inventory and money changes use atomic/transactional backend workflows; the client communicates pending/confirmed/failed outcomes precisely.
- Lists use server-side pagination, filters, and sorting for operationally large datasets. Avoid loading all records into the browser.
- Include request/correlation IDs and observable errors. Background actions expose processing status and safe retry behavior.

### Usability and accessibility

- Mobile-first, responsive layouts support touch and keyboard use; target WCAG 2.2 AA.
- Interactive touch targets are at least 44 × 44 CSS pixels where practical; visible focus, logical keyboard order, proper labels, linked validation, and screen-reader status announcements are required.
- Status must not be communicated by color alone. Respect reduced motion and text zoom to 200%.
- Tables support server-side filtering/sorting and bulk actions with a review/preview step before commit.
- Keep currencies, units, dates, and time zones explicit. Use local time for scheduling but make the timezone visible.
- Use plain language for errors and irreversible-action confirmations. Avoid unexplained technical status labels.

## 8. Data and interaction rules

1. The store owns stock and orders; each store belongs to exactly one country, and each country has one currency.
2. A paid order’s item, variant, size, price, discount, tax, delivery fee, and currency are an immutable snapshot.
3. Prices, stock, payments, refunds, and audit records are corrected by new records, not deletion or silent overwrite.
4. The admin may display a command only when it is valid for the record’s current state and the user’s permission.
5. Multi-currency group reports must show per-currency totals unless an approved exchange-rate and conversion policy is explicitly applied.
6. An unavailable API is never replaced with hard-coded demo values in a production-facing view.

## 9. Acceptance and release gates

The admin overhaul is acceptable for a release only when all applicable gates pass:

1. **Isolation:** automated tests prove unauthorized users cannot read or mutate records outside their store/country scope, including guessed IDs, filters, exports, and bulk actions.
2. **Role policy:** tests prove each role can perform allowed operations and is denied disallowed operations; hiding a button is not counted as authorization.
3. **Money and stock:** tests cover order snapshots, price changes after checkout, concurrent last-item sales, reservation expiry, transfer ship/receive/discrepancy, refund idempotency, and webhook retries.
4. **No false data:** no production admin view renders hard-coded mock values when the API is missing, loading, or failing.
5. **Auditability:** sensitive and financial mutations create immutable audit entries with useful attribution and correlation.
6. **Accessibility:** keyboard-only and screen-reader checks cover navigation, tables, dialogs, errors, and state changes; contrast and responsive layouts are reviewed.
7. **Operational usability:** usability sessions cover order handling, walk-in sale, transfer receiving, stock counting, and refund/return workflows as those phases ship.
8. **Release integrity:** admin can be deployed independently without changing the storefront release; existing customer routes and checkout remain unaffected.

## 10. Recommended phasing

This sequence follows the source PRD and keeps operational risk controlled. It does not redefine the platform roadmap.

- **Foundation:** standalone admin shell, authentication/session policy, role and scope model, audit trail, organization setup, live-data states, navigation and basic operational dashboard.
- **Core operations:** catalogue/pricing, orders/order detail, payment status, store-scoped inventory views, custom requests/quotes, production, shipping configuration, and essential reports.
- **Store operations:** POS, stock movements, transfer lifecycle and approval, stock counts, suppliers/purchasing, offline POS only after explicit security/sync design and acceptance testing.
- **Scale and finance:** refunds/settlements/reconciliation, return workflows, sales events, expanded reporting/CSV, expenses/accounting records, marketing/customer support, and other PRD phase 3–4 features.

Release ordering across features must respect dependencies: payment verification before payment-driven state; authoritative inventory before POS/transfer release; role/scope enforcement before exposing multi-store data; audit before sensitive financial or stock mutations.

## 11. Success measures

Instrument the admin to measure, with owner-approved targets:

- Order processing time and order/variant accuracy.
- POS transaction completion time, error rate, and duplicate-sale rate.
- Stock count variance and transfer discrepancy rate.
- Payment/refund reconciliation rate and time to resolve failures.
- Time to configure a new country/store without deployment.
- Task completion and error rate for order handling, transfers, counts, and returns.
- Admin authorization denials and cross-scope test coverage.

Targets and reporting definitions are owner decisions; none are invented in this specification.

## 12. Decisions and dependencies requiring confirmation

- Final admin stack and deployment hostname; current architecture requires a separate app but leaves its framework open.
- Staff session model, two-factor provider, session lifetime, device revocation, and shared-tablet/PIN policy.
- Exact permission matrix and delegation rules, especially transfer approval, refunds, pricing below floor, and exports.
- Which of the PRD’s Phase 1–4 modules are included in the first admin release and launch country/store.
- Offline POS scope, local device data protection, conflict resolution, and maximum supported offline duration.
- Country-specific tax, returns, payment, delivery, retention, and consent rules supplied by business/legal advisers.
- Reporting definitions, stock valuation/cost basis, exchange-rate source, and multi-currency aggregation policy.
- Supported barcode scanners, receipt printers, and payment-terminal workflows.
- API readiness, endpoint coverage, and migration strategy for current admin functions and users.

## 13. Out of scope unless separately approved

- Rebuilding the customer storefront or changing its checkout behavior as part of the admin visual overhaul.
- A native mobile app.
- Full double-entry accounting or automatic tax filing.
- Marketplace/social-shop integrations.
- Production offline POS before a separate threat model, sync design, and release gate.
- New payment providers or country/legal policies not approved in the business requirements.
