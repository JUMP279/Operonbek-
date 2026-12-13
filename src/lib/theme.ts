// Qorong'i rejim (2026-12-13). Tanlov: 'light' | 'dark' | 'system'; localStorage `fl_theme`.
// <html class="dark"> qo'yiladi — ranglar src/dark.css da (Tailwind palitra o'zgaruvchilari qayta belgilanadi).
import { useEffect, useState } from 'react';

export type ThemePref = 'light' | 'dark' | 'system';
const KEY = 'fl_theme';
const subs = new Set<(p: ThemePref) => void>();

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch { /* ignore */ }
  return 'light';
}

const mq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);

function apply(p: ThemePref) {
  const dark = p === 'dark' || (p === 'system' && !!mq()?.matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0e1116' : '#FAFAFC');
  try { (window as unknown as { FindLeadTheme?: { set?: (d: boolean) => void } }).FindLeadTheme?.set?.(dark); } catch { /* ignore */ }
}

export function setThemePref(p: ThemePref) {
  try { localStorage.setItem(KEY, p); } catch { /* ignore */ }
  apply(p);
  subs.forEach((f) => f(p));
}

/** main.tsx: render'dan OLDIN chaqiriladi (oq "chaqnash" bo'lmasin) */
export function initTheme() {
  apply(getThemePref());
  mq()?.addEventListener?.('change', () => { if (getThemePref() === 'system') apply('system'); });
}

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const [p, setP] = useState<ThemePref>(getThemePref);
  useEffect(() => { subs.add(setP); return () => { subs.delete(setP); }; }, []);
  return [p, setThemePref];
}
