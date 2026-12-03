import imgCurd from '../assets/img_curd.jpg';
import imgFarmHero from '../assets/img_farm_hero.jpg';
import imgGhee from '../assets/img_ghee.jpg';
import imgMilk from '../assets/img_milk.jpg';
import imgPaneer from '../assets/img_paneer.jpg';
import imgVsrLogo from '../assets/img_vsr_logo.png';
import {
  CartItem,
  DairyProduct,
  KavaliDeliveryZone,
  OrderStatus,
  PriceBreakdown,
  VariantType,
} from '../types/dairy';

export const VSR_ASSETS = {
  logo: imgVsrLogo,
  hero: imgFarmHero,
  milk: imgMilk,
  paneer: imgPaneer,
  ghee: imgGhee,
  curd: imgCurd,
};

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
  OWNER_PIN: '1980',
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
      'Thick, naturally creamy Murrah buffalo milk chilled immediately after morning and evening milking. Packed in tamper-evident VSR Milk Products bottles and pouches for daily family nutrition, tea, coffee, and home curd setting.',
    storageInfo: 'Keep refrigerated at 4°C or below. Boil gently before consumption.',
    shelfLife: '24–48 hours refrigerated',
    ingredients: '100% Whole Buffalo Milk',
    imageUrl: imgMilk,
    halfLabel: '500 ml',
    halfPriceInr: 37,
    fullLabel: '1 Litre',
    fullPriceInr: 75,
    stockQty: 60,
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
      'Hand-pressed fresh buffalo milk paneer with high protein density and a velvety bite that stays soft in curries, tikka grills, and home recipes without crumbling.',
    storageInfo: 'Store chilled between 2°C and 4°C. Soak cubes in warm water for 10 mins before cooking.',
    shelfLife: '4 days refrigerated',
    ingredients: 'Buffalo Milk Solids, Food-Grade Natural Citric Coagulant',
    imageUrl: imgPaneer,
    halfLabel: '500 g',
    halfPriceInr: 225,
    fullLabel: '1 kg',
    fullPriceInr: 450,
    stockQty: 32,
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
    storageInfo: 'Store in a cool, dry place with the jar lid tightly closed. Use a dry spoon.',
    shelfLife: '6 months at ambient temperature',
    ingredients: 'Clarified Buffalo Milk Fat',
    imageUrl: imgGhee,
    halfLabel: '500 g',
    halfPriceInr: 425,
    fullLabel: '1 kg',
    fullPriceInr: 850,
    stockQty: 28,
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
      'Set fresh daily from full-cream buffalo milk using our heirloom farm starter culture. Smooth, dense texture perfect for meals, buttermilk, and lassi.',
    storageInfo: 'Keep refrigerated at 4°C immediately upon delivery.',
    shelfLife: '3 days refrigerated',
    ingredients: 'Pasteurized Buffalo Milk, Live Active Curd Cultures',
    imageUrl: imgCurd,
    halfLabel: '500 g',
    halfPriceInr: 45,
    fullLabel: '1 kg',
    fullPriceInr: 90,
    stockQty: 45,
    isAvailable: true,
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
