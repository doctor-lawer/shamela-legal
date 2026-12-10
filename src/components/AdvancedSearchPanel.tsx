import React, { useState, useMemo, useEffect } from 'react';
import {
  LegalBook,
  LegalBranch,
  LegalSearchResult,
  SavedSearchScope,
} from '../types/library';
import {
  formatLegalCitation,
  SearchMode,
  escapeRegExp,
  normalizeArabic,
  cleanArabicExtractedText,
} from '../utils/arabicUtils';
import {
  searchAdvancedShamela,
  exportSearchResultsAsText,
  buildHighlightTerms,
} from '../utils/shamelaUtils';
import { StorageService } from '../services/storage';
import {
  Search,
  Book,
  Copy,
  Check,
  ArrowRight,
  Building,
  User,
  SortAsc,
  SlidersHorizontal,
  CheckSquare,
  Square,
  FileDown,
  Table2,
  LayoutList,
  Save,
  Trash2,
  ChevronDown,
  ChevronLeft,
} from 'lucide-react';

interface AdvancedSearchPanelProps {
  books: LegalBook[];
  branches: LegalBranch[];
  activeBookId?: string;
  onNavigateToPage: (
    bookId: string,
    pageNumber: number,
    searchTerm?: string
  ) => void;
  onSaveSearchHistory?: (query: string, mode: SearchMode, count: number) => void;
}

