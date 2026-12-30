import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import jsQR from "jsqr";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OneScreen, SafeAreaTopScrim } from "./shim";
import { api, type ApiResponse } from "./api";
import {
KANJI_ALL,
LEARN_ALL,
gradeOfKanji,
kanjiInfoAll as kanjiInfo,
kanjiListFor,
knownSetForGrade,
SHEETS,
sheetDefOf,
sheetOfKanji,
learnInfoAll as learnInfo,
learnListFor,
type GradeFilter,
type SheetNo,
} from "./kanji-all";
import { tokenizeFurigana } from "./furigana";
import {
ColoringPrintSheet,
LearnPrintSheet,
PrintSheet,
type LearnPrintJob,
type PerPage,
type PrintJob,
type Question,
} from "./print-sheet";
import strokesJson from "./kanji-strokes.json";
import { analyzeStrokes, type Gentleness, type Pt } from "./stroke-match";
import { ColoringTab } from "./coloring";
import { COLORING_PIECES, COLORING_VIEWBOX, PIECE_COLORS, type ColoringPiece } from "./coloring-data";
import { COLORING2_PIECES, COLORING2_VIEWBOX } from "./coloring-data2";
import campImage from "./assets/camp-image";
import {
  decodeSync,
  encodeSync,
  mergeSync,
  qrDataUrl,
  type DecodedSync,
  type MergeStats,
  type SyncData,
} from "./sync";

const PIECE_BY_KANJI = new Map(
  [...COLORING_PIECES, ...COLORING2_PIECES].map((p) => [p.kanji, p]),
);

type Row = ApiResponse<typeof api, "getState">["rows"][number];
type Attempt = ApiResponse<typeof api, "getState">["attempts"][number];
type Grade = "AA" | "A" | "B" | "C" | "none";
// AA = 一度Aになって、期間をあけてもう一度書けた字（ぬりえが塗れる）。
// 保存は従来どおり grade:"A" + reviewedAt。表示・選択のときだけAAとして扱う。
function displayGrade(row: Row | undefined): Grade {
  if (!row) return "none";
  return row.grade === "A" && row.reviewedAt ? "AA" : row.grade;
}
type Result = "good" | "shaky" | "bad";

const STROKES = strokesJson as unknown as Record<
  string,
  { strokes: string[]; numbers: [number, number][] }
>;

const GRADE_LABEL: Record<Grade, string> = {
  AA: "AA 期間をあけても書けた（ぬりえが塗れる）",
  A: "A すぐ書ける",
  B: "B あやしい",
  C: "C 思い出せない",
  none: "未診断",
};
const GRADE_COLOR: Record<Grade, string> = {
  AA: "#1f7a4d",
  A: "var(--grade-a)",
  B: "var(--grade-b)",
  C: "var(--grade-c)",
  none: "var(--grade-none)",
};
const RESULT_LABEL: Record<Result, string> = {
  good: "書けた",
  shaky: "あやしい",
  bad: "書けなかった",
};


// うまく書けたときのSE（Web Audio生成。音声ファイルは使わない）。
// ◎はピンポン（2音）、△はやさしいポン（1音）。
let markAudioCtx: AudioContext | null = null;
function playMarkSound(mark: string) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!markAudioCtx) markAudioCtx = new AC();
    const ctx = markAudioCtx;
    void ctx.resume();
    const notes = mark === "◎" ? [987.77, 1318.51] : [659.25];
    notes.forEach((freq, i) => {
      const t0 = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(mark === "◎" ? 0.22 : 0.14, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.45);
    });
    if (mark === "◎") navigator.vibrate?.(40);
  } catch {
    // 音が出なくてもマル表示だけで伝わるので、失敗は無視する
  }
}

function todayStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function fmtDate(date: string | null): string {
  if (!date) return "—";
  const d = new Date(`${date}T00:00:00`);
  const w = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()] ?? "";
  return `${d.getMonth() + 1}/${d.getDate()}（${w}）`;
}
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
  return a;
}

function makeQuestions(kanjis: string[]): Question[] {
  return kanjis.map((kanji) => {
    const info = kanjiInfo(kanji);
    const sen = info.sentences[Math.floor(Math.random() * info.sentences.length)]!;
    return { kanji, text: sen.text, hint: sen.hint };
  });
}

/** 追加テスト用：各字を repeats 回、毎回ちがう文章で出す */
function makeRepeatedQuestions(
  kanjis: string[],
  repeats: 1 | 2,
  doShuffle: boolean,
): Question[] {
  // 字ごとに開始文章を決め、2周目は必ず1周目とちがう文章にする
  const bases = new Map(
    kanjis.map((kanji) => [
      kanji,
      Math.floor(Math.random() * kanjiInfo(kanji).sentences.length),
    ]),
  );
  const rounds: Question[][] = [];
  for (let r = 0; r < repeats; r++) {
    rounds.push(
      kanjis.map((kanji) => {
        const info = kanjiInfo(kanji);
        const sen =
          info.sentences[((bases.get(kanji) ?? 0) + r) % info.sentences.length]!;
        return { kanji, text: sen.text, hint: sen.hint };
      }),
    );
  }
  const all = rounds.flat();
  return doShuffle ? shuffle(all) : all;
}

/* ---------- ランダム診断 ----------
   未実施（未判定）の字からランダムに10問。未実施がなくなったら
   B/Cからランダムに出し、その旨を小さく表示する。全71字が対象。 */
type RandomSource = "undiagnosed" | "bc";
interface RandomDiagnosisStart {
  questions: Question[];
  source: RandomSource;
  /** 出題開始時点の残り数（未実施の字数、またはB/Cの字数） */
  remaining: number;
}
function randomDiagnosisPool(rowsByKanji: Map<string, Row>): {
  source: RandomSource;
  pool: string[];
} {
  const undiagnosed = KANJI_ALL.filter((k) => !rowsByKanji.has(k.kanji)).map(
    (k) => k.kanji,
  );
  if (undiagnosed.length > 0) return { source: "undiagnosed", pool: undiagnosed };
  const bc = [...rowsByKanji.values()]
    .filter((r) => r.grade === "B" || r.grade === "C")
    .map((r) => r.kanji);
  return { source: "bc", pool: bc };
}
function makeRandomDiagnosis(
  rowsByKanji: Map<string, Row>,
  exclude: Set<string> = new Set(),
): RandomDiagnosisStart {
  const { source, pool } = randomDiagnosisPool(rowsByKanji);
  const candidates = pool.filter((k) => !exclude.has(k));
  const use = candidates.length > 0 ? candidates : pool;
  return {
    questions: makeQuestions(shuffle(use).slice(0, 10)),
    source,
    remaining: pool.length,
  };
}

/* ---------- 書き順SVG ---------- */
function StrokeSvg({
  kanji,
  upto,
  showNumbers = false,
  light = false,
  animating = false,
  animKey = "",
  highlight,
  strokeColor,
}: {
  kanji: string;
  upto: number;
  showNumbers?: boolean;
  light?: boolean;
  animating?: boolean;
  animKey?: string;
  highlight?: number;
  strokeColor?: string;
}) {
  const data = STROKES[kanji];
  if (!data) return null;
  return (
    <svg viewBox="0 0 109 109" className="h-full w-full" role="img" aria-label={`${kanji}の書き順`}>
      <line x1="54.5" y1="2" x2="54.5" y2="107" stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3 3" />
      <line x1="2" y1="54.5" x2="107" y2="54.5" stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3 3" />
      {data.strokes.slice(0, upto).map((d, i) => (
        <path
          key={`${animKey}-${i}`}
          d={d}
          fill="none"
          stroke={
            strokeColor ??
            (i === highlight
              ? "var(--bandana)"
              : light
                ? "#c3cdb9"
                : i === upto - 1 && animating
                  ? "var(--bandana)"
                  : "var(--text)")
          }
          strokeWidth={i === highlight ? 4.2 : light ? 3.4 : 3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          className={animating && i === upto - 1 ? "stroke-animating" : undefined}
        />
      ))}
      {showNumbers &&
        data.numbers.slice(0, upto).map(([x, y], i) => (
          <text key={i} x={x} y={y} fontSize="8.5" fill="var(--bandana)" fontWeight="bold">
            {i + 1}
          </text>
        ))}
    </svg>
  );
}

/* ---------- 残りの高さに収まる正方形エリア ----------
   親（flex-1）の幅・高さの小さい方に合わせて正方形を決めるので、
   小さい画面・横向きではキャンバス側が縮み、ボタンは縮まない。 */
function SquareFit({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setSize(Math.max(0, Math.floor(Math.min(r.width, r.height))));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="flex min-h-0 flex-1 items-center justify-center">
      <div
        style={size ? { width: size, height: size } : undefined}
        className={
          size
            ? "relative shrink-0"
            : "relative aspect-square max-h-full w-full max-w-[320px] shrink-0"
        }
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- 指で書くキャンバス ---------- */
const GENTLENESS_KEY = "hiragana-check:v1:gentleness";
const SYNC_APP = "hiragana" as const;
function loadGentleness(): Gentleness {
  try {
    const v = localStorage.getItem(GENTLENESS_KEY);
    if (v === "gentle" || v === "normal" || v === "strict") return v;
  } catch {
    /* 保存できない環境では既定値 */
  }
  return "gentle";
}
function saveGentleness(v: Gentleness) {
  try {
    localStorage.setItem(GENTLENESS_KEY, v);
  } catch {
    /* 無視 */
  }
}

function FingerCanvas({
  ariaLabel,
  guide,
  overlay,
  strokeColor = "#26302a",
  bgClass = "bg-white",
  onStrokesChange,
  onDrawingChange,
}: {
  ariaLabel: string;
  guide?: React.ReactNode;
  overlay?: React.ReactNode;
  strokeColor?: string;
  bgClass?: string;
  /** 判定補助用に、書いたストローク（0〜1座標）を親へ知らせる */
  onStrokesChange?: (strokes: Pt[][]) => void;
  /** 指が触れている間 true（判定補助の表示タイミング用） */
  onDrawingChange?: (drawing: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<{ x: number; y: number }[][]>([]);
  const drawing = useRef(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const SIZE = 720;

  const redraw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = strokeColor;
    ctx.lineWidth = 17;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokes.current) {
      const first = stroke[0];
      if (!first) continue;
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.arc(first.x, first.y, 8.5, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < stroke.length - 1; i++) {
        const p = stroke[i]!;
        const next = stroke[i + 1]!;
        ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2);
      }
      const last = stroke[stroke.length - 1]!;
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  };

  const notifyStrokes = () => {
    onStrokesChange?.(
      strokes.current.map((st) => st.map((pt) => ({ x: pt.x / SIZE, y: pt.y / SIZE }))),
    );
  };

  const pos = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SIZE,
      y: ((e.clientY - rect.top) / rect.height) * SIZE,
    };
  };

  return (
    <div
      className="touch-write-area flex h-full min-h-0 flex-col"
      onContextMenu={(e) => e.preventDefault()}
    >
      <SquareFit>
        <div
          className={`absolute inset-0 overflow-hidden rounded-2xl border-2 border-[var(--border)] ${bgClass}`}
        >
          {guide}
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={ariaLabel}
          className="absolute inset-0 h-full w-full touch-none select-none"
          style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            drawing.current = true;
            onDrawingChange?.(true);
            strokes.current.push([pos(e)]);
            setStrokeCount(strokes.current.length);
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            redraw();
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            e.preventDefault();
            const stroke = strokes.current[strokes.current.length - 1];
            if (!stroke) return;
            const p = pos(e);
            const last = stroke[stroke.length - 1]!;
            if (Math.hypot(p.x - last.x, p.y - last.y) < 3) return;
            stroke.push(p);
            redraw();
          }}
          onPointerUp={() => {
            drawing.current = false;
            onDrawingChange?.(false);
            notifyStrokes();
          }}
          onPointerCancel={() => {
            drawing.current = false;
            onDrawingChange?.(false);
            notifyStrokes();
          }}
        />
          {overlay && <div className="pointer-events-none absolute inset-0">{overlay}</div>}
        </div>
      </SquareFit>
      <div className="mt-1.5 flex shrink-0 justify-center gap-2">
        <button
          type="button"
          disabled={strokeCount === 0}
          onClick={() => {
            strokes.current.pop();
            setStrokeCount(strokes.current.length);
            redraw();
            notifyStrokes();
          }}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1 text-sm font-bold disabled:opacity-40"
        >
          ひとつもどす
        </button>
        <button
          type="button"
          disabled={strokeCount === 0}
          onClick={() => {
            strokes.current = [];
            setStrokeCount(0);
            redraw();
            notifyStrokes();
          }}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1 text-sm font-bold disabled:opacity-40"
        >
          けす
        </button>
      </div>
    </div>
  );
}

function CrossGuide() {
  return (
    <>
      <div className="absolute top-0 bottom-0 left-1/2 border-l border-dashed border-[#c8d2c4]" />
      <div className="absolute right-0 left-0 top-1/2 border-t border-dashed border-[#c8d2c4]" />
    </>
  );
}

/**
 * 小学せいおん80字以外のひらがなにフリガナ（ルビ）を振って表示する。
 * 例文の {ひらがな|よみ} 明示ルビもそのまま表示される。
 * ルビで詰まらないよう、使う側で leading-[1.9] 程度の行間を取る。
 */
/** フリガナ基準（対象学年までに習うひらがな）。だくおんの詳細では1・だくおんのひらがなに振らない */
const FuriganaKnownContext = createContext<Set<string> | undefined>(undefined);

