import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddInventoryForm } from './AddInventoryForm'

describe('AddInventoryForm', () => {
  it('renders intake form with default empty fields', () => {
    render(<AddInventoryForm onSubmit={() => {}} />)

    expect(screen.getByLabelText(/Product \/ Item Name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Category/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Quantity/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Original Purchase Date/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Confirm & Ingest Stock/i })).toBeInTheDocument()
  })

  it('submits valid form values', () => {
    const onSubmit = vi.fn()
    render(<AddInventoryForm onSubmit={onSubmit} />)

    fireEvent.change(screen.getByLabelText(/Product \/ Item Name/i), { target: { value: 'Hydraulic Valve' } })
    fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'MACHINERY' } })
    fireEvent.change(screen.getByLabelText(/Quantity/i), { target: { value: '15' } })
    fireEvent.change(screen.getByLabelText(/Original Purchase Date/i), { target: { value: '2026-01-01' } })

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Ingest Stock/i }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      productName: 'Hydraulic Valve',
      category: 'MACHINERY',
      quantity: 15,
      purchaseDate: '2026-01-01',
      condition: 'NEW'
    }))
  })

  it('populates initial values in editing mode', () => {
    const initialValues = {
      productName: 'Existing Motor',
      category: 'ELECTRONICS',
      quantity: 5,
      purchaseDate: '2026-02-01T00:00:00.000Z',
      condition: 'GOOD' as const
    }
    render(<AddInventoryForm onSubmit={() => {}} isEditing initialValues={initialValues} />)

    expect(screen.getByDisplayValue('Existing Motor')).toBeInTheDocument()
    expect(screen.getByDisplayValue('ELECTRONICS')).toBeInTheDocument()
    expect(screen.getByDisplayValue('5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Commit Changes/i })).toBeInTheDocument()
  })
})
