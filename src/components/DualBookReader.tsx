import React, { useState } from 'react';
import {
  LegalBook,
  LegalBranch,
  LegalBookmark,
  LegalNote,
  ReaderPaperTheme,
} from '../types/library';
import { BookReader } from './BookReader';
import { X, Columns } from 'lucide-react';

interface DualBookReaderProps {
  books: LegalBook[];
  branches: LegalBranch[];
  initialLeftBook: LegalBook;
  initialRightBook?: LegalBook;
  initialLeftPage?: number;
  initialRightPage?: number;
  bookmarks: LegalBookmark[];
  onToggleBookmark: (bookId: string, pageNumber: number, snippet: string) => void;
  notes: LegalNote[];
  onSaveNote: (bookId: string, pageNumber: number, noteContent: string) => void;
  onCloseDualView: () => void;
  onOpenBookInfo: () => void;
  hideTashkeel?: boolean;
  onToggleTashkeel?: () => void;
  paperTheme?: ReaderPaperTheme;
  onPaperThemeChange?: (theme: ReaderPaperTheme) => void;
}

export const DualBookReader: React.FC<DualBookReaderProps> = ({
  books,
  branches,
  initialLeftBook,
  initialRightBook,
  initialLeftPage = 1,
  initialRightPage = 1,
  bookmarks,
  onToggleBookmark,
  notes,
  onSaveNote,
  onCloseDualView,
  onOpenBookInfo,
  hideTashkeel,
  onToggleTashkeel,
  paperTheme,
  onPaperThemeChange,
}) => {
  const [leftBookId, setLeftBookId] = useState<string>(initialLeftBook.id);
  const [rightBookId, setRightBookId] = useState<string>(
    initialRightBook?.id ||
      books.find((b) => b.id !== initialLeftBook.id)?.id ||
      initialLeftBook.id
  );

  const leftBook = books.find((b) => b.id === leftBookId) || initialLeftBook;
  const rightBook = books.find((b) => b.id === rightBookId) || initialLeftBook;

  const leftBranch = branches.find((b) => b.id === leftBook.branchId);
  const rightBranch = branches.find((b) => b.id === rightBook.branchId);

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0a0b0f] overflow-hidden">
      {/* Dual Screen Control Header */}
      <div className="bg-[#14151e] border-b border-[#2b2d3d] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Columns className="w-4 h-4 text-[#ffd700]" />
          <span className="font-bold text-[#e6c875] whitespace-nowrap">
            شاشتان متطابقتان للمقارنة القانونية
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Right Pane Picker (Right in RTL) */}
          <div className="flex items-center gap-1.5">
            <span className="text-gray-400">الشاشة اليمنى:</span>
            <select
              value={leftBookId}
              onChange={(e) => setLeftBookId(e.target.value)}
              className="bg-[#0e0f14] border border-[#d4af37]/40 text-xs text-[#ffd700] px-2 py-1 rounded max-w-[180px] sm:max-w-xs truncate outline-none"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>

          {/* Left Pane Picker (Left in RTL) */}
          <div className="flex items-center gap-1.5">
            <span className="text-gray-400">الشاشة اليسرى:</span>
            <select
              value={rightBookId}
              onChange={(e) => setRightBookId(e.target.value)}
              className="bg-[#0e0f14] border border-[#d4af37]/40 text-xs text-[#ffd700] px-2 py-1 rounded max-w-[180px] sm:max-w-xs truncate outline-none"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onCloseDualView}
            className="px-2.5 py-1 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-500/40 rounded flex items-center gap-1 font-semibold transition whitespace-nowrap"
            title="إغلاق الشاشة المزدوجة والعودة للقراءة المنفردة"
          >
            <X className="w-3.5 h-3.5" />
            <span>إغلاق المقارنة</span>
          </button>
        </div>
      </div>

      {/* Split panes */}
      <div className="flex-1 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#282a39] overflow-hidden">
        <div className="flex-1 h-full overflow-hidden flex flex-col">
          <BookReader
            book={leftBook}
            branch={leftBranch}
            initialPage={initialLeftPage}
            bookmarks={bookmarks}
            onToggleBookmark={onToggleBookmark}
            notes={notes}
            onSaveNote={onSaveNote}
            onOpenBookInfo={onOpenBookInfo}
            hideTashkeel={hideTashkeel}
            onToggleTashkeel={onToggleTashkeel}
            paperTheme={paperTheme}
            onPaperThemeChange={onPaperThemeChange}
            compactMode={true}
          />
        </div>

        <div className="flex-1 h-full overflow-hidden flex flex-col">
          <BookReader
            book={rightBook}
            branch={rightBranch}
            initialPage={initialRightPage}
            bookmarks={bookmarks}
            onToggleBookmark={onToggleBookmark}
            notes={notes}
            onSaveNote={onSaveNote}
            onOpenBookInfo={onOpenBookInfo}
            hideTashkeel={hideTashkeel}
            onToggleTashkeel={onToggleTashkeel}
            paperTheme={paperTheme}
            onPaperThemeChange={onPaperThemeChange}
            compactMode={true}
          />
        </div>
      </div>
    </div>
  );
};
