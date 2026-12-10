import * as pdfjsLib from 'pdfjs-dist';
import { BookPage } from '../types/library';
import { cleanArabicExtractedText } from '../utils/arabicUtils';

// Configure worker for PDF.js (prefer local bundled worker for 100% offline execution)
export function configurePdfWorker() {
  if (typeof window === 'undefined') return;
  if (window.location.protocol === 'file:') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
  } else {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
  }
}

configurePdfWorker();

/**
 * Safely opens a PDF document from an ArrayBuffer without detaching the caller's original buffer.
 */
export async function openPdfDocument(buffer: ArrayBuffer) {
  configurePdfWorker();
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : false;
  const copyBuffer = buffer.slice(0);

  const loadingOptions: any = {
    data: new Uint8Array(copyBuffer),
  };
  if (isOnline) {
    loadingOptions.cMapUrl = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/cmaps/`;
    loadingOptions.cMapPacked = true;
  }

  try {
    const loadingTask = pdfjsLib.getDocument(loadingOptions);
    return await loadingTask.promise;
  } catch (err) {
    // Fallback: if local worker URL failed (e.g. non-root subroute or offline file://), retry with CDN worker
    if (
      typeof window !== 'undefined' &&
      pdfjsLib.GlobalWorkerOptions.workerSrc !==
        `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`
    ) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
      const retryTask = pdfjsLib.getDocument({
        ...loadingOptions,
        data: new Uint8Array(buffer.slice(0)),
      });
      return await retryTask.promise;
    }
    throw err;
  }
}

export interface ExtractedBookInfo {
  title: string;
  author: string;
  publisher: string;
  year: string;
  edition: string;
  pages: BookPage[];
  isScanned: boolean;
  pdfBuffer?: ArrayBuffer;
}

/**
 * Validates extracted Arabic text quality to detect garbled font encodings,
 * replacement characters (), Private Use Area glyphs, or chopped single-letter words.
 */
export function isArabicTextValid(raw: string): boolean {
  if (!raw || raw.trim().length < 20) return false;
  const text = raw.normalize('NFKC');
  const nonSpace = text.replace(/\s+/g, '');
  if (!nonSpace.length) return false;

  // Replacement characters, Private Use Area glyphs, or box symbols
  const badChars = (text.match(/[\uFFFD\uE000-\uF8FF\u25A0-\u25FF]/g) || []).length;
  if (badChars / nonSpace.length > 0.03) return false;

  // Check if text contains reasonable Arabic or Latin word structure
  const words = text.trim().split(/\s+/);
  const avgWordLen = nonSpace.length / (words.length || 1);
  if (words.length > 15 && avgWordLen < 2.1) return false;

  return true;
}

/**
 * Intelligently reconstructs page text from PDF.js items:
 * - Groups text fragments by horizontal line (Y coordinate)
 * - Detects RTL Arabic lines and sorts fragments right-to-left (descending X coordinate)
 * - Preserves word continuity and avoids arbitrary spaces between syllables
 * - Normalizes Unicode Presentation Forms (NFKC)
 */
export function reconstructPageItems(items: any[]): string {
  if (!items || items.length === 0) return '';

  // 1. Group items into lines by Y coordinate (within 3 points)
  const lineMap = new Map<number, any[]>();
  for (const item of items) {
    if (!item.str || !item.str.trim()) continue;
    const yCoord = item.transform ? item.transform[5] : (item.y || 0);
    const lineKey = Math.round(yCoord / 3) * 3;
    if (!lineMap.has(lineKey)) {
      lineMap.set(lineKey, []);
    }
    lineMap.get(lineKey)!.push({
      str: item.str,
      x: item.transform ? item.transform[4] : (item.x || 0),
      y: yCoord,
      width: item.width || 0,
      dir: item.dir
    });
  }

  // 2. Sort lines vertically from top to bottom (descending Y in PDF coordinates)
  const sortedYKeys = Array.from(lineMap.keys()).sort((a, b) => b - a);
  const reconstructedLines: string[] = [];

  for (const yKey of sortedYKeys) {
    const lineItems = lineMap.get(yKey)!;
    const rawLine = lineItems.map(i => i.str).join('');
    const hasArabic = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFC]/.test(rawLine);

    if (hasArabic) {
      // For Arabic lines stored in visual LTR order: sort items from right to left (descending X)
      lineItems.sort((a, b) => b.x - a.x);
    } else {
      // For Western / Latin lines: sort left to right (ascending X)
      lineItems.sort((a, b) => a.x - b.x);
    }

    // Join line items intelligently
    let lineStr = '';
    for (let k = 0; k < lineItems.length; k++) {
      const it = lineItems[k];
      if (k === 0) {
        lineStr += it.str;
      } else {
        const prev = lineItems[k - 1];
        const gap = hasArabic
          ? (prev.x - (it.x + it.width))
          : (it.x - (prev.x + prev.width));

        // Insert space if there is a real word gap (> 2.5pt) or for Western text
        if (gap > 2.5 || !hasArabic) {
          lineStr += ' ' + it.str;
        } else {
          lineStr += it.str;
        }
      }
    }

    // Apply Arabic presentation forms normalization and artifact cleaning
    const cleanedLine = cleanArabicExtractedText(lineStr);
    if (cleanedLine) {
      reconstructedLines.push(cleanedLine);
    }
  }

  return reconstructedLines.join('\n');
}

/**
 * Intelligent heuristics to detect author, publisher, and title from Arabic legal front matter
 */
export function extractArabicBookMetadata(
  frontText: string,
  fallbackFileName: string,
  pdfInfo?: { Title?: string; Author?: string; Subject?: string }
): {
  title: string;
  author: string;
  publisher: string;
  year: string;
  edition: string;
} {
  // First clean and normalize the front text
  const cleanedText = cleanArabicExtractedText(frontText);
  const lines = cleanedText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

  let title = '';
  let author = '';
  let publisher = '';
  let year = '';
  let edition = '';

  // Clean filename fallback (strip .pdf / .txt extension and underscores)
  const cleanName = fallbackFileName.replace(/\.(pdf|txt)$/i, '').replace(/[-_]+/g, ' ').trim();

  // Check embedded PDF metadata first if readable
  if (pdfInfo) {
    if (pdfInfo.Title && pdfInfo.Title.trim().length > 2 && !/^(microsoft|untitled|document)/i.test(pdfInfo.Title.trim())) {
      const cleanedMetaTitle = cleanArabicExtractedText(pdfInfo.Title.trim());
      if (isArabicTextValid(cleanedMetaTitle) || /[a-zA-Z0-9\u0621-\u064A]{3,}/.test(cleanedMetaTitle)) {
        title = cleanedMetaTitle;
      }
    }
    if (pdfInfo.Author && pdfInfo.Author.trim().length > 2) {
      const cleanedMetaAuthor = cleanArabicExtractedText(pdfInfo.Author.trim());
      if (isArabicTextValid(cleanedMetaAuthor) || /[a-zA-Z\u0621-\u064A]{3,}/.test(cleanedMetaAuthor)) {
        author = cleanedMetaAuthor;
      }
    }
  }

  // Look for author markers (supports Arab & North African academic conventions)
  const authorRegex = /(تأليف|المؤلف|المستشار|الأستاذ الدكتور|أ\.د\.|الدكتور|د\.|فضيلة الشيخ|بقلم|الباحث|إعداد)\s*[:/]?\s*(.+)/i;
  // Look for academic institutions / publishers
  const pubRegex = /(جامعة|كلية الحقوق|معهد|دار|مؤسسة|مطبعة|منشورات|مكتبة|مركز|مجلة)\s*([^\n,.]+)/i;
  // Look for year markers (19xx or 20xx)
  const yearMatch = cleanedText.match(/\b(19\d{2}|20\d{2})\b/);
  if (yearMatch) {
    year = yearMatch[1];
  }

  // Look for edition markers
  const edRegex = /(الطبعة\s+[^\n,.]+)/i;
  const edMatch = cleanedText.match(edRegex);
  if (edMatch) {
    edition = edMatch[1].trim();
  }

  // Detect researchers / authors list in academic papers
  if (!author) {
    const academicAuthors: string[] = [];
    for (const line of lines) {
      const docMatch = line.match(/(?:د\.|الدكتور|أ\.د\.|الأستاذ)\s+([^\n,،*@]+)/g);
      if (docMatch) {
        for (const m of docMatch) {
          const cleanAuth = m.trim().replace(/[*،,]/g, '').trim();
          if (cleanAuth.length > 3 && !academicAuthors.includes(cleanAuth)) {
            academicAuthors.push(cleanAuth);
          }
        }
      }
    }

    if (academicAuthors.length > 0) {
      author = academicAuthors.join('، ');
    }
  }

  // Detect university / faculty publishers
  const universities: string[] = [];
  for (const line of lines) {
    const uniMatch = line.match(/(جامعة\s+[^\n,،@]+)/g);
    if (uniMatch) {
      for (const u of uniMatch) {
        const cleanUni = u.trim().replace(/[*،,]/g, '').trim();
        if (cleanUni.length > 5 && !universities.includes(cleanUni)) {
          universities.push(cleanUni);
        }
      }
    }
  }

  if (universities.length > 0) {
    publisher = universities.join(' / ');
  }

  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const line = lines[i];

    if (!author) {
      const aMatch = line.match(authorRegex);
      if (aMatch) {
        author = aMatch[0].trim();
        continue;
      }
    }

    if (!publisher) {
      const pMatch = line.match(pubRegex);
      if (pMatch && !pMatch[0].includes('المكتبة الشاملة') && !pMatch[0].includes('المكتبة القانونية')) {
        publisher = pMatch[0].trim();
        continue;
      }
    }

    // Likely candidate for title: first substantial line that isn't author, email, or date
    if (
      !title &&
      line.length > 5 &&
      !line.includes('بسم الله') &&
      !line.includes('حقوق الطبع') &&
      !line.includes('@') &&
      !line.includes('تاريخ') &&
      !line.match(authorRegex) &&
      !line.match(/^د\./)
    ) {
      title = line;
    }
  }

  return {
    title: title || cleanName || 'بحث / كتاب قانوني',
    author: author || 'باحث قانوني',
    publisher: publisher || 'دار نشر / جامعة قانونية',
    year: year || new Date().getFullYear().toString(),
    edition: edition || 'الطبعة الأولى'
  };
}

/**
 * Decodes a TXT file safely (UTF-8 with Windows-1256 Arabic fallback) and splits into pages
 */
export async function parseTxtFile(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<ExtractedBookInfo> {
  const buffer = await file.arrayBuffer();
  let rawText = new TextDecoder('utf-8', { fatal: false }).decode(buffer);

  // If UTF-8 produced replacement characters, retry with Arabic Windows-1256 encoding
  if ((rawText.match(/\uFFFD/g) || []).length > 3) {
    try {
      rawText = new TextDecoder('windows-1256').decode(buffer);
    } catch {}
  }

  const normalized = cleanArabicExtractedText(rawText.replace(/\r\n/g, '\n'));
  const pages: BookPage[] = [];
  const PAGE_SIZE = 1800;

  // Split cleanly on whitespace/newlines so words are never sliced mid-word
  let pos = 0;
  let pageNum = 1;
  while (pos < normalized.length) {
    let end = Math.min(pos + PAGE_SIZE, normalized.length);
    if (end < normalized.length) {
      const lastBreak = Math.max(
        normalized.lastIndexOf('\n', end),
        normalized.lastIndexOf(' ', end)
      );
      if (lastBreak > pos + 400) {
        end = lastBreak;
      }
    }
    const chunk = normalized.slice(pos, end).trim();
    if (chunk) {
      pages.push({
        pageNumber: pageNum,
        chapterTitle: `صفحة ${pageNum}`,
        text: chunk
      });
      pageNum++;
    }
    pos = end + 1;
  }

  if (pages.length === 0) {
    pages.push({
      pageNumber: 1,
      chapterTitle: 'صفحة 1',
      text: normalized || `محتوى الملف: ${file.name}`
    });
  }

  if (onProgress) onProgress(pages.length, pages.length);

  const frontSample = pages.slice(0, 3).map(p => p.text).join('\n');
  const meta = extractArabicBookMetadata(frontSample, file.name);

  return {
    title: meta.title,
    author: meta.author,
    publisher: meta.publisher,
    year: meta.year,
    edition: meta.edition,
    pages,
    isScanned: false
  };
}

/**
 * Parses a PDF file from an ArrayBuffer or File
 */
export async function parsePdfFile(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<ExtractedBookInfo> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await openPdfDocument(arrayBuffer);
  const numPages = pdf.numPages;
  const pages: BookPage[] = [];

  let pdfMetaInfo: { Title?: string; Author?: string; Subject?: string } | undefined;
  try {
    const metaResult = await pdf.getMetadata();
    if (metaResult && metaResult.info) {
      pdfMetaInfo = metaResult.info as any;
    }
  } catch {}

  let fullFirstPagesText = '';
  let totalValidChars = 0;
  let garbledPagesCount = 0;

  for (let i = 1; i <= numPages; i++) {
    try {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      // Reconstruct Arabic text using line grouping and RTL ordering
      const pageText = reconstructPageItems(textContent.items);
      const isValid = isArabicTextValid(pageText);

      if (!isValid && pageText.trim().length > 0) {
        garbledPagesCount++;
      }

      pages.push({
        pageNumber: i,
        text: pageText || `[صفحة ${i}: مستند مصور أو يحتوي على أشكال ورسومات]`,
        chapterTitle: `صفحة ${i}`
      });

      totalValidChars += pageText.length;
      if (i <= 3) {
        fullFirstPagesText += '\n' + pageText;
      }

      if (onProgress) {
        onProgress(i, numPages);
      }
    } catch {
      pages.push({
        pageNumber: i,
        text: `[صفحة ${i}]`,
        chapterTitle: `صفحة ${i}`
      });
    }
  }

  // Scanned if average text length is very low or majority of pages had garbled glyph encoding
  const isScanned = (totalValidChars / (numPages || 1)) < 30 || garbledPagesCount > numPages / 2;

  // Extract metadata
  const meta = extractArabicBookMetadata(fullFirstPagesText, file.name, pdfMetaInfo);

  return {
    title: meta.title,
    author: meta.author,
    publisher: meta.publisher,
    year: meta.year,
    edition: meta.edition,
    pages,
    isScanned,
    pdfBuffer: arrayBuffer
  };
}

/**
 * Unified book file parser supporting both PDF and TXT files (ideal for folder imports)
 */
export async function parseBookFile(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<ExtractedBookInfo> {
  if (file.name.toLowerCase().endsWith('.txt')) {
    return parseTxtFile(file, onProgress);
  }
  return parsePdfFile(file, onProgress);
}
