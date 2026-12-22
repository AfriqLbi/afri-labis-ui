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
