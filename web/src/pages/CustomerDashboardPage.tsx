import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { KAVALI_ZONES, ORDER_STATUS_META, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { downloadBrandedInvoicePdf } from '../utils/externalLinks';

type AccountTab = 'ORDERS' | 'ADDRESSES' | 'SUBSCRIPTIONS' | 'WISHLIST' | 'ALERTS';

export const CustomerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    session,
    needsSessionReauth,
    openLoginModal,
    logoutCustomer,
    updateCustomerProfile,
    savedAddresses,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
    orders,
    setActiveOrderNumber,
    reorderOrder,
    openInvoiceModal,
    subscriptions,
    updateSubscriptionAction,
    products,
    wishlistIds,
    recentlyViewedIds,
    notifications,
    unreadNotificationCount,
    markNotificationsRead,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<AccountTab>('ORDERS');
  const [profileName, setProfileName] = useState(session.name);
  const [profileEmail, setProfileEmail] = useState(session.email);

  const [addrLabel, setAddrLabel] = useState<'Home' | 'Work' | 'Family'>('Home');
  const [addrRecipient, setAddrRecipient] = useState(session.name);
  const [addrHouse, setAddrHouse] = useState('');
  const [addrLocality, setAddrLocality] = useState(KAVALI_ZONES[0].areaName);
  const [addrPin, setAddrPin] = useState(KAVALI_ZONES[0].pinCode);
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrDefault, setAddrDefault] = useState(true);

  useEffect(() => {
    document.title = `My Account • ${VSR_CONSTANTS.BRAND_NAME}`;
  }, []);

  useEffect(() => {
    if (session.name) {
      setProfileName((prev) => prev || session.name);
      setAddrRecipient((prev) => prev || session.name);
    }
    if (session.email) setProfileEmail((prev) => prev || session.email);
  }, [session.name, session.email]);

  const myOrders = session.isVerified
    ? orders.filter((o) => o.customerPhone === session.phone)
    : [];
  const mySubscriptions = session.isVerified
    ? subscriptions.filter((s) => s.customerPhone === session.phone)
    : [];
  const myNotifications = session.isOwnerModeUnlocked
    ? notifications
    : session.isVerified
    ? notifications.filter(
        (n) => n.recipientRole === 'CUSTOMER' && n.recipientContact === session.phone,
      )
    : [];
  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));
  const recentProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCustomerProfile(profileName, profileEmail);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrHouse.trim() || addrPin.trim().length !== 6) {
      showToast('Enter house number and 6-digit Kavali PIN code.');
      return;
    }
    await saveAddress({
      label: addrLabel,
      recipientName: addrRecipient.trim() || session.name || 'Customer',
      houseNo: addrHouse.trim(),
      streetLocality: addrLocality.trim(),
      city: 'Kavali',
      pinCode: addrPin.trim(),
      landmark: addrLandmark.trim(),
      isDefault: addrDefault,
    });
    setAddrHouse('');
    setAddrLandmark('');
  };

  return (
    <div style={{ display: 'grid', gap: 20 }} className="vsr-fade-up">
      {/* Customer Header Card */}
      <section className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--chip-bg)',
              border: '2px solid var(--vsr-saffron)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <UserCircle2 size={32} color="var(--accent-primary)" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800 }}>
              {session.isVerified ? `Welcome, ${session.name || 'Valued Customer'}` : 'Customer Portal'}
            </h1>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {session.isVerified ? (
                <>
                  <span style={{ color: 'var(--status-success)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={14} /> +91 {session.phone}
                  </span>
                  {session.email && <span>• {session.email}</span>}
                  {needsSessionReauth && (
                    <span style={{ color: 'var(--vsr-saffron)', fontWeight: 700 }}>
                      • Live session expired — re-verify OTP to sync updates
                    </span>
                  )}
                </>
              ) : (
                <span>Verify your mobile number via OTP to sync orders, wishlist &amp; subscriptions.</span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {session.isVerified ? (
            <>
              {needsSessionReauth && (
                <button type="button" onClick={openLoginModal} className="vsr-btn vsr-btn-primary">
                  Re-Verify OTP
                </button>
              )}
              <button type="button" onClick={logoutCustomer} className="vsr-btn vsr-btn-secondary">
                <LogOut size={15} /> Log Out
              </button>
            </>
          ) : (
            <button type="button" onClick={openLoginModal} className="vsr-btn vsr-btn-primary">
              Login with Mobile OTP
            </button>
          )}
          <Link to="/shop" className="vsr-btn vsr-btn-secondary">
            <ShoppingCart size={15} /> Shop Dairy
          </Link>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="tablist" aria-label="Customer account sections">
        {(
          [
            { id: 'ORDERS' as AccountTab, label: `Orders (${myOrders.length})`, icon: Package },
            { id: 'ADDRESSES' as AccountTab, label: `Profile & Addresses (${savedAddresses.length})`, icon: MapPin },
            { id: 'SUBSCRIPTIONS' as AccountTab, label: `Subscriptions (${mySubscriptions.length})`, icon: CalendarCheck },
            { id: 'WISHLIST' as AccountTab, label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
            { id: 'ALERTS' as AccountTab, label: `Alerts (${unreadNotificationCount})`, icon: Bell },
          ]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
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
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Orders & 1-Tap Reorder */}
      {tab === 'ORDERS' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {myOrders.length === 0 ? (
            <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 36 }}>
              <Package size={42} color="var(--accent-primary)" />
              <h2 style={{ marginBottom: 6 }}>No orders placed yet</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                Order fresh buffalo milk, paneer, ghee, or curd to view live Kavali tracking and receipts here.
              </p>
              <Link to="/shop" className="vsr-btn vsr-btn-primary" style={{ marginTop: 14 }}>
                Explore Fresh Dairy
              </Link>
            </div>
          ) : (
            myOrders.map((order) => (
              <div key={order.orderNumber} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                      {order.orderNumber} • ₹{order.totalInr}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {new Date(order.createdAtMillis).toLocaleString('en-IN')} • {order.paymentMethod} ({order.paymentStatus})
                    </div>
                  </div>
                  <span
                    className="vsr-pill"
                    style={{
                      color:
                        order.orderStatus === 'DELIVERED'
                          ? 'var(--status-success)'
                          : order.orderStatus === 'CANCELLED'
                          ? 'var(--status-error)'
                          : 'var(--accent-primary)',
                    }}
                  >
                    {ORDER_STATUS_META[order.orderStatus].label}
                  </span>
                </div>

                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {order.items.map((it) => `${it.productName} (${it.variantLabel}) × ${it.quantity}`).join(' • ')}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => reorderOrder(order)}
                    className="vsr-btn vsr-btn-primary"
                    style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                  >
                    <RotateCcw size={15} /> Reorder Same Items
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveOrderNumber(order.orderNumber);
                      navigate('/track');
                    }}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                  >
                    <Clock size={15} /> Track / Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => openInvoiceModal(order)}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                  >
                    <FileText size={15} /> Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => void downloadBrandedInvoicePdf(order)}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                  >
                    <Download size={15} /> PDF
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Profile & Saved Addresses */}
      {tab === 'ADDRESSES' && (
        <div className="vsr-grid-2" style={{ alignItems: 'start' }}>
          <form onSubmit={handleSaveProfile} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Customer Profile</h2>
            <div>
              <label className="vsr-label" htmlFor="prof-name">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                className="vsr-input"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="prof-email">
                Email Address (Order &amp; Subscription Receipts)
              </label>
              <input
                id="prof-email"
                type="email"
                className="vsr-input"
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </div>
            <button type="submit" className="vsr-btn vsr-btn-primary">
              Save Profile
            </button>

            <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)' }} />

            <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>
              Saved Kavali Addresses ({savedAddresses.length})
            </h3>
            {savedAddresses.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No saved addresses yet. Add one on the right for 1-tap checkout.
              </p>
            ) : (
              savedAddresses.map((addr) => (
                <div
                  key={addr.id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--chip-bg)',
                    border: addr.isDefault ? '1.5px solid var(--vsr-saffron)' : '1px solid var(--glass-border)',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>
                      {addr.label} • {addr.recipientName}
                    </strong>
                    {addr.isDefault && (
                      <span className="vsr-pill" style={{ fontSize: '0.72rem', color: 'var(--status-success)' }}>
                        Default
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {addr.houseNo}, {addr.streetLocality}, Kavali - {addr.pinCode}
                    {addr.landmark ? ` (${addr.landmark})` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultAddress(addr.id)}
                        className="vsr-btn vsr-btn-secondary"
                        style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem' }}
                      >
                        <CheckCircle2 size={14} /> Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteAddress(addr.id)}
                      className="vsr-btn vsr-btn-danger"
                      style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem' }}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </form>

          <form onSubmit={handleAddAddress} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
              <Plus size={18} style={{ verticalAlign: 'text-bottom' }} /> Add Delivery Address
            </h2>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['Home', 'Work', 'Family'] as const).map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setAddrLabel(lbl)}
                  className="vsr-btn"
                  style={{
                    minHeight: 36,
                    padding: '4px 12px',
                    fontSize: '0.8rem',
                    borderRadius: 999,
                    background: addrLabel === lbl ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                    color: addrLabel === lbl ? 'var(--on-accent)' : 'var(--text-primary)',
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div>
              <label className="vsr-label" htmlFor="addr-recip">
                Recipient Name *
              </label>
              <input
                id="addr-recip"
                required
                type="text"
                className="vsr-input"
                value={addrRecipient}
                onChange={(e) => setAddrRecipient(e.target.value)}
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="addr-house">
                House / Flat No *
              </label>
              <input
                id="addr-house"
                required
                type="text"
                className="vsr-input"
                value={addrHouse}
                onChange={(e) => setAddrHouse(e.target.value)}
                placeholder="e.g. 8-14-3"
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
              <div>
                <label className="vsr-label" htmlFor="addr-loc">
                  Street / Kavali Zone *
                </label>
                <input
                  id="addr-loc"
                  required
                  type="text"
                  className="vsr-input"
                  value={addrLocality}
                  onChange={(e) => setAddrLocality(e.target.value)}
                />
              </div>
              <div>
                <label className="vsr-label" htmlFor="addr-pin">
                  PIN Code *
                </label>
                <input
                  id="addr-pin"
                  required
                  maxLength={6}
                  type="text"
                  className="vsr-input"
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>
            </div>
            <div>
              <label className="vsr-label" htmlFor="addr-landmark">
                Landmark / Delivery Note
              </label>
              <input
                id="addr-landmark"
                type="text"
                className="vsr-input"
                value={addrLandmark}
                onChange={(e) => setAddrLandmark(e.target.value)}
                placeholder="Near Sai Baba Temple gate..."
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={addrDefault}
                onChange={(e) => setAddrDefault(e.target.checked)}
              />
              Set as default checkout address
            </label>
            <button type="submit" className="vsr-btn vsr-btn-primary">
              Save Delivery Address
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Subscriptions Summary */}
      {tab === 'SUBSCRIPTIONS' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>My Dairy Subscriptions</h2>
            <Link to="/subscriptions" className="vsr-btn vsr-btn-primary">
              <Plus size={16} /> New Dairy Subscription
            </Link>
          </div>
          {mySubscriptions.length === 0 ? (
            <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 32 }}>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                You don’t have an active milk or dairy subscription yet.
              </p>
            </div>
          ) : (
            mySubscriptions.map((sub) => (
              <div key={sub.id} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 800 }}>
                    {sub.subscriptionCode} • {sub.productName} ({sub.variantLabel} × {sub.quantity})
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {sub.frequency} ({sub.slot}) • Next Drop: {sub.nextDeliveryDate} • Status: {sub.status}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {sub.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => updateSubscriptionAction(sub.id, 'PAUSE')}
                      className="vsr-btn vsr-btn-secondary"
                      style={{ minHeight: 38, fontSize: '0.82rem' }}
                    >
                      Pause
                    </button>
                  )}
                  {sub.status === 'PAUSED' && (
                    <button
                      type="button"
                      onClick={() => updateSubscriptionAction(sub.id, 'RESUME')}
                      className="vsr-btn vsr-btn-success"
                      style={{ minHeight: 38, fontSize: '0.82rem' }}
                    >
                      Resume
                    </button>
                  )}
                  <Link to="/subscriptions" className="vsr-btn vsr-btn-secondary" style={{ minHeight: 38, fontSize: '0.82rem' }}>
                    Manage
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Wishlist & Recently Viewed */}
      {tab === 'WISHLIST' && (
        <div style={{ display: 'grid', gap: 22 }}>
          <section style={{ display: 'grid', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
              Saved Wishlist ({wishlistProducts.length})
            </h2>
            {wishlistProducts.length === 0 ? (
              <div className="vsr-glass-card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
                Tap the heart icon on any product card to save favourites for quick ordering.
              </div>
            ) : (
              <div className="vsr-grid-products">
                {wishlistProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </section>

          {recentProducts.length > 0 && (
            <section style={{ display: 'grid', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                Recently Viewed Products
              </h2>
              <div className="vsr-grid-products">
                {recentProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Tab 5: In-App Notifications */}
      {tab === 'ALERTS' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
              Order &amp; Delivery Alerts ({myNotifications.length})
            </h2>
            {unreadNotificationCount > 0 && (
              <button
                type="button"
                onClick={() => void markNotificationsRead()}
                className="vsr-btn vsr-btn-secondary"
                style={{ minHeight: 38, fontSize: '0.82rem' }}
              >
                Mark All Read
              </button>
            )}
          </div>
          {myNotifications.length === 0 ? (
            <div className="vsr-glass-card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
              {session.isVerified
                ? 'Order confirmations, dispatch notifications, and renewal reminders appear here.'
                : 'Log in with your mobile OTP to view your personal order and delivery alerts.'}
            </div>
          ) : (
            myNotifications.map((n) => (
              <div
                key={n.id}
                className="vsr-glass-card"
                style={{
                  padding: 14,
                  borderColor: !n.isRead ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                  display: 'grid',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{n.title}</strong>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {new Date(n.createdAtMillis).toLocaleString('en-IN')}
                  </span>
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>{n.message}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
