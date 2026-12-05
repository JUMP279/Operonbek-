// «Bepul sinov bu akkauntga berilmadi» (no_trial, 2026-12-05, tadbirkor talabi): boshqa akkaunt/qurilmada sinov
// allaqachon olingan bo'lsa ilova va sayt ODDIY ochiladi — to'liq ekranli to'siq yo'q. Faqat Instagram yoki
// Telegram ulashga urinilganda tarif oynasi chiqadi va tariflarga olib boradi. Bu XATO emas — Doctor ham shunday
// biladi (backend services/ux_watch.py: no_trial bizneslarga «qiynalyapsizmi» xabari yuborilmaydi).
import { trackEvent } from './analytics';

let noTrial = false;

export function setNoTrialGate(v: boolean) {
  noTrial = v;
}

export const PLAN_REQUIRED_EVENT = 'fl:plan-required';

/** Ulash tugmasi bosilganda: tarif kerak bo'lsa oynani ochadi va true qaytaradi (ulash boshlanmaydi). */
export function requirePlan(what: 'instagram' | 'telegram'): boolean {
  if (!noTrial) return false;
  trackEvent(`plan_gate:${what}`);
  try { window.dispatchEvent(new CustomEvent(PLAN_REQUIRED_EVENT, { detail: what })); } catch { /* ignore */ }
  return true;
}

// 2026-12-05 (tadbirkor talabi): no_trial akkaunt Analitika/Video/Post/Marketplace kabi pullik bo'limlarni ochsa
// server 402 qaytaradi — avval xato matni ko'rinardi. Endi o'sha joyda tarif oynasi ochiladi (lib/api.ts request()).
let lastGate = 0;
export function onPaymentRequired(path: string): void {
  if (!noTrial) return;
  const now = Date.now();
  if (now - lastGate < 4000) return;          // bir sahifa bir nechta so'rov yuborsa — oyna bir marta
  lastGate = now;
  trackEvent(`plan_gate:api:${(path.split('?')[0].split('/')[1] || 'other').slice(0, 24)}`);
  try { window.dispatchEvent(new CustomEvent(PLAN_REQUIRED_EVENT, { detail: 'section' })); } catch { /* ignore */ }
}
