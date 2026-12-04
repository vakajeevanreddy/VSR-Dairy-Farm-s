import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  KAVALI_ZONES,
  ORDER_STATUS_META,
  VSR_CONSTANTS,
  calculateOrderBreakdown,
  evaluateCoupon,
  findZoneByPinOrArea,
  generateSixDigitOtp,
  isValidIndianMobile,
  normalizeIndianMobile,
  productLabelFor,
  productPriceFor,
} from '../data/catalog';
import {
  AppNotification,
  CartItem,
  CustomerAddress,
  CustomerSession,
  DairyProduct,
  DairySubscription,
  DeliverySlot,
  Enquiry,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentTransaction,
  ProductReview,
  RefundRequest,
  SubscriptionFrequency,
  ThemeMode,
  VariantType,
} from '../types/dairy';
import { apiRequest } from '../utils/apiClient';
import {
  isMobileDevice,
  notifyBrowserDelivered,
  openUpiPayment,
} from '../utils/externalLinks';
import {
  confirmFirebasePhoneOtp,
  isFirebaseWebConfigured,
  resetFirebasePhoneSession,
  sendFirebasePhoneOtp,
  signOutFirebaseSession,
} from '../utils/firebasePhoneAuth';
import { openRazorpayCheckout } from '../utils/razorpayCheckout';

const STORAGE_KEYS = {
  PRODUCTS: 'vsr_web_products_v2',
  CART: 'vsr_web_cart_v1',
  ORDERS: 'vsr_web_orders_v2',
  SESSION: 'vsr_web_session_v2',
  ADDRESSES: 'vsr_web_addresses_v1',
  WISHLIST: 'vsr_web_wishlist_v1',
  RECENT: 'vsr_web_recent_v1',
  REVIEWS: 'vsr_web_reviews_v1',
  SUBSCRIPTIONS: 'vsr_web_subscriptions_v1',
  PAYMENTS: 'vsr_web_payments_v1',
  REFUNDS: 'vsr_web_refunds_v1',
  NOTIFICATIONS: 'vsr_web_notifications_v1',
  ENQUIRIES: 'vsr_web_enquiries_v1',
  THEME: 'vsr_web_theme_v1',
  RIDER: 'vsr_web_rider_v1',
  FALLBACK_ADMIN_SALT: 'vsr_web_admin_meta_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore private-browsing / storage quota failures so React never crashes
  }
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return input;
}

export interface OtpState {
  phoneInput: string;
  otpTargetPhone: string;
  nameInput: string;
  emailInput: string;
  otpInput: string;
  otpSent: boolean;
  isSending: boolean;
  isVerifying: boolean;
  resendCooldown: number;
  deliveryMode: string;
  deliveryChannelLabel: string;
  challengeToken: string;
  demoOtpCode: string;
  secondsRemaining: number;
  attemptsLeft: number;
  errorMessage: string | null;
  statusMessage: string | null;
}

export interface AdminCustomerRecord {
  phone: string;
  name: string;
  email: string;
  orderCount: number;
  totalSpentInr: number;
  lastOrderAt: number;
}

interface StoreContextValue {
  isBootstrapping: boolean;
  apiConnected: boolean;
  needsSessionReauth: boolean;
  hasLiveAdminSession: boolean;
  firebaseOtpConfigured: boolean;
  smsOtpConfigured: boolean;
  whatsappConfigured: boolean;
  razorpayConfigured: boolean;
  isRefreshingOrders: boolean;
  refreshLiveOrders: (silent?: boolean) => Promise<void>;
  themeMode: ThemeMode;
  isDarkTheme: boolean;
  cycleThemeMode: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  products: DairyProduct[];
  selectedVariants: Record<string, VariantType>;
  selectProductVariant: (productId: string, variant: VariantType) => void;
  cart: CartItem[];
  cartCount: number;
  isCartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  addToCart: (product: DairyProduct, variant: VariantType, qty?: number, openDrawer?: boolean) => boolean;
  updateCartQty: (key: string, qty: number) => void;
  removeCartItem: (key: string) => void;
  clearCart: () => void;
  reorderOrder: (order: Order) => void;
  couponInput: string;
  setCouponInput: (val: string) => void;
  appliedCoupon: string;
  applyCoupon: () => void;
  clearCoupon: () => void;
  checkoutPinCode: string;
  setCheckoutPinCode: (pin: string) => void;
  checkoutLocality: string;
  setCheckoutLocality: (loc: string) => void;
  priceBreakdown: ReturnType<typeof calculateOrderBreakdown>;
  session: CustomerSession;
  updateCustomerProfile: (name: string, email: string) => Promise<void>;
  savedAddresses: CustomerAddress[];
  saveAddress: (addr: Omit<CustomerAddress, 'id'>) => Promise<void>;
  deleteAddress: (id: string) => Promise<void>;
  setDefaultAddress: (id: string) => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  recentlyViewedIds: string[];
  recordProductView: (productId: string) => void;
  reviews: ProductReview[];
  submitProductReview: (params: {
    productId: string;
    rating: number;
    title: string;
    comment: string;
  }) => Promise<boolean>;
  showLoginModal: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  otpState: OtpState;
  updateOtpPhone: (val: string) => void;
  updateOtpName: (val: string) => void;
  updateOtpEmail: (val: string) => void;
  updateOtpInput: (val: string) => void;
  autoFillOtp: () => void;
  sendMobileOtp: () => Promise<void>;
  verifyMobileOtp: () => Promise<boolean>;
  logoutCustomer: () => void;
  orders: Order[];
  activeOrderNumber: string | null;
  setActiveOrderNumber: (num: string | null) => void;
  isPlacingOrder: boolean;
  placeOrder: (params: {
    customerName: string;
    customerEmail?: string;
    houseNo: string;
    streetLocality: string;
    pinCode: string;
    deliveryNotes: string;
    paymentMethod: PaymentMethod;
  }) => Promise<Order | null>;
  requestOrderCancellation: (orderNumber: string, reason: string) => Promise<boolean>;
  decideRefundRequest: (
    orderNumber: string,
    decision: 'APPROVED' | 'PROCESSED' | 'REJECTED',
    adminNote: string,
  ) => Promise<void>;
  paymentTransactions: PaymentTransaction[];
  refundRequests: RefundRequest[];
  submitUpiUtr: (orderNumber: string, utrNumber: string) => Promise<{ ok: boolean; error?: string }>;
  payOrderWithRazorpay: (order: Order) => Promise<{ ok: boolean; error?: string; dismissed?: boolean }>;
  adminVerifyUpi: (orderNumber: string, utrNumber?: string) => Promise<{ ok: boolean; error?: string }>;
  markPaymentFailed: (orderNumber: string, reason: string) => Promise<void>;
  switchOrderToCod: (orderNumber: string) => Promise<{ ok: boolean; error?: string }>;
  subscriptions: DairySubscription[];
  createSubscription: (params: {
    product: DairyProduct;
    variantType: VariantType;
    quantity: number;
    frequency: SubscriptionFrequency;
    slot: DeliverySlot;
    startDate: string;
    customerName: string;
    houseNo: string;
    streetLocality: string;
    pinCode: string;
  }) => Promise<DairySubscription | null>;
  updateSubscriptionAction: (
    id: string,
    action: 'PAUSE' | 'RESUME' | 'CANCEL' | 'SKIP_NEXT' | 'UPDATE_QTY' | 'SEND_RENEWAL_REMINDER',
    quantity?: number,
  ) => Promise<void>;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  markNotificationsRead: () => Promise<void>;
  invoiceOrder: Order | null;
  openInvoiceModal: (order: Order) => void;
  closeInvoiceModal: () => void;
  deliveredAlertOrder: Order | null;
  dismissDeliveredAlert: () => void;
  isRiderModeEnabled: boolean;
  setIsRiderModeEnabled: (enabled: boolean) => void;
  riderName: string;
  riderPhone: string;
  updateRiderProfile: (name: string, phone: string) => void;
  assignOrderRider: (orderNumber: string, riderName: string, riderPhone: string) => Promise<void>;
  updateRiderCheckpoint: (
    orderNumber: string,
    checkpoint: string,
    distanceKm: number,
    etaMinutes: number,
    progress: number,
    coords?: { lat: number; lng: number },
  ) => Promise<void>;
  advanceOrderStatus: (orderNumber: string, nextStatus: OrderStatus) => Promise<void>;
  enquiries: Enquiry[];
  submitEnquiry: (params: {
    customerName: string;
    phone: string;
    category: string;
    orderNumber: string;
    message: string;
  }) => Promise<boolean>;
  resolveEnquiry: (id: string) => Promise<void>;
  isAdminConfigured: boolean;
  claimAdminPasscode: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  unlockOwnerMode: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  lockOwnerMode: () => void;
  updateProductPricingAndStock: (
    productId: string,
    halfPriceInr: number,
    fullPriceInr: number,
    stockQty: number,
    isAvailable: boolean,
    lowStockThreshold?: number,
  ) => Promise<void>;
  adminCustomers: AdminCustomerRecord[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [apiConnected, setApiConnected] = useState(false);

  // Tokens held strictly in memory (never localStorage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [serverAdminConfigured, setServerAdminConfigured] = useState<boolean>(false);
  const [firebaseOtpConfigured] = useState<boolean>(() => isFirebaseWebConfigured());
  const [smsOtpConfigured, setSmsOtpConfigured] = useState<boolean>(false);
  const [whatsappConfigured, setWhatsappConfigured] = useState<boolean>(false);
  const [razorpayConfigured, setRazorpayConfigured] = useState<boolean>(false);
  const [isRefreshingOrders, setIsRefreshingOrders] = useState<boolean>(false);
  const otpRequestSeqRef = React.useRef<number>(0);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    readJson<ThemeMode>(STORAGE_KEYS.THEME, 'NIGHT'),
  );
  const [hourNow, setHourNow] = useState(() => new Date().getHours());

