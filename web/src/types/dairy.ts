export type VariantType = 'HALF' | 'FULL';

export type PaymentMethod = 'COD' | 'UPI' | 'WHATSAPP';

export type ThemeMode = 'AUTO' | 'DAY' | 'NIGHT';

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface DairyProduct {
  id: string;
  slug: string;
  name: string;
  category: 'Milk' | 'Paneer' | 'Ghee' | 'Curd';
  shortDescription: string;
  fullDescription: string;
  storageInfo: string;
  shelfLife: string;
  ingredients: string;
  imageUrl: string;
  halfLabel: string;
  halfPriceInr: number;
  fullLabel: string;
  fullPriceInr: number;
  stockQty: number;
  isAvailable: boolean;
}

export interface CartItem {
  key: string; // `${productId}__${variantType}`
  productId: string;
  productName: string;
  variantType: VariantType;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderLineItem {
  productId: string;
  productName: string;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface OrderTimelineStep {
  status: OrderStatus;
  timestampMillis: number;
  note: string;
}

export interface Order {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  houseNo: string;
  streetLocality: string;
  city: string;
  pinCode: string;
  deliveryNotes: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: OrderStatus;
  couponCode: string;
  subtotalInr: number;
  discountInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  items: OrderLineItem[];
  timeline: OrderTimelineStep[];
  createdAtMillis: number;
  riderName: string;
  riderPhone: string;
  trackingCheckpoint: string;
  etaMinutes: number;
  distanceKm: number;
  deliveryProgress: number; // 0..1
}

export interface KavaliDeliveryZone {
  id: string;
  pinCode: string;
  areaName: string;
  deliveryWindow: string;
  baseFeeInr: number;
  freeAboveInr: number;
  minOrderInr: number;
  distanceKm: number;
  etaMinutes: number;
}

export interface CustomerSession {
  isVerified: boolean;
  phone: string;
  name: string;
  houseNo: string;
  streetLocality: string;
  pinCode: string;
  isOwnerModeUnlocked: boolean;
}

export interface Enquiry {
  id: string;
  referenceCode: string;
  customerName: string;
  phone: string;
  category: string;
  orderNumber: string;
  message: string;
  status: 'Open' | 'Resolved';
  createdAtMillis: number;
}

export interface PriceBreakdown {
  subtotalInr: number;
  discountInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  appliedCoupon: string;
  couponMessage: string;
}
