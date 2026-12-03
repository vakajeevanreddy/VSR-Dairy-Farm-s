import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

const CATEGORIES = ['All', 'Milk', 'Paneer', 'Ghee', 'Curd'] as const;

export const ShopPage: React.FC = () => {
  const { products } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = products.filter((p) => {
    const matchCategory = selectedCategory === 'All' || p.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.shortDescription.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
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
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className="vsr-btn"
                  style={{
                    minHeight: 40,
                    padding: '6px 14px',
                    borderRadius: 999,
                    background: active ? 'var(--vsr-saffron)' : 'var(--chip-bg)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    borderColor: active ? 'var(--vsr-saffron)' : 'var(--glass-border)',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="vsr-glass-card" style={{ textAlign: 'center', padding: 36 }}>
          <h3 style={{ margin: 0 }}>No dairy products matched “{searchQuery}”</h3>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="vsr-btn vsr-btn-primary"
            style={{ marginTop: 14 }}
          >
            Show All Products
          </button>
        </div>
      ) : (
        <div className="vsr-grid-products">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