  const [products, setProducts] = useState<DairyProduct[]>(() => {
    const saved = readJson<DairyProduct[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
    return saved.length > 0
      ? saved.map((p) => {
          const seed = INITIAL_PRODUCTS.find((s) => s.id === p.id);
          return seed ? { ...seed, ...p, nutrition: p.nutrition || seed.nutrition, gallery: seed.gallery, qualityHighlights: seed.qualityHighlights, relatedProductIds: seed.relatedProductIds, freshnessNote: p.freshnessNote || seed.freshnessNote, lowStockThreshold: p.lowStockThreshold ?? seed.lowStockThreshold } : p;
        })
      : INITIAL_PRODUCTS;
  });

  const [selectedVariants, setSelectedVariants] = useState<Record<string, VariantType>>({});
  const [cart, setCart] = useState<CartItem[]>(() => readJson<CartItem[]>(STORAGE_KEYS.CART, []));
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>(() => readJson<Order[]>(STORAGE_KEYS.ORDERS, []));
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>(() =>
    readJson<PaymentTransaction[]>(STORAGE_KEYS.PAYMENTS, []),
  );
  const [refundRequests, setRefundRequests] = useState<RefundRequest[]>(() =>
    readJson<RefundRequest[]>(STORAGE_KEYS.REFUNDS, []),
  );
  const [subscriptions, setSubscriptions] = useState<DairySubscription[]>(() =>
    readJson<DairySubscription[]>(STORAGE_KEYS.SUBSCRIPTIONS, []),
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    readJson<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []),
  );
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>(() =>
    readJson<CustomerAddress[]>(STORAGE_KEYS.ADDRESSES, []),
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.WISHLIST, []),
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.RECENT, []),
  );
  const [reviews, setReviews] = useState<ProductReview[]>(() => {
    const saved = readJson<ProductReview[]>(STORAGE_KEYS.REVIEWS, INITIAL_REVIEWS);
    return saved.length > 0 ? saved : INITIAL_REVIEWS;
  });
  const [enquiries, setEnquiries] = useState<Enquiry[]>(() =>
    readJson<Enquiry[]>(STORAGE_KEYS.ENQUIRIES, []),
  );

  const [session, setSession] = useState<CustomerSession>(() => {
    const stored = readJson<CustomerSession>(STORAGE_KEYS.SESSION, {
      isVerified: false,
      phone: '',
      name: '',
      email: '',
      houseNo: '',
      streetLocality: KAVALI_ZONES[0].areaName,
      pinCode: KAVALI_ZONES[0].pinCode,
      isOwnerModeUnlocked: false,
    });
    // Always require fresh in-memory admin session unlock
    return { ...stored, email: stored.email || '', isOwnerModeUnlocked: false };
  });

  const [fallbackAdminMeta, setFallbackAdminMeta] = useState<{ hash: string; salt: string } | null>(() =>
    readJson<{ hash: string; salt: string } | null>(STORAGE_KEYS.FALLBACK_ADMIN_SALT, null),
  );

  const [riderProfile, setRiderProfile] = useState<{ name: string; phone: string }>(() =>
    readJson(STORAGE_KEYS.RIDER, {
      name: VSR_CONSTANTS.DEFAULT_RIDER_NAME,
      phone: VSR_CONSTANTS.DEFAULT_RIDER_PHONE,
    }),
  );

  const [isRiderModeEnabled, setIsRiderModeEnabled] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [checkoutPinCode, setCheckoutPinCode] = useState(session.pinCode || '524201');
  const [checkoutLocality, setCheckoutLocality] = useState(
    session.streetLocality || KAVALI_ZONES[0].areaName,
  );
  const [activeOrderNumber, setActiveOrderNumber] = useState<string | null>(
    orders[0]?.orderNumber ?? null,
  );
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [deliveredAlertOrder, setDeliveredAlertOrder] = useState<Order | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const lastSubmittedIdempotencyRef = React.useRef<string | null>(null);

  const [serverCustomers, setServerCustomers] = useState<
    Array<{ phone: string; full_name?: string; email?: string; updated_at?: string }>
  >([]);

  const [otpState, setOtpState] = useState<OtpState>({
    phoneInput: session.phone,
    otpTargetPhone: '',
    nameInput: session.name,
    emailInput: session.email,
    otpInput: '',
    otpSent: false,
    isSending: false,
    isVerifying: false,
    resendCooldown: 0,
    deliveryMode: '',
    deliveryChannelLabel: '',
    challengeToken: '',
    demoOtpCode: '',
    secondsRemaining: 0,
    attemptsLeft: 5,
    errorMessage: null,
    statusMessage: null,
  });

  // Initial API Health + Catalog Sync + Skeleton Loading UX
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const [healthRes, authRes, catRes] = await Promise.all([
        apiRequest<{
          ok: boolean;
          supabaseConfigured: boolean;
          smsOtpConfigured?: boolean;
          razorpayConfigured?: boolean;
        }>('/api/health'),
        apiRequest<{
          ok: boolean;
          adminConfigured: boolean;
          smsOtpConfigured?: boolean;
          whatsappConfigured?: boolean;
          razorpayConfigured?: boolean;
        }>('/api/auth'),
        apiRequest<{ ok: boolean; products: Array<Record<string, unknown>>; reviews: Array<Record<string, unknown>> }>('/api/catalog'),
      ]);

      if (!active) return;

      if (healthRes.ok && healthRes.data?.supabaseConfigured) {
        setApiConnected(true);
      }
      if (healthRes.ok && typeof healthRes.data?.smsOtpConfigured === 'boolean') {
        setSmsOtpConfigured(healthRes.data.smsOtpConfigured);
      }
      if (healthRes.ok && typeof healthRes.data?.razorpayConfigured === 'boolean') {
        setRazorpayConfigured(healthRes.data.razorpayConfigured);
      }
      if (authRes.ok && authRes.data) {
        setServerAdminConfigured(Boolean(authRes.data.adminConfigured));
        if (typeof authRes.data.smsOtpConfigured === 'boolean') {
          setSmsOtpConfigured(authRes.data.smsOtpConfigured);
        }
        if (typeof authRes.data.whatsappConfigured === 'boolean') {
          setWhatsappConfigured(authRes.data.whatsappConfigured);
        }
        if (typeof authRes.data.razorpayConfigured === 'boolean') {
          setRazorpayConfigured(authRes.data.razorpayConfigured);
        }
      }

      if (catRes.ok && catRes.data?.products && catRes.data.products.length > 0) {
        setProducts((prev) =>
          INITIAL_PRODUCTS.map((seed) => {
            const dbRow = catRes.data?.products?.find((r) => r.id === seed.id);
            if (!dbRow) return prev.find((p) => p.id === seed.id) || seed;
            return {
              ...seed,
              halfPriceInr: Number(dbRow.half_price_inr ?? seed.halfPriceInr),
              fullPriceInr: Number(dbRow.full_price_inr ?? seed.fullPriceInr),
              stockQty: Number(dbRow.stock_qty ?? seed.stockQty),
              lowStockThreshold: Number(dbRow.low_stock_threshold ?? seed.lowStockThreshold),
              isAvailable: Boolean(dbRow.is_available ?? seed.isAvailable),
            };
          }),
        );
      }

      if (catRes.ok && catRes.data?.reviews && catRes.data.reviews.length > 0) {
        const mappedReviews: ProductReview[] = catRes.data.reviews.map((r) => ({
          id: String(r.id),
          productId: String(r.product_id),
          customerPhone: String(r.customer_phone),
          customerName: String(r.customer_name),
          rating: Number(r.rating),
          title: String(r.title || ''),
          comment: String(r.comment),
          verifiedPurchase: Boolean(r.verified_purchase),
          createdAtMillis: new Date(String(r.created_at)).getTime() || Date.now(),
        }));
        setReviews(mappedReviews);
      }

      window.setTimeout(() => {
        if (active) setIsBootstrapping(false);
      }, 220);
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const syncAuthenticatedData = useCallback(async (token: string, role: 'CUSTOMER' | 'ADMIN') => {
    const [ordersRes, subsRes, payRes, custRes] = await Promise.all([
      apiRequest<{
        ok: boolean;
        orders?: Array<Record<string, unknown>>;
        items?: Array<Record<string, unknown>>;
        timeline?: Array<Record<string, unknown>>;
        refunds?: Array<Record<string, unknown>>;
      }>('/api/orders', { token }),
      apiRequest<{ ok: boolean; subscriptions?: Array<Record<string, unknown>> }>('/api/subscriptions', { token }),
      apiRequest<{ ok: boolean; transactions?: Array<Record<string, unknown>> }>('/api/payments', { token }),
      apiRequest<{
        ok: boolean;
        customer?: Record<string, unknown> | null;
        customers?: Array<Record<string, unknown>>;
        addresses?: Array<Record<string, unknown>>;
        wishlist?: Array<Record<string, unknown>>;
        notifications?: Array<Record<string, unknown>>;
        enquiries?: Array<Record<string, unknown>>;
      }>(role === 'ADMIN' ? '/api/customer?mode=all_customers' : '/api/customer', { token }),
    ]);

    if (ordersRes.ok && ordersRes.data?.orders) {
      const dbItems = ordersRes.data.items || [];
      const dbTimeline = ordersRes.data.timeline || [];
      const dbTxList = payRes.ok && payRes.data?.transactions ? payRes.data.transactions : [];

      const mappedOrders: Order[] = ordersRes.data.orders.map((o) => {
        const ordNum = String(o.order_number);
        const matchingTx = dbTxList.find((t) => String(t.order_number) === ordNum);
        return {
          orderNumber: ordNum,
          idempotencyKey: o.idempotency_key ? String(o.idempotency_key) : undefined,
          customerName: String(o.customer_name || ''),
          customerPhone: String(o.customer_phone || ''),
          customerEmail: o.customer_email ? String(o.customer_email) : '',
          houseNo: String(o.house_no || ''),
          streetLocality: String(o.street_locality || ''),
          city: String(o.city || 'Kavali'),
          pinCode: String(o.pin_code || ''),
          deliveryNotes: String(o.delivery_notes || ''),
          paymentMethod: String(o.payment_method) === 'UPI' ? 'Direct UPI Deep-Link' : 'Cash on Delivery',
          paymentStatus: String(o.payment_status || 'PENDING'),
          orderStatus: (String(o.order_status || 'PLACED') as OrderStatus),
          couponCode: String(o.coupon_code || ''),
          subtotalInr: Number(o.subtotal_inr || 0),
          discountInr: Number(o.discount_inr || 0),
          deliveryFeeInr: Number(o.delivery_fee_inr || 0),
          totalInr: Number(o.total_inr || 0),
          items: dbItems
            .filter((it) => String(it.order_number) === ordNum)
            .map((it) => ({
              productId: String(it.product_id),
              productName: String(it.product_name),
              variantLabel: String(it.variant_label),
              unitPriceInr: Number(it.unit_price_inr || 0),
              quantity: Number(it.quantity || 1),
              lineTotalInr: Number(it.line_total_inr || 0),
            })),
          timeline: dbTimeline
            .filter((tl) => String(tl.order_number) === ordNum)
            .map((tl) => ({
              status: String(tl.status || 'PLACED') as OrderStatus,
              timestampMillis: new Date(String(tl.created_at || Date.now())).getTime() || Date.now(),
              note: String(tl.note || ''),
            })),
          createdAtMillis: new Date(String(o.created_at || Date.now())).getTime() || Date.now(),
          riderName: String(o.rider_name || VSR_CONSTANTS.DEFAULT_RIDER_NAME),
          riderPhone: String(o.rider_phone || VSR_CONSTANTS.DEFAULT_RIDER_PHONE),
          trackingCheckpoint: String(o.tracking_checkpoint || ''),
          etaMinutes:
            o.eta_minutes !== null && o.eta_minutes !== undefined && o.eta_minutes !== ''
              ? Number(o.eta_minutes)
              : 20,
          distanceKm:
            o.distance_km !== null && o.distance_km !== undefined && o.distance_km !== ''
              ? Number(o.distance_km)
              : 1.5,
          deliveryProgress:
            o.delivery_progress !== null && o.delivery_progress !== undefined && o.delivery_progress !== ''
              ? Number(o.delivery_progress)
              : 0.14,
          riderLat:
            o.rider_lat !== null && o.rider_lat !== undefined && o.rider_lat !== '' && Number.isFinite(Number(o.rider_lat))
              ? Number(o.rider_lat)
              : undefined,
          riderLng:
            o.rider_lng !== null && o.rider_lng !== undefined && o.rider_lng !== '' && Number.isFinite(Number(o.rider_lng))
              ? Number(o.rider_lng)
              : undefined,
          cancellationReason: o.cancellation_reason ? String(o.cancellation_reason) : undefined,
          refundStatus: (String(o.refund_status || 'NONE') as Order['refundStatus']),
          utrNumber: matchingTx?.utr_number ? String(matchingTx.utr_number) : undefined,
          receiptNumber: matchingTx?.receipt_number ? String(matchingTx.receipt_number) : undefined,
        };
      });
      setOrders(mappedOrders);
      if (mappedOrders.length > 0) {
        setActiveOrderNumber((prev) => prev || mappedOrders[0].orderNumber);
      }

      if (ordersRes.data.refunds) {
        setRefundRequests(
          ordersRes.data.refunds.map((r) => ({
            id: String(r.id),
            orderNumber: String(r.order_number),
            customerPhone: String(r.customer_phone),
            amountInr: Number(r.amount_inr || 0),
            reason: String(r.reason || ''),
            status: String(r.status || 'REQUESTED') as RefundRequest['status'],
            adminNote: r.admin_note ? String(r.admin_note) : undefined,
            createdAtMillis: new Date(String(r.created_at || Date.now())).getTime() || Date.now(),
          })),
        );
      }
    }

    if (payRes.ok && payRes.data?.transactions) {
      setPaymentTransactions(
        payRes.data.transactions.map((t) => ({
          id: String(t.id),
          orderNumber: String(t.order_number),
          customerPhone: String(t.customer_phone),
          idempotencyKey: String(t.idempotency_key),
          method: (String(t.method) === 'UPI' ? 'UPI' : 'COD'),
          amountInr: Number(t.amount_inr || 0),
          utrNumber: t.utr_number ? String(t.utr_number) : undefined,
          status: String(t.status || 'PENDING') as PaymentTransaction['status'],
          receiptNumber: String(t.receipt_number || ''),
          signatureVerified: Boolean(t.signature_verified),
          failureReason: t.failure_reason ? String(t.failure_reason) : undefined,
          verifiedAtMillis: t.verified_at ? new Date(String(t.verified_at)).getTime() : undefined,
          createdAtMillis: new Date(String(t.created_at || Date.now())).getTime() || Date.now(),
        })),
      );
    }

    if (subsRes.ok && subsRes.data?.subscriptions) {
      setSubscriptions(
        subsRes.data.subscriptions.map((s) => ({
          id: String(s.id),
          subscriptionCode: String(s.subscription_code),
          customerPhone: String(s.customer_phone),
          customerName: String(s.customer_name),
          productId: String(s.product_id),
          productName: String(s.product_name),
          variantType: (String(s.variant_type) === 'HALF' ? 'HALF' : 'FULL'),
          variantLabel: String(s.variant_label),
          unitPriceInr: Number(s.unit_price_inr || 0),
          quantity: Number(s.quantity || 1),
          frequency: String(s.frequency || 'DAILY') as SubscriptionFrequency,
          slot: (String(s.slot) === 'EVENING' ? 'EVENING' : 'MORNING'),
          houseNo: String(s.house_no || ''),
          streetLocality: String(s.street_locality || ''),
          pinCode: String(s.pin_code || ''),
          status: String(s.status || 'ACTIVE') as DairySubscription['status'],
          startDate: String(s.start_date),
          nextDeliveryDate: String(s.next_delivery_date),
          nextRenewalDate: String(s.next_renewal_date),
          skippedDates: Array.isArray(s.skipped_dates) ? s.skipped_dates.map(String) : [],
          reminderSent: Boolean(s.reminder_sent),
          createdAtMillis: new Date(String(s.created_at || Date.now())).getTime() || Date.now(),
        })),
      );
    }

    if (custRes.ok && custRes.data) {
      if (custRes.data.customer) {
        const c = custRes.data.customer;
        setSession((prev) => ({
          ...prev,
          name: String(c.full_name || prev.name),
          email: String(c.email || prev.email),
        }));
      }
      if (Array.isArray(custRes.data.addresses)) {
        setSavedAddresses(
          custRes.data.addresses.map((a) => ({
            id: String(a.id),
            label: String(a.label || 'Home'),
            recipientName: String(a.recipient_name || ''),
            houseNo: String(a.house_no || ''),
            streetLocality: String(a.street_locality || ''),
            city: String(a.city || 'Kavali'),
            pinCode: String(a.pin_code || ''),
            landmark: String(a.landmark || ''),
            isDefault: Boolean(a.is_default),
          })),
        );
      }
      if (Array.isArray(custRes.data.wishlist)) {
        setWishlistIds(custRes.data.wishlist.map((w) => String(w.product_id)));
      }
      if (Array.isArray(custRes.data.notifications)) {
        setNotifications(
          custRes.data.notifications.map((n) => ({
            id: String(n.id),
            recipientRole: String(n.recipient_role || 'CUSTOMER') as AppNotification['recipientRole'],
            recipientContact: String(n.recipient_contact || ''),
            channel: String(n.channel || 'IN_APP') as AppNotification['channel'],
            eventType: String(n.event_type || ''),
            title: String(n.title || ''),
            message: String(n.message || ''),
            deliveryStatus: String(n.delivery_status || 'DELIVERED'),
            isRead: Boolean(n.is_read),
            createdAtMillis: new Date(String(n.created_at || Date.now())).getTime() || Date.now(),
          })),
        );
      }
      if (role === 'ADMIN' && Array.isArray(custRes.data.customers)) {
        setServerCustomers(
          custRes.data.customers.map((c) => ({
            phone: String(c.phone || ''),
            full_name: c.full_name ? String(c.full_name) : undefined,
            email: c.email ? String(c.email) : undefined,
            updated_at: c.updated_at ? String(c.updated_at) : undefined,
          })),
        );
      }
      if (role === 'ADMIN' && Array.isArray(custRes.data.enquiries)) {
        setEnquiries(
          custRes.data.enquiries.map((e) => ({
            id: String(e.id),
            referenceCode: String(e.reference_code || ''),
            customerName: String(e.customer_name || ''),
            phone: String(e.phone || ''),
            category: String(e.category || 'General'),
            orderNumber: String(e.order_number || ''),
            message: String(e.message || ''),
            status: String(e.status) === 'Resolved' ? 'Resolved' : 'Open',
            createdAtMillis: new Date(String(e.created_at || Date.now())).getTime() || Date.now(),
          })),
        );
      }
    }
  }, []);

  // Theme sync
  const isDarkTheme = useMemo(() => {
    if (themeMode === 'DAY') return false;
    if (themeMode === 'NIGHT') return true;
    return hourNow >= 18 || hourNow < 6;
  }, [themeMode, hourNow]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('theme-night', isDarkTheme);
    root.classList.toggle('theme-day', !isDarkTheme);
  }, [isDarkTheme]);

  useEffect(() => {
    const id = window.setInterval(() => setHourNow(new Date().getHours()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Persist non-sensitive domain state safely to localStorage (never persist Bearer tokens)
  useEffect(() => writeJson(STORAGE_KEYS.THEME, themeMode), [themeMode]);
  useEffect(() => writeJson(STORAGE_KEYS.PRODUCTS, products), [products]);
  useEffect(() => writeJson(STORAGE_KEYS.CART, cart), [cart]);
  useEffect(() => writeJson(STORAGE_KEYS.ORDERS, orders), [orders]);
  useEffect(() => writeJson(STORAGE_KEYS.PAYMENTS, paymentTransactions), [paymentTransactions]);
  useEffect(() => writeJson(STORAGE_KEYS.REFUNDS, refundRequests), [refundRequests]);
  useEffect(() => writeJson(STORAGE_KEYS.SUBSCRIPTIONS, subscriptions), [subscriptions]);
  useEffect(() => writeJson(STORAGE_KEYS.NOTIFICATIONS, notifications), [notifications]);
  useEffect(() => writeJson(STORAGE_KEYS.ADDRESSES, savedAddresses), [savedAddresses]);
  useEffect(() => writeJson(STORAGE_KEYS.WISHLIST, wishlistIds), [wishlistIds]);
  useEffect(() => writeJson(STORAGE_KEYS.RECENT, recentlyViewedIds), [recentlyViewedIds]);
  useEffect(() => writeJson(STORAGE_KEYS.REVIEWS, reviews), [reviews]);
  useEffect(() => writeJson(STORAGE_KEYS.ENQUIRIES, enquiries), [enquiries]);
  useEffect(() => writeJson(STORAGE_KEYS.RIDER, riderProfile), [riderProfile]);
  useEffect(() => {
    const safeSession = { ...session, isOwnerModeUnlocked: false };
    writeJson(STORAGE_KEYS.SESSION, safeSession);
  }, [session]);

  // OTP expiry & resend cooldown countdown
  useEffect(() => {
    if ((!otpState.otpSent || otpState.secondsRemaining <= 0) && otpState.resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setOtpState((prev) => ({
        ...prev,
        secondsRemaining: prev.otpSent ? Math.max(0, prev.secondsRemaining - 1) : 0,
        resendCooldown: Math.max(0, prev.resendCooldown - 1),
      }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [otpState.otpSent, otpState.secondsRemaining, otpState.resendCooldown]);

  // Toast timer
  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const clearToast = useCallback(() => setToastMessage(null), []);

  const needsSessionReauth = apiConnected && session.isVerified && !customerToken;
  const hasLiveAdminSession = apiConnected ? Boolean(adminToken) : session.isOwnerModeUnlocked;

  const refreshLiveOrders = useCallback(
    async (silent = false) => {
      const token = adminToken || customerToken;
      if (!token) {
        if (!silent) {
          if (apiConnected) {
            showToast('Verify your mobile OTP to refresh live orders from the server.');
          } else {
            showToast('Showing locally saved orders (offline preview mode).');
          }
        }
        return;
      }
      setIsRefreshingOrders(true);
      try {
        await syncAuthenticatedData(token, adminToken ? 'ADMIN' : 'CUSTOMER');
        if (!silent) showToast('Live tracking & payment status refreshed.');
      } finally {
        setIsRefreshingOrders(false);
      }
    },
    [adminToken, customerToken, apiConnected, showToast, syncAuthenticatedData],
  );

  const requireCustomerLiveSession = useCallback(
    (reason: string): boolean => {
      if (!session.isVerified || (apiConnected && !customerToken)) {
        setOtpState((prev) => ({
          ...prev,
          phoneInput: prev.phoneInput || session.phone,
          nameInput: prev.nameInput || session.name,
          emailInput: prev.emailInput || session.email,
          errorMessage: null,
        }));
        setShowLoginModal(true);
        showToast(reason);
        return false;
      }
      return true;
    },
    [apiConnected, customerToken, session.email, session.isVerified, session.name, session.phone, showToast],
  );

  const requireAdminLiveSession = useCallback(
    (reason: string): boolean => {
      if (apiConnected && !adminToken) {
        showToast(reason);
        return false;
      }
      return true;
    },
    [adminToken, apiConnected, showToast],
  );

  const pushInAppNotification = useCallback(
    (entry: Omit<AppNotification, 'id' | 'createdAtMillis' | 'isRead' | 'deliveryStatus' | 'channel'>) => {
      const item: AppNotification = {
        ...entry,
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        channel: 'IN_APP',
        deliveryStatus: 'DELIVERED',
        isRead: false,
        createdAtMillis: Date.now(),
      };
      setNotifications((prev) => [item, ...prev].slice(0, 80));
    },
    [],
  );

  const cycleThemeMode = () => {
    setThemeMode((prev) => (prev === 'AUTO' ? 'DAY' : prev === 'DAY' ? 'NIGHT' : 'AUTO'));
  };

  const selectProductVariant = (productId: string, variant: VariantType) => {
    setSelectedVariants((prev) => ({ ...prev, [productId]: variant }));
  };

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);

  const priceBreakdown = useMemo(
    () => calculateOrderBreakdown(cart, checkoutPinCode, checkoutLocality, appliedCoupon),
    [cart, checkoutPinCode, checkoutLocality, appliedCoupon],
  );

  const openCartDrawer = () => setIsCartDrawerOpen(true);
  const closeCartDrawer = () => setIsCartDrawerOpen(false);

  const addToCart = (
    product: DairyProduct,
    variant: VariantType,
    qty = 1,
    openDrawer = false,
  ): boolean => {
    if (!product.isAvailable || product.stockQty <= 0) {
      showToast(`${product.name} is currently out of stock.`);
      return false;
    }
    const safeQty = Math.max(1, qty);
    const key = `${product.id}__${variant}`;
    const unitPrice = productPriceFor(product, variant);
    const label = productLabelFor(product, variant);

    // Enforce combined HALF + FULL pack limit against shared product batch stock
    const currentProductTotal = cart
      .filter((i) => i.productId === product.id)
      .reduce((sum, i) => sum + i.quantity, 0);
    const remainingCapacity = Math.max(0, product.stockQty - currentProductTotal);
    if (remainingCapacity <= 0) {
      showToast(`Only ${product.stockQty} total ${product.name} pack(s) available in today's batch.`);
      return false;
    }
    const allowedAdd = Math.min(safeQty, remainingCapacity);

    setCart((prev) => {
      const prevTotal = prev
        .filter((i) => i.productId === product.id)
        .reduce((sum, i) => sum + i.quantity, 0);
      const room = Math.max(0, product.stockQty - prevTotal);
      if (room <= 0) return prev;
      const toAdd = Math.min(safeQty, room);
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key
            ? { ...i, quantity: existing.quantity + toAdd, unitPriceInr: unitPrice, variantLabel: label }
            : i,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productName: product.name,
          variantType: variant,
          variantLabel: label,
          unitPriceInr: unitPrice,
          quantity: toAdd,
          imageUrl: product.imageUrl,
        },
      ];
    });
    if (allowedAdd < safeQty) {
      showToast(`Added ${allowedAdd} pack(s) — today's ${product.name} batch limit (${product.stockQty}) reached.`);
    } else {
      showToast(`Added ${product.name} (${label}) to cart.`);
    }
    if (openDrawer) setIsCartDrawerOpen(true);
    return true;
  };

  const updateCartQty = (key: string, qty: number) => {
    if (qty <= 0) {
      removeCartItem(key);
      return;
    }
    const targetItem = cart.find((item) => item.key === key);
    if (!targetItem) return;
    const prod = products.find((p) => p.id === targetItem.productId);
    const maxStock = prod?.stockQty ?? 99;
    const otherVariantQty = cart
      .filter((i) => i.productId === targetItem.productId && i.key !== key)
      .reduce((sum, i) => sum + i.quantity, 0);
    const allowedForLine = Math.max(0, maxStock - otherVariantQty);
    if (qty > allowedForLine) {
      showToast(
        otherVariantQty > 0
          ? `Only ${maxStock} total packs available (${otherVariantQty} already in another size).`
          : `Only ${maxStock} packs available in today's batch.`,
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: qty } : item)),
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon('');
    setCouponInput('');
    showToast('Cart cleared.');
  };

  const reorderOrder = (order: Order) => {
    let addedCount = 0;
    for (const line of order.items) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod || !prod.isAvailable || prod.stockQty <= 0) continue;
      const variant: VariantType = line.variantLabel === prod.halfLabel ? 'HALF' : 'FULL';
      if (addToCart(prod, variant, line.quantity, false)) {
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      setIsCartDrawerOpen(true);
      showToast(`Loaded ${addedCount} product(s) from ${order.orderNumber} into your cart.`);
    } else {
      showToast('Items from that order are currently out of stock.');
    }
  };

  const applyCoupon = () => {
    const res = evaluateCoupon(couponInput, priceBreakdown.subtotalInr);
    if (res.valid) {
      setAppliedCoupon(res.code);
      showToast(res.message);
    } else {
      setAppliedCoupon('');
      showToast(res.message || 'Enter a coupon code.');
    }
  };

  const clearCoupon = () => {
    setAppliedCoupon('');
    setCouponInput('');
  };

  const recordProductView = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 6));
  }, []);

  const toggleWishlist = async (productId: string) => {
    const exists = wishlistIds.includes(productId);
    setWishlistIds((prev) => (exists ? prev.filter((id) => id !== productId) : [productId, ...prev]));
    showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist!');
    if (customerToken) {
      await apiRequest('/api/customer', {
        method: 'POST',
        token: customerToken,
        body: { action: 'toggle_wishlist', productId },
      });
    }
  };

  const submitProductReview = async (params: {
    productId: string;
    rating: number;
    title: string;
    comment: string;
  }): Promise<boolean> => {
    if (
      !requireCustomerLiveSession(
        needsSessionReauth
          ? 'Please re-verify your mobile OTP to publish a review.'
          : 'Please verify your mobile number to post a review.',
      )
    ) {
      return false;
    }
    if (!params.comment.trim()) {
      showToast('Write a short review comment before submitting.');
      return false;
    }

    const verifiedPurchase = orders.some(
      (o) => o.customerPhone === session.phone && o.items.some((it) => it.productId === params.productId),
    );

    if (customerToken) {
      const res = await apiRequest<{ ok: boolean }>('/api/catalog', {
        method: 'POST',
        token: customerToken,
        body: {
          productId: params.productId,
          customerName: session.name || `Customer +91 ${session.phone.slice(-4)}`,
          rating: params.rating,
          title: params.title.trim(),
          comment: params.comment.trim(),
        },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not submit review.');
        return false;
      }
    }

    const review: ProductReview = {
      id: `rev-${Date.now()}`,
      productId: params.productId,
      customerPhone: session.phone,
      customerName: session.name || `Customer (${session.phone.slice(-4)})`,
      rating: Math.max(1, Math.min(5, params.rating)),
      title: params.title.trim() || 'Verified Dairy Feedback',
      comment: params.comment.trim(),
      verifiedPurchase,
      createdAtMillis: Date.now(),
    };
    setReviews((prev) => [review, ...prev]);
    showToast('Thank you! Your review has been published.');
    return true;
  };

  const updateCustomerProfile = async (name: string, email: string) => {
    if (apiConnected && session.isVerified && !customerToken) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to save profile changes.');
      return;
    }
    if (customerToken) {
      const res = await apiRequest('/api/customer', {
        method: 'POST',
        token: customerToken,
        body: { action: 'update_profile', fullName: name.trim(), email: email.trim() },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not save profile changes.');
        return;
      }
    }
    setSession((prev) => ({ ...prev, name: name.trim(), email: email.trim() }));
    showToast('Profile details saved.');
  };

  const saveAddress = async (addr: Omit<CustomerAddress, 'id'>) => {
    if (apiConnected && (!session.isVerified || !customerToken)) {
      requireCustomerLiveSession('Please verify your mobile OTP to save a delivery address.');
      return;
    }
    let createdId = `addr-${Date.now()}`;
    if (customerToken) {
      const res = await apiRequest<{ address?: { id?: string } }>('/api/customer', {
        method: 'POST',
        token: customerToken,
        body: { action: 'save_address', ...addr },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not save address.');
        return;
      }
      if (res.ok && res.data?.address?.id) {
        createdId = res.data.address.id;
      }
    }
    setSavedAddresses((prev) => {
      const cleared = addr.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev;
      return [{ ...addr, id: createdId }, ...cleared];
    });
    if (addr.isDefault) {
      setSession((prev) => ({
        ...prev,
        houseNo: addr.houseNo,
        streetLocality: addr.streetLocality,
        pinCode: addr.pinCode,
      }));
      setCheckoutPinCode(addr.pinCode);
      setCheckoutLocality(addr.streetLocality);
    }
    showToast(`Saved "${addr.label}" address for quick checkout.`);
  };

  const deleteAddress = async (id: string) => {
    if (apiConnected && (!session.isVerified || !customerToken)) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to delete an address.');
      return;
    }
    if (customerToken) {
      const res = await apiRequest('/api/customer', {
        method: 'POST',
        token: customerToken,
        body: { action: 'delete_address', addressId: id },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not delete address.');
        return;
      }
    }
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Saved address removed.');
  };

  const setDefaultAddress = (id: string) => {
    setSavedAddresses((prev) =>
      prev.map((a) => {
        if (a.id === id) {
          setCheckoutPinCode(a.pinCode);
          setCheckoutLocality(a.streetLocality);
          setSession((s) => ({
            ...s,
            houseNo: a.houseNo,
            streetLocality: a.streetLocality,
            pinCode: a.pinCode,
          }));
          return { ...a, isDefault: true };
        }
        return { ...a, isDefault: false };
      }),
    );
    showToast('Default delivery address updated.');
  };

  const openLoginModal = () => {
    setOtpState((prev) => ({
      ...prev,
      phoneInput: prev.phoneInput || session.phone,
      nameInput: prev.nameInput || session.name,
      emailInput: prev.emailInput || session.email,
      errorMessage: null,
    }));
    setShowLoginModal(true);
  };

  const closeLoginModal = () => setShowLoginModal(false);

  const updateOtpPhone = (val: string) => {
    const digits = val.replace(/\D/g, '');
    let norm = digits;
    if (digits.length >= 12 && digits.startsWith('91')) norm = digits.slice(2, 12);
    else if (digits.length === 11 && digits.startsWith('0')) norm = digits.slice(1, 11);
    else norm = digits.slice(0, 10);

    setOtpState((prev) => {
      const changed = norm !== prev.phoneInput;
      if (changed) {
        // Invalidate any in-flight OTP send request and clear Firebase reCAPTCHA/confirmation for old phone
        otpRequestSeqRef.current += 1;
        resetFirebasePhoneSession();
        return {
          ...prev,
          phoneInput: norm,
          otpTargetPhone: '',
          otpSent: false,
          isSending: false,
          isVerifying: false,
          deliveryMode: '',
          deliveryChannelLabel: '',
          challengeToken: '',
          demoOtpCode: '',
          otpInput: '',
          secondsRemaining: 0,
          resendCooldown: 0,
          attemptsLeft: 5,
          errorMessage: null,
          statusMessage: null,
        };
      }
      return { ...prev, phoneInput: norm, errorMessage: null };
    });
  };

  const updateOtpName = (val: string) =>
    setOtpState((prev) => ({ ...prev, nameInput: val, errorMessage: null }));

  const updateOtpEmail = (val: string) =>
    setOtpState((prev) => ({ ...prev, emailInput: val, errorMessage: null }));

  const updateOtpInput = (val: string) =>
    setOtpState((prev) => ({
      ...prev,
      otpInput: val.replace(/\D/g, '').slice(0, 6),
      errorMessage: null,
    }));

  const autoFillOtp = () => {
    setOtpState((prev) =>
      prev.otpSent && prev.demoOtpCode.length === 6
        ? { ...prev, otpInput: prev.demoOtpCode, errorMessage: null }
        : prev,
    );
  };

  const sendMobileOtp = async () => {
    if (otpState.isSending) return;
    if (otpState.otpSent && otpState.resendCooldown > 0) {
      setOtpState((prev) => ({
        ...prev,
        errorMessage: `Please wait ${prev.resendCooldown}s before requesting another OTP.`,
      }));
      return;
    }
    if (!isValidIndianMobile(otpState.phoneInput)) {
      setOtpState((prev) => ({
        ...prev,
        errorMessage: 'Enter a valid 10-digit Indian mobile number (starts with 6–9).',
      }));
      return;
    }
    const cleanPhone = normalizeIndianMobile(otpState.phoneInput);
    const cleanEmail = otpState.emailInput.trim();
    const requestSeq = ++otpRequestSeqRef.current;

    setOtpState((prev) => ({ ...prev, isSending: true, errorMessage: null }));

    try {
      // Priority 1: Real-time Firebase Phone Auth SMS strictly to +91<cleanPhone>
      if (firebaseOtpConfigured) {
        const fbRes = await sendFirebasePhoneOtp(cleanPhone, 'vsr-firebase-recaptcha');
        if (otpRequestSeqRef.current !== requestSeq) return;
        if (!fbRes.ok) {
          setOtpState((prev) => ({
            ...prev,
            isSending: false,
            errorMessage: fbRes.error,
          }));
          return;
        }
        setOtpState((prev) => ({
          ...prev,
          phoneInput: cleanPhone,
          otpTargetPhone: cleanPhone,
          otpSent: true,
          isSending: false,
          resendCooldown: 30,
          deliveryMode: 'FIREBASE_SMS',
          deliveryChannelLabel: 'Firebase Live SMS',
          challengeToken: '',
          demoOtpCode: '',
          otpInput: '',
          secondsRemaining: 180,
          attemptsLeft: 5,
          errorMessage: null,
          statusMessage: `Real-time SMS sent to +91 ${cleanPhone}. Check the inbox on that exact phone number.`,
        }));
        showToast(`Firebase SMS OTP sent to +91 ${cleanPhone}.`);
        return;
      }

      // Priority 2: Server-side live SMS / WhatsApp / Email OTP
      const res = await apiRequest<{
        ok: boolean;
        challengeToken?: string;
        expiresInSeconds?: number;
        deliveryMode?: string;
        deliveryChannelLabel?: string;
        deliveryNote?: string;
        previewOtp?: string;
      }>('/api/auth', {
        method: 'POST',
        body: {
          action: 'customer_send_otp',
          phone: cleanPhone,
          ...(cleanEmail ? { email: cleanEmail } : {}),
        },
      });
      if (otpRequestSeqRef.current !== requestSeq) return;

      if (!res.fallback) {
        if (!res.ok || !res.data?.challengeToken) {
          setOtpState((prev) => ({
            ...prev,
            isSending: false,
            errorMessage: res.error || 'Could not send OTP right now. Please try again shortly.',
          }));
          return;
        }
        const previewCode = res.data.previewOtp || '';
        const mode = res.data.deliveryMode || (previewCode ? 'PREVIEW_FALLBACK' : 'LIVE_SMS');
        const channelLabel =
          res.data.deliveryChannelLabel || (previewCode ? 'Developer Test Mode' : 'Mobile OTP');
        const note = previewCode
          ? 'Live SMS gateway did not deliver an SMS. Configure Firebase Phone Auth or an SMS provider for real customer OTPs.'
          : res.data.deliveryNote || `Verification OTP dispatched via ${channelLabel} to +91 ${cleanPhone}.`;

        setOtpState((prev) => ({
          ...prev,
          phoneInput: cleanPhone,
          otpTargetPhone: cleanPhone,
          otpSent: true,
          isSending: false,
          resendCooldown: 30,
          deliveryMode: mode,
          deliveryChannelLabel: channelLabel,
          challengeToken: res.data?.challengeToken || '',
          demoOtpCode: previewCode,
          otpInput: '',
          secondsRemaining: res.data?.expiresInSeconds || 180,
          attemptsLeft: 5,
          errorMessage: null,
          statusMessage: note,
        }));
        // Never fire same-device browser notification or expose OTP digits in toast!
        showToast(
          previewCode
            ? `No live SMS sent for +91 ${cleanPhone} (developer test mode).`
            : `Verification OTP sent via ${channelLabel} to +91 ${cleanPhone}.`,
        );
        return;
      }

      // Static offline preview fallback (when API server is absent)
      const code = generateSixDigitOtp();
      setOtpState((prev) => ({
        ...prev,
        phoneInput: cleanPhone,
        otpTargetPhone: cleanPhone,
        otpSent: true,
        isSending: false,
        resendCooldown: 20,
        deliveryMode: 'OFFLINE_PREVIEW',
        deliveryChannelLabel: 'Offline Test Mode',
        challengeToken: '',
        demoOtpCode: code,
        otpInput: '',
        secondsRemaining: 180,
        attemptsLeft: 5,
        errorMessage: null,
        statusMessage: 'Offline preview mode — backend API unreachable. Use the collapsed Developer Test OTP option to continue locally.',
      }));
      showToast(`Offline test mode for +91 ${cleanPhone} (no real SMS sent).`);
    } catch (err) {
      if (otpRequestSeqRef.current !== requestSeq) return;
      const detail =
        err instanceof Error && err.message
          ? err.message.replace(/^Firebase:\s*/i, '').slice(0, 180)
          : '';
      setOtpState((prev) => ({
        ...prev,
        isSending: false,
        errorMessage: detail
          ? `Could not send OTP: ${detail}`
          : 'Network error while sending OTP. Please check your connection and retry.',
      }));
    }
  };

  const clearPreviousCustomerCache = useCallback(() => {
    setOrders([]);
    setPaymentTransactions([]);
    setRefundRequests([]);
    setSubscriptions([]);
    setSavedAddresses([]);
    setWishlistIds([]);
    setNotifications((prev) => prev.filter((n) => n.recipientRole !== 'CUSTOMER'));
    setActiveOrderNumber(null);
  }, []);

  const verifyMobileOtp = async (): Promise<boolean> => {
    if (otpState.isVerifying) return false;
    if (!otpState.otpSent) {
      setOtpState((prev) => ({ ...prev, errorMessage: 'Click Send Mobile OTP first.' }));
      return false;
    }
    if (otpState.secondsRemaining <= 0) {
      setOtpState((prev) => ({ ...prev, errorMessage: 'OTP expired. Please click Resend OTP.' }));
      return false;
    }
    if (otpState.attemptsLeft <= 0) {
      setOtpState((prev) => ({
        ...prev,
        errorMessage: 'Maximum attempts reached. Request a fresh OTP.',
      }));
      return false;
    }
    const entered = otpState.otpInput.trim();
    if (entered.length < 6) {
      setOtpState((prev) => ({ ...prev, errorMessage: 'Enter the full 6-digit OTP code.' }));
      return false;
    }

    const cleanPhone = normalizeIndianMobile(otpState.phoneInput);
    if (otpState.otpTargetPhone && otpState.otpTargetPhone !== cleanPhone) {
      setOtpState((prev) => ({
        ...prev,
        otpSent: false,
        otpTargetPhone: '',
        challengeToken: '',
        demoOtpCode: '',
        otpInput: '',
        errorMessage: 'Mobile number changed. Request a fresh OTP for this number.',
      }));
      resetFirebasePhoneSession();
      return false;
    }

    const switchingAccount = Boolean(session.phone && session.phone !== cleanPhone);
    const cleanName = otpState.nameInput.trim();
    const cleanEmail = otpState.emailInput.trim();
    const resolvedName = cleanName || (switchingAccount ? '' : session.name);
    const resolvedEmail = cleanEmail || (switchingAccount ? '' : session.email);

    setOtpState((prev) => ({ ...prev, isVerifying: true, errorMessage: null }));
    try {
      if (otpState.deliveryMode === 'FIREBASE_SMS') {
        const fbConfirm = await confirmFirebasePhoneOtp(cleanPhone, entered);
        if (!fbConfirm.ok) {
          const nextAttempts = Math.max(0, otpState.attemptsLeft - 1);
          setOtpState((prev) => ({
            ...prev,
            isVerifying: false,
            attemptsLeft: nextAttempts,
            errorMessage: fbConfirm.error,
          }));
          return false;
        }
        const authRes = await apiRequest<{ ok: boolean; token?: string }>('/api/auth', {
          method: 'POST',
          body: {
            action: 'customer_firebase_login',
            idToken: fbConfirm.idToken,
            phone: cleanPhone,
            name: resolvedName,
            email: resolvedEmail,
          },
        });
        if (!authRes.fallback) {
          if (!authRes.ok || !authRes.data?.token) {
            setOtpState((prev) => ({
              ...prev,
              isVerifying: false,
              errorMessage:
                authRes.error || 'Server could not verify Firebase OTP token. Ensure FIREBASE_PROJECT_ID is set.',
            }));
            return false;
          }
          if (switchingAccount && !session.isOwnerModeUnlocked) {
            clearPreviousCustomerCache();
          }
          setCustomerToken(authRes.data.token);
          void syncAuthenticatedData(authRes.data.token, 'CUSTOMER');
        } else if (switchingAccount && !session.isOwnerModeUnlocked) {
          clearPreviousCustomerCache();
        }
      } else if (otpState.challengeToken) {
        const authRes = await apiRequest<{ ok: boolean; token?: string }>('/api/auth', {
          method: 'POST',
          body: {
            action: 'customer_verify_otp',
            phone: cleanPhone,
            otpCode: entered,
            challengeToken: otpState.challengeToken,
            name: resolvedName,
            email: resolvedEmail,
          },
        });
        if (!authRes.fallback) {
          if (!authRes.ok || !authRes.data?.token) {
            const nextAttempts = Math.max(0, otpState.attemptsLeft - 1);
            setOtpState((prev) => ({
              ...prev,
              isVerifying: false,
              attemptsLeft: nextAttempts,
              errorMessage: authRes.error || 'Incorrect or expired OTP.',
            }));
            return false;
          }
          if (switchingAccount && !session.isOwnerModeUnlocked) {
            clearPreviousCustomerCache();
          }
          setCustomerToken(authRes.data.token);
          void syncAuthenticatedData(authRes.data.token, 'CUSTOMER');
        } else if (switchingAccount && !session.isOwnerModeUnlocked) {
          clearPreviousCustomerCache();
        }
      } else {
        if (entered !== otpState.demoOtpCode) {
          const nextAttempts = Math.max(0, otpState.attemptsLeft - 1);
          setOtpState((prev) => ({
            ...prev,
            isVerifying: false,
            attemptsLeft: nextAttempts,
            errorMessage: `Incorrect OTP. ${nextAttempts} attempts remaining.`,
          }));
          return false;
        }
        if (switchingAccount && !session.isOwnerModeUnlocked) {
          clearPreviousCustomerCache();
        }
      }

      setSession((prev) => ({
        ...prev,
        isVerified: true,
        phone: cleanPhone,
        name: switchingAccount ? cleanName : cleanName || prev.name,
        email: switchingAccount ? cleanEmail : cleanEmail || prev.email,
        houseNo: switchingAccount ? '' : prev.houseNo,
      }));
      setShowLoginModal(false);
      setOtpState({
        phoneInput: cleanPhone,
        otpTargetPhone: '',
        nameInput: resolvedName,
        emailInput: resolvedEmail,
        otpInput: '',
        otpSent: false,
        isSending: false,
        isVerifying: false,
        resendCooldown: 0,
        deliveryMode: '',
        deliveryChannelLabel: '',
        challengeToken: '',
        demoOtpCode: '',
        secondsRemaining: 0,
        attemptsLeft: 5,
        errorMessage: null,
        statusMessage: null,
      });
      showToast(`Mobile +91 ${cleanPhone} verified!`);
      return true;
    } catch {
      setOtpState((prev) => ({
        ...prev,
        isVerifying: false,
        errorMessage: 'Network error while verifying OTP. Please retry.',
      }));
      return false;
    }
  };

  const logoutCustomer = () => {
    otpRequestSeqRef.current += 1;
    void signOutFirebaseSession();
    setCustomerToken(null);
    setSession((prev) => ({ ...prev, isVerified: false, phone: '', name: '', email: '', houseNo: '' }));
    if (!session.isOwnerModeUnlocked) {
      clearPreviousCustomerCache();
    }
    setOtpState({
      phoneInput: '',
      otpTargetPhone: '',
      nameInput: '',
      emailInput: '',
      otpInput: '',
      otpSent: false,
      isSending: false,
      isVerifying: false,
      resendCooldown: 0,
      deliveryMode: '',
      deliveryChannelLabel: '',
      challengeToken: '',
      demoOtpCode: '',
      secondsRemaining: 0,
      attemptsLeft: 5,
      errorMessage: null,
      statusMessage: null,
    });
    showToast('Logged out. Enter a mobile number to sign in.');
  };

  const placeOrder = async (params: {
    customerName: string;
    customerEmail?: string;
    houseNo: string;
    streetLocality: string;
    pinCode: string;
    deliveryNotes: string;
    paymentMethod: PaymentMethod;
  }): Promise<Order | null> => {
    if (isPlacingOrder) return null;
    if (cart.length === 0) {
      showToast('Your cart is empty.');
      return null;
    }
    if (
      !requireCustomerLiveSession(
        needsSessionReauth
          ? 'Your login session refreshed — re-verify OTP to place your live order.'
          : 'Please verify your mobile number via OTP first.',
      )
    ) {
      return null;
    }
    if (!params.customerName.trim() || !params.houseNo.trim()) {
      showToast('Please enter your full name and house/flat number.');
      return null;
    }
    const zone = findZoneByPinOrArea(params.pinCode, params.streetLocality);
    if (!zone) {
      showToast(
        'Delivery covers all areas of Kavali only (524201, 524202, 524203, 524142).',
      );
      return null;
    }

    // Compact alphanumeric idempotency key (safe for multi-item carts under backend 90-char regex)
    const cartSig = cart
      .map((c) => `${c.productId}:${c.variantType}:${c.quantity}`)
      .sort()
      .join(',');
    const sigHash = (await sha256Hex(cartSig)).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'basket';
    const idemKey = `idem_${session.phone}_${params.pinCode}_${sigHash}_${Math.floor(Date.now() / 15000)}`;
    if (lastSubmittedIdempotencyRef.current === idemKey) {
      showToast('Order already submitted for this basket.');
      return orders[0] ?? null;
    }

    setIsPlacingOrder(true);
    try {
      const breakdown = calculateOrderBreakdown(
        cart,
        params.pinCode,
        params.streetLocality,
        appliedCoupon,
      );

      let orderNumber = '';
      let receiptNumber = '';
      let serverOrderRow: Record<string, unknown> | null = null;

      if (customerToken) {
        const apiRes = await apiRequest<{
          ok: boolean;
          order?: Record<string, unknown> | null;
          orderNumber?: string;
          receiptNumber?: string;
          totalInr?: number;
        }>('/api/orders', {
          method: 'POST',
          token: customerToken,
          body: {
            idempotencyKey: idemKey,
            customerName: params.customerName.trim(),
            customerEmail: params.customerEmail?.trim() || session.email,
            houseNo: params.houseNo.trim(),
            streetLocality: params.streetLocality.trim(),
            pinCode: params.pinCode.trim(),
            deliveryNotes: params.deliveryNotes.trim(),
            couponCode: appliedCoupon,
            paymentMethod: params.paymentMethod,
            items: cart.map((c) => ({
              productId: c.productId,
              variantType: c.variantType,
              quantity: c.quantity,
            })),
          },
        });
        if (!apiRes.fallback && !apiRes.ok) {
          showToast(apiRes.error || 'Could not place order. Check stock and address.');
          return null;
        }
        if (apiRes.ok && apiRes.data?.orderNumber) {
          orderNumber = apiRes.data.orderNumber;
          receiptNumber = apiRes.data.receiptNumber || '';
          serverOrderRow = apiRes.data.order ?? null;
        }
      }

      const finalSubtotal =
        serverOrderRow?.subtotal_inr !== undefined ? Number(serverOrderRow.subtotal_inr) : breakdown.subtotalInr;
      const finalDiscount =
        serverOrderRow?.discount_inr !== undefined ? Number(serverOrderRow.discount_inr) : breakdown.discountInr;
      const finalDeliveryFee =
        serverOrderRow?.delivery_fee_inr !== undefined
          ? Number(serverOrderRow.delivery_fee_inr)
          : breakdown.deliveryFeeInr;
      const finalTotal =
        serverOrderRow?.total_inr !== undefined ? Number(serverOrderRow.total_inr) : breakdown.totalInr;
      const finalCoupon =
        serverOrderRow?.coupon_code !== undefined ? String(serverOrderRow.coupon_code || '') : breakdown.appliedCoupon;

      const now = Date.now();
      const d = new Date(now);
      const stamp = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      if (!orderNumber) orderNumber = `VSR-${stamp}-${String(now % 10000).padStart(4, '0')}`;
      if (!receiptNumber) receiptNumber = `VSR-RCPT-${stamp}-${String(now % 100000).padStart(5, '0')}`;

      const paymentLabel = params.paymentMethod === 'UPI' ? 'Direct UPI Deep-Link' : 'Cash on Delivery';
      const paymentStatus =
        params.paymentMethod === 'UPI'
          ? 'Awaiting UPI Reference (UTR)'
          : 'Pay on Delivery (Cash / UPI QR)';

      const order: Order = {
        orderNumber,
        idempotencyKey: idemKey,
        customerName: params.customerName.trim(),
        customerPhone: session.phone,
        customerEmail: params.customerEmail?.trim() || session.email,
        houseNo: params.houseNo.trim(),
        streetLocality: params.streetLocality.trim(),
        city: 'Kavali',
        pinCode: params.pinCode.trim(),
        deliveryNotes: params.deliveryNotes.trim(),
        paymentMethod: paymentLabel,
        paymentStatus,
        orderStatus: 'PLACED',
        couponCode: finalCoupon,
        subtotalInr: finalSubtotal,
        discountInr: finalDiscount,
        deliveryFeeInr: finalDeliveryFee,
        totalInr: finalTotal,
        items: cart.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          variantLabel: item.variantLabel,
          unitPriceInr: item.unitPriceInr,
          quantity: item.quantity,
          lineTotalInr: item.unitPriceInr * item.quantity,
        })),
        timeline: [
          {
            status: 'PLACED',
            timestampMillis: now,
            note: ORDER_STATUS_META.PLACED.note,
          },
        ],
        createdAtMillis: now,
        riderName: riderProfile.name,
        riderPhone: riderProfile.phone,
        trackingCheckpoint: 'Sai Baba Temple Hub, Kavali (Order Queued)',
        etaMinutes: zone.etaMinutes,
        distanceKm: zone.distanceKm,
        deliveryProgress: ORDER_STATUS_META.PLACED.defaultProgress,
        refundStatus: 'NONE',
        receiptNumber,
      };

      const tx: PaymentTransaction = {
        id: `tx-${now}`,
        orderNumber,
        customerPhone: session.phone,
        idempotencyKey: `pay_${idemKey}`,
        method: params.paymentMethod,
        amountInr: finalTotal,
        status: 'PENDING',
        receiptNumber,
        signatureVerified: false,
        createdAtMillis: now,
      };

      // Decrement stock & emit low-stock alert if threshold crossed
      setProducts((prev) =>
        prev.map((prod) => {
          const orderedQty = cart
            .filter((c) => c.productId === prod.id)
            .reduce((acc, c) => acc + c.quantity, 0);
          if (orderedQty <= 0) return prod;
          const nextStock = Math.max(0, prod.stockQty - orderedQty);
          if (nextStock <= prod.lowStockThreshold) {
            pushInAppNotification({
              recipientRole: 'OWNER',
              recipientContact: VSR_CONSTANTS.PHONE_TEN_DIGITS,
              eventType: 'LOW_STOCK_ALERT',
              title: `Low Stock Alert: ${prod.name}`,
              message: `${prod.name} batch is down to ${nextStock} pack(s) (threshold ${prod.lowStockThreshold}).`,
            });
          }
          return { ...prod, stockQty: nextStock };
        }),
      );

      lastSubmittedIdempotencyRef.current = idemKey;
      setOrders((prev) => [order, ...prev]);
      setPaymentTransactions((prev) => [tx, ...prev]);
      setActiveOrderNumber(order.orderNumber);
      // For UPI orders, keep Track page payment/UTR panel unobstructed instead of popping invoice modal over it
      if (params.paymentMethod === 'COD') {
        setInvoiceOrder(order);
      }
      setSession((prev) => ({
        ...prev,
        name: params.customerName.trim(),
        email: params.customerEmail?.trim() || prev.email,
        houseNo: params.houseNo.trim(),
        streetLocality: params.streetLocality.trim(),
        pinCode: params.pinCode.trim(),
      }));
      setCart([]);
      setAppliedCoupon('');
      setCouponInput('');
      setIsCartDrawerOpen(false);

      pushInAppNotification({
        recipientRole: 'CUSTOMER',
        recipientContact: session.phone,
        eventType: 'ORDER_CONFIRMED',
        title: `Order ${orderNumber} Confirmed`,
        message: `Your fresh dairy order of ₹${finalTotal} (${paymentLabel}) is queued for delivery (${zone.deliveryWindow}).`,
      });

      if (params.paymentMethod === 'UPI') {
        showToast(
          isMobileDevice()
            ? `Order ${order.orderNumber} placed! Complete UPI payment and enter your 12-digit UTR.`
            : `Order ${order.orderNumber} placed! Pay ₹${finalTotal} to ${VSR_CONSTANTS.UPI_ID} & enter your UTR below.`,
        );
        if (isMobileDevice()) {
          openUpiPayment(order.totalInr, order.orderNumber);
        }
      } else {
        showToast(`Order ${order.orderNumber} placed! Branded invoice ready.`);
      }

      return order;
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const submitUpiUtr = async (
    orderNumber: string,
    rawUtr: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (apiConnected && !customerToken && !adminToken) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to submit a UPI reference.');
      return { ok: false, error: 'Mobile OTP session required. Please verify OTP and retry.' };
    }
    const utr = rawUtr.trim().toUpperCase();
    if (!/^[A-Z0-9]{10,22}$/.test(utr)) {
      return { ok: false, error: 'Enter a valid 10–22 character UPI Reference / UTR ID.' };
    }
    const dupTx = paymentTransactions.find(
      (t) => t.utrNumber === utr && t.orderNumber !== orderNumber,
    );
    if (dupTx) {
      return { ok: false, error: `UTR ${utr} is already linked to ${dupTx.orderNumber}.` };
    }

    let finalStatus: PaymentTransaction['status'] = 'UTR_SUBMITTED';
    if (customerToken || adminToken) {
      const res = await apiRequest<{ ok: boolean; status?: PaymentTransaction['status'] }>('/api/payments', {
        method: 'POST',
        token: adminToken || customerToken,
        body: { action: 'verify_upi_utr', orderNumber, utrNumber: utr },
      });
      if (!res.fallback && !res.ok) {
        return { ok: false, error: res.error || 'Could not submit UTR.' };
      }
      if (res.data?.status === 'VERIFIED') finalStatus = 'VERIFIED';
    }

    const matchedOrder = orders.find((o) => o.orderNumber === orderNumber);
    setPaymentTransactions((prev) => {
      const exists = prev.some((t) => t.orderNumber === orderNumber);
      if (exists) {
        return prev.map((t) =>
          t.orderNumber === orderNumber
            ? {
                ...t,
                utrNumber: utr,
                status: finalStatus,
                signatureVerified: finalStatus === 'VERIFIED',
                failureReason: '',
                verifiedAtMillis: finalStatus === 'VERIFIED' ? Date.now() : undefined,
              }
            : t,
        );
      }
      return [
        {
          id: `tx-${Date.now()}`,
          orderNumber,
          customerPhone: matchedOrder?.customerPhone || session.phone,
          idempotencyKey: `pay_${orderNumber}`,
          method: 'UPI',
          amountInr: matchedOrder?.totalInr || 0,
          utrNumber: utr,
          status: finalStatus,
          receiptNumber: matchedOrder?.receiptNumber || '',
          signatureVerified: finalStatus === 'VERIFIED',
          failureReason: '',
          verifiedAtMillis: finalStatus === 'VERIFIED' ? Date.now() : undefined,
          createdAtMillis: Date.now(),
        },
        ...prev,
      ];
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? {
              ...o,
              utrNumber: utr,
              paymentStatus:
                finalStatus === 'VERIFIED'
                  ? `Paid via UPI (Verified • ${utr})`
                  : `UTR Submitted (${utr} • Awaiting Check)`,
            }
          : o,
      ),
    );
    showToast(
      finalStatus === 'VERIFIED'
        ? `UPI payment verified for ${orderNumber} (UTR ${utr}).`
        : `UPI Reference ${utr} submitted for ${orderNumber}. Owner will confirm shortly.`,
    );
    return { ok: true };
  };

  const adminVerifyUpi = async (
    orderNumber: string,
    rawUtr?: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!requireAdminLiveSession('Unlock Owner Admin Console to verify UPI payments.')) {
      return { ok: false, error: 'Admin authentication required.' };
    }
    const existingTx = paymentTransactions.find((t) => t.orderNumber === orderNumber);
    const utr = (rawUtr || existingTx?.utrNumber || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10,22}$/.test(utr)) {
      return { ok: false, error: 'A valid 10–22 character UTR is required before confirming UPI credit.' };
    }
    const dupTx = paymentTransactions.find(
      (t) => t.utrNumber === utr && t.orderNumber !== orderNumber,
    );
    if (dupTx) {
      return { ok: false, error: `UTR ${utr} is already linked to ${dupTx.orderNumber}.` };
    }

    if (adminToken) {
      const res = await apiRequest<{ ok: boolean }>('/api/payments', {
        method: 'POST',
        token: adminToken,
        body: { action: 'admin_verify_upi', orderNumber, utrNumber: utr },
      });
      if (!res.fallback && !res.ok) {
        return { ok: false, error: res.error || 'Could not verify UPI credit.' };
      }
    }

    const matchedOrder = orders.find((o) => o.orderNumber === orderNumber);
    setPaymentTransactions((prev) => {
      const exists = prev.some((t) => t.orderNumber === orderNumber);
      if (exists) {
        return prev.map((t) =>
          t.orderNumber === orderNumber
            ? {
                ...t,
                utrNumber: utr,
                status: 'VERIFIED',
                signatureVerified: true,
                failureReason: '',
                verifiedAtMillis: Date.now(),
              }
            : t,
        );
      }
      return [
        {
          id: `tx-${Date.now()}`,
          orderNumber,
          customerPhone: matchedOrder?.customerPhone || '',
          idempotencyKey: `pay_${orderNumber}`,
          method: 'UPI',
          amountInr: matchedOrder?.totalInr || 0,
          utrNumber: utr,
          status: 'VERIFIED',
          receiptNumber: matchedOrder?.receiptNumber || '',
          signatureVerified: true,
          failureReason: '',
          verifiedAtMillis: Date.now(),
          createdAtMillis: Date.now(),
        },
        ...prev,
      ];
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? { ...o, utrNumber: utr, paymentStatus: `Paid via UPI (Verified • ${utr})` }
          : o,
      ),
    );
    showToast(`Confirmed UPI credit for ${orderNumber} (UTR ${utr}).`);
    return { ok: true };
  };

  const payOrderWithRazorpay = async (
    order: Order,
  ): Promise<{ ok: boolean; error?: string; dismissed?: boolean }> => {
    const authToken = adminToken || customerToken;
    if (!authToken) {
      requireCustomerLiveSession('Please verify your mobile OTP to pay online via Razorpay.');
      return { ok: false, error: 'Mobile OTP verification required.' };
    }

    const createRes = await apiRequest<{
      ok: boolean;
      keyId: string;
      razorpayOrderId: string;
      amountPaise: number;
      currency: string;
      orderNumber: string;
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
    }>('/api/payments', {
      method: 'POST',
      token: authToken,
      body: { action: 'create_razorpay_order', orderNumber: order.orderNumber },
    });

    if (createRes.fallback || !createRes.ok || !createRes.data?.razorpayOrderId || !createRes.data?.keyId) {
      const msg =
        createRes.error ||
        'Online Razorpay checkout is not available right now. Please use Direct UPI QR or Cash on Delivery.';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const launch = await openRazorpayCheckout({
      keyId: createRes.data.keyId,
      razorpayOrderId: createRes.data.razorpayOrderId,
      amountPaise: createRes.data.amountPaise,
      currency: createRes.data.currency || 'INR',
      orderNumber: order.orderNumber,
      brandName: VSR_CONSTANTS.BRAND_NAME,
      description: `Fresh Buffalo Dairy Order ${order.orderNumber}`,
      customerName: createRes.data.customerName || order.customerName,
      customerPhone: createRes.data.customerPhone || order.customerPhone,
      customerEmail: createRes.data.customerEmail || session.email || undefined,
    });

    if (launch.status === 'DISMISSED') {
      showToast('Razorpay window closed before completing payment.');
      return { ok: false, dismissed: true };
    }

    if (launch.status === 'FAILED') {
      await markPaymentFailed(order.orderNumber, launch.reason);
      return { ok: false, error: launch.reason };
    }

    const verifyRes = await apiRequest<{
      ok: boolean;
      status?: string;
      utrNumber?: string;
      signatureVerified?: boolean;
    }>('/api/payments', {
      method: 'POST',
      token: authToken,
      body: {
        action: 'verify_razorpay_payment',
        orderNumber: order.orderNumber,
        razorpayOrderId: launch.payload.razorpay_order_id,
        razorpayPaymentId: launch.payload.razorpay_payment_id,
        razorpaySignature: launch.payload.razorpay_signature,
      },
    });

    if (verifyRes.fallback || !verifyRes.ok) {
      const msg =
        verifyRes.error ||
        'Payment completed in gateway, awaiting confirmation. Tap Refresh Status in a moment.';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const payId = verifyRes.data?.utrNumber || launch.payload.razorpay_payment_id;
    setPaymentTransactions((prev) => {
      const exists = prev.some((t) => t.orderNumber === order.orderNumber);
      if (exists) {
        return prev.map((t) =>
          t.orderNumber === order.orderNumber
            ? {
                ...t,
                method: 'UPI',
                utrNumber: payId,
                status: 'VERIFIED',
                signatureVerified: true,
                failureReason: '',
                verifiedAtMillis: Date.now(),
              }
            : t,
        );
      }
      return [
        {
          id: `tx-${Date.now()}`,
          orderNumber: order.orderNumber,
          customerPhone: order.customerPhone,
          idempotencyKey: `pay_${order.orderNumber}`,
          method: 'UPI',
          amountInr: order.totalInr,
          utrNumber: payId,
          status: 'VERIFIED',
          receiptNumber: order.receiptNumber || '',
          signatureVerified: true,
          failureReason: '',
          verifiedAtMillis: Date.now(),
          createdAtMillis: Date.now(),
        },
        ...prev,
      ];
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === order.orderNumber
          ? {
              ...o,
              utrNumber: payId,
              paymentStatus: `Paid via Online Gateway (Verified • ${payId})`,
            }
          : o,
      ),
    );
    showToast(`Payment verified instantly for ${order.orderNumber} (${payId})!`);
    void syncAuthenticatedData(authToken, adminToken ? 'ADMIN' : 'CUSTOMER');
    return { ok: true };
  };

  const markPaymentFailed = async (orderNumber: string, reason: string) => {
    if (apiConnected && !customerToken && !adminToken) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to report a failed payment.');
      return;
    }
    if (customerToken || adminToken) {
      const res = await apiRequest('/api/payments', {
        method: 'POST',
        token: adminToken || customerToken,
        body: { action: 'mark_failed', orderNumber, failureReason: reason },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not update payment status.');
        return;
      }
    }
    const matchedOrder = orders.find((o) => o.orderNumber === orderNumber);
    setPaymentTransactions((prev) => {
      const exists = prev.some((t) => t.orderNumber === orderNumber);
      if (exists) {
        return prev.map((t) =>
          t.orderNumber === orderNumber
            ? { ...t, status: 'FAILED', failureReason: reason, signatureVerified: false, verifiedAtMillis: undefined }
            : t,
        );
      }
      return [
        {
          id: `tx-${Date.now()}`,
          orderNumber,
          customerPhone: matchedOrder?.customerPhone || session.phone,
          idempotencyKey: `pay_${orderNumber}`,
          method: 'UPI',
          amountInr: matchedOrder?.totalInr || 0,
          status: 'FAILED',
          receiptNumber: matchedOrder?.receiptNumber || '',
          signatureVerified: false,
          failureReason: reason,
          createdAtMillis: Date.now(),
        },
        ...prev,
      ];
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? { ...o, paymentStatus: 'Payment Failed (Retry Required)' }
          : o,
      ),
    );
    showToast('Payment marked failed — retry via UPI or switch to COD.');
  };

  const switchOrderToCod = async (orderNumber: string): Promise<{ ok: boolean; error?: string }> => {
    if (apiConnected && !customerToken && !adminToken) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to switch payment to Cash on Delivery.');
      return { ok: false, error: 'Mobile OTP session required.' };
    }
    const targetOrder = orders.find((o) => o.orderNumber === orderNumber);
    const targetTx = paymentTransactions.find((t) => t.orderNumber === orderNumber);
    if (!targetOrder) return { ok: false, error: 'Order not found.' };
    if (targetTx?.status === 'VERIFIED' || targetOrder.paymentStatus.includes('Verified')) {
      return { ok: false, error: 'Already verified UPI payment cannot be switched to COD.' };
    }
    if (targetOrder.orderStatus === 'DELIVERED' || targetOrder.orderStatus === 'CANCELLED') {
      return { ok: false, error: 'Payment method cannot be changed for delivered or cancelled orders.' };
    }

    if (customerToken || adminToken) {
      const res = await apiRequest('/api/payments', {
        method: 'POST',
        token: adminToken || customerToken,
        body: { action: 'switch_to_cod', orderNumber },
      });
      if (!res.fallback && !res.ok) {
        const msg = res.error || 'Could not switch payment to Cash on Delivery.';
        showToast(msg);
        return { ok: false, error: msg };
      }
    }

    setPaymentTransactions((prev) =>
      prev.map((t) =>
        t.orderNumber === orderNumber
          ? {
              ...t,
              method: 'COD',
              status: 'PENDING',
              utrNumber: undefined,
              failureReason: '',
              signatureVerified: false,
              verifiedAtMillis: undefined,
            }
          : t,
      ),
    );
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? {
              ...o,
              paymentMethod: 'Cash on Delivery',
              paymentStatus: 'Pay on Delivery (Cash / UPI QR)',
              utrNumber: undefined,
              timeline: [
                ...o.timeline,
                {
                  status: o.orderStatus,
                  timestampMillis: Date.now(),
                  note: 'Payment method switched from UPI to Cash on Delivery',
                },
              ],
            }
          : o,
      ),
    );
    showToast(`Order ${orderNumber} switched to Cash on Delivery.`);
    return { ok: true };
  };

  const requestOrderCancellation = async (orderNumber: string, reason: string): Promise<boolean> => {
    if (apiConnected && !customerToken && !adminToken) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to cancel this order.');
      return false;
    }
    const cleanReason = reason.trim() || 'Customer requested cancellation';
    const target = orders.find((o) => o.orderNumber === orderNumber);
    if (!target || target.orderStatus === 'DELIVERED' || target.orderStatus === 'CANCELLED') {
      showToast('This order can no longer be cancelled.');
      return false;
    }

    if (customerToken || adminToken) {
      const res = await apiRequest('/api/orders', {
        method: 'PATCH',
        token: adminToken || customerToken,
        body: { action: 'request_cancellation', orderNumber, reason: cleanReason },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not cancel order.');
        return false;
      }
    }

    const targetTx = paymentTransactions.find((t) => t.orderNumber === orderNumber);
    const needsRefund =
      targetTx?.status === 'VERIFIED' ||
      target.paymentStatus === 'Paid / Settled' ||
      target.paymentStatus.startsWith('Paid via UPI (Verified');
    const nextRefundStatus = needsRefund ? 'REQUESTED' : 'NONE';

    // Restore local batch stock for cancelled items
    setProducts((prev) =>
      prev.map((prod) => {
        const restoreQty = target.items
          .filter((it) => it.productId === prod.id)
          .reduce((sum, it) => sum + it.quantity, 0);
        if (restoreQty <= 0) return prod;
        return { ...prod, stockQty: prod.stockQty + restoreQty };
      }),
    );

    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? {
              ...o,
              orderStatus: 'CANCELLED',
              cancellationReason: cleanReason,
              refundStatus: nextRefundStatus,
              trackingCheckpoint: 'Order cancelled',
              etaMinutes: 0,
              distanceKm: 0,
              deliveryProgress: 0,
              timeline: [
                ...o.timeline,
                {
                  status: 'CANCELLED',
                  timestampMillis: Date.now(),
                  note: `Cancelled: ${cleanReason}`,
                },
              ],
            }
          : o,
      ),
    );

    if (needsRefund) {
      const refund: RefundRequest = {
        id: `ref-${Date.now()}`,
        orderNumber,
        customerPhone: target.customerPhone,
        amountInr: target.totalInr,
        reason: cleanReason,
        status: 'REQUESTED',
        createdAtMillis: Date.now(),
      };
      setRefundRequests((prev) => [refund, ...prev]);
    }

    pushInAppNotification({
      recipientRole: 'OWNER',
      recipientContact: VSR_CONSTANTS.PHONE_TEN_DIGITS,
      eventType: 'ORDER_CANCELLED',
      title: `Order ${orderNumber} Cancelled`,
      message: `${target.customerName} cancelled ${orderNumber}. Reason: ${cleanReason}.`,
    });

    showToast(
      needsRefund
        ? `Order ${orderNumber} cancelled & refund request ₹${target.totalInr} logged.`
        : `Order ${orderNumber} cancelled.`,
    );
    return true;
  };

  const decideRefundRequest = async (
    orderNumber: string,
    decision: 'APPROVED' | 'PROCESSED' | 'REJECTED',
    adminNote: string,
  ) => {
    if (!requireAdminLiveSession('Unlock Owner Admin Console to decide refund requests.')) {
      return;
    }
    if (adminToken) {
      const res = await apiRequest('/api/orders', {
        method: 'PATCH',
        token: adminToken,
        body: { action: 'decide_refund', orderNumber, decision, adminNote },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not update refund request.');
        return;
      }
    }
    setRefundRequests((prev) =>
      prev.map((r) => (r.orderNumber === orderNumber ? { ...r, status: decision, adminNote } : r)),
    );
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? {
              ...o,
              refundStatus: decision,
              paymentStatus: decision === 'PROCESSED' ? 'Refunded' : o.paymentStatus,
            }
          : o,
      ),
    );
    if (decision === 'PROCESSED') {
      setPaymentTransactions((prev) =>
        prev.map((t) => (t.orderNumber === orderNumber ? { ...t, status: 'REFUNDED' } : t)),
      );
    }
    showToast(`Refund for ${orderNumber} marked ${decision}.`);
  };

  const createSubscription = async (params: {
    product: DairyProduct;
    variantType: VariantType;
    quantity: number;
    frequency: SubscriptionFrequency;
    slot: DeliverySlot;
    startDate: string;
    customerName: string;
    houseNo: string;
    streetLocality: string;
    pinCode: string;
  }): Promise<DairySubscription | null> => {
    if (
      !requireCustomerLiveSession(
        needsSessionReauth
          ? 'Please re-verify your mobile OTP to activate a live dairy subscription.'
          : 'Please verify your mobile number via OTP to start a dairy subscription.',
      )
    ) {
      return null;
    }
    if (!params.houseNo.trim() || !findZoneByPinOrArea(params.pinCode, params.streetLocality)) {
      showToast('Enter your house number and a valid Kavali PIN code (524201, 524202, 524203, 524142).');
      return null;
    }

    let serverSub: Record<string, unknown> | null = null;
    if (customerToken) {
      const apiRes = await apiRequest<{
        ok: boolean;
        subscription?: Record<string, unknown>;
      }>('/api/subscriptions', {
        method: 'POST',
        token: customerToken,
        body: {
          productId: params.product.id,
          variantType: params.variantType,
          quantity: params.quantity,
          frequency: params.frequency,
          slot: params.slot,
          startDate: params.startDate,
          customerName: params.customerName,
          houseNo: params.houseNo,
          streetLocality: params.streetLocality,
          pinCode: params.pinCode,
        },
      });
      if (!apiRes.fallback && !apiRes.ok) {
        showToast(apiRes.error || 'Could not create subscription.');
        return null;
      }
      serverSub = apiRes.data?.subscription ?? null;
    }

    const startDt = new Date(`${params.startDate}T00:00:00Z`);
    const renewalDays = params.frequency === 'WEEKLY' ? 7 : 30;
    const computedRenewalDt = new Date(startDt.getTime() + renewalDays * 86400_000);
    const nextRenewalDate = Number.isNaN(computedRenewalDt.getTime())
      ? params.startDate
      : computedRenewalDt.toISOString().slice(0, 10);

    const sub: DairySubscription = {
      id: serverSub?.id ? String(serverSub.id) : `sub-${Date.now()}`,
      subscriptionCode: serverSub?.subscription_code
        ? String(serverSub.subscription_code)
        : `SUB-${String(Math.floor(100000 + Math.random() * 900000))}`,
      customerPhone: session.phone,
      customerName: params.customerName.trim() || session.name || 'Subscriber',
      productId: params.product.id,
      productName: params.product.name,
      variantType: params.variantType,
      variantLabel: productLabelFor(params.product, params.variantType),
      unitPriceInr:
        serverSub?.unit_price_inr !== undefined
          ? Number(serverSub.unit_price_inr)
          : productPriceFor(params.product, params.variantType),
      quantity: Math.max(1, params.quantity),
      frequency: params.frequency,
      slot: params.slot,
      houseNo: params.houseNo.trim(),
      streetLocality: params.streetLocality.trim(),
      pinCode: params.pinCode.trim(),
      status: 'ACTIVE',
      startDate: serverSub?.start_date ? String(serverSub.start_date) : params.startDate,
      nextDeliveryDate: serverSub?.next_delivery_date
        ? String(serverSub.next_delivery_date)
        : params.startDate,
      nextRenewalDate: serverSub?.next_renewal_date
        ? String(serverSub.next_renewal_date)
        : nextRenewalDate,
      skippedDates: [],
      reminderSent: false,
      createdAtMillis: Date.now(),
    };

    setSubscriptions((prev) => [sub, ...prev]);
    pushInAppNotification({
      recipientRole: 'CUSTOMER',
      recipientContact: session.phone,
      eventType: 'SUBSCRIPTION_CREATED',
      title: `Subscription ${sub.subscriptionCode} Active`,
      message: `${sub.productName} (${sub.variantLabel} × ${sub.quantity}) — ${sub.frequency} (${sub.slot} slot).`,
    });
    showToast(`Subscription ${sub.subscriptionCode} activated!`);
    return sub;
  };

  const updateSubscriptionAction = async (
    id: string,
    action: 'PAUSE' | 'RESUME' | 'CANCEL' | 'SKIP_NEXT' | 'UPDATE_QTY' | 'SEND_RENEWAL_REMINDER',
    quantity?: number,
  ) => {
    if (action === 'SEND_RENEWAL_REMINDER') {
      if (!requireAdminLiveSession('Unlock Owner Admin Console to send renewal reminders.')) return;
    } else if (apiConnected && !customerToken && !adminToken) {
      requireCustomerLiveSession('Please re-verify your mobile OTP to manage your subscription.');
      return;
    }
    if (customerToken || adminToken) {
      const res = await apiRequest('/api/subscriptions', {
        method: 'PATCH',
        token: adminToken || customerToken,
        body: { id, action, quantity },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not update subscription.');
        return;
      }
    }

    setSubscriptions((prev) =>
      prev.map((sub) => {
        if (sub.id !== id) return sub;
        if (action === 'PAUSE') return { ...sub, status: 'PAUSED' };
        if (action === 'RESUME') return { ...sub, status: 'ACTIVE' };
        if (action === 'CANCEL') return { ...sub, status: 'CANCELLED' };
        if (action === 'UPDATE_QTY') return { ...sub, quantity: Math.max(1, quantity || 1) };
        if (action === 'SKIP_NEXT') {
          const dt = new Date(`${sub.nextDeliveryDate}T00:00:00Z`);
          dt.setUTCDate(dt.getUTCDate() + 1);
          const nextIso = Number.isNaN(dt.getTime()) ? sub.nextDeliveryDate : dt.toISOString().slice(0, 10);
          return {
            ...sub,
            skippedDates: [...sub.skippedDates, sub.nextDeliveryDate],
            nextDeliveryDate: nextIso,
          };
        }
        if (action === 'SEND_RENEWAL_REMINDER') {
          pushInAppNotification({
            recipientRole: 'CUSTOMER',
            recipientContact: sub.customerPhone,
            eventType: 'SUBSCRIPTION_RENEWAL_REMINDER',
            title: `Renewal Reminder: ${sub.subscriptionCode}`,
            message: `Your ${sub.productName} (${sub.variantLabel}) plan renews on ${sub.nextRenewalDate}.`,
          });
          return { ...sub, reminderSent: true };
        }
        return sub;
      }),
    );

    const msgMap: Record<typeof action, string> = {
      PAUSE: 'Subscription paused.',
      RESUME: 'Subscription resumed!',
      CANCEL: 'Subscription cancelled.',
      SKIP_NEXT: 'Skipped next delivery date.',
      UPDATE_QTY: 'Subscription quantity updated.',
      SEND_RENEWAL_REMINDER: 'Subscription renewal reminder dispatched.',
    };
    showToast(msgMap[action]);
  };

  const markNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (customerToken) {
      await apiRequest('/api/customer', {
        method: 'POST',
        token: customerToken,
        body: { action: 'mark_notifications_read' },
      });
    }
  };

  const unreadNotificationCount = useMemo(() => {
    if (session.isOwnerModeUnlocked) {
      return notifications.filter((n) => !n.isRead).length;
    }
    if (!session.isVerified || !session.phone) return 0;
    return notifications.filter(
      (n) => !n.isRead && n.recipientRole === 'CUSTOMER' && n.recipientContact === session.phone,
    ).length;
  }, [notifications, session.isOwnerModeUnlocked, session.isVerified, session.phone]);

  const updateRiderProfile = (name: string, phone: string) => {
    setRiderProfile({
      name: name.trim() || VSR_CONSTANTS.DEFAULT_RIDER_NAME,
      phone: phone.trim() || VSR_CONSTANTS.DEFAULT_RIDER_PHONE,
    });
    showToast('Rider profile updated.');
  };

  const assignOrderRider = async (orderNumber: string, rName: string, rPhone: string) => {
    if (!requireAdminLiveSession('Unlock Owner/Rider Admin access to assign a rider.')) {
      return;
    }
    if (adminToken) {
      const res = await apiRequest('/api/orders', {
        method: 'PATCH',
        token: adminToken,
        body: { action: 'assign_rider', orderNumber, riderName: rName, riderPhone: rPhone },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not assign rider.');
        return;
      }
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? { ...o, riderName: rName.trim(), riderPhone: rPhone.trim() }
          : o,
      ),
    );
    showToast(`Assigned ${rName} to ${orderNumber}.`);
  };

  const updateRiderCheckpoint = async (
    orderNumber: string,
    checkpoint: string,
    distanceKm: number,
    etaMinutes: number,
    progress: number,
    coords?: { lat: number; lng: number },
  ) => {
    if (!requireAdminLiveSession('Unlock Owner/Rider Admin access inside the Rider Console to broadcast live checkpoints.')) {
      return;
    }
    const cleanCheckpoint = checkpoint.trim();
    if (!cleanCheckpoint) {
      showToast('Checkpoint message cannot be empty.');
      return;
    }
    const targetOrder = orders.find((o) => o.orderNumber === orderNumber);
    const activeRiderName = targetOrder?.riderName?.trim() || riderProfile.name;
    const activeRiderPhone = targetOrder?.riderPhone?.trim() || riderProfile.phone;

    if (adminToken) {
      const res = await apiRequest('/api/orders', {
        method: 'PATCH',
        token: adminToken,
        body: {
          action: 'rider_checkpoint',
          orderNumber,
          checkpoint: cleanCheckpoint,
          distanceKm,
          etaMinutes,
          progress,
          riderName: activeRiderName,
          riderPhone: activeRiderPhone,
          riderLat: coords?.lat,
          riderLng: coords?.lng,
        },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not save rider checkpoint.');
        return;
      }
    }

    setOrders((prev) =>
      prev.map((order) => {
        if (order.orderNumber !== orderNumber) return order;
        const targetStatus: OrderStatus =
          ORDER_STATUS_META[order.orderStatus].stepIndex < ORDER_STATUS_META.OUT_FOR_DELIVERY.stepIndex
            ? 'OUT_FOR_DELIVERY'
            : order.orderStatus;
        const note = `${cleanCheckpoint} (${distanceKm.toFixed(1)} km away • ETA ${etaMinutes} min)`;
        const step = { status: targetStatus, timestampMillis: Date.now(), note };
        return {
          ...order,
          orderStatus: targetStatus,
          riderName: order.riderName?.trim() || riderProfile.name,
          riderPhone: order.riderPhone?.trim() || riderProfile.phone,
          trackingCheckpoint: cleanCheckpoint,
          distanceKm: Math.max(0, distanceKm),
          etaMinutes: Math.max(0, etaMinutes),
          deliveryProgress: Math.min(0.98, Math.max(0, progress)),
          riderLat: coords?.lat ?? order.riderLat,
          riderLng: coords?.lng ?? order.riderLng,
          timeline: [...order.timeline, step],
        };
      }),
    );
    showToast(`Live tracking updated: ${cleanCheckpoint}`);
  };

  const advanceOrderStatus = async (orderNumber: string, nextStatus: OrderStatus) => {
    if (!requireAdminLiveSession('Unlock Owner/Rider Admin access to update order delivery stage.')) {
      return;
    }
    const existingOrder = orders.find((o) => o.orderNumber === orderNumber);
    if (!existingOrder) {
      showToast('Order not found.');
      return;
    }

    let serverPaymentStatus: string | undefined;
    let paymentUnverifiedWarning = false;

    if (adminToken) {
      const res = await apiRequest<{
        ok: boolean;
        paymentStatus?: string;
        paymentUnverifiedWarning?: boolean;
      }>('/api/orders', {
        method: 'PATCH',
        token: adminToken,
        body: { action: 'advance_status', orderNumber, nextStatus },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not update order status.');
        return;
      }
      serverPaymentStatus = res.data?.paymentStatus;
      paymentUnverifiedWarning = Boolean(res.data?.paymentUnverifiedWarning);
    }

    const zone = findZoneByPinOrArea(existingOrder.pinCode, existingOrder.streetLocality);
    const baseDist = Math.max(1, zone?.distanceKm ?? existingOrder.distanceKm);
    const baseEta = Math.max(10, zone?.etaMinutes ?? existingOrder.etaMinutes);

    let checkpoint = existingOrder.trackingCheckpoint;
    let nextDist = existingOrder.distanceKm;
    let nextEta = existingOrder.etaMinutes;
    const nextProgress = ORDER_STATUS_META[nextStatus].defaultProgress;

    switch (nextStatus) {
      case 'PLACED':
        checkpoint = 'Sai Baba Temple Hub, Kavali';
        nextDist = baseDist;
        nextEta = baseEta;
        break;
      case 'CONFIRMED':
        checkpoint = `Confirmed by ${VSR_CONSTANTS.OWNER_NAME} • Preparing batch`;
        nextDist = baseDist;
        nextEta = Math.max(5, baseEta - 2);
        break;
      case 'PACKED':
        checkpoint = 'Chilled & Sealed at Sai Baba Temple Hub';
        nextDist = baseDist;
        nextEta = Math.max(4, Math.round(baseEta * 0.75));
        break;
      case 'OUT_FOR_DELIVERY':
        checkpoint = `Rider ${existingOrder.riderName || riderProfile.name} en route to ${existingOrder.streetLocality}`;
        nextDist = Math.round(baseDist * 0.45 * 10) / 10;
        nextEta = Math.max(3, Math.round(baseEta * 0.4));
        break;
      case 'DELIVERED':
        checkpoint = `Delivered at ${existingOrder.houseNo}, ${existingOrder.streetLocality}`;
        nextDist = 0;
        nextEta = 0;
        break;
      case 'CANCELLED':
        checkpoint = 'Order cancelled';
        nextDist = 0;
        nextEta = 0;
        break;
    }

    const isCodOrder = !existingOrder.paymentMethod.toLowerCase().includes('upi');
    const existingTx = paymentTransactions.find((t) => t.orderNumber === orderNumber);
    const isUpiVerified =
      existingTx?.status === 'VERIFIED' || existingOrder.paymentStatus.includes('Verified');

    let nextPaymentStatus = serverPaymentStatus || existingOrder.paymentStatus;
    if (nextStatus === 'DELIVERED' && !serverPaymentStatus) {
      if (isCodOrder) {
        nextPaymentStatus = 'Paid / Settled';
      } else if (!isUpiVerified) {
        paymentUnverifiedWarning = true;
      }
    }

    const step = {
      status: nextStatus,
      timestampMillis: Date.now(),
      note: ORDER_STATUS_META[nextStatus].note,
    };
    const updatedOrder: Order = {
      ...existingOrder,
      orderStatus: nextStatus,
      paymentStatus: nextPaymentStatus,
      trackingCheckpoint: checkpoint,
      distanceKm: nextDist,
      etaMinutes: nextEta,
      deliveryProgress: nextProgress,
      timeline: [...existingOrder.timeline, step],
    };

    setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? updatedOrder : o)));

    if (nextStatus === 'DELIVERED' && isCodOrder) {
      setPaymentTransactions((prev) =>
        prev.map((t) =>
          t.orderNumber === orderNumber
            ? { ...t, status: 'VERIFIED', verifiedAtMillis: Date.now() }
            : t,
        ),
      );
    }

    if (nextStatus === 'CANCELLED' && existingOrder.orderStatus !== 'CANCELLED') {
      setProducts((prev) =>
        prev.map((prod) => {
          const restoreQty = existingOrder.items
            .filter((it) => it.productId === prod.id)
            .reduce((sum, it) => sum + it.quantity, 0);
          return restoreQty > 0 ? { ...prod, stockQty: prod.stockQty + restoreQty } : prod;
        }),
      );
    }

    if (nextStatus === 'DELIVERED') {
      setDeliveredAlertOrder(updatedOrder);
      void notifyBrowserDelivered(updatedOrder);
      pushInAppNotification({
        recipientRole: 'CUSTOMER',
        recipientContact: updatedOrder.customerPhone,
        eventType: 'ORDER_DELIVERED',
        title: `Order ${updatedOrder.orderNumber} Delivered!`,
        message: `${VSR_CONSTANTS.THANK_YOU_MESSAGE} Delivered fresh by ${updatedOrder.riderName}.`,
      });
      pushInAppNotification({
        recipientRole: 'OWNER',
        recipientContact: VSR_CONSTANTS.PHONE_TEN_DIGITS,
        eventType: 'OWNER_DELIVERY_ALERT',
        title: `Order ${updatedOrder.orderNumber} Delivered (₹${updatedOrder.totalInr})`,
        message: `Delivered to ${updatedOrder.customerName} by ${updatedOrder.riderName}. Payment: ${updatedOrder.paymentStatus}.`,
      });
      showToast(
        paymentUnverifiedWarning
          ? `Order ${orderNumber} marked delivered — reminder: UPI payment is still pending owner verification.`
          : `Order ${orderNumber} delivered! Customer & ${VSR_CONSTANTS.OWNER_NAME} notified.`,
      );
    } else {
      showToast(`Order ${orderNumber} updated to ${ORDER_STATUS_META[nextStatus].label}.`);
    }
  };

  const submitEnquiry = async (params: {
    customerName: string;
    phone: string;
    category: string;
    orderNumber: string;
    message: string;
  }): Promise<boolean> => {
    if (!params.customerName.trim() || !isValidIndianMobile(params.phone) || !params.message.trim()) {
      showToast('Please enter your name, valid 10-digit mobile, and message.');
      return false;
    }

    let createdId = `${Date.now()}`;
    let ref = `ENQ-${String(Date.now() % 100000).padStart(5, '0')}`;

    const apiRes = await apiRequest<{
      ok: boolean;
      referenceCode?: string;
      enquiry?: { id?: string; reference_code?: string };
    }>('/api/customer', {
      method: 'POST',
      body: {
        action: 'submit_enquiry',
        customerName: params.customerName.trim(),
        phone: normalizeIndianMobile(params.phone),
        category: params.category,
        orderNumber: params.orderNumber.trim(),
        message: params.message.trim(),
      },
    });
    if (!apiRes.fallback) {
      if (!apiRes.ok) {
        showToast(apiRes.error || 'Could not submit enquiry.');
        return false;
      }
      if (apiRes.data?.enquiry?.id) createdId = apiRes.data.enquiry.id;
      if (apiRes.data?.referenceCode) ref = apiRes.data.referenceCode;
    }

    const now = Date.now();
    const entity: Enquiry = {
      id: createdId,
      referenceCode: ref,
      customerName: params.customerName.trim(),
      phone: normalizeIndianMobile(params.phone),
      category: params.category,
      orderNumber: params.orderNumber.trim(),
      message: params.message.trim(),
      status: 'Open',
      createdAtMillis: now,
    };
    setEnquiries((prev) => [entity, ...prev]);
    showToast(`Enquiry ${ref} saved for ${VSR_CONSTANTS.OWNER_NAME}.`);
    return true;
  };

  const resolveEnquiry = async (id: string) => {
    if (!requireAdminLiveSession('Unlock Owner Admin Console to resolve enquiries.')) {
      return;
    }
    if (adminToken) {
      const apiRes = await apiRequest('/api/customer', {
        method: 'POST',
        token: adminToken,
        body: { action: 'resolve_enquiry', id },
      });
      if (!apiRes.fallback && !apiRes.ok) {
        showToast(apiRes.error || 'Could not update enquiry status.');
        return;
      }
    }
    setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, status: 'Resolved' } : e)));
    showToast('Enquiry marked resolved.');
  };

  const isAdminConfigured = useMemo(
    () => serverAdminConfigured || Boolean(fallbackAdminMeta),
    [serverAdminConfigured, fallbackAdminMeta],
  );

  const claimAdminPasscode = async (passcode: string): Promise<{ ok: boolean; error?: string }> => {
    const clean = passcode.trim();
    if (clean.length < 4) {
      return { ok: false, error: 'Choose an admin passcode of at least 4 characters.' };
    }
    const apiRes = await apiRequest<{ ok: boolean; token?: string }>('/api/auth', {
      method: 'POST',
      body: { action: 'admin_claim', passcode: clean },
    });
    if (!apiRes.fallback) {
      if (!apiRes.ok || !apiRes.data?.token) {
        return { ok: false, error: apiRes.error || 'Could not claim admin passcode.' };
      }
      setAdminToken(apiRes.data.token);
      void syncAuthenticatedData(apiRes.data.token, 'ADMIN');
      setServerAdminConfigured(true);
      setSession((prev) => ({ ...prev, isOwnerModeUnlocked: true }));
      showToast(`Admin passcode configured & unlocked for ${VSR_CONSTANTS.OWNER_NAME}.`);
      return { ok: true };
    }

    // Fallback hashed storage when backend API is absent in local preview
    const salt = String(Date.now());
    const hash = await sha256Hex(`${salt}:${clean}`);
    const meta = { hash, salt };
    writeJson(STORAGE_KEYS.FALLBACK_ADMIN_SALT, meta);
    setFallbackAdminMeta(meta);
    setSession((prev) => ({ ...prev, isOwnerModeUnlocked: true }));
    showToast(`Admin passcode claimed & unlocked for ${VSR_CONSTANTS.OWNER_NAME}.`);
    return { ok: true };
  };

  const unlockOwnerMode = async (passcode: string): Promise<{ ok: boolean; error?: string }> => {
    const clean = passcode.trim();
    if (!clean) return { ok: false, error: 'Enter your admin passcode.' };

    const apiRes = await apiRequest<{ ok: boolean; token?: string }>('/api/auth', {
      method: 'POST',
      body: { action: 'admin_login', passcode: clean },
    });
    if (!apiRes.fallback) {
      if (!apiRes.ok || !apiRes.data?.token) {
        return { ok: false, error: apiRes.error || 'Invalid admin passcode.' };
      }
      setAdminToken(apiRes.data.token);
      void syncAuthenticatedData(apiRes.data.token, 'ADMIN');
      setSession((prev) => ({ ...prev, isOwnerModeUnlocked: true }));
      showToast(`Admin Console unlocked for ${VSR_CONSTANTS.OWNER_NAME}.`);
      return { ok: true };
    }

    if (!fallbackAdminMeta) {
      return { ok: false, error: 'Claim an admin passcode first.' };
    }
    const checkHash = await sha256Hex(`${fallbackAdminMeta.salt}:${clean}`);
    if (checkHash !== fallbackAdminMeta.hash) {
      return { ok: false, error: 'Incorrect admin passcode.' };
    }
    setSession((prev) => ({ ...prev, isOwnerModeUnlocked: true }));
    showToast(`Admin Console unlocked for ${VSR_CONSTANTS.OWNER_NAME}.`);
    return { ok: true };
  };

  const lockOwnerMode = () => {
    setAdminToken(null);
    setSession((prev) => ({ ...prev, isOwnerModeUnlocked: false }));
    showToast('Admin session locked.');
  };

  const updateProductPricingAndStock = async (
    productId: string,
    halfPriceInr: number,
    fullPriceInr: number,
    stockQty: number,
    isAvailable: boolean,
    lowStockThreshold = 10,
  ) => {
    if (!requireAdminLiveSession('Unlock Owner Admin Console to update product pricing & stock.')) {
      return;
    }
    if (adminToken) {
      const res = await apiRequest('/api/catalog', {
        method: 'PATCH',
        token: adminToken,
        body: {
          productId,
          halfPriceInr,
          fullPriceInr,
          stockQty,
          lowStockThreshold,
          isAvailable,
        },
      });
      if (!res.fallback && !res.ok) {
        showToast(res.error || 'Could not update product pricing & inventory.');
        return;
      }
    }

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const safeStock = Math.max(0, stockQty);
        if (safeStock <= lowStockThreshold) {
          pushInAppNotification({
            recipientRole: 'OWNER',
            recipientContact: VSR_CONSTANTS.PHONE_TEN_DIGITS,
            eventType: 'LOW_STOCK_ALERT',
            title: `Low Stock Alert: ${p.name}`,
            message: `${p.name} stock is ${safeStock} pack(s) (threshold ${lowStockThreshold}).`,
          });
        }
        return {
          ...p,
          halfPriceInr: Math.max(1, halfPriceInr),
          fullPriceInr: Math.max(1, fullPriceInr),
          stockQty: safeStock,
          lowStockThreshold,
          isAvailable,
        };
      }),
    );
    showToast('Product pricing & inventory updated.');
  };

  const adminCustomers = useMemo<AdminCustomerRecord[]>(() => {
    const map = new Map<string, AdminCustomerRecord>();
    for (const sc of serverCustomers) {
      if (!sc.phone) continue;
      map.set(sc.phone, {
        phone: sc.phone,
        name: sc.full_name || 'Verified Customer',
        email: sc.email || '',
        orderCount: 0,
        totalSpentInr: 0,
        lastOrderAt: sc.updated_at ? new Date(sc.updated_at).getTime() || Date.now() : Date.now(),
      });
    }
    if (session.isVerified && session.phone) {
      map.set(session.phone, {
        phone: session.phone,
        name: session.name || 'Verified Customer',
        email: session.email || '',
        orderCount: 0,
        totalSpentInr: 0,
        lastOrderAt: Date.now(),
      });
    }
    for (const o of orders) {
      const existing = map.get(o.customerPhone);
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpentInr += o.orderStatus === 'CANCELLED' ? 0 : o.totalInr;
        existing.lastOrderAt = Math.max(existing.lastOrderAt, o.createdAtMillis);
        if (!existing.name && o.customerName) existing.name = o.customerName;
      } else {
        map.set(o.customerPhone, {
          phone: o.customerPhone,
          name: o.customerName,
          email: o.customerEmail || '',
          orderCount: 1,
          totalSpentInr: o.orderStatus === 'CANCELLED' ? 0 : o.totalInr,
          lastOrderAt: o.createdAtMillis,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpentInr - a.totalSpentInr);
  }, [orders, serverCustomers, session.isVerified, session.phone, session.name, session.email]);

  return (
    <StoreContext.Provider
      value={{
        isBootstrapping,
        apiConnected,
        needsSessionReauth,
        hasLiveAdminSession,
        firebaseOtpConfigured,
        smsOtpConfigured,
        whatsappConfigured,
        razorpayConfigured,
        isRefreshingOrders,
        refreshLiveOrders,
        themeMode,
        isDarkTheme,
        cycleThemeMode,
        setThemeMode,
        products,
        selectedVariants,
        selectProductVariant,
        cart,
        cartCount,
        isCartDrawerOpen,
        openCartDrawer,
        closeCartDrawer,
        addToCart,
        updateCartQty,
        removeCartItem,
        clearCart,
        reorderOrder,
        couponInput,
        setCouponInput,
        appliedCoupon,
        applyCoupon,
        clearCoupon,
        checkoutPinCode,
        setCheckoutPinCode,
        checkoutLocality,
        setCheckoutLocality,
        priceBreakdown,
        session,
        updateCustomerProfile,
        savedAddresses,
        saveAddress,
        deleteAddress,
        setDefaultAddress,
        wishlistIds,
        toggleWishlist,
        recentlyViewedIds,
        recordProductView,
        reviews,
        submitProductReview,
        showLoginModal,
        openLoginModal,
        closeLoginModal,
        otpState,
        updateOtpPhone,
        updateOtpName,
        updateOtpEmail,
        updateOtpInput,
        autoFillOtp,
        sendMobileOtp,
        verifyMobileOtp,
        logoutCustomer,
        orders,
        activeOrderNumber,
        setActiveOrderNumber,
        isPlacingOrder,
        placeOrder,
        requestOrderCancellation,
        decideRefundRequest,
        paymentTransactions,
        refundRequests,
        submitUpiUtr,
        payOrderWithRazorpay,
        adminVerifyUpi,
        markPaymentFailed,
        switchOrderToCod,
        subscriptions,
        createSubscription,
        updateSubscriptionAction,
        notifications,
        unreadNotificationCount,
        markNotificationsRead,
        invoiceOrder,
        openInvoiceModal: setInvoiceOrder,
        closeInvoiceModal: () => setInvoiceOrder(null),
        deliveredAlertOrder,
        dismissDeliveredAlert: () => setDeliveredAlertOrder(null),
        isRiderModeEnabled,
        setIsRiderModeEnabled,
        riderName: riderProfile.name,
        riderPhone: riderProfile.phone,
        updateRiderProfile,
        assignOrderRider,
        updateRiderCheckpoint,
        advanceOrderStatus,
        enquiries,
        submitEnquiry,
        resolveEnquiry,
        isAdminConfigured,
        claimAdminPasscode,
        unlockOwnerMode,
        lockOwnerMode,
        updateProductPricingAndStock,
        adminCustomers,
        toastMessage,
        showToast,
        clearToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
