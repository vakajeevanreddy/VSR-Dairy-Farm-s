import React from 'react';

export const ProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="vsr-grid-products" aria-label="Loading fresh dairy catalog" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="vsr-glass-card vsr-glass-card-strong"
          style={{ display: 'grid', gap: 12, padding: 14 }}
        >
          <div className="vsr-skeleton" style={{ width: '100%', aspectRatio: '4 / 3' }} />
          <div className="vsr-skeleton" style={{ height: 22, width: '68%' }} />
          <div className="vsr-skeleton" style={{ height: 34, width: '100%' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="vsr-skeleton" style={{ height: 40 }} />
            <div className="vsr-skeleton" style={{ height: 40 }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="vsr-skeleton" style={{ height: 28, width: 72 }} />
            <div className="vsr-skeleton" style={{ height: 42, width: 110 }} />
          </div>
        </div>
      ))}
    </div>
  );
};