function FuriganaText({ text }: { text: string }) {
  const known = useContext(FuriganaKnownContext);
  return (
    <>
      {tokenizeFurigana(text, known).map((seg, i) =>
        seg.ruby ? (
          <ruby key={i}>
            {seg.text}
            <rt className="text-[0.45em] font-bold text-[var(--bandana)]">
              {seg.ruby}
            </rt>
          </ruby>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}

/* ---------- シート切り替え（①あ・か・さ ②た・な・は ③ま・や・ら・わ ④だくおん） ---------- */
function GradeSwitcher({
  value,
  onChange,
}: {
  value: GradeFilter;
  onChange: (v: GradeFilter) => void;
}) {
  return (
    <div
      className="grid grid-cols-4 gap-1 rounded-full bg-[var(--surface-alt)] p-1"
      role="tablist"
      aria-label="シートの切り替え"
    >
      {SHEETS.map((def) => (
        <button
          key={def.sheet}
          type="button"
          role="tab"
          aria-selected={value === def.sheet}
          aria-label={`シート${def.mark} ${def.label}（${def.kanjis.length}字）`}
          onClick={() => onChange(def.sheet)}
          className={`rounded-full px-0 py-1.5 text-[12px] leading-tight font-bold whitespace-nowrap ${
            value === def.sheet
              ? "bg-[var(--accent)] text-[var(--on-accent)]"
              : "text-[var(--dim)]"
          }`}
        >
          {def.mark}
          {def.short}
        </button>
      ))}
    </div>
  );
}

const inGradeFilter = (kanji: string, filter: GradeFilter): boolean =>
  filter === "both" || sheetOfKanji(kanji) === filter;

function TracePad({ kanji }: { kanji: string }) {
  const total = STROKES[kanji]?.strokes.length ?? 0;
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [kanji]);
  const done = step >= total;
  return (
    <div
      className="touch-write-area flex h-full min-h-0 flex-col landscape:flex-row landscape:gap-3"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="min-h-0 min-w-0 flex-1">
        <FingerCanvas
          key={kanji}
          ariaLabel={`${kanji}を指でなぞる練習欄`}
          strokeColor="#2f6b4f"
          bgClass="bg-[var(--surface)]"
          guide={
            <div className="absolute inset-0 p-2">
              <StrokeSvg
                kanji={kanji}
                upto={total}
                showNumbers
                light
                highlight={done ? undefined : step}
              />
            </div>
          }
        />
      </div>
      <div className="shrink-0 landscape:flex landscape:w-48 landscape:flex-col landscape:justify-center">
        <p
          className="mt-1 flex min-h-7 flex-wrap items-center justify-center gap-2 text-center text-sm font-bold landscape:mt-0"
          role="status"
        >
          <span className="leading-[1.9]">
            <FuriganaText
              text={
                done
                  ? `全部なぞれたね！（全${total}画）`
                  : `${step + 1}画目（赤い線）を、数字の順に指でなぞろう`
              }
            />
          </span>
          {done && (
            <button
              type="button"
              onClick={() => setStep(0)}
              className="rounded-full border border-[var(--accent)] px-3 py-1 text-sm font-bold text-[var(--accent)]"
            >
              <FuriganaText text="最初からもういちど" />
            </button>
          )}
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold disabled:opacity-40"
          >
            ◀ <FuriganaText text="前の画" />
          </button>
          <span className="text-sm text-[var(--dim)]">
            {Math.min(step + 1, total)} / {total}
            <FuriganaText text="画" />
          </span>
          <button
            type="button"
            disabled={done}
            onClick={() => setStep((s) => Math.min(total, s + 1))}
            className="rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-[var(--on-accent)] disabled:opacity-40"
          >
            {step === total - 1 ? (
              "なぞれた！"
            ) : (
              <>
                <FuriganaText text="次の画" /> ▶
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function TraceScreen({ kanji, onBack }: { kanji: string; onBack: () => void }) {
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={`${kanji}のなぞり書き`}
      className="fixed inset-0 z-40 flex h-[100dvh] min-h-0 flex-col bg-[var(--bg)] pt-9 pb-safe"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-1 min-h-0 flex-col gap-2 px-3 pb-2">
        <header className="flex shrink-0 items-center justify-between gap-2">
          <button type="button" onClick={onBack}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold">
            ← もどる
          </button>
          <h2 className="font-round text-lg font-bold">「{kanji}」を なぞる</h2>
        </header>
        <div className="min-h-0 flex-1">
          <TracePad kanji={kanji} />
        </div>
      </div>
    </section>
  );
}

type StrokeMode = "anim" | "steps" | "trace";

function StrokePlayer({
  kanji,
  mode: controlledMode,
  onModeChange,
}: {
  kanji: string;
  mode?: StrokeMode;
  onModeChange?: (mode: StrokeMode) => void;
}) {
  const total = STROKES[kanji]?.strokes.length ?? 0;
  const [innerMode, setInnerMode] = useState<StrokeMode>("anim");
  const mode = controlledMode ?? innerMode;
  const setMode = (m: StrokeMode) => {
    setInnerMode(m);
    onModeChange?.(m);
  };
  const [upto, setUpto] = useState(total);
  const [playing, setPlaying] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    setUpto(total);
    setPlaying(false);
    if (!controlledMode) setInnerMode("anim");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanji, total]);

  useEffect(() => {
    if (!playing) return;
    if (upto >= total) {
      const t = setTimeout(() => setPlaying(false), 650);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setUpto((u) => Math.min(total, u + 1)), 720);
    return () => clearTimeout(t);
  }, [playing, upto, total]);

  const play = () => {
    setNonce((n) => n + 1);
    setUpto(1);
    setPlaying(true);
  };

  return (
    <div
      className="touch-write-area flex h-full min-h-0 flex-col"
      onContextMenu={(e) => e.preventDefault()}
    >
      {!controlledMode && (
        <div className="mb-2 grid shrink-0 grid-cols-3 gap-1 rounded-full bg-[var(--surface-alt)] p-1" role="tablist" aria-label="書き順の表示方法">
          {(
            [
              ["anim", "アニメ"],
              ["steps", "ステップ"],
              ["trace", "指でなぞる"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full py-2 text-sm font-bold ${
                mode === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"
              }`}
            >
              <FuriganaText text={label} />
            </button>
          ))}
        </div>
      )}

      {mode === "trace" ? (
        <div className="min-h-0 flex-1">
          <TracePad kanji={kanji} />
        </div>
      ) : (
        <>
          <SquareFit>
            <div className="absolute inset-0 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-2">
              <StrokeSvg
                kanji={kanji}
                upto={upto}
                showNumbers
                animating={playing}
                animKey={`${kanji}-${nonce}`}
              />
            </div>
          </SquareFit>
          <p className="mt-1 shrink-0 text-center text-sm leading-[1.9] text-[var(--dim)]">
            <FuriganaText text={`全${total}画 ・ ${upto}画目まで表示中`} />
          </p>
          <div className="mt-1 flex shrink-0 flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              aria-label="1画戻る"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold disabled:opacity-40"
              disabled={upto <= 1}
              onClick={() => {
                setPlaying(false);
                setUpto((u) => Math.max(1, u - 1));
              }}
            >
              ◀ <FuriganaText text="戻る" />
            </button>
            <button
              type="button"
              className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]"
              onClick={play}
            >
              ▶ <FuriganaText text="書き順を再生" />
            </button>
            <button
              type="button"
              aria-label="1画進む"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold disabled:opacity-40"
              disabled={upto >= total}
              onClick={() => {
                setPlaying(false);
                setUpto((u) => Math.min(total, u + 1));
              }}
            >
              <FuriganaText text="進む" /> ▶
            </button>
          </div>
          {mode === "steps" && (
            <div
              className="mt-2 flex shrink-0 gap-2 overflow-x-auto px-1 pb-1"
              aria-label="画ごとのステップ図（横にスクロールできます）"
            >
              {Array.from({ length: total }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`${i + 1}画目まで表示`}
                  aria-pressed={upto === i + 1}
                  onClick={() => {
                    setPlaying(false);
                    setUpto(i + 1);
                  }}
                  className={`relative h-14 w-14 shrink-0 rounded-xl border-2 bg-[var(--surface)] p-1 ${
                    upto === i + 1 ? "border-[var(--accent)]" : "border-[var(--border)]"
                  }`}
                >
                  <StrokeSvg kanji={kanji} upto={i + 1} showNumbers />
                  <span className="absolute top-0.5 left-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bandana)] text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- 答え表示後の書き順復習 ----------
   操作ボタンなしで永遠にループ再生する（画数の数字付き）。
   タップで大きく表示／元に戻すを切り替える（onTap は親が渡す）。 */
function StrokeReview({
  kanji,
  kidMode = false,
  compact = false,
  onTap,
}: {
  kanji: string;
  kidMode?: boolean;
  compact?: boolean;
  onTap?: () => void;
}) {
  const total = STROKES[kanji]?.strokes.length ?? 0;
  const [upto, setUpto] = useState(1);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    setUpto(1);
    setNonce((n) => n + 1);
  }, [kanji]);

  // 1画ずつ進み、完成したら少し見せて最初から。ずっとループする
  useEffect(() => {
    if (total === 0) return;
    if (upto >= total) {
      const t = setTimeout(() => {
        setNonce((n) => n + 1);
        setUpto(1);
      }, 1200);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setUpto((u) => Math.min(total, u + 1)), 720);
    return () => clearTimeout(t);
  }, [upto, total]);

  const inner = (
    <>
      <p className={`font-round pb-0.5 text-center text-[11px] font-bold whitespace-nowrap ${compact ? "landscape:hidden" : ""}`}>
        {kidMode ? "かきじゅん" : "書き順"}{" "}
        <span className="text-[11px] font-bold text-[var(--dim)]">
          {compact ? `${upto}/${total}` : `${upto} / ${total}${kidMode ? "かく" : "画"}`}
        </span>
      </p>
      <div className={compact ? "stroke-review-box mx-auto rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] p-1" : "aspect-square w-full rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-1.5"}>
        <StrokeSvg
          kanji={kanji}
          upto={upto}
          showNumbers
          animating
          animKey={`${kanji}-${nonce}`}
        />
      </div>
      {onTap && (
        <p className={`pt-0.5 text-center text-[10px] font-bold text-[var(--dim)] ${compact ? "landscape:hidden" : ""}`}>
          {compact
            ? kidMode
              ? "タップで 大きく"
              : "タップで大きく"
            : kidMode
              ? "タップで もどる"
              : "タップで戻る"}
        </p>
      )}
    </>
  );
  const className = `touch-write-area block w-full rounded-2xl bg-[var(--surface)] text-left shadow-sm ${compact ? "p-1.5" : "p-2"}`;
  if (onTap) {
    return (
      <button
        type="button"
        aria-label={compact ? "書き順を大きく表示" : "書き順を小さく戻す"}
        onClick={onTap}
        onContextMenu={(e) => e.preventDefault()}
        className={className}
      >
        {inner}
      </button>
    );
  }
  return (
    <div className={className} onContextMenu={(e) => e.preventDefault()}>
      {inner}
    </div>
  );
}

/* ---------- 共通パーツ ---------- */
function GradeButtons({
  value,
  onPick,
  size = "md",
}: {
  value: Grade;
  onPick: (g: Grade) => void;
  size?: "md" | "sm";
}) {
  const grades: Grade[] = ["AA", "A", "B", "C", "none"];
  return (
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="判定（AAは期間をあけても書けた・ぬりえが塗れる）">
      {grades.map((g) => (
        <button
          key={g}
          type="button"
          aria-pressed={value === g}
          aria-label={GRADE_LABEL[g]}
          title={GRADE_LABEL[g]}
          onClick={() => onPick(g)}
          className={`rounded-xl font-bold transition ${
            size === "sm" ? "py-1.5 text-sm" : "py-2.5 text-base"
          } ${
            value === g
              ? "text-white shadow"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
          }`}
          style={value === g ? { backgroundColor: GRADE_COLOR[g] } : undefined}
        >
          {g === "none" ? "未" : g}
        </button>
      ))}
    </div>
  );
}

/* Aの復習マーク（ぬりえの塗り段階）。Aのときだけ表示 */
function ReviewedToggle({
  kanji,
  row,
  onToggleReviewed,
}: {
  kanji: string;
  row: Row | undefined;
  onToggleReviewed: (kanji: string, reviewed: boolean) => void;
}) {
  if (!row || row.grade !== "A") return null;
  const reviewed = !!row.reviewedAt;
  const piece = PIECE_BY_KANJI.get(kanji);
  return (
    <button
      type="button"
      aria-pressed={reviewed}
      aria-label={
        reviewed
          ? `${kanji}の復習済みマークを外す`
          : `${kanji}を復習済みにする`
      }
      onClick={() => onToggleReviewed(kanji, !reviewed)}
      className={`flex w-full items-center justify-center gap-2 rounded-full py-2.5 font-bold ${
        reviewed
          ? "bg-[var(--accent)] text-[var(--on-accent)]"
          : "border-2 border-dashed border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
      }`}
    >
      {piece && (
        <span
          className="inline-block h-4 w-4 shrink-0 rounded-full border border-black/25"
          style={{ backgroundColor: PIECE_COLORS[piece.color].fill }}
          aria-hidden
        />
      )}
      {reviewed ? (
        <span>🎨 AA・ぬりえが塗れる（{fmtDate(row.reviewedAt)}）</span>
      ) : (
        <span>✏️ A・まだ塗れない → 期間をあけて書けたらAA</span>
      )}
    </button>
  );
}

/* 問題文はひらがな全文で書き、書くところは○を大きく色付きの丸枠で示す
   （下線は紛らわしいので使わない。印刷シートと揃える） */
function SentenceText({
  text,
  furigana,
  big = false,
}: {
  text: string;
  furigana?: string;
  big?: boolean;
}) {
  const [before = "", after = ""] = text.split("□");
  // 文節（スペース区切り）の途中では改行しない。
  // 絵文字（サロゲートペア）で位置がずれないようコードポイント単位で数える
  const beforeArr = [...before];
  const hintArr = [...(furigana ?? "□")];
  const full = [...beforeArr, ...hintArr, ...after];
  const hintStart = beforeArr.length;
  const hintEnd = hintStart + hintArr.length;
  const phrases: { ch: string; target: boolean }[][] = [];
  let current: { ch: string; target: boolean }[] = [];
  full.forEach((ch, i) => {
    if (ch === " ") {
      if (current.length > 0) phrases.push(current);
      current = [];
      return;
    }
    current.push({ ch, target: !!furigana && i >= hintStart && i < hintEnd });
  });
  if (current.length > 0) phrases.push(current);
  return (
    <span
      className={`font-round ${big ? "text-[24px] leading-[1.55]" : "text-xl leading-[1.9]"}`}
    >
      {phrases.map((phrase, pi) => (
        <span key={pi}>
          {pi > 0 ? " " : ""}
          <span className="inline-block whitespace-nowrap">
            {phrase.map((c, ci) =>
              c.target ? (
                c.ch === "○" ? (
                  <span
                    key={ci}
                    role="img"
                    aria-label="まるの ところに 書く字"
                    className="mx-[0.08em] inline-block rounded-full align-[-0.16em]"
                    style={{
                      width: "1.12em",
                      height: "1.12em",
                      border: "0.14em solid var(--bandana)",
                      backgroundColor:
                        "color-mix(in srgb, var(--bandana) 14%, var(--surface))",
                    }}
                  />
                ) : (
                  <span
                    key={ci}
                    aria-label={`ひらがなにする部分（${furigana}）`}
                    className="rounded-full px-[0.12em] font-bold"
                    style={{
                      color: "var(--bandana)",
                      backgroundColor:
                        "color-mix(in srgb, var(--bandana) 14%, var(--surface))",
                    }}
                  >
                    {c.ch}
                  </span>
                )
              ) : (
                <span key={ci}>{c.ch}</span>
              ),
            )}
          </span>
        </span>
      ))}
    </span>
  );
}

/* ---------- ひらがな詳細（書き順・メモ） ----------
   全画面シート。書き順／なぞりはスクロールなしで1画面に収め、
   メモ・記録だけタブの中でスクロールする。 */
function DetailSheet({
  kanji,
  row,
  attempts,
  onClose,
  onGrade,
  onToggleReviewed,
  onSaveMemo,
  saving,
  onOpenLearn,
}: {
  kanji: string;
  row: Row | undefined;
  attempts: Attempt[];
  onClose: () => void;
  onGrade: (kanji: string, grade: Grade) => void;
  onToggleReviewed: (kanji: string, reviewed: boolean) => void;
  onSaveMemo: (kanji: string, memo: string, nextDue: string | null) => void;
  saving: boolean;
  onOpenLearn: (kanji: string) => void;
}) {
  const info = kanjiInfo(kanji);
  const [memo, setMemo] = useState(row?.memo ?? "");
  const [nextDue, setNextDue] = useState(row?.nextDue ?? "");
  const [section, setSection] = useState<StrokeMode | "memo">("anim");
  const history = attempts.filter((a) => a.kanji === kanji).slice(0, 6);
  const resultText = (a: Attempt) =>
    a.reviewedOnly ? "復習ずみにした" : a.result === "manual" ? `手動チェック ${a.gradeAfter ?? ""}` : RESULT_LABEL[a.result];

  if (section === "trace") return <TraceScreen kanji={kanji} onBack={() => setSection("steps")} />;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-[var(--bg)] pt-9 pb-safe"
      style={{ height: "100svh" }}
      role="dialog"
      aria-modal="true"
      aria-label={`${kanji}の詳細`}
    >
      <div className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-2 px-3 pt-3">
        <span className="font-round text-4xl leading-none font-bold">{kanji}</span>
        <div className="shrink-0 text-xs leading-tight">
          <p>
            音：<b>{info.on}</b>
          </p>
          <p>
            訓：<b>{info.kun}</b>
          </p>
          <p className="text-[var(--dim)]">{STROKES[kanji]?.strokes.length ?? 0}画</p>
        </div>
        <div className="min-w-0 flex-1">
          <GradeButtons size="sm" value={displayGrade(row)} onPick={(g) => onGrade(kanji, g)} />
        </div>
        <button
          type="button"
          aria-label="閉じる"
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] text-lg font-bold"
        >
          ✕
        </button>
      </div>
      <p className="mx-auto flex w-full max-w-lg shrink-0 flex-wrap justify-between gap-x-3 px-3 pt-1 text-xs text-[var(--dim)] landscape:hidden">
        <span>
          AA=期間をあけても書けた（塗れる）/ A=すぐ書ける / B=あやしい / C=思い出せない / 未=未診断
          <span className="block">
            最終確認 {fmtDate(row?.lastChecked ?? null)} ・ 次回 {fmtDate(row?.nextDue ?? null)}
            {row && row.streak > 0 ? ` ・ 連続正解 ${row.streak}回` : ""}
          </span>
        </span>
        <button
          type="button"
          onClick={() => onOpenLearn(kanji)}
          className="shrink-0 rounded-full border border-[var(--accent)] px-3 py-1 font-bold text-[var(--accent)]"
        >
          📖 基礎学習で見る
        </button>
      </p>

      {row?.grade === "A" && (
        <div className="mx-auto w-full max-w-lg shrink-0 px-3 pt-2">
          <ReviewedToggle kanji={kanji} row={row} onToggleReviewed={onToggleReviewed} />
        </div>
      )}
      <div
        className="mx-auto mt-2 grid w-full max-w-lg shrink-0 grid-cols-4 gap-1 px-3"
        role="tablist"
        aria-label="詳細の表示切替"
      >
        {(
          [
            ["anim", "アニメ"],
            ["steps", "ステップ"],
            ["trace", "指でなぞる"],
            ["memo", "メモ・記録"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={section === m}
            onClick={() => setSection(m)}
            className={`rounded-full py-2 text-sm font-bold ${
              section === m
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-alt)] text-[var(--dim)]"
            }`}
          >
            <FuriganaText text={label} />
          </button>
        ))}
      </div>

      {section !== "memo" ? (
        <div className="mx-auto min-h-0 w-full max-w-lg flex-1 px-3 pt-2 pb-3">
          <StrokePlayer kanji={kanji} mode={section} onModeChange={setSection} />
        </div>
      ) : (
        <div className="mx-auto min-h-0 w-full max-w-lg flex-1 overflow-y-auto px-3 pt-3 pb-6">
          <p className="mb-3 text-sm text-[var(--dim)]">
            最終確認 {fmtDate(row?.lastChecked ?? null)} ・ 次回再会 {fmtDate(row?.nextDue ?? null)}
            {row && row.streak > 0 ? ` ・ 連続正解 ${row.streak}回` : ""}
          </p>
          <label className="mb-1 block text-sm text-[var(--dim)]" htmlFor="memo-input">
            苦手ポイントなど
          </label>
          <textarea
            id="memo-input"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="例：右と左をまちがえる、はねを忘れる"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
          />
          <label className="mt-3 mb-1 block text-sm text-[var(--dim)]" htmlFor="due-input">
            次回再会日（空欄なら今のまま）
          </label>
          <input
            id="due-input"
            type="date"
            value={nextDue}
            onChange={(e) => setNextDue(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveMemo(kanji, memo, nextDue || null)}
            className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            メモを保存
          </button>

          {history.length > 0 && (
            <>
              <h3 className="font-round mt-5 mb-2 text-lg font-bold">これまでの記録</h3>
              <ul className="space-y-1 text-sm">
                {history.map((a) => (
                  <li key={a.id} className="flex justify-between rounded-lg bg-[var(--surface)] px-3 py-2">
                    <span>{fmtDate(a.date)}</span>
                    <span>{resultText(a)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-4 text-[11px] text-[var(--dim)]">
            書き順データ：KanjiVG（CC BY-SA 3.0）{" "}
            <a className="underline" href="http://kanjivg.tagaini.net" target="_blank" rel="noreferrer">
              kanjivg.tagaini.net
            </a>
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------- 今日タブ ---------- */
/* ---------- 子どもモード：ホーム（今日の練習＋ぬりえ進捗だけ） ---------- */

/** 今日やる分: 期限が来たB/Cを優先し、A・復習まだで補って合計12字まで（対象が少なければ全件） */
function buildTodayPractice(
  rowsByKanji: Map<string, Row>,
  today: string,
  gradeFilter: GradeFilter,
): string[] {
  const rows = [...rowsByKanji.values()].filter((r) =>
    inGradeFilter(r.kanji, gradeFilter),
  );
  const dueBC = rows
    .filter((r) => (r.grade === "B" || r.grade === "C") && r.nextDue && r.nextDue <= today)
    .sort((a, b) =>
      a.grade === b.grade
        ? (a.nextDue ?? "").localeCompare(b.nextDue ?? "")
        : a.grade === "C"
          ? -1
          : 1,
    )
    .map((r) => r.kanji);
  const aTodo = rows
    // AA（ぬりえが塗れる）になるのは期間をあけて書けたときだけなので、
    // Aになった当日は出さず、翌日以降の練習で出す
    .filter((r) => r.grade === "A" && !r.reviewedAt && (!r.lastChecked || r.lastChecked < today))
    .sort((a, b) => (a.nextDue ?? "9999").localeCompare(b.nextDue ?? "9999"))
    .map((r) => r.kanji);
  // 期限B/Cを最大9字＋A・復習まだを最大3字を基本に、余りは期限B/C→Aの順で合計12字まで補う
  const picked: string[] = [...dueBC.slice(0, 9), ...aTodo.slice(0, 3)];
  for (const k of [...dueBC.slice(9), ...aTodo.slice(3)]) {
    if (picked.length >= 12) break;
    picked.push(k);
  }
  return shuffle(picked);
}

function MiniColoring({
  name,
  pieces,
  viewBox,
  rowsByKanji,
  onTap,
}: {
  name: string;
  pieces: ColoringPiece[];
  viewBox: string;
  rowsByKanji: Map<string, Row>;
  onTap: () => void;
}) {
  const stage = (kanji: string) => {
    const row = rowsByKanji.get(kanji);
    if (!row || row.grade !== "A") return 0;
    return row.reviewedAt ? 2 : 1;
  };
  const traced = pieces.filter((pc) => stage(pc.kanji) >= 1).length;
  const colored = pieces.filter((pc) => stage(pc.kanji) >= 2).length;
  const total = pieces.length;
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${name}のぬりえを見る。なぞれた${traced}字、ぬれた${colored}字、全${total}字`}
      className="mini-coloring rounded-3xl bg-[var(--surface)] p-3 text-left shadow-sm"
    >
      <svg viewBox={viewBox} className="mini-coloring-svg w-full" aria-hidden preserveAspectRatio="xMidYMid meet">
        {pieces.map((pc) => {
          const st = stage(pc.kanji);
          return (
            <path
              key={pc.kanji}
              d={pc.d}
              fill={st >= 2 ? PIECE_COLORS[pc.color].fill : st >= 1 ? "#efe6cf" : "#ffffff"}
              stroke="#33302e"
              strokeWidth={total > 100 ? 3.5 : 2.2}
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
      <span className="font-round mt-1 block text-center text-base font-bold">
        {name}の ぬりえ
      </span>
      <span className="mt-0.5 block text-center text-[13px] text-[var(--dim)]">
        なぞれた {traced}/{total}字 ・ ぬれた {colored}/{total}字
      </span>
      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]" aria-hidden>
        <span
          className="block h-full rounded-full bg-[var(--accent)]"
          style={{ width: `${total ? (colored / total) * 100 : 0}%` }}
        />
      </span>
    </button>
  );
}

function KidHome({
  rowsByKanji,
  today,
  gradeFilter,
  onGradeFilter,
  onStartPractice,
  onPrintPractice,
  onGoColoring,
  onStartRandom,
}: {
  rowsByKanji: Map<string, Row>;
  today: string;
  gradeFilter: GradeFilter;
  onGradeFilter: (v: GradeFilter) => void;
  onStartPractice: (kanjis: string[]) => void;
  onPrintPractice: (kanjis: string[]) => void;
  onGoColoring: (grade: 1 | 2) => void;
  onStartRandom: (start: RandomDiagnosisStart) => void;
}) {
  const practice = useMemo(
    () => buildTodayPractice(rowsByKanji, today, gradeFilter),
    [rowsByKanji, today, gradeFilter],
  );
  const undiagnosed = kanjiListFor(gradeFilter).filter(
    (k) => !rowsByKanji.has(k.kanji),
  ).length;
  const needsDiagnosis = undiagnosed > 0;
  const randomPool = randomDiagnosisPool(rowsByKanji);
  const randomLabel =
    randomPool.source === "undiagnosed"
      ? `まだの字 あと${randomPool.pool.length}字・10問`
      : `B/Cの字から・あと${randomPool.pool.length}字`;
  const startRandom = () => onStartRandom(makeRandomDiagnosis(rowsByKanji));

  return (
    <div className="kid-home flex flex-col gap-3">
      <div className="overflow-hidden rounded-3xl border border-[var(--border)]">
        <img
          src={campImage}
          alt="黒柴しちみと仲間たちがキャンプ場でくつろぐイラスト"
          className="kid-home-hero w-full object-cover object-[50%_38%]"
        />
      </div>

      <GradeSwitcher value={gradeFilter} onChange={onGradeFilter} />

      {practice.length > 0 ? (
        <button
          type="button"
          onClick={() => onStartPractice(practice)}
          className="kid-home-main font-round w-full rounded-full bg-[var(--accent)] px-6 py-5 text-2xl font-bold text-[var(--on-accent)] shadow-md"
        >
          ✏️ きょうの れんしゅう
          <span className="mt-0.5 block text-base font-bold opacity-90">
            シート{gradeFilter !== "both" ? sheetDefOf(gradeFilter).mark : ""}・{practice.length}字 あるよ
          </span>
        </button>
      ) : needsDiagnosis ? (
        <button
          type="button"
          onClick={startRandom}
          className="kid-home-main font-round w-full rounded-full bg-[var(--accent)] px-6 py-5 text-2xl font-bold text-[var(--on-accent)] shadow-md"
        >
          🎲 ランダムしんだん
          <span className="mt-0.5 block text-base font-bold opacity-90">
            {randomLabel}
          </span>
        </button>
      ) : (
        <div className="rounded-3xl bg-[var(--surface)] px-6 py-5 text-center shadow-sm">
          <p className="font-round text-2xl font-bold">🎉 きょうは おわり！</p>
          <button
            type="button"
            onClick={() => onGoColoring(1)}
            className="font-round mt-3 w-full rounded-full bg-[var(--accent)] py-3.5 text-lg font-bold text-[var(--on-accent)]"
          >
            🎨 ぬりえを みる
          </button>
        </div>
      )}

      {practice.length > 0 && (
        <button
          type="button"
          onClick={() => onPrintPractice(practice)}
          className="kid-home-sub w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3 font-bold text-[var(--accent)]"
        >
          🖨️ きょうの れんしゅうを いんさつ
        </button>
      )}

      {randomPool.pool.length > 0 && !(practice.length === 0 && needsDiagnosis) && (
        <button
          type="button"
          onClick={startRandom}
          className="kid-home-sub font-round w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3 text-lg font-bold text-[var(--accent)]"
        >
          🎲 ランダムしんだん
          <span className="ml-2 text-sm font-bold opacity-80">{randomLabel}</span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-3">
        <MiniColoring
          name="うさぎの みみ"
          pieces={COLORING_PIECES}
          viewBox={COLORING_VIEWBOX}
          rowsByKanji={rowsByKanji}
          onTap={() => onGoColoring(1)}
        />
        <MiniColoring
          name="ねこの まる"
          pieces={COLORING2_PIECES}
          viewBox={COLORING2_VIEWBOX}
          rowsByKanji={rowsByKanji}
          onTap={() => onGoColoring(2)}
        />
      </div>
    </div>
  );
}

/* ---------- 保護者：印刷タブ（印刷入口＋再テスト設定） ---------- */
function PrintTab({
  rowsByKanji,
  today,
  gradeFilter,
  onPrintColoring,
  onPrintToday,
  onGoCheckSelect,
  onGoLearnSelect,
}: {
  rowsByKanji: Map<string, Row>;
  today: string;
  gradeFilter: GradeFilter;
  onPrintColoring: (grade: 1 | 2) => void;
  onPrintToday: (kanjis: string[]) => void;
  onGoCheckSelect: () => void;
  onGoLearnSelect: () => void;
}) {
  const practice = buildTodayPractice(rowsByKanji, today, gradeFilter);
  const btn =
    "rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface)] py-3 font-bold text-[var(--accent)] disabled:opacity-40";
  return (
    <div className="space-y-5">
      <section aria-label="印刷">
        <h2 className="font-round text-lg font-bold">🖨️ 印刷</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={practice.length === 0}
            onClick={() => onPrintToday(practice)}
            className={btn}
          >
            今日の練習シート
            <span className="block text-xs font-normal opacity-80">
              {practice.length > 0 ? `${practice.length}字` : "今日の分はありません"}
            </span>
          </button>
          <button type="button" onClick={onGoCheckSelect} className={btn}>
            追加テスト
            <span className="block text-xs font-normal opacity-80">チェックで字を選ぶ</span>
          </button>
          <button type="button" onClick={onGoLearnSelect} className={btn}>
            ひらがな練習シート
            <span className="block text-xs font-normal opacity-80">まなぶで字を選ぶ</span>
          </button>
          <button type="button" onClick={() => onPrintColoring(1)} className={btn}>
            ぬりえ原画（①〜③うさぎの みみ）
          </button>
          <button type="button" onClick={() => onPrintColoring(2)} className={`${btn} col-span-2`}>
            ぬりえ原画（④ねこの まる）
          </button>
        </div>
      </section>
    </div>
  );
}

/* ---------- 保護者：設定タブの進み具合 ---------- */
function ProgressSummary({ rowsByKanji }: { rowsByKanji: Map<string, Row> }) {
  const gradeRows: { label: string; filter: GradeFilter; total: number }[] = [
    ...SHEETS.map((def) => ({
      label: `シート${def.mark} ${def.label}`,
      filter: def.sheet as GradeFilter,
      total: def.kanjis.length,
    })),
    { label: "合計", filter: "both" as GradeFilter, total: 71 },
  ];
  const countsFor = (filter: GradeFilter) => {
    const c: Record<Grade, number> = { AA: 0, A: 0, B: 0, C: 0, none: 0 };
    for (const k of kanjiListFor(filter))
      c[displayGrade(rowsByKanji.get(k.kanji))] += 1;
    return c;
  };
  const reviewed = [...rowsByKanji.values()].filter(
    (r) => r.grade === "A" && r.reviewedAt,
  ).length;
  const aTodo = [...rowsByKanji.values()].filter(
    (r) => r.grade === "A" && !r.reviewedAt,
  ).length;
  return (
    <section aria-label="進み具合" className="rounded-3xl bg-[var(--surface)] p-4">
      <h2 className="font-round text-lg font-bold">進み具合</h2>
      <div className="mt-2 space-y-2">
        {gradeRows.map((gr) => {
          const c = countsFor(gr.filter);
          return (
            <div key={gr.label}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-bold">{gr.label}</span>
                <span className="text-[var(--dim)]">
                  AA {c.AA}・A {c.A}・B {c.B}・C {c.C}・未診断 {c.none} / {gr.total}字
                </span>
              </div>
              <div
                className="mt-1 flex h-3 overflow-hidden rounded-full bg-[var(--surface-alt)]"
                role="img"
                aria-label={`${gr.label} AA ${c.AA}字、A ${c.A}字、B ${c.B}字、C ${c.C}字、未診断 ${c.none}字`}
              >
                {(["AA", "A", "B", "C", "none"] as Grade[]).map((g) => (
                  <div
                    key={g}
                    style={{
                      width: `${(c[g] / gr.total) * 100}%`,
                      backgroundColor: GRADE_COLOR[g],
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-sm">
        🎨 AA（ぬれる） <b>{reviewed}</b>　✏️ A（まだ塗れない） <b>{aTodo}</b>
      </p>
    </section>
  );
}

/* ---------- チェックタブ（80字一覧・診断シート） ---------- */
function CheckTab({
  rowsByKanji,
  today,
  gradeFilter,
  onGradeFilter,
  initialMode,
  modeNonce,
  onGrade,
  onToggleReviewed,
  onSaveSheet,
  onOpenDetail,
  saving,
  selectMode,
  onSelectModeChange,
  selectedKanji,
  onSelectedKanjiChange,
  onPrintCustom,
  onStartCustom,
  onStartRandom,
}: {
  rowsByKanji: Map<string, Row>;
  today: string;
  gradeFilter: GradeFilter;
  onGradeFilter: (v: GradeFilter) => void;
  initialMode: "grid" | "sheet";
  modeNonce: number;
  onGrade: (kanji: string, grade: Grade) => void;
  onToggleReviewed: (kanji: string, reviewed: boolean) => void;
  onSaveSheet: (items: { kanji: string; grade: Grade }[]) => void;
  onOpenDetail: (kanji: string) => void;
  saving: boolean;
  selectMode: boolean;
  onSelectModeChange: (v: boolean) => void;
  selectedKanji: Set<string>;
  onSelectedKanjiChange: (next: Set<string>) => void;
  onPrintCustom: (job: PrintJob) => void;
  onStartCustom: (questions: Question[]) => void;
  onStartRandom: (start: RandomDiagnosisStart) => void;
}) {
  const [mode, setMode] = useState<"grid" | "sheet">(initialMode);
  const [filter, setFilter] = useState<Grade | "all" | "a-todo" | "a-done">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [sheet, setSheet] = useState(0);
  const [draft, setDraft] = useState<Record<string, Grade>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [customShuffle, setCustomShuffle] = useState(true);
  const [customPerPage, setCustomPerPage] = useState<PerPage>(12);
  const [customRepeats, setCustomRepeats] = useState<1 | 2>(1);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, modeNonce]);

  const list = kanjiListFor(gradeFilter);
  // 診断シートは4シート構成（①あ・か・さ行15字／②た・な・は行15字／
  // ③ま・や・ら・わ行16字／④濁音・半濁音25字）
  const sheetDefs = SHEETS;
  const sheetDef = sheetDefs[Math.min(sheet, sheetDefs.length - 1)] ?? sheetDefs[0]!;
  const sheetKanjis = sheetDef.kanjis;
  useEffect(() => {
    if (gradeFilter !== "both") setSheet(gradeFilter - 1);
  }, [gradeFilter]);
  // シート切替時に保存済み判定を下書きへ読み込む
  useEffect(() => {
    const d: Record<string, Grade> = {};
    for (const k of sheetKanjis) {
      d[k.kanji] = displayGrade(rowsByKanji.get(k.kanji));
    }
    setDraft(d);
    // rowsByKanji の変化では下書きを上書きしない（入力中の保護）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, mode, gradeFilter]);

  const aTodoCount = [...rowsByKanji.values()].filter(
    (r) => inGradeFilter(r.kanji, gradeFilter) && r.grade === "A" && !r.reviewedAt,
  ).length;
  const aDoneCount = [...rowsByKanji.values()].filter(
    (r) => inGradeFilter(r.kanji, gradeFilter) && r.grade === "A" && r.reviewedAt,
  ).length;
  const filtered = list.filter((k) => {
    const row = rowsByKanji.get(k.kanji);
    const g = row?.grade ?? "none";
    if (filter === "a-todo" && !(g === "A" && !row?.reviewedAt)) return false;
    if (filter === "a-done" && !(g === "A" && row?.reviewedAt)) return false;
    if (filter !== "all" && filter !== "a-todo" && filter !== "a-done" && displayGrade(row) !== filter)
      return false;
    if (search.trim()) {
      const q = search.trim();
      const hay = `${k.kanji} ${k.on} ${k.kun}`;
      if (!hay.includes(q) && !hay.toLowerCase().includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const pickGrade = (g: Grade) => {
    if (!selected) return;
    onGrade(selected, g);
    if (autoAdvance) {
      const idx = list.findIndex((k) => k.kanji === selected);
      const next = list[idx + 1];
      setSelected(next ? next.kanji : null);
    }
  };

  const draftChanged = sheetKanjis.filter(
    (k) => (draft[k.kanji] ?? "none") !== displayGrade(rowsByKanji.get(k.kanji)),
  );
  const draftCounts = useMemo(() => {
    const c: Record<Grade, number> = { AA: 0, A: 0, B: 0, C: 0, none: 0 };
    for (const k of sheetKanjis) c[draft[k.kanji] ?? "none"] += 1;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, sheet]);

  /* 追加テスト用のひらがな選択（選択状態はApp側で保持され、画面を離れても残る） */
  const gradeOf = (kanji: string): Grade => rowsByKanji.get(kanji)?.grade ?? "none";
  const toggleKanji = (kanji: string) => {
    const next = new Set(selectedKanji);
    if (next.has(kanji)) next.delete(kanji);
    else next.add(kanji);
    onSelectedKanjiChange(next);
  };
  const addToSelection = (kanjis: string[]) =>
    onSelectedKanjiChange(new Set([...selectedKanji, ...kanjis]));
  const bulkGroups: { label: string; kanjis: string[] }[] = [
    {
      label: "B/Cだけ",
      kanjis: list.filter((k) => gradeOf(k.kanji) === "B" || gradeOf(k.kanji) === "C").map(
        (k) => k.kanji,
      ),
    },
    {
      label: "今日やる字",
      kanjis: list.filter((k) => {
        const r = rowsByKanji.get(k.kanji);
        return (
          (r?.grade === "B" || r?.grade === "C") && r.nextDue && r.nextDue <= today
        );
      }).map((k) => k.kanji),
    },
    { label: "A", kanjis: list.filter((k) => gradeOf(k.kanji) === "A").map((k) => k.kanji) },
    {
      label: "A（AAチャンス）",
      kanjis: list.filter((k) => {
        const r = rowsByKanji.get(k.kanji);
        return r?.grade === "A" && !r.reviewedAt;
      }).map((k) => k.kanji),
    },
    { label: "B", kanjis: list.filter((k) => gradeOf(k.kanji) === "B").map((k) => k.kanji) },
    { label: "C", kanjis: list.filter((k) => gradeOf(k.kanji) === "C").map((k) => k.kanji) },
    {
      label: "未診断",
      kanjis: list.filter((k) => gradeOf(k.kanji) === "none").map((k) => k.kanji),
    },
  ];
  const selectedList = KANJI_ALL.filter((k) => selectedKanji.has(k.kanji)).map((k) => k.kanji);
  const customQuestionCount = selectedList.length * customRepeats;
  const buildCustomQuestions = () =>
    makeRepeatedQuestions(selectedList, customRepeats, customShuffle);

  const randomPool = randomDiagnosisPool(rowsByKanji);
  return (
    <div className="space-y-2.5">
      <button
        type="button"
        disabled={randomPool.pool.length === 0}
        onClick={() => onStartRandom(makeRandomDiagnosis(rowsByKanji))}
        className="font-round w-full rounded-full bg-[var(--accent)] py-3.5 text-lg font-bold text-[var(--on-accent)] shadow-sm disabled:opacity-40"
      >
        🎲 ランダム診断（10問）
        <span className="ml-2 text-sm font-bold opacity-90">
          {randomPool.pool.length === 0
            ? "対象の字がありません"
            : randomPool.source === "undiagnosed"
              ? `未診断 あと${randomPool.pool.length}字から`
              : `未診断なし・B/C ${randomPool.pool.length}字から`}
        </span>
      </button>
      <GradeSwitcher value={gradeFilter} onChange={onGradeFilter} />
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-2 gap-1 rounded-full bg-[var(--surface-alt)] p-1" role="tablist" aria-label="チェックの表示方法">
          {(
            [
              ["grid", `${list.length}字一覧`],
              ["sheet", "診断シート"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full py-1.5 text-sm font-bold ${
                mode === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === "grid" && (
          <>
            <button
              type="button"
              aria-label="検索を開く"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((v) => !v)}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-lg ${
                searchOpen || search
                  ? "border-[var(--accent)] bg-[var(--surface-alt)]"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              🔍
            </button>
            <button
              type="button"
              aria-pressed={selectMode}
              aria-label="追加テスト用にひらがなを選ぶ"
              onClick={() => onSelectModeChange(!selectMode)}
              className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold ${
                selectMode
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-2 border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
              }`}
            >
              📄 選ぶ{selectMode ? `（${selectedKanji.size}）` : ""}
            </button>
          </>
        )}
      </div>

      {mode === "grid" ? (
        <>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5" role="group" aria-label="判定で絞り込み">
            {(["all", "A", "a-todo", "a-done", "B", "C", "none"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold whitespace-nowrap ${
                  filter === f
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
                }`}
              >
                {f === "all"
                  ? "全部"
                  : f === "none"
                    ? "未診断"
                    : f === "a-todo"
                      ? `✏️ A（${aTodoCount}）`
                      : f === "a-done"
                        ? `🎨 AA（${aDoneCount}）`
                        : f}
              </button>
            ))}
          </div>
          {(searchOpen || search) && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="読み・ひらがなで検索"
              aria-label="読み・ひらがなで検索"
              autoFocus={searchOpen}
              className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2"
            />
          )}
          {selectMode && (
            <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5" role="group" aria-label="まとめて選ぶ">
              <span className="shrink-0 text-xs font-bold text-[var(--dim)]">まとめて追加</span>
              {bulkGroups.map((g) => (
                <button
                  key={g.label}
                  type="button"
                  disabled={g.kanjis.length === 0}
                  onClick={() => addToSelection(g.kanjis)}
                  className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold whitespace-nowrap disabled:opacity-40"
                >
                  {g.label}（{g.kanjis.length}）
                </button>
              ))}
              <button
                type="button"
                disabled={selectedKanji.size === 0}
                onClick={() => onSelectedKanjiChange(new Set())}
                className="shrink-0 rounded-full border border-[var(--grade-c)] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[var(--grade-c)] disabled:opacity-40"
              >
                全解除
              </button>
            </div>
          )}
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {filtered.map((k) => {
              const row = rowsByKanji.get(k.kanji);
              const g: Grade = row?.grade ?? "none";
              const isDue =
                g !== "none" && row?.nextDue && row.nextDue <= today;
              const reviewed = g === "A" && !!row?.reviewedAt;
              const piece = PIECE_BY_KANJI.get(k.kanji);
              const picked = selectedKanji.has(k.kanji);
              return (
                <button
                  key={k.kanji}
                  type="button"
                  onClick={() =>
                    selectMode ? toggleKanji(k.kanji) : setSelected(k.kanji)
                  }
                  aria-label={
                    selectMode
                      ? `${k.kanji}を${picked ? "選択解除" : "追加テストに選択"}（${GRADE_LABEL[g]}）`
                      : `${k.kanji}（${GRADE_LABEL[g]}${g === "A" ? (reviewed ? "・復習ずみ" : "・復習まだ") : ""}${isDue ? "・復習の期限" : ""}）を選択`
                  }
                  aria-pressed={selectMode ? picked : selected === k.kanji}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 ${
                    selectMode && picked
                      ? "border-[var(--accent)] bg-[var(--surface-alt)] shadow-md"
                      : !selectMode && selected === k.kanji
                        ? "border-[var(--accent)] bg-[var(--surface)] shadow-md"
                        : "border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <span className="font-round text-2xl leading-none font-bold">{k.kanji}</span>
                  <span
                    className="mt-0.5 rounded-full px-1.5 text-[10px] leading-4 font-bold text-white"
                    style={{ backgroundColor: GRADE_COLOR[displayGrade(row)] }}
                  >
                    {g === "none" ? "未" : displayGrade(row)}
                  </span>
                  {selectMode && picked && (
                    <span
                      className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--on-accent)]"
                      aria-hidden
                    >
                      ✓
                    </span>
                  )}
                  {reviewed && (
                    <span className="absolute top-0.5 left-0.5 flex items-center gap-0.5" aria-hidden>
                      <span className="text-[11px] leading-none">🎨</span>
                      {piece && (
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-black/25"
                          style={{ backgroundColor: PIECE_COLORS[piece.color].fill }}
                        />
                      )}
                    </span>
                  )}
                  {!selectMode && isDue && (
                    <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[var(--bandana)]" aria-hidden />
                  )}
                </button>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <p className="rounded-2xl bg-[var(--surface)] p-4 text-center text-[var(--dim)]">
              条件に合うひらがながありません。
            </p>
          )}

          {selectMode ? (
            <div className="sticky bottom-above-tabbar z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="font-round shrink-0 font-bold">
                  選択中 {selectedList.length}字
                  {selectedList.length > 0 && (
                    <span className="text-sm font-normal text-[var(--dim)]">
                      {" "}→ 全{customQuestionCount}問
                    </span>
                  )}
                </span>
                <span className="flex-1" />
                <div className="flex shrink-0 gap-1" role="group" aria-label="1ページの問題数">
                  {([8, 12, 16] as PerPage[]).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={customPerPage === n}
                      aria-label={`1ページ${n}問`}
                      onClick={() => setCustomPerPage(n)}
                      className={`rounded-lg px-2 py-1 text-xs font-bold ${
                        customPerPage === n
                          ? "bg-[var(--accent)] text-[var(--on-accent)]"
                          : "border border-[var(--border)] text-[var(--dim)]"
                      }`}
                    >
                      {n}問
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-pressed={customRepeats === 2}
                  aria-label="同じ字を文章を変えて2回出す"
                  onClick={() => setCustomRepeats(customRepeats === 2 ? 1 : 2)}
                  className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${
                    customRepeats === 2
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] text-[var(--dim)]"
                  }`}
                >
                  2回
                </button>
                <button
                  type="button"
                  aria-pressed={customShuffle}
                  aria-label="順番をシャッフルする"
                  onClick={() => setCustomShuffle(!customShuffle)}
                  className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${
                    customShuffle
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] text-[var(--dim)]"
                  }`}
                >
                  🔀
                </button>
              </div>
              {selectedList.length > 0 && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onPrintCustom({
                        title: "えらんだ ひらがなテスト",
                        subtitle: `○の ところの ひらがなを 書こう。全${customQuestionCount}問。`,
                        questions: buildCustomQuestions(),
                        perPage: customPerPage,
                      })
                    }
                    className="flex-1 rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]"
                  >
                    📄 印刷用テストを作る（A4）
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCustom(buildCustomQuestions())}
                    className="shrink-0 rounded-full border-2 border-[var(--accent)] px-4 py-2.5 font-bold text-[var(--accent)]"
                  >
                    画面で解く
                  </button>
                </div>
              )}
            </div>
          ) : selected ? (
            <div className="sticky bottom-above-tabbar z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-center">
                  <span className="font-round block text-[26px] leading-none font-bold">{selected}</span>
                  <span className="block truncate text-[10px] text-[var(--dim)]">
                    {kanjiInfo(selected).on} / {kanjiInfo(selected).kun}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <GradeButtons
                    value={displayGrade(rowsByKanji.get(selected))}
                    onPick={pickGrade}
                  />
                </div>
                {rowsByKanji.get(selected)?.grade === "A" && (
                  <button
                    type="button"
                    aria-pressed={!!rowsByKanji.get(selected)?.reviewedAt}
                    aria-label={
                      rowsByKanji.get(selected)?.reviewedAt
                        ? `${selected}の復習済みマークを外す`
                        : `${selected}を復習済みにする`
                    }
                    onClick={() =>
                      onToggleReviewed(selected, !rowsByKanji.get(selected)?.reviewedAt)
                    }
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                      rowsByKanji.get(selected)?.reviewedAt
                        ? "bg-[var(--accent)]"
                        : "border-2 border-dashed border-[var(--accent)] bg-[var(--surface)]"
                    }`}
                  >
                    🎨
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={autoAdvance}
                  aria-label="判定したら次の字へ進む"
                  title="判定したら次の字へ進む"
                  onClick={() => setAutoAdvance(!autoAdvance)}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold ${
                    autoAdvance
                      ? "bg-[var(--surface-alt)] text-[var(--accent)]"
                      : "border border-[var(--border)] text-[var(--dim)]"
                  }`}
                >
                  ⏭
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(selected)}
                  aria-label={`${selected}の書き順・詳細`}
                  className="shrink-0 rounded-full border border-[var(--accent)] px-2.5 py-2 text-xs font-bold text-[var(--accent)]"
                >
                  詳細
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="診断シートの選択">
            {sheetDefs.map((def, n) => {
              const done = def.kanjis.filter((k) => rowsByKanji.has(k.kanji)).length;
              return (
                <button
                  key={def.sheet}
                  type="button"
                  aria-pressed={sheet === n}
                  aria-label={`診断シート${def.mark} ${def.label}（${def.kanjis.length}字）`}
                  onClick={() => {
                    setSheet(n);
                    onGradeFilter(def.sheet);
                  }}
                  className={`rounded-2xl py-2 font-bold ${
                    sheet === n
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <span className="block text-[12px] leading-tight whitespace-nowrap">
                    {def.mark}
                    {def.short}
                  </span>
                  <span className="block text-xs font-normal opacity-80">
                    {done}/{def.kanjis.length} 入力済み
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-sm text-[var(--dim)]">
            シート{sheetDef.mark} {sheetDef.label}（{sheetKanjis[0]?.kanji}〜{sheetKanjis[sheetKanjis.length - 1]?.kanji}・{sheetKanjis.length}字）・
            AA{draftCounts.AA} / A{draftCounts.A} / B{draftCounts.B} / C{draftCounts.C} / 未{draftCounts.none}
          </p>
          <ul className="space-y-1.5">
            {sheetKanjis.map((k, i) => (
              <li
                key={k.kanji}
                className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-3 py-1.5"
              >
                <span className="w-6 text-center text-sm text-[var(--dim)]">{i + 1}</span>
                <button
                  type="button"
                  onClick={() => onOpenDetail(k.kanji)}
                  aria-label={`${k.kanji}の書き順・詳細`}
                  className="font-round w-12 text-3xl font-bold"
                >
                  {k.kanji}
                </button>
                <div className="flex-1">
                  <GradeButtons
                    size="sm"
                    value={draft[k.kanji] ?? "none"}
                    onPick={(g) => setDraft((d) => ({ ...d, [k.kanji]: g }))}
                  />
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={saving || draftChanged.length === 0}
            onClick={() =>
              onSaveSheet(
                draftChanged.map((k) => ({
                  kanji: k.kanji,
                  grade: draft[k.kanji] ?? "none",
                })),
              )
            }
            className="sticky bottom-above-tabbar w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] shadow-lg disabled:opacity-40"
          >
            {draftChanged.length > 0
              ? `シート${sheetDef.mark}（${sheetDef.label}）の${draftChanged.length}字分を保存する`
              : "変更はありません"}
          </button>
        </>
      )}
    </div>
  );
}

/* ---------- 再テストタブ ---------- */
interface SessionResult {
  kanji: string;
  result: Result;
  gradeAfter: string;
  nextDue: string | null;
  reviewedAt: string | null;
  wasA: boolean;
}

function RetestTab({
  rowsByKanji,
  today,
  gradeFilter,
  onGradeFilter,
  autoStart,
  customStart,
  onRecord,
  onDiagnose,
  recording,
  onPrint,
  onOpenDetail,
  onSessionChange,
  kidMode = false,
  onExitHome,
  onGoColoring,
  onAutoStartConsumed,
  onCustomStartConsumed,
}: {
  rowsByKanji: Map<string, Row>;
  today: string;
  gradeFilter: GradeFilter;
  onGradeFilter: (v: GradeFilter) => void;
  autoStart: { source: "due" | "bc"; nonce: number } | null;
  customStart: {
    questions: Question[];
    nonce: number;
    random?: RandomDiagnosisStart;
  } | null;
  onSessionChange: (active: boolean) => void;
  onRecord: (
    kanji: string,
    result: Result,
    done: (row: Row) => void,
  ) => void;
  /** ランダム診断: A/B/Cを通常の判定保存（setGrade）で反映する */
  onDiagnose: (
    kanji: string,
    grade: "A" | "B" | "C",
    done: (row: Row) => void,
  ) => void;
  recording: boolean;
  onPrint: (job: PrintJob) => void;
  onOpenDetail: (kanji: string) => void;
  /** 子どもモードの「きょうのれんしゅう」: 設定・判定詳細を見せず、終わったらホーム／ぬりえへ */
  kidMode?: boolean;
  onExitHome?: () => void;
  onGoColoring?: () => void;
  /** 開始指示を消費したら親側で消す（タブ再表示で同じ出題が再開しないように） */
  onAutoStartConsumed?: () => void;
  onCustomStartConsumed?: () => void;
}) {
  const [source, setSource] = useState<"due" | "bc">("bc");
  const [count, setCount] = useState<5 | 10 | 999>(10);
  const [includeA, setIncludeA] = useState(false);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"ask" | "revealed" | "trace">("ask");
  const [showOverlay, setShowOverlay] = useState(true);
  const [results, setResults] = useState<SessionResult[]>([]);
  const [childStrokes, setChildStrokes] = useState<Pt[][]>([]);
  const [gentleness] = useState<Gentleness>(loadGentleness);
  const [isDrawing, setIsDrawing] = useState(false);
  const [feedbackReady, setFeedbackReady] = useState(false);
  // 子どもモードの「書けた！」は、答えを見る前の判定補助が◎のときだけ記録する。
  // 答えを見たあとに書いても◎にはならないよう、表示した瞬間の判定を控える。
  const [autoMark, setAutoMark] = useState<string | null>(null);
  // 答え表示時点のストローク控え。表示後に字が変わっていなければ、
  // 現在の判定補助の結果（◎）を有効にする（控えが古くて◎でも
  // 「書けた！」が押せない不具合の修正）。書き直したら控えた判定のまま。
  const [revealStrokes, setRevealStrokes] = useState<string | null>(null);
  const revealAtRef = useRef(0);
  const [kidGateMsg, setKidGateMsg] = useState("");
  // 子どもモードでは、答えを見たあと正しくなぞる練習が終わるまでB/Cを選べない。
  // なぞりは「けす」で真っ白にしてから書き直した分だけ数える
  // （答えを見る前に◎で書けていた場合は、そのままB/Cも選べる）。
  const [practiceFresh, setPracticeFresh] = useState(false);
  const [practiceDone, setPracticeDone] = useState(false);
  const [reviewExpanded, setReviewExpanded] = useState(false);
  // うまく書けたときの大きなマル表示（◎=大きな赤マル＋ピンポン、△=小さめのマル＋ポン）
  const [markCelebration, setMarkCelebration] = useState<{ mark: string; key: number } | null>(null);
  const celebratedSigRef = useRef("");
  const [randomSession, setRandomSession] = useState<RandomDiagnosisStart | null>(
    null,
  );

  const bcPool = useMemo(
    () =>
      [...rowsByKanji.values()]
        .filter(
          (r) =>
            inGradeFilter(r.kanji, gradeFilter) &&
            (r.grade === "B" || r.grade === "C"),
        )
        .map((r) => r.kanji),
    [rowsByKanji, gradeFilter],
  );
  const duePool = useMemo(
    () =>
      [...rowsByKanji.values()]
        .filter(
          (r) =>
            inGradeFilter(r.kanji, gradeFilter) &&
            (r.grade === "B" || r.grade === "C") &&
            r.nextDue &&
            r.nextDue <= today,
        )
        .map((r) => r.kanji),
    [rowsByKanji, today, gradeFilter],
  );
  const aPool = useMemo(
    () =>
      [...rowsByKanji.values()]
        .filter((r) => inGradeFilter(r.kanji, gradeFilter) && r.grade === "A")
        .sort((a, b) => Number(!!a.reviewedAt) - Number(!!b.reviewedAt))
        .map((r) => r.kanji),
    [rowsByKanji, gradeFilter],
  );
  const aTodoCount = [...rowsByKanji.values()].filter(
    (r) => inGradeFilter(r.kanji, gradeFilter) && r.grade === "A" && !r.reviewedAt,
  ).length;

  const generate = (src: "due" | "bc"): Question[] => {
    const pool = src === "due" ? duePool : bcPool;
    let picked = shuffle(pool).slice(0, count);
    if (includeA && aPool.length > 0) {
      // A（まだ塗れない）を優先して混ぜる（期間をあけて書けたらAAになる）
      const todo = aPool.filter((k) => !rowsByKanji.get(k)?.reviewedAt);
      const rest = aPool.filter((k) => rowsByKanji.get(k)?.reviewedAt);
      const aPicked = [...shuffle(todo), ...shuffle(rest)].slice(0, 2);
      picked = shuffle([...picked, ...aPicked]);
    }
    return makeQuestions(picked);
  };

  const start = (src: "due" | "bc") => {
    const qs = generate(src);
    if (qs.length === 0) return;
    setRandomSession(null);
    setQuestions(qs);
    setIdx(0);
    setPhase("ask");
    setResults([]);
    setChildStrokes([]);
    setReviewExpanded(false);
    setFeedbackReady(false);
    setAutoMark(null);
    setRevealStrokes(null);
    setKidGateMsg("");
    setPracticeFresh(false);
    setPracticeDone(false);
    setMarkCelebration(null);
    celebratedSigRef.current = "";
  };

  const startRandom = (exclude: Set<string> = new Set()) => {
    const startInfo = makeRandomDiagnosis(rowsByKanji, exclude);
    if (startInfo.questions.length === 0) return;
    setRandomSession(startInfo);
    setQuestions(startInfo.questions);
    setIdx(0);
    setPhase("ask");
    setResults([]);
    setChildStrokes([]);
    setReviewExpanded(false);
    setFeedbackReady(false);
    setAutoMark(null);
    setRevealStrokes(null);
    setKidGateMsg("");
    setPracticeFresh(false);
    setPracticeDone(false);
    setMarkCelebration(null);
    celebratedSigRef.current = "";
  };

  useEffect(() => {
    if (autoStart) {
      setSource(autoStart.source);
      start(autoStart.source);
      onAutoStartConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart?.nonce]);

  // チェックタブで選んだひらがなだけの追加テストを画面で解く
  useEffect(() => {
    if (customStart && customStart.questions.length > 0) {
      setRandomSession(customStart.random ?? null);
      setQuestions(customStart.questions);
      setIdx(0);
      setPhase("ask");
      setResults([]);
      setChildStrokes([]);
      setReviewExpanded(false);
      setFeedbackReady(false);
        onCustomStartConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customStart?.nonce]);

  const current = questions?.[idx];
  const finished = questions !== null && idx >= questions.length;
  // 判定補助: 書き順データと照合したアドバイス（最終判定は保護者が押す）。
  // 描いている最中は出さず、画数がそろって手が止まってから色付きで出す
  const feedback = useMemo(
    () =>
      current && childStrokes.length > 0
        ? analyzeStrokes(current.kanji, childStrokes, gentleness)
        : null,
    [current, childStrokes, gentleness],
  );
  const totalStrokes = current
    ? (STROKES[current.kanji]?.strokes.length ?? 0)
    : 0;
  useEffect(() => {
    setFeedbackReady(false);
    if (!current || childStrokes.length === 0) return;
    // 画数がそろっていれば1.8秒、足りないときは長めに待ってから
    // 「描き終えた」とみなして出す（途中で考えている間に出さないため）
    const delay = childStrokes.length >= totalStrokes ? 1800 : 3500;
    const t = setTimeout(() => setFeedbackReady(true), delay);
    return () => clearTimeout(t);
  }, [childStrokes, current, totalStrokes]);
  // 答え表示後も、描いている最中は指摘を隠す
  const feedbackVisible = !!feedback && feedbackReady && !isDrawing;
  // 判定補助が◎（または△）になった瞬間に1回だけ、マル表示＋SEで知らせる。
  // 同じ字のままでは繰り返さず、書き直して再び◎/△になったらもう一度出す。
  useEffect(() => {
    if (!feedbackVisible || !feedback || !current) return;
    if (feedback.mark !== "◎" && feedback.mark !== "△") return;
    const sig = `${idx}-${current.kanji}-${JSON.stringify(childStrokes)}`;
    if (celebratedSigRef.current === sig) return;
    celebratedSigRef.current = sig;
    setMarkCelebration({ mark: feedback.mark, key: Date.now() });
    playMarkSound(feedback.mark);
    const t = setTimeout(() => setMarkCelebration(null), feedback.mark === "◎" ? 1500 : 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedbackVisible, feedback?.mark, idx]);
  // 答え表示直後（800ms以内）に届いたストローク通知は、表示前に書いた分として
  // 控えを更新する（指を離してすぐ「こたえを見る」を押した場合の取りこぼし防止）
  useEffect(() => {
    if (phase !== "revealed" || revealAtRef.current === 0) return;
    if (Date.now() - revealAtRef.current > 800) return;
    const snap = JSON.stringify(childStrokes);
    if (snap !== revealStrokes) {
      setRevealStrokes(snap);
      setAutoMark(feedback?.mark ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childStrokes, phase]);
  // 子どもモードで「書けた！」にできる判定。答え表示後に字が変わっていなければ
  // 現在の判定補助（◎）を使う。書き直した場合は表示時点の控えのまま。
  const effectiveMark =
    phase === "revealed" &&
    revealStrokes !== null &&
    JSON.stringify(childStrokes) === revealStrokes
      ? (feedback?.mark ?? autoMark)
      : autoMark;

  // 答え表示後に「けす」で真っ白にしたら、そこからなぞり練習として数える
  useEffect(() => {
    if (phase === "revealed" && childStrokes.length === 0) {
      setPracticeFresh(true);
    }
  }, [phase, childStrokes.length]);
  // なぞり練習の完了: 真っ白から全画書いて、判定補助が◎か△
  // （画数の過不足があるときはまだ終わりにしない）。一度終わったら保持する。
  useEffect(() => {
    if (!kidMode || phase !== "revealed" || practiceDone) return;
    if (totalStrokes === 0) {
      setPracticeDone(true);
      setKidGateMsg("");
      return;
    }
    if (
      practiceFresh &&
      !isDrawing &&
      childStrokes.length >= totalStrokes &&
      feedback &&
      feedback.mark !== "×" &&
      !feedback.advices.some((a) => a.startsWith("線が"))
    ) {
      setPracticeDone(true);
      setKidGateMsg("");
    }
  }, [
    kidMode,
    phase,
    practiceDone,
    practiceFresh,
    isDrawing,
    childStrokes.length,
    totalStrokes,
    feedback,
  ]);
  // B/Cのロック（子どもモードのみ。保護者モードはいつでも入力できる）
  const kidBcLocked =
    kidMode && phase === "revealed" && effectiveMark !== "◎" && !practiceDone;
  const practiceGuide = !kidMode
    ? ""
    : effectiveMark === "◎"
      ? ""
      : practiceDone
        ? "なぞれたね！ BかCを えらぼう"
        : !practiceFresh
          ? "✏️ まず「けす」で なぞってね"
          : childStrokes.length < totalStrokes
            ? `✏️ なぞってね（あと${totalStrokes - childStrokes.length}画）`
            : feedback?.mark === "×"
              ? "もういちど なぞってみよう"
              : "ちょっと まってね…";

  // 出題中は下タブを隠して1画面固定にする（App側でレイアウトを切り替える）
  const sessionActive = questions !== null && !finished;
  useEffect(() => {
    onSessionChange(sessionActive);
  }, [sessionActive, onSessionChange]);
  useEffect(() => () => onSessionChange(false), [onSessionChange]);

  const advance = () => {
    setIdx((i) => i + 1);
    setPhase("ask");
    setShowOverlay(true);
    setChildStrokes([]);
    setReviewExpanded(false);
    setFeedbackReady(false);
    setAutoMark(null);
    setRevealStrokes(null);
    setKidGateMsg("");
    setPracticeFresh(false);
    setPracticeDone(false);
    setMarkCelebration(null);
    celebratedSigRef.current = "";
  };
  const record = (result: Result) => {
    if (!current) return;
    const kanji = current.kanji;
    const wasA = rowsByKanji.get(kanji)?.grade === "A";
    onRecord(kanji, result, (row) => {
      setResults((rs) => [
        ...rs,
        {
          kanji,
          result,
          gradeAfter: row.grade,
          nextDue: row.nextDue,
          reviewedAt: row.reviewedAt,
          wasA,
        },
      ]);
      if (result === "bad" && !(kidMode && practiceDone)) setPhase("trace");
      else advance();
    });
  };

  const recordDiagnosis = (grade: "A" | "B" | "C") => {
    if (!current) return;
    const kanji = current.kanji;
    const wasA = rowsByKanji.get(kanji)?.grade === "A";
    onDiagnose(kanji, grade, (row) => {
      setResults((rs) => [
        ...rs,
        {
          kanji,
          result: grade === "A" ? "good" : grade === "B" ? "shaky" : "bad",
          gradeAfter: row.grade,
          nextDue: row.nextDue,
          reviewedAt: row.reviewedAt,
          wasA,
        },
      ]);
      if (grade === "C" && !(kidMode && practiceDone)) setPhase("trace");
      else advance();
    });
  };

  // 子どもが自分で「書けた！」を押すだけではAにならない。
  // 答えを見る前の判定補助◎、または保護者モードの判定入力でだけ「できた」になる。
  const tryKidGood = (fn: () => void) => {
    if (kidMode && effectiveMark !== "◎") {
      setKidGateMsg("◎が ついたときだけ「書けた！」に なるよ。おうちの人に 見てもらったら、おうちの人が 入力してくれるよ。まず なぞる れんしゅうを しよう。");
      return;
    }
    fn();
  };
  // B/Cは、なぞる練習が終わるまで選べない（ボタンも無効化する）
  const tryKidBc = (fn: () => void) => {
    if (kidBcLocked) {
      setKidGateMsg("まず なぞる れんしゅうを してね。なぞれたら BかCが えらべるよ。");
      return;
    }
    fn();
  };

  const exitSession = (cb?: () => void) => {
    setRandomSession(null);
    setQuestions(null);
    setResults([]);
    setIdx(0);
    setPhase("ask");
    cb?.();
  };

  if (questions && finished) {
    const good = results.filter((r) => r.result === "good").length;
    if (randomSession) {
      const counts = {
        A: results.filter((r) => r.gradeAfter === "A").length,
        B: results.filter((r) => r.gradeAfter === "B").length,
        C: results.filter((r) => r.gradeAfter === "C").length,
      };
      const remainingAfter =
        randomSession.source === "undiagnosed"
          ? Math.max(0, randomSession.remaining - results.length)
          : null;
      const nextPool = randomDiagnosisPool(rowsByKanji);
      const canContinue =
        remainingAfter !== null
          ? remainingAfter > 0
          : nextPool.pool.length > 0;
      return (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-3xl border border-[var(--border)]">
            <img src={campImage} alt="黒柴しちみと仲間たち" className="finish-hero-sm w-full object-cover object-[50%_38%]" />
            <div className="bg-[var(--surface)] p-5 text-center">
              <h2 className="font-round text-3xl font-bold">🎲 おつかれさま！</h2>
              <p className="font-round mt-2 text-lg">
                A {counts.A}字 ・ B {counts.B}字 ・ C {counts.C}字
                <span className="block text-base text-[var(--dim)]">
                  {remainingAfter !== null
                    ? remainingAfter > 0
                      ? `まだの字は あと${remainingAfter}字だよ`
                      : "ぜんぶ しらべおわったよ！"
                    : "B/Cの字を しらべたよ"}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {results.map((r, i) => (
                  <span
                    key={i}
                    className="font-round rounded-full px-2.5 py-1 font-bold text-white"
                    style={{
                      backgroundColor:
                        GRADE_COLOR[r.gradeAfter as Grade] ?? "var(--grade-none)",
                    }}
                  >
                    {r.kanji} {r.gradeAfter}
                  </span>
                ))}
              </div>
            </div>
          </div>
          {canContinue && (
            <button
              type="button"
              onClick={() =>
                startRandom(new Set(results.map((r) => r.kanji)))
              }
              className="finish-btn font-round w-full rounded-full bg-[var(--accent)] py-4 text-xl font-bold text-[var(--on-accent)] shadow-md"
            >
              🎲 もう10問 つづける
            </button>
          )}
          {kidMode ? (
            <>
              <button
                type="button"
                onClick={() => exitSession(onGoColoring)}
                className="finish-btn font-round w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3.5 text-lg font-bold text-[var(--accent)]"
              >
                🎨 ぬりえを みる
              </button>
              <button
                type="button"
                onClick={() => exitSession(onExitHome)}
                className="finish-btn font-round w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3.5 text-lg font-bold text-[var(--accent)]"
              >
                🏠 ホームに もどる
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => exitSession(onExitHome)}
              className="w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3.5 font-bold text-[var(--accent)]"
            >
              チェックに もどる
            </button>
          )}
        </div>
      );
    }
    if (kidMode) {
      return (
        <div className="finish-wrap flex flex-col gap-3">
          <div className="overflow-hidden rounded-3xl border border-[var(--border)]">
            <img src={campImage} alt="黒柴しちみと仲間たち" className="finish-hero w-full object-cover object-[50%_38%]" />
            <div className="finish-card bg-[var(--surface)] p-5 text-center">
              <h2 className="finish-title font-round text-3xl font-bold">🎉 おつかれさま！</h2>
              <p className="font-round mt-2 text-lg">
                {results.length}字中 {good}字 書けたよ。
                <span className="block">さいごまで よくできました！</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => exitSession(onGoColoring)}
            className="finish-btn font-round w-full rounded-full bg-[var(--accent)] py-4 text-xl font-bold text-[var(--on-accent)] shadow-md"
          >
            🎨 ぬりえを みる
          </button>
          <button
            type="button"
            onClick={() => exitSession(onExitHome)}
            className="finish-btn font-round w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3.5 text-lg font-bold text-[var(--accent)]"
          >
            🏠 ホームに もどる
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="overflow-hidden rounded-3xl border border-[var(--border)]">
          <img src={campImage} alt="黒柴しちみと仲間たち" className="finish-hero-sm w-full object-cover object-[50%_38%]" />
          <div className="bg-[var(--surface)] p-4 text-center">
            <h2 className="font-round text-2xl font-bold">おつかれさま！</h2>
            <p className="mt-1 text-[var(--dim)]">
              {results.length}字中 {good}字「書けた」でした。書けなかった字は明日、また会いましょう。
              {results.some((r) => r.wasA && r.result === "good" && r.reviewedAt) && (
                <span className="mt-1 block font-bold text-[var(--accent)]">
                  🎨 Aの字を<FuriganaText text="期間" />をあけて書けた字はAAになって、
                  <FuriganaText text="ぬりえ" />が<FuriganaText text="塗" />れます！
                </span>
              )}
            </p>
          </div>
        </div>
        <ul className="space-y-1.5">
          {results.map((r, i) => (
            <li key={i} className="flex items-center gap-3 rounded-xl bg-[var(--surface)] px-3 py-2">
              <button type="button" onClick={() => onOpenDetail(r.kanji)} className="font-round text-3xl font-bold" aria-label={`${r.kanji}の詳細`}>
                {r.kanji}
              </button>
              <span>{RESULT_LABEL[r.result]}</span>
              <span
                className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
                style={{ backgroundColor: GRADE_COLOR[r.gradeAfter as Grade] ?? "var(--grade-none)" }}
              >
                {r.gradeAfter}
              </span>
              {r.wasA && r.result === "good" && r.reviewedAt && (
                <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--on-accent)]">
                  🎨 AAになった！
                </span>
              )}
              {r.wasA && r.result !== "good" && (
                <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-xs font-bold text-[var(--dim)]">
                  AAではなくなりました
                </span>
              )}
              <span className="ml-auto text-sm text-[var(--dim)]">次回 {fmtDate(r.nextDue)}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setQuestions(null)}
          className="w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)]"
        >
          再テストの設定に戻る
        </button>
      </div>
    );
  }

  if (questions && current) {
    // スクロールなしの1画面: 進捗ヘッダー / 問題文＋キャンバス（残りの高さで縮む）/ 下部固定の操作ボタン
    return (
      <OneScreen maxWidth="48rem" className="touch-write-area gap-1.5 px-2 pt-1.5 pb-2">
        <div className="flex shrink-0 items-center gap-3 text-sm text-[var(--dim)]">
          <span className="shrink-0 font-bold">
            {idx + 1} / {questions.length} 問目
          </span>
          {randomSession && (
            <span className="shrink-0 rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-xs font-bold whitespace-nowrap">
              {randomSession.source === "undiagnosed"
                ? `🎲 まだ あと${Math.max(0, randomSession.remaining - idx)}字`
                : "🎲 B/Cから出題中"}
            </span>
          )}
          <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--surface-alt)]">
            <div
              className="h-full bg-[var(--accent)] transition-all"
              style={{ width: `${(idx / questions.length) * 100}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() =>
              kidMode || randomSession
                ? exitSession(onExitHome)
                : setQuestions(null)
            }
            className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-bold"
          >
            {kidMode || randomSession ? "やめる" : "中断する"}
          </button>
        </div>

        <OneScreen.Fill className="flex min-h-0 flex-col">
          {phase === "trace" ? (
            <>
              <p className="font-round shrink-0 pb-1 text-center text-lg font-bold">
                {kidMode ? "かきじゅんを 見ながら、1回なぞろう" : "書き順を見ながら、1回なぞって思い出そう"}
              </p>
              <div className="min-h-0 flex-1">
                <TracePad kanji={current.kanji} />
              </div>
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row landscape:items-stretch">
              <div className="session-sentence flex shrink-0 flex-col justify-center overflow-hidden rounded-3xl bg-[var(--surface)] px-3 py-1 landscape:w-[36%]">
                <p>
                  <SentenceText text={current.text} furigana={current.hint} big />
                </p>
              </div>
              {/* キャンバスは幅いっぱいの正方形で、答え表示の前後で大きさ・位置を変えない。
                  書き順と判定補助は下部の確保済み領域に出し、キャンバスに重ねない。
                  書き順を大きくしたときだけ、右隣に並べて見ながら書ける（重なりゼロ） */}
              <div className="flex min-h-0 min-w-0 flex-1 gap-2">
              <div className="relative min-h-0 min-w-0 flex-1">
                {markCelebration && (
                  <div
                    key={markCelebration.key}
                    data-mark-celebration={markCelebration.mark}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center"
                  >
                    <div
                      className={
                        markCelebration.mark === "◎"
                          ? "mark-celebration mark-celebration-big"
                          : "mark-celebration mark-celebration-small"
                      }
                    />
                    <p className="mark-celebration-text font-round">
                      {markCelebration.mark === "◎" ? "よく書けたね！" : "もうすこし！"}
                    </p>
                  </div>
                )}
                <FingerCanvas
                  key={`${idx}-${current.kanji}`}
                  ariaLabel="指でひらがなを書く欄"
                  onStrokesChange={setChildStrokes}
                  onDrawingChange={(d) => {
                    setIsDrawing(d);
                    if (d) setFeedbackReady(false);
                  }}
                  guide={<CrossGuide />}
                  overlay={
                    phase === "revealed" && showOverlay ? (
                      <div className="absolute inset-0 p-3 opacity-45">
                        <StrokeSvg
                          kanji={current.kanji}
                          upto={STROKES[current.kanji]?.strokes.length ?? 0}
                          strokeColor="var(--bandana)"
                        />
                      </div>
                    ) : undefined
                  }
                />
              </div>
              {phase === "revealed" && reviewExpanded && (
                <div className="w-[42%] max-w-[240px] shrink-0 self-start landscape:w-[30%]">
                  <StrokeReview
                    key={`big-${idx}-${current.kanji}`}
                    kanji={current.kanji}
                    kidMode={kidMode}
                    onTap={() => setReviewExpanded(false)}
                  />
                </div>
              )}
              </div>
            </div>
          )}
        </OneScreen.Fill>

        {/* 下部は固定の高さ: 答え表示・判定補助・書き順はこの中に出し、
            表示が切り替わってもキャンバスがずれない・重ならない */}
        <div className="session-bottom flex shrink-0 flex-col justify-end">
          {phase === "ask" && (
            <div className="flex flex-col gap-1.5">
              {feedback && feedbackVisible ? (
                <div
                  className="session-feedback overflow-y-auto rounded-2xl border-2 px-3 py-2 text-[13px] leading-[18px] font-bold"
                  style={{
                    borderColor:
                      feedback.mark === "◎"
                        ? "var(--grade-a)"
                        : feedback.mark === "△"
                          ? "var(--grade-b)"
                          : "var(--grade-c)",
                    backgroundColor:
                      feedback.mark === "◎"
                        ? "color-mix(in srgb, var(--grade-a) 20%, var(--surface))"
                        : feedback.mark === "△"
                          ? "color-mix(in srgb, var(--grade-b) 22%, var(--surface))"
                          : "color-mix(in srgb, var(--grade-c) 18%, var(--surface))",
                  }}
                  aria-live="polite"
                >
                  <span className="font-round text-sm">
                    {feedback.mark} {feedback.headline}
                  </span>
                  {kidMode && effectiveMark === "◎" && (
                    <p className="font-round">◎ こたえを 見る前に 書けたね！「書けた！」を おしてね</p>
                  )}
                  {kidGateMsg && <p className="font-round">{kidGateMsg}</p>}
                  {feedback.advices.length > 0 && (
                    <ul className="font-normal">
                      {feedback.advices.map((a) => (
                        <li key={a}>・{a}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="session-feedback flex items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] px-3 text-center text-sm text-[var(--dim)]">
                  {kidMode
                    ? "書けたら こたえを 見よう。◎なら「書けた！」、ちがったら なぞってから B・Cだよ"
                    : "書けたら答えを見よう。判定補助と書き順がここに出ます"}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setAutoMark(feedback?.mark ?? null);
                  setRevealStrokes(JSON.stringify(childStrokes));
                  revealAtRef.current = Date.now();
                  setKidGateMsg("");
                  setPracticeFresh(childStrokes.length === 0);
                  setPracticeDone(false);
                  setPhase("revealed");
                  setFeedbackReady(true);
                }}
                className="session-action w-full rounded-2xl bg-[var(--accent)] text-lg font-bold text-[var(--on-accent)]"
              >
                こたえを見る
              </button>
            </div>
          )}

          {phase === "revealed" && (
            <div className="flex flex-col gap-1.5">
              <div className="session-feedback flex gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex h-9 items-center gap-2 px-0.5">
                    <span className="font-round text-[28px] leading-none font-bold">{current.kanji}</span>
                    <span className="text-[11px] leading-tight text-[var(--dim)]">
                      {kanjiInfo(current.kanji).on} / {kanjiInfo(current.kanji).kun}
                      <span className="block">どうだった？</span>
                    </span>
                    <span className="flex-1" />
                    <button
                      type="button"
                      aria-pressed={showOverlay}
                      onClick={() => setShowOverlay((v) => !v)}
                      className="shrink-0 rounded-full border border-[var(--accent)] bg-[var(--surface)] px-2 py-1 text-xs font-bold whitespace-nowrap text-[var(--accent)]"
                    >
                      {showOverlay ? "正しい字を隠す" : "正しい字を重ねる"}
                    </button>
                    {!kidMode && (
                      <button
                        type="button"
                        onClick={() => onOpenDetail(current.kanji)}
                        className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold whitespace-nowrap"
                      >
                        詳細
                      </button>
                    )}
                  </div>
                  {feedback && feedbackVisible ? (
                    <div
                      className="min-h-0 flex-1 overflow-y-auto rounded-2xl border-2 px-2.5 py-1.5 text-[13px] leading-[18px] font-bold"
                      style={{
                        borderColor:
                          feedback.mark === "◎"
                            ? "var(--grade-a)"
                            : feedback.mark === "△"
                              ? "var(--grade-b)"
                              : "var(--grade-c)",
                        backgroundColor:
                          feedback.mark === "◎"
                            ? "color-mix(in srgb, var(--grade-a) 20%, var(--surface))"
                            : feedback.mark === "△"
                              ? "color-mix(in srgb, var(--grade-b) 22%, var(--surface))"
                              : "color-mix(in srgb, var(--grade-c) 18%, var(--surface))",
                      }}
                      aria-live="polite"
                    >
                      {practiceGuide && (
                        <p className="font-round" role="status">{practiceGuide}</p>
                      )}
                      <span className="font-round text-sm">
                        {feedback.mark} {feedback.headline}
                      </span>
                      {kidMode && effectiveMark === "◎" && (
                        <p className="font-round">◎ こたえを 見る前に 書けたね！「書けた！」を おしてね</p>
                      )}
                      {kidGateMsg && <p className="font-round">{kidGateMsg}</p>}
                      {feedback.advices.length > 0 && (
                        <ul className="font-normal">
                          {feedback.advices.map((a) => (
                            <li key={a}>・{a}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : (
                    <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border-2 border-dashed border-[var(--border)] px-2.5 py-1.5 text-[13px] leading-[18px] font-bold">
                      {practiceGuide && (
                        <p className="font-round" role="status">{practiceGuide}</p>
                      )}
                      {kidGateMsg && <p className="font-round">{kidGateMsg}</p>}
                    </div>
                  )}
                </div>
                {!reviewExpanded && (
                  <div className="w-[104px] shrink-0 landscape:w-[84px]">
                    <StrokeReview
                      key={`${idx}-${current.kanji}`}
                      kanji={current.kanji}
                      kidMode={kidMode}
                      compact
                      onTap={() => setReviewExpanded(true)}
                    />
                  </div>
                )}
              </div>
              <div className="session-action grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={recording}
                  onClick={() =>
                    tryKidGood(() =>
                      randomSession ? recordDiagnosis("A") : record("good"),
                    )
                  }
                  className="rounded-2xl px-0.5 text-[15px] leading-tight font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: kidMode && effectiveMark !== "◎" ? "var(--grade-none)" : "var(--grade-a)" }}
                >
                  {randomSession
                    ? "A すぐ書ける"
                    : kidMode
                      ? "◎ 書けた！"
                      : "書けた"}
                </button>
                <button
                  type="button"
                  disabled={recording || kidBcLocked}
                  onClick={() =>
                    tryKidBc(() =>
                      randomSession ? recordDiagnosis("B") : record("shaky"),
                    )
                  }
                  className="rounded-2xl px-0.5 text-[15px] leading-tight font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: kidBcLocked ? "var(--grade-none)" : "var(--grade-b)" }}
                >
                  {randomSession
                    ? "B あやしい"
                    : kidMode
                      ? "△ ちょっと あやしい"
                      : "あやしい"}
                </button>
                <button
                  type="button"
                  disabled={recording || kidBcLocked}
                  onClick={() =>
                    tryKidBc(() =>
                      randomSession ? recordDiagnosis("C") : record("bad"),
                    )
                  }
                  className="rounded-2xl px-0.5 text-[15px] leading-tight font-bold text-white disabled:opacity-50"
                  style={{ backgroundColor: kidBcLocked ? "var(--grade-none)" : "var(--grade-c)" }}
                >
                  {randomSession
                    ? "C 思い出せない"
                    : kidMode
                      ? "✕ 思い出せなかった"
                      : "書けなかった"}
                </button>
              </div>
            </div>
          )}

          {phase === "trace" && (
            <button
              type="button"
              onClick={advance}
              className="session-action w-full rounded-2xl bg-[var(--accent)] font-bold text-[var(--on-accent)]"
            >
              {kidMode ? "なぞれた！ つぎへ" : "なぞれた！次へ（この字は明日また出ます）"}
            </button>
          )}
        </div>
      </OneScreen>
    );
  }

  const poolSize = source === "due" ? duePool.length : bcPool.length;
  if (kidMode) {
    return (
      <div className="rounded-3xl bg-[var(--surface)] px-6 py-8 text-center shadow-sm">
        <p className="font-round text-2xl font-bold">きょうの れんしゅうは おわりだよ</p>
        <button
          type="button"
          onClick={() => exitSession(onExitHome)}
          className="font-round mt-4 w-full rounded-full bg-[var(--accent)] py-3.5 text-lg font-bold text-[var(--on-accent)]"
        >
          🏠 ホームに もどる
        </button>
      </div>
    );
  }
  const randomPool = randomDiagnosisPool(rowsByKanji);
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={randomPool.pool.length === 0}
        onClick={() => startRandom()}
        className="font-round w-full rounded-full bg-[var(--accent)] py-3.5 text-lg font-bold text-[var(--on-accent)] shadow-sm disabled:opacity-40"
      >
        🎲 ランダム診断（10問）
        <span className="ml-2 text-sm font-bold opacity-90">
          {randomPool.pool.length === 0
            ? "対象の字がありません"
            : randomPool.source === "undiagnosed"
              ? `未診断 あと${randomPool.pool.length}字から`
              : `未診断なし・B/C ${randomPool.pool.length}字から`}
        </span>
      </button>
      <GradeSwitcher value={gradeFilter} onChange={onGradeFilter} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">出すひらがな（B/C）</legend>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={source === "due"}
            onClick={() => setSource("due")}
            className={`rounded-2xl p-2.5 text-left font-bold ${
              source === "due"
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)] bg-[var(--surface)]"
            }`}
          >
            今日の分
            <span className="block text-sm font-normal opacity-85">再会日が来たB/C {duePool.length}字</span>
          </button>
          <button
            type="button"
            aria-pressed={source === "bc"}
            onClick={() => setSource("bc")}
            className={`rounded-2xl p-3 text-left font-bold ${
              source === "bc"
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)] bg-[var(--surface)]"
            }`}
          >
            B/C全部
            <span className="block text-sm font-normal opacity-85">B/Cあわせて {bcPool.length}字</span>
          </button>
        </div>
      </fieldset>

      <details className="rounded-2xl border border-[var(--border)] p-2.5">
        <summary className="cursor-pointer font-bold">出題数などの設定</summary>
        <div className="mt-2 space-y-2">
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">出題数</legend>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              [5, "5字"],
              [10, "10字"],
              [999, "全部"],
            ] as const
          ).map(([n, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={count === n}
              onClick={() => setCount(n)}
              className={`rounded-2xl py-2.5 font-bold ${
                count === n
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3">
        <input
          type="checkbox"
          aria-label="Aを2字だけ混ぜる"
          checked={includeA}
          onChange={(e) => setIncludeA(e.target.checked)}
          className="h-6 w-6"
        />
        <span className="font-bold">
          Aを2字だけ混ぜる（AAチャンス {aTodoCount}字を優先）
        </span>
      </label>
        </div>
      </details>

      {poolSize === 0 ? (
        <p className="rounded-2xl bg-[var(--surface)] p-4 text-center text-[var(--dim)]">
          {source === "due"
            ? "今日の再会分はありません。「B/C全部」に切り替えるか、次回まで待ちましょう。"
            : "B/Cのひらがながまだありません。チェックタブで診断結果を入れると、ここから再テストできます。"}
        </p>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => start(source)}
            className="w-full rounded-full bg-[var(--accent)] py-4 text-lg font-bold text-[var(--on-accent)]"
          >
            画面で1問ずつ はじめる
          </button>
          <button
            type="button"
            onClick={() => {
              const qs = generate(source);
              onPrint({
                title: "ひらがな さいテスト",
                subtitle: `○の ところの ひらがなを 書こう。全${qs.length}問。`,
                questions: qs,
                perPage: qs.length <= 8 ? 8 : qs.length <= 12 ? 12 : 16,
              });
            }}
            className="w-full rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] py-3.5 font-bold text-[var(--accent)]"
          >
            📄 印刷用シートを作る（A4・答えは別ページ）
          </button>
        </div>
      )}

    </div>
  );
}

/* ---------- 基礎学習（まなぶ） ---------- */

const ORIGIN_TYPE_NOTE: Record<string, string> = {
  象形: "もとのひらがなをくずした字",
  指事: "線や印で意味を示した字",
  会意: "意味のある部分を組み合わせた字",
  形声: "意味の部分と音の部分を組み合わせた字",
};

function LearnTab({
  rowsByKanji,
  learnedByKanji,
  gradeFilter,
  onGradeFilter,
  onOpenLearn,
  selectMode,
  onSelectModeChange,
  selectedKanji,
  onSelectedKanjiChange,
  onPrintLearn,
}: {
  rowsByKanji: Map<string, Row>;
  learnedByKanji: Map<string, string>;
  gradeFilter: GradeFilter;
  onGradeFilter: (v: GradeFilter) => void;
  onOpenLearn: (kanji: string) => void;
  selectMode: boolean;
  onSelectModeChange: (v: boolean) => void;
  selectedKanji: Set<string>;
  onSelectedKanjiChange: (next: Set<string>) => void;
  onPrintLearn: (job: LearnPrintJob) => void;
}) {
  const [filter, setFilter] = useState<"all" | "yet" | "done" | "bc" | "none">("all");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [perPage, setPerPage] = useState<1 | 2 | 4>(4);
  const list = learnListFor(gradeFilter);
  const learnedCount = list.filter((k) => learnedByKanji.has(k.kanji)).length;
  const filtered = list.filter((k) => {
    const g: Grade = rowsByKanji.get(k.kanji)?.grade ?? "none";
    if (filter === "yet" && learnedByKanji.has(k.kanji)) return false;
    if (filter === "done" && !learnedByKanji.has(k.kanji)) return false;
    if (filter === "bc" && g !== "B" && g !== "C") return false;
    if (filter === "none" && g !== "none") return false;
    const q = search.trim();
    if (!q) return true;
    const hay = [
      k.kanji,
      k.meaning,
      ...k.on,
      ...k.kun,
      ...k.words.flatMap((wd) => [wd.word, wd.reading]),
    ].join(" ");
    return hay.includes(q);
  });

  /* 学習ページ用のひらがな選択（選択状態はApp側で保持され、画面を離れても残る。
     チェックタブの追加テスト用選択とは別管理） */
  const gradeOf = (kanji: string): Grade => rowsByKanji.get(kanji)?.grade ?? "none";
  const toggleKanji = (kanji: string) => {
    const next = new Set(selectedKanji);
    if (next.has(kanji)) next.delete(kanji);
    else next.add(kanji);
    onSelectedKanjiChange(next);
  };
  const addToSelection = (kanjis: string[]) =>
    onSelectedKanjiChange(new Set([...selectedKanji, ...kanjis]));
  const bulkGroups: { label: string; kanjis: string[] }[] = [
    {
      label: "B/Cだけ",
      kanjis: list.filter((k) => gradeOf(k.kanji) === "B" || gradeOf(k.kanji) === "C").map(
        (k) => k.kanji,
      ),
    },
    {
      label: "まだ学んでいない字",
      kanjis: list.filter((k) => !learnedByKanji.has(k.kanji)).map((k) => k.kanji),
    },
    {
      label: "まなんだ字",
      kanjis: list.filter((k) => learnedByKanji.has(k.kanji)).map((k) => k.kanji),
    },
    { label: "A", kanjis: list.filter((k) => gradeOf(k.kanji) === "A").map((k) => k.kanji) },
    { label: "B", kanjis: list.filter((k) => gradeOf(k.kanji) === "B").map((k) => k.kanji) },
    { label: "C", kanjis: list.filter((k) => gradeOf(k.kanji) === "C").map((k) => k.kanji) },
    {
      label: "未診断",
      kanjis: list.filter((k) => gradeOf(k.kanji) === "none").map((k) => k.kanji),
    },
  ];
  const selectedList = LEARN_ALL.filter((k) => selectedKanji.has(k.kanji)).map((k) => k.kanji);
  const pageCount = Math.ceil(selectedList.length / perPage);

  return (
    <div className="space-y-2.5">
      <GradeSwitcher value={gradeFilter} onChange={onGradeFilter} />
      <div className="flex items-center gap-2">
        <span className="text-sm text-[var(--dim)]">
          まなんだ <b className="text-[var(--accent)]">{learnedCount}</b> / {list.length}字
        </span>
        <div
          className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--surface-alt)]"
          role="img"
          aria-label={`${list.length}字中${learnedCount}字を学びました`}
        >
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${list.length ? (learnedCount / list.length) * 100 : 0}%` }}
          />
        </div>
        <button
          type="button"
          aria-label="検索を開く"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((v) => !v)}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-lg ${
            searchOpen || search
              ? "border-[var(--accent)] bg-[var(--surface-alt)]"
              : "border-[var(--border)] bg-[var(--surface)]"
          }`}
        >
          🔍
        </button>
        <button
          type="button"
          aria-pressed={selectMode}
          aria-label="学習ページ用にひらがなを選ぶ"
          onClick={() => onSelectModeChange(!selectMode)}
          className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold ${
            selectMode
              ? "bg-[var(--accent)] text-[var(--on-accent)]"
              : "border-2 border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)]"
          }`}
        >
          📄 選ぶ{selectMode ? `（${selectedKanji.size}）` : ""}
        </button>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5" role="group" aria-label="学習状態で絞り込み">
        {(
          [
            ["all", "全部"],
            ["yet", "まだ"],
            ["done", "まなんだ"],
            ["bc", "B・C"],
            ["none", "未診断"],
          ] as const
        ).map(([f, label]) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold whitespace-nowrap ${
              filter === f
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {(searchOpen || search) && (
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ひらがな・読み・ことばで検索"
          aria-label="ひらがな・読み・ことばで検索"
          autoFocus={searchOpen}
          className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2"
        />
      )}
      {selectMode && (
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5" role="group" aria-label="まとめて選ぶ">
          <span className="shrink-0 text-xs font-bold text-[var(--dim)]">まとめて追加</span>
          {bulkGroups.map((g) => (
            <button
              key={g.label}
              type="button"
              disabled={g.kanjis.length === 0}
              onClick={() => addToSelection(g.kanjis)}
              className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold whitespace-nowrap disabled:opacity-40"
            >
              {g.label}（{g.kanjis.length}）
            </button>
          ))}
          <button
            type="button"
            disabled={selectedKanji.size === 0}
            onClick={() => onSelectedKanjiChange(new Set())}
            className="shrink-0 rounded-full border border-[var(--grade-c)] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[var(--grade-c)] disabled:opacity-40"
          >
            全解除
          </button>
        </div>
      )}

      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
        {filtered.map((k) => {
          const g: Grade = rowsByKanji.get(k.kanji)?.grade ?? "none";
          const learned = learnedByKanji.has(k.kanji);
          const picked = selectedKanji.has(k.kanji);
          const order = picked ? selectedList.indexOf(k.kanji) + 1 : 0;
          return (
            <button
              key={k.kanji}
              type="button"
              onClick={() => (selectMode ? toggleKanji(k.kanji) : onOpenLearn(k.kanji))}
              aria-label={
                selectMode
                  ? `${k.kanji}を${picked ? "選択解除" : "学習ページに選択"}（${GRADE_LABEL[g]}${learned ? "、まなんだ" : ""}）`
                  : `${k.kanji}（${k.meaning}、${GRADE_LABEL[g]}${learned ? "、まなんだ" : ""}）を学ぶ`
              }
              aria-pressed={selectMode ? picked : undefined}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 ${
                selectMode && picked
                  ? "border-[var(--accent)] bg-[var(--surface-alt)] shadow-md"
                  : learned
                    ? "border-[var(--accent)] bg-[var(--surface)]"
                    : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <span className="font-round text-2xl leading-none font-bold">{k.kanji}</span>
              <span
                className="mt-0.5 rounded-full px-1.5 text-[10px] leading-4 font-bold text-white"
                style={{ backgroundColor: GRADE_COLOR[g] }}
              >
                {g === "none" ? "未" : g}
              </span>
              {selectMode && picked && (
                <span
                  className="absolute -top-1.5 -left-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--bandana)] px-1 text-xs font-bold text-white"
                  aria-hidden
                >
                  {order}
                </span>
              )}
              {learned && (
                <span
                  className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-[var(--on-accent)]"
                  aria-hidden
                >
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <p className="rounded-2xl bg-[var(--surface)] p-4 text-center text-[var(--dim)]">
          条件に合うひらがながありません。
        </p>
      )}

      {selectMode && (
        <div className="sticky bottom-above-tabbar z-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="font-round shrink-0 font-bold">
              選択中 {selectedList.length}字
              {selectedList.length > 0 && (
                <span className="text-sm font-normal text-[var(--dim)]">
                  {" "}→ A4・全{pageCount}ページ
                </span>
              )}
            </span>
            <span className="flex-1" />
            <div className="flex shrink-0 gap-1" role="group" aria-label="1ページのひらがなの数">
              {([4, 2, 1] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={perPage === n}
                  aria-label={`1ページ${n}字`}
                  onClick={() => setPerPage(n)}
                  className={`rounded-lg px-2 py-1 text-xs font-bold ${
                    perPage === n
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] text-[var(--dim)]"
                  }`}
                >
                  {n}字
                </button>
              ))}
            </div>
          </div>
          {selectedList.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPrintLearn({
                  title: "ひらがな練習シート",
                  subtitle: "",
                  kanjis: selectedList,
                  perPage,
                  grade: selectedList.some((k) => gradeOfKanji(k) === 2) ? 2 : 1,
                })
              }
              className="mt-2 w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]"
            >
              📄 印刷用学習ページを作る（A4）
            </button>
          )}
        </div>
      )}

    </div>
  );
}
type LearnSection = "words" | "stroke" | "origin";

function LearnSheet({
  kanji,
  row,
  learnedAt,
  onClose,
  onNavigate,
  onGrade,
  onToggleReviewed,
  onToggleLearned,
  onStartTest,
}: {
  kanji: string;
  row: Row | undefined;
  learnedAt: string | undefined;
  onClose: () => void;
  onNavigate: (kanji: string) => void;
  onGrade: (kanji: string, grade: Grade) => void;
  onToggleReviewed: (kanji: string, reviewed: boolean) => void;
  onToggleLearned: (kanji: string, learned: boolean) => void;
  onStartTest: (kanji: string) => void;
}) {
  const info = learnInfo(kanji);
  const grade = gradeOfKanji(kanji);
  const sheet = sheetOfKanji(kanji);
  const gradeList = kanjiListFor(sheet);
  const idx = gradeList.findIndex((k) => k.kanji === kanji);
  const prev = idx > 0 ? gradeList[idx - 1]?.kanji : undefined;
  const next = idx < gradeList.length - 1 ? gradeList[idx + 1]?.kanji : undefined;
  const [section, setSection] = useState<LearnSection>("words");
  const [strokeMode, setStrokeMode] = useState<StrokeMode>("anim");
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [kanji]);

  const readingChips = (list: string[], empty: string) =>
    list.length === 0 ? (
      <span className="text-sm leading-[1.9] text-[var(--dim)]">
        <FuriganaText text={empty} />
      </span>
    ) : (
      <span className="flex flex-wrap gap-1.5">
        {list.map((r) => (
          <span
            key={r}
            className="rounded-full bg-[var(--surface-alt)] px-3 py-1 font-round text-base font-bold"
          >
            {r}
          </span>
        ))}
      </span>
    );

  if (section === "stroke" && strokeMode === "trace") return <TraceScreen kanji={kanji} onBack={() => setStrokeMode("steps")} />;

  return (
    <div
      ref={scrollRef}
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto overscroll-y-contain bg-[var(--bg)] pt-9 pb-safe"
      style={{ height: "100dvh" }}
      role="dialog"
      aria-modal="true"
      aria-label={`${kanji}の基礎学習`}
    >
      <div className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-2 px-3 pt-3">
        <button
          type="button"
          disabled={!prev}
          onClick={() => prev && onNavigate(prev)}
          aria-label={prev ? `前の字「${prev}」へ` : "前の字はありません"}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-bold disabled:opacity-40"
        >
          ◀ {prev ?? <FuriganaText text="前" />}
        </button>
        <span className="flex-1 text-center text-sm leading-[1.9] font-bold text-[var(--dim)]">
          シート{sheetDefOf(sheet).mark} {sheetDefOf(sheet).label} <FuriganaText text="基礎学習" /> {idx + 1} / {gradeList.length}
        </span>
        <button
          type="button"
          disabled={!next}
          onClick={() => next && onNavigate(next)}
          aria-label={next ? `次の字「${next}」へ` : "次の字はありません"}
          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-bold disabled:opacity-40"
        >
          {next ?? <FuriganaText text="次" />} ▶
        </button>
        <button
          type="button"
          aria-label="閉じる"
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] text-lg font-bold"
        >
          ✕
        </button>
      </div>

      <div className="mx-auto w-full max-w-lg shrink-0 px-3 pt-2">
        <div className="flex items-center gap-3">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-1">
            <StrokeSvg kanji={kanji} upto={STROKES[kanji]?.strokes.length ?? 0} showNumbers />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-round text-xl leading-[1.9] font-bold">
              {kanji}
              <span className="ml-2 text-base font-normal text-[var(--dim)]">
                <FuriganaText text={info.meaning} />
              </span>
            </p>
            <p className="mt-0.5 text-sm leading-[1.9]">
              音 <b>{info.on.join("・") || "—"}</b>
              <span className="mx-1.5 text-[var(--dim)]">/</span>
              <FuriganaText text="訓" /> <b>{info.kun.join("・") || "—"}</b>
            </p>
            <p className="mt-1 flex flex-wrap gap-1 text-xs leading-[1.9] font-bold">
              <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5">
                {STROKES[kanji]?.strokes.length ?? 0}
                <FuriganaText text="画" />
              </span>
              <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5">
                <FuriganaText text={`なかま ${info.radical}`} />
              </span>
              <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5">
                <FuriganaText text={info.type} />
              </span>
              {learnedAt && (
                <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[var(--on-accent)]">
                  ✓ まなんだ（{fmtDate(learnedAt)}）
                </span>
              )}
              {row?.grade === "A" &&
                (row.reviewedAt ? (
                  <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[var(--on-accent)]">
                    🎨 AA・<FuriganaText text="ぬりえが塗れる" />（{fmtDate(row.reviewedAt)}）
                  </span>
                ) : (
                  <span className="rounded-full border border-dashed border-[var(--accent)] px-2 py-0.5 text-[var(--accent)]">
                    ✏️ A・<FuriganaText text="まだ塗れない" />
                  </span>
                ))}
            </p>
          </div>
        </div>
        <div className="mt-2 flex items-stretch gap-2">
          <div className="min-w-0 flex-1">
            <GradeButtons size="sm" value={displayGrade(row)} onPick={(g) => onGrade(kanji, g)} />
          </div>
          <button
            type="button"
            aria-pressed={!!learnedAt}
            onClick={() => onToggleLearned(kanji, !learnedAt)}
            className={`shrink-0 rounded-xl px-3 text-sm font-bold ${
              learnedAt
                ? "border-2 border-[var(--accent)] text-[var(--accent)]"
                : "bg-[var(--accent)] text-[var(--on-accent)]"
            }`}
          >
            {learnedAt ? "✓ まなんだ" : "まなんだ！"}
          </button>
        </div>
        {row?.grade === "A" && (
          <div className="mt-2">
            <ReviewedToggle kanji={kanji} row={row} onToggleReviewed={onToggleReviewed} />
          </div>
        )}
      </div>

      <div
        className="mx-auto mt-2 grid w-full max-w-lg shrink-0 grid-cols-3 gap-1 px-3"
        role="tablist"
        aria-label="学習内容の切替"
      >
        {(
          [
            ["words", "よみ・ことば"],
            ["stroke", "書き順"],
            ["origin", "成り立ち・覚え方"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={section === m}
            onClick={() => setSection(m)}
            className={`rounded-full py-2 text-sm font-bold ${
              section === m
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-alt)] text-[var(--dim)]"
            }`}
          >
            <FuriganaText text={label} />
          </button>
        ))}
      </div>

      {section === "stroke" ? (
        <div className="mx-auto flex min-h-[20rem] w-full max-w-lg flex-1 shrink-0 flex-col px-3 pt-2">
          <div
            className="mb-2 grid shrink-0 grid-cols-3 gap-1 rounded-full bg-[var(--surface-alt)] p-1"
            role="tablist"
            aria-label="書き順の表示方法"
          >
            {(
              [
                ["anim", "アニメ"],
                ["steps", "ステップ"],
                ["trace", "指でなぞる"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={strokeMode === m}
                onClick={() => setStrokeMode(m)}
                className={`rounded-full py-2 text-sm font-bold ${
                  strokeMode === m
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "text-[var(--dim)]"
                }`}
              >
                <FuriganaText text={label} />
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 pb-2">
            <StrokePlayer kanji={kanji} mode={strokeMode} onModeChange={setStrokeMode} />
          </div>
        </div>
      ) : (
        <div
          className="mx-auto w-full max-w-lg flex-1 shrink-0 px-3 pt-3 pb-4"
        >
          {section === "words" ? (
            <div className="space-y-3">
              <section className="rounded-3xl bg-[var(--surface)] p-4" aria-label="読み方">
                <h3 className="font-round text-lg leading-[1.9] font-bold">
                  <FuriganaText text="読み方" />
                </h3>
                <p className="mt-2 mb-1 text-sm leading-[1.9] font-bold text-[var(--dim)]">
                  <FuriganaText text="ローマ字" />
                </p>
                {readingChips(info.on, "ローマ字はありません")}
                <p className="mt-3 mb-1 text-sm leading-[1.9] font-bold text-[var(--dim)]">
                  <FuriganaText text="ことば" />
                </p>
                {readingChips(info.kun, "ことばはありません")}
              </section>
              <section className="rounded-3xl bg-[var(--surface)] p-4" aria-label="ことば">
                <h3 className="font-round text-lg leading-[1.9] font-bold">
                  <FuriganaText text="ことば・熟語" />
                </h3>
                <ul className="mt-2 divide-y divide-[var(--border)]">
                  {info.words.map((wd) => (
                    <li key={wd.word} className="flex flex-wrap items-baseline gap-x-3 py-2">
                      <span className="font-round text-2xl leading-[1.9] font-bold">
                        <FuriganaText text={wd.word} />
                      </span>
                      <span className="font-bold text-[var(--bandana)]">{wd.reading}</span>
                      {wd.meaning && (
                        <span className="text-sm leading-[1.9] text-[var(--dim)]">
                          <FuriganaText text={wd.meaning} />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
              <section className="rounded-3xl bg-[var(--surface)] p-4" aria-label="例文">
                <h3 className="font-round text-lg leading-[1.9] font-bold">
                  <FuriganaText text="例文" />
                </h3>
                <ul className="mt-2 space-y-3">
                  {info.examples.map((e) => (
                    <li key={e} className="font-round text-xl leading-[1.9]">
                      <FuriganaText text={e} />
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          ) : (
            <div className="space-y-3">
              <section className="rounded-3xl bg-[var(--surface)] p-4" aria-label="文字の成り立ち">
                <h3 className="font-round text-lg leading-[1.9] font-bold">
                  <FuriganaText text="文字の成り立ち" />
                  <span className="ml-2 rounded-full bg-[var(--surface-alt)] px-2.5 py-0.5 align-middle text-sm">
                    <FuriganaText
                      text={`${info.type}（${ORIGIN_TYPE_NOTE[info.type]}）`}
                    />
                  </span>
                </h3>
                <p className="mt-2 leading-[1.9]">
                  <FuriganaText text={info.origin} />
                </p>
                <p className="mt-3 text-sm leading-[1.9]">
                  <span className="font-bold text-[var(--dim)]">
                    <FuriganaText text="部品：" />
                  </span>
                  <span className="font-round font-bold">
                    <FuriganaText text={info.parts} />
                  </span>
                  <span className="ml-3 font-bold text-[var(--dim)]">
                    <FuriganaText text="なかま：" />
                  </span>
                  <span className="font-round font-bold">
                    <FuriganaText text={info.radical} />
                  </span>
                </p>
              </section>
              <section className="rounded-3xl bg-[var(--surface)] p-4" aria-label="覚え方">
                <h3 className="font-round text-lg leading-[1.9] font-bold">
                  <FuriganaText text="覚え方（しちみ流）" />
                </h3>
                <p className="mt-2 leading-[1.9]">
                  <FuriganaText text={info.memory} />
                </p>
                <p className="mt-2 text-xs leading-[1.9] text-[var(--dim)]">
                  <FuriganaText text="こちらは覚えるための工夫で、成り立ち（事実）とは別のものです。" />
                </p>
              </section>
              {info.similar && (
                <section
                  className="rounded-3xl border-2 border-[var(--grade-b)] bg-[var(--surface)] p-4"
                  aria-label="似た字に注意"
                >
                  <h3 className="font-round text-lg leading-[1.9] font-bold">
                    <FuriganaText text="似た字に注意" />
                  </h3>
                  <p className="mt-1 leading-[1.9]">
                    <FuriganaText text={info.similar} />
                  </p>
                </section>
              )}
              <p className="px-1 text-[11px] leading-[1.9] text-[var(--dim)]">
                <FuriganaText text="読み方は常用ひらがな表の範囲（KANJIDIC／EDRDG と照合）。成り立ちはひらがな辞典で一般に説明される説を子ども向けに短くしたもので、説が分かれる字は「〜といわれている」と書いています。書き順データ：KanjiVG（CC BY-SA 3.0）" />{" "}
                <a
                  className="underline"
                  href="http://kanjivg.tagaini.net"
                  target="_blank"
                  rel="noreferrer"
                >
                  kanjivg.tagaini.net
                </a>
              </p>
            </div>
          )}
        </div>
      )}

      <div className="mx-auto grid w-full max-w-lg shrink-0 grid-cols-2 gap-2 px-3 pt-1 pb-3">
        <button
          type="button"
          onClick={() => {
            setSection("stroke");
            setStrokeMode("trace");
          }}
          className="rounded-full border-2 border-[var(--accent)] py-3 font-bold text-[var(--accent)]"
        >
          ✏️ <FuriganaText text="指でなぞる" />
        </button>
        <button
          type="button"
          onClick={() => onStartTest(kanji)}
          className="rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]"
        >
          📝 この字だけテスト
        </button>
      </div>
    </div>
  );
}

/* ---------- 使い方タブ ---------- */
type ExportData = {
  version: 1;
  rows: Row[];
  learned: { kanji: string; learnedAt: string }[];
  attempts: {
    kanji: string;
    result: "good" | "shaky" | "bad" | "manual";
    gradeAfter: "A" | "B" | "C" | null;
    date: string;
    reviewed?: boolean;
    reviewedOnly?: boolean;
  }[];
};


/* ---------- 学習グラフ（保護者：設定タブ） ----------
   履歴（attempts）から日ごとに集計する。
   ・判定した字数: その日に判定した字（同じ字は1字と数える。復習マークだけの記録は除く）
   ・Aが増えた字数: その日にAへ上がった字（履歴上の前回判定がAでなかった字）
   ・復習ずみが増えた字数: その日に復習ずみが新しく付いた字
     （旧データは「Aの字を書けた」記録から推定する） */
type GraphAttempt = {
  kanji: string;
  result: "good" | "shaky" | "bad" | "manual";
  gradeAfter: "A" | "B" | "C" | null;
  date: string;
  reviewed?: boolean;
  reviewedOnly?: boolean;
};

function LearningGraph({ attempts }: { attempts: GraphAttempt[] }) {
  const [range, setRange] = useState<14 | 30>(14);
  const days = useMemo(() => {
    const perDay = new Map<string, { judged: Set<string>; aUp: Set<string>; reviewed: Set<string> }>();
    const prevGrade = new Map<string, string | null>();
    // attempts は新しい順。古い順にたどって「Aへ上がったか」を判定する
    for (const a of [...attempts].reverse()) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) continue;
      let d = perDay.get(a.date);
      if (!d) { d = { judged: new Set(), aUp: new Set(), reviewed: new Set() }; perDay.set(a.date, d); }
      const prev = prevGrade.get(a.kanji) ?? null;
      if (!a.reviewedOnly) d.judged.add(a.kanji);
      if (a.gradeAfter === "A" && prev !== "A") d.aUp.add(a.kanji);
      if (a.reviewed || (a.reviewed === undefined && a.result === "good" && prev === "A"))
        d.reviewed.add(a.kanji);
      if (a.gradeAfter) prevGrade.set(a.kanji, a.gradeAfter);
    }
    const today = todayStr();
    const latest = [...perDay.keys()].sort().at(-1) ?? today;
    const end = latest > today ? latest : today;
    const out: { date: string; judged: number; aUp: number; reviewed: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const dt = new Date(`${end}T00:00:00`);
      dt.setDate(dt.getDate() - i);
      const p = (n: number) => String(n).padStart(2, "0");
      const key = `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
      const d = perDay.get(key);
      out.push({ date: key, judged: d?.judged.size ?? 0, aUp: d?.aUp.size ?? 0, reviewed: d?.reviewed.size ?? 0 });
    }
    return out;
  }, [attempts, range]);
  const maxVal = Math.max(1, ...days.map((d) => Math.max(d.judged, d.aUp, d.reviewed)));
  const totals = days.reduce(
    (t, d) => ({ judged: t.judged + d.judged, aUp: t.aUp + d.aUp, reviewed: t.reviewed + d.reviewed }),
    { judged: 0, aUp: 0, reviewed: 0 },
  );
  const W = 340, H = 176, L = 26, R = 334, T = 16, B = 146;
  const slot = (R - L) / days.length;
  const x = (i: number) => L + slot * (i + 0.5);
  const y = (v: number) => B - (v / maxVal) * (B - T);
  const line = (key: "aUp" | "reviewed") => days.map((d, i) => `${x(i)},${y(d[key])}`).join(" ");
  const labelEvery = range === 14 ? 2 : 5;
  return (
    <section aria-label="学習グラフ" className="rounded-3xl bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-round text-lg font-bold">📈 学習グラフ</h2>
        <div className="flex gap-1" role="group" aria-label="グラフの期間">
          {([14, 30] as const).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}
              className={`rounded-full px-3 py-1 text-sm font-bold ${range === r ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
              {r}日
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">
        直近{range}日で 判定{totals.judged}字・Aが+{totals.aUp}字・復習ずみが+{totals.reviewed}字
      </p>
      {attempts.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--dim)]">まだ学習の記録がありません。判定するとここにグラフが出ます。</p>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img"
            aria-label={`直近${range}日の学習グラフ。判定${totals.judged}字、Aが${totals.aUp}字増え、復習ずみが${totals.reviewed}字増えました`}>
            {[0, Math.ceil(maxVal / 2), maxVal].map((v) => (
              <g key={v}>
                <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" />
                <text x={L - 4} y={y(v) + 3} textAnchor="end" fontSize="9" fill="var(--dim)">{v}</text>
              </g>
            ))}
            {days.map((d, i) => (
              <g key={d.date}>
                <rect x={x(i) - slot * 0.32} y={y(d.judged)} width={slot * 0.64}
                  height={Math.max(0, B - y(d.judged))} rx="2" fill="var(--accent)" opacity="0.45" />
                {d.judged > 0 && (
                  <text x={x(i)} y={y(d.judged) - 3} textAnchor="middle" fontSize="9" fontWeight="bold" fill="var(--dim)">{d.judged}</text>
                )}
                {(i % labelEvery === 0 || i === days.length - 1) && (
                  <text x={x(i)} y={B + 14} textAnchor="middle" fontSize="9" fill="var(--dim)">
                    {Number(d.date.slice(5, 7))}/{Number(d.date.slice(8, 10))}
                  </text>
                )}
              </g>
            ))}
            <polyline points={line("aUp")} fill="none" stroke="var(--grade-a)" strokeWidth="2.5" strokeLinejoin="round" />
            <polyline points={line("reviewed")} fill="none" stroke="#e08a00" strokeWidth="2.5" strokeLinejoin="round" />
            {days.map((d, i) => (
              <g key={`p-${d.date}`}>
                {d.aUp > 0 && <circle cx={x(i)} cy={y(d.aUp)} r="3" fill="var(--grade-a)" />}
                {d.reviewed > 0 && <circle cx={x(i)} cy={y(d.reviewed)} r="3" fill="#e08a00" />}
              </g>
            ))}
          </svg>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-bold">
            <li><span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" style={{ backgroundColor: "var(--accent)", opacity: 0.45 }} />判定した字数</li>
            <li><span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: "var(--grade-a)" }} />Aが増えた字数</li>
            <li><span aria-hidden className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: "#e08a00" }} />復習ずみが増えた字数</li>
          </ul>
          <ul className="mt-2 space-y-0.5 text-[13px] text-[var(--dim)]">
            {[...days].reverse().filter((d) => d.judged + d.aUp + d.reviewed > 0).slice(0, 5).map((d) => (
              <li key={d.date}>{fmtDate(d.date)}：判定{d.judged}字・A +{d.aUp}字・復習ずみ +{d.reviewed}字</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function SettingsTab({
  rowsByKanji,
  exportData,
  onImport,
  importing,
  onReset,
  resetting,
  initialSyncCode,
  onSyncConsumed,
}: {
  rowsByKanji: Map<string, Row>;
  exportData: ExportData;
  onImport: (data: ExportData) => void;
  importing: boolean;
  onReset: () => void;
  resetting: boolean;
  initialSyncCode?: string | null;
  onSyncConsumed?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [gentleness, setGentleness] = useState<Gentleness>(loadGentleness);
  const [pendingImport, setPendingImport] = useState<ExportData | null>(null);
  const [importError, setImportError] = useState("");

  /* ---------- 同期コード ---------- */
  const [syncCode, setSyncCode] = useState("");
  const [syncQr, setSyncQr] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");
  const [syncError, setSyncError] = useState("");
  const [pasteCode, setPasteCode] = useState("");
  const [pendingSync, setPendingSync] = useState<{
    decoded: DecodedSync;
    merged: SyncData;
    stats: MergeStats;
  } | null>(null);
  const [scanning, setScanning] = useState(false);
  const scanVideoRef = useRef<HTMLVideoElement | null>(null);
  const scanStreamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopScan = () => {
    if (scanTimerRef.current !== null) window.clearInterval(scanTimerRef.current);
    scanTimerRef.current = null;
    scanStreamRef.current?.getTracks().forEach((t) => t.stop());
    scanStreamRef.current = null;
    setScanning(false);
  };
  useEffect(() => stopScan, []);

  const issueSync = async () => {
    setSyncBusy(true);
    setSyncError("");
    setSyncMsg("");
    try {
      const code = await encodeSync(SYNC_APP, exportData, gentleness);
      setSyncCode(code);
      const url =
        location.protocol.startsWith("http")
          ? `${location.origin}${location.pathname}#sync=${encodeURIComponent(code)}`
          : code;
      setSyncQr(await qrDataUrl(url));
    } catch {
      setSyncError("同期コードを作れませんでした。");
    } finally {
      setSyncBusy(false);
    }
  };
  const copySync = async () => {
    try {
      await navigator.clipboard.writeText(syncCode);
      setSyncMsg("同期コードをコピーしました。");
    } catch {
      setSyncError("コピーできませんでした。コードを長押しして選んでください。");
    }
  };
  const shareSync = async () => {
    const url = location.protocol.startsWith("http")
      ? `${location.origin}${location.pathname}#sync=${encodeURIComponent(syncCode)}`
      : syncCode;
    try {
      if (navigator.share) {
        await navigator.share({ title: "同期コード", text: url });
      } else {
        await navigator.clipboard.writeText(url);
        setSyncMsg("引き継ぎ用リンクをコピーしました。");
      }
    } catch {
      /* 共有をキャンセルした場合など */
    }
  };
  const prepareSync = async (input: string) => {
    setSyncBusy(true);
    setSyncError("");
    setSyncMsg("");
    setPendingSync(null);
    try {
      const decoded = await decodeSync(input, SYNC_APP);
      const { data, stats } = mergeSync(exportData, decoded.data);
      setPendingSync({ decoded, merged: data, stats });
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : "同期コードを読み取れませんでした。");
    } finally {
      setSyncBusy(false);
    }
  };
  const applySync = () => {
    if (!pendingSync) return;
    onImport({ version: 1, ...pendingSync.merged });
    const g = pendingSync.decoded.gentleness;
    if (g === "gentle" || g === "normal" || g === "strict") {
      setGentleness(g);
      saveGentleness(g);
    }
    setPendingSync(null);
    setPasteCode("");
    setSyncMsg("取り込みました。判定が合わさっています。");
  };
  // QRの読み取り: iOS SafariにはBarcodeDetectorが無いため、それだけに頼ると
  // カメラ許可があっても「使えない」になってしまう。BarcodeDetectorがあれば使い、
  // 無ければjsQRでカメラ映像（canvas）から読む。
  const decodeQrFromCanvas = async (canvas: HTMLCanvasElement): Promise<string | null> => {
    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (o: { formats: string[] }) => {
          detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]>;
        };
      }
    ).BarcodeDetector;
    if (Detector) {
      try {
        const codes = await new Detector({ formats: ["qr_code"] }).detect(canvas);
        if (codes.length > 0 && codes[0].rawValue) return codes[0].rawValue;
      } catch {
        /* jsQRにフォールバック */
      }
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const found = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
    return found?.data || null;
  };

  const startScan = async () => {
    setSyncError("");
    setSyncMsg("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setSyncError(
        "この開き方ではカメラを使えません。下の「画像からQRを読み取る」か、コードの貼り付けを使ってください。",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      scanStreamRef.current = stream;
      setScanning(true);
      // video要素が描画されるまで待って映像をつなぐ（固定の待ち時間にしない）
      const attach = () => {
        const video = scanVideoRef.current;
        if (!video) {
          if (scanStreamRef.current === stream) window.requestAnimationFrame(attach);
          return;
        }
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      };
      window.requestAnimationFrame(attach);
      const canvas = document.createElement("canvas");
      let decoding = false;
      scanTimerRef.current = window.setInterval(() => {
        const video = scanVideoRef.current;
        if (!video || video.readyState < 2 || decoding) return;
        const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight, 1));
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        decoding = true;
        void decodeQrFromCanvas(canvas)
          .then((text) => {
            if (text) {
              stopScan();
              void prepareSync(text);
            }
          })
          .catch(() => undefined)
          .finally(() => {
            decoding = false;
          });
      }, 250);
    } catch (e) {
      stopScan();
      const name = e instanceof DOMException ? e.name : "";
      setSyncError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "カメラの許可が確認できませんでした。Safariのアドレスバーの「ぁあ」→Webサイトの設定でカメラを許可するか、下の「画像からQRを読み取る」／コード貼り付けを使ってください。"
          : "カメラを起動できませんでした。下の「画像からQRを読み取る」か、コードの貼り付けを使ってください。",
      );
    }
  };

  // カメラが使えないときの代替: QRの写真・スクリーンショット画像から読み取る
  const scanQrImage = async (file: File | undefined) => {
    if (!file) return;
    setSyncError("");
    setSyncMsg("");
    try {
      const bitmap = await createImageBitmap(file).catch(() => null);
      const img = bitmap ?? (await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = URL.createObjectURL(file);
      }));
      const w = "width" in img ? img.width : 0;
      const h = "height" in img ? img.height : 0;
      const scale = Math.min(1, 1600 / Math.max(w, h, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(img as CanvasImageSource, 0, 0, canvas.width, canvas.height);
      const text = await decodeQrFromCanvas(canvas);
      if (!text) {
        setSyncError("画像からQRを読み取れませんでした。QR全体が大きく写った画像を選ぶか、コードを貼り付けてください。");
        return;
      }
      await prepareSync(text);
    } catch {
      setSyncError("画像を読み込めませんでした。別の画像を選ぶか、コードを貼り付けてください。");
    }
  };

  // QR／リンクで開かれた同期コード（#sync=...）を自動で確認表示する
  const initialSyncHandled = useRef(false);
  useEffect(() => {
    if (!initialSyncCode || initialSyncHandled.current) return;
    initialSyncHandled.current = true;
    void prepareSync(initialSyncCode);
    onSyncConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSyncCode]);

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kanji-data-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const onFile = async (file: File | undefined) => {
    setImportError("");
    setPendingImport(null);
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ExportData>;
      if (!Array.isArray(parsed.rows) || !Array.isArray(parsed.learned)) {
        throw new Error("形式が違います");
      }
      setPendingImport({
        version: 1,
        rows: parsed.rows,
        learned: parsed.learned,
        attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      });
    } catch {
      setImportError("このファイルは読み込めませんでした。エクスポートしたJSONを選んでください。");
    }
  };

  return (
    <div className="space-y-4">
      <ProgressSummary rowsByKanji={rowsByKanji} />
      <LearningGraph attempts={exportData.attempts} />

      <section aria-label="同期コード" className="rounded-3xl bg-[var(--surface)] p-4">
        <h2 className="font-round text-lg font-bold">📱 同期コード（別のスマホへ引き継ぎ）</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          判定（AA含む）・履歴・設定をコードにして、別のスマホへ渡せます。サーバーは使いません。
          取り込むときは字ごとに新しい判定を優先して合わせるので、今の判定が消えることはありません。
        </p>
        <button
          type="button"
          disabled={syncBusy}
          onClick={() => void issueSync()}
          className="mt-3 w-full rounded-2xl bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50"
        >
          {syncBusy ? "作っています…" : "同期コードを発行する"}
          <span className="block text-xs font-normal opacity-85">
            判定{exportData.rows.length}件・まなんだ{exportData.learned.length}件
          </span>
        </button>
        {syncCode && (
          <div className="mt-3 space-y-2">
            {syncQr ? (
              <img
                src={syncQr}
                alt="同期コードのQRコード"
                className="mx-auto block w-full max-w-[280px] rounded-2xl border border-[var(--border)] bg-white p-2"
              />
            ) : (
              <p className="text-sm font-bold">
                データが多くてQRに収まりませんでした。下のコードをコピーして渡してください。
              </p>
            )}
            <p className="text-center text-xs text-[var(--dim)]">
              別のスマホのカメラでQRを読むか、下のコードを貼り付けてください
            </p>
            <textarea
              readOnly
              value={syncCode}
              aria-label="同期コード"
              rows={3}
              onFocus={(e) => e.target.select()}
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-2 font-mono text-[11px] break-all"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copySync()}
                className="rounded-2xl border-2 border-[var(--accent)] py-2.5 font-bold text-[var(--accent)]"
              >
                📋 コピー
              </button>
              <button
                type="button"
                onClick={() => void shareSync()}
                className="rounded-2xl border-2 border-[var(--accent)] py-2.5 font-bold text-[var(--accent)]"
              >
                ↗️ 共有
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <label className="block text-sm font-bold" htmlFor="sync-paste">
            別のスマホのコードを取り込む
          </label>
          <textarea
            id="sync-paste"
            value={pasteCode}
            onChange={(e) => setPasteCode(e.target.value)}
            placeholder="ここに同期コードを貼り付け"
            rows={3}
            className="mt-1 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] p-2 font-mono text-[11px] break-all"
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={syncBusy || !pasteCode.trim()}
              onClick={() => void prepareSync(pasteCode)}
              className="rounded-2xl border-2 border-[var(--accent)] py-2.5 font-bold text-[var(--accent)] disabled:opacity-50"
            >
              内容を確認する
            </button>
            <button
              type="button"
              onClick={() => (scanning ? stopScan() : void startScan())}
              className="rounded-2xl border-2 border-[var(--accent)] py-2.5 font-bold text-[var(--accent)]"
            >
              {scanning ? "読み取りをやめる" : "📷 QRを読み取る"}
            </button>
          </div>
          <label className="mt-2 block cursor-pointer rounded-2xl border-2 border-dashed border-[var(--accent)] py-2.5 text-center font-bold text-[var(--accent)]">
            🖼️ 画像からQRを読み取る
            <span className="block text-xs font-normal opacity-80">QRの写真・スクリーンショットでもOK</span>
            <input
              type="file"
              accept="image/*"
              aria-label="QRコードの画像を選ぶ"
              className="sr-only"
              onChange={(e) => {
                void scanQrImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {scanning && (
            <video
              ref={scanVideoRef}
              playsInline
              autoPlay
              muted
              aria-label="QR読み取りカメラ"
              className="mt-2 aspect-square w-full rounded-2xl bg-black object-cover"
            />
          )}
        </div>

        {syncError && (
          <p role="alert" className="mt-2 text-sm font-bold text-[var(--grade-c)]">
            {syncError}
          </p>
        )}
        {syncMsg && (
          <p role="status" className="mt-2 text-sm font-bold text-[var(--accent)]">
            {syncMsg}
          </p>
        )}
        {pendingSync && (
          <div className="mt-3 rounded-2xl bg-[var(--surface-alt)] p-3">
            <p className="text-sm font-bold">
              {pendingSync.decoded.at
                ? `${new Date(pendingSync.decoded.at).toLocaleString("ja-JP")} 発行のコードです。`
                : ""}
              判定{pendingSync.decoded.data.rows.length}件・まなんだ
              {pendingSync.decoded.data.learned.length}件・履歴
              {pendingSync.decoded.data.attempts.length}件を取り込みます。
            </p>
            <p className="mt-1 text-sm">
              合わせ方：新しい字{pendingSync.stats.added}件を追加、判定日が新しい
              {pendingSync.stats.updated}件を更新、今の方が新しい{pendingSync.stats.kept}
              件はそのまま。取り込み後は判定{pendingSync.stats.totalRows}件になります。
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={applySync}
                className="flex-1 rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                取り込む
              </button>
              <button
                type="button"
                onClick={() => setPendingSync(null)}
                className="flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 font-bold"
              >
                やめる
              </button>
            </div>
          </div>
        )}
      </section>

      <section aria-label="判定補助の優しさ" className="rounded-3xl bg-[var(--surface)] p-4">
        <h2 className="font-round text-lg font-bold">判定補助の優しさ</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          練習・再テストの◎△×アドバイスの厳しさです。描いている最中は出ず、描き終えて少し待つと色付きで出ます。
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="優しさの段階">
          {(
            [
              ["gentle", "やさしい", "揺れをかなり許す"],
              ["normal", "ふつう", "ほどほどに指摘"],
              ["strict", "きびしい", "細かく指摘"],
            ] as [Gentleness, string, string][]
          ).map(([value, label, note]) => (
            <button
              key={value}
              type="button"
              aria-pressed={gentleness === value}
              onClick={() => {
                setGentleness(value);
                saveGentleness(value);
              }}
              className={`rounded-2xl px-2 py-2.5 font-bold ${
                gentleness === value
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              {label}
              <span className="block text-xs font-normal opacity-85">{note}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="データ管理" className="rounded-3xl bg-[var(--surface)] p-4">
        <h2 className="font-round text-lg font-bold">データ管理</h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={doExport}
            className="rounded-2xl border-2 border-[var(--accent)] py-3 font-bold text-[var(--accent)]"
          >
            ⬇️ エクスポート
            <span className="block text-xs font-normal opacity-80">判定・履歴をJSON保存</span>
          </button>
          <label className="cursor-pointer rounded-2xl border-2 border-[var(--accent)] py-3 text-center font-bold text-[var(--accent)]">
            ⬆️ インポート
            <span className="block text-xs font-normal opacity-80">JSONから復元</span>
            <input
              type="file"
              accept="application/json,.json"
              aria-label="インポートするJSONファイル"
              className="sr-only"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </label>
        </div>
        {importError && (
          <p role="alert" className="mt-2 text-sm font-bold text-[var(--grade-c)]">
            {importError}
          </p>
        )}
        {pendingImport && (
          <div className="mt-3 rounded-2xl bg-[var(--surface-alt)] p-3">
            <p className="text-sm font-bold">
              判定{pendingImport.rows.length}件・まなんだ{pendingImport.learned.length}件・履歴
              {pendingImport.attempts.length}件で、今のデータを置き換えます。よろしいですか？
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => {
                  onImport(pendingImport);
                  setPendingImport(null);
                }}
                className="flex-1 rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
              >
                置き換える
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 font-bold"
              >
                やめる
              </button>
            </div>
          </div>
        )}
      </section>

      <details className="rounded-3xl bg-[var(--surface)] p-4">
        <summary className="font-round cursor-pointer text-lg font-bold">
          使い方・間隔のルール
        </summary>
        <div className="mt-3 space-y-4">
      <section>
        <h2 className="font-round text-xl font-bold">使い方</h2>
        <ol className="mt-2 list-decimal space-y-2 pl-5">
          <li>
            <b>子どもモードと保護者モード</b>：アプリを開くと子どもモード（ホームとぬりえだけ）から始まります。ホームの大きな「きょうの れんしゅう」ボタンで、その日にやる分（期限が来たB/C＋AAチャンスのA、最大12字）が自動で出ます。保護者モードのタブは「チェック／まなぶ／再テスト／印刷／設定」の5つで、画面右上の「おうちの人」ボタン（かけ算チェックあり）から入ります。子どもモードの「書けた！」は、答えを見る前に判定補助で◎が付いたときだけ記録されます。B/Cは、答えを見たあと「けす」で消して正しくなぞる練習（判定補助◎か△）が終わるまで選べません。保護者モードの判定入力はいつでも記録できます。日ごとの学習量は設定タブの学習グラフで見られます。保護者モードからも右上のボタンで子どもモードに戻れます。
          </li>
          <li>
            <b>シートを切り替える</b>：ひらがなは①あ行・か行・さ行（15字）②た行・な行・は行（15字）③ま行・や行・ら行・わ行（16字）④濁音・半濁音（25字）の4シートに分かれています。子どもホーム・チェック・まなぶ・再テストの各画面上部でシートを切り替えられます。進み具合は設定タブに出ます。<br /><b>診断を記録する</b>：子どもホーム・チェックタブ・印刷タブの「🎲 ランダム診断」で、未診断の字からランダムに10問出ます。答えを見てA（すぐ書ける）/B（あやしい）/C（思い出せない）を押すと、そのまま判定に反映されます。未診断がなくなると、B/Cの字からランダムに出ます。チェックタブの「診断シート」で、シートごとの結果をまとめて入力することもできます。
          </li>
          <li>
            <b>基礎学習（まなぶタブ）</b>：全71字（シート①〜④）すべてについて、ローマ字・ことば、
            ことば、例文、書き順アニメ・ステップ・指なぞり、文字の成り立ち
            、しちみ流の覚え方が見られます。
            成り立ちや覚え方など、漢字にはフリガナが付いています。
            学んだら「まなんだ！」で学習日を記録でき（判定とは別管理）、その場で判定の変更や
            「この字だけテスト」もできます。前の字／次の字で順に進められます。
            「学習ページ用にひらがなを選ぶ」でひらがなをいくつか選ぶと（B/Cだけ・まだ学んでいない字などの
            一括選択も可）、選んだ字だけの印刷用学習ページ（A4、1ページに4字／2字／1字）も作れます。
          </li>
          <li>
            <b>B/Cだけ再テスト</b>：再テストタブの設定で、短い文章をひらがなで出し、○のところのひらがなを書く問題を出します。印刷シートの答えは各ページの下に小さく付き、山おりに折ると隠れます。
            画面のマスに指で直接書けます（「けす」「ひとつもどす」あり）。問題文・書くマス・判定ボタンまでスクロールなしの1画面に収まるので、書く場所とスクロールが競合しません。答えを見ると正しい字が重なって比べられます。
            A4印刷シートでもOK。1回5〜10字、5〜10分が目安です。
          </li>
          <li>
            <b>ぬりえ（シート①〜③／④）</b>：子どもモードのぬりえ画面上部で切り替えられます。シート①〜③はうさぎの「みみ」の46ピース（清音46字）、シート④はねこの「まる」の25ピース（濁音・半濁音25字）で、耳・顔・体・足などのパーツに分かれていますで、どちらも1ピースにひらがなが1字ずつ入っています。原画印刷も表示中の種類のものが出ます。
            Aになった字はピースのひらがなが濃くなり（なぞり完了）、Aのあと復習できた字は色の丸と同じ色で塗られます。
            復習の記録は「復習ずみ」マークで管理します。チェックタブの一覧（🎨＝復習ずみ、フィルター「A・復習まだ／A・復習ずみ」付き）・ひらがなの詳細・まなぶページからタップでマーク／解除でき、
            再テストにAを混ぜて書けた場合も自動でマークが付きます（書けなかったら判定が下がり、マークも外れます）。
            ページを開くと、前回見たときから進んだピースを色鉛筆が塗っていくアニメーションが見られます（タップでとばせます。「もういちど見る」で再生もできます）。
            判定がB/Cに下がると、そのピースは元の状態に戻ります。
          </li>
          <li>
            <b>印刷する</b>：印刷の入口は、子どもモードのホーム「きょうの れんしゅうを いんさつ」とぬりえページ「げんがを いんさつ」、保護者モードの印刷タブ（今日の練習シート・追加テスト・ひらがな練習シート・ぬりえ原画）にあります。「印刷用シートを作る」を押すと、A4縦（210×297mm）実寸のプレビューが出ます（画面では縮小表示）。
            <b>「PDFを保存・共有」</b>でA4のPDFを作り、iPhoneの共有から「プリント」（AirPrint）やファイル保存ができます。
            パソコンでは「印刷する」から、用紙A4・倍率100%・余白なしで印刷してください。書くマスは約22〜25mm四方、答えは最後のページに分かれています。
          </li>
          <li>
            <b>選んだ字だけの追加テスト</b>：チェックタブの「追加テスト用にひらがなを選ぶ」でひらがなをタップして選ぶと（B/Cだけ・今日やる字・判定別の一括選択も可）、
            その字だけの印刷用テストを作れます。1ページ8/12/16問、同じ字を文章を変えて2回出す設定、シャッフルのオン・オフが選べます。
          </li>
          <li>
            <b>書けなかったら</b>：その場で書き順アニメ・ステップを見て、薄い見本と番号の上を指でなぞって思い出します（次の1画が赤く光ります）。
            ひらがなの詳細画面の「指でなぞる」からもいつでも練習できます。その日はそこで終了。同じ字は明日また出ます。
          </li>
          <li>
            <b>結果を記録する</b>：「書けた／あやしい／書けなかった」を押すと、判定と次回再会日が自動更新されます。答えを見たときに出る◎△×とアドバイスは、書き順データと照合した判定補助です（画数の過不足・順番・向き・止めはねはらい等）。子どもの字の揺れで外れることもあるので、最終判定は保護者が押してください。
          </li>
          <li>
            <b>チェック画面の見方</b>：ひらがなをタップすると下の細いバーで判定できます（判定したら次の字へ進む設定は⏭ボタン）。判定はAA／A／B／C／未から選べます（AA＝期間をあけても書けた・ぬりえが塗れる／赤い点＝復習の期限）。フィルターは横スクロール、検索は🔍、追加テスト用の選択は「📄 選ぶ」から。まなぶ画面も同じ操作です。成り立ちは、もとの漢字をくずしてできたことを子ども向けに短くしたものです。
          </li>
          <li>
            <b>間隔を空けて再会</b>：子どもホームの「きょうの れんしゅう」に再会日が来たB/Cが出ます。書けるようになるほど間隔が広がります。
          </li>
        </ol>
      </section>

      <section>
        <h2 className="font-round text-lg font-bold">間隔のルール</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
          <li>書けなかった → <b>C</b>、明日再会（連続正解はリセット）</li>
          <li>あやしい → <b>B</b>、2日後に再会（リセット）</li>
          <li>書けた → 連続正解+1。1回目はBのまま3日後、<b>2回連続でAに昇格</b>して7日後、3回目は14日後、4回目以降は30日後</li>
          <li>手動チェック：AAは30日後、Aは14日後、Bは2日後、Cは翌日に再会日を設定します（詳細画面で日付の変更もできます）</li>
        </ul>
        <p className="mt-2 text-sm text-[var(--dim)]">
          同じ日に何度も繰り返すより、思い出そうと頑張る → ダメなら確認してなぞる → その日は終えて翌日以降に再挑戦、が記憶に効きます。
        </p>
      </section>

      <section>
        <h2 className="font-round text-lg font-bold">書き順について</h2>
        <p className="mt-1 text-[15px]">
          各ひらがなの詳細画面で、1画ずつ増えるステップ表示・アニメーション再生・番号付きなぞり練習ができます。こちらもスクロールなしの1画面で、操作ボタンは常に画面下部にあります（ステップ図は横に並びます）。
          書き順データは KanjiVG（CC BY-SA 3.0 ライセンス）を使用しています。
        </p>
        <a
          className="mt-1 inline-block font-bold text-[var(--accent)] underline"
          href="http://kanjivg.tagaini.net"
          target="_blank"
          rel="noreferrer"
        >
          KanjiVG 公式サイト
        </a>
      </section>
        </div>
      </details>

      <section className="rounded-3xl border border-[var(--grade-c)] bg-[var(--surface)] p-4">
        <h2 className="font-round text-lg font-bold">データのリセット</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">
          判定・メモ・履歴・「まなんだ」記録をすべて消して、全71字（シート①〜④）すべてを未診断に戻します。元に戻せません。
        </p>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mt-3 rounded-full border-2 border-[var(--grade-c)] px-5 py-2.5 font-bold text-[var(--grade-c)]"
          >
            リセットする…
          </button>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={resetting}
              onClick={onReset}
              className="rounded-full bg-[var(--grade-c)] px-5 py-2.5 font-bold text-white disabled:opacity-50"
            >
              本当に全部消す
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold"
            >
              やめる
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------- App ---------- */
type Tab = "home" | "check" | "learn" | "coloring" | "retest" | "print" | "settings";

export function App() {
  const queryClient = useQueryClient();
  const today = todayStr();
  const [tab, setTab] = useState<Tab>("home");
  // 子どもモード（ホーム＋ぬりえ）／保護者モード（全タブ）。起動時は毎回子どもモードから
  const [mode, setMode] = useState<"child" | "parent">("child");
  const [initialSyncCode, setInitialSyncCode] = useState<string | null>(null);
  useEffect(() => {
    const m = location.hash.match(/[#?&]sync=([^&]+)/);
    if (m) {
      try {
        setInitialSyncCode(decodeURIComponent(m[1]));
      } catch {
        setInitialSyncCode(m[1]);
      }
      setMode("parent");
      setTab("settings");
    }
  }, []);
  const [parentConfirm, setParentConfirm] = useState<null | "sheet">(null);
  const [showParentConfirm, setShowParentConfirm] = useState(false);
  // 保護者モードの簡単なロック（かけ算チェック）。子どもが誤って開かないため。
  const [parentGate, setParentGate] = useState({ a: 7, b: 8 });
  const [parentAnswer, setParentAnswer] = useState("");
  const [parentGateError, setParentGateError] = useState("");
  const [coloringGrade, setColoringGrade] = useState<1 | 2>(1);
  // シート切り替えはタブをまたいで保持する（既定はシート①）
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>(1);
  const [detailKanji, setDetailKanji] = useState<string | null>(null);
  const [learnKanji, setLearnKanji] = useState<string | null>(null);
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);
  const [learnPrintJob, setLearnPrintJob] = useState<LearnPrintJob | null>(null);
  const [coloringPrint, setColoringPrint] = useState<1 | 2 | null>(null);
  // 追加テストの選択はタブや印刷プレビューを離れても保持する
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKanji, setSelectedKanji] = useState<Set<string>>(new Set());
  // 学習ページ用の選択は追加テスト用とは別に保持する（画面を離れても残る）
  const [learnSelectMode, setLearnSelectMode] = useState(false);
  const [learnSelectedKanji, setLearnSelectedKanji] = useState<Set<string>>(new Set());
  const [customStart, setCustomStart] = useState<{
    questions: Question[];
    nonce: number;
    random?: RandomDiagnosisStart;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [checkMode, setCheckMode] = useState<{ mode: "grid" | "sheet"; nonce: number }>({
    mode: "grid",
    nonce: 0,
  });
  const [autoStart, setAutoStart] = useState<{ source: "due" | "bc"; nonce: number } | null>(null);
  const [retestActive, setRetestActive] = useState(false);

  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const onError = () => setNotice("保存できませんでした。通信を確認してもう一度お試しください。");

  const setGrade = useMutation({
    mutationFn: (args: { kanji: string; grade: Grade }) =>
      api.setGrade({ ...args, today }),
    onError,
    onSettled: invalidate,
  });
  const setGrades = useMutation({
    mutationFn: (items: { kanji: string; grade: Grade }[]) =>
      api.setGrades({ items, today }),
    onSuccess: () => setNotice("診断シートを保存しました。"),
    onError,
    onSettled: invalidate,
  });
  const updateMemo = useMutation({
    mutationFn: (args: { kanji: string; memo: string; nextDue: string | null }) =>
      api.updateMemo({ ...args, today }),
    onSuccess: () => setNotice("メモを保存しました。"),
    onError,
    onSettled: invalidate,
  });
  const recordResult = useMutation({
    mutationFn: (args: { kanji: string; result: Result }) =>
      api.recordResult({ ...args, today }),
    onError,
    onSettled: invalidate,
  });
  const setReviewed = useMutation({
    mutationFn: (args: { kanji: string; reviewed: boolean }) =>
      api.setReviewed({ ...args, today }),
    onSuccess: (data, args) =>
      setNotice(
        args.reviewed
          ? `「${args.kanji}」をAAにしました。ぬりえが塗れるよ🎨`
          : `「${args.kanji}」をAに戻しました。`,
      ),
    onError,
    onSettled: invalidate,
  });
  const setLearned = useMutation({
    mutationFn: (args: { kanji: string; learned: boolean }) =>
      api.setLearned({ ...args, today }),
    onError,
    onSettled: invalidate,
  });
  const importData = useMutation({
    mutationFn: (data: ExportData) => api.importData({ confirm: true, ...data }),
    onSuccess: () => setNotice("データをインポートしました。"),
    onError,
    onSettled: invalidate,
  });
  const resetAll = useMutation({
    mutationFn: () => api.resetAll({ confirm: true }),
    onSuccess: () => setNotice("すべての記録をリセットしました。"),
    onError,
    onSettled: invalidate,
  });

  const rowsByKanji = useMemo(
    () => new Map((state.data?.rows ?? []).map((r) => [r.kanji, r])),
    [state.data],
  );
  const attempts = state.data?.attempts ?? [];
  const learnedByKanji = useMemo(
    () => new Map((state.data?.learned ?? []).map((l) => [l.kanji, l.learnedAt])),
    [state.data],
  );

  const goSheet = () => {
    setCheckMode((c) => ({ mode: "sheet", nonce: c.nonce + 1 }));
    setTab("check");
  };

  const tabs: { id: Tab; label: string; icon: string }[] =
    mode === "child"
      ? [
          { id: "home", label: "ホーム", icon: "🏠" },
          { id: "coloring", label: "ぬりえ", icon: "🎨" },
        ]
      : [
          { id: "check", label: "チェック", icon: "✏️" },
          { id: "learn", label: "まなぶ", icon: "📖" },
          { id: "retest", label: "再テスト", icon: "📝" },
          { id: "print", label: "印刷", icon: "🖨️" },
          { id: "settings", label: "設定", icon: "⚙️" },
        ];

  const openParentConfirm = (action: null | "sheet") => {
    setParentConfirm(action);
    setParentGate({ a: 6 + Math.floor(Math.random() * 4), b: 6 + Math.floor(Math.random() * 4) });
    setParentAnswer("");
    setParentGateError("");
    setShowParentConfirm(true);
  };
  const enterParentMode = () => {
    if (Number(parentAnswer) !== parentGate.a * parentGate.b) {
      setParentGateError("ちがうよ。おうちの人に きいてね。");
      return;
    }
    setShowParentConfirm(false);
    setMode("parent");
    if (parentConfirm === "sheet") goSheet();
    else setTab("check");
    setParentConfirm(null);
  };
  const enterChildMode = () => {
    setMode("child");
    setPrintJob(null);
    setLearnPrintJob(null);
    setColoringPrint(null);
    setTab("home");
  };

  // 再テスト出題中は下タブと余白をなくし、1画面に収める
  const immersive =
    retestActive &&
    tab === "retest" &&
    !printJob &&
    !learnPrintJob &&
    !coloringPrint;

  return (
    <div className="app-root bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className={`app-main ${immersive ? "app-main-immersive mx-auto w-full" : "mx-auto w-full max-w-3xl px-4 pt-3 pb-safe-offset-17"}`}>
        {!immersive && !printJob && !learnPrintJob && !coloringPrint && (
          <div className="app-header flex items-center justify-between pb-3 print:hidden">
            <span className="text-sm font-bold text-[var(--dim)]">
              {mode === "child" ? `🐾 ${fmtDate(today)}` : "👨‍👩‍👧 保護者モード"}
            </span>
            {mode === "child" ? (
              <button
                type="button"
                onClick={() => openParentConfirm(null)}
                aria-label="保護者モードを開く"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-[13px] font-bold text-[var(--dim)]"
              >
                おうちの人
              </button>
            ) : (
              <button
                type="button"
                onClick={enterChildMode}
                aria-label="子どもモードに戻る"
                className="rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-3.5 py-1.5 text-[13px] font-bold text-[var(--accent)]"
              >
                🏠 子どもモードにもどる
              </button>
            )}
          </div>
        )}
        {notice && !immersive && (
          <div
            role="status"
            className="mb-3 flex items-center justify-between rounded-2xl bg-[var(--surface-alt)] px-4 py-2.5 text-sm font-bold print:hidden"
          >
            <span>{notice}</span>
            <button type="button" aria-label="お知らせを閉じる" onClick={() => setNotice("")} className="px-2 text-base">
              ✕
            </button>
          </div>
        )}

        {state.isPending ? (
          <p className="py-16 text-center text-[var(--dim)]">読み込んでいます…</p>
        ) : state.error ? (
          <div className="py-16 text-center">
            <p className="font-bold">データを読み込めませんでした。</p>
            <button
              type="button"
              onClick={() => state.refetch()}
              className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]"
            >
              もう一度読み込む
            </button>
          </div>
        ) : learnPrintJob ? (
          <LearnPrintSheet
            job={learnPrintJob}
            today={today}
            onBack={() => setLearnPrintJob(null)}
          />
        ) : coloringPrint ? (
          <ColoringPrintSheet grade={coloringPrint} today={today} onBack={() => setColoringPrint(null)} />
        ) : printJob ? (
          <PrintSheet job={printJob} today={today} onBack={() => setPrintJob(null)} />
        ) : tab === "home" && mode === "child" ? (
          <KidHome
            rowsByKanji={rowsByKanji}
            today={today}
            gradeFilter={gradeFilter}
            onGradeFilter={setGradeFilter}
            onStartPractice={(kanjis) => {
              setCustomStart((c) => ({
                questions: makeQuestions(kanjis),
                nonce: (c?.nonce ?? 0) + 1,
              }));
              setTab("retest");
            }}
            onPrintPractice={(kanjis) => {
              const qs = makeQuestions(kanjis);
              setPrintJob({
                title: "きょうの れんしゅう",
                subtitle: `○の ところの ひらがなを 書こう。全${qs.length}問。`,
                questions: qs,
                perPage: qs.length <= 8 ? 8 : qs.length <= 12 ? 12 : 16,
              });
            }}
            onGoColoring={(g) => {
              setColoringGrade(g);
              setTab("coloring");
            }}
            onStartRandom={(start) => {
              setCustomStart((c) => ({
                questions: start.questions,
                nonce: (c?.nonce ?? 0) + 1,
                random: start,
              }));
              setTab("retest");
            }}
          />
        ) : tab === "check" ? (
          <CheckTab
            rowsByKanji={rowsByKanji}
            today={today}
            gradeFilter={gradeFilter}
            onGradeFilter={setGradeFilter}
            initialMode={checkMode.mode}
            modeNonce={checkMode.nonce}
            onGrade={(kanji, grade) => setGrade.mutate({ kanji, grade })}
            onToggleReviewed={(kanji, reviewed) => setReviewed.mutate({ kanji, reviewed })}
            onSaveSheet={(items) => setGrades.mutate(items)}
            onOpenDetail={setDetailKanji}
            saving={setGrades.isPending}
            selectMode={selectMode}
            onSelectModeChange={setSelectMode}
            selectedKanji={selectedKanji}
            onSelectedKanjiChange={setSelectedKanji}
            onPrintCustom={setPrintJob}
            onStartCustom={(questions) => {
              setCustomStart((c) => ({ questions, nonce: (c?.nonce ?? 0) + 1 }));
              setTab("retest");
            }}
            onStartRandom={(start) => {
              setCustomStart((c) => ({
                questions: start.questions,
                nonce: (c?.nonce ?? 0) + 1,
                random: start,
              }));
              setTab("retest");
            }}
          />
        ) : tab === "learn" ? (
          <LearnTab
            rowsByKanji={rowsByKanji}
            learnedByKanji={learnedByKanji}
            gradeFilter={gradeFilter}
            onGradeFilter={setGradeFilter}
            onOpenLearn={setLearnKanji}
            selectMode={learnSelectMode}
            onSelectModeChange={setLearnSelectMode}
            selectedKanji={learnSelectedKanji}
            onSelectedKanjiChange={setLearnSelectedKanji}
            onPrintLearn={setLearnPrintJob}
          />
        ) : tab === "coloring" ? (
          <ColoringTab
            rowsByKanji={rowsByKanji}
            attempts={attempts}
            onPrintOriginal={(g) => setColoringPrint(g)}
            grade={coloringGrade}
            onGradeChange={setColoringGrade}
          />
        ) : tab === "print" && mode === "parent" ? (
            <PrintTab
              rowsByKanji={rowsByKanji}
              today={today}
              gradeFilter={gradeFilter}
              onPrintColoring={(g) => setColoringPrint(g)}
              onPrintToday={(kanjis) => {
                const qs = makeQuestions(kanjis);
                setPrintJob({
                  title: "きょうの れんしゅう",
                  subtitle: `○の ところの ひらがなを 書こう。全${qs.length}問。`,
                  questions: qs,
                  perPage: qs.length <= 8 ? 8 : qs.length <= 12 ? 12 : 16,
                });
              }}
              onGoCheckSelect={() => {
                setCheckMode((c) => ({ mode: "grid", nonce: c.nonce + 1 }));
                setSelectMode(true);
                setTab("check");
              }}
              onGoLearnSelect={() => {
                setLearnSelectMode(true);
                setTab("learn");
              }}
            />
        ) : tab === "retest" ? (
          <RetestTab
            rowsByKanji={rowsByKanji}
            today={today}
            gradeFilter={gradeFilter}
            onGradeFilter={setGradeFilter}
            autoStart={autoStart}
            customStart={customStart}
            recording={recordResult.isPending || setGrade.isPending}
            onRecord={(kanji, result, done) =>
              recordResult.mutate(
                { kanji, result },
                { onSuccess: (data) => done(data.row) },
              )
            }
            onDiagnose={(kanji, grade, done) =>
              setGrade.mutate(
                {
                  kanji,
                  grade:
                    grade === "A" &&
                    rowsByKanji.get(kanji)?.grade === "A" &&
                    (rowsByKanji.get(kanji)?.reviewedAt ||
                      !rowsByKanji.get(kanji)?.lastChecked ||
                      (rowsByKanji.get(kanji)?.lastChecked ?? "") < today)
                      ? "AA"
                      : grade,
                },
                {
                  onSuccess: (data) => {
                    if (data.row) done(data.row);
                  },
                },
              )
            }
            onPrint={setPrintJob}
            onOpenDetail={setDetailKanji}
            onSessionChange={setRetestActive}
            kidMode={mode === "child"}
            onExitHome={() => setTab("home")}
            onGoColoring={() => setTab("coloring")}
            onAutoStartConsumed={() => setAutoStart(null)}
            onCustomStartConsumed={() => setCustomStart(null)}
          />
        ) : (
          <SettingsTab
            rowsByKanji={rowsByKanji}
            exportData={{
              version: 1,
              rows: state.data?.rows ?? [],
              learned: state.data?.learned ?? [],
              attempts: attempts.map(({ kanji, result, gradeAfter, date, reviewed, reviewedOnly }) => ({
                kanji,
                result,
                gradeAfter,
                date,
                reviewed,
                reviewedOnly,
              })),
            }}
            onImport={(data) => importData.mutate(data)}
            importing={importData.isPending}
            onReset={() => resetAll.mutate()}
            resetting={resetAll.isPending}
            initialSyncCode={initialSyncCode}
            onSyncConsumed={() => {
              setInitialSyncCode(null);
              history.replaceState(null, "", location.pathname + location.search);
            }}
          />
        )}
      </main>

      {!immersive && (
      <nav
        aria-label="メインタブ"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] pb-safe print:hidden"
      >
        <div
          className={`mx-auto grid max-w-3xl ${mode === "child" ? "grid-cols-2" : "grid-cols-5"}`}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id && !printJob && !learnPrintJob && !coloringPrint ? "page" : undefined}
              onClick={() => {
                setPrintJob(null);
                setLearnPrintJob(null);
                setColoringPrint(null);
                setTab(t.id);
              }}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-sm font-bold ${
                tab === t.id && !printJob && !learnPrintJob && !coloringPrint
                  ? "text-[var(--accent)]"
                  : "text-[var(--dim)]"
              }`}
            >
              <span className="text-xl leading-none" aria-hidden>
                {t.icon}
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      )}

      {showParentConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 pb-safe-offset-6 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="保護者モードの確認"
        >
          <div className="max-h-[calc(100svh-3rem)] w-full max-w-sm overflow-y-auto rounded-3xl bg-[var(--surface)] p-5 shadow-xl">
            <h2 className="font-round text-xl font-bold">おうちの人用だよ</h2>
            <p className="mt-2 text-[15px] text-[var(--dim)]">
              {parentConfirm === "sheet"
                ? "あたらしい字の診断シート入力は、保護者モードで開きます。"
                : "チェック・まなぶ・印刷・データ管理は、保護者モードにあります。"}
            </p>
            <label className="mt-4 block text-sm font-bold" htmlFor="parent-gate-answer">
              おうちの人チェック：{parentGate.a} × {parentGate.b} ＝ ?
            </label>
            <input
              id="parent-gate-answer"
              value={parentAnswer}
              onChange={(e) => { setParentAnswer(e.target.value.replace(/[^0-9]/g, "")); setParentGateError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") enterParentMode(); }}
              inputMode="numeric"
              autoComplete="off"
              aria-label="かけ算チェックの答え"
              className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-lg font-bold"
            />
            {parentGateError && <p className="mt-1.5 text-sm font-bold text-[var(--grade-c)]" role="alert">{parentGateError}</p>}
            <button
              type="button"
              onClick={enterParentMode}
              className="mt-4 w-full rounded-full bg-[var(--accent)] py-3.5 font-bold text-[var(--on-accent)]"
            >
              保護者モードをひらく
            </button>
            <button
              type="button"
              onClick={() => {
                setShowParentConfirm(false);
                setParentConfirm(null);
              }}
              className="mt-2 w-full rounded-full border border-[var(--border)] py-3 font-bold"
            >
              やめる
            </button>
          </div>
        </div>
      )}

      {detailKanji && (
        <FuriganaKnownContext.Provider
          value={knownSetForGrade(gradeOfKanji(detailKanji))}
        >
        <DetailSheet
          key={detailKanji}
          kanji={detailKanji}
          row={rowsByKanji.get(detailKanji)}
          attempts={attempts}
          onClose={() => setDetailKanji(null)}
          onGrade={(kanji, grade) => setGrade.mutate({ kanji, grade })}
          onToggleReviewed={(kanji, reviewed) => setReviewed.mutate({ kanji, reviewed })}
          onSaveMemo={(kanji, memo, nextDue) => updateMemo.mutate({ kanji, memo, nextDue })}
          saving={updateMemo.isPending}
          onOpenLearn={(kanji) => {
            setDetailKanji(null);
            setLearnKanji(kanji);
          }}
        />
        </FuriganaKnownContext.Provider>
      )}

      {learnKanji && (
        <FuriganaKnownContext.Provider
          value={knownSetForGrade(gradeOfKanji(learnKanji))}
        >
        <LearnSheet
          kanji={learnKanji}
          row={rowsByKanji.get(learnKanji)}
          learnedAt={learnedByKanji.get(learnKanji)}
          onClose={() => setLearnKanji(null)}
          onNavigate={setLearnKanji}
          onGrade={(kanji, grade) => setGrade.mutate({ kanji, grade })}
          onToggleReviewed={(kanji, reviewed) => setReviewed.mutate({ kanji, reviewed })}
          onToggleLearned={(kanji, learned) => setLearned.mutate({ kanji, learned })}
          onStartTest={(kanji) => {
            setLearnKanji(null);
            setCustomStart((c) => ({
              questions: makeRepeatedQuestions([kanji], 2, true),
              nonce: (c?.nonce ?? 0) + 1,
            }));
            setTab("retest");
          }}
        />
        </FuriganaKnownContext.Provider>
      )}
    </div>
  );
}
