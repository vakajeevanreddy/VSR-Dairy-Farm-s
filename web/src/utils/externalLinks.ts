import { VSR_ASSETS, VSR_CONSTANTS, normalizeIndianMobile } from '../data/catalog';
import { Order } from '../types/dairy';

export function openWhatsAppSupport(customMessage: string) {
  const url = `https://wa.me/${VSR_CONSTANTS.PHONE_RAW}?text=${encodeURIComponent(customMessage)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openWhatsAppToPhone(rawPhone: string, customMessage: string) {
  const cleanTen = normalizeIndianMobile(rawPhone);
  const intl = cleanTen.length === 10 ? `91${cleanTen}` : VSR_CONSTANTS.PHONE_RAW;
  const url = `https://wa.me/${intl}?text=${encodeURIComponent(customMessage)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openSmsToPhone(rawPhone: string, message: string) {
  const cleanTen = normalizeIndianMobile(rawPhone);
  const target = cleanTen.length === 10 ? `+91${cleanTen}` : `+${VSR_CONSTANTS.PHONE_RAW}`;
  window.location.href = `sms:${target}?body=${encodeURIComponent(message)}`;
}

export function sendOtpViaSms(rawPhone: string, otpCode: string, ttlMinutes = 3) {
  const body = `${VSR_CONSTANTS.BRAND_NAME}: Your 6-digit verification OTP is ${otpCode}. Valid for ${ttlMinutes} minutes.`;
  openSmsToPhone(rawPhone, body);
}

export function sendOtpViaWhatsApp(rawPhone: string, otpCode: string) {
  const body = `*${VSR_CONSTANTS.BRAND_NAME}* Verification OTP: *${otpCode}*\nUse this 6-digit code to verify your mobile login.`;
  openWhatsAppToPhone(rawPhone, body);
}

export function openWhatsAppForOrder(order: Order) {
  const itemsText = order.items
    .map((it) => `• ${it.productName} (${it.variantLabel}) x${it.quantity} = ₹${it.lineTotalInr}`)
    .join('\n');
  const message = [
    `*${VSR_CONSTANTS.BRAND_NAME}* — New Order`,
    `Order ID: *${order.orderNumber}*`,
    `Customer: ${order.customerName} (+91 ${order.customerPhone})`,
    `Address: ${order.houseNo}, ${order.streetLocality}, Kavali - ${order.pinCode}`,
    `Payment: ${order.paymentMethod}`,
    '',
    '*Items:*',
    itemsText,
    '',
    order.discountInr > 0 ? `Discount: -₹${order.discountInr}` : null,
    `Delivery: ${order.deliveryFeeInr === 0 ? 'FREE' : `₹${order.deliveryFeeInr}`}`,
    `*Total Payable: ₹${order.totalInr}*`,
  ]
    .filter(Boolean)
    .join('\n');
  openWhatsAppSupport(message);
}

export function sendDeliveryThankYouToCustomerSms(order: Order) {
  const msg = `${VSR_CONSTANTS.BRAND_NAME}: Hi ${order.customerName || 'Customer'}, your order ${order.orderNumber} (₹${order.totalInr}) has been delivered! ${VSR_CONSTANTS.THANK_YOU_MESSAGE}`;
  openSmsToPhone(order.customerPhone, msg);
}

export function sendDeliveryThankYouToCustomerWhatsApp(order: Order) {
  const msg = `*${VSR_CONSTANTS.BRAND_NAME}* — Delivery Complete ✅\nHi ${order.customerName || 'Customer'}, your dairy order *${order.orderNumber}* (₹${order.totalInr}) has been delivered by ${order.riderName}.\n\n*${VSR_CONSTANTS.THANK_YOU_MESSAGE}*`;
  openWhatsAppToPhone(order.customerPhone, msg);
}

export function sendDeliveryAlertToOwnerWhatsApp(order: Order) {
  const msg = `*${VSR_CONSTANTS.BRAND_NAME}* — Order Delivered ✅\nHello ${VSR_CONSTANTS.OWNER_NAME},\nOrder *${order.orderNumber}* for ${order.customerName} (+91 ${order.customerPhone}) at ${order.streetLocality} (${order.pinCode}) is DELIVERED by ${order.riderName}.\nTotal: ₹${order.totalInr} (${order.paymentStatus}).\n${VSR_CONSTANTS.THANK_YOU_MESSAGE}`;
  openWhatsAppSupport(msg);
}

