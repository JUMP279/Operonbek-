// Ilova/sayt xatolarini Doctor'ga yuborish (2026-12-05, user talabi: "biror joyga kira olmasa ham Doctor ishga tushsin").
// Backend: POST /usage/client-error (token shart emas) → services/doctor.client_error: bir xil xato bir necha
// qurilmada takrorlansa Doctor server tekshiruvini darhol ishga tushiradi va admin'ga xabar beradi.
// Shaxsiy matn yuborilmaydi: faqat xato turi, yo'l (ID'lar serverda #), qisqa xabar va status.
import { API_BASE } from './api';

const PLATFORM = 'app';
const sent = new Map<string, number>();
let total = 0;

export function reportClientError(kind: 'js' | 'api_5xx' | 'network' | 'chunk', where: string, msg = '', status = 0) {
  try {
    if (where.startsWith('/usage/')) return;          // o'z-o'zini chaqirib sikl bo'lmasin
    const key = `${kind}|${where}`;
    const now = Date.now();
    if (total >= 20 || now - (sent.get(key) || 0) < 60_000) return;
    sent.set(key, now);
    total += 1;
    void fetch(`${API_BASE}/usage/client-error`, {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: PLATFORM, kind, where: where.slice(0, 120), msg: String(msg).slice(0, 300), status }),
    }).catch(() => {});
  } catch { /* hech qachon ilovani buzmasin */ }
}

export function installClientErrorReporting() {
  window.addEventListener('error', (e) => {
    reportClientError('js', location.pathname, `${e.message || ''} @${(e.filename || '').split('/').pop()}:${e.lineno || 0}`);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r: any = e.reason;
    if (r && typeof r === 'object' && 'status' in r) return;   // ApiError — request() o'zi yuboradi
    reportClientError('js', location.pathname, String(r?.message || r || 'unhandled'));
  });
}
