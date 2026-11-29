import { apiUrl } from "../../lib/api";

export type RuleResult = "PASS" | "REJECT" | "MANUAL_REVIEW";
export type VerificationStatus = "PENDING" | "RULE_CHECK" | "PASS" | "REJECT" | "MANUAL_REVIEW" | "VERIFIED";
export type OrderStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "FULFILLED";

export interface VerificationRecord {
  id: string;
  inventory_id: string;
  submitted_by: string;
  proof_url: string;
  verification_status: VerificationStatus;
  rule_result: { ruleVersion: string; decision: RuleResult; checks: { name: string; passed: boolean; message: string }[] } | null;
  notes: string | null;
  submitted_at: string;
  inventory: { product_name: string; category: string; quantity: number; condition: string; vendor_id: string };
}

export interface MarketplaceListing {
  id: string;
  inventory_id?: string;
  listing_status?: "DRAFT" | "PUBLISHED" | "SOLD" | "VERIFIED" | "PENDING_VERIFICATION";
  title: string;
  description: string;
  price: number | string;
  quantity: number;
  inventory: { product_name?: string; category: string; condition: string; expiry_date: string | null };
}

export interface EligibleInventory {
  id: string;
  product_name: string;
  category: string;
  condition: string;
  available_quantity: number;
}

export interface Page<T> { items: T[]; page: number; pageSize: number; total: number }

export interface OrderRecord {
  id: string;
  status: OrderStatus;
  currency: string;
  total: string | number;
  created_at: string;
  fulfilled_at?: string | null;
  cancelled_at?: string | null;
  items: { id: string; quantity: number; unit_price: string | number; product_name_snapshot: string; listing_title_snapshot: string }[];
}

export interface AdminMetrics {
  pendingReviews: number;
  averageReviewHours: number | null;
  publishedListings: number;
  orders: { pending: number; confirmed: number; cancelled: number; fulfilled: number };
  exceptions: { rejectedVerifications: number; cancelledOrders: number };
}

async function request<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...options,
    headers: { ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options?.headers }
  });
  const json = response.status === 204 ? { data: undefined } : await response.json();
  if (!response.ok) throw new Error(json.error?.message ?? "Request failed");
  return json.data;
}

export const person3Api = {
  getAdminMetrics: (token: string) => request<AdminMetrics>("/api/verification/admin/metrics", token),
  getAdminQueue: (token: string) => request<VerificationRecord[]>("/api/verification/admin/queue", token),
  reviewVerification: (verificationId: string, decision: "APPROVE" | "REJECT", reason: string, token: string) =>
    request<VerificationRecord>(`/api/verification/${verificationId}/review`, token, { method: "PATCH", body: JSON.stringify({ decision, reason }) }),
  getMarketplace: (params: { search?: string; category?: string; condition?: string; minPrice?: number; maxPrice?: number; sort?: string; page?: number; pageSize?: number } = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== "").map(([key, value]) => [key, String(value)]));
    return request<Page<MarketplaceListing>>(`/api/listings/marketplace?${query}`);
  },
  getListing: (listingId: string) => request<MarketplaceListing>(`/api/listings/${listingId}`),
  getMyListings: (token: string) => request<MarketplaceListing[]>("/api/listings/mine", token),
  getEligibleInventory: (token: string) => request<EligibleInventory[]>("/api/listings/eligible-inventory", token),
  createListing: (input: { inventoryId: string; title: string; description: string; price: number; quantity: number }, token: string) =>
    request<MarketplaceListing>("/api/listings", token, { method: "POST", body: JSON.stringify(input) }),
  updateListing: (listingId: string, input: { listing_status?: "DRAFT" | "PUBLISHED"; price?: number; quantity?: number }, token: string) =>
    request<MarketplaceListing>(`/api/listings/${listingId}`, token, { method: "PATCH", body: JSON.stringify(input) }),
  withdrawListing: (listingId: string, token: string) => request<void>(`/api/listings/${listingId}`, token, { method: "DELETE" }),
  reserveListing: (listingId: string, token: string, quantity: number, idempotencyKey: string) =>
    request<OrderRecord>("/api/orders", token, { method: "POST", headers: { "Idempotency-Key": idempotencyKey }, body: JSON.stringify({ listingId, quantity }) }),
  getOrders: (token: string) => request<OrderRecord[]>("/api/orders", token),
  getVendorOrderMetrics: (token: string) => request<{ fulfilledOrderCount: number; fulfilledRevenueINR: string }>("/api/orders/vendor/metrics", token),
  confirmOrder: (orderId: string, token: string) => request<OrderRecord>(`/api/orders/${orderId}/confirm`, token, { method: "PATCH" }),
  cancelOrder: (orderId: string, token: string) => request<OrderRecord>(`/api/orders/${orderId}/cancel`, token, { method: "PATCH" }),
  fulfillOrder: (orderId: string, token: string) => request<OrderRecord>(`/api/orders/${orderId}/fulfill`, token, { method: "PATCH" })
};
