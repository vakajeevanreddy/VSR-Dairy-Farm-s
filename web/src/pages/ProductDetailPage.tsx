import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Zap,
} from 'lucide-react';
import {
  VSR_CONSTANTS,
  findZoneByPinOrArea,
  productLabelFor,
  productPriceFor,
} from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { VariantType } from '../types/dairy';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    products,
    selectedVariants,
    selectProductVariant,
    addToCart,
    wishlistIds,
    toggleWishlist,
    recordProductView,
    reviews,
    submitProductReview,
    checkoutPinCode,
  } = useStore();

  const [qty, setQty] = useState(1);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [pinInput, setPinInput] = useState(checkoutPinCode || '524201');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const product = products.find((p) => p.slug === slug || p.id === slug);

  useEffect(() => {
    setActivePhotoIdx(0);
    setQty(1);
    if (!product) return;
    recordProductView(product.id);

    // SEO-friendly per-product page metadata & JSON-LD
    document.title = `${product.name} | ${VSR_CONSTANTS.BRAND_NAME} Kavali`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        `${product.name} (${product.halfLabel} ₹${product.halfPriceInr}, ${product.fullLabel} ₹${product.fullPriceInr}) — ${product.shortDescription}`,
      );
    }

    const scriptId = 'vsr-product-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.text = JSON.stringify({
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      description: product.fullDescription,
      brand: { '@type': 'Brand', name: VSR_CONSTANTS.BRAND_NAME },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'INR',
        lowPrice: product.halfPriceInr,
        highPrice: product.fullPriceInr,
        availability:
          product.isAvailable && product.stockQty > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    });

    return () => {
      document.title = 'VSR Dairy Farms • Fresh Milk, Paneer, Ghee & Curd | Kavali';
      document.getElementById(scriptId)?.remove();
    };
  }, [product, recordProductView]);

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
  const inWishlist = wishlistIds.includes(product.id);
  const gallery = product.gallery?.length
    ? product.gallery
    : [{ src: product.imageUrl, alt: product.name, caption: product.name }];
  const activePhoto = gallery[activePhotoIdx] || gallery[0];
  const zone = findZoneByPinOrArea(pinInput);
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const relatedProducts = product.relatedProductIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitProductReview({
      productId: product.id,
      rating: reviewRating,
      title: reviewTitle,
      comment: reviewComment,
    });
    if (ok) {
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Link to="/shop" className="vsr-btn vsr-btn-secondary">
          <ArrowLeft size={16} /> Back to Shop
        </Link>
        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-pressed={inWishlist}
          className="vsr-btn vsr-btn-secondary"
        >
          <Heart size={16} color={inWishlist ? 'var(--status-wishlist)' : undefined} fill={inWishlist ? 'var(--status-wishlist)' : 'none'} />
          {inWishlist ? 'Saved in Wishlist' : 'Save to Wishlist'}
        </button>
      </div>

      {/* Main Product Showcase & Image Gallery */}
      <div className="vsr-glass-card vsr-glass-card-strong">
        <div className="vsr-grid-2" style={{ alignItems: 'start', gap: 24 }}>
          <div style={{ display: 'grid', gap: 10 }}>
            <div
              style={{
                borderRadius: 20,
                overflow: 'hidden',
                border: '1px solid var(--glass-border)',
                aspectRatio: '4 / 3',
                position: 'relative',
              }}
            >
              <img
                src={activePhoto.src}
                alt={activePhoto.alt}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <span
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: 10,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'var(--photo-scrim-bg)',
                  color: 'var(--photo-scrim-text)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                }}
              >
                {activePhoto.caption}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              {gallery.map((g, idx) => {
                const selected = idx === activePhotoIdx;
                return (
                  <button
                    key={`${g.caption}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    aria-label={`View photo: ${g.caption}`}
                    style={{
                      flex: 1,
                      padding: 0,
                      borderRadius: 14,
                      overflow: 'hidden',
                      border: selected ? '2.5px solid var(--vsr-saffron)' : '1px solid var(--glass-border)',
                      cursor: 'pointer',
                      aspectRatio: '4 / 3',
                      background: 'transparent',
                    }}
                  >
                    <img
                      src={g.src}
                      alt={g.alt}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="vsr-pill">{product.category}</span>
              <span
                className="vsr-pill"
                style={{
                  color:
                    product.isAvailable && product.stockQty > 0
                      ? 'var(--status-success)'
                      : 'var(--status-error)',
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

            {/* Honest Quality Highlights */}
            <div
              style={{
                padding: 12,
                borderRadius: 16,
                background: 'var(--chip-bg)',
                border: '1px solid var(--glass-border)',
                display: 'grid',
                gap: 6,
                fontSize: '0.86rem',
              }}
            >
              <div style={{ fontWeight: 800, color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={16} /> Farm Freshness: {product.freshnessNote}
              </div>
              {product.qualityHighlights.map((hl) => (
                <div key={hl} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
                  <CheckCircle2 size={14} color="var(--status-success)" /> {hl}
                </div>
              ))}
            </div>

            {/* Variant Selector */}
            <div>
              <div className="vsr-label">Choose Pack Size</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {(['HALF', 'FULL'] as VariantType[]).map((v) => {
                  const active = variant === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => selectProductVariant(product.id, v)}
                      aria-pressed={active}
                      className="vsr-btn"
                      style={{
                        background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                        color: active ? 'var(--on-accent)' : 'var(--text-primary)',
                        borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                      }}
                    >
                      {productLabelFor(product, v)} — ₹{productPriceFor(product, v)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Total */}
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

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              <button
                type="button"
                disabled={!product.isAvailable || product.stockQty <= 0}
                onClick={() => addToCart(product, variant, qty, true)}
                className="vsr-btn vsr-btn-secondary"
              >
                <ShoppingBag size={17} /> Add to Basket
              </button>
              <button
                type="button"
                disabled={!product.isAvailable || product.stockQty <= 0}
                onClick={() => {
                  if (addToCart(product, variant, qty, false)) navigate('/cart');
                }}
                className="vsr-btn vsr-btn-primary"
              >
                <Zap size={17} /> Buy Now
              </button>
              <Link
                to={`/subscriptions?product=${product.id}&variant=${variant}`}
                className="vsr-btn vsr-btn-secondary"
              >
                <CalendarCheck size={17} /> Subscribe
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Nutrition + Storage + PIN Delivery Availability */}
      <div className="vsr-grid-2">
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
            Nutritional Facts &amp; Ingredients
          </h2>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Typical natural values per <strong>{product.nutrition.servingSize}</strong>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))',
              gap: 8,
            }}
          >
            {[
              { label: 'Energy', val: `${product.nutrition.energyKcal} kcal` },
              { label: 'Protein', val: `${product.nutrition.proteinG} g` },
              { label: 'Milk Fat', val: `${product.nutrition.fatG} g` },
              { label: 'Carbs', val: `${product.nutrition.carbsG} g` },
              { label: 'Calcium', val: `${product.nutrition.calciumMg} mg` },
            ].map((cell) => (
              <div
                key={cell.label}
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'var(--chip-bg)',
                  border: '1px solid var(--glass-border)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{cell.label}</div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--accent-primary)', marginTop: 2 }}>
                  {cell.val}
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '0.88rem', display: 'grid', gap: 6 }}>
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

        {/* Inline Delivery Checker */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={20} color="var(--accent-primary)" />
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
              Check Kavali Delivery Availability
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              maxLength={6}
              inputMode="numeric"
              className="vsr-input"
              aria-label="Enter 6-digit PIN code"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter PIN (e.g. 524201)"
            />
          </div>
          {zone ? (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'var(--chip-bg)',
                border: '1px solid var(--status-success)',
              }}
            >
              <strong style={{ color: 'var(--status-success)' }}>
                Available in {zone.areaName} ({zone.pinCode})
              </strong>
              <div style={{ fontSize: '0.86rem', marginTop: 4 }}>{zone.deliveryWindow}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
                {zone.baseFeeInr === 0
                  ? 'FREE delivery near Sai Baba Temple Hub'
                  : `₹${zone.baseFeeInr} delivery (FREE above ₹${zone.freeAboveInr})`}{' '}
                • Est. {zone.etaMinutes} min route
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'var(--chip-bg)',
                border: '1px solid var(--status-error)',
                color: 'var(--status-error)',
                fontWeight: 700,
                fontSize: '0.86rem',
              }}
            >
              Delivery covers all areas of Kavali (524201, 524202, 524203, 524142).
            </div>
          )}
        </div>
      </div>

      {/* Verified Customer Reviews & Review Composer */}
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
              Verified Customer Reviews ({productReviews.length})
            </h2>
            <div className="vsr-serif-italic" style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Authentic feedback from Kavali households ordering {product.name}
            </div>
          </div>
        </div>

        <div className="vsr-grid-2" style={{ alignItems: 'start' }}>
          <div style={{ display: 'grid', gap: 10 }}>
            {productReviews.length === 0 ? (
              <div style={{ padding: 18, borderRadius: 14, background: 'var(--chip-bg)', color: 'var(--text-muted)' }}>
                No reviews for {product.name} yet. Be the first Kavali family to review!
              </div>
            ) : (
              productReviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    background: 'var(--chip-bg)',
                    border: '1px solid var(--glass-border)',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--accent-primary)' }}>
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} size={14} fill="currentColor" />
                      ))}
                      <strong style={{ marginLeft: 4, color: 'var(--text-primary)' }}>{rev.title}</strong>
                    </div>
                    {rev.verifiedPurchase && (
                      <span className="vsr-pill" style={{ color: 'var(--status-success)', fontSize: '0.72rem' }}>
                        Verified Buyer
                      </span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5 }}>{rev.comment}</p>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {rev.customerName} • {new Date(rev.createdAtMillis).toLocaleDateString('en-IN')}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => void handleReviewSubmit(e)}
            style={{
              padding: 16,
              borderRadius: 16,
              background: 'var(--chip-bg)',
              border: '1px solid var(--glass-border)',
              display: 'grid',
              gap: 10,
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Write a Product Review</h3>
            <div>
              <span className="vsr-label">Rating</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="vsr-btn vsr-btn-secondary"
                    style={{ minHeight: 38, padding: '4px 10px' }}
                  >
                    <Star
                      size={16}
                      color="var(--accent-primary)"
                      fill={star <= reviewRating ? 'var(--accent-primary)' : 'none'}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="vsr-label" htmlFor="rev-title">
                Headline
              </label>
              <input
                id="rev-title"
                type="text"
                className="vsr-input"
                placeholder="e.g. Thick fresh morning cream"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="vsr-label" htmlFor="rev-comment">
                Your Review *
              </label>
              <textarea
                id="rev-comment"
                rows={3}
                required
                className="vsr-textarea"
                placeholder="Share quality, freshness, or delivery experience..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />
            </div>
            <button type="submit" className="vsr-btn vsr-btn-primary">
              Publish Review
            </button>
          </form>
        </div>
      </div>

      {/* Deterministic Related Farm Pairings (Non-AI) */}
      {relatedProducts.length > 0 && (
        <section style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>Pairs Well With Your Order</h2>
          <div className="vsr-grid-products">
            {relatedProducts.map((rel) => (
              <ProductCard key={`pair-${rel.id}`} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
