import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Button } from '../ui/Button'

function navLinkClassName({ isActive }: { isActive: boolean }) {
  return [
    'px-3 py-1.5 text-xs font-mono uppercase tracking-widest transition-colors flex items-center gap-1.5 border-b-2',
    isActive
      ? 'border-[#A4AE78] text-[#A4AE78] font-bold bg-[#A4AE78]/10'
      : 'border-transparent text-[#D9D9D0] hover:text-[#F3F1E9] hover:bg-[#1E211D]'
  ].join(' ')
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-svh bg-[#171916] text-[#F3F1E9] bg-grid-overlay flex flex-col">
      {/* Industrial Telemetry Banner */}
      <div className="bg-[#1E211D] border-b border-[#383E36] px-4 py-1 flex items-center justify-between text-[11px] font-mono text-[#8E9187]">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-[#A4AE78]">
            <span className="h-2 w-2 rounded-full bg-[#A4AE78] animate-pulse-subtle" />
            <span>SYS: ONLINE // STOCK NET</span>
          </span>
          <span className="hidden sm:inline text-[#383E36]">|</span>
          <span className="hidden sm:inline">ENV: PRODUCTION-READY</span>
          <span className="hidden md:inline text-[#383E36]">|</span>
          <span className="hidden md:inline">SPEC: ISO-9001 / CIRCULAR INVENTORY</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[#DE8C53] font-bold">NODE: REG-01</span>
        </div>
      </div>

      {/* Main Header / Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#383E36] bg-[#171916]/95 backdrop-blur-md px-4 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between h-14">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2 group">
              <div className="h-8 w-8 bg-[#C77A45] flex items-center justify-center font-display font-black text-black text-sm tracking-tighter border border-[#C77A45] shadow-sm">
                DS
              </div>
              <div className="flex flex-col">
                <span className="font-display font-black tracking-widest text-[#F3F1E9] text-base leading-none group-hover:text-[#A4AE78] transition-colors">
                  DEADSTOCK<span className="text-[#C77A45]">_</span>
                </span>
                <span className="text-[9px] font-mono tracking-wider text-[#8E9187] uppercase leading-tight">
                  Inventory Circulation System
                </span>
              </div>
            </NavLink>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {(user?.role === 'VENDOR' || user?.role === 'ADMIN') && (
                <>
                  <NavLink to="/dashboard" className={navLinkClassName}>
                    <span>[01]</span> Dashboard
                  </NavLink>
                  <NavLink to="/inventory" className={navLinkClassName}>
                    <span>[02]</span> Inventory
                  </NavLink>
                </>
              )}
              {user?.role === 'VENDOR' && (
                <NavLink to="/vendor/listings" className={navLinkClassName}>
                  <span>[03]</span> Listings
                </NavLink>
              )}
              {user?.role === 'ADMIN' && (
                <NavLink to="/admin" className={navLinkClassName}>
                  <span>[03]</span> Verification Queue
                </NavLink>
              )}
              <NavLink to="/marketplace" className={navLinkClassName}>
                <span>[MKT]</span> Marketplace
              </NavLink>
              {user && (
                <NavLink to="/orders" className={navLinkClassName}>
                  <span>[ORD]</span> Orders
                </NavLink>
              )}
            </nav>
          </div>

          {/* User profile & actions */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col text-right font-mono">
                  <span className="text-xs text-[#F3F1E9] font-medium leading-tight">{user.name}</span>
                  <span className="text-[10px] text-[#A4AE78] font-bold tracking-widest uppercase">
                    ROLE: {user.role}
                  </span>
                </div>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <NavLink to="/login">
                  <Button variant="secondary" size="sm">Login</Button>
                </NavLink>
                <NavLink to="/register">
                  <Button variant="primary" size="sm">Register</Button>
                </NavLink>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              className="md:hidden p-2 text-[#D9D9D0] hover:text-[#F3F1E9] border border-[#383E36] rounded-sm bg-[#1E211D]"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#383E36] py-3 space-y-1 bg-[#1E211D]">
            {(user?.role === 'VENDOR' || user?.role === 'ADMIN') && (
              <>
                <NavLink to="/dashboard" onClick={() => setMobileMenuOpen(false)} className={navLinkClassName}>
                  [01] Dashboard
                </NavLink>
                <NavLink to="/inventory" onClick={() => setMobileMenuOpen(false)} className={navLinkClassName}>
                  [02] Inventory
                </NavLink>
              </>
            )}
            {user?.role === 'VENDOR' && (
              <NavLink to="/vendor/listings" onClick={() => setMobileMenuOpen(false)} className={navLinkClassName}>
                [03] Listings
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin" onClick={() => setMobileMenuOpen(false)} className={navLinkClassName}>
                [03] Verification Queue
              </NavLink>
            )}
            <NavLink to="/marketplace" onClick={() => setMobileMenuOpen(false)} className={navLinkClassName}>
              [MKT] Marketplace
            </NavLink>
            {user && (
              <NavLink to="/orders" onClick={() => setMobileMenuOpen(false)} className={navLinkClassName}>
                [ORD] Orders
              </NavLink>
            )}
          </div>
        )}
      </header>

      {/* Main workspace container */}
      <main className="flex-1 mx-auto max-w-7xl w-full p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>

      {/* Industrial Footer */}
      <footer className="border-t border-[#383E36] bg-[#1E211D] py-6 px-4 sm:px-6 mt-12 text-[#8E9187] text-xs font-mono">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-[#DE8C53] font-bold">DS // PROTOCOL v2.4</span>
            <span>CIRCULAR INVENTORY ALLOCATION & AUDITED PROOF PIPELINE</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>STATION: WH-NORTH</span>
            <span>SECURE PROOF REPOSITORY: ACTIVE</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
