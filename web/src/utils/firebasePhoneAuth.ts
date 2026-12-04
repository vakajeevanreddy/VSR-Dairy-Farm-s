import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  ConfirmationResult,
  RecaptchaVerifier,
  getAuth,
  signInWithPhoneNumber,
  signOut,
} from 'firebase/auth';

interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

function readFirebaseWebConfig(): FirebaseWebConfig | null {
  const env = import.meta.env;
  const apiKey = String(env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = String(env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const projectId = String(env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const appId = String(env.VITE_FIREBASE_APP_ID || '').trim();
  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }
  const storageBucket = String(env.VITE_FIREBASE_STORAGE_BUCKET || '').trim() || undefined;
  const messagingSenderId = String(env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim() || undefined;
  return { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId };
}

export function isFirebaseWebConfigured(): boolean {
  return readFirebaseWebConfig() !== null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let recaptchaVerifier: RecaptchaVerifier | null = null;
let activeRecaptchaContainerId = 'vsr-firebase-recaptcha';
let pendingConfirmation: { phone: string; result: ConfirmationResult } | null = null;

function ensureFirebaseAuth(): Auth | null {
  const config = readFirebaseWebConfig();
  if (!config) return null;
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
    cachedAuth.languageCode = 'en';
  }
  return cachedAuth;
}

export function resetFirebasePhoneSession(containerId?: string): void {
  pendingConfirmation = null;
  if (recaptchaVerifier) {
    try {
      recaptchaVerifier.clear();
    } catch {
      // Ignore cleanup errors if reCAPTCHA widget was already unmounted
    }
    recaptchaVerifier = null;
  }
  const targetId = containerId || activeRecaptchaContainerId;
  if (typeof document !== 'undefined' && targetId) {
    const el = document.getElementById(targetId);
    if (el) {
      el.replaceChildren();
    }
  }
}

export async function signOutFirebaseSession(): Promise<void> {
  resetFirebasePhoneSession();
  if (cachedAuth?.currentUser) {
    try {
      await signOut(cachedAuth);
    } catch {
      // Ignore non-critical Firebase signOut errors
    }
  }
}

function mapFirebaseOtpError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Phone OTP is not turned on yet in Firebase Console. Enable Authentication → Sign-in method → Phone.';
    case 'auth/billing-not-enabled':
      return 'Firebase requires the Blaze (pay-as-you-go) plan for live India (+91) SMS OTPs, or add test phone numbers in Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'This website domain is not listed under Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/invalid-phone-number':
      return 'Enter a valid 10-digit Indian (+91) mobile number.';
    case 'auth/too-many-requests':
      return 'Too many OTP requests for this number or device. Please wait a few minutes and try again.';
    case 'auth/quota-exceeded':
      return 'Daily Firebase SMS OTP quota reached. Please try again later or upgrade your SMS quota.';
    case 'auth/captcha-check-failed':
      return 'Security verification (reCAPTCHA) failed. Refresh the page and try sending the OTP again.';
    case 'auth/invalid-app-credential':
      return 'Invalid Firebase app configuration or unauthorized domain. Verify your VITE_FIREBASE_* settings and authorized domains.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase SMS service. Check your internet connection and retry.';
    case 'auth/invalid-verification-code':
      return 'Incorrect 6-digit OTP code. Check the SMS sent to this exact mobile number.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'This OTP has expired. Tap Resend OTP to receive a fresh SMS.';
    case 'auth/missing-verification-code':
      return 'Enter the full 6-digit OTP code sent via SMS.';
    default: {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
      return msg
        ? `Firebase OTP error: ${msg.replace(/^Firebase:\s*/i, '').slice(0, 160)}`
        : 'Could not send OTP via Firebase. Please retry.';
    }
  }
}

export async function sendFirebasePhoneOtp(
  phoneTenDigits: string,
  containerId = 'vsr-firebase-recaptcha',
): Promise<{ ok: true; phone: string } | { ok: false; error: string }> {
  const auth = ensureFirebaseAuth();
  if (!auth) {
    return { ok: false, error: 'Firebase Web configuration is not set.' };
  }

  activeRecaptchaContainerId = containerId;
  if (typeof document === 'undefined' || !document.getElementById(containerId)) {
    return { ok: false, error: 'Security verification container is not ready. Re-open the login dialog and retry.' };
  }

  // Always clear any previous Firebase phone user so entering a different mobile number
  // on the same device never reuses the prior session or confirmationResult.
  if (auth.currentUser) {
    try {
      await signOut(auth);
    } catch {
      // Proceed with fresh OTP challenge
    }
  }
  resetFirebasePhoneSession(containerId);

  try {
    const verifier = new RecaptchaVerifier(auth, containerId, {
      size: 'invisible',
      'expired-callback': () => {
        resetFirebasePhoneSession(containerId);
      },
    });
    recaptchaVerifier = verifier;
    const e164 = `+91${phoneTenDigits}`;
    const result = await signInWithPhoneNumber(auth, e164, verifier);
    pendingConfirmation = { phone: phoneTenDigits, result };
    return { ok: true, phone: phoneTenDigits };
  } catch (err) {
    resetFirebasePhoneSession(containerId);
    return { ok: false, error: mapFirebaseOtpError(err) };
  }
}

export async function confirmFirebasePhoneOtp(
  phoneTenDigits: string,
  code: string,
): Promise<{ ok: true; idToken: string; phone: string } | { ok: false; error: string }> {
  if (!pendingConfirmation) {
    return { ok: false, error: 'OTP session reset. Please tap Send Mobile OTP again.' };
  }
  if (pendingConfirmation.phone !== phoneTenDigits) {
    resetFirebasePhoneSession();
    return {
      ok: false,
      error: 'Mobile number was changed. Please request a fresh OTP for this number.',
    };
  }

  try {
    const credential = await pendingConfirmation.result.confirm(code.trim());
    const verifiedNumber = String(credential.user.phoneNumber || '');
    const normalizedDigits = verifiedNumber.replace(/\D/g, '').slice(-10);
    if (normalizedDigits !== phoneTenDigits) {
      resetFirebasePhoneSession();
      return {
        ok: false,
        error: 'Verified Firebase phone number does not match the entered mobile number.',
      };
    }
    const idToken = await credential.user.getIdToken(true);
    resetFirebasePhoneSession();
    return { ok: true, idToken, phone: phoneTenDigits };
  } catch (err) {
    return { ok: false, error: mapFirebaseOtpError(err) };
  }
}
