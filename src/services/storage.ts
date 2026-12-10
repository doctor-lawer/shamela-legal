import { LegalBranch, LegalBook, LegalBookmark, LegalNote, SearchHistoryItem, GlowingTheme, ReaderPreferences, SavedSearchScope } from '../types/library';
import { AgendaData } from '../types/agenda';
import { INITIAL_BRANCHES, INITIAL_BOOKS } from '../data/initialData';
import { buildInitialAgendaData } from '../data/initialAgendaData';

const DB_NAME = 'ShamelaLegalLibraryDB';
const DB_VERSION = 3;

const STORE_BRANCHES = 'branches';
const STORE_BOOKS = 'books';
const STORE_BOOKMARKS = 'bookmarks';
const STORE_NOTES = 'notes';
const STORE_HISTORY = 'search_history';
const STORE_AGENDA = 'agenda';
const STORE_PDF_FILES = 'pdf_files';

// Open IndexedDB connection with schema creation
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_BRANCHES)) {
        db.createObjectStore(STORE_BRANCHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BOOKMARKS)) {
        db.createObjectStore(STORE_BOOKMARKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_AGENDA)) {
        db.createObjectStore(STORE_AGENDA, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PDF_FILES)) {
        db.createObjectStore(STORE_PDF_FILES, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Generic IndexedDB getAll
async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback to localStorage
    try {
      const saved = localStorage.getItem(`shamela_${storeName}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }
}

// Generic IndexedDB atomic batch put
async function idbPutBatch<T extends { id: string }>(storeName: string, items: T[]): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn(`IndexedDB putBatch failed for ${storeName}, falling back to localStorage`, err);
    try {
      const existingRaw = localStorage.getItem(`shamela_${storeName}`);
      const existing: T[] = existingRaw ? JSON.parse(existingRaw) : [];
      const mergedMap = new Map<string, T>();
      if (Array.isArray(existing)) {
        for (const item of existing) mergedMap.set(item.id, item);
      }
      for (const item of items) mergedMap.set(item.id, item);
      localStorage.setItem(`shamela_${storeName}`, JSON.stringify(Array.from(mergedMap.values())));
    } catch (lsErr) {
      throw err instanceof Error ? err : new Error(String(lsErr || 'فشل الحفظ في قاعدة البيانات المحلية'));
    }
  }
}

// Generic IndexedDB single item put
async function idbPut<T extends { id: string }>(storeName: string, item: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn(`IndexedDB put failed for ${storeName}`, err);
    if (storeName === STORE_PDF_FILES) {
      throw err instanceof Error ? err : new Error('تعذر حفظ ملف PDF في قاعدة البيانات المحلية');
    }
    try {
      const existingRaw = localStorage.getItem(`shamela_${storeName}`);
      const existing: T[] = existingRaw ? JSON.parse(existingRaw) : [];
      const mergedMap = new Map<string, T>();
      if (Array.isArray(existing)) {
        for (const row of existing) mergedMap.set(row.id, row);
      }
      mergedMap.set(item.id, item);
      localStorage.setItem(`shamela_${storeName}`, JSON.stringify(Array.from(mergedMap.values())));
    } catch (lsErr) {
      throw err instanceof Error ? err : new Error(String(lsErr || 'فشل الحفظ في قاعدة البيانات المحلية'));
    }
  }
}

// Generic IndexedDB delete
async function idbDelete(storeName: string, id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn(`IndexedDB delete failed for ${storeName}`, err);
  }
}

// Disk persistence helper (communicates with launcher.c / server API if running on desktop)
async function syncToDiskFile(endpoint: string, data: any): Promise<void> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
  } catch {
    // Silently continue if standalone browser or no local endpoint
  }
}

async function fetchFromDiskFile<T>(endpoint: string): Promise<T[] | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch {}
  return null;
}

async function fetchObjectFromDiskFile<T>(endpoint: string): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        return data as T;
      }
    }
  } catch {}
  return null;
}

export const StorageService = {
  // Load branches
  async getBranches(): Promise<LegalBranch[]> {
    let branches = await idbGetAll<LegalBranch>(STORE_BRANCHES);

    // Try reading disk branches if available
    const diskBranches = await fetchFromDiskFile<LegalBranch>('/api/user_branches');
    if (diskBranches && diskBranches.length > 0) {
      const idMap = new Map(branches.map(b => [b.id, b]));
      for (const db of diskBranches) {
        idMap.set(db.id, db);
      }
      branches = Array.from(idMap.values());
    }

    if (!branches || branches.length === 0) {
      await idbPutBatch(STORE_BRANCHES, INITIAL_BRANCHES);
      return INITIAL_BRANCHES;
    }

    // Auto-merge newly added default branches
    const existingIds = new Set(branches.map(b => b.id));
    const missing = INITIAL_BRANCHES.filter(b => !existingIds.has(b.id));
    if (missing.length > 0) {
      const merged = [...branches, ...missing];
      await idbPutBatch(STORE_BRANCHES, merged);
      return merged;
    }
    return branches;
  },

  async saveBranches(branches: LegalBranch[]): Promise<void> {
    await idbPutBatch(STORE_BRANCHES, branches);
    try {
      localStorage.setItem(`shamela_${STORE_BRANCHES}`, JSON.stringify(branches));
    } catch {}
    await syncToDiskFile('/api/user_branches', branches);
  },

  // Load books with multi-tier recovery (IndexedDB -> Disk File -> LocalStorage -> Default)
  async getBooks(): Promise<LegalBook[]> {
    let books = await idbGetAll<LegalBook>(STORE_BOOKS);

    // Check disk storage file (provided by desktop launcher or local server)
    const diskBooks = await fetchFromDiskFile<LegalBook>('/api/user_books');
    if (diskBooks && diskBooks.length > 0) {
      const bookMap = new Map(books.map(b => [b.id, b]));
      let newFromDisk = 0;
      for (const dBook of diskBooks) {
        if (!bookMap.has(dBook.id)) {
          bookMap.set(dBook.id, dBook);
          newFromDisk++;
        }
      }
      books = Array.from(bookMap.values());
      if (newFromDisk > 0) {
        await idbPutBatch(STORE_BOOKS, books);
      }
    }

    // Check localStorage backup for custom user books
    try {
      const customBackup = localStorage.getItem('shamela_custom_books_backup');
      if (customBackup) {
        const parsed = JSON.parse(customBackup) as LegalBook[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const bookMap = new Map(books.map(b => [b.id, b]));
          let restored = 0;
          for (const b of parsed) {
            if (!bookMap.has(b.id)) {
              bookMap.set(b.id, b);
              restored++;
            }
          }
          if (restored > 0) {
            books = Array.from(bookMap.values());
            await idbPutBatch(STORE_BOOKS, books);
          }
        }
      }
    } catch {}

    if (!books || books.length === 0) {
      await idbPutBatch(STORE_BOOKS, INITIAL_BOOKS);
      return INITIAL_BOOKS;
    }

    // Auto-merge newly added default books
    const existingIds = new Set(books.map(b => b.id));
    const missing = INITIAL_BOOKS.filter(b => !existingIds.has(b.id));
    if (missing.length > 0) {
      const merged = [...books, ...missing];
      await idbPutBatch(STORE_BOOKS, merged);
      return merged;
    }
    return books;
  },

  async saveBooks(books: LegalBook[]): Promise<void> {
    await idbPutBatch(STORE_BOOKS, books);

    // Save custom user-added books backup into localStorage (without duplicating full array if unnecessary)
    try {
      const defaultIds = new Set(INITIAL_BOOKS.map(b => b.id));
      const customOnly = books.filter(b => !defaultIds.has(b.id));
      localStorage.removeItem(`shamela_${STORE_BOOKS}`);
      localStorage.setItem('shamela_custom_books_backup', JSON.stringify(customOnly));
    } catch {}

    // Sync to disk file via launcher API
    await syncToDiskFile('/api/user_books', books);
  },

  async addBook(book: LegalBook): Promise<void> {
    await idbPut(STORE_BOOKS, book);
    const current = await this.getBooks();
    const updated = [book, ...current.filter(b => b.id !== book.id)];
    await this.saveBooks(updated);
  },

  async addBooks(newBooks: LegalBook[]): Promise<LegalBook[]> {
    if (newBooks.length === 0) return await this.getBooks();
    await idbPutBatch(STORE_BOOKS, newBooks);
    const current = await this.getBooks();
    const newIds = new Set(newBooks.map(b => b.id));
    const updated = [...newBooks, ...current.filter(b => !newIds.has(b.id))];
    try {
      const defaultIds = new Set(INITIAL_BOOKS.map(b => b.id));
      const customOnly = updated.filter(b => !defaultIds.has(b.id));
      localStorage.removeItem(`shamela_${STORE_BOOKS}`);
      localStorage.setItem('shamela_custom_books_backup', JSON.stringify(customOnly));
    } catch {}
    await syncToDiskFile('/api/user_books', updated);
    return updated;
  },

  async saveBookPdfBatch(entries: Array<{ id: string; data: ArrayBuffer; fileName: string }>): Promise<void> {
    if (entries.length === 0) return;
    await idbPutBatch(STORE_PDF_FILES, entries);
  },

  async getBookPdf(bookId: string): Promise<ArrayBuffer | null> {
    try {
      const db = await openDB();
      return await new Promise<ArrayBuffer | null>((resolve, reject) => {
        const tx = db.transaction(STORE_PDF_FILES, 'readonly');
        const store = tx.objectStore(STORE_PDF_FILES);
        const req = store.get(bookId);
        req.onsuccess = () => {
          const rec = req.result as { id: string; data: ArrayBuffer } | undefined;
          resolve(rec?.data || null);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  },

  async deleteBook(bookId: string): Promise<void> {
    await idbDelete(STORE_BOOKS, bookId);
    await idbDelete(STORE_PDF_FILES, bookId);
    const current = await this.getBooks();
    const updated = current.filter(b => b.id !== bookId);
    await this.saveBooks(updated);
  },

  async updateBook(updatedBook: LegalBook): Promise<void> {
    await idbPut(STORE_BOOKS, updatedBook);
    const current = await this.getBooks();
    const updated = current.map(b => (b.id === updatedBook.id ? updatedBook : b));
    await this.saveBooks(updated);
  },

  // Book reading positions (Authentic Shamela remembers last page per book)
  getReadingPositions(): Record<string, number> {
    try {
      const saved = localStorage.getItem('shamela_reading_positions');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  },

  saveReadingPosition(bookId: string, pageNumber: number): void {
    try {
      const positions = this.getReadingPositions();
      positions[bookId] = pageNumber;
      localStorage.setItem('shamela_reading_positions', JSON.stringify(positions));
    } catch {}
  },

  // Reader preferences (font size, family, paper theme, tashkeel, TOC panel)
  getReaderPrefs(): ReaderPreferences {
    const defaults: ReaderPreferences = {
      fontSize: 19,
      fontFamily: 'amiri',
      paperTheme: 'dark_gold',
      hideTashkeel: false,
      showToc: true,
    };
    try {
      const saved = localStorage.getItem('shamela_reader_prefs');
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    } catch {
      return defaults;
    }
  },

  saveReaderPrefs(prefs: ReaderPreferences): void {
    try {
      localStorage.setItem('shamela_reader_prefs', JSON.stringify(prefs));
    } catch {}
  },

  // Saved Search Scopes (مجالات البحث المحفوظة في الشاملة)
  getSavedSearchScopes(): SavedSearchScope[] {
    try {
      const saved = localStorage.getItem('shamela_saved_search_scopes');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  },

  saveSearchScopes(scopes: SavedSearchScope[]): void {
    try {
      localStorage.setItem('shamela_saved_search_scopes', JSON.stringify(scopes));
    } catch {}
  },

  // Bookmarks
  async getBookmarks(): Promise<LegalBookmark[]> {
    return await idbGetAll<LegalBookmark>(STORE_BOOKMARKS);
  },

  async saveBookmark(bookmark: LegalBookmark): Promise<void> {
    await idbPut(STORE_BOOKMARKS, bookmark);
  },

  async deleteBookmark(bookmarkId: string): Promise<void> {
    await idbDelete(STORE_BOOKMARKS, bookmarkId);
  },

  // Notes
  async getNotes(): Promise<LegalNote[]> {
    return await idbGetAll<LegalNote>(STORE_NOTES);
  },

  async saveNote(note: LegalNote): Promise<void> {
    await idbPut(STORE_NOTES, note);
  },

  async deleteNote(noteId: string): Promise<void> {
    await idbDelete(STORE_NOTES, noteId);
  },

  // Search History
  async getSearchHistory(): Promise<SearchHistoryItem[]> {
    return await idbGetAll<SearchHistoryItem>(STORE_HISTORY);
  },

  async addSearchHistory(item: SearchHistoryItem): Promise<void> {
    const current = await this.getSearchHistory();
    const updated = [item, ...current.filter(h => h.query !== item.query)].slice(0, 30);
    await idbPutBatch(STORE_HISTORY, updated);
  },

  async clearSearchHistory(): Promise<void> {
    try {
      const db = await openDB();
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).clear();
    } catch {}
  },

  // Theme
  getTheme(): GlowingTheme {
    try {
      return (localStorage.getItem('shamela_glowing_theme') as GlowingTheme) || 'gold';
    } catch {
      return 'gold';
    }
  },

  setTheme(theme: GlowingTheme): void {
    try {
      localStorage.setItem('shamela_glowing_theme', theme);
    } catch {}
  },

  // Judicial Agenda persistence (IndexedDB -> LocalStorage -> Disk -> Initial seed)
  async getAgenda(): Promise<AgendaData> {
    try {
      const records = await idbGetAll<{ id: string; payload: AgendaData }>(STORE_AGENDA);
      const stored = records.find(r => r.id === 'main')?.payload;
      if (stored && Array.isArray(stored.cases)) {
        return stored;
      }
    } catch {}

    const diskAgenda = await fetchObjectFromDiskFile<AgendaData>('/api/user_agenda');
    if (diskAgenda && Array.isArray(diskAgenda.cases)) {
      await idbPut(STORE_AGENDA, { id: 'main', payload: diskAgenda });
      return diskAgenda;
    }

    try {
      const localSaved = localStorage.getItem('shamela_agenda_data');
      if (localSaved) {
        const parsed = JSON.parse(localSaved) as AgendaData;
        if (parsed && Array.isArray(parsed.cases)) {
          await idbPut(STORE_AGENDA, { id: 'main', payload: parsed });
          return parsed;
        }
      }
    } catch {}

    const seed = buildInitialAgendaData();
    await this.saveAgenda(seed);
    return seed;
  },

  async saveAgenda(agenda: AgendaData): Promise<void> {
    await idbPut(STORE_AGENDA, { id: 'main', payload: agenda });
    try {
      localStorage.setItem('shamela_agenda_data', JSON.stringify(agenda));
    } catch {}
    await syncToDiskFile('/api/user_agenda', agenda);
  },

  // Reset to default factory books
  async resetToDefault(): Promise<{ branches: LegalBranch[]; books: LegalBook[] }> {
    try {
      const db = await openDB();
      const tx1 = db.transaction(STORE_BRANCHES, 'readwrite');
      tx1.objectStore(STORE_BRANCHES).clear();
      const tx2 = db.transaction(STORE_BOOKS, 'readwrite');
      tx2.objectStore(STORE_BOOKS).clear();
      const tx3 = db.transaction(STORE_PDF_FILES, 'readwrite');
      tx3.objectStore(STORE_PDF_FILES).clear();
    } catch {}
    await idbPutBatch(STORE_BRANCHES, INITIAL_BRANCHES);
    await idbPutBatch(STORE_BOOKS, INITIAL_BOOKS);
    try {
      localStorage.removeItem('shamela_custom_books_backup');
      localStorage.removeItem(`shamela_${STORE_BOOKS}`);
    } catch {}
    return { branches: INITIAL_BRANCHES, books: INITIAL_BOOKS };
  },

  // Full Database Export (Portable Backup)
  async exportFullDatabase(): Promise<string> {
    const [branches, books, bookmarks, notes, agenda] = await Promise.all([
      this.getBranches(),
      this.getBooks(),
      this.getBookmarks(),
      this.getNotes(),
      this.getAgenda(),
    ]);

    const backupPayload = {
      app: 'المكتبة القانونية الشاملة',
      version: '2.1.0',
      exportedAt: new Date().toISOString(),
      timestamp: Date.now(),
      branches,
      books,
      bookmarks,
      notes,
      agenda,
    };

    return JSON.stringify(backupPayload, null, 2);
  },

  // Full Database Import (Restore Backup)
  async importFullDatabase(jsonString: string): Promise<{
    success: boolean;
    branchesCount: number;
    booksCount: number;
    message: string;
  }> {
    try {
      const data = JSON.parse(jsonString);
      if (!data.branches || !data.books) {
        throw new Error('ملف النسخة الاحتياطية غير صالح أو تالف');
      }

      await this.saveBranches(data.branches);
      await this.saveBooks(data.books);
      if (data.bookmarks) await idbPutBatch(STORE_BOOKMARKS, data.bookmarks);
      if (data.notes) await idbPutBatch(STORE_NOTES, data.notes);
      if (data.agenda && Array.isArray(data.agenda.cases)) {
        await this.saveAgenda(data.agenda);
      }

      return {
        success: true,
        branchesCount: data.branches.length,
        booksCount: data.books.length,
        message: `تم استيراد ${data.books.length} كتاب و ${data.branches.length} فرع قانوني${data.agenda?.cases ? ` و ${data.agenda.cases.length} قضية بالأجندة` : ''} بنجاح!`
      };
    } catch (err: any) {
      return {
        success: false,
        branchesCount: 0,
        booksCount: 0,
        message: err?.message || 'فشل في قراءة ملف قاعدة البيانات'
      };
    }
  }
};
