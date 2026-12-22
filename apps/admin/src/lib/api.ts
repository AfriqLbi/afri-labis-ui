const apiOrigin = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "");
const API_BASE = apiOrigin ? `${apiOrigin}/v1` : null;

type ApiEnvelope = {
  success?: boolean;
  data?: unknown;
  message?: string;
  requestId?: string;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export type AdminMetrics = {
  totalRevenue: number | null;
  totalOrders: number | null;
  pendingOrders: number | null;
  lowStockCount: number | null;
};

export type RevenueMonth = {
  month: string;
  year: number;
  revenue: number;
  orders: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let onSessionExpired: (() => void) | null = null;

export function subscribeToSessionExpiry(callback: () => void) {
  onSessionExpired = callback;
  return () => {
    if (onSessionExpired === callback) onSessionExpired = null;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function decodeResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiError(
        response.statusText || "The request could not be completed.",
        response.status,
        response.headers.get("x-request-id") ?? undefined,
      );
    }
    throw new ApiError("The server returned an unreadable response.", response.status);
  }

  const envelope = isRecord(payload) ? (payload as ApiEnvelope) : null;
  if (!response.ok || envelope?.success === false) {
    throw new ApiError(
      typeof envelope?.message === "string"
        ? envelope.message
        : "The request could not be completed.",
      response.status,
      typeof envelope?.requestId === "string"
        ? envelope.requestId
        : (response.headers.get("x-request-id") ?? undefined),
    );
  }

  return (envelope?.data ?? payload) as T;
}

async function send<T>(
  path: string,
  init: RequestInit = {},
  requiresSession = false,
): Promise<T> {
  if (!API_BASE) {
    throw new ApiError(
      "The admin API is not configured for this environment.",
      0,
    );
  }

  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const requestInit: RequestInit = {
    ...init,
    credentials: "include",
    headers,
  };
  const response = await fetch(`${API_BASE}${path}`, requestInit);

  if (response.status === 401 && requiresSession) {
    let refreshed = false;
    try {
      const refreshResponse = await fetch(`${API_BASE}/admin/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      refreshed = refreshResponse.ok;
    } catch {
      refreshed = false;
    }

    if (refreshed) {
      const retryResponse = await fetch(`${API_BASE}${path}`, requestInit);
      if (retryResponse.status === 401) onSessionExpired?.();
      return decodeResponse<T>(retryResponse);
    }

    onSessionExpired?.();
  }

  return decodeResponse<T>(response);
}

export const adminAuth = {
  login(credentials: { email: string; password: string }) {
    return send<{ user: AdminUser }>(
      "/admin/auth/login",
      { method: "POST", body: JSON.stringify(credentials) },
      false,
    );
  },
  me(signal?: AbortSignal) {
    return send<AdminUser>("/admin/auth/me", { signal }, true);
  },
  logout() {
    return send<void>("/admin/auth/logout", { method: "POST" }, true);
  },
};

export const adminAnalytics = {
  async metrics(signal?: AbortSignal): Promise<AdminMetrics> {
    const raw = await send<{
      revenueBase?: unknown;
      orderCount?: unknown;
      pendingCount?: unknown;
      lowStockCount?: unknown;
    }>("/admin/analytics/metrics", { signal }, true);

    return {
      totalRevenue: finiteNumber(raw.revenueBase),
      totalOrders: finiteNumber(raw.orderCount),
      pendingOrders: finiteNumber(raw.pendingCount),
      lowStockCount: finiteNumber(raw.lowStockCount),
    };
  },
  revenueSeries(months = 6, signal?: AbortSignal) {
    return send<RevenueMonth[]>(
      `/admin/analytics/revenue-series?months=${months}`,
      { signal },
      true,
    );
  },
};

export type AdminPage<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export type AdminOrder = {
  _id: string;
  orderNumber: string;
  customerName: string | null;
  customerEmail: string | null;
  status: string;
  total: number;
  currency: string;
  createdAt: string;
  items: { title: string; qty: number; size?: string | null; unitPrice: number }[];
  shippingAddress?: { city?: string; state?: string; country?: string };
};

export type AdminCustomOrder = {
  _id: string;
  referenceNumber: string;
  customerName: string;
  customerEmail: string;
  garmentCategory: string;
  description: string;
  status: string;
  quotedPrice: number | null;
  estimatedReadyDate: string | null;
  createdAt: string;
};

export type AdminProduct = {
  _id: string;
  title: string;
  sku: string;
  categoryName: string;
  price: number;
  stock: number;
  reserved: number;
  status: string;
};

export type AdminCategory = { _id: string; name: string; slug: string };

function queryString(values: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const result = query.toString();
  return result ? `?${result}` : "";
}

export const adminOrders = {
  list(params: { status?: string; page?: number; limit?: number } = {}, signal?: AbortSignal) {
    return send<AdminPage<AdminOrder>>(
      `/admin/orders${queryString(params)}`,
      { signal },
      true,
    );
  },
  fulfil(id: string) {
    return send<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}/fulfil`, { method: "PATCH" }, true);
  },
  cancel(id: string) {
    return send<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}/cancel`, { method: "PATCH" }, true);
  },
};

export const adminCustomOrders = {
  list(params: { status?: string; page?: number; limit?: number } = {}, signal?: AbortSignal) {
    return send<AdminPage<AdminCustomOrder>>(
      `/admin/custom-orders${queryString(params)}`,
      { signal },
      true,
    );
  },
  setQuote(id: string, values: { quotedPrice: number; estimatedReadyDate: string; adminQuoteNote?: string }) {
    return send<AdminCustomOrder>(
      `/admin/custom-orders/${encodeURIComponent(id)}/quote`,
      { method: "PATCH", body: JSON.stringify(values) },
      true,
    );
  },
  moveToProduction(id: string) {
    return send<AdminCustomOrder>(`/admin/custom-orders/${encodeURIComponent(id)}/production`, { method: "PATCH" }, true);
  },
};

function normalizeAdminProduct(value: unknown): AdminProduct {
  const raw = isRecord(value) ? value : {};
  const category = isRecord(raw.category) ? raw.category : {};
  return {
    _id: typeof raw._id === "string" ? raw._id : typeof raw.id === "string" ? raw.id : "",
    title: typeof raw.title === "string" ? raw.title : "Untitled product",
    sku: typeof raw.sku === "string" ? raw.sku : "",
    categoryName: typeof raw.categoryName === "string" ? raw.categoryName : typeof category.name === "string" ? category.name : "",
    price: finiteNumber(raw.priceBase) ?? finiteNumber(raw.price) ?? 0,
    stock: finiteNumber(raw.stock) ?? 0,
    reserved: finiteNumber(raw.reserved) ?? 0,
    status: typeof raw.status === "string" ? raw.status : "unknown",
  };
}

export const adminCatalog = {
  async listProducts(params: { q?: string; status?: string; page?: number; limit?: number } = {}, signal?: AbortSignal) {
    const result = await send<AdminPage<unknown>>(
      `/admin/catalog/products${queryString(params)}`,
      { signal },
      true,
    );
    return { ...result, items: result.items.map(normalizeAdminProduct) };
  },
  listCategories(signal?: AbortSignal) {
    return send<AdminCategory[]>("/admin/catalog/categories", { signal }, true);
  },
  async lowStock(signal?: AbortSignal) {
    const rows = await send<unknown[]>("/admin/inventory/low-stock", { signal }, true);
    return rows.map(normalizeAdminProduct);
  },
  setStock(values: { productId: string; stock: number }) {
    return send<void>("/admin/inventory/stock", { method: "PATCH", body: JSON.stringify(values) }, true);
  },
};

export type AdminShippingZone = {
  _id: string;
  name: string;
  mode: "fixed" | "quote";
  countries: string[];
  states: string[];
  isActive: boolean;
  pickupAvailable: boolean;
};
export type AdminShippingSettings = {
  quoteSlaHours: number;
  quoteValidDays: number;
  adminAlertEmails: string;
  quoteAmountCapNgn: number;
};
export type AdminShippingQuoteOrder = AdminOrder & {
  shippingAddress?: { city?: string; state?: string; country?: string };
};

export const adminShipping = {
  listZones(signal?: AbortSignal) {
    return send<AdminShippingZone[]>("/admin/shipping/zones", { signal }, true);
  },
  listQuotes(signal?: AbortSignal) {
    return send<AdminShippingQuoteOrder[]>("/admin/shipping/quotes", { signal }, true);
  },
  getSettings(signal?: AbortSignal) {
    return send<AdminShippingSettings>("/admin/shipping/settings", { signal }, true);
  },
};
