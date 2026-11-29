import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Select } from '../components/ui/Select'
import { TextField } from '../components/ui/TextField'
import { ApiError } from '../lib/api'
import type { RegisterableRole } from '../features/auth/api'
import { useAuth } from '../context/AuthContext'

const EMPTY_FORM = { name: '', email: '', password: '', role: 'VENDOR' as RegisterableRole }

export function RegisterPage() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(undefined)

    // Password validation rule per backend: min 12 chars, upper, lower, number
    if (form.password.length < 12) {
      setError('Password must be at least 12 characters long.')
      return
    }
    if (!/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      setError('Password must contain at least one uppercase letter, one lowercase letter, and one number.')
      return
    }

    setIsSubmitting(true)
    try {
      const user = await register(form)
      navigate(user.role === 'BUYER' ? '/marketplace' : '/dashboard', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete registration. Try another email.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center p-4 sm:p-6 bg-[#171916] bg-grid-overlay">
      <div className="w-full max-w-lg rounded-sm border border-[#383E36] bg-[#1E211D] p-8 sm:p-10 shadow-2xl">
        <div className="flex items-center gap-2 mb-6">
          <div className="h-8 w-8 bg-[#C77A45] flex items-center justify-center font-display font-black text-black text-sm">
            DS
          </div>
          <span className="font-display font-black tracking-widest text-lg">
            DEADSTOCK<span className="text-[#C77A45]">_</span>
          </span>
        </div>

        <div className="industrial-tag border-[#737B55] text-[#A4AE78] mb-2 inline-block">
          ENROLLMENT // FACILITY ROLE DISCOVERY
        </div>

        <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-[#F3F1E9]">
          Register New Account
        </h1>
        <p className="mt-1 text-xs font-mono text-[#8E9187]">
          Connect your facility as a Vendor or discover surplus stock as a Buyer.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-sm border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono flex items-center gap-2">
            <span className="font-bold">[ERROR]</span>
            <span>{error}</span>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <TextField
            label="Facility / Operator Name"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g. Apex Industrial Supplies"
            required
            autoFocus
          />
          <TextField
            label="Corporate / Official Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="operator@company.com"
            required
          />
          <TextField
            label="Terminal Password"
            hint="Min 12 chars (upper, lower, num)"
            type="password"
            minLength={12}
            maxLength={200}
            pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{12,200}"
            title="Use 12 to 200 characters, including an uppercase letter, a lowercase letter, and a number."
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            placeholder="••••••••••••"
            required
          />
          <Select
            label="Operational Role"
            hint="Self-serve enrollment only"
            value={form.role}
            onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value as RegisterableRole }))}
          >
            <option value="VENDOR">Vendor (Surplus Stock Management & Sales)</option>
            <option value="BUYER">Buyer (Marketplace Procurement & Resale)</option>
          </Select>

          <div className="p-3 bg-[#171916] border border-[#383E36] rounded-sm text-[11px] font-mono text-[#8E9187]">
            <span className="text-[#DE8C53] font-bold">[SECURITY NOTICE]:</span> Administrative (ADMIN) credentials cannot be registered through public onboarding. They are provisioned through backend infrastructure controls.
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Registering Facility...' : 'Initialize Account'}
            </Button>
          </div>
        </form>

        <div className="mt-6 border-t border-[#2B3029] pt-4 text-center">
          <p className="text-xs font-mono text-[#8E9187]">
            Already enrolled with station?{' '}
            <Link className="font-bold text-[#A4AE78] hover:underline" to="/login">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
