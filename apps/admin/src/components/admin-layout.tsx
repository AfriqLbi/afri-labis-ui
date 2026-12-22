import { useState } from "react";
import { BarChart3, ClipboardList, LayoutDashboard, LogOut, Menu, Package, Scissors, ShoppingBag, Truck, X } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAdminAuth } from "../auth/auth-provider";

type AdminLayoutProps = {
  mobileNavOpen: boolean;
  onMobileNavToggle: () => void;
  onNavigate: () => void;
};

function NavItem({ to, label, onNavigate, children }: { to: string; label: string; onNavigate: () => void; children: React.ReactNode }) {
  return <NavLink to={to} onClick={onNavigate} className={({ isActive }) => `nav-link${isActive ? " nav-link-active" : ""}`}>
    {children}<span>{label}</span>
  </NavLink>;
}

export function AdminLayout({
  mobileNavOpen,
  onMobileNavToggle,
  onNavigate,
}: AdminLayoutProps) {
  const { user, logout } = useAdminAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setLogoutError(null);
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      setLogoutError("Sign out could not be confirmed. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="admin-shell">
      {mobileNavOpen && (
        <button
          className="nav-scrim"
          type="button"
          aria-label="Close navigation"
          onClick={onNavigate}
        />
      )}
      <aside
        className={`sidebar${mobileNavOpen ? " sidebar-open" : ""}`}
        aria-label="Admin navigation"
      >
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">L</span>
          <div>
            <p className="brand-name">LÁBí</p>
            <p className="brand-caption">Staff workspace</p>
          </div>
          <button
            className="icon-button sidebar-close"
            type="button"
            aria-label="Close navigation"
            onClick={onNavigate}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <div className="nav-section-label">Workspace</div>
        <nav className="primary-nav" aria-label="Admin sections">
          <NavItem to="/overview" label="Overview" onNavigate={onNavigate}><LayoutDashboard size={18} aria-hidden="true" /></NavItem>
          <NavItem to="/orders" label="Orders" onNavigate={onNavigate}><ShoppingBag size={18} aria-hidden="true" /></NavItem>
          <NavItem to="/custom-work" label="Custom work" onNavigate={onNavigate}><Scissors size={18} aria-hidden="true" /></NavItem>
          <NavItem to="/catalog" label="Catalogue & stock" onNavigate={onNavigate}><Package size={18} aria-hidden="true" /></NavItem>
          <NavItem to="/delivery" label="Delivery" onNavigate={onNavigate}><Truck size={18} aria-hidden="true" /></NavItem>
        </nav>
        <div className="nav-section-label nav-section-secondary">Not enabled by current API</div>
        <div className="unavailable-nav" aria-label="Unavailable modules">
          <span><ClipboardList size={17} aria-hidden="true" />Country, store & roles</span>
          <span><ClipboardList size={17} aria-hidden="true" />Transfers, counts & POS</span>
          <span><BarChart3 size={17} aria-hidden="true" />Payments & refunds</span>
          <span><Package size={17} aria-hidden="true" />Promotions & support</span>
        </div>
        <p className="scope-note">Nigeria launch · NGN reporting</p>

        <div className="sidebar-footer">
          <span className="connection-indicator" aria-hidden="true" />
          <span>Connected to existing API</span>
        </div>
      </aside>

      <div className="work-area">
        <header className="topbar">
          <button
            className="icon-button menu-toggle"
            type="button"
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileNavOpen}
            onClick={onMobileNavToggle}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <div className="topbar-context">
            <span className="eyebrow">LÁBí / ADMIN</span>
            <span className="context-title">Operations</span>
          </div>
          <div className="account-area">
            <div className="account-copy">
              <span className="account-name">{user?.name ?? "Staff"}</span>
              <span className="account-role">{user?.role ?? "Staff account"}</span>
            </div>
            <button
              className="logout-button"
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>{isLoggingOut ? "Signing out" : "Sign out"}</span>
            </button>
          </div>
        </header>

        {logoutError && (
          <div className="global-feedback" role="alert">
            {logoutError}
          </div>
        )}
        <main id="main-content" className="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
