// 成り立ち図解データ（小学1年生配当80字すべて）。
//
// 印刷シートでは成り立ちを文章ではなく図解で示す:
//   象形: ものの絵 → むかしの形（模式図）→ 現在の漢字
//   指事: 基準線と印の位置関係が分かる模式図 → 現在の漢字
//   会意: 部品の絵/字 ＋ 部品 → 現在の漢字
//   形声: 意味の部品 ＋ 音の部品 → 現在の漢字
// むかしの形は甲骨文字そのものではなく、成り立ちの説明として
// 誤りにならない範囲で簡略化した模式図（線画）。
// 各パネルは 100×100 の座標系で、DOM（SVG）とPDF（canvas）の
// 両レンダラーが同じデータを描く。最後のパネル（現在の漢字）は
// レンダラーが自動で追加する。caption は短い説明1〜2行
// （1年生以外の漢字には表示側でフリガナが付く）。

export type Prim =
  | { t: "path"; d: string; fill?: string; stroke?: string; w?: number; dash?: boolean }
  | { t: "circle"; cx: number; cy: number; r: number; fill?: string; stroke?: string; w?: number }
  | { t: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill?: string; stroke?: string; w?: number }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; stroke?: string; w?: number; dash?: boolean }
  | { t: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; sw?: number; rx?: number }
  | { t: "text"; x: number; y: number; s: string; size: number; fill?: string };

export interface DiagramPanel {
  prims?: Prim[];
  glyph?: string;
  label?: string;
}

export interface OriginDiagram {
  panels: DiagramPanel[];
  /** panels の各パネルの後ろに入る記号（最後は現在の漢字への矢印） */
  ops: ("→" | "+")[];
  caption: string;
}

const INK = "#2b3a2f";
const GREEN = "#2f6b4f";
const RED = "#c8402e";
const AMBER = "#e8a13a";
const BLUE = "#4a86a8";
const BROWN = "#8a5a33";
const LGREEN = "#bcd8c2";
const LBLUE = "#c7dde8";
const CREAM = "#f3e2b8";
const GRAY = "#8a978c";
const PINK = "#e8a0a0";

/** 線画パス */
const s = (d: string, w = 5, stroke: string = INK): Prim => ({ t: "path", d, w, stroke, fill: "none" });
/** 塗りパス */
const f = (d: string, fill: string): Prim => ({ t: "path", d, fill, stroke: "none" });
/** 塗り＋輪郭パス */
const fs = (d: string, fill: string, stroke: string = INK, w = 4): Prim => ({ t: "path", d, fill, stroke, w });
const c = (cx: number, cy: number, r: number, fill = "none", stroke: string = INK, w = 4): Prim => ({
  t: "circle", cx, cy, r, fill, stroke, w,
});
const dot = (cx: number, cy: number, r = 4, fill: string = RED): Prim => ({
  t: "circle", cx, cy, r, fill, stroke: "none",
});
const l = (x1: number, y1: number, x2: number, y2: number, stroke: string = INK, w = 5, dash = false): Prim => ({
  t: "line", x1, y1, x2, y2, stroke, w, dash,
});
const txt = (str: string, x = 50, y = 70, size = 58, fill: string = INK): Prim => ({
  t: "text", x, y, s: str, size, fill,
});

/* ---------- ものの絵（イラスト） ---------- */

const person: Prim[] = [
  c(50, 20, 11, CREAM),
  l(50, 31, 50, 62),
  l(50, 42, 28, 56),
  l(50, 42, 72, 56),
  l(50, 62, 34, 90),
  l(50, 62, 66, 90),
];

