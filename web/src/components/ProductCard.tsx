import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, ShoppingBag, Star } from 'lucide-react';
import { DairyProduct, VariantType } from '../types/dairy';
import { productLabelFor, productPriceFor, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: DairyProduct;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    selectedVariants,
    selectProductVariant,
    addToCart,
    wishlistIds,
    toggleWishlist,
    reviews,
  } = useStore();

  const variant: VariantType = selectedVariants[product.id] ?? 'FULL';
  const currentPrice = productPriceFor(product, variant);
  const currentLabel = productLabelFor(product, variant);
  const inWishlist = wishlistIds.includes(product.id);
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const avgRating =
    productReviews.length > 0
      ? (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
      : '5.0';

  const isLowStock = product.stockQty > 0 && product.stockQty <= product.lowStockThreshold;
  const inStock = product.isAvailable && product.stockQty > 0;

  return (
    <article
      className="vsr-glass-card vsr-glass-card-strong vsr-glass-card-hover vsr-fade-up"
      style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14 }}
    >
      <div style={{ position: 'relative' }}>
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
            loading="lazy"
            decoding="async"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <span
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              padding: '5px 10px',
              borderRadius: 999,
              fontSize: '0.74rem',
              fontWeight: 800,
              color: !inStock ? '#f8f7f0' : isLowStock ? '#0b202b' : '#f8f7f0',
              background: !inStock
                ? 'rgba(148, 36, 30, 0.92)'
                : isLowStock
                ? 'rgba(213, 183, 124, 0.96)'
                : 'rgba(11, 32, 43, 0.90)',
              border: '1px solid var(--photo-scrim-border)',
            }}
          >
            {!inStock
              ? 'Sold Out'
              : isLowStock
              ? `Only ${product.stockQty} left`
              : `Fresh Batch (${product.stockQty})`}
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
              border: '1px solid var(--glass-border-gold)',
            }}
          >
            ₹{currentPrice} / {currentLabel}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-pressed={inWishlist}
          aria-label={inWishlist ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1px solid var(--photo-scrim-border)',
            background: 'var(--photo-scrim-bg)',
            color: inWishlist ? 'var(--status-wishlist)' : 'var(--photo-scrim-text)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Heart size={17} fill={inWishlist ? 'var(--status-wishlist)' : 'none'} />
        </button>
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Link
            to={`/product/${product.slug}`}
            style={{
              textDecoration: 'none',
              color: 'inherit',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.16rem', fontWeight: 800 }}>{product.name}</h3>
            <ArrowRight size={16} color="var(--accent-primary)" />
          </Link>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.78rem',
              fontWeight: 700,
              color: 'var(--accent-primary)',
            }}
          >
            <Star size={13} fill="currentColor" /> {avgRating} ({productReviews.length})
          </span>
        </div>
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
              aria-pressed={active}
              className="vsr-btn"
              style={{
                minHeight: 40,
                padding: '7px 8px',
                fontSize: '0.82rem',
                borderRadius: 12,
                background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                color: active ? 'var(--on-accent)' : 'var(--text-primary)',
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
          disabled={!inStock}
          onClick={() => addToCart(product, variant, 1, true)}
          className="vsr-btn vsr-btn-primary"
          style={{ padding: '10px 16px' }}
        >
          <ShoppingBag size={16} /> Quick Add
        </button>
      </div>
    </article>
  );
};