export const AdvancedSearchPanel: React.FC<AdvancedSearchPanelProps> = ({
  books,
  branches,
  activeBookId,
  onNavigateToPage,
  onSaveSearchHistory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [excludeQuery, setExcludeQuery] = useState('');
  const [showAdvancedConditions, setShowAdvancedConditions] = useState(false);
  const [searchMode, setSearchMode] = useState<SearchMode>('all');
  const [ignoreAffixes, setIgnoreAffixes] = useState<boolean>(true);
  const [searchIn, setSearchIn] = useState<'all' | 'titles' | 'meta'>('all');
  const [searchScope, setSearchScope] = useState<
    'all' | 'branch' | 'current' | 'custom'
  >('all');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches[0]?.id || ''
  );
  const [customBranchIds, setCustomBranchIds] = useState<string[]>([]);
  const [customBookIds, setCustomBookIds] = useState<string[]>([]);
  const [expandedScopeBranches, setExpandedScopeBranches] = useState<
    Record<string, boolean>
  >({});
  const [savedScopes, setSavedScopes] = useState<SavedSearchScope[]>(() =>
    StorageService.getSavedSearchScopes()
  );
  const [newScopeName, setNewScopeName] = useState('');
  const [sortBy, setSortBy] = useState<'book' | 'author' | 'score' | 'page'>(
    'book'
  );
  const [viewMode, setViewMode] = useState<'shamela_split' | 'grouped'>(
    'shamela_split'
  );
  const [selectedResultIdx, setSelectedResultIdx] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeFilterBranchId, setActiveFilterBranchId] =
    useState<string>('all');

  const booksCountByBranch = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of books) {
      map.set(b.branchId, (map.get(b.branchId) || 0) + 1);
    }
    return map;
  }, [books]);

  const booksByBranch = useMemo(() => {
    const map = new Map<string, LegalBook[]>();
    for (const b of books) {
      const arr = map.get(b.branchId) || [];
      arr.push(b);
      map.set(b.branchId, arr);
    }
    return map;
  }, [books]);

  const legalSuggestions = [
    'التعويض عن الخطأ التقصيري',
    'العقد شريعة المتعاقدين',
    'القوة القاهرة والظروف الطارئة',
    'الشيك بدون رصيد',
    'عيب الانحراف بالسلطة',
    'الدفع بعدم القبول',
    'أمر الأداء وسند الدين',
    'الأمور بمقاصدها',
    'بطلان القبض والتفتيش',
    'الشهر العقاري وتنظيم الملكية',
  ];

  // Toggle branch selection in custom Shamela scope
  const toggleCustomBranch = (branchId: string) => {
    const branchBooks = (booksByBranch.get(branchId) || []).map((b) => b.id);
    if (customBranchIds.includes(branchId)) {
      setCustomBranchIds((prev) => prev.filter((id) => id !== branchId));
      setCustomBookIds((prev) => prev.filter((id) => !branchBooks.includes(id)));
    } else {
      setCustomBranchIds((prev) => [...prev, branchId]);
      setCustomBookIds((prev) =>
        Array.from(new Set([...prev, ...branchBooks]))
      );
    }
  };

  const toggleCustomBook = (bookId: string, branchId: string) => {
    setCustomBookIds((prev) => {
      const exists = prev.includes(bookId);
      const next = exists ? prev.filter((id) => id !== bookId) : [...prev, bookId];
      // Sync branch indeterminate/checked indicator
      const branchBooks = (booksByBranch.get(branchId) || []).map((b) => b.id);
      const allSelected =
        branchBooks.length > 0 && branchBooks.every((id) => next.includes(id));
      setCustomBranchIds((bPrev) => {
        if (allSelected && !bPrev.includes(branchId)) return [...bPrev, branchId];
        if (!allSelected && bPrev.includes(branchId))
          return bPrev.filter((id) => id !== branchId);
        return bPrev;
      });
      return next;
    });
  };

  const handleSaveCustomScope = () => {
    const name = newScopeName.trim();
    if (!name || (customBranchIds.length === 0 && customBookIds.length === 0))
      return;
    const scope: SavedSearchScope = {
      id: `scope-${Date.now()}`,
      name,
      branchIds: customBranchIds,
      bookIds: customBookIds,
      createdAt: Date.now(),
    };
    const updated = [scope, ...savedScopes];
    setSavedScopes(updated);
    StorageService.saveSearchScopes(updated);
    setNewScopeName('');
  };

  const handleApplySavedScope = (scope: SavedSearchScope) => {
    setSearchScope('custom');
    setCustomBranchIds(scope.branchIds);
    setCustomBookIds(scope.bookIds);
  };

  const handleDeleteSavedScope = (id: string) => {
    const updated = savedScopes.filter((s) => s.id !== id);
    setSavedScopes(updated);
    StorageService.saveSearchScopes(updated);
  };

  // Run Shamela multi-condition search
  const searchResults: LegalSearchResult[] = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return [];

    let selectedBranches: string[] | undefined;
    let selectedBooks: string[] | undefined;

    if (searchScope === 'current' && activeBookId) {
      selectedBooks = [activeBookId];
    } else if (searchScope === 'branch' && selectedBranchId) {
      selectedBranches = [selectedBranchId];
    } else if (searchScope === 'custom') {
      if (customBookIds.length === 0 && customBranchIds.length === 0) {
        return [];
      }
      selectedBranches = customBranchIds;
      selectedBooks = customBookIds;
    }

    return searchAdvancedShamela(books, branches, {
      query: trimmed,
      excludeQuery,
      mode: searchMode,
      ignoreAffixes,
      searchIn,
      selectedBranchIds: selectedBranches,
      selectedBookIds: selectedBooks,
      sortBy,
    });
  }, [
    searchQuery,
    excludeQuery,
    searchMode,
    ignoreAffixes,
    searchIn,
    searchScope,
    selectedBranchId,
    customBranchIds,
    customBookIds,
    activeBookId,
    books,
    branches,
    sortBy,
  ]);

  const branchResultCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of searchResults) {
      counts.set(r.branchId, (counts.get(r.branchId) || 0) + 1);
    }
    return counts;
  }, [searchResults]);

  const filteredResults = useMemo(() => {
    if (activeFilterBranchId === 'all') return searchResults;
    return searchResults.filter((r) => r.branchId === activeFilterBranchId);
  }, [searchResults, activeFilterBranchId]);

  useEffect(() => {
    setSelectedResultIdx(0);
  }, [filteredResults.length, searchQuery]);

  const activePreviewResult =
    filteredResults[selectedResultIdx] || filteredResults[0] || null;

  const resultsByBook = useMemo(() => {
    const map = new Map<
      string,
      { book: LegalSearchResult; results: LegalSearchResult[] }
    >();
    for (const r of filteredResults) {
      if (!map.has(r.bookId)) {
        map.set(r.bookId, { book: r, results: [] });
      }
      map.get(r.bookId)!.results.push(r);
    }
    return Array.from(map.values());
  }, [filteredResults]);

  const handleCopyCitation = (result: LegalSearchResult) => {
    const citation = formatLegalCitation(
      result.bookTitle,
      result.author,
      result.pageNumber,
      result.publisher,
      result.year,
      result.snippet
    );
    navigator.clipboard.writeText(citation);
    setCopiedId(`${result.bookId}-${result.pageNumber}`);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleTriggerSearch = (term?: string) => {
    const query = term || searchQuery;
    if (term) setSearchQuery(term);
    if (query.trim() && onSaveSearchHistory) {
      onSaveSearchHistory(query, searchMode, searchResults.length);
    }
  };

  const handleExportResults = () => {
    if (filteredResults.length === 0) return;
    const text = exportSearchResultsAsText(searchQuery, filteredResults);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `نتائج-بحث-الشاملة-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderHighlightedSnippet = (snippet: string, terms: string[]) => {
    if (!terms.length) return snippet;
    const highlightWords = buildHighlightTerms(terms.join(' '));
    if (highlightWords.length === 0) return snippet;

    try {
      const sortedWords = highlightWords.slice(0, 28);
      const escaped = sortedWords.map((w) => escapeRegExp(w)).join('|');
      const regex = new RegExp(`(${escaped})`, 'gi');
      const parts = snippet.split(regex);

      return parts.map((part, i) => {
        const normPart = normalizeArabic(part, true);
        const isHit = sortedWords.some(
          (w) => normalizeArabic(w, true) === normPart
        );
        if (isHit) {
          return (
            <mark
              key={i}
              className="search-highlight bg-[#d4af37]/35 text-[#ffd700] px-1 rounded font-bold"
            >
              {part}
            </mark>
          );
        }
        return part;
      });
    } catch {
      return snippet;
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0c0d12] overflow-hidden text-gray-200">
      {/* Top Search Bar & Authentic Shamela Controls */}
      <div className="bg-[#14151d] border-b border-[#292b37] p-3 sm:p-4 space-y-2.5">
        {/* Search Query Row */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="w-full sm:w-auto sm:flex-1 relative flex items-center min-w-0">
            <Search className="w-5 h-5 absolute right-3 text-[#d4af37] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTriggerSearch();
              }}
              placeholder="ابحث في نصوص الكتب والفصول والاجتهادات القانونية..."
              className="w-full bg-[#08090d] border border-[#d4af37]/50 focus:border-[#ffd700] rounded-lg py-2 pr-10 pl-8 text-sm text-gray-100 placeholder-gray-500 outline-none transition"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 text-gray-400 hover:text-white text-sm"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedConditions((prev) => !prev)}
            className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
              showAdvancedConditions || excludeQuery.trim()
                ? 'bg-[#2a2414] text-[#ffd700] border-[#d4af37]'
                : 'bg-[#1a1b24] text-gray-300 hover:text-white border-[#2e3040]'
            }`}
            title="خيارات البحث المتقدم في الشاملة: كلمات مستثناة، نوع المطابقة، نطاق الفحص"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>شروط متقدمة</span>
          </button>

          <button
            type="button"
            onClick={() => handleTriggerSearch()}
            className="px-5 py-2 bg-gradient-to-r from-[#d4af37] to-[#aa820a] hover:from-[#e6be3b] hover:to-[#bd9211] text-[#090a0c] font-bold rounded-lg text-sm transition flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>بحث</span>
          </button>
        </div>

        {/* Advanced Shamela Conditions Row (NOT Exclusion + Affixes + Search Field) */}
        {showAdvancedConditions && (
          <div className="bg-[#0e0f15] border border-[#2a2c38] rounded-lg p-2.5 flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <label
                htmlFor="shamela-exclude-input"
                className="text-red-300 font-semibold whitespace-nowrap"
              >
                ليس فيها (استثناء):
              </label>
              <input
                id="shamela-exclude-input"
                type="text"
                value={excludeQuery}
                onChange={(e) => setExcludeQuery(e.target.value)}
                placeholder="كلمات يُستبعد النص إذا احتواها..."
                className="flex-1 bg-[#08090d] border border-[#303344] focus:border-red-400 rounded px-2.5 py-1 text-xs text-gray-100 outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-gray-400 whitespace-nowrap">ميدان البحث:</span>
              <select
                value={searchIn}
                onChange={(e) => setSearchIn(e.target.value as any)}
                className="bg-[#08090d] border border-[#303344] text-gray-200 px-2 py-1 rounded text-xs outline-none"
              >
                <option value="all">النصوص والعناوين والبطاقات</option>
                <option value="titles">عناوين الأبواب والفصول فقط</option>
                <option value="meta">عناوين الكتب والمؤلفين فقط</option>
              </select>
            </div>

            <label className="flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={ignoreAffixes}
                onChange={(e) => setIgnoreAffixes(e.target.checked)}
                className="accent-[#d4af37]"
              />
              <span className="text-gray-300">
                تجاهل السوابق واللواحق (الـ / و / بـ)
              </span>
            </label>
          </div>
        )}

        {/* Primary Search Mode + Scope + Sort Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Mode */}
          <div className="flex items-center gap-1 bg-[#0a0a0f] p-1 rounded-md border border-[#232532]">
            <span className="text-gray-400 px-1.5 font-medium whitespace-nowrap">
              المطابقة:
            </span>
            <button
              type="button"
              onClick={() => setSearchMode('all')}
              className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                searchMode === 'all'
                  ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              جميع الكلمات
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('phrase')}
              className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                searchMode === 'phrase'
                  ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              العبارة المتصلة
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('any')}
              className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                searchMode === 'any'
                  ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              أي كلمة
            </button>
          </div>

          {/* Scope Selector */}
          <div className="flex items-center gap-1 bg-[#0a0a0f] p-1 rounded-md border border-[#232532] flex-wrap">
            <span className="text-gray-400 px-1.5 font-medium whitespace-nowrap">
              النطاق:
            </span>
            <button
              type="button"
              onClick={() => setSearchScope('all')}
              className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                searchScope === 'all'
                  ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              كل الكتب ({books.length})
            </button>
            <button
              type="button"
              onClick={() => setSearchScope('branch')}
              className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                searchScope === 'branch'
                  ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              فرع واحد
            </button>
            {activeBookId && (
              <button
                type="button"
                onClick={() => setSearchScope('current')}
                className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                  searchScope === 'current'
                    ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                الكتاب الحالي
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchScope('custom');
                if (customBranchIds.length === 0 && customBookIds.length === 0) {
                  setCustomBranchIds(branches.slice(0, 2).map((b) => b.id));
                }
              }}
              className={`px-2.5 py-1 rounded transition whitespace-nowrap ${
                searchScope === 'custom'
                  ? 'bg-[#282516] text-[#ffd700] border border-[#d4af37]/60 font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              تحديد فروع وكتب ☑
            </button>
          </div>

          {searchScope === 'branch' && (
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="bg-[#0e0f14] border border-[#d4af37]/50 text-xs text-gray-200 px-2.5 py-1 rounded outline-none"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({booksCountByBranch.get(b.id) || 0})
                </option>
              ))}
            </select>
          )}

          {/* Sort & View Layout Mode */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <SortAsc className="w-3.5 h-3.5 text-[#d4af37]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-[#0e0f14] border border-[#2d2f3c] text-xs text-[#ffd700] font-semibold px-2 py-1 rounded outline-none"
              >
                <option value="book">حسب اسم الكتاب</option>
                <option value="author">حسب اسم المؤلف</option>
                <option value="score">حسب قوة التطابق</option>
                <option value="page">حسب رقم الصفحة</option>
              </select>
            </div>

            <div className="flex items-center bg-[#0a0a0f] p-0.5 rounded border border-[#232532]">
              <button
                type="button"
                onClick={() => setViewMode('shamela_split')}
                className={`px-2 py-1 rounded flex items-center gap-1 whitespace-nowrap ${
                  viewMode === 'shamela_split'
                    ? 'bg-[#282516] text-[#ffd700] font-semibold'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
                title="عرض الشاملة الأصلي: قائمة النتائج + معاينة فورية للصفحة"
              >
                <Table2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">نمط الشاملة</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`px-2 py-1 rounded flex items-center gap-1 whitespace-nowrap ${
                  viewMode === 'grouped'
                    ? 'bg-[#282516] text-[#ffd700] font-semibold'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
                title="عرض النتائج مجمعة حسب الكتاب"
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">مجمّع</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area: Optional Custom Scope Drawer + Search Results Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Shamela Multi-Branch / Multi-Book Selection Tree (when custom scope chosen) */}
        {searchScope === 'custom' && (
          <div className="w-72 shrink-0 bg-[#111219] border-l border-[#272936] flex flex-col overflow-hidden text-xs">
            <div className="p-2.5 border-b border-[#252734] bg-[#161720] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#ffd700]">مجالات البحث (الفروع والكتب)</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomBranchIds(branches.map((b) => b.id));
                      setCustomBookIds(books.map((b) => b.id));
                    }}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    الكل
                  </button>
                  <span className="text-gray-600">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomBranchIds([]);
                      setCustomBookIds([]);
                    }}
                    className="text-[11px] text-gray-400 hover:text-white"
                  >
                    إلغاء
                  </button>
                </div>
              </div>

              {/* Save Scope */}
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={newScopeName}
                  onChange={(e) => setNewScopeName(e.target.value)}
                  placeholder="حفظ هذا المجال باسم..."
                  className="flex-1 bg-[#0b0c10] border border-[#2b2d3b] rounded px-2 py-1 text-[11px] text-gray-200 outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomScope}
                  className="p-1.5 bg-[#282414] hover:bg-[#3a3319] text-[#ffd700] border border-[#d4af37]/50 rounded"
                  title="حفظ نطاق البحث المخصص"
                >
                  <Save className="w-3.5 h-3.5" />
                </button>
              </div>

              {savedScopes.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-[#232533]">
                  <span className="text-[10px] text-gray-400 block">مجالات محفوظة:</span>
                  <div className="flex flex-wrap gap-1">
                    {savedScopes.map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center gap-1 bg-[#1b1c26] border border-[#2f3142] rounded px-1.5 py-0.5 text-[10px]"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplySavedScope(sc)}
                          className="text-[#ffd700] hover:underline"
                        >
                          {sc.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedScope(sc.id)}
                          className="text-gray-500 hover:text-red-400"
                          title="حذف النطاق"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {branches.map((branch) => {
                const brBooks = booksByBranch.get(branch.id) || [];
                const isBranchChecked = customBranchIds.includes(branch.id);
                const isExpanded = !!expandedScopeBranches[branch.id];

                return (
                  <div
                    key={branch.id}
                    className="rounded border border-[#232532] bg-[#14151c] overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-2 py-1.5 hover:bg-[#1b1c26]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedScopeBranches((prev) => ({
                              ...prev,
                              [branch.id]: !prev[branch.id],
                            }))
                          }
                          className="text-gray-400 hover:text-white p-0.5"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronLeft className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCustomBranch(branch.id)}
                          className="flex items-center gap-1.5 text-right min-w-0"
                        >
                          {isBranchChecked ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#ffd700] shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                          )}
                          <span className="truncate font-semibold text-gray-200">
                            {branch.name}
                          </span>
                        </button>
                      </div>
                      <span className="text-[10px] font-mono tabular-nums text-gray-500">
                        {brBooks.length}
                      </span>
                    </div>

                    {isExpanded && brBooks.length > 0 && (
                      <div className="bg-[#0e0f15] border-t border-[#1e202c] pr-6 pl-2 py-1 space-y-0.5">
                        {brBooks.map((bk) => {
                          const checked =
                            isBranchChecked || customBookIds.includes(bk.id);
                          return (
                            <button
                              type="button"
                              key={bk.id}
                              onClick={() => toggleCustomBook(bk.id, branch.id)}
                              className="w-full text-right py-1 flex items-center gap-1.5 text-[11px] text-gray-300 hover:text-white"
                            >
                              {checked ? (
                                <CheckSquare className="w-3 h-3 text-[#ffd700] shrink-0" />
                              ) : (
                                <Square className="w-3 h-3 text-gray-600 shrink-0" />
                              )}
                              <span className="truncate">{bk.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Right/Main Results Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Summary + Export + Branch Filter Tabs */}
          {searchQuery.trim() && (
            <div className="px-4 py-2 bg-[#101118] border-b border-[#20222e] space-y-2 text-xs text-gray-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span>
                    النتائج لـ <strong className="text-[#ffd700]">«{searchQuery}»</strong>
                  </span>
                  <span aria-hidden="true" className="text-gray-600">·</span>
                  <span>
                    <strong className="text-emerald-400">{filteredResults.length}</strong> موضعاً
                    في <strong className="text-[#ffd700]">{resultsByBook.length}</strong> كتاباً
                  </span>
                </div>

                {filteredResults.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportResults}
                    className="px-2.5 py-1 rounded bg-[#1d1f2b] hover:bg-[#272a3a] text-[#ffd700] border border-[#323548] flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>تصدير النتائج TXT</span>
                  </button>
                )}
              </div>

              {searchResults.length > 0 && branchResultCounts.size > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#1e202c]">
                  <span className="text-[11px] text-gray-400">تصفية القسم:</span>
                  <button
                    type="button"
                    onClick={() => setActiveFilterBranchId('all')}
                    className={`text-[11px] px-2.5 py-0.5 rounded transition whitespace-nowrap ${
                      activeFilterBranchId === 'all'
                        ? 'bg-[#d4af37] text-black font-bold'
                        : 'bg-[#1b1c26] text-gray-300 hover:text-white border border-[#2e3040]'
                    }`}
                  >
                    الكل ({searchResults.length})
                  </button>
                  {Array.from(branchResultCounts.entries()).map(([brId, count]) => {
                    const brName =
                      branches.find((b) => b.id === brId)?.name || 'فرع قانوني';
                    const isSelected = activeFilterBranchId === brId;
                    return (
                      <button
                        type="button"
                        key={brId}
                        onClick={() =>
                          setActiveFilterBranchId(isSelected ? 'all' : brId)
                        }
                        className={`text-[11px] px-2.5 py-0.5 rounded transition flex items-center gap-1 whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#d4af37] text-black font-bold'
                            : 'bg-[#1b1c26] text-gray-300 hover:text-white border border-[#2e3040]'
                        }`}
                      >
                        <span>{brName}</span>
                        <span className="font-mono tabular-nums opacity-80">
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Empty / Welcome Suggestions State */}
          {!searchQuery.trim() && (
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
              <div className="max-w-2xl mx-auto py-4 sm:py-8 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-lg bg-[#1b1c24] border border-[#d4af37]/40 flex items-center justify-center">
                  <Search className="w-7 h-7 text-[#ffd700]" />
                </div>
                <h2 className="text-lg font-bold text-[#e6c875]">
                  محرك البحث الشامل في أمهات الكتب والمراجع القانونية
                </h2>
                <p className="text-xs text-gray-400 max-w-lg mx-auto leading-relaxed">
                  ابحث بنظام المكتبة الشاملة في المتون والعناوين والبطاقات، مع دعم
                  استثناء الكلمات، تحديد نطاق فروع وكتب متعددة، والمعاينة الفورية
                  للصفحة قبل الفتح.
                </p>

                <div className="pt-2">
                  <span className="text-xs text-gray-400 block mb-2.5 font-medium">
                    مفاهيم وموضوعات قانونية مقترحة للبحث الفوري:
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {legalSuggestions.map((term, i) => (
                      <button
                        type="button"
                        key={i}
                        onClick={() => {
                          setSearchQuery(term);
                          handleTriggerSearch(term);
                        }}
                        className="text-xs px-3 py-1.5 rounded-md bg-[#161720] hover:bg-[#232432] text-gray-300 hover:text-[#ffd700] border border-[#2b2d3d] hover:border-[#d4af37]/60 transition"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* No Results State */}
          {searchQuery.trim() && filteredResults.length === 0 && (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md mx-auto text-center space-y-2.5">
                <h3 className="text-sm font-bold text-gray-200">
                  لا توجد نتائج مطابقة للاستعلام: «{searchQuery}»
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  جرّب التبديل إلى «أي كلمة»، أو مسح شروط الاستثناء، أو توسيع
                  نطاق البحث ليشمل جميع فروع المكتبة.
                </p>
              </div>
            </div>
          )}

          {/* View Mode 1: Authentic Shamela Split View (Results Table + Live Full-Page Preview) */}
          {searchQuery.trim() &&
            filteredResults.length > 0 &&
            viewMode === 'shamela_split' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Top Half: Dense Shamela Results Table */}
                <div className="flex-1 min-h-[210px] overflow-y-auto border-b border-[#2b2d3c]">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead className="sticky top-0 bg-[#171822] border-b border-[#2c2e3d] text-gray-400 z-10">
                      <tr>
                        <th className="py-2 px-2.5 font-semibold w-10 text-center">م</th>
                        <th className="py-2 px-2.5 font-semibold">الكتاب</th>
                        <th className="py-2 px-2.5 font-semibold hidden md:table-cell">
                          الموضوع / الفصل
                        </th>
                        <th className="py-2 px-2.5 font-semibold w-16 text-center">
                          ص
                        </th>
                        <th className="py-2 px-2.5 font-semibold">المقتطف النصي</th>
                        <th className="py-2 px-2.5 font-semibold w-24 text-center">
                          فتح
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1c1e28]">
                      {filteredResults.map((res, idx) => {
                        const isActiveRow = idx === selectedResultIdx;
                        return (
                          <tr
                            key={`${res.bookId}-${res.pageNumber}-${idx}`}
                            onClick={() => setSelectedResultIdx(idx)}
                            onDoubleClick={() =>
                              onNavigateToPage(
                                res.bookId,
                                res.pageNumber,
                                searchQuery
                              )
                            }
                            className={`cursor-pointer transition ${
                              isActiveRow
                                ? 'bg-[#2a2414] text-[#fff6d6]'
                                : 'hover:bg-[#151620] text-gray-300'
                            }`}
                          >
                            <td className="py-2 px-2.5 text-center font-mono tabular-nums text-gray-500">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2.5 font-semibold text-[#f3e5ab] max-w-[200px] truncate">
                              {res.bookTitle}
                            </td>
                            <td className="py-2 px-2.5 text-gray-400 hidden md:table-cell max-w-[180px] truncate">
                              {res.chapterTitle || res.branchName}
                            </td>
                            <td className="py-2 px-2.5 text-center font-mono tabular-nums text-[#ffd700] font-bold">
                              {res.pageNumber}
                            </td>
                            <td className="py-2 px-2.5 max-w-md truncate font-amiri text-sm">
                              {renderHighlightedSnippet(
                                res.snippet,
                                res.matchedTerms
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigateToPage(
                                    res.bookId,
                                    res.pageNumber,
                                    searchQuery
                                  );
                                }}
                                className="px-2 py-1 rounded bg-[#2d2614] hover:bg-[#3f351a] text-[#ffd700] border border-[#d4af37]/50 text-[11px] font-semibold whitespace-nowrap"
                              >
                                فتح الصفحة
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Bottom Half: Live Context Preview Pane (المعاينة الحية لموضع النتيجة) */}
                {activePreviewResult && (
                  <div className="h-[42%] min-h-[190px] bg-[#101118] flex flex-col overflow-hidden">
                    <div className="bg-[#161722] border-b border-[#272936] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Book className="w-4 h-4 text-[#ffd700] shrink-0" />
                        <span className="font-bold text-[#ffd700] truncate">
                          {activePreviewResult.bookTitle}
                        </span>
                        <span aria-hidden="true" className="text-gray-600">·</span>
                        <span className="text-gray-400 truncate">
                          {activePreviewResult.author}
                        </span>
                        <span aria-hidden="true" className="text-gray-600">·</span>
                        <span className="font-mono tabular-nums text-[#e6c875] whitespace-nowrap">
                          صفحة {activePreviewResult.pageNumber}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyCitation(activePreviewResult)}
                          className="px-2.5 py-1 rounded bg-[#1e202c] hover:bg-[#292c3c] text-gray-200 border border-[#313447] flex items-center gap-1 font-medium whitespace-nowrap"
                        >
                          {copiedId ===
                          `${activePreviewResult.bookId}-${activePreviewResult.pageNumber}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">نُسخ التوثيق</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#d4af37]" />
                              <span>نسخ مع التوثيق</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToPage(
                              activePreviewResult.bookId,
                              activePreviewResult.pageNumber,
                              searchQuery
                            )
                          }
                          className="px-3 py-1 rounded bg-[#d4af37] hover:bg-[#e7c34c] text-black font-bold flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>فتح الكتاب في تبويب</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 sm:px-6">
                      <p
                        className="font-amiri text-base leading-loose text-gray-100 whitespace-pre-wrap"
                        dir="rtl"
                      >
                        {renderHighlightedSnippet(
                          cleanArabicExtractedText(
                            activePreviewResult.fullPageText ||
                              activePreviewResult.snippet
                          ),
                          activePreviewResult.matchedTerms
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* View Mode 2: Classic Grouped-By-Book Cards */}
          {searchQuery.trim() &&
            filteredResults.length > 0 &&
            viewMode === 'grouped' && (
              <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
                {resultsByBook.map(({ book, results }) => (
                  <div
                    key={book.bookId}
                    className="rounded-lg border border-[#2d2f3d] bg-[#12131b] overflow-hidden"
                  >
                    <div className="bg-[#191a24] border-b border-[#272936] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Book className="w-4 h-4 text-[#ffd700]" />
                          <h3 className="text-sm sm:text-base font-bold text-[#f3e5ab]">
                            {book.bookTitle}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {book.author}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{book.branchName}</span>
                          {book.publisher && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="flex items-center gap-1">
                                <Building className="w-3 h-3" />
                                {book.publisher}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-bold text-[#ffd700]">
                        {results.length} موضعاً
                      </span>
                    </div>

                    <div className="divide-y divide-[#1e202a]">
                      {results.map((res, idx) => {
                        const isCopied =
                          copiedId === `${res.bookId}-${res.pageNumber}`;
                        return (
                          <div
                            key={`${res.bookId}-${res.pageNumber}-${idx}`}
                            className="p-3.5 hover:bg-[#161722] transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1.5 flex-1">
                              <div className="flex items-center gap-2 text-[11px] text-gray-400">
                                <span className="font-mono tabular-nums font-bold text-[#ffd700]">
                                  صفحة {res.pageNumber}
                                </span>
                                {res.chapterTitle && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{res.chapterTitle}</span>
                                  </>
                                )}
                              </div>
                              <p
                                className="font-amiri text-sm sm:text-base text-gray-200 leading-relaxed text-right"
                                dir="rtl"
                              >
                                {renderHighlightedSnippet(
                                  res.snippet,
                                  res.matchedTerms
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => handleCopyCitation(res)}
                                className="px-2.5 py-1.5 rounded bg-[#1e202c] hover:bg-[#282a3a] text-gray-300 hover:text-[#ffd700] border border-[#303344] transition flex items-center gap-1.5 font-medium whitespace-nowrap"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    <span className="text-emerald-400">
                                      تم النسخ
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5 text-amber-400" />
                                    <span>نسخ التوثيق</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateToPage(
                                    res.bookId,
                                    res.pageNumber,
                                    searchQuery
                                  )
                                }
                                className="px-3 py-1.5 rounded bg-[#292314] hover:bg-[#3b321a] text-[#ffd700] border border-[#d4af37]/60 transition flex items-center gap-1.5 font-semibold whitespace-nowrap"
                              >
                                <span>انتقال للموضع</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
