import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Boxes, RefreshCw, ShoppingBag, Wallet } from "lucide-react";
import { adminAnalytics, type AdminMetrics } from "../lib/api";

const metricCards = [
  {
    key: "totalRevenue",
    label: "Revenue",
    detail: "NGN · API-reported",
    icon: Wallet,
    format: (value: number | null) =>
      value === null
        ? "—"
        : new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 0,
          }).format(value),
  },
  {
    key: "totalOrders",
    label: "Orders",
    detail: "API-reported total",
    icon: ShoppingBag,
    format: (value: number | null) =>
      value === null ? "—" : new Intl.NumberFormat("en-NG").format(value),
  },
  {
    key: "pendingOrders",
    label: "Awaiting action",
    detail: "Pending orders",
    icon: ArrowUpRight,
    format: (value: number | null) =>
      value === null ? "—" : new Intl.NumberFormat("en-NG").format(value),
  },
  {
    key: "lowStockCount",
    label: "Low stock",
    detail: "API-reported items",
    icon: Boxes,
    format: (value: number | null) =>
      value === null ? "—" : new Intl.NumberFormat("en-NG").format(value),
  },
] as const;

function MetricGrid({ metrics }: { metrics: AdminMetrics }) {
  return (
    <div className="metric-grid">
      {metricCards.map((metric) => {
        const Icon = metric.icon;
        const value = metrics[metric.key];
        return (
          <article className="metric-card" key={metric.key}>
            <div className="metric-card-top">
              <span className="metric-icon"><Icon size={17} aria-hidden="true" /></span>
              <span className="metric-detail">{metric.detail}</span>
            </div>
            <p className="metric-value">{metric.format(value)}</p>
            <h2 className="metric-label">{metric.label}</h2>
          </article>
        );
      })}
    </div>
  );
}

function QueryError({ onRetry, isFetching }: { onRetry: () => void; isFetching: boolean }) {
  return (
    <div className="data-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <div>
        <p className="data-error-title">This information could not be loaded.</p>
        <p className="data-error-copy">No sample or cached figures are being shown.</p>
      </div>
      <button className="text-button" type="button" onClick={onRetry} disabled={isFetching}>
        <RefreshCw size={15} aria-hidden="true" />
        {isFetching ? "Retrying" : "Retry"}
      </button>
    </div>
  );
}

function formatRevenue(value: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value);
}

export function OverviewPage() {
  const metricsQuery = useQuery({
    queryKey: ["admin", "analytics", "metrics"],
    queryFn: ({ signal }) => adminAnalytics.metrics(signal),
    retry: false,
    staleTime: 30_000,
  });
  const revenueQuery = useQuery({
    queryKey: ["admin", "analytics", "revenue-series", 6],
    queryFn: ({ signal }) => adminAnalytics.revenueSeries(6, signal),
    retry: false,
    staleTime: 30_000,
  });

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OPERATIONS / OVERVIEW</p>
          <h1>Today at LÁBí</h1>
          <p className="page-description">
            Live figures from the current staff session. Scope and metric definitions are supplied by the API.
          </p>
        </div>
        <div className="live-label"><span aria-hidden="true" /> Live API</div>
      </div>

      <section aria-labelledby="metrics-heading" className="dashboard-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">AT A GLANCE</p>
            <h2 id="metrics-heading">Business summary</h2>
          </div>
        </div>
        {metricsQuery.isPending ? (
          <div className="metric-grid" aria-label="Loading business summary" aria-busy="true">
            {metricCards.map((metric) => (
              <div className="metric-skeleton" key={metric.key} />
            ))}
          </div>
        ) : metricsQuery.isError ? (
          <QueryError onRetry={() => void metricsQuery.refetch()} isFetching={metricsQuery.isFetching} />
        ) : metricsQuery.data ? (
          <MetricGrid metrics={metricsQuery.data} />
        ) : (
          <div className="empty-state">No summary data is available from the API.</div>
        )}
      </section>

      <section aria-labelledby="revenue-heading" className="dashboard-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">MONTHLY TREND</p>
            <h2 id="revenue-heading">Revenue by month</h2>
          </div>
          <span className="section-note">Last 6 months · NGN</span>
        </div>
        {revenueQuery.isPending ? (
          <div className="table-skeleton" role="status">Loading revenue history</div>
        ) : revenueQuery.isError ? (
          <QueryError onRetry={() => void revenueQuery.refetch()} isFetching={revenueQuery.isFetching} />
        ) : revenueQuery.data?.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Revenue and order totals by month for the last six months</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Revenue</th>
                  <th scope="col">Orders</th>
                </tr>
              </thead>
              <tbody>
                {revenueQuery.data.map((row) => (
                  <tr key={`${row.year}-${row.month}`}>
                    <th scope="row">{row.month} {row.year}</th>
                    <td className="numeric-cell">{formatRevenue(row.revenue)}</td>
                    <td className="numeric-cell">{new Intl.NumberFormat("en-NG").format(row.orders)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">No monthly revenue history is available yet.</div>
        )}
      </section>

      <p className="data-provenance">
        Business figures are never replaced with demo data. If an API request fails, use the retry action above.
      </p>
    </div>
  );
}
