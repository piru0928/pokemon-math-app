import { useEffect, useMemo, useState } from "react";
import campImage from "./assets/camp-image";
import { learnInfoAll as learnInfo, knownSetForGrade, GRADE1_SET } from "./kanji-all";
import { tokenizeFurigana, wordRubyText } from "./furigana";
import { originDiagram, type Prim } from "./origin-diagrams";
import strokesJson from "./kanji-strokes.json";
import {
COLORING_DECO,
COLORING_PIECES,
COLORING_VIEWBOX,
PIECE_COLORS,
type ColoringPiece,
type PieceColor,
} from "./coloring-data";
import {
COLORING2_DECO,
COLORING2_PIECES,
COLORING2_VIEWBOX,
} from "./coloring-data2";

const STROKES = strokesJson as unknown as Record<
  string,
  { strokes: string[]; numbers: [number, number][] }
>;

/* ---------- A4印刷シート ----------
   プレビューはA4縦（210×297mm）の比率そのままで表示し、中の寸法は
   コンテナ幅基準の cqw で mm 換算するので、画面では縮小表示でも
   印刷時は実寸（書くマス約22〜25mm）になる。PDF保存は同じ寸法設計を
   canvas に描いて A4 のPDFファイルにする（端末の印刷ダイアログが
   開けない環境でも、PDFから確実にA4で印刷できる）。 */

export interface Question {
  kanji: string;
  text: string;
  hint: string;
}

export type PerPage = 8 | 12 | 16;

export interface PrintJob {
  title: string;
  subtitle: string;
  questions: Question[];
  perPage: PerPage;
}

export type LearnPerPage = 1 | 2 | 4;

/** 学習ページ印刷: 選んだカタカナだけを、1ページに4字（既定）／2字／1字で出す */
export interface LearnPrintJob {
  title: string;
  subtitle: string;
  kanjis: string[];
  perPage: LearnPerPage;
  /** フリガナ基準の学年（この学年までに習うひらがなには振らない） */
  grade?: 1 | 2;
}

/** 学習シートのフリガナ基準（プレビュー描画とPDF生成の前に設定する） */
let printKnown: Set<string> = GRADE1_SET;

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 12;
const HEADER_H = 22;
const GRID_TOP = MARGIN + HEADER_H + 4; // 38mm
const GRID_BOTTOM = PAGE_H - MARGIN - 8; // フッター分を除く 277mm
/* 答えは問題ページの下部に小さく付け、山折りで裏に折ると見えなくなる。
   折り線の上にはイラスト帯＋余白を置き、折っても問題に重ならない。 */
const FOLD_LINE_H = 5; // 折り線の行
function answerCols(perPage: PerPage): number {
  return perPage === 16 ? 8 : 4;
}
function answerAreaH(perPage: PerPage): number {
  return 7 + Math.ceil(perPage / answerCols(perPage)) * 7; // 「こたえ」見出し＋答え
}
/* イラスト帯の高さは、折り線から下（答え欄＋下余白）を折り返したときの
   長さ分だけ確保する。折っても帯の範囲に収まり、問題に重ならない。 */
function foldBandH(perPage: PerPage): number {
  return answerAreaH(perPage) + FOLD_LINE_H / 2 + MARGIN;
}
function foldReserveH(perPage: PerPage): number {
  return foldBandH(perPage) + FOLD_LINE_H + answerAreaH(perPage);
}

const LAYOUT: Record<PerPage, { rows: number; box: number; font: number }> = {
  8: { rows: 4, box: 25, font: 6.8 },
  12: { rows: 6, box: 24, font: 6 },
  16: { rows: 8, box: 22, font: 5.2 },
};

/* 学習ページは余白10mm・ヘッダー14mm・フッター7mmにして本文を広く取る。
   ブロック高さは固定で、内容はその中に収まるよう文字数・行数を制限する
   （あふれても次のブロックに重ならない）。DOMプレビューとPDFで共通。 */
const LEARN_MARGIN = 10;
const LEARN_HEADER_H = 14;
const LEARN_FOOTER_H = 7;
const LEARN_TOP = LEARN_MARGIN + LEARN_HEADER_H + 2; // 26mm
const LEARN_CONTENT_W = PAGE_W - LEARN_MARGIN * 2; // 190mm
const LEARN_CONTENT_H =
  PAGE_H - LEARN_MARGIN * 2 - LEARN_HEADER_H - 2 - LEARN_FOOTER_H; // 254mm
const LEARN_BLOCK_GAP = 2.5;
function learnBlockH(perPage: LearnPerPage): number {
  return (LEARN_CONTENT_H - LEARN_BLOCK_GAP * (perPage - 1)) / perPage;
}

/** mm をプレビューページ幅基準の cqw に換算（ページ幅=210mm=100cqw） */
const mm = (v: number) => `${(v * 100) / PAGE_W}cqw`;

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function fmtDate(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  const w = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()] ?? "";
  return `${d.getMonth() + 1}/${d.getDate()}（${w}）`;
}

/**
 * 印刷プレビュー用フリガナ表示。フリガナはすべてひらがなの上に振る
 * （白黒印刷でも読めるよう、ルビは濃い赤茶色）。
 * ルビがひらがなに被らないよう、ルビの下端はひらがなの上端より上に置き、
 * 行間（lineHeight 1.85〜2.0）でルビ分の余白を確保する。
 * ルビがひらがなより横に長い場合はセグメント幅を広げて隣と重ねない。
 */
