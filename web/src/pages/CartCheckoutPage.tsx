import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { KAVALI_ZONES, VSR_CONSTANTS, findZoneByPinOrArea } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { PaymentMethod } from '../types/dairy';

export const CartCheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    cartCount,
    updateCartQty,
    removeCartItem,
    clearCart,
    couponInput,
    setCouponInput,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    checkoutPinCode,
    setCheckoutPinCode,
    checkoutLocality,
    setCheckoutLocality,
    priceBreakdown,
    session,
    needsSessionReauth,
    savedAddresses,
    saveAddress,
    openLoginModal,
    razorpayConfigured,
    isPlacingOrder,
    placeOrder,
  } = useStore();

  const [customerName, setCustomerName] = useState(session.name);
  const [customerEmail, setCustomerEmail] = useState(session.email);
  const [houseNo, setHouseNo] = useState(session.houseNo);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [saveThisAddress, setSaveThisAddress] = useState(false);
  const [addressLabel, setAddressLabel] = useState<'Home' | 'Work' | 'Family'>('Home');

  useEffect(() => {
    document.title = `Checkout • ${VSR_CONSTANTS.BRAND_NAME}`;
  }, []);

  useEffect(() => {
    if (session.name) setCustomerName((prev) => prev || session.name);
    if (session.email) setCustomerEmail((prev) => prev || session.email);
    if (session.houseNo) setHouseNo((prev) => prev || session.houseNo);
  }, [session.name, session.email, session.houseNo]);

  const activeZone = findZoneByPinOrArea(checkoutPinCode, checkoutLocality);

  if (cart.length === 0) {
    return (
      <div className="vsr-glass-card vsr-glass-card-strong vsr-fade-up" style={{ textAlign: 'center', padding: 40 }}>
        <ShoppingCart size={46} color="var(--accent-primary)" />
        <h2 style={{ marginBottom: 6 }}>Your VSR Dairy cart is empty</h2>
        <p className="vsr-serif-italic" style={{ color: 'var(--text-muted)', marginTop: 0 }}>
          Add fresh buffalo milk, paneer, ghee or curd to place a Kavali doorstep order.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
          <Link to="/shop" className="vsr-btn vsr-btn-primary">
            Browse Dairy Shop
          </Link>
          <Link to="/subscriptions" className="vsr-btn vsr-btn-secondary">
            Start Daily Milk Plan
          </Link>
        </div>
      </div>
    );
  }

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPlacingOrder) return;

    const order = await placeOrder({
      customerName: customerName || session.name,
      customerEmail: customerEmail || session.email,
      houseNo,
      streetLocality: checkoutLocality,
      pinCode: checkoutPinCode,
      deliveryNotes,
      paymentMethod,
    });

    if (order) {
      if (saveThisAddress && houseNo.trim()) {
        await saveAddress({
          label: addressLabel,
          recipientName: customerName.trim() || session.name || 'Customer',
          houseNo: houseNo.trim(),
          streetLocality: checkoutLocality.trim(),
          city: 'Kavali',
          pinCode: checkoutPinCode.trim(),
          landmark: deliveryNotes.trim(),
          isDefault: savedAddresses.length === 0,
        });
      }
      navigate('/track');
    }
  };

  return (
    <div className="vsr-grid-2 vsr-fade-up" style={{ alignItems: 'start' }}>
      {/* Left Column: Basket Items & Coupon */}
      <div style={{ display: 'grid', gap: 16 }}>
        <div
          className="vsr-glass-card vsr-glass-card-strong"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800 }}>Cart &amp; Checkout</h1>
            <div style={{ fontSize: '0.86rem', color: 'var(--accent-primary)', fontWeight: 700 }}>
              {cartCount} pack(s) ready for Kavali delivery
            </div>
          </div>
          <button type="button" onClick={clearCart} className="vsr-btn vsr-btn-secondary">
            Clear All
          </button>
        </div>

        {cart.map((item) => (
          <div
            key={item.key}
            className="vsr-glass-card vsr-glass-card-strong"
            style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14 }}
          >
            <img
              src={item.imageUrl}
              alt={item.productName}
              style={{ width: 76, height: 76, borderRadius: 14, objectFit: 'cover', flexShrink: 0 }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: '1.04rem' }}>{item.productName}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {item.variantLabel} • ₹{item.unitPriceInr} each
              </div>
              <div style={{ fontWeight: 800, color: 'var(--accent-primary)', marginTop: 4 }}>
                Line Total: ₹{item.unitPriceInr * item.quantity}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
              <button
                type="button"
                onClick={() => removeCartItem(item.key)}
                className="vsr-btn vsr-btn-secondary"
                style={{ minHeight: 34, padding: '4px 8px' }}
                aria-label={`Remove ${item.productName}`}
              >
                <Trash2 size={15} />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => updateCartQty(item.key, item.quantity - 1)}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 34, padding: '4px 9px' }}
                  aria-label={`Decrease quantity of ${item.productName}`}
                >
                  <Minus size={14} />
                </button>
                <strong style={{ minWidth: 20, textAlign: 'center' }}>{item.quantity}</strong>
                <button
                  type="button"
                  onClick={() => updateCartQty(item.key, item.quantity + 1)}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 34, padding: '4px 9px' }}
                  aria-label={`Increase quantity of ${item.productName}`}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}

        {/* Coupon Box */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
            <Tag size={18} color="var(--accent-primary)" /> Apply Coupon
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Try <strong>KAVALI10</strong> (10% off), <strong>FRESH1980</strong> (₹30 off), or{' '}
            <strong>VSR50</strong> (₹50 off ₹400+).
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="vsr-input"
              placeholder="Enter coupon code"
              aria-label="Coupon code"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            />
            {appliedCoupon ? (
              <button type="button" onClick={clearCoupon} className="vsr-btn vsr-btn-secondary">
                Remove
              </button>
            ) : (
              <button type="button" onClick={applyCoupon} className="vsr-btn vsr-btn-primary">
                Apply
              </button>
            )}
          </div>
          {priceBreakdown.couponMessage && (
            <div
              style={{
                fontSize: '0.83rem',
                fontWeight: 700,
                color: appliedCoupon ? 'var(--status-success)' : 'var(--status-error)',
              }}
            >
              {priceBreakdown.couponMessage}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: OTP Gate + Saved Addresses + Address Form + Payment */}
      <form onSubmit={handleCheckout} style={{ display: 'grid', gap: 16 }}>
        {/* OTP Gate */}
        <div
          className="vsr-glass-card vsr-glass-card-strong"
          style={needsSessionReauth ? { borderColor: 'var(--vsr-saffron)' } : undefined}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {session.isVerified && !needsSessionReauth ? (
                <CheckCircle2 size={24} color="var(--status-success)" />
              ) : (
                <ShieldCheck size={24} color="var(--accent-primary)" />
              )}
              <div>
                <div style={{ fontWeight: 800 }}>
                  {needsSessionReauth
                    ? `Re-Verify Mobile OTP (+91 ${session.phone})`
                    : session.isVerified
                    ? `Mobile Verified (+91 ${session.phone})`
                    : 'Customer Mobile OTP Verification'}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {needsSessionReauth
                    ? 'Page refreshed — verify a quick OTP to confirm your live order'
                    : session.isVerified
                    ? 'Ready for instant invoice, order receipts & delivery updates'
                    : 'Verify your mobile number via OTP to place your order'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openLoginModal}
              className={needsSessionReauth ? 'vsr-btn vsr-btn-primary' : 'vsr-btn vsr-btn-secondary'}
            >
              {needsSessionReauth ? 'Re-Verify OTP' : session.isVerified ? 'Account' : 'Login / OTP'}
            </button>
          </div>
        </div>

        {/* Saved Addresses Quick Selector */}
        {savedAddresses.length > 0 && (
          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.96rem' }}>
                <BookmarkCheck size={17} color="var(--accent-primary)" /> Quick Pick Saved Address
              </div>
              <Link to="/account" style={{ fontSize: '0.8rem', color: 'var(--accent-secondary)', fontWeight: 700 }}>
                Manage
              </Link>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {savedAddresses.map((addr) => {
                const isSelected =
                  houseNo.trim() === addr.houseNo.trim() && checkoutPinCode.trim() === addr.pinCode.trim();
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(addr.recipientName || customerName);
                      setHouseNo(addr.houseNo);
                      setCheckoutLocality(addr.streetLocality);
                      setCheckoutPinCode(addr.pinCode);
                      if (addr.landmark) setDeliveryNotes(addr.landmark);
                    }}
                    className="vsr-btn"
                    style={{
                      minHeight: 38,
                      padding: '6px 12px',
                      fontSize: '0.8rem',
                      borderRadius: 12,
                      background: isSelected ? 'var(--accent-soft)' : 'var(--chip-bg)',
                      borderColor: isSelected ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <strong>{addr.label}:</strong> {addr.houseNo}, {addr.pinCode}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Kavali Address Card */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '1.08rem' }}>
              <MapPin size={18} color="var(--accent-primary)" /> Kavali Delivery Address
            </div>
            {activeZone ? (
              <span className="vsr-pill" style={{ fontSize: '0.75rem', color: 'var(--status-success)', borderColor: 'var(--status-success)' }}>
                <Clock size={12} /> ETA {activeZone.etaMinutes} min
              </span>
            ) : (
              <span className="vsr-pill" style={{ fontSize: '0.75rem', color: 'var(--status-error)', borderColor: 'var(--status-error)' }}>
                Check PIN
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {KAVALI_ZONES.map((z) => {
              const selected = checkoutLocality === z.areaName && checkoutPinCode === z.pinCode;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    setCheckoutLocality(z.areaName);
                    setCheckoutPinCode(z.pinCode);
                  }}
                  className="vsr-btn"
                  style={{
                    minHeight: 34,
                    padding: '4px 10px',
                    fontSize: '0.78rem',
                    borderRadius: 999,
                    background: selected ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                    color: selected ? 'var(--on-accent)' : 'var(--text-primary)',
                    borderColor: selected ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                  }}
                >
                  {z.areaName.split('&')[0].trim()} ({z.pinCode})
                </button>
              );
            })}
          </div>

          {activeZone ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--status-success)', fontWeight: 700 }}>
              Window: {activeZone.deliveryWindow}
            </div>
          ) : (
            <div style={{ fontSize: '0.8rem', color: 'var(--status-error)', fontWeight: 700 }}>
              PIN {checkoutPinCode || '—'} is outside our active Kavali all-areas route (524201, 524202, 524203, 524142).
            </div>
          )}

          <div className="vsr-grid-2">
            <div>
              <label className="vsr-label" htmlFor="checkout-name">
                Full Name *
              </label>
              <input
                id="checkout-name"
                required
                type="text"
                className="vsr-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Lakshmi"
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="checkout-email">
                Email (For Receipts, Optional)
              </label>
              <input
                id="checkout-email"
                type="email"
                className="vsr-input"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </div>
          </div>

          <div>
            <label className="vsr-label" htmlFor="checkout-house">
              House / Flat / Door No *
            </label>
            <input
              id="checkout-house"
              required
              type="text"
              className="vsr-input"
              value={houseNo}
              onChange={(e) => setHouseNo(e.target.value)}
              placeholder="e.g. 5-22"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
            <div>
              <label className="vsr-label" htmlFor="checkout-locality">
                Street / Landmark
              </label>
              <input
                id="checkout-locality"
                type="text"
                className="vsr-input"
                value={checkoutLocality}
                onChange={(e) => setCheckoutLocality(e.target.value)}
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="checkout-pin">
                PIN Code *
              </label>
              <input
                id="checkout-pin"
                required
                type="text"
                maxLength={6}
                className="vsr-input"
                value={checkoutPinCode}
                onChange={(e) => setCheckoutPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
          </div>

          <div>
            <label className="vsr-label" htmlFor="checkout-notes">
              Delivery Instructions
            </label>
            <input
              id="checkout-notes"
              type="text"
              className="vsr-input"
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              placeholder="Morning 6:30 AM slot, gate landmark, ring bell..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={saveThisAddress}
                onChange={(e) => setSaveThisAddress(e.target.checked)}
              />
              Save this address to my account
            </label>
            {saveThisAddress && (
              <div style={{ display: 'flex', gap: 6 }}>
                {(['Home', 'Work', 'Family'] as const).map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setAddressLabel(lbl)}
                    className="vsr-btn"
                    style={{
                      minHeight: 30,
                      padding: '2px 10px',
                      fontSize: '0.76rem',
                      borderRadius: 999,
                      background: addressLabel === lbl ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                      color: addressLabel === lbl ? 'var(--on-accent)' : 'var(--text-primary)',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Payment & Summary */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wallet size={18} color="var(--accent-primary)" /> Payment &amp; Summary
          </h2>

          {(
            [
              {
                id: 'COD' as PaymentMethod,
                title: 'Cash on Delivery (COD)',
                sub: 'Pay cash or scan our rider’s UPI QR when your dairy batch arrives at your doorstep.',
              },
              {
                id: 'UPI' as PaymentMethod,
                title: razorpayConfigured
                  ? 'Instant Online Payment (Razorpay — UPI / GPay / Cards)'
                  : `Direct UPI Deep-Link (${VSR_CONSTANTS.UPI_ID})`,
                sub: razorpayConfigured
                  ? 'Pay securely via GPay, PhonePe, Paytm, or Cards on the tracking screen right after placing your order for instant automatic verification (Direct UPI QR also available).'
                  : 'Opens GPay / PhonePe / Paytm right after order placement; submit your 12-digit UTR on the tracking page for an instant receipt.',
              },
            ]
          ).map((opt) => {
            const active = paymentMethod === opt.id;
            return (
              <label
                key={opt.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: 12,
                  borderRadius: 14,
                  cursor: 'pointer',
                  background: active ? 'var(--accent-soft)' : 'var(--chip-bg)',
                  border: active ? '1.5px solid var(--vsr-saffron)' : '1px solid var(--glass-border)',
                }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={active}
                  onChange={() => setPaymentMethod(opt.id)}
                  style={{ marginTop: 4 }}
                />
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{opt.title}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{opt.sub}</div>
                </div>
              </label>
            );
          })}

          <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '4px 0' }} />

          <div style={{ display: 'grid', gap: 4, fontSize: '0.92rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
              <strong>₹{priceBreakdown.subtotalInr}</strong>
            </div>
            {priceBreakdown.discountInr > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--status-success)' }}>
                <span>Discount ({priceBreakdown.appliedCoupon})</span>
                <strong>-₹{priceBreakdown.discountInr}</strong>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Kavali Delivery Fee</span>
              <strong>
                {priceBreakdown.deliveryFeeInr === 0 ? 'FREE' : `₹${priceBreakdown.deliveryFeeInr}`}
              </strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.25rem',
                fontWeight: 800,
                marginTop: 6,
              }}
            >
              <span>Total Payable</span>
              <span style={{ color: 'var(--accent-primary)' }}>₹{priceBreakdown.totalInr}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPlacingOrder || !activeZone}
            className="vsr-btn vsr-btn-primary"
            style={{ marginTop: 6 }}
          >
            {isPlacingOrder
              ? 'Placing Order...'
              : paymentMethod === 'UPI'
              ? 'Place Order & Launch UPI Payment'
              : 'Place Order & Generate Branded Invoice'}
          </button>
        </div>
      </form>
    </div>
  );
};
