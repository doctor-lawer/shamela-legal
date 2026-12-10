import React, { useState, useRef, useEffect } from 'react';
import {
  Scale,
  Download,
  Palette,
  Smartphone,
  FolderArchive,
  Monitor,
  ChevronDown,
  Search,
  BookOpen,
  PlusCircle,
  Tag,
  Bookmark,
  Database,
  Columns,
  Gavel,
  Printer,
  FileDown,
  RotateCcw,
  FolderTree,
  Info,
} from 'lucide-react';
import { GlowingTheme, ReaderPaperTheme } from '../types/library';
import { ActiveView } from './ShamelaToolbar';

interface ShamelaHeaderProps {
  booksCount: number;
  branchesCount: number;
  currentTheme: GlowingTheme;
  onThemeChange: (theme: GlowingTheme) => void;
  onOpenInstallModal: () => void;
  isInstallable: boolean;
  onInstallApp: () => void;
  // Menu bar actions
  activeView: ActiveView;
  hasActiveBook: boolean;
  hideTashkeel: boolean;
  paperTheme: ReaderPaperTheme;
  onViewChange: (view: ActiveView) => void;
  onToggleSidebar: () => void;
  onOpenAddBookModal: () => void;
  onOpenBranchManager: () => void;
  onOpenBookmarksDrawer: () => void;
  onOpenBookInfo: () => void;
  onExportCurrentBookTxt: () => void;
  onExportCurrentBookDoc: () => void;
  onToggleTashkeel: () => void;
  onPaperThemeChange: (theme: ReaderPaperTheme) => void;
  onPrintCurrentView: () => void;
  onResetDefaults: () => void;
}

type MenuKey = 'file' | 'view' | 'search' | 'tools' | null;

