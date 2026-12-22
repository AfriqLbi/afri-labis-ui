# Architecture

## 1. Context and goals

Run several stores in several countries from one platform, with strict separation of store records, reliable stock and payments, and a small team operating it. The architecture favours **simplicity, correctness of money and stock, and easy addition of countries and stores**.

## 2. Architectural style

A **modular monolith**: one NestJS application split into modules with clear boundaries, one MongoDB database, background workers using the same codebase. Microservices are not used, because the team is small and the domain is tightly connected (orders, stock and payments change together).

Modules can later be split out if a real need appears (for example notifications or reporting).

## 3. System context

```
 Customers (web, mobile browser)        Staff (admin web, shop tablets)
          |                                       |
          v                                       v
 +-------------------------+          +-------------------------+
 | Storefront              |          | Admin app + POS         |
 | React + Vite + Router   |          | Independent overhaul    |
 | Vercel                  |          | Vercel                  |
 +------------+------------+          +------------+------------+
           \                                       /
            \          HTTPS / JSON               /
             v                                   v
                +-------------------------------+
                |  API (NestJS modular monolith)|  Render
                |  REST /api/v1                 |
                +---+-----------+-----------+---+
                    |           |           |
             +------v--+   +----v-----+  +--v-----------+
             | MongoDB |   |  Redis   |  | Workers      |
             | (Atlas, |   | (BullMQ) |  | (same code,  |
             | replica |   +----------+  |  separate    |
             |  set)   |                 |  process)    |
             +---------+                 +------+-------+
                                                |
   External services: Paystack, Flutterwave, Stripe, Resend,
   Cloudinary, courier APIs, exchange rate source, error tracking
```

## 4. Containers

| Container | Technology | Responsibility |
|-----------|-----------|----------------|
| Storefront | Existing React + Vite + React Router + TanStack Query + Tailwind | Independent public shop per country, checkout, account, tracking; SPA rendering in the current implementation |
| Admin app | Separate React application; stack to be selected as part of its overhaul | Independent back office for staff, shop operations, and POS view |
| API | NestJS (TypeScript) | Business logic, auth, scope enforcement, webhooks |
| Workers | NestJS standalone app | Queues: emails, reservation expiry, reconciliation, events, reports |
| Database | MongoDB Atlas (replica set) | System of record |
| Queue store | Redis | BullMQ queues and delayed jobs |
| Media | Cloudinary | Images and uploads |
| Email | Resend | Transactional and marketing email |
| Payments | Paystack, Flutterwave, Stripe | Card and transfer payments, refunds |

## 5. Backend module map

```
CoreModule           config, logging, errors, audit, scope guard, idempotency
OrganisationModule   companies, countries, stores, settings
AuthModule           users, roles, 2FA, sessions, scope claims
CatalogueModule      master references, store products, variants, media
PricingModule        stock item prices, price lists, history, resolution
InventoryModule      stock levels, movements, reservations, valuation
TransfersModule      transfer lifecycle, approvals
StockCountModule     counts, variance, posting
ProcurementModule    suppliers, purchase orders, receiving
CheckoutModule       cart, quote totals, order creation
OrdersModule         orders, statuses, routing to fulfilling store
CustomOrdersModule   requests, quotes, threads, production jobs
PaymentsModule       provider interface, payments, webhooks, refunds
DeliveryModule       zones, rates, shipments, tracking
PromotionsModule     sales events, coupons, gift cards, store credit
ReturnsModule        returns, exchanges, alterations
NotificationsModule  templates, queue, Resend, logs, consent, campaigns
SupportModule        tickets, messages
AccountingModule     expenses, journal records, exports
ReportsModule        read models and reports
```

Rules: a module owns its collections and exposes services. Other modules call services, never read another module's collections directly. Cross-module reactions use **domain events** (in-process, with durable BullMQ jobs for anything that must not be lost).

## 6. Multi-store and tenancy model

- **One database, shared collections, scope fields.** Every store-owned record has `storeId` and `countryId`.
- A **ScopeGuard** reads allowed `companyId`, `countryIds` and `storeIds` from the authenticated user and puts them in the request context.
- A **scoped repository base class** adds the scope filter to every query. Developers do not hand-write scope filters.
- Tests assert that each role cannot read or change records outside its scope.
- Reasons for a shared database over one database per store: simple group reporting, simple transfers, one set of migrations, easy to add stores.

## 7. Data and consistency

- MongoDB runs as a **replica set** so multi-document transactions are available.
- Stock changes use **atomic conditional updates** where possible (a single `updateOne` with a filter that checks availability), and transactions where several documents change together (transfer ship and receive, order paid and stock committed).
- The stock ledger is **append-only**. `stockLevels` is a fast-read summary kept in sync in the same transaction.
- All money is in **minor units** as integers with a currency code.
- **Idempotency keys** protect payment webhooks, notification sends and any retried command.

