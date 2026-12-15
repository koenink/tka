import { isEmptySelection } from './scoring.ts';
import type { Question, Selection } from './types.ts';

function optionText(q: Question, id: string): string {
  return q.options.find((o) => o.id === id)?.text ?? id;
}

/** Kunci jawaban sebagai daftar baris teks. Tanpa huruf opsi karena urutan tampil opsi diacak saat sesi. */
export function describeKey(q: Question): string[] {
  if (q.type === 'category') {
    const key = q.answer as Record<string, boolean>;
    return q.options.map((o) => `${o.text} → ${key[o.id] ? 'Benar' : 'Salah'}`);
  }
  return (q.answer as string[]).map((id) => optionText(q, id));
}

/** Jawaban siswa sebagai daftar baris teks ("Tidak dijawab" jika kosong). */
export function describeSelection(q: Question, selected: Selection | null): string[] {
  if (isEmptySelection(selected)) return ['Tidak dijawab'];
  if (q.type === 'category') {
    const map = selected as Record<string, boolean>;
    return q.options.map((o) => `${o.text} → ${map[o.id] === undefined ? 'belum dijawab' : map[o.id] ? 'Benar' : 'Salah'}`);
  }
  return (selected as string[]).map((id) => optionText(q, id));
}
