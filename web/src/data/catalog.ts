import imgCurd from '../assets/img_curd.jpg';
import imgFarmBuffaloHerd from '../assets/img_farm_buffalo_herd.jpg';
import imgFarmBuffaloPasture from '../assets/img_farm_buffalo_pasture.jpg';
import imgFarmBuffaloShade from '../assets/img_farm_buffalo_shade.jpg';
import imgFarmHero from '../assets/img_farm_hero.jpg';
import imgFarmMorningMilking from '../assets/img_farm_morning_milking.jpg';
import imgGhee from '../assets/img_ghee.jpg';
import imgMilk from '../assets/img_milk.jpg';
import imgPaneer from '../assets/img_paneer.jpg';
import imgVsrLogo from '../assets/img_vsr_logo.png';
import {
  CartItem,
  CustomerTestimonial,
  DairyProduct,
  KavaliDeliveryZone,
  OrderStatus,
  PriceBreakdown,
  ProductReview,
  VariantType,
} from '../types/dairy';

export const VSR_ASSETS = {
  logo: imgVsrLogo,
  hero: imgFarmBuffaloPasture,
  milk: imgMilk,
  paneer: imgPaneer,
  ghee: imgGhee,
  curd: imgCurd,
};

export interface FarmGallerySlide {
  id: string;
  src: string;
  title: string;
  caption: string;
  alt: string;
}

export const VSR_FARM_GALLERY: FarmGallerySlide[] = [
  {
    id: 'buffalo-pasture',
    src: imgFarmBuffaloPasture,
    title: 'Sunrise Green Pastures',
    caption: 'Healthy Murrah buffaloes grazing freely in Kavali morning dew',
    alt: 'Murrah water buffaloes grazing peacefully on lush green Kavali pasture at sunrise',
  },
  {
    id: 'buffalo-herd',
    src: imgFarmBuffaloHerd,
    title: 'Purebred Murrah Herd',
    caption: 'Calm, well-cared-for dairy buffaloes raised on fresh green fodder',
    alt: 'Close portrait of healthy black Murrah dairy buffaloes standing in green grass at sunrise',
  },
  {
    id: 'buffalo-shade',
    src: imgFarmBuffaloShade,
    title: 'Clean Open-Air Farm Shed',
    caption: 'Hygienic feeding stalls & brushed stainless steel dairy cans',
    alt: 'Open-air rural Indian dairy farm shed with buffaloes eating green fodder beside stainless milk cans',
  },
  {
    id: 'morning-milking',
    src: imgFarmMorningMilking,
    title: 'Dawn Milking & 4°C Chilling',
    caption: 'Thick, pure buffalo milk strained cleanly into sealed cans twice daily',
    alt: 'Fresh pure buffalo milk pouring into stainless steel dairy can at dawn with buffaloes in background',
  },
  {
    id: 'heritage-pasture',
    src: imgFarmHero,
    title: 'Family Farm Since 1980',
    caption: 'Morning 6:00 AM & Evening 5:00 PM batches near Sai Baba Temple, Kavali',
    alt: 'VSR Dairy Farms green buffalo pasture in Kavali',
  },
];

