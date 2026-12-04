import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { OtpLoginModal } from './components/OtpLoginModal';
import { InvoiceModal } from './components/InvoiceModal';
import { DeliveredAlertModal } from './components/DeliveredAlertModal';
import { WhatsAppFab } from './components/WhatsAppFab';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartCheckoutPage } from './pages/CartCheckoutPage';
import { TrackPage } from './pages/TrackPage';
import { SupportOwnerPage } from './pages/SupportOwnerPage';
import { VSR_CONSTANTS } from './data/catalog';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
};

const AppShell: React.FC = () => {
  const { toastMessage, clearToast } = useStore();

  return (
    <div className="vsr-app-shell">
      <ScrollToTop />
      {/* Ambient Drifting Glass Orbs */}
      <div className="vsr-orb-layer no-print" aria-hidden="true">
        <div className="vsr-orb vsr-orb-1" />
        <div className="vsr-orb vsr-orb-2" />
        <div className="vsr-orb vsr-orb-3" />
      </div>

      <Navbar />

      <main className="vsr-container" style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartCheckoutPage />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/rider" element={<TrackPage initialRiderMode />} />
          <Route path="/support" element={<SupportOwnerPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <footer
          className="vsr-glass-card no-print"
          style={{
            marginTop: 28,
            padding: '18px 20px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            fontSize: '0.86rem',
            color: 'var(--text-muted)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>{VSR_CONSTANTS.BRAND_NAME}</strong> •{' '}
            <span className="vsr-serif-italic" style={{ color: 'var(--accent-primary)' }}>
              {VSR_CONSTANTS.TAGLINE} ({VSR_CONSTANTS.HERITAGE})
            </span>
          </div>
          <div>
            Owner: <strong>{VSR_CONSTANTS.OWNER_NAME}</strong> • {VSR_CONSTANTS.PHONE_DISPLAY} •{' '}
            {VSR_CONSTANTS.LANDMARK}
          </div>
        </footer>
      </main>

      <WhatsAppFab />
      <OtpLoginModal />
      <InvoiceModal />
      <DeliveredAlertModal />

      {toastMessage && (
        <div
          role="status"
          onClick={clearToast}
          className="vsr-glass-card vsr-glass-card-strong no-print"
          style={{
            position: 'fixed',
            bottom: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            padding: '12px 18px',
            borderRadius: 16,
            borderColor: 'var(--vsr-saffron)',
            fontWeight: 700,
            fontSize: '0.9rem',
            maxWidth: 'calc(100vw - 32px)',
            cursor: 'pointer',
          }}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </BrowserRouter>
  );
};

export default App;
