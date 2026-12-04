export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayLaunchOptions {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  orderNumber: string;
  brandName: string;
  description: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (resp: { error?: { description?: string; reason?: string } }) => void) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });
  return razorpayScriptPromise;
}

export async function openRazorpayCheckout(
  options: RazorpayLaunchOptions,
): Promise<
  | { status: 'SUCCESS'; payload: RazorpaySuccessPayload }
  | { status: 'DISMISSED' }
  | { status: 'FAILED'; reason: string }
> {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !window.Razorpay) {
    return {
      status: 'FAILED',
      reason: 'Could not load Razorpay Checkout script. Check your internet connection or use Direct UPI QR below.',
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      result:
        | { status: 'SUCCESS'; payload: RazorpaySuccessPayload }
        | { status: 'DISMISSED' }
        | { status: 'FAILED'; reason: string },
    ) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    try {
      const Ctor = window.Razorpay as RazorpayConstructor;
      const instance = new Ctor({
        key: options.keyId,
        amount: options.amountPaise,
        currency: options.currency || 'INR',
        name: options.brandName,
        description: options.description,
        order_id: options.razorpayOrderId,
        prefill: {
          name: options.customerName || 'VSR Customer',
          contact: options.customerPhone ? `+91${options.customerPhone}` : undefined,
          email: options.customerEmail || undefined,
        },
        notes: {
          orderNumber: options.orderNumber,
        },
        theme: {
          color: '#F97316',
        },
        handler: (response: RazorpaySuccessPayload) => {
          finish({ status: 'SUCCESS', payload: response });
        },
        modal: {
          ondismiss: () => finish({ status: 'DISMISSED' }),
        },
      });

      instance.on('payment.failed', (resp) => {
        const msg = resp?.error?.description || resp?.error?.reason || 'Payment failed in gateway.';
        finish({ status: 'FAILED', reason: msg });
      });

      instance.open();
    } catch {
      finish({ status: 'FAILED', reason: 'Unable to open Razorpay Checkout window.' });
    }
  });
}
