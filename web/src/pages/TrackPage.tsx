import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  LocateFixed,
  LockOpen,
  MessageCircle,
  MessageSquare,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  ORDER_STATUS_META,
  VSR_CONSTANTS,
  findNearestKavaliZone,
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

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export const TrackPage: React.FC<{ initialRiderMode?: boolean }> = ({ initialRiderMode = false }) => {
  const {
    apiConnected,
    needsSessionReauth,
    hasLiveAdminSession,
    isAdminConfigured,
    claimAdminPasscode,
    unlockOwnerMode,
    isRefreshingOrders,
    refreshLiveOrders,
    openLoginModal,
    orders,
    paymentTransactions,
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
    razorpayConfigured,
    payOrderWithRazorpay,
    submitUpiUtr,
    markPaymentFailed,
    switchOrderToCod,
    requestOrderCancellation,
    showToast,
  } = useStore();

  useEffect(() => {
    document.title = `Track Order & Bills • ${VSR_CONSTANTS.BRAND_NAME}`;
    if (initialRiderMode) setIsRiderModeEnabled(true);
  }, [initialRiderMode, setIsRiderModeEnabled]);

  const [searchQuery, setSearchQuery] = useState('');
  const [riderNameInput, setRiderNameInput] = useState(riderName);
  const [riderPhoneInput, setRiderPhoneInput] = useState(riderPhone);
  const [riderPasscode, setRiderPasscode] = useState('');
  const [riderAuthError, setRiderAuthError] = useState<string | null>(null);
  const [riderAuthLoading, setRiderAuthLoading] = useState(false);

  const [utrInput, setUtrInput] = useState('');
  const [isEditingUtr, setIsEditingUtr] = useState(false);
  const [utrError, setUtrError] = useState<string | null>(null);
  const [isVerifyingUtr, setIsVerifyingUtr] = useState(false);
  const [isPayingRazorpay, setIsPayingRazorpay] = useState(false);
  const [isSwitchingCod, setIsSwitchingCod] = useState(false);

  const [showCancelPanel, setShowCancelPanel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isLocatingGps, setIsLocatingGps] = useState(false);

  useEffect(() => {
    setRiderNameInput(riderName);
    setRiderPhoneInput(riderPhone);
  }, [riderName, riderPhone]);

  useEffect(() => {
    setUtrInput('');
    setIsEditingUtr(false);
    setUtrError(null);
    setShowCancelPanel(false);
    setCancelReason('');
  }, [activeOrderNumber]);

  const hasActiveOrder = orders.some(
    (o) => o.orderStatus !== 'DELIVERED' && o.orderStatus !== 'CANCELLED',
  );

  // Auto-poll live tracking every 15s while active orders exist and user has a live session
  useEffect(() => {
    if (!apiConnected || !hasActiveOrder || needsSessionReauth) return;
    const id = window.setInterval(() => {
      void refreshLiveOrders(true);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [apiConnected, hasActiveOrder, needsSessionReauth, refreshLiveOrders]);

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
      <div className="vsr-glass-card vsr-glass-card-strong vsr-fade-up" style={{ textAlign: 'center', padding: 40, display: 'grid', gap: 12, justifyItems: 'center' }}>
        <Truck size={48} color="var(--accent-primary)" />
        <h2 style={{ margin: 0 }}>No orders placed yet</h2>
        <p className="vsr-serif-italic" style={{ color: 'var(--text-muted)', margin: 0, maxWidth: 480 }}>
          {needsSessionReauth
            ? 'Re-verify your mobile OTP to load your live Kavali orders and delivery tracking.'
            : 'Place a fresh dairy order to see live Kavali route tracking, Rider Console, UPI verification, and branded PDF bills.'}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {needsSessionReauth && (
            <button type="button" onClick={openLoginModal} className="vsr-btn vsr-btn-primary">
              Re-Verify Mobile OTP
            </button>
          )}
          <Link to="/shop" className={needsSessionReauth ? 'vsr-btn vsr-btn-secondary' : 'vsr-btn vsr-btn-primary'}>
            Order Fresh Dairy
          </Link>
        </div>
      </div>
    );
  }

  const order = matchedOrders.find((o) => o.orderNumber === activeOrderNumber) ?? matchedOrders[0] ?? null;
  const currentStepIdx = order ? ORDER_STATUS_META[order.orderStatus].stepIndex : 0;
  const isDelivered = order?.orderStatus === 'DELIVERED';
  const isCancelled = order?.orderStatus === 'CANCELLED';
  const progress = order ? Math.max(0, Math.min(1, order.deliveryProgress)) : 0;
  const zone = order ? findZoneByPinOrArea(order.pinCode, order.streetLocality) : undefined;
  const totalDist = Math.max(0.6, zone?.distanceKm ?? 2.0);
  const totalEta = Math.max(6, zone?.etaMinutes ?? 20);
  const tx = order ? paymentTransactions.find((t) => t.orderNumber === order.orderNumber) : undefined;
  const isUpiOrder = Boolean(order && order.paymentMethod.toLowerCase().includes('upi'));
  const isUpiVerified = Boolean(tx?.status === 'VERIFIED' || order?.paymentStatus.includes('Verified'));
  const hasGpsCoords = Boolean(
    order && typeof order.riderLat === 'number' && typeof order.riderLng === 'number',
  );

  const nextNonDeliveredStatus: OrderStatus | null = !order
    ? null
    : order.orderStatus === 'PLACED'
    ? 'CONFIRMED'
    : order.orderStatus === 'CONFIRMED'
    ? 'PACKED'
    : order.orderStatus === 'PACKED'
    ? 'OUT_FOR_DELIVERY'
    : null;

  const activeX = 28 + 544 * progress;

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || isVerifyingUtr) return;
    setUtrError(null);
    setIsVerifyingUtr(true);
    try {
      const res = await submitUpiUtr(order.orderNumber, utrInput);
      if (!res.ok) {
        setUtrError(res.error || 'Could not verify UPI reference.');
      } else {
        setUtrInput('');
        setIsEditingUtr(false);
      }
    } finally {
      setIsVerifyingUtr(false);
    }
  };

  const handleSwitchToCod = async () => {
    if (!order || isSwitchingCod) return;
    setIsSwitchingCod(true);
    try {
      await switchOrderToCod(order.orderNumber);
    } finally {
      setIsSwitchingCod(false);
    }
  };

  const handleRiderUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (riderAuthLoading) return;
    setRiderAuthError(null);
    setRiderAuthLoading(true);
    try {
      const res = isAdminConfigured
        ? await unlockOwnerMode(riderPasscode)
        : await claimAdminPasscode(riderPasscode);
      if (!res.ok) {
        setRiderAuthError(res.error || 'Invalid passcode.');
      } else {
        setRiderPasscode('');
      }
    } finally {
      setRiderAuthLoading(false);
    }
  };

  const handleShareRiderGps = () => {
    if (!order) return;
    if (!navigator.geolocation) {
      showToast('GPS geolocation is not supported in this browser.');
      return;
    }
    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const nearest = findNearestKavaliZone(lat, lng);
        const checkpointLabel = nearest.zone
          ? `GPS Live near ${nearest.zone.areaName.split('&')[0].trim()} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
          : `GPS Live (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        // Compute remaining distance to customer's zone rather than distance from hub
        const rawRemaining = zone
          ? haversineKm(lat, lng, zone.lat, zone.lng)
          : nearest.distanceFromHubKm;
        const estDist = Math.round(Math.max(0.1, Math.min(25, rawRemaining)) * 10) / 10;
        const estEta = Math.max(2, Math.round(estDist * 3.5));
        const computedProgress = Math.max(
          0.56,
          Math.min(0.96, 1 - estDist / Math.max(totalDist, estDist + 0.4)),
        );
        void updateRiderCheckpoint(order.orderNumber, checkpointLabel, estDist, estEta, computedProgress, {
          lat,
          lng,
        });
        setIsLocatingGps(false);
      },
      () => {
        setIsLocatingGps(false);
        showToast('Could not access device GPS. Allow location access or use quick checkpoints.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const ok = await requestOrderCancellation(order.orderNumber, cancelReason);
    if (ok) {
      setShowCancelPanel(false);
      setCancelReason('');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }} className="vsr-fade-up">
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              disabled={isRefreshingOrders}
              onClick={() => void refreshLiveOrders(false)}
              className="vsr-btn vsr-btn-secondary"
              style={{ minHeight: 40, padding: '6px 12px', fontSize: '0.84rem' }}
            >
              <RefreshCw size={15} /> {isRefreshingOrders ? 'Refreshing...' : 'Refresh Tracking'}
            </button>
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
        </div>

        {needsSessionReauth && (
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: 'rgba(249, 115, 22, 0.14)',
              border: '1px solid var(--vsr-saffron)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontSize: '0.84rem',
            }}
          >
            <span>
              <strong>Session paused after page refresh.</strong> Re-verify your OTP for live tracking sync, UPI UTR submission, or cancellations.
            </span>
            <button type="button" onClick={openLoginModal} className="vsr-btn vsr-btn-primary" style={{ minHeight: 36, fontSize: '0.8rem' }}>
              Re-Verify OTP
            </button>
          </div>
        )}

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
            aria-label="Search orders"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {matchedOrders.map((o) => {
            const active = o.orderNumber === order?.orderNumber;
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

      {!order ? (
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ textAlign: 'center', padding: 32, display: 'grid', gap: 10, justifyItems: 'center' }}>
          <Search size={36} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>No orders matched “{searchQuery.trim()}”</h2>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Check the Order ID, customer name, or 10-digit mobile number and try again.
          </p>
          <button type="button" onClick={() => setSearchQuery('')} className="vsr-btn vsr-btn-secondary">
            Clear Search
          </button>
        </div>
      ) : (
        <>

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
            {zone && (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                <Clock size={12} style={{ verticalAlign: 'text-bottom' }} /> Window: {zone.deliveryWindow}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {hasGpsCoords && (
              <span className="vsr-pill" style={{ color: 'var(--status-success)', borderColor: 'var(--status-success)' }}>
                <LocateFixed size={13} /> GPS {order.riderLat!.toFixed(3)}, {order.riderLng!.toFixed(3)}
              </span>
            )}
            <span
              className="vsr-pill"
              style={{
                color: isDelivered
                  ? 'var(--status-success)'
                  : isCancelled
                  ? 'var(--status-error)'
                  : 'var(--accent-primary)',
                borderColor: isDelivered
                  ? 'var(--status-success)'
                  : isCancelled
                  ? 'var(--status-error)'
                  : 'var(--vsr-saffron)',
              }}
            >
              {isCancelled
                ? 'Cancelled'
                : isDelivered
                ? 'Arrived • 0.0 km'
                : `${order.etaMinutes} min • ${order.distanceKm.toFixed(1)} km`}
            </span>
          </div>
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
            stroke={isCancelled ? 'var(--status-error)' : 'var(--status-success)'}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="28" cy="34" r="9" fill="var(--status-success)" />
          <circle cx="572" cy="34" r="9" fill={isDelivered ? 'var(--status-success)' : 'rgba(148, 163, 184, 0.5)'} />
          {!isDelivered && !isCancelled && (
            <circle cx={activeX} cy="34" r="16" fill="var(--vsr-saffron)" className="vsr-rider-pulse" />
          )}
          <circle
            cx={activeX}
            cy="34"
            r="11"
            fill={isDelivered ? 'var(--status-success)' : isCancelled ? 'var(--status-error)' : 'var(--vsr-saffron)'}
          />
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
                  hasGpsCoords
                    ? `${order.riderLat},${order.riderLng}`
                    : `${order.houseNo}, ${order.streetLocality}, Kavali, Andhra Pradesh ${order.pinCode}`,
                )
              }
              className="vsr-btn vsr-btn-secondary"
            >
              <Navigation size={15} /> Map
            </button>
          </div>
        </div>
      </div>

      {/* Direct UPI Payment Verification & Receipt Ledger */}
      {isUpiOrder && !isCancelled && (
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Wallet size={22} color="var(--accent-primary)" />
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                  Direct UPI Payment &amp; UTR Verification
                </h2>
                <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                  Pay ₹{order.totalInr} to <strong>{VSR_CONSTANTS.UPI_ID}</strong> and enter your 12-digit UPI Ref / UTR below.
                </div>
              </div>
            </div>
            {order.receiptNumber && (
              <span className="vsr-pill" style={{ fontSize: '0.78rem' }}>
                Receipt: {order.receiptNumber}
              </span>
            )}
          </div>

          {isUpiVerified ? (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(45, 212, 191, 0.14)',
                border: '1px solid var(--status-success)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={20} color="var(--status-success)" />
                <div>
                  <strong style={{ color: 'var(--status-success)' }}>UPI Payment Verified</strong>
                  <div style={{ fontSize: '0.84rem' }}>
                    UTR Reference: <strong>{order.utrNumber || tx?.utrNumber}</strong>
                    {order.receiptNumber ? ` • Receipt ${order.receiptNumber}` : ''}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => openInvoiceModal(order)} className="vsr-btn vsr-btn-secondary" style={{ minHeight: 38 }}>
                View Receipt
              </button>
            </div>
          ) : (tx?.status === 'UTR_SUBMITTED' || order.utrNumber) && !isEditingUtr ? (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(249, 115, 22, 0.14)',
                border: '1px solid var(--vsr-saffron)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={20} color="var(--accent-primary)" />
                <div>
                  <strong style={{ color: 'var(--accent-primary)' }}>
                    UTR Submitted — Awaiting Owner Verification
                  </strong>
                  <div style={{ fontSize: '0.84rem' }}>
                    UTR Reference: <strong>{order.utrNumber || tx?.utrNumber}</strong> • {VSR_CONSTANTS.OWNER_NAME} will confirm bank credit shortly.
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setUtrInput(order.utrNumber || tx?.utrNumber || '');
                    setIsEditingUtr(true);
                    setUtrError(null);
                  }}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 38, fontSize: '0.82rem' }}
                >
                  <Edit3 size={14} /> Edit UTR
                </button>
                {!isDelivered && (
                  <button
                    type="button"
                    disabled={isSwitchingCod}
                    onClick={() => void handleSwitchToCod()}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 38, fontSize: '0.82rem' }}
                  >
                    {isSwitchingCod ? 'Switching...' : 'Switch to COD'}
                  </button>
                )}
                <button type="button" onClick={() => openInvoiceModal(order)} className="vsr-btn vsr-btn-secondary" style={{ minHeight: 38 }}>
                  View Receipt
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitUtr} style={{ display: 'grid', gap: 10 }}>
              {tx?.status === 'FAILED' && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    background: 'rgba(179, 38, 30, 0.14)',
                    border: '1px solid var(--status-error)',
                    color: 'var(--status-error)',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <AlertTriangle size={16} /> Previous attempt failed ({tx.failureReason || 'Payment timeout'}). Retry UPI below or switch to Cash on Delivery.
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {razorpayConfigured && (
                  <button
                    type="button"
                    disabled={isPayingRazorpay}
                    onClick={async () => {
                      setIsPayingRazorpay(true);
                      setUtrError(null);
                      try {
                        const res = await payOrderWithRazorpay(order);
                        if (!res.ok && res.error) setUtrError(res.error);
                      } finally {
                        setIsPayingRazorpay(false);
                      }
                    }}
                    className="vsr-btn vsr-btn-primary"
                  >
                    <ShieldCheck size={16} />{' '}
                    {isPayingRazorpay
                      ? 'Opening Razorpay...'
                      : `Pay Online ₹${order.totalInr} (Razorpay — UPI / Cards)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openUpiPayment(order.totalInr, order.orderNumber)}
                  className={razorpayConfigured ? 'vsr-btn vsr-btn-secondary' : 'vsr-btn vsr-btn-primary'}
                >
                  <Wallet size={16} /> Pay ₹{order.totalInr} via UPI App
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(VSR_CONSTANTS.UPI_ID);
                      showToast(`Copied UPI ID ${VSR_CONSTANTS.UPI_ID}`);
                    } catch {
                      showToast(`UPI ID: ${VSR_CONSTANTS.UPI_ID}`);
                    }
                  }}
                  className="vsr-btn vsr-btn-secondary"
                >
                  <Copy size={15} /> Copy {VSR_CONSTANTS.UPI_ID}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(String(order.totalInr));
                      showToast(`Copied exact amount ₹${order.totalInr}`);
                    } catch {
                      showToast(`Amount: ₹${order.totalInr}`);
                    }
                  }}
                  className="vsr-btn vsr-btn-secondary"
                >
                  <Copy size={15} /> Copy ₹{order.totalInr}
                </button>
                {!isDelivered && (
                  <button
                    type="button"
                    disabled={isSwitchingCod}
                    onClick={() => void handleSwitchToCod()}
                    className="vsr-btn vsr-btn-secondary"
                  >
                    {isSwitchingCod ? 'Switching...' : 'Switch to Cash on Delivery'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void markPaymentFailed(order.orderNumber, 'UPI payment cancelled or timed out')}
                  className="vsr-btn vsr-btn-secondary"
                >
                  <RefreshCw size={15} /> Report Failed Attempt
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  className="vsr-input"
                  style={{ flex: 1, minWidth: 220 }}
                  placeholder="Enter 12-digit UPI Ref / UTR (e.g. 429188201934)"
                  aria-label="UPI Reference or UTR number"
                  value={utrInput}
                  onChange={(e) => {
                    setUtrInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 22));
                    setUtrError(null);
                  }}
                />
                <button type="submit" disabled={isVerifyingUtr} className="vsr-btn vsr-btn-success">
                  <ShieldCheck size={16} /> {isVerifyingUtr ? 'Submitting...' : isEditingUtr ? 'Update UTR' : 'Submit UTR'}
                </button>
                {isEditingUtr && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingUtr(false);
                      setUtrInput('');
                      setUtrError(null);
                    }}
                    className="vsr-btn vsr-btn-secondary"
                  >
                    Cancel
                  </button>
                )}
              </div>
              {utrError && (
                <div role="alert" style={{ color: 'var(--status-error)', fontSize: '0.84rem', fontWeight: 700 }}>
                  {utrError}
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* Delivery Rider Console */}
      {isRiderModeEnabled && (
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Bike size={24} color="var(--accent-primary)" />
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Delivery Rider Console</h2>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Update live route checkpoints, share browser GPS, or mark delivered
                </div>
              </div>
            </div>
            {!isDelivered && !isCancelled && hasLiveAdminSession && (
              <button
                type="button"
                disabled={isLocatingGps}
                onClick={handleShareRiderGps}
                className="vsr-btn vsr-btn-primary"
                style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.84rem' }}
              >
                <LocateFixed size={15} /> {isLocatingGps ? 'Pinpointing GPS...' : 'Share Live GPS'}
              </button>
            )}
          </div>

          {apiConnected && !hasLiveAdminSession && (
            <form
              onSubmit={handleRiderUnlock}
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(249, 115, 22, 0.14)',
                border: '1px solid var(--vsr-saffron)',
                display: 'grid',
                gap: 8,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                {isAdminConfigured
                  ? 'Unlock Owner / Rider Passcode to publish live tracking updates'
                  : 'Create First-Run Owner / Rider Passcode (min 4 characters)'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <input
                  type="password"
                  required
                  className="vsr-input"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder={isAdminConfigured ? 'Enter Owner / Rider passcode' : 'Create passcode'}
                  aria-label="Owner or rider passcode"
                  value={riderPasscode}
                  onChange={(e) => {
                    setRiderPasscode(e.target.value);
                    setRiderAuthError(null);
                  }}
                />
                <button type="submit" disabled={riderAuthLoading} className="vsr-btn vsr-btn-primary">
                  <LockOpen size={15} /> {riderAuthLoading ? 'Checking...' : isAdminConfigured ? 'Unlock Console' : 'Claim & Unlock'}
                </button>
              </div>
              {riderAuthError && (
                <div role="alert" style={{ color: 'var(--status-error)', fontSize: '0.82rem', fontWeight: 700 }}>
                  {riderAuthError}
                </div>
              )}
            </form>
          )}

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

          {!isDelivered && !isCancelled && (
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

      {/* Cancellation Banner if Cancelled */}
      {isCancelled && (
        <div
          className="vsr-glass-card vsr-glass-card-strong"
          style={{ borderColor: 'var(--status-error)', display: 'grid', gap: 6 }}
        >
          <strong style={{ color: 'var(--status-error)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <XCircle size={18} /> Order Cancelled
          </strong>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Reason: {order.cancellationReason || 'Cancelled by request'} • Refund Status:{' '}
            <strong>{order.refundStatus || 'NONE'}</strong>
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
            const entry = [...order.timeline].reverse().find((t) => t.status === stage);
            const completed = isCancelled ? Boolean(entry) : currentStepIdx >= meta.stepIndex;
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
          {isCancelled && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <XCircle
                size={20}
                color="var(--status-error)"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div>
                <div style={{ fontWeight: 800, color: 'var(--status-error)' }}>Order Cancelled</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {(() => {
                    const cancelEntry = [...order.timeline].reverse().find((t) => t.status === 'CANCELLED');
                    return cancelEntry
                      ? `${cancelEntry.note} (${new Date(cancelEntry.timestampMillis).toLocaleString('en-IN')})`
                      : order.cancellationReason || 'Order was cancelled.';
                  })()}
                </div>
              </div>
            </div>
          )}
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
          {isUpiOrder && !isCancelled && !isUpiVerified && (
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
          {!isDelivered && !isCancelled && (
            <button
              type="button"
              onClick={() => setShowCancelPanel((s) => !s)}
              className="vsr-btn vsr-btn-danger"
            >
              <XCircle size={16} /> Cancel / Refund
            </button>
          )}
        </div>

        {/* Inline Cancellation / Refund Form */}
        {showCancelPanel && !isDelivered && !isCancelled && (
          <form
            onSubmit={handleCancelOrder}
            style={{
              marginTop: 10,
              padding: 14,
              borderRadius: 16,
              background: 'var(--chip-bg)',
              border: '1px solid var(--status-error)',
              display: 'grid',
              gap: 10,
            }}
          >
            <strong style={{ color: 'var(--status-error)' }}>
              Request Order Cancellation{tx?.status === 'VERIFIED' ? ' & UPI Refund' : ''}
            </strong>
            <input
              type="text"
              required
              className="vsr-input"
              placeholder="Reason (e.g. Travel emergency, wrong pack size)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="vsr-btn vsr-btn-danger">
                Confirm Cancellation
              </button>
              <button type="button" onClick={() => setShowCancelPanel(false)} className="vsr-btn vsr-btn-secondary">
                Keep Order
              </button>
            </div>
          </form>
        )}
      </div>
        </>
      )}
    </div>
  );
};
