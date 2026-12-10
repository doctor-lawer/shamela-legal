import React from 'react';
import {
  FolderTree,
  Search,
  BookOpen,
  Columns,
  PlusCircle,
  Tag,
  Bookmark,
  Database,
  Info,
  RotateCcw,
  Gavel,
  Sparkles,
} from 'lucide-react';

export type ActiveView = 'search' | 'reader' | 'dual_reader' | 'agenda';

interface ShamelaToolbarProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  showSidebar: boolean;
  onToggleSidebar: () => void;
  onOpenAddBookModal: () => void;
  onOpenBranchManager: () => void;
  onOpenBookmarksDrawer: () => void;
  onOpenDatabaseModal: () => void;
  onOpenBookInfo: () => void;
  onResetDefaults: () => void;
  hasActiveBook: boolean;
  activeBookTitle?: string;
  agendaAlertCount?: number;
  hideTashkeel?: boolean;
  onToggleTashkeel?: () => void;
}

export const ShamelaToolbar: React.FC<ShamelaToolbarProps> = ({
  activeView,
  onViewChange,
  showSidebar,
  onToggleSidebar,
  onOpenAddBookModal,
  onOpenBranchManager,
  onOpenBookmarksDrawer,
  onOpenDatabaseModal,
  onOpenBookInfo,
  onResetDefaults,
  hasActiveBook,
  activeBookTitle,
  agendaAlertCount = 0,
  hideTashkeel = false,
  onToggleTashkeel,
}) => {
  return (
    <div className="bg-[#16171e] border-b border-[#2a2c37] px-2 py-1 flex items-center justify-between gap-2 select-none overflow-x-auto scrollbar-none no-print">
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Toggle Sidebar Index */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className={`shamela-toolbar-btn whitespace-nowrap ${showSidebar ? 'active' : ''}`}
          title="إظهار / إخفاء شجرة الأقسام والكتب"
        >
          <FolderTree className="w-3.5 h-3.5" />
          <span>شجرة الكتب</span>
        </button>

        <span className="w-[1px] h-5 bg-[#313340] mx-0.5" />

        {/* Search Panel */}
        <button
          type="button"
          onClick={() => onViewChange('search')}
          className={`shamela-toolbar-btn whitespace-nowrap ${activeView === 'search' ? 'active' : ''}`}
          title="شاشة البحث الذكي الشامل في نصوص المكتبة"
        >
          <Search className="w-3.5 h-3.5" />
          <span>البحث الشامل</span>
        </button>

        {/* Reader View */}
        <button
          type="button"
          onClick={() => onViewChange('reader')}
          disabled={!hasActiveBook}
          className={`shamela-toolbar-btn whitespace-nowrap ${activeView === 'reader' ? 'active' : ''} ${
            !hasActiveBook ? 'opacity-50 cursor-not-allowed' : ''
          }`}
          title={hasActiveBook ? `تصفح وقراءة الكتاب: ${activeBookTitle}` : 'اختر كتاباً أولاً من الفهرس أو البحث'}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>تصفح الكتاب</span>
        </button>

        {/* Dual Screen Reader (Iconic Shamela feature) */}
        <button
          type="button"
          onClick={() => onViewChange('dual_reader')}
          disabled={!hasActiveBook}
          className={`shamela-toolbar-btn whitespace-nowrap ${activeView === 'dual_reader' ? 'active' : ''} ${
            !hasActiveBook ? 'opacity-50 cursor-not-allowed' : ''
          }`}
          title="شاشتان متطابقتان للمقارنة بين كتابين أو صفحتين معاً"
        >
          <Columns className="w-3.5 h-3.5" />
          <span>شاشتان متطابقتان</span>
        </button>

        {/* Judicial Agenda View */}
        <button
          type="button"
          onClick={() => onViewChange('agenda')}
          className={`shamela-toolbar-btn whitespace-nowrap ${activeView === 'agenda' ? 'active' : ''}`}
          title="الأجندة القضائية: رول الجلسات، ترحيل القرارات، المواعيد الحتمية، الموكلين والأتعاب"
        >
          <Gavel className="w-3.5 h-3.5 text-[#ffd700]" />
          <span>الأجندة القضائية</span>
          {agendaAlertCount > 0 && (
            <span className="text-[10px] font-bold font-mono tabular-nums bg-[#2e260e] text-[#ffd700] border border-[#d4af37]/50 px-1.5 rounded">
              {agendaAlertCount}
            </span>
          )}
        </button>

        <span className="w-[1px] h-5 bg-[#313340] mx-0.5" />

        {/* Add Book / Folder / PDF */}
        <button
          type="button"
          onClick={onOpenAddBookModal}
          className="shamela-toolbar-btn hover:border-[#ffd700] whitespace-nowrap"
          title="إضافة كتاب أو مجلد كتب كامل (PDF / TXT) مع الفهرسة التلقائية"
        >
          <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-emerald-300">استيراد كتب</span>
        </button>

        {/* Control Room / Manage Branches */}
        <button
          type="button"
          onClick={onOpenBranchManager}
          className="shamela-toolbar-btn whitespace-nowrap"
          title="غرفة التحكم: إنشاء وتعديل الأقسام التخصصية وتسميتها"
        >
          <Tag className="w-3.5 h-3.5" />
          <span>غرفة التحكم</span>
        </button>

        {/* Bookmarks, Notes & History */}
        <button
          type="button"
          onClick={onOpenBookmarksDrawer}
          className="shamela-toolbar-btn whitespace-nowrap"
          title="المفضلة، العلامات المرجعية، والملاحظات القانونية"
        >
          <Bookmark className="w-3.5 h-3.5 text-amber-400" />
          <span>المفضلة والملاحظات</span>
        </button>

        {/* Iconic Shamela Tashkeel toggle */}
        {onToggleTashkeel && (
          <button
            type="button"
            onClick={onToggleTashkeel}
            className={`shamela-toolbar-btn whitespace-nowrap ${hideTashkeel ? 'active' : ''}`}
            title={hideTashkeel ? 'إظهار التشكيل في النصوص' : 'إخفاء التشكيل (وضع الشاملة)'}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{hideTashkeel ? 'بلا تشكيل' : 'التشكيل'}</span>
          </button>
        )}
      </div>

      {/* Right side utility buttons */}
      <div className="flex items-center gap-1.5 shrink-0">
        {hasActiveBook && (
          <button
            type="button"
            onClick={onOpenBookInfo}
            className="shamela-toolbar-btn whitespace-nowrap"
            title="بطاقة الكتاب: العرض والتعديل والتصدير"
          >
            <Info className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">بطاقة الكتاب</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDatabaseModal}
          className="shamela-toolbar-btn whitespace-nowrap"
          title="تصدير واستيراد قاعدة بيانات المكتبة والنقل"
        >
          <Database className="w-3.5 h-3.5 text-indigo-400" />
          <span>قاعدة البيانات</span>
        </button>

        <button
          type="button"
          onClick={onResetDefaults}
          className="shamela-toolbar-btn text-gray-400 hover:text-red-400"
          title="استعادة الكتب والفروع الافتراضية"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
