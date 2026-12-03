import React, { useEffect, useState } from 'react';
import {
  getCookieChoice, hasThirdParty, onCookieSettingsOpen, setCookieChoice, type CookieChoice,
} from '../lib/cookieConsent';

// Cookie banneri (2026-12-03). Sayt va ilovada BIR XIL fayl (faqat policyHref farq qiladi).
// Ko'rinadi: tashqi analitika sozlangan va foydalanuvchi hali tanlamagan bo'lsa, yoki "Cookie sozlamalari" bosilganda.
// Ikkala tugma teng ko'rinishda — "rad etish" yashirilmaydi (aldovchi dizayn emas).

type Lang = 'uz' | 'ru' | 'kk';

const T = {
  title: { uz: 'Cookie va analitika', ru: 'Cookie и аналитика', kk: 'Cookie және аналитика' },
  text: {
    uz: "Kirish, til va sozlamalar uchun zarur ma'lumotlarni saqlaymiz — ularsiz sayt ishlamaydi. Ruxsat bersangiz, xizmatni yaxshilash uchun analitika (Google Analytics, Yandex Metrika, Meta Pixel) ham ishlatamiz.",
    ru: 'Мы сохраняем необходимые данные для входа, языка и настроек — без них сайт не работает. С вашего согласия мы также используем аналитику (Google Analytics, Яндекс Метрика, Meta Pixel), чтобы улучшать сервис.',
    kk: 'Кіру, тіл және баптаулар үшін қажетті деректерді сақтаймыз — оларсыз сайт жұмыс істемейді. Келісіміңізбен қызметті жақсарту үшін аналитиканы да (Google Analytics, Яндекс Метрика, Meta Pixel) қолданамыз.',
  },
  more: { uz: 'Cookie siyosati', ru: 'Политика cookie', kk: 'Cookie саясаты' },
  all: { uz: 'Hammasini qabul qilish', ru: 'Принять все', kk: 'Барлығын қабылдау' },
  nec: { uz: 'Faqat zarurlari', ru: 'Только необходимые', kk: 'Тек қажеттілері' },
};

function currentLang(): Lang {
  try {
    const l = localStorage.getItem('operon_language');
    return l === 'ru' || l === 'kk' ? l : 'uz';
  } catch {
    return 'uz';
  }
}

export function CookieBanner({ policyHref = '/cookies' }: { policyHref?: string }) {
  const [open, setOpen] = useState(() => hasThirdParty() && getCookieChoice() === null);
  useEffect(() => onCookieSettingsOpen(() => setOpen(true)), []);
  if (!open) return null;

  const lang = currentLang();
  const choose = (c: CookieChoice) => { setCookieChoice(c); setOpen(false); };
  const external = /^https?:/.test(policyHref);

  return (
    <div role="dialog" aria-live="polite" aria-label={T.title[lang]}
      className="fixed inset-x-0 bottom-0 z-[90] p-3 sm:p-4 pointer-events-none">
      <div className="pointer-events-auto mx-auto max-w-[720px] rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl p-4 sm:p-5">
        <p className="text-[15px] font-semibold">{T.title[lang]}</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
          {T.text[lang]}{' '}
          <a href={policyHref} className="underline text-slate-900"
            {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>{T.more[lang]}</a>
        </p>
        <div className="mt-3.5 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
          <button type="button" onClick={() => choose('necessary')}
            className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-[14px] font-semibold text-slate-900 hover:border-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            {T.nec[lang]}
          </button>
          <button type="button" onClick={() => choose('all')}
            className="rounded-full bg-slate-900 px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            {T.all[lang]}
          </button>
        </div>
      </div>
    </div>
  );
}
