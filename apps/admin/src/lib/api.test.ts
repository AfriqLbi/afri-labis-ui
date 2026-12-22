import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("admin API client", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VITE_API_URL", "https://api.example.test");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses credentialed cookie auth for staff sign-in", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        data: {
          user: {
            id: "staff-1",
            name: "Staff Member",
            email: "staff@example.test",
            role: "super_admin",
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { adminAuth } = await import("./api");

    const result = await adminAuth.login({
      email: "staff@example.test",
      password: "not-a-real-password",
    });

    expect(result.user.role).toBe("super_admin");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.test/v1/admin/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes a protected request once after an expired access session", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: "Expired" }, 401))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            revenueBase: 250000,
            orderCount: 12,
            pendingCount: 3,
            lowStockCount: 2,
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { adminAnalytics } = await import("./api");

    await expect(adminAnalytics.metrics()).resolves.toEqual({
      totalRevenue: 250000,
      totalOrders: 12,
      pendingOrders: 3,
      lowStockCount: 2,
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.example.test/v1/admin/auth/refresh",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not attempt session refresh when sign-in is rejected", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ success: false, message: "Invalid credentials" }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { adminAuth, ApiError } = await import("./api");

    await expect(
      adminAuth.login({ email: "staff@example.test", password: "wrong" }),
    ).rejects.toMatchObject({
      name: ApiError.name,
      message: "Invalid credentials",
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("requests scoped order pages through the existing versioned admin API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        data: { items: [], total: 0, page: 2, limit: 20, pages: 0 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { adminOrders } = await import("./api");

    await expect(adminOrders.list({ status: "paid", page: 2, limit: 20 })).resolves.toMatchObject({ page: 2, items: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.test/v1/admin/orders?status=paid&page=2&limit=20",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("does not retry a failed order mutation automatically", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ success: false, message: "Forbidden" }, 403),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { adminOrders } = await import("./api");

    await expect(adminOrders.cancel("order-42")).rejects.toMatchObject({ status: 403 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
