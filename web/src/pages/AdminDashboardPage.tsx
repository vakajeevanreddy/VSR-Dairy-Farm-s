import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  LockOpen,
  Package,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { ORDER_STATUS_META, VSR_CONSTANTS, halfPriceFromFull } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { DairyProduct, OrderStatus } from '../types/dairy';
import { exportCsvReport } from '../utils/externalLinks';

type AdminTab = 'OVERVIEW' | 'ORDERS' | 'SUBSCRIPTIONS' | 'CUSTOMERS' | 'PAYMENTS';

export const AdminDashboardPage: React.FC = () => {
  const {
    products,
    orders,
    subscriptions,
    paymentTransactions,
    refundRequests,
    enquiries,
    notifications,
    adminCustomers,
    session,
    isAdminConfigured,
    claimAdminPasscode,
    unlockOwnerMode,
    lockOwnerMode,
    updateProductPricingAndStock,
    advanceOrderStatus,
    assignOrderRider,
    decideRefundRequest,
    adminVerifyUpi,
    markPaymentFailed,
    updateSubscriptionAction,
    resolveEnquiry,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('OVERVIEW');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');
  const [riderEdits, setRiderEdits] = useState<Record<string, { name: string; phone: string }>>({});
  const [refundNotes, setRefundNotes] = useState<Record<string, string>>({});
  const [adminUtrEdits, setAdminUtrEdits] = useState<Record<string, string>>({});

  useEffect(() => {
    document.title = `Admin Console • ${VSR_CONSTANTS.BRAND_NAME}`;
  }, []);

  const analytics = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();
    const weekMs = now - 7 * 86400_000;
    const monthMs = now - 30 * 86400_000;

    const validOrders = orders.filter((o) => o.orderStatus !== 'CANCELLED');
    const totalRevenue = validOrders.reduce((s, o) => s + o.totalInr, 0);
    const dailyOrders = validOrders.filter((o) => o.createdAtMillis >= todayMs);
    const weeklyOrders = validOrders.filter((o) => o.createdAtMillis >= weekMs);
    const monthlyOrders = validOrders.filter((o) => o.createdAtMillis >= monthMs);

    const dailyRevenue = dailyOrders.reduce((s, o) => s + o.totalInr, 0);
    const weeklyRevenue = weeklyOrders.reduce((s, o) => s + o.totalInr, 0);
    const monthlyRevenue = monthlyOrders.reduce((s, o) => s + o.totalInr, 0);

    // 7-day SVG chart buckets
    const days: Array<{ label: string; revenue: number; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const dStart = new Date(todayMs - i * 86400_000);
      const dEnd = dStart.getTime() + 86400_000;
      const dayOrders = validOrders.filter((o) => o.createdAtMillis >= dStart.getTime() && o.createdAtMillis < dEnd);
      days.push({
        label: dStart.toLocaleDateString('en-IN', { weekday: 'short' }),
        revenue: dayOrders.reduce((s, o) => s + o.totalInr, 0),
        count: dayOrders.length,
      });
    }

    const lowStockProducts = products.filter((p) => p.stockQty <= p.lowStockThreshold || !p.isAvailable);
    const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');

    return {
      totalRevenue,
      dailyRevenue,
      weeklyRevenue,
      monthlyRevenue,
      dailyCount: dailyOrders.length,
      weeklyCount: weeklyOrders.length,
      monthlyCount: monthlyOrders.length,
      days,
      lowStockProducts,
      activeSubsCount: activeSubs.length,
    };
  }, [orders, products, subscriptions]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = isAdminConfigured
        ? await unlockOwnerMode(passcodeInput)
        : await claimAdminPasscode(passcodeInput);
      if (!res.ok) {
        setAuthError(res.error || 'Authentication failed.');
      } else {
        setPasscodeInput('');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  if (!session.isOwnerModeUnlocked) {
    return (
      <div className="vsr-glass-card vsr-glass-card-strong vsr-fade-up" style={{ maxWidth: 520, margin: '24px auto', display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldCheck size={28} color="var(--accent-primary)" />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800 }}>
              {isAdminConfigured ? 'Owner Admin Sign In' : 'First-Run Admin Setup'}
            </h1>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {VSR_CONSTANTS.BRAND_NAME} • {VSR_CONSTANTS.OWNER_NAME}
            </div>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          {isAdminConfigured
            ? 'Enter your configured Admin Passcode to access sales reports, inventory controls, rider dispatch, and payment verification.'
            : 'Set your secure Admin Passcode (4+ characters) to protect store pricing, stock, orders, and financial reports.'}
        </p>

        <form onSubmit={handleAuthSubmit} style={{ display: 'grid', gap: 10 }}>
          <input
            type="password"
            required
            className="vsr-input"
            placeholder={isAdminConfigured ? 'Enter Admin Passcode' : 'Create Admin Passcode (min 4 chars)'}
            aria-label="Admin passcode"
            value={passcodeInput}
            onChange={(e) => {
              setPasscodeInput(e.target.value);
              setAuthError(null);
            }}
          />
          {authError && (
            <div style={{ color: 'var(--status-error)', fontSize: '0.85rem', fontWeight: 700 }}>
              {authError}
            </div>
          )}
          <button type="submit" disabled={authLoading} className="vsr-btn vsr-btn-primary">
            <LockOpen size={16} />
            {authLoading
              ? 'Verifying...'
              : isAdminConfigured
              ? 'Unlock Admin Console'
              : 'Claim Passcode & Unlock'}
          </button>
        </form>
      </div>
    );
  }

  const maxChartRev = Math.max(500, ...analytics.days.map((d) => d.revenue));
  const filteredOrders = orders.filter((o) =>
    orderStatusFilter === 'ALL' ? true : o.orderStatus === orderStatusFilter,
  );

  return (
    <div style={{ display: 'grid', gap: 20 }} className="vsr-fade-up">
      {/* Header Bar */}
      <section className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="vsr-pill" style={{ color: 'var(--status-success)', borderColor: 'var(--status-success)', marginBottom: 6 }}>
            <ShieldCheck size={14} /> Authenticated Owner Console
          </span>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800 }}>
            {VSR_CONSTANTS.BRAND_NAME} Business Dashboard
          </h1>
        </div>
        <button type="button" onClick={lockOwnerMode} className="vsr-btn vsr-btn-secondary">
          <Lock size={15} /> Lock Console
        </button>
      </section>

      {/* KPI Strip */}
      <section className="vsr-grid-4">
        <div className="vsr-glass-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL REVENUE</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent-primary)', marginTop: 4 }}>
            ₹{analytics.totalRevenue.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Today: ₹{analytics.dailyRevenue} ({analytics.dailyCount} orders)
          </div>
        </div>

        <div className="vsr-glass-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700 }}>WEEKLY / MONTHLY</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--status-success)', marginTop: 4 }}>
            ₹{analytics.weeklyRevenue} / ₹{analytics.monthlyRevenue}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {analytics.weeklyCount} wk • {analytics.monthlyCount} mo orders
          </div>
        </div>

        <div className="vsr-glass-card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700 }}>ACTIVE SUBSCRIPTIONS</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: 4 }}>
            {analytics.activeSubsCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Total plans: {subscriptions.length}
          </div>
        </div>

        <div
          className="vsr-glass-card"
          style={{
            borderColor: analytics.lowStockProducts.length > 0 ? 'var(--vsr-saffron)' : 'var(--glass-border)',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700 }}>STOCK HEALTH</div>
          <div
            style={{
              fontSize: '1.6rem',
              fontWeight: 800,
              marginTop: 4,
              color: analytics.lowStockProducts.length > 0 ? 'var(--accent-primary)' : 'var(--status-success)',
            }}
          >
            {analytics.lowStockProducts.length} Alert(s)
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Pending refunds: {refundRequests.filter((r) => r.status === 'REQUESTED').length}
          </div>
        </div>
      </section>

      {/* Low Stock Warning Banner */}
      {analytics.lowStockProducts.length > 0 && (
        <div
          className="vsr-glass-card"
          style={{
            borderColor: 'var(--vsr-saffron)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 18px',
          }}
        >
          <AlertTriangle size={20} color="var(--accent-primary)" />
          <div style={{ fontSize: '0.9rem' }}>
            <strong>Low-Stock Alert:</strong>{' '}
            {analytics.lowStockProducts.map((p) => `${p.name} (${p.stockQty} left)`).join(' • ')}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="tablist" aria-label="Admin dashboard tabs">
        {(
          [
            { id: 'OVERVIEW' as AdminTab, label: 'Revenue & Inventory', icon: TrendingUp },
            { id: 'ORDERS' as AdminTab, label: `Orders & Refunds (${orders.length})`, icon: Truck },
            { id: 'SUBSCRIPTIONS' as AdminTab, label: `Subscriptions (${subscriptions.length})`, icon: CalendarCheck },
            { id: 'CUSTOMERS' as AdminTab, label: `Customers (${adminCustomers.length})`, icon: Users },
            { id: 'PAYMENTS' as AdminTab, label: `Payments & Alerts (${paymentTransactions.length})`, icon: CreditCard },
          ]
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className="vsr-btn"
              style={{
                minHeight: 40,
                padding: '6px 14px',
                borderRadius: 999,
                fontSize: '0.84rem',
                background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                color: active ? 'var(--on-accent)' : 'var(--text-primary)',
                borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
              }}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview Chart + Inventory Management */}
      {tab === 'OVERVIEW' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Last 7 Days Revenue Chart</h2>
            <svg viewBox="0 0 700 180" style={{ width: '100%', height: 180 }} role="img" aria-label="Last 7 days dairy sales revenue chart">
              {analytics.days.map((d, idx) => {
                const barW = 54;
                const x = 35 + idx * 92;
                const barH = Math.max(8, Math.round((d.revenue / maxChartRev) * 115));
                const y = 140 - barH;
                return (
                  <g key={d.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={8}
                      fill={d.revenue > 0 ? 'var(--vsr-saffron)' : 'var(--glass-border)'}
                    />
                    <text x={x + barW / 2} y={y - 6} textAnchor="middle" fill="var(--text-primary)" fontSize="11" fontWeight="700">
                      ₹{d.revenue}
                    </text>
                    <text x={x + barW / 2} y={162} textAnchor="middle" fill="var(--text-muted)" fontSize="11">
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
              <Package size={18} style={{ verticalAlign: 'text-bottom' }} /> Product Pricing, Stock &amp; Alert Thresholds
            </h2>
            <div className="vsr-grid-2">
              {products.map((prod) => (
                <AdminInventoryCard
                  key={prod.id}
                  product={prod}
                  onSave={updateProductPricingAndStock}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Orders, Riders & Refund Queue */}
      {tab === 'ORDERS' && (
        <div style={{ display: 'grid', gap: 16 }}>
          {refundRequests.length > 0 && (
            <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                Refund &amp; Cancellation Queue ({refundRequests.length})
              </h2>
              {refundRequests.map((ref) => (
                <div
                  key={ref.id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--chip-bg)',
                    border: '1px solid var(--glass-border)',
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <strong>
                      {ref.orderNumber} • ₹{ref.amountInr} (+91 {ref.customerPhone})
                    </strong>
                    <span className="vsr-pill">{ref.status}</span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>Reason: {ref.reason}</div>
                  {ref.status === 'REQUESTED' || ref.status === 'APPROVED' ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <input
                        type="text"
                        className="vsr-input"
                        style={{ flex: 1, minWidth: 180 }}
                        placeholder="Admin note / UPI refund Tx ID"
                        value={refundNotes[ref.orderNumber] ?? ''}
                        onChange={(e) =>
                          setRefundNotes((prev) => ({ ...prev, [ref.orderNumber]: e.target.value }))
                        }
                      />
                      {ref.status === 'REQUESTED' && (
                        <button
                          type="button"
                          onClick={() =>
                            void decideRefundRequest(
                              ref.orderNumber,
                              'APPROVED',
                              refundNotes[ref.orderNumber] || 'Approved by CH. Harish',
                            )
                          }
                          className="vsr-btn vsr-btn-secondary"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void decideRefundRequest(
                            ref.orderNumber,
                            'PROCESSED',
                            refundNotes[ref.orderNumber] || 'UPI refund settled',
                          )
                        }
                        className="vsr-btn vsr-btn-success"
                      >
                        Mark Refunded
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void decideRefundRequest(
                            ref.orderNumber,
                            'REJECTED',
                            refundNotes[ref.orderNumber] || 'Not eligible',
                          )
                        }
                        className="vsr-btn vsr-btn-danger"
                      >
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['ALL', 'PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrderStatusFilter(st)}
                className="vsr-btn"
                style={{
                  minHeight: 36,
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontSize: '0.8rem',
                  background: orderStatusFilter === st ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                  color: orderStatusFilter === st ? 'var(--on-accent)' : 'var(--text-primary)',
                }}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
              No orders in this status filter.
            </div>
          ) : (
            filteredOrders.map((order) => {
              const nextStatus: OrderStatus | null =
                order.orderStatus === 'PLACED'
                  ? 'CONFIRMED'
                  : order.orderStatus === 'CONFIRMED'
                  ? 'PACKED'
                  : order.orderStatus === 'PACKED'
                  ? 'OUT_FOR_DELIVERY'
                  : order.orderStatus === 'OUT_FOR_DELIVERY'
                  ? 'DELIVERED'
                  : null;
              const edit = riderEdits[order.orderNumber] ?? {
                name: order.riderName,
                phone: order.riderPhone,
              };
              return (
                <div key={order.orderNumber} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>
                        {order.orderNumber} • ₹{order.totalInr} • {order.customerName} (+91 {order.customerPhone})
                      </strong>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {order.houseNo}, {order.streetLocality} ({order.pinCode}) • {order.paymentMethod} ({order.paymentStatus})
                      </div>
                    </div>
                    <span className="vsr-pill">{ORDER_STATUS_META[order.orderStatus].label}</span>
                  </div>

                  {order.orderStatus !== 'DELIVERED' && order.orderStatus !== 'CANCELLED' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <input
                        type="text"
                        className="vsr-input"
                        style={{ flex: 1, minWidth: 140 }}
                        value={edit.name}
                        onChange={(e) =>
                          setRiderEdits((prev) => ({
                            ...prev,
                            [order.orderNumber]: { ...edit, name: e.target.value },
                          }))
                        }
                        placeholder="Rider name"
                      />
                      <input
                        type="text"
                        className="vsr-input"
                        style={{ flex: 1, minWidth: 140 }}
                        value={edit.phone}
                        onChange={(e) =>
                          setRiderEdits((prev) => ({
                            ...prev,
                            [order.orderNumber]: { ...edit, phone: e.target.value },
                          }))
                        }
                        placeholder="Rider phone"
                      />
                      <button
                        type="button"
                        onClick={() => void assignOrderRider(order.orderNumber, edit.name, edit.phone)}
                        className="vsr-btn vsr-btn-secondary"
                      >
                        Assign Rider
                      </button>
                      {nextStatus && (
                        <button
                          type="button"
                          onClick={() => void advanceOrderStatus(order.orderNumber, nextStatus)}
                          className="vsr-btn vsr-btn-primary"
                        >
                          <CheckCircle2 size={15} /> Mark {ORDER_STATUS_META[nextStatus].label}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Subscriptions */}
      {tab === 'SUBSCRIPTIONS' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {subscriptions.length === 0 ? (
            <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
              No customer subscriptions registered yet.
            </div>
          ) : (
            subscriptions.map((sub) => (
              <div key={sub.id} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <div>
                  <strong>
                    {sub.subscriptionCode} • {sub.customerName} (+91 {sub.customerPhone})
                  </strong>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {sub.productName} ({sub.variantLabel} × {sub.quantity}) • {sub.frequency} ({sub.slot}) • Renewal {sub.nextRenewalDate}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className="vsr-pill">{sub.status}</span>
                  {sub.status !== 'CANCELLED' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void updateSubscriptionAction(sub.id, sub.status === 'ACTIVE' ? 'PAUSE' : 'RESUME')
                        }
                        className="vsr-btn vsr-btn-secondary"
                        style={{ minHeight: 36, fontSize: '0.8rem' }}
                      >
                        {sub.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void updateSubscriptionAction(sub.id, 'SEND_RENEWAL_REMINDER')}
                        className="vsr-btn vsr-btn-primary"
                        style={{ minHeight: 36, fontSize: '0.8rem' }}
                      >
                        <BellRing size={14} /> Send Renewal Reminder
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Customers & Enquiries */}
      {tab === 'CUSTOMERS' && (
        <div className="vsr-grid-2" style={{ alignItems: 'start' }}>
          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
              Customer Directory ({adminCustomers.length})
            </h2>
            {adminCustomers.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>Customers appear once verified or after placing an order.</p>
            ) : (
              adminCustomers.map((c) => (
                <div
                  key={c.phone}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--chip-bg)',
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div>
                    <strong>{c.name}</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      +91 {c.phone} {c.email ? `• ${c.email}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong style={{ color: 'var(--accent-primary)' }}>₹{c.totalSpentInr}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.orderCount} order(s)</div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
              Support Enquiries ({enquiries.length})
            </h2>
            {enquiries.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>No pending enquiries.</p>
            ) : (
              enquiries.map((enq) => (
                <div
                  key={enq.id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--chip-bg)',
                    border: '1px solid var(--glass-border)',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>
                      {enq.referenceCode} • {enq.customerName}
                    </strong>
                    <span className="vsr-pill" style={{ fontSize: '0.74rem' }}>
                      {enq.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    +91 {enq.phone} • {enq.category}
                  </div>
                  <div style={{ fontSize: '0.88rem' }}>{enq.message}</div>
                  {enq.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={() => void resolveEnquiry(enq.id)}
                      className="vsr-btn vsr-btn-secondary"
                      style={{ minHeight: 36 }}
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Payment Ledger & Notification Automation */}
      {tab === 'PAYMENTS' && (
        <div className="vsr-grid-2" style={{ alignItems: 'start' }}>
          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                Payment Ledger ({paymentTransactions.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  exportCsvReport(
                    `vsr-dairy-payments-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Receipt', 'OrderNumber', 'Phone', 'Method', 'AmountINR', 'Status', 'UTR', 'Date'],
                    paymentTransactions.map((t) => [
                      t.receiptNumber,
                      t.orderNumber,
                      t.customerPhone,
                      t.method,
                      t.amountInr,
                      t.status,
                      t.utrNumber || '',
                      new Date(t.createdAtMillis).toISOString(),
                    ]),
                  );
                  showToast('Exported payment report CSV.');
                }}
                className="vsr-btn vsr-btn-primary"
                style={{ minHeight: 38, fontSize: '0.82rem' }}
              >
                <Download size={15} /> Export CSV
              </button>
            </div>

            {paymentTransactions.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>No recorded transactions yet.</p>
            ) : (
              paymentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--chip-bg)',
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <div>
                    <strong>
                      {tx.orderNumber} • ₹{tx.amountInr} ({tx.method})
                    </strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {tx.receiptNumber} • +91 {tx.customerPhone}
                      {tx.utrNumber ? ` • UTR ${tx.utrNumber}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="vsr-pill" style={{ fontSize: '0.76rem' }}>
                      {tx.status}
                    </span>
                    {tx.method === 'UPI' &&
                      (tx.status === 'PENDING' || tx.status === 'UTR_SUBMITTED' || tx.status === 'FAILED') && (
                        <>
                          <input
                            type="text"
                            className="vsr-input"
                            placeholder="Enter 10–22 char UTR"
                            aria-label={`UPI UTR for ${tx.orderNumber}`}
                            value={adminUtrEdits[tx.orderNumber] ?? tx.utrNumber ?? ''}
                            onChange={(e) =>
                              setAdminUtrEdits((prev) => ({
                                ...prev,
                                [tx.orderNumber]: e.target.value.toUpperCase(),
                              }))
                            }
                            style={{
                              width: 180,
                              minHeight: 34,
                              padding: '4px 10px',
                              fontSize: '0.78rem',
                            }}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const utrVal = (adminUtrEdits[tx.orderNumber] ?? tx.utrNumber ?? '').trim();
                              const res = await adminVerifyUpi(tx.orderNumber, utrVal);
                              if (!res.ok && res.error) showToast(res.error);
                            }}
                            className="vsr-btn vsr-btn-success"
                            style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.76rem' }}
                          >
                            <CheckCircle2 size={14} /> Confirm Paid
                          </button>
                          {tx.status !== 'FAILED' && (
                            <button
                              type="button"
                              onClick={() =>
                                void markPaymentFailed(
                                  tx.orderNumber,
                                  'UPI credit not received / invalid UTR',
                                )
                              }
                              className="vsr-btn vsr-btn-danger"
                              style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.76rem' }}
                            >
                              <AlertTriangle size={14} /> Reject / Mark Failed
                            </button>
                          )}
                        </>
                      )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
              <RefreshCw size={16} style={{ verticalAlign: 'text-bottom' }} /> Automated Alert Log ({notifications.length})
            </h2>
            {notifications.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                Order confirmations, low-stock alerts, and renewal reminders will log here automatically.
              </p>
            ) : (
              notifications.slice(0, 20).map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    background: 'var(--chip-bg)',
                    border: '1px solid var(--glass-border)',
                    display: 'grid',
                    gap: 3,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                    <strong>{n.title}</strong>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{n.channel}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{n.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const AdminInventoryCard: React.FC<{
  product: DairyProduct;
  onSave: (
    id: string,
    half: number,
    full: number,
    stock: number,
    avail: boolean,
    threshold: number,
  ) => Promise<void>;
}> = ({ product, onSave }) => {
  const [fullPrice, setFullPrice] = useState(String(product.fullPriceInr));
  const [halfPrice, setHalfPrice] = useState(String(product.halfPriceInr));
  const [stock, setStock] = useState(String(product.stockQty));
  const [threshold, setThreshold] = useState(String(product.lowStockThreshold));
  const [available, setAvailable] = useState(product.isAvailable);

  useEffect(() => {
    setFullPrice(String(product.fullPriceInr));
    setHalfPrice(String(product.halfPriceInr));
    setStock(String(product.stockQty));
    setThreshold(String(product.lowStockThreshold));
    setAvailable(product.isAvailable);
  }, [
    product.id,
    product.fullPriceInr,
    product.halfPriceInr,
    product.stockQty,
    product.lowStockThreshold,
    product.isAvailable,
  ]);

  return (
    <div
      style={{
        padding: 14,
        borderRadius: 16,
        background: 'var(--chip-bg)',
        border: product.stockQty <= product.lowStockThreshold ? '1.5px solid var(--vsr-saffron)' : '1px solid var(--glass-border)',
        display: 'grid',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>{product.name}</strong>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem' }}>
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
          Active
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 8 }}>
        <div>
          <label className="vsr-label">{product.fullLabel} (₹)</label>
          <input
            type="number"
            className="vsr-input"
            value={fullPrice}
            onChange={(e) => {
              const v = e.target.value;
              setFullPrice(v);
              const n = parseInt(v, 10);
              if (!Number.isNaN(n)) setHalfPrice(String(halfPriceFromFull(n)));
            }}
          />
        </div>
        <div>
          <label className="vsr-label">{product.halfLabel} (₹)</label>
          <input
            type="number"
            className="vsr-input"
            value={halfPrice}
            onChange={(e) => setHalfPrice(e.target.value)}
          />
        </div>
        <div>
          <label className="vsr-label">Stock</label>
          <input
            type="number"
            min={0}
            className="vsr-input"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
          />
        </div>
        <div>
          <label className="vsr-label">Min Alert</label>
          <input
            type="number"
            min={0}
            className="vsr-input"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          const parsedHalf = parseInt(halfPrice, 10);
          const parsedFull = parseInt(fullPrice, 10);
          const parsedStock = parseInt(stock, 10);
          const parsedThreshold = parseInt(threshold, 10);
          void onSave(
            product.id,
            Number.isNaN(parsedHalf) || parsedHalf <= 0 ? product.halfPriceInr : parsedHalf,
            Number.isNaN(parsedFull) || parsedFull <= 0 ? product.fullPriceInr : parsedFull,
            Number.isNaN(parsedStock) ? product.stockQty : Math.max(0, parsedStock),
            available,
            Number.isNaN(parsedThreshold) ? product.lowStockThreshold : Math.max(0, parsedThreshold),
          );
        }}
        className="vsr-btn vsr-btn-primary"
        style={{ minHeight: 38 }}
      >
        Save {product.name}
      </button>
    </div>
  );
};
