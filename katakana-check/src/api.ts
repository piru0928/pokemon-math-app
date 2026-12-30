// GitHub Pages 静的版 API: サーバーを使わず localStorage に保存する。
// キーは他アプリと衝突しないよう固有接頭辞 kanji-check: を付ける。
export const STORAGE_PREFIX = "katakana-check:v1:";
const KEY = STORAGE_PREFIX + "state";

export interface Row {
  kanji: string;
  grade: "A" | "B" | "C";
  lastChecked: string | null;
  nextDue: string | null;
  streak: number;
  reviewedAt: string | null;
  memo: string;
}
export interface Attempt {
  id: number;
  kanji: string;
  result: "good" | "shaky" | "bad" | "manual";
  gradeAfter: "A" | "B" | "C" | null;
  date: string;
  /** この記録で復習ずみが新しく付いた（学習グラフ用。旧データには無い） */
  reviewed?: boolean;
  /** 復習マークだけの記録（判定した字数には数えない） */
  reviewedOnly?: boolean;
}
interface ColoringState {
  seen: { kanji: string; stage: number }[];
  lastChanges: { kanji: string; from: number; to: number }[];
}
interface Store {
  version: 1;
  rows: Record<string, Row>;
  learned: Record<string, string>;
  attempts: Attempt[];
  coloring: Record<string, ColoringState>;
  nextAttemptId: number;
}
const empty = (): Store => ({ version: 1, rows: {}, learned: {}, attempts: [], coloring: {}, nextAttemptId: 1 });

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const p = JSON.parse(raw) as Partial<Store>;
    return { ...empty(), ...p, rows: p.rows ?? {}, learned: p.learned ?? {}, attempts: p.attempts ?? [], coloring: p.coloring ?? {} };
  } catch { return empty(); }
}
function save(s: Store) { localStorage.setItem(KEY, JSON.stringify(s)); }
function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const MANUAL_DUE: Record<"A"|"AA"|"B"|"C", number> = { AA: 30, A: 14, B: 2, C: 1 };
// AA = 一度Aになって、期間をあけてもう一度書けた（ぬりえが塗れる）。
// 保存形式は従来どおり grade:"A" + reviewedAt で表し、既存データと互換を保つ。
type GradeArg = "AA" | "A" | "B" | "C" | "none";

function applyGrade(s: Store, kanji: string, grade: GradeArg, today: string): Row | null {
  if (grade === "none") { delete s.rows[kanji]; return null; }
  const existing = s.rows[kanji];
  const storedGrade = grade === "AA" ? "A" : grade;
  const newlyReviewed = grade === "AA" && !existing?.reviewedAt;
  const row: Row = {
    kanji, grade: storedGrade, lastChecked: today, nextDue: addDays(today, MANUAL_DUE[grade]),
    streak: grade === "AA" ? Math.max(existing?.streak ?? 0, 3) : grade === "A" ? Math.max(existing?.streak ?? 0, 2) : 0,
    // AAで塗れるようにし、Aを選んだらAAではなくAに戻す（塗りは外れる）
    reviewedAt: grade === "AA" ? (existing?.reviewedAt ?? today) : null,
    memo: existing?.memo ?? "",
  };
  s.rows[kanji] = row;
  s.attempts.unshift({ id: s.nextAttemptId++, kanji, result: "manual", gradeAfter: storedGrade, date: today, reviewed: newlyReviewed || undefined });
  return row;
}

