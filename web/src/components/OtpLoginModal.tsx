import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Lock, MessageSquare, Phone, ShieldCheck, X } from 'lucide-react';
import { VSR_ASSETS, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { sendOtpViaSms, sendOtpViaWhatsApp } from '../utils/externalLinks';

export const OtpLoginModal: React.FC = () => {
  const {
    showLoginModal,
    closeLoginModal,
    session,
    needsSessionReauth,
    apiConnected,
    smsOtpConfigured,
    whatsappConfigured,
    otpState,
    updateOtpName,
    updateOtpEmail,
    updateOtpPhone,
    updateOtpInput,
    autoFillOtp,
    sendMobileOtp,
    verifyMobileOtp,
    logoutCustomer,
  } = useStore();

  useEffect(() => {
    if (!showLoginModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLoginModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLoginModal, closeLoginModal]);

  if (!showLoginModal) return null;

  const isFullyVerifiedSession = session.isVerified && !needsSessionReauth;
  const isLiveOtpReady = apiConnected && (smsOtpConfigured || whatsappConfigured);
  const isLiveDelivered = otpState.otpSent && !otpState.demoOtpCode;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpState.otpSent) {
      void verifyMobileOtp();
    } else {
      void sendMobileOtp();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mobile OTP Login"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(4, 10, 18, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={closeLoginModal}
    >
      <div
        className="vsr-glass-card vsr-glass-card-strong"
        style={{ width: '100%', maxWidth: 460, maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={VSR_ASSETS.logo}
              alt={VSR_CONSTANTS.BRAND_NAME}
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: '#fff',
                border: '2px solid var(--vsr-saffron)',
                objectFit: 'contain',
              }}
            />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                {isFullyVerifiedSession
                  ? 'Customer Account'
                  : needsSessionReauth
                  ? 'Re-Verify Mobile OTP'
                  : 'Mobile OTP Login'}
              </h2>
              <div style={{ fontSize: '0.82rem', color: 'var(--accent-primary)', fontWeight: 700 }}>
                {VSR_CONSTANTS.BRAND_NAME} • Kavali
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeLoginModal}
            className="vsr-btn vsr-btn-secondary"
            style={{ minHeight: 38, padding: '6px 10px' }}
            aria-label="Close login modal"
          >
            <X size={18} />
          </button>
        </div>

        {isFullyVerifiedSession ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 14,
                borderRadius: 16,
                background: 'var(--chip-bg)',
                border: '1px solid var(--status-success)',
              }}
            >
              <CheckCircle2 size={26} color="var(--status-success)" />
              <div>
                <div style={{ fontWeight: 800 }}>{session.name || 'Verified Customer'}</div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  +91 {session.phone} • OTP Verified
                </div>
                {session.email && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{session.email}</div>
                )}
              </div>
            </div>
            <button type="button" onClick={logoutCustomer} className="vsr-btn vsr-btn-secondary">
              Switch Mobile Number
            </button>
          </div>
        ) : (
          <form onSubmit={handleFormSubmit} style={{ display: 'grid', gap: 12 }}>
            {needsSessionReauth && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: 'rgba(249, 115, 22, 0.14)',
                  border: '1px solid var(--vsr-saffron)',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                }}
              >
                <AlertCircle size={17} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Quick security check after page refresh:</strong> re-verify a fresh 6-digit OTP for{' '}
                  <strong>+91 {session.phone}</strong> to sync live orders, payments, and subscriptions.
                </div>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.77rem',
                color: isLiveOtpReady ? 'var(--status-success)' : 'var(--text-muted)',
                fontWeight: 700,
              }}
            >
              <ShieldCheck size={14} />
              {isLiveOtpReady
                ? smsOtpConfigured && whatsappConfigured
                  ? 'Live SMS & WhatsApp OTP delivery active'
                  : smsOtpConfigured
                  ? 'Live SMS OTP delivery active'
                  : 'Live WhatsApp OTP delivery active'
                : 'SMS gateway not connected yet — enter email below for Email OTP or use the preview OTP shown on screen.'}
            </div>

            <div>
              <label className="vsr-label" htmlFor="otp-name-input">
                Your Name (Optional)
              </label>
              <input
                id="otp-name-input"
                type="text"
                autoComplete="name"
                className="vsr-input"
                placeholder="Enter your name"
                value={otpState.nameInput}
                onChange={(e) => updateOtpName(e.target.value)}
              />
            </div>

            <div>
              <label className="vsr-label" htmlFor="otp-email-input">
                Email for Invoices &amp; Backup OTP (Optional)
              </label>
              <input
                id="otp-email-input"
                type="email"
                autoComplete="email"
                className="vsr-input"
                placeholder="name@example.com"
                value={otpState.emailInput}
                onChange={(e) => updateOtpEmail(e.target.value)}
              />
            </div>

            <div>
              <label className="vsr-label" htmlFor="otp-phone-input">
                10-Digit Mobile Number (+91)
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="vsr-pill" style={{ minHeight: 46, borderRadius: 14 }}>
                  <Phone size={15} /> +91
                </span>
                <input
                  id="otp-phone-input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  className="vsr-input"
                  placeholder="9876543210"
                  value={otpState.phoneInput}
                  onChange={(e) => updateOtpPhone(e.target.value)}
                />
              </div>
            </div>

            {otpState.otpSent && (
              <>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    background: isLiveDelivered
                      ? 'rgba(45, 212, 191, 0.14)'
                      : 'rgba(249, 115, 22, 0.14)',
                    border: isLiveDelivered
                      ? '1px solid var(--status-success)'
                      : '1px solid var(--vsr-saffron)',
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          color: isLiveDelivered ? 'var(--status-success)' : 'var(--accent-primary)',
                        }}
                      >
                        {isLiveDelivered
                          ? `LIVE • ${otpState.deliveryChannelLabel || 'Delivered'}`
                          : `PREVIEW MODE • ${otpState.deliveryChannelLabel || 'On-Screen Fallback'}`}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '1.04rem', marginTop: 2 }}>
                        {otpState.demoOtpCode
                          ? `Verification OTP: ${otpState.demoOtpCode}`
                          : '6-Digit OTP Sent to Your Mobile'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {otpState.secondsRemaining > 0
                          ? `Expires in ${otpState.secondsRemaining}s`
                          : 'OTP expired — tap Resend'}{' '}
                        • {otpState.attemptsLeft} attempts left
                      </div>
                      {otpState.statusMessage && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                          {otpState.statusMessage}
                        </div>
                      )}
                    </div>
                    {otpState.demoOtpCode && (
                      <button
                        type="button"
                        onClick={autoFillOtp}
                        className="vsr-btn vsr-btn-secondary"
                        style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem', flexShrink: 0 }}
                      >
                        Auto-Fill
                      </button>
                    )}
                  </div>

                  {otpState.demoOtpCode && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => sendOtpViaSms(otpState.phoneInput, otpState.demoOtpCode)}
                        className="vsr-btn vsr-btn-secondary"
                        style={{ minHeight: 40, fontSize: '0.82rem' }}
                      >
                        <MessageSquare size={15} /> Send via SMS
                      </button>
                      <button
                        type="button"
                        onClick={() => sendOtpViaWhatsApp(otpState.phoneInput, otpState.demoOtpCode)}
                        className="vsr-btn vsr-btn-whatsapp"
                        style={{ minHeight: 40, fontSize: '0.82rem' }}
                      >
                        WhatsApp OTP
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="vsr-label" htmlFor="otp-code-input">
                    Enter 6-Digit OTP
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="vsr-pill" style={{ minHeight: 46, borderRadius: 14 }}>
                      <Lock size={15} />
                    </span>
                    <input
                      id="otp-code-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      className="vsr-input"
                      placeholder="6-digit OTP"
                      value={otpState.otpInput}
                      onChange={(e) => updateOtpInput(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            {otpState.errorMessage && (
              <div role="alert" style={{ color: 'var(--status-error)', fontWeight: 700, fontSize: '0.88rem' }}>
                {otpState.errorMessage}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              {otpState.otpSent ? (
                <>
                  <button
                    type="button"
                    disabled={otpState.isSending || otpState.resendCooldown > 0}
                    onClick={() => void sendMobileOtp()}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ flex: 1 }}
                  >
                    {otpState.isSending
                      ? 'Sending...'
                      : otpState.resendCooldown > 0
                      ? `Resend (${otpState.resendCooldown}s)`
                      : 'Resend OTP'}
                  </button>
                  <button
                    type="submit"
                    disabled={otpState.isVerifying || otpState.secondsRemaining <= 0}
                    className="vsr-btn vsr-btn-primary"
                    style={{ flex: 1 }}
                  >
                    {otpState.isVerifying ? 'Verifying...' : 'Verify & Login'}
                  </button>
                </>
              ) : (
                <button
                  type="submit"
                  disabled={otpState.isSending}
                  className="vsr-btn vsr-btn-primary"
                  style={{ width: '100%' }}
                >
                  <MessageSquare size={17} /> {otpState.isSending ? 'Sending OTP...' : 'Send Mobile OTP'}
                </button>
              )}
            </div>

            {needsSessionReauth && (
              <button
                type="button"
                onClick={logoutCustomer}
                className="vsr-btn vsr-btn-secondary"
                style={{ minHeight: 38, fontSize: '0.82rem' }}
              >
                Use a Different Mobile Number
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
};

