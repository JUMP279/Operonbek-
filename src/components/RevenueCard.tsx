import { isUz } from '../context/LanguageContext';
import React, { useMemo, useState } from 'react';
import { ChevronRight, Handshake } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { DashboardData } from '../lib/api';
import { formatChange, formatCompact, formatDay, formatMoney, formatNumber } from '../lib/format';

// Выручка (2026-11-16, ProfitChart o'rniga; saytdagi cabinet/RevenueChart bilan bir xil):
// kunlik ustunlar + o'tgan davr chizig'i, o'rtacha chek, eng yaxshi kun, to'lov kutayotganlar.
// 45 kundan uzun davr haftalarga guruhlanadi.
type Bar = { from: string; to: string; revenue: number; orders: number; prev: number };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= m * p) return m * p;
  return 10 * p;
}

// 2026-12-13 (tashqi audit): kunlik USTUNLI grafik, 7/30/90 kun filtri, «Kunlar / Kanallar» almashgichi.
// Daromad = faqat TO'LANGAN buyurtmalar; tasdiqlangan-lekin-to'lanmagan alohida («To'lov kutilmoqda»).
const CH_NAME: Record<string, string> = { kaspi: 'Kaspi', wb: 'Wildberries', uzum: 'Uzum', instagram: 'Instagram', telegram: 'Telegram' };

