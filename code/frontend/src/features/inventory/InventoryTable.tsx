import { useState } from 'react'
import type { InventoryItem } from '../../types/inventory'
import { Button } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/StatusBadge'

interface InventoryTableProps {
  items: InventoryItem[]
  onDelete: (id: string) => void
  onEdit?: (item: InventoryItem) => void
  onVerify?: (item: InventoryItem) => void
  isDeleting?: boolean
}

function formatDate(value: string | Date): string {
  return new Date(value).toISOString().slice(0, 10)
}

export function InventoryTable({ items, onDelete, onEdit, onVerify, isDeleting }: InventoryTableProps) {
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterCondition, setFilterCondition] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [sortField, setSortField] = useState<'product_name' | 'quantity' | 'purchase_date' | 'status'>('purchase_date')
  const [sortAsc, setSortAsc] = useState(false)
  const [page, setPage] = useState(1)
  const pageSize = 8

  // Unique categories for filter
  const categories = Array.from(new Set(items.map((i) => i.category))).filter(Boolean)

  // Filtered & Sorted
  const filteredItems = items.filter((item) => {
    if (search && !item.product_name.toLowerCase().includes(search.toLowerCase()) && !item.category.toLowerCase().includes(search.toLowerCase())) {
      return false
    }
    if (filterCategory && item.category !== filterCategory) return false
    if (filterCondition && item.condition !== filterCondition) return false
    if (filterStatus && item.status !== filterStatus) return false
    return true
  })

  filteredItems.sort((a, b) => {
    let comparison = 0
    if (sortField === 'product_name') comparison = a.product_name.localeCompare(b.product_name)
    else if (sortField === 'quantity') comparison = a.quantity - b.quantity
    else if (sortField === 'purchase_date') comparison = new Date(a.purchase_date).getTime() - new Date(b.purchase_date).getTime()
    else if (sortField === 'status') comparison = a.status.localeCompare(b.status)
    return sortAsc ? comparison : -comparison
  })

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize))
  const paginatedItems = filteredItems.slice((page - 1) * pageSize, page * pageSize)

  if (items.length === 0) {
    return (
      <div className="border border-dashed border-[#383E36] bg-[#1E211D] p-12 text-center rounded-sm">
        <div className="mx-auto w-10 h-10 border border-[#737B55] flex items-center justify-center font-mono text-[#A4AE78] mb-3">
          00
        </div>
        <p className="font-display font-bold uppercase tracking-wider text-[#F3F1E9] text-base">
          No Inventory Manifests Found
        </p>
        <p className="mt-1 text-xs font-mono text-[#8E9187]">
          Add your first stock batch above to begin lifecycle tracking and deadstock detection.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 bg-[#1E211D] p-3 border border-[#383E36] rounded-sm">
        <input
          type="text"
          placeholder="Filter by product name or SKU..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-1.5 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
        />

        <select
          value={filterCategory}
          onChange={(e) => { setFilterCategory(e.target.value); setPage(1) }}
          className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-1.5 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
        >
          <option value="">All Categories ({categories.length})</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={filterCondition}
          onChange={(e) => { setFilterCondition(e.target.value); setPage(1) }}
          className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-1.5 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
        >
          <option value="">All Conditions</option>
          <option value="NEW">New</option>
          <option value="GOOD">Good</option>
          <option value="DAMAGED">Damaged</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1) }}
          className="rounded-sm border border-[#383E36] bg-[#171916] px-3 py-1.5 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
        >
          <option value="">All Lifecycle States</option>
          <option value="ACTIVE">Active (Current)</option>
          <option value="AGING">Aging (30d+)</option>
          <option value="DEADSTOCK_FLAGGED">Deadstock Flagged</option>
          <option value="SUBMITTED_FOR_VERIFICATION">In Verification</option>
        </select>
      </div>

      {/* Industrial Stock Table */}
      <div className="overflow-x-auto border border-[#383E36] bg-[#1E211D] rounded-sm shadow-sm">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="border-b border-[#383E36] bg-[#171916] text-[#8E9187] uppercase tracking-wider text-[11px]">
              <th className="px-4 py-3 font-semibold cursor-pointer hover:text-[#A4AE78]" onClick={() => { setSortField('product_name'); setSortAsc(!sortAsc) }}>
                Product Manifest {sortField === 'product_name' && (sortAsc ? '▲' : '▼')}
              </th>
              <th className="px-3 py-3 font-semibold">Category</th>
              <th className="px-3 py-3 font-semibold cursor-pointer hover:text-[#A4AE78]" onClick={() => { setSortField('quantity'); setSortAsc(!sortAsc) }}>
                Qty {sortField === 'quantity' && (sortAsc ? '▲' : '▼')}
              </th>
              <th className="px-3 py-3 font-semibold">Condition</th>
              <th className="px-3 py-3 font-semibold cursor-pointer hover:text-[#A4AE78]" onClick={() => { setSortField('purchase_date'); setSortAsc(!sortAsc) }}>
                Intake / Expiry {sortField === 'purchase_date' && (sortAsc ? '▲' : '▼')}
              </th>
              <th className="px-4 py-3 font-semibold cursor-pointer hover:text-[#A4AE78]" onClick={() => { setSortField('status'); setSortAsc(!sortAsc) }}>
                Lifecycle Telemetry {sortField === 'status' && (sortAsc ? '▲' : '▼')}
              </th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2B3029]">
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-[#8E9187]">
                  No inventory records match the applied criteria.
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                const isUnderReview = item.status === 'SUBMITTED_FOR_VERIFICATION'
                const isDeadstock = item.status === 'DEADSTOCK_FLAGGED'

                return (
                  <tr key={item.id} className="hover:bg-[#282C26]/60 transition-colors" data-status={item.status}>
                    <td className="px-4 py-3">
                      <div className="font-sans font-bold text-sm text-[#F3F1E9]">{item.product_name}</div>
                      <div className="text-[10px] text-[#8E9187] font-mono mt-0.5">ID: {item.id.slice(0, 8)}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="industrial-tag border-[#383E36] text-[#D9D9D0]">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-bold text-sm text-[#A4AE78]">
                      {item.quantity} <span className="text-[10px] text-[#8E9187] font-normal">units</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-xs text-[#D9D9D0]">{item.condition}</span>
                    </td>
                    <td className="px-3 py-3 text-[11px] text-[#8E9187]">
                      <div>IN: {formatDate(item.purchase_date)}</div>
                      {item.expiry_date && (
                        <div className="text-[#DE8C53]">EXP: {formatDate(item.expiry_date)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                      <p className="mt-1 text-[10px] text-[#8E9187] leading-tight max-w-xs">
                        {item.lifecycle?.reason}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {isDeadstock && onVerify && (
                          <Button
                            type="button"
                            variant="accent"
                            size="sm"
                            onClick={() => onVerify(item)}
                          >
                            Verify
                          </Button>
                        )}
                        {onEdit && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isUnderReview}
                            onClick={() => onEdit(item)}
                          >
                            Edit
                          </Button>
                        )}
                        {deleteConfirmId === item.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              disabled={isDeleting}
                              onClick={() => {
                                onDelete(item.id)
                                setDeleteConfirmId(null)
                              }}
                            >
                              Confirm
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setDeleteConfirmId(null)}
                            >
                              ✕
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={isDeleting || isUnderReview}
                            onClick={() => setDeleteConfirmId(item.id)}
                          >
                            Del
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#8E9187] p-2 bg-[#1E211D] border border-[#383E36] rounded-sm">
        <div>
          Showing {filteredItems.length === 0 ? 0 : (page - 1) * pageSize + 1} -{' '}
          {Math.min(page * pageSize, filteredItems.length)} of {filteredItems.length} records
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Prev
          </Button>
          <span>Page {page} of {totalPages}</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next →
          </Button>
        </div>
      </div>
    </div>
  )
}
