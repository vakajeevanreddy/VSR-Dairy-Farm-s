import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { OtpLoginModal } from './components/OtpLoginModal';
import { InvoiceModal } from './components/InvoiceModal';
import { DeliveredAlertModal } from './components/DeliveredAlertModal';
import { WhatsAppFab } from './components/WhatsAppFab';
import { ProductGridSkeleton } from './components/SkeletonLoaders';
import { HomePage } from './pages/HomePage';
import { VSR_CONSTANTS } from './data/catalog';

const ShopPage = lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
);
const CartCheckoutPage = lazy(() =>
  import('./pages/CartCheckoutPage').then((m) => ({ default: m.CartCheckoutPage })),
);
const TrackPage = lazy(() => import('./pages/TrackPage').then((m) => ({ default: m.TrackPage })));
const SubscriptionsPage = lazy(() =>
  import('./pages/SubscriptionsPage').then((m) => ({ default: m.SubscriptionsPage })),
);
const CustomerDashboardPage = lazy(() =>
  import('./pages/CustomerDashboardPage').then((m) => ({ default: m.CustomerDashboardPage })),
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const SupportOwnerPage = lazy(() =>
  import('./pages/SupportOwnerPage').then((m) => ({ default: m.SupportOwnerPage })),
);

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
        <Suspense fallback={<ProductGridSkeleton count={4} />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/subscriptions" element={<SubscriptionsPage />} />
            <Route path="/cart" element={<CartCheckoutPage />} />
            <Route path="/track" element={<TrackPage />} />
            <Route path="/rider" element={<TrackPage initialRiderMode />} />
            <Route path="/account" element={<CustomerDashboardPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/support" element={<SupportOwnerPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <Link to="/subscriptions" style={{ color: 'var(--accent-secondary)', fontWeight: 700, textDecoration: 'none' }}>
              Milk Plans
            </Link>
            <Link to="/account" style={{ color: 'var(--accent-secondary)', fontWeight: 700, textDecoration: 'none' }}>
              Customer Account
            </Link>
            <Link to="/admin" style={{ color: 'var(--accent-primary)', fontWeight: 700, textDecoration: 'none' }}>
              Owner Admin
            </Link>
            <span>
              {VSR_CONSTANTS.OWNER_NAME} • {VSR_CONSTANTS.PHONE_DISPLAY}
            </span>
          </div>
        </footer>
      </main>

      <WhatsAppFab />
      <CartDrawer />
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
