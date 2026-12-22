import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import { adminCustomOrders } from "../lib/api";

const date = (value: string) => new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
const amount = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export function CustomWorkPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const [quotePrice, setQuotePrice] = useState("");
  const [readyDate, setReadyDate] = useState("");
  const [note, setNote] = useState("");
  const client = useQueryClient();
  const rows = useQuery({ queryKey: ["admin", "custom-orders", status, page], queryFn: ({ signal }) => adminCustomOrders.list({ status: status || undefined, page, limit: 20 }, signal), retry: false });
  const quote = useMutation({ mutationFn: () => {
    const parsed = Number(quotePrice);
    if (!quoteId || !Number.isFinite(parsed) || parsed <= 0 || !readyDate) throw new Error("Enter a valid positive quote and estimated ready date.");
    return adminCustomOrders.setQuote(quoteId, { quotedPrice: parsed, estimatedReadyDate: readyDate, adminQuoteNote: note || undefined });
  }, onSuccess: () => { setQuoteId(null); setQuotePrice(""); setReadyDate(""); setNote(""); void client.invalidateQueries({ queryKey: ["admin", "custom-orders"] }); } });
  const production = useMutation({ mutationFn: (id: string) => adminCustomOrders.moveToProduction(id), onSuccess: () => void client.invalidateQueries({ queryKey: ["admin", "custom-orders"] }) });

  return <div className="page-content">
    <div className="page-heading"><div><p className="eyebrow">CUSTOM WORK / QUOTES</p><h1>Made-to-order queue</h1><p className="page-description">Review customer requests and create quotes through the established API workflow.</p></div><span className="live-label"><span aria-hidden="true"/> API data</span></div>
    <section className="dashboard-section" aria-labelledby="custom-title"><div className="section-heading"><div><p className="eyebrow">REQUESTS</p><h2 id="custom-title">Custom orders</h2></div><label className="filter-control"><span>Status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="pending_review">Pending review</option><option value="quoted">Quoted</option><option value="payment_pending">Awaiting payment</option><option value="paid">Paid</option><option value="in_production">In production</option><option value="completed">Completed</option></select></label></div>
    {rows.isPending ? <div className="table-skeleton" role="status">Loading custom requests…</div> : rows.isError ? <div className="data-error" role="alert"><AlertCircle size={18} aria-hidden="true"/><div><p className="data-error-title">Custom requests could not be loaded.</p><p className="data-error-copy">No sample records are being shown.</p></div><button className="text-button" type="button" onClick={() => void rows.refetch()}><RefreshCw size={15} aria-hidden="true"/>Retry</button></div> : rows.data?.items.length ? <div className="work-list">{rows.data.items.map((request) => <article className="work-item" key={request._id}><div className="work-item-heading"><div><div className="work-item-title"><h3>{request.referenceNumber}</h3><span className={`status-pill status-${request.status}`}>{request.status.replaceAll("_", " ")}</span></div><p className="work-item-meta">{request.customerName} · {request.garmentCategory} · {date(request.createdAt)}</p></div>{request.quotedPrice !== null && <strong className="numeric-cell">{amount(request.quotedPrice)}</strong>}</div><p className="work-item-description">{request.description}</p><div className="work-item-actions">{request.status === "pending_review" && <button className="primary-button compact-primary" type="button" onClick={() => { setQuoteId(request._id); setQuotePrice(""); setReadyDate(""); setNote(""); }}>Prepare quote</button>}{request.status === "paid" && <button className="compact-action" type="button" disabled={production.isPending} onClick={() => production.mutate(request._id)}><ArrowRight size={14} aria-hidden="true"/>Move to production</button>}{request.estimatedReadyDate && <span className="section-note">Estimated ready {request.estimatedReadyDate}</span>}</div></article>)}</div> : <div className="empty-state">No custom requests match this status.</div>}
    {rows.data && rows.data.pages > 1 && <nav className="pagination" aria-label="Custom order pages"><button className="text-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {rows.data.pages}</span><button className="text-button" disabled={page >= rows.data.pages} onClick={() => setPage((value) => value + 1)}>Next</button></nav>}
    {quote.isError && <p className="inline-error" role="alert">Quote was not confirmed: {quote.error.message}</p>}{production.isError && <p className="inline-error" role="alert">Production handoff was not confirmed: {production.error.message}</p>}{quote.isSuccess && <p className="inline-success" role="status">Quote saved by the API.</p>}{production.isSuccess && <p className="inline-success" role="status">Production handoff confirmed by the API.</p>}
    </section>
    {quoteId && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuoteId(null); }}><section className="dialog-panel" role="dialog" aria-modal="true" aria-labelledby="quote-title"><p className="eyebrow">CUSTOM WORK / QUOTE</p><h2 id="quote-title">Prepare a customer quote</h2><form className="quote-form" onSubmit={(event) => { event.preventDefault(); quote.mutate(); }}><label>Price in NGN<input type="number" min="1" step="1" required value={quotePrice} onChange={(event) => setQuotePrice(event.target.value)}/></label><label>Estimated ready date<input type="date" required value={readyDate} onChange={(event) => setReadyDate(event.target.value)}/></label><label>Note for customer <span className="section-note">Optional</span><textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)}/></label><div className="dialog-actions"><button className="text-button" type="button" onClick={() => setQuoteId(null)}>Cancel</button><button className="primary-button compact-primary" type="submit" disabled={quote.isPending}>{quote.isPending ? "Sending…" : "Send quote"}</button></div></form></section></div>}
  </div>;
}
