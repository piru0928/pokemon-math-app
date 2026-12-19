import strokesJson from "./kanji-strokes.json";

/* ---------- 判定補助（方法1: KanjiVG書き順データとの照合） ----------
   子どものストローク（点列）と正しい書き順を比べ、画数の過不足・
   順番の入れ替わり・向きの逆転・位置/長さのずれ・止めはねはらいを
   具体的なアドバイスとして出す。合否の自動判定はせず、最終判定は
   保護者が押す。子どもの字の揺れに寛容な閾値にしてある。 */

export interface Pt {
  x: number;
  y: number;
}

const STROKES = strokesJson as unknown as Record<
  string,
  { strokes: string[]; numbers: [number, number][] }
>;

/* ---------- SVGパス → 点列 ---------- */

function tokenizePath(d: string): (string | number)[] {
  const tokens: (string | number)[] = [];
  const re = /([MLHVCSQTAZmlhvcsqtaz])|(-?\d*\.?\d+(?:e-?\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d)) !== null) {
    if (m[1]) tokens.push(m[1]);
    else if (m[2]) tokens.push(parseFloat(m[2]));
  }
  return tokens;
}

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps: number, out: Pt[]) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    });
  }
}

function quad(p0: Pt, p1: Pt, p2: Pt, steps: number, out: Pt[]) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    });
  }
}

export function samplePath(d: string): Pt[] {
  const tokens = tokenizePath(d);
  const pts: Pt[] = [];
  let i = 0;
  let cmd = "";
  let cur: Pt = { x: 0, y: 0 };
  let start: Pt = { x: 0, y: 0 };
  let prevCtrl: Pt | null = null;
  const num = (): number => {
    const v = tokens[i++];
    return typeof v === "number" ? v : 0;
  };
  const hasNum = () => typeof tokens[i] === "number";
  while (i < tokens.length) {
    if (typeof tokens[i] === "string") {
      cmd = tokens[i++] as string;
    } else if (cmd === "M") {
      cmd = "L";
    } else if (cmd === "m") {
      cmd = "l";
    }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") {
      cur = { ...start };
      pts.push({ ...cur });
      prevCtrl = null;
    } else if (C === "M") {
      const x = num();
      const y = num();
      cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
      start = { ...cur };
      pts.push({ ...cur });
      prevCtrl = null;
    } else if (C === "L") {
      const x = num();
      const y = num();
      cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
      pts.push({ ...cur });
      prevCtrl = null;
    } else if (C === "H") {
      const x = num();
      cur = { x: rel ? cur.x + x : x, y: cur.y };
      pts.push({ ...cur });
      prevCtrl = null;
    } else if (C === "V") {
      const y = num();
      cur = { x: cur.x, y: rel ? cur.y + y : y };
      pts.push({ ...cur });
      prevCtrl = null;
    } else if (C === "C") {
      const p1 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      const p2 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      const p3 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      cubic(cur, p1, p2, p3, 14, pts);
      prevCtrl = p2;
      cur = p3;
    } else if (C === "S") {
      const p1 = prevCtrl
        ? { x: 2 * cur.x - prevCtrl.x, y: 2 * cur.y - prevCtrl.y }
        : { ...cur };
      const p2 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      const p3 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      cubic(cur, p1, p2, p3, 14, pts);
      prevCtrl = p2;
      cur = p3;
    } else if (C === "Q") {
      const p1 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      const p2 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      quad(cur, p1, p2, 12, pts);
      prevCtrl = p1;
      cur = p2;
    } else if (C === "T") {
      const p1: Pt = prevCtrl
        ? { x: 2 * cur.x - prevCtrl.x, y: 2 * cur.y - prevCtrl.y }
        : { ...cur };
      const p2 = rel
        ? { x: cur.x + num(), y: cur.y + num() }
        : { x: num(), y: num() };
      quad(cur, p1, p2, 12, pts);
      prevCtrl = p1;
      cur = p2;
    } else if (C === "A") {
      // 円弧は終点への直線で近似（KanjiVGではほぼ使われない）
      num();
      num();
      num();
      num();
      num();
      const x = num();
      const y = num();
      cur = rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
      pts.push({ ...cur });
      prevCtrl = null;
    } else {
      break;
    }
    if (!hasNum() && i < tokens.length && typeof tokens[i] !== "string") break;
  }
  return pts;
}

/** 正しい書き順の点列（0〜1座標、画ごと） */
export function sampleReferenceStrokes(kanji: string): Pt[][] {
  const data = STROKES[kanji];
  if (!data) return [];
  return data.strokes.map((d) =>
    samplePath(d).map((p) => ({ x: p.x / 109, y: p.y / 109 })),
  );
}

/* ---------- 正規化・再サンプリング ---------- */

