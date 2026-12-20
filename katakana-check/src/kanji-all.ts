// カタカナ清音46字＋濁音・半濁音25字＝71字の統合データ。
// 学年の概念はなく、4シートに分ける:
//   ①ア行・カ行・サ行（15字） ②タ行・ナ行・ハ行（15字）
//   ③マ行・ヤ行・ラ行・ワ行（16字） ④濁音・半濁音（25字）
// フリガナ基準（清音／全字）は内部区分としてここを正とする。

import { KANJI, type KanjiInfo } from "./kanji-data";
import { KANJI2 } from "./kanji-data2";
import { LEARN, type LearnInfo } from "./learn-data";
import { LEARN2 } from "./learn-data2";

/** 内部区分（1=清音46字、2=濁音・半濁音25字）。ぬりえ・フリガナ基準用 */
export type SchoolGrade = 1 | 2;
/** シート番号 1〜4 */
export type SheetNo = 1 | 2 | 3 | 4;
/** シート切り替え（①〜④）。"both" は合計集計など内部用 */
export type GradeFilter = SheetNo | "both";

export interface KanjiEntry extends KanjiInfo {
  grade: SchoolGrade;
  sheet: SheetNo;
}

/** 清音46字のシート割り当て（ア〜ソ=①、タ〜ホ=②、マ〜ン=③） */
const sheetOfSeion = (index: number): SheetNo =>
  index < 15 ? 1 : index < 30 ? 2 : 3;

export const KANJI1: KanjiEntry[] = KANJI.map((k, i) => ({
  ...k,
  grade: 1,
  sheet: sheetOfSeion(i),
}));
export const KANJI2_LIST: KanjiEntry[] = KANJI2.map((k) => ({
  ...k,
  grade: 2,
  sheet: 4,
}));
export const KANJI_ALL: KanjiEntry[] = [...KANJI1, ...KANJI2_LIST];

export interface SheetDef {
  sheet: SheetNo;
  mark: string;
  short: string;
  label: string;
  kanjis: KanjiEntry[];
}

export const SHEETS: SheetDef[] = [
  { sheet: 1, mark: "①", short: "ア・カ・サ", label: "ア行・カ行・サ行", kanjis: KANJI_ALL.filter((k) => k.sheet === 1) },
  { sheet: 2, mark: "②", short: "タ・ナ・ハ", label: "タ行・ナ行・ハ行", kanjis: KANJI_ALL.filter((k) => k.sheet === 2) },
  { sheet: 3, mark: "③", short: "マ・ヤ・ラ・ワ", label: "マ行・ヤ行・ラ行・ワ行", kanjis: KANJI_ALL.filter((k) => k.sheet === 3) },
  { sheet: 4, mark: "④", short: "だくおん", label: "濁音・半濁音", kanjis: KANJI_ALL.filter((k) => k.sheet === 4) },
];

export const sheetDefOf = (sheet: SheetNo): SheetDef => SHEETS[sheet - 1]!;

const SHEET_BY_KANJI = new Map(KANJI_ALL.map((k) => [k.kanji, k.sheet]));
export const sheetOfKanji = (kanji: string): SheetNo =>
  SHEET_BY_KANJI.get(kanji) ?? 1;

export const LEARN1 = LEARN;
export const LEARN2_LIST = LEARN2;
export const LEARN_ALL: LearnInfo[] = [...LEARN, ...LEARN2];

const GRADE_BY_KANJI = new Map(KANJI_ALL.map((k) => [k.kanji, k.grade]));
export const gradeOfKanji = (kanji: string): SchoolGrade =>
  GRADE_BY_KANJI.get(kanji) ?? 1;

/** 清音までに習うカタカナ（フリガナ基準：清音向け表示） */
export const GRADE1_SET = new Set(KANJI1.map((k) => k.kanji));
/** 全71字（フリガナ基準：濁音向け表示） */
export const GRADE12_SET = new Set(KANJI_ALL.map((k) => k.kanji));

export const knownSetForGrade = (grade: SchoolGrade): Set<string> =>
  grade === 1 ? GRADE1_SET : GRADE12_SET;

export const kanjiListFor = (filter: GradeFilter): KanjiEntry[] =>
  filter === "both" ? KANJI_ALL : sheetDefOf(filter).kanjis;

const LEARN_BY_KANJI = new Map(LEARN_ALL.map((l) => [l.kanji, l]));
export const learnListFor = (filter: GradeFilter): LearnInfo[] =>
  kanjiListFor(filter)
    .map((k) => LEARN_BY_KANJI.get(k.kanji))
    .filter((l): l is LearnInfo => !!l);

const INFO_BY_KANJI = new Map(KANJI_ALL.map((k) => [k.kanji, k]));
export const kanjiInfoAll = (kanji: string): KanjiEntry =>
  INFO_BY_KANJI.get(kanji) ?? KANJI_ALL[0]!;

export const learnInfoAll = (kanji: string): LearnInfo =>
  LEARN_BY_KANJI.get(kanji) ?? LEARN_ALL[0]!;
