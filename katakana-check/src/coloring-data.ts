// ペンギンの「ぺん」46ピースぬりえ（シート①〜③・清音46字）。
// ぼうし・顔・マフラー・体・つばさ・さかな・足・しっぽなど、体のパーツごとに
// 有機的な丸みのあるピースへ分割している（ドット／モザイクではない）。
// ピースは描画順（奥→手前）に並べ、清音46字をその順に割り当てる。
// セーブ互換: 判定・coloring状態は字（kanji）単位なので、形状変更でも壊れない。
export type PieceColor =
  | "kuro"
  | "hada"
  | "cha"
  | "aka"
  | "pink"
  | "kiiro"
  | "kogecha"
  | "midori"
  | "ao"
  | "orenji"
  | "murasaki";
export interface ColoringPiece {
  kanji: string;
  color: PieceColor;
  part: string;
  d: string;
  cx: number;
  cy: number;
  dot: [number, number];
  bbox: [number, number, number, number];
  /** 漢字のフォントサイズ（viewBox単位。省略時は21＝1年生用） */
  fs?: number;
}
export const COLORING_VIEWBOX = "0 0 760 1020";
export const PIECE_COLORS: Record<PieceColor, { label: string; fill: string; dark: boolean }> = {
  kuro: { label: "くろ", fill: "#3b3436", dark: true },
  hada: { label: "はだいろ", fill: "#f3dfbd", dark: false },
  cha: { label: "ちゃいろ", fill: "#b07a45", dark: true },
  aka: { label: "あか", fill: "#e2483d", dark: true },
  pink: { label: "ぴんく", fill: "#f49ac1", dark: false },
  kiiro: { label: "きいろ", fill: "#f6c945", dark: false },
  kogecha: { label: "こげちゃ", fill: "#7a4a2b", dark: true },
  midori: { label: "みどり", fill: "#4e9b6a", dark: true },
  ao: { label: "あお", fill: "#5b8dd9", dark: true },
  orenji: { label: "おれんじ", fill: "#ef8f3c", dark: false },
  murasaki: { label: "むらさき", fill: "#9b7ec8", dark: true },
};

/** パーツ定義: [部位名, 色, 中心x, 中心y, 半径x, 半径y, 回転(度), 文字x?, 文字y?, 文字サイズ?] */
export type PartSpec = [
  part: string,
  color: PieceColor,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot?: number,
  tx?: number,
  ty?: number,
  fs?: number,
  /** "pointy" = 上がとがった形（ねこの耳） */
  shape?: "pointy",
];

/** 丸みのある有機的な閉曲線（少しだけ膨らみをずらした楕円）を作る */
export function blobPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotDeg = 0,
  wobble = 0.04,
  taper = 0,
): string {
  const rot = (rotDeg * Math.PI) / 180;
  const pts: [number, number][] = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const w = 1 + wobble * Math.sin(a * 3 + cx * 0.01 + cy * 0.013);
    const taperW = 1 - taper * Math.max(0, -Math.sin(a)) ** 1.5;
    const ex = Math.cos(a) * rx * w * taperW;
    const ey = Math.sin(a) * ry * w;
    pts.push([
      cx + ex * Math.cos(rot) - ey * Math.sin(rot),
      cy + ex * Math.sin(rot) + ey * Math.cos(rot),
    ]);
  }
  // Catmull-Rom → ベジェで滑らかにつなぐ
  let d = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % N]!;
    const p3 = pts[(i + 2) % N]!;
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}

export function piecesFromParts(kanjis: string, parts: PartSpec[]): ColoringPiece[] {
  const chars = [...kanjis];
  return parts.map((spec, i) => {
    const [part, color, cx, cy, rx, ry, rot = 0, tx, ty, fsIn, shape] = spec;
    const textX = tx ?? cx;
    const textY = ty ?? cy;
    const fs = fsIn ?? (Math.min(rx, ry) >= 58 ? 27 : Math.min(rx, ry) >= 44 ? 24 : Math.min(rx, ry) >= 32 ? 21 : 18);
    // 色のまる（ドット）は文字の右上、ピースの中に収まる位置へ
    let dotX = textX + rx * 0.55;
    let dotY = textY - ry * 0.55;
    const norm = Math.hypot((dotX - cx) / rx, (dotY - cy) / ry);
    if (norm > 0.82) {
      dotX = cx + ((dotX - cx) * 0.82) / norm;
      dotY = cy + ((dotY - cy) * 0.82) / norm;
    }
    const rad = (rot * Math.PI) / 180;
    const ex = Math.hypot(rx * Math.cos(rad), ry * Math.sin(rad)) * 1.06;
    const ey = Math.hypot(rx * Math.sin(rad), ry * Math.cos(rad)) * 1.06;
    return {
      kanji: chars[i]!,
      color,
      part,
      d: blobPath(cx, cy, rx, ry, rot, 0.04, shape === "pointy" ? 0.72 : 0),
      cx: textX,
      cy: textY,
      dot: [Math.round(dotX * 10) / 10, Math.round(dotY * 10) / 10],
      bbox: [cx - ex, cy - ey, cx + ex, cy + ey],
      fs,
    };
  });
}

const SEION46 = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";

