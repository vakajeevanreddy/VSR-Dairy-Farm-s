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

function cleanEnvValue(raw: unknown): string {
  const trimmed = String(raw || '').trim();
  // Strip accidental surrounding quotes, trailing commas, or parentheses copied from firebaseConfig
  const noComma = trimmed.endsWith(',') ? trimmed.slice(0, -1).trim() : trimmed;
  if (
    (noComma.startsWith('"') && noComma.endsWith('"')) ||
    (noComma.startsWith("'") && noComma.endsWith("'")) ||
    (noComma.startsWith('(') && noComma.endsWith(')'))
  ) {
    return noComma.slice(1, -1).trim();
  }
  return noComma;
}

function readFirebaseWebConfig(): FirebaseWebConfig | null {
  const env = import.meta.env;
  const apiKey = cleanEnvValue(env.VITE_FIREBASE_API_KEY);
  const authDomain = cleanEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN);
  const projectId = cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID);
  const appId = cleanEnvValue(env.VITE_FIREBASE_APP_ID);
  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }
  const storageBucket = cleanEnvValue(env.VITE_FIREBASE_STORAGE_BUCKET) || undefined;
  const messagingSenderId = cleanEnvValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID) || undefined;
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
    try {
      const el = document.getElementById(targetId);
      if (el) {
        el.replaceChildren();
      }
    } catch {
      // Ignore DOM cleanup errors during unmount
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
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/invalid-api-key':
      return 'Invalid VITE_FIREBASE_API_KEY in Vercel. Copy the exact Web API Key (starts with AIza) from Firebase Project Settings without quotes and redeploy.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication config not found. Check VITE_FIREBASE_PROJECT_ID and enable Phone under Authentication → Sign-in method.';
    case 'auth/operation-not-allowed':
      return 'Phone OTP is not turned on yet in Firebase Console. Enable Authentication → Sign-in method → Phone.';
    case 'auth/billing-not-enabled':
      return 'Firebase requires upgrading from Spark to the Blaze (pay-as-you-go) plan for live India (+91) SMS OTPs, or add test phone numbers in Firebase Console.';
    case 'auth/unauthorized-domain':
      return `Domain "${host || 'current site'}" is not allowed yet. Add it under Firebase Console → Authentication → Settings → Authorised domains (or open vsr-dairy-farm-s-app.vercel.app).`;
    case 'auth/app-not-authorized':
      return 'This web app is not authorized in Firebase. Verify VITE_FIREBASE_APP_ID and your Authorised domains.';
    case 'auth/invalid-phone-number':
      return 'Enter a valid 10-digit Indian (+91) mobile number.';
    case 'auth/too-many-requests':
      return 'Too many OTP requests for this number or device. Please wait a few minutes and try again.';
    case 'auth/quota-exceeded':
      return 'Daily Firebase SMS OTP quota reached. Please try again later or upgrade your SMS quota.';
    case 'auth/captcha-check-failed':
      return `Security verification (reCAPTCHA) failed on "${host || 'this domain'}". Ensure this domain is in Firebase Authorised domains, disable strict ad/tracker blocking for this site, and retry.`;
    case 'auth/invalid-app-credential':
      return `Invalid app verification on "${host || 'this domain'}". Confirm this exact domain is added under Firebase Authorised domains and disable tracker blockers.`;
    case 'auth/missing-client-identifier':
      return 'Could not load Google reCAPTCHA verification. Allow google.com/recaptcha in your browser and retry.';
    case 'auth/network-request-failed':
      return 'Could not reach Google Firebase servers. Check if a browser ad/tracker blocker, VPN, or firewall is blocking identitytoolkit.googleapis.com or google.com/recaptcha.';
    case 'auth/invalid-verification-code':
      return 'Incorrect 6-digit OTP code. Check the SMS sent to this exact mobile number.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'This OTP has expired. Tap Resend OTP to receive a fresh SMS.';
    case 'auth/missing-verification-code':
      return 'Enter the full 6-digit OTP code sent via SMS.';
    case 'auth/internal-error':
      return `Firebase returned an internal error. Check that "${host || 'this domain'}" is in Authorised domains, Firebase Blaze plan is enabled for live SMS, and your API key has no typos.`;
    default: {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message || '')
          : '';
      const suffix = code ? ` (${code})` : '';
      return msg
        ? `Firebase OTP error${suffix}: ${msg.replace(/^Firebase:\s*/i, '').slice(0, 180)}`
        : `Could not send OTP via Firebase${suffix}. Please retry.`;
    }
  }
}

export async function sendFirebasePhoneOtp(
  phoneTenDigits: string,
  containerId = 'vsr-firebase-recaptcha',
): Promise<{ ok: true; phone: string } | { ok: false; error: string }> {
  try {
    const auth = ensureFirebaseAuth();
    if (!auth) {
      return { ok: false, error: 'Firebase Web configuration is not set.' };
    }

    activeRecaptchaContainerId = containerId;
    const hostEl = typeof document !== 'undefined' ? document.getElementById(containerId) : null;
    if (!hostEl) {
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

    // Mount reCAPTCHA into a fresh child node so repeated retries never collide with
    // "reCAPTCHA has already been rendered in this element".
    const mountNode = document.createElement('div');
    hostEl.appendChild(mountNode);

    const verifier = new RecaptchaVerifier(auth, mountNode, {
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
