import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeKey, describeSelection } from '../src/logic/review.ts';
import { loadBank } from './helpers.ts';

const bank = loadBank();
const single = bank.byId['MAT6-002'];
const multi = bank.byId['MAT12-021'];
const cat = bank.byId['MAT6-009'];

test('kunci dan jawaban single/multi ditulis sebagai teks opsi', () => {
  assert.deepEqual(describeKey(single), ['36']);
  assert.deepEqual(describeSelection(single, ['a']), ['6']);
  assert.deepEqual(describeKey(multi), ['Rata-rata nilai adalah 84.', 'Modus nilai adalah 80.']);
});

test('kategori ditulis per pernyataan dan kosong menjadi "Tidak dijawab"', () => {
  assert.deepEqual(describeKey(cat), ['1/2 sama dengan 0,5. → Benar', '3/5 sama dengan 0,35. → Salah', '25% sama dengan 1/4. → Benar']);
  assert.deepEqual(describeSelection(cat, { s1: true, s3: false }), [
    '1/2 sama dengan 0,5. → Benar',
    '3/5 sama dengan 0,35. → belum dijawab',
    '25% sama dengan 1/4. → Salah',
  ]);
  assert.deepEqual(describeSelection(single, null), ['Tidak dijawab']);
  assert.deepEqual(describeSelection(cat, {}), ['Tidak dijawab']);
});
