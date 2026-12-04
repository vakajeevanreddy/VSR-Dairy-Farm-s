import React, { useEffect } from 'react';
import { CheckCircle2, Lock, MessageSquare, Phone, X } from 'lucide-react';
import { VSR_ASSETS, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { sendOtpViaSms, sendOtpViaWhatsApp } from '../utils/externalLinks';

export const OtpLoginModal: React.FC = () => {
  const {
    showLoginModal,
    closeLoginModal,
    session,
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
                {session.isVerified ? 'Customer Account' : 'Mobile OTP Login'}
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

        {session.isVerified ? (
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
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label className="vsr-label" htmlFor="otp-name-input">
                Your Name (Optional)
              </label>
              <input
                id="otp-name-input"
                type="text"
                className="vsr-input"
                placeholder="Enter your name"
                value={otpState.nameInput}
                onChange={(e) => updateOtpName(e.target.value)}
              />
            </div>

            <div>
              <label className="vsr-label" htmlFor="otp-email-input">
                Email for Invoices &amp; Alerts (Optional)
              </label>
              <input
                id="otp-email-input"
                type="email"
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
                    background: 'rgba(249, 115, 22, 0.14)',
                    border: '1px solid var(--vsr-saffron)',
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
                      <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                        {otpState.demoOtpCode
                          ? `Verification OTP: ${otpState.demoOtpCode}`
                          : '6-Digit OTP Sent'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Expires in {otpState.secondsRemaining}s • {otpState.attemptsLeft} attempts left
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
                        style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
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
              <div style={{ color: 'var(--status-error)', fontWeight: 700, fontSize: '0.88rem' }}>
                {otpState.errorMessage}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              {otpState.otpSent ? (
                <>
                  <button
                    type="button"
                    onClick={() => void sendMobileOtp()}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ flex: 1 }}
                  >
                    Resend OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => void verifyMobileOtp()}
                    className="vsr-btn vsr-btn-primary"
                    style={{ flex: 1 }}
                  >
                    Verify &amp; Login
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMobileOtp()}
                  className="vsr-btn vsr-btn-primary"
                  style={{ width: '100%' }}
                >
                  <MessageSquare size={17} /> Send Mobile OTP
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
