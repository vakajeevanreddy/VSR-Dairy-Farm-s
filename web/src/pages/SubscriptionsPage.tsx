import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BellRing,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  SkipForward,
  Sun,
  Sunset,
  XCircle,
} from 'lucide-react';
import { KAVALI_ZONES, VSR_CONSTANTS, findZoneByPinOrArea, productLabelFor, productPriceFor } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { DeliverySlot, SubscriptionFrequency, VariantType } from '../types/dairy';

const FREQUENCIES: Array<{ id: SubscriptionFrequency; label: string; desc: string }> = [
  { id: 'DAILY', label: 'Daily', desc: 'Delivered every morning or evening' },
  { id: 'ALTERNATE_DAYS', label: 'Alternate Days', desc: 'Every 2nd day fresh batch' },
  { id: 'WEEKLY', label: 'Weekly', desc: 'Every 7 days on your chosen slot' },
  { id: 'MONTHLY', label: 'Monthly', desc: 'Bulk monthly scheduled drop' },
];

export const SubscriptionsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    products,
    session,
    savedAddresses,
    subscriptions,
    openLoginModal,
    createSubscription,
    updateSubscriptionAction,
  } = useStore();

  const initialProductId = searchParams.get('product') || products[0]?.id || 'prod_milk';
  const initialVariant: VariantType =
    searchParams.get('variant') === 'HALF' ? 'HALF' : 'FULL';

  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [variant, setVariant] = useState<VariantType>(initialVariant);
  const [quantity, setQuantity] = useState(1);
  const [frequency, setFrequency] = useState<SubscriptionFrequency>('DAILY');
  const [slot, setSlot] = useState<DeliverySlot>('MORNING');
  const [startDate, setStartDate] = useState(() => {
    const tmr = new Date(Date.now() + 86400_000);
    return tmr.toISOString().slice(0, 10);
  });

  const [customerName, setCustomerName] = useState(session.name);
  const [houseNo, setHouseNo] = useState(session.houseNo);
  const [streetLocality, setStreetLocality] = useState(
    session.streetLocality || KAVALI_ZONES[0].areaName,
  );
  const [pinCode, setPinCode] = useState(session.pinCode || KAVALI_ZONES[0].pinCode);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = `Dairy Subscriptions • ${VSR_CONSTANTS.BRAND_NAME}`;
  }, []);

  useEffect(() => {
    if (session.name) setCustomerName((prev) => prev || session.name);
    if (session.houseNo) setHouseNo((prev) => prev || session.houseNo);
    if (session.streetLocality) setStreetLocality((prev) => prev || session.streetLocality);
    if (session.pinCode) setPinCode((prev) => prev || session.pinCode);
  }, [session.name, session.houseNo, session.streetLocality, session.pinCode]);

  const product = products.find((p) => p.id === selectedProductId) || products[0];
  const unitPrice = product ? productPriceFor(product, variant) : 0;
  const packLabel = product ? productLabelFor(product, variant) : '';
  const perDeliveryTotal = unitPrice * quantity;
  const monthlyEstimate =
    frequency === 'DAILY'
      ? perDeliveryTotal * 30
      : frequency === 'ALTERNATE_DAYS'
      ? perDeliveryTotal * 15
      : frequency === 'WEEKLY'
      ? perDeliveryTotal * 4
      : perDeliveryTotal;

  const mySubscriptions = session.isVerified
    ? subscriptions.filter((s) => s.customerPhone === session.phone)
    : [];

  const zone = findZoneByPinOrArea(pinCode, streetLocality);

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || submitting) return;
    setSubmitting(true);
    try {
      await createSubscription({
        product,
        variantType: variant,
        quantity,
        frequency,
        slot,
        startDate,
        customerName: customerName || session.name,
        houseNo,
        streetLocality,
        pinCode,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }} className="vsr-fade-up">
      {/* Header Banner */}
      <section className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="vsr-pill" style={{ color: 'var(--accent-primary)', borderColor: 'var(--vsr-saffron)', marginBottom: 8 }}>
              <CalendarCheck size={14} /> Kavali Scheduled Doorstep Milk &amp; Dairy
            </span>
            <h1 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 800 }}>
              Daily, Weekly &amp; Monthly Dairy Subscriptions
            </h1>
          </div>
          {!session.isVerified && (
            <button type="button" onClick={openLoginModal} className="vsr-btn vsr-btn-primary">
              Verify Mobile via OTP
            </button>
          )}
        </div>
        <p className="vsr-serif-italic" style={{ margin: 0, color: 'var(--text-muted)' }}>
          Set your morning or evening delivery routine once — pause anytime when travelling, skip tomorrow with one tap, or adjust pack counts anytime.
        </p>
      </section>

      <div className="vsr-grid-2" style={{ alignItems: 'start' }}>
        {/* Builder Form */}
        <form onSubmit={handleCreateSubscription} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
            1. Configure Your Dairy Plan
          </h2>

          {/* Product Selector */}
          <div>
            <label className="vsr-label">Choose Dairy Product</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {products.map((p) => {
                const active = p.id === product?.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className="vsr-btn"
                    style={{
                      justifyContent: 'flex-start',
                      padding: '8px 10px',
                      background: active ? 'var(--accent-soft)' : 'var(--chip-bg)',
                      borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }}
                    />
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div style={{ fontSize: '0.84rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--accent-primary)' }}>
                        ₹{p.halfPriceInr} / ₹{p.fullPriceInr}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pack Size & Qty */}
          {product && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12, alignItems: 'end' }}>
              <div>
                <label className="vsr-label">Pack Size</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {(['HALF', 'FULL'] as VariantType[]).map((v) => {
                    const active = variant === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setVariant(v)}
                        className="vsr-btn"
                        style={{
                          minHeight: 42,
                          padding: '6px 10px',
                          fontSize: '0.84rem',
                          background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                          color: active ? 'var(--on-accent)' : 'var(--text-primary)',
                          borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                        }}
                      >
                        {productLabelFor(product, v)} • ₹{productPriceFor(product, v)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="vsr-label">Packs per Delivery</label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 42, padding: '6px 12px' }}
                    aria-label="Decrease packs"
                  >
                    <Minus size={15} />
                  </button>
                  <strong style={{ fontSize: '1.1rem' }}>{quantity}</strong>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 42, padding: '6px 12px' }}
                    aria-label="Increase packs"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Frequency */}
          <div>
            <label className="vsr-label">Delivery Schedule</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {FREQUENCIES.map((f) => {
                const active = frequency === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFrequency(f.id)}
                    className="vsr-btn"
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 2,
                      padding: '8px 12px',
                      background: active ? 'var(--accent-soft)' : 'var(--chip-bg)',
                      borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <strong style={{ fontSize: '0.88rem' }}>{f.label}</strong>
                    <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                      {f.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot + Start Date */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 10 }}>
            <div>
              <label className="vsr-label">Preferred Slot</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setSlot('MORNING')}
                  className="vsr-btn"
                  style={{
                    minHeight: 44,
                    padding: '6px 10px',
                    fontSize: '0.82rem',
                    background: slot === 'MORNING' ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                    color: slot === 'MORNING' ? 'var(--on-accent)' : 'var(--text-primary)',
                    borderColor: slot === 'MORNING' ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                  }}
                >
                  <Sun size={15} /> Morning (6:30 AM)
                </button>
                <button
                  type="button"
                  onClick={() => setSlot('EVENING')}
                  className="vsr-btn"
                  style={{
                    minHeight: 44,
                    padding: '6px 10px',
                    fontSize: '0.82rem',
                    background: slot === 'EVENING' ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                    color: slot === 'EVENING' ? 'var(--on-accent)' : 'var(--text-primary)',
                    borderColor: slot === 'EVENING' ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                  }}
                >
                  <Sunset size={15} /> Evening (6:00 PM)
                </button>
              </div>
            </div>
            <div>
              <label className="vsr-label" htmlFor="sub-start-date">
                Start Date *
              </label>
              <input
                id="sub-start-date"
                required
                type="date"
                className="vsr-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          </div>

          {/* Address Selection */}
          {savedAddresses.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {savedAddresses.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setCustomerName(a.recipientName || customerName);
                    setHouseNo(a.houseNo);
                    setStreetLocality(a.streetLocality);
                    setPinCode(a.pinCode);
                  }}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem', borderRadius: 999 }}
                >
                  <MapPin size={12} /> {a.label} ({a.pinCode})
                </button>
              ))}
            </div>
          )}

          <div className="vsr-grid-2">
            <div>
              <label className="vsr-label" htmlFor="sub-name">
                Subscriber Name *
              </label>
              <input
                id="sub-name"
                required
                type="text"
                className="vsr-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Padmavathi"
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="sub-house">
                House / Door No *
              </label>
              <input
                id="sub-house"
                required
                type="text"
                className="vsr-input"
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                placeholder="e.g. 12-4-8"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
            <div>
              <label className="vsr-label" htmlFor="sub-area">
                Kavali Locality *
              </label>
              <input
                id="sub-area"
                required
                type="text"
                className="vsr-input"
                value={streetLocality}
                onChange={(e) => setStreetLocality(e.target.value)}
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="sub-pin">
                PIN Code *
              </label>
              <input
                id="sub-pin"
                required
                maxLength={6}
                type="text"
                className="vsr-input"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
          </div>

          {/* Plan Summary Strip */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'var(--chip-bg)',
              border: '1px solid var(--glass-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 800 }}>
                ₹{perDeliveryTotal} / delivery ({packLabel} × {quantity})
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Est. monthly bill: ₹{monthlyEstimate} • {zone ? zone.areaName : 'Verify Kavali PIN'}
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !zone}
              className="vsr-btn vsr-btn-primary"
            >
              <CalendarCheck size={17} />
              {submitting ? 'Activating...' : 'Activate Subscription'}
            </button>
          </div>
        </form>

        {/* Active Subscriptions Column */}
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                2. My Active &amp; Paused Plans ({mySubscriptions.length})
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Pause, resume, skip next delivery, or modify quantity anytime
              </div>
            </div>
            <Link to="/account" className="vsr-btn vsr-btn-secondary" style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}>
              Account
            </Link>
          </div>

          {mySubscriptions.length === 0 ? (
            <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 32 }}>
              <CalendarClock size={40} color="var(--accent-primary)" />
              <h3 style={{ margin: '10px 0 4px' }}>No dairy subscriptions yet</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Configure a daily or weekly plan on the left to enjoy uninterrupted morning buffalo milk in Kavali.
              </p>
            </div>
          ) : (
            mySubscriptions.map((sub) => {
              const statusColor =
                sub.status === 'ACTIVE'
                  ? 'var(--status-success)'
                  : sub.status === 'PAUSED'
                  ? 'var(--accent-primary)'
                  : 'var(--status-error)';
              return (
                <div key={sub.id} className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', fontWeight: 800 }}>
                        {sub.subscriptionCode} • {sub.frequency.replace('_', ' ')} • {sub.slot} SLOT
                      </div>
                      <h3 style={{ margin: '2px 0', fontSize: '1.12rem', fontWeight: 800 }}>
                        {sub.productName} ({sub.variantLabel} × {sub.quantity})
                      </h3>
                      <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                        ₹{sub.unitPriceInr * sub.quantity} per drop • {sub.houseNo}, {sub.streetLocality} ({sub.pinCode})
                      </div>
                    </div>
                    <span className="vsr-pill" style={{ color: statusColor, borderColor: statusColor }}>
                      {sub.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    <span>
                      <strong>Next Delivery:</strong> {sub.nextDeliveryDate}
                    </span>
                    <span>
                      <strong>Next Renewal:</strong> {sub.nextRenewalDate}
                    </span>
                    {sub.reminderSent && (
                      <span style={{ color: 'var(--status-success)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <BellRing size={13} /> Renewal Reminder Sent
                      </span>
                    )}
                  </div>

                  {sub.status !== 'CANCELLED' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {sub.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => updateSubscriptionAction(sub.id, 'PAUSE')}
                          className="vsr-btn vsr-btn-secondary"
                          style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                        >
                          <PauseCircle size={15} /> Pause
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateSubscriptionAction(sub.id, 'RESUME')}
                          className="vsr-btn vsr-btn-success"
                          style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                        >
                          <PlayCircle size={15} /> Resume
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => updateSubscriptionAction(sub.id, 'SKIP_NEXT')}
                        className="vsr-btn vsr-btn-secondary"
                        style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                      >
                        <SkipForward size={15} /> Skip Next
                      </button>

                      <button
                        type="button"
                        onClick={() => updateSubscriptionAction(sub.id, 'UPDATE_QTY', sub.quantity + 1)}
                        className="vsr-btn vsr-btn-secondary"
                        style={{ minHeight: 38, padding: '6px 10px', fontSize: '0.82rem' }}
                        aria-label={`Increase subscription quantity for ${sub.subscriptionCode}`}
                      >
                        +1 Pack
                      </button>

                      {sub.quantity > 1 && (
                        <button
                          type="button"
                          onClick={() => updateSubscriptionAction(sub.id, 'UPDATE_QTY', sub.quantity - 1)}
                          className="vsr-btn vsr-btn-secondary"
                          style={{ minHeight: 38, padding: '6px 10px', fontSize: '0.82rem' }}
                          aria-label={`Decrease subscription quantity for ${sub.subscriptionCode}`}
                        >
                          -1 Pack
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => updateSubscriptionAction(sub.id, 'CANCEL')}
                        className="vsr-btn vsr-btn-danger"
                        style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                      >
                        <XCircle size={15} /> Cancel
                      </button>
                    </div>
                  )}

                  {sub.status === 'ACTIVE' && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--status-success)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle2 size={13} /> Scheduled with{' '}
                      {sub.slot === 'EVENING' ? 'evening (6:00 PM)' : 'morning (6:30 AM)'} dispatch rider batch.
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
