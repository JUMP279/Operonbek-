import React, { useEffect, useState } from 'react';
import { ChevronDown, Clock, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { MpCalcPanel, MpOrdersPanel } from './MarketplaceEcon';

// 2026-12-05 (tadbirkor talabi, sayt bilan bir xil): «Маркетплейсы» dagi «Заказы» va «Прибыль» olib tashlandi —
// marketplace buyurtmalari umumiy «Заказы»da, foyda Dashboard va Analitikada. Faqat Kaspi/WB/Uzum ulangan bo'lsa.
type L = 'uz' | 'ru' | 'kk';
const tr = (l: L, uz: string, ru: string, kk: string) => (l === 'uz' ? uz : l === 'kk' ? kk : ru);
const _cache: Record<string, boolean> = {};

function useMpConnected(businessId?: string): boolean {
  const [on, setOn] = useState<boolean>(() => (businessId ? _cache[businessId] ?? false : false));
  useEffect(() => {
    if (!businessId) return;
    let off = false;
    api.mpOrdersWatch(businessId)
      .then((d) => { const v = Object.values(d.connected || {}).some(Boolean); _cache[businessId] = v; if (!off) setOn(v); })
      .catch(() => undefined);
    return () => { off = true; };
  }, [businessId]);
  return on;
}

export const MpOrdersSection: React.FC<{ businessId?: string; lang: L }> = ({ businessId, lang }) => {
  if (!useMpConnected(businessId) || !businessId) return null;
  return (
    <div className="p-3.5 bg-white rounded-2xl border border-slate-100 shadow-2xs mb-3">
      <div className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5 mb-2"><Clock className="w-4 h-4 text-purple-600" />
        {tr(lang, 'Marketpleys buyurtmalari', 'Заказы маркетплейсов', 'Маркетплейс тапсырыстары')}</div>
      <MpOrdersPanel businessId={businessId} l={lang} />
    </div>
  );
};

export const MpProfitSection: React.FC<{ businessId?: string; lang: L; defaultOpen?: boolean }> = ({ businessId, lang, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  if (!useMpConnected(businessId) || !businessId) return null;
  return (
    <div className="p-3.5 bg-white rounded-2xl border border-slate-100 shadow-2xs">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-2 text-left">
        <span className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5"><Wallet className="w-4 h-4 text-purple-600" />
          {tr(lang, 'Marketpleys foydasi', 'Прибыль на маркетплейсах', 'Маркетплейстегі пайда')}</span>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-3"><MpCalcPanel businessId={businessId} l={lang} /></div>}
    </div>
  );
};
