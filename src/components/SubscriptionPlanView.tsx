import { isAndroidApp } from '../lib/platform';
import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Crown, Loader2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api, PlanUsage } from '../lib/api';
import { ReferralCard } from './ReferralCard';
import { buyWithPlay, hasPlayBilling, initPlayBilling, loadPlayPrices, PLAN_UPDATED_EVENT } from '../lib/playBilling';

// Tarif — REAL (2026-11-08): joriy tarif va shu oydagi foydalanish backend'dan.
// Avval o'ylab topilgan imkoniyatlar (bank integratsiyasi, VIP menejer, raqobatchi radari...)
// va hech narsa saqlamaydigan "faollashtirish" bor edi. Onlayn to'lov hali ulanmagan.
// 2026-11-13: "Подключить" → POST /auth/plan (so'rov) → FindLead admini Telegram'da tasdiqlaydi.
export interface SubscriptionPlanViewProps {
  onBack: () => void;
  storeContext?: { businessId?: string };
}

type PlanId = 'starter' | 'growth' | 'business';

// Narx va funksiyalar backend bilan bir xil: services/billing.py (PLAN_PRICES_USD, PLAN_FEATURES), models/video.py
const PRICES: Record<PlanId, string> = { starter: '20', growth: '49.90', business: '79.99' };

// FindLead Studio tariflari (2026-12-14) — sayt src/lib/plans.ts bilan BIR XIL matn va bayroq. STUDIO_LIVE=false:
// eski matnlar. true — faqat backend'da Studio yoqilgach (OPERON_CODE_VIDEO_STUDIO=1, brend qahramoni, trendlar).
// Matnda texnologiya (kod/RunPod) aytilmaydi — "premium kinematik video".
const STUDIO_LIVE = true;
type L3 = 'uz' | 'ru' | 'kk';
const STUDIO_FEATS: Record<L3, Record<PlanId, string[]>> = {
  uz: {
    starter: ["Oyiga 15 ta video va 15 ta post", "7 janrdagi studiya videolari: kino, multfilm, anime, retro va boshqalar", "Oyiga 3 ta premium kinematik video", "Instagram va Telegram, siz tanlagan 1 marketpleys", "AI-sotuvchi mijozlarga 24/7 javob beradi"],
    growth: ["Har kuni: 1 ta video + 1 ta post", "Oyiga 8 ta premium kinematik video", "O'z brend qahramoningiz va u bilan multfilm-serial", "Har 2 haftada yangi trend formatlari", "Biznes va raqobatchilar tahlili, barcha 3 ta marketpleys"],
    business: ["Har kuni: 3 ta video + 3 ta post — eng ko'p ko'riladigan soatlarda", "Oyiga 15 ta premium kinematik video", "O'z brend qahramoningiz, serial va trend formatlari", "Navbatsiz tayyorlash, barcha funksiyalar va 3 ta marketpleys", "Admin bilan to'g'ridan-to'g'ri aloqa va yangi funksiyalarga birinchi kirish"],
  },
  ru: {
    starter: ['15 видео и 15 постов в месяц', 'Студийные видео в 7 жанрах: кино, мультфильм, аниме, ретро и другие', '3 премиальных кинематографичных видео в месяц', 'Instagram и Telegram, 1 маркетплейс на выбор', 'AI-продавец отвечает клиентам 24/7'],
    growth: ['Каждый день: 1 видео + 1 пост', '8 премиальных кинематографичных видео в месяц', 'Свой бренд-персонаж и мультсериал с ним', 'Новые трендовые форматы каждые 2 недели', 'Анализ бизнеса и конкурентов, все 3 маркетплейса'],
    business: ['Каждый день: 3 видео + 3 поста — в самые смотрибельные часы', '15 премиальных кинематографичных видео в месяц', 'Свой бренд-персонаж, сериал и трендовые форматы', 'Приоритетная подготовка, все функции и 3 маркетплейса', 'Прямая связь с админом и первый доступ к новым функциям'],
  },
  kk: {
    starter: ['Айына 15 видео және 15 пост', '7 жанрдағы студиялық видео: кино, мультфильм, аниме, ретро және т.б.', 'Айына 3 премиум кинематографиялық видео', 'Instagram және Telegram, таңдауыңызша 1 маркетплейс', '24/7 AI-сатушы клиенттерге жауап береді'],
    growth: ['Күн сайын: 1 видео + 1 пост', 'Айына 8 премиум кинематографиялық видео', 'Өз бренд-кейіпкеріңіз және онымен мультсериал', 'Әр 2 аптада жаңа трендтік форматтар', 'Бизнес пен бәсекелестер талдауы, барлық 3 маркетплейс'],
    business: ['Күн сайын: 3 видео + 3 пост — ең көп қаралатын сағаттарда', 'Айына 15 премиум кинематографиялық видео', 'Өз бренд-кейіпкеріңіз, сериал және трендтік форматтар', 'Кезексіз дайындау, барлық мүмкіндік және 3 маркетплейс', 'Әкімшімен тікелей байланыс және жаңа мүмкіндіктерге алғашқы қолжетімділік'],
  },
};
const STUDIO_TRIAL: Record<L3, string[]> = {
  uz: ["Har kuni: 1 ta video + 1 ta post", "7 janrdagi studiya videolari — o'zbek, rus va qozoq ovozida", "Instagram va Telegram", "AI-sotuvchi mijozlarga 24/7 javob beradi", "Kartasiz va majburiyatlarsiz"],
  ru: ['Каждый день: 1 видео + 1 пост', 'Студийные видео в 7 жанрах — с озвучкой на узбекском, русском и казахском', 'Instagram и Telegram', 'AI-продавец отвечает клиентам 24/7', 'Без карты и обязательств'],
  kk: ['Күн сайын: 1 видео + 1 пост', '7 жанрдағы студиялық видео — өзбек, орыс және қазақ дауысымен', 'Instagram және Telegram', '24/7 AI-сатушы клиенттерге жауап береді', 'Картасыз, міндеттемесіз'],
};
const STUDIO_UPSELL: Record<L3, string> = {
  uz: "💎 Pullik tariflarda videolaringizga premium kinematik kadrlar qo'shiladi — sifat sezilarli oshadi.",
  ru: '💎 В платных тарифах в ваши видео добавляются премиальные кинематографичные кадры — качество заметно выше.',
  kk: '💎 Ақылы тарифтерде видеоларыңызға премиум кинематографиялық кадрлар қосылады — сапа айтарлықтай артады.',
};

