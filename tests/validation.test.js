import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanSingleLine,
  fileExtension,
  makeReceiptId,
  parseUploadPathname,
  sanitizeFileName,
  validateFileList,
  validateLink,
  validateSubmissionDetails,
} from '../lib/validation.js';

const validInput = {
  studentName: '  Elif   Yılmaz ',
  className: '5-A',
  assignment: ' Güneş sistemi maketi ',
  note: 'Modeli kartondan yaptım.',
  link: 'https://scratch.mit.edu/projects/123',
};

const UPLOAD_A = '11111111-1111-4111-8111-111111111111';
const UPLOAD_B = '22222222-2222-4222-8222-222222222222';
const FILE_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const FILE_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

test('sınıf listesi istenen dokuz sınıfı içerir, 8. sınıfı içermez', async () => {
  const { CLASSES } = await import('../lib/constants.js');
  assert.deepEqual(CLASSES, ['5-A', '5-B', '6-A', '6-B', '7-A', '9-A', '9-B', '10-A', '10-B']);
  assert.equal(CLASSES.includes('8-A'), false);
});

test('geçerli teslim bilgileri normalize edilir', () => {
  const result = validateSubmissionDetails(validInput);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, {});
  assert.equal(result.value.studentName, 'Elif Yılmaz');
  assert.equal(result.value.assignment, 'Güneş sistemi maketi');
  assert.equal(result.value.className, '5-A');
  assert.equal(result.value.link, validInput.link);
});

test('eksik ad, ödev, sınıf ve bağlantı hataları döner', () => {
  const result = validateSubmissionDetails({
    studentName: 'A',
    className: '8-A',
    assignment: '',
    link: 'javascript:alert(1)',
    note: 'x'.repeat(601),
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.studentName);
  assert.ok(result.errors.assignment);
  assert.ok(result.errors.className);
  assert.ok(result.errors.link);
  assert.ok(result.errors.note);
  assert.equal(result.value.link, '');
});

test('bağlantı yalnızca http ve https protokollerine izin verir', () => {
  assert.equal(validateLink('').ok, true);
  assert.equal(validateLink('https://example.com/odev').ok, true);
  assert.equal(validateLink('http://example.com').ok, true);
  assert.equal(validateLink('ftp://example.com').ok, false);
  assert.equal(validateLink('javascript:alert(1)').ok, false);
  assert.equal(validateLink('https://kullanici:sifre@example.com').ok, false);
  assert.equal(validateLink('https://localhost/odev').ok, true);
  assert.equal(validateLink('https://badiş').ok, false);
  assert.equal(validateLink('x'.repeat(2049)).ok, false);
});

test('metin temizliği fazla boşlukları ve satır sonlarını düzenler', () => {
  assert.equal(cleanSingleLine('  Elif \n  Yılmaz\t', 80), 'Elif Yılmaz');
});

test('dosya adı yoldan arındırılır ve uzantı yoksa eklenir', () => {
  assert.equal(fileExtension('odev.PDF'), 'pdf');
  assert.equal(fileExtension('.jpg'), '');
  assert.equal(fileExtension('dosya'), '');
  assert.equal(sanitizeFileName('../../etc/passwd', 'pdf'), 'passwd.pdf');
  assert.equal(sanitizeFileName('C:\\Users\\ogrenci\\ödevim.png', 'png'), 'ödevim.png');
  assert.equal(sanitizeFileName('<script>alert(1)</script>.jpg', 'jpg'), 'script-.jpg');
  assert.equal(sanitizeFileName('', 'pdf'), 'dosya.pdf');
});

test('yükleme yolu kalıbı yalnızca izin verilen biçimi kabul eder', () => {
  const parsed = parseUploadPathname(`uploads/${UPLOAD_A}/${FILE_A}.png`);
  assert.ok(parsed);
  assert.equal(parsed.uploadId, UPLOAD_A);
  assert.equal(parsed.fileId, FILE_A);
  assert.equal(parsed.ext, 'png');
  assert.equal(parsed.spec.type, 'photo');

  for (const bad of [
    `../uploads/${UPLOAD_A}/${FILE_A}.png`,
    `uploads/${UPLOAD_A}/${FILE_A}.exe`,
    `uploads/${UPLOAD_A}/${FILE_A}.html`,
    `submissions/ODV-20261231-ABCDEF.json`,
    `uploads/AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA/${FILE_A}.png`,
    `uploads/${UPLOAD_A}/../../${FILE_A}.png`,
    `uploads/${UPLOAD_A}/${FILE_A}.pdf?x=1`,
  ]) {
    assert.equal(parseUploadPathname(bad), null, bad);
  }
});

test('dosya listesi sayı, tür, boş dosya, boyut, tekrar ve toplam sınırlarını doğrular', () => {
  const makeFile = (name, size) => ({ name, size });
  assert.equal(validateFileList([makeFile('a.pdf', 1000), makeFile('b.jpg', 2000)]).ok, true);
  assert.equal(validateFileList(Array.from({ length: 7 }, (_, i) => makeFile(`f${i}.pdf`, 10))).ok, false);
  assert.equal(validateFileList([makeFile('a.exe', 10)]).ok, false);
  assert.equal(validateFileList([makeFile('bos.pdf', 0)]).ok, false);
  assert.equal(validateFileList([makeFile('buyuk.pdf', 20 * 1024 * 1024 + 1)]).ok, false);
  assert.equal(validateFileList([makeFile('a.pdf', 100), makeFile('a.pdf', 100)]).ok, false);
  assert.equal(
    validateFileList([
      makeFile('a.pdf', 20 * 1024 * 1024),
      makeFile('b.pdf', 20 * 1024 * 1024),
      makeFile('c.pdf', 20 * 1024 * 1024),
      makeFile('d.pdf', 1),
    ]).ok,
    false,
  );
});

test('teslim numarası İstanbul tarihine göre üretilir', () => {
  const id = makeReceiptId(new Date('2026-12-31T21:30:00.000Z'), 'abc123');
  assert.equal(id, 'ODV-20270101-ABC123');
  assert.match(id, /^ODV-\d{8}-[A-F0-9]{6}$/);
});

test('aynı yükleme oturumundaki farklı dosya kimlikleri kabul edilir', () => {
  const first = parseUploadPathname(`uploads/${UPLOAD_A}/${FILE_A}.jpg`);
  const second = parseUploadPathname(`uploads/${UPLOAD_A}/${FILE_B}.pdf`);
  const other = parseUploadPathname(`uploads/${UPLOAD_B}/${FILE_B}.pdf`);
  assert.equal(first.uploadId, second.uploadId);
  assert.notEqual(second.uploadId, other.uploadId);
  assert.equal(first.spec.mime, 'image/jpeg');
  assert.equal(second.spec.mime, 'application/pdf');
});