const ICONS: Record<string, Prim[]> = {
  sun: [
    c(50, 50, 24, AMBER, INK, 4),
    l(50, 8, 50, 18), l(50, 82, 50, 92), l(8, 50, 18, 50), l(82, 50, 92, 50),
    l(20, 20, 27, 27), l(73, 73, 80, 80), l(80, 20, 73, 27), l(27, 73, 20, 80),
  ],
  moon: [fs("M66 10 A42 42 0 1 0 66 90 A33 33 0 1 1 66 10 Z", CREAM)],
  evening: [
    fs("M72 8 A34 34 0 1 0 72 62 A26 26 0 1 1 72 8 Z", CREAM),
    l(8, 86, 92, 86, GREEN, 5),
    fs("M18 86 A14 14 0 0 1 46 86 Z", AMBER),
  ],
  sunrise: [
    fs("M24 72 A26 26 0 0 1 76 72 Z", AMBER),
    l(6, 72, 94, 72, GREEN, 5),
    l(50, 22, 50, 34), l(20, 34, 28, 42), l(80, 34, 72, 42),
    l(14, 86, 86, 86, GRAY, 4, true),
  ],
  mountain: [
    fs("M4 88 L34 28 L48 54 L64 18 L96 88 Z", LGREEN, GREEN, 4),
    f("M64 18 L74 36 L64 30 L55 38 Z", "#ffffff"),
    f("M34 28 L42 42 L34 37 L27 44 Z", "#ffffff"),
  ],
  river: [
    s("M28 8 C18 32 38 52 28 92", 6, BLUE),
    s("M52 8 C42 32 62 52 52 92", 6, BLUE),
    s("M76 8 C66 32 86 52 76 92", 6, BLUE),
  ],
  tree: [
    { t: "rect", x: 45, y: 56, w: 10, h: 34, fill: BROWN, stroke: INK, sw: 3 },
    c(50, 34, 24, LGREEN, GREEN, 4),
    c(30, 48, 15, LGREEN, GREEN, 4),
    c(70, 48, 15, LGREEN, GREEN, 4),
  ],
  rain: [
    fs("M28 52 A16 16 0 0 1 34 22 A20 20 0 0 1 72 24 A15 15 0 0 1 74 52 Z", LBLUE, BLUE, 4),
    l(30, 64, 24, 82, BLUE, 5), l(50, 64, 44, 82, BLUE, 5), l(70, 64, 64, 82, BLUE, 5),
  ],
  dog: [
    { t: "ellipse", cx: 46, cy: 58, rx: 30, ry: 17, fill: CREAM, stroke: INK, w: 4 },
    c(78, 40, 15, CREAM),
    fs("M70 28 L62 12 L80 20 Z", BROWN),
    dot(82, 38, 3, INK),
    l(24, 70, 22, 90), l(38, 72, 38, 90), l(58, 72, 58, 90), l(70, 68, 74, 90),
    s("M17 52 C6 44 6 30 14 24", 5, BROWN),
  ],
  shell: [
    fs("M14 78 A40 40 0 0 1 86 78 L64 86 L36 86 Z", PINK),
    s("M50 84 L50 40", 4, RED), s("M42 84 L28 50", 4, RED), s("M58 84 L72 50", 4, RED),
    s("M36 85 L16 68", 4, RED), s("M64 85 L84 68", 4, RED),
  ],
  cart: [
    { t: "rect", x: 30, y: 26, w: 40, h: 30, fill: CREAM, stroke: INK, sw: 4 },
    c(32, 72, 15, "none", INK, 5), c(68, 72, 15, "none", INK, 5),
    l(17, 72, 47, 72, INK, 3), l(32, 57, 32, 87, INK, 3),
    l(53, 72, 83, 72, INK, 3), l(68, 57, 68, 87, INK, 3),
    l(30, 40, 12, 30), l(70, 40, 88, 30),
  ],
  hand: [
    fs("M34 92 L34 46 C34 38 44 38 44 46 L44 30 C44 22 54 22 54 30 L54 44 L54 28 C54 20 64 20 64 28 L64 48 C72 40 80 46 76 56 C72 68 70 78 70 92 Z", CREAM),
  ],
  eye: [
    fs("M6 50 C26 22 74 22 94 50 C74 78 26 78 6 50 Z", "#ffffff"),
    c(50, 50, 15, BROWN),
    dot(50, 50, 6, INK),
  ],
  mouth: [
    fs("M14 52 C30 34 44 42 50 48 C56 42 70 34 86 52 C70 76 30 76 14 52 Z", PINK, RED, 4),
    s("M14 52 C34 60 66 60 86 52", 4, RED),
  ],
  ear: [
    fs("M64 12 C34 12 24 38 30 62 C35 84 58 92 72 80 C84 70 80 54 68 50 C58 47 52 56 56 66", CREAM),
    s("M58 30 C42 32 38 48 44 60", 4, BROWN),
  ],
  foot: [
    fs("M38 14 C52 14 58 30 56 46 C54 60 62 70 66 80 C68 90 56 94 46 92 C34 90 30 78 32 62 L34 30 C34 20 32 14 38 14 Z", CREAM),
    c(70, 84, 6, CREAM), c(76, 70, 5, CREAM), c(78, 56, 4.5, CREAM),
  ],
  person,
  woman: [
    c(50, 18, 11, CREAM),
    fs("M50 30 L74 78 L26 78 Z", PINK),
    l(16, 88, 84, 88, INK, 5),
    l(42, 46, 28, 62), l(58, 46, 72, 62),
  ],
  baby: [
    c(50, 30, 17, CREAM),
    dot(44, 28, 2.5, INK), dot(56, 28, 2.5, INK),
    s("M44 38 C48 42 52 42 56 38", 3.5, RED),
    l(50, 47, 50, 72),
    l(50, 54, 24, 42), l(50, 54, 76, 42),
    l(50, 72, 36, 90), l(50, 72, 64, 90),
  ],
  fire: [
    fs("M50 6 C60 28 82 40 76 66 C71 88 29 88 24 66 C19 42 38 30 44 16 C47 26 52 30 56 32 C54 22 50 14 50 6 Z", "#e06a3a", RED, 4),
    fs("M50 44 C58 56 64 62 60 74 C56 84 42 84 39 74 C36 62 44 54 50 44 Z", AMBER, "none"),
  ],
  waves: [
    s("M8 34 C22 22 36 46 50 34 C64 22 78 46 92 34", 6, BLUE),
    s("M8 56 C22 44 36 68 50 56 C64 44 78 68 92 56", 6, BLUE),
    s("M8 78 C22 66 36 90 50 78 C64 66 78 90 92 78", 6, BLUE),
  ],
  flower: [
    c(50, 22, 12, PINK, RED, 3), c(30, 36, 12, PINK, RED, 3), c(70, 36, 12, PINK, RED, 3),
    c(38, 54, 12, PINK, RED, 3), c(62, 54, 12, PINK, RED, 3),
    c(50, 40, 10, AMBER),
    l(50, 62, 50, 92, GREEN, 5),
    fs("M50 78 C64 68 78 72 80 84 C68 90 54 88 50 78 Z", LGREEN, GREEN, 3),
  ],
  grass: [
    s("M26 92 C24 62 16 40 8 26", 6, GREEN),
    s("M42 92 C42 58 38 32 30 14", 6, GREEN),
    s("M58 92 C58 58 62 32 70 14", 6, GREEN),
    s("M74 92 C76 62 84 40 92 26", 6, GREEN),
    l(8, 92, 92, 92, BROWN, 5),
  ],
  bamboo: [
    { t: "rect", x: 42, y: 30, w: 16, h: 62, fill: LGREEN, stroke: GREEN, sw: 4 },
    l(42, 52, 58, 52, GREEN, 4), l(42, 74, 58, 74, GREEN, 4),
    fs("M50 30 C34 12 16 10 8 18 C20 30 40 34 50 30 Z", LGREEN, GREEN, 3),
    fs("M50 30 C66 12 84 10 92 18 C80 30 60 34 50 30 Z", LGREEN, GREEN, 3),
  ],
  snake: [
    s("M22 84 C50 84 30 58 52 52 C74 46 62 26 80 22", 9, GREEN),
    { t: "ellipse", cx: 84, cy: 20, rx: 11, ry: 8, fill: LGREEN, stroke: GREEN, w: 3 },
    dot(87, 18, 2.5, INK),
    l(94, 22, 100, 18, RED, 3),
  ],
  field: [
    { t: "rect", x: 10, y: 18, w: 80, h: 66, fill: LBLUE, stroke: GREEN, sw: 4 },
    l(50, 18, 50, 84, GREEN, 4), l(10, 51, 90, 51, GREEN, 4),
    s("M22 38 C28 30 34 30 40 38", 4, GREEN), s("M62 38 C68 30 74 30 80 38", 4, GREEN),
    s("M22 70 C28 62 34 62 40 70", 4, GREEN), s("M62 70 C68 62 74 62 80 70", 4, GREEN),
  ],
  soil: [
    fs("M14 84 C24 52 40 38 50 38 C60 38 76 52 86 84 Z", "#c9a06a", BROWN, 4),
    l(6, 84, 94, 84, BROWN, 5),
    dot(38, 66, 3, BROWN), dot(58, 58, 3, BROWN), dot(66, 72, 3, BROWN),
  ],
  goldSoil: [
    fs("M14 84 C24 52 40 38 50 38 C60 38 76 52 86 84 Z", "#c9a06a", BROWN, 4),
    l(6, 84, 94, 84, BROWN, 5),
    dot(36, 68, 5, AMBER), dot(54, 56, 5, AMBER), dot(66, 72, 5, AMBER), dot(46, 76, 4, AMBER),
  ],
  stone: [fs("M24 82 L18 50 L40 26 L68 30 L84 56 L76 82 Z", "#cfd6cc", GRAY, 4)],
  cliff: [
    fs("M14 90 L14 18 L58 18 L48 48 L66 48 L56 90 Z", "#cfd6cc", GRAY, 4),
    fs("M66 90 L62 68 L80 60 L90 74 L88 90 Z", "#b9c4b4", GRAY, 4),
  ],
  axe: [
    l(38, 92, 62, 26, BROWN, 8),
    fs("M62 26 C80 14 94 20 96 34 C84 48 68 48 58 40 Z", "#cfd6cc", GRAY, 4),
  ],
  jewel: [
    l(50, 8, 50, 92, BROWN, 4),
    c(50, 26, 12, "#7fc4b5", GREEN, 4),
    c(50, 52, 12, "#7fc4b5", GREEN, 4),
    c(50, 78, 12, "#7fc4b5", GREEN, 4),
  ],
  thread: [
    fs("M34 16 L66 16 L60 44 L40 44 Z", PINK, RED, 4),
    s("M40 44 C36 62 34 76 30 90", 4, RED),
    s("M50 44 C50 62 50 76 50 90", 4, RED),
    s("M60 44 C64 62 66 76 70 90", 4, RED),
  ],
  house: [
    fs("M10 46 L50 14 L90 46 L80 46 L80 88 L20 88 L20 46 Z", CREAM, BROWN, 4),
    { t: "rect", x: 42, y: 60, w: 16, h: 28, fill: BROWN, stroke: INK, sw: 3 },
  ],
  roof: [fs("M6 58 L50 20 L94 58 L80 58 L50 34 L20 58 Z", "#c96a4a", BROWN, 4), l(28, 78, 72, 78, GRAY, 4, true)],
  rice: [
    s("M50 92 C50 62 50 40 50 22", 5, GREEN),
    s("M50 60 C36 52 28 40 26 26", 4, GREEN),
    s("M50 60 C64 52 72 40 74 26", 4, GREEN),
    dot(50, 16, 6, AMBER), dot(38, 24, 5, AMBER), dot(62, 24, 5, AMBER),
    dot(28, 36, 5, AMBER), dot(72, 36, 5, AMBER),
  ],
  sprout: [
    l(10, 88, 90, 88, BROWN, 5),
    s("M50 88 C50 66 50 52 50 40", 6, GREEN),
    fs("M50 46 C32 46 20 34 18 18 C36 20 48 30 50 46 Z", LGREEN, GREEN, 4),
    fs("M50 40 C68 40 80 28 82 12 C64 14 52 24 50 40 Z", LGREEN, GREEN, 4),
  ],
  tool: [
    l(30, 88, 66, 34, BROWN, 8),
    { t: "rect", x: 48, y: 14, w: 38, h: 18, fill: "#cfd6cc", stroke: GRAY, sw: 4, rx: 4 },
  ],
  arm: [
    fs("M26 92 L26 58 C26 44 38 36 50 38 L66 40 C78 42 82 30 74 22 C66 14 52 18 46 28 L40 38 C34 30 20 34 20 48 L20 92 Z", CREAM),
    c(70, 30, 12, CREAM),
  ],
  leg: [
    fs("M36 8 L58 8 L56 44 C56 58 62 66 72 74 C82 82 78 92 66 92 L34 92 C28 92 26 84 30 76 L38 58 Z", CREAM),
    c(46, 48, 9, "none", RED, 4),
  ],
  steamBowl: [
    s("M34 36 C28 26 40 20 34 8", 5, BLUE),
    s("M52 36 C46 26 58 20 52 8", 5, BLUE),
    s("M70 36 C64 26 76 20 70 8", 5, BLUE),
    fs("M14 48 L86 48 C82 74 68 86 50 86 C32 86 18 74 14 48 Z", LBLUE, BLUE, 4),
    fs("M26 48 C34 36 66 36 74 48 Z", "#ffffff", GRAY, 3),
  ],
  sound: [
    fs("M16 54 C30 38 42 44 48 50 C54 44 66 38 80 54 C66 76 30 76 16 54 Z", PINK, RED, 4),
    s("M84 34 C92 44 92 60 84 70", 5, BLUE),
    s("M70 26 C84 40 84 66 70 80", 5, BLUE),
  ],
  coin: [
    c(50, 50, 38, CREAM, AMBER, 6),
    { t: "rect", x: 40, y: 40, w: 20, h: 20, fill: "#ffffff", stroke: AMBER, sw: 5 },
  ],
  bentArm: [
    fs("M22 88 L22 44 C22 30 34 22 48 24 L72 28 C84 30 86 16 76 12 C64 8 52 16 46 26 L38 40 C32 32 16 38 16 52 L16 88 Z", CREAM),
    c(74, 20, 11, CREAM),
  ],
  pit: [
    fs("M12 40 L88 40 L74 88 L26 88 Z", "#e5dcc4", BROWN, 4),
    { t: "ellipse", cx: 50, cy: 40, rx: 38, ry: 10, fill: "#8a5a33", stroke: BROWN, w: 3 },
  ],
};

