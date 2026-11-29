import { useState } from 'react'
import { AddInventoryForm } from '../features/inventory/AddInventoryForm'
import { InventoryTable } from '../features/inventory/InventoryTable'
import {
  useCreateInventoryItem,
  useDeleteInventoryItem,
  useInventory,
  useUpdateInventoryItem
} from '../features/inventory/hooks'
import { useAuth } from '../context/AuthContext'
import { apiUrl } from '../lib/api'
import { submitInventoryVerification } from '../features/inventory/api'
import { Button } from '../components/ui/Button'
import type { InventoryItem } from '../types/inventory'

export function InventoryPage() {
  const inventory = useInventory()
  const createItem = useCreateInventoryItem()
  const updateItem = useUpdateInventoryItem()
  const deleteItem = useDeleteInventoryItem()
  const { token } = useAuth()

  // Modal / Form state
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)

  // Verification Submission state
  const [verifyingItem, setVerifyingItem] = useState<InventoryItem | null>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [verificationNotes, setVerificationNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Edit item action
  const handleEditSubmit = async (values: any) => {
    if (!editingItem) return
    try {
      await updateItem.mutateAsync({ id: editingItem.id, input: values })
      setEditingItem(null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update inventory')
    }
  }

  // Verification submission handler
  const handleProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!verifyingItem || !proofFile) {
      setVerificationMessage({ type: 'error', text: 'Select a valid proof file (JPEG, PNG, or PDF up to 5MB).' })
      return
    }

    // MIME type check
    const allowedMime = ['image/jpeg', 'image/png', 'application/pdf']
    if (!allowedMime.includes(proofFile.type)) {
      setVerificationMessage({ type: 'error', text: 'Invalid file format. Only JPEG, PNG, or PDF documents are permitted.' })
      return
    }

    // Size check: 5MB
    if (proofFile.size > 5 * 1024 * 1024) {
      setVerificationMessage({ type: 'error', text: 'Proof file exceeds the maximum 5 MB limit.' })
      return
    }

    try {
      setUploading(true)
      setVerificationMessage(null)

      // Step 1: Upload multipart file to authorized endpoint
      const form = new FormData()
      form.append('proof', proofFile)

      const uploadRes = await fetch(apiUrl(`/api/verification/${verifyingItem.id}/proof`), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form
      })
      const uploadJson = await uploadRes.json()
      if (!uploadRes.ok || !uploadJson.success) {
        throw new Error(uploadJson.error?.message ?? 'Proof upload failed')
      }

      // Step 2: Submit verification record referencing proofKey
      const submitRes = await submitInventoryVerification(
        token!,
        verifyingItem.id,
        uploadJson.data.proofKey,
        verificationNotes || 'Proof submitted from Vendor Portal.'
      )

      setVerificationMessage({
        type: 'success',
        text: `Item submitted for verification! Rule result: ${submitRes.ruleResult}. Current status: ${submitRes.verificationStatus}.`
      })
      setProofFile(null)
      setVerificationNotes('')
      inventory.refetch()
    } catch (error) {
      setVerificationMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Verification submission failed.'
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Industrial Header Banner */}
      <section className="relative overflow-hidden border border-[#383E36] bg-[#1E211D] p-6 sm:p-8 rounded-sm shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
                INVENTORY WORKSPACE // SECTION 02
              </span>
              <span className="text-xs font-mono text-[#8E9187]">AUTH-STATUS: VERIFIED</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
              Stock Intake & Verification Station
            </h1>
            <p className="mt-1 max-w-xl text-xs font-mono text-[#8E9187]">
              Manage warehouse inventory manifests, track automatic lifecycle aging, submit proof for authentication, and prepare verified lots for circulation.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={showAddForm ? 'secondary' : 'primary'}
              onClick={() => {
                setShowAddForm(!showAddForm)
                setEditingItem(null)
              }}
            >
              {showAddForm ? '✕ Close Intake Form' : '+ Ingest New Stock'}
            </Button>
          </div>
        </div>
      </section>

      {/* Add / Edit Inventory Form */}
      {(showAddForm || editingItem) && (
        <section>
          <AddInventoryForm
            isEditing={Boolean(editingItem)}
            initialValues={
              editingItem
                ? {
                    productName: editingItem.product_name,
                    category: editingItem.category,
                    quantity: editingItem.quantity,
                    purchaseDate: editingItem.purchase_date,
                    expiryDate: editingItem.expiry_date,
                    condition: editingItem.condition,
                  }
                : undefined
            }
            onSubmit={(item) => {
              if (editingItem) {
                handleEditSubmit(item)
              } else {
                createItem.mutate(item, {
                  onSuccess: () => setShowAddForm(false)
                })
              }
            }}
            onCancel={() => {
              setShowAddForm(false)
              setEditingItem(null)
            }}
            isSubmitting={createItem.isPending || updateItem.isPending}
          />
        </section>
      )}

      {/* Proof Upload Modal / Section */}
      {verifyingItem && (
        <section className="border border-[#C77A45] bg-[#1E211D] p-6 rounded-sm shadow-xl animate-rise">
          <div className="flex items-start justify-between border-b border-[#383E36] pb-3 mb-4">
            <div>
              <span className="industrial-tag border-[#C77A45] text-[#DE8C53]">
                VERIFICATION DISPATCH // AUTHENTICATION LOT
              </span>
              <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F3F1E9] mt-1">
                Attach Proof for: {verifyingItem.product_name}
              </h2>
              <p className="text-xs font-mono text-[#8E9187] mt-0.5">
                Category: {verifyingItem.category} | Qty: {verifyingItem.quantity} units | ID: {verifyingItem.id}
              </p>
            </div>
            <button
              onClick={() => {
                setVerifyingItem(null)
                setVerificationMessage(null)
              }}
              className="text-[#8E9187] hover:text-[#F3F1E9] font-mono text-sm"
            >
              ✕ CLOSE
            </button>
          </div>

          {verificationMessage && (
            <div
              className={`mb-4 p-3 rounded-sm text-xs font-mono flex items-center gap-2 border ${
                verificationMessage.type === 'success'
                  ? 'border-[#A4AE78] bg-[#A4AE78]/15 text-[#A4AE78]'
                  : 'border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53]'
              }`}
            >
              <span className="font-bold">[{verificationMessage.type.toUpperCase()}]</span>
              <span>{verificationMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleProofSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
                Select Proof Document (Invoice, Warehouse Manifest, or Spec Sheet)
              </label>
              <div className="border border-dashed border-[#383E36] bg-[#171916] p-4 text-center rounded-sm">
                <input
                  type="file"
                  id="proof-upload"
                  aria-label="Proof document file upload"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs font-mono text-[#8E9187] file:mr-4 file:py-2 file:px-4 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-[#A4AE78] file:text-[#171916] hover:file:bg-[#BCC78E] cursor-pointer"
                />
                <p className="text-[11px] font-mono text-[#8E9187] mt-2">
                  Permitted: JPEG, PNG, PDF (Max file size: 5 MB). Uploads are stored securely in the private proof repository.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#D9D9D0] mb-1">
                Vendor Attestation & Batch Notes (Optional)
              </label>
              <textarea
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder="Include batch serials, original manufacturer provenance, or storage conditions..."
                className="w-full h-20 rounded-sm border border-[#383E36] bg-[#171916] p-3 text-xs font-mono text-[#F3F1E9] outline-none focus:border-[#A4AE78]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#383E36] pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setVerifyingItem(null)}
                disabled={uploading}
              >
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={uploading || !proofFile}>
                {uploading ? 'Transmitting & Running Rules...' : 'Submit Evidence For Verification'}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Inventory Table Display */}
      {inventory.isLoading && (
        <div className="p-12 text-center text-xs font-mono text-[#8E9187] border border-[#383E36] bg-[#1E211D]">
          SCANNING WAREHOUSE REGISTRY...
        </div>
      )}

      {inventory.isError && (
        <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
          [ERROR]: Failed to load inventory database. Verify network connection and API status.
        </div>
      )}

      {inventory.data && (
        <InventoryTable
          items={inventory.data}
          onDelete={(id) => deleteItem.mutate(id)}
          onEdit={(item) => {
            setEditingItem(item)
            setShowAddForm(false)
            window.scrollTo({ top: 120, behavior: 'smooth' })
          }}
          onVerify={(item) => {
            setVerifyingItem(item)
            setVerificationMessage(null)
          }}
          isDeleting={deleteItem.isPending}
        />
      )}
    </div>
  )
}
