import test from 'node:test';
import assert from 'node:assert/strict';
import { removeTashkeel, normalizeArabic, searchInArabic, formatLegalCitation } from './arabicUtils';

test('removeTashkeel removes all Arabic diacritics', () => {
  const withTashkeel = 'القَانُونُ المَدَنِيُّ وَالعُقُودُ المَبْرَمَةُ';
  const withoutTashkeel = removeTashkeel(withTashkeel);
  assert.equal(withoutTashkeel, 'القانون المدني والعقود المبرمة');
});

test('normalizeArabic unifies Alef forms, Taa Marbuta, and Yaa', () => {
  const variations = 'الإِثْبَاتُ فِي الجِنَايَاتِ وَالمَسْؤُولِيَّةِ';
  assert.equal(normalizeArabic(variations, false), 'الاثبات في الجنايات والمسؤوليه');
  assert.equal(normalizeArabic(variations, true), 'الاثبات في الجنايات والمسءوليه');
});

test('searchInArabic matches words regardless of diacritics or spelling variants', () => {
  const content = 'تعتبر المادة ١٢٣ من القانون المدني أساس التعويض عن الخطأ التقصيري وغير العمدي.';
  
  // Test query with different diacritics and hamza
  const query = 'الخطا التقصيري';
  const result = searchInArabic(query, content, 'all');

  assert.equal(result.matched, true);
  assert.ok(result.snippet.includes('التعويض'));
});

test('formatLegalCitation produces well-formatted legal reference string', () => {
  const citation = formatLegalCitation(
    'الوسيط في شرح القانون المدني',
    'د. عبد الرزاق السنهوري',
    145,
    'دار النهضة العربية',
    '1985',
    'العقد شريعة المتعاقدين فلا يجوز نقضه ولا تعديله إلا باتفاق الطرفين'
  );

  assert.ok(citation.includes('العقد شريعة المتعاقدين'));
  assert.ok(citation.includes('الوسيط في شرح القانون المدني'));
  assert.ok(citation.includes('الصفحة: [145]'));
});