/* ---------- むかしの形（模式図・象形） ---------- */

const OLD: Record<string, Prim[]> = {
  雨: [
    l(14, 24, 86, 24, INK, 7),
    l(30, 24, 30, 52, INK, 6), l(50, 24, 50, 52, INK, 6), l(70, 24, 70, 52, INK, 6),
    dot(30, 72, 4.5, INK), dot(50, 80, 4.5, INK), dot(70, 72, 4.5, INK),
  ],
  火: [
    s("M50 10 C62 34 80 44 74 70 C68 90 32 90 26 70 C20 44 38 34 50 10", 6),
    dot(16, 62, 4, INK), dot(84, 62, 4, INK),
  ],
  貝: [
    s("M50 10 C74 10 82 30 80 54 L20 54 C18 30 26 10 50 10", 6),
    l(24, 30, 76, 30, INK, 5), l(22, 42, 78, 42, INK, 5),
    l(36, 54, 28, 88, INK, 6), l(64, 54, 72, 88, INK, 6),
  ],
  九: [s("M22 28 L72 28 C72 56 56 72 34 90", 7), s("M72 28 C60 40 48 44 36 42", 6)],
  玉: [
    l(50, 8, 50, 92, INK, 6),
    c(50, 26, 12), c(50, 52, 12), c(50, 78, 12),
  ],
  月: [s("M68 8 A44 44 0 1 0 68 92 A35 35 0 1 1 68 8", 6)],
  犬: [
    s("M18 62 L62 62 L78 44", 6),
    c(82, 38, 11),
    l(28, 62, 26, 90, INK, 6), l(56, 62, 58, 90, INK, 6),
    s("M18 62 C8 54 8 40 16 34", 6),
    dot(76, 24, 4.5, RED),
  ],
  口: [{ t: "rect", x: 24, y: 24, w: 52, h: 52, fill: "none", stroke: INK, sw: 7, rx: 16 }],
  山: [s("M12 88 L12 46 L32 24 L50 52 L68 24 L88 46 L88 88", 6), l(12, 88, 88, 88, INK, 6)],
  子: [
    c(50, 26, 16),
    l(18, 56, 82, 56, INK, 6),
    l(50, 42, 50, 78, INK, 6),
    l(34, 92, 50, 78, INK, 6), l(66, 92, 50, 78, INK, 6),
  ],
  糸: [
    l(28, 18, 72, 18, INK, 7),
    s("M36 18 C34 44 32 66 28 88", 5), s("M50 18 L50 88", 5), s("M64 18 C66 44 68 66 72 88", 5),
    l(32, 36, 68, 36, INK, 5),
  ],
  耳: [
    s("M66 12 C34 12 24 38 30 64 C35 86 60 92 74 78", 6),
    s("M58 30 C42 32 38 50 46 62", 5),
  ],
  車: [
    { t: "rect", x: 8, y: 30, w: 18, h: 40, fill: "none", stroke: INK, sw: 6 },
    { t: "rect", x: 74, y: 30, w: 18, h: 40, fill: "none", stroke: INK, sw: 6 },
    l(26, 50, 74, 50, INK, 6),
    { t: "rect", x: 38, y: 36, w: 24, h: 28, fill: "none", stroke: INK, sw: 6 },
  ],
  手: [
    s("M24 90 L24 42 M42 90 L42 24 M58 90 L58 24 M76 90 L76 42", 6),
    s("M24 74 C40 86 60 86 76 74", 6),
  ],
  女: [
    c(56, 16, 11),
    s("M56 27 L40 62 L76 62", 6),
    s("M40 62 L26 88 L84 88", 6),
    l(48, 44, 74, 56, INK, 6),
  ],
  人: [
    c(66, 16, 11),
    s("M62 27 C50 44 40 58 34 74 L30 92", 7),
    s("M48 52 L70 78 L76 92", 6),
  ],
  水: [
    s("M50 8 C40 32 60 52 50 92", 6),
    dot(26, 34, 4.5, INK), dot(74, 34, 4.5, INK), dot(26, 66, 4.5, INK), dot(74, 66, 4.5, INK),
  ],
  生: [
    l(12, 86, 88, 86, INK, 7),
    s("M50 86 L50 38", 6),
    s("M50 52 C36 48 28 38 26 24", 6),
    s("M50 44 C64 40 72 30 74 16", 6),
  ],
  夕: [s("M64 16 A38 38 0 1 0 64 84 A30 30 0 1 1 64 16", 6)],
  川: [
    s("M26 10 C18 36 34 56 26 90", 6),
    s("M50 10 C42 36 58 56 50 90", 6),
    s("M74 10 C66 36 82 56 74 90", 6),
  ],
  大: [
    c(50, 16, 11),
    l(14, 44, 86, 44, INK, 6),
    l(50, 27, 50, 58, INK, 6),
    l(50, 58, 28, 90, INK, 6), l(50, 58, 72, 90, INK, 6),
  ],
  竹: [
    s("M48 14 C34 30 24 52 22 84 C36 72 46 46 48 14", 6),
    s("M56 14 C70 30 80 52 82 84 C68 72 58 46 56 14", 6),
  ],
  虫: [
    s("M24 84 C52 84 30 56 54 50 C76 44 64 24 80 20", 7),
    { t: "ellipse", cx: 84, cy: 18, rx: 11, ry: 8, fill: "none", stroke: INK, w: 5 },
  ],
  田: [
    { t: "rect", x: 18, y: 18, w: 64, h: 64, fill: "none", stroke: INK, sw: 6 },
    l(50, 18, 50, 82, INK, 5), l(18, 50, 82, 50, INK, 5),
  ],
  土: [
    s("M28 82 C34 54 42 40 50 40 C58 40 66 54 72 82", 6),
    l(10, 82, 90, 82, INK, 7),
  ],
  日: [c(50, 50, 36, "none", INK, 6), dot(50, 50, 6, INK)],
  入: [
    s("M50 12 L78 62 L22 62 Z", 6),
    l(14, 84, 86, 84, INK, 6),
    s("M50 62 L50 84", 5, RED),
  ],
  文: [
    c(50, 14, 10),
    l(22, 36, 78, 36, INK, 6),
    l(50, 24, 50, 56, INK, 6),
    l(50, 56, 30, 90, INK, 6), l(50, 56, 70, 90, INK, 6),
    l(38, 38, 62, 54, RED, 5), l(62, 38, 38, 54, RED, 5),
  ],
  木: [
    l(50, 12, 50, 88, INK, 7),
    l(50, 36, 24, 16, INK, 6), l(50, 36, 76, 16, INK, 6),
    l(50, 66, 26, 88, INK, 6), l(50, 66, 74, 88, INK, 6),
  ],
  目: [
    { t: "ellipse", cx: 50, cy: 50, rx: 26, ry: 40, fill: "none", stroke: INK, w: 6 },
    c(50, 50, 11, "none", INK, 5),
  ],
  力: [
    s("M26 20 L78 20 L56 52 L56 90", 7),
    s("M56 52 L30 78", 6),
  ],
  六: [
    s("M14 38 L50 14 L86 38", 7),
    l(28, 38, 28, 88, INK, 6), l(72, 38, 72, 88, INK, 6),
    l(28, 88, 72, 88, INK, 6),
  ],
};

