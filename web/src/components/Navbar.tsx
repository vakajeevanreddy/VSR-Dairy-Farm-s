import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Clock,
  Home,
  Moon,
  ShoppingCart,
  Store,
  Sun,
  Headphones,
  User,
  ShieldCheck,
} from 'lucide-react';
import { VSR_ASSETS, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';

export const Navbar: React.FC = () => {
  const { themeMode, isDarkTheme, cycleThemeMode, session, openLoginModal, cartCount } = useStore();

  const themeLabel =
    themeMode === 'AUTO' ? (isDarkTheme ? 'Auto • Night' : 'Auto • Day') : themeMode === 'DAY' ? 'Day' : 'Night';

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/shop', label: 'Shop', icon: Store },
    { to: '/cart', label: 'Cart', icon: ShoppingCart, badge: cartCount },
    { to: '/track', label: 'Track', icon: Clock },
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
            gap: 12,
          }}
        >
          <Link
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              textDecoration: 'none',
              color: 'inherit',
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: '#ffffff',
                border: '2px solid var(--vsr-saffron)',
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
                  fontSize: '1.05rem',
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
                  fontSize: '0.78rem',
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
              gap: 6,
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
                    gap: 6,
                    padding: '9px 14px',
                    borderRadius: 999,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    color: isActive ? '#ffffff' : 'var(--text-primary)',
                    background: isActive ? 'var(--vsr-saffron)' : 'transparent',
                    border: isActive ? '1px solid transparent' : '1px solid transparent',
                    transition: 'all 0.2s ease',
                  })}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      style={{
                        background: 'var(--vsr-deep-teal)',
                        color: '#ffffff',
                        borderRadius: 999,
                        padding: '1px 7px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          {/* Theme Switcher & OTP Account Pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              onClick={cycleThemeMode}
              className="vsr-btn vsr-btn-secondary"
              style={{ minHeight: 40, padding: '6px 12px', borderRadius: 999, fontSize: '0.82rem' }}
              title="Switch Day / Night / Auto Glass Theme"
            >
              {themeMode === 'DAY' ? (
                <Sun size={15} />
              ) : themeMode === 'NIGHT' ? (
                <Moon size={15} />
              ) : (
                <Clock size={15} />
              )}
              <span className="hide-xs">{themeLabel}</span>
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
                background: session.isVerified ? 'rgba(45, 212, 191, 0.18)' : 'var(--chip-bg)',
                borderColor: session.isVerified ? 'var(--status-success)' : 'var(--vsr-saffron)',
                color: session.isVerified ? 'var(--status-success)' : 'var(--text-primary)',
              }}
            >
              {session.isVerified ? <ShieldCheck size={15} /> : <User size={15} />}
              <span>{session.isVerified ? 'Verified' : 'Login'}</span>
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
          padding: '8px 6px calc(8px + env(safe-area-inset-bottom))',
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
                gap: 3,
                textDecoration: 'none',
                color: isActive ? 'var(--accent-primary)' : 'var(--text-muted)',
                fontWeight: isActive ? 800 : 600,
                fontSize: '0.73rem',
                position: 'relative',
                padding: '4px 10px',
              })}
            >
              <Icon size={20} />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: 4,
                    background: 'var(--vsr-saffron)',
                    color: '#fff',
                    borderRadius: 999,
                    fontSize: '0.68rem',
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
        @media (max-width: 820px) {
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
