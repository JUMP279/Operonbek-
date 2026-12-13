import { isUz } from './context/LanguageContext';
import { applyPendingRef } from './lib/referral';
import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { Download, Calendar, LayoutGrid } from 'lucide-react';
import { HeaderNav } from './components/HeaderNav';
import { BottomNavBar } from './components/BottomNavBar';
import { MetricCards } from './components/MetricCards';
import { RevenueCard } from './components/RevenueCard';
import { CustomerBreakdown } from './components/CustomerBreakdown';
import { DayActiveChart } from './components/DayActiveChart';
import { RetentionGauge } from './components/RetentionGauge';
import { ToolDetailView } from './components/ToolDetailView';
import { UserAvatarIcon } from './components/UserAvatar';
import { loadBrandLogo } from './lib/brandLogo';

// Modals
import { ExportModal } from './components/ExportModal';
import { DateRangeModal } from './components/DateRangeModal';
import { AddWidgetModal } from './components/AddWidgetModal';
import { NotificationDrawer } from './components/NotificationDrawer';
import { CustomerDetailsModal } from './components/CustomerDetailsModal';
import { RetentionDetailsModal } from './components/RetentionDetailsModal';
import { FilterModal } from './components/FilterModal';
import { ProfileModal } from './components/ProfileModal';
import type { AuthStep } from './components/AuthFlow';
// Kirish oynasi va Profil alohida yuklanadi (2026-11-16): kirgan foydalanuvchi AuthFlow kodini yuklamaydi.
// Qayta-build'dan keyin eski chunk o'chsa (404) ekran qotmasin — bir marta sahifani yangilaymiz (2026-11-22).
// 2026-12-06: chunk so'rovi osilib qolsa (ulanish qotgan) — 15 s dan keyin xato deb hisoblab reload (sayt bilan bir xil).
import { API_BASE } from './lib/api';
function chunkTimeout<T>(p: Promise<T>, ms = 15000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = window.setTimeout(() => reject(new Error('chunk_timeout')), ms);
    p.then((v) => { window.clearTimeout(id); resolve(v); }, (e) => { window.clearTimeout(id); reject(e); });
  });
}
let stallSent = false;
function reportStall(reason: string) {
  if (stallSent) return;
  stallSent = true;
  try {
    const body = JSON.stringify({ reason: reason.slice(0, 60), path: 'app' + window.location.pathname.slice(0, 70),
      online: navigator.onLine, ms: Math.round(performance.now()) });
    navigator.sendBeacon?.(`${API_BASE}/client/stall`, new Blob([body], { type: 'text/plain' }));
  } catch { /* noop */ }
}
function retryChunk<T>(f: () => Promise<T>): Promise<T> {
  return chunkTimeout(f()).catch((err) => {
    reportStall(String((err as Error)?.message || 'chunk_error'));
    try {
      const key = 'fl_chunk_reload_at';
      if (Date.now() - Number(sessionStorage.getItem(key) || 0) > 10000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
        return new Promise<T>(() => {});
      }
    } catch { /* noop */ }
    throw err;
  });
}
const AuthFlow = lazy(() => retryChunk(() => import('./components/AuthFlow').then((m) => ({ default: m.AuthFlow }))));
const ProfileTab = lazy(() => retryChunk(() => import('./components/ProfileTab').then((m) => ({ default: m.ProfileTab }))));
import { ConsentGate, rememberedConsent } from './components/LegalConsent';
import { api, ApiError, tokens, MeResponse, BusinessProfile, consumeOAuthReturn } from './lib/api';
import type { PlanUsage } from './lib/api';

// Google'dan qaytilgan bo'lsa — tokenlarni URL hash'idan oladi (komponentdan OLDIN, bir marta).
const OAUTH_RESULT = consumeOAuthReturn();
import { ToolDemoModal } from './components/ToolDemoModal';
import { ProductsNudge } from './components/ProductsNudge';
import { ExpiredScreen } from './components/ExpiredScreen';
import { PLAN_REQUIRED_EVENT, setNoTrialGate } from './lib/planGate';
import { PlanCountdown } from './components/PlanCountdown';
import { InstallApp } from './components/InstallApp';
import { CookieBanner } from './components/CookieBanner';
import { isAndroidApp } from './lib/platform';
import { AvatarQuickMenuModal } from './components/AvatarQuickMenuModal';

// Language Context
import { LanguageProvider, useLanguage } from './context/LanguageContext';