function PrintRubyText({
  text,
  fontMm,
  color = "#1a1a1a",
  bold = false,
  lineHeight = 1.9,
}: {
  text: string;
  fontMm: number;
  color?: string;
  bold?: boolean;
  lineHeight?: number;
}) {
  return (
    <span
      className="font-round"
      style={{
        fontSize: mm(fontMm),
        lineHeight,
        color,
        fontWeight: bold ? 700 : 500,
      }}
    >
      {tokenizeFurigana(text, printKnown).map((seg, i) =>
        seg.ruby ? (
          // <ruby> はブラウザが行高を大きく広げて固定高さレイアウトを壊すため、
          // フリガナは絶対配置でひらがなの上に置き、本文のベースラインは通常どおり揃える
          <span
            key={i}
            className="relative inline-block text-center"
            style={{
              lineHeight: 1.05,
              minWidth: `${Math.max(
                [...seg.text].length,
                [...seg.ruby].length * 0.48,
              )}em`,
            }}
          >
            <span
              className="absolute left-1/2 -translate-x-1/2"
              style={{
                // em で指定するとルビ自身の小さいフォントサイズ基準になって
                // ひらがなの中に沈み込むため、本文フォント基準の mm で置く。
                // ルビの下端がひらがなの上端より上（PDF描画と同じ間隔）になる高さ。
                bottom: mm(fontMm * 1.2),
                fontSize: mm(fontMm * 0.44),
                lineHeight: 1.05,
                color: "#b03a2a",
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              {seg.ruby}
            </span>
            {seg.text}
          </span>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

/* ---------- プレビュー（DOM） ---------- */

/* 問題文はカタカナ語中心で書き、書くところは○を大きく色付きの丸枠で示す
   （下線は紛らわしいので使わない。画面表示と揃える）。
   改行は文節（スペース区切り）の切れ目だけで行い、単語の途中で切らない。 */
interface PhraseChar {
  ch: string;
  target: boolean;
}
function sentencePhrases(q: Question): PhraseChar[][] {
  const [before = "", after = ""] = q.text.split("□");
  // 絵文字（サロゲートペア）で位置がずれないようコードポイント単位で数える
  const beforeArr = [...before];
  const hintArr = [...q.hint];
  const full = [...beforeArr, ...hintArr, ...after];
  const hintStart = beforeArr.length;
  const hintEnd = hintStart + hintArr.length;
  const phrases: PhraseChar[][] = [];
  let current: PhraseChar[] = [];
  full.forEach((ch, i) => {
    if (ch === " ") {
      if (current.length > 0) phrases.push(current);
      current = [];
      return;
    }
    current.push({ ch, target: i >= hintStart && i < hintEnd });
  });
  if (current.length > 0) phrases.push(current);
  return phrases;
}
/** 一番長い文節が1行に収まるよう、必要なら少しだけ文字を小さくする */
function sentenceFontMm(q: Question, baseFont: number, textWidthMm: number): number {
  const longest = Math.max(...sentencePhrases(q).map((p) => p.length), 1);
  return Math.min(baseFont, textWidthMm / longest);
}
function PrintSentence({ q, fontMm }: { q: Question; fontMm: number }) {
  const phrases = sentencePhrases(q);
  return (
    <span
      className="font-round"
      style={{ fontSize: mm(fontMm), lineHeight: 1.35, color: "#1a1a1a" }}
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
                    className="inline-block rounded-full"
                    style={{
                      width: mm(fontMm * 1.12),
                      height: mm(fontMm * 1.12),
                      margin: `0 ${mm(fontMm * 0.08)}`,
                      border: `${mm(fontMm * 0.14)} solid #c8402e`,
                      backgroundColor: "#fdeee9",
                      verticalAlign: mm(-fontMm * 0.16),
                      boxSizing: "border-box",
                    }}
                  />
                ) : (
                  <span
                    key={ci}
                    className="font-bold"
                    style={{
                      color: "#c8402e",
                      backgroundColor: "#fdeee9",
                      borderRadius: mm(fontMm * 0.5),
                      padding: `0 ${mm(fontMm * 0.12)}`,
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

function PrintWritingBox({ sizeMm }: { sizeMm: number }) {
  return (
    <div
      className="relative shrink-0 bg-white"
      role="img"
      aria-label={`書くマス（約${sizeMm}ミリメートル四方）`}
      style={{
        width: mm(sizeMm),
        height: mm(sizeMm),
        border: `${mm(0.45)} solid #8a978c`,
        borderRadius: mm(1.6),
      }}
    >
      {/* 縦横十字の点線補助線（なぞり・空白すべてのマス共通） */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <line x1="50" y1="2" x2="50" y2="98" stroke="#93a892" strokeWidth="1.4" strokeDasharray="4.5 4" />
        <line x1="2" y1="50" x2="98" y2="50" stroke="#93a892" strokeWidth="1.4" strokeDasharray="4.5 4" />
      </svg>
    </div>
  );
}

function A4Page({
  pageNo,
  totalPages,
  marginMm = MARGIN,
  footerMm = 8,
  hideFooter = false,
  children,
}: {
  pageNo: number;
  totalPages: number;
  marginMm?: number;
  footerMm?: number;
  hideFooter?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="a4-page-wrap">
      <p className="mb-1.5 text-sm font-bold text-[var(--dim)] print:hidden">
        {pageNo}ページ目 / 全{totalPages}ページ（A4縦 210×297mm・画面では縮小表示）
      </p>
      <div
        className="a4-page relative mx-auto w-full max-w-[560px] bg-white shadow-lg"
        style={{ aspectRatio: "210 / 297", containerType: "inline-size" }}
      >
        <div
          className="absolute inset-0 flex flex-col"
          style={{ padding: mm(marginMm), color: "#1a1a1a" }}
        >
          {children}
          {!hideFooter && (
          <div
            className="flex items-end justify-between"
            style={{ height: mm(footerMm), fontSize: mm(3.6) }}
          >
            <span className="font-round font-bold">おつかれさま、さいごまでよくできました</span>
            <span style={{ color: "#666" }}>
              {pageNo} / {totalPages}
            </span>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PageHeader({
  title,
  subtitle,
  today,
  showName,
  compact = false,
}: {
  title: string;
  subtitle: string;
  today: string;
  showName: boolean;
  compact?: boolean;
}) {
  return (
    // overflow-hidden にするとタイトルのフリガナ上部が切れるため付けない
    // （ルビは余白側に少しはみ出す。PDF描画と同じ見え方）
    <div
      className="flex shrink-0 items-center"
      style={{ height: mm(compact ? LEARN_HEADER_H : HEADER_H), gap: mm(4) }}
    >
      <img
        src={campImage}
        alt=""
        className="shrink-0 object-cover"
        style={{
          width: mm(compact ? 30 : 36),
          height: mm(compact ? 13 : 20),
          borderRadius: mm(3),
          objectPosition: "50% 38%",
        }}
      />
      <div className="min-w-0 flex-1">
        <h2
          className="font-round font-bold"
          style={{ fontSize: mm(compact ? 6.4 : 7), lineHeight: 1.85 }}
        >
          <PrintRubyText
            text={title}
            fontMm={compact ? 6.4 : 7}
            bold
            lineHeight={1.85}
          />
        </h2>
        {subtitle && (
          <p style={{ fontSize: mm(compact ? 3.4 : 3.8), lineHeight: 1.8 }}>
            <PrintRubyText
              text={`${subtitle}　${fmtDate(today)}`}
              fontMm={compact ? 3.4 : 3.8}
              lineHeight={1.8}
            />
          </p>
        )}
      </div>
      {showName && (
        <p className="shrink-0" style={{ fontSize: mm(4) }}>
          なまえ
          <span
            className="inline-block align-bottom"
            style={{
              width: mm(34),
              marginLeft: mm(2),
              borderBottom: `${mm(0.5)} solid #9aa79b`,
            }}
          >
            &nbsp;
          </span>
        </p>
      )}
    </div>
  );
}

/** A4 PDFを共有シート（AirPrint・ファイル保存）かダウンロードで渡す */
async function shareOrDownloadPdf(
  blob: Blob,
  filename: string,
  title: string,
): Promise<void> {
  const file = new File([blob], filename, { type: "application/pdf" });
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title?: string }) => Promise<void>;
  };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      // 共有に失敗したらダウンロードに切り替える
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** プレビューをスクロールしても届く、タブバーの上に固定する印刷ボタン */
function PrintActionBar({
  busy,
  onSavePdf,
}: {
  busy: boolean;
  onSavePdf: () => void;
}) {
  return (
    <div className="sticky bottom-above-tabbar z-20 mt-4 flex gap-2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-lg print:hidden">
      <button
        type="button"
        disabled={busy}
        onClick={onSavePdf}
        aria-label="PDFを保存・共有（A4・下部ボタン）"
        className="flex-1 rounded-full bg-[var(--accent)] px-3 py-3.5 text-sm leading-snug font-bold text-[var(--on-accent)] disabled:opacity-50 sm:text-base"
      >
        {busy ? "PDFを作っています…" : "📄 PDFを保存・共有（A4）"}
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        aria-label="印刷する（下部ボタン）"
        className="flex-1 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-3 py-3.5 text-sm leading-snug font-bold text-[var(--accent)] sm:text-base"
      >
        🖨️ 印刷する
      </button>
    </div>
  );
}

export function PrintSheet({
  job,
  today,
  onBack,
}: {
  job: PrintJob;
  today: string;
  onBack: () => void;
}) {
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const layout = LAYOUT[job.perPage];

  // 一覧の下の方から開いても、印刷手順と1ページ目が最初に見えるようにする
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const questionPages = useMemo(
    () => chunk(job.questions, job.perPage),
    [job.questions, job.perPage],
  );
  const totalPages = questionPages.length;

  const savePdf = async () => {
    setBusy(true);
    setError("");
    try {
      const blob = await buildPdf(job, today, includeAnswers);
      await shareOrDownloadPdf(blob, `kanji-test-${today}.pdf`, job.title);
    } catch {
      setError("PDFを作れませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold"
          >
            ← 戻る
          </button>
          <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-bold">
            A4縦・全{totalPages}ページ
            {includeAnswers ? "（答えは各ページの下部）" : ""}
          </span>
          <label className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-bold">
            <input
              type="checkbox"
              aria-label="答えを下部に付ける"
              checked={includeAnswers}
              onChange={(e) => setIncludeAnswers(e.target.checked)}
              className="h-5 w-5"
            />
            答えを下部に付ける
          </label>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] p-4 text-sm leading-relaxed">
          <p className="font-round text-base font-bold">印刷のしかた（A4実寸）</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              <b>「PDFを保存・共有」</b>を押すと、A4サイズのPDFができます。iPhoneでは共有先から
              <b>「プリント」</b>（AirPrint）や「ファイルに保存」が選べます。
            </li>
            <li>
              パソコンのブラウザでは<b>「印刷する」</b>から直接印刷もできます。用紙は<b>A4</b>、
              倍率は<b>100%（実際のサイズ）</b>、余白は<b>なし</b>にしてください。
            </li>
            <li>
              書くマスは約{layout.box}mm四方です。答えは各ページの下に小さく付いていて、
              点線で山おりに折ると裏に隠れます。問題文の○のところのカタカナを書きます。
            </li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={savePdf}
              className="flex-1 rounded-full bg-[var(--accent)] px-5 py-3.5 text-base font-bold whitespace-nowrap text-[var(--on-accent)] disabled:opacity-50"
            >
              {busy ? "PDFを作っています…" : "📄 PDFを保存・共有（A4）"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-5 py-3.5 text-base font-bold whitespace-nowrap text-[var(--accent)]"
            >
              🖨️ 印刷する
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 font-bold text-[var(--grade-c)]">
              {error}
            </p>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">
            アプリ内で「印刷する」が開かない場合は、PDFを保存してから印刷してください（こちらが確実です）。
          </p>
        </div>
      </div>

      <div className="a4-pages space-y-6 print:space-y-0">
        {questionPages.map((qs, pi) => (
          <A4Page
            key={`q-${pi}`}
            pageNo={pi + 1}
            totalPages={totalPages}
            hideFooter={includeAnswers}
          >
            <PageHeader
              title={job.title}
              subtitle={job.subtitle}
              today={today}
              showName={pi === 0}
            />
            <ol
              className="grid min-h-0 flex-1 grid-cols-2"
              style={{
                columnGap: mm(8),
                gridTemplateRows: `repeat(${layout.rows}, 1fr)`,
                marginTop: mm(4),
              }}
            >
              {qs.map((q, i) => (
                <li key={i} className="flex items-center" style={{ gap: mm(2.5) }}>
                  <span
                    className="font-round flex shrink-0 items-center justify-center rounded-full font-bold text-white"
                    style={{
                      width: mm(6.4),
                      height: mm(6.4),
                      fontSize: mm(3.8),
                      backgroundColor: "#2f6b4f",
                    }}
                  >
                    {pi * job.perPage + i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <PrintSentence
                      q={q}
                      fontMm={sentenceFontMm(q, layout.font, 89 - 9 - layout.box - 3)}
                    />
                  </span>
                  <PrintWritingBox sizeMm={layout.box} />
                </li>
              ))}
            </ol>
            {includeAnswers && (
              <>
                {/* 横長イラスト＋復習欄の帯: 折り返しても問題に重ならない折りしろ。
                    フッターもこの帯の中に入れる（折っても見える） */}
                <div
                  className="flex shrink-0 flex-col"
                  style={{ height: mm(foldBandH(job.perPage)), marginTop: mm(2) }}
                >
                  <div className="flex min-h-0 flex-1" style={{ gap: mm(4) }}>
                    <img
                      src={campImage}
                      alt=""
                      className="shrink-0 object-cover"
                      style={{
                        width: mm(62),
                        height: "100%",
                        borderRadius: mm(3),
                        objectPosition: "50% 38%",
                      }}
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-center">
                      <p
                        className="font-round font-bold whitespace-nowrap"
                        style={{ fontSize: mm(4), lineHeight: 1.4 }}
                      >
                        まちがえた カタカナを もういちど かこう
                      </p>
                      <div className="flex" style={{ gap: mm(3), marginTop: mm(1.5) }}>
                        {[0, 1, 2, 3, 4].map((n) => (
                          <PrintWritingBox key={n} sizeMm={19} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div
                    className="flex shrink-0 items-end justify-between"
                    style={{ height: mm(6), fontSize: mm(3.6) }}
                  >
                    <span className="font-round font-bold">
                      おつかれさま、さいごまでよくできました
                    </span>
                    <span style={{ color: "#666" }}>
                      {pi + 1} / {totalPages}
                    </span>
                  </div>
                </div>
                {/* 折り線 */}
                <div
                  className="relative shrink-0"
                  style={{ height: mm(FOLD_LINE_H) }}
                  aria-hidden
                >
                  <div
                    className="absolute right-0 left-0"
                    style={{
                      top: "50%",
                      borderTop: `${mm(0.5)} dashed #8a978c`,
                    }}
                  />
                  <span
                    className="font-round absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white font-bold whitespace-nowrap"
                    style={{ fontSize: mm(3.2), padding: `0 ${mm(2)}`, color: "#555" }}
                  >
                    △ ここで 山おり △
                  </span>
                </div>
                {/* 答え（小さく） */}
                <div
                  className="shrink-0"
                  style={{ height: mm(answerAreaH(job.perPage)) }}
                >
                  <p
                    className="font-round font-bold"
                    style={{ fontSize: mm(3.8), lineHeight: 1.5, color: "#2f6b4f" }}
                  >
                    こたえ
                  </p>
                  <ol
                    className="grid"
                    style={{
                      gridTemplateColumns: `repeat(${answerCols(job.perPage)}, 1fr)`,
                      columnGap: mm(3),
                      rowGap: mm(1),
                    }}
                  >
                    {qs.map((q, i) => (
                      <li
                        key={i}
                        className="flex items-baseline whitespace-nowrap"
                        style={{ gap: mm(1.5), height: mm(6) }}
                      >
                        <span style={{ fontSize: mm(3.2), color: "#666" }}>
                          {pi * job.perPage + i + 1}.
                        </span>
                        <span
                          className="font-round font-bold"
                          style={{ fontSize: mm(5), lineHeight: 1.15 }}
                        >
                          {q.kanji}
                        </span>
                        {answerCols(job.perPage) < 8 && (
                          <span style={{ fontSize: mm(3.4), color: "#555" }}>
                            （{q.hint}）
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}
          </A4Page>
        ))}
      </div>
      <PrintActionBar busy={busy} onSavePdf={savePdf} />
    </div>
  );
}

/* ---------- PDF生成（canvas → JPEG → A4 PDF） ---------- */

const S = 6; // px per mm（約152dpi）
const FONT =
  '"Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif';

function loadCampImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = campImage;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

type Token = { ch: string; target?: boolean };

function wrapSentence(
  ctx: CanvasRenderingContext2D,
  q: Question,
  fontMm: number,
  maxWidthMm: number,
): Token[][] {
  ctx.font = `600 ${fontMm * S}px ${FONT}`;
  const widthOf = (t: Token) =>
    t.target && t.ch === "○"
      ? fontMm * 1.28
      : ctx.measureText(t.ch).width / S;
  const spaceW = ctx.measureText(" ").width / S;
  const lines: Token[][] = [];
  let line: Token[] = [];
  let w = 0;
  for (const phrase of sentencePhrases(q)) {
    const tokens: Token[] = phrase.map((c) => ({
      ch: c.ch,
      target: c.target,
    }));
    const phraseW = tokens.reduce((sum, t) => sum + widthOf(t), 0);
    if (line.length > 0 && w + spaceW + phraseW > maxWidthMm) {
      lines.push(line);
      line = [];
      w = 0;
    }
    if (line.length > 0) {
      line.push({ ch: " " });
      w += spaceW;
    }
    // 文節自体が1行より長い場合だけ、仕方なく文字単位で折る
    for (const t of tokens) {
      const tw = widthOf(t);
      if (line.length > 0 && w + tw > maxWidthMm) {
        lines.push(line);
        line = [];
        w = 0;
      }
      line.push(t);
      w += tw;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

function drawSentence(
  ctx: CanvasRenderingContext2D,
  q: Question,
  xMm: number,
  yMm: number,
  fontMm: number,
  maxWidthMm: number,
) {
  const lines = wrapSentence(ctx, q, fontMm, maxWidthMm);
  const lineH = fontMm * 1.55;
  lines.forEach((line, li) => {
    let x = xMm;
    const baseline = yMm + li * lineH + fontMm * 1.05;
    ctx.font = `600 ${fontMm * S}px ${FONT}`;
    ctx.fillStyle = "#1a1a1a";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    for (const t of line) {
      const tw =
        t.target && t.ch === "○"
          ? fontMm * 1.28
          : ctx.measureText(t.ch).width / S;
      if (t.target && t.ch === "○") {
        // 書くところ: 大きく色付きの丸枠（下線は引かない）
        const r = fontMm * 0.56;
        const cxMm = x + tw / 2;
        const cyMm = baseline - fontMm * 0.36;
        ctx.beginPath();
        ctx.arc(cxMm * S, cyMm * S, r * S, 0, Math.PI * 2);
        ctx.fillStyle = "#fdeee9";
        ctx.fill();
        ctx.strokeStyle = "#c8402e";
        ctx.lineWidth = fontMm * 0.14 * S;
        ctx.stroke();
        ctx.fillStyle = "#1a1a1a";
      } else if (t.target) {
        ctx.font = `700 ${fontMm * S}px ${FONT}`;
        ctx.fillStyle = "#c8402e";
        ctx.fillText(t.ch, x * S, baseline * S);
        ctx.fillStyle = "#1a1a1a";
        ctx.font = `600 ${fontMm * S}px ${FONT}`;
      } else {
        ctx.fillText(t.ch, x * S, baseline * S);
      }
      x += tw;
    }
  });
  return lines.length * lineH;
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  title: string,
  subtitle: string,
  today: string,
  showName: boolean,
  compact = false,
) {
  const margin = compact ? LEARN_MARGIN : MARGIN;
  if (img) {
    const x = margin * S;
    const y = (margin + (compact ? 0.5 : 1)) * S;
    const w = (compact ? 30 : 36) * S;
    const h = (compact ? 13 : 20) * S;
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 3 * S);
    ctx.clip();
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * 0.38, dw, dh);
    ctx.restore();
  }
  const txMm = margin + (compact ? 34 : 40);
  ctx.fillStyle = "#1a1a1a";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  // タイトルもフリガナ付きで描く（カタカナ練習シート等）
  const titleFont = compact ? 6.4 : 7;
  drawRubyText(ctx, title, txMm, margin + (subtitle ? 0.4 : 1.6), titleFont, PAGE_W - margin - txMm - (showName ? 46 : 0), {
    weight: 700,
    lineHeightMm: titleFont * 1.85,
    maxLines: 1,
  });
  if (subtitle) {
    // 副題はフリガナ付きで描く
    drawRubyText(
      ctx,
      `${subtitle}　${fmtDate(today)}`,
      txMm,
      margin + (compact ? 10.4 : 13.2),
      compact ? 3.4 : 3.8,
      PAGE_W - margin - txMm - (showName ? 46 : 0),
      { lineHeightMm: (compact ? 3.4 : 3.8) * 1.8, maxLines: 1 },
    );
  }
  if (showName) {
    ctx.font = `500 ${4 * S}px ${FONT}`;
    const label = "なまえ";
    const lw = ctx.measureText(label).width / S;
    const x0 = PAGE_W - margin - 32 - 2 - lw;
    ctx.fillText(label, x0 * S, (margin + (compact ? 10.5 : 12)) * S);
    ctx.strokeStyle = "#9aa79b";
    ctx.lineWidth = 0.5 * S;
    ctx.beginPath();
    ctx.moveTo((PAGE_W - margin - 32) * S, (margin + (compact ? 11.5 : 13)) * S);
    ctx.lineTo((PAGE_W - margin) * S, (margin + (compact ? 11.5 : 13)) * S);
    ctx.stroke();
  }
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  pageNo: number,
  total: number,
  marginMm = MARGIN,
) {
  ctx.fillStyle = "#1a1a1a";
  ctx.font = `700 ${3.6 * S}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("おつかれさま、さいごまでよくできました", marginMm * S, (PAGE_H - marginMm - 1) * S);
  ctx.fillStyle = "#666";
  ctx.font = `500 ${3.6 * S}px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(`${pageNo} / ${total}`, (PAGE_W - marginMm) * S, (PAGE_H - marginMm - 1) * S);
  ctx.textAlign = "left";
}

function drawWritingBox(
  ctx: CanvasRenderingContext2D,
  xMm: number,
  yMm: number,
  sizeMm: number,
) {
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#8a978c";
  ctx.lineWidth = 0.45 * S;
  roundRectPath(ctx, xMm * S, yMm * S, sizeMm * S, sizeMm * S, 1.6 * S);
  ctx.fill();
  ctx.stroke();
  // 縦横十字の点線補助線
  ctx.strokeStyle = "#93a892";
  ctx.lineWidth = 0.35 * S;
  ctx.setLineDash([1.6 * S, 1.3 * S]);
  ctx.beginPath();
  ctx.moveTo((xMm + sizeMm / 2) * S, yMm * S);
  ctx.lineTo((xMm + sizeMm / 2) * S, (yMm + sizeMm) * S);
  ctx.moveTo(xMm * S, (yMm + sizeMm / 2) * S);
  ctx.lineTo((xMm + sizeMm) * S, (yMm + sizeMm / 2) * S);
  ctx.stroke();
  ctx.setLineDash([]);
}

function newPageCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W * S;
  canvas.height = PAGE_H * S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return [canvas, ctx];
}

async function buildPdf(
  job: PrintJob,
  today: string,
  includeAnswers: boolean,
): Promise<Blob> {
  const img = await loadCampImage();
  const layout = LAYOUT[job.perPage];
  const questionPages = chunk(job.questions, job.perPage);
  const total = questionPages.length;
  const canvases: HTMLCanvasElement[] = [];
  // 答え付きのときは下部に帯＋折り線＋答えを置く分、問題グリッドを短くする
  const gridBottom = includeAnswers
    ? PAGE_H - MARGIN - foldReserveH(job.perPage) - 2
    : GRID_BOTTOM;

  questionPages.forEach((qs, pi) => {
    const [canvas, ctx] = newPageCanvas();
    drawHeader(ctx, img, job.title, job.subtitle, today, pi === 0);
    const colW = (PAGE_W - MARGIN * 2 - 8) / 2;
    const rowH = (gridBottom - GRID_TOP) / layout.rows;
    qs.forEach((q, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = MARGIN + col * (colW + 8);
      const y = GRID_TOP + row * rowH;
      const cy = y + rowH / 2;
      // 番号
      ctx.fillStyle = "#2f6b4f";
      ctx.beginPath();
      ctx.arc((x + 3.2) * S, cy * S, 3.2 * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${3.8 * S}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(pi * job.perPage + i + 1), (x + 3.2) * S, cy * S + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      // 文章（カタカナ語＋○の丸枠）
      const textX = x + 9;
      const textW = colW - 9 - layout.box - 3;
      const fontMm = sentenceFontMm(q, layout.font, textW);
      const lines = wrapSentence(ctx, q, fontMm, textW).length;
      const textH = lines * fontMm * 1.55;
      drawSentence(ctx, q, textX, cy - textH / 2, fontMm, textW);
      // 書くマス
      drawWritingBox(ctx, x + colW - layout.box, cy - layout.box / 2, layout.box);
    });

    if (includeAnswers) {
      const bandY = gridBottom + 2;
      const bandH = foldBandH(job.perPage);
      const bandContentH = bandH - 6; // 下段6mmはフッター
      // 横長イラスト（折りしろ・目隠し）
      if (img) {
        ctx.save();
        roundRectPath(ctx, MARGIN * S, bandY * S, 62 * S, bandContentH * S, 3 * S);
        ctx.clip();
        const scale = Math.max(
          (62 * S) / img.naturalWidth,
          (bandContentH * S) / img.naturalHeight,
        );
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(
          img,
          MARGIN * S + (62 * S - dw) / 2,
          bandY * S + (bandContentH * S - dh) * 0.38,
          dw,
          dh,
        );
        ctx.restore();
      }
      // 復習欄: まちがえたカタカナをもう一度書くマス
      const reviewX = MARGIN + 66;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#1a1a1a";
      ctx.font = `700 ${4 * S}px ${FONT}`;
      const reviewTitleY = bandY + bandContentH / 2 - 8;
      ctx.fillText(
        "まちがえた カタカナを もういちど かこう",
        reviewX * S,
        reviewTitleY * S,
      );
      for (let n = 0; n < 5; n++) {
        drawWritingBox(ctx, reviewX + n * 22, reviewTitleY + 2.5, 19);
      }
      // フッター（帯の下段。折っても見える）
      ctx.fillStyle = "#1a1a1a";
      ctx.font = `700 ${3.6 * S}px ${FONT}`;
      ctx.fillText(
        "おつかれさま、さいごまでよくできました",
        MARGIN * S,
        (bandY + bandH - 1.5) * S,
      );
      ctx.fillStyle = "#666";
      ctx.font = `500 ${3.4 * S}px ${FONT}`;
      ctx.textAlign = "right";
      ctx.fillText(`${pi + 1} / ${total}`, (PAGE_W - MARGIN) * S, (bandY + bandH - 1.5) * S);
      ctx.textAlign = "left";

      // 折り線
      const foldY = bandY + foldBandH(job.perPage) + FOLD_LINE_H / 2;
      ctx.strokeStyle = "#8a978c";
      ctx.lineWidth = 0.5 * S;
      ctx.setLineDash([2.2 * S, 1.6 * S]);
      ctx.beginPath();
      ctx.moveTo(MARGIN * S, foldY * S);
      ctx.lineTo((PAGE_W - MARGIN) * S, foldY * S);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 ${3.2 * S}px ${FONT}`;
      const foldLabel = "△ ここで 山おり △";
      const labelW = ctx.measureText(foldLabel).width / S;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(
        ((PAGE_W - labelW) / 2 - 2) * S,
        (foldY - 2.2) * S,
        (labelW + 4) * S,
        4.4 * S,
      );
      ctx.fillStyle = "#555";
      ctx.textAlign = "center";
      ctx.fillText(foldLabel, (PAGE_W / 2) * S, (foldY + 1.1) * S);
      ctx.textAlign = "left";

      // 答え（小さく、4列）
      const ansY = bandY + foldBandH(job.perPage) + FOLD_LINE_H;
      ctx.fillStyle = "#2f6b4f";
      ctx.font = `700 ${3.8 * S}px ${FONT}`;
      ctx.fillText("こたえ", MARGIN * S, (ansY + 4.5) * S);
      const cols = answerCols(job.perPage);
      const colW2 = (PAGE_W - MARGIN * 2 - (cols - 1) * 3) / cols;
      qs.forEach((q, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = MARGIN + col * (colW2 + 3);
        const baseline = ansY + 7 + row * 7 + 4.6;
        ctx.fillStyle = "#666";
        ctx.font = `500 ${3.2 * S}px ${FONT}`;
        const noText = `${pi * job.perPage + i + 1}.`;
        ctx.fillText(noText, x * S, baseline * S);
        const noW = ctx.measureText(noText).width / S;
        ctx.fillStyle = "#1a1a1a";
        ctx.font = `700 ${5 * S}px ${FONT}`;
        ctx.fillText(q.kanji, (x + noW + 1.5) * S, baseline * S);
        const kanjiW = ctx.measureText(q.kanji).width / S;
        if (cols < 8) {
          ctx.fillStyle = "#555";
          ctx.font = `500 ${3.4 * S}px ${FONT}`;
          ctx.fillText(`（${q.hint}）`, (x + noW + 1.5 + kanjiW + 1) * S, baseline * S);
        }
      });
    } else {
      drawFooter(ctx, pi + 1, total);
    }
    canvases.push(canvas);
  });

  const jpegs: Uint8Array[] = [];
  for (const canvas of canvases) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) throw new Error("canvas export failed");
    jpegs.push(new Uint8Array(await blob.arrayBuffer()));
  }
  return assemblePdf(jpegs);
}

/** JPEG画像を1ページ1枚貼ったA4 PDFを組み立てる */
function assemblePdf(jpegs: Uint8Array[]): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === "string" ? enc.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (id: number, body: () => void) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    body();
    push("\nendobj\n");
  };

  const pageCount = jpegs.length;
  // 1=Catalog, 2=Pages, ページ i: 3+i*3=Page, 4+i*3=Content, 5+i*3=Image
  push("%PDF-1.4\n");
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  const kids = jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`));
  jpegs.forEach((jpeg, i) => {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imageId = 5 + i * 3;
    obj(pageId, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ` +
          `/Resources << /XObject << /Im${i} ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      ),
    );
    const content = `q 595.28 0 0 841.89 0 0 cm /Im${i} Do Q`;
    obj(contentId, () => {
      push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    });
    obj(imageId, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${PAGE_W * S} /Height ${PAGE_H * S} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      );
      push(jpeg);
      push("\nendstream");
    });
  });

  const xrefStart = length;
  const totalObjs = 2 + pageCount * 3;
  push(`xref\n0 ${totalObjs + 1}\n`);
  push("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjs; id++) {
    push(`${String(offsets[id] ?? 0).padStart(10, "0")} 00000 n \n`);
  }
  push(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
  );
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

/* ---------- カタカナ練習シート印刷（選んだカタカナだけ） ----------
   タイトルは「カタカナ練習シート」。1ページに4字（既定）／2字／1字。
   各カタカナに大きな字・音読み/訓読み・ことば・例文・書き順ステップ・
   成り立ち図解（ものの絵→むかしの形→現在のカタカナ等）・なぞり/書くマス
   （縦横十字の点線補助線）を含める。覚え方は印刷シートには出さない。
   フリガナはすべてひらがなの上に振り、カッコ書き読みは使わない
   （画面・PDFとも同じ基準）。ブロック高さは固定で重ならない。 */

function PrintStrokeBox({
  kanji,
  upto,
  sizeMm,
  light = false,
  highlightLast = false,
  numbers = false,
  badge,
  badgeMm = 5,
}: {
  kanji: string;
  upto: number;
  sizeMm: number;
  light?: boolean;
  highlightLast?: boolean;
  numbers?: boolean;
  badge?: number;
  badgeMm?: number;
}) {
  const data = STROKES[kanji];
  return (
    <div
      className="relative shrink-0 bg-white"
      role="img"
      aria-label={
        badge
          ? `${kanji}の書き順 ${badge}画目まで`
          : light
            ? `${kanji}のなぞり見本`
            : `${kanji}（書き順番号付き）`
      }
      style={{
        width: mm(sizeMm),
        height: mm(sizeMm),
        border: `${mm(0.45)} solid #8a978c`,
        borderRadius: mm(1.6),
      }}
    >
      <svg viewBox="0 0 109 109" className="h-full w-full">
        <line x1="54.5" y1="2" x2="54.5" y2="107" stroke="#93a892" strokeWidth="1.2" strokeDasharray="4 3.5" />
        <line x1="2" y1="54.5" x2="107" y2="54.5" stroke="#93a892" strokeWidth="1.2" strokeDasharray="4 3.5" />
        {data?.strokes.slice(0, upto).map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={
              light ? "#aebba9" : highlightLast && i === upto - 1 ? "#c8402e" : "#1a1a1a"
            }
            strokeWidth={light ? 3.8 : 3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {numbers &&
          data?.numbers.slice(0, upto).map(([x, y], i) => (
            <text key={i} x={x} y={y} fontSize="9" fill="#b03a2a" fontWeight="bold">
              {i + 1}
            </text>
          ))}
      </svg>
      {badge !== undefined && (
        <span
          className="absolute flex items-center justify-center rounded-full font-bold text-white"
          style={{
            top: mm(-badgeMm * 0.32),
            left: mm(-badgeMm * 0.32),
            width: mm(badgeMm),
            height: mm(badgeMm),
            fontSize: mm(badgeMm * 0.64),
            backgroundColor: "#c8402e",
          }}
        >
          {badge}
        </span>
      )}
    </div>
  );
}

/** 部首表記「口（くち）」を、読みをひらがなの上に振る形式にする */
function radicalMarkup(radical: string): string {
  return radical.replace(/^(.+?)（(.+)）$/, "{$1|$2}");
}

/** 音読み・訓読みの表示（送り仮名のカッコは外して読みそのまま） */
function readingsText(info: ReturnType<typeof learnInfo>): string {
  const kun = info.kun.map((k) => k.replace(/[（）]/g, ""));
  return `ローマ字：${info.on.join("・") || "—"}　ことば：${kun.join("・") || "—"}`;
}

function metaText(info: ReturnType<typeof learnInfo>, total: number): string {
  return `${total}画・なかま ${radicalMarkup(info.radical)}・${info.type}`;
}

/** ことば・熟語（読みはカッコ書きではなく各ひらがなの上に振る） */
function wordsInline(info: ReturnType<typeof learnInfo>, count: number): string {
  return `ことば・熟語：${info.words
    .slice(0, count)
    .map((wd) => wordRubyText(wd.word, wd.reading, printKnown))
    .join("　")}`;
}

/* ---------- 成り立ち図解（ものの絵→むかしの形→現在のカタカナ 等） ---------- */

function diagramLayout(kanji: string) {
  const spec = originDiagram(kanji);
  const panels = [...spec.panels, { glyph: kanji }];
  const hasLabel = panels.some((p) => p.label);
  return {
    spec,
    panels,
    ops: spec.ops,
    hasLabel,
    unitW: panels.length * 100 + spec.ops.length * 36,
    unitH: 100 + (hasLabel ? 26 : 0),
  };
}

function primToSvg(prim: Prim, key: number) {
  switch (prim.t) {
    case "path":
      return (
        <path
          key={key}
          d={prim.d}
          fill={prim.fill ?? "none"}
          stroke={prim.stroke ?? "none"}
          strokeWidth={prim.w ?? 5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={prim.dash ? "6 5" : undefined}
        />
      );
    case "circle":
      return (
        <circle
          key={key}
          cx={prim.cx}
          cy={prim.cy}
          r={prim.r}
          fill={prim.fill ?? "none"}
          stroke={prim.stroke ?? "none"}
          strokeWidth={prim.w ?? 4}
        />
      );
    case "ellipse":
      return (
        <ellipse
          key={key}
          cx={prim.cx}
          cy={prim.cy}
          rx={prim.rx}
          ry={prim.ry}
          fill={prim.fill ?? "none"}
          stroke={prim.stroke ?? "none"}
          strokeWidth={prim.w ?? 4}
        />
      );
    case "line":
      return (
        <line
          key={key}
          x1={prim.x1}
          y1={prim.y1}
          x2={prim.x2}
          y2={prim.y2}
          stroke={prim.stroke ?? "#2b3a2f"}
          strokeWidth={prim.w ?? 5}
          strokeLinecap="round"
          strokeDasharray={prim.dash ? "6 5" : undefined}
        />
      );
    case "rect":
      return (
        <rect
          key={key}
          x={prim.x}
          y={prim.y}
          width={prim.w}
          height={prim.h}
          rx={prim.rx ?? 0}
          fill={prim.fill ?? "none"}
          stroke={prim.stroke ?? "none"}
          strokeWidth={prim.sw ?? 4}
        />
      );
    case "text":
      return (
        <text
          key={key}
          x={prim.x}
          y={prim.y}
          fontSize={prim.size}
          fontWeight="700"
          textAnchor="middle"
          fill={prim.fill ?? "#2b3a2f"}
          className="font-round"
        >
          {prim.s}
        </text>
      );
  }
}

function OriginDiagramSvg({
  kanji,
  widthMm,
  heightMm,
}: {
  kanji: string;
  widthMm: number;
  heightMm: number;
}) {
  const { panels, ops, unitW, unitH } = diagramLayout(kanji);
  return (
    <svg
      viewBox={`0 0 ${unitW} ${unitH}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${kanji}の成り立ち図解`}
      style={{ width: mm(widthMm), height: mm(heightMm) }}
      className="shrink-0"
    >
      {panels.map((panel, i) => {
        const x = i * 136;
        const isFinal = i === panels.length - 1;
        return (
          <g key={i} transform={`translate(${x} 0)`}>
            {isFinal && (
              <rect
                x="3"
                y="3"
                width="94"
                height="94"
                rx="12"
                fill="#f7f3e6"
                stroke="#2f6b4f"
                strokeWidth="3.5"
              />
            )}
            {panel.prims?.map((prim, j) => primToSvg(prim, j))}
            {panel.glyph && (
              <text
                x="50"
                y="72"
                fontSize={isFinal ? 64 : 60}
                fontWeight="700"
                textAnchor="middle"
                fill="#1a1a1a"
                className="font-round"
              >
                {panel.glyph}
              </text>
            )}
            {panel.label && (
              <text
                x="50"
                y="121"
                fontSize="21"
                fontWeight="700"
                textAnchor="middle"
                fill="#555555"
                className="font-round"
              >
                {panel.label}
              </text>
            )}
          </g>
        );
      })}
      {ops.map((op, i) => (
        <text
          key={`op-${i}`}
          x={i * 136 + 118}
          y="62"
          fontSize="42"
          fontWeight="700"
          textAnchor="middle"
          fill={op === "+" ? "#c8402e" : "#2f6b4f"}
          className="font-round"
        >
          {op}
        </text>
      ))}
    </svg>
  );
}

function LearnSectionLabel({ text, fontMm }: { text: string; fontMm: number }) {
  return (
    <p style={{ fontSize: mm(fontMm), lineHeight: 1.85 }}>
      <PrintRubyText text={text} fontMm={fontMm} color="#2f6b4f" bold lineHeight={1.85} />
    </p>
  );
}

interface LearnBlockParams {
  bigBox: number;
  titleFont: number;
  meaningFont: number;
  metaFont: number;
  readFont: number;
  stepLabelW: number;
  stepSize: number;
  stepFont: number;
  stepPadTop: number;
  stepsInLeft: boolean;
  midFont: number;
  midLH: number;
  wordCount: number;
  exampleCount: number;
  leftW: number;
  diagramW: number;
  diagramH: number;
  captionFont: number;
  headingFont: number;
  writeBox: number;
  writeBlank: number;
  writeGap: number;
  gap: number;
  badgeMm: number;
}

/* 4字: ブロック高さ約61.6mm。左に情報・書き順・ことば、右に成り立ち図解、
   下になぞり＋書くマス。覚え方は印刷シートには出さない。
   2字: ブロック高さ約125.8mm。書き順は全幅、図解を大きく。 */
const LEARN_PARAMS: Record<2 | 4, LearnBlockParams> = {
  4: {
    bigBox: 11.5, titleFont: 4.6, meaningFont: 3.2, metaFont: 3.0, readFont: 2.95,
    stepLabelW: 12, stepSize: 7.0, stepFont: 3.4, stepPadTop: 1.2, stepsInLeft: true,
    midFont: 3.0, midLH: 1.85, wordCount: 3, exampleCount: 1,
    leftW: 116, diagramW: 70, diagramH: 23, captionFont: 3.05, headingFont: 3.4,
    writeBox: 16, writeBlank: 9, writeGap: 2.2, gap: 1.0, badgeMm: 3.6,
  },
  2: {
    bigBox: 26, titleFont: 6.2, meaningFont: 3.9, metaFont: 3.6, readFont: 3.8,
    stepLabelW: 16, stepSize: 13, stepFont: 4.2, stepPadTop: 1.6, stepsInLeft: false,
    midFont: 4.0, midLH: 1.9, wordCount: 4, exampleCount: 2,
    leftW: 112, diagramW: 74, diagramH: 52, captionFont: 3.8, headingFont: 4.2,
    writeBox: 24, writeBlank: 6, writeGap: 3, gap: 2, badgeMm: 5,
  },
};

function LearnKanjiBlock({
  kanji,
  perPage,
}: {
  kanji: string;
  perPage: LearnPerPage;
}) {
  const info = learnInfo(kanji);
  const total = STROKES[kanji]?.strokes.length ?? 0;
  const blockH = learnBlockH(perPage);
  const diagram = originDiagram(kanji);

  if (perPage !== 1) {
    const P = LEARN_PARAMS[perPage];
    const stepGap = 0.8;
    const stepAvailW = P.stepsInLeft ? P.leftW : LEARN_CONTENT_W;
    const stepSize = Math.min(
      P.stepSize,
      (stepAvailW - P.stepLabelW - 2 - stepGap * Math.max(0, total - 1)) /
        Math.max(1, total),
    );
    const stepRowH = P.stepPadTop + stepSize;
    // ブロック上端のフリガナが切れないよう上余白を確保し、その分を本文行から引く
    const topPad = 1.1;
    const rowAH =
      blockH - topPad - P.writeBox - P.gap - (P.stepsInLeft ? 0 : stepRowH + P.gap);
    const examples =
      perPage === 4
        ? [[...info.examples].sort((a, b) => a.length - b.length)[0] ?? ""]
        : info.examples.slice(0, P.exampleCount);

    const stepsRow = (
      <div
        className="flex shrink-0 items-center overflow-hidden"
        style={{ height: mm(stepRowH), paddingTop: mm(P.stepPadTop), gap: mm(2) }}
      >
        <div className="shrink-0" style={{ width: mm(P.stepLabelW) }}>
          <LearnSectionLabel text="書き順" fontMm={P.stepFont} />
        </div>
        <div className="flex" style={{ gap: mm(stepGap) }}>
          {Array.from({ length: total }, (_, i) => (
            <PrintStrokeBox
              key={i}
              kanji={kanji}
              upto={i + 1}
              sizeMm={stepSize}
              highlightLast
              badge={i + 1}
              badgeMm={P.badgeMm}
            />
          ))}
        </div>
      </div>
    );

    return (
      <div
        className="flex flex-col overflow-hidden"
        style={{ height: mm(blockH), gap: mm(P.gap), paddingTop: mm(topPad) }}
      >
        {/* フリガナが上にはみ出すため、本文まわりは overflow-hidden にしない
            （ブロック全体の固定高さで溢れは防ぐ） */}
        <div
          className="flex shrink-0"
          style={{ height: mm(rowAH), gap: mm(4) }}
        >
          {/* 左: 大きな字・読み・ことば・例文（4字では書き順も） */}
          <div
            className="flex shrink-0 flex-col justify-between"
            style={{ width: mm(P.leftW) }}
          >
            <div
              className="flex shrink-0 items-start"
              style={{ height: mm(P.bigBox), gap: mm(3.5) }}
            >
              <PrintStrokeBox kanji={kanji} upto={total} sizeMm={P.bigBox} numbers />
              <div className="min-w-0 flex-1">
                <p style={{ fontSize: mm(P.meaningFont), lineHeight: 1.8 }}>
                  <span
                    className="font-round font-bold"
                    style={{ fontSize: mm(P.titleFont), lineHeight: 1.15 }}
                  >
                    {kanji}
                  </span>
                  <span style={{ marginLeft: mm(2.5) }}>
                    <PrintRubyText
                      text={info.meaning}
                      fontMm={P.meaningFont}
                      color="#444"
                      lineHeight={1.8}
                    />
                  </span>
                </p>
                <p style={{ fontSize: mm(P.metaFont), lineHeight: 1.8 }}>
                  <PrintRubyText
                    text={metaText(info, total)}
                    fontMm={P.metaFont}
                    color="#555"
                    lineHeight={1.8}
                  />
                </p>
              </div>
            </div>
            <p
              className="shrink-0"
              style={{ fontSize: mm(P.readFont), lineHeight: 1.85 }}
            >
              <PrintRubyText text={readingsText(info)} fontMm={P.readFont} lineHeight={1.85} />
            </p>
            {P.stepsInLeft && stepsRow}
            <div className="shrink-0">
              <p style={{ fontSize: mm(P.midFont), lineHeight: P.midLH }}>
                <PrintRubyText
                  text={wordsInline(info, P.wordCount)}
                  fontMm={P.midFont}
                  lineHeight={P.midLH}
                />
              </p>
              {examples.map((e) => (
                <p key={e} style={{ fontSize: mm(P.midFont), lineHeight: P.midLH }}>
                  <PrintRubyText text={`例文：${e}`} fontMm={P.midFont} lineHeight={P.midLH} />
                </p>
              ))}
            </div>
          </div>

          {/* 右: 成り立ち図解 */}
          <div
            className="flex shrink-0 flex-col"
            style={{ width: mm(P.diagramW), gap: mm(0.6) }}
          >
            <LearnSectionLabel text={`成り立ち・${info.type}`} fontMm={P.headingFont} />
            <OriginDiagramSvg kanji={kanji} widthMm={P.diagramW} heightMm={P.diagramH} />
            <p style={{ fontSize: mm(P.captionFont), lineHeight: 1.85 }}>
              <PrintRubyText text={diagram.caption} fontMm={P.captionFont} lineHeight={1.85} />
            </p>
          </div>
        </div>

        {!P.stepsInLeft && stepsRow}

        {/* なぞり・書くマス（ラベルなし、十字点線） */}
        <div
          className="mt-auto flex shrink-0 items-center overflow-hidden"
          style={{ height: mm(P.writeBox), gap: mm(P.writeGap) }}
        >
          <PrintStrokeBox kanji={kanji} upto={total} sizeMm={P.writeBox} light numbers />
          {Array.from({ length: P.writeBlank }, (_, i) => (
            <PrintWritingBox key={i} sizeMm={P.writeBox} />
          ))}
        </div>
      </div>
    );
  }

  /* 1字（大きく詳しく）: ブロック高さ254mm固定 */
  const stepGap = 1.2;
  const stepSize = Math.min(
    14,
    (LEARN_CONTENT_W - stepGap * Math.max(0, total - 1)) / Math.max(1, total),
  );
  const writeBox = 24;
  return (
    <div
      className="flex flex-col justify-between overflow-hidden"
      style={{ height: mm(blockH), gap: mm(2.5), paddingTop: mm(1.2) }}
    >
      <div className="flex shrink-0 items-start" style={{ gap: mm(4) }}>
        <PrintStrokeBox kanji={kanji} upto={total} sizeMm={36} numbers />
        <div className="min-w-0 flex-1">
          <p style={{ fontSize: mm(4.6), lineHeight: 1.8 }}>
            <span className="font-round font-bold" style={{ fontSize: mm(8), lineHeight: 1.2 }}>
              {kanji}
            </span>
            <span style={{ marginLeft: mm(3) }}>
              <PrintRubyText text={info.meaning} fontMm={4.6} color="#444" lineHeight={1.8} />
            </span>
          </p>
          <p style={{ fontSize: mm(4.6), lineHeight: 1.85 }}>
            <PrintRubyText text={readingsText(info)} fontMm={4.6} lineHeight={1.85} />
          </p>
          <p style={{ fontSize: mm(3.9), lineHeight: 1.8 }}>
            <PrintRubyText text={metaText(info, total)} fontMm={3.9} color="#555" lineHeight={1.8} />
          </p>
        </div>
      </div>

      <div className="shrink-0">
        <LearnSectionLabel text="書き順" fontMm={4.4} />
        <div className="flex" style={{ gap: mm(stepGap), marginTop: mm(2.2) }}>
          {Array.from({ length: total }, (_, i) => (
            <PrintStrokeBox
              key={i}
              kanji={kanji}
              upto={i + 1}
              sizeMm={stepSize}
              highlightLast
              badge={i + 1}
            />
          ))}
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-2" style={{ gap: mm(6) }}>
        <div className="min-w-0">
          <LearnSectionLabel text="ことば・熟語" fontMm={4.4} />
          <ul>
            {info.words.map((wd) => (
              <li
                key={wd.word}
                className="flex flex-wrap items-baseline"
                style={{ columnGap: mm(2.5), fontSize: mm(5), lineHeight: 1.9 }}
              >
                <PrintRubyText
                  text={wordRubyText(wd.word, wd.reading, printKnown)}
                  fontMm={5}
                  bold
                  lineHeight={1.9}
                />
                {wd.meaning && (
                  <PrintRubyText text={wd.meaning} fontMm={3.8} color="#555" lineHeight={1.9} />
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <LearnSectionLabel text="例文" fontMm={4.4} />
          <ul>
            {info.examples.map((e) => (
              <li key={e} style={{ fontSize: mm(4.6), lineHeight: 1.9 }}>
                <PrintRubyText text={e} fontMm={4.6} lineHeight={1.9} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="shrink-0">
        <LearnSectionLabel text={`成り立ち・${info.type}`} fontMm={4.4} />
        <OriginDiagramSvg kanji={kanji} widthMm={LEARN_CONTENT_W} heightMm={64} />
        <p style={{ fontSize: mm(4.2), lineHeight: 1.85 }}>
          <PrintRubyText text={diagram.caption} fontMm={4.2} lineHeight={1.85} />
        </p>
      </div>

      <div className="flex shrink-0" style={{ gap: mm(3) }}>
        <PrintStrokeBox kanji={kanji} upto={total} sizeMm={writeBox} light numbers />
        {Array.from({ length: 6 }, (_, i) => (
          <PrintWritingBox key={i} sizeMm={writeBox} />
        ))}
      </div>
    </div>
  );
}

export function LearnPrintSheet({
  job,
  today,
  onBack,
}: {
  job: LearnPrintJob;
  today: string;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  printKnown = knownSetForGrade(job.grade ?? 1);
  const pages = useMemo(
    () => chunk(job.kanjis, job.perPage),
    [job.kanjis, job.perPage],
  );
  const totalPages = pages.length;
  const writeBox = job.perPage === 4 ? 16 : 24;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const savePdf = async () => {
    setBusy(true);
    setError("");
    try {
      const blob = await buildLearnPdf(job, today);
      await shareOrDownloadPdf(blob, `kanji-renshu-${today}.pdf`, job.title);
    } catch {
      setError("PDFを作れませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold"
          >
            ← 戻る
          </button>
          <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-bold">
            A4縦・全{totalPages}ページ（{job.kanjis.length}字・1ページに{job.perPage}字）
          </span>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] p-4 text-sm leading-relaxed">
          <p className="font-round text-base font-bold">印刷のしかた（A4実寸）</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              <b>「PDFを保存・共有」</b>を押すと、A4サイズのPDFができます。iPhoneでは共有先から
              <b>「プリント」</b>（AirPrint）や「ファイルに保存」が選べます。
            </li>
            <li>
              パソコンのブラウザでは<b>「印刷する」</b>から直接印刷もできます。用紙は<b>A4</b>、
              倍率は<b>100%（実際のサイズ）</b>、余白は<b>なし</b>にしてください。
            </li>
            <li>
              選んだ{job.kanjis.length}字だけの「カタカナ練習シート」が出ます。なぞりと書くマスは約{writeBox}mm四方で十字の点線入り、
              フリガナは漢字の上に付き、成り立ちは図解入りです。白黒印刷でも使えます。
            </li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={savePdf}
              className="flex-1 rounded-full bg-[var(--accent)] px-5 py-3.5 text-base font-bold whitespace-nowrap text-[var(--on-accent)] disabled:opacity-50"
            >
              {busy ? "PDFを作っています…" : "📄 PDFを保存・共有（A4）"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-5 py-3.5 text-base font-bold whitespace-nowrap text-[var(--accent)]"
            >
              🖨️ 印刷する
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 font-bold text-[var(--grade-c)]">
              {error}
            </p>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">
            アプリ内で「印刷する」が開かない場合は、PDFを保存してから印刷してください（こちらが確実です）。
          </p>
        </div>
      </div>

      <div className="a4-pages space-y-6 print:space-y-0">
        {pages.map((kanjis, pi) => (
          <A4Page
            key={pi}
            pageNo={pi + 1}
            totalPages={totalPages}
            marginMm={LEARN_MARGIN}
            footerMm={LEARN_FOOTER_H}
          >
            <PageHeader
              title={job.title}
              subtitle={job.subtitle}
              today={today}
              showName={pi === 0}
              compact
            />
            <div
              className="flex shrink-0 flex-col"
              style={{
                marginTop: mm(2),
                height: mm(LEARN_CONTENT_H),
                gap: mm(LEARN_BLOCK_GAP),
              }}
            >
              {kanjis.map((kanji, i) => (
                <div
                  key={`${kanji}-${i}`}
                  className="relative shrink-0"
                  style={{ height: mm(learnBlockH(job.perPage)) }}
                >
                  <LearnKanjiBlock kanji={kanji} perPage={job.perPage} />
                  {i < kanjis.length - 1 && (
                    <div
                      aria-hidden
                      className="absolute right-0 bottom-0 left-0"
                      style={{
                        borderBottom: `${mm(0.4)} dashed #b9c4b4`,
                        transform: `translateY(${mm(LEARN_BLOCK_GAP / 2)})`,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </A4Page>
        ))}
      </div>
      <PrintActionBar busy={busy} onSavePdf={savePdf} />
    </div>
  );
}

/* ---------- 学習ページPDF生成（canvas） ---------- */

interface RubyUnit {
  text: string;
  ruby?: string;
  width: number; // mm
}

function rubyUnits(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontMm: number,
  weight: number,
): RubyUnit[] {
  const units: RubyUnit[] = [];
  ctx.font = `${weight} ${fontMm * S}px ${FONT}`;
  const measure = (t: string) => ctx.measureText(t).width / S;
  for (const seg of tokenizeFurigana(text, printKnown)) {
    if (seg.ruby) {
      ctx.font = `700 ${fontMm * 0.45 * S}px ${FONT}`;
      const rubyW = measure(seg.ruby);
      ctx.font = `${weight} ${fontMm * S}px ${FONT}`;
      units.push({
        text: seg.text,
        ruby: seg.ruby,
        width: Math.max(measure(seg.text), rubyW),
      });
    } else {
      for (const ch of seg.text) {
        units.push({ text: ch, width: measure(ch) });
      }
    }
  }
  return units;
}

function wrapRubyUnits(units: RubyUnit[], maxWidthMm: number): RubyUnit[][] {
  const lines: RubyUnit[][] = [];
  let line: RubyUnit[] = [];
  let w = 0;
  for (const u of units) {
    if (line.length > 0 && w + u.width > maxWidthMm) {
      lines.push(line);
      line = [];
      w = 0;
      if (u.text === " " || u.text === "　") continue;
    }
    line.push(u);
    w += u.width;
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

/**
 * フリガナ付きテキストを折り返して描く。戻り値は使った高さ（mm）。
 * yMm は行ボックスの上端。ルビはひらがなの上に小さく描く。
 */
function drawRubyText(
  ctx: CanvasRenderingContext2D,
  text: string,
  xMm: number,
  yMm: number,
  fontMm: number,
  maxWidthMm: number,
  opts: {
    color?: string;
    weight?: number;
    lineHeightMm?: number;
    maxLines?: number;
  } = {},
): number {
  const weight = opts.weight ?? 500;
  const lineH = opts.lineHeightMm ?? fontMm * 1.9;
  let lines = wrapRubyUnits(rubyUnits(ctx, text, fontMm, weight), maxWidthMm);
  if (opts.maxLines !== undefined && lines.length > opts.maxLines) {
    lines = lines.slice(0, opts.maxLines);
    const last = lines[lines.length - 1];
    if (last) {
      // 最終行の末尾を「…」にして、あふれたことを示す
      while (
        last.length > 1 &&
        last.reduce((a, u) => a + u.width, 0) > maxWidthMm - fontMm
      ) {
        last.pop();
      }
      last.push({ text: "…", width: fontMm });
    }
  }
  lines.forEach((line, li) => {
    let x = xMm;
    const baseline = yMm + li * lineH + fontMm * 1.3;
    for (const u of line) {
      ctx.font = `${weight} ${fontMm * S}px ${FONT}`;
      ctx.fillStyle = opts.color ?? "#1a1a1a";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const baseW = ctx.measureText(u.text).width / S;
      ctx.fillText(u.text, (x + (u.width - baseW) / 2) * S, baseline * S);
      if (u.ruby) {
        ctx.font = `700 ${fontMm * 0.45 * S}px ${FONT}`;
        ctx.fillStyle = "#b03a2a";
        ctx.textAlign = "center";
        // ルビがひらがなに被らないよう、ひらがなの上端より上に置く
        ctx.fillText(u.ruby, (x + u.width / 2) * S, (baseline - fontMm * 1.14) * S);
        ctx.textAlign = "left";
      }
      x += u.width;
    }
  });
  return lines.length * lineH;
}

function drawStrokeBoxCanvas(
  ctx: CanvasRenderingContext2D,
  kanji: string,
  upto: number,
  xMm: number,
  yMm: number,
  sizeMm: number,
  opts: { light?: boolean; highlightLast?: boolean; numbers?: boolean; badge?: number; badgeR?: number } = {},
) {
  const data = STROKES[kanji];
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#8a978c";
  ctx.lineWidth = 0.45 * S;
  roundRectPath(ctx, xMm * S, yMm * S, sizeMm * S, sizeMm * S, 1.6 * S);
  ctx.fill();
  ctx.stroke();
  // 十字補助線
  // 縦横十字の点線補助線
  ctx.strokeStyle = "#93a892";
  ctx.lineWidth = 0.35 * S;
  ctx.setLineDash([1.6 * S, 1.3 * S]);
  ctx.beginPath();
  ctx.moveTo((xMm + sizeMm / 2) * S, yMm * S);
  ctx.lineTo((xMm + sizeMm / 2) * S, (yMm + sizeMm) * S);
  ctx.moveTo(xMm * S, (yMm + sizeMm / 2) * S);
  ctx.lineTo((xMm + sizeMm) * S, (yMm + sizeMm / 2) * S);
  ctx.stroke();
  ctx.setLineDash([]);
  if (data) {
    const scale = (sizeMm * S) / 109;
    ctx.save();
    ctx.translate(xMm * S, yMm * S);
    ctx.scale(scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = opts.light ? 3.8 : 3.4;
    data.strokes.slice(0, upto).forEach((d, i) => {
      ctx.strokeStyle = opts.light
        ? "#aebba9"
        : opts.highlightLast && i === upto - 1
          ? "#c8402e"
          : "#1a1a1a";
      ctx.stroke(new Path2D(d));
    });
    if (opts.numbers) {
      ctx.fillStyle = "#b03a2a";
      ctx.font = `700 ${9 * scale}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      data.numbers.slice(0, upto).forEach(([nx, ny], i) => {
        ctx.fillText(String(i + 1), nx * scale, ny * scale);
      });
    }
    ctx.restore();
  }
  if (opts.badge !== undefined) {
    const r = opts.badgeR ?? 2.6;
    const cx = xMm - r * 0.15;
    const cy = yMm - r * 0.15;
    ctx.fillStyle = "#c8402e";
    ctx.beginPath();
    ctx.arc(cx * S, cy * S, r * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${r * 1.28 * S}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(opts.badge), cx * S, cy * S + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
}

/* ---------- 成り立ち図解（canvas） ---------- */

function drawPrimCanvas(ctx: CanvasRenderingContext2D, prim: Prim) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (prim.t) {
    case "path": {
      const path = new Path2D(prim.d);
      if (prim.fill && prim.fill !== "none") {
        ctx.fillStyle = prim.fill;
        ctx.fill(path);
      }
      if (prim.stroke && prim.stroke !== "none") {
        ctx.strokeStyle = prim.stroke;
        ctx.lineWidth = prim.w ?? 5;
        ctx.setLineDash(prim.dash ? [6, 5] : []);
        ctx.stroke(path);
        ctx.setLineDash([]);
      }
      break;
    }
    case "circle": {
      ctx.beginPath();
      ctx.arc(prim.cx, prim.cy, prim.r, 0, Math.PI * 2);
      if (prim.fill && prim.fill !== "none") {
        ctx.fillStyle = prim.fill;
        ctx.fill();
      }
      if (prim.stroke && prim.stroke !== "none") {
        ctx.strokeStyle = prim.stroke;
        ctx.lineWidth = prim.w ?? 4;
        ctx.stroke();
      }
      break;
    }
    case "ellipse": {
      ctx.beginPath();
      ctx.ellipse(prim.cx, prim.cy, prim.rx, prim.ry, 0, 0, Math.PI * 2);
      if (prim.fill && prim.fill !== "none") {
        ctx.fillStyle = prim.fill;
        ctx.fill();
      }
      if (prim.stroke && prim.stroke !== "none") {
        ctx.strokeStyle = prim.stroke;
        ctx.lineWidth = prim.w ?? 4;
        ctx.stroke();
      }
      break;
    }
    case "line": {
      ctx.strokeStyle = prim.stroke ?? "#2b3a2f";
      ctx.lineWidth = prim.w ?? 5;
      ctx.setLineDash(prim.dash ? [6, 5] : []);
      ctx.beginPath();
      ctx.moveTo(prim.x1, prim.y1);
      ctx.lineTo(prim.x2, prim.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case "rect": {
      roundRectPath(ctx, prim.x, prim.y, prim.w, prim.h, prim.rx ?? 0);
      if (prim.fill && prim.fill !== "none") {
        ctx.fillStyle = prim.fill;
        ctx.fill();
      }
      if (prim.stroke && prim.stroke !== "none") {
        ctx.strokeStyle = prim.stroke;
        ctx.lineWidth = prim.sw ?? 4;
        ctx.stroke();
      }
      break;
    }
    case "text": {
      ctx.fillStyle = prim.fill ?? "#2b3a2f";
      ctx.font = `700 ${prim.size}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(prim.s, prim.x, prim.y);
      ctx.textAlign = "left";
      break;
    }
  }
}

function drawOriginDiagramCanvas(
  ctx: CanvasRenderingContext2D,
  kanji: string,
  xMm: number,
  yMm: number,
  wMm: number,
  hMm: number,
) {
  const { panels, ops, unitW, unitH } = diagramLayout(kanji);
  const scale = Math.min(wMm / unitW, hMm / unitH);
  const offsetX = xMm + (wMm - unitW * scale) / 2;
  const offsetY = yMm + (hMm - unitH * scale) / 2;
  ctx.save();
  ctx.translate(offsetX * S, offsetY * S);
  ctx.scale(scale * S, scale * S);
  panels.forEach((panel, i) => {
    ctx.save();
    ctx.translate(i * 136, 0);
    const isFinal = i === panels.length - 1;
    if (isFinal) {
      ctx.fillStyle = "#f7f3e6";
      ctx.strokeStyle = "#2f6b4f";
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, 3, 3, 94, 94, 12);
      ctx.fill();
      ctx.stroke();
    }
    for (const prim of panel.prims ?? []) drawPrimCanvas(ctx, prim);
    if (panel.glyph) {
      ctx.fillStyle = "#1a1a1a";
      ctx.font = `700 ${isFinal ? 64 : 60}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(panel.glyph, 50, 72);
      ctx.textAlign = "left";
    }
    if (panel.label) {
      ctx.fillStyle = "#555";
      ctx.font = `700 21px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(panel.label, 50, 121);
      ctx.textAlign = "left";
    }
    ctx.restore();
  });
  ops.forEach((op, i) => {
    ctx.fillStyle = op === "+" ? "#c8402e" : "#2f6b4f";
    ctx.font = `700 42px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(op, i * 136 + 118, 62);
    ctx.textAlign = "left";
  });
  ctx.restore();
}

/** フリガナ付きテキストの行数（レイアウト計算用） */
function countRubyLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontMm: number,
  maxWidthMm: number,
  weight = 500,
): number {
  return wrapRubyUnits(rubyUnits(ctx, text, fontMm, weight), maxWidthMm).length;
}

function drawLearnBlockCanvas(
  ctx: CanvasRenderingContext2D,
  kanji: string,
  xMm: number,
  yMm: number,
  wMm: number,
  hMm: number,
  perPage: LearnPerPage,
) {
  const info = learnInfo(kanji);
  const total = STROKES[kanji]?.strokes.length ?? 0;
  const diagram = originDiagram(kanji);

  if (perPage !== 1) {
    const P = LEARN_PARAMS[perPage];
    const stepGap = 0.8;
    const stepAvailW = P.stepsInLeft ? P.leftW : wMm;
    const stepSize = Math.min(
      P.stepSize,
      (stepAvailW - P.stepLabelW - 2 - stepGap * Math.max(0, total - 1)) /
        Math.max(1, total),
    );
    const stepRowH = P.stepPadTop + stepSize;
    const rowAH = hMm - P.writeBox - P.gap - (P.stepsInLeft ? 0 : stepRowH + P.gap);
    const examples =
      perPage === 4
        ? [[...info.examples].sort((a, b) => a.length - b.length)[0] ?? ""]
        : info.examples.slice(0, P.exampleCount);

    const drawSteps = (sx: number, sy: number) => {
      drawRubyText(ctx, "書き順", sx, sy + P.stepPadTop, P.stepFont, P.stepLabelW, {
        color: "#2f6b4f",
        weight: 700,
        lineHeightMm: P.stepFont * 1.85,
        maxLines: 1,
      });
      for (let i = 0; i < total; i++) {
        drawStrokeBoxCanvas(
          ctx,
          kanji,
          i + 1,
          sx + P.stepLabelW + 2 + i * (stepSize + stepGap),
          sy + P.stepPadTop,
          stepSize,
          { highlightLast: true, badge: i + 1, badgeR: P.badgeMm / 2 },
        );
      }
    };

    /* 左カラム: セクション高さを測って余白を均等に配る */
    const readLines = Math.min(
      2,
      countRubyLines(ctx, readingsText(info), P.readFont, P.leftW),
    );
    const wordsText = wordsInline(info, P.wordCount);
    const wordsLines = Math.min(2, countRubyLines(ctx, wordsText, P.midFont, P.leftW));
    const exampleLines = examples.reduce(
      (a, e) => a + Math.min(2, countRubyLines(ctx, `例文：${e}`, P.midFont, P.leftW)),
      0,
    );
    const sectionHs = [
      P.bigBox,
      readLines * P.readFont * 1.85,
      ...(P.stepsInLeft ? [stepRowH] : []),
      (wordsLines + exampleLines) * P.midFont * P.midLH,
    ];
    const extra = Math.max(0, rowAH - sectionHs.reduce((a, b) => a + b, 0));
    const sectionGap = sectionHs.length > 1 ? extra / (sectionHs.length - 1) : 0;
    let y = yMm;

    // 大きな字・意味・メタ情報
    drawStrokeBoxCanvas(ctx, kanji, total, xMm, y, P.bigBox, { numbers: true });
    const tx = xMm + P.bigBox + 3.5;
    const tw = P.leftW - P.bigBox - 3.5;
    ctx.fillStyle = "#1a1a1a";
    ctx.font = `700 ${P.titleFont * S}px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(kanji, tx * S, (y + P.titleFont * 1.18) * S);
    drawRubyText(ctx, info.meaning, tx + P.titleFont + 2.5, y, P.meaningFont, tw - P.titleFont - 2.5, {
      color: "#444",
      lineHeightMm: P.meaningFont * 1.8,
      maxLines: 1,
    });
    drawRubyText(
      ctx,
      metaText(info, total),
      tx,
      y + Math.max(P.titleFont * 1.25, P.meaningFont * 1.8),
      P.metaFont,
      tw,
      { color: "#555", lineHeightMm: P.metaFont * 1.8, maxLines: 1 },
    );
    y += P.bigBox + sectionGap;

    // 音読み・訓読み
    drawRubyText(ctx, readingsText(info), xMm, y, P.readFont, P.leftW, {
      lineHeightMm: P.readFont * 1.85,
      maxLines: 2,
    });
    y += readLines * P.readFont * 1.85 + sectionGap;

    if (P.stepsInLeft) {
      drawSteps(xMm, y);
      y += stepRowH + sectionGap;
    }

    // ことば・熟語／例文
    let wy = y;
    wy += drawRubyText(ctx, wordsText, xMm, wy, P.midFont, P.leftW, {
      lineHeightMm: P.midFont * P.midLH,
      maxLines: 2,
    });
    for (const e of examples) {
      wy += drawRubyText(ctx, `例文：${e}`, xMm, wy, P.midFont, P.leftW, {
        lineHeightMm: P.midFont * P.midLH,
        maxLines: 2,
      });
    }

    /* 右カラム: 成り立ち図解 */
    const rx = xMm + P.leftW + 4;
    const headingH = P.headingFont * 1.85;
    drawRubyText(ctx, `成り立ち・${info.type}`, rx, yMm, P.headingFont, P.diagramW, {
      color: "#2f6b4f",
      weight: 700,
      lineHeightMm: headingH,
      maxLines: 1,
    });
    drawOriginDiagramCanvas(ctx, kanji, rx, yMm + headingH + 0.6, P.diagramW, P.diagramH);
    const captionY = yMm + headingH + 0.6 + P.diagramH + 0.6;
    const captionMaxLines = Math.max(
      1,
      Math.floor((yMm + rowAH - captionY) / (P.captionFont * 1.85)),
    );
    drawRubyText(ctx, diagram.caption, rx, captionY, P.captionFont, P.diagramW, {
      lineHeightMm: P.captionFont * 1.85,
      maxLines: captionMaxLines,
    });

    if (!P.stepsInLeft) drawSteps(xMm, yMm + rowAH + P.gap);

    // なぞり・書くマス（ラベルなし、十字点線）
    const writeY = yMm + hMm - P.writeBox;
    drawStrokeBoxCanvas(ctx, kanji, total, xMm, writeY, P.writeBox, {
      light: true,
      numbers: true,
    });
    for (let i = 0; i < P.writeBlank; i++) {
      drawWritingBox(ctx, xMm + (P.writeBox + P.writeGap) * (i + 1), writeY, P.writeBox);
    }
    return;
  }

  /* 1字（大きく詳しく） */
  const writeBox = 24;
  let y = yMm;
  const bigBox = 36;
  drawStrokeBoxCanvas(ctx, kanji, total, xMm, y, bigBox, { numbers: true });
  const tx = xMm + bigBox + 4;
  const tw = wMm - bigBox - 4;
  ctx.fillStyle = "#1a1a1a";
  ctx.font = `700 ${8 * S}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(kanji, tx * S, (y + 8 * 1.18) * S);
  drawRubyText(ctx, info.meaning, tx + 11, y, 4.6, tw - 11, {
    color: "#444",
    lineHeightMm: 4.6 * 1.8,
    maxLines: 1,
  });
  let ty = y + 10.5;
  ty += drawRubyText(ctx, readingsText(info), tx, ty, 4.6, tw, {
    lineHeightMm: 4.6 * 1.85,
    maxLines: 2,
  });
  drawRubyText(ctx, metaText(info, total), tx, ty, 3.9, tw, {
    color: "#555",
    lineHeightMm: 3.9 * 1.8,
    maxLines: 1,
  });
  y += bigBox + 6;

  const stepGap = 1.2;
  const stepSize = Math.min(
    14,
    (wMm - stepGap * Math.max(0, total - 1)) / Math.max(1, total),
  );
  y += drawRubyText(ctx, "書き順", xMm, y, 4.4, wMm, {
    color: "#2f6b4f",
    weight: 700,
    lineHeightMm: 4.4 * 1.85,
    maxLines: 1,
  });
  y += 2.2;
  for (let i = 0; i < total; i++) {
    drawStrokeBoxCanvas(ctx, kanji, i + 1, xMm + i * (stepSize + stepGap), y, stepSize, {
      highlightLast: true,
      badge: i + 1,
    });
  }
  y += stepSize + 6;

  const colW = (wMm - 6) / 2;
  let ly = y;
  ly += drawRubyText(ctx, "ことば・熟語", xMm, ly, 4.4, colW, {
    color: "#2f6b4f",
    weight: 700,
    lineHeightMm: 4.4 * 1.85,
    maxLines: 1,
  });
  for (const wd of info.words) {
    const line = `${wordRubyText(wd.word, wd.reading)}${wd.meaning ? `　${wd.meaning}` : ""}`;
    ly += drawRubyText(ctx, line, xMm, ly, 4.6, colW, {
      weight: 600,
      lineHeightMm: 4.6 * 1.9,
      maxLines: 1,
    });
  }
  let ry = y;
  ry += drawRubyText(ctx, "例文", xMm + colW + 6, ry, 4.4, colW, {
    color: "#2f6b4f",
    weight: 700,
    lineHeightMm: 4.4 * 1.85,
    maxLines: 1,
  });
  for (const e of info.examples) {
    ry += drawRubyText(ctx, e, xMm + colW + 6, ry, 4.6, colW, {
      lineHeightMm: 4.6 * 1.9,
      maxLines: 2,
    });
  }
  y = Math.max(ly, ry) + 6;

  y += drawRubyText(ctx, `成り立ち・${info.type}`, xMm, y, 4.4, wMm, {
    color: "#2f6b4f",
    weight: 700,
    lineHeightMm: 4.4 * 1.85,
    maxLines: 1,
  });
  drawOriginDiagramCanvas(ctx, kanji, xMm, y, wMm, 64);
  y += 64;
  drawRubyText(ctx, diagram.caption, xMm, y, 4.2, wMm, {
    lineHeightMm: 4.2 * 1.85,
    maxLines: 2,
  });

  const writeY = yMm + hMm - writeBox;
  drawStrokeBoxCanvas(ctx, kanji, total, xMm, writeY, writeBox, {
    light: true,
    numbers: true,
  });
  for (let i = 0; i < 6; i++) {
    drawWritingBox(ctx, xMm + (writeBox + 3) * (i + 1), writeY, writeBox);
  }
}

async function buildLearnPdf(job: LearnPrintJob, today: string): Promise<Blob> {
  printKnown = knownSetForGrade(job.grade ?? 1);
  const img = await loadCampImage();
  const pages = chunk(job.kanjis, job.perPage);
  const total = pages.length;
  const canvases: HTMLCanvasElement[] = [];
  const blockH = learnBlockH(job.perPage);

  pages.forEach((kanjis, pi) => {
    const [canvas, ctx] = newPageCanvas();
    drawHeader(ctx, img, job.title, job.subtitle, today, pi === 0, true);
    kanjis.forEach((kanji, i) => {
      const y = LEARN_TOP + i * (blockH + LEARN_BLOCK_GAP);
      drawLearnBlockCanvas(ctx, kanji, LEARN_MARGIN, y, LEARN_CONTENT_W, blockH, job.perPage);
      if (i < kanjis.length - 1) {
        ctx.strokeStyle = "#b9c4b4";
        ctx.lineWidth = 0.4 * S;
        ctx.setLineDash([1.6 * S, 1.2 * S]);
        ctx.beginPath();
        ctx.moveTo(LEARN_MARGIN * S, (y + blockH + LEARN_BLOCK_GAP / 2) * S);
        ctx.lineTo((PAGE_W - LEARN_MARGIN) * S, (y + blockH + LEARN_BLOCK_GAP / 2) * S);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
    drawFooter(ctx, pi + 1, total, LEARN_MARGIN);
    canvases.push(canvas);
  });

  const jpegs: Uint8Array[] = [];
  for (const canvas of canvases) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) throw new Error("canvas export failed");
    jpegs.push(new Uint8Array(await blob.arrayBuffer()));
  }
  return assemblePdf(jpegs);
}

/* ---------- ぬりえ原画（A4 1枚・白地） ---------- */

export type ColoringPrintGrade = 1 | 2;

interface ColoringPrintConfig {
  title: string;
  fileBase: string;
  ariaLabel: string;
  pieces: ColoringPiece[];
  deco: { d: string; fill: string; stroke: string; width: number }[];
  viewBox: string;
  dotR: number;
  strokeW: number;
}

const COLORING_PRINT_CONFIGS: Record<ColoringPrintGrade, ColoringPrintConfig> = {
  1: {
    title: "ペンギンの ぺん 46字ピースぬりえ（シート①〜③）",
    fileBase: "mimi-nurie",
    ariaLabel: "ペンギンのぺんの46字ピースぬりえ原画",
    pieces: COLORING_PIECES,
    deco: COLORING_DECO,
    viewBox: COLORING_VIEWBOX,
    dotR: 5,
    strokeW: 2,
  },
  2: {
    title: "パンダの ぱん 25字ピースぬりえ（シート④）",
    fileBase: "maru-nurie",
    ariaLabel: "パンダのぱんの25字ピースぬりえ原画",
    pieces: COLORING2_PIECES,
    deco: COLORING2_DECO,
    viewBox: COLORING2_VIEWBOX,
    dotR: 5.5,
    strokeW: 2,
  },
};

const COLORING_INSTRUCTION =
  "Aになったら なぞろう。復習でも 書けたら、いろの まると おなじ いろで ぬろう。";

const LEGEND_ORDER: PieceColor[] = [
  "kuro", "kogecha", "cha", "hada", "aka", "pink", "kiiro",
  "orenji", "midori", "ao", "murasaki",
];

function legendOf(config: ColoringPrintConfig): { color: PieceColor; count: number }[] {
  return LEGEND_ORDER.map((color) => ({
    color,
    count: config.pieces.filter((p) => p.color === color).length,
  })).filter((item) => item.count > 0);
}

function ColoringOriginalSvg({ config }: { config: ColoringPrintConfig }) {
  return (
    <svg
      viewBox={config.viewBox}
      className="h-full w-full"
      role="img"
      aria-label={config.ariaLabel}
      preserveAspectRatio="xMidYMid meet"
    >
      {config.pieces.map((piece) => (
        <g key={piece.kanji}>
          <path
            d={piece.d}
            fill="#ffffff"
            stroke="#33302e"
            strokeWidth={config.strokeW}
            strokeLinejoin="round"
          />
          <circle
            cx={piece.dot[0]}
            cy={piece.dot[1]}
            r={config.dotR}
            fill={PIECE_COLORS[piece.color].fill}
            stroke="#33302e"
            strokeWidth={config.strokeW * 0.6}
          />
          <text
            x={piece.cx}
            y={piece.cy}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={piece.fs ?? 21}
            fontWeight="700"
            fill="#9fb0bc"
          >
            {piece.kanji}
          </text>
        </g>
      ))}
      {config.deco.map((d, i) => (
        <path
          key={i}
          d={d.d}
          fill={d.fill}
          stroke={d.stroke}
          strokeWidth={d.width}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

async function buildColoringPdf(
  config: ColoringPrintConfig,
  today: string,
): Promise<Blob> {
  const [canvas, ctx] = newPageCanvas();
  const margin = 10;
  const contentW = PAGE_W - margin * 2;
  // タイトル＋名前欄
  drawRubyText(ctx, config.title, margin, margin, 7.5, 130, {
    weight: 700,
    lineHeightMm: 11,
  });
  ctx.font = `500 ${4 * S}px ${FONT}`;
  ctx.fillStyle = "#1a1a1a";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("なまえ", 152 * S, (margin + 9) * S);
  ctx.strokeStyle = "#9aa79b";
  ctx.lineWidth = 0.5 * S;
  ctx.beginPath();
  ctx.moveTo(166 * S, (margin + 9.5) * S);
  ctx.lineTo((PAGE_W - margin) * S, (margin + 9.5) * S);
  ctx.stroke();
  // 使い方ボックス
  const boxY = margin + 14;
  ctx.fillStyle = "#fff6e3";
  roundRectPath(ctx, margin * S, boxY * S, contentW * S, 15 * S, 3 * S);
  ctx.fill();
  ctx.strokeStyle = "#e8c26a";
  ctx.lineWidth = 0.5 * S;
  ctx.stroke();
  drawRubyText(ctx, COLORING_INSTRUCTION, margin + 4, boxY + 1.5, 4.2, contentW - 8, {
    weight: 600,
    lineHeightMm: 7.5,
  });
  // 原画（viewBoxを本文幅に収める）
  const [vbX = 0, vbY = 0, vbW = 100, vbH = 100] = config.viewBox.split(" ").map(Number);
  const legend = legendOf(config);
  const legendRows = legend.length > 6 ? 2 : 1;
  const artTop = boxY + 17;
  const artH = PAGE_H - margin - 7 - (4 + legendRows * 6) - artTop; // 凡例＋フッター分を除く
  const scale = Math.min(contentW / vbW, artH / vbH);
  const artW = vbW * scale;
  const artX = margin + (contentW - artW) / 2;
  ctx.save();
  ctx.translate((artX - vbX * scale) * S, (artTop - vbY * scale) * S);
  ctx.scale(scale * S, scale * S);
  for (const piece of config.pieces) {
    const path = new Path2D(piece.d);
    ctx.fillStyle = "#ffffff";
    ctx.fill(path);
    ctx.strokeStyle = "#33302e";
    ctx.lineWidth = config.strokeW;
    ctx.lineJoin = "round";
    ctx.stroke(path);
    ctx.beginPath();
    ctx.arc(piece.dot[0], piece.dot[1], config.dotR, 0, Math.PI * 2);
    ctx.fillStyle = PIECE_COLORS[piece.color].fill;
    ctx.fill();
    ctx.lineWidth = config.strokeW * 0.6;
    ctx.stroke();
    ctx.font = `700 ${piece.fs ?? 21}px ${FONT}`;
    ctx.fillStyle = "#9fb0bc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(piece.kanji, piece.cx, piece.cy);
  }
  for (const d of config.deco) {
    const path = new Path2D(d.d);
    if (d.fill !== "none") {
      ctx.fillStyle = d.fill;
      ctx.fill(path);
    }
    if (d.stroke !== "none" && d.width > 0) {
      ctx.strokeStyle = d.stroke;
      ctx.lineWidth = d.width;
      ctx.lineCap = "round";
      ctx.stroke(path);
    }
  }
  ctx.restore();
  // 色の凡例（多いときは2段）
  let legendY = PAGE_H - margin - 7 - legendRows * 6;
  let lx = margin;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const item of legend) {
    const label = `${PIECE_COLORS[item.color].label} ${item.count}`;
    ctx.font = `600 ${3.8 * S}px ${FONT}`;
    const itemW = 6 + ctx.measureText(label).width / S + 5;
    if (lx + itemW > PAGE_W - margin && lx > margin) {
      lx = margin;
      legendY += 6;
    }
    ctx.beginPath();
    ctx.arc((lx + 2.4) * S, (legendY + 2.4) * S, 2.4 * S, 0, Math.PI * 2);
    ctx.fillStyle = PIECE_COLORS[item.color].fill;
    ctx.fill();
    ctx.strokeStyle = "#33302e";
    ctx.lineWidth = 0.4 * S;
    ctx.stroke();
    ctx.fillStyle = "#1a1a1a";
    ctx.fillText(label, (lx + 6) * S, (legendY + 2.6) * S);
    lx += itemW;
  }
  drawFooter(ctx, 1, 1);
  void today;
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) throw new Error("canvas export failed");
  return assemblePdf([new Uint8Array(await blob.arrayBuffer())]);
}

export function ColoringPrintSheet({
  grade,
  today,
  onBack,
}: {
  grade: ColoringPrintGrade;
  today: string;
  onBack: () => void;
}) {
  const config = COLORING_PRINT_CONFIGS[grade];
  const legend = legendOf(config);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  const savePdf = async () => {
    setBusy(true);
    setError("");
    try {
      const blob = await buildColoringPdf(config, today);
      await shareOrDownloadPdf(blob, `${config.fileBase}-${today}.pdf`, config.title);
    } catch {
      setError("PDFを作れませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="mb-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 font-bold"
          >
            ← ぬりえに戻る
          </button>
          <span className="rounded-full bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-bold">
            {grade === 1 ? "シート①〜③" : "シート④"}用・A4縦・全1ページ（原画）
          </span>
        </div>
        <div className="rounded-2xl bg-[var(--surface)] p-4 text-sm leading-relaxed">
          <p className="font-round text-base font-bold">印刷のしかた（A4実寸）</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              <b>「PDFを保存・共有」</b>を押すと、A4サイズのPDFができます。iPhoneでは共有先から
              <b>「プリント」</b>（AirPrint）や「ファイルに保存」が選べます。
            </li>
            <li>
              パソコンのブラウザでは<b>「印刷する」</b>から直接印刷もできます。用紙は<b>A4</b>、
              倍率は<b>100%（実際のサイズ）</b>、余白は<b>なし</b>にしてください。
            </li>
            <li>今の塗り状態は入らない、白地の原画です。何枚でも印刷できます。</li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={savePdf}
              className="flex-1 rounded-full bg-[var(--accent)] px-5 py-3.5 text-base font-bold whitespace-nowrap text-[var(--on-accent)] disabled:opacity-50"
            >
              {busy ? "PDFを作っています…" : "📄 PDFを保存・共有（A4）"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] px-5 py-3.5 text-base font-bold whitespace-nowrap text-[var(--accent)]"
            >
              🖨️ 印刷する
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 font-bold text-[var(--grade-c)]">
              {error}
            </p>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">
            アプリ内で「印刷する」が開かない場合は、PDFを保存してから印刷してください（こちらが確実です）。
          </p>
        </div>
      </div>

      <div className="a4-pages">
        <A4Page pageNo={1} totalPages={1} marginMm={10} footerMm={7}>
          <div
            className="flex shrink-0 items-start justify-between"
            style={{ height: mm(14), gap: mm(4) }}
          >
            <h2
              className="font-round font-bold"
              style={{ fontSize: mm(7.5), lineHeight: 1.85 }}
            >
              <PrintRubyText text={config.title} fontMm={7.5} bold lineHeight={1.85} />
            </h2>
            <p className="shrink-0" style={{ fontSize: mm(4), paddingTop: mm(3) }}>
              なまえ
              <span
                className="inline-block align-bottom"
                style={{
                  width: mm(34),
                  marginLeft: mm(2),
                  borderBottom: `${mm(0.5)} solid #9aa79b`,
                }}
              >
                &nbsp;
              </span>
            </p>
          </div>
          <div
            className="shrink-0"
            style={{
              height: mm(15),
              backgroundColor: "#fff6e3",
              border: `${mm(0.5)} solid #e8c26a`,
              borderRadius: mm(3),
              padding: `${mm(1.5)} ${mm(4)}`,
              overflow: "hidden",
            }}
          >
            <p style={{ fontSize: mm(4.2), lineHeight: 1.8 }}>
              <PrintRubyText text={COLORING_INSTRUCTION} fontMm={4.2} lineHeight={1.8} />
            </p>
          </div>
          <div className="min-h-0 flex-1" style={{ paddingTop: mm(2) }}>
            <ColoringOriginalSvg config={config} />
          </div>
          <div
            className="flex shrink-0 flex-wrap items-center"
            style={{
              minHeight: mm(10),
              gap: `${mm(1)} ${mm(5)}`,
              fontSize: mm(3.8),
              paddingTop: mm(2),
            }}
          >
            {legend.map((item) => (
              <span key={item.color} className="flex items-center" style={{ gap: mm(1.6) }}>
                <span
                  className="inline-block rounded-full"
                  style={{
                    width: mm(4.8),
                    height: mm(4.8),
                    backgroundColor: PIECE_COLORS[item.color].fill,
                    border: `${mm(0.4)} solid #33302e`,
                  }}
                />
                <span className="font-round font-bold">
                  {PIECE_COLORS[item.color].label} {item.count}
                </span>
              </span>
            ))}
          </div>
        </A4Page>
      </div>

      <PrintActionBar busy={busy} onSavePdf={savePdf} />
    </div>
  );
}
