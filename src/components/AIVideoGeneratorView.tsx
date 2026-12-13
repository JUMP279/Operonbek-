import { isUz } from '../context/LanguageContext';
import { OwnerIdeasCard } from './OwnerIdeasCard';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Film,
  Library,
  RefreshCw,
  Loader2,
  AlertCircle,
  CalendarClock,
  Wand2,
  Check,
  ChevronDown,
  ChevronUp,
  Upload,
  Pencil,
  X,
  Clock,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { AiReportButton } from './AiReportButton';
import { ApprovalSwitch, ReviewActions } from './ApprovalSwitch';
import { api, ApiError, CharacterCandidate, VideoItem, VideoOnboarding, VideoPlan, VideoPlanItem, VideoProfile } from '../lib/api';
import { formatDay, nearFirst } from '../lib/format';
import { NicheGate } from './NicheGate';
import { TrialStartCard } from './TrialStartCard';

export interface AIVideoGeneratorViewProps {
  onBack: () => void;
  storeContext?: { businessId?: string };
}

type Tab = 'plan' | 'library';

const DIRECTIONS = {
  uz: ["Mahsulotlarni ko'rsatish", "Aksiyalar va chegirmalar", "Qanday ishlaymiz (sahna ortida)", "Sharhlar va ishonch", "Foydali maslahatlar"], ru: ['Показ товаров', 'Акции и скидки', 'Как мы работаем (закулисье)', 'Отзывы и доверие', 'Полезные советы'],
  kk: ['Тауарларды көрсету', 'Акциялар мен жеңілдіктер', 'Қалай жұмыс істейміз', 'Пікірлер мен сенім', 'Пайдалы кеңестер'],
};
const GENRES = {
  uz: ["Reklama (dinamik)", "Estetika / shinam", "Yumor", "Yangiliklar / faktlar", "Emotsional hikoya"], ru: ['Реклама (динамично)', 'Эстетика / уютно', 'Юмор', 'Новости / факты', 'Эмоциональная история'],
  kk: ['Жарнама (серпінді)', 'Эстетика / жайлы', 'Әзіл', 'Жаңалық / факт', 'Эмоциялық әңгіме'],
};

