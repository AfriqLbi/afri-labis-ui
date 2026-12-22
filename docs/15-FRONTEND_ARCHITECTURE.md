# Frontend Architecture

**Status:** Draft 2 (December 2026). Extends 03-ARCHITECTURE.md section 10. Decision: keep the current Vite/React Router storefront; do not migrate it to TanStack Start as part of locale routing. Storefront and admin are independent applications.

## 1. Scope

| App | Stack | URL | Rendering / ownership |
|-----|-------|-----|-----------------------|
| Storefront | Existing React + Vite + React Router + TanStack Query + Tailwind | `labiafrica.com/{lang}-{region}` | Client-rendered SPA; retain current stack |
| Admin and POS | Separate application; stack is an admin-overhaul decision | Separate host, e.g. `admin.labiafrica.com` | Independent app, codebase/build and release lifecycle |

Both apps are hosted on Vercel and use the same versioned backend API. They must not share route trees, runtime assumptions, or UI in ways that couple deployments. Geolocation and locale routing apply to the **storefront only**. Staff scope comes from authentication and server-side authorization, never from their location. The admin dashboard is due for a complete overhaul; that work does not require a storefront rewrite.

The canonical host is `labiafrica.com` (as the current site declares). `www` redirects to it.

## 2. Locales and URLs

| URL prefix | Country code (API) | Currency | `hreflang` / `Intl` tag |
|------------|--------------------|----------|-------------------------|
| `/en-ng` | NG | NGN | `en-NG` |
| `/en-uk` | **GB** | GBP | `en-GB` |
| `/en-us` | US | USD | `en-US` |
| `/en-ca` | CA | CAD | `en-CA` |

- The first part is the language, the second is the country.
- The UK is the one exception: the URL says `uk`, but the ISO code is `GB`. `en-UK` is not a valid `hreflang` value. This mapping lives in one place only.
- The URL is the **single source of truth** for the shop country. Cookies and IP only help choose a URL.
- A new language later (e.g. `fr-ca`) is a new entry, not a new route tree.

The list of live countries comes from the API, so adding a country needs no deployment (BR-01):

```ts
// GET /api/v1/public/countries
type PublicCountry = {
  code: 'NG' | 'GB' | 'US' | 'CA' | (string & {});
  slug: string;          // 'ng', 'uk', 'us', 'ca'
  locales: string[];     // ['en']
  name: string;
  currency: string;
};
// Only countries with status = active are returned.
```

## 3. Country detection

### 3.1 Signals, in order of priority

The current storefront is a Vite SPA, so it cannot read request headers or issue a server redirect in application code before HTML is served. The URL and manual country-picker flow must work without SSR. If IP-based root selection is retained, implement it at the Vercel edge/deployment layer (with the cache rules below) or keep `/` as a country picker; do not add TanStack Start solely to support this feature.