export const VSR_CONSTANTS = {
  BRAND_NAME: 'VSR DAIRY FARMS',
  LOGO_TITLE: 'VSR MILK PRODUCTS',
  TAGLINE: 'From Our Farm to Your Home',
  HERITAGE: 'Since 1980',
  OWNER_NAME: 'CH. Harish',
  PHONE_DISPLAY: '+91 81437 13538',
  PHONE_RAW: '918143713538',
  PHONE_TEN_DIGITS: '8143713538',
  UPI_ID: '8143713538@ybl',
  ADDRESS: 'Near Sai Baba Temple, Kavali, Andhra Pradesh 524201',
  LANDMARK: 'Sai Baba Temple, Kavali',
  MAPS_LAT: 14.9132,
  MAPS_LNG: 79.993,
  DEFAULT_RIDER_NAME: 'Suresh (VSR Rider)',
  DEFAULT_RIDER_PHONE: '+91 81437 13538',
  THANK_YOU_MESSAGE: 'Thanks for shopping! Have a nice day!',
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; stepIndex: number; note: string; defaultProgress: number }
> = {
  PLACED: {
    label: 'Order Placed',
    stepIndex: 0,
    note: 'Received at VSR Dairy Farms, Sai Baba Temple, Kavali',
    defaultProgress: 0.14,
  },
  CONFIRMED: {
    label: 'Confirmed',
    stepIndex: 1,
    note: 'Verified by CH. Harish & scheduled for fresh batch',
    defaultProgress: 0.34,
  },
  PACKED: {
    label: 'Farm Packed',
    stepIndex: 2,
    note: 'Hygienically chilled & sealed with VSR tamper-safe pack',
    defaultProgress: 0.56,
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    stepIndex: 3,
    note: 'VSR Rider en route from Sai Baba Temple, Kavali hub',
    defaultProgress: 0.8,
  },
  DELIVERED: {
    label: 'Delivered',
    stepIndex: 4,
    note: 'Delivered fresh — Thanks for shopping! Have a nice day!',
    defaultProgress: 1.0,
  },
  CANCELLED: {
    label: 'Cancelled',
    stepIndex: -1,
    note: 'Order cancelled',
    defaultProgress: 0,
  },
};

export const KAVALI_ZONES: KavaliDeliveryZone[] = [
  {
    id: 'kavali-town-center',
    pinCode: '524201',
    areaName: 'Sai Baba Temple Road & Town Centre',
    deliveryWindow: 'Morning 6:00 AM - 8:30 AM • Evening 5:00 PM - 7:30 PM',
    baseFeeInr: 0,
    freeAboveInr: 0,
    minOrderInr: 50,
    distanceKm: 0.6,
    etaMinutes: 12,
    lat: 14.9132,
    lng: 79.993,
  },
  {
    id: 'kavali-trunk-road',
    pinCode: '524201',
    areaName: 'Trunk Road, Vengal Rao Nagar & RTC Stand',
    deliveryWindow: 'Morning 6:15 AM - 9:00 AM • Evening 5:15 PM - 7:45 PM',
    baseFeeInr: 20,
    freeAboveInr: 250,
    minOrderInr: 50,
    distanceKm: 1.8,
    etaMinutes: 18,
    lat: 14.9195,
    lng: 79.9885,
  },
  {
    id: 'kavali-station',
    pinCode: '524202',
    areaName: 'Railway Station Road & Musunuru',
    deliveryWindow: 'Morning 6:30 AM - 9:15 AM • Evening 5:30 PM - 8:00 PM',
    baseFeeInr: 25,
    freeAboveInr: 300,
    minOrderInr: 50,
    distanceKm: 2.6,
    etaMinutes: 24,
    lat: 14.9114,
    lng: 79.9781,
  },
  {
    id: 'kavali-maddurupadu',
    pinCode: '524142',
    areaName: 'Maddurupadu & Nearby Kavali East',
    deliveryWindow: 'Morning 6:45 AM - 9:30 AM',
    baseFeeInr: 30,
    freeAboveInr: 400,
    minOrderInr: 50,
    distanceKm: 4.5,
    etaMinutes: 32,
    lat: 14.928,
    lng: 80.012,
  },
  {
    id: 'kavali-thummalapenta',
    pinCode: '524203',
    areaName: 'Thummalapenta Road & Kavali Outskirts',
    deliveryWindow: 'Morning 7:00 AM - 9:45 AM',
    baseFeeInr: 30,
    freeAboveInr: 400,
    minOrderInr: 50,
    distanceKm: 5.4,
    etaMinutes: 36,
    lat: 14.91,
    lng: 80.036,
  },
  {
    id: 'allur-coastal',
    pinCode: '524301',
    areaName: 'Allur & Coastal Belt',
    deliveryWindow: 'Morning 7:15 AM - 10:00 AM',
    baseFeeInr: 35,
    freeAboveInr: 450,
    minOrderInr: 50,
    distanceKm: 17.5,
    etaMinutes: 48,
    lat: 14.688,
    lng: 80.052,
  },
  {
    id: 'bogole-nh16',
    pinCode: '524302',
    areaName: 'Bogole & NH16 Corridor',
    deliveryWindow: 'Morning 7:00 AM - 9:45 AM',
    baseFeeInr: 35,
    freeAboveInr: 450,
    minOrderInr: 50,
    distanceKm: 11.2,
    etaMinutes: 38,
    lat: 14.815,
    lng: 79.994,
  },
  {
    id: 'dagadarthi-villages',
    pinCode: '524401',
    areaName: 'Dagadarthi & Nearby Villages',
    deliveryWindow: 'Morning 7:30 AM - 10:15 AM',
    baseFeeInr: 40,
    freeAboveInr: 500,
    minOrderInr: 50,
    distanceKm: 14.0,
    etaMinutes: 42,
    lat: 14.774,
    lng: 79.927,
  },
];