const icon = (name: string): DiagramPanel => ({ prims: ICONS[name] ?? [] });
const oldForm = (kanji: string): DiagramPanel => ({ prims: OLD[kanji] ?? [] });
const glyph = (s: string, label?: string): DiagramPanel => ({ glyph: s, label });
const prims = (p: Prim[]): DiagramPanel => ({ prims: p });

/** 象形: ものの絵 → むかしの形 → 現在の漢字 */
const pictograph = (iconName: string, kanji: string, caption: string): OriginDiagram => ({
  panels: [icon(iconName), oldForm(kanji)],
  ops: ["→", "→"],
  caption,
});

/** 指事: 模式図 → 現在の漢字 */
const indicative = (p: Prim[], caption: string): OriginDiagram => ({
  panels: [prims(p)],
  ops: ["→"],
  caption,
});

/** 会意・形声: 部品 ＋ 部品 → 現在の漢字 */
const compound = (parts: DiagramPanel[], caption: string): OriginDiagram => ({
  panels: parts,
  ops: [...parts.slice(1).map(() => "+" as const), "→"],
  caption,
});

const bar = (y: number, x1 = 16, x2 = 84, stroke: string = INK, w = 8): Prim => l(x1, y, x2, y, stroke, w);

export const ORIGIN_DIAGRAMS: Record<string, OriginDiagram> = {
  // ----- 指事 -----
  一: indicative([bar(50)], "1本の線で「ひとつ」をあらわしたよ。"),
  王: {
    panels: [icon("axe"), prims([bar(26), bar(50), bar(74), l(50, 26, 50, 74, INK, 7)])],
    ops: ["→", "→"],
    caption: "おのの形からできたといわれているよ。",
  },
  下: indicative(
    [bar(34), bar(68, 36, 64, RED, 9), l(50, 44, 50, 58, RED, 5)],
    "線の下をしめす印をつけた字だよ。",
  ),
  五: indicative(
    [bar(26), bar(74), l(32, 26, 68, 74, INK, 6), l(68, 26, 32, 74, INK, 6)],
    "線を交わらせて数をあらわした字だよ。",
  ),
  三: indicative([bar(26), bar(50), bar(74)], "横線3本で数をあらわした字だよ。"),
  四: indicative([bar(20), bar(42), bar(64), bar(86)], "むかしは横線4本で数をあらわしたよ。"),
  七: indicative([bar(42), l(62, 14, 62, 88, INK, 7)], "線を切る形といわれているよ。"),
  十: indicative([bar(50), l(50, 14, 50, 86, INK, 8)], "線を交わらせて数をあらわした字だよ。"),
  小: indicative(
    [
      c(28, 50, 16, LBLUE, BLUE, 4),
      l(46, 42, 62, 32, GRAY, 4, true), l(48, 54, 64, 56, GRAY, 4, true), l(44, 64, 58, 74, GRAY, 4, true),
      dot(72, 30, 6, BLUE), dot(80, 56, 6, BLUE), dot(68, 78, 6, BLUE),
    ],
    "小さい点々をあらわした字だよ。",
  ),
  上: indicative(
    [bar(68), bar(34, 36, 64, RED, 9), l(50, 44, 50, 58, RED, 5)],
    "線の上をしめす印をつけた字だよ。",
  ),
  千: indicative([txt("人", 50, 76, 62), bar(20, 24, 76, RED, 8)], "人に線を加えて大きな数をあらわしたよ。"),
  中: indicative(
    [
      { t: "rect", x: 26, y: 30, w: 48, h: 42, fill: "none", stroke: INK, sw: 6 },
      l(50, 10, 50, 92, INK, 7),
      dot(50, 51, 6, RED),
    ],
    "真ん中を通る線をあらわした字だよ。",
  ),
  天: indicative(
    [...person, bar(6, 14, 86, BLUE, 7)],
    "人の頭の上の空をあらわした字だよ。",
  ),
  二: indicative([bar(34, 26, 74), bar(68, 16, 84)], "横線2本で数をあらわした字だよ。"),
  白: indicative(
    [c(50, 58, 27, AMBER, INK, 4), l(30, 34, 52, 12, RED, 7)],
    "日の光をあらわした字だよ。",
  ),
  八: indicative(
    [l(46, 22, 22, 82, INK, 8), l(54, 22, 78, 82, INK, 8), l(30, 44, 12, 44, RED, 5), l(70, 44, 88, 44, RED, 5)],
    "左右に分かれる形だよ。",
  ),
  本: indicative(
    [...(ICONS.tree ?? []), bar(84, 26, 74, RED, 8)],
    "木の根もとに印をつけた字だよ。",
  ),

  // ----- 象形 -----
  雨: pictograph("rain", "雨", "雲から雨つぶが落ちる様子だよ。"),
  火: pictograph("fire", "火", "もえあがる炎の形だよ。"),
  貝: pictograph("shell", "貝", "貝がらの形だよ。むかしはお金だったよ。"),
  九: pictograph("bentArm", "九", "曲がった腕の形といわれているよ。"),
  玉: pictograph("jewel", "玉", "ひもに通した玉の形だよ。"),
  月: pictograph("moon", "月", "三日月の形だよ。"),
  犬: pictograph("dog", "犬", "立つ犬の姿と耳の点だよ。"),
  口: pictograph("mouth", "口", "開いた口の形だよ。"),
  山: pictograph("mountain", "山", "山の峰がならんだ形だよ。"),
  子: pictograph("baby", "子", "両手を広げた赤ちゃんの姿だよ。"),
  糸: pictograph("thread", "糸", "糸を束ねた形だよ。"),
  耳: pictograph("ear", "耳", "耳の形だよ。"),
  車: pictograph("cart", "車", "むかしの車を上から見た形だよ。"),
  手: pictograph("hand", "手", "指を広げた手の形だよ。"),
  女: pictograph("woman", "女", "ひざをついて座る人の姿だよ。"),
  人: pictograph("person", "人", "立っている人を横から見た形だよ。"),
  水: pictograph("waves", "水", "水が流れる様子だよ。"),
  生: pictograph("sprout", "生", "土から芽が出る様子だよ。"),
  夕: pictograph("evening", "夕", "夕方に出る細い月の形だよ。"),
  川: pictograph("river", "川", "川の水が流れる様子を3本の線で描いたよ。"),
  大: {
    panels: [
      prims([
        c(50, 18, 11, CREAM),
        l(14, 44, 86, 44, INK, 6), l(50, 29, 50, 60, INK, 6),
        l(50, 60, 28, 90, INK, 6), l(50, 60, 72, 90, INK, 6),
      ]),
      oldForm("大"),
    ],
    ops: ["→", "→"],
    caption: "両手と両足を広げた人の姿だよ。",
  },
  竹: pictograph("bamboo", "竹", "竹の葉がたれた形だよ。"),
  虫: pictograph("snake", "虫", "へびのような生きものの形だよ。"),
  田: pictograph("field", "田", "あぜ道で区切られた田んぼだよ。"),
  土: pictograph("soil", "土", "地面に盛り上がった土の形だよ。"),
  日: pictograph("sun", "日", "太陽の形だよ。"),
  入: pictograph("pit", "入", "先のとがったものが入る形だよ。"),
  文: pictograph("person", "文", "人の胸の模様からできた字だよ。"),
  木: pictograph("tree", "木", "幹と枝と根を描いた字だよ。"),
  目: pictograph("eye", "目", "目の形だよ。むかしは縦長だったよ。"),
  力: pictograph("arm", "力", "腕や道具の形からできた字だよ。"),
  六: pictograph("house", "六", "家の形といわれているよ。"),

  // ----- 会意 -----
  右: compound([icon("hand"), icon("mouth")], "手と口を合わせた字だよ。"),
  音: compound([glyph("立"), glyph("日")], "口から出る音をあらわした字だよ。"),
  学: {
    panels: [prims([...(ICONS.house ?? []), c(50, 52, 8, CREAM)]), glyph("學")],
    ops: ["→", "→"],
    caption: "家の中で子どもが学ぶ様子だよ。",
  },
  気: {
    panels: [icon("steamBowl"), glyph("氣")],
    ops: ["→", "→"],
    caption: "食べものから出る湯気の様子だよ。",
  },
  休: compound([icon("person"), icon("tree")], "人が木にもたれて休む様子だよ。"),
  金: compound([icon("soil"), prims([dot(30, 40, 8, AMBER), dot(56, 30, 8, AMBER), dot(72, 52, 8, AMBER), dot(44, 66, 7, AMBER)])], "土の中の金属のかたまりだよ。"),
  見: compound([icon("eye"), icon("person")], "大きな目で見る人をあらわした字だよ。"),
  左: compound([icon("hand"), glyph("工", "どうぐ")], "手と道具を合わせた字だよ。"),
  字: compound([icon("roof"), icon("baby")], "屋根の下の子どもをあらわした字だよ。"),
  出: compound([icon("foot"), icon("pit")], "足がくぼみから出る様子だよ。"),
  森: compound([icon("tree"), icon("tree"), icon("tree")], "木が3本集まった様子だよ。"),
  正: compound([glyph("一"), glyph("止", "あし")], "線のところで足が止まる形だよ。"),
  青: compound([icon("sprout"), glyph("月")], "草木の青い色をあらわした字だよ。"),
  石: compound([icon("cliff"), icon("stone")], "がけの下の石をあらわした字だよ。"),
  赤: compound([icon("person"), icon("fire")], "人と火で赤い色をあらわした字だよ。"),
  先: compound([icon("foot"), icon("person")], "足が人より先に出る様子だよ。"),
  早: compound([glyph("日"), glyph("十")], "日がのぼる朝の様子だよ。"),
  足: {
    panels: [icon("leg")],
    ops: ["→"],
    caption: "ひざから下の足をあらわした字だよ。",
  },
  男: compound([icon("field"), icon("arm")], "田で力を使って働く人をあらわした字だよ。"),
  年: compound([icon("rice"), icon("person")], "稲を背負う人からできた字だよ。"),
  百: compound([glyph("一"), glyph("白")], "白に線を加えて大きな数をあらわしたよ。"),
  名: compound([icon("moon"), icon("mouth")], "夕方に口で名前を呼ぶ様子だよ。"),
  立: {
    panels: [prims([...person, bar(94, 14, 86, GREEN, 6)])],
    ops: ["→"],
    caption: "地面に人が立つ様子だよ。",
  },
  林: compound([icon("tree"), icon("tree")], "木が2本ならんだ様子だよ。"),

  // ----- 形声 -----
  円: {
    panels: [icon("coin"), glyph("圓")],
    ops: ["→", "→"],
    caption: "まるいものをあらわす字だよ。",
  },
  花: compound([glyph("艸", "くさ・いみ"), glyph("化", "カ・おと")], "くさかんむりに「化」の音を合わせた字だよ。"),
  空: compound([glyph("穴", "あな・いみ"), glyph("工", "クウ・おと")], "穴と「工」の音を合わせた字だよ。"),
  校: compound([glyph("木", "き・いみ"), glyph("交", "コウ・おと")], "木へんに「交」の音を合わせた字だよ。"),
  草: compound([glyph("艸", "くさ・いみ"), glyph("早", "ソウ・おと")], "くさかんむりに「早」の音を合わせた字だよ。"),
  村: compound([glyph("木", "き・いみ"), glyph("寸", "ソン・おと")], "木へんに「寸」の音を合わせた字だよ。"),
  町: compound([glyph("田", "た・いみ"), glyph("丁", "チョウ・おと")], "田へんに「丁」の音を合わせた字だよ。"),
};


