export type RuleResult = "PASS" | "REJECT" | "MANUAL_REVIEW";
export type VerificationStatus = "PENDING" | "RULE_CHECK" | "PASS" | "REJECT" | "MANUAL_REVIEW" | "VERIFIED";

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
  title: string;
  description: string;
  price: number | string;
  quantity: number;
  inventory: { category: string; condition: string; expiry_date: string | null };
}

export interface Page<T> { items: T[]; page: number; pageSize: number; total: number }

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

async function request<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: { ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options?.headers }
  });
  const json = response.status === 204 ? { data: undefined } : await response.json();
  if (!response.ok) throw new Error(json.error?.message ?? "Request failed");
  return json.data;
}

export const person3Api = {
  getAdminQueue: (token: string) => request<VerificationRecord[]>("/api/verification/admin/queue", token),
  reviewVerification: (verificationId: string, decision: "APPROVE" | "REJECT", reason: string, token: string) =>
    request<VerificationRecord>(`/api/verification/${verificationId}/review`, token, { method: "PATCH", body: JSON.stringify({ decision, reason }) }),
  getMarketplace: (params: { search?: string; category?: string; condition?: string; minPrice?: number; maxPrice?: number; sort?: string; page?: number; pageSize?: number } = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== "").map(([key, value]) => [key, String(value)]));
    return request<Page<MarketplaceListing>>(`/api/listings/marketplace?${query}`);
  },
  reserveListing: (listingId: string, token: string, quantity: number) => request<{ orderId: string; message: string }>(`/api/listings/${listingId}/reserve`, token, { method: "POST", body: JSON.stringify({ quantity }) })
};
