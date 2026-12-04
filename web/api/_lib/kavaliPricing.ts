export interface ServerZone {
  id: string;
  pinCode: string;
  areaName: string;
  deliveryWindow: string;
  baseFeeInr: number;
  freeAboveInr: number;
  distanceKm: number;
  etaMinutes: number;
}

export interface ServerProduct {
  id: string;
  slug: string;
  name: string;
  category: 'Milk' | 'Paneer' | 'Ghee' | 'Curd';
  halfLabel: string;
  halfPriceInr: number;
  fullLabel: string;
  fullPriceInr: number;
  stockQty: number;
  lowStockThreshold: number;
  isAvailable: boolean;
}

export const SERVER_DEFAULT_PRODUCTS: ServerProduct[] = [
  {
    id: 'prod_milk',
    slug: 'fresh-buffalo-milk',
    name: 'Fresh Buffalo Milk',
    category: 'Milk',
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
    halfLabel: '500 g',
    halfPriceInr: 45,
    fullLabel: '1 kg',
    fullPriceInr: 90,
    stockQty: 45,
    lowStockThreshold: 10,
    isAvailable: true,
  },
];

export const SERVER_KAVALI_ZONES: ServerZone[] = [
  {
    id: 'kavali-town-center',
    pinCode: '524201',
    areaName: 'Sai Baba Temple Road & Town Centre',
    deliveryWindow: 'Morning 6:00 AM - 8:30 AM • Evening 5:00 PM - 7:30 PM',
    baseFeeInr: 0,
    freeAboveInr: 0,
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
    distanceKm: 14.0,
    etaMinutes: 42,
  },
];

export function findServerZone(pinCode: string, locality = ''): ServerZone | null {
  const cleanPin = pinCode.trim();
  const cleanLoc = locality.trim().toLowerCase();
  if (cleanLoc) {
    const exact = SERVER_KAVALI_ZONES.find(
      (z) => z.pinCode === cleanPin && z.areaName.toLowerCase().includes(cleanLoc),
    );
    if (exact) return exact;
  }
  return SERVER_KAVALI_ZONES.find((z) => z.pinCode === cleanPin) ?? null;
}

export function evaluateServerCoupon(rawCode: string, subtotalInr: number): { code: string; discountInr: number } {
  const code = rawCode.trim().toUpperCase();
  if (!code || subtotalInr <= 0) return { code: '', discountInr: 0 };
  if (code === 'KAVALI10') {
    return { code, discountInr: Math.min(100, Math.round(subtotalInr * 0.1)) };
  }
  if (code === 'VSR50' && subtotalInr >= 400) {
    return { code, discountInr: 50 };
  }
  if (code === 'FRESH1980' && subtotalInr >= 150) {
    return { code, discountInr: 30 };
  }
  return { code: '', discountInr: 0 };
}
