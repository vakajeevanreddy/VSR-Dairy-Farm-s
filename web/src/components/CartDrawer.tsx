import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingCart, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    isCartDrawerOpen,
    closeCartDrawer,
    cart,
    cartCount,
    updateCartQty,
    removeCartItem,
    couponInput,
    setCouponInput,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    priceBreakdown,
    checkoutPinCode,
  } = useStore();

  useEffect(() => {
    if (!isCartDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCartDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartDrawerOpen, closeCartDrawer]);

  if (!isCartDrawerOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart Drawer"
      className="no-print"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        background: 'rgba(4, 10, 18, 0.68)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={closeCartDrawer}
    >
      <aside
        className="vsr-glass-card vsr-glass-card-strong vsr-drawer-panel"
        style={{
          width: '100%',
          maxWidth: 430,
          height: '100%',
          borderRadius: '22px 0 0 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          padding: 20,
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingCart size={22} color="var(--accent-primary)" />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>Your Dairy Basket</h2>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {cartCount} pack(s) • Delivery PIN {checkoutPinCode}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCartDrawer}
            className="vsr-btn vsr-btn-secondary"
            style={{ minHeight: 38, padding: '6px 10px' }}
            aria-label="Close cart drawer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Cart Items */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gap: 10, alignContent: 'start' }}>
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '44px 16px' }}>
              <ShoppingCart size={42} color="var(--accent-primary)" />
              <h3 style={{ marginBottom: 6 }}>Your basket is empty</h3>
              <p className="vsr-serif-italic" style={{ color: 'var(--text-muted)', marginTop: 0 }}>
                Add fresh buffalo milk, malai paneer, pure ghee, or creamy curd from Kavali.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeCartDrawer();
                  navigate('/shop');
                }}
                className="vsr-btn vsr-btn-primary"
              >
                Browse Store
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 10,
                  borderRadius: 16,
                  background: 'var(--chip-bg)',
                  border: '1px solid var(--glass-border)',
                }}
              >
                <img
                  src={item.imageUrl}
                  alt={item.productName}
                  style={{ width: 60, height: 60, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{item.productName}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {item.variantLabel} • ₹{item.unitPriceInr} each
                  </div>
                  <div style={{ fontWeight: 800, color: 'var(--accent-primary)', fontSize: '0.9rem' }}>
                    ₹{item.unitPriceInr * item.quantity}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => removeCartItem(item.key)}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 30, padding: '2px 7px' }}
                    aria-label={`Remove ${item.productName}`}
                  >
                    <Trash2 size={13} />
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, item.quantity - 1)}
                      className="vsr-btn vsr-btn-secondary"
                      style={{ minHeight: 32, padding: '3px 8px' }}
                      aria-label={`Decrease quantity of ${item.productName}`}
                    >
                      <Minus size={13} />
                    </button>
                    <strong style={{ minWidth: 18, textAlign: 'center', fontSize: '0.88rem' }}>
                      {item.quantity}
                    </strong>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, item.quantity + 1)}
                      className="vsr-btn vsr-btn-secondary"
                      style={{ minHeight: 32, padding: '3px 8px' }}
                      aria-label={`Increase quantity of ${item.productName}`}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Coupon & Summary Footer */}
        {cart.length > 0 && (
          <div
            style={{
              display: 'grid',
              gap: 10,
              paddingTop: 12,
              borderTop: '1px solid var(--glass-border)',
            }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Tag
                  size={15}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--accent-primary)',
                  }}
                />
                <input
                  type="text"
                  className="vsr-input"
                  style={{ minHeight: 40, paddingLeft: 36, fontSize: '0.86rem' }}
                  placeholder="Coupon (KAVALI10 / FRESH1980)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                />
              </div>
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={clearCoupon}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 40, padding: '6px 12px', fontSize: '0.82rem' }}
                >
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  onClick={applyCoupon}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 40, padding: '6px 12px', fontSize: '0.82rem' }}
                >
                  Apply
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gap: 4, fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
                <strong>₹{priceBreakdown.subtotalInr}</strong>
              </div>
              {priceBreakdown.discountInr > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--status-success)' }}>
                  <span>Discount ({priceBreakdown.appliedCoupon})</span>
                  <strong>-₹{priceBreakdown.discountInr}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Kavali Delivery Fee</span>
                <strong>{priceBreakdown.deliveryFeeInr === 0 ? 'FREE' : `₹${priceBreakdown.deliveryFeeInr}`}</strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  marginTop: 4,
                }}
              >
                <span>Total</span>
                <span style={{ color: 'var(--accent-primary)' }}>₹{priceBreakdown.totalInr}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                closeCartDrawer();
                navigate('/cart');
              }}
              className="vsr-btn vsr-btn-primary"
              style={{ width: '100%' }}
            >
              Proceed to Checkout <ArrowRight size={17} />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
