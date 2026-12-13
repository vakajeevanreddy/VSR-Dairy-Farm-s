import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bike,
  LayoutDashboard,
  Lock,
  LockOpen,
  MessageCircle,
  Navigation,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  ORDER_STATUS_META,
  VSR_CONSTANTS,
  halfPriceFromFull,
} from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { DairyProduct, OrderStatus } from '../types/dairy';
import {
  KAVALI_MAPS_EMBED_URL,
  openMapsToKavaliHub,
  openWhatsAppSupport,
} from '../utils/externalLinks';

const ENQUIRY_CATEGORIES = ['Product Enquiry', 'Bulk Order', 'Delivery Issue', 'Order Help'];

export const SupportOwnerPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    products,
    orders,
    enquiries,
    session,
    riderName,
    setIsRiderModeEnabled,
    submitEnquiry,
    resolveEnquiry,
    isAdminConfigured,
    claimAdminPasscode,
    unlockOwnerMode,
    lockOwnerMode,
    updateProductPricingAndStock,
    advanceOrderStatus,
  } = useStore();

  const [enqName, setEnqName] = useState(session.name);
  const [enqPhone, setEnqPhone] = useState(session.phone);
  const [enqCategory, setEnqCategory] = useState(ENQUIRY_CATEGORIES[0]);
  const [enqOrderNo, setEnqOrderNo] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [ownerPinInput, setOwnerPinInput] = useState('');
  const [ownerPinError, setOwnerPinError] = useState<string | null>(null);
  const [ownerUnlocking, setOwnerUnlocking] = useState(false);

  useEffect(() => {
    document.title = `Support & Owner Portal • ${VSR_CONSTANTS.BRAND_NAME}`;
  }, []);

  useEffect(() => {
    if (session.name) setEnqName((prev) => prev || session.name);
    if (session.phone) setEnqPhone((prev) => prev || session.phone);
  }, [session.name, session.phone]);

  const pendingOrdersCount = orders.filter(
    (o) => o.orderStatus !== 'DELIVERED' && o.orderStatus !== 'CANCELLED',
  ).length;

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitEnquiry({
      customerName: enqName,
      phone: enqPhone,
      category: enqCategory,
      orderNumber: enqOrderNo,
      message: enqMessage,
    });
    if (ok) {
      setEnqOrderNo('');
      setEnqMessage('');
    }
  };

  const handleOwnerAuth = async () => {
    if (ownerUnlocking) return;
    setOwnerPinError(null);
    setOwnerUnlocking(true);
    try {
      const res = isAdminConfigured
        ? await unlockOwnerMode(ownerPinInput)
        : await claimAdminPasscode(ownerPinInput);
      if (!res.ok) {
        setOwnerPinError(res.error || 'Could not verify admin passcode.');
      } else {
        setOwnerPinInput('');
      }
    } finally {
      setOwnerUnlocking(false);
    }
  };

  return (
    <div className="vsr-grid-2 vsr-fade-up" style={{ alignItems: 'start' }}>
      {/* Left Column: Contact + Maps + Delivery Rider Option */}
      <div style={{ display: 'grid', gap: 18 }}>
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800 }}>
            Contact {VSR_CONSTANTS.BRAND_NAME}
          </h1>
          <p className="vsr-serif-italic" style={{ margin: 0, color: 'var(--accent-primary)' }}>
            If you have any queries please feel free to reach us!
          </p>
          <div style={{ fontSize: '0.94rem', lineHeight: 1.6 }}>
            <div>
              <strong>Owner:</strong> {VSR_CONSTANTS.OWNER_NAME}
            </div>
            <div>
              <strong>Contact &amp; WhatsApp:</strong> {VSR_CONSTANTS.PHONE_DISPLAY}
            </div>
            <div>
              <strong>Location:</strong> {VSR_CONSTANTS.ADDRESS}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="button"
              onClick={() =>
                openWhatsAppSupport(
                  `Hello ${VSR_CONSTANTS.OWNER_NAME}, I have a query regarding ${VSR_CONSTANTS.BRAND_NAME} (${VSR_CONSTANTS.LANDMARK}).`,
                )
              }
              className="vsr-btn vsr-btn-whatsapp"
            >
              <MessageCircle size={17} /> WhatsApp
            </button>
            <a href={`tel:+${VSR_CONSTANTS.PHONE_RAW}`} className="vsr-btn vsr-btn-secondary">
              <Phone size={17} /> Call Harish
            </a>
          </div>

          <div
            style={{
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid var(--glass-border)',
              height: 190,
            }}
          >
            <iframe
              title="VSR Dairy Farms Location Map"
              src={KAVALI_MAPS_EMBED_URL}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
            />
          </div>

          <button type="button" onClick={openMapsToKavaliHub} className="vsr-btn vsr-btn-secondary">
            <Navigation size={16} /> Google Maps: {VSR_CONSTANTS.LANDMARK}
          </button>
        </div>

        {/* Delivery Rider Portal Card */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bike size={26} color="var(--accent-primary)" />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>Delivery Rider Option</h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Active Rider: {riderName} • {pendingOrdersCount} active deliveries
              </div>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            Update live Kavali checkpoints, share live GPS, open turn-by-turn customer directions, and mark orders
            delivered to notify both customer and {VSR_CONSTANTS.OWNER_NAME}.
          </p>
          <button
            type="button"
            onClick={() => {
              setIsRiderModeEnabled(true);
              navigate('/track');
            }}
            className="vsr-btn vsr-btn-primary"
          >
            <Bike size={17} /> Open Rider Console &amp; Tracking
          </button>
        </div>
      </div>

      {/* Right Column: Customer Enquiry Form + Owner Manager */}
      <div style={{ display: 'grid', gap: 18 }}>
        <form onSubmit={handleEnquirySubmit} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>Send an Enquiry</h2>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {ENQUIRY_CATEGORIES.map((cat) => {
              const active = enqCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEnqCategory(cat)}
                  className="vsr-btn"
                  style={{
                    minHeight: 34,
                    padding: '4px 12px',
                    fontSize: '0.8rem',
                    borderRadius: 999,
                    background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                    color: active ? 'var(--on-accent)' : 'var(--text-primary)',
                    borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div>
            <label className="vsr-label" htmlFor="enq-name">
              Your Name *
            </label>
            <input
              id="enq-name"
              required
              type="text"
              className="vsr-input"
              value={enqName}
              onChange={(e) => setEnqName(e.target.value)}
            />
          </div>

          <div>
            <label className="vsr-label" htmlFor="enq-phone">
              10-Digit Mobile Number *
            </label>
            <input
              id="enq-phone"
              required
              type="tel"
              className="vsr-input"
              value={enqPhone}
              onChange={(e) => setEnqPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>

          <div>
            <label className="vsr-label" htmlFor="enq-order">
              Order ID (Optional)
            </label>
            <input
              id="enq-order"
              type="text"
              className="vsr-input"
              value={enqOrderNo}
              onChange={(e) => setEnqOrderNo(e.target.value)}
            />
          </div>

          <div>
            <label className="vsr-label" htmlFor="enq-msg">
              How can {VSR_CONSTANTS.OWNER_NAME} help you? *
            </label>
            <textarea
              id="enq-msg"
              required
              rows={3}
              className="vsr-textarea"
              value={enqMessage}
              onChange={(e) => setEnqMessage(e.target.value)}
            />
          </div>

          <button type="submit" className="vsr-btn vsr-btn-primary">
            <Send size={16} /> Submit Enquiry
          </button>
        </form>

        {/* Owner Dashboard Quick Access */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={22} color="var(--accent-primary)" />
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                  Owner Manager ({VSR_CONSTANTS.OWNER_NAME})
                </h2>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Edit live prices, stock, refunds &amp; analytics
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link to="/admin" className="vsr-btn vsr-btn-secondary" style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}>
                <LayoutDashboard size={15} /> Full Admin Console
              </Link>
              {session.isOwnerModeUnlocked && (
                <button type="button" onClick={lockOwnerMode} className="vsr-btn vsr-btn-secondary" style={{ minHeight: 38 }}>
                  <Lock size={15} /> Lock
                </button>
              )}
            </div>
          </div>

          {!session.isOwnerModeUnlocked ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="password"
                  className="vsr-input"
                  aria-label="Owner passcode"
                  placeholder={isAdminConfigured ? 'Enter Owner Passcode' : 'Create Owner Passcode (4+ chars)'}
                  value={ownerPinInput}
                  onChange={(e) => {
                    setOwnerPinInput(e.target.value);
                    setOwnerPinError(null);
                  }}
                />
                <button
                  type="button"
                  disabled={ownerUnlocking}
                  onClick={() => void handleOwnerAuth()}
                  className="vsr-btn vsr-btn-primary"
                >
                  <LockOpen size={16} />
                  {ownerUnlocking ? 'Checking...' : isAdminConfigured ? 'Unlock' : 'Claim & Unlock'}
                </button>
              </div>
              {ownerPinError && (
                <div style={{ color: 'var(--status-error)', fontSize: '0.84rem', fontWeight: 700 }}>
                  {ownerPinError}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ fontWeight: 800, color: 'var(--accent-primary)' }}>
                Manage Product Prices &amp; Stock
              </div>
              {products.map((prod) => (
                <OwnerProductEditor
                  key={prod.id}
                  product={prod}
                  onSave={updateProductPricingAndStock}
                />
              ))}

              {orders.length > 0 && (
                <>
                  <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)' }} />
                  <div style={{ fontWeight: 800, color: 'var(--accent-primary)' }}>
                    Advance Order Tracking
                  </div>
                  {orders.map((order) => {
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
                    return (
                      <div
                        key={order.orderNumber}
                        style={{
                          padding: 12,
                          borderRadius: 14,
                          background: 'var(--chip-bg)',
                          border: '1px solid var(--glass-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 800 }}>
                            {order.orderNumber} • ₹{order.totalInr}
                          </div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {order.customerName} • {ORDER_STATUS_META[order.orderStatus].label}
                          </div>
                        </div>
                        {nextStatus ? (
                          <button
                            type="button"
                            onClick={() => void advanceOrderStatus(order.orderNumber, nextStatus)}
                            className="vsr-btn vsr-btn-primary"
                            style={{ minHeight: 38, fontSize: '0.82rem' }}
                          >
                            Mark {ORDER_STATUS_META[nextStatus].label}
                          </button>
                        ) : (
                          <strong style={{ color: 'var(--status-success)' }}>Completed</strong>
                        )}
                      </div>
                    );
                  })}
                </>
              )}

              {enquiries.length > 0 && (
                <>
                  <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)' }} />
                  <div style={{ fontWeight: 800, color: 'var(--accent-primary)' }}>
                    Customer Enquiries ({enquiries.length})
                  </div>
                  {enquiries.map((enq) => (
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
                        <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{enq.status}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        +91 {enq.phone} • {enq.category}
                      </div>
                      <div style={{ fontSize: '0.9rem' }}>{enq.message}</div>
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
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const OwnerProductEditor: React.FC<{
  product: DairyProduct;
  onSave: (id: string, half: number, full: number, stock: number, avail: boolean) => Promise<void>;
}> = ({ product, onSave }) => {
  const [fullPrice, setFullPrice] = useState(String(product.fullPriceInr));
  const [halfPrice, setHalfPrice] = useState(String(product.halfPriceInr));
  const [stock, setStock] = useState(String(product.stockQty));
  const [available, setAvailable] = useState(product.isAvailable);

  useEffect(() => {
    setFullPrice(String(product.fullPriceInr));
    setHalfPrice(String(product.halfPriceInr));
    setStock(String(product.stockQty));
    setAvailable(product.isAvailable);
  }, [product.id, product.fullPriceInr, product.halfPriceInr, product.stockQty, product.isAvailable]);

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 14,
        background: 'var(--chip-bg)',
        border: '1px solid var(--glass-border)',
        display: 'grid',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>{product.name}</strong>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem' }}>
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
          Active
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))', gap: 8 }}>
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
      </div>
      <button
        type="button"
        onClick={() => {
          const parsedHalf = parseInt(halfPrice, 10);
          const parsedFull = parseInt(fullPrice, 10);
          const parsedStock = parseInt(stock, 10);
          void onSave(
            product.id,
            Number.isNaN(parsedHalf) || parsedHalf <= 0 ? product.halfPriceInr : parsedHalf,
            Number.isNaN(parsedFull) || parsedFull <= 0 ? product.fullPriceInr : parsedFull,
            Number.isNaN(parsedStock) ? product.stockQty : Math.max(0, parsedStock),
            available,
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
