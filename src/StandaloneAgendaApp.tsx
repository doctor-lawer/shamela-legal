import React, { useState, useEffect, useMemo } from 'react';
import {
  Gavel,
  Calendar,
  Scale,
  Clock,
  Users,
  Wallet,
  Download,
  Upload,
  Smartphone,
  WifiOff,
  X,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { AgendaData } from './types/agenda';
import { LegalBook } from './types/library';
import { buildInitialAgendaData } from './data/initialAgendaData';
import { getDeadlineUrgency, getTodayISO } from './utils/agendaUtils';
import {
  AgendaSubTab,
  JudicialAgendaPanel,
} from './components/JudicialAgendaPanel';
import { usePWAInstall } from './hooks/usePWAInstall';

const LOCAL_AGENDA_KEY = 'shamela_agenda_data';
const IDB_NAME = 'ShamelaLegalLibraryDB';
const IDB_VERSION = 2;
const STORE_AGENDA = 'agenda';

async function loadStandaloneAgenda(): Promise<AgendaData> {
  // 1. Try IndexedDB (available over http/https & local server)
  try {
    if (typeof window !== 'undefined' && window.indexedDB) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = e => {
          const d = (e.target as IDBOpenDBRequest).result;
          for (const store of [
            'branches',
            'books',
            'bookmarks',
            'notes',
            'search_history',
            STORE_AGENDA,
          ]) {
            if (!d.objectStoreNames.contains(store)) {
              d.createObjectStore(store, { keyPath: 'id' });
            }
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const records = await new Promise<Array<{ id: string; payload: AgendaData }>>(
        (resolve, reject) => {
          const tx = db.transaction(STORE_AGENDA, 'readonly');
          const req = tx.objectStore(STORE_AGENDA).getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => reject(req.error);
        }
      );
      const found = records.find(r => r.id === 'main')?.payload;
      if (found && Array.isArray(found.cases)) return found;
    }
  } catch {}

  // 2. Fallback to LocalStorage (always works even in standalone file:// on Android)
  try {
    const saved = localStorage.getItem(LOCAL_AGENDA_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as AgendaData;
      if (parsed && Array.isArray(parsed.cases)) return parsed;
    }
  } catch {}

  const seed = buildInitialAgendaData();
  await saveStandaloneAgenda(seed);
  return seed;
}

async function saveStandaloneAgenda(agenda: AgendaData): Promise<void> {
  try {
    localStorage.setItem(LOCAL_AGENDA_KEY, JSON.stringify(agenda));
  } catch {}

  try {
    if (typeof window !== 'undefined' && window.indexedDB) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = e => {
          const d = (e.target as IDBOpenDBRequest).result;
          if (!d.objectStoreNames.contains(STORE_AGENDA)) {
            d.createObjectStore(STORE_AGENDA, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_AGENDA, 'readwrite');
        tx.objectStore(STORE_AGENDA).put({ id: 'main', payload: agenda });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  } catch {}

  // Also sync to local disk API if served by localhost server
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    try {
      await fetch('/api/user_agenda', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agenda),
      });
    } catch {}
  }
}

export default function StandaloneAgendaApp() {
  const [agenda, setAgenda] = useState<AgendaData>(() => buildInitialAgendaData());
  const [activeTab, setActiveTab] = useState<AgendaSubTab>('roll');
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [emptyBooks] = useState<LegalBook[]>([]);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    loadStandaloneAgenda()
      .then(data => setAgenda(data))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleUpdateAgenda = async (next: AgendaData) => {
    setAgenda(next);
    await saveStandaloneAgenda(next);
  };

  const todayISO = getTodayISO();
  const todaySessionsCount = useMemo(
    () =>
      agenda.sessions.filter(
        s => s.sessionDate === todayISO && s.status !== 'مشطوبة'
      ).length,
    [agenda.sessions, todayISO]
  );

  const urgentDeadlinesCount = useMemo(
    () =>
      agenda.deadlines.filter(d => {
        if (d.completed) return false;
        const u = getDeadlineUrgency(d, todayISO);
        return u.level === 'overdue' || u.level === 'today' || u.level === 'urgent';
      }).length,
    [agenda.deadlines, todayISO]
  );

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowInstallModal(true);
    }
  };

  const handleExportSync = () => {
    const payload = {
      app: 'الأجندة القضائية المحمولة',
      version: '2.1.0',
      exportedAt: new Date().toISOString(),
      agenda,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `الأجندة-القضائية-${todayISO}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setSyncNotice('تم تصدير ملف الأجندة القضائية بنجاح — يمكنك نقله للكمبيوتر أو نسخة أخرى.');
    setTimeout(() => setSyncNotice(null), 4500);
  };

  const handleImportSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    try {
      const text = await e.target.files[0].text();
      const parsed = JSON.parse(text);
      const importedAgenda: AgendaData | undefined = parsed.agenda || (Array.isArray(parsed.cases) ? parsed : undefined);
      if (!importedAgenda || !Array.isArray(importedAgenda.cases)) {
        setSyncNotice('الملف المختار لا يحتوي على بيانات أجندة قضائية صالحة.');
        return;
      }
      await handleUpdateAgenda(importedAgenda);
      setSyncNotice(`تم استيراد ${importedAgenda.cases.length} قضية و ${importedAgenda.sessions?.length || 0} جلسة بنجاح!`);
      setTimeout(() => setSyncNotice(null), 4500);
    } catch {
      setSyncNotice('تعذر قراءة ملف الأجندة — يرجى التأكد من صيغة JSON.');
    }
  };

  if (isLoading) {
    return (
      <div className="w-screen h-screen bg-[#0b0c10] flex flex-col items-center justify-center gap-3 text-[#d4af37]">
        <Loader2 className="w-9 h-9 animate-spin" />
        <p className="text-sm font-bold">جاري فتح الأجندة القضائية...</p>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen h-screen bg-[#0b0c10] text-[#e5e5e7] flex flex-col overflow-hidden font-sans print:h-auto print:overflow-visible print:bg-white print:text-black"
    >
      {/* Android / Mobile Standalone Top Bar */}
      <header className="bg-[#13141b] border-b border-[#d4af37]/40 px-3 py-2 flex items-center justify-between gap-2 shrink-0 no-print">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#252010] border border-[#d4af37]/60 text-[#ffd700] shrink-0">
            <Gavel className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-[#ffd700] truncate">
              الأجندة القضائية المحمولة
            </h1>
            <p className="text-[10px] text-gray-400 truncate">
              نسخة أندرويد المستقلة · تعمل أوفلاين بالكامل
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isOnline && (
            <span
              className="px-2 py-1 rounded bg-amber-950/70 border border-amber-500/40 text-amber-300 text-[10px] font-semibold flex items-center gap-1"
              title="البرنامج يعمل أوفلاين باستخدام البيانات المحفوظة محلياً"
            >
              <WifiOff className="w-3 h-3" />
              <span className="hidden sm:inline">أوفلاين</span>
            </span>
          )}

          {/* Import JSON */}
          <label
            className="px-2.5 py-1.5 rounded-lg bg-[#1d1f2a] hover:bg-[#282b3a] border border-[#323548] text-gray-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="استيراد ملف الأجندة أو نسخة المكتبة الشاملة (.json)"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">استيراد</span>
            <input
              type="file"
              accept=".json,.shamela-law"
              onChange={handleImportSync}
              className="hidden"
            />
          </label>

          {/* Export JSON */}
          <button
            type="button"
            onClick={handleExportSync}
            className="px-2.5 py-1.5 rounded-lg bg-[#1d1f2a] hover:bg-[#282b3a] border border-[#323548] text-gray-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
            title="حفظ نسخة احتياطية للأجندة لنقلها لجهاز آخر"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">نسخة احتياطية</span>
          </button>

          {/* Install PWA on Android / Mobile */}
          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>تثبيت على أندرويد</span>
            </button>
          )}
        </div>
      </header>

      {/* Sync toast notice */}
      {syncNotice && (
        <div className="bg-emerald-950/80 border-b border-emerald-500/40 px-4 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2 shrink-0 no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{syncNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            aria-label="إغلاق التنبيه"
            className="text-emerald-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Judicial Agenda Workspace */}
      <main className="flex-1 overflow-hidden flex flex-col pb-16 md:pb-0 print:pb-0">
        <JudicialAgendaPanel
          agenda={agenda}
          books={emptyBooks}
          onUpdateAgenda={handleUpdateAgenda}
          onOpenLibraryBook={() => {}}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          isStandaloneMode={true}
        />
      </main>

      {/* Mobile Bottom Navigation Bar (Android App Feel) */}
      <nav
        aria-label="التنقل السفلي للأجندة القضائية"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#13141c] border-t border-[#d4af37]/40 grid grid-cols-5 h-16 no-print"
      >
        {[
          { id: 'roll' as AgendaSubTab, label: 'الرول', icon: Calendar, badge: todaySessionsCount },
          { id: 'cases' as AgendaSubTab, label: 'القضايا', icon: Scale, badge: 0 },
          { id: 'deadlines' as AgendaSubTab, label: 'المواعيد', icon: Clock, badge: urgentDeadlinesCount },
          { id: 'clients' as AgendaSubTab, label: 'الموكلون', icon: Users, badge: 0 },
          { id: 'tasks_fees' as AgendaSubTab, label: 'الأتعاب', icon: Wallet, badge: 0 },
        ].map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold relative transition ${
                isActive ? 'text-[#ffd700] bg-[#1e1b10]' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-4 h-4" />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -left-2.5 bg-[#d4af37] text-[#0b0c10] text-[9px] font-bold tabular-nums px-1 rounded-full leading-tight">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Android / iOS Installation & Offline Guide Modal */}
      {showInstallModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-install-title"
        >
          <div className="w-full max-w-md bg-[#12131b] border border-[#d4af37]/70 rounded-xl p-5 space-y-4 text-xs text-gray-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#262836] pb-2.5">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <h2 id="android-install-title" className="font-bold text-sm text-[#ffd700]">
                  تشغيل الأجندة كتطبيق مستقل على الأندرويد
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                aria-label="إغلاق نافذة التثبيت"
                className="text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 leading-relaxed">
                <p className="font-semibold text-gray-100">لتثبيت الأجندة على الآيفون / الآيباد:</p>
                <ol className="list-decimal list-inside space-y-1 text-gray-300">
                  <li>افتح هذه الصفحة عبر متصفح Safari.</li>
                  <li>اضغط على زر المشاركة (Share) أسفل الشاشة.</li>
                  <li>اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 leading-relaxed">
                <div className="bg-[#181923] border border-[#2b2d3c] rounded-lg p-3 space-y-1.5">
                  <p className="font-bold text-emerald-400">الطريقة الأولى (تطبيق أندرويد مستقل بدون شريط متصفح):</p>
                  <ol className="list-decimal list-inside space-y-1 text-gray-300">
                    <li>افتح رابط الأجندة المستقل في متصفح Chrome على هاتفك الأندرويد.</li>
                    <li>اضغط على قائمة الثلاث نقاط (⋮) بالأعلى.</li>
                    <li>اختر <strong>«تثبيت التطبيق» (Install app)</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
                  </ol>
                </div>

                {typeof window !== 'undefined' && window.location.protocol.startsWith('http') && (
                  <div className="bg-[#181923] border border-[#2b2d3c] rounded-lg p-3 space-y-2">
                    <p className="font-bold text-[#ffd700]">الطريقة الثانية (ملف HTML أوفلاين يرسل بالواتساب أو USB):</p>
                    <p className="text-gray-300">
                      حمّل ملفاً واحداً خفيفاً يعمل على أي هاتف أندرويد مباشرة من مجلد التنزيلات بدون إنترنت:
                    </p>
                    <a
                      href="./downloads/الأجندة_القضائية_للأندرويد.html"
                      download="الأجندة_القضائية_للأندرويد.html"
                      className="w-full py-2 rounded-lg bg-[#d4af37] hover:bg-[#e5bf45] text-[#0b0c10] font-bold flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      <span>تنزيل ملف الأجندة للأندرويد (HTML)</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInstallModal(false)}
              className="w-full py-2 rounded-lg bg-[#222431] hover:bg-[#2d3042] text-gray-200 font-semibold"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