export const ShamelaHeader: React.FC<ShamelaHeaderProps> = ({
  booksCount,
  branchesCount,
  currentTheme,
  onThemeChange,
  onOpenInstallModal,
  isInstallable,
  onInstallApp,
  hasActiveBook,
  hideTashkeel,
  paperTheme,
  onViewChange,
  onToggleSidebar,
  onOpenAddBookModal,
  onOpenBranchManager,
  onOpenBookmarksDrawer,
  onOpenBookInfo,
  onExportCurrentBookTxt,
  onExportCurrentBookDoc,
  onToggleTashkeel,
  onPaperThemeChange,
  onPrintCurrentView,
  onResetDefaults,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const runAndClose = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  return (
    <header className="bg-[#121318] border-b border-[#2d2f3a] select-none">
      {/* Row 1: Authentic Brand + Actions */}
      <div className="px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Title (Clean unboxed typography) */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#26241e] to-[#121316] border border-[#d4af37]/60 flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5 text-[#ffd700]" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-[#ffd700] tracking-wide whitespace-nowrap">
              المكتبة القانونية الشاملة
            </h1>
            <p className="text-[11px] text-gray-400 flex items-center gap-2 whitespace-nowrap">
              <span>موسوعة القوانين والاجتهادات القضائية</span>
              <span aria-hidden="true" className="text-[#d4af37]">·</span>
              <span className="font-mono tabular-nums text-gray-300">
                {booksCount} كتاب / {branchesCount} فرع
              </span>
              <span aria-hidden="true" className="text-[#d4af37] hidden sm:inline">·</span>
              <span className="text-emerald-400 hidden sm:inline">يعمل أوفلاين</span>
            </p>
          </div>
        </div>

        {/* Glowing Border Theme Switcher + Standalone Exports */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Glowing Frame Theme Switcher */}
          <div className="flex items-center gap-1 bg-[#181921] p-1 rounded-md border border-[#2e303c]">
            <span className="text-[11px] text-gray-400 px-1.5 flex items-center gap-1 whitespace-nowrap">
              <Palette className="w-3 h-3 text-[#d4af37]" />
              الإطار:
            </span>
            <button
              type="button"
              onClick={() => onThemeChange('gold')}
              title="الإطار الذهبي المتوهج"
              className={`px-2 py-0.5 text-xs rounded transition whitespace-nowrap ${
                currentTheme === 'gold'
                  ? 'bg-[#d4af37]/25 text-[#ffd700] border border-[#d4af37] font-bold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              ذهبي
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('crimson')}
              title="الإطار القرمزي المتوهج"
              className={`px-2 py-0.5 text-xs rounded transition whitespace-nowrap ${
                currentTheme === 'crimson'
                  ? 'bg-[#ef4444]/25 text-[#f87171] border border-[#ef4444] font-bold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              أحمر
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('white')}
              title="الإطار الأبيض الفضي المتوهج"
              className={`px-2 py-0.5 text-xs rounded transition whitespace-nowrap ${
                currentTheme === 'white'
                  ? 'bg-white/20 text-white border border-white/80 font-bold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              أبيض
            </button>
          </div>

          <a
            href="./downloads/Shamela_Legal.exe"
            download="Shamela_Legal.exe"
            title="تحميل مشغل ويندوز التنفيذي المباشر المستقل (EXE)"
            className="hidden lg:inline-flex items-center gap-1.5 text-xs bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-2.5 py-1.5 rounded-md transition whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>مشغل EXE</span>
          </a>

          <a
            href="./downloads/المكتبة_القانونية_الشاملة_المباشرة.html"
            download="المكتبة_القانونية_الشاملة_المباشرة.html"
            title="تحميل نسخة HTML المباشرة أوفلاين"
            className="hidden xl:inline-flex items-center gap-1.5 text-xs bg-blue-700 hover:bg-blue-600 text-white font-bold px-2.5 py-1.5 rounded-md transition whitespace-nowrap shrink-0"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>نسخة HTML</span>
          </a>

          <a
            href="./downloads/shamela-legal-portable.zip"
            download="shamela-legal-portable.zip"
            title="تحميل الحزمة الكاملة (ZIP)"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs bg-[#d4af37] hover:bg-[#e5c14d] text-black font-bold px-2.5 py-1.5 rounded-md transition whitespace-nowrap shrink-0"
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>الحزمة المحمولة</span>
          </a>

          <button
            type="button"
            onClick={onOpenInstallModal}
            className="inline-flex items-center gap-1.5 text-xs bg-[#22242f] hover:bg-[#2d303f] text-[#ffd700] border border-[#d4af37]/40 px-2.5 py-1.5 rounded-md transition font-medium whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>النقل والتثبيت</span>
          </button>

          {isInstallable && (
            <button
              type="button"
              onClick={onInstallApp}
              className="inline-flex items-center gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-2.5 py-1.5 rounded-md transition whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تثبيت الآن</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Classic Shamela Menu Bar (ملف · عرض · بحث · الأدوات والخدمات) */}
      <div
        ref={menuContainerRef}
        className="px-3 sm:px-5 py-1 bg-[#16171f] border-t border-[#242632] flex items-center gap-1 text-xs relative z-30 overflow-visible"
      >
        {/* Menu 1: ملف */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
            className={`px-2.5 py-1 rounded flex items-center gap-1 transition whitespace-nowrap ${
              openMenu === 'file'
                ? 'bg-[#282a38] text-[#ffd700]'
                : 'text-gray-300 hover:bg-[#20222d] hover:text-white'
            }`}
          >
            <span>ملف</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {openMenu === 'file' && (
            <div className="absolute right-0 top-full mt-1 w-60 bg-[#15161f] border border-[#d4af37]/50 rounded-md shadow-2xl py-1 z-50 text-xs">
              <button
                type="button"
                onClick={() => runAndClose(onToggleSidebar)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <FolderTree className="w-3.5 h-3.5 text-[#ffd700]" />
                <span>اختيار كتاب من شجرة الفهرس</span>
              </button>
              <button
                type="button"
                onClick={() => runAndClose(onOpenAddBookModal)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>استيراد كتاب أو مجلد كتب (PDF / TXT)</span>
              </button>
              {hasActiveBook && (
                <>
                  <div className="my-1 border-t border-[#262836]" />
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenBookInfo)}
                    className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
                  >
                    <Info className="w-3.5 h-3.5 text-blue-400" />
                    <span>بطاقة وتعديل بيانات الكتاب الحالي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runAndClose(onExportCurrentBookTxt)}
                    className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#ffd700]" />
                    <span>تصدير الكتاب الحالي (ملف نصي TXT)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runAndClose(onExportCurrentBookDoc)}
                    className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
                  >
                    <FileDown className="w-3.5 h-3.5 text-indigo-400" />
                    <span>تصدير الكتاب الحالي (مستند Word)</span>
                  </button>
                </>
              )}
              <div className="my-1 border-t border-[#262836]" />
              <button
                type="button"
                onClick={() => runAndClose(onPrintCurrentView)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <Printer className="w-3.5 h-3.5 text-gray-400" />
                <span>طباعة الصفحة / التقرير الحالي</span>
              </button>
              <button
                type="button"
                onClick={() => runAndClose(onOpenInstallModal)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5 text-indigo-400" />
                <span>النسخ الاحتياطي وقاعدة البيانات</span>
              </button>
            </div>
          )}
        </div>

        {/* Menu 2: عرض */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
            className={`px-2.5 py-1 rounded flex items-center gap-1 transition whitespace-nowrap ${
              openMenu === 'view'
                ? 'bg-[#282a38] text-[#ffd700]'
                : 'text-gray-300 hover:bg-[#20222d] hover:text-white'
            }`}
          >
            <span>عرض وشاشات</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {openMenu === 'view' && (
            <div className="absolute right-0 top-full mt-1 w-60 bg-[#15161f] border border-[#d4af37]/50 rounded-md shadow-2xl py-1 z-50 text-xs">
              <button
                type="button"
                onClick={() => runAndClose(onToggleSidebar)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <FolderTree className="w-3.5 h-3.5 text-[#ffd700]" />
                <span>إظهار / إخفاء شجرة الأقسام والكتب</span>
              </button>
              {hasActiveBook && (
                <>
                  <button
                    type="button"
                    onClick={() => runAndClose(() => onViewChange('reader'))}
                    className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#ffd700]" />
                    <span>تصفح الكتاب المفتوح</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runAndClose(() => onViewChange('dual_reader'))}
                    className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
                  >
                    <Columns className="w-3.5 h-3.5 text-[#ffd700]" />
                    <span>شاشتان متطابقتان (المقارنة)</span>
                  </button>
                </>
              )}
              <div className="my-1 border-t border-[#262836]" />
              <button
                type="button"
                onClick={() => runAndClose(onToggleTashkeel)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center justify-between"
              >
                <span>إخفاء التشكيل في النصوص</span>
                <span className="text-[#ffd700] font-bold">{hideTashkeel ? 'نعم' : 'لا'}</span>
              </button>
              <div className="px-3 py-1.5 text-[11px] text-gray-400 border-t border-[#262836] mt-1">
                خلفية ورقة القراءة:
              </div>
              <button
                type="button"
                onClick={() => runAndClose(() => onPaperThemeChange('dark_gold'))}
                className="w-full text-right px-4 py-1.5 hover:bg-[#232534] text-gray-200 flex items-center justify-between"
              >
                <span>ليلي ذهبي (الافتراضي)</span>
                {paperTheme === 'dark_gold' && <span className="text-[#ffd700]">✓</span>}
              </button>
              <button
                type="button"
                onClick={() => runAndClose(() => onPaperThemeChange('shamela_cream'))}
                className="w-full text-right px-4 py-1.5 hover:bg-[#232534] text-gray-200 flex items-center justify-between"
              >
                <span>ورق الشاملة الكلاسيكي (كريمي)</span>
                {paperTheme === 'shamela_cream' && <span className="text-[#ffd700]">✓</span>}
              </button>
              <button
                type="button"
                onClick={() => runAndClose(() => onPaperThemeChange('paper_white'))}
                className="w-full text-right px-4 py-1.5 hover:bg-[#232534] text-gray-200 flex items-center justify-between"
              >
                <span>ورق أبيض ناصع للطباعة</span>
                {paperTheme === 'paper_white' && <span className="text-[#ffd700]">✓</span>}
              </button>
            </div>
          )}
        </div>

        {/* Menu 3: بحث */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'search' ? null : 'search')}
            className={`px-2.5 py-1 rounded flex items-center gap-1 transition whitespace-nowrap ${
              openMenu === 'search'
                ? 'bg-[#282a38] text-[#ffd700]'
                : 'text-gray-300 hover:bg-[#20222d] hover:text-white'
            }`}
          >
            <span>بحث ومفضلة</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {openMenu === 'search' && (
            <div className="absolute right-0 top-full mt-1 w-56 bg-[#15161f] border border-[#d4af37]/50 rounded-md shadow-2xl py-1 z-50 text-xs">
              <button
                type="button"
                onClick={() => runAndClose(() => onViewChange('search'))}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <Search className="w-3.5 h-3.5 text-[#ffd700]" />
                <span>شاشة البحث الشامل المتقدم</span>
              </button>
              <button
                type="button"
                onClick={() => runAndClose(onOpenBookmarksDrawer)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <Bookmark className="w-3.5 h-3.5 text-amber-400" />
                <span>المفضلة والملاحظات وسجل البحث</span>
              </button>
            </div>
          )}
        </div>

        {/* Menu 4: غرفة التحكم والأدوات */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'tools' ? null : 'tools')}
            className={`px-2.5 py-1 rounded flex items-center gap-1 transition whitespace-nowrap ${
              openMenu === 'tools'
                ? 'bg-[#282a38] text-[#ffd700]'
                : 'text-gray-300 hover:bg-[#20222d] hover:text-white'
            }`}
          >
            <span>غرفة التحكم</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {openMenu === 'tools' && (
            <div className="absolute right-0 top-full mt-1 w-60 bg-[#15161f] border border-[#d4af37]/50 rounded-md shadow-2xl py-1 z-50 text-xs">
              <button
                type="button"
                onClick={() => runAndClose(onOpenBranchManager)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <Tag className="w-3.5 h-3.5 text-[#ffd700]" />
                <span>إدارة وتسمية الأقسام التخصصية</span>
              </button>
              <button
                type="button"
                onClick={() => runAndClose(() => onViewChange('agenda'))}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-gray-200 flex items-center gap-2"
              >
                <Gavel className="w-3.5 h-3.5 text-[#ffd700]" />
                <span>فتح الأجندة القضائية المحمولة</span>
              </button>
              <div className="my-1 border-t border-[#262836]" />
              <button
                type="button"
                onClick={() => runAndClose(onResetDefaults)}
                className="w-full text-right px-3 py-2 hover:bg-[#232534] text-red-300 flex items-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة المكتبة الافتراضية</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
