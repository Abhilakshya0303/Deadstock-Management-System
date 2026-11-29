import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdminReviewPage } from './Person3PrototypePages'
import { person3Api } from './person3-api'
import * as AuthContextModule from '../../context/AuthContext'

vi.mock('./person3-api', () => ({
  person3Api: {
    getAdminQueue: vi.fn(),
    getAdminMetrics: vi.fn(),
    reviewVerification: vi.fn(),
  }
}))

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn()
}))

describe('AdminReviewPage', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    vi.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    })
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      user: { id: 'admin-1', name: 'Admin Officer', email: 'admin@deadstock.local', role: 'ADMIN' },
      token: 'mock-admin-token',
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn()
    })
  })

  it('renders pending queue items with proof and rule checks', async () => {
    vi.mocked(person3Api.getAdminMetrics).mockResolvedValue({
      pendingReviews: 1,
      averageReviewHours: 2.5,
      publishedListings: 4,
      orders: { pending: 1, confirmed: 1, cancelled: 0, fulfilled: 2 },
      exceptions: { rejectedVerifications: 0, cancelledOrders: 0 }
    })

    vi.mocked(person3Api.getAdminQueue).mockResolvedValue([
      {
        id: 'rec-1',
        inventory_id: 'inv-1',
        submitted_by: 'vendor-1',
        proof_url: 'data:image/png;base64,mock',
        verification_status: 'MANUAL_REVIEW',
        rule_result: {
          ruleVersion: '1.0.0',
          decision: 'MANUAL_REVIEW',
          checks: [
            { name: 'REGULATED_CATEGORY', passed: false, message: 'Category requires manual inspection.' }
          ]
        },
        notes: 'Submitted test lot',
        submitted_at: '2026-01-01T00:00:00.000Z',
        inventory: {
          product_name: 'Industrial Generator',
          category: 'HEAVY_MACHINERY',
          quantity: 2,
          condition: 'GOOD',
          vendor_id: 'vendor-1'
        }
      }
    ])

    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AdminReviewPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Industrial Generator')).toBeInTheDocument()
      expect(screen.getByText(/HEAVY_MACHINERY/i)).toBeInTheDocument()
      expect(screen.getByText(/Category requires manual inspection/i)).toBeInTheDocument()
    })
  })

  it('requires a 5 character reason before confirmation and approval', async () => {
    vi.mocked(person3Api.getAdminMetrics).mockResolvedValue({
      pendingReviews: 1,
      averageReviewHours: null,
      publishedListings: 0,
      orders: { pending: 0, confirmed: 0, cancelled: 0, fulfilled: 0 },
      exceptions: { rejectedVerifications: 0, cancelledOrders: 0 }
    })

    vi.mocked(person3Api.getAdminQueue).mockResolvedValue([
      {
        id: 'rec-1',
        inventory_id: 'inv-1',
        submitted_by: 'vendor-1',
        proof_url: 'data:image/png;base64,mock',
        verification_status: 'MANUAL_REVIEW',
        rule_result: null,
        notes: null,
        submitted_at: '2026-01-01T00:00:00.000Z',
        inventory: {
          product_name: 'Surplus Wire Cable',
          category: 'ELECTRICAL',
          quantity: 100,
          condition: 'NEW',
          vendor_id: 'vendor-1'
        }
      }
    ])

    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AdminReviewPage />
        </BrowserRouter>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Surplus Wire Cable')).toBeInTheDocument()
    })

    // Click approve without reason shows validation error
    fireEvent.click(screen.getByRole('button', { name: /✓ Approve & Verify/i }))
    expect(screen.getByText(/Enter a decision reason of at least 5 characters first/i)).toBeInTheDocument()

    // Add reason
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Provenance verified/i), {
      target: { value: 'Verified supplier invoice match' }
    })

    // Now click triggers confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /✓ Approve & Verify/i }))
    expect(screen.getByText(/Confirm Approval/i)).toBeInTheDocument()
  })
})
