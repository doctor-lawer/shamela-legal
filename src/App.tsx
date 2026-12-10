/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { StorageService } from './services/storage';
import {
  LegalBranch,
  LegalBook,
  LegalBookmark,
  LegalNote,
  SearchHistoryItem,
  GlowingTheme,
  OpenBookTab,
  ReaderPaperTheme,
} from './types/library';
import { AgendaData } from './types/agenda';
import { buildInitialAgendaData } from './data/initialAgendaData';
import { getDeadlineUrgency, getTodayISO } from './utils/agendaUtils';
import { exportBookAsText, exportBookAsHtmlDoc } from './utils/shamelaUtils';
import { ShamelaHeader } from './components/ShamelaHeader';
import { ShamelaToolbar, ActiveView } from './components/ShamelaToolbar';
import { ShamelaTabsBar } from './components/ShamelaTabsBar';
import { ShamelaStatusBar } from './components/ShamelaStatusBar';
import { ScientificIndexSidebar } from './components/ScientificIndexSidebar';
import { AdvancedSearchPanel } from './components/AdvancedSearchPanel';
import { BookReader } from './components/BookReader';
import { DualBookReader } from './components/DualBookReader';
import { JudicialAgendaPanel } from './components/JudicialAgendaPanel';
import { AddBookModal } from './components/AddBookModal';
import { BranchManagerModal } from './components/BranchManagerModal';
import { BookmarksNotesDrawer } from './components/BookmarksNotesDrawer';
import { DatabaseBackupModal } from './components/DatabaseBackupModal';
import { BookInfoModal } from './components/BookInfoModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { Loader2, CheckCircle, AlertCircle, X } from 'lucide-react';

