import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { person3Api, type OrderRecord } from "./person3-api";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";

export function AdminReviewPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [selectedProofPreview, setSelectedProofPreview] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ id: string; decision: 'APPROVE' | 'REJECT'; productName: string } | null>(null);

  const query = useQuery({ queryKey: ["verification-queue"], queryFn: () => person3Api.getAdminQueue(token!), enabled: Boolean(token) });
  const metrics = useQuery({ queryKey: ["admin-metrics"], queryFn: () => person3Api.getAdminMetrics(token!), enabled: Boolean(token) });

  const executeDecision = async (id: string, decision: "APPROVE" | "REJECT") => {
    const reason = reasons[id]?.trim();
    if (!reason || reason.length < 5) {
      setMessage({ type: 'error', text: 'A formal decision reason of at least 5 characters is mandatory under audit rules.' });
      return;
    }
    try {
      await person3Api.reviewVerification(id, decision, reason, token!);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["verification-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-metrics"] })
      ]);
      setMessage({
        type: 'success',
        text: decision === "APPROVE"
          ? 'Verification decision logged: Item APPROVED & VERIFIED for marketplace publication.'
          : 'Verification decision logged: Item REJECTED & returned to vendor with formal reason.'
      });
      setConfirmDialog(null);
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : "Review operation failed." });
    }
  };

  const queue = query.data ?? [];

  return (
    <main className="space-y-6">
      {/* Industrial Header Banner */}
      <section className="border border-[#383E36] bg-[#1E211D] p-6 sm:p-8 rounded-sm shadow-md">
        <div className="flex items-center gap-2 mb-2">
          <span className="industrial-tag border-[#DE8C53] text-[#DE8C53]">
            SECURITY & COMPLIANCE // AUTHENTICATION DISPATCH
          </span>
          <span className="text-xs font-mono text-[#8E9187]">QUEUE-CHECK-v1.0.0</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
          Verification Queue & Operational Audit
        </h1>
        <p className="mt-1 max-w-2xl text-xs font-mono text-[#8E9187]">
          Inspect vendor-submitted provenance evidence, evaluate automated rule check results, record binding compliance decisions, and oversee circulation exceptions.
        </p>
      </section>

      {/* Admin Metrics Dashboard */}
      <section aria-label="Admin metrics">
        {metrics.isLoading ? (
          <div className="p-8 text-center text-xs font-mono text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
            COMPILING AUDIT METRICS...
          </div>
        ) : metrics.isError ? (
          <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
            Could not fetch live telemetry metrics from backend.
          </div>
        ) : metrics.data ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Card tag="METRIC-01" title="Pending Reviews">
              <p className="text-3xl font-display font-black text-[#DE8C53]">{metrics.data.pendingReviews}</p>
              <p className="text-[11px] font-mono text-[#8E9187] mt-1">Manual review required</p>
            </Card>
            <Card tag="METRIC-02" title="Published Lots">
              <p className="text-3xl font-display font-black text-[#A4AE78]">{metrics.data.publishedListings}</p>
              <p className="text-[11px] font-mono text-[#8E9187] mt-1">Active on marketplace</p>
            </Card>
            <Card tag="METRIC-03" title="Active Orders">
              <p className="text-3xl font-display font-black text-[#F3F1E9]">
                {metrics.data.orders.pending + metrics.data.orders.confirmed}
              </p>
              <p className="text-[11px] font-mono text-[#8E9187] mt-1">Pending + Confirmed</p>
            </Card>
            <Card tag="METRIC-04" title="Turnaround">
              <p className="text-2xl font-display font-bold text-[#D9D9D0]">
                {metrics.data.averageReviewHours === null ? "N/A" : `${metrics.data.averageReviewHours}h`}
              </p>
              <p className="text-[11px] font-mono text-[#8E9187] mt-1">Avg review completion</p>
            </Card>
            <Card tag="METRIC-05" title="Exceptions">
              <p className="text-3xl font-display font-black text-[#B84A39]">
                {metrics.data.exceptions.rejectedVerifications + metrics.data.exceptions.cancelledOrders}
              </p>
              <p className="text-[11px] font-mono text-[#8E9187] mt-1">Rejections & Cancels</p>
            </Card>
          </div>
        ) : null}
      </section>

      {/* Feedback Message */}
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

      {/* Proof Preview Modal */}
      {selectedProofPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="max-w-3xl w-full border border-[#383E36] bg-[#1E211D] p-6 rounded-sm space-y-4">
            <div className="flex items-center justify-between border-b border-[#383E36] pb-3">
              <span className="font-mono text-xs uppercase font-bold text-[#A4AE78]">
                SECURE EVIDENCE PREVIEW // ENCRYPTED ACCESS
              </span>
              <button
                onClick={() => setSelectedProofPreview(null)}
                className="text-xs font-mono text-[#8E9187] hover:text-[#F3F1E9]"
              >
                ✕ CLOSE
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-[#171916] p-4 border border-[#383E36]">
              {selectedProofPreview.endsWith('.pdf') || selectedProofPreview.includes('application/pdf') ? (
                <iframe src={selectedProofPreview} title="Document Preview" className="w-full h-96" />
              ) : (
                <img
                  src={selectedProofPreview}
                  alt="Verified Proof Material"
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Action Confirmation Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="max-w-md w-full border border-[#383E36] bg-[#1E211D] p-6 rounded-sm space-y-4">
            <div className="border-b border-[#383E36] pb-2">
              <span className="font-mono text-xs font-bold text-[#DE8C53] uppercase">
                [CONFIRM ACTION REQUIRED]
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F3F1E9] mt-1">
                Confirm {confirmDialog.decision === 'APPROVE' ? 'Approval' : 'Rejection'}
              </h3>
            </div>
            <p className="text-xs font-mono text-[#D9D9D0]">
              Are you certain you want to record an irreversible compliance{' '}
              <strong className={confirmDialog.decision === 'APPROVE' ? 'text-[#A4AE78]' : 'text-[#DE8C53]'}>
                {confirmDialog.decision}
              </strong>{' '}
              decision for lot: <strong>{confirmDialog.productName}</strong>?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmDialog(null)}>
                Cancel
              </Button>
              <Button
                variant={confirmDialog.decision === 'APPROVE' ? 'primary' : 'danger'}
                size="sm"
                onClick={() => executeDecision(confirmDialog.id, confirmDialog.decision)}
              >
                Confirm {confirmDialog.decision}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Queue items */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#383E36] pb-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F3F1E9]">
              Manual Review Queue
            </h2>
            <span className="industrial-tag border-[#737B55] text-[#A4AE78]">{queue.length} PENDING</span>
          </div>
        </div>

        {query.isLoading ? (
          <div className="p-12 text-center text-xs font-mono text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
            LOADING QUEUE ITEMS...
          </div>
        ) : query.isError ? (
          <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
            Could not load pending verification queue.
          </div>
        ) : queue.length === 0 ? (
          <div className="border border-dashed border-[#383E36] bg-[#1E211D] p-12 text-center rounded-sm">
            <div className="mx-auto w-10 h-10 border border-[#737B55] flex items-center justify-center font-mono text-[#A4AE78] mb-3">
              OK
            </div>
            <p className="font-display font-bold uppercase tracking-wider text-[#F3F1E9] text-base">
              Queue Clear // Zero Items Requiring Action
            </p>
            <p className="mt-1 text-xs font-mono text-[#8E9187]">
              All submitted inventory batches have been processed or automatically verified through the rule engine.
            </p>
          </div>
        ) : (
          queue.map((record) => (
            <article
              key={record.id}
              className="grid gap-6 rounded-sm border border-[#383E36] bg-[#1E211D] p-6 shadow-sm md:grid-cols-2"
            >
              {/* Left Column: Product & Rule Checks */}
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-[#F3F1E9]">
                      {record.inventory.product_name}
                    </h3>
                    <p className="text-xs font-mono text-[#8E9187] mt-0.5">
                      Category: {record.inventory.category} | Qty: {record.inventory.quantity} units | Condition: {record.inventory.condition}
                    </p>
                  </div>
                  <StatusBadge status={record.verification_status} />
                </div>

                {/* Evidence preview box */}
                <div className="border border-[#383E36] bg-[#171916] p-3 rounded-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono text-[#8E9187] uppercase">Uploaded Evidence</span>
                    <button
                      type="button"
                      onClick={() => setSelectedProofPreview(record.proof_url)}
                      className="text-[11px] font-mono text-[#A4AE78] hover:underline uppercase font-bold"
                    >
                      [Open Fullscreen]
                    </button>
                  </div>
                  <div
                    onClick={() => setSelectedProofPreview(record.proof_url)}
                    className="cursor-pointer aspect-video w-full rounded-sm overflow-hidden bg-black flex items-center justify-center border border-[#383E36]"
                  >
                    <img
                      src={record.proof_url}
                      alt={`Proof for ${record.inventory.product_name}`}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>

                {/* Rule checks audit */}
                <div className="border border-[#383E36] bg-[#171916] p-3 rounded-sm space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#DE8C53] font-bold">AUTOMATED RULE CHECKS</span>
                    <span className="text-[#8E9187]">ENGINE v{record.rule_result?.ruleVersion ?? "1.0.0"}</span>
                  </div>
                  <ul className="space-y-1.5 font-mono text-xs">
                    {record.rule_result?.checks.map((check) => (
                      <li key={check.name} className="flex items-start gap-2">
                        <span className={check.passed ? "text-[#A4AE78] font-bold" : "text-[#DE8C53] font-bold"}>
                          [{check.passed ? "PASS" : "WARN"}]
                        </span>
                        <span className={check.passed ? "text-[#D9D9D0]" : "text-[#DE8C53]"}>
                          {check.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right Column: Decision Action */}
              <div className="flex flex-col justify-between border-t md:border-t-0 md:border-l border-[#383E36] md:pl-6 pt-4 md:pt-0 space-y-4">
                <div>
                  <span className="font-mono text-xs uppercase text-[#DE8C53] font-bold">Compliance Adjudication</span>
                  <p className="text-xs font-mono text-[#8E9187] mt-1">
                    Record your review findings. The reason is persisted into immutable audit logs and communicated to the vendor.
                  </p>

                  {record.notes && (
                    <div className="mt-3 p-2 bg-[#171916] border border-[#383E36] rounded-sm text-[11px] font-mono text-[#D9D9D0]">
                      <span className="text-[#8E9187]">VENDOR NOTE:</span> {record.notes}
                    </div>
                  )}

                  <label className="block mt-4 text-xs font-mono font-bold uppercase text-[#D9D9D0]">
                    Decision Reason (Mandatory - min 5 characters)
                    <textarea
                      minLength={5}
                      required
                      placeholder="e.g. Provenance verified against certified wholesale invoice #INV-8842."
                      value={reasons[record.id] ?? ""}
                      onChange={(e) => setReasons((all) => ({ ...all, [record.id]: e.target.value }))}
                      className="mt-2 w-full h-24 rounded-sm border border-[#383E36] bg-[#171916] p-3 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-[#383E36]">
                  <Button
                    variant="primary"
                    onClick={() => {
                      if (!reasons[record.id] || reasons[record.id].trim().length < 5) {
                        setMessage({ type: 'error', text: 'Enter a decision reason of at least 5 characters first.' });
                        return;
                      }
                      setConfirmDialog({ id: record.id, decision: 'APPROVE', productName: record.inventory.product_name });
                    }}
                  >
                    ✓ Approve & Verify
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (!reasons[record.id] || reasons[record.id].trim().length < 5) {
                        setMessage({ type: 'error', text: 'Enter a decision reason of at least 5 characters first.' });
                        return;
                      }
                      setConfirmDialog({ id: record.id, decision: 'REJECT', productName: record.inventory.product_name });
                    }}
                  >
                    ✕ Reject Lot
                  </Button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </main>
  );
}

export function BuyerMarketplacePage() {
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [condition, setCondition] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const idempotencyKeys = useRef<Record<string, string>>({});

  const query = useQuery({
    queryKey: ["marketplace", search, category, condition, minPrice, maxPrice, sort, page],
    queryFn: () =>
      person3Api.getMarketplace({
        search: search || undefined,
        category: category || undefined,
        condition: condition || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sort: sort || "newest",
        page,
        pageSize: 12
      })
  });

  const listings = query.data?.items ?? [];

  const orderListing = async (listingId: string) => {
    if (!token) return;
    setBusyId(listingId);
    setMessage(null);
    const quantity = quantities[listingId] ?? 1;
    const requestKeyId = `${listingId}:${quantity}`;
    const key = idempotencyKeys.current[requestKeyId] ?? crypto.randomUUID();
    idempotencyKeys.current[requestKeyId] = key;

    try {
      const order = await person3Api.reserveListing(listingId, token, quantity, key);
      delete idempotencyKeys.current[requestKeyId];
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["marketplace"] })
      ]);
      setMessage({
        type: 'success',
        text: `Order ${order.id.slice(0, 8)} created successfully! Reserved ${quantity} unit(s). Pending vendor confirmation.`
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : "Could not place order. Retry safely."
      });
    } finally {
      setBusyId("");
    }
  };

  return (
    <main className="space-y-6">
      {/* Editorial Industrial Header */}
      <section className="border border-[#383E36] bg-[#1E211D] p-6 sm:p-8 rounded-sm shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
                AUTHENTICATED SURPLUS // CIRCULATION EXCHANGE
              </span>
              <span className="text-xs font-mono text-[#8E9187]">PROTOCOL-MKT-v2.1</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
              Verified Deadstock Marketplace
            </h1>
            <p className="mt-1 max-w-xl text-xs font-mono text-[#8E9187]">
              Procure certified industrial deadstock, verified electronics, tools, and surplus equipment. Every listing is backed by immutable proof authentication.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs text-[#8E9187]">
            <span className="text-[#DE8C53] font-bold">CIRCULATION NET</span>
            <span>•</span>
            <span>ZERO EXPIRED ITEMS</span>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-[#1E211D] p-4 border border-[#383E36] rounded-sm space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            aria-label="Search listings"
            className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
            placeholder="Search verified inventory..."
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          />
          <input
            aria-label="Filter by category"
            className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
            placeholder="Category (e.g. ELECTRONICS)"
            value={category}
            onChange={(event) => { setCategory(event.target.value); setPage(1); }}
          />
          <select
            aria-label="Filter by condition"
            className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
            value={condition}
            onChange={(event) => { setCondition(event.target.value); setPage(1); }}
          >
            <option value="">All Product Conditions</option>
            <option value="NEW">New (Unopened)</option>
            <option value="GOOD">Good Condition</option>
            <option value="DAMAGED">Damaged / Liquidation</option>
          </select>
          <select
            aria-label="Sort listings"
            className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
            value={sort}
            onChange={(event) => { setSort(event.target.value); setPage(1); }}
          >
            <option value="newest">Sort: Newly Published</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#2B3029] text-xs font-mono">
          <span className="text-[#8E9187]">Price Range (INR):</span>
          <input
            type="number"
            min="0"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => { setMinPrice(e.target.value); setPage(1); }}
            className="w-24 rounded-sm border border-[#383E36] bg-[#171916] px-2 py-1 text-xs text-[#F3F1E9] outline-none"
          />
          <span className="text-[#8E9187]">—</span>
          <input
            type="number"
            min="0"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
            className="w-24 rounded-sm border border-[#383E36] bg-[#171916] px-2 py-1 text-xs text-[#F3F1E9] outline-none"
          />
          {(search || category || condition || minPrice || maxPrice) && (
            <button
              onClick={() => {
                setSearch("");
                setCategory("");
                setCondition("");
                setMinPrice("");
                setMaxPrice("");
                setPage(1);
              }}
              className="text-[#DE8C53] hover:underline text-xs"
            >
              [Reset Filters]
            </button>
          )}
        </div>
      </section>

      {/* Role Notice */}
      {user?.role === "BUYER" && (
        <div className="p-3 bg-[#171916] border border-[#737B55] text-xs font-mono text-[#D9D9D0] flex items-center gap-2">
          <span className="text-[#A4AE78] font-bold">[BUYER NOTICE]:</span>
          <span>Placing an order immediately executes an atomic stock reservation against available inventory. Payment settlement is handled out-of-band in this prototype.</span>
        </div>
      )}

      {/* Status banner */}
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

      {/* Listings Grid */}
      {query.isLoading ? (
        <div className="p-12 text-center text-xs font-mono text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
          SCANNING MARKETPLACE LOTS...
        </div>
      ) : query.isError ? (
        <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
          Could not load marketplace listings from server.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <article
              key={listing.id}
              className="flex flex-col justify-between rounded-sm border border-[#383E36] bg-[#1E211D] p-5 shadow-sm hover:border-[#737B55] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[#2B3029] pb-3 mb-3">
                  <StatusBadge status="VERIFIED" />
                  <span className="text-[11px] font-mono text-[#8E9187]">
                    LOT-{listing.id.slice(0, 6).toUpperCase()}
                  </span>
                </div>

                <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F3F1E9]">
                  {listing.title}
                </h2>

                <p className="mt-2 text-xs font-mono text-[#D9D9D0] line-clamp-3 leading-relaxed">
                  {listing.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#8E9187]">
                  <span className="industrial-tag border-[#383E36] text-[#D9D9D0]">
                    {listing.inventory.category}
                  </span>
                  <span className="industrial-tag border-[#383E36] text-[#D9D9D0]">
                    CND: {listing.inventory.condition}
                  </span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#2B3029] space-y-3">
                <div className="flex items-baseline justify-between font-mono">
                  <div>
                    <span className="text-xl font-bold text-[#A4AE78]">₹{listing.price}</span>
                    <span className="text-[11px] text-[#8E9187] ml-1">/ unit</span>
                  </div>
                  <span className="text-xs text-[#D9D9D0]">
                    <strong className="text-[#DE8C53]">{listing.quantity}</strong> available
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/marketplace/${listing.id}`}
                    className="flex-1 text-center py-2 px-3 border border-[#383E36] bg-[#171916] hover:bg-[#282C26] hover:border-[#A4AE78] text-xs font-mono font-bold uppercase text-[#D9D9D0] rounded-sm transition-colors"
                  >
                    Inspect Lot
                  </Link>

                  {user?.role === "BUYER" && (
                    <div className="flex items-center gap-1.5">
                      <input
                        aria-label={`Quantity for ${listing.title}`}
                        type="number"
                        min={1}
                        max={listing.quantity}
                        value={quantities[listing.id] ?? 1}
                        onChange={(e) =>
                          setQuantities((all) => ({
                            ...all,
                            [listing.id]: Math.max(1, Math.min(listing.quantity, Number(e.target.value)))
                          }))
                        }
                        className="w-14 rounded-sm border border-[#383E36] bg-[#171916] px-2 py-1.5 text-xs font-mono text-[#F3F1E9] outline-none"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyId === listing.id || listing.quantity < 1}
                        onClick={() => orderListing(listing.id)}
                      >
                        {busyId === listing.id ? "Reserving..." : "Reserve"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!query.isLoading && !query.isError && listings.length === 0 && (
        <div className="border border-dashed border-[#383E36] bg-[#1E211D] p-12 text-center rounded-sm">
          <p className="font-display font-bold uppercase tracking-wider text-[#F3F1E9] text-base">
            No Verified Surplus Matches Search Criteria
          </p>
          <p className="mt-1 text-xs font-mono text-[#8E9187]">
            Try adjusting price ranges, categories, or clearing search keywords.
          </p>
        </div>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#8E9187] p-3 bg-[#1E211D] border border-[#383E36] rounded-sm">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          ← Previous
        </Button>
        <span>
          Page {query.data?.page ?? page} · {query.data?.total ?? 0} listings in circulation
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={page * (query.data?.pageSize ?? 12) >= (query.data?.total ?? 0)}
          onClick={() => setPage((p) => p + 1)}
        >
          Next →
        </Button>
      </div>
    </main>
  );
}

export function VendorListingsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [inventoryId, setInventoryId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [edits, setEdits] = useState<Record<string, { price: string; quantity: string }>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const listings = useQuery({ queryKey: ["vendor-listings"], queryFn: () => person3Api.getMyListings(token!), enabled: Boolean(token) });
  const stock = useQuery({ queryKey: ["eligible-inventory"], queryFn: () => person3Api.getEligibleInventory(token!), enabled: Boolean(token) });

  const refresh = async () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["vendor-listings"] }),
      queryClient.invalidateQueries({ queryKey: ["eligible-inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["marketplace"] }),
      queryClient.invalidateQueries({ queryKey: ["inventory"] })
    ]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setIsSubmitting(true);
    try {
      await person3Api.createListing(
        { inventoryId, title, description, price: Number(price), quantity: Number(quantity) },
        token!
      );
      setTitle("");
      setDescription("");
      setPrice("");
      setQuantity("");
      setInventoryId("");
      await refresh();
      setMessage({ type: 'success', text: "Verified listing published successfully to the marketplace!" });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : "Could not create listing." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const changeStatus = async (listingId: string, status: "DRAFT" | "PUBLISHED") => {
    try {
      await person3Api.updateListing(listingId, { listing_status: status }, token!);
      await refresh();
      setMessage({
        type: 'success',
        text: status === "DRAFT" ? "Listing paused (withdrawn from public marketplace)." : "Listing published to active marketplace."
      });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : "Could not update listing state." });
    }
  };

  const saveEdit = async (listingId: string, current: { price: string | number; quantity: number }) => {
    const edit = edits[listingId] ?? { price: String(current.price), quantity: String(current.quantity) };
    try {
      await person3Api.updateListing(listingId, { price: Number(edit.price), quantity: Number(edit.quantity) }, token!);
      await refresh();
      setMessage({ type: 'success', text: "Listing details updated successfully." });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : "Could not update listing details." });
    }
  };

  const withdraw = async (listingId: string) => {
    if (!window.confirm("Are you sure you want to withdraw this listing completely? Stock will be de-allocated.")) return;
    try {
      await person3Api.withdrawListing(listingId, token!);
      await refresh();
      setMessage({ type: 'success', text: "Listing withdrawn and allocated stock returned to inventory." });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : "Could not withdraw listing." });
    }
  };

  const selectedStock = stock.data?.find((item) => item.id === inventoryId);

  return (
    <main className="space-y-6">
      {/* Industrial Header */}
      <section className="border border-[#383E36] bg-[#1E211D] p-6 sm:p-8 rounded-sm shadow-md">
        <div className="flex items-center gap-2 mb-2">
          <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
            MARKETPLACE CIRCULATION // VENDOR DISPATCH
          </span>
          <span className="text-xs font-mono text-[#8E9187]">PROTOCOL-LST-1.4</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
          Manage Verified Resale Listings
        </h1>
        <p className="mt-1 max-w-2xl text-xs font-mono text-[#8E9187]">
          Publish verified deadstock batches to the public buyer marketplace, modulate allocated stock quotas, pause active lots, or withdraw listings.
        </p>
      </section>

      {/* Status banner */}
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

      {/* Create Listing Form */}
      <form onSubmit={create} className="border border-[#383E36] bg-[#1E211D] p-6 rounded-sm shadow-sm space-y-4">
        <div className="border-b border-[#2B3029] pb-3">
          <div className="flex items-center gap-2">
            <span className="industrial-tag border-[#DE8C53] text-[#DE8C53]">PUB-01 // NEW OFFER</span>
            <h2 className="font-display text-lg font-bold uppercase text-[#F3F1E9]">
              Publish Verified Stock to Marketplace
            </h2>
          </div>
          <p className="text-xs font-mono text-[#8E9187] mt-0.5">
            Only items with VERIFIED status and available non-allocated inventory are eligible.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
              Select Verified Inventory Lot
            </label>
            <select
              required
              className="w-full rounded-sm border border-[#383E36] bg-[#171916] p-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
              value={inventoryId}
              onChange={(e) => {
                const id = e.target.value;
                setInventoryId(id);
                const item = stock.data?.find((candidate) => candidate.id === id);
                setQuantity(item ? String(item.available_quantity) : "");
                if (item && !title) setTitle(`Surplus: ${item.product_name}`);
              }}
            >
              <option value="">-- Choose eligible verified item --</option>
              {(stock.data ?? [])
                .filter((item) => item.available_quantity > 0)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.product_name} · [{item.category}] · {item.available_quantity} available units ({item.condition})
                  </option>
                ))}
            </select>
            {stock.data && stock.data.filter((item) => item.available_quantity > 0).length === 0 && (
              <p className="text-[11px] font-mono text-[#DE8C53] mt-1">
                Notice: No items currently meet listing eligibility. Items must be verified by admin or rule checks with non-zero available quantity.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
              Public Listing Title
            </label>
            <input
              required
              minLength={3}
              maxLength={120}
              placeholder="e.g. Industrial Surplus Hydraulic Fittings"
              className="w-full rounded-sm border border-[#383E36] bg-[#171916] p-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
                Unit Price (INR)
              </label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                placeholder="₹ 0.00"
                className="w-full rounded-sm border border-[#383E36] bg-[#171916] p-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
                Allocated Quantity
              </label>
              <input
                required
                type="number"
                min="1"
                max={selectedStock?.available_quantity}
                placeholder="Qty"
                className="w-full rounded-sm border border-[#383E36] bg-[#171916] p-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
              Commercial Description & Specifications (Min 10 characters)
            </label>
            <textarea
              required
              minLength={10}
              maxLength={2000}
              placeholder="Detail technical specifications, packaging condition, batch authenticity, and resale warranty terms..."
              className="w-full h-24 rounded-sm border border-[#383E36] bg-[#171916] p-3 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#2B3029]">
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || !inventoryId || !selectedStock || selectedStock.available_quantity < 1}
          >
            {isSubmitting ? "Publishing Lot..." : "Publish Verified Listing"}
          </Button>
        </div>
      </form>

      {/* Your Listings List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#383E36] pb-2">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F3F1E9]">
            Active & Paused Listings
          </h2>
          <span className="text-xs font-mono text-[#8E9187]">
            {listings.data?.length ?? 0} TOTAL LISTINGS
          </span>
        </div>

        {listings.isLoading ? (
          <div className="p-12 text-center text-xs font-mono text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
            SCANNING VENDOR LISTINGS...
          </div>
        ) : listings.isError ? (
          <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
            Could not retrieve listings.
          </div>
        ) : (listings.data ?? []).length === 0 ? (
          <div className="border border-dashed border-[#383E36] bg-[#1E211D] p-12 text-center rounded-sm">
            <div className="mx-auto w-10 h-10 border border-[#737B55] flex items-center justify-center font-mono text-[#A4AE78] mb-3">
              00
            </div>
            <p className="font-display font-bold uppercase tracking-wider text-[#F3F1E9] text-base">
              No Listings Published Yet
            </p>
            <p className="mt-1 text-xs font-mono text-[#8E9187]">
              Submit deadstock inventory for verification first; verified stock will unlock above for marketplace listing.
            </p>
          </div>
        ) : (
          listings.data!.map((listing) => {
            const edit = edits[listing.id] ?? {
              price: String(listing.price),
              quantity: String(listing.quantity)
            };

            return (
              <article
                key={listing.id}
                className="border border-[#383E36] bg-[#1E211D] p-5 sm:p-6 rounded-sm shadow-sm space-y-4 hover:border-[#737B55] transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3029] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-bold uppercase text-[#F3F1E9]">
                        {listing.title}
                      </h3>
                      <span className="text-[10px] font-mono text-[#8E9187]">ID: {listing.id.slice(0, 8)}</span>
                    </div>
                    <p className="text-xs font-mono text-[#8E9187] mt-0.5">
                      Base Inventory: {listing.inventory.product_name ?? listing.inventory.category} · Condition: {listing.inventory.condition}
                    </p>
                  </div>
                  <StatusBadge status={listing.listing_status ?? "DRAFT"} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-mono text-[#8E9187] uppercase mb-1">
                      Price per Unit (INR)
                    </label>
                    <input
                      aria-label={`Price for ${listing.title}`}
                      type="number"
                      min="0"
                      step="0.01"
                      className="w-full rounded-sm border border-[#383E36] bg-[#171916] p-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
                      value={edit.price}
                      onChange={(e) =>
                        setEdits((all) => ({
                          ...all,
                          [listing.id]: { ...edit, price: e.target.value }
                        }))
                      }
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-[#8E9187] uppercase mb-1">
                      Available Stock Quota
                    </label>
                    <input
                      aria-label={`Quantity for ${listing.title}`}
                      type="number"
                      min="1"
                      className="w-full rounded-sm border border-[#383E36] bg-[#171916] p-2 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
                      value={edit.quantity}
                      onChange={(e) =>
                        setEdits((all) => ({
                          ...all,
                          [listing.id]: { ...edit, quantity: e.target.value }
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2B3029]">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void saveEdit(listing.id, listing)}
                    >
                      Save Parameters
                    </Button>
                    {listing.listing_status === "PUBLISHED" ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void changeStatus(listing.id, "DRAFT")}
                      >
                        Pause Listing
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void changeStatus(listing.id, "PUBLISHED")}
                      >
                        Publish Listing
                      </Button>
                    )}
                  </div>

                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void withdraw(listing.id)}
                  >
                    Withdraw Listing
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </section>
    </main>
  );
}

function OrderActions({ order, onAction }: { order: OrderRecord; onAction: (orderId: string, action: "confirm" | "cancel" | "fulfill") => Promise<void> }) {
  const { user } = useAuth();
  const actions: Array<"confirm" | "cancel" | "fulfill"> = [];
  if (order.status === "PENDING" && user?.role === "VENDOR") actions.push("confirm");
  if ((order.status === "PENDING" || order.status === "CONFIRMED") && (user?.role === "BUYER" || user?.role === "VENDOR")) actions.push("cancel");
  if (order.status === "CONFIRMED" && user?.role === "VENDOR") actions.push("fulfill");
  if (!actions.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <Button
          key={action}
          variant={action === 'cancel' ? 'danger' : action === 'fulfill' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => void onAction(order.id, action)}
        >
          {action === 'confirm' ? 'Confirm Reservation' : action === 'cancel' ? 'Cancel Order & Release Stock' : 'Mark Fulfilled'}
        </Button>
      ))}
    </div>
  );
}

export function OrdersPage() {
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const orders = useQuery({ queryKey: ["orders"], queryFn: () => person3Api.getOrders(token!), enabled: Boolean(token) });
  const metrics = useQuery({ queryKey: ["vendor-order-metrics"], queryFn: () => person3Api.getVendorOrderMetrics(token!), enabled: Boolean(token && user?.role === "VENDOR") });

  const act = async (orderId: string, action: "confirm" | "cancel" | "fulfill") => {
    setMessage(null);
    try {
      if (action === "confirm") await person3Api.confirmOrder(orderId, token!);
      else if (action === "cancel") await person3Api.cancelOrder(orderId, token!);
      else await person3Api.fulfillOrder(orderId, token!);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["vendor-order-metrics"] }),
        queryClient.invalidateQueries({ queryKey: ["marketplace"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory"] })
      ]);
      setMessage({
        type: 'success',
        text: `Order ${orderId.slice(0, 8)} ${action}ed successfully.`
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : "Order operation failed."
      });
    }
  };

  return (
    <main className="space-y-6">
      {/* Industrial Header */}
      <section className="border border-[#383E36] bg-[#1E211D] p-6 sm:p-8 rounded-sm shadow-md">
        <div className="flex items-center gap-2 mb-2">
          <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
            LOGISTICS & DISPATCH // ORDER TELEMETRY
          </span>
          <span className="text-xs font-mono text-[#8E9187]">PROTOCOL-ORD-2.0</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
          {user?.role === "VENDOR" ? "Vendor Order Management & Stock Movement" : "Buyer Order History & Reservations"}
        </h1>
        <p className="mt-1 max-w-2xl text-xs font-mono text-[#8E9187]">
          Every order creation executes serializable stock reservation. Cancelling an order automatically restores available inventory and records an audited stock release.
        </p>
      </section>

      {/* Vendor Fulfilled Revenue Telemetry */}
      {user?.role === "VENDOR" && (
        <section className="grid gap-3 sm:grid-cols-2">
          <Card tag="REVENUE-01" title="Fulfilled Orders Count">
            <p className="text-3xl font-display font-black text-[#A4AE78]">{metrics.data?.fulfilledOrderCount ?? 0}</p>
            <p className="text-[11px] font-mono text-[#8E9187] mt-1">Confirmed & completely dispatched</p>
          </Card>
          <Card tag="REVENUE-02" title="Fulfilled Realized Value">
            <p className="text-3xl font-display font-black text-[#F3F1E9]">₹{metrics.data?.fulfilledRevenueINR ?? "0.00"} <span className="text-xs font-mono text-[#8E9187]">INR</span></p>
            <p className="text-[11px] font-mono text-[#8E9187] mt-1">Sum of strictly fulfilled orders</p>
          </Card>
        </section>
      )}

      {/* Feedback banner */}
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

      {/* Orders List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#383E36] pb-2">
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#F3F1E9]">
            Order Registry
          </h2>
          <span className="text-xs font-mono text-[#8E9187]">
            {orders.data?.length ?? 0} TOTAL RECORDS
          </span>
        </div>

        {orders.isLoading ? (
          <div className="p-12 text-center text-xs font-mono text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
            SCANNING ORDER REGISTRY...
          </div>
        ) : orders.isError ? (
          <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
            Could not retrieve order logs from server.
          </div>
        ) : (orders.data ?? []).length === 0 ? (
          <div className="border border-dashed border-[#383E36] bg-[#1E211D] p-12 text-center rounded-sm">
            <div className="mx-auto w-10 h-10 border border-[#737B55] flex items-center justify-center font-mono text-[#A4AE78] mb-3">
              00
            </div>
            <p className="font-display font-bold uppercase tracking-wider text-[#F3F1E9] text-base">
              No Recorded Orders Found
            </p>
            <p className="mt-1 text-xs font-mono text-[#8E9187]">
              Browse the marketplace and reserve inventory lots to generate order dispatch manifests.
            </p>
          </div>
        ) : (
          orders.data!.map((order) => (
            <article
              key={order.id}
              className="border border-[#383E36] bg-[#1E211D] p-5 sm:p-6 rounded-sm shadow-sm space-y-4 hover:border-[#737B55] transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3029] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-bold uppercase text-[#F3F1E9]">
                      ORDER // {order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span className="text-[10px] font-mono text-[#8E9187]">ID: {order.id}</span>
                  </div>
                  <p className="text-xs font-mono text-[#8E9187] mt-0.5">
                    Recorded: {new Date(order.created_at).toLocaleString()}
                    {order.fulfilled_at && (
                      <span className="text-[#A4AE78] ml-2">
                        • Fulfilled: {new Date(order.fulfilled_at).toLocaleDateString()}
                      </span>
                    )}
                    {order.cancelled_at && (
                      <span className="text-[#DE8C53] ml-2">
                        • Cancelled: {new Date(order.cancelled_at).toLocaleDateString()}
                      </span>
                    )}
                  </p>
                </div>
                <StatusBadge status={order.status} />
              </div>

              {/* Order Items Snapshots */}
              <div className="bg-[#171916] border border-[#383E36] p-4 rounded-sm space-y-2">
                <span className="text-[11px] font-mono text-[#8E9187] uppercase block border-b border-[#2B3029] pb-1">
                  Snapshotted Order Items
                </span>
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center gap-2">
                      <span className="text-[#A4AE78] font-bold">{item.quantity}×</span>
                      <span className="text-[#F3F1E9]">{item.listing_title_snapshot}</span>
                      <span className="text-[#8E9187] text-[11px]">({item.product_name_snapshot})</span>
                    </div>
                    <span className="text-[#D9D9D0]">₹{item.unit_price} each</span>
                  </div>
                ))}
              </div>

              {/* Order Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="font-mono">
                  <span className="text-xs text-[#8E9187] block uppercase">Total Transaction Amount</span>
                  <span className="text-xl font-bold text-[#A4AE78]">
                    ₹{order.total} <span className="text-xs text-[#8E9187] font-normal">{order.currency}</span>
                  </span>
                </div>
                <OrderActions order={order} onAction={act} />
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  );
}
