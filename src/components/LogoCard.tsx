import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../lib/api';
import { setBrandLogo, useBrandLogo } from '../lib/brandLogo';

// Profil: biznes logotipi. Yuklangan logotip har post rasmining burchagida chiqadi.
const T = {
  uz: {
    ask: "Logotipingizni yuklang", askHint: "U har bir post va video rasmida chiqadi — brendingiz tanilsin.", later: "Keyinroq",
    title: "Logotip", hint: "Logotip postlaringiz rasmlarida paydo bo'ladi.", add: "Logotip yuklash",
    change: "Almashtirish", remove: "O'chirish", error: "Yuklab bo'lmadi (PNG, JPG yoki WEBP, 5 MB gacha)",
  }, ru: {
    ask: 'Загрузите логотип', askHint: 'Он появится на каждом посте и видео — чтобы бренд узнавали.', later: 'Позже',
    title: 'Логотип', hint: 'Логотип появится на картинках ваших постов.', add: 'Загрузить логотип',
    change: 'Заменить', remove: 'Удалить', error: 'Не удалось загрузить (PNG, JPG или WEBP, до 5 МБ)',
  },
  kk: {
    ask: 'Логотипіңізді жүктеңіз', askHint: 'Ол әр пост пен бейнеде шығады — бренд танылсын.', later: 'Кейін',
    title: 'Логотип', hint: 'Логотип посттарыңыздың суреттерінде көрінеді.', add: 'Логотип жүктеу',
    change: 'Ауыстыру', remove: 'Жою', error: 'Жүктелмеді (PNG, JPG немесе WEBP, 5 МБ дейін)',
  },
};

// 2026-12-13 (asoschi talabi): logotip yuklangach u odamcha-avatar o'rnida turadi; tepada katta karta yo'q.
//   placement="top"   — faqat logotip YO'Q bo'lsa so'rov kartasi
//   placement="inline" — logotip BOR bo'lsa ixcham boshqaruv qatori (Almashtirish / O'chirish), profil kartasi ostida
export const LogoCard: React.FC<{ businessId?: string; placement?: 'top' | 'inline' }> = ({ businessId, placement = 'top' }) => {
  const { language } = useLanguage();
  const L = T[language];
  const [logo, setLogo] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // 2026-12-05: profil ochilganda logotip YO'Q bo'lsa — tepada so'raladi («Keyinroq» shu sessiyaga yashiradi)
  const [later, setLater] = useState(() => { try { return sessionStorage.getItem('fl_logo_later') === '1'; } catch { return false; } });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  // Boshqa nusxa (tepadagi so'rov kartasi) yuklasa/o'chirsa — shu nusxa ham darhol yangilanadi
  const shared = useBrandLogo();
  useEffect(() => { if (loaded) setLogo(shared); }, [shared, loaded]);

  useEffect(() => {
    if (!businessId) return;
    api.brand(businessId).then((b) => { setLogo(b.logo_url); setBrandLogo(businessId, b.logo_url || null); setLoaded(true); }).catch(() => {});
  }, [businessId]);

  if (!businessId) return null;

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      const u = (await api.uploadLogo(businessId, f)).logo_url;
      setLogo(u);
      setBrandLogo(businessId, u || null);
    } catch {
      setError(L.error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const u = (await api.deleteLogo(businessId)).logo_url;
      setLogo(u);
      setBrandLogo(businessId, u || null);
    } catch {
      setError(L.error);
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;
  if (placement === 'top' && logo) return null;        // logotip bor — u avatar o'rnida, boshqaruv pastda
  if (placement === 'inline' && !logo) return null;
  if (!logo && later) return null;
  if (!logo) {
    return (
      <div className="bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-200 rounded-2xl p-3.5 flex items-center gap-3">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />
        <div className="w-12 h-12 rounded-xl bg-white border border-purple-200 flex items-center justify-center shrink-0">
          {busy ? <Loader2 className="w-5 h-5 text-purple-600 animate-spin" /> : <ImagePlus className="w-5 h-5 text-purple-600" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-black text-slate-900">{L.ask}</p>
          <p className="text-[11px] text-slate-600 leading-snug">{error || L.askHint}</p>
          <div className="flex gap-3 mt-1.5">
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-[11.5px] font-bold">{L.add}</button>
            <button onClick={() => { setLater(true); try { sessionStorage.setItem('fl_logo_later', '1'); } catch { /* ignore */ } }}
              className="text-[11.5px] font-bold text-slate-500">{L.later}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 px-1 -mt-1">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />
      {busy && <Loader2 className="w-3.5 h-3.5 text-purple-600 animate-spin" />}
      <span className="text-[11.5px] font-semibold text-slate-500">{error || L.title}</span>
      <button onClick={() => fileRef.current?.click()} disabled={busy} className="text-[11.5px] font-bold text-purple-700">{L.change}</button>
      <button onClick={remove} disabled={busy} className="text-[11.5px] font-bold text-rose-600 flex items-center gap-1">
        <Trash2 className="w-3.5 h-3.5" />{L.remove}
      </button>
    </div>
  );
};