export function sharePaymentConfirmationWhatsApp(order: Order, utr?: string) {
  const refLine = utr ? `UTR / Ref: *${utr}*` : 'UTR / Ref: (Attaching payment screenshot)';
  const msg = `*${VSR_CONSTANTS.BRAND_NAME}* — UPI Payment Confirmation\nOrder ID: *${order.orderNumber}*\nCustomer: ${order.customerName} (+91 ${order.customerPhone})\nAmount Paid: *₹${order.totalInr}* to ${VSR_CONSTANTS.UPI_ID}\n${refLine}\nPlease confirm my payment.`;
  openWhatsAppSupport(msg);
}

export function buildUpiUri(amountInr: number, orderNumber: string): string {
  const params = new URLSearchParams({
    pa: VSR_CONSTANTS.UPI_ID,
    pn: VSR_CONSTANTS.BRAND_NAME,
    tn: `VSR Dairy Order ${orderNumber}`,
    am: String(amountInr),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

export function openUpiPayment(amountInr: number, orderNumber: string) {
  const uri = buildUpiUri(amountInr, orderNumber);
  try {
    const anchor = document.createElement('a');
    anchor.href = uri;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch {
    // Desktop browsers without a UPI handler should rely on the on-screen QR code & UPI ID copy
  }
}

export function exportCsvReport(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function openMapsToKavaliHub() {
  const q = encodeURIComponent('Sai Baba Temple, Kavali, Andhra Pradesh 524201');
  window.open(`https://www.google.com/maps/search/?api=1&query=${q}`, '_blank', 'noopener,noreferrer');
}

export function openMapsToAddress(addressQuery: string) {
  const q = encodeURIComponent(addressQuery);
  window.open(`https://www.google.com/maps/search/?api=1&query=${q}`, '_blank', 'noopener,noreferrer');
}

export const KAVALI_MAPS_EMBED_URL =
  'https://maps.google.com/maps?q=Sai+Baba+Temple,Kavali,Andhra+Pradesh+524201&t=&z=15&ie=UTF8&iwloc=&output=embed';

export async function notifyBrowserOtp(phoneTenDigits: string, otpCode: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') return false;
    new Notification(`${VSR_CONSTANTS.BRAND_NAME} • OTP: ${otpCode}`, {
      body: `Use 6-digit OTP ${otpCode} to verify +91 ${phoneTenDigits}. Valid for 3 minutes.`,
      icon: VSR_ASSETS.logo,
      tag: 'vsr-otp',
    });
    return true;
  } catch {
    return false;
  }
}

export async function notifyBrowserDelivered(order: Order): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') return false;
    new Notification(`Customer Receipt • ${order.orderNumber} Delivered`, {
      body: `Hi ${order.customerName}, your order is delivered. ${VSR_CONSTANTS.THANK_YOU_MESSAGE}`,
      icon: VSR_ASSETS.logo,
      tag: `vsr-cust-${order.orderNumber}`,
    });
    new Notification(`Owner Alert (${VSR_CONSTANTS.OWNER_NAME}) • ${order.orderNumber} Delivered`, {
      body: `Delivered by ${order.riderName} (₹${order.totalInr}). ${VSR_CONSTANTS.THANK_YOU_MESSAGE}`,
      icon: VSR_ASSETS.logo,
      tag: `vsr-owner-${order.orderNumber}`,
    });
    return true;
  } catch {
    return false;
  }
}

function loadImageAsDataUrl(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadBrandedInvoicePdf(order: Order): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header bar (Midnight Navy & Emerald Teal accent)
  doc.setFillColor(8, 16, 30);
  doc.rect(0, 0, pageWidth, 108, 'F');
  doc.setFillColor(249, 115, 22);
  doc.rect(0, 104, pageWidth, 4, 'F');

  const logoData = await loadImageAsDataUrl(VSR_ASSETS.logo);
  if (logoData) {
    doc.addImage(logoData, 'PNG', 32, 18, 70, 70);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(VSR_CONSTANTS.BRAND_NAME, 118, 44);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(45, 212, 191);
  doc.text(`${VSR_CONSTANTS.TAGLINE} • ${VSR_CONSTANTS.HERITAGE}`, 118, 64);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Owner: ${VSR_CONSTANTS.OWNER_NAME} • ${VSR_CONSTANTS.PHONE_DISPLAY}`, 118, 82);
  doc.text(VSR_CONSTANTS.ADDRESS, 118, 96);

  // Invoice Meta
  let y = 140;
  doc.setTextColor(9, 20, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`TAX / DAIRY INVOICE #${order.orderNumber}`, 32, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const dateStr = new Date(order.createdAtMillis).toLocaleString('en-IN');
  doc.text(`Date: ${dateStr}`, pageWidth - 32, y, { align: 'right' });

  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.text('Billed & Delivered To:', 32, y);
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.text(`${order.customerName} (+91 ${order.customerPhone})`, 32, y);
  y += 15;
  doc.text(`${order.houseNo}, ${order.streetLocality}, Kavali - ${order.pinCode}`, 32, y);
  y += 15;
  doc.text(`Payment: ${order.paymentMethod} • ${order.paymentStatus}`, 32, y);
  if (order.receiptNumber || order.utrNumber) {
    y += 15;
    const refs = [
      order.receiptNumber ? `Receipt: ${order.receiptNumber}` : null,
      order.utrNumber ? `UTR: ${order.utrNumber}` : null,
    ]
      .filter(Boolean)
      .join('  •  ');
    doc.text(refs, 32, y);
  }

  // Table Header
  y += 28;
  doc.setFillColor(11, 59, 69);
  doc.rect(32, y, pageWidth - 64, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Dairy Product', 42, y + 16);
  doc.text('Pack', 250, y + 16);
  doc.text('Qty', 350, y + 16);
  doc.text('Rate', 420, y + 16);
  doc.text('Amount', pageWidth - 42, y + 16, { align: 'right' });

  y += 38;
  doc.setTextColor(9, 20, 36);
  doc.setFont('helvetica', 'normal');
  for (const item of order.items) {
    doc.text(item.productName, 42, y);
    doc.text(item.variantLabel, 250, y);
    doc.text(String(item.quantity), 350, y);
    doc.text(`Rs. ${item.unitPriceInr}`, 420, y);
    doc.text(`Rs. ${item.lineTotalInr}`, pageWidth - 42, y, { align: 'right' });
    y += 22;
  }

  y += 10;
  doc.setDrawColor(180, 200, 208);
  doc.line(32, y, pageWidth - 32, y);
  y += 22;

  doc.text(`Subtotal:`, 370, y);
  doc.text(`Rs. ${order.subtotalInr}`, pageWidth - 42, y, { align: 'right' });
  y += 18;
  if (order.discountInr > 0) {
    doc.setTextColor(13, 122, 104);
    doc.text(`Discount (${order.couponCode}):`, 370, y);
    doc.text(`-Rs. ${order.discountInr}`, pageWidth - 42, y, { align: 'right' });
    doc.setTextColor(9, 20, 36);
    y += 18;
  }
  doc.text(`Kavali Delivery:`, 370, y);
  doc.text(
    order.deliveryFeeInr === 0 ? 'FREE' : `Rs. ${order.deliveryFeeInr}`,
    pageWidth - 42,
    y,
    { align: 'right' },
  );
  y += 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(249, 115, 22);
  doc.text(`TOTAL PAYABLE:`, 370, y);
  doc.text(`Rs. ${order.totalInr}`, pageWidth - 42, y, { align: 'right' });

  y += 42;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(11, 59, 69);
  doc.text(`${VSR_CONSTANTS.THANK_YOU_MESSAGE} — ${VSR_CONSTANTS.BRAND_NAME}, Kavali`, 32, y);

  doc.save(`${order.orderNumber}-VSR-Invoice.pdf`);
}
