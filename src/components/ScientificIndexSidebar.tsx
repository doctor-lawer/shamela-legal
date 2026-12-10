import React, { useState, useMemo, useEffect } from 'react';
import { LegalBranch, LegalBook } from '../types/library';
import {
  Folder,
  FolderOpen,
  Book,
  Search,
  Plus,
  ChevronDown,
  ChevronLeft,
  Users,
  Building,
  Layers,
  FileText,
  X,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import { normalizeArabic } from '../utils/arabicUtils';

interface ScientificIndexSidebarProps {
  branches: LegalBranch[];
  books: LegalBook[];
  activeBookId?: string;
  readingPositions?: Record<string, number>;
  onSelectBook: (book: LegalBook, pageNumber?: number) => void;
  onOpenBranchManager: () => void;
  onOpenAddBookModal: () => void;
  onClose?: () => void;
}

export const ScientificIndexSidebar: React.FC<ScientificIndexSidebarProps> = ({
  branches,
  books,
  activeBookId,
  readingPositions = {},
  onSelectBook,
  onOpenBranchManager,
  onOpenAddBookModal,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'branches' | 'authors' | 'publishers'>('branches');
  const [filterQuery, setFilterQuery] = useState('');
  const [expandedBranches, setExpandedBranches] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    branches.forEach((b) => (initial[b.id] = true));
    return initial;
  });

  useEffect(() => {
    setExpandedBranches((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const b of branches) {
        if (next[b.id] === undefined) {
          next[b.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [branches]);

  const toggleBranch = (branchId: string) => {
    setExpandedBranches((prev) => ({
      ...prev,
      [branchId]: !prev[branchId],
    }));
  };

  const expandAllBranches = () => {
    const next: Record<string, boolean> = {};
    branches.forEach((b) => (next[b.id] = true));
    setExpandedBranches(next);
  };

  const collapseAllBranches = () => {
    setExpandedBranches({});
  };

  const booksByBranch = useMemo(() => {
    const map: Record<string, LegalBook[]> = {};
    branches.forEach((b) => {
      map[b.id] = [];
    });
    books.forEach((b) => {
      if (!map[b.branchId]) map[b.branchId] = [];
      map[b.branchId].push(b);
    });
    return map;
  }, [branches, books]);

  const booksByAuthor = useMemo(() => {
    const map: Record<string, LegalBook[]> = {};
    books.forEach((b) => {
      const author = b.author || 'مؤلف غير معروف';
      if (!map[author]) map[author] = [];
      map[author].push(b);
    });
    return map;
  }, [books]);

  const booksByPublisher = useMemo(() => {
    const map: Record<string, LegalBook[]> = {};
    books.forEach((b) => {
      const pub = b.publisher || 'دار نشر غير محددة';
      if (!map[pub]) map[pub] = [];
      map[pub].push(b);
    });
    return map;
  }, [books]);

  const normalizedFilter = normalizeArabic(filterQuery);

  const isBookMatching = (book: LegalBook) => {
    if (!normalizedFilter) return true;
    return (
      normalizeArabic(book.title).includes(normalizedFilter) ||
      normalizeArabic(book.author).includes(normalizedFilter) ||
      (book.publisher && normalizeArabic(book.publisher).includes(normalizedFilter))
    );
  };

  const openBookWithSavedPosition = (book: LegalBook) => {
    const savedPage = readingPositions[book.id];
    const targetPage =
      savedPage && savedPage >= 1 && savedPage <= (book.totalPages || 1)
        ? savedPage
        : 1;
    onSelectBook(book, targetPage);
  };

  return (
    <aside className="w-full h-full flex flex-col bg-[#111217] border-l border-[#2a2c38] text-sm select-none">
      {/* Sidebar Header */}
      <div className="p-2.5 border-b border-[#2a2c38] bg-[#161720]">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 font-bold text-[#e6c875]">
            <Layers className="w-4 h-4 text-[#ffd700]" />
            <span>شجرة الأقسام والكتب</span>
          </div>
          <div className="flex items-center gap-1">
            {activeTab === 'branches' && (
              <>
                <button
                  type="button"
                  onClick={expandAllBranches}
                  className="p-1 text-gray-400 hover:text-[#ffd700] rounded hover:bg-[#22242f]"
                  title="توسيع كافة الفروع"
                  aria-label="توسيع كافة الفروع"
                >
                  <ChevronsUpDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={collapseAllBranches}
                  className="p-1 text-gray-400 hover:text-[#ffd700] rounded hover:bg-[#22242f]"
                  title="طي كافة الفروع"
                  aria-label="طي كافة الفروع"
                >
                  <ChevronsDownUp className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onOpenBranchManager}
              className="text-[11px] flex items-center gap-1 text-gray-300 hover:text-[#ffd700] bg-[#22242f] hover:bg-[#2b2d3b] px-2 py-0.5 rounded border border-[#373949] transition whitespace-nowrap"
              title="غرفة التحكم بالأقسام والتصنيفات"
            >
              <Plus className="w-3 h-3 text-[#ffd700]" />
              <span>فرع</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="md:hidden text-gray-400 hover:text-white p-1 rounded bg-[#22242f]"
                aria-label="إغلاق الفهرس"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="تصفية الشجرة (كتاب، مؤلف، دار)..."
            className="w-full bg-[#0b0c10] border border-[#2d2f3d] focus:border-[#d4af37] text-xs text-gray-200 pr-8 pl-6 py-1.5 rounded outline-none transition"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              aria-label="مسح التصفية"
              className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs"
            >
              ×
            </button>
          )}
        </div>

        {/* View Tabs: الأقسام / المؤلفون / المطابع */}
        <div className="flex items-center gap-1 mt-2 bg-[#0c0d12] p-0.5 rounded border border-[#252733]">
          <button
            type="button"
            onClick={() => setActiveTab('branches')}
            className={`flex-1 py-1 text-[11px] rounded transition font-medium flex items-center justify-center gap-1 whitespace-nowrap ${
              activeTab === 'branches'
                ? 'bg-[#252734] text-[#ffd700] border border-[#d4af37]/40'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Folder className="w-3 h-3 text-[#d4af37]" />
            <span>الأقسام ({branches.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('authors')}
            className={`flex-1 py-1 text-[11px] rounded transition font-medium flex items-center justify-center gap-1 whitespace-nowrap ${
              activeTab === 'authors'
                ? 'bg-[#252734] text-[#ffd700] border border-[#d4af37]/40'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Users className="w-3 h-3 text-[#d4af37]" />
            <span>المؤلفون ({Object.keys(booksByAuthor).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('publishers')}
            className={`flex-1 py-1 text-[11px] rounded transition font-medium flex items-center justify-center gap-1 whitespace-nowrap ${
              activeTab === 'publishers'
                ? 'bg-[#252734] text-[#ffd700] border border-[#d4af37]/40'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Building className="w-3 h-3 text-[#d4af37]" />
            <span>المطابع ({Object.keys(booksByPublisher).length})</span>
          </button>
        </div>
      </div>

      {/* Main Tree List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {activeTab === 'branches' && (
          <div className="space-y-1">
            {branches.map((branch) => {
              const branchBooks = (booksByBranch[branch.id] || []).filter(isBookMatching);
              const isExpanded = !!expandedBranches[branch.id];

              if (filterQuery && branchBooks.length === 0) {
                return null;
              }

              return (
                <div
                  key={branch.id}
                  className="rounded border border-[#232532] bg-[#14151c] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleBranch(branch.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-right hover:bg-[#1f202b] transition text-xs font-semibold text-gray-200"
                  >
                    <div className="flex items-center gap-2 truncate">
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
                      ) : (
                        <ChevronLeft className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                      )}
                      {isExpanded ? (
                        <FolderOpen className="w-3.5 h-3.5 text-[#ffd700] shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-amber-500/80 shrink-0" />
                      )}
                      <span className="truncate">{branch.name}</span>
                    </div>
                    <span className="text-[11px] text-gray-400 font-mono tabular-nums shrink-0 mr-1">
                      {branchBooks.length}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#1e202a] bg-[#0e0f14] py-1 px-1.5 space-y-0.5">
                      {branchBooks.length === 0 ? (
                        <div className="text-[11px] text-gray-500 py-1.5 px-3">
                          لا توجد كتب في هذا القسم بعد.
                        </div>
                      ) : (
                        branchBooks.map((book) => {
                          const isActive = book.id === activeBookId;
                          const lastPage = readingPositions[book.id];
                          return (
                            <button
                              type="button"
                              key={book.id}
                              onClick={() => openBookWithSavedPosition(book)}
                              className={`w-full text-right px-2.5 py-1.5 rounded text-xs flex items-center justify-between gap-2 transition ${
                                isActive
                                  ? 'bg-[#2f2712] text-[#ffd700] border border-[#d4af37]/60 font-bold'
                                  : 'text-gray-300 hover:bg-[#1a1b24] hover:text-white'
                              }`}
                              title={
                                lastPage && lastPage > 1
                                  ? `${book.title} (استئناف من ص ${lastPage})`
                                  : book.title
                              }
                            >
                              <div className="flex items-center gap-2 truncate">
                                <Book
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isActive ? 'text-[#ffd700]' : 'text-gray-500'
                                  }`}
                                />
                                <span className="truncate">{book.title}</span>
                              </div>
                              <span className="text-[10px] text-gray-400 font-mono tabular-nums shrink-0">
                                {lastPage && lastPage > 1
                                  ? `${lastPage}/${book.totalPages}`
                                  : `${book.totalPages} ص`}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'authors' && (
          <div className="space-y-1.5">
            {Object.entries(booksByAuthor).map(([author, authorBooks]) => {
              const matchingBooks = authorBooks.filter(isBookMatching);
              if (filterQuery && matchingBooks.length === 0) return null;

              return (
                <div
                  key={author}
                  className="rounded border border-[#232532] bg-[#14151c] p-2 space-y-1"
                >
                  <div className="flex items-center justify-between font-semibold text-xs text-[#e6c875]">
                    <div className="flex items-center gap-1.5 truncate">
                      <Users className="w-3.5 h-3.5 text-[#ffd700] shrink-0" />
                      <span className="truncate">{author}</span>
                    </div>
                    <span className="text-[11px] text-gray-400 font-mono tabular-nums">
                      {matchingBooks.length}
                    </span>
                  </div>
                  <div className="space-y-0.5 pr-2 pt-1 border-r border-[#2d2f3d]">
                    {matchingBooks.map((book) => (
                      <button
                        type="button"
                        key={book.id}
                        onClick={() => openBookWithSavedPosition(book)}
                        className={`w-full text-right px-2 py-1 rounded text-xs truncate transition flex items-center gap-1.5 ${
                          book.id === activeBookId
                            ? 'bg-[#2f2712] text-[#ffd700] font-bold'
                            : 'text-gray-300 hover:text-white hover:bg-[#1a1b24]'
                        }`}
                      >
                        <Book className="w-3 h-3 text-gray-500 shrink-0" />
                        <span className="truncate">{book.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'publishers' && (
          <div className="space-y-1.5">
            {Object.entries(booksByPublisher).map(([publisher, pubBooks]) => {
              const matchingBooks = pubBooks.filter(isBookMatching);
              if (filterQuery && matchingBooks.length === 0) return null;

              return (
                <div
                  key={publisher}
                  className="rounded border border-[#232532] bg-[#14151c] p-2 space-y-1"
                >
                  <div className="flex items-center justify-between font-semibold text-xs text-[#e6c875]">
                    <div className="flex items-center gap-1.5 truncate">
                      <Building className="w-3.5 h-3.5 text-[#ffd700] shrink-0" />
                      <span className="truncate">{publisher}</span>
                    </div>
                    <span className="text-[11px] text-gray-400 font-mono tabular-nums">
                      {matchingBooks.length}
                    </span>
                  </div>
                  <div className="space-y-0.5 pr-2 pt-1 border-r border-[#2d2f3d]">
                    {matchingBooks.map((book) => (
                      <button
                        type="button"
                        key={book.id}
                        onClick={() => openBookWithSavedPosition(book)}
                        className={`w-full text-right px-2 py-1 rounded text-xs truncate transition flex items-center gap-1.5 ${
                          book.id === activeBookId
                            ? 'bg-[#2f2712] text-[#ffd700] font-bold'
                            : 'text-gray-300 hover:text-white hover:bg-[#1a1b24]'
                        }`}
                      >
                        <Book className="w-3 h-3 text-gray-500 shrink-0" />
                        <span className="truncate">{book.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Quick Action */}
      <div className="p-2 border-t border-[#2a2c38] bg-[#14151c]">
        <button
          type="button"
          onClick={onOpenAddBookModal}
          className="w-full py-1.5 px-3 rounded bg-[#2a2516] hover:bg-[#3a321c] border border-[#d4af37]/50 text-[#ffd700] font-semibold text-xs flex items-center justify-center gap-1.5 transition"
        >
          <FileText className="w-3.5 h-3.5 text-[#ffd700]" />
          <span>إضافة كتاب أو مجلد كتب</span>
        </button>
      </div>
    </aside>
  );
};
