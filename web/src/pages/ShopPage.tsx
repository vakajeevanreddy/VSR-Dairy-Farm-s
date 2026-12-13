import React, { useMemo, useState } from 'react';
import { Heart, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/SkeletonLoaders';

const CATEGORIES = ['All', 'Milk', 'Paneer', 'Ghee', 'Curd'] as const;
type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc';

export const ShopPage: React.FC = () => {
  const { products, wishlistIds, recentlyViewedIds, reviews, isBootstrapping } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [wishlistOnly, setWishlistOnly] = useState(false);

  const avgRatingFor = (productId: string) => {
    const list = reviews.filter((r) => r.productId === productId);
    if (list.length === 0) return 5;
    return list.reduce((s, r) => s + r.rating, 0) / list.length;
  };

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const matchCategory = selectedCategory === 'All' || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchStock = !inStockOnly || (p.isAvailable && p.stockQty > 0);
      const matchWishlist = !wishlistOnly || wishlistIds.includes(p.id);
      return matchCategory && matchQuery && matchStock && matchWishlist;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.fullPriceInr - b.fullPriceInr);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.fullPriceInr - a.fullPriceInr);
    if (sortBy === 'rating-desc') return [...list].sort((a, b) => avgRatingFor(b.id) - avgRatingFor(a.id));
    return list;
  }, [products, selectedCategory, searchQuery, inStockOnly, wishlistOnly, wishlistIds, sortBy, reviews]);

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [recentlyViewedIds, products],
  );

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800 }}>Fresh Dairy Store</h1>
          <p className="vsr-serif-italic" style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
            Pure buffalo milk, soft malai paneer, aromatic ghee &amp; creamy curd — direct from Kavali
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="search"
              className="vsr-input"
              style={{ paddingLeft: 40 }}
              placeholder="Search Milk, Paneer, Ghee, Curd..."
              aria-label="Search fresh dairy products"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            aria-label="Sort products"
            className="vsr-select"
            style={{ width: 'auto', minWidth: 185 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating-desc">Highest Rated</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={active}
                className="vsr-btn"
                style={{
                  minHeight: 38,
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                  color: active ? 'var(--on-accent)' : 'var(--text-primary)',
                  borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                }}
              >
                {cat}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setInStockOnly((v) => !v)}
            aria-pressed={inStockOnly}
            className="vsr-btn"
            style={{
              minHeight: 38,
              padding: '6px 14px',
              borderRadius: 999,
              background: inStockOnly ? 'var(--status-success)' : 'var(--chip-bg)',
              color: inStockOnly ? 'var(--on-success)' : 'var(--text-primary)',
              borderColor: inStockOnly ? 'var(--status-success)' : 'var(--glass-border)',
            }}
          >
            In Stock Only
          </button>

          <button
            type="button"
            onClick={() => setWishlistOnly((v) => !v)}
            aria-pressed={wishlistOnly}
            className="vsr-btn"
            style={{
              minHeight: 38,
              padding: '6px 14px',
              borderRadius: 999,
              background: wishlistOnly ? 'var(--status-wishlist)' : 'var(--chip-bg)',
              color: wishlistOnly ? 'var(--on-accent)' : 'var(--text-primary)',
              borderColor: wishlistOnly ? 'var(--status-wishlist)' : 'var(--glass-border)',
            }}
          >
            <Heart size={14} fill={wishlistOnly ? 'currentColor' : 'none'} /> Wishlist ({wishlistIds.length})
          </button>
        </div>
      </div>

      {isBootstrapping ? (
        <ProductGridSkeleton count={4} />
      ) : filtered.length === 0 ? (
        <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 36 }}>
          <h3 style={{ margin: 0 }}>No dairy products match your current filters</h3>
          <p className="vsr-serif-italic" style={{ color: 'var(--text-muted)' }}>
            Reset your filters to view our fresh Kavali buffalo milk, paneer, ghee, and curd.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
              setInStockOnly(false);
              setWishlistOnly(false);
              setSortBy('featured');
            }}
            className="vsr-btn vsr-btn-primary"
            style={{ marginTop: 8 }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="vsr-grid-products">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Recently Viewed Products */}
      {recentlyViewedProducts.length > 0 && (
        <section className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>Recently Viewed</h2>
          <div className="vsr-grid-products">
            {recentlyViewedProducts.map((product) => (
              <ProductCard key={`recent-${product.id}`} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
