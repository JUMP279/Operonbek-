import React, { useState } from 'react';
import { Bell, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { pushAvailable, registerPush } from '../lib/push';

// Profil: «Bildirishnomalarni tekshirish» (2026-12-13) — faqat Android ilovada (push ko'prigi bor bo'lsa) ko'rinadi.
const T = {
  uz: { btn: 'Bildirishnomalarni tekshirish', ok: 'Yuborildi — telefoningizga xabar kelishi kerak.', none: "Telefon hali ulanmagan. Ilova sozlamalarida bildirishnomalarga ruxsat bering va qayta urinib ko'ring.", err: "Tekshirib bo'lmadi. Keyinroq urinib ko'ring." },
  ru: { btn: 'Проверить уведомления', ok: 'Отправлено — на телефон должно прийти уведомление.', none: 'Телефон ещё не подключён. Разрешите уведомления в настройках приложения и повторите.', err: 'Не удалось проверить. Попробуйте позже.' },
  kk: { btn: 'Хабарламаларды тексеру', ok: 'Жіберілді — телефонға хабарлама келуі керек.', none: 'Телефон әлі қосылмаған. Қосымша баптауларында хабарламаларға рұқсат беріп, қайталаңыз.', err: 'Тексеру мүмкін болмады. Кейінірек қайталаңыз.' },
};

export const PushTestSection: React.FC<{ lang: 'uz' | 'ru' | 'kk'; businessId: string | null }> = ({ lang, businessId }) => {
  const L = T[lang];
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!pushAvailable() || !businessId) return null;
  const run = async () => {
    setBusy(true);
    setMsg('');
    try {
      await registerPush(businessId);
      const r = await api.pushTest(businessId, lang);
      setMsg(r.sent > 0 ? L.ok : L.none);
    } catch {
      setMsg(L.err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1.5">
      <button type="button" onClick={run} disabled={busy}
        className="w-full py-2.5 rounded-xl border border-slate-200 bg-white text-[12px] font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 disabled:opacity-60">
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}{L.btn}
      </button>
      {msg && <p className="text-[11px] text-slate-500 leading-snug text-center">{msg}</p>}
    </div>
  );
};