| Priority | Signal | Used for |
|----------|--------|----------|
| 1 | Locale in the URL | Always wins. Never overridden. |
| 2 | `labi_locale` cookie (the visitor's own choice) | Initial choice at `/` (edge redirect if configured, otherwise picker suggestion) |
| 3 | IP country, from Vercel's `x-vercel-ip-country` header | Edge-only initial suggestion/redirect at `/`; not available directly to SPA code |
| 4 | None of these, or an unsupported country | Country picker |

No third-party IP lookup service is needed at the edge: Vercel adds the header to requests there. The Vite SPA cannot read the request header from browser code, and it is not set in local development.

### 3.2 The browser Geolocation API

It is **not** used to pick the store on page load:

- It opens a permission prompt, which many first-time visitors refuse.
- It returns coordinates, not a country, so it also needs reverse geocoding.
- It cannot run on the server, so the page would load first and then jump.

It is used only after a tap, for "Find my nearest store or pickup point" and to help fill a delivery address. It does not set the shop country or fulfilment store. If refused, the visitor types a city or picks from a list.

### 3.3 Rules

1. Only `/` may be redirected by location. If implemented at Vercel, use `302` with `Cache-Control: private, no-store`; otherwise render the picker and make an explicit user choice. Do not simulate a server redirect after the SPA has loaded.
2. A locale URL is **never** redirected. If a trusted country hint is available, show a banner: "Shopping from Canada? Go to the Canada store / Stay here". Do not make private visitor-specific data part of publicly cached HTML.
3. The cookie is written only when the visitor chooses (picker, switcher or banner), never from a guess.
4. An unknown or unsupported country sees the picker. Do not silently assign a currency.

Rule 2 protects shared links, gift buyers and search engines. Google advises against adapting content by IP, and most of its crawling comes from the US.

### 3.4 Flow

```
Open /
 ├─ valid saved choice? ───────── yes → navigate to /{cookie} (or edge 302)
 ├─ trusted country hint available? yes → suggest /{locale}; edge redirect is optional
 └─ otherwise ──────────────────────── show country picker

Open /en-xx/...
 ├─ locale active? ─────────────── no  → show not-found with country picker
 └─ active ──────────────────────────── render that country's storefront
```

Locale selection and validation run in the client router using the countries API. When an edge redirect is configured, it is an optimization for `/` only; explicit locale paths remain stable.

## 4. Which store the customer gets

The frontend selects a **country**, not a physical store.

- Each country storefront is that country's online selling channel.
- `/en-ng` is Nigeria Online, which sells from Kwara and Lagos stock. The API chooses the fulfilling store from stock and delivery address (SYSTEM_DESIGN 2.3).
- The browser never chooses or sends a `storeId` to decide fulfilment.

**Gifting:** the existing docs say gifts abroad go through the destination country's store (ADR-011). A buyer in Ireland sending to Lagos therefore shops on `/en-ng`. The picker should ask "Where should we deliver?" rather than "Where are you?".

## 5. Storefront route structure

Use the existing Vite + React Router application and its current route conventions; this is a conceptual route map, not a TanStack Start file tree. Nest the locale segment in the client router and load country-specific data through existing API/query patterns.

```text
src/
  routes/                      # existing React Router route configuration
    country-picker            # /
    locale-layout             # /:locale; validates active locale and renders shop shell
    locale-home               # /:locale/
    products                  # /:locale/products and /:locale/products/:slug
    cart, checkout, tracking  # locale-scoped customer flows
    account                   # locale-scoped account pages
  features/                   # catalogue, cart, checkout, custom-order, account
  lib/
    locale                    # parsing and country/locale mapping
    api                       # typed client, query options
    money                     # minor units + Intl formatting
  components/                 # storefront UI only
```

The admin app has its own route tree and component system on its own app lifecycle. Do not place admin routes under the storefront router; define its stack and structure as part of the admin overhaul.

## 6. Locale behavior and implementation notes

The following helper is framework-neutral and can be used by the current SPA. The route component and data-loading calls should follow the installed React Router version and existing project patterns; no TanStack Start server middleware or server functions are assumed.

### 6.1 `lib/locale.ts`

```ts
export type Country = { code: string; slug: string; locales: string[] };

export function parseLocale(value: string, countries: Country[]) {
  const match = /^([a-z]{2})-([a-z]{2})$/.exec(value);
  if (!match) return null;
  const [, lang, slug] = match;
  const country = countries.find((c) => c.slug === slug && c.locales.includes(lang));
  return country
    ? { path: value, lang, country, tag: `${lang}-${country.code}` }  // en-uk -> en-GB
    : null;
}

export function pathForIp(code: string | null, countries: Country[]) {
  const c = countries.find((x) => x.code === code);
  return c ? `/${c.locales[0]}-${c.slug}` : null;
}
```

### 6.2 Root choice and country suggestion

The Vite SPA cannot read `x-vercel-ip-country` directly from the browser. If Vercel edge routing is configured to redirect `/`, it must use active country data, honor a valid preference cookie before the IP hint, and return `302` plus `Cache-Control: private, no-store`. Otherwise `/` remains a country picker. Do not add a server-function endpoint solely to recover the IP hint; if a banner needs that signal, expose it through a narrowly scoped, cache-safe API/deployment mechanism. The banner is optional; locale routes and manual switching must work without IP detection.

## 7. State and data

| State | Where it lives |
|-------|----------------|
| Shop country and language | URL |
| Saved choice | `labi_locale` cookie (1 year, `SameSite=Lax`, `Secure`) |
| Server data | TanStack Query, **country code in every key** |
| Cart | Server, one cart per country, ID in a cookie per country |
| Filters and sort | URL search parameters |
| Form drafts | Component state |

- Query keys look like `['products', 'GB', filters]`. This stops one country's prices showing in another.
- Public API calls use the versioned country-aware API contract. The API validates the selected active country; it must not trust a client-supplied `storeId` or an unvalidated country header for authorization or fulfilment.
- Switching country keeps the old cart. The new store starts its own, because prices and stock differ.
- On a switch from a product page, look for the same item (master reference). If it is not there, go to the new country's home page with a notice.
- Money is formatted from minor units with `Intl.NumberFormat(locale.tag, { style: 'currency', currency })`. The frontend never converts currencies.

## 8. SEO and caching

- Every localized page has a self-referencing canonical and `hreflang` links, **only** for countries that actually sell that page. `x-default` points to the picker or its equivalent.
- `<html lang>` uses the tag (`en-GB`).
- One sitemap per locale.
- Because the country is in the path, catalogue pages can be cached at the CDN per URL with a short TTL. `/`, cart, checkout and account are never publicly cached.
- Old URLs from the current site get a fixed `301` to their `/en-ng/...` equivalent, not a location-based one. List the old URLs before launch.

## 9. Failure cases

| Case | Behaviour |
|------|-----------|
| No IP header | Picker |
| VPN or wrong IP | Visitor switches; choice is saved |
| Countries API down | Use the last cached list; if none, show a retry page |
| Cookie points to a paused country | Ignore it and continue to the IP check |
| Signed-in customer from another country | Keep the URL's store; show the banner (account rules to be decided) |
| Cookies blocked | Site works; choice is not remembered |

## 10. Testing

- Unit: `parseLocale`, including `en-uk` to `en-GB`, unknown and paused countries.
- SPA end-to-end: direct-load and refresh locale routes; verify client-router fallback, picker behavior, country switching, and no cross-country query/cart leakage.
- If an edge redirect is configured, test it separately at the deployment layer with cookie/IP cases and verify `/` is not cached. Do not assume a local Vite server provides Vercel request headers.
- Check: explicit locale URLs never redirect; saved choice beats IP; prices and carts remain country-isolated; API validates country context server-side.

## 11. Changes needed in other documents

- DATABASE_SCHEMA: add `slug` and `locales[]` to `countries` (it has a single `language` field).
- API_SPEC: add `slug` and `locales` to `GET /public/countries`; define one cart per country.
- ROADMAP: locale routing belongs in Phase 2. In Phase 1, only `en-ng` is live, so `/` can go straight there for everyone.

## 12. Open decisions

1. **Ireland, the EU and other countries:** picker only (current proposal), or an international store with its own currency and shipping?
2. Keep `/en-uk` (as requested) or use `/en-gb`, which matches the ISO code? Decide before launch, as changing later means redirects.
3. Must a signed-in customer's account be tied to one country?
4. Does the preference cookie need to appear in each country's cookie notice? Confirm with advisers.