/* ---------- 2年生用のものの絵 ---------- */
Object.assign(ICONS, {
  wing: [s("M18 78 C14 40 40 16 84 12 C80 44 58 70 24 82 C40 60 58 40 78 26", 5), s("M24 82 C44 76 64 62 78 44", 4)],
  bow: [s("M34 8 C66 30 66 70 34 92", 6), l(34, 8, 34, 92, INK, 3), l(34, 50, 72, 50, RED, 4)],
  cow: [c(50, 54, 26, CREAM), s("M28 38 C14 30 10 16 18 10 M72 38 C86 30 90 16 82 10", 6), dot(40, 50, 4, INK), dot(60, 50, 4, INK), { t: "ellipse", cx: 50, cy: 70, rx: 16, ry: 10, fill: PINK, stroke: INK, w: 3 }, dot(44, 70, 3, INK), dot(56, 70, 3, INK)],
  fish: [fs("M12 50 C34 24 66 24 84 50 C66 76 34 76 12 50 Z", LBLUE, INK, 4), fs("M84 50 L96 34 L96 66 Z", BLUE, INK, 3), dot(30, 46, 4, INK), s("M44 36 C40 46 40 54 44 64", 4)],
  bird: [fs("M26 62 C20 36 44 18 64 26 L86 18 L72 36 C80 58 62 80 40 78 C28 76 24 72 26 62 Z", LBLUE, INK, 4), dot(62, 34, 4, INK), s("M40 52 C50 44 62 44 68 52", 4), l(44, 78, 42, 92), l(58, 78, 58, 92)],
  horse: [s("M30 90 L36 44 C34 26 48 12 64 16 L84 8 L76 30 C84 44 78 62 62 64 L58 90 M42 64 L40 90", 5), s("M36 44 C26 34 24 20 32 10", 6, BROWN), dot(64, 28, 4, INK)],
  gate: [l(22, 12, 22, 90, INK, 7), l(78, 12, 78, 90, INK, 7), l(12, 22, 88, 22, INK, 6), l(22, 44, 46, 44, INK, 5), l(54, 44, 78, 44, INK, 5), l(46, 22, 46, 90, INK, 4), l(54, 22, 54, 90, INK, 4)],
  knife: [fs("M22 78 C22 40 44 16 84 10 C80 44 58 72 30 84 Z", "#cfd6cc", INK, 4), l(22, 78, 12, 92, BROWN, 8)],
  meat: [fs("M28 26 C52 10 82 24 80 48 C78 72 52 88 32 78 C14 68 12 40 28 26 Z", PINK, RED, 4), s("M34 40 C46 34 58 38 62 48 M36 62 C48 56 60 60 64 66", 4, RED)],
  hair: [s("M24 14 C20 44 24 70 18 90 M42 12 C40 42 44 70 40 92 M60 12 C60 42 62 70 60 92 M78 14 C82 44 78 70 84 90", 5)],
  wheat: [l(50, 92, 50, 34, GREEN, 5), s("M50 40 C36 34 30 22 32 10 C44 14 50 26 50 40 M50 40 C64 34 70 22 68 10 C56 14 50 26 50 40 M50 58 C36 52 30 40 32 28 C44 32 50 44 50 58 M50 58 C64 52 70 40 68 28 C56 32 50 44 50 58", 4, AMBER)],
  bell: [fs("M34 76 C34 44 40 24 50 24 C60 24 66 44 66 76 Z", AMBER, INK, 4), l(26, 76, 74, 76, INK, 6), dot(50, 86, 6, RED), l(50, 24, 50, 12, INK, 5)],
  swirl: [s("M50 50 m-6 0 a6 6 0 1 1 6 6 a14 14 0 1 1 -14 -14 a24 24 0 1 1 24 24 a36 36 0 1 1 -36 -36", 5, BLUE)],
  circle: [c(50, 50, 34, "none", INK, 6)],
  door: [fs("M28 90 L28 14 L72 14 L72 90 Z", CREAM, BROWN, 5), dot(62, 52, 4, BROWN)],
  nest: [s("M16 58 C30 82 70 82 84 58 M22 66 C36 84 64 84 78 66", 5, BROWN), { t: "ellipse", cx: 42, cy: 52, rx: 10, ry: 13, fill: "#fff", stroke: INK, w: 3 }, { t: "ellipse", cx: 60, cy: 52, rx: 10, ry: 13, fill: "#fff", stroke: INK, w: 3 }],
  backs: [c(34, 24, 10, CREAM), l(34, 34, 34, 62), l(34, 62, 22, 88), l(34, 62, 44, 88), c(66, 24, 10, CREAM), l(66, 34, 66, 62), l(66, 62, 56, 88), l(66, 62, 78, 88)],
});
const glyphPrim = (str: string): Prim => txt(str, 50, 68, 62);

