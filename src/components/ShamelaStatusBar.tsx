import React from 'react';
import { LegalBook, LegalBranch } from '../types/library';
import { ActiveView } from './ShamelaToolbar';

interface ShamelaStatusBarProps {
  activeView: ActiveView;
  activeBook?: LegalBook;
  activeBranch?: LegalBranch;
  activePageNumber: number;
  booksCount: number;
  branchesCount: number;
  totalIndexedPages: number;
  openTabsCount: number;
}

export const ShamelaStatusBar: React.FC<ShamelaStatusBarProps> = ({
  activeView,
  activeBook,
  activeBranch,
  activePageNumber,
  booksCount,
  branchesCount,
  totalIndexedPages,
  openTabsCount,
}) => {
  const currentPageObj = activeBook?.pages?.find(
    (p) => p.pageNumber === activePageNumber
  );
  const totalBookPages = activeBook
    ? Math.max(1, activeBook.totalPages || activeBook.pages.length || 1)
    : 0;
  const progressPct =
    activeBook && totalBookPages > 0
      ? Math.min(100, Math.round((activePageNumber / totalBookPages) * 100))
      : 0;

  return (
    <footer className="bg-[#121319] border-t border-[#262834] px-3 py-1 text-[11px] text-gray-400 flex items-center justify-between gap-3 select-none no-print overflow-x-auto scrollbar-none">
      {/* Right side: Path / Active Location */}
      <div className="flex items-center gap-2 min-w-0 truncate">
        {activeView === 'reader' && activeBook ? (
          <>
            <span className="text-[#d4af37] font-medium whitespace-nowrap">
              {activeBranch?.name || 'المكتبة'}
            </span>
            <span aria-hidden="true" className="text-gray-600">
              /
            </span>
            <span className="text-gray-200 font-semibold truncate max-w-[260px]">
              {activeBook.title}
            </span>
            {currentPageObj?.chapterTitle && (
              <>
                <span aria-hidden="true" className="text-gray-600 hidden sm:inline">
                  /
                </span>
                <span className="text-gray-400 truncate max-w-[220px] hidden sm:inline">
                  {currentPageObj.chapterTitle}
                </span>
              </>
            )}
          </>
        ) : activeView === 'dual_reader' ? (
          <span className="text-[#d4af37] font-medium">
            وضع المقارنة القانونية (شاشتان متطابقتان)
          </span>
        ) : activeView === 'agenda' ? (
          <span className="text-[#d4af37] font-medium">
            الأجندة القضائية وإدارة الجلسات والمواعيد الحتمية
          </span>
        ) : (
          <span className="text-[#d4af37] font-medium">
            المكتبة القانونية الشاملة · شاشة البحث والاستكشاف
          </span>
        )}
      </div>

      {/* Left side: Real dynamic counters */}
      <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-[11px]">
        {activeView === 'reader' && activeBook && (
          <>
            <span className="text-[#ffd700] font-semibold whitespace-nowrap">
              ص {activePageNumber} من {totalBookPages} ({progressPct}%)
            </span>
            <span aria-hidden="true" className="text-gray-600">
              ·
            </span>
          </>
        )}
        <span className="whitespace-nowrap">
          الكتب: <strong className="text-gray-200">{booksCount}</strong>
        </span>
        <span aria-hidden="true" className="text-gray-600">
          ·
        </span>
        <span className="whitespace-nowrap hidden sm:inline">
          الأقسام: <strong className="text-gray-200">{branchesCount}</strong>
        </span>
        <span aria-hidden="true" className="text-gray-600 hidden sm:inline">
          ·
        </span>
        <span className="whitespace-nowrap hidden md:inline">
          الصفحات المفهرسة: <strong className="text-gray-200">{totalIndexedPages}</strong>
        </span>
        {openTabsCount > 0 && (
          <>
            <span aria-hidden="true" className="text-gray-600 hidden md:inline">
              ·
            </span>
            <span className="whitespace-nowrap hidden md:inline">
              كتب مفتوحة: <strong className="text-[#ffd700]">{openTabsCount}</strong>
            </span>
          </>
        )}
      </div>
    </footer>
  );
};