function strokeLength(pts: Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

/** 全体を位置・大きさ合わせして 0〜1 の正方形に収める（縦横比は保つ） */
function normalize(strokes: Pt[][]): Pt[][] {
  const all = strokes.flat();
  if (all.length === 0) return strokes;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const size = Math.max(maxX - minX, maxY - minY, 1e-6);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return strokes.map((s) =>
    s.map((p) => ({ x: (p.x - cx) / size + 0.5, y: (p.y - cy) / size + 0.5 })),
  );
}

function resample(pts: Pt[], n: number): Pt[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => ({ ...pts[0]! }));
  const total = strokeLength(pts);
  if (total < 1e-9) return Array.from({ length: n }, () => ({ ...pts[0]! }));
  const out: Pt[] = [{ ...pts[0]! }];
  let acc = 0;
  let target = total / (n - 1);
  for (let i = 1; i < pts.length && out.length < n; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    while (acc + seg >= target && out.length < n) {
      const t = seg < 1e-9 ? 0 : (target - acc) / seg;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      target += total / (n - 1);
    }
    acc += seg;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1]! });
  return out;
}

function meanDist(a: Pt[], b: Pt[]): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return Infinity;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += Math.hypot(a[i]!.x - b[i]!.x, a[i]!.y - b[i]!.y);
  }
  return sum / n;
}

function centroid(pts: Pt[]): Pt {
  const n = Math.max(1, pts.length);
  return {
    x: pts.reduce((s, p) => s + p.x, 0) / n,
    y: pts.reduce((s, p) => s + p.y, 0) / n,
  };
}

type Ending = "hane" | "harai" | "tome";

function endingType(sampled: Pt[]): Ending {
  const n = sampled.length;
  if (n < 6) return "tome";
  const dir = (a: Pt, b: Pt): Pt => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  };
  const pre = dir(sampled[n - 6]!, sampled[n - 3]!);
  const fin = dir(sampled[n - 3]!, sampled[n - 1]!);
  const dot = pre.x * fin.x + pre.y * fin.y;
  const angle = Math.acos(Math.max(-1, Math.min(1, dot))) * (180 / Math.PI);
  // 最後に上向きへ鋭く曲がる＝はね
  if (fin.y < -0.35 && angle > 45) return "hane";
  // 最後が斜め下へ抜ける＝はらい
  if (Math.abs(fin.x) > 0.45 && fin.y > 0.45) return "harai";
  return "tome";
}

/* ---------- 照合とアドバイス生成 ---------- */

export interface StrokeFeedback {
  /** ◎ よく書けてる / △ もう少し / × 書き順を見てみよう */
  mark: "◎" | "△" | "×";
  headline: string;
  advices: string[];
}

/** 判定補助の優しさ（保護者設定）。既定は gentle */
export type Gentleness = "gentle" | "normal" | "strict";

const THRESHOLDS: Record<
  Gentleness,
  {
    confident: number;
    dirRatio: number;
    dirCost: number;
    shape: number;
    shapeMajor: number;
    shapeMax: number;
    pos: number;
    short: number;
    long: number;
    endingCost: number;
    maxAdvices: number;
  }
> = {
  // 子どもの字の揺れをかなり許す。画数・順番・向きの大きな間違いだけ拾う
  gentle: {
    confident: 0.28, dirRatio: 0.55, dirCost: 0.24,
    shape: 0.25, shapeMajor: 0.37, shapeMax: 0.45,
    pos: 0.31, short: 0.38, long: 2.6, endingCost: 0.06, maxAdvices: 2,
  },
  normal: {
    confident: 0.24, dirRatio: 0.62, dirCost: 0.21,
    shape: 0.19, shapeMajor: 0.27, shapeMax: 0.36,
    pos: 0.24, short: 0.48, long: 2.2, endingCost: 0.13, maxAdvices: 3,
  },
  strict: {
    confident: 0.2, dirRatio: 0.7, dirCost: 0.18,
    shape: 0.14, shapeMajor: 0.21, shapeMax: 0.3,
    pos: 0.18, short: 0.62, long: 1.8, endingCost: 0.16, maxAdvices: 3,
  },
};

