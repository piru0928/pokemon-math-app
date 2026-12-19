// 小学1年生80字＋2年生160字＝240字の統合データ。
// 学年切り替え（1年生／2年生／両方）と、フリガナ基準（対象学年までに
// 習う漢字の集合）はここを正とする。

import { KANJI, type KanjiInfo } from "./kanji-data";
import { KANJI2 } from "./kanji-data2";
import { LEARN, type LearnInfo } from "./learn-data";
import { LEARN2 } from "./learn-data2";

export type SchoolGrade = 1 | 2;
export type GradeFilter = SchoolGrade | "both";

export interface KanjiEntry extends KanjiInfo {
  grade: SchoolGrade;
}

export const KANJI1: KanjiEntry[] = KANJI.map((k) => ({ ...k, grade: 1 }));
export const KANJI2_LIST: KanjiEntry[] = KANJI2.map((k) => ({ ...k, grade: 2 }));
export const KANJI_ALL: KanjiEntry[] = [...KANJI1, ...KANJI2_LIST];

export const LEARN1 = LEARN;
export const LEARN2_LIST = LEARN2;
export const LEARN_ALL: LearnInfo[] = [...LEARN, ...LEARN2];

const GRADE_BY_KANJI = new Map(KANJI_ALL.map((k) => [k.kanji, k.grade]));
export const gradeOfKanji = (kanji: string): SchoolGrade =>
  GRADE_BY_KANJI.get(kanji) ?? 1;

/** 1年生までに習う漢字（フリガナ基準：1年生向け表示） */
export const GRADE1_SET = new Set(KANJI1.map((k) => k.kanji));
/** 2年生までに習う漢字（フリガナ基準：2年生向け表示） */
export const GRADE12_SET = new Set(KANJI_ALL.map((k) => k.kanji));

export const knownSetForGrade = (grade: SchoolGrade): Set<string> =>
  grade === 1 ? GRADE1_SET : GRADE12_SET;

export const kanjiListFor = (filter: GradeFilter): KanjiEntry[] =>
  filter === "both" ? KANJI_ALL : filter === 1 ? KANJI1 : KANJI2_LIST;

export const learnListFor = (filter: GradeFilter): LearnInfo[] =>
  filter === "both" ? LEARN_ALL : filter === 1 ? LEARN1 : LEARN2_LIST;

const INFO_BY_KANJI = new Map(KANJI_ALL.map((k) => [k.kanji, k]));
export const kanjiInfoAll = (kanji: string): KanjiEntry =>
  INFO_BY_KANJI.get(kanji) ?? KANJI_ALL[0]!;

const LEARN_BY_KANJI = new Map(LEARN_ALL.map((k) => [k.kanji, k]));
export const learnInfoAll = (kanji: string): LearnInfo =>
  LEARN_BY_KANJI.get(kanji) ?? LEARN_ALL[0]!;
