// Biznes logotipi — ilova bo'ylab YAGONA holat (2026-12-13, asoschi talabi): logotip yuklangach u profildagi
// odamcha-avatar o'rnida chiqadi (header, profil kartasi, tez menyu). LogoCard yuklasa/o'chirsa — hamma joy yangilanadi.
import { useEffect, useState } from 'react';
import { api } from './api';

let bid: string | null = null;
let url: string | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<(u: string | null) => void>();

const emit = () => subs.forEach((f) => f(url));

export function setBrandLogo(businessId: string, logoUrl: string | null) {
  bid = businessId;
  url = logoUrl;
  emit();
}

/** App: joriy biznes almashganda chaqiriladi — logotipni bir marta yuklaydi. */
export function loadBrandLogo(businessId: string | null) {
  if (!businessId) { bid = null; url = null; emit(); return; }
  if (businessId === bid && (url !== null || loading)) return;
  bid = businessId;
  url = null;
  emit();
  loading = api.brand(businessId)
    .then((b) => { if (bid === businessId) { url = b.logo_url || null; emit(); } })
    .catch(() => undefined)
    .finally(() => { loading = null; });
}

export function useBrandLogo(): string | null {
  const [u, setU] = useState<string | null>(url);
  useEffect(() => {
    subs.add(setU);
    setU(url);
    return () => { subs.delete(setU); };
  }, []);
  return u;
}
