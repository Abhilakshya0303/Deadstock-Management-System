import { apiRequest } from '../../lib/api'
import type { InventoryItem, NewInventoryItem } from '../../types/inventory'

export interface InventoryQueryParams {
  page?: number
  pageSize?: number
  category?: string
}

export interface PaginatedInventoryResponse {
  items: InventoryItem[]
  total: number
  page: number
  pageSize: number
}

export async function listInventory(token: string, params?: InventoryQueryParams): Promise<InventoryItem[]> {
  const query = new URLSearchParams()
  if (params?.page) query.set('page', String(params.page))
  if (params?.pageSize) query.set('pageSize', String(params.pageSize))
  if (params?.category) query.set('category', params.category)

  const queryString = query.toString()
  const path = queryString ? `/api/inventory?${queryString}` : '/api/inventory'

  // Note: Backend returns either InventoryItem[] or { success: true, data: InventoryItem[], meta: { total... } }
  return apiRequest<InventoryItem[]>(path, { token })
}

export function listAgingInventory(token: string): Promise<InventoryItem[]> {
  return apiRequest('/api/inventory/aging', { token })
}

export function listDeadstockInventory(token: string): Promise<InventoryItem[]> {
  return apiRequest('/api/inventory/deadstock', { token })
}

export function getInventoryItem(token: string, id: string): Promise<InventoryItem> {
  return apiRequest(`/api/inventory/${id}`, { token })
}

export function createInventoryItem(token: string, input: NewInventoryItem): Promise<InventoryItem> {
  return apiRequest('/api/inventory', {
    method: 'POST',
    token,
    body: JSON.stringify(input),
  })
}

export function updateInventoryItem(
  token: string,
  id: string,
  input: Partial<NewInventoryItem>
): Promise<InventoryItem> {
  return apiRequest(`/api/inventory/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(input),
  })
}

export function deleteInventoryItem(token: string, id: string): Promise<void> {
  return apiRequest(`/api/inventory/${id}`, { method: 'DELETE', token })
}

export interface VerificationSubmissionResult {
  verificationId: string
  inventoryId: string
  ruleVersion: string
  ruleResult: 'PASS' | 'REJECT' | 'MANUAL_REVIEW'
  verificationStatus: string
  checks: Array<{ name: string; passed: boolean; message: string }>
}

export async function uploadProofFile(token: string, inventoryId: string, file: File): Promise<{ proofKey: string }> {
  const formData = new FormData()
  formData.append('proof', file)

  const res = await fetch(`/api/verification/${inventoryId}/proof`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  })
  const json = await res.json()
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message ?? 'Proof upload failed')
  }
  return json.data
}

export function submitInventoryVerification(
  token: string,
  inventoryId: string,
  proofKey: string,
  notes?: string
): Promise<VerificationSubmissionResult> {
  return apiRequest(`/api/verification/${inventoryId}/submit`, {
    method: 'POST',
    token,
    body: JSON.stringify({ proofKey, notes })
  })
}

export function getAuthorizedProofViewUrl(token: string, verificationId: string): Promise<{ proofUrl: string; expiresInSeconds: number }> {
  return apiRequest(`/api/verification/${verificationId}/proof`, { token })
}
