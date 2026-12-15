import { buildBank } from '../logic/bank';
import type { BankFile, TryoutFile, TryoutPackage } from '../logic/types';
import { INCLUDE_DRAFT_QUESTIONS } from '../config';

import mat6 from '../../content/questions/mat-6.json';
import mat9 from '../../content/questions/mat-9.json';
import mat12 from '../../content/questions/mat-12.json';
import bin6 from '../../content/questions/bin-6.json';
import bin9 from '../../content/questions/bin-9.json';
import bin12 from '../../content/questions/bin-12.json';
import bing12 from '../../content/questions/bing-12.json';
import tryouts from '../../content/tryouts.json';

const files = [mat6, mat9, mat12, bin6, bin9, bin12, bing12] as unknown as BankFile[];

/** Bank soal yang dibundel bersama aplikasi (offline). */
export const bank = buildBank(files, INCLUDE_DRAFT_QUESTIONS ? ['draft', 'reviewed', 'published'] : ['reviewed', 'published']);

/** Paket tryout resmi yang dibundel (lihat tryout.ts untuk validasi). */
export const tryoutPackages: TryoutPackage[] = (tryouts as unknown as TryoutFile).packages;
