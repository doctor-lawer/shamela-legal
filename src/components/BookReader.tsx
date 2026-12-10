import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LegalBook,
  LegalBranch,
  LegalBookmark,
  LegalNote,
  ReaderPaperTheme,
} from '../types/library';
import { StorageService } from '../services/storage';
import { openPdfDocument } from '../services/pdfParser';
import {
  formatLegalCitation,
  cleanArabicExtractedText,
  escapeRegExp,
  removeTashkeel,
} from '../utils/arabicUtils';
import {
  extractBookToc,
  splitBookPageFootnotes,
  findInBookHits,
  exportBookAsText,
  exportBookAsHtmlDoc,
  buildHighlightTerms,
} from '../utils/shamelaUtils';
import {
  ChevronRight,
  ChevronLeft,
  ChevronsRight,
  ChevronsLeft,
  Search,
  Bookmark,
  BookmarkCheck,
  FileText,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Printer,
  Info,
  FileDown,
  Columns,
  ListTree,
  Sparkles,
  Sun,
  Moon,
  ScrollText,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface BookReaderProps {
  book: LegalBook;
  branch?: LegalBranch;
  initialPage?: number;
  highlightTerm?: string;
  onBackToSearch?: () => void;
  hasSearchResults?: boolean;
  onToggleDualView?: () => void;
  bookmarks: LegalBookmark[];
  onToggleBookmark: (bookId: string, pageNumber: number, snippet: string) => void;
  notes: LegalNote[];
  onSaveNote: (bookId: string, pageNumber: number, noteContent: string) => void;
  onOpenBookInfo: () => void;
  onPageChange?: (bookId: string, pageNumber: number) => void;
  hideTashkeel?: boolean;
  onToggleTashkeel?: () => void;
  paperTheme?: ReaderPaperTheme;
  onPaperThemeChange?: (theme: ReaderPaperTheme) => void;
  compactMode?: boolean;
}

export const BookReader: React.FC<BookReaderProps> = ({
  book,
  branch,
  initialPage = 1,
  highlightTerm = '',
  onBackToSearch,
  hasSearchResults = false,
  onToggleDualView,
  bookmarks,
  onToggleBookmark,
  notes,
  onSaveNote,
  onOpenBookInfo,
  onPageChange,
  hideTashkeel: externalHideTashkeel,
  onToggleTashkeel,
  paperTheme: externalPaperTheme,
  onPaperThemeChange,
  compactMode = false,
}) => {
  const [currentPageNum, setCurrentPageNum] = useState<number>(initialPage);
  const [fontSize, setFontSize] = useState<number>(19);
  const [fontFamily, setFontFamily] = useState<'amiri' | 'cairo' | 'scheherazade'>('amiri');
  const [internalHideTashkeel, setInternalHideTashkeel] = useState<boolean>(false);
  const [internalPaperTheme, setInternalPaperTheme] = useState<ReaderPaperTheme>('dark_gold');
  const [showToc, setShowToc] = useState<boolean>(() => !compactMode && typeof window !== 'undefined' && window.innerWidth >= 1024);
  const [tocFilter, setTocFilter] = useState<string>('');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [pageNoteText, setPageNoteText] = useState('');
  const [inBookSearch, setInBookSearch] = useState('');
  const [activeHitIdx, setActiveHitIdx] = useState(0);
  const [showPdfView, setShowPdfView] = useState<boolean>(Boolean(book.hasPdfBinary && book.isScanned));
  const [pdfRenderLoading, setPdfRenderLoading] = useState<boolean>(false);
  const [pdfRenderError, setPdfRenderError] = useState<string>('');
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocCacheRef = useRef<{ bookId: string; pdfDoc: any } | null>(null);

  const hideTashkeel = externalHideTashkeel !== undefined ? externalHideTashkeel : internalHideTashkeel;
  const paperTheme = externalPaperTheme !== undefined ? externalPaperTheme : internalPaperTheme;

  const toggleTashkeel = () => {
    if (onToggleTashkeel) onToggleTashkeel();
    else setInternalHideTashkeel((prev) => !prev);
  };

  const setPaperTheme = (t: ReaderPaperTheme) => {
    if (onPaperThemeChange) onPaperThemeChange(t);
    else setInternalPaperTheme(t);
  };

  const totalPages = Math.max(1, book.totalPages || book.pages.length || 1);

  // Sync with external initialPage & book changes (auto-open PDF canvas view for scanned PDFs)
  useEffect(() => {
    const safePage = Math.max(1, Math.min(totalPages, initialPage || 1));
    setCurrentPageNum(safePage);
  }, [initialPage, book.id, totalPages]);

  useEffect(() => {
    setShowPdfView(Boolean(book.hasPdfBinary && book.isScanned));
    setPdfRenderError('');
  }, [book.id, book.hasPdfBinary, book.isScanned]);

  // Render PDF page canvas when viewing original PDF stored in IndexedDB
  useEffect(() => {
    if (!showPdfView || !book.hasPdfBinary) return;

    let cancelled = false;
    let renderTask: any = null;

    async function renderPdfPage() {
      setPdfRenderLoading(true);
      setPdfRenderError('');
      try {
        let pdfDoc =
          pdfDocCacheRef.current?.bookId === book.id
            ? pdfDocCacheRef.current.pdfDoc
            : null;

        if (!pdfDoc) {
          const buffer = await StorageService.getBookPdf(book.id);
          if (!buffer) {
            if (!cancelled) {
              setPdfRenderError('لم يتم العثور على ملف PDF الأصلي لهذا الكتاب في التخزين المحلي.');
              setPdfRenderLoading(false);
            }
            return;
          }
          pdfDoc = await openPdfDocument(buffer);
          if (cancelled) return;
          pdfDocCacheRef.current = { bookId: book.id, pdfDoc };
        }

        const safePageNum = Math.max(1, Math.min(pdfDoc.numPages || 1, currentPageNum));
        const page = await pdfDoc.getPage(safePageNum);
        if (cancelled) return;

        const canvas = pdfCanvasRef.current;
        if (!canvas) {
          setPdfRenderLoading(false);
          return;
        }

        const scale = Math.max(0.85, Math.min(2.0, fontSize / 16));
        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
        const viewport = page.getViewport({ scale });
        const outputViewport = page.getViewport({ scale: scale * dpr });

        canvas.width = Math.floor(outputViewport.width);
        canvas.height = Math.floor(outputViewport.height);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        renderTask = page.render({ canvasContext: ctx, viewport: outputViewport });
        await renderTask.promise;
        if (!cancelled) setPdfRenderLoading(false);
      } catch (err: any) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setPdfRenderError(err?.message || 'تعذر عرض صفحة ملف PDF.');
          setPdfRenderLoading(false);
        }
      }
    }

    renderPdfPage();

    return () => {
      cancelled = true;
      if (renderTask && typeof renderTask.cancel === 'function') {
        try {
          renderTask.cancel();
        } catch {}
      }
    };
  }, [showPdfView, book.id, book.hasPdfBinary, currentPageNum, fontSize]);

  // Notify parent when page changes (persists reading position & tab page)
  const updatePage = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPageNum(bounded);
    if (onPageChange) onPageChange(book.id, bounded);
  };

  // Load existing note for current page
  useEffect(() => {
    const existingNote = notes.find(
      (n) => n.bookId === book.id && n.pageNumber === currentPageNum
    );
    setPageNoteText(existingNote ? existingNote.content : '');
  }, [book.id, currentPageNum, notes]);

  // Extract internal Table of Contents (شجرة موضوعات الكتاب)
  const tocEntries = useMemo(() => extractBookToc(book), [book]);

  const filteredToc = useMemo(() => {
    const q = tocFilter.trim();
    if (!q) return tocEntries;
    return tocEntries.filter((e) => e.title.includes(q));
  }, [tocEntries, tocFilter]);

  // Current active TOC heading
  const activeTocId = useMemo(() => {
    let bestId = '';
    for (const entry of tocEntries) {
      if (entry.pageNumber <= currentPageNum) {
        bestId = entry.id;
      } else {
        break;
      }
    }
    return bestId;
  }, [tocEntries, currentPageNum]);

  // In-book hits
  const inBookHits = useMemo(
    () => findInBookHits(book, inBookSearch),
    [book, inBookSearch]
  );

  useEffect(() => {
    if (inBookHits.length > 0) {
      setActiveHitIdx(0);
    }
  }, [inBookSearch, book.id]);

  const jumpToNextHit = () => {
    if (inBookHits.length === 0) return;
    const nextIdx = (activeHitIdx + 1) % inBookHits.length;
    setActiveHitIdx(nextIdx);
    updatePage(inBookHits[nextIdx]);
  };

  const jumpToPrevHit = () => {
    if (inBookHits.length === 0) return;
    const prevIdx = (activeHitIdx - 1 + inBookHits.length) % inBookHits.length;
    setActiveHitIdx(prevIdx);
    updatePage(inBookHits[prevIdx]);
  };

  // Next / Prev Chapter navigation
  const currentTocIndex = tocEntries.findIndex((e) => e.id === activeTocId);
  const goToPrevChapter = () => {
    if (currentTocIndex > 0) {
      updatePage(tocEntries[currentTocIndex - 1].pageNumber);
    } else if (tocEntries.length > 0 && currentPageNum > tocEntries[0].pageNumber) {
      updatePage(tocEntries[0].pageNumber);
    }
  };
  const goToNextChapter = () => {
    if (currentTocIndex !== -1 && currentTocIndex < tocEntries.length - 1) {
      updatePage(tocEntries[currentTocIndex + 1].pageNumber);
    } else if (currentTocIndex === -1 && tocEntries.length > 0) {
      updatePage(tocEntries[0].pageNumber);
    }
  };

  const currentPage = book.pages.find((p) => p.pageNumber === currentPageNum) || {
    pageNumber: currentPageNum,
    text: 'لا يوجد محتوى مفهرس في هذه الصفحة.',
    chapterTitle: '',
  };

  const { mainText, footnotes } = useMemo(
    () => splitBookPageFootnotes(currentPage.text),
    [currentPage.text]
  );

  const isBookmarked = bookmarks.some(
    (b) => b.bookId === book.id && b.pageNumber === currentPageNum
  );

  const goToNextPage = () => {
    if (currentPageNum < totalPages) updatePage(currentPageNum + 1);
  };

  const goToPrevPage = () => {
    if (currentPageNum > 1) updatePage(currentPageNum - 1);
  };

  const handleCopyPageCitation = () => {
    const citation = formatLegalCitation(
      book.title,
      book.author,
      currentPageNum,
      book.publisher,
      book.year,
      currentPage.text
    );
    navigator.clipboard.writeText(citation);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const handleSavePageNote = () => {
    onSaveNote(book.id, currentPageNum, pageNoteText);
    setShowNoteEditor(false);
  };

  const handleDownloadBook = (format: 'txt' | 'doc') => {
    const branchName = branch?.name || 'القانون';
    const content =
      format === 'txt'
        ? exportBookAsText(book, branchName)
        : exportBookAsHtmlDoc(book, branchName);
    const mime = format === 'txt' ? 'text/plain;charset=utf-8' : 'application/msword;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.title.replace(/[\\/:*?"<>|]/g, '_')}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Keyboard navigation (RTL arrows)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') goToNextPage();
      else if (e.key === 'ArrowRight') goToPrevPage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPageNum, totalPages, book.id]);

  // Highlight search term in page content safely + apply Tashkeel preference
  const renderHighlightedContent = (text: string) => {
    let cleaned = cleanArabicExtractedText(text);
    if (hideTashkeel) {
      cleaned = removeTashkeel(cleaned);
    }

    const termToUse = inBookSearch.trim() || highlightTerm.trim();
    if (!termToUse) return cleaned;

    const terms = buildHighlightTerms(termToUse);
    if (!terms.length) return cleaned;

    try {
      const escapedTerms = terms.slice(0, 28).map((t) => escapeRegExp(t));
      const regex = new RegExp(`(${escapedTerms.join('|')})`, 'gi');
      const parts = cleaned.split(regex);

      return parts.map((part, i) => {
        const isMatch = terms.some((t) => t.toLowerCase() === part.toLowerCase());
        if (isMatch) {
          return (
            <mark
              key={i}
              className={
                paperTheme === 'dark_gold'
                  ? 'search-highlight bg-[#d4af37]/40 text-[#ffd700] px-1 rounded font-bold'
                  : 'bg-[#fef08a] text-[#78350f] px-1 rounded font-bold border-b-2 border-[#b45309]'
              }
            >
              {part}
            </mark>
          );
        }
        return part;
      });
    } catch {
      return cleaned;
    }
  };

  // Reading paper styles (maintaining strong contrast across all 3 modes)
  const paperStyles =
    paperTheme === 'shamela_cream'
      ? {
          outerBg: 'bg-[#e6dec8]',
          card: 'bg-[#f8f2e0] border-[#d3c49d] text-[#1f1a10]',
          headerTitle: 'text-[#6e4e08]',
          headerSub: 'text-[#5b503c]',
          divider: 'border-[#d8caa4]',
          article: 'text-[#1c170e]',
          footnote: 'text-[#4c4230]',
          footerText: 'text-[#5c513d]',
          footerBtn: 'text-[#7c5607]',
        }
      : paperTheme === 'paper_white'
      ? {
          outerBg: 'bg-[#e5e7eb]',
          card: 'bg-white border-[#cbd5e1] text-[#111827]',
          headerTitle: 'text-[#1e3a8a]',
          headerSub: 'text-[#4b5563]',
          divider: 'border-[#e2e8f0]',
          article: 'text-[#0f172a]',
          footnote: 'text-[#374151]',
          footerText: 'text-[#4b5563]',
          footerBtn: 'text-[#1d4ed8]',
        }
      : {
          outerBg: 'bg-[#090a0e]',
          card: 'bg-[#111218] border-[#252733] text-gray-100',
          headerTitle: 'text-[#ffd700]',
          headerSub: 'text-gray-300',
          divider: 'border-[#242634]',
          article: 'text-gray-100',
          footnote: 'text-gray-400',
          footerText: 'text-gray-400',
          footerBtn: 'text-[#d4af37]',
        };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0d0e13] text-gray-200 overflow-hidden select-text">
      {/* Reader Top Info & Navigation Bar */}
      <div className="bg-[#15161e] border-b border-[#2b2d3b] px-3 sm:px-4 py-2 space-y-2 no-print">
        {/* Row 1: Book Title, TOC Toggle, In-Book Search, Export & Dual View */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {hasSearchResults && onBackToSearch && (
              <button
                type="button"
                onClick={onBackToSearch}
                className="px-2.5 py-1 bg-[#232532] hover:bg-[#2e3142] text-[#ffd700] border border-[#d4af37]/40 rounded flex items-center gap-1 font-semibold transition shrink-0 whitespace-nowrap"
                title="الرجوع إلى شاشة البحث الشامل"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة للنتائج</span>
              </button>
            )}

            {/* Toggle Internal Book TOC */}
            {!compactMode && (
              <button
                type="button"
                onClick={() => setShowToc((prev) => !prev)}
                className={`px-2.5 py-1 rounded border flex items-center gap-1.5 font-semibold transition shrink-0 whitespace-nowrap ${
                  showToc
                    ? 'bg-[#2a2414] text-[#ffd700] border-[#d4af37]/60'
                    : 'bg-[#1c1d27] text-gray-300 hover:text-white border-[#303344]'
                }`}
                title="إظهار / إخفاء فهرس موضوعات هذا الكتاب"
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>فهرس الكتاب ({tocEntries.length})</span>
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0 flex-1">
              <BookOpen className="w-4 h-4 text-[#ffd700] shrink-0 hidden sm:block" />
              <div className="min-w-0 truncate">
                <h2 className="font-bold text-[#f5ecd0] text-xs sm:text-sm truncate">
                  {book.title}
                </h2>
                <span className="text-[11px] text-gray-400 truncate block">
                  {book.author} {book.publisher ? `· ${book.publisher}` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Right Controls: In-book Search + Dual Screen + Export + Info */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Quick Search Inside Active Book */}
            <div className="flex items-center bg-[#0b0c10] border border-[#2d3040] focus-within:border-[#d4af37] rounded px-2 py-0.5 gap-1">
              <Search className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
              <input
                type="text"
                value={inBookSearch}
                onChange={(e) => setInBookSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && inBookHits.length > 0) {
                    jumpToNextHit();
                  }
                }}
                placeholder="بحث داخل الكتاب..."
                className="bg-transparent text-[11px] text-gray-100 placeholder-gray-500 outline-none w-28 sm:w-36"
              />
              {inBookSearch.trim() && (
                <div className="flex items-center gap-0.5 text-[10px] font-mono tabular-nums text-[#ffd700]">
                  <span>
                    {inBookHits.length > 0
                      ? `${activeHitIdx + 1}/${inBookHits.length}`
                      : '0'}
                  </span>
                  <button
                    type="button"
                    onClick={jumpToPrevHit}
                    disabled={inBookHits.length === 0}
                    className="p-0.5 hover:bg-[#232534] rounded disabled:opacity-30"
                    title="الموضع السابق داخل الكتاب"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={jumpToNextHit}
                    disabled={inBookHits.length === 0}
                    className="p-0.5 hover:bg-[#232534] rounded disabled:opacity-30"
                    title="الموضع التالي داخل الكتاب"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {(book.hasPdfBinary || book.pdfDataUrl) && (
              <button
                type="button"
                onClick={() => setShowPdfView((prev) => !prev)}
                className={`shamela-toolbar-btn text-xs py-1 px-2 whitespace-nowrap ${
                  showPdfView ? 'active' : ''
                }`}
                title="التبديل بين النص المفهرس ومعاينة صفحات PDF الأصلية"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{showPdfView ? 'عرض النص' : 'ملف PDF'}</span>
              </button>
            )}

            {onToggleDualView && (
              <button
                type="button"
                onClick={onToggleDualView}
                className="shamela-toolbar-btn text-xs py-1 px-2 text-[#ffd700] whitespace-nowrap"
                title="فتح شاشتين متطابقتين للمقارنة"
              >
                <Columns className="w-3.5 h-3.5" />
                <span className="hidden md:inline">شاشتان</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleDownloadBook('txt')}
              className="shamela-toolbar-btn text-xs py-1 px-2 whitespace-nowrap"
              title="تصدير الكتاب كاملاً كملف نصي TXT"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden xl:inline">تصدير</span>
            </button>

            <button
              type="button"
              onClick={onOpenBookInfo}
              className="shamela-toolbar-btn text-xs py-1 px-2 whitespace-nowrap"
              title="بطاقة وتعديل بيانات الكتاب"
            >
              <Info className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden md:inline">بطاقة الكتاب</span>
            </button>
          </div>
        </div>

        {/* Row 2: Authentic Shamela Page Navigation + Typography + Reading Paper Theme */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#20222d] text-xs">
          {/* Classic Shamela Navigation Cluster: First | Prev | Page Num | Next | Last + Chapter Jump */}
          <div className="flex items-center gap-1 flex-wrap">
            <div className="flex items-center gap-0.5 bg-[#0b0c10] p-0.5 rounded-md border border-[#262836]">
              <button
                type="button"
                onClick={() => updatePage(1)}
                disabled={currentPageNum <= 1}
                className="p-1.5 rounded text-gray-300 hover:bg-[#1e202c] hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed"
                title="أول صفحة في الكتاب"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={goToPrevPage}
                disabled={currentPageNum <= 1}
                className="px-2 py-1 rounded transition flex items-center gap-1 font-medium text-gray-200 hover:bg-[#1e202c] hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed whitespace-nowrap"
                title="الصفحة السابقة (السهم الأيمن)"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابقة</span>
              </button>

              <div className="flex items-center gap-1 px-1.5">
                <span className="text-gray-400 text-[11px]">ص</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={currentPageNum}
                  aria-label="رقم الصفحة الحالية"
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!Number.isNaN(val) && val >= 1 && val <= totalPages) {
                      updatePage(val);
                    }
                  }}
                  className="w-12 bg-[#171822] border border-[#3b3d4f] text-[#ffd700] font-mono tabular-nums text-center py-0.5 rounded outline-none focus:border-[#d4af37]"
                />
                <span className="text-gray-400 font-mono tabular-nums text-[11px] whitespace-nowrap">
                  / {totalPages}
                </span>
              </div>

              <button
                type="button"
                onClick={goToNextPage}
                disabled={currentPageNum >= totalPages}
                className="px-2 py-1 rounded transition flex items-center gap-1 font-medium text-gray-200 hover:bg-[#1e202c] hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed whitespace-nowrap"
                title="الصفحة التالية (السهم الأيسر)"
              >
                <span>التالية</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updatePage(totalPages)}
                disabled={currentPageNum >= totalPages}
                className="p-1.5 rounded text-gray-300 hover:bg-[#1e202c] hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed"
                title="آخر صفحة في الكتاب"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {tocEntries.length > 1 && (
              <div className="hidden xl:flex items-center gap-1 bg-[#0b0c10] p-0.5 rounded-md border border-[#262836]">
                <button
                  type="button"
                  onClick={goToPrevChapter}
                  disabled={currentTocIndex <= 0 && currentPageNum <= tocEntries[0].pageNumber}
                  className="px-2 py-1 text-[11px] text-gray-300 hover:text-[#ffd700] disabled:text-gray-600 rounded hover:bg-[#1e202c] whitespace-nowrap"
                  title="الانتقال إلى العنوان السابق في الفهرس"
                >
                  الباب السابق
                </button>
                <button
                  type="button"
                  onClick={goToNextChapter}
                  disabled={currentTocIndex >= tocEntries.length - 1}
                  className="px-2 py-1 text-[11px] text-gray-300 hover:text-[#ffd700] disabled:text-gray-600 rounded hover:bg-[#1e202c] whitespace-nowrap"
                  title="الانتقال إلى العنوان التالي في الفهرس"
                >
                  الباب التالي
                </button>
              </div>
            )}
          </div>

          {/* Page Slider */}
          {!compactMode && (
            <div className="hidden 2xl:flex items-center gap-2 flex-1 max-w-xs px-2">
              <span className="text-[10px] text-gray-500 font-mono">1</span>
              <input
                type="range"
                min={1}
                max={totalPages}
                value={currentPageNum}
                aria-label="شريط التنقل السريع بين الصفحات"
                onChange={(e) => updatePage(parseInt(e.target.value, 10))}
                className="w-full accent-[#d4af37] cursor-pointer"
              />
              <span className="text-[10px] text-gray-500 font-mono">{totalPages}</span>
            </div>
          )}

          {/* Reading Appearance, Tashkeel, Bookmark, Note, Copy */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Paper Theme Selector (Shamela Cream / Dark Gold / Crisp White) */}
            <div className="flex items-center gap-0.5 bg-[#0b0c10] p-0.5 rounded border border-[#262836]">
              <button
                type="button"
                onClick={() => setPaperTheme('dark_gold')}
                className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 whitespace-nowrap ${
                  paperTheme === 'dark_gold'
                    ? 'bg-[#2b2716] text-[#ffd700] font-bold border border-[#d4af37]/40'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
                title="النمط الليلي الذهبي"
              >
                <Moon className="w-3 h-3" />
                <span>ليلي</span>
              </button>
              <button
                type="button"
                onClick={() => setPaperTheme('shamela_cream')}
                className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 whitespace-nowrap ${
                  paperTheme === 'shamela_cream'
                    ? 'bg-[#f3e6c3] text-[#3a2804] font-bold border border-[#d4af37]'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
                title="نمط ورق المكتبة الشاملة الدافئ"
              >
                <ScrollText className="w-3 h-3" />
                <span>ورق الشاملة</span>
              </button>
              <button
                type="button"
                onClick={() => setPaperTheme('paper_white')}
                className={`px-2 py-0.5 rounded text-[11px] flex items-center gap-1 whitespace-nowrap ${
                  paperTheme === 'paper_white'
                    ? 'bg-white text-slate-900 font-bold border border-slate-300'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
                title="نمط الورق الأبيض الكلاسيكي"
              >
                <Sun className="w-3 h-3" />
                <span>أبيض</span>
              </button>
            </div>

            {/* Tashkeel Toggle */}
            <button
              type="button"
              onClick={toggleTashkeel}
              className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 transition whitespace-nowrap ${
                hideTashkeel
                  ? 'bg-[#2b2716] text-[#ffd700] border-[#d4af37]/60'
                  : 'bg-[#181922] text-gray-300 hover:text-white border-[#2b2d3d]'
              }`}
              title={hideTashkeel ? 'إظهار التشكيل والحركات' : 'تجريد النص من التشكيل والحركات'}
            >
              <Sparkles className="w-3 h-3" />
              <span>{hideTashkeel ? 'بلا تشكيل' : 'بالتشكيل'}</span>
            </button>

            {/* Font Family */}
            <div className="hidden sm:flex items-center gap-0.5 bg-[#0b0c10] p-0.5 rounded border border-[#262836]">
              <button
                type="button"
                onClick={() => setFontFamily('amiri')}
                className={`px-2 py-0.5 rounded text-[11px] font-amiri ${
                  fontFamily === 'amiri'
                    ? 'bg-[#2b2716] text-[#ffd700] font-bold border border-[#d4af37]/40'
                    : 'text-gray-400'
                }`}
              >
                أميري
              </button>
              <button
                type="button"
                onClick={() => setFontFamily('scheherazade')}
                className={`px-2 py-0.5 rounded text-[11px] font-scheherazade ${
                  fontFamily === 'scheherazade'
                    ? 'bg-[#2b2716] text-[#ffd700] font-bold border border-[#d4af37]/40'
                    : 'text-gray-400'
                }`}
              >
                شهرزاد
              </button>
              <button
                type="button"
                onClick={() => setFontFamily('cairo')}
                className={`px-2 py-0.5 rounded text-[11px] font-cairo ${
                  fontFamily === 'cairo'
                    ? 'bg-[#2b2716] text-[#ffd700] font-bold border border-[#d4af37]/40'
                    : 'text-gray-400'
                }`}
              >
                القاهرة
              </button>
            </div>

            {/* Font Size */}
            <div className="flex items-center gap-0.5 bg-[#0b0c10] p-0.5 rounded border border-[#262836]">
              <button
                type="button"
                onClick={() => setFontSize((prev) => Math.max(13, prev - 1))}
                className="p-1 hover:bg-[#1a1b24] text-gray-300 rounded"
                title="تصغير الخط"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums px-1 text-gray-300">
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => setFontSize((prev) => Math.min(34, prev + 1))}
                className="p-1 hover:bg-[#1a1b24] text-gray-300 rounded"
                title="تكبير الخط"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bookmark */}
            <button
              type="button"
              onClick={() =>
                onToggleBookmark(book.id, currentPageNum, currentPage.text.slice(0, 80))
              }
              className={`p-1.5 rounded border transition flex items-center gap-1 whitespace-nowrap ${
                isBookmarked
                  ? 'bg-amber-500/20 text-[#ffd700] border-amber-500/60 font-semibold'
                  : 'bg-[#181922] text-gray-300 hover:text-white border-[#2b2d3d]'
              }`}
              title={isBookmarked ? 'إزالة من المفضلة' : 'إضافة الصفحة للمفضلة'}
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{isBookmarked ? 'محفوظة' : 'مفضلة'}</span>
            </button>

            {/* Note / Hashiyah */}
            <button
              type="button"
              onClick={() => setShowNoteEditor((prev) => !prev)}
              className={`p-1.5 rounded border transition flex items-center gap-1 whitespace-nowrap ${
                pageNoteText.trim()
                  ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/60'
                  : 'bg-[#181922] text-gray-300 hover:text-white border-[#2b2d3d]'
              }`}
              title="تدوين تعليق أو حاشية على هذه الصفحة"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {pageNoteText.trim() ? 'حاشية ✓' : 'حاشية'}
              </span>
            </button>

            {/* Copy Citation */}
            <button
              type="button"
              onClick={handleCopyPageCitation}
              className="p-1.5 rounded bg-[#1e202c] hover:bg-[#282a3a] text-gray-200 hover:text-[#ffd700] border border-[#303344] transition flex items-center gap-1 whitespace-nowrap"
              title="نسخ الصفحة مع التوثيق والعزو"
            >
              {copyFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">نُسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#d4af37]" />
                  <span>نسخ</span>
                </>
              )}
            </button>

            {/* Print Page */}
            <button
              type="button"
              onClick={() => window.print()}
              className="p-1.5 rounded bg-[#181922] hover:bg-[#242634] text-gray-300 hover:text-white border border-[#2b2d3d] transition hidden sm:inline-flex"
              title="طباعة الصفحة الحالية"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Researcher Note Editor */}
      {showNoteEditor && (
        <div className="bg-[#14151f] border-b border-[#2d2f40] p-3 text-xs space-y-2 no-print">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#e6c875] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#ffd700]" />
              تعليق وحاشية الباحث على صفحة {currentPageNum}:
            </span>
            <button
              type="button"
              onClick={() => setShowNoteEditor(false)}
              className="text-gray-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          <textarea
            value={pageNoteText}
            onChange={(e) => setPageNoteText(e.target.value)}
            placeholder="دوّن هنا المبدأ القضائي أو الإحالة القانونية أو تعليقك الشخصي..."
            className="w-full bg-[#0a0b0f] border border-[#2b2d3d] focus:border-[#d4af37] rounded p-2 text-gray-100 outline-none text-xs h-20"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setPageNoteText('');
                onSaveNote(book.id, currentPageNum, '');
                setShowNoteEditor(false);
              }}
              className="px-2 py-1 text-gray-400 hover:text-red-400"
            >
              حذف الحاشية
            </button>
            <button
              type="button"
              onClick={handleSavePageNote}
              className="px-4 py-1 bg-[#d4af37] text-black font-bold rounded hover:bg-[#ffd700] transition"
            >
              حفظ الحاشية
            </button>
          </div>
        </div>
      )}

      {/* Authentic Split Book Window: Right = Book TOC Tree | Left = Book Page Canvas */}
      <div className="flex-1 flex overflow-hidden">
        {/* Internal Book Table of Contents Tree (شجرة موضوعات الكتاب) */}
        {showToc && !compactMode && (
          <div className="w-64 lg:w-72 shrink-0 bg-[#12131a] border-l border-[#272936] flex flex-col overflow-hidden no-print">
            <div className="p-2.5 border-b border-[#252734] bg-[#161720] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#ffd700]">
                <span className="flex items-center gap-1.5">
                  <ListTree className="w-4 h-4" />
                  فهرس موضوعات الكتاب
                </span>
                <span className="text-[11px] font-mono tabular-nums text-gray-400">
                  {tocEntries.length}
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  value={tocFilter}
                  onChange={(e) => setTocFilter(e.target.value)}
                  placeholder="بحث في العناوين..."
                  className="w-full bg-[#0b0c10] border border-[#2b2d3b] focus:border-[#d4af37] text-[11px] text-gray-200 pr-7 pl-2 py-1 rounded outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 text-xs">
              {filteredToc.length === 0 ? (
                <div className="p-4 text-center text-[11px] text-gray-500 space-y-2">
                  <p>لم يتم رصد عناوين فصول فرعية في هذا الكتاب.</p>
                  <p className="text-[10px]">يمكنك التصفح عبر أرقام الصفحات.</p>
                </div>
              ) : (
                filteredToc.map((entry) => {
                  const isCurrent = entry.id === activeTocId;
                  const indentClass =
                    entry.level === 1
                      ? 'pr-2 font-bold'
                      : entry.level === 2
                      ? 'pr-4 font-semibold'
                      : 'pr-6 font-normal';

                  return (
                    <button
                      type="button"
                      key={entry.id}
                      onClick={() => updatePage(entry.pageNumber)}
                      className={`w-full text-right py-1.5 pl-2 rounded flex items-center justify-between gap-2 transition ${indentClass} ${
                        isCurrent
                          ? 'bg-[#2c2512] text-[#ffd700] border border-[#d4af37]/50'
                          : 'text-gray-300 hover:bg-[#1a1b24] hover:text-white'
                      }`}
                    >
                      <span className="truncate">{entry.title}</span>
                      <span className="text-[10px] font-mono tabular-nums text-gray-500 shrink-0">
                        {entry.pageNumber}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Main Book Reading Canvas OR PDF Viewer */}
        {showPdfView && book.hasPdfBinary ? (
          <div className={`flex-1 overflow-auto p-4 sm:p-6 flex flex-col items-center gap-3 ${paperStyles.outerBg}`}>
            {pdfRenderLoading && (
              <div className="flex items-center gap-2 text-xs text-[#ffd700] bg-[#161720] px-3 py-1.5 rounded-lg border border-[#d4af37]/40">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري عرض الصفحة {currentPageNum} من ملف PDF الأصلي...</span>
              </div>
            )}
            {pdfRenderError ? (
              <div className="max-w-lg w-full bg-red-950/40 border border-red-500/50 text-red-200 rounded-xl p-4 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pdfRenderError}</span>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-2xl border border-[#2d2f3e] p-1 max-w-full overflow-x-auto">
                <canvas ref={pdfCanvasRef} data-testid="pdf-page-canvas" className="block mx-auto" />
              </div>
            )}
          </div>
        ) : showPdfView && book.pdfDataUrl ? (
          <div className="flex-1 bg-[#181920] flex flex-col">
            <iframe
              src={book.pdfDataUrl}
              title={book.title}
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div
            className={`flex-1 overflow-y-auto p-4 sm:p-8 pb-16 sm:pb-20 flex justify-center transition-colors ${paperStyles.outerBg}`}
          >
            <div
              className={`w-full max-w-4xl border rounded-lg p-6 sm:p-10 mb-6 shadow-xl space-y-5 self-start ${paperStyles.card}`}
            >
              {/* Scholarly Shamela Page Header */}
              <div
                className={`border-b pb-3.5 flex flex-wrap items-center justify-between text-xs gap-2 ${paperStyles.divider}`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className={`font-bold text-sm ${paperStyles.headerTitle}`}>
                    {book.title}
                  </div>
                  {currentPage.chapterTitle && (
                    <div className={`font-medium ${paperStyles.headerSub}`}>
                      {currentPage.chapterTitle}
                    </div>
                  )}
                </div>
                <div className="text-left font-mono tabular-nums shrink-0">
                  <span className={paperStyles.headerSub}>الجزء ١ · </span>
                  <strong className={`text-sm ${paperStyles.headerTitle}`}>
                    ص: {currentPageNum}
                  </strong>
                </div>
              </div>

              {/* Book Body (المتن) */}
              <article
                className={`leading-[2.1] whitespace-pre-wrap transition-all text-justify ${
                  paperStyles.article
                } ${
                  fontFamily === 'amiri'
                    ? 'font-amiri'
                    : fontFamily === 'scheherazade'
                    ? 'font-scheherazade'
                    : 'font-cairo'
                }`}
                style={{ fontSize: `${fontSize}px` }}
                dir="rtl"
              >
                {renderHighlightedContent(mainText)}
              </article>

              {/* Shamela Footnotes / Researcher Margin Section (الهامش والحاشية) */}
              {(footnotes.length > 0 || pageNoteText.trim()) && (
                <div className={`pt-4 mt-6 border-t ${paperStyles.divider} space-y-2`}>
                  <div className={`text-xs font-mono ${paperStyles.footnote}`}>
                    ـــــــــــــــــــــــــــــ
                  </div>
                  {footnotes.map((fn, idx) => (
                    <p
                      key={idx}
                      className={`text-xs sm:text-sm font-amiri leading-relaxed ${paperStyles.footnote}`}
                    >
                      {hideTashkeel ? removeTashkeel(fn) : fn}
                    </p>
                  ))}
                  {pageNoteText.trim() && (
                    <div className={`text-xs leading-relaxed pt-1 ${paperStyles.footnote}`}>
                      <strong>[حاشية الباحث]: </strong>
                      {pageNoteText}
                    </div>
                  )}
                </div>
              )}

              {/* Scholarly Page Footer */}
              <div
                className={`border-t pt-3.5 mt-6 flex flex-wrap items-center justify-between text-[11px] gap-2 ${paperStyles.divider} ${paperStyles.footerText}`}
              >
                <div>
                  المؤلف: {book.author} · {book.publisher || 'طبعة معتمدة'} ({book.year || '—'})
                </div>
                <div className="flex items-center gap-3 no-print">
                  <button
                    type="button"
                    onClick={() => handleDownloadBook('doc')}
                    className={`${paperStyles.footerBtn} hover:underline flex items-center gap-1 font-medium`}
                  >
                    <FileDown className="w-3 h-3" />
                    تصدير Word
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPageCitation}
                    className={`${paperStyles.footerBtn} hover:underline flex items-center gap-1 font-medium`}
                  >
                    <Copy className="w-3 h-3" />
                    نسخ مع التوثيق
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