// ペンギンの「ぺん」: 描画順（奥→手前）で46パーツ
const PEN_PARTS: PartSpec[] = [
  // しっぽ・ぼうし（うえ）
  ["しっぽ", "ao", 148, 815, 68, 60, -10, 140, 815],
  ["ぼうし（ひだりうえ）", "aka", 300, 218, 78, 58, -10, 272, 205],
  ["ぼうし（ひだり）", "aka", 272, 292, 80, 60, -8, 242, 282],
  ["ぼうし（ひだりした）", "aka", 292, 356, 78, 52, -6, 252, 350],
  ["ぼうし（みぎうえ）", "aka", 460, 218, 78, 58, 10, 488, 205],
  ["ぼうし（みぎ）", "aka", 488, 292, 80, 60, 8, 518, 282],
  ["ぼうし（みぎした）", "aka", 468, 356, 78, 52, 6, 508, 350],
  // 体（あおい せなかと しろい おなか）
  ["からだ（ひだり）", "ao", 248, 768, 76, 108, 6],
  ["からだ（みぎ）", "ao", 512, 768, 76, 108, -6],
  ["からだ（ひだりした）", "ao", 305, 862, 98, 76, 4, 255, 875],
  ["からだ（みぎした）", "ao", 455, 862, 98, 76, -4, 505, 875],
  ["むね（ひだり）", "ao", 302, 682, 96, 80, -5, 272, 662],
  ["むね（みぎ）", "ao", 458, 682, 96, 80, 5, 488, 662],
  ["おなか（ひだり）", "hada", 315, 778, 82, 92, 0, 292, 762],
  ["おなか（みぎ）", "hada", 445, 778, 82, 92, 0, 468, 762],
  // つばさ
  ["つばさ（ひだり）", "ao", 192, 688, 54, 96, 18],
  ["つばさの さき（ひだり）", "ao", 224, 792, 50, 68, 10],
  ["つばさ（みぎ）", "ao", 568, 688, 54, 96, -18],
  ["つばさの さき（みぎ）", "ao", 536, 792, 50, 68, -10],
  // 足
  ["あし（ひだり）", "orenji", 238, 948, 106, 54, -4, 262, 948],
  ["あし（みぎ）", "orenji", 522, 948, 106, 54, 4, 498, 948],
  // 顔
  ["おでこ（ひだり）", "ao", 295, 398, 96, 76, -6, 250, 388],
  ["おでこ", "ao", 380, 378, 102, 82, 0, 342, 365],
  ["おでこ（みぎ）", "ao", 465, 398, 96, 76, 6, 510, 388],
  ["ほっぺ（ひだり）", "hada", 252, 488, 86, 88, 0, 242, 482],
  ["ほっぺ（みぎ）", "hada", 508, 488, 86, 88, 0, 518, 482],
  ["おくち（ひだり）", "hada", 330, 540, 80, 64, -4, 335, 522],
  ["おくち（みぎ）", "hada", 430, 540, 80, 64, 4, 425, 522],
  ["あご", "hada", 380, 596, 96, 58, 0],
  ["ほっぺの ぴんく（ひだり）", "pink", 248, 550, 40, 26, -8, 248, 550, 18],
  ["ほっぺの ぴんく（みぎ）", "pink", 512, 550, 40, 26, 8, 512, 550, 18],
  // ぼうしの しま・ぼんぼん
  ["ぼうしの しま（ひだり）", "kiiro", 318, 232, 34, 40, -10],
  ["ぼうしの しま（ひだり）", "kiiro", 322, 308, 36, 42, -8],
  ["ぼうしの しま（みぎ）", "kiiro", 442, 232, 34, 40, 10],
  ["ぼうしの しま（みぎ）", "kiiro", 438, 308, 36, 42, 8],
  ["ぼんぼん", "kiiro", 380, 176, 46, 40, 0, 380, 176, 20],
  // マフラー（くびの よこ）
  ["まふらー（うえ）", "midori", 592, 540, 42, 58, -14, 590, 528, 20],
  ["まふらー（した）", "midori", 618, 640, 44, 62, -10, 616, 632, 20],
  ["まふらーの さき", "kiiro", 632, 736, 34, 40, -6, 632, 736, 18],
  // さかな（抱えている）
  ["さかなの ひれ", "ao", 342, 722, 28, 56, -26, 338, 716, 18],
  ["さかなの ひれ", "ao", 418, 722, 28, 56, 26, 422, 716, 18],
  ["さかな（うえ）", "murasaki", 380, 798, 64, 56, 0],
  ["さかな（まんなか）", "murasaki", 380, 876, 49, 62, 0],
  ["さかなの しっぽ", "murasaki", 380, 950, 30, 54, 0, 380, 946, 18],
  // 足の うら
  ["あしの うら（ひだり）", "kiiro", 182, 950, 34, 27, -6, 182, 950, 18],
  ["あしの うら（みぎ）", "kiiro", 578, 950, 34, 27, 6, 578, 950, 18],
];

export const COLORING_PIECES: ColoringPiece[] = piecesFromParts(SEION46, PEN_PARTS);

// 目・くちばし・さかなの線（いつも見える顔の部品）
export const COLORING_DECO: { d: string; fill: string; stroke: string; width: number }[] = [
  { d: blobPath(322, 466, 13, 19, 0, 0), fill: "#33302e", stroke: "#33302e", width: 1 },
  { d: blobPath(438, 466, 13, 19, 0, 0), fill: "#33302e", stroke: "#33302e", width: 1 },
  { d: blobPath(318, 458, 4.5, 6, 0, 0), fill: "#ffffff", stroke: "none", width: 0 },
  { d: blobPath(434, 458, 4.5, 6, 0, 0), fill: "#ffffff", stroke: "none", width: 0 },
  { d: blobPath(380, 522, 26, 15, 0, 0), fill: "#ef8f3c", stroke: "#33302e", width: 1.6 },
  { d: "M356 522 Q380 534 404 522", fill: "none", stroke: "#b85c1e", width: 3 },
  { d: "M348 788 L386 782 M356 866 L398 858 M366 936 L394 930", fill: "none", stroke: "#5b4a8a", width: 3 },
];
