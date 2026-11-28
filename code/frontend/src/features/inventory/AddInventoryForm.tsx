import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { TextField } from '../../components/ui/TextField'
import type { InventoryCondition, NewInventoryItem } from '../../types/inventory'

interface AddInventoryFormProps {
  onSubmit: (item: NewInventoryItem) => void
  isSubmitting?: boolean
  initialValues?: Partial<NewInventoryItem>
  onCancel?: () => void
  isEditing?: boolean
}

const EMPTY_FORM = {
  productName: '',
  category: '',
  quantity: '1',
  purchaseDate: new Date().toISOString().slice(0, 10),
  expiryDate: '',
  condition: 'NEW' as InventoryCondition,
}

export function AddInventoryForm({ onSubmit, isSubmitting, initialValues, onCancel, isEditing }: AddInventoryFormProps) {
  const [form, setForm] = useState(() => ({
    productName: initialValues?.productName ?? EMPTY_FORM.productName,
    category: initialValues?.category ?? EMPTY_FORM.category,
    quantity: initialValues?.quantity ? String(initialValues.quantity) : EMPTY_FORM.quantity,
    purchaseDate: initialValues?.purchaseDate ? initialValues.purchaseDate.slice(0, 10) : EMPTY_FORM.purchaseDate,
    expiryDate: initialValues?.expiryDate ? initialValues.expiryDate.slice(0, 10) : EMPTY_FORM.expiryDate,
    condition: initialValues?.condition ?? EMPTY_FORM.condition,
  }))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSubmit({
      productName: form.productName,
      category: form.category,
      quantity: Number(form.quantity),
      purchaseDate: form.purchaseDate,
      expiryDate: form.expiryDate || null,
      condition: form.condition,
    })
    if (!isEditing) setForm(EMPTY_FORM)
  }

  return (
    <form className="border border-[#383E36] bg-[#1E211D] p-5 sm:p-6 rounded-sm shadow-md" onSubmit={handleSubmit}>
      <div className="mb-6 flex flex-wrap items-center justify-between border-b border-[#2B3029] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
              {isEditing ? 'MOD-02 // MANIFEST UPDATE' : 'REG-01 // INTAKE MANIFEST'}
            </span>
            <span className="text-xs font-mono text-[#8E9187]">ISO-STOCK-9001</span>
          </div>
          <h2 className="font-display text-xl font-bold uppercase tracking-wider text-[#F3F1E9] mt-1">
            {isEditing ? 'Edit Inventory Item' : 'Ingest New Surplus Stock'}
          </h2>
          <p className="text-xs font-mono text-[#8E9187] mt-0.5">
            Backend will calculate aging lifecycle, deadstock eligibility, and audit retention.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField
          label="Product / Item Name"
          hint="SKU or official designation"
          value={form.productName}
          onChange={(event) => setForm((prev) => ({ ...prev, productName: event.target.value }))}
          required
          autoFocus={!isEditing}
        />
        <TextField
          label="Category"
          hint="e.g. ELECTRONICS, FURNITURE, TEXTILES"
          value={form.category}
          onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
          required
        />
        <TextField
          label="Quantity"
          hint="Positive integer count"
          type="number"
          min={1}
          value={form.quantity}
          onChange={(event) => setForm((prev) => ({ ...prev, quantity: event.target.value }))}
          required
        />
        <TextField
          label="Original Purchase Date"
          hint="Determines 30d/60d aging"
          type="date"
          value={form.purchaseDate}
          max={new Date().toISOString().slice(0, 10)}
          onChange={(event) => setForm((prev) => ({ ...prev, purchaseDate: event.target.value }))}
          required
        />
        <TextField
          label="Expiry Date (If Regulated/Perishable)"
          hint="Optional"
          type="date"
          value={form.expiryDate}
          min={form.purchaseDate}
          onChange={(event) => setForm((prev) => ({ ...prev, expiryDate: event.target.value }))}
        />
        <Select
          label="Product Condition"
          hint="Authentication baseline"
          value={form.condition}
          onChange={(event) => setForm((prev) => ({ ...prev, condition: event.target.value as InventoryCondition }))}
        >
          <option value="NEW">New (Unopened / Mint)</option>
          <option value="GOOD">Good (Certified Functional / Surplus)</option>
          <option value="DAMAGED">Damaged / Liquidation (As-Is)</option>
        </Select>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#2B3029] pt-4">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? (isEditing ? 'Saving Changes...' : 'Recording Item...') : (isEditing ? 'Commit Changes' : 'Confirm & Ingest Stock')}
        </Button>
      </div>
    </form>
  )
}