const T = {
  uz: {
    title: "AI video", back: "Orqaga", plan: "Reja", library: "Mening videolarim",
    wizTitle: "Videolaringizni sozlaymiz (bir marta)",
    wizHint: "FindLead har bir videoni shu qoidalar asosida tayyorlaydi.",
    q1: "Videolar nima haqida bo'lishi kerak?", q2: "Qaysi janrda?", q3: "Video qahramoni kim bo'ladi? Videolar UGC uslubida olinadi — go'yo haqiqiy xaridor telefonga olgandek.",
    q4: "Video davomiyligi", sec: (n: number) => (n === 0 ? "Avto" : `${n} sek`),
    q5: "Video uslubi", styleReal: "Realistik", styleCartoon: "Multik", stylePixel: "Pikselli", styleHint: "Qahramon va video qanday ko'rinadi.",
    secHint: "Avto — FindLead g'oya va formatga qarab uzunlikni o'zi tanlaydi (5-20 soniya), shuning uchun videolar turli uzunlikda chiqadi. Yoki maksimalni qo'lda belgilang.",
    styleSilent: "So'zsiz · musiqa", styleCloseup: "Yaqin plan", styleWide: "To'liq bo'y",
    own: "O'z variantingiz…", yes: "O'zim tanlayman", no: "AI tanlasin",
    photo: "Qahramon rasmi", photoHint: "Rasm yuklang — AI qahramonni tavsiflaydi va uni videoda ko'rsatadi.",
    note: "Qanday qahramon kerak?", notePh: "Masalan: keksa mehribon barista / quvnoq qiz / kulgili mushuk",
    oneHero: "Barcha videolarda BIR xil qahramon bo'ladi.",
    findPin: "Pinterestda topish", pinLink: "Pinterest havolasi", upload: "O'z rasmingiz", noPhoto: "Tavsif bo'yicha yaratish (AI)",
    aiHint: "FindLead do'koningizga mos qahramonni o'zi tanlaydi va ko'rsatadi. Yoqmasa — «Yana variant» tugmasini bosing.",
    aiAnother: "Yana variant", aiMaking: "AI qahramonni yaratmoqda (1 daqiqagacha)…",
    pinLinkPh: "https://pin.it/… yoki pinterest.com/pin/…", usePin: "Olish",
    searching: "Pinterestda qahramonlarni qidirmoqdamiz…", pickOne: "Qahramonni tanlang:", nothing: "Hech narsa topilmadi — tavsifni aniqlashtiring.",
    more: "Yana variantlar",
    analyzing: "AI qahramonni o'rganmoqda (2 daqiqagacha)…", heroReady: "Qahramon saqlandi — u har bir videoda bo'ladi",
    heroText: "Qahramon tavsif bo'yicha yaratildi", heroFail: "Rasmni o'rganib bo'lmadi — qahramonni so'z bilan tavsiflang va «Tavsif bo'yicha yaratish» tugmasini bosing.",
    change: "Qahramonni almashtirish",
    pinErr: { not_pinterest: "Aynan Pinterestdan havola kerak. Boshqa rasm — «O'z rasmingiz» orqali yuklang.", no_image: "Havolada rasm yo'q.", generic: "Rasmni olishning iloji bo'lmadi — qayta urinib ko'ring." },
    extra: "Yana qoidalar (ixtiyoriy)", extraPh: "Masalan: har doim do'kon tabelasini ko'rsatish",
    save: "Saqlash", saving: "Saqlayapmiz…",
    timesTitle: "Qachon nashr qilish?",
    cadence: (c: VideoPlan['cadence']) =>
      `Sizning tarifingiz: oyiga ${c.monthly} video — ${c.per_day > 1 ? `${c.per_day} kuniga` : c.every_days === 2 ? 'har 2 kunda' : 'har kuni'}.`,
    timesHint: "Video oldindan yaratiladi va Instagramda (Reels + Stories) tanlangan vaqtda chiqadi. Eng yaxshi vaqt (mahalliy vaqt bilan): 12:30, 18:30, 21:30. Tungi vaqtni (00:00–07:00) FindLead almashtiradi — tunda Reels deyarli ko'rsatilmaydi.",
    time: "Vaqt", start: "Planni ishga tushirish", starting: "Plan yaratilmoqda…",
    upcoming: "Yaqin oradagi videolar", editStyle: "Uslub va sozlamalarni o'zgartirish", stop: "Planni to'xtatish",
    stopConfirm: "Haqiqatan ham to'xtatasizmi? Kelgusi videolar o'chiriladi.",
    pendingScript: "Ssenariy avvalgi video chiqqandan keyin paydo bo'ladi",
    preparing: "AI ssenariy yozmoqda…",
    ready: "Video tayyor — jadval bo'yicha chiqadi", published: "Nashr etilgan", failed: "Bo'lmadi",
    scenario: "Ssenariy", other: "Boshqa variant",
    videoLang: "Video tili (ovoz va subtitrlar)", langKk: "Qozoqcha", langUz: "O'zbekcha", langRu: "Ruscha",
    askTitle: "Bu videoni qanday tayyorlashim kerak?",
    askPh: "O'z istagingizni yozing… (bo'sh qoldirishingiz mumkin)",
    byWish: "O'zimcha qilish", byAi: "O'zingiz o'ylab toping", cancel: "Bekor qilish", writing: "Yangi ssenariy yozilmoqda…",
    empty: "Hozircha video yo'q.",
    errors: { network: "Server bilan aloqa yo'q.", generic: "Xato — yana urinib ko'ring.", busy: "Bu video allaqachon tayyorlanmoqda — o'zgartirib bo'lmaydi.", swapLimit: "Almashtirish limiti tugadi: sinov davridagi 2 ta video qoldi." },
    swapsLeft: (n: number) => n > 0 ? `Yana ${n} marta almashtirish mumkin (14 ta tayyor videodan)` : "Almashtirish limiti tugadi — 2 ta video qoldi",
    otherVideo: "Boshqa video",
  }, ru: {
    title: 'AI видео', back: 'Назад', plan: 'План', library: 'Мои видео',
    wizTitle: 'Настроим ваши видео (один раз)',
    wizHint: 'FindLead будет делать каждое видео по этим правилам.',
    q1: 'О чём должны быть видео?', q2: 'В каком жанре?', q3: 'Кто будет героем видео? Видео снимаются в стиле UGC — как будто настоящий покупатель снял на телефон.',
    q4: 'Длительность видео', sec: (n: number) => (n === 0 ? 'Авто' : `${n} сек`),
    q5: 'Стиль видео', styleReal: 'Реалистичный', styleCartoon: 'Мультик', stylePixel: 'Пиксельный', styleHint: 'Как выглядят персонаж и видео.',
    secHint: 'Авто — FindLead сам выбирает длину под идею и формат (5-20 сек), поэтому видео получаются разной длины. Или задайте максимум вручную.',
    styleSilent: 'Без слов · музыка', styleCloseup: 'Крупный план', styleWide: 'В полный рост',
    own: 'Свой вариант…', yes: 'Выберу сам', no: 'Пусть AI подберёт',
    photo: 'Фото героя', photoHint: 'Загрузите фото — AI опишет героя и будет показывать его в видео.',
    note: 'Какой герой нужен?', notePh: 'Например: пожилой добрый бариста / весёлая девушка / смешной кот',
    oneHero: 'Во всех видео будет ОДИН и тот же герой.',
    findPin: 'Найти в Pinterest', pinLink: 'Ссылка Pinterest', upload: 'Своё фото', noPhoto: 'Создать по описанию (AI)',
    aiHint: 'FindLead сам подберёт героя под ваш магазин и покажет его. Не нравится — нажмите «Ещё вариант».',
    aiAnother: 'Ещё вариант', aiMaking: 'AI создаёт героя (до 1 минуты)…',
    pinLinkPh: 'https://pin.it/… или pinterest.com/pin/…', usePin: 'Взять',
    searching: 'Ищем героев в Pinterest…', pickOne: 'Выберите героя:', nothing: 'Ничего не нашлось — уточните описание.',
    more: 'Ещё варианты',
    analyzing: 'AI изучает героя (до 2 минут)…', heroReady: 'Герой сохранён — он будет в каждом видео',
    heroText: 'Герой создан по описанию', heroFail: 'Не удалось изучить фото — опишите героя словами и нажмите «Создать по описанию».',
    change: 'Сменить героя',
    pinErr: { not_pinterest: 'Нужна ссылка именно с Pinterest. Другое фото — загрузите через «Своё фото».', no_image: 'По ссылке нет картинки.', generic: 'Не удалось взять фото — попробуйте ещё раз.' },
    extra: 'Ещё правила (необязательно)', extraPh: 'Например: всегда показывать вывеску магазина',
    save: 'Сохранить', saving: 'Сохраняем…',
    timesTitle: 'Когда публиковать?',
    cadence: (c: VideoPlan['cadence']) =>
      `Ваш тариф: ${c.monthly} видео в месяц — ${c.per_day > 1 ? `${c.per_day} в день` : c.every_days === 2 ? 'каждые 2 дня' : 'каждый день'}.`,
    timesHint: 'Видео создаётся заранее и выходит в Instagram (Reels + Stories) в выбранное время. Лучшее время (по местному времени): 12:30, 18:30, 21:30. Ночное время (00:00–07:00) FindLead заменит — ночью Reels почти не показывают.',
    time: 'Время', start: 'Запустить план', starting: 'Создаём план…',
    upcoming: 'Ближайшие видео', editStyle: 'Изменить стиль и настройки', stop: 'Остановить план',
    stopConfirm: 'Точно остановить? Будущие видео удалятся.',
    pendingScript: 'Сценарий появится после выхода предыдущего видео',
    preparing: 'AI пишет сценарий…',
    ready: 'Видео готово — выйдет по расписанию', published: 'Опубликовано', failed: 'Не получилось',
    scenario: 'Сценарий', other: 'Другой вариант',
    videoLang: 'Язык видео (озвучка и субтитры)', langKk: 'Қазақша', langUz: 'Узбекский', langRu: 'Русский',
    askTitle: 'Как мне сделать это видео?',
    askPh: 'Напишите своё пожелание… (можно оставить пустым)',
    byWish: 'Сделать по-моему', byAi: 'Придумай сам', cancel: 'Отмена', writing: 'Пишем новый сценарий…',
    empty: 'Пока нет видео.',
    errors: { network: 'Нет связи с сервером.', generic: 'Ошибка — попробуйте ещё раз.', busy: 'Это видео уже готовится — изменить нельзя.', swapLimit: 'Лимит замен исчерпан: осталось 2 видео пробного периода.' },
    swapsLeft: (n: number) => n > 0 ? `Можно заменить ещё ${n} раз (из 14 готовых видео)` : 'Лимит замен исчерпан — осталось 2 видео',
    otherVideo: 'Другое видео',
  },
  kk: {
    title: 'AI бейне', back: 'Артқа', plan: 'Жоспар', library: 'Бейнелерім',
    wizTitle: 'Бейнелеріңізді баптайық (бір рет)',
    wizHint: 'FindLead әр бейнені осы ережелер бойынша жасайды.',
    q1: 'Бейнелер не туралы болсын?', q2: 'Қандай жанрда?', q3: 'Бейне кейіпкері кім болады? Бейнелер UGC стилінде — нағыз сатып алушы телефонға түсіргендей.',
    q4: 'Бейне ұзақтығы', sec: (n: number) => (n === 0 ? 'Авто' : `${n} сек`),
    q5: 'Бейне стилі', styleReal: 'Шынайы', styleCartoon: 'Мультфильм', stylePixel: 'Пиксельді', styleHint: 'Кейіпкер мен бейне қалай көрінеді.',
    secHint: 'Авто — FindLead идея мен форматқа қарай ұзақтықты өзі таңдайды (5-20 сек), сондықтан бейнелер әртүрлі ұзақтықта болады. Немесе ең ұзақ шекті қолмен қойыңыз.',
    styleSilent: 'Сөзсіз · музыка', styleCloseup: 'Жақын план', styleWide: 'Толық бойымен',
    own: 'Өз нұсқаңыз…', yes: 'Өзім таңдаймын', no: 'AI таңдасын',
    photo: 'Кейіпкер суреті', photoHint: 'Сурет жүктеңіз — AI кейіпкерді сипаттап, бейнеде көрсетеді.',
    note: 'Қандай кейіпкер керек?', notePh: 'Мысалы: қарт мейірімді бариста / көңілді қыз / күлкілі мысық',
    oneHero: 'Барлық бейнеде БІР ғана кейіпкер болады.',
    findPin: 'Pinterest-тен табу', pinLink: 'Pinterest сілтемесі', upload: 'Өз суретім', noPhoto: 'Сипаттама бойынша жасау (AI)',
    aiHint: 'FindLead дүкеніңізге сай кейіпкерді өзі таңдап, көрсетеді. Ұнамаса — «Басқа нұсқа» басыңыз.',
    aiAnother: 'Басқа нұсқа', aiMaking: 'AI кейіпкер жасап жатыр (1 минутқа дейін)…',
    pinLinkPh: 'https://pin.it/… немесе pinterest.com/pin/…', usePin: 'Алу',
    searching: 'Pinterest-тен кейіпкер іздеп жатырмыз…', pickOne: 'Кейіпкерді таңдаңыз:', nothing: 'Ештеңе табылмады — сипаттаманы нақтылаңыз.',
    more: 'Басқа нұсқалар',
    analyzing: 'AI кейіпкерді зерттеп жатыр (2 минутқа дейін)…', heroReady: 'Кейіпкер сақталды — ол әр бейнеде болады',
    heroText: 'Кейіпкер сипаттама бойынша жасалды', heroFail: 'Суретті зерттеу мүмкін болмады — кейіпкерді сөзбен сипаттап, «Сипаттама бойынша жасау» басыңыз.',
    change: 'Кейіпкерді ауыстыру',
    pinErr: { not_pinterest: 'Тек Pinterest сілтемесі керек. Басқа суретті «Өз суретім» арқылы жүктеңіз.', no_image: 'Сілтемеде сурет жоқ.', generic: 'Суретті алу мүмкін болмады — қайталаңыз.' },
    extra: 'Қосымша ереже (міндетті емес)', extraPh: 'Мысалы: дүкен маңдайшасын әрдайым көрсету',
    save: 'Сақтау', saving: 'Сақталуда…',
    timesTitle: 'Қашан жариялау керек?',
    cadence: (c: VideoPlan['cadence']) =>
      `Тарифіңіз: айына ${c.monthly} бейне — ${c.per_day > 1 ? `күніне ${c.per_day}` : c.every_days === 2 ? '2 күнде 1' : 'күн сайын'}.`,
    timesHint: 'Бейне алдын ала жасалып, таңдалған уақытта Instagram-ға (Reels + Stories) шығады. Ең жақсы уақыт (жергілікті уақыт бойынша): 12:30, 18:30, 21:30. Түнгі уақытты (00:00–07:00) FindLead ауыстырады — түнде Reels-ті аз көрсетеді.',
    time: 'Уақыт', start: 'Жоспарды бастау', starting: 'Жоспар жасалуда…',
    upcoming: 'Жақын бейнелер', editStyle: 'Стиль мен баптауды өзгерту', stop: 'Жоспарды тоқтату',
    stopConfirm: 'Шынымен тоқтатасыз ба? Болашақ бейнелер өшеді.',
    pendingScript: 'Сценарий алдыңғы бейне шыққаннан кейін дайын болады',
    preparing: 'AI сценарий жазуда…',
    ready: 'Бейне дайын — кесте бойынша шығады', published: 'Жарияланды', failed: 'Шықпады',
    scenario: 'Сценарий', other: 'Басқа нұсқа',
    videoLang: 'Бейне тілі (дыбыс пен субтитр)', langKk: 'Қазақша', langUz: 'Өзбекше', langRu: 'Русский',
    askTitle: 'Бұл бейнені қалай жасайын?',
    askPh: 'Тілегіңізді жазыңыз… (бос қалдыруға болады)',
    byWish: 'Менің айтқанымдай', byAi: 'Өзің ойлап тап', cancel: 'Бас тарту', writing: 'Жаңа сценарий жазылуда…',
    empty: 'Әзірге бейне жоқ.',
    errors: { network: 'Серверге қосылу жоқ.', generic: 'Қате — қайталап көріңіз.', busy: 'Бұл бейне дайындалуда — өзгерту мүмкін емес.', swapLimit: 'Ауыстыру лимиті таусылды: сынақ кезеңінің 2 бейнесі қалды.' },
    swapsLeft: (n: number) => n > 0 ? `Тағы ${n} рет ауыстыруға болады (14 дайын бейненің ішінен)` : 'Ауыстыру лимиті таусылды — 2 бейне қалды',
    otherVideo: 'Басқа бейне',
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
function localWhen(iso: string, lang: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${formatDay(iso, lang)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fileToBase64(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = reject;
    r.readAsDataURL(f);
  });
}

export const AIVideoGeneratorView: React.FC<AIVideoGeneratorViewProps> = ({ onBack, storeContext }) => {
  const { language } = useLanguage();
  const lang: 'uz' | 'ru' | 'kk' = language;
  const L = T[lang];
  const businessId = storeContext?.businessId;

  const [tab, setTab] = useState<Tab>('plan');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<VideoProfile | null>(null);
  const [profileDone, setProfileDone] = useState(false);
  const [editing, setEditing] = useState(false);
  const [plan, setPlan] = useState<VideoPlan | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);

  // so'rovnoma
  const [direction, setDirection] = useState('');
  const [genre, setGenre] = useState('');
  const [hasChar, setHasChar] = useState<boolean | null>(null);
  const [charNote, setCharNote] = useState('');
  const [extra, setExtra] = useState('');
  const [seconds, setSeconds] = useState<0 | 10 | 15 | 20>(0);
  const [artStyle, setArtStyle] = useState<'realistic' | 'cartoon' | 'pixel'>('realistic');
  const [cLang, setCLang] = useState<'uz' | 'ru' | 'kk' | ''>('');
  const [saving, setSaving] = useState(false);

  // qahramon (bitta, doimiy): Pinterest qidiruv / havola / o'z rasmi / matn
  const [charMode, setCharMode] = useState<'search' | 'link' | null>(null);
  const [candidates, setCandidates] = useState<CharacterCandidate[] | null>(null);
  const [charBusy, setCharBusy] = useState<'search' | 'pick' | 'text' | null>(null);
  const [pinLink, setPinLink] = useState('');
  const [charErr, setCharErr] = useState('');
  // 2026-11-18: real odam surati — faqat o'zi yoki yozma roziligi bilan (Правила использования /aup; to'lov provayderi talabi)
  const [photoOk, setPhotoOk] = useState(false);

  // vaqtlar
  const [times, setTimes] = useState<string[]>(['12:30', '18:30', '21:30']);
  const [starting, setStarting] = useState(false);

  // "boshqa tuz"
  const [open, setOpen] = useState<string | null>(null);
  const [askFor, setAskFor] = useState<VideoPlanItem | null>(null);
  const [wish, setWish] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const refreshUntil = useRef(0);
  const waitingScript = useRef(false);
  const [needsNiche, setNeedsNiche] = useState(false);
  // Bepul sinov: 14 video paketi shartlari (2026-11-19)
  const [onb, setOnb] = useState<VideoOnboarding | null>(null);
  const [langBusy, setLangBusy] = useState<string | null>(null);  // eng yaqin video ssenariysi hali yozilmagan

  const errText = (e: unknown) => {
    if (e instanceof ApiError) {
      if (e.status === 0) return L.errors.network;
      if (e.status === 409 && e.message === 'swap_limit') return L.errors.swapLimit;
      if (e.status === 409) return L.errors.busy;
    }
    return L.errors.generic;
  };

  const load = async () => {
    if (!businessId) { setLoading(false); return; }
    setLoading(true);
    setError('');
    api.brand(businessId).then((b) => setNeedsNiche(b.needs_niche)).catch(() => {});
    api.videoOnboarding(businessId).then(setOnb).catch(() => {});
    try {
      const [pr, pl] = await Promise.all([api.videoProfile(businessId), api.videoPlan(businessId)]);
      setProfile(pr.profile);
      setProfileDone(pr.done);
      setPlan(pl);
      if (pr.profile) {
        setDirection(pr.profile.direction || '');
        setGenre(pr.profile.genre || '');
        setHasChar(pr.profile.has_character);
        setCharNote(pr.profile.character_note || '');
        setExtra(pr.profile.extra || '');
        setSeconds(([10, 15, 20] as const).includes(pr.profile.seconds as 10) ? (pr.profile.seconds as 0 | 10 | 15 | 20) : 0);
        setArtStyle((['realistic', 'cartoon', 'pixel'] as const).includes(pr.profile.art_style as 'realistic') ? (pr.profile.art_style as 'realistic' | 'cartoon' | 'pixel') : 'realistic');
        setCLang((pr.profile.lang as 'uz' | 'ru' | 'kk') || '');
      }
      if (pl.settings?.times?.length) setTimes((t) => pl.settings!.times!.concat(t.filter((x) => !pl.settings!.times!.includes(x))).slice(0, 3));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  const loadVideos = async () => {
    if (!businessId) return;
    try {
      setVideos((await api.videos(businessId)).videos);
    } catch {
      /* keyin */
    }
  };

  useEffect(() => {
    load();
    loadVideos();
    // Reja yaratilgandan keyin dastlabki ssenariylar fonda yoziladi — bir muddat yangilab turamiz
    const t = window.setInterval(() => {
      if ((Date.now() < refreshUntil.current || waitingScript.current) && businessId) {
        api.videoPlan(businessId).then(setPlan).catch(() => {});
      }
    }, 10000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  // Qahramon JSON fonda tayyorlanayotganda profilni yangilab turamiz
  const analyzing = profile?.character_status === 'analyzing';
  useEffect(() => {
    if (!analyzing || !businessId) return;
    const t = window.setInterval(() => {
      api.videoProfile(businessId).then((pr) => setProfile(pr.profile)).catch(() => {});
    }, 5000);
    return () => window.clearInterval(t);
  }, [analyzing, businessId]);

  const pinErrText = (e: unknown) => {
    if (e instanceof ApiError) {
      if (e.status === 0) return L.errors.network;
      if (e.message === 'not_pinterest') return L.pinErr.not_pinterest;
      if (e.message === 'no_image') return L.pinErr.no_image;
    }
    return L.pinErr.generic;
  };

  const searchHeroes = async () => {
    if (!businessId || charBusy) return;
    setCharMode('search');
    setCharBusy('search');
    setCharErr('');
    setCandidates(null);
    try {
      setCandidates((await api.characterSearch(businessId, charNote.trim())).items);
    } catch (e) {
      setCharErr(errText(e));
    } finally {
      setCharBusy(null);
    }
  };

  const pickHero = async (src: { image_url?: string; link?: string }) => {
    if (!businessId || charBusy) return;
    setCharBusy('pick');
    setCharErr('');
    try {
      await api.characterPick(businessId, src, charNote.trim());
      setCandidates(null);
      setCharMode(null);
      setPinLink('');
      setProfile((await api.videoProfile(businessId)).profile);
    } catch (e) {
      setCharErr(pinErrText(e));
    } finally {
      setCharBusy(null);
    }
  };

  const uploadHero = async (f: File) => {
    if (!businessId || charBusy || f.size > 5_000_000) return;
    if (!photoOk) {
      setCharErr((lang === 'uz' ? "Avval quyidagi katakchani belgilang: bu sizning suratingiz yoki sizda odamning yozma roziligi bor." : lang === 'kk'
        ? 'Алдымен төмендегі белгіні қойыңыз: бұл сіздің фотоңыз немесе адамның жазбаша келісімі бар.'
        : 'Сначала отметьте галочку ниже: это ваше фото или у вас есть письменное согласие человека.'));
      return;
    }
    setCharBusy('pick');
    setCharErr('');
    try {
      await api.uploadCharacter(businessId, await fileToBase64(f), f.type || 'image/jpeg', true);
      setCandidates(null);
      setCharMode(null);
      setProfile((await api.videoProfile(businessId)).profile);
    } catch (e) {
      setCharErr(errText(e));
    } finally {
      setCharBusy(null);
    }
  };

  const textHero = async () => {
    if (!businessId || charBusy) return;
    setCharBusy('text');
    setCharErr('');
    try {
      await api.characterGenerate(businessId, charNote.trim());
      setCandidates(null);
      setCharMode(null);
      setProfile((await api.videoProfile(businessId)).profile);
    } catch (e) {
      setCharErr(errText(e));
    } finally {
      setCharBusy(null);
    }
  };

  // "Пусть AI подберёт" — FindLead qahramonni o'zi tanlab, rasmini chizib ko'rsatadi
  const autoHero = async () => {
    if (!businessId || charBusy) return;
    setCharBusy('text');
    setCharErr('');
    try {
      await api.characterGenerate(businessId, '');
      setProfile((await api.videoProfile(businessId)).profile);
    } catch (e) {
      setCharErr(errText(e));
    } finally {
      setCharBusy(null);
    }
  };

  const heroChosen = !!(profile?.character_json || profile?.character_image_url);
  const heroCard = (
                    <div className="flex items-start gap-2.5 bg-white rounded-xl border border-slate-200 p-2">
                      {profile?.character_image_url ? (
                        <img src={profile.character_image_url} alt="" className="w-20 h-24 rounded-lg object-cover border border-slate-100 shrink-0" />
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                          <Wand2 className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        {analyzing ? (
                          <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />{L.analyzing}
                          </p>
                        ) : profile?.character_status === 'failed' ? (
                          <p className="text-[11px] font-semibold text-rose-600">{L.heroFail}</p>
                        ) : (
                          <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            {profile?.character_status === 'ready_text' && !profile?.character_image_url ? L.heroText : L.heroReady}
                          </p>
                        )}
                        {profile?.character_json && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {(['style', 'age', 'outfit', 'distinctive'] as const)
                              .map((k) => profile.character_json?.[k])
                              .filter((v): v is string => typeof v === 'string' && !!v)
                              .map((v) => (
                                <span key={v} className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 line-clamp-1 max-w-full">
                                  {v}
                                </span>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
  );
  const canSave =
    !!cLang && !!direction.trim() && !!genre.trim() && hasChar !== null && (hasChar === false || heroChosen || !!charNote.trim());

  const saveProfile = async () => {
    if (!businessId || !canSave || saving) return;
    setSaving(true);
    setError('');
    try {
      await api.saveVideoProfile(businessId, {
        direction: direction.trim(), genre: genre.trim(), has_character: !!hasChar,
        character_note: charNote.trim() || null, extra: extra.trim() || null, seconds, art_style: artStyle, lang: cLang || null,
      });
      // Qahramon tanlanmagan, faqat so'z bilan aytilgan — matndan JSON tuzamiz
      if (hasChar && !heroChosen && charNote.trim()) {
        try {
          await api.characterGenerate(businessId, charNote.trim());
        } catch {
          /* profil saqlandi; qahramon matni keyin ham ishlaydi */
        }
      }
      setEditing(false);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  };

  const startPlan = async () => {
    if (!businessId || !plan || starting) return;
    setStarting(true);
    setError('');
    try {
      await api.createVideoPlan(businessId, times.slice(0, plan.cadence.per_day));
      refreshUntil.current = Date.now() + 3 * 60 * 1000;
      setPlan(await api.videoPlan(businessId));
    } catch (e) {
      setError(errText(e));
    } finally {
      setStarting(false);
    }
  };

  const stopPlan = async () => {
    if (!businessId || !window.confirm(L.stopConfirm)) return;
    try {
      await api.stopVideoPlan(businessId);
      setPlan(await api.videoPlan(businessId));
    } catch (e) {
      setError(errText(e));
    }
  };

  // Ssenariy tili: QAZ/RUS — bosilganda ssenariy o'sha tilga o'giriladi, video ham shu tilda bo'ladi
  const switchLang = async (it: VideoPlanItem, to: 'uz' | 'kk' | 'ru') => {
    if ((it.lang || 'kk') === to || langBusy) return;
    setLangBusy(it.id);
    setError('');
    try {
      const r = await api.switchVideoItemLang(it.id, to);
      setPlan((p) =>
        p ? { ...p, items: p.items.map((x) => (x.id === r.id ? { ...x, topic: r.topic, scenario: r.scenario, caption: r.caption, lang: r.lang, seconds: r.seconds ?? x.seconds, style: r.style ?? x.style } : x)) } : p,
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setLangBusy(null);
    }
  };

  const regenerate = async (useWish: boolean) => {
    if (!askFor || regenerating) return;
    setRegenerating(true);
    setError('');
    try {
      const r = await api.regenerateVideoItem(askFor.id, useWish ? wish.trim() : undefined);
      setPlan((p) =>
        p ? { ...p, items: p.items.map((it) => (it.id === r.id ? { ...it, topic: r.topic, scenario: r.scenario, caption: r.caption, lang: r.lang ?? it.lang, seconds: r.seconds ?? null, style: r.style ?? null } : it)) } : p,
      );
      setOpen(r.id);
      setAskFor(null);
      setWish('');
    } catch (e) {
      setError(errText(e));
    } finally {
      setRegenerating(false);
    }
  };

  // Yarim avtomat (2026-11-16): 'review' — tayyor video tadbirkor tasdig'ini kutmoqda (vaqti o'tgan bo'lsa ham ko'rinadi)
  const approval = plan?.settings?.approval || 'auto';
  const [itemBusy, setItemBusy] = useState<string | null>(null);
  // 2026-11-16 silliq: tasdiqlash/o'tkazish darhol ko'rinadi, server javobi orqada (xato bo'lsa qaytadi)
  const itemAct = async (id: string, f: () => Promise<unknown>, next?: VideoPlanItem['status']) => {
    if (!businessId) return;
    if (next) {
      setPlan((p) => (p ? { ...p, items: p.items.map((x) => (x.id === id ? { ...x, status: next } : x)) } : p));
      f().catch(async (e) => { setError(errText(e)); try { setPlan(await api.videoPlan(businessId)); } catch { /* ignore */ } });
      return;
    }
    setItemBusy(id);
    setError('');
    try { await f(); setPlan(await api.videoPlan(businessId)); } catch (e) { setError(errText(e)); } finally { setItemBusy(null); }
  };
  // Bepul tarif (2026-11-21): «almashtirish» AI'da yangi ssenariy yozmaydi — 14 tayyor video ichidan boshqasini qo'yadi
  const trial = plan?.plan === 'trial';
  const swapsLeft = typeof plan?.swaps_left === 'number' ? plan.swaps_left : null;
  const swapOff = trial && swapsLeft === 0;
  const trialSwap = (id: string) => itemAct(id, () => api.regenerateVideoItem(id));
  const upcoming = (plan?.items || []).filter((i) => !i.past || i.status === 'draft' || i.status === 'scheduled' || i.status === 'review');
  // Ekranda faqat bugungi va kelgusi rejalar; eski kunlar ko'rinmaydi, eng yaqini doim tepada (2026-11-13)
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const visiblePlan = upcoming
    .filter((i) => i.status === 'review' || !i.past || new Date(i.scheduled_at).getTime() >= todayStart.getTime())
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  // Ssenariy faqat eng yaqin draft uchun yoziladi — spinner ham faqat unda
  const nextDraft = upcoming.find((i) => i.status === 'draft');
  const nextDraftId = nextDraft?.id;
  waitingScript.current = !!nextDraft && !nextDraft.topic;
  const planActive = upcoming.length > 0;
  const showWizard = !profileDone || editing;

  const chip = (active: boolean) =>
    `px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-all ${
      active ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
    }`;

  return (
    <div className="flex-1 flex flex-col h-full bg-[#FAFBFD] overflow-x-hidden font-sans text-slate-900 w-full max-w-full">
      <div className="bg-white border-b border-slate-200/80 px-3 py-2.5 shrink-0 w-full">
        <div className="flex items-center gap-2">
          <button onClick={onBack} title={L.back}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 active:scale-95">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-sm sm:text-base font-black tracking-tight flex items-center gap-1.5 truncate">
            <Film className="w-4 h-4 text-purple-600 shrink-0" />
            <span>{L.title}</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 mt-2.5">
          {([
            { id: 'plan' as const, label: L.plan, icon: <CalendarClock className="w-3.5 h-3.5" /> },
            { id: 'library' as const, label: L.library, icon: <Library className="w-3.5 h-3.5" /> },
          ]).map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 active:scale-95 ${
                tab === t.id ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {t.icon}<span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 w-full space-y-3.5 pb-16">
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span className="flex-1">{error}</span>
            {!plan && !loading && (
              <button onClick={load} className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold active:scale-95">
                {(lang === 'uz' ? "Qayta urinish" : lang === 'kk' ? 'Қайталау' : 'Повторить')}
              </button>
            )}
          </div>
        )}

        {tab === 'plan' && !loading && needsNiche && businessId && (
          <NicheGate businessId={businessId} lang={lang} onDone={() => setNeedsNiche(false)} />
        )}

        {tab === 'plan' && loading && (
          <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 text-purple-600 animate-spin" /></div>
        )}

        {/* ── 1. Bir martalik so'rovnoma ── */}
        {tab === 'plan' && !loading && !needsNiche && showWizard && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-4">
            <div>
              <h2 className="text-sm font-black flex items-center gap-1.5"><Wand2 className="w-4 h-4 text-purple-600" />{L.wizTitle}</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">{L.wizHint}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">{isUz() ? "Kontent qaysi tilda bo'lsin?" : language === 'kk' ? 'Контент қай тілде болсын?' : 'На каком языке контент?'}</p>
              <div className="flex flex-wrap gap-1.5">
                {([['uz', "O'zbekcha"], ['ru', 'Русский'], ['kk', 'Қазақша']] as const).map(([v, lbl]) => (
                  <button key={v} onClick={() => setCLang(v)} className={chip(cLang === v)}>{lbl}</button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-500">{isUz() ? "Video ovozi va subtitrlari, postlar hamda mijozlarga AI javoblari shu tilda bo'ladi." : language === 'kk' ? 'Бейне дыбысы мен субтитрі, посттар және клиенттерге AI жауаптары осы тілде болады.' : 'На этом языке будут озвучка и субтитры видео, посты и ответы AI клиентам.'}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">1. {L.q1}</p>
              <div className="flex flex-wrap gap-1.5">
                {DIRECTIONS[lang].map((d) => (
                  <button key={d} onClick={() => setDirection(d)} className={chip(direction === d)}>{d}</button>
                ))}
              </div>
              <input value={DIRECTIONS[lang].includes(direction) ? '' : direction} onChange={(e) => setDirection(e.target.value)}
                maxLength={500} placeholder={L.own}
                className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-200" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">2. {L.q2}</p>
              <div className="flex flex-wrap gap-1.5">
                {GENRES[lang].map((g) => (
                  <button key={g} onClick={() => setGenre(g)} className={chip(genre === g)}>{g}</button>
                ))}
              </div>
              <input value={GENRES[lang].includes(genre) ? '' : genre} onChange={(e) => setGenre(e.target.value)}
                maxLength={200} placeholder={L.own}
                className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-200" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">3. {L.q3}</p>
              <div className="flex gap-1.5">
                <button onClick={() => setHasChar(true)} className={chip(hasChar === true)}>{L.yes}</button>
                <button onClick={() => { setHasChar(false); if (!heroChosen) autoHero(); }} className={chip(hasChar === false)}>{L.no}</button>
              </div>
              {hasChar === false && (
                <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                  <p className="text-[10.5px] text-slate-600">{L.aiHint}</p>
                  {charBusy === 'text' ? (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />{L.aiMaking}</p>
                  ) : heroChosen && heroCard}
                  <button onClick={autoHero} disabled={!!charBusy}
                    className="text-[11px] font-bold text-purple-700 flex items-center gap-1 disabled:opacity-50">
                    <RefreshCw className="w-3 h-3" />{L.aiAnother}
                  </button>
                  {charErr && <p className="text-[11px] font-semibold text-rose-600">{charErr}</p>}
                </div>
              )}
              {hasChar && (
                <div className="space-y-2.5 rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                  <p className="text-[10.5px] text-purple-700 font-semibold">{L.oneHero}</p>

                  {/* Tanlangan qahramon */}
                  {heroChosen && heroCard}

                  <div>
                    <p className="text-[11px] font-bold mb-1">{L.note}</p>
                    <input value={charNote} onChange={(e) => setCharNote(e.target.value)} maxLength={300}
                      placeholder={L.notePh}
                      className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-200" />
                  </div>

                  {heroChosen && !charMode && <p className="text-[10.5px] font-bold text-slate-500">{L.change}:</p>}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button onClick={searchHeroes} disabled={!!charBusy}
                      className={`py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                        charMode === 'search' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white border-slate-200'}`}>
                      {charBusy === 'search' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Library className="w-3.5 h-3.5" />}
                      {L.findPin}
                    </button>
                    <button onClick={() => { setCharMode(charMode === 'link' ? null : 'link'); setCandidates(null); setCharErr(''); }}
                      disabled={!!charBusy}
                      className={`py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                        charMode === 'link' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white border-slate-200'}`}>
                      <Pencil className="w-3.5 h-3.5" />{L.pinLink}
                    </button>
                    <label className={`py-2 rounded-xl text-[11px] font-bold bg-white border border-slate-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                      charBusy ? 'opacity-50 pointer-events-none' : ''}`}>
                      <Upload className="w-3.5 h-3.5" />{L.upload}
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadHero(f); e.target.value = ''; }} />
                    </label>
                    <button onClick={textHero} disabled={!!charBusy || !charNote.trim()}
                      className="py-2 rounded-xl text-[11px] font-bold bg-white border border-slate-200 flex items-center justify-center gap-1.5 disabled:opacity-40">
                      {charBusy === 'text' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                      {L.noPhoto}
                    </button>
                  </div>
                  <label className="flex items-start gap-2 text-[10.5px] leading-snug text-slate-500">
                    <input type="checkbox" checked={photoOk} onChange={(e) => setPhotoOk(e.target.checked)} className="mt-0.5" />
                    <span>{(lang === 'uz' ? "Yuklanayotgan surat — meniki yoki menda bu odamning yozma roziligi bor; bu taniqli shaxs emas va bola emas (Foydalanish qoidalari)." : lang === 'kk'
                      ? 'Жүктейтін фото — менікі немесе адамның жазбаша келісімі бар; бұл белгілі тұлға немесе бала емес (Пайдалану ережелері).'
                      : 'Загружаемое фото — моё или у меня есть письменное согласие этого человека; это не знаменитость и не ребёнок (Правила использования).')}</span>
                  </label>

                  {charMode === 'link' && (
                    <div className="flex gap-1.5">
                      <input value={pinLink} onChange={(e) => setPinLink(e.target.value)} maxLength={600} placeholder={L.pinLinkPh}
                        className="flex-1 min-w-0 text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-200" />
                      <button onClick={() => pickHero({ link: pinLink.trim() })} disabled={!pinLink.trim() || !!charBusy}
                        className="px-3 rounded-xl text-[11px] font-black bg-purple-600 text-white disabled:opacity-40 flex items-center gap-1">
                        {charBusy === 'pick' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}{L.usePin}
                      </button>
                    </div>
                  )}

                  {charMode === 'search' && charBusy === 'search' && (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />{L.searching}</p>
                  )}
                  {charMode === 'search' && candidates && (
                    candidates.length === 0 ? (
                      <p className="text-[11px] text-slate-500">{L.nothing}</p>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold">{L.pickOne}</p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {candidates.map((c) => (
                            <button key={c.image_url} onClick={() => pickHero({ image_url: c.image_url })} disabled={!!charBusy}
                              title={c.title}
                              className="aspect-[3/4] rounded-lg overflow-hidden border-2 border-transparent hover:border-purple-500 bg-slate-100 disabled:opacity-50 active:scale-95">
                              <img src={c.image_url} alt={c.title} loading="lazy" referrerPolicy="no-referrer"
                                className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                        <button onClick={searchHeroes} disabled={!!charBusy}
                          className="text-[11px] font-bold text-purple-700 flex items-center gap-1 disabled:opacity-50">
                          <RefreshCw className="w-3 h-3" />{L.more}
                        </button>
                      </div>
                    )
                  )}
                  {charBusy === 'pick' && (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />{L.saving}</p>
                  )}
                  {charErr && <p className="text-[11px] font-semibold text-rose-600">{charErr}</p>}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">4. {L.q4}</p>
              <div className="flex gap-1.5">
                {([0, 10, 15, 20] as const).map((n) => (
                  <button key={n} onClick={() => setSeconds(n)} className={chip(seconds === n)}>{L.sec(n)}</button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-500">{L.secHint}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold">5. {L.q5}</p>
              <div className="flex gap-1.5">
                {([['realistic', L.styleReal], ['cartoon', L.styleCartoon], ['pixel', L.stylePixel]] as const).map(([v, lbl]) => (
                  <button key={v} onClick={() => setArtStyle(v)} className={chip(artStyle === v)}>{lbl}</button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-500">{L.styleHint}</p>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-500">{L.extra}</p>
              <input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={500} placeholder={L.extraPh}
                className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-200" />
            </div>

            <div className="flex gap-2">
              {editing && (
                <button onClick={() => setEditing(false)} className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-100">{L.cancel}</button>
              )}
              <button onClick={saveProfile} disabled={!canSave || saving}
                className="flex-1 py-2.5 rounded-xl text-xs font-black bg-purple-600 text-white flex items-center justify-center gap-1.5 disabled:opacity-40">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {saving ? L.saving : L.save}
              </button>
            </div>
          </div>
        )}

        {/* ── 2. Vaqt tanlash (reja yo'q) ── */}
        {/* ── 2a. Bepul sinov: Instagram + savollar → 14 video birdan (vaqt tanlash yo'q) ── */}
        {tab === 'plan' && !loading && !needsNiche && !showWizard && onb?.trial && !planActive && businessId && (
          <TrialStartCard businessId={businessId} lang={lang} status={onb}
            onChange={async (st) => { setOnb(st); if (st.started) { try { setPlan(await api.videoPlan(businessId)); } catch { /* ignore */ } } }} />
        )}

        {tab === 'plan' && !loading && !needsNiche && !showWizard && plan && !planActive && !onb?.trial && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 space-y-3">
            <h2 className="text-sm font-black flex items-center gap-1.5"><Clock className="w-4 h-4 text-purple-600" />{L.timesTitle}</h2>
            <p className="text-[11.5px] text-slate-700 font-semibold">{L.cadence(plan.cadence)}</p>
            <div className="flex gap-2">
              {Array.from({ length: plan.cadence.per_day }).map((_, i) => (
                <label key={i} className="flex-1">
                  <span className="text-[10.5px] font-bold text-slate-500">{L.time}{plan.cadence.per_day > 1 ? ` ${i + 1}` : ''}</span>
                  <input type="time" value={times[i]} onChange={(e) => setTimes((t) => t.map((x, k) => (k === i ? e.target.value : x)))}
                    className="mt-1 w-full text-sm rounded-xl border border-slate-200 px-3 py-2" />
                </label>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">{L.timesHint}</p>
            <button onClick={startPlan} disabled={starting}
              className="w-full py-3 rounded-xl text-sm font-black bg-purple-600 text-white flex items-center justify-center gap-2 disabled:opacity-40">
              {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4" />}
              {starting ? L.starting : L.start}
            </button>
            <button onClick={() => setEditing(true)} className="w-full text-[11px] font-bold text-purple-700 flex items-center justify-center gap-1">
              <Pencil className="w-3 h-3" />{L.editStyle}
            </button>
          </div>
        )}

        {/* ── 3. Faol reja: kelgusi videolar va ssenariylar ── */}
        {tab === 'plan' && !loading && !needsNiche && !showWizard && plan && planActive && (
          <>
            {businessId && (
              <OwnerIdeasCard businessId={businessId} kind="video" lang={language}
                onApplied={async () => { try { setPlan(await api.videoPlan(businessId)); } catch { /* ignore */ } }} />
            )}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-black">{L.upcoming}</p>
                <p className="text-[10.5px] text-slate-500 truncate">
                  {L.cadence(plan.cadence)} {plan.settings?.times?.slice(0, plan.cadence.per_day).join(', ')} · ≤ {L.sec(profile?.seconds || 10)}
                </p>
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <button onClick={() => setEditing(true)} className="text-[10.5px] font-bold text-purple-700">{L.editStyle}</button>
                <button onClick={stopPlan} className="text-[10.5px] font-bold text-rose-600">{L.stop}</button>
              </div>
            </div>

            {businessId && (
              <ApprovalSwitch value={approval} kind="video" lang={lang}
                onChange={async (m) => {
                  const prev = plan;
                  setPlan((p) => (p ? { ...p, settings: { ...(p.settings || {}), approval: m } } : p));
                  api.setVideoApproval(businessId, m)
                    .then((r) => setPlan((p) => (p ? { ...p, settings: { ...(p.settings || {}), approval: r.approval }, items: r.items } : p)))
                    .catch((e) => { setError(errText(e)); setPlan(prev); });
                }} />
            )}

            {/* 2026-12-13 (audit): pauza sababi va keyingi nashr vaqti */}
            {plan.state && (plan.state.reason || plan.state.next_publish_at) && (() => {
              const st = plan.state!;
              const fmt = (iso: string) => new Date(iso).toLocaleString(lang === 'uz' ? 'uz-UZ' : lang === 'kk' ? 'kk-KZ' : 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
              const why = st.reason === 'ig_blocked'
                ? (lang === 'uz' ? `Instagram vaqtincha cheklov qo'ydi — ${st.until ? fmt(st.until) : ''} gacha videolar faqat Telegram'ga chiqadi.` : lang === 'kk' ? `Instagram уақытша шектеу қойды — ${st.until ? fmt(st.until) : ''} дейін бейнелер тек Telegram-ға шығады.` : `Instagram временно ограничил публикации — до ${st.until ? fmt(st.until) : ''} видео выходят только в Telegram.`)
                : st.reason === 'stopped' ? (lang === 'uz' ? "Video reja to'xtatilgan." : lang === 'kk' ? 'Бейне жоспары тоқтатылған.' : 'Видеоплан остановлен.')
                : st.reason === 'paused' ? (lang === 'uz' ? "Yangi videolar yaratish to'xtatilgan." : lang === 'kk' ? 'Жаңа бейне жасау тоқтатылған.' : 'Создание новых видео приостановлено.')
                : st.reason === 'waiting_review' ? (lang === 'uz' ? "Video tasdiqingizni kutmoqda — tasdiqlamaguningizcha keyingisi yaratilmaydi." : lang === 'kk' ? 'Бейне растауыңызды күтуде — растамайынша келесісі жасалмайды.' : 'Видео ждёт вашего подтверждения — пока не подтвердите, следующее не создаётся.')
                : '';
              return (
                <div className={`rounded-2xl px-3 py-2.5 text-[11.5px] font-semibold border ${st.reason ? 'bg-amber-50 border-amber-100 text-amber-800' : 'bg-slate-50 border-slate-100 text-slate-700'}`}>
                  {why && <p>{why}</p>}
                  {st.next_publish_at && <p className={why ? 'mt-1 font-normal' : ''}>{(lang === 'uz' ? 'Keyingi nashr: ' : lang === 'kk' ? 'Келесі жариялау: ' : 'Следующая публикация: ') + fmt(st.next_publish_at)}</p>}
                </div>
              );
            })()}

            {(plan.upcoming_hidden || 0) > 0 && (
              <div className="bg-purple-50 border border-purple-100 rounded-2xl px-3 py-2.5 text-[11.5px] font-semibold text-purple-800">
                {(lang === 'uz' ? `Yana ${plan.upcoming_hidden} video allaqachon kalendarda — har biri o'z kunida ochiladi.` : lang === 'ru'
                  ? `Ещё ${plan.upcoming_hidden} видео уже в календаре — каждое откроется в свой день.`
                  : `Тағы ${plan.upcoming_hidden} бейне күнтізбеде — әрқайсысы өз күнінде ашылады.`)}
              </div>
            )}

            {nearFirst(visiblePlan).map((it) => {
              const isOpen = open === it.id;
              return (
                <div key={it.id} className="bg-white border border-slate-200/90 rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-purple-700 flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5" />{localWhen(it.scheduled_at, lang)}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      it.status === 'published' ? 'bg-emerald-50 text-emerald-700'
                        : it.status === 'scheduled' ? 'bg-sky-50 text-sky-700'
                        : it.status === 'review' ? 'bg-amber-50 text-amber-700'
                        : it.status === 'failed' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                      {it.status === 'published' ? L.published : it.status === 'scheduled' ? L.ready
                        : it.status === 'review' ? ((lang === 'uz' ? "Tasdiqlashingizni kutmoqda" : lang === 'ru' ? 'Ждёт вашего ОК' : 'Келісіміңізді күтеді'))
                        : it.status === 'skipped' ? ((lang === 'uz' ? "Chiqmaydi" : lang === 'ru' ? 'Не выйдет' : 'Шықпайды'))
                        : it.status === 'failed' ? L.failed : it.scenario ? L.scenario : '…'}
                    </span>
                  </div>

                  {/* Video turi va uzunligi: yuz (haftada 1) / to'liq bo'y / so'zsiz + musiqa */}
                  {it.topic && (it.style || it.seconds) && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {it.style && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          it.style === 'silent' ? 'bg-amber-50 text-amber-700'
                            : it.style === 'closeup' ? 'bg-pink-50 text-pink-700' : 'bg-violet-50 text-violet-700'}`}>
                          {it.style === 'silent' ? L.styleSilent : it.style === 'closeup' ? L.styleCloseup : L.styleWide}
                        </span>
                      )}
                      {!!it.seconds && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">{L.sec(it.seconds)}</span>
                      )}
                    </div>
                  )}

                  {it.topic ? (
                    <button onClick={() => setOpen(isOpen ? null : it.id)} className="w-full text-left flex items-start justify-between gap-2">
                      <span className="text-[12.5px] font-bold leading-snug">{it.topic}</span>
                      {it.scenario && (isOpen ? <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />)}
                    </button>
                  ) : (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      {it.id === nextDraftId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {it.id === nextDraftId ? L.preparing : L.pendingScript}
                    </p>
                  )}

                  {isOpen && it.scenario && (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-[12px] leading-relaxed text-slate-700 whitespace-pre-line">
                      {it.scenario}
                    </div>
                  )}

                  {it.video_url && (
                    <>
                      <video src={it.video_url} controls playsInline preload="metadata" className="w-full max-w-[220px] mx-auto aspect-[9/16] rounded-xl bg-black" />
                      <p className="text-[11px] text-slate-500 text-center">{L.videoLang}: <b className="text-slate-700">{(it.lang || 'kk') === 'uz' ? L.langUz : (it.lang || 'kk') === 'ru' ? L.langRu : L.langKk}</b></p>
                    </>
                  )}
                  {(it.scenario || it.video_url) && (
                    <AiReportButton businessId={businessId} kind={it.video_url ? 'video' : 'script'} refId={it.id}
                      excerpt={it.caption || it.scenario || ''} lang={lang} />
                  )}

                  {it.status === 'review' && (
                    <ReviewActions lang={lang} past={it.past} busy={itemBusy === it.id}
                      redoLabel={trial ? L.otherVideo : ((lang === 'uz' ? "Qayta ishlash" : lang === 'ru' ? 'Переделать' : 'Қайта жасау'))} redoGo={(lang === 'uz' ? "Videoni qayta suratga olish" : lang === 'ru' ? 'Переснять видео' : 'Бейнені қайта түсіру')}
                      quickRedo={trial} redoDisabled={swapOff}
                      redoNote={trial && swapsLeft !== null ? L.swapsLeft(swapsLeft) : undefined}
                      onApprove={() => itemAct(it.id, () => api.approveVideoItem(it.id), 'scheduled')}
                      onRedo={(w) => itemAct(it.id, () => api.redoVideoItem(it.id, w))}
                      onSkip={() => itemAct(it.id, () => api.skipVideoItem(it.id), 'skipped')} />
                  )}
                  {it.status === 'skipped' && (
                    <button disabled={itemBusy === it.id} onClick={() => itemAct(it.id, () => api.approveVideoItem(it.id), it.video_url ? 'scheduled' : 'draft')}
                      className="w-full py-2 rounded-xl text-[11.5px] font-bold bg-slate-100 text-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-50">
                      <RefreshCw className="w-3.5 h-3.5" />{(lang === 'uz' ? "Rejaga qaytarish" : lang === 'ru' ? 'Вернуть в план' : 'Жоспарға қайтару')}
                    </button>
                  )}
                  {approval === 'semi' && it.status === 'scheduled' && !it.past && (
                    <button disabled={itemBusy === it.id} onClick={() => itemAct(it.id, () => api.skipVideoItem(it.id), 'skipped')}
                      className="w-full py-2 rounded-xl text-[11.5px] font-bold bg-slate-100 text-slate-600 disabled:opacity-50">
                      {(lang === 'uz' ? "Chiqishni bekor qilish" : lang === 'ru' ? 'Отменить выход' : 'Шығуды болдырмау')}
                    </button>
                  )}

                  {it.status === 'draft' && it.scenario && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold text-slate-500">{L.videoLang}:</span>
                      {(['uz', 'ru', 'kk'] as const).map((l) => (
                        <button key={l} onClick={() => switchLang(it, l)} disabled={langBusy === it.id}
                          className={`px-3 py-1 rounded-lg text-[11px] font-black border active:scale-95 ${
                            (it.lang || 'kk') === l ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'}`}>
                          {l === 'uz' ? "O'ZB" : l === 'kk' ? 'ҚАЗ' : 'РУС'}
                        </button>
                      ))}
                      {langBusy === it.id && <Loader2 className="w-3.5 h-3.5 text-purple-600 animate-spin" />}
                    </div>
                  )}

                  {it.status === 'draft' && it.scenario && (
                    <button disabled={itemBusy === it.id || swapOff}
                      onClick={() => (trial ? trialSwap(it.id) : (setAskFor(it), setWish('')))}
                      className="w-full py-2 rounded-xl text-[11.5px] font-bold bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center gap-1.5 disabled:opacity-50">
                      {itemBusy === it.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}{L.other}
                    </button>
                  )}
                  {it.status === 'draft' && it.scenario && trial && swapsLeft !== null && (
                    <p className="text-[10.5px] font-semibold text-slate-500 text-center">{L.swapsLeft(swapsLeft)}</p>
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* ── Videolarim ── */}
        {tab === 'library' && (
          <div className="space-y-3">
            {videos.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-sm text-slate-500">
                <Film className="w-8 h-8 mx-auto mb-2 text-slate-300" />{L.empty}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {videos.map((v) => (
                <div key={v.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <video src={v.video_url} controls playsInline preload="metadata" className="w-full aspect-[9/16] bg-black" />
                  <div className="p-2">
                    <p className="text-[11px] font-semibold text-slate-800 line-clamp-2">{v.content}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{formatDay(v.created_at, language)}</p>
                    <AiReportButton businessId={businessId} kind="video" refId={v.id} excerpt={v.content} lang={lang} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* "Boshqa tuz" — avval so'raydi */}
      {askFor && (
        <div className="absolute inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50" onClick={() => !regenerating && setAskFor(null)}>
          <div className="bg-white w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{L.askTitle}</h3>
              <button onClick={() => !regenerating && setAskFor(null)} className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 line-clamp-2">{askFor.topic}</p>
            <textarea value={wish} onChange={(e) => setWish(e.target.value)} rows={3} maxLength={1000} placeholder={L.askPh}
              disabled={regenerating}
              className="w-full text-sm rounded-xl border border-slate-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-200 resize-none" />
            {regenerating ? (
              <p className="text-xs font-semibold text-purple-700 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />{L.writing}</p>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => regenerate(false)} className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-slate-100">{L.byAi}</button>
                <button onClick={() => regenerate(true)} disabled={!wish.trim()}
                  className="flex-1 py-2.5 rounded-xl text-xs font-black bg-purple-600 text-white disabled:opacity-40">{L.byWish}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