// Real ma'lumot (Supabase -> backend /dashboard)
import { DashboardData } from './lib/api';
import {
  buildMetrics,
  buildNotifications,
  buildSegments,
  buildStoreContext,
  buildWeekdays
} from './lib/dashboardView';
import { rangeLabel } from './components/DateRangeModal';
import { CustomerSegment, ActiveTab, UserProfile } from './types';
import { formatMoney, setBizCurrency } from './lib/format';
import { StreakWheel } from './components/StreakWheel';
import { startAnalytics, trackScreen } from './lib/analytics';
import { registerPush, unregisterPush } from './lib/push';

// Kirmagan holat uchun bo'sh profil (AuthFlow yopilmaguncha dashboard ko'rinmaydi).
const GUEST_PROFILE: UserProfile = {
  id: '',
  uniqueCode: '',
  name: 'FindLead',
  email: '',
  storeName: '',
  businessType: 'Retailer',
  role: '',
  avatarId: 1,
  isVerified: false,
  onboardingCompleted: false
};

// Backend /auth/me javobidan dashboard profilini yasash.
function profileFromMe(me: MeResponse, prev: UserProfile, profile?: BusinessProfile): UserProfile {
  const code = me.business ? `OPR-${me.business.store_code}` : me.id.slice(0, 8).toUpperCase();
  return {
    ...prev,
    id: me.id,
    uniqueCode: code,
    name: prev.email === me.email && prev.name && prev.name !== 'FindLead' ? prev.name : me.email.split('@')[0],
    email: me.email,
    storeName: me.business?.brand_name || profile?.brand_name || prev.storeName,
    isVerified: true,
    onboardingCompleted: !!me.business,
    businessData: profile
      ? {
          ...prev.businessData,
          category: profile.business_type,
          salesChannels: profile.channels,
          targetAudience: profile.target_audience || undefined
        }
      : prev.businessData
  };
}