export default function App() {
  const [branches, setBranches] = useState<LegalBranch[]>([]);
  const [books, setBooks] = useState<LegalBook[]>([]);
  const [activeBookId, setActiveBookId] = useState<string>('');
  const [activePageNumber, setActivePageNumber] = useState<number>(1);
  const [activeView, setActiveView] = useState<ActiveView>('search');
  const [openBookTabs, setOpenBookTabs] = useState<OpenBookTab[]>(() => {
    try {
      const saved = localStorage.getItem('shamela_open_tabs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [readingPositions, setReadingPositions] = useState<Record<string, number>>(() =>
    StorageService.getReadingPositions()
  );

  const [showSidebar, setShowSidebar] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768;
    }
    return true;
  });
  const [currentTheme, setCurrentTheme] = useState<GlowingTheme>('gold');
  const [hideTashkeel, setHideTashkeel] = useState<boolean>(() =>
    StorageService.getReaderPrefs().hideTashkeel
  );
  const [paperTheme, setPaperTheme] = useState<ReaderPaperTheme>(() =>
    StorageService.getReaderPrefs().paperTheme
  );

  const [bookmarks, setBookmarks] = useState<LegalBookmark[]>([]);
  const [notes, setNotes] = useState<LegalNote[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [highlightSearchTerm, setHighlightSearchTerm] = useState<string>('');
  const [hasSearchState, setHasSearchState] = useState<boolean>(false);
  const [agenda, setAgenda] = useState<AgendaData>(() => buildInitialAgendaData());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modals
  const [isAddBookOpen, setIsAddBookOpen] = useState(false);
  const [isBranchManagerOpen, setIsBranchManagerOpen] = useState(false);
  const [isBookmarksDrawerOpen, setIsBookmarksDrawerOpen] = useState(false);
  const [isDatabaseModalOpen, setIsDatabaseModalOpen] = useState(false);
  const [isBookInfoOpen, setIsBookInfoOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!statusNotice) return;
    const t = setTimeout(() => setStatusNotice(null), 5000);
    return () => clearTimeout(t);
  }, [statusNotice]);

  // PWA install
  const { isInstallable, install } = usePWAInstall();

  // Persist open tabs
  useEffect(() => {
    try {
      localStorage.setItem('shamela_open_tabs', JSON.stringify(openBookTabs));
    } catch {}
  }, [openBookTabs]);

  // Load initial data from StorageService (IndexedDB)
  useEffect(() => {
    async function loadData() {
      try {
        const [
          loadedBranches,
          loadedBooks,
          loadedBookmarks,
          loadedNotes,
          loadedHistory,
          loadedAgenda,
        ] = await Promise.all([
          StorageService.getBranches(),
          StorageService.getBooks(),
          StorageService.getBookmarks(),
          StorageService.getNotes(),
          StorageService.getSearchHistory(),
          StorageService.getAgenda(),
        ]);

        setBranches(loadedBranches);
        setBooks(loadedBooks);
        setBookmarks(loadedBookmarks);
        setNotes(loadedNotes);
        setSearchHistory(loadedHistory);
        setAgenda(loadedAgenda);
        setCurrentTheme(StorageService.getTheme());

        if (loadedBooks.length > 0) {
          setActiveBookId((prev) => prev || loadedBooks[0].id);
        }
      } catch (err) {
        console.error('Failed to load initial library database:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleUpdateAgenda = async (nextAgenda: AgendaData) => {
    setAgenda(nextAgenda);
    await StorageService.saveAgenda(nextAgenda);
  };

  const agendaAlertCount = useMemo(() => {
    const today = getTodayISO();
    const todaySess = agenda.sessions.filter(
      (s) =>
        s.sessionDate === today &&
        (s.status === 'قادمة' || s.status === 'محجوزة للحكم')
    ).length;
    const urgentDl = agenda.deadlines.filter((d) => {
      if (d.completed) return false;
      const u = getDeadlineUrgency(d, today);
      return u.level === 'overdue' || u.level === 'today' || u.level === 'urgent';
    }).length;
    return todaySess + urgentDl;
  }, [agenda]);

  const totalIndexedPages = useMemo(
    () => books.reduce((sum, b) => sum + (b.pages?.length || b.totalPages || 0), 0),
    [books]
  );

  // Auto-collapse sidebar if viewport shrinks to mobile width
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768) {
        setShowSidebar(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleViewChange = (nextView: ActiveView) => {
    setActiveView(nextView);
    if (nextView === 'agenda') {
      setShowSidebar(false);
    } else if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setShowSidebar(true);
    }
  };

  const handleThemeChange = (theme: GlowingTheme) => {
    setCurrentTheme(theme);
    StorageService.setTheme(theme);
  };

  const handleToggleTashkeel = () => {
    setHideTashkeel((prev) => {
      const next = !prev;
      const prefs = StorageService.getReaderPrefs();
      StorageService.saveReaderPrefs({ ...prefs, hideTashkeel: next });
      return next;
    });
  };

  const handlePaperThemeChange = (theme: ReaderPaperTheme) => {
    setPaperTheme(theme);
    const prefs = StorageService.getReaderPrefs();
    StorageService.saveReaderPrefs({ ...prefs, paperTheme: theme });
  };

  const activeBook = books.find((b) => b.id === activeBookId) || books[0];
  const activeBranch = branches.find((b) => b.id === activeBook?.branchId);

  // Open or focus a book in a Shamela Tab
  const openBookInTab = (
    bookId: string,
    pageNumber: number = 1,
    searchTerm: string = ''
  ) => {
    setActiveBookId(bookId);
    setActivePageNumber(pageNumber);
    setHighlightSearchTerm(searchTerm);
    setActiveView('reader');

    setOpenBookTabs((prev) => {
      const existing = prev.find((t) => t.bookId === bookId);
      if (existing) {
        return prev.map((t) =>
          t.bookId === bookId
            ? { ...t, pageNumber, searchTerm: searchTerm || t.searchTerm }
            : t
        );
      }
      return [...prev, { bookId, pageNumber, searchTerm }];
    });

    StorageService.saveReadingPosition(bookId, pageNumber);
    setReadingPositions((prev) => ({ ...prev, [bookId]: pageNumber }));
  };

  const handleSelectBook = (book: LegalBook, pageNumber: number = 1) => {
    openBookInTab(book.id, pageNumber, '');
  };

  const handleSelectBookTab = (bookId: string) => {
    const tab = openBookTabs.find((t) => t.bookId === bookId);
    const pageNum = tab?.pageNumber || readingPositions[bookId] || 1;
    setActiveBookId(bookId);
    setActivePageNumber(pageNum);
    setHighlightSearchTerm(tab?.searchTerm || '');
    setActiveView('reader');
  };

  const handleCloseBookTab = (bookId: string) => {
    setOpenBookTabs((prev) => {
      const remaining = prev.filter((t) => t.bookId !== bookId);
      if (activeBookId === bookId && activeView === 'reader') {
        if (remaining.length > 0) {
          const fallback = remaining[remaining.length - 1];
          setActiveBookId(fallback.bookId);
          setActivePageNumber(fallback.pageNumber);
        } else {
          setActiveView('search');
        }
      }
      return remaining;
    });
  };

  const handleCloseAllBookTabs = () => {
    setOpenBookTabs([]);
    if (activeView === 'reader') {
      setActiveView('search');
    }
  };

  const handleReaderPageChange = (bookId: string, pageNumber: number) => {
    setActivePageNumber(pageNumber);
    StorageService.saveReadingPosition(bookId, pageNumber);
    setReadingPositions((prev) => ({ ...prev, [bookId]: pageNumber }));
    setOpenBookTabs((prev) =>
      prev.map((t) => (t.bookId === bookId ? { ...t, pageNumber } : t))
    );
  };

  const handleNavigateFromSearch = (
    bookId: string,
    pageNumber: number,
    searchTerm?: string
  ) => {
    setHasSearchState(true);
    openBookInTab(bookId, pageNumber, searchTerm || '');
  };

  const handleAddBook = async (newBook: LegalBook) => {
    await StorageService.addBook(newBook);
    const updated = await StorageService.getBooks();
    if (!updated.some((b) => b.id === newBook.id)) {
      throw new Error('تعذر التحقق من حفظ الكتاب في قاعدة البيانات');
    }
    setBooks(updated);
    openBookInTab(newBook.id, 1, '');
    setStatusNotice({
      type: 'success',
      text: `تم حفظ "${newBook.title}" وفهرسته في المكتبة بنجاح (إجمالي الكتب: ${updated.length}).`,
    });
  };

  const handleAddBooks = async (
    newBooks: LegalBook[],
    newBranches?: LegalBranch[]
  ) => {
    if (newBooks.length === 0) return;
    if (newBranches && newBranches.length > 0) {
      const existingIds = new Set(branches.map((b) => b.id));
      const mergedBranches = [
        ...branches,
        ...newBranches.filter((b) => !existingIds.has(b.id)),
      ];
      await StorageService.saveBranches(mergedBranches);
      setBranches(mergedBranches);
    }
    const updated = await StorageService.addBooks(newBooks);
    const verified = await StorageService.getBooks();
    const finalBooks = verified.length >= updated.length ? verified : updated;
    const missingCount = newBooks.filter(
      (nb) => !finalBooks.some((b) => b.id === nb.id)
    ).length;
    if (missingCount === newBooks.length) {
      throw new Error('لم يتم حفظ الكتب الجديدة في قاعدة البيانات المحلية');
    }
    setBooks(finalBooks);
    openBookInTab(newBooks[0].id, 1, '');
    setStatusNotice({
      type: 'success',
      text: `تمت إضافة وحفظ ${newBooks.length - missingCount} كتاب بنجاح في قاعدة البيانات والبحث (إجمالي المكتبة: ${finalBooks.length} كتاب).`,
    });
  };

  const handleUpdateBook = async (updatedBook: LegalBook) => {
    await StorageService.updateBook(updatedBook);
    const updated = await StorageService.getBooks();
    setBooks(updated);
  };

  const handleDeleteBook = async (bookId: string) => {
    await StorageService.deleteBook(bookId);
    const updated = await StorageService.getBooks();
    setBooks(updated);
    handleCloseBookTab(bookId);
    if (activeBookId === bookId && updated.length > 0) {
      setActiveBookId(updated[0].id);
      setActivePageNumber(1);
    }
  };

  const handleSaveBranches = async (updatedBranches: LegalBranch[]) => {
    await StorageService.saveBranches(updatedBranches);
    setBranches(updatedBranches);
  };

  const handleToggleBookmark = async (
    bookId: string,
    pageNumber: number,
    snippet: string
  ) => {
    const existing = bookmarks.find(
      (b) => b.bookId === bookId && b.pageNumber === pageNumber
    );
    if (existing) {
      await StorageService.deleteBookmark(existing.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
    } else {
      const targetBook = books.find((b) => b.id === bookId);
      const newBookmark: LegalBookmark = {
        id: `bm-${Date.now()}`,
        bookId,
        bookTitle: targetBook?.title || 'كتاب قانوني',
        pageNumber,
        snippet,
        createdAt: Date.now(),
      };
      await StorageService.saveBookmark(newBookmark);
      setBookmarks((prev) => [newBookmark, ...prev]);
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    await StorageService.deleteBookmark(id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleSaveNote = async (
    bookId: string,
    pageNumber: number,
    noteContent: string
  ) => {
    const targetBook = books.find((b) => b.id === bookId);
    const existing = notes.find(
      (n) => n.bookId === bookId && n.pageNumber === pageNumber
    );

    if (!noteContent.trim() && existing) {
      await StorageService.deleteNote(existing.id);
      setNotes((prev) => prev.filter((n) => n.id !== existing.id));
      return;
    }

    const noteToSave: LegalNote = {
      id: existing ? existing.id : `note-${Date.now()}`,
      bookId,
      bookTitle: targetBook?.title || 'كتاب قانوني',
      pageNumber,
      content: noteContent,
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now(),
    };
    await StorageService.saveNote(noteToSave);
    setNotes((prev) => [noteToSave, ...prev.filter((n) => n.id !== noteToSave.id)]);
  };

  const handleDeleteNote = async (id: string) => {
    await StorageService.deleteNote(id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleSaveSearchHistory = async (
    query: string,
    mode: any,
    count: number
  ) => {
    const item: SearchHistoryItem = {
      id: `sh-${Date.now()}`,
      query,
      mode,
      resultsCount: count,
      timestamp: Date.now(),
    };
    await StorageService.addSearchHistory(item);
    setSearchHistory((prev) =>
      [item, ...prev.filter((h) => h.query !== query)].slice(0, 30)
    );
  };

  const handleClearSearchHistory = async () => {
    await StorageService.clearSearchHistory();
    setSearchHistory([]);
  };

  const handleDatabaseRestored = async (
    restoredBranches: LegalBranch[],
    restoredBooks: LegalBook[]
  ) => {
    setBranches(restoredBranches);
    setBooks(restoredBooks);
    if (restoredBooks.length > 0) {
      setActiveBookId(restoredBooks[0].id);
      setActivePageNumber(1);
    }
    const restoredAgenda = await StorageService.getAgenda();
    setAgenda(restoredAgenda);
  };

  const handleResetDefaults = async () => {
    if (confirm('هل تريد استعادة الكتب والفروع القانونية الافتراضية؟')) {
      const { branches: dBranches, books: dBooks } =
        await StorageService.resetToDefault();
      handleDatabaseRestored(dBranches, dBooks);
      setOpenBookTabs([]);
    }
  };

  const handleExportActiveBook = (format: 'txt' | 'doc') => {
    if (!activeBook) return;
    const brName = activeBranch?.name || 'القانون';
    const content =
      format === 'txt'
        ? exportBookAsText(activeBook, brName)
        : exportBookAsHtmlDoc(activeBook, brName);
    const mime =
      format === 'txt'
        ? 'text/plain;charset=utf-8'
        : 'application/msword;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBook.title.replace(/[\\/:*?"<>|]/g, '_')}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const glowingBorderClass =
    currentTheme === 'gold'
      ? 'border-glow-gold'
      : currentTheme === 'crimson'
      ? 'border-glow-crimson'
      : 'border-glow-white';

  if (isLoading) {
    return (
      <div className="w-screen h-screen bg-[#0b0c10] flex flex-col items-center justify-center gap-3 text-[#d4af37]">
        <Loader2 className="w-10 h-10 animate-spin" />
        <p className="text-sm font-bold tracking-wide">
          جاري فتح المكتبة القانونية الشاملة...
        </p>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-[#0b0c10] text-[#e5e5e7] flex flex-col overflow-hidden font-sans print:h-auto print:overflow-visible print:bg-white print:text-black">
      {/* 1. Shamela Header & Menu Bar */}
      <div className="no-print">
        <ShamelaHeader
          booksCount={books.length}
          branchesCount={branches.length}
          currentTheme={currentTheme}
          onThemeChange={handleThemeChange}
          onOpenInstallModal={() => setIsDatabaseModalOpen(true)}
          isInstallable={isInstallable}
          onInstallApp={install}
          activeView={activeView}
          hasActiveBook={!!activeBook}
          hideTashkeel={hideTashkeel}
          paperTheme={paperTheme}
          onViewChange={handleViewChange}
          onToggleSidebar={() => setShowSidebar((prev) => !prev)}
          onOpenAddBookModal={() => setIsAddBookOpen(true)}
          onOpenBranchManager={() => setIsBranchManagerOpen(true)}
          onOpenBookmarksDrawer={() => setIsBookmarksDrawerOpen(true)}
          onOpenBookInfo={() => setIsBookInfoOpen(true)}
          onExportCurrentBookTxt={() => handleExportActiveBook('txt')}
          onExportCurrentBookDoc={() => handleExportActiveBook('doc')}
          onToggleTashkeel={handleToggleTashkeel}
          onPaperThemeChange={handlePaperThemeChange}
          onPrintCurrentView={() => window.print()}
          onResetDefaults={handleResetDefaults}
        />
      </div>

      {/* 2. Shamela Iconic Toolbar */}
      <ShamelaToolbar
        activeView={activeView}
        onViewChange={handleViewChange}
        showSidebar={showSidebar}
        onToggleSidebar={() => setShowSidebar((prev) => !prev)}
        onOpenAddBookModal={() => setIsAddBookOpen(true)}
        onOpenBranchManager={() => setIsBranchManagerOpen(true)}
        onOpenBookmarksDrawer={() => setIsBookmarksDrawerOpen(true)}
        onOpenDatabaseModal={() => setIsDatabaseModalOpen(true)}
        onOpenBookInfo={() => setIsBookInfoOpen(true)}
        onResetDefaults={handleResetDefaults}
        hasActiveBook={!!activeBook}
        activeBookTitle={activeBook?.title}
        agendaAlertCount={agendaAlertCount}
        hideTashkeel={hideTashkeel}
        onToggleTashkeel={handleToggleTashkeel}
      />

      {/* 3. Main Workspace */}
      <div className="flex-1 flex overflow-hidden p-1.5 sm:p-2 bg-[#090a0d] gap-1.5 relative print:p-0 print:bg-white print:overflow-visible">
        {/* Backdrop for mobile drawer */}
        {showSidebar && (
          <div
            className="fixed inset-0 bg-black/70 z-30 md:hidden backdrop-blur-xs no-print"
            onClick={() => setShowSidebar(false)}
          />
        )}

        {/* Scientific Index Sidebar */}
        {showSidebar && (
          <div
            className={`fixed md:relative inset-y-0 right-0 z-40 md:z-0 w-72 lg:w-80 max-w-[85vw] md:max-w-none h-full rounded-lg overflow-hidden border transition-all duration-300 shrink-0 bg-[#111217] shadow-2xl md:shadow-none no-print ${glowingBorderClass}`}
          >
            <ScientificIndexSidebar
              branches={branches}
              books={books}
              activeBookId={activeBook?.id}
              readingPositions={readingPositions}
              onSelectBook={(book, pageNum) => {
                handleSelectBook(book, pageNum);
                if (typeof window !== 'undefined' && window.innerWidth < 768) {
                  setShowSidebar(false);
                }
              }}
              onOpenBranchManager={() => setIsBranchManagerOpen(true)}
              onOpenAddBookModal={() => setIsAddBookOpen(true)}
              onClose={() => setShowSidebar(false)}
            />
          </div>
        )}

        {/* Central Multi-Tab Workspace */}
        <div
          className={`flex-1 h-full rounded-lg overflow-hidden border transition-all duration-300 flex flex-col ${glowingBorderClass}`}
        >
          {/* Shamela Open Tabs Strip */}
          <ShamelaTabsBar
            activeView={activeView}
            activeBookId={activeBook?.id || ''}
            openBookTabs={openBookTabs}
            books={books}
            onSelectView={handleViewChange}
            onSelectBookTab={handleSelectBookTab}
            onCloseBookTab={handleCloseBookTab}
            onCloseAllBookTabs={handleCloseAllBookTabs}
            agendaAlertCount={agendaAlertCount}
          />

          {/* Mode 1: Advanced Search Panel (kept mounted so tab switching preserves results like Shamela) */}
          <div className={activeView === 'search' ? 'flex-1 flex flex-col overflow-hidden' : 'hidden'}>
            <AdvancedSearchPanel
              books={books}
              branches={branches}
              activeBookId={activeBook?.id}
              onNavigateToPage={handleNavigateFromSearch}
              onSaveSearchHistory={handleSaveSearchHistory}
            />
          </div>

          {/* Mode 2: Single Book Reader (Split TOC + Matn/Hashiyah) */}
          {activeView === 'reader' && activeBook && (
            <BookReader
              book={activeBook}
              branch={activeBranch}
              initialPage={activePageNumber}
              highlightTerm={highlightSearchTerm}
              onBackToSearch={() => setActiveView('search')}
              hasSearchResults={hasSearchState}
              onToggleDualView={() => setActiveView('dual_reader')}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
              notes={notes}
              onSaveNote={handleSaveNote}
              onOpenBookInfo={() => setIsBookInfoOpen(true)}
              onPageChange={handleReaderPageChange}
              hideTashkeel={hideTashkeel}
              onToggleTashkeel={handleToggleTashkeel}
              paperTheme={paperTheme}
              onPaperThemeChange={handlePaperThemeChange}
            />
          )}

          {/* Mode 3: Dual Reader */}
          {activeView === 'dual_reader' && activeBook && (
            <DualBookReader
              books={books}
              branches={branches}
              initialLeftBook={activeBook}
              initialLeftPage={activePageNumber}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
              notes={notes}
              onSaveNote={handleSaveNote}
              onCloseDualView={() => setActiveView('reader')}
              onOpenBookInfo={() => setIsBookInfoOpen(true)}
              hideTashkeel={hideTashkeel}
              onToggleTashkeel={handleToggleTashkeel}
              paperTheme={paperTheme}
              onPaperThemeChange={handlePaperThemeChange}
            />
          )}

          {/* Mode 4: Judicial Agenda */}
          {activeView === 'agenda' && (
            <JudicialAgendaPanel
              agenda={agenda}
              books={books}
              onUpdateAgenda={handleUpdateAgenda}
              onOpenLibraryBook={(bookId) => {
                const pos = readingPositions[bookId] || 1;
                openBookInTab(bookId, pos, '');
              }}
            />
          )}
        </div>
      </div>

      {/* 4. Authentic Shamela Bottom Status Bar */}
      <ShamelaStatusBar
        activeView={activeView}
        activeBook={activeBook}
        activeBranch={activeBranch}
        activePageNumber={activePageNumber}
        booksCount={books.length}
        branchesCount={branches.length}
        totalIndexedPages={totalIndexedPages}
        openTabsCount={openBookTabs.length}
      />

      {/* Modals & Drawers */}
      <AddBookModal
        branches={branches}
        isOpen={isAddBookOpen}
        onClose={() => setIsAddBookOpen(false)}
        onAddBook={handleAddBook}
        onAddBooks={handleAddBooks}
        onOpenBranchManager={() => {
          setIsAddBookOpen(false);
          setIsBranchManagerOpen(true);
        }}
      />

      <BranchManagerModal
        branches={branches}
        books={books}
        isOpen={isBranchManagerOpen}
        onClose={() => setIsBranchManagerOpen(false)}
        onSaveBranches={handleSaveBranches}
      />

      <BookmarksNotesDrawer
        isOpen={isBookmarksDrawerOpen}
        onClose={() => setIsBookmarksDrawerOpen(false)}
        bookmarks={bookmarks}
        onDeleteBookmark={handleDeleteBookmark}
        notes={notes}
        onDeleteNote={handleDeleteNote}
        searchHistory={searchHistory}
        onClearSearchHistory={handleClearSearchHistory}
        onJumpToPage={(bookId, pageNum) => {
          openBookInTab(bookId, pageNum, '');
        }}
        onRepeatSearch={() => {
          setActiveView('search');
        }}
      />

      <DatabaseBackupModal
        isOpen={isDatabaseModalOpen}
        onClose={() => setIsDatabaseModalOpen(false)}
        booksCount={books.length}
        branchesCount={branches.length}
        onDatabaseRestored={handleDatabaseRestored}
      />

      {activeBook && (
        <BookInfoModal
          book={activeBook}
          branch={activeBranch}
          branches={branches}
          isOpen={isBookInfoOpen}
          onClose={() => setIsBookInfoOpen(false)}
          onDeleteBook={handleDeleteBook}
          onUpdateBook={handleUpdateBook}
        />
      )}

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-9 left-4 z-50 max-w-md px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2.5 text-xs font-semibold no-print ${
            statusNotice.type === 'success'
              ? 'bg-[#0f1f17] border-emerald-500/70 text-emerald-200'
              : 'bg-[#221012] border-red-500/70 text-red-200'
          }`}
        >
          {statusNotice.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span className="leading-relaxed">{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            aria-label="إغلاق الإشعار"
            className="text-gray-400 hover:text-white mr-1 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
