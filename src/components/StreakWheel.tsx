import React, { useEffect, useState } from 'react';
import { api, StreakState } from '../lib/api';
import { trackEvent } from '../lib/analytics';

// Kirish seriyasi + bonus barabani (2026-11-29, user talabi): 30 kun ketma-ket kirgan tadbirkorga baraban ochiladi,
// sovrin (5–50%) KEYINGI obuna to'loviga keshbek bo'ladi. Natijani SERVER tanlaydi; bu yerda faqat animatsiya.
// Fayl ilova va saytda BIR XIL (til — prop orqali).
type Lang = 'uz' | 'ru' | 'kk';

const TX: Record<string, Record<Lang, string>> = {
  streak: { uz: 'kun ketma-ket kirdingiz', ru: 'дней подряд вы заходите', kk: 'күн қатарынан кірдіңіз' },
  goal: { uz: "30 kun ketma-ket kiring — bonus baraban ochiladi: keyingi obunaga 50% gacha keshbek", ru: '30 дней подряд — откроется бонусный барабан: кэшбэк до 50% на следующую подписку', kk: '30 күн қатарынан кіріңіз — бонус барабан ашылады: келесі жазылымға 50%-ға дейін кэшбэк' },
  left: { uz: 'kun qoldi', ru: 'дн. осталось', kk: 'күн қалды' },
  ready: { uz: '🎉 Baraban ochildi!', ru: '🎉 Барабан открыт!', kk: '🎉 Барабан ашылды!' },
  spin: { uz: 'Barabanni aylantirish', ru: 'Крутить барабан', kk: 'Барабанды айналдыру' },
  won: { uz: 'Siz yutdingiz', ru: 'Вы выиграли', kk: 'Сіз ұттыңыз' },
  wonNote: { uz: "keshbek keyingi obuna to'lovingizga qo'llanadi", ru: 'кэшбэк применится к следующей оплате подписки', kk: 'кэшбэк келесі жазылым төлеміне қолданылады' },
  pending: { uz: "Keyingi obunaga keshbek kutmoqda", ru: 'Кэшбэк ждёт следующей подписки', kk: 'Кэшбэк келесі жазылымды күтуде' },
  close: { uz: 'Yopish', ru: 'Закрыть', kk: 'Жабу' },
  missed: { uz: "Bir kun o'tkazib yuborilsa — hisob 1 dan boshlanadi", ru: 'Пропустите день — счёт начнётся с 1', kk: 'Бір күн өткізіп алсаңыз — есеп 1-ден басталады' },
  err: { uz: "Bo'lmadi, qayta urinib ko'ring", ru: 'Не получилось, попробуйте ещё раз', kk: 'Болмады, қайталап көріңіз' },
};

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#0ea5e9', '#a855f7'];

