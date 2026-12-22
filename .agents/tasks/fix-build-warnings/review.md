# Build-Warning Fix — Code Review

Commit reviewed: `13d81f6` ("fix: reduce main chunk, fix INEFFECTIVE_DYNAMIC_IMPORT, add vendor splitting")  
Files changed: `src/App.tsx`, `src/pages/account/page.tsx`, `vite.config.ts`

---

## Evidence

### Task 1 — Reduce main JS chunk

All route pages except `Index` are converted to `React.lazy` dynamic imports in `App.tsx`.  
Every lazy-loaded module was confirmed to export a default: the three files whose names contain brackets (`shop/[id]/page.tsx`, `orders/[id]/page.tsx`, `admin/orders/[id]/page.tsx`) use `export default function` mid-file — `Select-String` with a `^` anchor missed them; reading with `Get-Content -LiteralPath` confirmed the exports.

`Suspense` wraps only `<Routes>`. `DefaultProviders`, `ScrollToTop`, `BrowserRouter`, and `RequireAuth`/`RequireAdmin` guards are all outside the Suspense boundary — consistent with the requirement that header, navigation, and providers not flicker on navigation.

The `PageFallback` component renders a blank centred `<div>` — no new visual elements, only a loading placeholder.

Build evidence in commit message: main chunk 343.71 kB (was 1,407 kB), well below the 1,000 kB threshold.

Vendor groups added via `build.rolldownOptions.output.codeSplitting.groups`: recharts/d3, motion, lucide-react, @radix-ui. This is the approved mechanism for splitting; no `chunkSizeWarningLimit` change was made (the existing value of 1000 is unchanged from `fb2041f`).

**Result: requirement met.**

### Task 2 — Fix INEFFECTIVE_DYNAMIC_IMPORT

`src/pages/account/page.tsx` previously had two inline dynamic imports of `@/lib/api.ts`:

- Line 370 (old): `const { auth: authApi } = await import("@/lib/api.ts");`
- Line 707 (old): `const { customOrders: coApi } = await import("@/lib/api.ts");`

Both are removed. The file already had a static import of `auth as authApi`; `customOrders as customOrdersApi` was added to that same destructure. Usage at lines 373 and 709 is correct — `authApi` and `customOrdersApi` are in scope from the static import, not re-declared locally.

**Result: requirement met.**

### Task 3 — npm install-scripts

`npm install-scripts ls` returned "Unknown command" on the installed npm version. No workaround was attempted. Result reported in commit message.

**Result: requirement met (correctly reported as unsupported).**

### Task 4 — glob@11.1.0

Identified parent chain: `vite-plugin-pwa@2.0.0` → `workbox-build@7.4.1` → `glob@11.1.0`. Checked whether a non-major update of `vite-plugin-pwa` removes the dependency; 2.0.0 is the only 2.x release. Left unchanged and reported.

**Result: requirement met.**

### Task 5 — cache-dir warning

No `.npmrc` file exists in the repo root or user home directory. The warning originates from an npm environment variable set in the Vercel project dashboard (`NPM_CONFIG_CACHE-DIR` / `npm_config_cache-dir`), which is outside the repo. Correctly reported; no file change is possible from within the repo.

**Result: requirement met.**

### Verification evidence

Commit message records:
- `npm run build` completed with no TypeScript errors
- Main chunk: 343.71 kB (below 1,000 kB)
- INEFFECTIVE_DYNAMIC_IMPORT warning: gone
- Chunk size warning: gone
- No new warnings introduced

---

## Verdict

**APPROVED** — all five tasks are correctly addressed, no constraints are violated, no behavior or UI changes beyond the approved loading fallback, and the recorded build evidence satisfies all verification requirements.
