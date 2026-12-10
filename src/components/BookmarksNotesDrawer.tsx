import React, { useState } from 'react';
import { LegalBookmark, LegalNote, SearchHistoryItem } from '../types/library';
import {
  Bookmark,
  FileText,
  History,
  X,
  Trash2,
  ArrowRight,
  Search,
  BookOpen,
  Calendar
} from 'lucide-react';

interface BookmarksNotesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  bookmarks: LegalBookmark[];
  onDeleteBookmark: (id: string) => void;
  notes: LegalNote[];
  onDeleteNote: (id: string) => void;
  searchHistory: SearchHistoryItem[];
  onClearSearchHistory: () => void;
  onJumpToPage: (bookId: string, pageNumber: number) => void;
  onRepeatSearch: (query: string) => void;
}

export const BookmarksNotesDrawer: React.FC<BookmarksNotesDrawerProps> = ({
  isOpen,
  onClose,
  bookmarks,
  onDeleteBookmark,
  notes,
  onDeleteNote,
  searchHistory,
  onClearSearchHistory,
  onJumpToPage,
  onRepeatSearch,
}) => {
  const [activeTab, setActiveTab] = useState<'bookmarks' | 'notes' | 'history'>('bookmarks');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-md h-full bg-[#111218] border-r border-[#d4af37]/40 shadow-2xl flex flex-col text-gray-200">
        {/* Header */}
        <div className="bg-[#171822] border-b border-[#2b2d3d] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#ffd700]" />
            <h3 className="font-bold text-sm text-[#f5ecd0]">أدوات الباحث القانوني</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs: المفضلة / الملاحظات / السجل */}
        <div className="flex border-b border-[#252735] bg-[#0c0d12] p-1 text-xs">
          <button
            onClick={() => setActiveTab('bookmarks')}
            className={`flex-1 py-1.5 rounded transition font-medium flex items-center justify-center gap-1.5 ${
              activeTab === 'bookmarks'
                ? 'bg-[#242635] text-[#ffd700] border border-[#d4af37]/40'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-400" />
            <span>المفضلة ({bookmarks.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('notes')}
            className={`flex-1 py-1.5 rounded transition font-medium flex items-center justify-center gap-1.5 ${
              activeTab === 'notes'
                ? 'bg-[#242635] text-[#ffd700] border border-[#d4af37]/40'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            <span>الملاحظات ({notes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-1.5 rounded transition font-medium flex items-center justify-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-[#242635] text-[#ffd700] border border-[#d4af37]/40'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <History className="w-3.5 h-3.5 text-emerald-400" />
            <span>سجل البحث ({searchHistory.length})</span>
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* Tab 1: Bookmarks */}
          {activeTab === 'bookmarks' && (
            <div className="space-y-2">
              {bookmarks.length === 0 ? (
                <div className="text-center py-10 text-gray-500 text-xs space-y-2">
                  <Bookmark className="w-8 h-8 text-gray-600 mx-auto" />
                  <p>لا توجد صفحات محفوظة في المفضلة بعد.</p>
                  <p className="text-[11px] text-gray-600">
                    أثناء قراءة أي كتاب، انقر على زر "مفضلة" لحفظ الصفحة هنا.
                  </p>
                </div>
              ) : (
                bookmarks.map(b => (
                  <div
                    key={b.id}
                    className="p-3 rounded-lg border border-[#262838] bg-[#14151f] hover:border-[#d4af37]/40 transition space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="font-bold text-[#ffd700] block">{b.bookTitle}</span>
                        <span className="text-[11px] text-gray-400 font-mono">
                          صفحة رقم: {b.pageNumber}
                        </span>
                      </div>
                      <button
                        onClick={() => onDeleteBookmark(b.id)}
                        className="text-gray-500 hover:text-red-400 p-1"
                        title="حذف من المفضلة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {b.snippet && (
                      <p className="text-gray-300 font-amiri line-clamp-2 pr-2 border-r border-[#d4af37]/40">
                        {b.snippet}
                      </p>
                    )}

                    <div className="pt-1 flex justify-end">
                      <button
                        onClick={() => {
                          onJumpToPage(b.bookId, b.pageNumber);
                          onClose();
                        }}
                        className="text-xs text-[#ffd700] hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>فتح هذه الصفحة</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 2: Legal Notes */}
          {activeTab === 'notes' && (
            <div className="space-y-2">
              {notes.length === 0 ? (
                <div className="text-center py-10 text-gray-500 text-xs space-y-2">
                  <FileText className="w-8 h-8 text-gray-600 mx-auto" />
                  <p>لا توجد ملاحظات قانونية مدونة بعد.</p>
                  <p className="text-[11px] text-gray-600">
                    يمكنك تدوين تعليق قانوني أو سابقة قضائية على أي صفحة كتاب.
                  </p>
                </div>
              ) : (
                notes.map(n => (
                  <div
                    key={n.id}
                    className="p-3 rounded-lg border border-[#262838] bg-[#14151f] hover:border-indigo-500/40 transition space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-[#ffd700] block">{n.bookTitle}</span>
                        <span className="text-[11px] text-gray-400 font-mono">
                          صفحة رقم: {n.pageNumber}
                        </span>
                      </div>
                      <button
                        onClick={() => onDeleteNote(n.id)}
                        className="text-gray-500 hover:text-red-400 p-1"
                        title="حذف الملاحظة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-2 rounded bg-[#0b0c10] border border-[#222432] text-gray-200 font-sans whitespace-pre-wrap">
                      {n.content}
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        onClick={() => {
                          onJumpToPage(n.bookId, n.pageNumber);
                          onClose();
                        }}
                        className="text-xs text-indigo-400 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <span>الانتقال لموضع الملاحظة</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: Search History */}
          {activeTab === 'history' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1">
                <span className="text-[11px] text-gray-400">سجل استعلامات البحث السابقة:</span>
                {searchHistory.length > 0 && (
                  <button
                    onClick={onClearSearchHistory}
                    className="text-[11px] text-red-400 hover:underline"
                  >
                    مسح السجل
                  </button>
                )}
              </div>

              {searchHistory.length === 0 ? (
                <div className="text-center py-10 text-gray-500 text-xs space-y-2">
                  <History className="w-8 h-8 text-gray-600 mx-auto" />
                  <p>لا توجد عمليات بحث مسجلة بعد.</p>
                </div>
              ) : (
                searchHistory.map(h => (
                  <div
                    key={h.id}
                    onClick={() => {
                      onRepeatSearch(h.query);
                      onClose();
                    }}
                    className="p-2.5 rounded bg-[#14151f] hover:bg-[#1f212f] border border-[#242634] hover:border-[#d4af37]/40 cursor-pointer transition flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-[#d4af37]" />
                      <span className="font-semibold text-gray-200">«{h.query}»</span>
                    </div>
                    <span className="text-[10px] bg-[#222432] text-emerald-400 font-mono px-1.5 py-0.5 rounded">
                      {h.resultsCount} نتيجة
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