export const RevenueCard: React.FC<{ dash: DashboardData; currency: string; onOpenDeals?: () => void; days?: number; onDays?: (d: number) => void }> = ({ dash, currency, onOpenDeals, days, onDays }) => {
  const { language } = useLanguage();
  const ru = language !== 'kk';
  const [hover, setHover] = useState<number | null>(null);
  const [mode, setMode] = useState<'days' | 'channels'>('days');
  const st = dash.revenue_stats;

  const bars: Bar[] = useMemo(() => {
    const s = dash.series || [];
    const size = s.length > 45 ? 7 : 1;
    const out: Bar[] = [];
    for (let i = 0; i < s.length; i += size) {
      const part = s.slice(i, i + size);
      out.push({
        from: part[0].date, to: part[part.length - 1].date,
        revenue: part.reduce((a, x) => a + x.revenue, 0),
        orders: part.reduce((a, x) => a + x.orders, 0),
        prev: part.reduce((a, x) => a + (x.prev_revenue || 0), 0),
      });
    }
    return out;
  }, [dash.series]);

  const total = dash.metrics.revenue;
  const W = 320, H = 150, L = 34, R = 4, T = 10, B = 20;
  const cw = W - L - R, chh = H - T - B;
  const top = niceMax(Math.max(1, ...bars.map((b) => Math.max(b.revenue, b.prev))));
  const slot = cw / Math.max(1, bars.length);
  const y = (v: number) => T + chh - (v / top) * chh;
  const cx = (i: number) => L + slot * i + slot / 2;
  const hasPrev = bars.some((b) => b.prev > 0);
  // Silliq chiziq (monoton kubik: qiymatdan oshib ketmaydi)
  const smooth = (p: (readonly [number, number])[]) => {
    if (p.length < 3) return p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
    for (let i = 0; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2;
      d += ` C${mx.toFixed(1)} ${p[i][1].toFixed(1)} ${mx.toFixed(1)} ${p[i + 1][1].toFixed(1)} ${p[i + 1][0].toFixed(1)} ${p[i + 1][1].toFixed(1)}`;
    }
    return d;
  };
  const pts = bars.map((b, i) => [cx(i), y(b.revenue)] as const);
  const line = smooth(pts);
  const area = pts.length ? `${line} L${pts[pts.length - 1][0].toFixed(1)} ${T + chh} L${pts[0][0].toFixed(1)} ${T + chh} Z` : '';
  const prevLine = smooth(bars.map((b, i) => [cx(i), y(b.prev)] as const));
  const hv = hover !== null ? bars[hover] : null;
  const ch = formatChange(dash.metrics.revenue_change ?? null);
  const label = (b: Bar) => (b.from === b.to ? formatDay(b.from, language) : `${formatDay(b.from, language)}–${formatDay(b.to, language)}`);
  const ticks = bars.length <= 7 ? bars.map((_, i) => i) : [0, Math.round((bars.length - 1) / 2), bars.length - 1];
  const empty = total === 0 && !hasPrev;

  const stat = (k: string, v: string, sub?: string) => (
    <div className="rounded-xl bg-slate-50 border border-slate-100 px-2.5 py-2 min-w-0">
      <div className="text-[10px] font-semibold text-slate-500 truncate">{k}</div>
      <div className="text-[13px] font-black text-slate-900 truncate">{v}</div>
      {sub && <div className="text-[9.5px] text-slate-400 truncate">{sub}</div>}
    </div>
  );

  return (
    <div id="card-total-profit" className="bg-white rounded-2xl p-4 border border-slate-100/90 shadow-xs">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[13px] font-medium text-slate-500">{(isUz() ? "Daromad (to'langan)" : ru ? 'Выручка (оплачено)' : 'Түсім (төленген)')}</span>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-[10.5px] font-semibold">
          {(['days', 'channels'] as const).map((m) => (
            <button key={m} type="button" onClick={() => { setMode(m); setHover(null); }}
              className={`px-2 py-0.5 rounded-md ${mode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}>
              {m === 'days' ? (isUz() ? 'Kunlar' : ru ? 'Дни' : 'Күндер') : (isUz() ? 'Kanallar' : ru ? 'Каналы' : 'Арналар')}
            </button>
          ))}
        </div>
      </div>
      {onDays && (
        <div className="flex gap-1 mb-1.5">
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" onClick={() => onDays(d)}
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${days === d ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200'}`}>
              {d} {(isUz() ? 'kun' : ru ? 'дн.' : 'күн')}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="text-[24px] font-bold text-slate-900 tracking-tight leading-none">{formatMoney(hv ? hv.revenue : total, currency, language)}</span>
        {!hv && ch && (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${ch.positive ? 'bg-emerald-50 text-emerald-600 border-emerald-100/60' : 'bg-rose-50 text-rose-600 border-rose-100/60'}`}>{ch.text}</span>
        )}
      </div>
      <div className="mt-1 h-4 text-[11px] text-slate-500 truncate">
        {hv ? `${label(hv)} · ${hv.orders} ${(isUz() ? "sotuvlar" : ru ? 'продаж' : 'сатылым')}${hasPrev ? ` · ${(isUz() ? "avval" : ru ? 'раньше' : 'бұрын')} ${formatMoney(hv.prev, currency, language)}` : ''}`
          : st ? `${(isUz() ? "O'tgan davr" : ru ? 'Прошлый период' : 'Өткен кезең')}: ${formatMoney(st.prev_revenue, currency, language)}` : ''}
      </div>

      {mode === 'channels' ? (
        <div className="mt-3 space-y-2">
          {(st?.by_channel || []).length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center text-[11.5px] text-slate-500">
              {(isUz() ? "Davrda to'langan sotuvlar yo'q." : ru ? 'Оплаченных продаж за период нет.' : 'Кезеңде төленген сатылым жоқ.')}
            </div>
          )}
          {(st?.by_channel || []).map((c) => {
            const max = Math.max(1, ...(st?.by_channel || []).map((x) => x.revenue));
            const name = CH_NAME[c.channel] || (c.channel === 'manual' ? (isUz() ? "Qo'lda" : ru ? 'Вручную' : 'Қолмен') : (isUz() ? 'Chat' : ru ? 'Чат' : 'Чат'));
            return (
              <div key={c.channel}>
                <div className="flex justify-between text-[11.5px]"><span className="font-semibold text-slate-700">{name}</span>
                  <span className="text-slate-500">{formatMoney(c.revenue, currency, language)} · {c.orders}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-500" style={{ width: `${Math.round((c.revenue / max) * 100)}%` }} /></div>
              </div>
            );
          })}
        </div>
      ) : empty ? (
        <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center text-[11.5px] text-slate-500">
          {(isUz() ? "Davr davomida savdolar hali yo'q. To'lovni «To'landi» / «Sotildi» deb belgilang — daromad shu yerda paydo bo'ladi." : ru ? 'Продаж за период пока нет. Отмечайте оплату («Оплачено» / «Продано») — выручка появится здесь.' : 'Кезеңде сатылым әлі жоқ. «Мәмілелерде» «Сатылды» белгілеңіз — түсім осында көрінеді.')}
        </div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full h-auto select-none" onMouseLeave={() => setHover(null)}>
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} stroke="#F1F5F9" strokeDasharray={f ? '3 3' : undefined} />
              <text x={L - 5} y={y(top * f) + 3} textAnchor="end" fontSize="8.5" fill="#94A3B8">{f ? formatCompact(top * f, language) : '0'}</text>
            </g>
          ))}
          {hasPrev && <path d={prevLine} fill="none" stroke="#FB923C" strokeWidth="1.4" strokeDasharray="4 3" />}
          {bars.map((b, i) => {
            const bw = Math.max(2, Math.min(22, slot * 0.62));
            const h = Math.max(b.revenue > 0 ? 2 : 0, T + chh - y(b.revenue));
            return <rect key={`b${i}`} x={cx(i) - bw / 2} y={T + chh - h} width={bw} height={h} rx={Math.min(3, bw / 3)}
              fill={hover === i ? '#1D4ED8' : '#3B82F6'} opacity={hover === null || hover === i ? 1 : 0.55} />;
          })}
          {bars.map((_, i) => (
            <rect key={`h${i}`} x={L + slot * i} y={0} width={slot} height={H} fill="transparent"
              onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} onClick={() => setHover(i)} />
          ))}
          {ticks.map((i) => (
            <text key={`t${i}`} x={cx(i)} y={H - 5} textAnchor={bars.length > 7 ? (i === 0 ? 'start' : i === bars.length - 1 ? 'end' : 'middle') : 'middle'} fontSize="8.5" fill="#94A3B8">
              {formatDay(bars[i].from, language)}
            </text>
          ))}
        </svg>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        {stat((isUz() ? "O'rtacha chek" : ru ? 'Средний чек' : 'Орташа чек'), formatMoney(st?.avg_check || 0, currency, language),
          st && st.prev_avg_check ? `${(isUz() ? "bo'lgan" : ru ? 'было' : 'болды')} ${formatMoney(st.prev_avg_check, currency, language)}` : undefined)}
        {stat((isUz() ? "Sotuvlar" : ru ? 'Продаж' : 'Сатылым'), formatNumber(dash.metrics.orders, language),
          st ? `${st.sale_days} ${(isUz() ? "sotuvli kunlar" : ru ? 'дн. с продажами' : 'күн сатылыммен')}` : undefined)}
        {stat((isUz() ? "Eng yaxshi kun" : ru ? 'Лучший день' : 'Үздік күн'), st?.best_day ? formatMoney(st.best_day.revenue, currency, language) : '—',
          st?.best_day ? formatDay(st.best_day.date, language) : undefined)}
        {stat((isUz() ? "To'lov kutilmoqda" : ru ? 'Ждут оплаты' : 'Төлемді күтеді'), formatMoney(dash.metrics.pending_revenue || 0, currency, language),
          `${formatNumber(dash.metrics.pending_orders || 0, language)} ${(isUz() ? "tasdiqlangan buyurtma" : ru ? 'подтв. заказов' : 'расталған тапсырыс')}`)}
      </div>
      {onOpenDeals && (
        <button onClick={onOpenDeals} className="mt-3 w-full flex items-center justify-between rounded-xl bg-blue-50 border border-blue-100 px-3 py-2.5 text-[12px] font-bold text-blue-700 active:scale-[0.99]">
          <span className="inline-flex items-center gap-1.5"><Handshake className="w-4 h-4" />{(isUz() ? "Bitimlar: kim sotib oldi, kim olmadi" : ru ? 'Сделки: кто купил, кто нет' : 'Мәмілелер: кім алды, кім алмады')}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
