import { Card } from '../components/ui/Card'
import { StatusBadge } from '../components/ui/StatusBadge'
import { Button } from '../components/ui/Button'
import { Link } from 'react-router-dom'
import { useAgingInventory, useDeadstockInventory, useInventory } from '../features/inventory/hooks'
import { useQuery } from '@tanstack/react-query'
import { person3Api } from '../features/person3/person3-api'
import { useAuth } from '../context/AuthContext'

export function VendorDashboardPage() {
  const { token, user } = useAuth()
  const inventory = useInventory()
  const aging = useAgingInventory()
  const deadstock = useDeadstockInventory()
  const listings = useQuery({
    queryKey: ['vendor-listings'],
    queryFn: () => person3Api.getMyListings(token!),
    enabled: Boolean(token)
  })
  const orderMetrics = useQuery({
    queryKey: ['vendor-order-metrics'],
    queryFn: () => person3Api.getVendorOrderMetrics(token!),
    enabled: Boolean(token && user?.role === 'VENDOR')
  })

  if (inventory.isFetching || aging.isFetching || deadstock.isFetching) {
    return (
      <div className="grid min-h-64 place-items-center">
        <div className="text-center font-mono text-xs text-[#8E9187] space-y-3">
          <div className="h-8 w-8 mx-auto border-2 border-[#A4AE78] border-t-transparent rounded-full animate-spin" />
          <p>SYNCHRONIZING WAREHOUSE TELEMETRY...</p>
        </div>
      </div>
    )
  }

  if (inventory.isError || aging.isError || deadstock.isError) {
    return (
      <div className="p-4 border border-[#B84A39] bg-[#B84A39]/15 text-[#DE8C53] text-xs font-mono">
        Failed to retrieve inventory data from facility node. Verify connection and retry.
      </div>
    )
  }

  const items = inventory.data ?? []
  const agingItems = aging.data ?? []
  const deadstockItems = deadstock.data ?? []
  const myPublishedListings = (listings.data ?? []).filter((l) => l.listing_status === 'PUBLISHED')
  const totalStockUnits = items.reduce((sum, item) => sum + item.quantity, 0)
  const deadstockUnits = deadstockItems.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="space-y-6">
      {/* Industrial Hero Banner */}
      <section className="border border-[#383E36] bg-[#1E211D] p-6 sm:p-8 rounded-sm shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="industrial-tag border-[#737B55] text-[#A4AE78]">
                OPERATIONS TERMINAL // VENDOR FACILITY
              </span>
              <span className="text-xs font-mono text-[#8E9187]">NODE: {user?.name ?? 'VENDOR-01'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-[#F3F1E9]">
              Inventory Health & Circulation Telemetry
            </h1>
            <p className="mt-1 max-w-xl text-xs font-mono text-[#8E9187]">
              Real-time monitoring of warehouse holdings, automated aging triggers, proof compliance status, and circular marketplace resale returns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/inventory">
              <Button variant="primary" size="sm">+ Ingest Stock</Button>
            </Link>
            <Link to="/vendor/listings">
              <Button variant="secondary" size="sm">Manage Listings</Button>
            </Link>
            <Link to="/orders">
              <Button variant="outline" size="sm">View Orders</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Primary Metrics Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card tag="METRIC-01" title="Catalog Stock">
          <p className="text-3xl font-display font-black text-[#F3F1E9]">{items.length}</p>
          <p className="mt-1 text-xs font-mono text-[#8E9187]">{totalStockUnits} total physical units</p>
        </Card>

        <Card tag="METRIC-02" title="Aging Stock">
          <p className="text-3xl font-display font-black text-[#DE8C53]">{agingItems.length}</p>
          <p className="mt-1 text-xs font-mono text-[#8E9187]">Held &gt;30d or nearing expiration</p>
        </Card>

        <Card tag="METRIC-03" title="Deadstock Lots">
          <p className="text-3xl font-display font-black text-[#B84A39]">{deadstockItems.length}</p>
          <p className="mt-1 text-xs font-mono text-[#8E9187]">{deadstockUnits} units eligible for verification</p>
        </Card>

        <Card tag="METRIC-04" title="Active Listings">
          <p className="text-3xl font-display font-black text-[#A4AE78]">{myPublishedListings.length}</p>
          <p className="mt-1 text-xs font-mono text-[#8E9187]">
            ₹{orderMetrics.data?.fulfilledRevenueINR ?? '0.00'} INR fulfilled value
          </p>
        </Card>
      </div>

      {/* Deadstock Action Required Section */}
      {deadstockItems.length > 0 && (
        <Card
          tag="ACTION-REQUIRED"
          title="Flagged Deadstock Requiring Verification or Liquidation"
          subtitle="Items aged >60 days or with <=7 days to expiry. Upload proof to verify and circulate."
          action={
            <Link to="/inventory">
              <Button variant="accent" size="sm">Dispatch Evidence →</Button>
            </Link>
          }
        >
          <div className="overflow-x-auto border border-[#383E36] bg-[#171916] rounded-sm mt-3">
            <table className="w-full border-collapse text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-[#383E36] bg-[#1E211D] text-[#8E9187] uppercase text-[11px]">
                  <th className="p-3">Product Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Lifecycle Assessment</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B3029]">
                {deadstockItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[#282C26]/50">
                    <td className="p-3 font-sans font-bold text-[#F3F1E9]">{item.product_name}</td>
                    <td className="p-3 text-[#D9D9D0]">{item.category}</td>
                    <td className="p-3 font-bold text-[#A4AE78]">{item.quantity}</td>
                    <td className="p-3 text-[11px] text-[#8E9187] max-w-xs">{item.lifecycle.reason}</td>
                    <td className="p-3"><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Quick Action Station */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="border border-[#383E36] bg-[#1E211D] p-5 rounded-sm space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#A4AE78]" />
            <h3 className="font-display font-bold uppercase text-sm text-[#F3F1E9]">01. Stock Intake</h3>
          </div>
          <p className="text-xs font-mono text-[#8E9187]">
            Register incoming shipments, serials, and inventory lots into the warehouse database.
          </p>
          <Link to="/inventory" className="block pt-2">
            <Button variant="outline" size="sm" className="w-full">Open Intake Registry</Button>
          </Link>
        </div>

        <div className="border border-[#383E36] bg-[#1E211D] p-5 rounded-sm space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#DE8C53]" />
            <h3 className="font-display font-bold uppercase text-sm text-[#F3F1E9]">02. Proof Dispatch</h3>
          </div>
          <p className="text-xs font-mono text-[#8E9187]">
            Upload invoices, manifests, and spec sheets to certify deadstock for marketplace clearance.
          </p>
          <Link to="/inventory" className="block pt-2">
            <Button variant="outline" size="sm" className="w-full">Upload Evidence</Button>
          </Link>
        </div>

        <div className="border border-[#383E36] bg-[#1E211D] p-5 rounded-sm space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#C77A45]" />
            <h3 className="font-display font-bold uppercase text-sm text-[#F3F1E9]">03. Resale Fulfillment</h3>
          </div>
          <p className="text-xs font-mono text-[#8E9187]">
            Review incoming orders, confirm reservations, and trigger final stock movements upon fulfillment.
          </p>
          <Link to="/orders" className="block pt-2">
            <Button variant="outline" size="sm" className="w-full">Process Incoming Orders</Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
