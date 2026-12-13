// Telefon push-bildirishnomalari (2026-12-13). Android ilova (2.5+) `window.FindLeadPush` ko'prigini beradi
// (operon-android PushBridge.java): FCM tokeni va bildirishnoma ruxsati. Brauzerda — hech narsa qilmaydi.
import { api } from './api';

interface PushBridge {
  getToken(): string;
  permissionGranted(): boolean;
  requestPermission(): void;
}

function bridge(): PushBridge | null {
  const b = (window as unknown as { FindLeadPush?: PushBridge }).FindLeadPush;
  return b && typeof b.getToken === 'function' ? b : null;
}

export const pushAvailable = (): boolean => !!bridge();

/** FCM token tayyor bo'lguncha kutadi (ilova ochilganda Firebase uni fonda oladi). */
async function waitToken(ms = 15000): Promise<string> {
  const b = bridge();
  if (!b) return '';
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const t = b.getToken();
      if (t) return t;
    } catch {
      return '';
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  return '';
}

let registeredFor = '';

/** Kirgandan keyin: ruxsat so'raydi (Android 13+) va qurilmani biznesga bog'laydi. */
export async function registerPush(businessId: string): Promise<void> {
  const b = bridge();
  if (!b || !businessId) return;
  try {
    if (!b.permissionGranted()) b.requestPermission();
  } catch { /* eski ko'prik */ }
  const token = await waitToken();
  if (!token || registeredFor === `${businessId}:${token}`) return;
  try {
    await api.pushRegister(businessId, token);
    registeredFor = `${businessId}:${token}`;
  } catch { /* keyingi ochilishda qayta urinadi */ }
}

/** Chiqishdan OLDIN: bu telefon endi bu akkaunt xabarlarini olmasin. */
export async function unregisterPush(): Promise<void> {
  const b = bridge();
  if (!b) return;
  let token = '';
  try { token = b.getToken(); } catch { return; }
  registeredFor = '';
  if (token) {
    try { await api.pushUnregister(token); } catch { /* ignore */ }
  }
}
