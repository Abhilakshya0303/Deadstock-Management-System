import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { person3Api, type OrderRecord } from "./person3-api";

function Status({ children }: { children: string }) {
  const colors = children === "FULFILLED" || children === "VERIFIED" ? "bg-emerald-100 text-emerald-800" : children === "CANCELLED" || children === "REJECT" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900";
  return <span className={`rounded-full px-2 py-1 text-xs font-semibold ${colors}`}>{children}</span>;
}

export function AdminReviewPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const query = useQuery({ queryKey: ["verification-queue"], queryFn: () => person3Api.getAdminQueue(token!), enabled: Boolean(token) });
  const metrics = useQuery({ queryKey: ["admin-metrics"], queryFn: () => person3Api.getAdminMetrics(token!), enabled: Boolean(token) });
  const decide = async (id: string, decision: "APPROVE" | "REJECT") => {
    const reason = reasons[id]?.trim();
    if (!reason || reason.length < 5) { setMessage("Enter a decision reason of at least 5 characters."); return; }
    try {
      await person3Api.reviewVerification(id, decision, reason, token!);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["verification-queue"] }), queryClient.invalidateQueries({ queryKey: ["admin-metrics"] })]);
      setMessage(decision === "APPROVE" ? "Item approved and verified." : "Item rejected and returned for vendor resubmission.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Review failed"); }
  };
  const queue = query.data ?? [];
  const metricCards = metrics.data ? [
    ["Pending reviews", String(metrics.data.pendingReviews)],
    ["Published listings", String(metrics.data.publishedListings)],
    ["Active orders", String(metrics.data.orders.pending + metrics.data.orders.confirmed)],
    ["Review turnaround", metrics.data.averageReviewHours === null ? "No completed reviews" : `${metrics.data.averageReviewHours} hours`],
    ["Exceptions", String(metrics.data.exceptions.rejectedVerifications + metrics.data.exceptions.cancelledOrders)]
  ] : [];
  return <main className="mx-auto max-w-5xl space-y-6">
    <header className="rounded-3xl bg-gradient-to-br from-indigo-700 to-slate-950 p-8 text-white"><p className="text-sm font-semibold uppercase tracking-[.2em] text-cyan-300">Administrator</p><h1 className="mt-2 text-3xl font-bold">Verification and operations</h1><p className="mt-2 text-indigo-100">Review proof, record decisions, and monitor marketplace activity.</p></header>
    {metrics.isLoading ? <p>Loading admin metrics...</p> : metrics.isError ? <p role="alert">Could not load admin metrics.</p> : <section aria-label="Admin metrics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metricCards.map(([label, value]) => <article key={label} className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></article>)}</section>}
    <h2 className="text-2xl font-bold">Verification queue</h2>
    {message && <p role="status" className="rounded-xl bg-slate-900 p-3 text-sm text-white">{message}</p>}
    {query.isLoading ? <p>Loading verification queue...</p> : query.isError ? <p role="alert">Could not load verification queue.</p> : queue.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-600">No verification records require manual review.</p> : queue.map((record) => <article key={record.id} className="grid gap-6 rounded-3xl border bg-white/90 p-6 shadow-xl md:grid-cols-2">
      <section className="space-y-3"><div className="flex items-center justify-between"><h3 className="text-xl font-semibold">{record.inventory.product_name}</h3><Status>{record.verification_status}</Status></div><p className="text-sm text-slate-600">Category: {record.inventory.category}</p><img className="aspect-video w-full rounded-2xl object-contain" src={record.proof_url} alt={`Submitted proof for ${record.inventory.product_name}`} /><h4 className="font-semibold">Rule checks ({record.rule_result?.ruleVersion ?? "version unavailable"})</h4><ul className="space-y-1">{record.rule_result?.checks.map((check) => <li key={check.name} className={check.passed ? "text-emerald-700" : "text-amber-800"}>{check.passed ? "?" : "!"} {check.message}</li>)}</ul></section>
      <section className="space-y-3"><label className="block text-sm font-semibold">Decision reason (required)<textarea minLength={5} required className="mt-2 w-full rounded-xl border p-3" value={reasons[record.id] ?? ""} onChange={(event) => setReasons((all) => ({ ...all, [record.id]: event.target.value }))} /></label><div className="flex gap-3"><button onClick={() => decide(record.id, "APPROVE")} className="rounded-xl bg-emerald-600 px-4 py-2 font-medium text-white">Approve</button><button onClick={() => decide(record.id, "REJECT")} className="rounded-xl border border-rose-300 px-4 py-2 font-medium text-rose-700">Reject</button></div></section>
    </article>)}
  </main>;
}