const T = {
  uz: {
    title: "Tarif", current: "Sizning tarifingiz", trial: "Sinov muddati", until: "gacha",
    usage: "Shu oyda foydalanilgan", videos: "AI-video", posts: "E'lon qilingan postlar",
    perMonth: "/ oy + QQS", active: "Joriy",
    soon: "Onlayn to'lov tez orada. Hozir: «Ulash» tugmasini bosing — biz bog'lanamiz, to'lovni qabul qilamiz va tarifni yoqamiz.",
    connect: "Bog'lash", pending: "Ariza yuborildi", pendingNote: (p: string) => `Tarif uchun so'rov ${p} yuborildi. To'lov uchun siz bilan bog'lanamiz.`,
    expired: "Muddat tugadi — FindLead to'xtatildi (video, postlar, mijozlarga javoblar, analitika). 7 kun ichida tarif tanlang, aks holda biznes ma'lumotlari o'chiriladi.",
    daysLeft: (n: number) => `qoldi ${n} kun`, reqError: "So'rovni yuborib bo'lmadi, qaytadan urinib ko'ring",
    features: (p: PlanId) => ({
      starter: [
        "Oyiga 15 AI-video va 15 post",
        "Kunora: bir kun video, bir kun post",
        "Instagram va Telegram",
        "Siz tanlagan 1 marketpleys — Kaspi, Wildberries yoki Uzum",
        "AI mijozlarga javob beradi, tovarlar va buyurtmalar",
      ],
      growth: [
        "Har kuni: 1 AI-video + 1 post",
        "Instagram va Telegram birgalikda",
        "Biznes va raqobatchilar tahlili",
        "Kaspi, Wildberries, Uzum — barcha 3 ta marketpleys",
        "FindLead'ning barcha funksiyalari",
      ],
      business: [
        "Har kuni: 3 AI-video + 3 post",
        "Reels soat 12:30, 18:30 va 21:30 da — eng ko'p ko'riladigan vaqt",
        "Barcha funksiyalar + barcha 3 ta marketpleys",
        "FindLead yangiliklari va yangi funksiyalarga erta kirish",
        "FindLead administratorlari bilan bog'lanish uchun to'g'ridan-to'g'ri aloqa",
      ],
    }[p]),
    adminContact: "FindLead administratorlari bilan aloqa",
    error: "Tarif ma'lumotlarini yuklab bo'lmadi",
  }, ru: {
    title: 'Тариф', current: 'Ваш тариф', trial: 'Пробный период', until: 'до',
    usage: 'Использовано в этом месяце', videos: 'AI-видео', posts: 'Опубликованные посты',
    perMonth: '/ мес + НДС', active: 'Текущий',
    soon: 'Онлайн-оплата скоро. Сейчас: нажмите «Подключить» — мы свяжемся, примем оплату и включим тариф.',
    connect: 'Подключить', pending: 'Заявка отправлена', pendingNote: (p: string) => `Заявка на тариф ${p} отправлена. Мы свяжемся с вами для оплаты.`,
    expired: 'Срок истёк — FindLead остановлен (видео, посты, ответы клиентам, аналитика). Выберите тариф в течение 7 дней, иначе данные бизнеса будут удалены.',
    daysLeft: (n: number) => `осталось ${n} дн.`, reqError: 'Не удалось отправить заявку, попробуйте ещё раз',
    features: (p: PlanId) => ({
      starter: [
        '15 AI-видео и 15 постов в месяц',
        'Через день: день видео, день пост',
        'Instagram и Telegram',
        '1 маркетплейс на выбор — Kaspi, Wildberries или Uzum',
        'AI отвечает клиентам, товары и заказы',
      ],
      growth: [
        'Каждый день: 1 AI-видео + 1 пост',
        'Instagram и Telegram вместе',
        'Анализ бизнеса и конкурентов',
        'Kaspi, Wildberries, Uzum — все 3 маркетплейса',
        'Все функции FindLead',
      ],
      business: [
        'Каждый день: 3 AI-видео + 3 поста',
        'Reels в 12:30, 18:30 и 21:30 — когда смотрят больше всего',
        'Все функции + все 3 маркетплейса',
        'Новости FindLead и ранний доступ к новым функциям',
        'Прямой контакт для связи с администраторами FindLead',
      ],
    }[p]),
    adminContact: 'Связь с администраторами FindLead',
    error: 'Не удалось загрузить данные тарифа',
  },
  kk: {
    title: 'Тариф', current: 'Сіздің тарифіңіз', trial: 'Сынақ кезеңі', until: 'дейін',
    usage: 'Осы айда қолданылды', videos: 'AI-бейне', posts: 'Жарияланған посттар',
    perMonth: '/ ай + ҚҚС', active: 'Ағымдағы',
    soon: 'Онлайн төлем жақында. Қазір: «Қосу» батырмасын басыңыз — біз хабарласып, төлемді қабылдап, тарифті қосамыз.',
    connect: 'Қосу', pending: 'Өтінім жіберілді', pendingNote: (p: string) => `${p} тарифіне өтінім жіберілді. Төлем үшін сізбен хабарласамыз.`,
    expired: 'Мерзім аяқталды — FindLead тоқтатылды (видео, пост, клиенттерге жауап, аналитика). 7 күн ішінде тариф таңдаңыз, әйтпесе бизнес деректері өшіріледі.',
    daysLeft: (n: number) => `${n} күн қалды`, reqError: 'Өтінім жіберілмеді, қайта көріңіз',
    features: (p: PlanId) => ({
      starter: [
        'Айына 15 AI-бейне және 15 пост',
        'Күн аралатып: бір күн бейне, бір күн пост',
        'Instagram және Telegram',
        'Таңдауыңызша 1 маркетплейс — Kaspi, Wildberries немесе Uzum',
        'AI клиенттерге жауап береді, тауарлар мен тапсырыстар',
      ],
      growth: [
        'Күн сайын: 1 AI-бейне + 1 пост',
        'Instagram және Telegram бірге',
        'Бизнес пен бәсекелестер талдауы',
        'Kaspi, Wildberries, Uzum — 3 маркетплейс',
        'FindLead-ның барлық мүмкіндіктері',
      ],
      business: [
        'Күн сайын: 3 AI-бейне + 3 пост',
        'Reels 12:30, 18:30 және 21:30-да — ең көп қарайтын уақытта',
        'Барлық мүмкіндік + 3 маркетплейс',
        'FindLead жаңалықтары және жаңа мүмкіндіктерге алғашқы қолжетімділік',
        'FindLead әкімшілерімен байланысуға тікелей контакт',
      ],
    }[p]),
    adminContact: 'FindLead әкімшілерімен байланыс',
    error: 'Тариф деректері жүктелмеді',
  },
};

