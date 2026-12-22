import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useEffect, lazy, Suspense } from "react";
import { DefaultProviders } from "./components/providers/default.tsx";
import { pageView } from "./lib/analytics.ts";

/** Scrolls to the top of the page on every route change and sends a GA4 page_view. */
function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    // Send a GA4 page_view for every route change (SPA navigation).
    // GA4 needs the full path including the query string for accurate reporting.
    pageView(pathname + search);
  }, [pathname, search]);
  return null;
}
import {
  RequireAuth,
  RequireAdmin,
} from "./components/providers/require-auth.tsx";

// ── Landing page — static import (above the fold, loaded eagerly) ──────────────
import Index from "./pages/Index.tsx";

// ── Storefront pages — lazy loaded ────────────────────────────────────────────
const ShopPage = lazy(() => import("./pages/shop/page.tsx"));
const ProductDetailPage = lazy(() => import("./pages/shop/[id]/page.tsx"));
const CheckoutPage = lazy(() => import("./pages/checkout/page.tsx"));
const CheckoutConfirmPage = lazy(
  () => import("./pages/checkout/confirm/page.tsx"),
);
const CustomOrderPage = lazy(() => import("./pages/custom-order/page.tsx"));
const MeasurementsPage = lazy(() => import("./pages/measurements/page.tsx"));
const OrderTrackingPage = lazy(() => import("./pages/orders/[id]/page.tsx"));
const AccountPage = lazy(() => import("./pages/account/page.tsx"));
const LookbookPage = lazy(() => import("./pages/lookbook/page.tsx"));
const AboutPage = lazy(() => import("./pages/about/page.tsx"));
const PrivacyPolicyPage = lazy(() => import("./pages/legal/privacy/page.tsx"));
const TermsOfServicePage = lazy(() => import("./pages/legal/terms/page.tsx"));
const CookiePolicyPage = lazy(() => import("./pages/legal/cookies/page.tsx"));

// ── Customer auth pages — lazy loaded ─────────────────────────────────────────
const SignInPage = lazy(() => import("./pages/auth/signin/page.tsx"));
const RegisterPage = lazy(() => import("./pages/auth/register/page.tsx"));
const AuthCallback = lazy(() => import("./pages/auth/Callback.tsx"));

// ── Admin auth page — lazy loaded ─────────────────────────────────────────────
const AdminLoginPage = lazy(() => import("./pages/admin/login/page.tsx"));

// ── Admin pages — lazy loaded ──────────────────────────────────────────────────
const AdminLayout = lazy(() => import("./pages/admin/layout.tsx"));
const AdminOverviewPage = lazy(() => import("./pages/admin/page.tsx"));
const AdminOrdersPage = lazy(() => import("./pages/admin/orders/page.tsx"));
const AdminOrderDetailPage = lazy(
  () => import("./pages/admin/orders/[id]/page.tsx"),
);
const AdminCustomOrdersPage = lazy(
  () => import("./pages/admin/custom-orders/page.tsx"),
);
const AdminProductsPage = lazy(() => import("./pages/admin/products/page.tsx"));
const AdminAnalyticsPage = lazy(
  () => import("./pages/admin/analytics/page.tsx"),
);
const AdminProductionPage = lazy(
  () => import("./pages/admin/production/page.tsx"),
);
const AdminCurrencyPage = lazy(() => import("./pages/admin/currency/page.tsx"));
const AdminCategoriesPage = lazy(
  () => import("./pages/admin/categories/page.tsx"),
);
const AdminLookbookPage = lazy(() => import("./pages/admin/lookbook/page.tsx"));
const AdminShippingPage = lazy(() => import("./pages/admin/shipping/page.tsx"));

import NotFound from "./pages/NotFound.tsx";

/** Minimal inline fallback shown while a lazy page chunk loads. */
function PageFallback() {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <DefaultProviders>
        <ScrollToTop />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            {/* ── Public storefront ── */}
            <Route path="/" element={<Index />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/shop/:id" element={<ProductDetailPage />} />
            <Route path="/custom-order" element={<CustomOrderPage />} />
            <Route path="/lookbook" element={<LookbookPage />} />
            <Route path="/about" element={<AboutPage />} />

            {/* ── Legal ── */}
            <Route path="/legal/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/legal/terms" element={<TermsOfServicePage />} />
            <Route path="/legal/cookies" element={<CookiePolicyPage />} />

            {/* ── Customer auth ── */}
            <Route path="/auth/signin" element={<SignInPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/auth/callback" element={<AuthCallback />} />

            {/* ── Protected customer routes ── */}
            <Route element={<RequireAuth />}>
              <Route path="/measurements" element={<MeasurementsPage />} />
              <Route path="/account" element={<AccountPage />} />
            </Route>

            {/* ── Order tracking — accessible to logged-in owners AND guests
                  with a signed token (quote-order pay links) ── */}
            <Route path="/orders/:id" element={<OrderTrackingPage />} />

            {/* ── Checkout — guests and signed-in users both allowed ── */}
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/checkout/confirm" element={<CheckoutConfirmPage />} />

            {/* ── Admin auth (public — no guard) ── */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* ── Protected admin routes (uses separate AdminAuthContext) ── */}
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="orders/:id" element={<AdminOrderDetailPage />} />
                <Route
                  path="custom-orders"
                  element={<AdminCustomOrdersPage />}
                />
                <Route path="products" element={<AdminProductsPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="lookbook" element={<AdminLookbookPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="production" element={<AdminProductionPage />} />
                <Route path="currency" element={<AdminCurrencyPage />} />
                <Route path="shipping" element={<AdminShippingPage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </DefaultProviders>
    </BrowserRouter>
  );
}
