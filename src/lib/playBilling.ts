// Google Play Billing (2026-12-05). Android ilovada tariflar FAQAT Google Play orqali sotiladi (Play qoidasi) —
// to'lov oynasini ilova (operon-android BillingBridge.java, window.FindLeadBilling) ochadi, xaridni esa backend
// tekshiradi va tarifni yoqadi (POST /billing/google/verify). Ko'prik yo'q eski ilova versiyalarida — tariflar yashirin.
import { api } from './api';
import { isAndroidApp } from './platform';
import { trackEvent } from './analytics';

export type PlanId = 'starter' | 'growth' | 'business';
export const PLAY_PRODUCTS: Record<PlanId, string> = {
  starter: 'findlead_starter', growth: 'findlead_growth', business: 'findlead_business',
};

type Bridge = { available(): string; getProducts(ids: string): void; buy(id: string, acc: string): void; restore(): void };
type BillingEvent = {
  type: 'products' | 'purchase' | 'pending' | 'error';
  items?: { id: string; price: string; period: string }[];
  productId?: string; purchaseToken?: string; where?: string; code?: number; message?: string;
};

function bridge(): Bridge | null {
  const b = (window as unknown as { FindLeadBilling?: Bridge }).FindLeadBilling;
  try { return isAndroidApp() && b && b.available() === '1' ? b : null; } catch { return null; }
}

export function hasPlayBilling(): boolean {
  return !!bridge();
}

export const PLAN_UPDATED_EVENT = 'fl:plan-updated';
let listening = false;
let accountId = '';
let productsLoaded = false;
const verified = new Set<string>();

/** Bir marta: Play'dan kelgan har xarid backend'da tasdiqlanadi (ilova yopilib qolgan xaridlar ham — restore). */
export function initPlayBilling(): void {
  const b = bridge();
  if (!b || listening) return;
  listening = true;
  window.addEventListener('fl-billing', async (ev) => {
    const d = (ev as CustomEvent<BillingEvent>).detail;
    if (d?.type !== 'purchase' || !d.productId || !d.purchaseToken || verified.has(d.purchaseToken)) return;
    verified.add(d.purchaseToken);
    try {
      const r = await api.googlePlayVerify(d.productId, d.purchaseToken);
      trackEvent(`gplay:verified:${d.productId}`);
      window.dispatchEvent(new CustomEvent(PLAN_UPDATED_EVENT, { detail: r }));
    } catch {
      verified.delete(d.purchaseToken);       // keyingi restore'da qayta urinadi
      trackEvent(`gplay:verify_failed:${d.productId}`);
      window.dispatchEvent(new CustomEvent(PLAN_UPDATED_EVENT, { detail: { error: true } }));
    }
  });
  try { b.restore(); } catch { /* ignore */ }
}

function once(type: BillingEvent['type'][], ms: number): Promise<BillingEvent | null> {
  return new Promise((resolve) => {
    const on = (ev: Event) => {
      const d = (ev as CustomEvent<BillingEvent>).detail;
      if (d && type.includes(d.type)) { cleanup(); resolve(d); }
    };
    const t = window.setTimeout(() => { cleanup(); resolve(null); }, ms);
    const cleanup = () => { window.clearTimeout(t); window.removeEventListener('fl-billing', on); };
    window.addEventListener('fl-billing', on);
  });
}

/** Play'dagi mahalliy narxlar (masalan «249 000 сўм / мес»). */
export async function loadPlayPrices(): Promise<Partial<Record<PlanId, string>>> {
  const b = bridge();
  if (!b) return {};
  const wait = once(['products', 'error'], 10000);
  b.getProducts(Object.values(PLAY_PRODUCTS).join(','));
  const d = await wait;
  if (d?.type === 'products') productsLoaded = true;
  const out: Partial<Record<PlanId, string>> = {};
  for (const it of d?.items || []) {
    const plan = (Object.keys(PLAY_PRODUCTS) as PlanId[]).find((p) => PLAY_PRODUCTS[p] === it.id);
    if (plan) out[plan] = it.price;
  }
  return out;
}

/** Xarid oynasini ochadi. Natija: 'ok' (tarif yoqildi) | 'canceled' | 'pending' | 'error'. */
export async function buyWithPlay(plan: PlanId): Promise<'ok' | 'canceled' | 'pending' | 'error'> {
  const b = bridge();
  if (!b) return 'error';
  initPlayBilling();
  if (!accountId) {
    try { accountId = (await api.googlePlayConfig()).account_id; } catch { return 'error'; }
  }
  if (!productsLoaded) await loadPlayPrices();
  trackEvent(`gplay:buy:${plan}`);
  const first = once(['purchase', 'pending', 'error'], 10 * 60 * 1000);
  b.buy(PLAY_PRODUCTS[plan], accountId);
  const d = await first;
  if (!d) return 'error';
  if (d.type === 'pending') return 'pending';
  if (d.type === 'error') return d.where === 'canceled' ? 'canceled' : 'error';
  // purchase — initPlayBilling tinglovchisi backend'da tasdiqlaydi; natijasini kutamiz
  const res = await new Promise<{ error?: boolean } | null>((resolve) => {
    const on = (ev: Event) => { window.removeEventListener(PLAN_UPDATED_EVENT, on); resolve((ev as CustomEvent).detail); };
    window.addEventListener(PLAN_UPDATED_EVENT, on);
    window.setTimeout(() => { window.removeEventListener(PLAN_UPDATED_EVENT, on); resolve(null); }, 60000);
  });
  return res && !res.error ? 'ok' : 'error';
}
