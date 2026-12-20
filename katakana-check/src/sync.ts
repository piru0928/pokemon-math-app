// 同期コード: サーバーを使わず、学習データを圧縮した文字列／QRで別のスマホへ渡す。
// コードにはアプリ種別（kanji / hiragana / katakana）を含め、取り違えを防ぐ。個人情報は含めない。
import QRCode from "qrcode";
import type { Row } from "./api";

export type SyncApp = "kanji" | "hiragana" | "katakana";
export interface SyncData {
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
}
export interface DecodedSync {
  app: SyncApp;
  at: string;
  gentleness: string | null;
  data: SyncData;
}
export interface MergeStats {
  added: number;
  updated: number;
  kept: number;
  learnedAdded: number;
  attemptsAdded: number;
  totalRows: number;
}

const PREFIX: Record<SyncApp, string> = { kanji: "KANJI", hiragana: "HIRA", katakana: "KATA" };
const APP_LABEL: Record<SyncApp, string> = { kanji: "かんじ", hiragana: "ひらがな", katakana: "カタカナ" };

/* CRC32（コードの破損・コピー漏れ検出用） */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes: Uint8Array): string {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
}

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    const CS = (globalThis as { CompressionStream?: typeof CompressionStream }).CompressionStream;
    if (!CS) return null;
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CS("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}
async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const DS = (globalThis as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream;
  if (!DS) throw new Error("このブラウザでは同期コードを読み取れません。新しいブラウザで開いてください。");
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DS("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeSync(
  app: SyncApp,
  data: SyncData,
  gentleness: string,
): Promise<string> {
  const payload = {
    v: 1,
    app,
    at: new Date().toISOString(),
    g: gentleness,
    rows: data.rows.map((r) => [
      r.kanji, r.grade, r.lastChecked, r.nextDue, r.streak, r.reviewedAt, r.memo || "",
    ]),
    learned: data.learned.map((l) => [l.kanji, l.learnedAt]),
    // 履歴は新しい順で最大100件まで（コードをQRに収めるため）
    attempts: data.attempts.slice(0, 100).map((a) => [a.kanji, a.result, a.gradeAfter, a.date, (a.reviewed ? 1 : 0) + (a.reviewedOnly ? 2 : 0)]),
  };
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  const gz = await gzip(raw);
  const body = gz ?? raw;
  return `${PREFIX[app]}1.${gz ? "g" : "r"}.${toB64Url(body)}.${crc32(body)}`;
}

const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);
const dateOrNull = (v: unknown): string | null => (isDate(v) ? v.slice(0, 10) : null);

export async function decodeSync(input: string, expected: SyncApp): Promise<DecodedSync> {
  // URL（#sync=...）や前後の空白・改行が混ざっていても拾えるようにする
  let code = input.trim();
  const hashMatch = code.match(/[#?&]sync=([^&\s]+)/);
  if (hashMatch) {
    try { code = decodeURIComponent(hashMatch[1]); } catch { code = hashMatch[1]; }
  }
  code = code.replace(/\s+/g, "");
  const m = code.match(/^(KANJI|HIRA|KATA)1\.([gr])\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})$/);
  if (!m) {
    throw new Error("同期コードの形が違います。コード全体をコピーできているか確認してください。");
  }
  const app: SyncApp = m[1] === "KANJI" ? "kanji" : m[1] === "HIRA" ? "hiragana" : "katakana";
  if (app !== expected) {
    throw new Error(
      `これは「${APP_LABEL[app]}」用の同期コードです。「${APP_LABEL[expected]}」の画面で取り込んでください。`,
    );
  }
  let body: Uint8Array;
  try {
    body = fromB64Url(m[3]);
  } catch {
    throw new Error("同期コードが壊れています。もう一度コピーし直してください。");
  }
  if (crc32(body) !== m[4]) {
    throw new Error("同期コードが途中で切れているか、壊れています。全体をコピーし直してください。");
  }
  let parsed: Record<string, unknown>;
  try {
    const raw = m[2] === "g" ? await gunzip(body) : body;
    parsed = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof Error && e.message.includes("ブラウザ")) throw e;
    throw new Error("同期コードを読み取れませんでした。");
  }
  if (parsed.app !== expected || !Array.isArray(parsed.rows)) {
    throw new Error("同期コードの中身が違います。");
  }
  const rows: Row[] = [];
  for (const r of parsed.rows as unknown[]) {
    if (!Array.isArray(r) || typeof r[0] !== "string" || !r[0]) continue;
    const grade = r[1] === "A" || r[1] === "B" || r[1] === "C" ? r[1] : null;
    if (!grade) continue;
    rows.push({
      kanji: r[0].slice(0, 4),
      grade,
      lastChecked: dateOrNull(r[2]),
      nextDue: dateOrNull(r[3]),
      streak: typeof r[4] === "number" && Number.isFinite(r[4]) ? Math.max(0, Math.min(99, Math.floor(r[4]))) : 0,
      reviewedAt: dateOrNull(r[5]),
      memo: typeof r[6] === "string" ? r[6].slice(0, 500) : "",
    });
    if (rows.length >= 1000) break;
  }
  const learned: SyncData["learned"] = [];
  if (Array.isArray(parsed.learned)) {
    for (const l of parsed.learned as unknown[]) {
      if (Array.isArray(l) && typeof l[0] === "string" && isDate(l[1])) {
        learned.push({ kanji: l[0].slice(0, 4), learnedAt: (l[1] as string).slice(0, 10) });
      }
      if (learned.length >= 1000) break;
    }
  }
  const attempts: SyncData["attempts"] = [];
  if (Array.isArray(parsed.attempts)) {
    for (const a of parsed.attempts as unknown[]) {
      if (!Array.isArray(a) || typeof a[0] !== "string" || !isDate(a[3])) continue;
      const result = ["good", "shaky", "bad", "manual"].includes(a[1] as string)
        ? (a[1] as SyncData["attempts"][number]["result"])
        : "manual";
      const gradeAfter = a[2] === "A" || a[2] === "B" || a[2] === "C" ? a[2] : null;
      const flags = typeof a[4] === "number" ? a[4] : 0;
      attempts.push({ kanji: a[0].slice(0, 4), result, gradeAfter, date: (a[3] as string).slice(0, 10), reviewed: !!(flags & 1), reviewedOnly: !!(flags & 2) });
      if (attempts.length >= 500) break;
    }
  }
  return {
    app,
    at: typeof parsed.at === "string" ? parsed.at : "",
    gentleness: typeof parsed.g === "string" ? parsed.g : null,
    data: { rows, learned, attempts },
  };
}