## 8. Asynchronous work

BullMQ queues:

| Queue | Jobs |
|-------|------|
| `notifications` | Send email, send WhatsApp (later), retries |
| `payments` | Verify pending payments, process webhook events, settlements |
| `inventory` | Expire reservations, low-stock alerts, nightly reconciliation |
| `promotions` | Start and end sales events, scheduled prices |
| `campaigns` | Batch newsletter sends |
| `reports` | Build daily summaries, exports |
| `fx` | Refresh exchange rates |

Delayed jobs carry the scheduled start and end of events and price changes. Jobs are idempotent.

## 9. Integrations

| Integration | Pattern |
|-------------|---------|
| Paystack, Flutterwave, Stripe | `PaymentProvider` interface (start, verify, refund, parse webhook). Provider chosen per country. |
| Resend | Single `EmailProvider` wrapper, webhooks update message log. |
| Cloudinary | Signed uploads from clients, transformations for delivery. |
| Couriers | `CarrierProvider` interface, manual tracking entry first. |
| Exchange rates | Daily job saves rates, never fetched live at checkout. |

## 10. Frontend architecture

- **Independent applications:** the customer storefront and staff admin are separate apps with separate routes, UI, build/deploy pipelines, and release cadence. They communicate through the versioned API; neither app imports the other's UI or routing code.
- **Storefront:** retain the current React + Vite + React Router SPA. Locale-prefixed routes, country-aware API/query state, and crawlable metadata are implemented within that stack. TanStack Start/SSR migration is explicitly out of scope unless separately approved.
- **Admin app:** a distinct application and hostname (for example, `admin.labiafrica.com`). Its navigation, workflows, visual system, and frontend stack are subject to a complete overhaul and are not constrained by storefront implementation choices.
- **POS view:** belongs to the admin application, with tablet workflows, barcode scanning, PIN login, and an offline queue (phase 3).
- Shared packages are limited to stable, framework-neutral contracts and utilities (for example, API types, validation schemas, and money helpers). Sharing UI is optional and must not couple deployments or redesign work.

## 11. Deployment topology

- Vercel: storefront and admin.
- Render: API web service and a separate worker service, both on a plan that does not sleep.
- MongoDB Atlas: production cluster with backups; separate staging cluster.
- Redis: managed instance for BullMQ.
- Environments: local, staging, production, each with its own keys and gateways in test mode where relevant.

## 12. Cross-cutting concerns

| Concern | Approach |
|---------|----------|
| AuthN | JWT access and refresh tokens, 2FA for staff, guests use signed access tokens per order |
| AuthZ | Role plus scope checks in guards, not in controllers |
| Audit | Append-only audit collection for price, stock, role, refund and settings changes |
| Logging | Structured JSON logs with a request ID and order ID where present |
| Config | Per-country and per-store settings in the database, secrets in environment or a secrets manager |
| Feature flags | Per country: guest checkout, gateways, sales events, new modules |
| Errors | Standard error format, never leak internals |
| i18n | Message catalogues per language, currency and date formatting per country |

## 13. Quality attributes and how they are met

| Attribute | How |
|-----------|-----|
| Correctness | Ledger, transactions, idempotency, automated tests on money and stock |
| Security | Scope guard, 2FA, signed webhooks, hosted checkout, audit log |
| Scalability | Stateless API, queues for heavy work, caching, indexes on `storeId` |
| Operability | Monitoring, runbooks, feature flags, separate worker process |
| Extensibility | Provider interfaces, settings per country, module boundaries |
| Cost | Few moving parts, managed services, no microservice overhead |

## 14. Trade-offs

| Decision | Gain | Cost |
|----------|------|------|
| Modular monolith | Simple to build and run | One deployable; discipline needed to keep modules separate |
| Shared database with scope fields | Easy reporting and transfers | A scope bug could expose data. Mitigated by base repository and tests |
| Append-only ledger plus summary | Auditable, safe corrections | More writes and a summary that must stay in sync |
| Stock reserved at checkout | No overselling | Reservations must expire correctly |
| Provider interface | Add gateways per country quickly | Lowest-common-denominator features |
| Redis queue | Reliable retries and schedules | Extra service to run |

## 15. What to revisit as the system grows

- Splitting notifications, reporting or search into separate services.
- A read replica or separate analytics store for heavy reports.
- Search engine for catalogue search and filters.
- Event streaming if many external consumers appear.
- Sharding or archiving old movements and logs.
