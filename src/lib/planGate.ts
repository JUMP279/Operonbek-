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
