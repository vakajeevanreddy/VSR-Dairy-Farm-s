export type VariantType = 'HALF' | 'FULL';

export type PaymentMethod = 'COD' | 'UPI';

export type ThemeMode = 'AUTO' | 'DAY' | 'NIGHT';

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type RefundStatus = 'NONE' | 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';

export type SubscriptionFrequency = 'DAILY' | 'ALTERNATE_DAYS' | 'WEEKLY' | 'MONTHLY';
export type DeliverySlot = 'MORNING' | 'EVENING';
export type SubscriptionStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED';

export interface NutritionFacts {
  servingSize: string;
  energyKcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  calciumMg: number;
}

export interface ProductGalleryItem {
  src: string;
  alt: string;
  caption: string;
}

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
  freshnessNote: string;
  qualityHighlights: string[];
  nutrition: NutritionFacts;
  gallery: ProductGalleryItem[];
  relatedProductIds: string[];
  imageUrl: string;
  halfLabel: string;
  halfPriceInr: number;
  fullLabel: string;
  fullPriceInr: number;
  stockQty: number;
  lowStockThreshold: number;
  isAvailable: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerPhone: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAtMillis: number;
}

export interface CustomerTestimonial {
  id: string;
  name: string;
  area: string;
  sinceYear: string;
  quote: string;
  favoriteProduct: string;
}

export interface CustomerAddress {
  id: string;
  label: 'Home' | 'Work' | 'Family' | string;
  recipientName: string;
  houseNo: string;
  streetLocality: string;
  city: string;
  pinCode: string;
  landmark: string;
  isDefault: boolean;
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
  idempotencyKey?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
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
  riderLat?: number;
  riderLng?: number;
  cancellationReason?: string;
  refundStatus?: RefundStatus;
  utrNumber?: string;
  receiptNumber?: string;
}

export interface PaymentTransaction {
  id: string;
  orderNumber: string;
  customerPhone: string;
  idempotencyKey: string;
  method: PaymentMethod;
  amountInr: number;
  utrNumber?: string;
  status: 'PENDING' | 'UTR_SUBMITTED' | 'VERIFIED' | 'FAILED' | 'REFUNDED';
  receiptNumber: string;
  signatureVerified: boolean;
  failureReason?: string;
  verifiedAtMillis?: number;
  createdAtMillis: number;
}

export interface RefundRequest {
  id: string;
  orderNumber: string;
  customerPhone: string;
  amountInr: number;
  reason: string;
  status: 'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED';
  adminNote?: string;
  createdAtMillis: number;
}

export interface DairySubscription {
  id: string;
  subscriptionCode: string;
  customerPhone: string;
  customerName: string;
  productId: string;
  productName: string;
  variantType: VariantType;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  frequency: SubscriptionFrequency;
  slot: DeliverySlot;
  houseNo: string;
  streetLocality: string;
  pinCode: string;
  status: SubscriptionStatus;
  startDate: string;
  nextDeliveryDate: string;
  nextRenewalDate: string;
  skippedDates: string[];
  reminderSent: boolean;
  createdAtMillis: number;
}

export interface AppNotification {
  id: string;
  recipientRole: 'CUSTOMER' | 'OWNER' | 'ADMIN';
  recipientContact: string;
  channel: 'IN_APP' | 'SMS' | 'WHATSAPP_CLOUD' | 'EMAIL';
  eventType: string;
  title: string;
  message: string;
  deliveryStatus: string;
  isRead: boolean;
  createdAtMillis: number;
}

export interface ChannelDispatchSummary {
  smsStatus: 'SENT' | 'SKIPPED' | 'FAILED';
  smsProvider?: string;
  smsReason?: string;
  waStatus: 'SENT' | 'SKIPPED' | 'FAILED';
  waReason?: string;
  emailStatus: 'SENT' | 'SKIPPED' | 'FAILED';
  emailReason?: string;
  anyLiveSent: boolean;
}

export interface DeliveryAlertSummary {
  customer?: ChannelDispatchSummary;
  owner?: ChannelDispatchSummary;
  offlineMode?: boolean;
}

export interface ServerHealthStatus {
  supabaseConfigured: boolean;
  supabaseReachable: boolean;
  firebaseAuthConfigured?: boolean;
  firebaseProjectIdConfigured?: boolean;
  smsOtpConfigured: boolean;
  smsOtpProviders: string[];
  transactionalSmsConfigured: boolean;
  transactionalSmsProviders: string[];
  whatsappCloudConfigured: boolean;
  whatsappTemplateConfigured: boolean;
  whatsappOrderTemplateConfigured: boolean;
  whatsappDeliveredTemplateConfigured: boolean;
  emailConfigured: boolean;
  razorpayConfigured: boolean;
  razorpayWebhookConfigured: boolean;
  sessionSecretConfigured: boolean;
  adminEnvConfigured: boolean;
  webhookSecretConfigured: boolean;
  timestamp: string;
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
  lat: number;
  lng: number;
}

export interface CustomerSession {
  isVerified: boolean;
  phone: string;
  name: string;
  email: string;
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
