import { getApps, initializeApp } from 'firebase/app';
import { RecaptchaVerifier, getAuth, GoogleAuthProvider, getRedirectResult, signInWithPhoneNumber, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import type { ConfirmationResult } from 'firebase/auth';
import 'firebase/auth';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export function firebaseConfigured(): boolean {
  return Boolean(config.apiKey && config.projectId && config.messagingSenderId && config.appId);
}

let pushActive = false;
let nativeCallActionListenerReady = false;

/** Чи цей пристрій уже має FCM-токен — тоді дублювати сповіщення локально не треба. */
export function isPushActive(): boolean {
  return pushActive;
}

export function isNativeApp(): boolean {
  const win = window as Window & { androidBridge?: unknown; webkit?: { messageHandlers?: { bridge?: unknown } } };
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const capNative = typeof cap?.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
  return capNative || Boolean(win.androidBridge) || Boolean(win.webkit?.messageHandlers?.bridge);
}

/**
 * У застосунку сторінка відкривається з мережі, тому її скрипти інколи
 * виконуються раніше за ін'єкцію Capacitor-містка. Чекаємо, доки місток
 * з'явиться, інакше виклик плагіна пішов би у веб-заглушку.
 */
async function nativeReady(): Promise<boolean> {
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform()) return true;
  if (!isNativeApp()) return false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const c = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (typeof c?.isNativePlatform === 'function' && c.isNativePlatform()) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

/** Веб (Chrome/Edge, у т.ч. PWA): токен через service worker. */
export async function getFcmToken(): Promise<string | null> {
  if (isNativeApp()) return null;
  if (!firebaseConfigured()) return null;
  if (!(await isSupported())) return null;
  try {
    if (!('Notification' in window)) return null;
    if (Notification.permission === 'denied') return null;
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') return null;
    const app = getApps().length ? getApps()[0]! : initializeApp(config);
    const messaging = getMessaging(app);
    const base = import.meta.env.BASE_URL || '/';
    const swUrl = `${base}firebase-messaging-sw.js`.replace(/\/\//g, '/');
    const registration = await navigator.serviceWorker.register(swUrl, { scope: base });
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });

    // Коли вкладка активна, системне сповіщення не показуємо — повідомлення
    // і так з'являється в чаті через сокет.
    void onMessage(messaging, () => undefined);

    if (token) pushActive = true;
    return token || null;
  } catch (error) {
    console.warn('FCM token error', error);
    return null;
  }
}

/** Android APK (WebView): нативний FCM-токен через Capacitor-плагін. */
export async function getNativeFcmToken(): Promise<string | null> {
  if (!isNativeApp()) return null;
  if (!(await nativeReady())) return null;
  try {
    const permission = await FirebaseMessaging.requestPermissions();
    if (permission.receive === 'denied') return null;
    const { token } = await FirebaseMessaging.getToken();
    if (token) pushActive = true;
    return token || null;
  } catch (error) {
    console.warn('Native FCM token error', error);
    return null;
  }
}

function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function googleErrorMessage(error: unknown): string {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code?: unknown }).code) : '';
  if (code === 'auth/unauthorized-domain') {
    return 'Цей домен не дозволено для Google-входу. Додайте його в Firebase Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Вхід через Google скасовано.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Ця пошта вже прив’язана до іншого способу входу.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Немає з’єднання з Google. Перевірте інтернет і спробуйте ще раз.';
  }
  return error instanceof Error ? error.message : 'Не вдалося увійти через Google.';
}

/** Завершує Google-вхід після redirect (для браузерів, де popup недоступний). */
export async function consumeGoogleRedirect(): Promise<string | null> {
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) return null;
  const app = getApps().length ? getApps()[0]! : initializeApp(config);
  const auth = getAuth(app);
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  const token = await result.user.getIdToken(true);
  return token || null;
}

/** Google-вхід: повертає ID-токен, який сервер обмінює на сесію Miston. */
export async function signInWithGoogle(): Promise<string> {
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
    throw new Error('Google-вхід ще не налаштовано для цього сайту.');
  }
  const app = getApps().length ? getApps()[0]! : initializeApp(config);
  const auth = getAuth(app);
  const provider = googleProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    const token = await result.user.getIdToken(true);
    if (!token) throw new Error('Не вдалося отримати Google-токен.');
    return token;
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String((error as { code?: unknown }).code) : '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/internal-error') {
      await signInWithRedirect(auth, provider);
      return new Promise<string>(() => { /* сторінка перейде на Google і повернеться назад */ });
    }
    throw new Error(googleErrorMessage(error));
  }
}

/**
 * Слухає оновлення нативного FCM-токена (він може змінитися після
 * перевстановлення, очищення даних або ротації Google).
 */
export async function watchNativeFcmToken(onToken: (token: string) => void): Promise<void> {
  if (!isNativeApp()) return;
  if (!(await nativeReady())) return;
  try {
    await FirebaseMessaging.addListener('tokenReceived', (event) => {
      if (event.token) onToken(event.token);
    });
  } catch (error) {
    console.warn('Native FCM listener error', error);
  }
}

/** Delivers a tapped native call notification to the call overlay after Android starts the WebView. */
export async function watchNativeCallNotificationActions(): Promise<void> {
  if (nativeCallActionListenerReady || !isNativeApp() || !(await nativeReady())) return;
  try {
    await FirebaseMessaging.addListener('notificationActionPerformed', (event) => {
      const data = (event?.notification?.data ?? {}) as Record<string, unknown>;
      const callId = typeof data.callId === 'string' ? data.callId : '';
      if (data.type === 'call' && callId) {
        window.dispatchEvent(new CustomEvent('miston:incoming-call', { detail: { callId } }));
      }
    });
    nativeCallActionListenerReady = true;
  } catch (error) {
    console.warn('Native call notification listener error', error);
  }
}


let phoneConfirmation: ConfirmationResult | null = null;
let recaptcha: RecaptchaVerifier | null = null;

function getFirebaseApp() {
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
    throw new Error('Firebase не налаштовано для цього сайту.');
  }
  return getApps().length ? getApps()[0]! : initializeApp(config);
}

function getFirebaseAuth() {
  const app = getFirebaseApp();
  return getAuth(app);
}

export async function startFirebasePhone(phone: string, containerId: string): Promise<void> {
  const auth = getFirebaseAuth();
  auth.languageCode = 'uk';
  if (recaptcha) { try { recaptcha.clear(); } catch {} recaptcha = null; }
  const container = document.getElementById(containerId);
  if (container) container.innerHTML = '';
  recaptcha = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  phoneConfirmation = await signInWithPhoneNumber(auth, phone, recaptcha);
}

export async function confirmFirebasePhone(code: string): Promise<string> {
  if (!phoneConfirmation) throw new Error('Спочатку надішліть код на номер телефону.');
  const result = await phoneConfirmation.confirm(code);
  const token = await result.user.getIdToken(true);
  if (!token) throw new Error('Не вдалося отримати токен підтвердження.');
  return token;
}

export function resetFirebasePhone() {
  phoneConfirmation = null;
  if (recaptcha) { try { recaptcha.clear(); } catch {} recaptcha = null; }
}
