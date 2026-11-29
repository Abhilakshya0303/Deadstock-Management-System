import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { ApiError } from '../lib/api'
import { useAuth } from '../context/AuthContext'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(undefined)
    setIsSubmitting(true)
    try {
      const user = await login({ email, password })
      navigate(user.role === 'BUYER' ? '/marketplace' : '/dashboard', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Verify credentials.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleQuickFill(role: 'vendor' | 'admin' | 'buyer') {
    if (role === 'vendor') {
      setEmail('deadstock.demo.vendor.20261129@example.com')
      setPassword('DfLQmo44Axj2kJLnb7wZRfNHtV1dZNweccMFLR5waA7!')
    } else if (role === 'admin') {
      setEmail('deadstock.demo.admin.20261129@example.com')
      setPassword('8T6MSoZzJesF8Zcv86bGzXF6fwAvFiqHmdTbo24UDeU97iy3aA7!')
    } else {
      setEmail('deadstock.demo.buyer.20261129@example.com')
      setPassword('Zx5A1bt78HZDStxuGAC7NoakQvWKfmdSPSIGiySnaA7!')
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center p-4 sm:p-6 bg-[#171916] bg-grid-overlay">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-sm border border-[#383E36] bg-[#1E211D] shadow-2xl md:grid-cols-[1fr_1.1fr]">
        {/* Left industrial editorial panel */}
        <aside className="bg-[#171916] border-b md:border-b-0 md:border-r border-[#383E36] p-8 sm:p-10 text-[#F3F1E9] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-8">
              <div className="h-8 w-8 bg-[#C77A45] flex items-center justify-center font-display font-black text-black text-sm">
                DS
              </div>
              <span className="font-display font-black tracking-widest text-lg">
                DEADSTOCK<span className="text-[#C77A45]">_</span>
              </span>
            </div>

            <div className="industrial-tag border-[#737B55] text-[#A4AE78] mb-4 inline-block">
              AUTH TERMINAL // ACCESS CONTROL
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide leading-tight text-[#F3F1E9]">
              Circulate Dormant Inventory Into Value.
            </h1>

            <p className="mt-4 text-xs font-mono leading-relaxed text-[#D9D9D0]">
              Audited deadstock verification, server-governed lifecycle transitions, and instant resale marketplace connection.
            </p>
          </div>

          <div className="mt-8 border-t border-[#383E36] pt-6 space-y-3 font-mono text-[11px] text-[#8E9187]">
            <p className="text-[#A4AE78] uppercase font-bold tracking-wider">Demo Quick Access:</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill('vendor')}
                className="px-2 py-1 bg-[#282C26] border border-[#383E36] hover:border-[#A4AE78] text-[#F3F1E9] text-[11px]"
              >
                Vendor Demo
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('admin')}
                className="px-2 py-1 bg-[#282C26] border border-[#383E36] hover:border-[#A4AE78] text-[#F3F1E9] text-[11px]"
              >
                Admin Demo
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('buyer')}
                className="px-2 py-1 bg-[#282C26] border border-[#383E36] hover:border-[#A4AE78] text-[#F3F1E9] text-[11px]"
              >
                Buyer Demo
              </button>
            </div>
          </div>
        </aside>

        {/* Right form panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <span className="font-mono text-xs uppercase tracking-widest text-[#DE8C53]">Station Login</span>
            <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-[#F3F1E9] mt-1">
              Sign In To Terminal
            </h2>
          </div>

          {error && (
            <div className="mb-6 p-3 rounded-sm border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono flex items-center gap-2">
              <span className="font-bold">[ERROR]</span>
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <TextField
              label="Operator Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. operator@facility.com"
              required
              autoFocus
            />
            <TextField
              label="Terminal Access Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
            />
            <div className="pt-2">
              <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Authenticating...' : 'Authorize & Enter Station'}
              </Button>
            </div>
          </form>

          <div className="mt-8 border-t border-[#2B3029] pt-4 text-center">
            <p className="text-xs font-mono text-[#8E9187]">
              Need a facility account?{' '}
              <Link className="font-bold text-[#A4AE78] hover:underline" to="/register">
                Register Vendor / Buyer
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
