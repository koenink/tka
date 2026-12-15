import assert from 'node:assert/strict';
import { test } from 'node:test';
import { subjectsForGrade, GRADES } from '../src/logic/curriculum.ts';
import { gradeAnswer } from '../src/logic/scoring.ts';
import { loadBank, correctSelection, wrongSelection } from './helpers.ts';

const bank = loadBank();

test('bank memuat soal untuk setiap kelas dan mapel wajib', () => {
  for (const g of GRADES) {
    for (const s of subjectsForGrade(g)) {
      const n = bank.questions.filter((q) => q.grade === g && q.subject === s).length;
      assert.ok(n >= 10, `kelas ${g} ${s} hanya ${n} soal`);
    }
  }
});

test('setiap soal bernilai penuh dengan kuncinya dan tidak penuh dengan jawaban salah', () => {
  for (const q of bank.questions) {
    const ok = gradeAnswer(q, correctSelection(q));
    assert.equal(ok.credit, 1, `${q.id} kunci tidak bernilai 1`);
    assert.equal(ok.correct, true, `${q.id} kunci tidak dianggap benar`);
    const bad = gradeAnswer(q, wrongSelection(q));
    assert.equal(bad.correct, false, `${q.id} jawaban salah dianggap benar`);
    assert.ok(bad.credit < 1, `${q.id} jawaban salah bernilai penuh`);
  }
});

test('soal grup selalu merujuk stimulus yang ada', () => {
  for (const q of bank.questions) {
    if (q.group) assert.ok(bank.groups[q.group], `${q.id} merujuk grup ${q.group} yang tidak ada`);
  }
});

test('setiap bab dan kompetensi terdaftar', () => {
  for (const q of bank.questions) {
    assert.ok(bank.chapterById[q.chapter], `${q.id}: bab ${q.chapter} tidak ada`);
    assert.ok(bank.competencies[q.competency], `${q.id}: kompetensi ${q.competency} tidak ada`);
  }
});

test('soal dalam satu grup berada pada bab dan mapel yang sama', () => {
  const seen = new Map<string, string>();
  for (const q of bank.questions) {
    if (!q.group) continue;
    const sig = `${q.subject}:${q.grade}`;
    assert.equal(seen.get(q.group) ?? sig, sig);
    seen.set(q.group, sig);
  }
});