export function BuyerMarketplacePage() {
  const { user, token } = useAuth(); const queryClient = useQueryClient();
  const [search, setSearch] = useState(""); const [category, setCategory] = useState(""); const [page, setPage] = useState(1);
  const [quantities, setQuantities] = useState<Record<string, number>>({}); const [busyId, setBusyId] = useState(""); const [message, setMessage] = useState("");
  const idempotencyKeys = useRef<Record<string, string>>({});
  const query = useQuery({ queryKey: ["marketplace", search, category, page], queryFn: () => person3Api.getMarketplace({ search, category, page, pageSize: 12 }) });
  const listings = query.data?.items ?? [];
  const orderListing = async (listingId: string) => {
    if (!token) return;
    setBusyId(listingId); setMessage("");
    const quantity = quantities[listingId] ?? 1;
    const requestKeyId = `${listingId}:${quantity}`;
    const key = idempotencyKeys.current[requestKeyId] ?? crypto.randomUUID(); idempotencyKeys.current[requestKeyId] = key;
    try {
      const order = await person3Api.reserveListing(listingId, token, quantity, key);
      delete idempotencyKeys.current[requestKeyId];
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["orders"] }), queryClient.invalidateQueries({ queryKey: ["marketplace"] })]);
      setMessage(`Order ${order.id} created. The vendor must confirm it before fulfillment.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not place the order. Retry to safely repeat this request."); }
    finally { setBusyId(""); }
  };
  return <main className="mx-auto max-w-5xl space-y-6"><header className="rounded-3xl bg-slate-950 p-8 text-white"><p className="text-sm font-semibold uppercase tracking-[.2em] text-cyan-300">Verified marketplace</p><h1 className="mt-2 text-3xl font-bold">Find value. Waste less.</h1><p className="mt-2 text-slate-300">Quality surplus, transparently verified for its next use.</p></header><div className="grid gap-3 sm:grid-cols-[1fr_220px]"><input aria-label="Search listings" className="rounded-2xl border bg-white px-5 py-4" placeholder="Search verified stock" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /><input aria-label="Filter by category" className="rounded-2xl border bg-white px-5 py-4" placeholder="Category" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} /></div>{user?.role === "BUYER" && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Placing an order reserves stock; payment is not collected in this prototype.</p>}{message && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}{query.isLoading ? <p>Loading listings...</p> : query.isError ? <p role="alert">Could not load marketplace listings.</p> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{listings.map((listing) => <article key={listing.id} className="rounded-3xl border bg-white/90 p-6 shadow-lg"><Status>VERIFIED</Status><h2 className="mt-4 text-xl font-bold">{listing.title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{listing.description}</p><Link className="mt-3 inline-block text-sm font-semibold text-indigo-700 underline" to={`/marketplace/${listing.id}`}>View details</Link><p className="mt-2 text-xs text-slate-500">{listing.inventory.category} · {listing.inventory.condition}</p><div className="mt-6 flex justify-between border-t pt-4 font-semibold"><span className="text-indigo-600">₹{listing.price}</span><span className="text-slate-500">{listing.quantity} available</span></div>{user?.role === "BUYER" && <div className="mt-4 flex items-center gap-3"><label className="text-sm">Qty<input aria-label={`Quantity for ${listing.title}`} className="ml-2 w-16 rounded border px-2 py-1" type="number" min={1} max={listing.quantity} value={quantities[listing.id] ?? 1} onChange={(event) => setQuantities((all) => ({ ...all, [listing.id]: Math.max(1, Number(event.target.value)) }))} /></label><button disabled={busyId === listing.id || listing.quantity < 1} onClick={() => orderListing(listing.id)} className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{busyId === listing.id ? "Submitting..." : "Place order"}</button></div>}</article>)}</div>}{!query.isLoading && !query.isError && listings.length === 0 && <p className="text-slate-600">No verified listings match these filters.</p>}<div className="flex items-center justify-between"><button className="rounded border px-4 py-2 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {query.data?.page ?? page} · {query.data?.total ?? 0} listings</span><button className="rounded border px-4 py-2 disabled:opacity-50" disabled={page * (query.data?.pageSize ?? 12) >= (query.data?.total ?? 0)} onClick={() => setPage(page + 1)}>Next</button></div></main>;
}

export function VendorListingsPage() {
  const { token } = useAuth(); const queryClient = useQueryClient();
  const [inventoryId, setInventoryId] = useState(""); const [title, setTitle] = useState(""); const [description, setDescription] = useState(""); const [price, setPrice] = useState(""); const [quantity, setQuantity] = useState("");
  const [edits, setEdits] = useState<Record<string, { price: string; quantity: string }>>({}); const [message, setMessage] = useState("");
  const listings = useQuery({ queryKey: ["vendor-listings"], queryFn: () => person3Api.getMyListings(token!), enabled: Boolean(token) });
  const stock = useQuery({ queryKey: ["eligible-inventory"], queryFn: () => person3Api.getEligibleInventory(token!), enabled: Boolean(token) });
  const refresh = async () => Promise.all([queryClient.invalidateQueries({ queryKey: ["vendor-listings"] }), queryClient.invalidateQueries({ queryKey: ["eligible-inventory"] }), queryClient.invalidateQueries({ queryKey: ["marketplace"] })]);
  const create = async (event: FormEvent) => {
    event.preventDefault(); setMessage("");
    try {
      await person3Api.createListing({ inventoryId, title, description, price: Number(price), quantity: Number(quantity) }, token!);
      setTitle(""); setDescription(""); setPrice(""); setQuantity(""); await refresh(); setMessage("Listing published.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create listing"); }
  };
  const changeStatus = async (listingId: string, status: "DRAFT" | "PUBLISHED") => {
    try { await person3Api.updateListing(listingId, { listing_status: status }, token!); await refresh(); setMessage(status === "DRAFT" ? "Listing paused." : "Listing published."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update listing"); }
  };
  const saveEdit = async (listingId: string, current: { price: string | number; quantity: number }) => {
    const edit = edits[listingId] ?? { price: String(current.price), quantity: String(current.quantity) };
    try { await person3Api.updateListing(listingId, { price: Number(edit.price), quantity: Number(edit.quantity) }, token!); await refresh(); setMessage("Listing updated."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update listing"); }
  };
  const withdraw = async (listingId: string) => {
    try { await person3Api.withdrawListing(listingId, token!); await refresh(); setMessage("Listing withdrawn."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not withdraw listing"); }
  };
  const selectedStock = stock.data?.find((item) => item.id === inventoryId);
  return <main className="mx-auto max-w-5xl space-y-6"><header className="rounded-3xl bg-gradient-to-br from-violet-700 to-slate-950 p-8 text-white"><p className="text-sm font-semibold uppercase tracking-[.2em] text-cyan-300">Vendor workspace</p><h1 className="mt-2 text-3xl font-bold">Manage verified listings</h1><p className="mt-2 text-violet-100">Publish eligible inventory, edit available stock, pause, or withdraw listings.</p></header>{message && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}<form onSubmit={create} className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"><h2 className="text-lg font-bold sm:col-span-2">Create a listing</h2><label className="text-sm font-medium">Verified inventory<select required className="mt-1 w-full rounded-lg border p-2" value={inventoryId} onChange={(event) => { const id = event.target.value; setInventoryId(id); const item = stock.data?.find((candidate) => candidate.id === id); setQuantity(item ? String(item.available_quantity) : ""); }}><option value="">Select item</option>{(stock.data ?? []).filter((item) => item.available_quantity > 0).map((item) => <option key={item.id} value={item.id}>{item.product_name} · {item.available_quantity} available</option>)}</select></label><label className="text-sm font-medium">Title<input required minLength={3} maxLength={120} className="mt-1 w-full rounded-lg border p-2" value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="text-sm font-medium sm:col-span-2">Description<textarea required minLength={10} maxLength={2000} className="mt-1 w-full rounded-lg border p-2" value={description} onChange={(event) => setDescription(event.target.value)} /></label><label className="text-sm font-medium">Price (INR)<input required type="number" min="0" step="0.01" className="mt-1 w-full rounded-lg border p-2" value={price} onChange={(event) => setPrice(event.target.value)} /></label><label className="text-sm font-medium">Quantity<input required type="number" min="1" max={selectedStock?.available_quantity} className="mt-1 w-full rounded-lg border p-2" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label><button className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white sm:col-span-2">Publish listing</button></form><section className="space-y-4"><h2 className="text-xl font-bold">Your listings</h2>{listings.isLoading ? <p>Loading listings...</p> : listings.isError ? <p role="alert">Could not load your listings.</p> : (listings.data ?? []).length === 0 ? <p className="rounded-2xl border bg-white p-5 text-slate-600">You have no listings yet.</p> : listings.data!.map((listing) => { const edit = edits[listing.id] ?? { price: String(listing.price), quantity: String(listing.quantity) }; return <article key={listing.id} className="space-y-4 rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{listing.title}</h3><p className="text-sm text-slate-500">{listing.inventory.product_name ?? listing.inventory.category}</p></div><Status>{listing.listing_status ?? "DRAFT"}</Status></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Price<input aria-label={`Price for ${listing.title}`} type="number" min="0" step="0.01" className="mt-1 w-full rounded border p-2" value={edit.price} onChange={(event) => setEdits((all) => ({ ...all, [listing.id]: { ...edit, price: event.target.value } }))} /></label><label className="text-sm">Available quantity<input aria-label={`Quantity for ${listing.title}`} type="number" min="1" className="mt-1 w-full rounded border p-2" value={edit.quantity} onChange={(event) => setEdits((all) => ({ ...all, [listing.id]: { ...edit, quantity: event.target.value } }))} /></label></div><div className="flex flex-wrap gap-2"><button onClick={() => void saveEdit(listing.id, listing)} className="rounded-lg border px-3 py-2 text-sm">Save details</button>{listing.listing_status === "PUBLISHED" ? <button onClick={() => void changeStatus(listing.id, "DRAFT")} className="rounded-lg border px-3 py-2 text-sm">Pause</button> : <button onClick={() => void changeStatus(listing.id, "PUBLISHED")} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white">Publish</button>}<button onClick={() => void withdraw(listing.id)} className="rounded-lg border border-rose-300 px-3 py-2 text-sm text-rose-700">Withdraw</button></div></article>; })}</section></main>;
}

function OrderActions({ order, onAction }: { order: OrderRecord; onAction: (orderId: string, action: "confirm" | "cancel" | "fulfill") => Promise<void> }) {
  const { user } = useAuth();
  const actions: Array<"confirm" | "cancel" | "fulfill"> = [];
  if (order.status === "PENDING" && user?.role === "VENDOR") actions.push("confirm");
  if ((order.status === "PENDING" || order.status === "CONFIRMED") && (user?.role === "BUYER" || user?.role === "VENDOR")) actions.push("cancel");
  if (order.status === "CONFIRMED" && user?.role === "VENDOR") actions.push("fulfill");
  if (!actions.length) return null;
  return <div className="flex flex-wrap gap-2">{actions.map((action) => <button key={action} onClick={() => void onAction(order.id, action)} className="rounded-lg border px-3 py-1.5 text-sm font-medium capitalize hover:bg-slate-50">{action}</button>)}</div>;
}

export function OrdersPage() {
  const { user, token } = useAuth(); const queryClient = useQueryClient(); const [message, setMessage] = useState("");
  const orders = useQuery({ queryKey: ["orders"], queryFn: () => person3Api.getOrders(token!), enabled: Boolean(token) });
  const metrics = useQuery({ queryKey: ["vendor-order-metrics"], queryFn: () => person3Api.getVendorOrderMetrics(token!), enabled: Boolean(token && user?.role === "VENDOR") });
  const act = async (orderId: string, action: "confirm" | "cancel" | "fulfill") => {
    try {
      if (action === "confirm") await person3Api.confirmOrder(orderId, token!);
      else if (action === "cancel") await person3Api.cancelOrder(orderId, token!);
      else await person3Api.fulfillOrder(orderId, token!);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["orders"] }), queryClient.invalidateQueries({ queryKey: ["vendor-order-metrics"] })]);
      setMessage(`Order ${action}ed.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Order update failed"); }
  };
  return <main className="mx-auto max-w-5xl space-y-6"><header className="rounded-3xl bg-gradient-to-br from-indigo-700 to-slate-950 p-8 text-white"><p className="text-sm font-semibold uppercase tracking-[.2em] text-cyan-300">Order workspace</p><h1 className="mt-2 text-3xl font-bold">{user?.role === "VENDOR" ? "Manage incoming orders" : "Your orders"}</h1><p className="mt-2 text-indigo-100">Reservations reduce available stock. Vendors confirm and mark orders fulfilled.</p></header>{user?.role === "VENDOR" && <section className="grid gap-4 sm:grid-cols-2"><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Fulfilled orders</p><p className="mt-1 text-3xl font-bold">{metrics.data?.fulfilledOrderCount ?? 0}</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Fulfilled order value</p><p className="mt-1 text-3xl font-bold">₹{metrics.data?.fulfilledRevenueINR ?? "0.00"}</p></article></section>}{message && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}{orders.isLoading ? <p>Loading orders...</p> : orders.isError ? <p role="alert">Could not load orders.</p> : (orders.data ?? []).length === 0 ? <p className="rounded-2xl border bg-white p-6 text-slate-600">No orders yet.</p> : <section className="space-y-4">{orders.data!.map((order) => <article key={order.id} className="space-y-4 rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">Order {order.id.slice(0, 8)}</p><p className="text-sm text-slate-500">{new Date(order.created_at).toLocaleString()}</p></div><Status>{order.status}</Status></div><ul className="space-y-2 border-y py-3">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-4 text-sm"><span>{item.quantity} × {item.listing_title_snapshot}</span><span>₹{item.unit_price}</span></li>)}</ul><div className="flex flex-wrap items-center justify-between gap-3"><p className="font-semibold">Total: ₹{order.total} {order.currency}</p><OrderActions order={order} onAction={act} /></div></article>)}</section>}</main>;
}
