import React, { useState } from 'react';
import { StorageService } from '../services/storage';
import { LegalBranch, LegalBook } from '../types/library';
import {
  Database,
  Download,
  Upload,
  Smartphone,
  Monitor,
  RotateCcw,
  X,
  CheckCircle,
  Copy,
  Check,
  AlertTriangle,
  HardDriveDownload,
  ExternalLink,
  Laptop,
  FolderArchive,
  PackageCheck,
  ShieldCheck,
  FileArchive
} from 'lucide-react';

interface DatabaseBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  booksCount: number;
  branchesCount: number;
  onDatabaseRestored: (branches: LegalBranch[], books: LegalBook[]) => void;
}

export const DatabaseBackupModal: React.FC<DatabaseBackupModalProps> = ({
  isOpen,
  onClose,
  booksCount,
  branchesCount,
  onDatabaseRestored,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const currentAppUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const json = await StorageService.exportFullDatabase();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `المكتبة-القانونية-الشاملة-نسخة-محمولة-${dateStr}.shamela-law.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setImportStatus('تم تصدير قاعدة البيانات بنجاح! يمكنك نقلها على فلاش ميموري أو لهاتفك.');
      setIsError(false);
    } catch {
      setImportStatus('حدث خطأ أثناء تصدير قاعدة البيانات.');
      setIsError(true);
    }
    setIsExporting(false);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const text = await file.text();
    const result = await StorageService.importFullDatabase(text);

    if (result.success) {
      setImportStatus(result.message);
      setIsError(false);
      // Reload state
      const [branches, books] = await Promise.all([
        StorageService.getBranches(),
        StorageService.getBooks()
      ]);
      onDatabaseRestored(branches, books);
    } else {
      setImportStatus(result.message);
      setIsError(true);
    }
  };

  const handleResetDefaults = async () => {
    if (confirm('هل أنت متأكد من استعادة النسخة الافتراضية للمكتبة؟ سيتم إعادة الكتب والفروع الأساسية.')) {
      const { branches, books } = await StorageService.resetToDefault();
      onDatabaseRestored(branches, books);
      setImportStatus('تمت استعادة النسخة الافتراضية للمكتبة بنجاح.');
      setIsError(false);
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(currentAppUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#111218] border border-[#d4af37]/60 rounded-xl shadow-[0_0_25px_rgba(212,175,55,0.25)] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#171822] border-b border-[#2b2d3d] px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#272316] border border-[#d4af37]/40">
              <Database className="w-5 h-5 text-[#ffd700]" />
            </div>
            <div>
              <h3 className="font-bold text-[#f5ecd0] text-base">
                قاعدة البيانات والنقل بين الأجهزة (Portable & Mobile)
              </h3>
              <p className="text-xs text-gray-400">
                تصدير واستيراد المكتبة، وتشغيلها كبرنامج محمول على الكمبيوتر والموبايل أوفلاين
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs text-gray-200">
          {/* Status Message if any */}
          {importStatus && (
            <div
              className={`p-3 rounded-lg border flex items-center gap-2 ${
                isError
                  ? 'bg-red-950/40 border-red-500/50 text-red-200'
                  : 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
              }`}
            >
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{importStatus}</span>
            </div>
          )}

          {/* Main Hero: Standalone Portable Desktop Bundle (User Request) */}
          <div className="bg-gradient-to-br from-[#1c1a14] via-[#14151e] to-[#0c0d12] border-2 border-[#d4af37] rounded-xl p-4 sm:p-5 shadow-[0_0_20px_rgba(212,175,55,0.25)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#2d2615] rounded-lg border border-[#ffd700]/50 text-[#ffd700]">
                  <FolderArchive className="w-5 h-5 text-[#ffd700]" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-[#ffd700] flex items-center gap-2">
                    <span>أصل برنامج الكمبيوتر المستقل (نسخة محمولة للمكتب Portable ZIP)</span>
                    <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-600/50 px-2 py-0.5 rounded-full font-mono">
                      يعمل أوفلاين 100%
                    </span>
                  </h4>
                  <p className="text-[11px] text-gray-300 mt-0.5">
                    ملف مضغوط كامل يمكنك حفظه على فلاش ميموري (USB) وتشغيله فوراً على أي حاسوب بعد الفورمات أو نقله لمكاتب متعددة بدون إنترنت.
                  </p>
                </div>
              </div>
            </div>

            {/* Feature points */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-gray-300">
              <div className="bg-[#12131b] border border-[#2b2d3d] p-2.5 rounded-lg flex items-start gap-2">
                <Monitor className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-gray-100 block">ملف EXE تنفيذي مستقل</strong>
                  <span className="text-gray-400 text-[10px]">برنامج حقيقي مخصص لويندوز يعمل بنقرتين بدون تثبيت.</span>
                </div>
              </div>
              <div className="bg-[#12131b] border border-[#2b2d3d] p-2.5 rounded-lg flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#ffd700] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-gray-100 block">أوفلاين 100%</strong>
                  <span className="text-gray-400 text-[10px]">لا يتطلب أي اتصال بالإنترنت ولا يحتاج متصفح خارجي.</span>
                </div>
              </div>
              <div className="bg-[#12131b] border border-[#2b2d3d] p-2.5 rounded-lg flex items-start gap-2">
                <Database className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-gray-100 block">قاعدة بيانات مدمجة</strong>
                  <span className="text-gray-400 text-[10px]">مرفق معها جميع فروع القانون والكتب الافتراضية كاملة.</span>
                </div>
              </div>
            </div>

            {/* Direct Download Options Grid */}
            <div className="space-y-3 pt-2 border-t border-[#2d2f3d]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* 1. Direct EXE Button */}
                <a
                  href="./downloads/Shamela_Legal.exe"
                  download="Shamela_Legal.exe"
                  className="p-3 bg-gradient-to-br from-emerald-950 via-[#13231d] to-[#0a1510] border-2 border-emerald-500/70 hover:border-emerald-400 rounded-xl transition shadow-[0_0_15px_rgba(16,185,129,0.25)] flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="p-1.5 bg-emerald-600/30 text-emerald-400 rounded-lg border border-emerald-500/40">
                        <Download className="w-4 h-4 group-hover:animate-bounce" />
                      </span>
                      <span className="text-[10px] font-mono bg-emerald-900/60 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">
                        1.5 ميجابايت
                      </span>
                    </div>
                    <strong className="text-white text-xs block mb-1">
                      مشغل EXE المستقل الشامل
                    </strong>
                    <p className="text-gray-400 text-[10px] leading-relaxed">
                      ملف تنفيذي واحد مدمج بالكامل، يعمل منفرداً بنقرتين حتى في مجلد التنزيلات دون الحاجة لأي ملفات إضافية.
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-emerald-900/50 flex items-center justify-center gap-1.5 text-emerald-300 font-bold text-[11px] group-hover:text-emerald-200">
                    <span>تحميل ملف EXE الآن</span>
                    <span>←</span>
                  </div>
                </a>

                {/* 2. Direct Standalone HTML Button */}
                <a
                  href="./downloads/المكتبة_القانونية_الشاملة_المباشرة.html"
                  download="المكتبة_القانونية_الشاملة_المباشرة.html"
                  className="p-3 bg-gradient-to-br from-blue-950 via-[#101928] to-[#0a0f18] border-2 border-blue-500/70 hover:border-blue-400 rounded-xl transition shadow-[0_0_15px_rgba(59,130,246,0.25)] flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="p-1.5 bg-blue-600/30 text-blue-400 rounded-lg border border-blue-500/40">
                        <Monitor className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      </span>
                      <span className="text-[10px] font-mono bg-blue-900/60 text-blue-300 border border-blue-500/40 px-2 py-0.5 rounded-full font-bold">
                        1.1 ميجابايت
                      </span>
                    </div>
                    <strong className="text-white text-xs block mb-1">
                      نسخة HTML الفورية المباشرة
                    </strong>
                    <p className="text-gray-400 text-[10px] leading-relaxed">
                      ملف واحد يعمل في أي متصفح (كمبيوتر أو هاتف أو تابلت) بدون فك ضغط وبدون أي إعدادات ولا يظهر أي تحذيرات.
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-blue-900/50 flex items-center justify-center gap-1.5 text-blue-300 font-bold text-[11px] group-hover:text-blue-200">
                    <span>تحميل نسخة HTML الآن</span>
                    <span>←</span>
                  </div>
                </a>

                {/* 3. Full ZIP Package Button */}
                <a
                  href="./downloads/shamela-legal-portable.zip"
                  download="shamela-legal-portable.zip"
                  className="p-3 bg-gradient-to-br from-[#2a2312] via-[#1b170c] to-[#0f0d07] border-2 border-[#d4af37]/80 hover:border-[#ffd700] rounded-xl transition shadow-[0_0_15px_rgba(212,175,55,0.25)] flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="p-1.5 bg-[#d4af37]/25 text-[#ffd700] rounded-lg border border-[#d4af37]/40">
                        <FileArchive className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      </span>
                      <span className="text-[10px] font-mono bg-[#383015] text-[#ffd700] border border-[#d4af37]/40 px-2 py-0.5 rounded-full font-bold">
                        1.9 ميجابايت
                      </span>
                    </div>
                    <strong className="text-white text-xs block mb-1">
                      الحزمة الكاملة للفلاش ميموري (ZIP)
                    </strong>
                    <p className="text-gray-400 text-[10px] leading-relaxed">
                      الأصل المنفصل الشامل: يضم ملف الـ EXE وملفات الباتش والدليل وقاعدة البيانات للاحتفاظ بها بعد الفورمات.
                    </p>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-[#453916] flex items-center justify-center gap-1.5 text-[#ffd700] font-bold text-[11px] group-hover:text-yellow-200">
                    <span>تنزيل حزمة ZIP كاملة</span>
                    <span>←</span>
                  </div>
                </a>
              </div>

              {/* Explanatory Note & Troubleshooting */}
              <div className="bg-[#0b0c12] border border-[#2b2d3d] p-3.5 rounded-lg text-[11px] text-gray-300 space-y-2">
                <p className="font-bold text-[#ffd700] flex items-center gap-1.5 text-xs">
                  💡 إرشادات حاسمة لحل مشكلة "لا استجابة" وتشغيل البرنامج فوراً بدون أي عقبات:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] text-gray-300">
                  <div className="bg-[#14151e] p-2.5 rounded-lg border border-[#232533]">
                    <strong className="text-emerald-400 block mb-0.5">1. حل مشكلة "لا استجابة":</strong>
                    <span>المشغل التنفيذي <code className="text-[#ffd700]">Shamela_Legal.exe</code> أصبح الآن ذاتي ومدمج بالكامل؛ يحتوي على خادم داخلي وكافة أصول الويب وقواعد البيانات في ملف واحد، ويقوم بإطلاق نافذة التطبيق فوراً.</span>
                  </div>
                  <div className="bg-[#14151e] p-2.5 rounded-lg border border-[#232533]">
                    <strong className="text-yellow-400 block mb-0.5">2. إذا ظهر تحذير SmartScreen من ويندوز:</strong>
                    <span>نظام الحماية قد يُظهر شاشة زرقاء "Windows protected your PC"؛ اضغط ببساطة على <strong className="text-white">More info (مزيد من المعلومات)</strong> ثم <strong className="text-white">Run anyway (تشغيل على أي حال)</strong>.</span>
                  </div>
                  <div className="bg-[#14151e] p-2.5 rounded-lg border border-[#232533]">
                    <strong className="text-blue-400 block mb-0.5">3. الخيار الأسهل على الإطلاق (نسخة HTML):</strong>
                    <span>إذا كنت تفضل عدم التعامل مع ملفات EXE؛ حمّل <strong className="text-blue-300">نسخة HTML المباشرة</strong> واضغط عليها مرتين لتفتح في متصفحك فوراً بدون أي رسائل أمنية.</span>
                  </div>
                  <div className="bg-[#14151e] p-2.5 rounded-lg border border-[#232533]">
                    <strong className="text-purple-400 block mb-0.5">4. عند استخدام حزمة ZIP:</strong>
                    <span>انقر بالزر الأيمن على الملف واختر <strong className="text-white">"استخراج الكل" (Extract All)</strong> أولاً، ثم شغل <code className="text-[#ffd700]">Shamela_Legal.exe</code> أو ملف الباتش.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Backup & Restore buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Export */}
            <div className="bg-[#151620] border border-[#2b2d3d] p-4 rounded-xl space-y-2 flex flex-col justify-between">
              <div>
                <span className="font-bold text-[#ffd700] text-sm flex items-center gap-1.5">
                  <Download className="w-4 h-4" />
                  تصدير قاعدة البيانات (.shamela-law)
                </span>
                <p className="text-gray-400 text-[11px] mt-1 leading-relaxed">
                  حفظ نسخة احتياطية كاملة تشمل ({booksCount} كتاب و {branchesCount} فرع والأجندة القضائية وملاحظاتك) في ملف واحد يمكنك نقله بفلاشة لأي كمبيوتر أو هاتف.
                </p>
              </div>
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="w-full py-2 bg-gradient-to-r from-[#d4af37] to-[#aa820a] hover:from-[#e6be3b] hover:to-[#bd9211] text-black font-bold rounded-lg transition shadow flex items-center justify-center gap-1.5"
              >
                <HardDriveDownload className="w-4 h-4" />
                <span>{isExporting ? 'جاري التصدير...' : 'تنزيل ملف النسخة الاحتياطية'}</span>
              </button>
            </div>

            {/* Import */}
            <div className="bg-[#151620] border border-[#2b2d3d] p-4 rounded-xl space-y-2 flex flex-col justify-between">
              <div>
                <span className="font-bold text-indigo-400 text-sm flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  استيراد قاعدة بيانات من ملف
                </span>
                <p className="text-gray-400 text-[11px] mt-1 leading-relaxed">
                  استرجاع مكتبتك وكتبك على هذا الجهاز من ملف نسخة احتياطية سبق تصديره من جهاز آخر.
                </p>
              </div>
              <label className="w-full py-2 bg-[#252738] hover:bg-[#313349] text-gray-200 font-bold rounded-lg border border-[#3b3e55] transition flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-indigo-400" />
                <span>اختيار ملف واسترجاع</span>
                <input
                  type="file"
                  accept=".json,.shamela-law"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Section 2: How to install as Portable EXE / Desktop App */}
          <div className="bg-[#0b0c10] border border-[#2d2f3d] p-4 rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#ffd700]">
              <Monitor className="w-4 h-4 text-[#ffd700]" />
              <span>تشغيل البرنامج كبرنامج حاسوب محمول (Desktop App / Portable):</span>
            </div>
            <p className="text-gray-300 leading-relaxed text-xs">
              التطبيق مبني بتقنية PWA المتطورة والمثالية للمكاتب والمحاكم:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-gray-400 pr-2">
              <li>
                على متصفح Chrome أو Edge على الكمبيوتر، اضغط على أيقونة التثبيت في شريط العنوان أو زر
                <strong className="text-gray-200"> "تثبيت الآن" </strong>
                في أعلى الشاشة.
              </li>
              <li>
                سيتم تثبيت البرنامج على سطح المكتب مع أيقونة مستقلة ويعمل بنافذة برنامج كاملة بدون شريط متصفح مثل برامج EXE.
              </li>
              <li>
                يعمل أوفلاين بالكامل، ويحفظ جميع كتبك وبحوثك في القرص الصلب محلياً دون الحاجة لاتصال بالإنترنت.
              </li>
            </ol>
          </div>

          {/* Section 3: Standalone Judicial Agenda for Android */}
          <div className="bg-[#0b0c10] border border-emerald-500/40 p-4 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-400">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>الأجندة القضائية منفصلة للعمل على الأندرويد (تطبيق مستقل):</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="./agenda.html"
                  target="_self"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح الأجندة المستقلة للتثبيت</span>
                </a>
                <a
                  href="./downloads/الأجندة_القضائية_للأندرويد.html"
                  download="الأجندة_القضائية_للأندرويد.html"
                  className="px-3 py-1.5 rounded-lg bg-[#1d222e] hover:bg-[#293040] border border-emerald-500/40 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل ملف الأندرويد (HTML)</span>
                </a>
              </div>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-gray-400 pr-2">
              <li>
                اضغط <strong className="text-emerald-300">«فتح الأجندة المستقلة للتثبيت»</strong> على متصفح Chrome بهاتفك الأندرويد ثم اختر <strong className="text-emerald-300">«تثبيت التطبيق»</strong> لتظهر أيقونة «الأجندة» مستقلة تماماً عن المكتبة.
              </li>
              <li>
                أو حمّل ملف <strong className="text-emerald-300">«الأجندة_القضائية_للأندرويد.html»</strong> وانقله لهاتفك بالواتساب أو الكابل ليفتح مباشرة ويعمل أوفلاين 100% في أي وقت.
              </li>
              <li>
                يمكنك نقل القضايا والجلسات بين الكمبيوتر والأندرويد بنقرة واحدة عبر أزرار التصدير والاستيراد بصيغة JSON.
              </li>
            </ol>
          </div>

          {/* Section 4: Shareable Link */}
          <div className="bg-[#151620] border border-[#2b2d3d] p-3 rounded-lg flex flex-wrap items-center justify-between gap-2">
            <span className="text-gray-400">رابط المكتبة للتنقل والمشاركة:</span>
            <div className="flex items-center gap-2">
              <span className="text-gray-300 font-mono text-[11px] bg-[#090a0e] px-2 py-1 rounded border border-[#2a2c3a] max-w-[220px] truncate">
                {currentAppUrl}
              </span>
              <button
                onClick={handleCopyUrl}
                className="px-2.5 py-1 bg-[#262838] hover:bg-[#34374c] text-[#ffd700] rounded transition flex items-center gap-1 font-semibold"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'تم النسخ' : 'نسخ الرابط'}</span>
              </button>
            </div>
          </div>

          {/* Factory Reset */}
          <div className="pt-2 flex justify-between items-center text-xs">
            <span className="text-gray-500">لإعادة ضبط المصنع واسترجاع الكتب النموذجية:</span>
            <button
              onClick={handleResetDefaults}
              className="text-red-400 hover:text-red-300 flex items-center gap-1 hover:underline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الكتب الافتراضية</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#171822] border-t border-[#2b2d3d] px-5 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-[#252736] hover:bg-[#303346] text-gray-200 text-xs font-semibold rounded transition"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
