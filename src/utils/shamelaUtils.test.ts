import test from 'node:test';
import assert from 'node:assert/strict';
import { LegalBook, LegalBranch } from '../types/library';
import {
  extractBookToc,
  splitBookPageFootnotes,
  searchAdvancedShamela,
  findInBookHits,
  exportBookAsText,
} from './shamelaUtils';

const sampleBranches: LegalBranch[] = [
  { id: 'civil', name: 'القانون المدني', description: 'شروح المدني' },
  { id: 'criminal', name: 'القانون الجنائي', description: 'شروح الجنائي' },
];

const sampleBooks: LegalBook[] = [
  {
    id: 'b1',
    title: 'الوسيط في شرح القانون المدني',
    author: 'د. عبد الرزاق السنهوري',
    branchId: 'civil',
    publisher: 'دار النهضة العربية',
    year: '1998',
    totalPages: 2,
    createdAt: 1,
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'الباب الأول: مصادر الالتزام',
        text: `المبحث الأول: العقد وأركانه
ينعقد العقد بتطابق الإيجاب والقبول وفق مبدأ العقد شريعة المتعاقدين.
ـــــــــــــــــــــــــــــ
(1) السنهوري، الوسيط ج١، ص ٤٥.`,
      },
      {
        pageNumber: 2,
        chapterTitle: 'الفصل الثاني: المسؤولية التقصيرية',
        text: `المطلب الأول: التعويض عن الضرر المادي والأدبي
يلتزم من تسبب بخطئه في إلحاق ضرر بالغير بالتعويض الكامل دون شرط التعمد.`,
      },
    ],
  },
  {
    id: 'b2',
    title: 'شرح قانون العقوبات القسم العام',
    author: 'د. محمود نجيب حسني',
    branchId: 'criminal',
    publisher: 'دار المطبوعات الجامعية',
    year: '2004',
    totalPages: 1,
    createdAt: 2,
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'الباب الأول: أركان الجريمة',
        text: `الركن المادي والمعنوي للجريمة والتعويض المدني التبعي أمام محكمة الجنح.`,
      },
    ],
  },
];

test('extractBookToc detects chapters and structural Arabic headings with levels', () => {
  const toc = extractBookToc(sampleBooks[0]);
  assert.ok(toc.length >= 4);
  assert.equal(toc[0].title, 'الباب الأول: مصادر الالتزام');
  assert.equal(toc[0].level, 1);
  assert.ok(toc.some((entry) => entry.title.includes('المبحث الأول') && entry.level === 2));
  assert.ok(toc.some((entry) => entry.title.includes('المطلب الأول') && entry.level === 3 && entry.pageNumber === 2));
});

test('splitBookPageFootnotes separates Matn and Hashiyah cleanly', () => {
  const { mainText, footnotes } = splitBookPageFootnotes(sampleBooks[0].pages[0].text);
  assert.ok(mainText.includes('ينعقد العقد'));
  assert.equal(footnotes.length, 1);
  assert.ok(footnotes[0].includes('السنهوري'));
});

test('searchAdvancedShamela filters by multi-branch scope and NOT exclusion', () => {
  // Search "التعويض" across both books without exclusion
  const allRes = searchAdvancedShamela(sampleBooks, sampleBranches, {
    query: 'التعويض',
    mode: 'all',
  });
  assert.equal(allRes.length, 2);

  // Exclude pages containing "الجنح" -> drops b2
  const excludedRes = searchAdvancedShamela(sampleBooks, sampleBranches, {
    query: 'التعويض',
    excludeQuery: 'الجنح',
    mode: 'all',
  });
  assert.equal(excludedRes.length, 1);
  assert.equal(excludedRes[0].bookId, 'b1');

  // Filter strictly to criminal branch
  const criminalOnly = searchAdvancedShamela(sampleBooks, sampleBranches, {
    query: 'التعويض',
    mode: 'all',
    selectedBranchIds: ['criminal'],
  });
  assert.equal(criminalOnly.length, 1);
  assert.equal(criminalOnly[0].bookId, 'b2');
});

test('searchAdvancedShamela titles-only search matches chapter headings', () => {
  const titleHits = searchAdvancedShamela(sampleBooks, sampleBranches, {
    query: 'مصادر الالتزام',
    mode: 'all',
    searchIn: 'titles',
  });
  assert.equal(titleHits.length, 1);
  assert.equal(titleHits[0].pageNumber, 1);
});

test('findInBookHits and exportBookAsText work accurately', () => {
  const hits = findInBookHits(sampleBooks[0], 'العقد');
  assert.deepEqual(hits, [1]);

  const exported = exportBookAsText(sampleBooks[0], 'القانون المدني');
  assert.ok(exported.includes('الوسيط في شرح القانون المدني'));
  assert.ok(exported.includes('صفحة 2'));
});
