import { isUz } from '../context/LanguageContext';
import React, { useEffect, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { API_BASE, api, ApiError } from '../lib/api';

// Yuridik rozilik (2026-11-14) — sayt bilan bir xil: oferta + maxfiylik + shaxsiy ma'lumotlarni (shu jumladan
// transchegaraviy) qayta ishlashga rozilik (QR 94-V, 8 va 16-moddalar). Hujjatlar: backend /terms /privacy /consent.

let _version: string | null = null;
export async function legalVersion(): Promise<string | null> {
  if (_version) return _version;
  try {
    _version = (await api.legalIndex()).version;
  } catch {
    _version = null;
  }
  return _version;
}

const link = (path: string) => `${API_BASE}${path}`;

const Box: React.FC<{ checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }> = ({ checked, onChange, children }) => (
  <label className="flex gap-2.5 items-start cursor-pointer select-none">
    <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className={`mt-0.5 w-[18px] h-[18px] shrink-0 rounded-md border flex items-center justify-center ${checked ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`} aria-hidden="true">
      {checked && <Check className="w-3 h-3" />}
    </span>
    <span className="text-[11.5px] leading-snug text-slate-600">{children}</span>
  </label>
);

const A: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <a href={link(to)} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 underline" onClick={(e) => e.stopPropagation()}>{children}</a>
);

// 2026-12-05 (tadbirkor talabi, sayt bilan bir xil): IKKI belgi o'rniga BITTA. Shu qurilmada belgilangan versiya
// eslab qolinadi — har kirishda qayta bosish shart emas; kabinetda ConsentGate ikkinchi marta so'ramaydi.
const OK_KEY = 'fl_consent_ok';
export const rememberedConsent = (): string | null => {
  try { return localStorage.getItem(OK_KEY); } catch { return null; }
};
const remember = (v: string | null) => {
  try { if (v) localStorage.setItem(OK_KEY, v); else localStorage.removeItem(OK_KEY); } catch { /* ignore */ }
};

export const ConsentChecks: React.FC<{ lang: 'uz' | 'kk' | 'ru'; onValid: (ok: boolean) => void; version?: string | null; compact?: boolean; flash?: boolean }> = ({ lang, onValid, version, compact, flash }) => {
  const [a, setA] = useState(() => !!version && rememberedConsent() === version);
  useEffect(() => {
    if (version && rememberedConsent() === version) setA(true);
  }, [version]);
  useEffect(() => onValid(a), [a, onValid]);
  const set = (v: boolean) => {
    setA(v);
    if (version) remember(v ? version : null);
  };
  const ru = lang !== 'kk';
  return (
    <div className={`rounded-xl transition-colors ${compact ? 'px-0.5 py-0.5' : 'p-3 bg-slate-50 border border-slate-200'} ${flash ? 'bg-rose-50 ring-2 ring-rose-300 p-2' : ''}`}>
      <Box checked={a} onChange={set}>
        {(isUz()
          ? <>18 yoshdaman va roziman: <A to="/terms">oferta</A>, <A to="/aup">qoidalar</A>, <A to="/privacy">maxfiylik siyosati</A> va <A to="/consent">shaxsiy ma'lumotlarni qayta ishlash</A> (xorijiy AI/hosting xizmatlariga uzatish bilan).</>
          : ru
            ? <>Мне есть 18 лет, я принимаю <A to="/terms">оферту</A>, <A to="/aup">правила</A>, <A to="/privacy">политику конфиденциальности</A> и даю <A to="/consent">согласие на обработку персональных данных</A> (в т.ч. передачу зарубежным сервисам ИИ и хостинга).</>
            : <>18 жасқа толдым, <A to="/terms">офертаны</A>, <A to="/aup">ережелерді</A>, <A to="/privacy">құпиялылық саясатын</A> қабылдаймын және <A to="/consent">дербес деректерді өңдеуге</A> (шетелдік ЖИ/хостингке беруді қоса) келісемін.</>)}
      </Box>
    </div>
  );
};

/** Kirgan, lekin joriy versiyaga rozilik bermagan foydalanuvchi uchun majburiy oyna */
export const ConsentGate: React.FC<{ lang: 'uz' | 'kk' | 'ru'; version: string; onDone: () => void; onLogout: () => void }> = ({ lang, version, onDone, onLogout }) => {
  const ru = lang !== 'kk';
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.acceptConsent(version);
      onDone();
    } catch (e) {
      setErr(e instanceof ApiError && e.status === 409
        ? ((isUz() ? "Hujjatlar yangilandi — ilovani qayta ishga tushiring." : ru ? 'Документы обновились — перезапустите приложение.' : 'Құжаттар жаңартылды — қосымшаны қайта ашыңыз.'))
        : ((isUz() ? "Saqlab bo'lmadi. Yana urinib ko'ring." : ru ? 'Не удалось сохранить. Попробуйте ещё раз.' : 'Сақталмады. Қайталап көріңіз.')));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/50 flex items-end justify-center">
      <div className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3.5 shadow-2xl" role="dialog" aria-modal="true">
        <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
        <h2 className="text-lg font-extrabold text-slate-900">{(isUz() ? "Foydalanish shartlari" : ru ? 'Условия использования' : 'Пайдалану шарттары')}</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {(isUz() ? "Biz hujjatlarni yangiladik: endi ular O'zbekiston qonunchiligiga asoslanadi, Qozog'iston va Rossiya foydalanuvchilarining huquqlari ham hisobga olingan. Davom etish uchun rozilikni tasdiqlang." : ru ? 'Мы обновили документы: теперь они основаны на законодательстве Узбекистана и учитывают права пользователей из Казахстана и России. Чтобы продолжить, подтвердите согласие.'
            : 'Біз құжаттарды жаңарттық: енді олар Өзбекстан заңнамасына негізделген және Қазақстан мен Ресей пайдаланушыларының құқықтарын ескереді. Жалғастыру үшін келісіміңізді растаңыз.')}
        </p>
        <ConsentChecks lang={lang} onValid={setOk} version={version} />
        {err && <p className="text-xs text-rose-600">{err}</p>}
        <button onClick={submit} disabled={!ok || busy} className="w-full py-3 rounded-2xl bg-blue-600 text-white font-bold text-sm disabled:opacity-40">
          {busy ? '…' : (isUz() ? "Qabul qilaman" : ru ? 'Принимаю' : 'Қабылдаймын')}
        </button>
        <button onClick={onLogout} className="w-full text-xs font-semibold text-slate-400">{(isUz() ? "Chiqish" : ru ? 'Выйти' : 'Шығу')}</button>
      </div>
    </div>
  );
};
