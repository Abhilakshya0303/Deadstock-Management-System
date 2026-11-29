import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { AdminReviewPage, BuyerMarketplacePage, OrdersPage, VendorListingsPage } from './features/person3/Person3PrototypePages'
import { BuyerListingDetailPage } from './features/person3/BuyerListingDetailPage'
import { InventoryPage } from './pages/InventoryPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { VendorDashboardPage } from './pages/VendorDashboardPage'
import { useAuth } from './context/AuthContext'

function IndexRedirect() {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) return <LoadingScreen />
  return <Navigate to={!isAuthenticated ? '/login' : user?.role === 'BUYER' ? '/marketplace' : '/dashboard'} replace />
}

function LoadingScreen() {
  return (
    <div className="grid min-h-svh place-items-center bg-[#171916] p-6 text-[#F3F1E9] bg-grid-overlay">
      <div className="relative text-center max-w-sm w-full border border-[#383E36] bg-[#1E211D] p-8 shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center bg-[#C77A45] font-display font-black text-2xl text-[#171916]">
          DS
        </div>
        <p className="font-display text-2xl font-black uppercase tracking-widest text-[#F3F1E9]">
          DEADSTOCK<span className="text-[#C77A45]">_</span>
        </p>
        <p className="mt-2 text-xs font-mono tracking-widest text-[#A4AE78] uppercase">
          CIRCULAR INVENTORY PROTOCOL
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#A4AE78] animate-ping" />
          <span className="text-xs font-mono text-[#8E9187]">INITIALIZING SECURE SESSION...</span>
        </div>
      </div>
    </div>
  )
}

function App() {
  const { isLoading } = useAuth()
  const [introComplete, setIntroComplete] = useState(false)
  useEffect(() => { const timer = window.setTimeout(() => setIntroComplete(true), 2200); return () => window.clearTimeout(timer) }, [])
  if (isLoading || !introComplete) return <LoadingScreen />
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<AppLayout />}>
        <Route path="/marketplace" element={<BuyerMarketplacePage />} />
        <Route path="/marketplace/:listingId" element={<BuyerListingDetailPage />} />

        <Route element={<ProtectedRoute roles={['VENDOR', 'BUYER', 'ADMIN']} />}>
          <Route path="/orders" element={<OrdersPage />} />
        </Route>

        <Route element={<ProtectedRoute roles={['VENDOR', 'ADMIN']} />}>
          <Route path="/dashboard" element={<VendorDashboardPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
        </Route>

        <Route element={<ProtectedRoute roles={['VENDOR']} />}>
          <Route path="/vendor/listings" element={<VendorListingsPage />} />
        </Route>

        <Route element={<ProtectedRoute roles={['ADMIN']} />}>
          <Route path="/admin" element={<AdminReviewPage />} />
        </Route>

        <Route path="/" element={<IndexRedirect />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
