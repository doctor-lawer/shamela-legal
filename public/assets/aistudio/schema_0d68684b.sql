-- تفعيل المفاتيح الأجنبية
PRAGMA foreign_keys = ON;

-- 1. جدول الفروع القانونية
CREATE TABLE IF NOT EXISTS branches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    parent_id INTEGER NULL,
    FOREIGN KEY (parent_id) REFERENCES branches(id) ON DELETE SET NULL
);

-- 2. جدول الكتب القانونية
CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT,
    publisher TEXT,
    publish_year TEXT,
    branch_id INTEGER,
    pdf_path TEXT NOT NULL,
    is_ocr INTEGER DEFAULT 0,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
);

-- 3. جدول الصفحات (النص الأصلي + النص المعالج للبحث)
CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    page_number INTEGER NOT NULL,
    chapter_title TEXT,
    raw_text TEXT NOT NULL,
    normalized_text TEXT NOT NULL,
    footnote TEXT,
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- 4. جدول البحث النصي السريع FTS5
CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
    normalized_text,
    content='pages',
    content_rowid='id',
    tokenize='unicode61'
);

-- أوامر مزامنة تلقائية: أي صفحة تُضاف أو تُعدل تدخل فهرس البحث فورًا
CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN
    INSERT INTO pages_fts(rowid, normalized_text) VALUES (new.id, new.normalized_text);
END;

CREATE TRIGGER IF NOT EXISTS pages_ad AFTER DELETE ON pages BEGIN
    INSERT INTO pages_fts(pages_fts, rowid, normalized_text) VALUES('delete', old.id, old.normalized_text);
END;

CREATE TRIGGER IF NOT EXISTS pages_au AFTER UPDATE ON pages BEGIN
    INSERT INTO pages_fts(pages_fts, rowid, normalized_text) VALUES('delete', old.id, old.normalized_text);
    INSERT INTO pages_fts(rowid, normalized_text) VALUES (new.id, new.normalized_text);
END;

-- 5. جداول أدوات الباحث (الملاحظات، العلامات، المفضلة، السجل)
CREATE TABLE IF NOT EXISTS bookmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    page_number INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    page_number INTEGER NOT NULL,
    note_text TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS favorites (
    book_id INTEGER PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS search_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query TEXT NOT NULL,
    searched_at DATETIME DEFAULT CURRENT_TIMESTAMP
);