export const api = {
  async getState(_args: Record<string, never> = {}) {
    const s = load();
    return {
      rows: Object.values(s.rows),
      learned: Object.entries(s.learned).map(([kanji, learnedAt]) => ({ kanji, learnedAt })),
      attempts: [...s.attempts].sort((a,b)=>b.id-a.id).slice(0,1000),
    };
  },
  async setGrade(args: { kanji: string; grade: GradeArg; today: string }) {
    const s = load(); const row = applyGrade(s, args.kanji, args.grade, args.today); save(s); return { row };
  },
  async setGrades(args: { items: { kanji: string; grade: GradeArg }[]; today: string }) {
    const s = load(); for (const it of args.items) applyGrade(s, it.kanji, it.grade, args.today); save(s);
    return { updated: args.items.length };
  },
  async updateMemo(args: { kanji: string; memo: string; nextDue: string | null; today: string }) {
    const s = load(); const ex = s.rows[args.kanji];
    const row: Row = {
      kanji: args.kanji, grade: ex?.grade ?? "B", lastChecked: ex?.lastChecked ?? args.today,
      nextDue: args.nextDue ?? ex?.nextDue ?? addDays(args.today, 2), streak: ex?.streak ?? 0,
      reviewedAt: ex?.reviewedAt ?? null, memo: args.memo.slice(0,500),
    };
    s.rows[args.kanji] = row; save(s); return { row };
  },
  async recordResult(args: { kanji: string; result: "good"|"shaky"|"bad"; today: string }) {
    const s = load(); const ex = s.rows[args.kanji];
    let grade: "A"|"B"|"C", streak: number, dueIn: number;
    if (args.result === "bad") { grade="C"; streak=0; dueIn=1; }
    else if (args.result === "shaky") { grade="B"; streak=0; dueIn=2; }
    else { streak=(ex?.streak??0)+1; if (streak>=2){grade="A"; dueIn=streak===2?7:streak===3?14:30;} else {grade="B"; dueIn=3;} }
    // AA（ぬりえが塗れる）になるのは、Aだった字を期間をあけて（前回と別の日に）
    // もう一度書けたときだけ。同じ日に繰り返してもAAにはならない。
    const becomesAA = grade === "A" && ex?.grade === "A" && !ex.reviewedAt && args.result === "good"
      && !!ex.lastChecked && ex.lastChecked < args.today;
    if (becomesAA) dueIn = Math.max(dueIn, 14);
    // Aのまま同じ日に書けた場合は、明日また出してAAに挑戦できるようにする
    if (grade === "A" && ex?.grade === "A" && !ex.reviewedAt && args.result === "good" && !becomesAA) dueIn = 1;
    const row: Row = {
      kanji: args.kanji, grade, lastChecked: args.today, nextDue: addDays(args.today, dueIn), streak,
      reviewedAt: grade !== "A" ? null : becomesAA ? args.today : (ex?.reviewedAt ?? null),
      memo: ex?.memo ?? "",
    };
    s.rows[args.kanji]=row;
    s.attempts.unshift({ id: s.nextAttemptId++, kanji: args.kanji, result: args.result, gradeAfter: grade, date: args.today, reviewed: !!row.reviewedAt && !ex?.reviewedAt });
    save(s); return { row };
  },
  async setLearned(args: { kanji: string; learned: boolean; today: string }) {
    const s = load();
    if (!args.learned) { delete s.learned[args.kanji]; save(s); return { learned: null }; }
    s.learned[args.kanji]=args.today; save(s);
    return { learned: { kanji: args.kanji, learnedAt: args.today } };
  },
  async setReviewed(args: { kanji: string; reviewed: boolean; today: string }) {
    const s = load(); const ex = s.rows[args.kanji];
    if (!ex || ex.grade!=="A") return { row: ex ?? null };
    const newly = args.reviewed && !ex.reviewedAt;
    ex.reviewedAt = args.reviewed ? args.today : null;
    if (newly) s.attempts.unshift({ id: s.nextAttemptId++, kanji: args.kanji, result: "manual", gradeAfter: "A", date: args.today, reviewed: true, reviewedOnly: true });
    save(s); return { row: { ...ex } };
  },
  async getColoringState(args: { grade?: 1|2 } = {}) {
    const s = load(); const c = s.coloring[String(args.grade ?? 1)];
    return { seen: c?.seen ?? [], lastChanges: c?.lastChanges ?? [] };
  },
  async saveColoringState(args: { grade?: 1|2; seen: {kanji:string;stage:number}[]; lastChanges:{kanji:string;from:number;to:number}[] }) {
    const s = load(); s.coloring[String(args.grade ?? 1)] = { seen: args.seen, lastChanges: args.lastChanges }; save(s);
    return { ok: true };
  },
  async importData(args: {
    confirm: true;
    rows: Row[];
    learned: { kanji: string; learnedAt: string }[];
    attempts: { kanji: string; result: Attempt["result"]; gradeAfter: Attempt["gradeAfter"]; date: string; reviewed?: boolean; reviewedOnly?: boolean }[];
  }) {
    const s = load();
    s.rows = Object.fromEntries(args.rows.map((r) => [r.kanji, { ...r }]));
    s.learned = Object.fromEntries(args.learned.map((l) => [l.kanji, l.learnedAt]));
    // 履歴は新しい順（先頭が最新）で受け取る前提。idを振り直す
    s.attempts = args.attempts.map((a, i) => ({ ...a, id: args.attempts.length - i }));
    s.nextAttemptId = args.attempts.length + 1;
    save(s);
    return { ok: true, rows: args.rows.length };
  },
  async resetAll(_args: { confirm: true }) { localStorage.removeItem(KEY); return { ok: true }; },
};

// ApiResponse 互換型（元のサーバー版と同じ呼び出し側コードをそのまま使うため）
export type ApiResponse<T, K extends keyof T> = T[K] extends (...a: never[]) => Promise<infer R> ? R : never;
export type ApiRequest<T, K extends keyof T> = T[K] extends (a: infer A) => unknown ? A : never;
