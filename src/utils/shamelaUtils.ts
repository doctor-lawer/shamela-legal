import {
  LegalBook,
  LegalBranch,
  LegalSearchResult,
  BookTocEntry,
} from '../types/library';
import {
  cleanArabicExtractedText,
  escapeRegExp,
  getArabicWordVariants,
  normalizeArabic,
  SearchMode,
  searchInArabic,
} from './arabicUtils';

export interface ShamelaSearchOptions {
  query: string;
  excludeQuery?: string;
  mode: SearchMode;
  ignoreAffixes?: boolean;
  searchIn?: 'all' | 'titles' | 'meta';
  selectedBranchIds?: string[];
  selectedBookIds?: string[];
  sortBy?: 'book' | 'author' | 'page' | 'score';
}

const HEADING_LEVEL_1_RX = /^(?:الكتاب\s+|الباب\s+|القسم\s+|الجزء\s+)/;
const HEADING_LEVEL_2_RX = /^(?:الفصل\s+|المبحث\s+|المحور\s+|القاعدة\s+|تمهيد|مقدمة|خاتمة)/;
const HEADING_LEVEL_3_RX = /^(?:المطلب\s+|الفرع\s+|المسألة\s+|المادة\s*[\(\d]|أولاً\s*:|ثانياً\s*:|ثالثاً\s*:|رابعاً\s*:)/;

/**
 * Extracts a structured Table of Contents (شجرة موضوعات الكتاب) from book pages,
 * matching Al-Maktaba Al-Shamela's internal TOC tree.
 */
export function extractBookToc(book: LegalBook): BookTocEntry[] {
  const entries: BookTocEntry[] = [];
  const seen = new Set<string>();

  if (!book || !Array.isArray(book.pages)) return entries;

  for (const page of book.pages) {
    if (page.chapterTitle && page.chapterTitle.trim()) {
      const title = cleanArabicExtractedText(page.chapterTitle).trim();
      const key = `${page.pageNumber}::${title}`;
      if (!seen.has(key)) {
        seen.add(key);
        const level: 1 | 2 | 3 = HEADING_LEVEL_1_RX.test(title)
          ? 1
          : HEADING_LEVEL_3_RX.test(title)
          ? 3
          : 2;
        entries.push({
          id: `toc-${book.id}-${page.pageNumber}-chap`,
          title,
          pageNumber: page.pageNumber,
          level,
        });
      }
    }

    if (page.text) {
      const lines = page.text.split(/\r?\n/);
      let lineIdx = 0;
      for (const rawLine of lines) {
        lineIdx++;
        const line = cleanArabicExtractedText(rawLine).trim();
        if (!line || line.length < 4 || line.length > 110) continue;

        let level: 1 | 2 | 3 | null = null;
        if (HEADING_LEVEL_1_RX.test(line)) level = 1;
        else if (HEADING_LEVEL_2_RX.test(line)) level = 2;
        else if (HEADING_LEVEL_3_RX.test(line)) level = 3;

        if (level !== null) {
          const cleanHeading = line.replace(/[.:]+$/, '').trim();
          const key = `${page.pageNumber}::${cleanHeading}`;
          if (!seen.has(key)) {
            seen.add(key);
            entries.push({
              id: `toc-${book.id}-${page.pageNumber}-l${lineIdx}`,
              title: cleanHeading,
              pageNumber: page.pageNumber,
              level,
            });
          }
        }
      }
    }
  }

  return entries.sort((a, b) => a.pageNumber - b.pageNumber);
}

/**
 * Splits main text (المتن) from bottom footnotes (الحاشية / الهامش) when delimited by a classic separator line.
 */
export function splitBookPageFootnotes(text: string): {
  mainText: string;
  footnotes: string[];
} {
  if (!text) return { mainText: '', footnotes: [] };
  const lines = text.split(/\r?\n/);
  const sepIdx = lines.findIndex((line) => /^\s*([_\-=ـ]{5,})\s*$/.test(line));
  if (sepIdx !== -1 && sepIdx < lines.length - 1) {
    const mainText = lines.slice(0, sepIdx).join('\n').trim();
    const footnotes = lines
      .slice(sepIdx + 1)
      .map((l) => l.trim())
      .filter(Boolean);
    if (mainText && footnotes.length > 0) {
      return { mainText, footnotes };
    }
  }
  return { mainText: text, footnotes: [] };
}

/**
 * Checks whether normalized content contains any word from excludeQuery (NOT filter).
 */
export function containsExcludedTerms(
  content: string,
  excludeQuery: string
): boolean {
  const trimmed = excludeQuery.trim();
  if (!trimmed) return false;
  const normContent = normalizeArabic(cleanArabicExtractedText(content), true);
  const tokens = normalizeArabic(trimmed, true).split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return false;

  for (const tok of tokens) {
    if (normContent.includes(tok)) {
      return true;
    }
  }
  return false;
}

/**
 * Literal exact-stem matcher (without affix expansion) when user disables morphological affix matching.
 */
function searchLiteralArabic(
  query: string,
  content: string,
  mode: SearchMode
): { matched: boolean; score: number; snippet: string; matchedTerms: string[] } {
  const cleanedContent = cleanArabicExtractedText(content);
  const normContent = normalizeArabic(cleanedContent, true);
  const normQuery = normalizeArabic(query, true);
  if (!normQuery || !normContent) {
    return { matched: false, score: 0, snippet: '', matchedTerms: [] };
  }

  if (mode === 'phrase') {
    const idx = normContent.indexOf(normQuery);
    if (idx === -1) return { matched: false, score: 0, snippet: '', matchedTerms: [] };
    const start = Math.max(0, idx - 80);
    const end = Math.min(cleanedContent.length, idx + normQuery.length + 80);
    let snippet = cleanedContent.slice(start, end).trim();
    if (start > 0) snippet = '… ' + snippet;
    if (end < cleanedContent.length) snippet += ' …';
    return { matched: true, score: 100, snippet, matchedTerms: [query.trim()] };
  }

  const normTokens = normQuery.split(/\s+/).filter(Boolean);
  const rawTokens = query.trim().split(/\s+/).filter(Boolean);
  let matchedCount = 0;
  let firstIdx = -1;
  const matchedTerms: string[] = [];

  for (let i = 0; i < normTokens.length; i++) {
    const tok = normTokens[i];
    const rx = new RegExp(`(?:^|[\\s،.;:()\\[\\]«»"'\\-])${escapeRegExp(tok)}(?:$|[\\s،.;:()\\[\\]«»"'\\-])`, 'i');
    const match = rx.exec(normContent);
    if (match) {
      matchedCount++;
      matchedTerms.push(rawTokens[i] || tok);
      if (firstIdx === -1) firstIdx = match.index;
    }
  }

  const isMatched = mode === 'all' ? matchedCount === normTokens.length : matchedCount > 0;
  if (!isMatched || firstIdx === -1) {
    return { matched: false, score: 0, snippet: '', matchedTerms: [] };
  }

  const start = Math.max(0, firstIdx - 80);
  const end = Math.min(cleanedContent.length, firstIdx + 120);
  let snippet = cleanedContent.slice(start, end).trim();
  if (start > 0) snippet = '… ' + snippet;
  if (end < cleanedContent.length) snippet += ' …';

  return {
    matched: true,
    score: Math.round((matchedCount / normTokens.length) * 95),
    snippet,
    matchedTerms,
  };
}

/**
 * Shamela-grade multi-condition search engine supporting:
 * - Multi-branch & multi-book scope selection
 * - Boolean AND / Phrase / OR + NOT Exclusion ("ليس فيها")
 * - Optional morphological affix matching vs exact literal words
 * - Search in full text, titles only, or metadata cards
 */
export function searchAdvancedShamela(
  books: LegalBook[],
  branches: LegalBranch[],
  options: ShamelaSearchOptions
): LegalSearchResult[] {
  const trimmed = options.query.trim();
  if (!trimmed) return [];

  const ignoreAffixes = options.ignoreAffixes !== false;
  const searchIn = options.searchIn || 'all';
  const excludeQuery = options.excludeQuery?.trim() || '';
  const sortBy = options.sortBy || 'book';

  // Filter scope books
  let targetBooks = books;
  const hasBookSelection = options.selectedBookIds && options.selectedBookIds.length > 0;
  const hasBranchSelection = options.selectedBranchIds && options.selectedBranchIds.length > 0;

  if (hasBookSelection || hasBranchSelection) {
    const bookSet = new Set(options.selectedBookIds || []);
    const branchSet = new Set(options.selectedBranchIds || []);
    targetBooks = books.filter(
      (b) => bookSet.has(b.id) || branchSet.has(b.branchId)
    );
  }

  const branchMap = new Map(branches.map((b) => [b.id, b.name]));
  const results: LegalSearchResult[] = [];

  const runMatch = (text: string) =>
    ignoreAffixes
      ? searchInArabic(trimmed, text, options.mode)
      : searchLiteralArabic(trimmed, text, options.mode);

  for (const book of targetBooks) {
    const branchName = branchMap.get(book.branchId) || 'فرع قانوني';

    // 1. Metadata match (when searchIn is 'all' or 'meta')
    if (searchIn === 'all' || searchIn === 'meta') {
      const metadataCombined = [
        book.title,
        book.author,
        book.publisher || '',
        book.tags ? book.tags.join(' ') : '',
      ].join(' ');

      if (!containsExcludedTerms(metadataCombined, excludeQuery)) {
        const metaMatch = runMatch(metadataCombined);
        if (metaMatch.matched) {
          results.push({
            bookId: book.id,
            bookTitle: book.title,
            author: book.author,
            publisher: book.publisher,
            year: book.year,
            branchId: book.branchId,
            branchName,
            pageNumber: 1,
            chapterTitle: 'بطاقة ومعلومات الكتاب',
            snippet: `[بطاقة الكتاب] «${book.title}» — المؤلف: ${book.author}${book.publisher ? ` (${book.publisher})` : ''}`,
            fullPageText: book.pages?.[0]?.text || metadataCombined,
            matchedTerms: metaMatch.matchedTerms,
            score: metaMatch.score + 15,
          });
        }
      }
    }

    if (searchIn === 'meta') continue;

    // 2. Pages / Titles match
    if (book.pages && book.pages.length > 0) {
      for (const page of book.pages) {
        let targetText = '';
        if (searchIn === 'titles') {
          const headings: string[] = [];
          if (page.chapterTitle) headings.push(page.chapterTitle);
          if (page.text) {
            for (const line of page.text.split(/\r?\n/)) {
              const cleaned = cleanArabicExtractedText(line).trim();
              if (
                cleaned.length >= 4 &&
                cleaned.length <= 110 &&
                (HEADING_LEVEL_1_RX.test(cleaned) ||
                  HEADING_LEVEL_2_RX.test(cleaned) ||
                  HEADING_LEVEL_3_RX.test(cleaned))
              ) {
                headings.push(cleaned);
              }
            }
          }
          targetText = headings.join(' \n ');
        } else {
          targetText = (page.chapterTitle ? `${page.chapterTitle} \n ` : '') + (page.text || '');
        }

        if (!targetText.trim()) continue;
        if (containsExcludedTerms(targetText, excludeQuery)) continue;

        const match = runMatch(targetText);
        if (match.matched) {
          results.push({
            bookId: book.id,
            bookTitle: book.title,
            author: book.author,
            publisher: book.publisher,
            year: book.year,
            branchId: book.branchId,
            branchName,
            pageNumber: page.pageNumber,
            chapterTitle: page.chapterTitle,
            snippet: match.snippet,
            fullPageText: page.text,
            matchedTerms: match.matchedTerms,
            score: match.score,
          });
        }
      }
    }
  }

  return results.sort((a, b) => {
    if (sortBy === 'book') {
      const comp = a.bookTitle.localeCompare(b.bookTitle, 'ar');
      return comp !== 0 ? comp : a.pageNumber - b.pageNumber;
    }
    if (sortBy === 'author') {
      const comp = a.author.localeCompare(b.author, 'ar');
      return comp !== 0 ? comp : a.pageNumber - b.pageNumber;
    }
    if (sortBy === 'page') {
      return a.pageNumber - b.pageNumber;
    }
    return b.score - a.score;
  });
}

/**
 * Finds all page numbers inside a book that match a local search term (for Next/Prev Hit navigation in BookReader).
 */
export function findInBookHits(book: LegalBook, term: string): number[] {
  const cleanTerm = term.trim();
  if (!cleanTerm || !book?.pages?.length) return [];
  const hits: number[] = [];
  for (const page of book.pages) {
    const combined = `${page.chapterTitle || ''}\n${page.text || ''}`;
    const res = searchInArabic(cleanTerm, combined, 'all');
    if (res.matched) {
      hits.push(page.pageNumber);
    }
  }
  return hits;
}

/**
 * Exports an entire book as clean formatted Arabic text (ميزة تصدير الكتاب في المكتبة الشاملة).
 */
export function exportBookAsText(book: LegalBook, branchName: string): string {
  const lines: string[] = [
    '====================================================================',
    `الكتاب: ${book.title}`,
    `المؤلف: ${book.author}`,
    `القسم/الفرع: ${branchName}`,
    `الناشر: ${book.publisher || 'غير محدد'} | السنة: ${book.year || '—'} | الطبعة: ${book.edition || '—'}`,
    `عدد الصفحات: ${book.totalPages || book.pages.length}`,
    '====================================================================',
    '',
  ];

  for (const page of book.pages) {
    lines.push(`--- [ صفحة ${page.pageNumber} ] ${page.chapterTitle ? `— ${page.chapterTitle}` : ''} ---`);
    lines.push(cleanArabicExtractedText(page.text));
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Exports an entire book as a Word-compatible RTL HTML document (.doc).
 */
export function exportBookAsHtmlDoc(book: LegalBook, branchName: string): string {
  const esc = (s: string) =>
    (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const pagesHtml = book.pages
    .map(
      (p) => `
      <div style="margin-bottom:24px; border-bottom:1px solid #d1d5db; padding-bottom:16px;">
        <div style="color:#6b5200; font-size:13px; font-weight:bold; margin-bottom:6px;">
          صفحة (${p.pageNumber})${p.chapterTitle ? ` — ${esc(p.chapterTitle)}` : ''}
        </div>
        <div style="font-size:16px; line-height:1.9; white-space:pre-wrap;">${esc(cleanArabicExtractedText(p.text))}</div>
      </div>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${esc(book.title)}</title>
</head>
<body style="font-family:Amiri, Traditional Arabic, Tahoma, sans-serif; direction:rtl; padding:28px; color:#111827;">
  <div style="text-align:center; border-bottom:2px solid #9a7b14; padding-bottom:16px; margin-bottom:24px;">
    <h1 style="margin:0 0 8px 0; font-size:24px; color:#111827;">${esc(book.title)}</h1>
    <p style="margin:4px 0; color:#4b5563;">المؤلف: <strong>${esc(book.author)}</strong></p>
    <p style="margin:4px 0; color:#6b7280; font-size:13px;">القسم: ${esc(branchName)} | الدار: ${esc(book.publisher || '—')} | السنة: ${esc(book.year || '—')}</p>
  </div>
  ${pagesHtml}
</body>
</html>`;
}

/**
 * Exports Shamela search results into a clean structured TXT report.
 */
export function exportSearchResultsAsText(
  query: string,
  results: LegalSearchResult[]
): string {
  const lines: string[] = [
    `تقرير نتائج البحث في المكتبة القانونية الشاملة`,
    `عبارة البحث: «${query}»`,
    `إجمالي النتائج: ${results.length}`,
    `تاريخ التصدير: ${new Date().toLocaleDateString('ar-EG')}`,
    '====================================================================',
    '',
  ];

  results.forEach((r, idx) => {
    lines.push(`${idx + 1}. الكتاب: ${r.bookTitle} | المؤلف: ${r.author} | الفرع: ${r.branchName} | ص: ${r.pageNumber}`);
    if (r.chapterTitle) lines.push(`   الموضوع: ${r.chapterTitle}`);
    lines.push(`   النص: ${r.snippet}`);
    lines.push('--------------------------------------------------------------------');
  });

  return lines.join('\n');
}

/**
 * Builds list of Arabic variants to highlight in reader / preview panes.
 */
export function buildHighlightTerms(query: string): string[] {
  const words = new Set<string>();
  for (const token of query.trim().split(/\s+/).filter(Boolean)) {
    const variants = getArabicWordVariants(token);
    variants.forEach((v) => {
      if (v.length >= 2) words.add(v);
    });
    if (token.length >= 2) words.add(token);
  }
  return Array.from(words).sort((a, b) => b.length - a.length);
}
