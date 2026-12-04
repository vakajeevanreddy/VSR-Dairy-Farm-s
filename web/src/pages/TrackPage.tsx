import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bike,
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  MessageSquare,
  Navigation,
  Phone,
  Search,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  ORDER_STATUS_META,
  VSR_CONSTANTS,
  findZoneByPinOrArea,
} from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { OrderStatus } from '../types/dairy';
import {
  downloadBrandedInvoicePdf,
  openMapsToAddress,
  openUpiPayment,
  openWhatsAppForOrder,
  sendDeliveryAlertToOwnerWhatsApp,
  sendDeliveryThankYouToCustomerSms,
  sendDeliveryThankYouToCustomerWhatsApp,
} from '../utils/externalLinks';

const TRACKING_STAGES: OrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const TrackPage: React.FC<{ initialRiderMode?: boolean }> = ({ initialRiderMode = false }) => {
  const {
    orders,
    activeOrderNumber,
    setActiveOrderNumber,
    openInvoiceModal,
    isRiderModeEnabled,
    setIsRiderModeEnabled,
    riderName,
    riderPhone,
    updateRiderProfile,
    updateRiderCheckpoint,
    advanceOrderStatus,
    showToast,
  } = useStore();

  useEffect(() => {
    if (initialRiderMode) setIsRiderModeEnabled(true);
  }, [initialRiderMode, setIsRiderModeEnabled]);

  const [searchQuery, setSearchQuery] = useState('');
  const [riderNameInput, setRiderNameInput] = useState(riderName);
  const [riderPhoneInput, setRiderPhoneInput] = useState(riderPhone);

  useEffect(() => {
    setRiderNameInput(riderName);
    setRiderPhoneInput(riderPhone);
  }, [riderName, riderPhone]);

  const matchedOrders = orders.filter((o) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerPhone.includes(q) ||
      o.customerName.toLowerCase().includes(q)
    );
  });

  if (orders.length === 0) {
    return (
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ textAlign: 'center', padding: 40 }}>
        <Truck size={48} color="var(--accent-primary)" />
        <h2>No orders placed yet</h2>
        <p className="vsr-serif-italic" style={{ color: 'var(--text-muted)' }}>
          Place a fresh dairy order to see live Kavali route tracking, Rider Console, and branded PDF bills.
        </p>
        <Link to="/shop" className="vsr-btn vsr-btn-primary">
          Order Fresh Dairy
        </Link>
      </div>
    );
  }

  const order =
    matchedOrders.find((o) => o.orderNumber === activeOrderNumber) ?? matchedOrders[0] ?? orders[0];
  const currentStepIdx = ORDER_STATUS_META[order.orderStatus].stepIndex;
  const isDelivered = order.orderStatus === 'DELIVERED';
  const progress = Math.max(0, Math.min(1, order.deliveryProgress));
  const zone = findZoneByPinOrArea(order.pinCode, order.streetLocality);
  const totalDist = Math.max(0.6, zone?.distanceKm ?? 2.0);
  const totalEta = Math.max(6, zone?.etaMinutes ?? 20);

  const nextNonDeliveredStatus: OrderStatus | null =
    order.orderStatus === 'PLACED'
      ? 'CONFIRMED'
      : order.orderStatus === 'CONFIRMED'
      ? 'PACKED'
      : order.orderStatus === 'PACKED'
      ? 'OUT_FOR_DELIVERY'
      : null;

  const activeX = 28 + (544 * progress);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Header & Rider Mode Toggle */}
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800 }}>Order Tracking &amp; Bills</h1>
          <button
            type="button"
            onClick={() => setIsRiderModeEnabled(!isRiderModeEnabled)}
            className="vsr-btn"
            style={{
              background: isRiderModeEnabled ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
              color: isRiderModeEnabled ? '#fff' : 'var(--text-primary)',
              borderColor: isRiderModeEnabled ? 'var(--vsr-saffron)' : 'var(--glass-border)',
            }}
          >
            <Bike size={17} /> {isRiderModeEnabled ? 'Rider Console ON' : 'Rider Mode'}
          </button>
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="search"
            className="vsr-input"
            style={{ paddingLeft: 40 }}
            placeholder="Search by Order ID, Customer Name, or Phone"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {matchedOrders.map((o) => {
            const active = o.orderNumber === order.orderNumber;
            return (
              <button
                key={o.orderNumber}
                type="button"
                onClick={() => setActiveOrderNumber(o.orderNumber)}
                className="vsr-btn"
                style={{
                  minHeight: 36,
                  padding: '5px 12px',
                  borderRadius: 999,
                  fontSize: '0.82rem',
                  background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                  color: active ? '#fff' : 'var(--text-primary)',
                  borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                }}
              >
                {o.orderNumber} (₹{o.totalInr})
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Animated Kavali Route Tracker */}
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
              Live Kavali Route Tracking
            </h2>
            <div className="vsr-serif-italic" style={{ color: 'var(--accent-primary)', fontSize: '0.9rem' }}>
              {order.trackingCheckpoint}
            </div>
          </div>
          <span
            className="vsr-pill"
            style={{
              color: isDelivered ? 'var(--status-success)' : 'var(--accent-primary)',
              borderColor: isDelivered ? 'var(--status-success)' : 'var(--vsr-saffron)',
            }}
          >
            {isDelivered ? 'Arrived • 0.0 km' : `${order.etaMinutes} min • ${order.distanceKm.toFixed(1)} km`}
          </span>
        </div>

        <svg viewBox="0 0 600 68" style={{ width: '100%', height: 68 }} role="img" aria-label="Live delivery route progress">
          <line
            x1="28"
            y1="34"
            x2="572"
            y2="34"
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth="7"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />
          <line
            x1="28"
            y1="34"
            x2={activeX}
            y2="34"
            stroke="var(--status-success)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="28" cy="34" r="9" fill="var(--status-success)" />
          <circle cx="572" cy="34" r="9" fill={isDelivered ? 'var(--status-success)' : 'rgba(148, 163, 184, 0.5)'} />
          {!isDelivered && <circle cx={activeX} cy="34" r="16" fill="var(--vsr-saffron)" className="vsr-rider-pulse" />}
          <circle cx={activeX} cy="34" r="11" fill={isDelivered ? 'var(--status-success)' : 'var(--vsr-saffron)'} />
          <circle cx={activeX} cy="34" r="4.5" fill="#ffffff" />
        </svg>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700 }}>
          <span style={{ color: 'var(--text-muted)' }}>Sai Baba Temple Hub</span>
          <span style={{ color: 'var(--accent-primary)' }}>{Math.round(progress * 100)}% route</span>
          <span style={{ color: 'var(--text-muted)' }}>PIN {order.pinCode}</span>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '2px 0' }} />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontWeight: 800 }}>Assigned Rider: {order.riderName}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{order.riderPhone}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <a href={`tel:${order.riderPhone.replace(/\s+/g, '')}`} className="vsr-btn vsr-btn-secondary">
              <Phone size={15} /> Call Rider
            </a>
            <button
              type="button"
              onClick={() =>
                openMapsToAddress(
                  `${order.houseNo}, ${order.streetLocality}, Kavali, Andhra Pradesh ${order.pinCode}`,
                )
              }
              className="vsr-btn vsr-btn-secondary"
            >
              <Navigation size={15} /> Map
            </button>
          </div>
        </div>
      </div>

      {/* Delivery Rider Console */}
      {isRiderModeEnabled && (
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bike size={24} color="var(--accent-primary)" />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Delivery Rider Console</h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Update live route checkpoints or mark delivered
              </div>
            </div>
          </div>

          <div className="vsr-grid-2">
            <div>
              <label className="vsr-label" htmlFor="rider-name-input">
                Rider Name
              </label>
              <input
                id="rider-name-input"
                type="text"
                className="vsr-input"
                value={riderNameInput}
                onChange={(e) => setRiderNameInput(e.target.value)}
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="rider-phone-input">
                Rider Phone
              </label>
              <input
                id="rider-phone-input"
                type="tel"
                className="vsr-input"
                value={riderPhoneInput}
                onChange={(e) => setRiderPhoneInput(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              onClick={() => updateRiderProfile(riderNameInput, riderPhoneInput)}
              className="vsr-btn vsr-btn-secondary"
            >
              Update Rider Info
            </button>
            <a href={`tel:+91${order.customerPhone}`} className="vsr-btn vsr-btn-secondary">
              <Phone size={15} /> Call Customer
            </a>
          </div>

          {order.orderStatus !== 'DELIVERED' && order.orderStatus !== 'CANCELLED' && (
            <>
              <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--accent-primary)' }}>
                Quick Live Route Checkpoints
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() =>
                    updateRiderCheckpoint(
                      order.orderNumber,
                      'Dispatched from Sai Baba Temple Hub',
                      Math.round(totalDist * 0.75 * 10) / 10,
                      Math.max(5, Math.round(totalEta * 0.75)),
                      0.62,
                    )
                  }
                  className="vsr-btn vsr-btn-secondary"
                >
                  Picked Up at Hub
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateRiderCheckpoint(
                      order.orderNumber,
                      `Halfway en route towards ${order.streetLocality}`,
                      Math.round(totalDist * 0.4 * 10) / 10,
                      Math.max(3, Math.round(totalEta * 0.4)),
                      0.8,
                    )
                  }
                  className="vsr-btn vsr-btn-secondary"
                >
                  Halfway on Route
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateRiderCheckpoint(
                      order.orderNumber,
                      `Arriving nearby ${order.houseNo}, ${order.streetLocality}`,
                      0.2,
                      2,
                      0.94,
                    )
                  }
                  className="vsr-btn vsr-btn-secondary"
                >
                  Arriving Nearby (0.2 km)
                </button>
              </div>

              {nextNonDeliveredStatus && (
                <button
                  type="button"
                  onClick={() => advanceOrderStatus(order.orderNumber, nextNonDeliveredStatus)}
                  className="vsr-btn vsr-btn-secondary"
                >
                  Advance Stage → {ORDER_STATUS_META[nextNonDeliveredStatus].label}
                </button>
              )}

              <button
                type="button"
                onClick={() => advanceOrderStatus(order.orderNumber, 'DELIVERED')}
                className="vsr-btn vsr-btn-success"
              >
                <CheckCircle2 size={18} /> Mark Delivered (Send Thank-You)
              </button>
            </>
          )}
        </div>
      )}

      {/* Delivered Customer + Owner Thank-You Card */}
      {isDelivered && (
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 size={26} color="var(--status-success)" />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--status-success)' }}>
                Delivered! Owner &amp; Customer Notified
              </h2>
              <div className="vsr-serif-italic">{VSR_CONSTANTS.THANK_YOU_MESSAGE}</div>
            </div>
          </div>

          <div className="vsr-grid-2">
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                background: 'var(--chip-bg)',
                border: '1px solid var(--status-success)',
              }}
            >
              <strong style={{ color: 'var(--status-success)', fontSize: '0.86rem' }}>
                Customer Message (+91 {order.customerPhone})
              </strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
                Hi {order.customerName}, your order {order.orderNumber} (₹{order.totalInr}) is delivered.{' '}
                {VSR_CONSTANTS.THANK_YOU_MESSAGE}
              </p>
            </div>
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                background: 'var(--chip-bg)',
                border: '1px solid var(--vsr-saffron)',
              }}
            >
              <strong style={{ color: 'var(--accent-primary)', fontSize: '0.86rem' }}>
                Owner Alert ({VSR_CONSTANTS.OWNER_NAME} • {VSR_CONSTANTS.PHONE_DISPLAY})
              </strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
                Order {order.orderNumber} delivered by {order.riderName}. ₹{order.totalInr} (
                {order.paymentStatus}). {VSR_CONSTANTS.THANK_YOU_MESSAGE}
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            <button
              type="button"
              onClick={() => sendDeliveryThankYouToCustomerSms(order)}
              className="vsr-btn vsr-btn-secondary"
            >
              <MessageSquare size={15} /> SMS Customer
            </button>
            <button
              type="button"
              onClick={() => sendDeliveryThankYouToCustomerWhatsApp(order)}
              className="vsr-btn vsr-btn-whatsapp"
            >
              <MessageCircle size={15} /> WA Customer
            </button>
            <button
              type="button"
              onClick={() => sendDeliveryAlertToOwnerWhatsApp(order)}
              className="vsr-btn vsr-btn-whatsapp"
            >
              <MessageCircle size={15} /> WA Harish
            </button>
          </div>
        </div>
      )}

      {/* Timeline & Invoice Card */}
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>{order.orderNumber}</h2>
            <div className="vsr-serif-italic" style={{ color: 'var(--accent-primary)' }}>
              Status: {ORDER_STATUS_META[order.orderStatus].label}
            </div>
          </div>
          <span className="vsr-pill" style={{ color: 'var(--status-success)', fontSize: '1rem' }}>
            ₹{order.totalInr}
          </span>
        </div>

        <div style={{ fontSize: '0.9rem' }}>
          <div>
            Delivery to: {order.houseNo}, {order.streetLocality}, Kavali - {order.pinCode}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
            Payment: {order.paymentMethod} • {order.paymentStatus}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10, marginTop: 4 }}>
          {TRACKING_STAGES.map((stage) => {
            const meta = ORDER_STATUS_META[stage];
            const completed = currentStepIdx >= meta.stepIndex;
            const entry = order.timeline.find((t) => t.status === stage);
            return (
              <div key={stage} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <CheckCircle2
                  size={20}
                  color={completed ? 'var(--status-success)' : 'rgba(148, 163, 184, 0.45)'}
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <div>
                  <div style={{ fontWeight: completed ? 800 : 600 }}>{meta.label}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {entry
                      ? `${entry.note} (${new Date(entry.timestampMillis).toLocaleString('en-IN')})`
                      : meta.note}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            marginTop: 8,
          }}
        >
          <button type="button" onClick={() => openInvoiceModal(order)} className="vsr-btn vsr-btn-secondary">
            <FileText size={16} /> View Bill
          </button>
          <button
            type="button"
            onClick={async () => {
              await downloadBrandedInvoicePdf(order);
              showToast(`PDF Invoice downloaded for ${order.orderNumber}.`);
            }}
            className="vsr-btn vsr-btn-primary"
          >
            <Download size={16} /> PDF Invoice
          </button>
          {order.paymentMethod.toLowerCase().includes('upi') && (
            <button
              type="button"
              onClick={() => openUpiPayment(order.totalInr, order.orderNumber)}
              className="vsr-btn vsr-btn-secondary"
            >
              <Wallet size={16} /> Pay UPI
            </button>
          )}
          <button type="button" onClick={() => openWhatsAppForOrder(order)} className="vsr-btn vsr-btn-whatsapp">
            <MessageCircle size={16} /> Send on WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
};