export const INITIAL_PRODUCTS: DairyProduct[] = [
  {
    id: 'prod_milk',
    slug: 'fresh-buffalo-milk',
    name: 'Fresh Buffalo Milk',
    category: 'Milk',
    shortDescription:
      'Rich, creamy whole buffalo milk collected fresh every morning from our Kavali pasture.',
    fullDescription:
      'Thick, naturally creamy whole buffalo milk chilled immediately after morning and evening milking. Packed in tamper-evident VSR Milk Products bottles and pouches for daily family nutrition, tea, coffee, and home curd setting.',
    storageInfo: 'Keep refrigerated at 4°C or below. Boil gently before consumption.',
    shelfLife: '24–48 hours refrigerated',
    ingredients: '100% Whole Buffalo Milk (No added water or preservatives)',
    freshnessNote: 'Milked twice daily at 5:30 AM & 4:30 PM, rapidly chilled to 4°C',
    qualityHighlights: [
      'Drawn fresh twice a day at our Kavali family farm',
      'Lactometer richness check prior to hygienic chilling',
      'Zero added water, milk powder, or synthetic preservatives',
    ],
    nutrition: {
      servingSize: '100 ml',
      energyKcal: 105,
      proteinG: 4.2,
      fatG: 7.5,
      carbsG: 4.9,
      calciumMg: 195,
    },
    gallery: [
      {
        src: imgMilk,
        alt: 'VSR Dairy Farms Fresh Buffalo Milk bottle and creamy glass',
        caption: 'Fresh morning buffalo milk batch',
      },
      {
        src: imgFarmHero,
        alt: 'VSR Dairy Farms Kavali pasture',
        caption: 'From our Kavali farm since 1980',
      },
      {
        src: imgCurd,
        alt: 'Thick buffalo milk sets into creamy home curd',
        caption: 'Thick cream ideal for tea & home curd',
      },
    ],
    relatedProductIds: ['prod_curd', 'prod_ghee', 'prod_paneer'],
    imageUrl: imgMilk,
    halfLabel: '500 ml',
    halfPriceInr: 37,
    fullLabel: '1 Litre',
    fullPriceInr: 75,
    stockQty: 60,
    lowStockThreshold: 12,
    isAvailable: true,
  },
  {
    id: 'prod_paneer',
    slug: 'fresh-buffalo-paneer',
    name: 'Fresh Paneer',
    category: 'Paneer',
    shortDescription:
      'Soft, pillowy malai paneer crafted in small batches from rich buffalo milk.',
    fullDescription:
      'Hand-pressed fresh buffalo milk paneer with a tender, velvety bite that stays soft in curries, tikka grills, and family recipes without turning rubbery or crumbling.',
    storageInfo: 'Store chilled between 2°C and 4°C. Soak cubes in warm water for 10 mins before cooking.',
    shelfLife: '4 days refrigerated',
    ingredients: 'Whole Buffalo Milk Solids, Food-Grade Natural Citric Coagulant',
    freshnessNote: 'Small-batch hand pressed daily — never frozen prior to delivery',
    qualityHighlights: [
      'Prepared in clean stainless vessels from fresh morning milk',
      'High moisture-retained soft malai texture',
      'Delivered cold straight from Sai Baba Temple hub',
    ],
    nutrition: {
      servingSize: '100 g',
      energyKcal: 295,
      proteinG: 18.5,
      fatG: 22.0,
      carbsG: 3.4,
      calciumMg: 460,
    },
    gallery: [
      {
        src: imgPaneer,
        alt: 'VSR Fresh Buffalo Malai Paneer block and cubes',
        caption: 'Soft, hand-pressed malai paneer',
      },
      {
        src: imgMilk,
        alt: 'Prepared from rich whole buffalo milk',
        caption: 'Crafted from 100% whole buffalo milk',
      },
      {
        src: imgFarmHero,
        alt: 'VSR Dairy Farms Kavali pasture',
        caption: 'Small-batch farm preparation',
      },
    ],
    relatedProductIds: ['prod_ghee', 'prod_milk', 'prod_curd'],
    imageUrl: imgPaneer,
    halfLabel: '500 g',
    halfPriceInr: 225,
    fullLabel: '1 kg',
    fullPriceInr: 450,
    stockQty: 32,
    lowStockThreshold: 8,
    isAvailable: true,
  },
  {
    id: 'prod_ghee',
    slug: 'pure-buffalo-ghee',
    name: 'Pure Ghee',
    category: 'Ghee',
    shortDescription:
      'Aromatic, golden-granular traditional buffalo ghee slow-clarified for authentic taste.',
    fullDescription:
      'Slow-simmered cultured buffalo butter clarified into fragrant, danedar (granular) VSR Pure Ghee. Ideal for steamed rice, festival sweets, daily rotis, and wholesome cooking.',
    storageInfo: 'Store in a cool, dry place with the jar lid tightly closed. Always use a dry spoon.',
    shelfLife: '6 months at ambient temperature',
    ingredients: '100% Clarified Cultured Buffalo Milk Fat',
    freshnessNote: 'Slow-simmered traditional batches sealed warm in airtight jars',
    qualityHighlights: [
      'Natural danedar granular texture and rich aroma',
      'Pure cultured buffalo butter fat — zero blended vegetable oils',
      'Small-batch quality monitored personally by CH. Harish',
    ],
    nutrition: {
      servingSize: '100 g',
      energyKcal: 895,
      proteinG: 0.0,
      fatG: 99.5,
      carbsG: 0.0,
      calciumMg: 0,
    },
    gallery: [
      {
        src: imgGhee,
        alt: 'VSR Pure Ghee golden granular jar',
        caption: 'Rich aromatic danedar buffalo ghee',
      },
      {
        src: imgCurd,
        alt: 'Churned from cultured farm curd',
        caption: 'Cultured traditionally from farm curd',
      },
      {
        src: imgFarmHero,
        alt: 'VSR Dairy Farms heritage pasture',
        caption: 'Traditional preparation since 1980',
      },
    ],
    relatedProductIds: ['prod_milk', 'prod_paneer', 'prod_curd'],
    imageUrl: imgGhee,
    halfLabel: '500 g',
    halfPriceInr: 425,
    fullLabel: '1 kg',
    fullPriceInr: 850,
    stockQty: 28,
    lowStockThreshold: 6,
    isAvailable: true,
  },
  {
    id: 'prod_curd',
    slug: 'fresh-buffalo-curd',
    name: 'Fresh Curd',
    category: 'Curd',
    shortDescription:
      'Thick, naturally set creamy buffalo curd with mild sweetness and live cultures.',
    fullDescription:
      'Set fresh daily from full-cream buffalo milk using our heirloom farm starter culture. Smooth, dense texture ideal for everyday meals, buttermilk, and refreshing lassi.',
    storageInfo: 'Keep refrigerated at 4°C immediately upon delivery.',
    shelfLife: '3 days refrigerated',
    ingredients: 'Pasteurized Whole Buffalo Milk, Live Active Curd Cultures',
    freshnessNote: 'Set overnight in temperature-controlled batches for natural cream top',
    qualityHighlights: [
      'Dense, creamy set with naturally mild sweet finish',
      'Prepared from fresh pasteurized buffalo milk daily',
      'Zero thickeners, starches, or stabilizers added',
    ],
    nutrition: {
      servingSize: '100 g',
      energyKcal: 96,
      proteinG: 4.0,
      fatG: 6.8,
      carbsG: 4.5,
      calciumMg: 150,
    },
    gallery: [
      {
        src: imgCurd,
        alt: 'VSR Fresh Creamy Buffalo Curd',
        caption: 'Naturally thick set buffalo curd',
      },
      {
        src: imgMilk,
        alt: 'Made from full-cream VSR Buffalo Milk',
        caption: 'Set from full-cream morning milk',
      },
      {
        src: imgGhee,
        alt: 'Pairs with VSR Pure Ghee for Andhra meals',
        caption: 'Wholesome companion for family meals',
      },
    ],
    relatedProductIds: ['prod_milk', 'prod_ghee', 'prod_paneer'],
    imageUrl: imgCurd,
    halfLabel: '500 g',
    halfPriceInr: 45,
    fullLabel: '1 kg',
    fullPriceInr: 90,
    stockQty: 45,
    lowStockThreshold: 10,
    isAvailable: true,
  },
];

