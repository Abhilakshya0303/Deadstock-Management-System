import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { person3Api } from "./person3-api";

export function BuyerListingDetailPage() {
  const { listingId } = useParams<{ listingId: string }>();
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const idempotencyKey = useRef<string>("");
  const listing = useQuery({
    queryKey: ["marketplace-listing", listingId],
    queryFn: () => person3Api.getListing(listingId!),
    enabled: Boolean(listingId),
    retry: false
  });

  const placeOrder = async () => {
    if (!token || !listing.data) return;
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();
    setMessage("");
    try {
      const order = await person3Api.reserveListing(listing.data.id, token, quantity, idempotencyKey.current);
      idempotencyKey.current = "";
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["marketplace"] }),
        queryClient.invalidateQueries({ queryKey: ["marketplace-listing", listingId] })
      ]);
      setMessage(`Order ${order.id} created. Stock is reserved; payment is not collected in this prototype.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not place the order. Retry safely.");
    }
  };

  if (listing.isLoading) return <main className="mx-auto max-w-4xl p-6">Loading listing...</main>;
  if (listing.isError || !listing.data) return <main className="mx-auto max-w-4xl space-y-4 p-6"><p role="alert">This listing is no longer available.</p><Link className="text-indigo-700 underline" to="/marketplace">Back to marketplace</Link></main>;

  const item = listing.data;
  return <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
    <Link className="text-sm font-medium text-indigo-700 underline" to="/marketplace">Back to marketplace</Link>
    <article className="space-y-5 rounded-3xl border bg-white p-6 shadow-lg sm:p-8">
      <div><p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Verified listing</p><h1 className="mt-2 text-3xl font-bold">{item.title}</h1></div>
      <p className="leading-7 text-slate-700">{item.description}</p>
      <dl className="grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
        <div><dt className="text-sm text-slate-500">Product</dt><dd className="font-semibold">{item.inventory.product_name ?? item.title}</dd></div>
        <div><dt className="text-sm text-slate-500">Category</dt><dd className="font-semibold">{item.inventory.category}</dd></div>
        <div><dt className="text-sm text-slate-500">Condition</dt><dd className="font-semibold">{item.inventory.condition}</dd></div>
        <div><dt className="text-sm text-slate-500">Available</dt><dd className="font-semibold">{item.quantity}</dd></div>
        <div><dt className="text-sm text-slate-500">Price per item</dt><dd className="font-semibold">₹{item.price} INR</dd></div>
        <div><dt className="text-sm text-slate-500">Expiry</dt><dd className="font-semibold">{item.inventory.expiry_date ? new Date(item.inventory.expiry_date).toLocaleDateString() : "Not provided"}</dd></div>
      </dl>
      {user?.role === "BUYER" && <section className="space-y-3 border-t pt-5">
        <p className="text-sm text-slate-600">Placing an order reserves stock. Payment is not collected in this prototype.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium">Quantity <input aria-label="Order quantity" className="ml-2 w-20 rounded-lg border p-2" type="number" min={1} max={item.quantity} value={quantity} onChange={(event) => setQuantity(Math.min(item.quantity, Math.max(1, Number(event.target.value))))} /></label>
          <button disabled={item.quantity < 1} onClick={() => void placeOrder()} className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white disabled:opacity-50">Place reservation</button>
        </div>
      </section>}
      {message && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}
    </article>
  </main>;
}
