import { makeRng, shuffle } from './rng.ts';
import type { QuestionHistory } from './stats.ts';
import type { Question } from './types.ts';

type History = Record<string, QuestionHistory>;

/** Mengelompokkan soal grup agar selalu tampil berurutan bersama stimulusnya. */
export function groupUnits(questions: Question[]): Question[][] {
  const units: Question[][] = [];
  const index = new Map<string, number>();
  for (const q of questions) {
    if (q.group) {
      const i = index.get(q.group);
      if (i === undefined) {
        index.set(q.group, units.length);
        units.push([q]);
      } else {
        units[i].push(q);
      }
    } else {
      units.push([q]);
    }
  }
  return units;
}

function takeUnits(units: Question[][], count: number): Question[] {
  const out: Question[] = [];
  for (const u of units) {
    if (out.length >= count) break;
    if (out.length === 0 || out.length + u.length <= count) out.push(...u);
  }
  return out;
}

function unitClass(u: Question[], history: History): number {
  // 0 = belum pernah, 1 = terakhir salah, 2 = terakhir benar
  let cls = 0;
  for (const q of u) {
    const h = history[q.id];
    if (!h) continue;
    cls = Math.max(cls, h.lastCorrect ? 2 : 1);
  }
  return cls;
}

function unitLastAt(u: Question[], history: History): number {
  let t = 0;
  for (const q of u) t = Math.max(t, history[q.id]?.lastAt ?? 0);
  return t;
}

/** Latihan per bab: soal baru dulu, lalu yang terakhir salah, lalu yang terlama dikerjakan benar. */
export function pickPractice(questions: Question[], history: History, count: number, seed: string): Question[] {
  const rng = makeRng(seed);
  const units = shuffle(groupUnits(questions), rng);
  units.sort((a, b) => {
    const ca = unitClass(a, history);
    const cb = unitClass(b, history);
    if (ca !== cb) return ca - cb;
    return unitLastAt(a, history) - unitLastAt(b, history);
  });
  return takeUnits(units, count);
}

/** Kuis harian: set yang sama untuk seluruh pengguna pada hari dan kelas yang sama; mapel digilir. */
export function pickDaily(questions: Question[], day: string, grade: number, count: number): Question[] {
  const bySubject = new Map<string, Question[]>();
  for (const q of questions) {
    const arr = bySubject.get(q.subject) ?? [];
    arr.push(q);
    bySubject.set(q.subject, arr);
  }
  const subjects = [...bySubject.keys()].sort();
  const queues = subjects.map((s) => shuffle(groupUnits(bySubject.get(s) ?? []), makeRng(`daily:${day}:${grade}:${s}`)));
  const out: Question[] = [];
  let progressed = true;
  while (out.length < count && progressed) {
    progressed = false;
    for (const queue of queues) {
      const unit = queue.shift();
      if (!unit) continue;
      progressed = true;
      if (out.length === 0 || out.length + unit.length <= count) out.push(...unit);
      if (out.length >= count) break;
    }
  }
  return out;
}

/** Remedial: soal yang terakhir dijawab salah, yang paling baru salah lebih dulu. */
export function pickRemedial(questions: Question[], history: History, count: number): Question[] {
  const units = groupUnits(questions).filter((u) => u.some((q) => history[q.id] && !history[q.id].lastCorrect));
  units.sort((a, b) => unitLastAt(b, history) - unitLastAt(a, history));
  return takeUnits(units, count);
}

/** Simulasi: sebaran merata antar-bab, urutan ditentukan seed. */
export function pickTryout(questions: Question[], size: number, seed: string): Question[] {
  const byChapter = new Map<string, Question[]>();
  for (const q of questions) {
    const arr = byChapter.get(q.chapter) ?? [];
    arr.push(q);
    byChapter.set(q.chapter, arr);
  }
  const chapterIds = [...byChapter.keys()].sort();
  const queues = chapterIds.map((c) => shuffle(groupUnits(byChapter.get(c) ?? []), makeRng(`${seed}:${c}`)));
  const out: Question[] = [];
  let progressed = true;
  while (out.length < size && progressed) {
    progressed = false;
    for (const queue of queues) {
      const unit = queue.shift();
      if (!unit) continue;
      progressed = true;
      if (out.length === 0 || out.length + unit.length <= size) out.push(...unit);
      if (out.length >= size) break;
    }
  }
  return out;
}

/** Mengacak urutan opsi pilihan ganda (kunci memakai id sehingga tetap benar). Pernyataan kategori tidak diacak. */
export function shuffleOptions(questions: Question[], seed: string): Question[] {
  return questions.map((q) => {
    if (q.type === 'category') return q;
    return { ...q, options: shuffle(q.options, makeRng(`${seed}:${q.id}`)) };
  });
}
