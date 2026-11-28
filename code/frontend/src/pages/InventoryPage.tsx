import { AddInventoryForm } from '../features/inventory/AddInventoryForm'
import { InventoryTable } from '../features/inventory/InventoryTable'
import { useCreateInventoryItem, useDeleteInventoryItem, useInventory } from '../features/inventory/hooks'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'

export function InventoryPage() {
  const inventory = useInventory()
  const createItem = useCreateInventoryItem()
  const deleteItem = useDeleteInventoryItem()
  const { token } = useAuth()
  const [submittingId, setSubmittingId] = useState('')
  const [submissionMessage, setSubmissionMessage] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const submitForVerification = async () => {
    if (!submittingId || !proofFile) { setSubmissionMessage('Select inventory and attach a JPEG, PNG, or PDF proof file (up to 5 MB).'); return }
    try {
      setUploading(true)
      const form = new FormData()
      form.append('proof', proofFile)
      const uploadResponse = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'}/api/verification/${submittingId}/proof`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
      const uploadJson = await uploadResponse.json()
      if (!uploadResponse.ok) throw new Error(uploadJson.error?.message ?? 'Proof upload failed')
      const result = await apiRequest<{ verificationStatus: string }>(`/api/verification/${submittingId}/submit`, { method: 'POST', token: token!, body: JSON.stringify({ proofKey: uploadJson.data.proofKey, notes: 'Proof submitted by vendor.' }) })
      setSubmissionMessage(`Submitted successfully: ${result.verificationStatus}`)
      setProofFile(null)
      inventory.refetch()
    } catch (error) { setSubmissionMessage(error instanceof Error ? error.message : 'Submission failed') } finally { setUploading(false) }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-violet-700 via-indigo-700 to-slate-950 p-8 text-white"><p className="text-sm font-semibold uppercase tracking-[.2em] text-cyan-300">Inventory studio</p><h1 className="mt-2 text-3xl font-bold">Know what deserves a second life.</h1><p className="mt-2 max-w-xl text-indigo-100">Add, track, and verify your surplus inventory from one focused workspace.</p></section>
      <AddInventoryForm onSubmit={(item) => createItem.mutate(item)} isSubmitting={createItem.isPending} />
      {inventory.data && <section className="rounded-3xl border border-indigo-100 bg-indigo-50/70 p-6"><p className="text-sm font-bold uppercase tracking-[.16em] text-indigo-600">Next step</p><h2 className="mt-1 text-xl font-bold">Submit an item for verification</h2><p className="mt-1 text-sm text-slate-600">Attach evidence as JPEG, PNG, or PDF (maximum 5 MB).</p><div className="mt-4 flex flex-col gap-3"><select aria-label="Inventory item for verification" className="min-w-0 rounded-xl border border-indigo-200 bg-white px-3 py-2.5" value={submittingId} onChange={(event) => setSubmittingId(event.target.value)}><option value="">Choose inventory</option>{inventory.data.filter((item) => item.status === 'DEADSTOCK_FLAGGED').map((item) => <option key={item.id} value={item.id}>{item.product_name}</option>)}</select><input aria-label="Proof file" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => setProofFile(event.target.files?.[0] ?? null)} /><button disabled={uploading} className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-px hover:bg-indigo-700 disabled:opacity-60" onClick={submitForVerification}>{uploading ? 'Uploading and submitting…' : 'Send for verification'}</button></div>{submissionMessage && <p role="status" className="mt-3 rounded-xl bg-white p-3 text-sm font-medium">{submissionMessage}</p>}</section>}
      {inventory.isLoading && <p>Loading inventory...</p>}
      {inventory.isError && <p className="text-rose-700">Could not load inventory data.</p>}
      {inventory.data && (
        <InventoryTable
          items={inventory.data}
          onDelete={(id) => deleteItem.mutate(id)}
          isDeleting={deleteItem.isPending}
        />
      )}
    </div>
  )
}