/**
 * 安全マージ: 字ごとに「判定日が新しい方」を優先し、同じ日なら復習ずみが付いた方を残す。
 * どちらか片方にしかない字はそのまま残すので、取り込みで判定が消えることはない。
 */
export function mergeSync(local: SyncData, incoming: SyncData): { data: SyncData; stats: MergeStats } {
  const rows = new Map(local.rows.map((r) => [r.kanji, { ...r }]));
  let added = 0, updated = 0, kept = 0;
  for (const inc of incoming.rows) {
    const cur = rows.get(inc.kanji);
    if (!cur) {
      rows.set(inc.kanji, { ...inc });
      added++;
      continue;
    }
    const curDate = cur.lastChecked ?? "";
    const incDate = inc.lastChecked ?? "";
    const incWins =
      incDate > curDate ||
      (incDate === curDate && !!inc.reviewedAt && !cur.reviewedAt) ||
      (incDate === curDate && (inc.reviewedAt ?? "") > (cur.reviewedAt ?? ""));
    if (incWins) {
      rows.set(inc.kanji, { ...inc, memo: inc.memo || cur.memo });
      updated++;
    } else {
      if (!cur.memo && inc.memo) cur.memo = inc.memo;
      kept++;
    }
  }
  const learned = new Map(local.learned.map((l) => [l.kanji, l.learnedAt]));
  let learnedAdded = 0;
  for (const l of incoming.learned) {
    const cur = learned.get(l.kanji);
    if (!cur) {
      learned.set(l.kanji, l.learnedAt);
      learnedAdded++;
    } else if (l.learnedAt < cur) {
      learned.set(l.kanji, l.learnedAt); // 最初に学んだ日を残す
    }
  }
  const attemptKey = (a: SyncData["attempts"][number]) =>
    `${a.kanji}|${a.result}|${a.gradeAfter ?? ""}|${a.date}|${a.reviewed ? 1 : 0}${a.reviewedOnly ? 1 : 0}`;
  const attempts = new Map(local.attempts.map((a) => [attemptKey(a), a]));
  let attemptsAdded = 0;
  for (const a of incoming.attempts) {
    if (!attempts.has(attemptKey(a))) {
      attempts.set(attemptKey(a), a);
      attemptsAdded++;
    }
  }
  const mergedAttempts = [...attempts.values()]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 200);
  const mergedRows = [...rows.values()];
  return {
    data: {
      rows: mergedRows,
      learned: [...learned.entries()].map(([kanji, learnedAt]) => ({ kanji, learnedAt })),
      attempts: mergedAttempts,
    },
    stats: { added, updated, kept, learnedAdded, attemptsAdded, totalRows: mergedRows.length },
  };
}

/** QR画像（data URL）。長すぎて作れない場合は null（コードのコピーで渡してもらう）。 */
export async function qrDataUrl(text: string): Promise<string | null> {
  for (const level of ["M", "L"] as const) {
    try {
      return await QRCode.toDataURL(text, {
        errorCorrectionLevel: level,
        width: 720,
        margin: 2,
        color: { dark: "#1d2b22", light: "#ffffff" },
      });
    } catch {
      /* 次のレベルで試す */
    }
  }
  return null;
}