const NAMES: Record<PlanId, string> = { starter: 'Starter', growth: 'Growth', business: 'Business' };

export const SubscriptionPlanView: React.FC<SubscriptionPlanViewProps> = ({ onBack, storeContext }) => {
  const { language } = useLanguage();
  const lang: 'uz' | 'ru' | 'kk' = language;
  const L = T[lang];
  const businessId = storeContext?.businessId;
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState<PlanId | null>(null);
  // Google Play Billing (2026-12-05): Android ilovada tariflar faqat Play orqali — narx Play'dan (mahalliy valyuta)
  const play = hasPlayBilling();
  const [playPrices, setPlayPrices] = useState<Partial<Record<PlanId, string>>>({});
  const [playMsg, setPlayMsg] = useState('');
  // Play'da mahsulotlar hali yaratilmagan/yuklanmagan bo'lsa — Android'da tariflar ko'rinmaydi (bo'sh tugma bo'lmasin)
  const showPlans = !isAndroidApp() || (play && Object.keys(playPrices).length > 0);

  const reloadUsage = () => { if (businessId) api.planUsage(businessId).then(setUsage).catch(() => {}); };

  useEffect(() => {
    if (!play) return;
    initPlayBilling();
    loadPlayPrices().then(setPlayPrices).catch(() => {});
    const on = () => reloadUsage();
    window.addEventListener(PLAN_UPDATED_EVENT, on);
    return () => window.removeEventListener(PLAN_UPDATED_EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, businessId]);

  const PM = {
    uz: { ok: "To'lov qabul qilindi — tarif yoqildi ✅", pending: "To'lov kutilmoqda — Google Play tasdiqlagach tarif o'zi yoqiladi.", error: "To'lov amalga oshmadi. Qaytadan urinib ko'ring.", btn: "Google Play orqali obuna" },
    ru: { ok: 'Оплата принята — тариф включён ✅', pending: 'Платёж ожидает подтверждения — тариф включится автоматически.', error: 'Оплата не прошла. Попробуйте ещё раз.', btn: 'Подписаться через Google Play' },
    kk: { ok: 'Төлем қабылданды — тариф қосылды ✅', pending: 'Төлем күтілуде — Google Play растағанда тариф өзі қосылады.', error: 'Төлем өтпеді. Қайталап көріңіз.', btn: 'Google Play арқылы жазылу' },
  }[lang];

  const buyPlay = async (p: PlanId) => {
    setSending(p);
    setError('');
    setPlayMsg('');
    try {
      const r = await buyWithPlay(p);
      if (r === 'ok') { setPlayMsg(PM.ok); reloadUsage(); }
      else if (r === 'pending') setPlayMsg(PM.pending);
      else if (r === 'error') setError(PM.error);
    } finally {
      setSending(null);
    }
  };

  const requestPlan = async (p: PlanId) => {
    setSending(p);
    setError('');
    try {
      await api.requestPlan(p);
      setUsage((u) => (u ? { ...u, pending_plan: p } : u));
    } catch {
      setError(L.reqError);
    } finally {
      setSending(null);
    }
  };

  useEffect(() => {
    if (!businessId) return;
    api.planUsage(businessId).then(setUsage).catch(() => setError(L.error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  const currentId: PlanId | null = usage && (['starter', 'growth', 'business'] as string[]).includes(usage.plan)
    ? (usage.plan as PlanId) : null;
  const expired = usage?.state === 'expired';
  const pending = (usage?.pending_plan || null) as PlanId | null;

  const bar = (used: number, limit: number) => (
    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
      <div className="h-full bg-purple-600 rounded-full" style={{ width: `${Math.min(100, (used / Math.max(1, limit)) * 100)}%` }} />
    </div>
  );

  return (
    <div className="flex-1 flex flex-col h-full bg-[#FAFBFD] overflow-x-hidden font-sans text-slate-900 w-full max-w-full">
      <div className="bg-white border-b border-slate-200/80 px-3 py-2.5 shrink-0 w-full flex items-center gap-2">
        <button onClick={onBack}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 active:scale-95">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-sm sm:text-base font-black tracking-tight flex items-center gap-1.5">
          <Crown className="w-4 h-4 text-purple-600" />{L.title}
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 w-full space-y-3 pb-16">
        {error && <p className="text-xs text-rose-600 font-semibold">{error}</p>}
        {playMsg && <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">{playMsg}</p>}
        {!usage && !error && <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 text-purple-600 animate-spin" /></div>}

        {expired && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-3 text-[12px] font-semibold">{L.expired}</div>
        )}
        {pending && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-3 text-[12px] font-semibold">
            {L.pendingNote(NAMES[pending] || pending)}
          </div>
        )}

        {usage && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-3">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{L.current}</p>
              <p className="text-lg font-black">
                {currentId ? NAMES[currentId] : L.trial}
                {usage.trial_end && (
                  <span className="text-[12px] font-semibold text-slate-500">
                    {' '}· {L.until} {new Date(usage.trial_end).toLocaleDateString((lang === 'uz' ? 'uz-UZ' : lang === 'kk' ? 'kk-KZ' : 'ru-RU'))}
                    {!expired && usage.days_left != null && ` (${L.daysLeft(usage.days_left)})`}
                  </span>
                )}
              </p>
            </div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{L.usage}</p>
            <div className="space-y-1">
              <div className="flex justify-between text-[12px] font-semibold"><span>{L.videos}</span><span>{usage.videos_used} / {usage.videos_limit}</span></div>
              {bar(usage.videos_used, usage.videos_limit)}
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[12px] font-semibold"><span>{L.posts}</span><span>{usage.posts_used} / {usage.posts_limit}</span></div>
              {bar(usage.posts_used, usage.posts_limit)}
            </div>
          </div>
        )}

        {usage?.admin_contact && (
          <div className="bg-purple-50 border border-purple-200 text-purple-900 rounded-2xl p-3 text-[12px] font-semibold">
            {L.adminContact}: {usage.admin_contact}
          </div>
        )}

        {/* Bepul sinov — alohida kartochka (sayt va landing bilan bir xil). 2026-11-15: sinov bir marta beriladi —
            faqat sinov FAOL bo'lganda ko'rinadi; tugagach yoki pullik tarifda kartochka chiqmaydi. */}
        {usage?.state === 'trial' && (
        <div className={`bg-white rounded-2xl p-3.5 space-y-2 border-2 border-dashed ${usage?.state === 'trial' ? 'border-emerald-500' : 'border-emerald-200'}`}>
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-black">{(lang === 'uz' ? "Bepul" : lang === 'kk' ? 'Тегін' : 'Бесплатно')}</p>
            {usage?.state === 'trial'
              ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{L.active}</span>
              : <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">🎁</span>}
          </div>
          <p className="text-[11px] text-slate-500">{(lang === 'uz' ? "FindLead'ni o'z biznesingizda sinab ko'ring" : lang === 'kk' ? 'FindLead-ды өз бизнесіңізде байқап көру' : 'Попробовать FindLead на своём бизнесе')}</p>
          <p className="text-[20px] font-black">$0 <span className="text-[12px] font-semibold text-slate-500">/ {(lang === 'uz' ? "14 kun" : lang === 'kk' ? '14 күн' : '14 дней')}</span></p>
          <ul className="space-y-1">
            {(STUDIO_LIVE ? STUDIO_TRIAL[(lang as L3) in STUDIO_TRIAL ? (lang as L3) : 'ru'] : (lang === 'uz' ? ["Har kuni: 1 ta video + 1 ta post", "Instagram va Telegram", "AI-sotuvchi mijozlarga 24/7 javob beradi", "Barcha funksiyalar, cheklovsiz", "Kartasiz va majburiyatlarsiz"] : lang === 'kk'
              ? ['Күн сайын: 1 бейне + 1 пост', 'Instagram және Telegram', '24/7 AI-сатушы клиенттерге жауап береді', 'Барлық мүмкіндік, шектеусіз', 'Картасыз, міндеттемесіз']
              : ['Каждый день: 1 видео + 1 пост', 'Instagram и Telegram', 'AI-продавец отвечает клиентам 24/7', 'Все функции, без ограничений', 'Без карты и обязательств'])
            ).map((f) => (
              <li key={f} className="text-[12px] text-slate-600 flex gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />{f}</li>
            ))}
          </ul>
          {STUDIO_LIVE && <p className="text-[11.5px] leading-snug rounded-xl bg-amber-50 text-amber-800 px-2.5 py-2">{STUDIO_UPSELL[(lang as L3) in STUDIO_UPSELL ? (lang as L3) : 'ru']}</p>}
          <p className="w-full h-10 rounded-xl text-[12.5px] font-bold flex items-center justify-center bg-emerald-50 text-emerald-700">
            {usage?.state === 'trial'
              ? ((lang === 'uz' ? `Faol · ${usage.days_left ?? '—'} kun qoldi` : lang === 'kk' ? `Белсенді · ${usage.days_left ?? '—'} күн қалды` : `Активен · осталось ${usage.days_left ?? '—'} дн.`))
              : ((lang === 'uz' ? "Sinov muddati foydalanilgan" : lang === 'kk' ? 'Сынақ мерзімі пайдаланылды' : 'Пробный период использован'))}
          </p>
        </div>
        )}

        {/* Google Play to'lov qoidasi (2026-11-16): Android ilovada raqamli xizmat tarifi sotilmaydi va tashqi
            to'lovga yo'naltirilmaydi — faqat joriy tarif holati ko'rinadi. Tariflar saytda (brauzerda) ulanadi. */}
        {showPlans && (['starter', 'growth', 'business'] as PlanId[]).map((p) => (
          <div key={p} className={`bg-white rounded-2xl p-3.5 space-y-2 border ${currentId === p ? 'border-purple-500' : 'border-slate-200/90'}`}>
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-black">{NAMES[p]}</p>
              {currentId === p && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">{L.active}</span>}
            </div>
            {play
              ? <p className="text-[20px] font-black">{playPrices[p] || '…'} <span className="text-[12px] font-semibold text-slate-500">/ {lang === 'uz' ? 'oy' : lang === 'kk' ? 'ай' : 'мес'}</span></p>
              : <p className="text-[20px] font-black">${PRICES[p]} <span className="text-[12px] font-semibold text-slate-500">{L.perMonth}</span></p>}
            <ul className="space-y-1">
              {(STUDIO_LIVE ? STUDIO_FEATS[(lang as L3) in STUDIO_FEATS ? (lang as L3) : 'ru'][p] : L.features(p)).map((f) => (
                <li key={f} className="text-[12px] text-slate-600 flex gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />{f}</li>
              ))}
            </ul>
            {!(currentId === p && !expired) && (
              <button
                onClick={() => (play ? buyPlay(p) : requestPlan(p))}
                disabled={!!sending || (!play && pending === p) || (play && !playPrices[p])}
                className={`w-full h-10 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition ${
                  pending === p ? 'bg-amber-100 text-amber-800' : 'bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-60'}`}>
                {sending === p && <Loader2 className="w-4 h-4 animate-spin" />}
                {play ? PM.btn : pending === p ? L.pending : L.connect}
              </button>
            )}
          </div>
        ))}

        {!isAndroidApp() && <p className="text-center text-[11px] text-slate-500">{L.soon}</p>}

        {/* 2026-11-19: «Пригласить друзей» — tarif bo'limining eng pastida (sayt ham shunday) */}
        {usage && <ReferralCard lang={lang} />}
      </div>
    </div>
  );
};