export function analyzeStrokes(
  kanji: string,
  childRaw: Pt[][],
  gentleness: Gentleness = "gentle",
): StrokeFeedback {
  const th = THRESHOLDS[gentleness];
  const refRaw = sampleReferenceStrokes(kanji);
  const total = refRaw.length;
  // 誤タップの小さな点は数えない
  const childFiltered = childRaw.filter(
    (s) => s.length > 1 && strokeLength(s) > 0.015,
  );
  if (total === 0) {
    return { mark: "△", headline: "もう少し！", advices: [] };
  }
  if (childFiltered.length === 0) {
    return {
      mark: "×",
      headline: "書き順を 見てみよう",
      advices: ["まだ なにも 書いてないよ"],
    };
  }

  const ref = normalize(refRaw);
  const child = normalize(childFiltered);
  const N = 16;
  const refS = ref.map((s) => resample(s, N));
  const childS = child.map((s) => resample(s, N));

  // 子どもの各画と正しい各画のコスト（順方向／逆方向）
  interface Pair {
    ci: number;
    ri: number;
    fwd: number;
    rev: number;
    cost: number;
  }
  const pairs: Pair[] = [];
  for (let ci = 0; ci < childS.length; ci++) {
    for (let ri = 0; ri < refS.length; ri++) {
      const fwd = meanDist(childS[ci]!, refS[ri]!);
      const rev = meanDist(childS[ci]!, [...refS[ri]!].reverse());
      pairs.push({ ci, ri, fwd, rev, cost: Math.min(fwd, rev) });
    }
  }
  pairs.sort((a, b) => a.cost - b.cost);
  const childMatch = new Map<number, Pair>();
  const refUsed = new Set<number>();
  for (const p of pairs) {
    if (childMatch.has(p.ci) || refUsed.has(p.ri)) continue;
    childMatch.set(p.ci, p);
    refUsed.add(p.ri);
  }
  const matched = [...childMatch.values()].sort((a, b) => a.ci - b.ci);
  const confident = matched.filter((p) => p.cost < th.confident);

  const advices: { pri: number; text: string; major: boolean }[] = [];

  // 画数の過不足
  const diff = childFiltered.length - total;
  if (diff > 0) {
    advices.push({
      pri: 0,
      major: gentleness !== "gentle" || diff >= 2,
      text: `線が ${diff}本 多いよ（正しくは ${total}画）`,
    });
  } else if (diff < 0) {
    advices.push({
      pri: 0,
      major: gentleness !== "gentle" || diff <= -2,
      text: `線が ${-diff}本 足りないよ（正しくは ${total}画）`,
    });
  }

  // 書き順の入れ替わり（画数が合っているときだけ。過不足時は対応付けがずれる）
  const seq = diff === 0 ? confident.map((p) => p.ri) : [];
  outer: for (let i = 0; i < seq.length; i++) {
    for (let k = i + 1; k < seq.length; k++) {
      if (seq[i]! > seq[k]!) {
        advices.push({
          pri: 1,
          major: true,
          text: `${seq[k]! + 1}画目と ${seq[i]! + 1}画目の 順番が 逆だよ`,
        });
        break outer;
      }
    }
  }

  // 画ごとの向き・形・位置・長さ・終わり方
  for (const p of matched) {
    const no = p.ri + 1;
    const refLen = strokeLength(resample(ref[p.ri]!, 8));
    const childLen = strokeLength(resample(child[p.ci]!, 8));
    if (p.rev < p.fwd * th.dirRatio && p.rev < th.dirCost) {
      advices.push({ pri: 2, major: true, text: `${no}画目は 向きが 逆だよ` });
      continue;
    }
    if (p.cost > th.shape && p.cost <= th.shapeMax) {
      advices.push({
        pri: 3,
        major: p.cost > th.shapeMajor,
        text: `${no}画目の 形を 見てみよう`,
      });
      continue;
    }
    const cRef = centroid(refS[p.ri]!);
    const cChild = centroid(childS[p.ci]!);
    if (Math.hypot(cRef.x - cChild.x, cRef.y - cChild.y) > th.pos) {
      advices.push({
        pri: 4,
        major: false,
        text: `${no}画目の 場所が ずれているよ`,
      });
      continue;
    }
    if (refLen > 0.15 && childLen / refLen < th.short) {
      advices.push({ pri: 5, major: false, text: `${no}画目が 短いよ` });
      continue;
    }
    if (refLen > 0.15 && childLen / refLen > th.long) {
      advices.push({ pri: 5, major: false, text: `${no}画目が 長いよ` });
      continue;
    }
    // 止め・はね・はらい（自信があるときだけ柔らかく指摘）
    if (p.cost < th.endingCost && refLen > 0.2) {
      const refEnd = endingType(refS[p.ri]!);
      const childEnd = endingType(childS[p.ci]!);
      if (refEnd === "hane" && childEnd !== "hane") {
        advices.push({
          pri: 6,
          major: false,
          text: `${no}画目の 最後は はねるよ`,
        });
      } else if (refEnd === "harai" && childEnd === "tome") {
        advices.push({
          pri: 6,
          major: false,
          text: `${no}画目の はらいが 小さいかも`,
        });
      }
    }
  }

  advices.sort((a, b) => a.pri - b.pri);
  const top = advices.slice(0, th.maxAdvices);
  if (top.length === 0) {
    return { mark: "◎", headline: "よく 書けてる！", advices: [] };
  }
  const major = top.some((a) => a.major);
  return {
    mark: major ? "×" : "△",
    headline: major ? "書き順を 見てみよう" : "もう少し！",
    advices: top.map((a) => a.text),
  };
}
