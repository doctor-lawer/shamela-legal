import io, os, re, sqlite3, traceback, unicodedata
import pymupdf as fitz
import pytesseract
from PIL import Image, ImageOps
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

TESS_PATH = None
for p in [
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
]:
    if os.path.exists(p):
        TESS_PATH = p
        pytesseract.pytesseract.tesseract_cmd = p
        break

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ARCHIVE_DIR = os.path.join(BASE_DIR, "archive")
DB_PATH = os.path.join(BASE_DIR, "shamela_law.db")
os.makedirs(ARCHIVE_DIR, exist_ok=True)


def ensure_db():
    conn = sqlite3.connect(DB_PATH)
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS books (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            author TEXT,
            publisher TEXT,
            publish_year TEXT,
            branch_id TEXT,
            pdf_path TEXT,
            is_ocr INTEGER DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS pages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id INTEGER,
            page_number INTEGER,
            chapter_title TEXT,
            raw_text TEXT,
            normalized_text TEXT
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
            normalized_text,
            content='pages',
            content_rowid='id',
            tokenize='unicode61'
        );
    """)
    conn.commit()
    conn.close()


ensure_db()


def is_valid_arabic(text: str) -> bool:
    if not text or len(text.strip()) < 25:
        return False
    text = unicodedata.normalize("NFKC", text)
    non_space = re.sub(r"\s+", "", text)
    if not non_space:
        return False
    bad = len(re.findall(r"[\uFFFD\uE000-\uF8FF\u25A0-\u25FF]", text))
    if bad / len(non_space) > 0.03:
        return False
    arabic = len(re.findall(r"[\u0621-\u064A]", text))
    if arabic / len(non_space) < 0.35:
        return False
    words = text.strip().split()
    if len(words) > 15 and (len(non_space) / len(words)) < 2.2:
        return False
    return True


def normalize_ar(text: str) -> str:
    t = unicodedata.normalize("NFKC", text)
    t = re.sub(r"[\u064B-\u065F\u0670]", "", t)
    t = re.sub(r"[أإآ]", "ا", t).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", t).strip()


def extract_metadata(doc, pages_text, filename):
    meta = doc.metadata or {}
    raw_title = meta.g