function DashboardApp() {
  const { t, language, setLanguage } = useLanguage();

  // Navigation & View Mode
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  // User Profile & Authentication State
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('operon_user_profile');
      if (saved) {
        // Merge over the guest profile so an older/partial stored shape can't
        // leave required fields (avatarId, businessType, ...) undefined.
        return { ...GUEST_PROFILE, ...(JSON.parse(saved) as Partial<UserProfile>) };
      }
    } catch (e) {}
    return GUEST_PROFILE;
  });

  // State Management
  // Dashboard — hammasi Supabase'dan (backend /dashboard/{id})
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [days, setDays] = useState<number>(30);
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [dashError, setDashError] = useState('');
  const [dashLoading, setDashLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Tarif holati: muddat tugagan bo'lsa FindLead to'xtaydi — faqat "Tarif" va "Qo'llab-quvvatlash" ochiq (ExpiredScreen)
  const [planUsage, setPlanUsage] = useState<PlanUsage | null>(null);
  const [activeWidgetIds, setActiveWidgetIds] = useState<string[]>(['conversion-rate']);
  const [selectedChannel, setSelectedChannel] = useState('All Channels');
  const [currency, setCurrency] = useState('USD');

  // Dedicated Full-Screen Tool Modal
  const [activeToolDemo, setActiveToolDemo] = useState<string | null>(null);
  // Single Phone In-Screen Tool View
  const [activePhoneTool, setActivePhoneTool] = useState<string | null>(null);
  // Analitika (2026-11-29): qaysi ekranda qancha vaqt — admin hisobotlari (src/lib/analytics.ts)
  useEffect(() => { trackScreen(activePhoneTool || activeTab); }, [activeTab, activePhoneTool]);

  // Modal Visibility States
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isDateRangeOpen, setIsDateRangeOpen] = useState(false);
  const [isAddWidgetOpen, setIsAddWidgetOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCustomerDetailsOpen, setIsCustomerDetailsOpen] = useState(false);
  const [selectedCustomerSeg, setSelectedCustomerSeg] = useState<CustomerSegment | null>(null);
  const [isRetentionDetailsOpen, setIsRetentionDetailsOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Kirish / Ro'yxatdan o'tish / Onboarding oqimi.
  // session: 'checking' (token tekshirilmoqda) | 'reconnect' (vaqtinchalik uzilish — token saqlanadi) | 'anon' | 'ready'.
  const [session, setSession] = useState<'checking' | 'reconnect' | 'anon' | 'ready'>(tokens.access ? 'checking' : 'anon');
  useEffect(() => { if (session === 'ready') startAnalytics('app'); }, [session]);
  // 2026-11-21: vaqtinchalik tarmoq/server uzilishi foydalanuvchini tizimdan CHIQARMASIN (MVP). Qayta urinishni
  // shu hisoblagich qayta ishga tushiradi (avto + qo'lda «Повторить»).
  const [bootAttempt, setBootAttempt] = useState(0);
  const [authStep, setAuthStep] = useState<AuthStep | null>(tokens.access ? null : 'welcome');
  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState(false);
  // Yuridik rozilik: joriy versiyaga rozilik bo'lmasa majburiy oyna (backend /auth/me -> consent_required)
  const [consentVersion, setConsentVersion] = useState<string | null>(null);

  const openAuth = (mode: 'login' | 'register') => setAuthStep(mode);

  // Ilova ochilganda: saqlangan token bo'lsa — backend'dan haqiqiy holatni olamiz.
  useEffect(() => {
    if (!tokens.access) return;
    let cancelled = false;
    if (bootAttempt > 0) setSession('checking');
    // Vaqtinchalik server/tarmoq xatosida (5xx, 0) qayta urinamiz — tokenni o'chirmaymiz.
    const meWithRetry = async () => {
      for (let i = 0; ; i++) {
        try {
          return await api.me();
        } catch (e) {
          const s = e instanceof ApiError ? e.status : 0;
          if (s === 401 || s === 403 || i >= 4) throw e;
          await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
        }
      }
    };
    meWithRetry()
      .then((me) => {
        if (cancelled) return;
        setUserProfile((prev) => profileFromMe(me, prev));
        setConsentVersion(consentNeeded(me));
        if (OAUTH_RESULT === 'reset') {
          // "Parolni unutdingizmi?" — Google tasdig'idan keyin yangi parol
          setSession('anon');
          setAuthStep('newpass');
        } else if (me.business) {
          if (me.business.language) setLanguage(me.business.language);
          setBusinessId(me.business.id);
          applyPendingRef();   // referal promokodi (2026-11-17)
          setSession('ready');
          setAuthStep(null);
        } else {
          // Birinchi marta (Google) — biznes nomi → parol → turi
          setSession('anon');
          setAuthStep('name');
        }
      })
      .catch((e) => {
        if (cancelled) return;
        const s = e instanceof ApiError ? e.status : 0;
        if (s === 401 || s === 403) {
          // Haqiqiy avtorizatsiya xatosi — qayta kirish kerak.
          tokens.clear();
          setSession('anon');
          setAuthStep('login');
        } else {
          // Tarmoq/server vaqtinchalik uzildi — TOKENNI SAQLAYMIZ, foydalanuvchini chiqarmaymiz.
          // «Qayta ulanyapti» ekrani ko'rsatiladi va 5 soniyada o'zi qayta urinadi.
          setSession('reconnect');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bootAttempt]);

  // Qayta ulanish holatida — 5 soniyada o'zi qayta urinadi (foydalanuvchi hech narsa qilmasa ham).
  useEffect(() => {
    if (session !== 'reconnect') return;
    const id = window.setTimeout(() => setBootAttempt((n) => n + 1), 5000);
    return () => window.clearTimeout(id);
  }, [session]);

  // Dashboard ma'lumotini yuklash (biznes, davr yoki qayta yuklash o'zgarganda)
  useEffect(() => {
    if (session !== 'ready' || !businessId) return;
    let cancelled = false;
    setDashLoading(true);
    setDashError('');
    // Vaqtinchalik tarmoq/server xatosida (0, 5xx) bir necha marta qayta urinamiz — darrov xato ko'rsatmaymiz.
    const dashWithRetry = async () => {
      for (let i = 0; ; i++) {
        try { return await api.dashboard(businessId, days); }
        catch (e) {
          const s = e instanceof ApiError ? e.status : 0;
          if ((s !== 0 && s < 500) || i >= 3) throw e;
          if (cancelled) throw e;
          await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
        }
      }
    };
    dashWithRetry()
      .then((d) => {
        if (!cancelled) setDash(d);
      })
      .catch(() => {
        if (!cancelled)
          setDashError((language === 'uz' ? "Ma'lumotlarni yuklab bo'lmadi." : language === 'ru' ? 'Не удалось загрузить данные.' : 'Деректерді жүктеу мүмкін болмады.'));
      })
      .finally(() => {
        if (!cancelled) setDashLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, businessId, days, reloadKey]);

  // 2026-12-13: telefon push — kirgach qurilmani biznesga bog'laymiz (Android ilova; brauzerda hech narsa qilmaydi)
  useEffect(() => {
    if (session === 'ready' && businessId) void registerPush(businessId);
    loadBrandLogo(session === 'ready' ? businessId : null);   // logotip → avatar o'rnida (lib/brandLogo.ts)
  }, [session, businessId]);

  // 2026-12-13: push bosilganda ilova `/?open=<bo'lim>` bilan ochiladi — kerakli bo'limga o'tamiz
  useEffect(() => {
    if (session !== 'ready') return;
    const q = new URLSearchParams(window.location.search);
    const open = q.get('open');
    if (!open || !/^[a-z-]{2,40}$/.test(open)) return;
    q.delete('open');
    const rest = q.toString();
    history.replaceState(null, '', window.location.pathname + (rest ? '?' + rest : '') + window.location.hash);
    const tabs: ActiveTab[] = ['overview', 'video', 'analytics', 'marketplaces', 'products', 'profile'];
    if ((tabs as string[]).includes(open)) {
      setActivePhoneTool(null);
      setActiveTab(open as ActiveTab);
    } else {
      setActivePhoneTool(open);
    }
  }, [session]);

  // Tarif holati — kirgach, va tarif/qo'llab-quvvatlash ekranidan qaytganda (to'lovdan keyin qulf darhol ochilsin)
  useEffect(() => {
    if (session !== 'ready' || !businessId || activePhoneTool) return;
    let cancelled = false;
    api.planUsage(businessId).then((u) => { if (!cancelled) setPlanUsage(u); }).catch(() => {});
    return () => { cancelled = true; };
  }, [session, businessId, activePhoneTool, reloadKey]);
  // 2026-12-05: «sinov berilmadi» (boshqa akkaunt/qurilmada olingan) — ilova ODDIY ochiladi; tarif oynasi faqat
  // Instagram/Telegram ulashga urinilganda (lib/planGate.ts). Muddati tugagan oddiy akkaunt — avvalgidek to'liq qulf.
  const noTrialGate = planUsage?.state === 'expired' && !!planUsage?.no_trial;
  const planLocked = planUsage?.state === 'expired' && !noTrialGate
    && activePhoneTool !== 'subscription' && activePhoneTool !== 'support';
  const [planGateOpen, setPlanGateOpen] = useState(false);
  useEffect(() => { setNoTrialGate(noTrialGate); }, [noTrialGate]);
  useEffect(() => {
    const on = () => setPlanGateOpen(true);
    window.addEventListener(PLAN_REQUIRED_EVENT, on);
    return () => window.removeEventListener(PLAN_REQUIRED_EVENT, on);
  }, []);

  // Biror vositadan (mahsulot qo'shish, buyurtmalar...) yoki boshqa tabdan bosh sahifaga QAYTGANDA
  // ma'lumot yangilanadi — aks holda "3 ta mahsulot qo'shing" kartasi mahsulot qo'shilgandan keyin ham
  // ilova qayta ochilmaguncha eski sonni ko'rsatardi (2026-11-13, sinovda topilgan).
  const onOverview = !activePhoneTool && activeTab === 'overview';
  const wasOnOverview = useRef(onOverview);
  useEffect(() => {
    if (onOverview && !wasOnOverview.current) setReloadKey((k) => k + 1);
    wasOnOverview.current = onOverview;
  }, [onOverview]);

  const metrics = dash ? buildMetrics(dash, language) : [];
  const customerData = dash ? buildSegments(dash, language) : [];
  const dayActiveData = dash ? buildWeekdays(dash, language) : [];
  const notifications = dash ? buildNotifications(dash, language) : [];
  const currencyCode = dash?.currency || 'KZT';
  setBizCurrency(currencyCode);   // 2026-11-25: summalar shu valyutadan til valyutasiga aylantiriladi
  const dateRange = rangeLabel(days, language);
  const retentionTarget = 40;
  const conversion =
    dash && dash.metrics.orders + dash.metrics.inquiries > 0
      ? Math.round((dash.metrics.orders / (dash.metrics.orders + dash.metrics.inquiries)) * 1000) / 10
      : null;

  const unreadCount = dash?.unread_notifications ?? 0;

  const handleMarkAllRead = async () => {
    if (!businessId) return;
    try {
      await api.markNotificationsRead(businessId);
      setReloadKey((k) => k + 1);
    } catch (e) {
      /* panel ochiq qoladi, keyingi yuklashda qayta uriniladi */
    }
  };

  const handleSetOrderStatus = async (orderId: string, status: 'inquiry' | 'confirmed' | 'delivered' | 'cancelled') => {
    if (!businessId) return;
    await api.setOrderStatus(businessId, orderId, status);
    setReloadKey((k) => k + 1);
  };

  const handleToggleWidget = (id: string) => {
    setActiveWidgetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    // Open the tool in dedicated modal right away
    setActiveToolDemo(id);
  };

  const handleUpdateProfile = async (updated: UserProfile): Promise<string | null> => {
    // Do'kon nomi — REAL: bazaga yoziladi (avval faqat localStorage'da qolardi)
    if (businessId && updated.storeName && updated.storeName !== userProfile.storeName) {
      try {
        await api.updateBusiness(businessId, { brand_name: updated.storeName });
        setReloadKey((k) => k + 1);
      } catch (e) {
        const ru = language === 'ru';
        if (e instanceof ApiError && e.status === 409) return (isUz() ? "Bu nom allaqachon band" : ru ? 'Это название уже занято' : 'Бұл атау бос емес');
        if (e instanceof ApiError && e.status === 400) return (isUz() ? "Juda qisqa nom" : ru ? 'Слишком короткое название' : 'Атау тым қысқа');
        return (isUz() ? "Saqlab bo'lmadi" : ru ? 'Не удалось сохранить' : 'Сақталмады');
      }
    }
    setUserProfile(updated);
    try {
      localStorage.setItem('operon_user_profile', JSON.stringify(updated));
    } catch (e) {}
    return null;
  };

  const enterDashboard = (me: MeResponse, profile?: BusinessProfile) => {
    setConsentVersion(consentNeeded(me));
    if (me.business) {
      if (me.business.language) setLanguage(me.business.language);
      setBusinessId(me.business.id);
          applyPendingRef();   // referal promokodi (2026-11-17)
    }
    setUserProfile((prev) => {
      const next = profileFromMe(me, prev, profile);
      try {
        localStorage.setItem('operon_user_profile', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
    setSession('ready');
    setAuthStep(null);
  };

  const handleLogout = () => {
    // Token va keshlangan profil tozalanadi — keyingi foydalanuvchi oldingisining
    // do'konini ko'rmasin. 2026-12-13: avval telefon push tokeni akkauntdan uziladi (sessiya hali tirik).
    void unregisterPush().finally(() => api.logout());
    try {
      localStorage.removeItem('operon_is_authenticated');
      localStorage.removeItem('operon_user_profile');
    } catch (e) {}
    setUserProfile(GUEST_PROFILE);
    setSession('anon');
    setBusinessId(null);
    setDash(null);
    setIsProfileOpen(false);
    setIsAvatarMenuOpen(false);
    setActiveToolDemo(null);
    setActivePhoneTool(null);
    setActiveTab('overview');
    setAuthStep('welcome');
  };

  const storeContext = buildStoreContext(dash, userProfile.storeName, dateRange, language);

  return (
    <div className="h-[100dvh] w-full bg-[#E9ECF2] flex justify-center text-slate-900 font-sans antialiased overflow-hidden">
      {/* Ilova: telefonda to'liq ekran, kompyuterda o'rtada mobil kenglikda */}
      <div className="w-full max-w-[480px] h-full bg-[#FAFAFC] flex flex-col relative sm:shadow-[0_0_40px_-10px_rgba(0,0,0,0.15)] pt-[env(safe-area-inset-top)]">
      {/* Brand Navigation */}
      <HeaderNav
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenFilter={() => setIsFilterOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenAuth={() => {
          openAuth('login');
        }}
        onOpenAvatarMenu={() => setIsAvatarMenuOpen(true)}
        unreadCount={unreadCount}
        userProfile={userProfile}
      />

      {/* Sinov berilmagan akkaunt Instagram/Telegram ulamoqchi — tarif oynasi (yopiladi) */}
      {planGateOpen && planUsage && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-end sm:items-center justify-center" onClick={() => setPlanGateOpen(false)}>
          <div className="w-full max-w-md relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setPlanGateOpen(false)} aria-label="close"
              className="absolute right-3 top-7 z-10 w-8 h-8 rounded-full bg-slate-100 text-slate-500 text-sm font-bold">✕</button>
            <ExpiredScreen
              usage={planUsage}
              lang={language}
              onChoosePlan={() => { setPlanGateOpen(false); setActivePhoneTool('subscription'); }}
              onSupport={() => { setPlanGateOpen(false); setActivePhoneTool('support'); }}
              onLogout={() => { setPlanGateOpen(false); handleLogout(); }}
            />
          </div>
        </div>
      )}

      {/* Main Content Area: Tool View or Dashboard Tabs */}
      {planLocked && planUsage ? (
        <ExpiredScreen
          usage={planUsage}
          lang={language}
          onChoosePlan={() => setActivePhoneTool('subscription')}
          onSupport={() => setActivePhoneTool('support')}
          onLogout={handleLogout}
        />
      ) : activePhoneTool ? (
        <div className="flex-1 overflow-hidden flex flex-col">
          <ToolDetailView
            toolId={activePhoneTool}
            onBack={() => setActivePhoneTool(null)}
            storeContext={storeContext}
          />
        </div>
      ) : activeTab === 'market' || activeTab === 'video' || activeTab === 'analytics' || activeTab === 'marketplaces' || activeTab === 'products' ? (
        // Pastki menyu (2026-12-13): Обзор · Конкуренты · Видео · Маркетплейс · Профиль (Товары, Аналитика — Профиль ichida)
        <div className="flex-1 overflow-hidden flex flex-col">
          <ToolDetailView
            key={activeTab}
            toolId={activeTab === 'video' ? 'video-creator' : activeTab === 'market' ? 'business-analyze' : activeTab === 'products' ? 'products' : activeTab}
            onBack={() => setActiveTab('overview')}
            storeContext={storeContext}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 space-y-3.5 no-scrollbar pb-3">
          {activeTab === 'overview' && (
            <>
              {/* Title & Export */}
              <div className="flex items-center justify-between pt-1">
                <div>
                  <h1 className="text-[23px] font-extrabold text-slate-900 tracking-tight">{t.dashboard}</h1>
                  <p className="text-[11px] text-slate-400 font-mono font-bold">
                    ID: {userProfile.uniqueCode || userProfile.id}
                  </p>
                </div>
                <button
                  onClick={() => setIsExportOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-[12px] font-semibold flex items-center gap-1.5 shadow-sm transition"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={2.5} />
                  <span>{t.export}</span>
                </button>
              </div>

              {/* Kirish seriyasi + bonus baraban (2026-11-29) */}
              {/* Android ilovada yo'q (2026-12-03): obuna keshbegi — Play to'lov qoidasi (tashqi to'lovga undash) */}
              {session === 'ready' && !isAndroidApp() && <StreakWheel lang={language as 'uz' | 'ru' | 'kk'} compact />}

              {/* Date picker & Add Widget */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsDateRangeOpen(true)}
                  className="flex-1 py-1.5 px-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 text-[11px] font-medium text-slate-700 flex items-center gap-1.5 shadow-2xs transition-colors truncate"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">{dateRange}</span>
                </button>

                <button
                  onClick={() => setIsAddWidgetOpen(true)}
                  className="py-1.5 px-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 text-[11px] font-medium text-slate-700 flex items-center gap-1.5 shadow-2xs transition-colors shrink-0"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.addWidget}</span>
                </button>
              </div>

              {/* Tarif/sinov tugashiga qancha qolgani — doim ko'rinadi (2026-11-22) */}
              {planUsage && (
                <PlanCountdown usage={planUsage} lang={language}
                  onOpen={() => setActivePhoneTool('subscription')} />
              )}
              {/* Telefonga o'rnatish (PWA, 2026-11-22) — sayt bilan bir xil */}
              {/* Android ilovada ma'nosiz — ilova allaqachon o'rnatilgan (2026-12-03) */}
              {!isAndroidApp() && <InstallApp lang={language} />}

              {dashError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
                  <span>{dashError}</span>
                  <button onClick={() => setReloadKey((k) => k + 1)} className="font-bold underline shrink-0">
                    {(language === 'uz' ? "Qayta urinish" : language === 'ru' ? 'Повторить' : 'Қайталау')}
                  </button>
                </div>
              )}

              {!dash && !dashError && (
                <div className="py-16 flex justify-center">
                  <div className="w-8 h-8 border-[3px] border-blue-600 border-t-transparent rounded-full animate-spin" />
                </div>
              )}

              {dash && (
                <div className={`space-y-3.5 transition-opacity ${dashLoading ? 'opacity-60' : ''}`}>
                  {/* 2026-12-05 (user): Instagram/Telegram ulash kartalari Profilga ko'chirildi — bu yerda faqat havola */}
                  {(!dash.business.instagram_connected || !dash.business.telegram_connected) && (
                    <button onClick={() => setActiveTab('profile')}
                      className="w-full text-left rounded-2xl bg-sky-50 border border-sky-100 px-3.5 py-3 text-[12px] font-semibold text-sky-800 active:scale-[0.99]">
                      {language === 'uz' ? "Instagram va Telegramni ulash — Profil bo'limida →"
                        : language === 'kk' ? 'Instagram мен Telegram-ды қосу — «Профиль» бөлімінде →'
                        : 'Подключить Instagram и Telegram — в разделе «Профиль» →'}
                    </button>
                  )}
                  {/* 2026-12-06 (user): marketpleys foydasi bosh ekrandan olindi — faqat Analitikada */}
                  {/* Katalog kichik bo'lsa — mahsulot qo'shishga eslatma (AI aniq mahsulotni sotishi uchun) */}
                  <ProductsNudge count={dash.products.length} lang={language}
                    onAdd={() => setActivePhoneTool('add-product')} />

                  {/* 4 ta asosiy ko'rsatkich — Supabase'dan */}
                  <MetricCards metrics={metrics} onSelectMetric={() => setActivePhoneTool('orders-manager')} />

                  {activeWidgetIds.includes('conversion-rate') && (
                    <div className="p-3 bg-white rounded-2xl border border-slate-100 flex items-center justify-between shadow-2xs">
                      <div>
                        <div className="text-[11.5px] font-medium text-slate-500">{t.conversionRate}</div>
                        <div className="text-lg font-bold text-slate-900">{conversion === null ? '—' : `${conversion}%`}</div>
                      </div>
                      <span className="text-[10.5px] text-slate-400 text-right max-w-[150px]">
                        {(language === 'uz' ? "sotuvlar / (sotuvlar + so'rovlar)" : language === 'ru' ? 'продажи / (продажи + запросы)' : 'сатылым / (сатылым + сұрау)')}
                      </span>
                    </div>
                  )}

                  <RevenueCard
                    dash={dash}
                    currency={currencyCode}
                    days={days}
                    onDays={setDays}
                    onOpenDeals={() => setActivePhoneTool('deals')}
                  />

                  {/* "Сегменты клиентов" (CustomerBreakdown) 2026-11-14 user so'rovi bilan olib tashlandi */}
                  <DayActiveChart data={dayActiveData} detail={dash.activity} currency={currencyCode} />

                  <RetentionGauge
                    percentage={dash.retention}
                    target={retentionTarget}
                    detail={dash.retention_detail}
                    onShowDetails={() => setIsRetentionDetailsOpen(true)}
                  />
                </div>
              )}

            </>
          )}

          {activeTab === 'profile' && (
            <Suspense fallback={null}>
            <ProfileTab
              onOpenNotifications={() => setIsNotificationsOpen(true)}
              onOpenProfile={() => setIsProfileOpen(true)}
              onOpenAuth={(mode) => {
                openAuth(mode || 'login');
              }}
              onSelectTool={(toolId) => setActivePhoneTool(toolId)}
              userProfile={userProfile}
              storeContext={storeContext}
            />
            </Suspense>
          )}
        </div>
      )}

      {/* Bottom Docked Nav — tarif tugaganda yashiriladi (bo'limlar yopiq) */}
      {!planLocked && <BottomNavBar
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          setActivePhoneTool(null);
        }}
      />}
      </div>

      {/* Dedicated Standalone / Fullscreen Tool Modal for any requested tool */}
      <ToolDemoModal
        toolId={activeToolDemo}
        onClose={() => setActiveToolDemo(null)}
        storeContext={storeContext}
        onChangeTab={setActiveTab}
      />

      {/* Interactive Modals */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        dateRange={dateRange}
        metrics={metrics}
        totalProfit={dash ? formatMoney(dash.metrics.revenue, currencyCode, language) : '—'}
        retention={dash?.retention}
      />

      <DateRangeModal
        isOpen={isDateRangeOpen}
        onClose={() => setIsDateRangeOpen(false)}
        currentDays={days}
        onSelectDays={setDays}
      />

      <AddWidgetModal
        isOpen={isAddWidgetOpen}
        onClose={() => setIsAddWidgetOpen(false)}
        activeWidgetIds={activeWidgetIds}
        onToggleWidget={handleToggleWidget}
      />


      <NotificationDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
      />

      <CustomerDetailsModal
        isOpen={isCustomerDetailsOpen}
        onClose={() => setIsCustomerDetailsOpen(false)}
        segments={customerData}
        selectedSegment={selectedCustomerSeg}
      />

      <RetentionDetailsModal
        isOpen={isRetentionDetailsOpen}
        onClose={() => setIsRetentionDetailsOpen(false)}
        rate={dash?.retention ?? 0}
        target={retentionTarget}
        detail={dash?.retention_detail}
        currency={currencyCode}
      />

      <FilterModal
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        selectedChannel={selectedChannel}
        onChangeChannel={setSelectedChannel}
        currency={currency}
        onChangeCurrency={setCurrency}
      />

      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        userProfile={userProfile}
        onOpenAuth={(mode) => {
          openAuth(mode || 'login');
        }}
        onOpenOnboarding={() => setAuthStep('choose')}
        onUpdateProfile={handleUpdateProfile}
        onLogout={handleLogout}
        businessId={businessId}
      />

      {/* Kirish → Ro'yxatdan o'tish → (Biznesni qo'shish | Biznes yaratish) → AI intervyu */}
      {authStep && session !== 'checking' && (
        <Suspense fallback={null}>
          <AuthFlow
            initialStep={authStep}
            onReady={(me) => enterDashboard(me)}
            onClose={session === 'ready' ? () => setAuthStep(null) : undefined}
          />
        </Suspense>
      )}

      {/* Vaqtinchalik uzilish (2026-11-21): foydalanuvchini chiqarmaymiz — qayta ulanamiz. */}
      {session === 'reconnect' && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-[#FAFAFC] px-8 text-center">
          <div className="w-9 h-9 rounded-full border-[3px] border-slate-200 border-t-slate-500 animate-spin" />
          <div>
            <p className="text-[15px] font-semibold text-slate-800">
              {(language === 'uz' ? "Qayta ulanamiz…" : language === 'kk' ? 'Қайта қосылу…' : 'Переподключаемся…')}
            </p>
            <p className="mt-1 text-[13px] text-slate-500 leading-snug">
              {(language === 'uz' ? "Aloqani tiklaymiz. Siz tizimdan chiqmadingiz." : language === 'kk'
                ? 'Байланыс қалпына келтірілуде. Сіз жүйеден шыққан жоқсыз.'
                : 'Восстанавливаем связь. Вы не вышли из системы.')}
            </p>
          </div>
          <button
            onClick={() => setBootAttempt((n) => n + 1)}
            className="rounded-full bg-slate-900 text-white px-6 py-2.5 text-[14px] font-semibold"
          >
            {(language === 'uz' ? "Qayta urinish" : language === 'kk' ? 'Қайталау' : 'Повторить')}
          </button>
        </div>
      )}

      {session === 'ready' && !authStep && consentVersion && (
        <ConsentGate
          lang={language}
          version={consentVersion}
          onDone={() => setConsentVersion(null)}
          onLogout={() => { setConsentVersion(null); handleLogout(); }}
        />
      )}

      {/* Quick Avatar Menu: Til va Ro'yxatdan o'tish (Avatar ustiga bosganda chiqadi) */}
      <AvatarQuickMenuModal
        isOpen={isAvatarMenuOpen}
        onClose={() => setIsAvatarMenuOpen(false)}
        userProfile={userProfile}
        onOpenAuth={(mode) => {
          openAuth(mode || 'login');
        }}
        onOpenProfileSettings={() => setIsProfileOpen(true)}
        onLogout={handleLogout}
      />
    </div>
  );
}

// 2026-12-05: rozilik KIRISH ekranida (bitta belgi) olinadi. Shu versiyaga belgi qo'yilgan bo'lsa ConsentGate
// ikkinchi marta so'ramaydi — rozilik fonda yuboriladi (Google orqali kirganda ham). Sayt bilan bir xil.
function consentNeeded(me: MeResponse): string | null {
  if (!me.consent_required || !me.legal_version) return null;
  let given: string | null = null;
  try { given = sessionStorage.getItem('operon_consent_version'); } catch { /* ignore */ }
  if (given === me.legal_version || rememberedConsent() === me.legal_version) {
    api.acceptConsent(me.legal_version).catch(() => { /* keyingi kirishda gate so'raydi */ });
    return null;
  }
  return me.legal_version;
}

export default function App() {
  return (
    <LanguageProvider>
      <DashboardApp />
      {/* 2026-12-03: cookie roziligi — siyosat saytda (ilova ichida tashqi brauzerda ochiladi) */}
      <CookieBanner policyHref="https://qz4mnp.shop/cookies" />
    </LanguageProvider>
  );
}
