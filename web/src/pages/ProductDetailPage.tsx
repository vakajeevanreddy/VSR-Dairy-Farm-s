import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingBag, Zap } from 'lucide-react';
import { productLabelFor, productPriceFor, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { VariantType } from '../types/dairy';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products, selectedVariants, selectProductVariant, addToCart } = useStore();
  const [qty, setQty] = useState(1);

  const product = products.find((p) => p.slug === slug || p.id === slug);

  if (!product) {
    return (
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ textAlign: 'center', padding: 36 }}>
        <h2>Product not found</h2>
        <Link to="/shop" className="vsr-btn vsr-btn-primary">
          Back to Dairy Shop
        </Link>
      </div>
    );
  }

  const variant: VariantType = selectedVariants[product.id] ?? 'FULL';
  const unitPrice = productPriceFor(product, variant);
  const label = productLabelFor(product, variant);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div>
        <Link to="/shop" className="vsr-btn vsr-btn-secondary">
          <ArrowLeft size={16} /> Back to Shop
        </Link>
      </div>

      <div className="vsr-glass-card vsr-glass-card-strong">
        <div className="vsr-grid-2" style={{ alignItems: 'start', gap: 24 }}>
          <div
            style={{
              borderRadius: 20,
              overflow: 'hidden',
              border: '1px solid var(--glass-border)',
              aspectRatio: '4 / 3',
            }}
          >
            <img
              src={product.imageUrl}
              alt={`${product.name} (${VSR_CONSTANTS.BRAND_NAME})`}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="vsr-pill">{product.category}</span>
              <span
                className="vsr-pill"
                style={{
                  color: product.isAvailable && product.stockQty > 0 ? 'var(--status-success)' : 'var(--status-error)',
                }}
              >
                <CheckCircle2 size={14} />{' '}
                {product.isAvailable && product.stockQty > 0
                  ? `${product.stockQty} packs in fresh batch`
                  : 'Sold Out'}
              </span>
            </div>

            <h1 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 800 }}>{product.name}</h1>

            <p style={{ margin: 0, lineHeight: 1.6, color: 'var(--text-muted)' }}>
              {product.fullDescription}
            </p>

            {/* Variant Selector */}
            <div>
              <div className="vsr-label">Choose Pack Size (Half / Full Auto-Pricing)</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {(['HALF', 'FULL'] as VariantType[]).map((v) => {
                  const active = variant === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => selectProductVariant(product.id, v)}
                      className="vsr-btn"
                      style={{
                        background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                        color: active ? '#fff' : 'var(--text-primary)',
                        borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                      }}
                    >
                      {productLabelFor(product, v)} — ₹{productPriceFor(product, v)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Live Total */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                padding: 14,
                borderRadius: 16,
                background: 'var(--chip-bg)',
                border: '1px solid var(--glass-border)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {label} × {qty}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--accent-primary)' }}>
                  ₹{unitPrice * qty}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 40, padding: '6px 10px' }}
                  aria-label="Decrease quantity"
                >
                  <Minus size={16} />
                </button>
                <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(product.stockQty || 1, q + 1))}
                  className="vsr-btn vsr-btn-secondary"
                  style={{ minHeight: 40, padding: '6px 10px' }}
                  aria-label="Increase quantity"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                disabled={!product.isAvailable || product.stockQty <= 0}
                onClick={() => addToCart(product, variant, qty)}
                className="vsr-btn vsr-btn-secondary"
              >
                <ShoppingBag size={17} /> Add to Cart
              </button>
              <button
                type="button"
                disabled={!product.isAvailable || product.stockQty <= 0}
                onClick={() => {
                  if (addToCart(product, variant, qty)) navigate('/cart');
                }}
                className="vsr-btn vsr-btn-primary"
              >
                <Zap size={17} /> Buy Now
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gap: 6,
                padding: 14,
                borderRadius: 16,
                background: 'var(--chip-bg)',
                border: '1px solid var(--glass-border)',
                fontSize: '0.88rem',
              }}
            >
              <div>
                <strong>Ingredients:</strong> {product.ingredients}
              </div>
              <div>
                <strong>Shelf Life:</strong> {product.shelfLife}
              </div>
              <div>
                <strong>Storage:</strong> {product.storageInfo}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
