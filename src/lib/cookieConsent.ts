// Cookie roziligi (2026-12-03). Sayt va ilovada BIR XIL fayl.
// Zarur saqlash (kirish tokeni, til, interfeys sozlamalari) rozilik so'ramaydi. Tashqi analitika/reklama
// (Google Analytics 4, Yandex Metrika, Meta Pixel) FAQAT foydalanuvchi "Hammasini qabul qilish" ni bosgandan keyin yuklanadi.
// Banner faqat shunday tashqi skript sozlangan bo'lsa ko'rinadi (ID'lar bo'sh bo'lsa so'rashga hojat yo'q).

export type CookieChoice = 'all' | 'necessary';

const KEY = 'fl_cookie_consent';
const VERSION = 1;                       // siyosat mazmunan o'zgarsa oshiring — banner qayta so'raydi
const OPEN_EVENT = 'fl-cookie-settings';
const CHANGE_EVENT = 'fl-cookie-change';

const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env || {};

/** Tashqi (uchinchi tomon) analitika/reklama skripti sozlanganmi. */
export function hasThirdParty(): boolean {
  return !!((env.VITE_GA4_ID || '').trim() || (env.VITE_YM_ID || '').trim() || (env.VITE_META_PIXEL_ID || '').trim());
}

export function getCookieChoice(): CookieChoice | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { c?: string; v?: number };
    if (v.v !== VERSION) return null;
    return v.c === 'all' || v.c === 'necessary' ? v.c : null;
  } catch {
    return null;
  }
}

export function setCookieChoice(c: CookieChoice) {
  try { localStorage.setItem(KEY, JSON.stringify({ c, v: VERSION, at: new Date().toISOString() })); } catch { /* */ }
  try { window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: c })); } catch { /* */ }
}

/** Tashqi analitikaga ruxsat bormi. */
export const analyticsAllowed = () => getCookieChoice() === 'all';

export function onCookieChange(f: (c: CookieChoice) => void) {
  const h = (e: Event) => f((e as CustomEvent<CookieChoice>).detail);
  window.addEventListener(CHANGE_EVENT, h);
  return () => window.removeEventListener(CHANGE_EVENT, h);
}

/** Footer'dagi "Cookie sozlamalari" — bannerni qayta ochadi. */
export function openCookieSettings() {
  try { window.dispatchEvent(new Event(OPEN_EVENT)); } catch { /* */ }
}

export function onCookieSettingsOpen(f: () => void) {
  window.addEventListener(OPEN_EVENT, f);
  return () => window.removeEventListener(OPEN_EVENT, f);
}
