import React from 'react';
import { BookOpen, Search, Gavel, Columns, X, XCircle } from 'lucide-react';
import { LegalBook, OpenBookTab } from '../types/library';
import { ActiveView } from './ShamelaToolbar';

interface ShamelaTabsBarProps {
  activeView: ActiveView;
  activeBookId: string;
  openBookTabs: OpenBookTab[];
  books: LegalBook[];
  onSelectView: (view: ActiveView) => void;
  onSelectBookTab: (bookId: string) => void;
  onCloseBookTab: (bookId: string) => void;
  onCloseAllBookTabs: () => void;
  agendaAlertCount?: number;
}

export const ShamelaTabsBar: React.FC<ShamelaTabsBarProps> = ({
  activeView,
  activeBookId,
  openBookTabs,
  books,
  onSelectView,
  onSelectBookTab,
  onCloseBookTab,
  onCloseAllBookTabs,
  agendaAlertCount = 0,
}) => {
  const bookMap = new Map(books.map((b) => [b.id, b]));

  return (
    <div className="bg-[#0e0f15] border-b border-[#252734] px-2 pt-1.5 flex items-end justify-between gap-2 select-none no-print">
      <div className="flex items-end gap-1 min-w-0 flex-1 overflow-x-auto scrollbar-none">
        {/* Pinned Tab 1: البحث الشامل */}
        <button
          type="button"
          onClick={() => onSelectView('search')}
          className={`px-3 py-1.5 rounded-t-md text-xs font-semibold flex items-center gap-1.5 border border-b-0 transition whitespace-nowrap shrink-0 ${
            activeView === 'search'
              ? 'bg-[#171822] text-[#ffd700] border-[#d4af37]/60 shadow-[0_-2px_8px_rgba(212,175,55,0.15)]'
              : 'bg-[#111218] text-gray-400 hover:text-gray-200 border-[#222430]'
          }`}
          title="شاشة البحث الشامل في المكتبة"
        >
          <Search className="w-3.5 h-3.5 text-[#d4af37]" />
          <span>شاشة البحث الشامل</span>
        </button>

        {/* Pinned Tab 2: الأجندة القضائية */}
        <button
          type="button"
          onClick={() => onSelectView('agenda')}
          className={`px-3 py-1.5 rounded-t-md text-xs font-semibold flex items-center gap-1.5 border border-b-0 transition whitespace-nowrap shrink-0 ${
            activeView === 'agenda'
              ? 'bg-[#171822] text-[#ffd700] border-[#d4af37]/60 shadow-[0_-2px_8px_rgba(212,175,55,0.15)]'
              : 'bg-[#111218] text-gray-400 hover:text-gray-200 border-[#222430]'
          }`}
          title="الأجندة القضائية وإدارة الجلسات والمواعيد"
        >
          <Gavel className="w-3.5 h-3.5 text-[#d4af37]" />
          <span>الأجندة القضائية</span>
          {agendaAlertCount > 0 && (
            <span className="text-[10px] font-mono tabular-nums text-[#ffd700] opacity-90">
              ({agendaAlertCount})
            </span>
          )}
        </button>

        {/* Dual Reader Tab when active */}
        {activeView === 'dual_reader' && (
          <button
            type="button"
            onClick={() => onSelectView('dual_reader')}
            className="px-3 py-1.5 rounded-t-md text-xs font-semibold flex items-center gap-1.5 border border-b-0 bg-[#171822] text-[#ffd700] border-[#d4af37]/60 shadow-[0_-2px_8px_rgba(212,175,55,0.15)] whitespace-nowrap shrink-0"
          >
            <Columns className="w-3.5 h-3.5 text-[#ffd700]" />
            <span>شاشتان متطابقتان</span>
          </button>
        )}

        {/* Dynamic Open Book Tabs */}
        {openBookTabs.map((tab) => {
          const book = bookMap.get(tab.bookId);
          if (!book) return null;
          const isActive = activeView === 'reader' && activeBookId === tab.bookId;

          return (
            <div
              key={tab.bookId}
              className={`group rounded-t-md border border-b-0 flex items-center transition max-w-[230px] shrink-0 ${
                isActive
                  ? 'bg-[#1a1b24] text-[#ffd700] border-[#d4af37]/70 shadow-[0_-2px_10px_rgba(212,175,55,0.2)]'
                  : 'bg-[#111218] text-gray-400 hover:text-gray-200 border-[#222430]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectBookTab(tab.bookId)}
                className="px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 min-w-0 flex-1 text-right"
                title={`${book.title} — صفحة ${tab.pageNumber}`}
              >
                <BookOpen
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[#ffd700]' : 'text-gray-500'
                  }`}
                />
                <span className="truncate max-w-[140px]">{book.title}</span>
                <span className="text-[10px] font-mono tabular-nums text-gray-400 shrink-0">
                  ص {tab.pageNumber}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseBookTab(tab.bookId);
                }}
                aria-label={`إغلاق تبويب ${book.title}`}
                title="إغلاق هذا الكتاب"
                className="pl-2 pr-1 py-1.5 text-gray-500 hover:text-red-400 transition shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Close all open book tabs */}
      {openBookTabs.length > 1 && (
        <button
          type="button"
          onClick={onCloseAllBookTabs}
          className="px-2 py-1 mb-1 text-[11px] text-gray-400 hover:text-red-300 flex items-center gap-1 rounded hover:bg-[#1a1b24] border-r border-[#252734] transition whitespace-nowrap shrink-0"
          title="إغلاق جميع الكتب المفتوحة"
        >
          <XCircle className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">إغلاق الكل</span>
        </button>
      )}
    </div>
  );
};
