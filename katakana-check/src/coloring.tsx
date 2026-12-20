import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import {
COLORING_DECO,
COLORING_PIECES,
COLORING_VIEWBOX,
PIECE_COLORS,
type ColoringPiece,
} from "./coloring-data";
import {
COLORING2_DECO,
COLORING2_PIECES,
COLORING2_VIEWBOX,
} from "./coloring-data2";
import strokesJson from "./kanji-strokes.json";

type Row = ApiResponse<typeof api, "getState">["rows"][number];
type Attempt = ApiResponse<typeof api, "getState">["attempts"][number];

const STROKES = strokesJson as unknown as Record<
  string,
  { strokes: string[]; numbers: [number, number][] }
>;

/* 段階: 0=まだ / 1=なぞれた（Aになった） / 2=ぬれた（Aかつ復習済みマーク）
   復習済みは明示マーク（reviewedAt）で判定する。推定はしない。 */
export function stageOf(
  kanji: string,
  rowsByKanji: Map<string, Row>,
  _attempts?: Attempt[],
): 0 | 1 | 2 {
  const row = rowsByKanji.get(kanji);
  if (!row || row.grade !== "A") return 0;
  return row.reviewedAt ? 2 : 1;
}

export type ColoringGrade = 1 | 2;

interface ColoringConfig {
  grade: ColoringGrade;
  pieces: ColoringPiece[];
  deco: { d: string; fill: string; stroke: string; width: number }[];
  viewBox: string;
  total: number;
  charName: string;
  title: string;
  ariaLabel: string;
  dotR: number;
  strokeW: number;
  hatch: number;
}

const CONFIGS: Record<ColoringGrade, ColoringConfig> = {
  1: {
    grade: 1,
    pieces: COLORING_PIECES,
    deco: COLORING_DECO,
    viewBox: COLORING_VIEWBOX,
    total: 46,
    charName: "ぺん",
    title: "ペンギンの ぺん ぬりえ（①〜③）",
    ariaLabel: "ペンギンのぺんの46字ピースぬりえ",
    dotR: 5,
    strokeW: 2,
    hatch: 7,
  },
  2: {
    grade: 2,
    pieces: COLORING2_PIECES,
    deco: COLORING2_DECO,
    viewBox: COLORING2_VIEWBOX,
    total: 25,
    charName: "ぱん",
    title: "パンダの ぱん ぬりえ（④）",
    ariaLabel: "パンダのぱんの25字ピースぬりえ",
    dotR: 5.5,
    strokeW: 2,
    hatch: 8,
  },
};

interface Change {
  kanji: string;
  from: number;
  to: number;
}
interface Step {
  kanji: string;
  kind: "trace" | "color";
  from: number;
  to: number;
}

function stepsOf(changes: Change[]): Step[] {
  const steps: Step[] = [];
  for (const c of changes) {
    if (c.from < 1 && c.to >= 1)
      steps.push({ kanji: c.kanji, kind: "trace", from: c.from, to: c.to });
    if (c.to >= 2)
      steps.push({ kanji: c.kanji, kind: "color", from: c.from, to: c.to });
  }
  return steps;
}

function stepDuration(step: Step): number {
  if (step.kind === "color") return 1500;
  const n = STROKES[step.kanji]?.strokes.length ?? 5;
  return Math.min(1700, Math.max(750, n * 170));
}