/** 小学2年生160字の成り立ち図解（部品パネル＋短い説明） */
const ORIGIN_DIAGRAMS2: Record<string, OriginDiagram> = {
  引: compound([glyph("弓"), glyph("｜")], "弓のつるを引く様子からできた字だよ。"),
  羽: compound([icon("wing")], "鳥の羽の形を描いた字だよ。"),
  雲: compound([glyph("雨", "あめ・いみ"), glyph("云", "ウン・おと")], "雨かんむりに「云」の音を合わせた字だよ。"),
  園: compound([glyph("囗", "くに・いみ"), glyph("袁", "エン・おと")], "囲いの中に植物を植えた場所を表す字だよ。"),
  遠: compound([glyph("辶", "しん・いみ"), glyph("袁", "エン・おと")], "道を行く意味のしんにょうに「袁」の音を合わせた字だよ。"),
  何: compound([glyph("亻", "にんべん・いみ"), glyph("可", "カ・おと")], "人にたずねる意味を表す字だよ。"),
  科: compound([glyph("禾"), glyph("斗")], "穀物を量って分ける様子から、種類に分ける意味になった字だよ。"),
  夏: compound([glyph("首"), glyph("夂")], "大きな人が舞う様子からできた字だで、暑い夏の意味に使われるようになったよ。"),
  家: compound([glyph("宀"), glyph("豕")], "屋根の下に豚（家畜）がいる様子から、人が住む家を表した字だよ。"),
  歌: compound([glyph("可", "あくび・いみ"), glyph("可"), glyph("欠", "カ・おと")], "口を開けて声を出す意味の「欠」に「可」の音を合わせた字だよ。"),
  画: compound([glyph("一"), glyph("田"), glyph("凵")], "田んぼの区切りを描いた形から、絵を描く意味になった字だよ。"),
  回: compound([icon("swirl")], "渦が回る形を描いた字だよ。"),
  会: compound([glyph("人"), glyph("云")], "人が集まる様子からできた字だよ。"),
  海: compound([glyph("氵", "さんずい・いみ"), glyph("毎", "カイ・おと")], "水の意味のさんずいに「毎」の音を合わせた字だよ。"),
  絵: compound([glyph("糸", "いと・いみ"), glyph("会", "カイ・おと")], "糸へんに「会」の音を合わせた字だよ。"),
  外: compound([glyph("夕"), glyph("卜")], "夕方に占いをする様子から、もとは「はずれる」という意味だった字だよ。"),
  角: compound([glyph("角の形")], "動物の角の形を描いた字だよ。"),
  楽: compound([glyph("白"), glyph("幺"), glyph("木")], "木の台の上に楽器を置いた様子から、音楽や楽しさの意味になった字だよ。"),
  活: compound([glyph("氵", "さんずい・いみ"), glyph("舌", "カツ・おと")], "水の意味のさんずいに「舌」の音を合わせた字だよ。"),
  間: compound([glyph("門"), glyph("日")], "門のすき間から日が差し込む様子から、「あいだ」という意味になった字だよ。"),
  丸: compound([icon("circle")], "曲がった形に印をつけて、丸いことを表した字だよ。"),
  岩: compound([glyph("山"), glyph("石")], "山の石が集まった大きな岩を表す字だよ。"),
  顔: compound([glyph("彦", "おおがい・いみ"), glyph("頁", "ガン・おと")], "頭や顔の意味の「頁」に「彦」の音を合わせた字だよ。"),
  汽: compound([glyph("氵", "さんずい・いみ"), glyph("气", "キ・おと")], "水の意味のさんずいに「气（蒸気）」の音を合わせた字だよ。"),
  記: compound([glyph("言", "ごんべん・いみ"), glyph("己", "キ・おと")], "言葉の意味の言べんに「己」の音を合わせた字だよ。"),
  帰: compound([glyph("彑"), glyph("帚")], "家に帰って掃除をする様子などから、帰る意味になった字だよ。"),
  弓: compound([icon("bow")], "弓の形を描いた字だよ。"),
  牛: compound([icon("cow")], "牛の頭と角の形を描いた字だよ。"),
  魚: compound([icon("fish")], "魚の形を描いた字だよ。"),
  京: compound([glyph("高い建物の形")], "高い建物の形から、都（みやこ）の意味になった字だよ。"),
  強: compound([glyph("弓", "ゆみ・いみ"), glyph("厶"), glyph("虫", "キョウ・おと")], "弓の意味に「厶」の音などを合わせ、強いことを表す字だよ。"),
  教: compound([glyph("孝"), glyph("攵")], "子どもに教える様子からできた字だよ。"),
  近: compound([glyph("辶", "しん・いみ"), glyph("斤", "キン・おと")], "道を行く意味のしんにょうに「斤」の音を合わせた字だよ。"),
  兄: compound([glyph("口"), glyph("儿")], "口で弟や妹に教える人の様子から、お兄さんの意味になった字だよ。"),
  形: compound([glyph("开", "さん・いみ"), glyph("彡", "ケイ・おと")], "模様を表す「彡」に音を合わせ、形を表す字だよ。"),
  計: compound([glyph("言"), glyph("十")], "言葉で数を数える様子から、計算する意味になった字だよ。"),
  元: compound([glyph("一")], "人の頭の上に印をつけて、はじめや根本を表した字だよ。"),
  言: compound([glyph("口"), glyph("音の印")], "口から音が出る様子から、言葉を表した字だよ。"),
  原: compound([glyph("厂"), glyph("泉")], "崖の下から水が湧き出る様子から、野原や根本の意味になった字だよ。"),
  戸: compound([icon("door")], "一枚の戸（ドア）の形を描いた字だよ。"),
  古: compound([glyph("十"), glyph("口")], "代々口で伝えられてきたことから、古いという意味になった字だよ。"),
  午: compound([glyph("杵の形")], "杵（きね）の形からできた字で、時刻の午（昼）や十二支の午に使われるよ。"),
  後: compound([glyph("彳"), glyph("幺"), glyph("夂")], "糸を引いて後ろへ下がる様子から、後ろや後の意味になった字だよ。"),
  語: compound([glyph("言", "ごんべん・いみ"), glyph("吾", "ゴ・おと")], "言葉の意味の言べんに「吾」の音を合わせた字だよ。"),
  工: compound([glyph("道具の形")], "大工さんの道具の形から、ものを作る仕事の意味になった字だよ。"),
  公: compound([glyph("八"), glyph("厶")], "私（厶）を分けて公平にすることから、みんなのものという意味になった字だよ。"),
  広: compound([glyph("广", "まだれ・いみ"), glyph("厶", "コウ・おと")], "屋根の意味のまだれに音を合わせ、広いことを表す字だよ。"),
  交: compound([glyph("人が交わる形")], "人が足を交差させる形から、交わるという意味になった字だよ。"),
  光: compound([glyph("火"), glyph("儿")], "人の頭の上で火が光る様子から、光の意味になった字だよ。"),
  考: compound([glyph("耂", "おい・いみ"), glyph("丂", "コウ・おと")], "年寄りの意味の部分に音を合わせ、考えることを表す字だよ。"),
  行: compound([glyph("道の形")], "道が交わる十字路の形から、行くという意味になった字だよ。"),
  高: compound([glyph("高い建物の形")], "高い建物の形を描いた字だよ。"),
  黄: compound([glyph("玉の飾りの形")], "玉の飾りの形から、黄色の意味になった字だよ。"),
  合: compound([glyph("人"), glyph("一"), glyph("口")], "蓋と器が合わさる様子から、合うという意味になった字だよ。"),
  谷: compound([glyph("山あいの形")], "山の間を水が流れる谷の形を表した字だよ。"),
  国: compound([glyph("囗"), glyph("玉")], "囲いの中に宝（玉）がある形から、国を表した字だよ。"),
  黒: compound([glyph("炎"), glyph("土")], "炎で土が黒く焦げる様子から、黒い色の意味になった字だよ。"),
  今: compound([glyph("人"), glyph("一")], "蓋の下に物がある形から、今この時を表す字だよ。"),
  才: compound([glyph("草の芽の形")], "草の芽が出る形から、才能や年齢の「才」に使われる字だよ。"),
  細: compound([glyph("糸", "いと・いみ"), glyph("田", "サイ・おと")], "糸へんに「田」の音を合わせ、細い糸のようなものを表す字だよ。"),
  作: compound([glyph("亻", "にんべん・いみ"), glyph("乍", "サク・おと")], "人の意味のにんべんに「乍」の音を合わせ、作ることを表す字だよ。"),
  算: compound([glyph("竹"), glyph("具")], "竹の棒で計算する様子から、数えるという意味になった字だよ。"),
  止: compound([glyph("足の形")], "足の形から、止まるという意味になった字だよ。"),
  市: compound([glyph("亠"), glyph("巾")], "人が集まって商売をする市場の様子から、市や町の意味になった字だよ。"),
  矢: compound([glyph("矢の形")], "矢の形を描いた字だよ。"),
  姉: compound([glyph("女", "おんな・いみ"), glyph("市", "シ・おと")], "女へんに「市」の音を合わせ、お姉さんを表す字だよ。"),
  思: compound([glyph("田"), glyph("心")], "頭（田）と心で考える様子から、思うという意味になった字だよ。"),
  紙: compound([glyph("糸", "いと・いみ"), glyph("氏", "シ・おと")], "糸へんに「氏」の音を合わせた字だよ。"),
  寺: compound([glyph("土"), glyph("寸")], "手で持つ様子などから、お寺の意味に使われる字だよ。"),
  自: compound([glyph("鼻の形")], "鼻の形を描いた字で、自分を指すときに鼻を指すことから「自分」の意味になっただよ。"),
  時: compound([glyph("日", "ひ・いみ"), glyph("寺", "ジ・おと")], "日の意味の日へんに「寺」の音を合わせ、時を表す字だよ。"),
  室: compound([glyph("宀", "う・いみ"), glyph("至", "シツ・おと")], "屋根の意味のうかんむりに「至」の音を合わせ、部屋を表す字だよ。"),
  社: compound([glyph("礻"), glyph("土")], "土地の神様をまつる場所から、神社や社会の意味になった字だよ。"),
  弱: compound([glyph("弓"), glyph("弓")], "弱い弓が二つ並んだ形から、弱いという意味になった字だよ。"),
  首: compound([glyph("首と頭の形")], "頭と首の形を描いた字だよ。"),
  秋: compound([glyph("禾"), glyph("火")], "稲が実って火のように色づく秋を表した字だよ。"),
  週: compound([glyph("辶", "しん・いみ"), glyph("周", "シュウ・おと")], "道を行く意味のしんにょうに「周」の音を合わせ、1週間を表す字だよ。"),
  春: compound([glyph("艸"), glyph("日")], "草が芽吹き日が暖かくなる春を表した字だよ。"),
  書: compound([glyph("聿"), glyph("曰")], "筆で字を書く様子からできた字だよ。"),
  少: compound([glyph("小")], "小さいものに印をつけて、少ないことを表した字だよ。"),
  場: compound([glyph("土", "つち・いみ"), glyph("昜", "ジョウ・おと")], "土の意味のつちへんに音を合わせ、場所を表す字だよ。"),
  色: compound([glyph("人"), glyph("巴")], "人の顔色の様子から、色という意味になった字だよ。"),
  食: compound([glyph("器に盛った食")], "器に盛った食べ物の形から、食べるという意味になった字だよ。"),
  心: compound([glyph("心臓の形")], "心臓の形を描いた字だよ。"),
  新: compound([glyph("立"), glyph("木"), glyph("斤")], "斧で木を切って新しいものを作る様子から、新しいという意味になった字だよ。"),
  親: compound([glyph("立"), glyph("木"), glyph("見")], "木の上に立って遠くを見る様子から、親しい人を思う意味になった字だよ。"),
  図: compound([glyph("囗"), glyph("冬")], "囲いの中に描いた地図の形から、図という意味になった字だよ。"),
  数: compound([glyph("米"), glyph("女"), glyph("攵")], "物を数える様子から、数という意味になった字だよ。"),
  西: compound([icon("nest")], "鳥が巣に帰る形から、夕日の沈む西の意味になった字だよ。"),
  声: compound([glyph("士"), glyph("尸"), glyph("口")], "口から声が出る様子から、声という意味になった字だよ。"),
  星: compound([glyph("日", "ひ・いみ"), glyph("生", "セイ・おと")], "日の意味の日へんに「生」の音を合わせ、星を表す字だよ。"),
  晴: compound([glyph("日", "ひ・いみ"), glyph("青", "セイ・おと")], "日の意味の日へんに「青」の音を合わせ、晴れることを表す字だよ。"),
  切: compound([glyph("七"), glyph("刀")], "刀で切る様子から、切るという意味になった字だよ。"),
  雪: compound([glyph("雨", "あめ・いみ"), glyph("彗", "セツ・おと")], "雨かんむりに音を合わせ、雪を表す字だよ。"),
  船: compound([glyph("舟", "ふね・いみ"), glyph("㕣", "セン・おと")], "舟へんに音を合わせ、大きな船を表す字だよ。"),
  線: compound([glyph("糸", "いと・いみ"), glyph("泉", "セン・おと")], "糸へんに「泉」の音を合わせ、線を表す字だよ。"),
  前: compound([glyph("止"), glyph("月"), glyph("刂")], "足を前に進める様子から、前という意味になった字だよ。"),
  組: compound([glyph("糸", "いと・いみ"), glyph("且", "ソ・おと")], "糸へんに「且」の音を合わせ、糸を組むことから組や仲間の意味になった字だよ。"),
  走: compound([glyph("大"), glyph("止")], "大きく足を動かして走る様子から、走るという意味になった字だよ。"),
  多: compound([glyph("夕"), glyph("夕")], "夕が二つ重なった形から、多いという意味になった字だよ。"),
  太: indicative([glyphPrim("大"), dot(50, 78, 6, RED)], "大きい「大」に印をつけて、太いことを表した字だよ。"),
  体: compound([glyph("亻", "にんべん・いみ"), glyph("本", "タイ・おと")], "人の意味のにんべんに「本」の音を合わせ、体を表す字だよ。"),
  台: compound([glyph("厶"), glyph("口")], "物を置く台の形からできた字だよ。"),
  地: compound([glyph("土", "つち・いみ"), glyph("也", "チ・おと")], "土の意味のつちへんに「也」の音を合わせ、地面を表す字だよ。"),
  池: compound([glyph("氵", "さんずい・いみ"), glyph("也", "チ・おと")], "水の意味のさんずいに「也」の音を合わせ、池を表す字だよ。"),
  知: compound([glyph("矢"), glyph("口")], "矢のように速く言葉で知らせる様子から、知るという意味になった字だよ。"),
  茶: compound([glyph("艸"), glyph("人"), glyph("木")], "草かんむりに人と木を合わせ、お茶の木を表した字だよ。"),
  昼: compound([glyph("尺"), glyph("日"), glyph("一")], "日が真ん中にある昼を表した字だよ。"),
  長: compound([icon("person")], "髪の長い人の形から、長いという意味になった字だよ。"),
  鳥: compound([icon("bird")], "鳥の形を描いた字だよ。"),
  朝: compound([glyph("艸"), glyph("日"), glyph("月")], "草の間から日が昇り月が残る朝の様子を表した字だよ。"),
  直: compound([glyph("十"), glyph("目"), glyph("匕")], "まっすぐ見る様子から、まっすぐや直すという意味になった字だよ。"),
  通: compound([glyph("辶", "しん・いみ"), glyph("甬", "ツウ・おと")], "道を行く意味のしんにょうに音を合わせ、通ることを表す字だよ。"),
  弟: compound([glyph("弓")], "糸を巻く形などから、弟の意味に使われる字だよ。"),
  店: compound([glyph("广", "まだれ・いみ"), glyph("占", "テン・おと")], "屋根の意味のまだれに「占」の音を合わせ、お店を表す字だよ。"),
  点: compound([glyph("占", "れんが・いみ"), glyph("灬", "テン・おと")], "火の意味のれんがに音を合わせ、点や火をつけることを表す字だよ。"),
  電: compound([glyph("雨", "あめ・いみ"), glyph("申", "デン・おと")], "雨かんむりに「申」の音を合わせ、雷や電気を表す字だよ。"),
  刀: compound([icon("knife")], "刀の形を描いた字だよ。"),
  冬: compound([glyph("夂"), glyph("丶")], "寒さで物が凍る冬を表した字だよ。"),
  当: compound([glyph("小", "ちいさい・いみ"), glyph("彑", "トウ・おと")], "田んぼの意味などから、当たるという意味になった字だよ。"),
  東: compound([glyph("日"), glyph("木")], "木の間から日が昇る様子から、東の意味になった字だよ。"),
  答: compound([glyph("竹", "たけ・いみ"), glyph("合", "トウ・おと")], "竹かんむりに「合」の音を合わせ、答えることを表す字だよ。"),
  頭: compound([glyph("豆", "おおがい・いみ"), glyph("頁", "トウ・おと")], "頭や顔の意味の「頁」に「豆」の音を合わせ、頭を表す字だよ。"),
  同: compound([glyph("凡"), glyph("口")], "同じ器で食べる様子などから、同じという意味になった字だよ。"),
  道: compound([glyph("辶", "しん・いみ"), glyph("首", "ドウ・おと")], "道を行く意味のしんにょうに「首」の音を合わせ、道を表す字だよ。"),
  読: compound([glyph("言", "ごんべん・いみ"), glyph("売", "ドク・おと")], "言葉の意味の言べんに「売」の音を合わせ、読むことを表す字だよ。"),
  内: compound([glyph("冂"), glyph("人")], "囲いの中に人が入る様子から、中や内側の意味になった字だよ。"),
  南: compound([icon("bell")], "楽器の形から、暖かい南の意味に使われる字だよ。"),
  肉: compound([icon("meat")], "肉の形を描いた字だよ。"),
  馬: compound([icon("horse")], "馬の形を描いた字だよ。"),
  売: compound([glyph("士"), glyph("冖"), glyph("儿")], "物を売る様子から、売るという意味になった字だよ。"),
  買: compound([glyph("罒"), glyph("貝")], "貝（昔のお金）で物を買う様子から、買うという意味になった字だよ。"),
  麦: compound([icon("wheat")], "麦の穂の形を描いた字だよ。"),
  半: compound([glyph("八"), glyph("牛")], "物を半分に分ける様子から、半分という意味になった字だよ。"),
  番: compound([glyph("釆", "た・いみ"), glyph("田", "バン・おと")], "田んぼの意味に音を合わせ、順番や番を表す字だよ。"),
  父: compound([icon("axe")], "斧を持つ手の形から、お父さんの意味になった字だよ。"),
  風: compound([glyph("凡", "かぜ・いみ"), glyph("虫", "フウ・おと")], "風の意味に「虫」の音などを合わせた字だよ。"),
  分: compound([glyph("八"), glyph("刀")], "刀で分ける様子から、分けるという意味になった字だよ。"),
  聞: compound([glyph("門"), glyph("耳")], "門のところで耳を澄まして聞く様子から、聞くという意味になった字だよ。"),
  米: compound([icon("rice")], "米粒が散らばる形を描いた字だよ。"),
  歩: compound([glyph("止"), glyph("少")], "足を一歩ずつ進める様子から、歩くという意味になった字だよ。"),
  母: compound([icon("woman")], "お母さんの形からできた字だよ。"),
  方: compound([glyph("鋤の形")], "鋤（すき）の形から、方向や方法の意味に使われる字だよ。"),
  北: compound([icon("backs")], "二人が背を向け合う形から、北の意味になった字だよ。"),
  毎: compound([glyph("人"), glyph("母")], "母の形などから、「いつも・ごと」という意味になった字だよ。"),
  妹: compound([glyph("女", "おんな・いみ"), glyph("未", "マイ・おと")], "女へんに「未」の音を合わせ、妹を表す字だよ。"),
  万: compound([glyph("蠍の形")], "蠍（さそり）の形から、大きな数「万」の意味に使われる字だよ。"),
  明: compound([glyph("日"), glyph("月")], "日と月が並んで明るい様子から、明るいという意味になった字だよ。"),
  鳴: compound([glyph("口"), glyph("鳥")], "鳥が口を開けて鳴く様子から、鳴くという意味になった字だよ。"),
  毛: compound([icon("hair")], "毛の形を描いた字だよ。"),
  門: compound([icon("gate")], "二枚の戸がある門の形を描いた字だよ。"),
  夜: compound([glyph("亠"), glyph("人"), glyph("夕")], "人が休む夜の様子から、夜という意味になった字だよ。"),
  野: compound([glyph("里", "さと・いみ"), glyph("予", "ヤ・おと")], "里の意味に「予」の音を合わせ、野原を表す字だよ。"),
  友: compound([glyph("手と手の形")], "手と手を取り合う形から、友達の意味になった字だよ。"),
  用: compound([glyph("桶の形")], "桶の形から、使うという意味になった字だよ。"),
  曜: compound([glyph("日", "ひ・いみ"), glyph("翟", "ヨウ・おと")], "日の意味の日へんに音を合わせ、曜日を表す字だよ。"),
  来: compound([glyph("麦の形")], "麦の穂の形から、来るという意味に使われる字だよ。"),
  里: compound([glyph("田"), glyph("土")], "田んぼと土のある村里を表した字だよ。"),
  理: compound([glyph("玉", "たま・いみ"), glyph("里", "リ・おと")], "玉へんに「里」の音を合わせ、筋道や理由を表す字だよ。"),
  話: compound([glyph("言", "ごんべん・いみ"), glyph("舌", "ワ・おと")], "言葉の意味の言べんに「舌」の音を合わせ、話すことを表す字だよ。"),
};

export const originDiagram = (kanji: string): OriginDiagram =>
  ORIGIN_DIAGRAMS[kanji] ?? ORIGIN_DIAGRAMS2[kanji] ?? { panels: [], ops: ["→"], caption: "" };
