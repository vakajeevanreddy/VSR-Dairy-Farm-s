import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { DairyProduct, VariantType } from '../types/dairy';
import { productLabelFor, productPriceFor, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: DairyProduct;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { selectedVariants, selectProductVariant, addToCart } = useStore();
  const variant: VariantType = selectedVariants[product.id] ?? 'FULL';
  const currentPrice = productPriceFor(product, variant);
  const currentLabel = productLabelFor(product, variant);

  return (
    <article
      className="vsr-glass-card vsr-glass-card-strong vsr-glass-card-hover"
      style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14 }}
    >
      <Link
        to={`/product/${product.slug}`}
        style={{
          position: 'relative',
          display: 'block',
          borderRadius: 16,
          overflow: 'hidden',
          aspectRatio: '4 / 3',
          border: '1px solid var(--glass-border)',
        }}
      >
        <img
          src={product.imageUrl}
          alt={`${product.name} with ${VSR_CONSTANTS.LOGO_TITLE} branding`}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        <span
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            padding: '5px 10px',
            borderRadius: 999,
            fontSize: '0.75rem',
            fontWeight: 800,
            color: '#fff',
            background:
              product.isAvailable && product.stockQty > 0
                ? 'rgba(11, 59, 69, 0.92)'
                : 'rgba(179, 38, 30, 0.92)',
            border: '1px solid rgba(255,255,255,0.45)',
          }}
        >
          {product.isAvailable && product.stockQty > 0
            ? `Fresh Stock (${product.stockQty})`
            : 'Sold Out'}
        </span>
        <span
          style={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            padding: '6px 12px',
            borderRadius: 999,
            fontSize: '0.84rem',
            fontWeight: 800,
            color: 'var(--accent-primary)',
            background: 'var(--glass-fill-strong)',
            border: '1px solid var(--vsr-saffron)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
          }}
        >
          ₹{currentPrice} / {currentLabel}
        </span>
      </Link>

      <div>
        <Link
          to={`/product/${product.slug}`}
          style={{
            textDecoration: 'none',
            color: 'inherit',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 800 }}>{product.name}</h3>
          <ArrowRight size={17} color="var(--accent-primary)" />
        </Link>
        <p
          className="vsr-serif-italic"
          style={{
            margin: '5px 0 0',
            fontSize: '0.88rem',
            color: 'var(--text-muted)',
            fontWeight: 500,
            lineHeight: 1.4,
          }}
        >
          {product.shortDescription}
        </p>
      </div>

      {/* Half / Full Variant Toggle */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {(['HALF', 'FULL'] as VariantType[]).map((v) => {
          const active = variant === v;
          const vLabel = productLabelFor(product, v);
          const vPrice = productPriceFor(product, v);
          return (
            <button
              key={v}
              type="button"
              onClick={() => selectProductVariant(product.id, v)}
              className="vsr-btn"
              style={{
                minHeight: 40,
                padding: '7px 8px',
                fontSize: '0.82rem',
                borderRadius: 12,
                background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                color: active ? '#ffffff' : 'var(--text-primary)',
                borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
              }}
            >
              {vLabel} • ₹{vPrice}
            </button>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 'auto',
        }}
      >
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Selected ({currentLabel})
          </div>
          <div style={{ fontSize: '1.32rem', fontWeight: 800, color: 'var(--accent-primary)' }}>
            ₹{currentPrice}
          </div>
        </div>
        <button
          type="button"
          disabled={!product.isAvailable || product.stockQty <= 0}
          onClick={() => addToCart(product, variant, 1)}
          className="vsr-btn vsr-btn-primary"
          style={{ padding: '10px 18px' }}
        >
          <ShoppingBag size={16} /> Add
        </button>
      </div>
    </article>
  );
};
