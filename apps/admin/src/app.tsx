import { useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AdminAuthProvider, useAdminAuth } from "./auth/auth-provider";
import { AdminLayout } from "./components/admin-layout";
import { LoginPage } from "./pages/login-page";
import { OverviewPage } from "./pages/overview-page";
import { OrdersPage } from "./pages/orders-page";
import { CatalogPage } from "./pages/catalog-page";
import { CustomWorkPage } from "./pages/custom-work-page";
import { DeliveryPage } from "./pages/delivery-page";

function SessionGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAdminAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="screen-state" role="status">
        <span className="spinner" aria-hidden="true" />
        <span>Checking staff session</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirect = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirect)}`}
        replace
      />
    );
  }

  return children;
}

function AdminRoutes() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <SessionGate>
            <AdminLayout
              mobileNavOpen={mobileNavOpen}
              onMobileNavToggle={() => setMobileNavOpen((open) => !open)}
              onNavigate={() => setMobileNavOpen(false)}
            />
          </SessionGate>
        }
      >
        <Route index element={<Navigate to="/overview" replace />} />
        <Route path="overview" element={<OverviewPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="custom-work" element={<CustomWorkPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="delivery" element={<DeliveryPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}

export function AdminApp() {
  return (
    <BrowserRouter>
      <AdminAuthProvider>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <AdminRoutes />
      </AdminAuthProvider>
    </BrowserRouter>
  );
}
