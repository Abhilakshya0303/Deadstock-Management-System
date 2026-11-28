import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { person3Api } from "./person3-api";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Button } from "../../components/ui/Button";

export function BuyerListingDetailPage() {
  const { listingId } = useParams<{ listingId: string }>();
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);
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
    setMessage(null);
    setIsOrdering(true);

    try {
      const order = await person3Api.reserveListing(listing.data.id, token, quantity, idempotencyKey.current);
      idempotencyKey.current = "";
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["marketplace"] }),
        queryClient.invalidateQueries({ queryKey: ["marketplace-listing", listingId] })
      ]);
      setMessage({
        type: 'success',
        text: `Order ${order.id.slice(0, 8)} confirmed! Reserved ${quantity} unit(s) for INR ₹${order.total}. Vendor will review for dispatch.`
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : "Could not place order. Retry safely with current idempotency key."
      });
    } finally {
      setIsOrdering(false);
    }
  };

  if (listing.isLoading) {
    return (
      <main className="p-12 text-center font-mono text-xs text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
        RETRIEVING AUDITED LOT DOSSIER...
      </main>
    );
  }

  if (listing.isError || !listing.data) {
    return (
      <main className="border border-[#B84A39] bg-[#1E211D] p-8 text-center rounded-sm space-y-4">
        <div className="font-display text-xl font-bold uppercase text-[#DE8C53]">
          Lot Record Not Found or Inactive
        </div>
        <p className="text-xs font-mono text-[#8E9187]">
          This listing may have been depleted, withdrawn by the vendor, or undergoing re-verification.
        </p>
        <Link to="/marketplace">
          <Button variant="secondary" size="sm">← Return To Marketplace</Button>
        </Link>
      </main>
    );
  }

  const item = listing.data;
  const isAvailable = item.quantity > 0;

  return (
    <main className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between font-mono text-xs">
        <Link to="/marketplace" className="text-[#A4AE78] hover:underline flex items-center gap-1">
          ← BACK TO MARKETPLACE ARCHIVE
        </Link>
        <span className="text-[#8E9187]">LOT IDENTIFIER: {item.id}</span>
      </div>

      {message && (
        <div
          className={`p-3 rounded-sm text-xs font-mono flex items-center justify-between border ${
            message.type === 'success'
              ? 'border-[#A4AE78] bg-[#A4AE78]/15 text-[#A4AE78]'
              : 'border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53]'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="font-bold">[{message.type.toUpperCase()}]</span>
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="text-[#8E9187] hover:text-[#F3F1E9]">✕</button>
        </div>
      )}

      {/* Industrial Lot Dossier */}
      <article className="border border-[#383E36] bg-[#1E211D] rounded-sm overflow-hidden shadow-lg">
        {/* Header Ribbon */}
        <div className="bg-[#171916] border-b border-[#383E36] p-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <StatusBadge status="VERIFIED" />
              <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
                AUTHENTICATED SPECIFICATION
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
              {item.title}
            </h1>
          </div>
          <div className="text-right font-mono">
            <div className="text-3xl font-black text-[#A4AE78]">₹{item.price}</div>
            <div className="text-xs text-[#8E9187]">INR PER ALLOCATED UNIT</div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 grid gap-8 md:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-6">
            <div>
              <span className="font-mono text-xs uppercase font-bold text-[#DE8C53]">
                Item Description & Provenance
              </span>
              <p className="mt-2 text-sm text-[#F3F1E9] leading-relaxed font-sans">
                {item.description}
              </p>
            </div>

            <div className="border border-[#383E36] bg-[#171916] p-4 rounded-sm space-y-3 font-mono text-xs">
              <span className="text-[#A4AE78] font-bold uppercase block border-b border-[#2B3029] pb-2">
                Audited Warehouse Manifest Attributes
              </span>
              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="text-[#8E9187] block">ITEM NAME</span>
                  <span className="font-bold text-[#F3F1E9]">{item.inventory.product_name ?? item.title}</span>
                </div>
                <div>
                  <span className="text-[#8E9187] block">CATEGORY CLASSIFICATION</span>
                  <span className="font-bold text-[#F3F1E9]">{item.inventory.category}</span>
                </div>
                <div>
                  <span className="text-[#8E9187] block">PRODUCT CONDITION</span>
                  <span className="font-bold text-[#F3F1E9]">{item.inventory.condition}</span>
                </div>
                <div>
                  <span className="text-[#8E9187] block">EXPIRATION STATUS</span>
                  <span className="font-bold text-[#F3F1E9]">
                    {item.inventory.expiry_date
                      ? new Date(item.inventory.expiry_date).toISOString().slice(0, 10)
                      : "NON-EXPIRING"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Action / Checkout Card */}
          <div className="border border-[#383E36] bg-[#171916] p-6 rounded-sm flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center justify-between border-b border-[#2B3029] pb-3 mb-4 font-mono">
                <span className="text-xs text-[#8E9187] uppercase">Warehouse Stock</span>
                <span className="text-sm font-bold text-[#F3F1E9]">
                  {item.quantity} units available
                </span>
              </div>

              {user?.role === "BUYER" ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono font-bold uppercase text-[#D9D9D0] mb-1">
                      Purchase Reservation Quantity
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label="Order quantity"
                        type="number"
                        min={1}
                        max={item.quantity}
                        value={quantity}
                        onChange={(e) =>
                          setQuantity(Math.max(1, Math.min(item.quantity, Number(e.target.value))))
                        }
                        className="w-full rounded-sm border border-[#383E36] bg-[#1E211D] p-2 text-sm font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
                      />
                      <span className="text-xs font-mono text-[#8E9187]">max {item.quantity}</span>
                    </div>
                  </div>

                  <div className="border-t border-[#2B3029] pt-3 space-y-1 font-mono text-xs">
                    <div className="flex justify-between text-[#8E9187]">
                      <span>Subtotal ({quantity} unit{quantity > 1 ? 's' : ''}):</span>
                      <span>₹{(Number(item.price) * quantity).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-[#A4AE78] text-sm pt-1 border-t border-[#2B3029]">
                      <span>Total Reservation:</span>
                      <span>₹{(Number(item.price) * quantity).toFixed(2)} INR</span>
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    className="w-full mt-4"
                    disabled={isOrdering || !isAvailable}
                    onClick={placeOrder}
                  >
                    {isOrdering ? 'Reserving Stock...' : isAvailable ? 'Reserve Lot Now' : 'Sold Out'}
                  </Button>
                </div>
              ) : (
                <div className="p-4 bg-[#1E211D] border border-[#383E36] rounded-sm text-xs font-mono text-[#8E9187]">
                  <p className="text-[#DE8C53] font-bold">[BUYER ACCOUNT REQUIRED]</p>
                  <p className="mt-1">
                    Sign in with a registered Buyer account to reserve inventory lots and generate purchase orders.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#2B3029] text-[11px] font-mono text-[#8E9187]">
              <span>ISO SECURITY: Idempotent serial transaction protocol guarantees single allocation.</span>
            </div>
          </div>
        </div>
      </article>
    </main>
  );
}
