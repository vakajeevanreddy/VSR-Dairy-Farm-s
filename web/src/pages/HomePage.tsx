import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  FlaskConical,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  ShieldCheck,
  Tractor,
  Truck,
} from 'lucide-react';
import {
  KAVALI_ZONES,
  VSR_ASSETS,
  VSR_CONSTANTS,
  findZoneByPinOrArea,
} from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import {
  KAVALI_MAPS_EMBED_URL,
  openMapsToKavaliHub,
  openWhatsAppSupport,
} from '../utils/externalLinks';

export const HomePage: React.FC = () => {
  const { products } = useStore();
  const [pinInput, setPinInput] = useState('524201');
  const matchedZone = findZoneByPinOrArea(pinInput);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const journeySteps = [
    {
      step: '01',
      title: 'Pasture Milking',
      desc: 'Morning & evening buffalo milking from healthy grass-fed cattle.',
      icon: Tractor,
    },
    {
      step: '02',
      title: 'Purity Lab Check',
      desc: 'Zero-adulteration lactometer & richness testing before chilling.',
      icon: FlaskConical,
    },
    {
      step: '03',
      title: 'Hygienic Seal',
      desc: 'Tamper-evident VSR Milk Products packs & jars chilled to 4°C.',
      icon: PackageCheck,
    },
    {
      step: '04',
      title: 'Kavali Doorstep',
      desc: 'Direct morning & evening delivery from Sai Baba Temple hub.',
      icon: Truck,
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {/* Announcement Strip */}
      <div
        className="vsr-glass-card"
        style={{
          padding: '10px 16px',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <span className="vsr-serif-italic" style={{ color: 'var(--accent-primary)', fontSize: '0.94rem' }}>
          Fresh Buffalo Dairy • Delivered Around {VSR_CONSTANTS.LANDMARK} • {VSR_CONSTANTS.HERITAGE}
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            onClick={() => scrollToSection('home-products')}
            className="vsr-btn vsr-btn-secondary"
            style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
          >
            Products
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('home-journey')}
            className="vsr-btn vsr-btn-secondary"
            style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
          >
            Farm Journey
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('home-delivery')}
            className="vsr-btn vsr-btn-secondary"
            style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
          >
            Kavali Delivery
          </button>
        </div>
      </div>

      {/* Hero Banner */}
      <section
        className="vsr-glass-card vsr-glass-card-strong"
        style={{ padding: 0, overflow: 'hidden', position: 'relative' }}
      >
        <div className="vsr-grid-2" style={{ gap: 0, alignItems: 'stretch' }}>
          <div style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="vsr-pill" style={{ color: 'var(--accent-primary)' }}>
                <ShieldCheck size={14} /> Heritage Dairy {VSR_CONSTANTS.HERITAGE}
              </span>
              <span className="vsr-pill">
                <MapPin size={14} /> {VSR_CONSTANTS.LANDMARK}
              </span>
            </div>

            <h1 style={{ margin: 0, fontSize: 'clamp(1.75rem, 3.6vw, 2.7rem)', fontWeight: 800, lineHeight: 1.12 }}>
              Pure Buffalo Milk, Paneer, Ghee &amp; Curd in{' '}
              <span style={{ color: 'var(--accent-primary)' }}>Kavali</span>
            </h1>

            <p className="vsr-serif-italic" style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-muted)' }}>
              “{VSR_CONSTANTS.TAGLINE}” — crafted daily under the supervision of{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{VSR_CONSTANTS.OWNER_NAME}</strong>.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
              <Link to="/shop" className="vsr-btn vsr-btn-primary">
                Shop Fresh Dairy <ArrowRight size={17} />
              </Link>
              <Link to="/track" className="vsr-btn vsr-btn-secondary">
                Track Order / Rider Mode
              </Link>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: '0.86rem' }}>
              <span>
                <Droplets size={15} style={{ verticalAlign: 'middle', color: 'var(--accent-secondary)' }} />{' '}
                <strong>Zero Preservatives</strong>
              </span>
              <span>
                <CheckCircle2 size={15} style={{ verticalAlign: 'middle', color: 'var(--status-success)' }} />{' '}
                <strong>500 ml / 1 L &amp; 500 g / 1 kg Packs</strong>
              </span>
            </div>
          </div>

          <div style={{ position: 'relative', minHeight: 280 }}>
            <img
              src={VSR_ASSETS.hero}
              alt="VSR Dairy Farms buffalo pasture in Kavali"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: 14,
                right: 14,
                padding: '10px 14px',
                borderRadius: 16,
                background: 'rgba(8, 16, 30, 0.85)',
                color: '#ffffff',
                border: '1px solid rgba(45, 212, 191, 0.5)',
                fontSize: '0.82rem',
                fontWeight: 700,
              }}
            >
              Morning 6:00 AM • Evening 5:00 PM Batches
            </div>
          </div>
        </div>
      </section>

      {/* Featured Dairy Products */}
      <section id="home-products" style={{ display: 'grid', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800 }}>Fresh Farm Catalog</h2>
            <p className="vsr-serif-italic" style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
              Tap 500 ml / 1 Litre or 500 g / 1 kg — prices adjust automatically
            </p>
          </div>
          <Link to="/shop" className="vsr-btn vsr-btn-secondary">
            View Full Store <ArrowRight size={16} />
          </Link>
        </div>

        <div className="vsr-grid-products">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4-Step Farm Journey */}
      <section id="home-journey" className="vsr-glass-card vsr-glass-card-strong">
        <h2 style={{ margin: '0 0 6px', fontSize: '1.5rem', fontWeight: 800 }}>
          From Our Farm to Your Home
        </h2>
        <p className="vsr-serif-italic" style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
          Every drop chilled within minutes at {VSR_CONSTANTS.LANDMARK}
        </p>
        <div className="vsr-grid-4">
          {journeySteps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                style={{
                  padding: 16,
                  borderRadius: 18,
                  background: 'var(--chip-bg)',
                  border: '1px solid var(--glass-border)',
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Icon size={22} color="var(--accent-primary)" />
                  <span style={{ fontWeight: 800, color: 'var(--accent-secondary)', fontSize: '0.85rem' }}>
                    STEP {s.step}
                  </span>
                </div>
                <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>{s.title}</div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {s.desc}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Heritage Story + Delivery PIN Checker & Google Maps */}
      <section id="home-delivery" className="vsr-grid-2">
        {/* Kavali PIN Delivery Checker */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>
            Kavali &amp; Nearby Delivery Checker
          </h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            We deliver across Kavali, Allur, Bogole, and Dagadarthi PIN codes:{' '}
            <strong>524201, 524202, 524203, 524142, 524301, 524302, 524401</strong>.
          </p>

          <div>
            <label className="vsr-label" htmlFor="home-pin-input">
              Check Your 6-Digit PIN Code
            </label>
            <input
              id="home-pin-input"
              type="text"
              maxLength={6}
              className="vsr-input"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 524201"
            />
          </div>

          {matchedZone ? (
            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--chip-bg)',
                border: '1px solid var(--status-success)',
              }}
            >
              <div style={{ fontWeight: 800, color: 'var(--status-success)' }}>
                Delivery Available • {matchedZone.areaName} ({matchedZone.pinCode})
              </div>
              <div style={{ fontSize: '0.86rem', marginTop: 4 }}>{matchedZone.deliveryWindow}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
                {matchedZone.baseFeeInr === 0
                  ? 'FREE Delivery near Sai Baba Temple Hub'
                  : `₹${matchedZone.baseFeeInr} delivery (FREE above ₹${matchedZone.freeAboveInr})`}
                {' • '}
                {matchedZone.distanceKm} km (~{matchedZone.etaMinutes} min ETA)
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--chip-bg)',
                border: '1px solid var(--status-error)',
                color: 'var(--status-error)',
                fontWeight: 700,
                fontSize: '0.88rem',
              }}
            >
              Enter a Kavali / Allur / Bogole / Dagadarthi PIN (e.g. 524201) or message CH. Harish on
              WhatsApp for bulk orders.
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {KAVALI_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setPinInput(z.pinCode)}
                className="vsr-btn vsr-btn-secondary"
                style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem' }}
              >
                {z.pinCode} • {z.areaName.split('&')[0].trim()}
              </button>
            ))}
          </div>
        </div>

        {/* Owner CH. Harish & Google Maps Location Card */}
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>
                Visit Our Kavali Farm Hub
              </h2>
              <div className="vsr-serif-italic" style={{ color: 'var(--accent-primary)', fontSize: '0.9rem' }}>
                Owner: {VSR_CONSTANTS.OWNER_NAME} • {VSR_CONSTANTS.PHONE_DISPLAY}
              </div>
            </div>
            <img
              src={VSR_ASSETS.logo}
              alt={VSR_CONSTANTS.BRAND_NAME}
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: '#fff',
                border: '1.5px solid var(--vsr-saffron)',
              }}
            />
          </div>

          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            <MapPin size={15} style={{ verticalAlign: 'middle', color: 'var(--accent-primary)' }} />{' '}
            <strong>{VSR_CONSTANTS.ADDRESS}</strong>
          </div>

          <div
            style={{
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid var(--glass-border)',
              height: 195,
              background: 'var(--chip-bg)',
            }}
          >
            <iframe
              title="VSR Dairy Farms Sai Baba Temple Kavali Location"
              src={KAVALI_MAPS_EMBED_URL}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            <button type="button" onClick={openMapsToKavaliHub} className="vsr-btn vsr-btn-secondary">
              <Navigation size={15} /> Open Google Maps
            </button>
            <a href={`tel:+${VSR_CONSTANTS.PHONE_RAW}`} className="vsr-btn vsr-btn-secondary">
              <Phone size={15} /> Call {VSR_CONSTANTS.OWNER_NAME}
            </a>
            <button
              type="button"
              onClick={() =>
                openWhatsAppSupport(
                  `Hello ${VSR_CONSTANTS.OWNER_NAME}, I would like to place a fresh dairy order from ${VSR_CONSTANTS.BRAND_NAME}.`,
                )
              }
              className="vsr-btn vsr-btn-whatsapp"
            >
              WhatsApp Us
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