/* 色鉛筆（先が下を向く形。tip が原点） */
function Pencil({
  x,
  y,
  color,
  scale = 1,
}: {
  x: number;
  y: number;
  color: string;
  scale?: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(32) scale(${scale})`}
      style={{ transition: "transform 90ms linear" }}
      pointerEvents="none"
    >
      <polygon points="0,0 -5.5,-15 5.5,-15" fill="#f3dfbd" stroke="#8a6b45" strokeWidth="1" />
      <polygon points="0,0 -2.2,-6.5 2.2,-6.5" fill={color} />
      <rect x="-5.5" y="-52" width="11" height="37" rx="2" fill={color} stroke="#00000033" />
      <rect x="-5.5" y="-52" width="3.6" height="37" fill="#ffffff" opacity="0.28" />
      <rect x="-5.5" y="-58" width="11" height="6" rx="2" fill="#f49ac1" stroke="#00000022" />
    </g>
  );
}

function Sparkles({
  x,
  y,
  seed,
  scale = 1,
}: {
  x: number;
  y: number;
  seed: number;
  scale?: number;
}) {
  const stars = [
    { dx: -26, dy: -20, s: 7, d: 0 },
    { dx: 24, dy: -26, s: 9, d: 90 },
    { dx: 30, dy: 12, s: 6, d: 180 },
    { dx: -30, dy: 14, s: 8, d: 60 },
    { dx: 0, dy: -36, s: 6, d: 140 },
  ];
  return (
    <g pointerEvents="none" key={seed}>
      {stars.map((st, i) => (
        <path
          key={i}
          className="sparkle-pop"
          style={{
            animationDelay: `${st.d}ms`,
            transformOrigin: `${x + st.dx * scale}px ${y + st.dy * scale}px`,
          }}
          transform={`translate(${x + st.dx * scale} ${y + st.dy * scale}) scale(${scale})`}
          d={`M0 ${-st.s} L${st.s * 0.28} ${-st.s * 0.28} L${st.s} 0 L${st.s * 0.28} ${st.s * 0.28} L0 ${st.s} L${-st.s * 0.28} ${st.s * 0.28} L${-st.s} 0 L${-st.s * 0.28} ${-st.s * 0.28} Z`}
          fill={i % 2 ? "#f6c945" : "#f49ac1"}
          stroke="#e0a21a"
          strokeWidth="0.7"
        />
      ))}
    </g>
  );
}

const CONFETTI_COLORS = ["#e2483d", "#f6c945", "#57b58a", "#f49ac1", "#5b8dd9", "#b07a45"];

export function ColoringTab({
  rowsByKanji,
  attempts,
  onPrintOriginal,
  grade,
  onGradeChange,
}: {
  rowsByKanji: Map<string, Row>;
  attempts: Attempt[];
  onPrintOriginal: (grade: ColoringGrade) => void;
  grade: ColoringGrade;
  onGradeChange: (grade: ColoringGrade) => void;
}) {
  const setGrade = onGradeChange;
  const config = CONFIGS[grade];
  return (
    <div className="flex flex-col" style={{ height: "calc(100svh - 12.5rem)" }}>
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <h2 className="font-round text-lg font-bold whitespace-nowrap">{config.title}</h2>
        <div
          className="flex overflow-hidden rounded-full border-2 border-[var(--accent)]"
          role="group"
          aria-label="ぬりえのシート"
        >
          {([1, 2] as ColoringGrade[]).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={grade === g}
              onClick={() => setGrade(g)}
              className={`px-2.5 py-1.5 text-sm font-bold whitespace-nowrap ${
                grade === g
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--surface)] text-[var(--accent)]"
              }`}
            >
              {g === 1 ? "①〜③" : "④"} {CONFIGS[g].total}字
            </button>
          ))}
        </div>
      </div>
      <ColoringBoard
        key={grade}
        config={config}
        rowsByKanji={rowsByKanji}
        attempts={attempts}
        onPrintOriginal={() => onPrintOriginal(grade)}
      />
    </div>
  );
}

function ColoringBoard({
  config,
  rowsByKanji,
  attempts,
  onPrintOriginal,
}: {
  config: ColoringConfig;
  rowsByKanji: Map<string, Row>;
  attempts: Attempt[];
  onPrintOriginal: () => void;
}) {
  const { pieces, total } = config;
  const pieceByKanji = useMemo(
    () => new Map(pieces.map((p) => [p.kanji, p])),
    [pieces],
  );
  const current = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of pieces) m.set(p.kanji, stageOf(p.kanji, rowsByKanji, attempts));
    return m;
  }, [pieces, rowsByKanji, attempts]);

  const seenQuery = useQuery({
    queryKey: ["coloring-state", config.grade],
    queryFn: () => api.getColoringState({ grade: config.grade }),
  });
  const save = useMutation({
    mutationFn: (args: { seen: { kanji: string; stage: number }[]; lastChanges: Change[] }) =>
      api.saveColoringState({ grade: config.grade, ...args }),
  });
  const saveRef = useRef(save.mutate);
  saveRef.current = save.mutate;

  // 表示段階（アニメーション中は前回状態から少しずつ進む）
  const [display, setDisplay] = useState<Map<string, number> | null>(null);
  const [anim, setAnim] = useState<{
    steps: Step[];
    idx: number;
    t: number;
    changes: Change[];
    replay: boolean;
  } | null>(null);
  const [celebration, setCelebration] = useState<number | null>(null);
  const [sparkle, setSparkle] = useState<{ kanji: string; seed: number } | null>(null);
  const [selected, setSelected] = useState<ColoringPiece | null>(null);
  const [lastChanges, setLastChanges] = useState<Change[]>([]);
  const startedRef = useRef(false);
  const animRef = useRef(anim);
  animRef.current = anim;

  // 拡大表示（だくおんはピースが小さいのでピンチ／ボタンで拡大できる）
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const artRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [vbX = 0, vbY = 0, vbW = 100, vbH = 100] = config.viewBox.split(" ").map(Number);

  const clampPan = (p: { x: number; y: number }, z: number) => ({
    x: Math.max(-vbW / 2, Math.min(vbW / 2, p.x)),
    y: Math.max(-vbH / 2, Math.min(vbH / 2, p.y)),
  });
  const setZoomClamped = (z: number) => {
    const next = Math.max(1, Math.min(3.5, z));
    setZoom(next);
    if (next <= 1) setPan({ x: 0, y: 0 });
    else setPan((p) => clampPan(p, next));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      if (a && b) {
        pinchRef.current = {
          dist: Math.hypot(a.x - b.x, a.y - b.y),
          zoom,
        };
      }
      dragRef.current = null;
    } else if (pointersRef.current.size === 1) {
      dragRef.current = { x: e.clientX, y: e.clientY, moved: false };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      if (a && b && pinchRef.current.dist > 0) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        setZoomClamped(pinchRef.current.zoom * (dist / pinchRef.current.dist));
        suppressClickRef.current = true;
      }
      return;
    }
    const drag = dragRef.current;
    if (drag && zoom > 1) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        const rect = artRef.current?.getBoundingClientRect();
        const unit = rect ? vbW / rect.width : 1;
        setPan((p) => clampPan({ x: p.x + dx * unit, y: p.y + dy * unit }, zoom));
        dragRef.current = { x: e.clientX, y: e.clientY, moved: true };
        suppressClickRef.current = true;
      }
    }
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) {
      dragRef.current = null;
      // ドラッグ直後のclickだけ無効化し、少し待って解除する
      if (suppressClickRef.current) {
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
    }
  };

  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const finishAnim = (changes: Change[], replay: boolean, celebrate: boolean) => {
    setAnim(null);
    setDisplay(new Map(current));
    if (celebrate && changes.length > 0) setCelebration(changes.length);
    if (!replay) {
      setLastChanges(changes);
      saveRef.current({
        seen: pieces.map((p) => ({
          kanji: p.kanji,
          stage: current.get(p.kanji) ?? 0,
        })),
        lastChanges: changes,
      });
    }
  };

  const startAnim = (changes: Change[], replay: boolean) => {
    const steps = stepsOf(changes);
    if (steps.length === 0 || reducedMotion) {
      finishAnim(changes, replay, true);
      return;
    }
    const base = new Map(current);
    for (const c of changes) base.set(c.kanji, c.from);
    setDisplay(base);
    setCelebration(null);
    setSelected(null);
    setAnim({ steps, idx: 0, t: 0, changes, replay });
  };

  // 初回表示: 前回見た状態との差分を検出してアニメーション
  useEffect(() => {
    if (startedRef.current || !seenQuery.data) return;
    startedRef.current = true;
    const seen = new Map(seenQuery.data.seen.map((s) => [s.kanji, s.stage]));
    const savedChanges = seenQuery.data.lastChanges.filter((c) =>
      pieceByKanji.has(c.kanji),
    );
    setLastChanges(savedChanges);
    const changes: Change[] = [];
    for (const p of pieces) {
      const from = seen.get(p.kanji) ?? 0;
      const to = current.get(p.kanji) ?? 0;
      if (to > from) changes.push({ kanji: p.kanji, from, to });
    }
    if (changes.length > 0) {
      startAnim(changes, false);
    } else {
      setDisplay(new Map(current));
      // 下がった分だけ静かに同期（再生用の直近変化は残す）
      const differs = pieces.some(
        (p) => (seen.get(p.kanji) ?? 0) !== (current.get(p.kanji) ?? 0),
      );
      if (differs) {
        saveRef.current({
          seen: pieces.map((p) => ({
            kanji: p.kanji,
            stage: current.get(p.kanji) ?? 0,
          })),
          lastChanges: savedChanges,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenQuery.data]);

  // アニメーション進行（壁時計ベース。タブが隠れて止まっても戻れば進む）
  useEffect(() => {
    if (!anim) return;
    const totalMs = anim.steps.reduce((s, st) => s + stepDuration(st) + 260, 0);
    const scale = Math.min(1, 15000 / Math.max(totalMs, 1));
    let stepStart = performance.now();
    let gapUntil = 0;
    const timer = setInterval(() => {
      const a = animRef.current;
      if (!a) return;
      const now = performance.now();
      if (now < gapUntil) return;
      const step = a.steps[a.idx];
      if (!step) return;
      const dur = stepDuration(step) * scale;
      const t = (now - stepStart) / dur;
      if (t >= 1) {
        // このステップ完了を反映
        setDisplay((prev) => {
          const next = new Map(prev ?? current);
          const cur = next.get(step.kanji) ?? 0;
          next.set(step.kanji, step.kind === "trace" ? Math.max(cur, 1) : 2);
          return next;
        });
        setSparkle({ kanji: step.kanji, seed: Date.now() });
        if (a.idx + 1 >= a.steps.length) {
          finishAnim(a.changes, a.replay, true);
          return;
        }
        gapUntil = now + 260 * scale + 60;
        stepStart = gapUntil;
        setAnim({ ...a, idx: a.idx + 1, t: 0 });
      } else if (Math.abs(t - a.t) > 0.01) {
        setAnim({ ...a, t });
      }
    }, 40);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim !== null]);

  const shown = display ?? current;
  const tracedCount = pieces.filter((p) => (shown.get(p.kanji) ?? 0) >= 1).length;
  const coloredCount = pieces.filter((p) => (shown.get(p.kanji) ?? 0) >= 2).length;
  const activeStep = anim ? anim.steps[anim.idx] : undefined;
  const activePiece = activeStep ? pieceByKanji.get(activeStep.kanji) : undefined;
  const activeFs = activePiece?.fs ?? 21;

  const skip = () => {
    if (anim) finishAnim(anim.changes, anim.replay, true);
  };

  const caption = anim && activeStep
    ? activeStep.kind === "trace"
      ? `「${activeStep.kanji}」を なぞってるよ…`
      : `「${activeStep.kanji}」を ${PIECE_COLORS[activePiece?.color ?? "kuro"].label}で ぬってるよ…`
    : celebration !== null
      ? celebration >= total
        ? `ぜんぶ ぬれた！ ${config.charName}の かんせい！`
        : `${celebration}字 すすんだよ！ やったね！`
      : coloredCount >= total
        ? `ぜんぶ ぬれた！ ${config.charName}の かんせい！`
        : "つぎは どの字が ぬれるかな？";

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        <span className="rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-[13px] font-bold whitespace-nowrap">
          なぞれた {tracedCount}/{total}字
        </span>
        <span className="rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-[13px] font-bold whitespace-nowrap">
          ぬれた {coloredCount}/{total}字
        </span>
        <span className="rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-[13px] font-bold whitespace-nowrap">
          あと{total - coloredCount}字
        </span>
        <button
          type="button"
          onClick={onPrintOriginal}
          aria-label={`${config.grade === 1 ? "シート①〜③" : "シート④"}の原画を印刷する`}
          className="ml-auto shrink-0 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-3 py-1 text-[13px] font-bold whitespace-nowrap text-[var(--accent)]"
        >
          🖨️ げんがを いんさつ
        </button>
      </div>

      <div
        ref={artRef}
        className={`relative min-h-0 flex-1 overflow-hidden rounded-3xl border border-[var(--border)] bg-[#fffdf6] ${
          config.grade === 2 || zoom > 1 ? "touch-none" : ""
        }`}
        onClick={() => {
          if (anim && !suppressClickRef.current) skip();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        role={anim ? "button" : undefined}
        aria-label={anim ? "アニメーションをとばす" : undefined}
      >
        {celebration !== null && !anim && (
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
            {Array.from({ length: 28 }).map((_, i) => (
              <span
                key={i}
                className="confetti-fall absolute top-0 block rounded-[2px]"
                style={{
                  left: `${(i * 37) % 100}%`,
                  width: 7 + (i % 3) * 2,
                  height: 10 + (i % 4) * 2,
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  animationDelay: `${(i % 10) * 110}ms`,
                }}
              />
            ))}
          </div>
        )}
        <svg
          viewBox={config.viewBox}
          className="h-full w-full"
          role="img"
          aria-label={config.ariaLabel}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {(Object.keys(PIECE_COLORS) as (keyof typeof PIECE_COLORS)[]).map((key) => (
              <pattern
                key={key}
                id={`hatch-${key}`}
                width={config.hatch}
                height={config.hatch}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(24)"
              >
                <rect width={config.hatch} height={config.hatch} fill={PIECE_COLORS[key].fill} />
                <rect width={config.hatch * 0.37} height={config.hatch} fill="#ffffff" opacity="0.20" />
                <rect x={config.hatch * 0.67} width={config.hatch * 0.18} height={config.hatch} fill="#000000" opacity="0.10" />
              </pattern>
            ))}
            {activeStep?.kind === "color" && activePiece && (
              <clipPath id="color-reveal">
                <rect
                  x={activePiece.bbox[0] - 3}
                  y={activePiece.bbox[1] - 3}
                  width={(activePiece.bbox[2] - activePiece.bbox[0] + 6) * (anim?.t ?? 0)}
                  height={activePiece.bbox[3] - activePiece.bbox[1] + 6}
                />
              </clipPath>
            )}
          </defs>

          <g
            transform={
              zoom > 1
                ? `translate(${vbX + vbW / 2 + pan.x} ${vbY + vbH / 2 + pan.y}) scale(${zoom}) translate(${-(vbX + vbW / 2)} ${-(vbY + vbH / 2)})`
                : undefined
            }
          >
            <g className={celebration !== null && !anim ? "shichimi-bounce" : undefined}>
              {pieces.map((piece) => {
                const stage = shown.get(piece.kanji) ?? 0;
                const isActive = activeStep?.kanji === piece.kanji;
                const coloring = isActive && activeStep?.kind === "color";
                const tracing = isActive && activeStep?.kind === "trace";
                const colored = stage >= 2;
                const fs = piece.fs ?? 21;
                const traceSize = fs * 1.05;
                const kanjiFill = colored
                  ? PIECE_COLORS[piece.color].dark
                    ? "#fff8ea"
                    : "#33302e"
                  : stage >= 1
                    ? "#33302e"
                    : "#9fb0bc";
                return (
                  <g key={piece.kanji}>
                    <path
                      d={piece.d}
                      fill={colored ? `url(#hatch-${piece.color})` : "#ffffff"}
                      stroke="#33302e"
                      strokeWidth={
                        selected?.kanji === piece.kanji && !anim
                          ? config.strokeW * 2
                          : config.strokeW
                      }
                      strokeLinejoin="round"
                      onClick={(e) => {
                        if (!anim && !suppressClickRef.current) {
                          e.stopPropagation();
                          setSelected(piece);
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      <title>{`${piece.kanji}（${piece.part}）`}</title>
                    </path>
                    {coloring && (
                      <path
                        d={piece.d}
                        fill={`url(#hatch-${piece.color})`}
                        stroke="none"
                        clipPath="url(#color-reveal)"
                        pointerEvents="none"
                      />
                    )}
                    {!colored && !coloring && (
                      <circle
                        cx={piece.dot[0]}
                        cy={piece.dot[1]}
                        r={config.dotR}
                        fill={PIECE_COLORS[piece.color].fill}
                        stroke="#33302e"
                        strokeWidth={config.strokeW * 0.6}
                        pointerEvents="none"
                      />
                    )}
                    {tracing ? (
                      <>
                        <text
                          x={piece.cx}
                          y={piece.cy}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={fs}
                          fontWeight="700"
                          fill="#c9d4dc"
                          pointerEvents="none"
                        >
                          {piece.kanji}
                        </text>
                        <g
                          transform={`translate(${piece.cx - traceSize / 2} ${piece.cy - traceSize / 2}) scale(${traceSize / 109})`}
                          pointerEvents="none"
                        >
                          {(STROKES[piece.kanji]?.strokes ?? []).map((d, i, arr) => {
                            const p = Math.min(1, Math.max(0, (anim?.t ?? 0) * arr.length - i));
                            if (p <= 0) return null;
                            return (
                              <path
                                key={i}
                                d={d}
                                fill="none"
                                stroke="#33302e"
                                strokeWidth="13"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                pathLength={100}
                                strokeDasharray={100}
                                strokeDashoffset={100 * (1 - p)}
                              />
                            );
                          })}
                        </g>
                      </>
                    ) : (
                      <text
                        x={piece.cx}
                        y={piece.cy}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fs}
                        fontWeight="700"
                        fill={coloring && PIECE_COLORS[piece.color].dark ? "#fff8ea" : kanjiFill}
                        pointerEvents="none"
                      >
                        {piece.kanji}
                      </text>
                    )}
                  </g>
                );
              })}

              {config.deco.map((d, i) => (
                <path
                  key={i}
                  d={d.d}
                  fill={d.fill}
                  stroke={d.stroke}
                  strokeWidth={d.width}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              ))}

              {sparkle && !anim?.steps[anim.idx] ? null : sparkle ? (
                (() => {
                  const p = pieceByKanji.get(sparkle.kanji);
                  return p ? (
                    <Sparkles
                      x={p.cx}
                      y={p.cy}
                      seed={sparkle.seed}
                      scale={(p.fs ?? 21) / 21}
                    />
                  ) : null;
                })()
              ) : null}

              {anim && activeStep && activePiece && (
                <Pencil
                  scale={activeFs / 21}
                  color={
                    activeStep.kind === "color"
                      ? PIECE_COLORS[activePiece.color].fill
                      : "#e2483d"
                  }
                  x={
                    activeStep.kind === "color"
                      ? activePiece.bbox[0] +
                        (activePiece.bbox[2] - activePiece.bbox[0]) * anim.t
                      : (() => {
                          const nums = STROKES[activeStep.kanji]?.numbers ?? [];
                          const n = Math.max(nums.length, 1);
                          const idx = Math.min(n - 1, Math.floor(anim.t * n));
                          const pos = nums[idx] ?? [54, 54];
                          const traceSize = activeFs * 1.05;
                          return activePiece.cx - traceSize / 2 + (pos[0] / 109) * traceSize + 4;
                        })()
                  }
                  y={
                    activeStep.kind === "color"
                      ? activePiece.cy +
                        Math.sin(anim.t * Math.PI * 7) *
                          Math.min(16, (activePiece.bbox[3] - activePiece.bbox[1]) * 0.3)
                      : (() => {
                          const nums = STROKES[activeStep.kanji]?.numbers ?? [];
                          const n = Math.max(nums.length, 1);
                          const idx = Math.min(n - 1, Math.floor(anim.t * n));
                          const pos = nums[idx] ?? [54, 54];
                          const traceSize = activeFs * 1.05;
                          return activePiece.cy - traceSize / 2 + (pos[1] / 109) * traceSize + 6;
                        })()
                  }
                />
              )}
            </g>
          </g>
        </svg>

        <div className="absolute top-3 right-3 z-20 flex gap-1.5">
          <button
            type="button"
            aria-label="ぬりえを拡大する"
            onClick={(e) => {
              e.stopPropagation();
              setZoomClamped(zoom * 1.5);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)]/90 text-lg font-bold shadow"
          >
            ＋
          </button>
          <button
            type="button"
            aria-label="ぬりえを縮小する"
            onClick={(e) => {
              e.stopPropagation();
              setZoomClamped(zoom / 1.5);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)]/90 text-lg font-bold shadow"
          >
            −
          </button>
          {zoom > 1 && (
            <button
              type="button"
              aria-label="ぬりえ全体を表示する"
              onClick={(e) => {
                e.stopPropagation();
                setZoomClamped(1);
              }}
              className="rounded-full bg-[var(--surface)]/90 px-3 text-sm font-bold shadow"
            >
              ぜんたい
            </button>
          )}
        </div>

        {anim && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              skip();
            }}
            className="absolute right-3 bottom-3 z-20 rounded-full bg-[var(--surface)]/90 px-4 py-2 text-sm font-bold shadow"
          >
            とばす ≫
          </button>
        )}
      </div>

      <div className="flex min-h-12 items-center gap-3 pt-2">
        <p
          role="status"
          className={`font-round flex-1 text-lg font-bold ${celebration !== null && !anim ? "text-[var(--bandana)]" : ""}`}
        >
          {selected && !anim
            ? `「${selected.kanji}」${selected.part}・${PIECE_COLORS[selected.color].label}・${
                (current.get(selected.kanji) ?? 0) >= 2
                  ? "ぬれたよ！"
                  : (current.get(selected.kanji) ?? 0) >= 1
                    ? "なぞれたよ。つぎも かけたら ぬれるよ"
                    : "まだだよ。Aに なったら なぞれるよ"
              }`
            : caption}
        </p>
        {lastChanges.length > 0 && !anim && (
          <button
            type="button"
            onClick={() => startAnim(lastChanges, true)}
            className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
          >
            ▶ もういちど見る
          </button>
        )}
      </div>
      <p className="pb-1 text-sm text-[var(--dim)]">
        Aで なぞり、ふくしゅうでも かけたら いろの まるの いろで ぬれるよ。ピースを
        タップすると わかるよ。
        {config.grade === 2 ? "ピンチや ＋ボタンで おおきく できるよ。" : ""}
      </p>
    </>
  );
}
