import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Droplets,
  FlaskConical,
  History,
  MapPin,
  Navigation,
  PackageCheck,
  Pause,
  Phone,
  Play,
  Quote,
  ShieldCheck,
  Snowflake,
  Tractor,
  Truck,
} from 'lucide-react';
import {
  KAVALI_TESTIMONIALS,
  KAVALI_ZONES,
  VSR_ASSETS,
  VSR_CONSTANTS,
  VSR_FARM_GALLERY,
  findNearestKavaliZone,
  findZoneByPinOrArea,
} from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/SkeletonLoaders';
import {
  KAVALI_MAPS_EMBED_URL,
  openMapsToKavaliHub,
  openWhatsAppSupport,
} from '../utils/externalLinks';

interface AnimatedCharTextProps {
  text: string;
  baseDelayMs?: number;
  stepMs?: number;
  style?: React.CSSProperties;
}

const AnimatedCharText: React.FC<AnimatedCharTextProps> = ({
  text,
  baseDelayMs = 0,
  stepMs = 18,
  style,
}) => {
  const segments = React.useMemo(() => {
    let offset = 0;
    return text.split(/(\s+)/).map((token) => {
      const isSpace = /^\s+$/.test(token);
      const start = offset;
      const chars = isSpace ? [] : Array.from(token);
      offset += isSpace ? token.length : chars.length;
      return { token, isSpace, start, chars };
    });
  }, [text]);

  return (
    <span aria-label={text} style={style}>
      {segments.map((seg, segIdx) => {
        if (seg.isSpace) {
          return <React.Fragment key={`sp-${segIdx}`}>{seg.token}</React.Fragment>;
        }
        return (
          <span
            key={`wd-${segIdx}`}
            aria-hidden="true"
            style={{ display: 'inline-block', whiteSpace: 'nowrap' }}
          >
            {seg.chars.map((ch, charIdx) => (
              <span
                key={`ch-${segIdx}-${charIdx}`}
                className="vsr-char-ltr"
                style={{ animationDelay: `${baseDelayMs + (seg.start + charIdx) * stepMs}ms` }}
              >
                {ch}
              </span>
            ))}
          </span>
        );
      })}
    </span>
  );
};