export const KAVALI_TESTIMONIALS: CustomerTestimonial[] = [
  {
    id: 'test-1',
    name: 'Padmavathi & Family',
    area: 'Sai Baba Temple Road, Kavali',
    sinceYear: 'Customer since 2011',
    quote:
      'Our morning tea and coffee have never been richer. VSR riders arrive punctually around 6:30 AM without missing a single day.',
    favoriteProduct: 'Fresh Buffalo Milk (1 L Daily)',
  },
  {
    id: 'test-2',
    name: 'Raghavendra Rao',
    area: 'Vengal Rao Nagar, Kavali',
    sinceYear: 'Customer since 2016',
    quote:
      'Their slow-simmered ghee fills the entire kitchen with pure aroma, and the paneer stays super soft in Sunday curries.',
    favoriteProduct: 'Pure Ghee & Fresh Paneer',
  },
  {
    id: 'test-3',
    name: 'Sravani Reddy',
    area: 'Railway Station Road, Kavali',
    sinceYear: 'Customer since 2019',
    quote:
      'Thick, mildly sweet curd that never turns watery. Pausing delivery when we travel is effortless right from the dashboard.',
    favoriteProduct: 'Fresh Curd & Buffalo Milk',
  },
];

export const INITIAL_REVIEWS: ProductReview[] = [
  {
    id: 'rev-1',
    productId: 'prod_milk',
    customerPhone: '9848011223',
    customerName: 'Lakshmi Narayana (Kavali)',
    rating: 5,
    title: 'Thick malai layer every single morning',
    comment: 'Genuinely pure buffalo milk. Once boiled, the cream layer is rich and sets effortlessly into curd.',
    verifiedPurchase: true,
    createdAtMillis: Date.now() - 86400_000 * 6,
  },
  {
    id: 'rev-2',
    productId: 'prod_paneer',
    customerPhone: '9440122334',
    customerName: 'Anusha K (Trunk Road)',
    rating: 5,
    title: 'Softest paneer in Kavali',
    comment: 'No rubbery chewiness at all. Freshly made taste makes paneer butter masala turn out restaurant-grade.',
    verifiedPurchase: true,
    createdAtMillis: Date.now() - 86400_000 * 4,
  },
  {
    id: 'rev-3',
    productId: 'prod_ghee',
    customerPhone: '9989033445',
    customerName: 'Subba Rao (Musunuru)',
    rating: 5,
    title: 'Authentic granular danedar aroma',
    comment: 'Reminds us of homemade village ghee. The 1 kg jar goes a long way for meals and festive sweets.',
    verifiedPurchase: true,
    createdAtMillis: Date.now() - 86400_000 * 9,
  },
  {
    id: 'rev-4',
    productId: 'prod_curd',
    customerPhone: '9000144556',
    customerName: 'Keerthi M (Sai Baba Temple Rd)',
    rating: 5,
    title: 'Zero sourness, creamy set',
    comment: 'Delivered chilled every morning. Thick enough to scoop cleanly and makes wonderful buttermilk.',
    verifiedPurchase: true,
    createdAtMillis: Date.now() - 86400_000 * 2,
  },
];

