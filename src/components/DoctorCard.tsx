import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, RefreshCw, Stethoscope, Wrench, XCircle } from 'lucide-react';
import { api, ApiError, DoctorCheck, DoctorReport } from '../lib/api';

// DOCTOR (2026-12-05): FindLead o'zini tekshiradi va topgan nosozlikni o'zi tuzatadi — nashr zanjiri, video/post
// rejasi, Instagram/Telegram ulanishi, do'kon boti, raqobatchilar tahlili. Saytdagi DoctorCard bilan bir xil.
type Lang = 'uz' | 'ru' | 'kk';
const tr = (lang: Lang, uz: string, ru: string, kk: string) => (lang === 'uz' ? uz : lang === 'kk' ? kk : ru);

const ago = (iso: string, lang: Lang) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return tr(lang, 'hozirgina', 'только что', 'жаңа ғана');
  if (m < 60) return tr(lang, `${m} daq oldin`, `${m} мин назад`, `${m} мин бұрын`);
  const h = Math.round(m / 60);
  if (h < 24) return tr(lang, `${h} soat oldin`, `${h} ч назад`, `${h} сағ бұрын`);
  return tr(lang, `${Math.round(h / 24)} kun oldin`, `${Math.round(h / 24)} дн назад`, `${Math.round(h / 24)} күн бұрын`);
};

const Icon: React.FC<{ s: DoctorCheck['status'] }> = ({ s }) =>
  s === 'ok' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
    : s === 'fixed' ? <Wrench className="w-4 h-4 text-blue-600" />
      : s === 'warn' ? <AlertTriangle className="w-4 h-4 text-amber-600" />
        : <XCircle className="w-4 h-4 text-rose-600" />;

export const DoctorCard: React.FC<{ businessId: string; lang: Lang }> = ({ businessId, lang }) => {
  const [rep, setRep] = useState<DoctorReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let off = false;
    api.doctor(businessId, lang).then((r) => { if (!off) setRep(r); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [businessId, lang]);

  const run = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await api.doctorRun(businessId, lang);
      setRep(r);
      setOpen(true);
      const n = r.checks.filter((c) => c.status === 'fixed').length;
      setMsg(n ? tr(lang, `${n} ta muammo tuzatildi`, `Исправлено проблем: ${n}`, `${n} мәселе түзетілді`) : tr(lang, 'Tekshirildi', 'Проверено', 'Тексерілді'));
    } catch (e) {
      setMsg(e instanceof ApiError && e.status === 429
        ? tr(lang, 'Bir daqiqadan keyin qayta bosing', 'Повторите через минуту', 'Бір минуттан кейін қайталаңыз')
        : tr(lang, "Tekshirib bo'lmadi", 'Не удалось проверить', 'Тексеру сәтсіз'));
    } finally {
      setBusy(false);
    }
  };

  if (failed && !rep) return null;
  const problems = rep ? rep.checks.filter((c) => c.status === 'fail' || c.status === 'warn') : [];
  const fixed = rep ? rep.checks.filter((c) => c.status === 'fixed') : [];
  const overall = rep?.overall || 'ok';
  const summary = !rep ? tr(lang, 'Tekshirilmoqda…', 'Проверяю…', 'Тексерілуде…')
    : overall === 'ok'
      ? (fixed.length
        ? tr(lang, `Hammasi ishlayapti — ${fixed.length} ta nosozlikni o'zim tuzatdim`, `Всё работает — ${fixed.length} неполадок исправил сам`, `Бәрі жұмыс істейді — ${fixed.length} ақауды өзім түзеттім`)
        : tr(lang, 'Hammasi ishlayapti', 'Всё работает', 'Бәрі жұмыс істейді'))
      : tr(lang, `${problems.length} ta narsa e'tibor talab qiladi`, `Требует внимания: ${problems.length}`, `Назар аударуды қажет етеді: ${problems.length}`);
  const list = rep ? [...problems, ...fixed, ...rep.checks.filter((c) => c.status === 'ok')] : [];
  const tone = overall === 'ok' ? 'bg-emerald-50 text-emerald-600' : overall === 'warn' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600';

  return (
    <div className="p-3.5 bg-white rounded-2xl border border-slate-100 shadow-2xs">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${tone}`}><Stethoscope className="w-[18px] h-[18px]" /></div>
        <button type="button" onClick={() => setOpen(!open)} className="flex-1 min-w-0 text-left">
          <div className="text-[13.5px] font-bold text-slate-900">Doctor</div>
          <div className="text-[11.5px] text-slate-500 truncate">{summary}{rep?.at ? ` · ${ago(rep.at, lang)}` : ''}</div>
        </button>
        <button type="button" onClick={run} disabled={busy} aria-label={tr(lang, 'Hozir tekshirish', 'Проверить сейчас', 'Қазір тексеру')}
          className="shrink-0 w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
        </button>
        <button type="button" onClick={() => setOpen(!open)} aria-label="details" className="shrink-0 text-slate-400">
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {msg && <p className="mt-2 text-[12px] font-medium text-blue-600">{msg}</p>}
      {open && rep && (
        <div className="mt-3 space-y-2">
          {list.map((c) => (
            <div key={c.id + c.code} className="flex gap-2.5 items-start">
              <span className="mt-0.5"><Icon s={c.status} /></span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-slate-800">{c.title}</p>
                <p className="text-[11.5px] text-slate-500 leading-snug">{c.text}</p>
              </div>
            </div>
          ))}
          {rep.history.length > 0 && (
            <div className="pt-2.5 mt-1 border-t border-slate-100">
              <p className="text-[10.5px] uppercase tracking-wide font-semibold text-slate-400 mb-1.5">{tr(lang, "O'zim tuzatganlarim", 'Что я исправил сам', 'Өзім түзеткендерім')}</p>
              {rep.history.slice(0, 5).map((h, i) => (
                <p key={i} className="text-[11.5px] text-slate-600 leading-snug mb-1">
                  <Wrench className="inline w-3 h-3 text-blue-600 mr-1 -mt-0.5" />
                  <b className="font-semibold">{h.title}</b> — {h.text}{h.at ? <span className="text-slate-400"> · {ago(h.at, lang)}</span> : null}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