export const HomePage: React.FC = () => {
  const { products, isBootstrapping, setCheckoutPinCode, setCheckoutLocality } = useStore();
  const [pinInput, setPinInput] = useState('524201');
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  // Hero HD farm buffalo carousel (permanently mounted horizontal track sliding left-to-right every 5s)
  const totalSlides = VSR_FARM_GALLERY.length;
  // Reversed slots with trailing clone head: [s0, s4, s3, s2, s1, s0] so moving trackPos 5->4->3->2->1->0 glides left-to-right
  const trackSlides = React.useMemo(
    () => [VSR_FARM_GALLERY[0], ...[...VSR_FARM_GALLERY].reverse()],
    [],
  );
  const trackCount = trackSlides.length; // 6 slots
  const [trackPos, setTrackPos] = useState(totalSlides); // 5 -> shows VSR_FARM_GALLERY[0]
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [slideTick, setSlideTick] = useState(0);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const trackPosRef = useRef(totalSlides);
  const wrapTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearPendingFrames = useCallback(() => {
    if (wrapTimerRef.current !== null) {
      window.clearTimeout(wrapTimerRef.current);
      wrapTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const snapTrackTo = useCallback(
    (nextPos: number, afterSnap?: () => void) => {
      clearPendingFrames();
      setTransitionEnabled(false);
      trackPosRef.current = nextPos;
      setTrackPos(nextPos);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = window.requestAnimationFrame(() => {
          setTransitionEnabled(true);
          if (afterSnap) afterSnap();
        });
      });
    },
    [clearPendingFrames],
  );

  const goNext = useCallback(() => {
    clearPendingFrames();
    const current = trackPosRef.current;
    if (current <= 0) {
      // Safety if triggered mid-clone wrap: snap silently to 5 then slide 5 -> 4
      snapTrackTo(totalSlides, () => {
        const next = totalSlides - 1;
        trackPosRef.current = next;
        setTrackPos(next);
        setSlideTick((t) => t + 1);
      });
      return;
    }
    const next = current - 1;
    setTransitionEnabled(true);
    trackPosRef.current = next;
    setTrackPos(next);
    setSlideTick((t) => t + 1);

    if (next === 0) {
      wrapTimerRef.current = window.setTimeout(() => {
        if (trackPosRef.current === 0) {
          snapTrackTo(totalSlides);
        }
      }, 820);
    }
  }, [clearPendingFrames, snapTrackTo, totalSlides]);

  const goPrev = useCallback(() => {
    clearPendingFrames();
    const current = trackPosRef.current;
    if (current >= totalSlides) {
      snapTrackTo(0, () => {
        trackPosRef.current = 1;
        setTrackPos(1);
        setSlideTick((t) => t + 1);
      });
      return;
    }
    const next = current + 1;
    setTransitionEnabled(true);
    trackPosRef.current = next;
    setTrackPos(next);
    setSlideTick((t) => t + 1);
  }, [clearPendingFrames, snapTrackTo, totalSlides]);

  const goToLogicalSlide = useCallback(
    (targetIdx: number) => {
      clearPendingFrames();
      const normalized = ((targetIdx % totalSlides) + totalSlides) % totalSlides;
      const currentLogical = trackPosRef.current === 0 ? 0 : totalSlides - trackPosRef.current;
      if (normalized === currentLogical) return;

      const targetPos = normalized === 0 ? totalSlides : totalSlides - normalized;
      if (trackPosRef.current === 0 && targetPos !== totalSlides) {
        snapTrackTo(totalSlides, () => {
          trackPosRef.current = targetPos;
          setTrackPos(targetPos);
          setSlideTick((t) => t + 1);
        });
        return;
      }
      setTransitionEnabled(true);
      trackPosRef.current = targetPos;
      setTrackPos(targetPos);
      setSlideTick((t) => t + 1);
    },
    [clearPendingFrames, snapTrackTo, totalSlides],
  );

  useEffect(() => () => clearPendingFrames(), [clearPendingFrames]);

  useEffect(() => {
    if (isCarouselHovered || isCarouselPaused) return undefined;
    const timer = window.setInterval(() => {
      goNext();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [goNext, isCarouselHovered, isCarouselPaused]);

  const slideIndex = trackPos === 0 ? 0 : totalSlides - trackPos;
  const currentSlide = VSR_FARM_GALLERY[slideIndex] || VSR_FARM_GALLERY[0];

  const matchedZone = findZoneByPinOrArea(pinInput);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationMsg('Browser location is unavailable on this device. Enter your 6-digit PIN code below.');
      return;
    }
    setLocating(true);
    setLocationMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { zone, distanceFromHubKm } = findNearestKavaliZone(
          pos.coords.latitude,
          pos.coords.longitude,
        );
        if (zone) {
          setPinInput(zone.pinCode);
          setCheckoutPinCode(zone.pinCode);
          setCheckoutLocality(zone.areaName);
          setLocationMsg(
            `GPS matched (${distanceFromHubKm} km from Sai Baba Temple Hub): ${zone.areaName} (${zone.pinCode}).`,
          );
        } else {
          setLocationMsg(
            `Your current GPS location is ${distanceFromHubKm} km from Kavali hub (we deliver across Kavali all areas within 10 km). Message CH. Harish on WhatsApp for bulk inquiries.`,
          );
        }
      },
      () => {
        setLocating(false);
        setLocationMsg('Location permission denied. Enter your Kavali PIN code (524201, 524202, 524203, 524142) manually.');
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const journeySteps = [
    {
      step: '01',
      title: 'Twice-Daily Milking',
      desc: 'Morning (6:30 AM) & evening (6:00 PM) buffalo batches at our Kavali family farm.',
      icon: Tractor,
    },
    {
      step: '02',
      title: 'Lactometer Richness Check',
      desc: 'Every batch checked for natural solids and cream richness before chilling.',
      icon: FlaskConical,
    },
    {
      step: '03',
      title: 'Rapid 4°C Chilling & Seal',
      desc: 'Hygienic stainless chilling and tamper-evident VSR Milk Products packs & jars.',
      icon: PackageCheck,
    },
    {
      step: '04',
      title: 'Kavali Doorstep Dispatch',
      desc: 'Punctual morning & evening route delivery from Sai Baba Temple hub.',
      icon: Truck,
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      {/* Announcement & Section Jump Strip */}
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
            onClick={() => scrollToSection('home-story')}
            className="vsr-btn vsr-btn-secondary"
            style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
          >
            VSR Story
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

      {/* Full-Card Sliding Farm Photo Hero Banner with L-to-R Character Animation */}
      <section
        className="vsr-glass-card vsr-fade-up vsr-hero-fullcard"
        style={{
          padding: 0,
          overflow: 'hidden',
          position: 'relative',
          background: 'transparent',
          borderColor: 'var(--glass-border-gold)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
        onMouseEnter={() => setIsCarouselHovered(true)}
        onMouseLeave={() => setIsCarouselHovered(false)}
        aria-roledescription="carousel"
        aria-label="VSR Dairy Farms natural buffalo & farm photo gallery"
      >
        {/* Full-Card Sliding HD Photo Track */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            zIndex: 0,
          }}
        >
          <div
            onTransitionEnd={() => {
              if (trackPosRef.current === 0) {
                snapTrackTo(totalSlides);
              }
            }}
            style={{
              display: 'flex',
              width: `${trackCount * 100}%`,
              height: '100%',
              transform: `translate3d(-${(trackPos * 100) / trackCount}%, 0, 0)`,
              transition: transitionEnabled
                ? 'transform 0.78s cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
              willChange: 'transform',
            }}
          >
            {trackSlides.map((slide, slotIdx) => (
              <div
                key={`${slide.id}-slot-${slotIdx}`}
                style={{
                  width: `${100 / trackCount}%`,
                  height: '100%',
                  flexShrink: 0,
                }}
              >
                <img
                  src={slide.src}
                  alt={slotIdx === 0 ? '' : slide.alt}
                  fetchPriority={slotIdx === totalSlides ? 'high' : 'auto'}
                  decoding="sync"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
              </div>
            ))}
          </div>

          {/* Transparent Photo Scrim for Effortless Text Legibility Across Entire Card */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(98deg, rgba(11,32,43,0.82) 0%, rgba(11,32,43,0.56) 46%, rgba(11,32,43,0.16) 100%), linear-gradient(180deg, rgba(11,32,43,0.28) 0%, rgba(11,32,43,0.10) 48%, rgba(11,32,43,0.78) 100%)',
              pointerEvents: 'none',
            }}
          />
        </div>

        {/* Top Bar: Slide Dots + Counter & Play/Pause Controls */}
        <div
          style={{
            position: 'relative',
            zIndex: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '16px 22px 0',
            flexWrap: 'wrap',
          }}
        >
          <div
            role="tablist"
            aria-label="Farm gallery slides"
            style={{
              display: 'inline-flex',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 999,
              background: 'rgba(11, 32, 43, 0.45)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(248, 247, 240, 0.24)',
            }}
          >
            {VSR_FARM_GALLERY.map((slide, idx) => {
              const isActive = idx === slideIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show ${slide.title}`}
                  onClick={() => goToLogicalSlide(idx)}
                  style={{
                    width: isActive ? 22 : 8,
                    height: 8,
                    padding: 0,
                    border: 0,
                    borderRadius: 999,
                    background: isActive ? 'var(--vsr-pistachio)' : 'rgba(248, 247, 240, 0.55)',
                    cursor: 'pointer',
                    transition: 'width 0.25s ease, background-color 0.25s ease',
                  }}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                padding: '5px 11px',
                borderRadius: 999,
                background: 'rgba(11, 32, 43, 0.48)',
                backdropFilter: 'blur(8px)',
                color: '#f8f7f0',
                fontSize: '0.75rem',
                fontWeight: 700,
                border: '1px solid rgba(248, 247, 240, 0.26)',
              }}
            >
              {slideIndex + 1} / {VSR_FARM_GALLERY.length}
            </span>
            <button
              type="button"
              onClick={() => setIsCarouselPaused((p) => !p)}
              aria-label={isCarouselPaused ? 'Resume automatic photo slide' : 'Pause automatic photo slide'}
              title={isCarouselPaused ? 'Resume auto-slide (5s)' : 'Pause auto-slide'}
              style={{
                minWidth: 38,
                minHeight: 38,
                borderRadius: '50%',
                border: '1px solid rgba(248, 247, 240, 0.28)',
                background: 'rgba(11, 32, 43, 0.48)',
                backdropFilter: 'blur(8px)',
                color: '#f8f7f0',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {isCarouselPaused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          </div>
        </div>

        {/* Center/Bottom Overlay: Hero Text Animated Left-to-Right Character-by-Character Directly Over Photo */}
        <div
          style={{
            position: 'relative',
            zIndex: 3,
            padding: '24px 24px 26px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div
            style={{
              flex: '1 1 540px',
              maxWidth: 660,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              background: 'transparent',
            }}
          >
            {/* Transparent Heritage & Location Labels (No Solid Background) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  color: '#d8f09b',
                  textShadow: '0 2px 10px rgba(11, 32, 43, 0.9)',
                }}
              >
                <ShieldCheck size={15} />
                <AnimatedCharText text={`VSR Dairy ${VSR_CONSTANTS.HERITAGE}`} baseDelayMs={20} stepMs={14} />
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  color: '#d5b77c',
                  textShadow: '0 2px 10px rgba(11, 32, 43, 0.9)',
                }}
              >
                <MapPin size={15} />
                <AnimatedCharText text={VSR_CONSTANTS.LANDMARK} baseDelayMs={180} stepMs={14} />
              </span>
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(1.85rem, 3.8vw, 2.8rem)',
                fontWeight: 800,
                lineHeight: 1.12,
                color: '#f8f7f0',
                textShadow: '0 2px 16px rgba(11, 32, 43, 0.92)',
              }}
            >
              <AnimatedCharText
                text="Pure Buffalo Milk, Paneer, Ghee & Curd in "
                baseDelayMs={90}
                stepMs={16}
              />
              <AnimatedCharText
                text="Kavali"
                baseDelayMs={780}
                stepMs={22}
                style={{ color: '#d8f09b', textDecoration: 'underline', textDecorationColor: 'rgba(213, 183, 124, 0.8)', textUnderlineOffset: '5px' }}
              />
            </h1>

            <p
              className="vsr-serif-italic"
              style={{
                margin: 0,
                fontSize: '1.08rem',
                color: '#e5f2f5',
                textShadow: '0 2px 12px rgba(11, 32, 43, 0.92)',
              }}
            >
              <AnimatedCharText
                text={`“${VSR_CONSTANTS.TAGLINE}” — crafted daily under the supervision of `}
                baseDelayMs={280}
                stepMs={10}
              />
              <strong style={{ color: '#d5b77c' }}>
                <AnimatedCharText text={`${VSR_CONSTANTS.OWNER_NAME}.`} baseDelayMs={860} stepMs={16} />
              </strong>
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
              <Link
                to="/shop"
                className="vsr-btn vsr-btn-primary"
                style={{
                  background: '#d8f09b',
                  color: '#0b202b',
                  borderColor: 'rgba(248, 247, 240, 0.35)',
                }}
              >
                Shop Fresh Dairy <ArrowRight size={17} />
              </Link>
              <Link
                to="/subscriptions"
                className="vsr-btn"
                style={{
                  background: 'rgba(11, 32, 43, 0.32)',
                  backdropFilter: 'blur(8px)',
                  color: '#f8f7f0',
                  borderColor: 'rgba(248, 247, 240, 0.42)',
                }}
              >
                <CalendarCheck size={16} /> Daily Milk Plans
              </Link>
              <Link
                to="/track"
                className="vsr-btn"
                style={{
                  background: 'rgba(11, 32, 43, 0.32)',
                  backdropFilter: 'blur(8px)',
                  color: '#f8f7f0',
                  borderColor: 'rgba(248, 247, 240, 0.42)',
                }}
              >
                Track Order / Rider Mode
              </Link>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 16,
                marginTop: 2,
                fontSize: '0.86rem',
                color: '#f8f7f0',
                textShadow: '0 2px 10px rgba(11, 32, 43, 0.92)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Droplets size={15} color="#a9d3dc" />
                <strong>
                  <AnimatedCharText text="No Added Water or Preservatives" baseDelayMs={420} stepMs={11} />
                </strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Snowflake size={15} color="#d8f09b" />
                <strong>
                  <AnimatedCharText text="Chilled Rapidly to 4°C" baseDelayMs={640} stepMs={12} />
                </strong>
              </span>
            </div>
          </div>

          {/* Slide Caption & Prev/Next Arrows on Bottom Right */}
          <div
            style={{
              flex: '0 1 320px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'flex-end',
              gap: 10,
              marginLeft: 'auto',
            }}
          >
            <div
              key={`slide-caption-${slideTick}`}
              style={{
                padding: '10px 14px',
                borderRadius: 14,
                background: 'rgba(11, 32, 43, 0.56)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(213, 183, 124, 0.48)',
                textAlign: 'left',
              }}
            >
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#d5b77c' }}>
                <AnimatedCharText text={currentSlide.title} baseDelayMs={40} stepMs={16} />
              </div>
              <div style={{ fontSize: '0.76rem', color: '#e5f2f5', marginTop: 2 }}>
                <AnimatedCharText text={currentSlide.caption} baseDelayMs={180} stepMs={10} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous dairy farm photo"
                style={{
                  minWidth: 42,
                  minHeight: 42,
                  borderRadius: '50%',
                  border: '1px solid rgba(248, 247, 240, 0.34)',
                  background: 'rgba(11, 32, 43, 0.52)',
                  backdropFilter: 'blur(8px)',
                  color: '#f8f7f0',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next dairy farm photo"
                style={{
                  minWidth: 42,
                  minHeight: 42,
                  borderRadius: '50%',
                  border: '1px solid rgba(248, 247, 240, 0.34)',
                  background: 'rgba(11, 32, 43, 0.52)',
                  backdropFilter: 'blur(8px)',
                  color: '#f8f7f0',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* 5-second Auto-Slide Progress Bar */}
        {!isCarouselHovered && !isCarouselPaused && (
          <div
            key={`timer-${slideTick}`}
            className="vsr-carousel-timer-fill"
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 3,
              background: 'linear-gradient(90deg, var(--vsr-pistachio), var(--vsr-champagne))',
              zIndex: 5,
            }}
          />
        )}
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
              Choose 500 ml / 1 Litre or 500 g / 1 kg — Quick Add opens your basket drawer
            </p>
          </div>
          <Link to="/shop" className="vsr-btn vsr-btn-secondary">
            View Full Store <ArrowRight size={16} />
          </Link>
        </div>

        {isBootstrapping ? (
          <ProductGridSkeleton count={4} />
        ) : (
          <div className="vsr-grid-products">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* VSR Story Since 1980 + Grounded Quality Standards */}
      <section id="home-story" className="vsr-glass-card vsr-glass-card-strong">
        <div className="vsr-grid-2" style={{ gap: 22, alignItems: 'center' }}>
          <div style={{ display: 'grid', gap: 12 }}>
            <span className="vsr-pill" style={{ width: 'fit-content', color: 'var(--accent-primary)' }}>
              <History size={14} /> Serving Kavali Families ({VSR_CONSTANTS.HERITAGE})
            </span>
            <h2 style={{ margin: 0, fontSize: '1.58rem', fontWeight: 800 }}>
              VSR Story — Since 1980
            </h2>
            <p style={{ margin: 0, lineHeight: 1.65, color: 'var(--text-muted)' }}>
              Founded in 1980 and carried forward personally by{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{VSR_CONSTANTS.OWNER_NAME}</strong>, VSR
              Dairy Farms began as a neighborhood buffalo dairy serving households around Sai Baba
              Temple in Kavali. Our promise has stayed simple for over forty years: deliver honest,
              full-cream milk, hand-pressed malai paneer, thick set curd, and traditional slow-simmered
              ghee without middlemen or storage delays.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Link to="/subscriptions" className="vsr-btn vsr-btn-primary">
                <CalendarCheck size={16} /> Start Daily Milk Subscription
              </Link>
              <Link to="/support" className="vsr-btn vsr-btn-secondary">
                Meet Owner {VSR_CONSTANTS.OWNER_NAME}
              </Link>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {[
              {
                title: 'Zero Adulteration & Zero Preservatives',
                desc: 'We never dilute whole buffalo milk with water, skim powder, or synthetic preservatives.',
              },
              {
                title: 'Fresh Twice-Daily Batches at 4°C',
                desc: 'Milked morning and evening, strained hygienically through stainless mesh, and chilled immediately.',
              },
              {
                title: 'Same-Day Direct Kavali Dispatch',
                desc: 'Packaged cleanly at our Sai Baba Temple Hub so your milk reaches your kitchen hours after milking.',
              },
            ].map((q) => (
              <div
                key={q.title}
                style={{
                  padding: 14,
                  borderRadius: 16,
                  background: 'var(--chip-bg)',
                  border: '1px solid var(--glass-border)',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                }}
              >
                <CheckCircle2 size={18} color="var(--status-success)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{q.title}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>{q.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Step Visual Production Journey */}
      <section id="home-journey" className="vsr-glass-card vsr-glass-card-strong">
        <h2 style={{ margin: '0 0 6px', fontSize: '1.5rem', fontWeight: 800 }}>
          Farm-to-Customer Production Journey
        </h2>
        <p className="vsr-serif-italic" style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
          Transparent farm handling from pasture milking to {VSR_CONSTANTS.LANDMARK}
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

      {/* Customer Testimonials */}
      <section className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>
            Trusted by Kavali Families
          </h2>
          <p className="vsr-serif-italic" style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
            Real morning households served across Kavali town and nearby corridors
          </p>
        </div>
        <div className="vsr-grid-3">
          {KAVALI_TESTIMONIALS.map((t) => (
            <blockquote
              key={t.id}
              style={{
                margin: 0,
                padding: 16,
                borderRadius: 18,
                background: 'var(--chip-bg)',
                border: '1px solid var(--glass-border)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Quote size={18} color="var(--accent-primary)" />
                <span style={{ fontSize: '0.76rem', color: 'var(--accent-secondary)', fontWeight: 700 }}>
                  {t.sinceYear}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>“{t.quote}”</p>
              <footer style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>{t.name}</strong> • {t.area}
                <div style={{ color: 'var(--accent-primary)', fontWeight: 700, marginTop: 2 }}>
                  {t.favoriteProduct}
                </div>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* Location-Based Delivery Availability Checker + Google Maps */}
      <section id="home-delivery" className="vsr-grid-2">
        <div className="vsr-glass-card vsr-glass-card-strong" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>
              Location &amp; PIN Delivery Checker
            </h2>
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="vsr-btn vsr-btn-secondary"
              style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
            >
              <Compass size={15} /> {locating ? 'Checking GPS...' : 'Use My Location'}
            </button>
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            We deliver across <strong>Kavali — all town &amp; local areas</strong> only:{' '}
            <strong>524201, 524202, 524203, 524142</strong>.
          </p>

          {locationMsg && (
            <div
              role="status"
              style={{
                padding: 10,
                borderRadius: 12,
                background: 'var(--chip-bg)',
                border: '1px solid var(--accent-secondary)',
                fontSize: '0.84rem',
              }}
            >
              {locationMsg}
            </div>
          )}

          <div>
            <label className="vsr-label" htmlFor="home-pin-input">
              Check Your 6-Digit PIN Code
            </label>
            <input
              id="home-pin-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              className="vsr-input"
              value={pinInput}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 6);
                setPinInput(v);
                const z = findZoneByPinOrArea(v);
                if (z) {
                  setCheckoutPinCode(z.pinCode);
                  setCheckoutLocality(z.areaName);
                }
              }}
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
              Enter a valid Kavali PIN (524201, 524202, 524203, 524142) or message CH. Harish on
              WhatsApp for bulk orders.
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {KAVALI_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => {
                  setPinInput(z.pinCode);
                  setCheckoutPinCode(z.pinCode);
                  setCheckoutLocality(z.areaName);
                }}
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
                background: 'var(--vsr-parchment)',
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