export function productPriceFor(product: DairyProduct, variant: VariantType): number {
  return variant === 'HALF' ? product.halfPriceInr : product.fullPriceInr;
}

export function productLabelFor(product: DairyProduct, variant: VariantType): string {
  return variant === 'HALF' ? product.halfLabel : product.fullLabel;
}

export function halfPriceFromFull(fullPriceInr: number): number {
  if (fullPriceInr <= 0) return 0;
  return Math.round(fullPriceInr / 2);
}

export function findZoneByPinOrArea(pinCode: string, areaHint = ''): KavaliDeliveryZone | null {
  const cleanPin = pinCode.trim();
  const cleanArea = areaHint.trim().toLowerCase();
  if (cleanArea.length > 0) {
    const exact = KAVALI_ZONES.find(
      (z) => z.pinCode === cleanPin && z.areaName.toLowerCase().includes(cleanArea),
    );
    if (exact) return exact;
  }
  return KAVALI_ZONES.find((z) => z.pinCode === cleanPin) ?? null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestKavaliZone(lat: number, lng: number): {
  zone: KavaliDeliveryZone | null;
  distanceFromHubKm: number;
} {
  const distanceFromHubKm =
    Math.round(haversineKm(lat, lng, VSR_CONSTANTS.MAPS_LAT, VSR_CONSTANTS.MAPS_LNG) * 10) / 10;
  if (distanceFromHubKm > 28) {
    return { zone: null, distanceFromHubKm };
  }
  let best = KAVALI_ZONES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const z of KAVALI_ZONES) {
    const d = haversineKm(lat, lng, z.lat, z.lng);
    if (d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return { zone: best, distanceFromHubKm };
}

export function evaluateCoupon(rawCode: string, subtotalInr: number) {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { code: '', valid: false, discountInr: 0, message: '' };
  if (subtotalInr <= 0) {
    return { code, valid: false, discountInr: 0, message: 'Add items before applying a coupon.' };
  }
  switch (code) {
    case 'KAVALI10': {
      const discount = Math.min(100, Math.round(subtotalInr * 0.1));
      return {
        code,
        valid: true,
        discountInr: discount,
        message: `10% Kavali neighbour discount (-₹${discount})`,
      };
    }
    case 'VSR50':
      return subtotalInr >= 400
        ? { code, valid: true, discountInr: 50, message: '₹50 savings applied on orders ₹400+' }
        : { code, valid: false, discountInr: 0, message: 'VSR50 requires a minimum order of ₹400.' };
    case 'FRESH1980':
      return subtotalInr >= 150
        ? { code, valid: true, discountInr: 30, message: 'Heritage ₹30 discount applied' }
        : { code, valid: false, discountInr: 0, message: 'FRESH1980 requires a minimum order of ₹150.' };
    default:
      return {
        code,
        valid: false,
        discountInr: 0,
        message: `Coupon "${code}" is not valid. Try KAVALI10 or FRESH1980.`,
      };
  }
}

export function calculateOrderBreakdown(
  items: CartItem[],
  pinCode: string,
  areaName: string,
  couponCode: string,
): PriceBreakdown {
  const subtotalInr = items.reduce(
    (sum, item) => sum + Math.max(0, item.unitPriceInr) * Math.max(0, item.quantity),
    0,
  );
  const coupon = evaluateCoupon(couponCode, subtotalInr);
  const discounted = Math.max(0, subtotalInr - coupon.discountInr);
  const zone = findZoneByPinOrArea(pinCode, areaName);
  let deliveryFeeInr = 0;
  if (subtotalInr > 0) {
    if (!zone) {
      deliveryFeeInr = 30;
    } else if (zone.freeAboveInr === 0 || discounted >= zone.freeAboveInr) {
      deliveryFeeInr = 0;
    } else {
      deliveryFeeInr = zone.baseFeeInr;
    }
  }
  return {
    subtotalInr,
    discountInr: coupon.discountInr,
    deliveryFeeInr,
    totalInr: Math.max(0, discounted + deliveryFeeInr),
    appliedCoupon: coupon.valid ? coupon.code : '',
    couponMessage: coupon.message,
  };
}

export function normalizeIndianMobile(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(2, 12);
  return digits.slice(0, 10);
}

export function isValidIndianMobile(rawPhone: string): boolean {
  const norm = normalizeIndianMobile(rawPhone);
  return norm.length === 10 && /^[6-9]\d{9}$/.test(norm);
}

export function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    arr[0] = Math.floor(Math.random() * 900000);
  }
  return String((arr[0] % 900000) + 100000);
}
