import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_PRODUCTS,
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
  CartItem,
  CustomerSession,
  DairyProduct,
  Enquiry,
  Order,
  OrderStatus,
  PaymentMethod,
  ThemeMode,
  VariantType,
} from '../types/dairy';
import {
  notifyBrowserDelivered,
  notifyBrowserOtp,
  openUpiPayment,
  openWhatsAppForOrder,
} from '../utils/externalLinks';

const STORAGE_KEYS = {
  PRODUCTS: 'vsr_web_products_v1',
  CART: 'vsr_web_cart_v1',
  ORDERS: 'vsr_web_orders_v1',
  SESSION: 'vsr_web_session_v1',
  ENQUIRIES: 'vsr_web_enquiries_v1',
  THEME: 'vsr_web_theme_v1',
  RIDER: 'vsr_web_rider_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export interface OtpState {
  phoneInput: string;
  nameInput: string;
  otpInput: string;
  otpSent: boolean;
  demoOtpCode: string;
  secondsRemaining: number;
  attemptsLeft: number;
  errorMessage: string | null;
  statusMessage: string | null;
}

interface StoreContextValue {
  themeMode: ThemeMode;
  isDarkTheme: boolean;
  cycleThemeMode: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  products: DairyProduct[];
  selectedVariants: Record<string, VariantType>;
  selectProductVariant: (productId: string, variant: VariantType) => void;
  cart: CartItem[];
  cartCount: number;
  addToCart: (product: DairyProduct, variant: VariantType, qty?: number) => boolean;
  updateCartQty: (key: string, qty: number) => void;
  removeCartItem: (key: string) => void;
  clearCart: () => void;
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
  showLoginModal: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  otpState: OtpState;
  updateOtpPhone: (val: string) => void;
  updateOtpName: (val: string) => void;
  updateOtpInput: (val: string) => void;
  autoFillOtp: () => void;
  sendMobileOtp: () => void;
  verifyMobileOtp: () => boolean;
  logoutCustomer: () => void;
  orders: Order[];
  activeOrderNumber: string | null;
  setActiveOrderNumber: (num: string | null) => void;
  placeOrder: (params: {
    customerName: string;
    houseNo: string;
    streetLocality: string;
    pinCode: string;
    deliveryNotes: string;
    paymentMethod: PaymentMethod;
  }) => Order | null;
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
  updateRiderCheckpoint: (
    orderNumber: string,
    checkpoint: string,
    distanceKm: number,
    etaMinutes: number,
    progress: number,
  ) => void;
  advanceOrderStatus: (orderNumber: string, nextStatus: OrderStatus) => void;
  enquiries: Enquiry[];
  submitEnquiry: (params: {
    customerName: string;
    phone: string;
    category: string;
    orderNumber: string;
    message: string;
  }) => boolean;
  resolveEnquiry: (id: string) => void;
  unlockOwnerMode: (pin: string) => boolean;
  lockOwnerMode: () => void;
  updateProductPricingAndStock: (
    productId: string,
    halfPriceInr: number,
    fullPriceInr: number,
    stockQty: number,
    isAvailable: boolean,
  ) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    readJson<ThemeMode>(STORAGE_KEYS.THEME, 'NIGHT'),
  );
  const [hourNow, setHourNow] = useState(() => new Date().getHours());

  const [products, setProducts] = useState<DairyProduct[]>(() => {
    const saved = readJson<DairyProduct[]>(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
    return saved.length > 0 ? saved : INITIAL_PRODUCTS;
  });
  const [selectedVariants, setSelectedVariants] = useState<Record<string, VariantType>>({});
  const [cart, setCart] = useState<CartItem[]>(() => readJson<CartItem[]>(STORAGE_KEYS.CART, []));
  const [orders, setOrders] = useState<Order[]>(() => readJson<Order[]>(STORAGE_KEYS.ORDERS, []));
  const [enquiries, setEnquiries] = useState<Enquiry[]>(() =>
    readJson<Enquiry[]>(STORAGE_KEYS.ENQUIRIES, []),
  );
  const [session, setSession] = useState<CustomerSession>(() =>
    readJson<CustomerSession>(STORAGE_KEYS.SESSION, {
      isVerified: false,
      phone: '',
      name: '',
      houseNo: '',
      streetLocality: KAVALI_ZONES[0].areaName,
      pinCode: KAVALI_ZONES[0].pinCode,
      isOwnerModeUnlocked: false,
    }),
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

  const [otpState, setOtpState] = useState<OtpState>({
    phoneInput: session.phone,
    nameInput: session.name,
    otpInput: '',
    otpSent: false,
    demoOtpCode: '',
    secondsRemaining: 0,
    attemptsLeft: 5,
    errorMessage: null,
    statusMessage: null,
  });

  // Sync theme with html element & clock for AUTO mode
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

  // Persist to localStorage
  useEffect(() => localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(themeMode)), [themeMode]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products)), [products]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders)), [orders]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.ENQUIRIES, JSON.stringify(enquiries)), [enquiries]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session)), [session]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.RIDER, JSON.stringify(riderProfile)), [riderProfile]);

  // OTP countdown timer
  useEffect(() => {
    if (!otpState.otpSent || otpState.secondsRemaining <= 0) return;
    const id = window.setInterval(() => {
      setOtpState((prev) => ({
        ...prev,
        secondsRemaining: Math.max(0, prev.secondsRemaining - 1),
      }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [otpState.otpSent, otpState.secondsRemaining]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);
  const clearToast = () => setToastMessage(null);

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

  const addToCart = (product: DairyProduct, variant: VariantType, qty = 1): boolean => {
    if (!product.isAvailable || product.stockQty <= 0) {
      showToast(`${product.name} is currently out of stock.`);
      return false;
    }
    const safeQty = Math.max(1, qty);
    const key = `${product.id}__${variant}`;
    const unitPrice = productPriceFor(product, variant);
    const label = productLabelFor(product, variant);
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(product.stockQty, existing.quantity + safeQty);
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: nextQty, unitPriceInr: unitPrice, variantLabel: label } : i,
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
          quantity: Math.min(product.stockQty, safeQty),
          imageUrl: product.imageUrl,
        },
      ];
    });
    showToast(`Added ${product.name} (${label}) to cart.`);
    return true;
  };

  const updateCartQty = (key: string, qty: number) => {
    if (qty <= 0) {
      removeCartItem(key);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const prod = products.find((p) => p.id === item.productId);
        const maxStock = prod?.stockQty ?? 99;
        if (qty > maxStock) {
          showToast(`Only ${maxStock} packs available in today's batch.`);
          return item;
        }
        return { ...item, quantity: qty };
      }),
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

  const openLoginModal = () => {
    setOtpState((prev) => ({ ...prev, errorMessage: null }));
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
      if (changed && prev.otpSent) {
        return {
          ...prev,
          phoneInput: norm,
          otpSent: false,
          demoOtpCode: '',
          otpInput: '',
          secondsRemaining: 0,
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

  const sendMobileOtp = () => {
    if (!isValidIndianMobile(otpState.phoneInput)) {
      setOtpState((prev) => ({
        ...prev,
        errorMessage: 'Enter a valid 10-digit Indian mobile number (starts with 6–9).',
      }));
      return;
    }
    const cleanPhone = normalizeIndianMobile(otpState.phoneInput);
    const code = generateSixDigitOtp();
    setOtpState((prev) => ({
      ...prev,
      phoneInput: cleanPhone,
      otpSent: true,
      demoOtpCode: code,
      otpInput: '',
      secondsRemaining: 120,
      attemptsLeft: 5,
      errorMessage: null,
      statusMessage: `OTP ${code} ready for +91 ${cleanPhone}. Use Browser Notification, SMS, WhatsApp, or Auto-Fill.`,
    }));
    showToast(`Verification OTP ${code} sent for +91 ${cleanPhone}.`);
    void notifyBrowserOtp(cleanPhone, code);
  };

  const verifyMobileOtp = (): boolean => {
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
    if (entered !== otpState.demoOtpCode) {
      const nextAttempts = otpState.attemptsLeft - 1;
      setOtpState((prev) => ({
        ...prev,
        attemptsLeft: nextAttempts,
        errorMessage: `Incorrect OTP. ${nextAttempts} attempts remaining.`,
      }));
      return false;
    }

    const cleanPhone = normalizeIndianMobile(otpState.phoneInput);
    const cleanName = otpState.nameInput.trim();
    setSession((prev) => ({
      ...prev,
      isVerified: true,
      phone: cleanPhone,
      name: cleanName || prev.name,
    }));
    setShowLoginModal(false);
    setOtpState({
      phoneInput: cleanPhone,
      nameInput: cleanName,
      otpInput: '',
      otpSent: false,
      demoOtpCode: '',
      secondsRemaining: 0,
      attemptsLeft: 5,
      errorMessage: null,
      statusMessage: null,
    });
    showToast(`Mobile +91 ${cleanPhone} verified!`);
    return true;
  };

  const logoutCustomer = () => {
    setSession((prev) => ({ ...prev, isVerified: false, phone: '' }));
    setOtpState({
      phoneInput: '',
      nameInput: '',
      otpInput: '',
      otpSent: false,
      demoOtpCode: '',
      secondsRemaining: 0,
      attemptsLeft: 5,
      errorMessage: null,
      statusMessage: null,
    });
    showToast('Logged out. Enter a mobile number to sign in.');
  };

  const placeOrder = (params: {
    customerName: string;
    houseNo: string;
    streetLocality: string;
    pinCode: string;
    deliveryNotes: string;
    paymentMethod: PaymentMethod;
  }): Order | null => {
    if (cart.length === 0) {
      showToast('Your cart is empty.');
      return null;
    }
    if (!session.isVerified) {
      setShowLoginModal(true);
      showToast('Please verify your mobile number via OTP first.');
      return null;
    }
    if (!params.customerName.trim() || !params.houseNo.trim()) {
      showToast('Please enter your full name and house/flat number.');
      return null;
    }
    const zone = findZoneByPinOrArea(params.pinCode, params.streetLocality);
    if (!zone) {
      showToast(
        'Delivery covers Kavali, Allur, Bogole & Dagadarthi (524201, 524202, 524203, 524142, 524301, 524302, 524401).',
      );
      return null;
    }

    const breakdown = calculateOrderBreakdown(
      cart,
      params.pinCode,
      params.streetLocality,
      appliedCoupon,
    );
    const now = Date.now();
    const d = new Date(now);
    const stamp = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(
      d.getDate(),
    ).padStart(2, '0')}`;
    const suffix = String(now % 10000).padStart(4, '0');
    const orderNumber = `VSR-${stamp}-${suffix}`;

    const paymentLabel =
      params.paymentMethod === 'COD'
        ? 'Cash on Delivery'
        : params.paymentMethod === 'UPI'
        ? 'UPI Payment Link'
        : 'WhatsApp Order';

    const paymentStatus =
      params.paymentMethod === 'UPI'
        ? 'UPI Initiated (Verify via WhatsApp/UTR)'
        : params.paymentMethod === 'COD'
        ? 'Pay on Delivery (Cash / UPI at Doorstep)'
        : 'Pending Confirmation with CH. Harish';

    const order: Order = {
      orderNumber,
      customerName: params.customerName.trim(),
      customerPhone: session.phone,
      houseNo: params.houseNo.trim(),
      streetLocality: params.streetLocality.trim(),
      city: 'Kavali',
      pinCode: params.pinCode.trim(),
      deliveryNotes: params.deliveryNotes.trim(),
      paymentMethod: paymentLabel,
      paymentStatus,
      orderStatus: 'PLACED',
      couponCode: breakdown.appliedCoupon,
      subtotalInr: breakdown.subtotalInr,
      discountInr: breakdown.discountInr,
      deliveryFeeInr: breakdown.deliveryFeeInr,
      totalInr: breakdown.totalInr,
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
    };

    // Decrement live product stock
    setProducts((prev) =>
      prev.map((prod) => {
        const orderedQty = cart
          .filter((c) => c.productId === prod.id)
          .reduce((acc, c) => acc + c.quantity, 0);
        if (orderedQty <= 0) return prod;
        const nextStock = Math.max(0, prod.stockQty - orderedQty);
        return { ...prod, stockQty: nextStock };
      }),
    );

    setOrders((prev) => [order, ...prev]);
    setActiveOrderNumber(order.orderNumber);
    setInvoiceOrder(order);
    setSession((prev) => ({
      ...prev,
      name: params.customerName.trim(),
      houseNo: params.houseNo.trim(),
      streetLocality: params.streetLocality.trim(),
      pinCode: params.pinCode.trim(),
    }));
    setCart([]);
    setAppliedCoupon('');
    setCouponInput('');
    showToast(`Order ${order.orderNumber} placed! Branded invoice ready.`);

    if (params.paymentMethod === 'UPI') {
      openUpiPayment(order.totalInr, order.orderNumber);
    } else if (params.paymentMethod === 'WHATSAPP') {
      openWhatsAppForOrder(order);
    }

    return order;
  };

  const updateRiderProfile = (name: string, phone: string) => {
    setRiderProfile({
      name: name.trim() || VSR_CONSTANTS.DEFAULT_RIDER_NAME,
      phone: phone.trim() || VSR_CONSTANTS.DEFAULT_RIDER_PHONE,
    });
    showToast('Rider profile updated.');
  };

  const updateRiderCheckpoint = (
    orderNumber: string,
    checkpoint: string,
    distanceKm: number,
    etaMinutes: number,
    progress: number,
  ) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.orderNumber !== orderNumber) return order;
        const targetStatus: OrderStatus =
          ORDER_STATUS_META[order.orderStatus].stepIndex < ORDER_STATUS_META.OUT_FOR_DELIVERY.stepIndex
            ? 'OUT_FOR_DELIVERY'
            : order.orderStatus;
        const note = `${checkpoint} (${distanceKm.toFixed(1)} km away • ETA ${etaMinutes} min)`;
        const existingIdx = order.timeline.findIndex((s) => s.status === targetStatus);
        const step = { status: targetStatus, timestampMillis: Date.now(), note };
        const nextTimeline =
          existingIdx >= 0
            ? order.timeline.map((s, idx) => (idx === existingIdx ? step : s))
            : [...order.timeline, step];
        return {
          ...order,
          orderStatus: targetStatus,
          riderName: riderProfile.name,
          riderPhone: riderProfile.phone,
          trackingCheckpoint: checkpoint,
          distanceKm: Math.max(0, distanceKm),
          etaMinutes: Math.max(0, etaMinutes),
          deliveryProgress: Math.min(0.98, Math.max(0, progress)),
          timeline: nextTimeline,
        };
      }),
    );
    showToast(`Live tracking updated: ${checkpoint}`);
  };

  const advanceOrderStatus = (orderNumber: string, nextStatus: OrderStatus) => {
    let deliveredSnapshot: Order | null = null;
    setOrders((prev) =>
      prev.map((order) => {
        if (order.orderNumber !== orderNumber) return order;
        const zone = findZoneByPinOrArea(order.pinCode, order.streetLocality);
        const baseDist = Math.max(1, zone?.distanceKm ?? order.distanceKm);
        const baseEta = Math.max(10, zone?.etaMinutes ?? order.etaMinutes);

        let checkpoint = order.trackingCheckpoint;
        let nextDist = order.distanceKm;
        let nextEta = order.etaMinutes;
        let nextProgress = ORDER_STATUS_META[nextStatus].defaultProgress;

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
            checkpoint = `Rider ${riderProfile.name} en route to ${order.streetLocality}`;
            nextDist = Math.round(baseDist * 0.45 * 10) / 10;
            nextEta = Math.max(3, Math.round(baseEta * 0.4));
            break;
          case 'DELIVERED':
            checkpoint = `Delivered at ${order.houseNo}, ${order.streetLocality}`;
            nextDist = 0;
            nextEta = 0;
            nextProgress = 1.0;
            break;
          case 'CANCELLED':
            checkpoint = 'Cancelled';
            nextDist = 0;
            nextEta = 0;
            nextProgress = 0;
            break;
        }

        const step = {
          status: nextStatus,
          timestampMillis: Date.now(),
          note: ORDER_STATUS_META[nextStatus].note,
        };
        const idx = order.timeline.findIndex((t) => t.status === nextStatus);
        const nextTimeline =
          idx >= 0
            ? order.timeline.map((t, i) => (i === idx ? step : t))
            : [...order.timeline, step];

        const updated: Order = {
          ...order,
          orderStatus: nextStatus,
          paymentStatus: nextStatus === 'DELIVERED' ? 'Paid / Settled' : order.paymentStatus,
          riderName: riderProfile.name,
          riderPhone: riderProfile.phone,
          trackingCheckpoint: checkpoint,
          distanceKm: nextDist,
          etaMinutes: nextEta,
          deliveryProgress: nextProgress,
          timeline: nextTimeline,
        };
        if (nextStatus === 'DELIVERED') {
          deliveredSnapshot = updated;
        }
        return updated;
      }),
    );

    if (nextStatus === 'DELIVERED' && deliveredSnapshot) {
      setDeliveredAlertOrder(deliveredSnapshot);
      void notifyBrowserDelivered(deliveredSnapshot);
      showToast(
        `Order ${orderNumber} delivered! Customer & ${VSR_CONSTANTS.OWNER_NAME} notified — ${VSR_CONSTANTS.THANK_YOU_MESSAGE}`,
      );
    } else {
      showToast(`Order ${orderNumber} updated to ${ORDER_STATUS_META[nextStatus].label}.`);
    }
  };

  const submitEnquiry = (params: {
    customerName: string;
    phone: string;
    category: string;
    orderNumber: string;
    message: string;
  }): boolean => {
    if (!params.customerName.trim() || !isValidIndianMobile(params.phone) || !params.message.trim()) {
      showToast('Please enter your name, valid 10-digit mobile, and message.');
      return false;
    }
    const now = Date.now();
    const ref = `ENQ-${String(now % 100000).padStart(5, '0')}`;
    const entity: Enquiry = {
      id: `${now}`,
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

  const resolveEnquiry = (id: string) => {
    setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, status: 'Resolved' } : e)));
    showToast('Enquiry marked resolved.');
  };

  const unlockOwnerMode = (pin: string): boolean => {
    if (pin.trim() === VSR_CONSTANTS.OWNER_PIN) {
      setSession((prev) => ({ ...prev, isOwnerModeUnlocked: true }));
      showToast(`Owner Mode unlocked for ${VSR_CONSTANTS.OWNER_NAME}.`);
      return true;
    }
    return false;
  };

  const lockOwnerMode = () => {
    setSession((prev) => ({ ...prev, isOwnerModeUnlocked: false }));
    showToast('Owner Mode locked.');
  };

  const updateProductPricingAndStock = (
    productId: string,
    halfPriceInr: number,
    fullPriceInr: number,
    stockQty: number,
    isAvailable: boolean,
  ) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              halfPriceInr: Math.max(1, halfPriceInr),
              fullPriceInr: Math.max(1, fullPriceInr),
              stockQty: Math.max(0, stockQty),
              isAvailable,
            }
          : p,
      ),
    );
    showToast('Product pricing & stock updated.');
  };

  return (
    <StoreContext.Provider
      value={{
        themeMode,
        isDarkTheme,
        cycleThemeMode,
        setThemeMode,
        products,
        selectedVariants,
        selectProductVariant,
        cart,
        cartCount,
        addToCart,
        updateCartQty,
        removeCartItem,
        clearCart,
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
        showLoginModal,
        openLoginModal,
        closeLoginModal,
        otpState,
        updateOtpPhone,
        updateOtpName,
        updateOtpInput,
        autoFillOtp,
        sendMobileOtp,
        verifyMobileOtp,
        logoutCustomer,
        orders,
        activeOrderNumber,
        setActiveOrderNumber,
        placeOrder,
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
        updateRiderCheckpoint,
        advanceOrderStatus,
        enquiries,
        submitEnquiry,
        resolveEnquiry,
        unlockOwnerMode,
        lockOwnerMode,
        updateProductPricingAndStock,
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
