import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, MessageSquare, Phone, ShieldCheck, X } from 'lucide-react';
import { VSR_ASSETS, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';

export const OtpLoginModal: React.FC = () => {
  const {
    showLoginModal,
    closeLoginModal,
    session,
    needsSessionReauth,
    apiConnected,
    firebaseOtpConfigured,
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

  const [revealDevOtp, setRevealDevOtp] = useState(false);

  useEffect(() => {
    setRevealDevOtp(false);
  }, [otpState.otpTargetPhone, otpState.otpSent, showLoginModal]);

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
  const isLiveOtpReady = firebaseOtpConfigured || (apiConnected && (smsOtpConfigured || whatsappConfigured));
  const isLiveDelivered = otpState.otpSent && !otpState.demoOtpCode;
  const targetPhoneDisplay = otpState.otpTargetPhone || otpState.phoneInput;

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
            {/* Invisible reCAPTCHA mount point required by Firebase Phone Auth */}
            <div id="vsr-firebase-recaptcha" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} />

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
                alignItems: 'flex-start',
                gap: 6,
                fontSize: '0.78rem',
                color: isLiveOtpReady ? 'var(--status-success)' : 'var(--accent-primary)',
                fontWeight: 700,
              }}
            >
              <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                {firebaseOtpConfigured
                  ? 'Firebase Live SMS OTP active — OTP goes strictly to the entered phone number.'
                  : isLiveOtpReady
                  ? smsOtpConfigured && whatsappConfigured
                    ? 'Live SMS & WhatsApp OTP delivery active — sent only to the entered number.'
                    : smsOtpConfigured
                    ? 'Live SMS OTP delivery active — sent only to the entered number.'
                    : 'Live WhatsApp OTP delivery active — sent only to the entered number.'
                  : 'No live SMS gateway configured yet. Add Firebase Web config (VITE_FIREBASE_*) or an SMS provider key to send real mobile SMS OTPs.'}
              </span>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="vsr-label" htmlFor="otp-phone-input">
                  10-Digit Mobile Number (+91)
                </label>
                {otpState.otpSent && (
                  <button
                    type="button"
                    onClick={() => updateOtpPhone('')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-primary)',
                      fontWeight: 700,
                      fontSize: '0.76rem',
                      cursor: 'pointer',
                      padding: '2px 4px',
                    }}
                  >
                    Change Number
                  </button>
                )}
              </div>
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
                        : 'DEVELOPER TEST MODE • NO REAL SMS SENT'}
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.98rem', marginTop: 2 }}>
                      {isLiveDelivered
                        ? `OTP sent to +91 ${targetPhoneDisplay}`
                        : `Target number: +91 ${targetPhoneDisplay} (SMS not connected)`}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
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
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 12,
                        background: 'rgba(0, 0, 0, 0.18)',
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        No real SMS was sent because Firebase Phone Auth / SMS gateway is not configured on this deployment yet. To keep different numbers isolated, browser notifications are disabled.
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setRevealDevOtp((v) => !v)}
                          className="vsr-btn vsr-btn-secondary"
                          style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem' }}
                        >
                          {revealDevOtp ? <EyeOff size={14} /> : <Eye size={14} />}
                          {revealDevOtp ? 'Hide Developer Test OTP' : 'Show Developer Test OTP'}
                        </button>
                        {revealDevOtp && (
                          <>
                            <span
                              style={{
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                fontSize: '0.96rem',
                                letterSpacing: '0.1em',
                                padding: '4px 10px',
                                borderRadius: 8,
                                background: 'var(--chip-bg)',
                              }}
                            >
                              {otpState.demoOtpCode}
                            </span>
                            <button
                              type="button"
                              onClick={autoFillOtp}
                              className="vsr-btn vsr-btn-secondary"
                              style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem' }}
                            >
                              Fill
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="vsr-label" htmlFor="otp-code-input">
                    Enter 6-Digit OTP sent to +91 {targetPhoneDisplay}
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
                  <MessageSquare size={17} />{' '}
                  {otpState.isSending
                    ? 'Sending OTP...'
                    : firebaseOtpConfigured
                    ? 'Send SMS OTP via Firebase'
                    : 'Send Mobile OTP'}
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
