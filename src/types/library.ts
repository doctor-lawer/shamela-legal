export interface LegalBranch {
  id: string;
  name: string;
  description: string;
  icon?: string;
  color?: string;
  bookCount?: number;
}

export interface BookPage {
  pageNumber: number;
  text: string;
  chapterTitle?: string;
}

export interface LegalBook {
  id: string;
  title: string;
  author: string;
  branchId: string;
  publisher?: string;
  year?: string;
  edition?: string;
  totalPages: number;
  pages: BookPage[];
  pdfDataUrl?: string; // Stored locally for PDF rendering
  pdfFileName?: string;
  hasPdfBinary?: boolean; // Raw PDF binary stored in IndexedDB pdf_files store
  isScanned?: boolean;
  notes?: string;
  createdAt: number;
  tags?: string[];
}

export interface LegalBookmark {
  id: string;
  bookId: string;
  bookTitle: string;
  pageNumber: number;
  chapterTitle?: string;
  snippet?: string;
  note?: string;
  createdAt: number;
}

export interface LegalNote {
  id: string;
  bookId: string;
  bookTitle: string;
  pageNumber: number;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  mode: 'phrase' | 'all' | 'any';
  branchId?: string;
  bookId?: string;
  resultsCount: number;
  timestamp: number;
}

export interface LegalSearchResult {
  bookId: string;
  bookTitle: string;
  author: string;
  publisher?: string;
  year?: string;
  branchId: string;
  branchName: string;
  pageNumber: number;
  chapterTitle?: string;
  snippet: string;
  fullPageText?: string;
  matchedTerms: string[];
  score: number;
}

export type GlowingTheme = 'gold' | 'crimson' | 'white';

export type ReaderPaperTheme = 'dark_gold' | 'shamela_cream' | 'paper_white';

export interface OpenBookTab {
  bookId: string;
  pageNumber: number;
  searchTerm?: string;
}

export interface BookTocEntry {
  id: string;
  title: string;
  pageNumber: number;
  level: 1 | 2 | 3;
}

export interface SavedSearchScope {
  id: string;
  name: string;
  branchIds: string[];
  bookIds: string[];
  createdAt: number;
}

export interface ReaderPreferences {
  fontSize: number;
  fontFamily: 'amiri' | 'cairo' | 'scheherazade';
  paperTheme: ReaderPaperTheme;
  hideTashkeel: boolean;
  showToc: boolean;
}
