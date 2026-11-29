import React, { useEffect, useRef, useState } from 'react';
import { Clock, Gift, Loader2, Megaphone, RefreshCw, Target, X } from 'lucide-react';
import { isUz, useLanguage } from '../context/LanguageContext';
import { api, CommentOffer, IdealCustomerState } from '../lib/api';
import { timeAgo } from '../lib/format';

// Ideal mijoz (2026-11-29, user talabi): FindLead AVVAL tadbirkorning ideal mijozini aniqlaydi (masalan bolalar
// kiyimida — onalar: yoshi, qachon telefonda, qaysi tarmoqda, qaysi marketing ishlaydi), keyin post va videolar
// SHU odam uchun yoziladi. Pastda — izoh qoldirganga Direct'da birinchi bo'lib yuboriladigan taklif.
export const IdealCustomerCard: React.FC<{ businessId?: string }> = ({ businessId }) => {
  const { language } = useLanguage();
  const ru = language !== 'kk';
  const L = (uz: string, r: string, kk: string) => (isUz() ? uz : ru ? r : kk);

  const [data, setData] = useState<IdealCustomerState | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [offer, setOffer] = useState<CommentOffer>({ enabled: false, text: '' });
  const [offerSaved, setOfferSaved] = useState(false);
  const [offerErr, setOfferErr] = useState('');
  const poll = useRef<number | null>(null);

  const load = async (quiet = false) => {
    if (!businessId) return;
    try {
      setData(await api.idealCustomer(businessId));
      setErr('');
    } catch {
      if (!quiet) setErr(L("Ideal mijozni yuklab bo'lmadi.", 'Не удалось загрузить идеального клиента.', 'Идеал клиентті жүктеу мүмкін болмады.'));
    }
  };

  useEffect(() => {
    load();
    if (businessId) api.commentOffer(businessId).then(setOffer).catch(() => {});
    return () => { if (poll.current) window.clearInterval(poll.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  useEffect(() => {
    if (data?.status === 'updating' && !poll.current) {
      poll.current = window.setInterval(() => load(true), 8000);
    } else if (data?.status !== 'updating' && poll.current) {
      window.clearInterval(poll.current);
      poll.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.status]);

  const sendNote = async () => {
    const v = note.trim();
    if (!businessId || v.length < 2) return;
    setBusy(true);
    try {
      setData(await api.addIdealCustomerNote(businessId, v));
      setNote('');
    } catch {
      setErr(L("Saqlab bo'lmadi.", 'Не удалось сохранить.', 'Сақталмады.'));
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    if (!businessId) return;
    try { setData(await api.refreshIdealCustomer(businessId)); } catch { /* ignore */ }
  };

  const removeNote = async (i: number) => {
    if (!businessId) return;
    try { setData(await api.deleteIdealCustomerNote(businessId, i)); } catch { /* ignore */ }
  };

  const saveOffer = async (next: CommentOffer) => {
    if (!businessId) return;
    setOfferErr('');
    if (next.enabled && next.text.trim().length < 3) {
      setOfferErr(L('Avval taklif matnini yozing.', 'Сначала напишите текст предложения.', 'Алдымен ұсыныс мәтінін жазыңыз.'));
      return;
    }
    try {
      setOffer(await api.saveCommentOffer(businessId, next));
      setOfferSaved(true);
    } catch {
      setOfferErr(L("Saqlab bo'lmadi.", 'Не удалось сохранить.', 'Сақталмады.'));
    }
  };

  const p = data?.persona || {};
  const updating = data?.status === 'updating';
  const b = p.buyer;
  const chips = b ? [b.gender, b.age, b.location, b.income, b.family].filter(Boolean) : [];

  return (
    <div className="space-y-3">
      <div className="p-4 bg-white rounded-2xl border border-slate-200">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wide text-violet-600">
            <Target className="w-3.5 h-3.5" /> {L('Ideal mijozingiz', 'Ваш идеальный клиент', 'Идеал клиентіңіз')}
          </span>
          {updating ? (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-violet-600">
              <Loader2 className="w-3 h-3 animate-spin" /> {L('Tahlil qilinmoqda', 'Анализируется', 'Талдануда')}
            </span>
          ) : (
            <button onClick={refresh} className="inline-flex items-center gap-1 text-[10.5px] text-slate-400 hover:text-violet-600">
              <RefreshCw className="w-3 h-3" /> {data?.updated_at ? timeAgo(data.updated_at, language) : L('Yangilash', 'Обновить', 'Жаңарту')}
            </button>
          )}
        </div>
        <p className="text-[11.5px] text-slate-500 leading-snug mb-2">
          {L('FindLead post va videolarni aynan shu odam uchun tayyorlaydi.', 'FindLead готовит посты и видео именно для этого человека.', 'FindLead пост пен видеоны дәл осы адам үшін дайындайды.')}
        </p>

        {err && <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs mb-2">{err}</div>}

        {!p.summary ? (
          <p className="text-xs text-slate-500 leading-relaxed">
            {L("FindLead ideal mijozingizni aniqlamoqda — 1–3 daqiqa.", 'FindLead определяет вашего идеального клиента — 1–3 минуты.', 'FindLead идеал клиентіңізді анықтап жатыр — 1–3 минут.')}
          </p>
        ) : (
          <div className={`space-y-3 ${updating ? 'opacity-60' : ''}`}>
            <p className="text-[14px] font-semibold text-slate-900 leading-snug">{p.summary}</p>
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {chips.map((c, i) => <span key={i} className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[11px]">{c}</span>)}
              </div>
            )}
            {p.buyer_vs_user && <p className="text-[12px] text-slate-600 leading-snug">👤 {p.buyer_vs_user}</p>}

            {(p.daily_rhythm || (p.active_times || []).length > 0) && (
              <div className="p-2.5 rounded-xl bg-slate-50">
                <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 mb-1">
                  <Clock className="w-3 h-3" /> {L("Qachon telefonda", 'Когда в телефоне', 'Қашан телефонда')}
                  {(p.active_times || []).length > 0 && <span className="ml-auto font-semibold text-violet-600">{(p.active_times || []).join(' · ')}</span>}
                </div>
                {p.daily_rhythm && <p className="text-[12px] text-slate-600 leading-snug">{p.daily_rhythm}</p>}
              </div>
            )}

            {(p.platforms || []).length > 0 && (
              <div>
                <div className="text-[11px] font-bold text-slate-700 mb-1">{L('Qayerda', 'Где сидит', 'Қайда')}</div>
                <ul className="space-y-1">
                  {(p.platforms || []).map((x, i) => (
                    <li key={i} className="text-[12px] text-slate-600 leading-snug"><b className="text-slate-800">{x.name}</b>{x.why ? ` — ${x.why}` : ''}</li>
                  ))}
                </ul>
              </div>
            )}

            {(p.pains || []).length > 0 && (
              <div>
                <div className="text-[11px] font-bold text-slate-700 mb-1">{L('Uni nima qiynaydi', 'Что его беспокоит', 'Оны не мазалайды')}</div>
                <ul className="space-y-0.5">{(p.pains || []).map((x, i) => <li key={i} className="text-[12px] text-slate-600">• {x}</li>)}</ul>
              </div>
            )}
            {(p.desires || []).length > 0 && (
              <div>
                <div className="text-[11px] font-bold text-slate-700 mb-1">{L('Nimani xohlaydi', 'Чего хочет', 'Не қалайды')}</div>
                <ul className="space-y-0.5">{(p.desires || []).map((x, i) => <li key={i} className="text-[12px] text-slate-600">• {x}</li>)}</ul>
              </div>
            )}

            {(p.marketing_methods || []).length > 0 && (
              <div>
                <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 mb-1">
                  <Megaphone className="w-3 h-3" /> {L('Qaysi marketing ishlaydi', 'Какой маркетинг сработает', 'Қандай маркетинг жұмыс істейді')}
                </div>
                <ul className="space-y-1.5">
                  {(p.marketing_methods || []).map((m, i) => (
                    <li key={i} className="p-2 rounded-xl bg-slate-50 text-[12px] text-slate-600 leading-snug">
                      <b className="text-slate-800">{m.method}</b>{m.why ? ` — ${m.why}` : ''}
                      {m.how && <div className="text-violet-700 mt-0.5">→ {m.how}</div>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(p.content_angles || []).length > 0 && (
              <div>
                <div className="text-[11px] font-bold text-slate-700 mb-1">{L("Post va videolar mavzusi", 'Темы постов и видео', 'Пост пен видео тақырыптары')}</div>
                <ul className="space-y-0.5">{(p.content_angles || []).slice(0, 6).map((x, i) => <li key={i} className="text-[12px] text-slate-600">{i + 1}. {x}</li>)}</ul>
              </div>
            )}
            {p.unknown && <p className="text-[10.5px] text-slate-400 leading-snug">ⓘ {p.unknown}</p>}
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
          <p className="text-[11.5px] text-slate-500 leading-snug">
            {L("Adashgan bo'lsa yozing. Masalan: «Mijozlarim asosan buvilar, nevaralariga sovg'a oladi».", 'Если ошибся — напишите. Например: «Мои клиенты в основном бабушки, покупают подарки внукам».', 'Қателессе — жазыңыз. Мысалы: «Клиенттерім негізінен әжелер, немерелеріне сыйлық алады».')}
          </p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={600}
            rows={2}
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[13px] outline-none focus:border-violet-500 focus:bg-white resize-none"
          />
          <button onClick={sendNote} disabled={busy || note.trim().length < 2} className="w-full py-2 rounded-xl bg-violet-600 text-white text-[13px] font-bold disabled:opacity-40">
            {busy ? '…' : L('Saqlash', 'Сохранить', 'Сақтау')}
          </button>
          {(data?.notes || []).map((n, i) => ({ n, i })).reverse().map(({ n, i }) => (
            <div key={i} className="p-2.5 bg-slate-50 rounded-xl flex items-start gap-2">
              <p className="flex-1 text-xs text-slate-700 whitespace-pre-wrap break-words">{n.text}</p>
              <button onClick={() => removeNote(i)} className="w-6 h-6 shrink-0 rounded-lg text-slate-300 hover:text-rose-600 flex items-center justify-center"><X className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
            <Gift className="w-4 h-4 text-amber-500" /> {L("Izoh yozganlarga taklif", 'Предложение комментаторам', 'Пікір жазғандарға ұсыныс')}
          </span>
          <button
            role="switch"
            aria-checked={offer.enabled}
            onClick={() => saveOffer({ ...offer, enabled: !offer.enabled })}
            className={`w-10 h-6 rounded-full transition relative ${offer.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${offer.enabled ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
        </div>
        <p className="text-[11.5px] text-slate-500 leading-snug">
          {L("Kimdir postingizga izoh qoldirsa yoki qiziqsa, FindLead unga birinchi bo'lib Direct'da yozadi va shu taklifni aytadi. Chegirmani faqat siz belgilaysiz.",
            'Если кто-то оставит комментарий или проявит интерес — FindLead первым напишет ему в Direct с этим предложением. Скидку задаёте только вы.',
            'Біреу пікір қалдырса немесе қызықса — FindLead оған бірінші болып Direct-ке осы ұсыныспен жазады. Жеңілдікті тек сіз белгілейсіз.')}
        </p>
        <input
          value={offer.text}
          onChange={(e) => { setOffer({ ...offer, text: e.target.value }); setOfferSaved(false); }}
          maxLength={200}
          placeholder={L("Masalan: Izoh qoldirganlarga −10% chegirma, 3 kun", 'Например: −10% тем, кто оставил комментарий, 3 дня', 'Мысалы: Пікір қалдырғандарға −10%, 3 күн')}
          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[13px] outline-none focus:border-amber-500 focus:bg-white"
        />
        <button onClick={() => saveOffer(offer)} className="w-full py-2 rounded-xl bg-slate-900 text-white text-[13px] font-bold">
          {L('Saqlash', 'Сохранить', 'Сақтау')}
        </button>
        {offerErr && <p className="text-[12px] text-rose-600">{offerErr}</p>}
        {offerSaved && !offerErr && (
          <p className="text-[12px] text-emerald-700">
            {offer.enabled ? L('Yoqildi ✓', 'Включено ✓', 'Қосылды ✓') : L("Saqlandi (o'chiq)", 'Сохранено (выключено)', 'Сақталды (өшірулі)')}
          </p>
        )}
      </div>
    </div>
  );
};
