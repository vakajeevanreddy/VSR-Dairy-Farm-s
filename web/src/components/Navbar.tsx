import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  Headphones,
  Home,
  Moon,
  ShieldCheck,
  ShoppingCart,
  Store,
  Sun,
  User,
  UserCircle2,
} from 'lucide-react';
import { VSR_ASSETS, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';

export const Navbar: React.FC = () => {
  const {
    themeMode,
    isDarkTheme,
    cycleThemeMode,
    session,
    openLoginModal,
    cartCount,
    openCartDrawer,
    unreadNotificationCount,
  } = useStore();

  const themeLabel =
    themeMode === 'AUTO' ? (isDarkTheme ? 'Auto • Night' : 'Auto • Day') : themeMode === 'DAY' ? 'Day' : 'Night';

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/shop', label: 'Shop', icon: Store },
    { to: '/subscriptions', label: 'Plans', icon: CalendarCheck },
    { to: '/track', label: 'Track', icon: Clock },
    { to: '/account', label: 'Account', icon: UserCircle2, badge: unreadNotificationCount },
    { to: '/support', label: 'Support', icon: Headphones },
  ];

  return (
    <>
      <header
        className="no-print"
        style={{
          position: 'sticky',
          top: 10,
          zIndex: 40,
          margin: '10px auto 0',
          width: 'calc(100% - 24px)',
          maxWidth: 1200,
        }}
      >
        <div
          className="vsr-glass-card vsr-glass-card-strong"
          style={{
            padding: '10px 16px',
            borderRadius: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <Link
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textDecoration: 'none',
              color: 'inherit',
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: '50%',
                background: 'var(--vsr-porcelain)',
                border: '2px solid var(--accent-primary)',
                padding: 2,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              <img
                src={VSR_ASSETS.logo}
                alt={VSR_CONSTANTS.BRAND_NAME}
                style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '1.02rem',
                  lineHeight: 1.15,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {VSR_CONSTANTS.BRAND_NAME}
              </div>
              <div
                className="vsr-serif-italic"
                style={{
                  fontSize: '0.76rem',
                  color: 'var(--accent-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {VSR_CONSTANTS.TAGLINE} • {VSR_CONSTANTS.HERITAGE}
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="desktop-nav"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  style={({ isActive }) => ({
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '8px 12px',
                    borderRadius: 999,
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    color: isActive ? 'var(--on-accent)' : 'var(--text-primary)',
                    background: isActive ? 'var(--vsr-saffron)' : 'transparent',
                    transition: 'all 0.2s ease',
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <Icon size={15} />
                      <span>{item.label}</span>
                      {item.badge && item.badge > 0 ? (
                        <span
                          style={{
                            background: isActive ? 'var(--on-accent)' : 'var(--vsr-saffron)',
                            color: isActive ? 'var(--vsr-saffron)' : 'var(--on-accent)',
                            borderRadius: 999,
                            padding: '1px 6px',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                          }}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Cart Drawer Trigger, Theme Switcher & OTP Account Pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              onClick={openCartDrawer}
              className="vsr-btn vsr-btn-secondary"
              style={{
                minHeight: 40,
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: '0.82rem',
                borderColor: cartCount > 0 ? 'var(--vsr-saffron)' : 'var(--glass-border)',
              }}
              aria-label={`Open shopping cart drawer with ${cartCount} items`}
            >
              <ShoppingCart size={15} />
              <span className="hide-xs">Cart</span>
              {cartCount > 0 && (
                <span
                  style={{
                    background: 'var(--vsr-saffron)',
                    color: 'var(--on-accent)',
                    borderRadius: 999,
                    padding: '1px 7px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                  }}
                >
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={cycleThemeMode}
              className="vsr-btn vsr-btn-secondary"
              style={{ minHeight: 40, padding: '6px 10px', borderRadius: 999, fontSize: '0.8rem' }}
              title="Switch Day / Night / Auto Glass Theme"
              aria-label={`Current theme ${themeLabel}. Click to switch theme.`}
            >
              {themeMode === 'DAY' ? (
                <Sun size={15} />
              ) : themeMode === 'NIGHT' ? (
                <Moon size={15} />
              ) : (
                <Clock size={15} />
              )}
              <span className="hide-sm">{themeLabel}</span>
            </button>

            <button
              type="button"
              onClick={openLoginModal}
              className="vsr-btn"
              style={{
                minHeight: 40,
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: '0.82rem',
                background: session.isVerified ? 'var(--success-soft)' : 'var(--chip-bg)',
                borderColor: session.isVerified ? 'var(--status-success)' : 'var(--glass-border-gold)',
                color: session.isVerified ? 'var(--status-success)' : 'var(--text-primary)',
              }}
            >
              {session.isVerified ? <ShieldCheck size={15} /> : <User size={15} />}
              <span className="hide-xs">{session.isVerified ? 'Verified' : 'Login'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="mobile-bottom-nav no-print"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 45,
          background: 'var(--glass-fill-strong)',
          backdropFilter: 'blur(20px)',
          borderTop: '1px solid var(--glass-border)',
          display: 'none',
          justifyContent: 'space-around',
          padding: '8px 4px calc(8px + env(safe-area-inset-bottom))',
        }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              style={({ isActive }) => ({
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                textDecoration: 'none',
                color: isActive ? 'var(--accent-primary)' : 'var(--text-muted)',
                fontWeight: isActive ? 800 : 600,
                fontSize: '0.7rem',
                position: 'relative',
                padding: '4px 6px',
              })}
            >
              <Icon size={19} />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: 2,
                    background: 'var(--vsr-saffron)',
                    color: 'var(--on-accent)',
                    borderRadius: 999,
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    padding: '0 5px',
                  }}
                >
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      <style>{`
        @media (max-width: 960px) {
          .hide-sm { display: none; }
        }
        @media (max-width: 860px) {
          .desktop-nav { display: none !important; }
          .mobile-bottom-nav { display: flex !important; }
        }
        @media (max-width: 440px) {
          .hide-xs { display: none; }
        }
      `}</style>
    </>
  );
};