function Wheel({ values, rotation, spinning }: { values: number[]; rotation: number; spinning: boolean }) {
  const n = values.length || 6;
  const r = 100;
  const seg = (2 * Math.PI) / n;
  return (
    <div className="relative mx-auto" style={{ width: 240, height: 240 }}>
      <div className="absolute left-1/2 -translate-x-1/2 -top-1 z-10 w-0 h-0"
        style={{ borderLeft: '11px solid transparent', borderRight: '11px solid transparent', borderTop: '20px solid #0f172a' }} />
      <svg viewBox="-110 -110 220 220" width={240} height={240}
        style={{ willChange: 'transform', transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 4.6s cubic-bezier(0.17, 0.67, 0.12, 1)' : 'none' }}>
        <circle r={108} fill="#0f172a" />
        {values.map((v, i) => {
          const a0 = i * seg - Math.PI / 2;
          const a1 = a0 + seg;
          const mid = a0 + seg / 2;
          const p = (a: number, rr: number) => `${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
          return (
            <g key={i}>
              <path d={`M0 0 L${p(a0, r)} A${r} ${r} 0 0 1 ${p(a1, r)} Z`} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={1.5} />
              <text x={Math.cos(mid) * 64} y={Math.sin(mid) * 64} fill="#fff" fontSize={20} fontWeight={800}
                textAnchor="middle" dominantBaseline="middle"
                transform={`rotate(${(mid * 180) / Math.PI + 90} ${Math.cos(mid) * 64} ${Math.sin(mid) * 64})`}>{v}%</text>
            </g>
          );
        })}
        <circle r={16} fill="#fff" stroke="#0f172a" strokeWidth={3} />
      </svg>
    </div>
  );
}

export const StreakWheel: React.FC<{ lang: Lang; compact?: boolean }> = ({ lang, compact }) => {
  const t = (k: string) => TX[k]?.[lang] || TX[k]?.ru || k;
  const [st, setSt] = useState<StreakState | null>(null);
  const [open, setOpen] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.rewardsCheckin().then(setSt).catch(() => {});
  }, []);

  if (!st) return null;
  const pct = Math.min(100, Math.round((st.streak / (st.goal || 30)) * 100));
  const left = Math.max(0, (st.goal || 30) - st.streak);

  const spin = async () => {
    if (spinning) return;
    setErr('');
    setSpinning(true);
    try {
      const res = await api.rewardsSpin();
      const n = res.wheel.length || 6;
      const segDeg = 360 / n;
      // Ko'rsatkich tepada: tanlangan sektor markazi tepaga kelishi uchun
      const target = 360 * 6 - (res.index * segDeg + segDeg / 2);
      setRotation((prev) => prev - (prev % 360) + target);
      trackEvent('spin_wheel');
      window.setTimeout(() => {
        setWon(res.pct);
        setSt(res);
        setSpinning(false);
      }, 4800);
    } catch {
      setErr(t('err'));
      setSpinning(false);
    }
  };

  return (
    <>
      <div className={`rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 ${compact ? 'p-3.5' : 'p-5'}`}>
        <div className="flex items-center gap-3">
          <div className="text-[28px] leading-none">🔥</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[24px] font-extrabold text-slate-900 tabular-nums">{st.streak}</span>
              <span className="text-[13px] text-slate-600">{t('streak')}</span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-amber-100 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-slate-500 tabular-nums">
              <span>{st.streak}/{st.goal}</span>
              {!st.spin_ready && <span>{left} {t('left')}</span>}
            </div>
          </div>
        </div>
        {st.spin_ready ? (
          <button onClick={() => { setOpen(true); setWon(null); }}
            className="mt-3 w-full py-2.5 rounded-xl bg-slate-900 text-white text-[14px] font-bold animate-pulse">
            {t('ready')} {t('spin')} 🎡
          </button>
        ) : (
          <p className="mt-2 text-[11.5px] text-slate-600 leading-snug">{t('goal')}. {t('missed')}.</p>
        )}
        {st.pending && (
          <p className="mt-2 text-[12px] font-semibold text-emerald-700">🎁 {t('pending')}: {st.pending.pct}%</p>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={() => !spinning && setOpen(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-[18px] font-extrabold text-slate-900 mb-4">{won === null ? t('ready') : `${t('won')} ${won}%! 🎉`}</div>
            <Wheel values={st.wheel?.length ? st.wheel : [5, 10, 15, 30, 40, 50]} rotation={rotation} spinning={spinning} />
            {won === null ? (
              <button onClick={spin} disabled={spinning}
                className="mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[15px] font-bold disabled:opacity-60">
                {spinning ? '…' : t('spin')}
              </button>
            ) : (
              <>
                <p className="mt-4 text-[13px] text-slate-600">{won}% {t('wonNote')}</p>
                <button onClick={() => setOpen(false)} className="mt-4 w-full py-3 rounded-xl bg-slate-900 text-white text-[14px] font-bold">{t('close')}</button>
              </>
            )}
            {err && <p className="mt-3 text-[12px] text-rose-600">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
};
