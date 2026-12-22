import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import { adminOrders, type AdminOrder } from "../lib/api";

const money = (amount: number, currency = "NGN") => new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
const date = (value: string) => new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));

export function OrdersPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const client = useQueryClient();
  const orders = useQuery({
    queryKey: ["admin", "orders", status, page],
    queryFn: ({ signal }) => adminOrders.list({ status: status || undefined, page, limit: 20 }, signal),
    retry: false,
  });
  const action = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "fulfil" | "cancel" }) =>
      kind === "fulfil" ? adminOrders.fulfil(id) : adminOrders.cancel(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "orders"] }),
  });

  return <div className="page-content">
    <div className="page-heading"><div><p className="eyebrow">SALES / ORDERS</p><h1>Order desk</h1><p className="page-description">Review live orders and confirm supported fulfilment actions. Records remain scoped by the API.</p></div><span className="live-label"><span aria-hidden="true" /> API data</span></div>
    <section className="dashboard-section" aria-labelledby="orders-title">
      <div className="section-heading"><div><p className="eyebrow">WORK QUEUE</p><h2 id="orders-title">Orders</h2></div><label className="filter-control"><span>Status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="pending_payment">Awaiting payment</option><option value="paid">Paid</option><option value="fulfilled">Fulfilled</option><option value="cancelled">Cancelled</option><option value="failed">Failed</option></select></label></div>
      {orders.isPending ? <div className="table-skeleton" role="status">Loading orders from the API…</div> : orders.isError ? <div className="data-error" role="alert"><AlertCircle size={18} aria-hidden="true"/><div><p className="data-error-title">Orders could not be loaded.</p><p className="data-error-copy">No sample records are shown. Check the connection and retry.</p></div><button className="text-button" type="button" onClick={() => void orders.refetch()} disabled={orders.isFetching}><RefreshCw size={15} aria-hidden="true"/>Retry</button></div> : !orders.data?.items.length ? <div className="empty-state">No orders match this status.</div> : <>
        <div className="table-wrap"><table className="data-table"><caption className="sr-only">Live customer orders</caption><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Total</th><th scope="col">Actions</th></tr></thead><tbody>{orders.data.items.map((order) => <tr key={order._id}><th scope="row">{order.orderNumber}</th><td>{order.customerName || order.customerEmail || "Guest"}</td><td>{date(order.createdAt)}</td><td><span className={`status-pill status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></td><td className="numeric-cell">{money(order.total, order.currency || "NGN")}</td><td><div className="table-actions"><button className="compact-action" type="button" onClick={() => setSelectedOrder(order)}>Details</button>{order.status === "paid" && <button className="compact-action" type="button" disabled={action.isPending} onClick={() => action.mutate({ id: order._id, kind: "fulfil" })}><Check size={14} aria-hidden="true"/>Fulfil</button>}{["paid", "pending_payment"].includes(order.status) && <button className="compact-action compact-danger" type="button" disabled={action.isPending} onClick={() => { if (window.confirm("Cancel this order? The API will determine the resulting stock and payment effects.")) action.mutate({ id: order._id, kind: "cancel" }); }}><X size={14} aria-hidden="true"/>Cancel</button>}</div></td></tr>)}</tbody></table></div>
        {orders.data.pages > 1 && <nav className="pagination" aria-label="Order pages"><button className="text-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} aria-hidden="true"/>Previous</button><span>Page {page} of {orders.data.pages}</span><button className="text-button" type="button" disabled={page >= orders.data.pages} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight size={16} aria-hidden="true"/></button></nav>}
      </>}
      {action.isError && <p className="inline-error" role="alert">The order update was not confirmed by the API. {action.error.message}</p>}
      {action.isSuccess && <p className="inline-success" role="status">The API confirmed the order update.</p>}
    </section>
    <p className="data-provenance">Order totals and state are returned by the existing API. No client-side totals or status changes are treated as authoritative.</p>
    {selectedOrder && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOrder(null); }}><section className="dialog-panel order-dialog" role="dialog" aria-modal="true" aria-labelledby="order-detail-title"><div className="order-dialog-heading"><div><p className="eyebrow">SALES / ORDER RECORD</p><h2 id="order-detail-title">{selectedOrder.orderNumber}</h2></div><button className="icon-button" type="button" aria-label="Close order details" onClick={() => setSelectedOrder(null)}><X size={18} aria-hidden="true" /></button></div><dl className="order-detail-grid"><div><dt>Status</dt><dd><span className={`status-pill status-${selectedOrder.status}`}>{selectedOrder.status.replaceAll("_", " ")}</span></dd></div><div><dt>Customer</dt><dd>{selectedOrder.customerName || "Guest"}</dd></div><div><dt>Email</dt><dd>{selectedOrder.customerEmail || "Not supplied"}</dd></div><div><dt>Placed</dt><dd>{date(selectedOrder.createdAt)}</dd></div><div><dt>Total</dt><dd className="numeric-cell">{money(selectedOrder.total, selectedOrder.currency || "NGN")}</dd></div><div><dt>Shipping address</dt><dd>{[selectedOrder.shippingAddress?.city, selectedOrder.shippingAddress?.state, selectedOrder.shippingAddress?.country].filter(Boolean).join(", ") || "Not available in this API response"}</dd></div></dl><div className="order-items"><h3>Items returned by the API</h3>{selectedOrder.items.length ? <ul>{selectedOrder.items.map((item, index) => <li key={`${item.title}-${index}`}><span><strong>{item.title}</strong><small>{[item.size, `Qty ${item.qty}`].filter(Boolean).join(" · ")}</small></span><span className="numeric-cell">{money(item.unitPrice, selectedOrder.currency || "NGN")}</span></li>)}</ul> : <p className="section-note">No item details were included in this API response.</p>}</div><p className="table-footnote">This detail view only displays fields returned by the existing API; unavailable payment, tax, discount, and event history are not inferred.</p></section></div>}
  </div>;
}
