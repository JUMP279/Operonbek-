// Analitika (2026-11-29, user talabi): tadbirkorlar QAYERDA ko'p turadi va o'zini qanday tutadi.
// 1) O'z analitikamiz (doim yoqiq): ekranda o'tkazilgan vaqt + hodisa NOMLARI → backend /usage/track →
//    admin panel "Foydalanish" va Telegram kunlik xulosa. Matn/telefon kabi shaxsiy ma'lumot yuborilmaydi.
// 2) Tashqi SDK'lar — faqat .env da ID berilsa yuklanadi (bo'sh bo'lsa hech narsa yuklanmaydi):
//    VITE_GA4_ID (Google Analytics 4 / Firebase web — "G-XXXX"), VITE_YM_ID (Yandex Metrika hisoblagich raqami),
//    VITE_META_PIXEL_ID (Meta Pixel). Bu fayl ilova va saytda BIR XIL.
import { api, UsageItem } from './api';
import { analyticsAllowed, onCookieChange } from './cookieConsent';

type Platform = 'site' | 'app';

const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env || {};
const GA4 = (env.VITE_GA4_ID || '').trim();
const YM = (env.VITE_YM_ID || '').trim();
const PIXEL = (env.VITE_META_PIXEL_ID || '').trim();

let platform: Platform = 'site';
let started = false;
let sessionSent = false;
let current = '';
let since = 0;
let queue: UsageItem[] = [];
let timer: number | null = null;

type Win = Window & {
  dataLayer?: unknown[];
  gtag?: (...a: unknown[]) => void;
  ym?: ((...a: unknown[]) => void) & { a?: unknown[]; l?: number };
  fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown };
  _fbq?: unknown;
};

function addScript(src: string) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

let thirdPartyLoaded = false;

// 2026-12-03: tashqi SDK'lar FAQAT cookie roziligi ('all') bo'lsa yuklanadi (CookieBanner / lib/cookieConsent).
function initThirdParty() {
  if (thirdPartyLoaded || !analyticsAllowed()) return;
  thirdPartyLoaded = true;
  const w = window as Win;
  try {
    if (GA4 && /^G-[A-Z0-9]+$/.test(GA4)) {
      addScript(`https://www.googletagmanager.com/gtag/js?id=${GA4}`);
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() { (w.dataLayer as unknown[]).push(arguments); };
      w.gtag('js', new Date());
      w.gtag('config', GA4, { send_page_view: false, platform });
    }
    if (YM && /^\d+$/.test(YM)) {
      const ym = function (...a: unknown[]) { (ym.a = ym.a || []).push(a); } as Win['ym'] & { a?: unknown[]; l?: number };
      ym!.l = Date.now();
      w.ym = ym;
      addScript('https://mc.yandex.ru/metrika/tag.js');
      w.ym!(Number(YM), 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
    }
    if (PIXEL && /^\d+$/.test(PIXEL)) {
      const f = function (...a: unknown[]) {
        if (f.callMethod) f.callMethod(...a); else (f.queue = f.queue || []).push(a);
      } as NonNullable<Win['fbq']>;
      f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      w.fbq = f; w._fbq = f;
      addScript('https://connect.facebook.net/en_US/fbevents.js');
      w.fbq('init', PIXEL);
      w.fbq('track', 'PageView');
    }
  } catch {
    /* tashqi analitika hech qachon ilovani buzmasin */
  }
}

function thirdPartyScreen(name: string) {
  const w = window as Win;
  try {
    w.gtag?.('event', 'screen_view', { screen_name: name, app_name: `findlead_${platform}` });
    if (YM && w.ym) w.ym(Number(YM), 'hit', `/${platform}/${name}`);
  } catch { /* jim */ }
}

function closeScreen(view = false) {
  if (!current) return;
  const sec = Math.round((Date.now() - since) / 1000);
  if (sec > 0 || view) queue.push({ type: 'screen', name: current, sec, view });
  since = Date.now();
}

export async function flush(sessionStart = false) {
  if (!started) return;
  closeScreen(false);
  if (!queue.length && !sessionStart) return;
  const items = queue.splice(0, 100);
  try {
    await api.usageTrack({ platform, session_start: sessionStart, items });
  } catch {
    queue = items.concat(queue).slice(0, 200);      // tarmoq yo'q — keyingi safar
  }
}

/** Kirgandan keyin bir marta: sessiyani boshlaydi, tashqi SDK'larni yuklaydi, har 60 s yuboradi. */
export function startAnalytics(p: Platform) {
  if (started) return;
  started = true;
  platform = p;
  initThirdParty();
  onCookieChange((c) => { if (c === 'all') initThirdParty(); });   // keyinroq rozilik bersa — o'sha zahoti
  if (!sessionSent) {
    sessionSent = true;
    flush(true);
  }
  timer = window.setInterval(() => flush(false), 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flush(false);
    } else {
      since = Date.now();                               // fonda o'tgan vaqt hisoblanmaydi
    }
  });
  window.addEventListener('pagehide', () => { flush(false); });
}

export function stopAnalytics() {
  if (timer) window.clearInterval(timer);
  timer = null;
  flush(false);
  started = false;
}

/** Ekran almashdi (ilovada tab/vosita, saytda kabinet bo'limi). */
export function trackScreen(name: string) {
  const n = (name || '').toLowerCase().replace(/[^a-z0-9_:\-./]/g, '').slice(0, 40);
  if (!n || n === current) return;
  closeScreen(false);
  current = n;
  since = Date.now();
  queue.push({ type: 'screen', name: n, sec: 0, view: true });
  thirdPartyScreen(n);
}

/** Muhim harakat (masalan: video_create, spin_wheel, plan_checkout). */
export function trackEvent(name: string) {
  const n = (name || '').toLowerCase().replace(/[^a-z0-9_:\-./]/g, '').slice(0, 40);
  if (!n) return;
  queue.push({ type: 'event', name: n });
  const w = window as Win;
  try {
    w.gtag?.('event', n);
    if (YM && w.ym) w.ym(Number(YM), 'reachGoal', n);
    w.fbq?.('trackCustom', n);
  } catch { /* jim */ }
}
