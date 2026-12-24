// ぶんしょうだい 1年生の問題
// 1問 = { text, answer, unit(数の単位), choices?, fig?(絵), shiki?(しき), h1, h2?(ヒントの絵), why }
const G1 = (() => {
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  const two = list => shuffle(list).slice(0, 2);

  const POKE = ["ピカチュウ", "イーブイ", "フシギダネ", "ヒトカゲ", "ゼニガメ", "プリン", "ニャース", "ヤドン", "カビゴン", "ピッピ"];
  // [なまえ, 絵, 数え方]
  const ITEM = [["きのみ", "🍒", "こ"], ["りんご", "🍎", "こ"], ["あめ", "🍬", "こ"], ["ボール", "⚽", "こ"], ["はな", "🌼", "ほん"], ["シール", "⭐", "まい"]];
  const HON = ["ほん", "ぽん", "ほん", "ぼん", "ほん", "ほん", "ぽん", "ほん", "ぽん", "ぽん"];
  const num = (n, unit) => {
    if (unit === "ほん") return n + (n % 10 === 0 ? "ぽん" : HON[n % 10]);
    if (unit === "ひき") return n + ([1, 6, 8, 0].includes(n % 10) ? "ぴき" : n % 10 === 3 ? "びき" : "ひき");
    return n + unit;
  };

  // ── 絵をつくる部品 ──
  const row = (icon, n, cross = 0) => {
    let s = "";
    for (let i = 0; i < n; i++) {
      s += `<span class="it${i >= n - cross ? " x" : ""}">${icon}</span>` + (i % 5 === 4 ? '<span class="gap"></span>' : "");
    }
    return `<div class="row">${s}</div>`;
  };
  const tens = (t, o) => `<div class="row">${'<span class="ten">10</span>'.repeat(t)}${'<span class="one"></span>'.repeat(o)}</div>`;
  const label = (name, html) => `<div class="line"><b>${name}</b>${html}</div>`;
  const bars = list => list.map(([name, len]) =>
    label(name, `<div class="bar" style="width:${len * 8}%"></div>`)).join("");
  const blocks = list => list.map(([name, n]) =>
    label(name, `<div class="row">${"<span class='cup'></span>".repeat(n)}</div>`)).join("");
  const clock = (h, m, guide) => {
    const hand = (deg, len, w, color) => {
      const r = (deg - 90) * Math.PI / 180;
      return `<line x1="100" y1="100" x2="${100 + len * Math.cos(r)}" y2="${100 + len * Math.sin(r)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
    };
    let s = "";
    for (let i = 1; i <= 12; i++) {
      const r = (i * 30 - 90) * Math.PI / 180;
      s += `<text x="${100 + 74 * Math.cos(r)}" y="${106 + 74 * Math.sin(r)}" text-anchor="middle" font-size="17" font-weight="bold">${i}</text>`;
    }
    if (guide) for (let i = 0; i < 60; i += 5) {
      const r = (i * 6 - 90) * Math.PI / 180;
      s += `<text x="${100 + 56 * Math.cos(r)}" y="${104 + 56 * Math.sin(r)}" text-anchor="middle" font-size="10" fill="#e53935">${i}</text>`;
    }
    for (let i = 0; i < 60; i++) s += `<line x1="100" y1="8" x2="100" y2="${i % 5 ? 11 : 15}" stroke="#999" transform="rotate(${i * 6} 100 100)"/>`;
    return `<svg viewBox="0 0 200 200" class="clock" role="img" aria-label="とけい"><circle cx="100" cy="100" r="95" fill="#fff" stroke="#fb8c00" stroke-width="5"/>${s}${hand((h % 12) * 30 + m / 2, 46, 8, "#333")}${hand(m * 6, 68, 4, "#e53935")}<circle cx="100" cy="100" r="6" fill="#333"/></svg>`;
  };

  // ── ヒントの図の部品 ──
  const say = t => `<p class="tip">${t}</p>`;
  // 10のわく（a こ は赤、b こ は青。cross こ は ×）
  const frames = (a, b = 0, cross = 0) => {
    const total = a + b, size = Math.max(1, Math.ceil(total / 10)) * 10;
    const cell = i => `<i class="${i < a ? "a" : i < total ? "b" : ""}${i < total && i >= total - cross ? " x" : ""}"></i>`;
    let s = "";
    for (let f = 0; f < size; f += 10) s += `<div class="frame">${Array.from({ length: 10 }, (_, i) => cell(f + i)).join("")}</div>`;
    return `<div class="frames">${s}</div>`;
  };
  // 上と下を 1つずつ そろえて ならべる
  const match = (icon1, a, icon2, b) => {
    const n = Math.max(a, b);
    let s = "";
    for (let i = 0; i < n; i++) s += `<div class="col${i < a && i < b ? " both" : ""}"><span>${i < a ? icon1 : ""}</span><u></u><span>${i < b ? icon2 : ""}</span></div>`;
    return `<div class="match">${s}</div>`;
  };
  const plates = (n, icon, each) => `<div class="row">${`<span class="plate">${each ? icon.repeat(each) : "？"}</span>`.repeat(n)}</div>`;
  const shapes = names => `<div class="row">${names.map(n => `<span class="shape"><i class="${{ "まる": "maru", "さんかく": "sankaku", "しかく": "shikaku", "はこの かたち": "hako", "つつの かたち": "tsutsu", "ボールの かたち": "ball" }[n]}"></i>${n}</span>`).join("")}</div>`;

  // ── たんげん ──
  const units = [
    { id: "kazu", icon: "🔢", name: "かず", gen(lv) {
      const [name, icon, u] = pick(ITEM);
      if (lv === 1) {
        const n = rnd(3, 10);
        return { text: `${name}は いくつ あるかな？`, answer: n, unit: u, fig: row(icon, n), h2: frames(n) + say("10の わくに 1こずつ いれたよ。1れつは 5こ！"),
          h1: "ゆびで さしながら じゅんばんに かぞえよう。", why: `5の まとまりで かぞえると ${n}だね。` };
      }
      const t = lv === 2 ? rnd(1, 9) : rnd(10, 11), o = rnd(lv === 2 ? 0 : 1, 9), n = t * 10 + o;
      return { text: "10の たばと ばらで、ぜんぶで いくつ？", answer: n, unit: "", fig: tens(t, o), h2: `<div class="row">${Array.from({ length: t }, (_, i) => `<span class="ten">${(i + 1) * 10}</span>`).join("")}</div>` + say(`10、20…と かぞえて、ばら ${o}こを たそう。`),
        h1: "10の たばが いくつ あるか かぞえよう。", why: `10が ${t}こで ${t * 10}。ばらが ${o}こで ${n}だよ。` };
    } },

    { id: "junban", icon: "🚶", name: "なんばんめ", gen(lv) {
      const line = shuffle(POKE).slice(0, lv === 1 ? 5 : 7);
      const fig = `<div class="queue"><em>まえ</em>${line.map(p => `<span>${p}</span>`).join("")}<em>うしろ</em></div>`;
      const i = rnd(0, line.length - 1);
      if (lv === 3) {
        const front = rnd(2, 6), back = rnd(2, 6), who = pick(POKE);
        return { text: `${who}の まえに ${num(front, "ひき")}、うしろに ${num(back, "ひき")} ならんでいます。みんなで なんびき？`,
          answer: front + back + 1, unit: "ひき", shiki: `${front}+1+${back}`,
          h1: `${who}も わすれずに かぞえよう。`, h2: `<div class="row">${"⚪".repeat(front)}<span class="you">🔴<small>${who}</small></span>${"⚪".repeat(back)}</div>`,
          why: `まえの ${front}、じぶんの 1、うしろの ${back}を あわせるよ。` };
      }
      const fromBack = lv === 2 && Math.random() < 0.7;
      const n = fromBack ? line.length - i : i + 1;
      const guide = line.map((p, j) => { const k = fromBack ? line.length - j : j + 1; return `<span class="${p === line[i] ? "me" : ""}">${k <= 2 ? k : "？"}<br>${p}</span>`; }).join("");
      return { text: `${line[i]}は ${fromBack ? "うしろ" : "まえ"}から なんばんめ？`, answer: n, unit: "ばんめ", fig,
        h2: `<div class="queue"><em>まえ</em>${guide}<em>うしろ</em></div>` + say(fromBack ? "うしろ（みぎ）から 1、2…と すすもう ⬅" : "まえ（ひだり）から 1、2…と すすもう ➡"),
        h1: `${fromBack ? "うしろ" : "まえ"}から 1、2、3と かぞえよう。`, why: `${fromBack ? "うしろ" : "まえ"}から かぞえて ${n}ばんめだよ。` };
    } },

    { id: "bunkai", icon: "✂️", name: "いくつと いくつ", gen(lv) {
      const total = lv === 1 ? rnd(4, 6) : lv === 2 ? rnd(7, 9) : 10, a = rnd(1, total - 1);
      const [name, icon, u] = pick(ITEM);
      return { text: `${name}が ぜんぶで ${num(total, u)} あります。みぎの てに ${num(a, u)}。ひだりの てには いくつ？`,
        answer: total - a, unit: u, shiki: `${total}-${a}`,
        h1: `${total}は ${a}と いくつかな？`, h2: frames(a, total - a) + say(`あかが ${a}こ。あおは いくつ？`),
        why: `${total}は ${a}と ${total - a}に わけられるよ。` };
    } },

    { id: "tashi", icon: "➕", name: "たしざん", gen(lv) {
      let a, b;
      if (lv === 1) { a = rnd(1, 5); b = rnd(1, 5); }
      else if (lv === 2) { a = rnd(1, 8); b = rnd(1, 10 - a); }
      else { a = rnd(2, 9); b = rnd(11 - a, 9); }
      const [name, icon, u] = pick(ITEM), [p, q] = two(POKE);
      const text = pick([
        `${p}は ${name}を ${num(a, u)}、${q}は ${num(b, u)} もっています。あわせて いくつ？`,
        `${p}は ${name}を ${num(a, u)} もっています。${num(b, u)} もらうと、ぜんぶで いくつ？`,
      ]);
      return { text, answer: a + b, unit: u, shiki: `${a}+${b}`,
        h1: "「あわせて」「もらうと」は、かずが ふえるよ。", h2: frames(a, b) + say(a + b > 10 ? "まず 10の わくを いっぱいに しよう！" : "あかと あおを あわせて かぞえよう。"),
        why: lv === 3 ? `${a}に ${10 - a}を たして 10。のこりの ${b - (10 - a)}で ${a + b}だよ。` : `${a}と ${b}を あわせて ${a + b}だよ。` };
    } },

    { id: "hiki", icon: "➖", name: "ひきざん", gen(lv) {
      let a, b;
      if (lv === 1) { a = rnd(2, 6); b = rnd(1, a); }
      else if (lv === 2) { a = rnd(6, 10); b = rnd(1, a - 1); }
      else { a = rnd(11, 18); b = rnd(a % 10 + 1, 9); }
      const [name, icon, u] = pick(ITEM), [p, q] = two(POKE);
      const kind = b === a ? 0 : pick([0, 1]);
      const text = kind === 0
        ? `${name}が ${num(a, u)} あります。${p}が ${num(b, u)} つかいました。のこりは いくつ？`
        : `${p}は ${name}を ${num(a, u)}、${q}は ${num(b, u)} もっています。ちがいは いくつ？`;
      return { text, answer: a - b, unit: u, shiki: `${a}-${b}`,
        h1: kind ? "「ちがい」は、ならべて くらべよう。" : "「のこり」は、かずが へるよ。",
        h2: kind ? match(icon, a, icon, b) + say("せんで つながらない ぶんが「ちがい」") : frames(a, 0, b) + say("×の ついていない ところを かぞえよう。"),
        why: lv === 3 ? `10から ${b}を ひいて ${10 - b}。それと ${a - 10}で ${a - b}だよ。` : `${a}から ${b}を ひくと ${a - b}だよ。` };
    } },

    { id: "mittsu", icon: "3️⃣", name: "3つの かず", gen(lv) {
      const who = pick(POKE);
      let a, b, c, s1, s2;
      if (lv === 1) { a = rnd(1, 4); b = rnd(1, 3); c = rnd(1, 3); s1 = 1; s2 = 1; }
      else if (lv === 2) { a = rnd(6, 10); b = rnd(1, 3); c = rnd(1, a - b - 1); s1 = -1; s2 = -1; }
      else { s1 = pick([1, -1]); s2 = -s1; a = rnd(4, 9); b = rnd(1, s1 > 0 ? 9 : a - 1); c = rnd(1, s1 > 0 ? a + b - 1 : 9); }
      const step = (s, n) => s > 0 ? `${num(n, "こ")} もらいました` : `${num(n, "こ")} たべました`;
      const sign = s => s > 0 ? "+" : "-";
      return { text: `${who}は きのみを ${num(a, "こ")} もっています。${step(s1, b)}。それから ${step(s2, c)}。いま なんこ？`,
        answer: a + s1 * b + s2 * c, unit: "こ", shiki: `${a}${sign(s1)}${b}${sign(s2)}${c}`,
        h1: "じゅんばんに 1つずつ けいさん しよう。",
        h2: say("① はじめと 1かいめ") + (s1 > 0 ? frames(a, b) : frames(a, 0, b)) + say(`② つぎに ${c}こ ${s2 > 0 ? "ふやそう ➕" : "へらそう ➖"}`) + row("🍒", c), why: `さいしょに ${a}${sign(s1)}${b}＝${a + s1 * b}。つぎに ${sign(s2)}${c}を するよ。` };
    } },

    { id: "ookii", icon: "💯", name: "おおきい かず", gen(lv) {
      let a, b, op = pick(["+", "-"]);
      if (lv === 1) { a = rnd(2, 8) * 10; b = op === "+" ? rnd(1, (100 - a) / 10) * 10 : rnd(1, a / 10) * 10; }
      else if (lv === 2) { const o = rnd(1, 8); a = rnd(1, 8) * 10 + o; b = op === "+" ? rnd(1, 9 - o) : rnd(1, o); }
      else { a = rnd(2, 8) * 10 + rnd(1, 9); b = rnd(1, op === "+" ? (99 - a) / 10 | 0 : a / 10 | 0) * 10; if (!b) { b = 10; op = "-"; } }
      const answer = op === "+" ? a + b : a - b;
      return { text: op === "+" ? `シールを ${num(a, "まい")} もっています。${num(b, "まい")} もらうと、なんまい？`
        : `シールが ${num(a, "まい")} あります。${num(b, "まい")} つかうと、のこりは なんまい？`,
        answer, unit: "まい", shiki: `${a}${op}${b}`,
        h1: "10の たばと ばらに わけて かんがえよう。", h2: tens(a / 10 | 0, a % 10) + say(op === "+" ? "➕ ふえる" : "➖ へる") + tens(b / 10 | 0, b % 10),
        why: `10の たばどうし、ばらどうしで けいさんして ${answer}だよ。` };
    } },

    { id: "zu", icon: "💡", name: "ずで かんがえる", gen(lv) {
      const [p, q] = two(POKE);
      if (lv === 1) {
        const seats = rnd(4, 9), more = rnd(1, 5), kids = seats + more;
        return { text: `いすが ${num(seats, "こ")} あります。${num(kids, "ひき")}が 1つずつ すわると、すわれないのは なんびき？`,
          answer: more, unit: "ひき", shiki: `${kids}-${seats}`,
          h1: "いすと ポケモンを 1つずつ くみに しよう。", h2: match("🙂", kids, "🪑", seats) + say("いすと つながらない こは なんびき？"),
          why: `${kids}ひきから いすの かずの ${seats}を ひくよ。` };
      }
      const a = rnd(5, 9), d = rnd(2, lv === 2 ? 4 : a - 1), big = lv === 2 || Math.random() < 0.5;
      const ans = big ? a + d : a - d;
      return { text: `${p}は あめを ${num(a, "こ")} もっています。${q}は ${p}より ${num(d, "こ")} ${big ? "おおい" : "すくない"}です。${q}は なんこ？`,
        answer: ans, unit: "こ", shiki: `${a}${big ? "+" : "-"}${d}`,
        h1: `${q}のほうが ${big ? "おおい" : "すくない"}よ。`, h2: say(`${p}：${a}こ`) + row("🍬", a) + say(`${q}：おなじ かずから ${d}こ ${big ? "ふやす" : "へらす"}`) + (big ? `<div class="row">${"🍬".repeat(a)}<span class="plus">＋${"🍬".repeat(d)}</span></div>` : row("🍬", a, d)),
        why: `${a}${big ? "より " + d + " おおい" : "より " + d + " すくない"}ので ${ans}だよ。` };
    } },

    { id: "onaji", icon: "🍡", name: "おなじ かずずつ", gen(lv) {
      const each = rnd(2, lv === 1 ? 3 : 5), n = rnd(2, lv === 1 ? 3 : 4), total = each * n;
      if (lv < 3) return { text: `${num(n, "ひき")}に きのみを ${num(each, "こ")}ずつ くばります。きのみは ぜんぶで なんこ いる？`,
        answer: total, unit: "こ", shiki: Array(n).fill(each).join("+"),
        h1: `${each}こずつの まとまりを ${n}つ つくろう。`, h2: plates(n, "🍒", each) + say(`おさら ${n}まい。ぜんぶ かぞえよう。`),
        why: `${each}を ${n}かい たすと ${total}だよ。` };
      return { text: `きのみが ${num(total, "こ")} あります。${num(n, "ひき")}で おなじ かずずつ わけると、1ぴきぶんは なんこ？`,
        answer: each, unit: "こ",
        h1: "1こずつ じゅんばんに くばって みよう。", h2: row("🍒", total) + plates(n, "🍒", 0) + say("おさらに 1こずつ じゅんばんに くばろう。"),
        why: `${num(each, "こ")}ずつ くばると、${n}ひきで ちょうど ${total}こだよ。` };
    } },

    { id: "nagasa", icon: "📏", name: "ながさ", gen(lv) {
      const names = lv === 1 ? ["あ", "い"] : ["あ", "い", "う"];
      const lens = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, names.length);
      if (lv === 3) {
        const [a, b] = lens[0] > lens[1] ? lens : [lens[1], lens[0]];
        return { text: "「あ」は「い」より、□いくつぶん ながい？", answer: a - b, unit: "こぶん",
          fig: blocks([["あ", a], ["い", b]]), shiki: `${a}-${b}`, h2: match("🟦", a, "🟦", b) + say("うえが「あ」、したが「い」。はみでた ぶんを かぞえよう。"),
          h1: "□の かずを かぞえて くらべよう。", why: `あは ${a}こ、いは ${b}こ。ちがいは ${a - b}こぶん。` };
      }
      const long = Math.random() < 0.5;
      const target = names[lens.indexOf((long ? Math.max : Math.min)(...lens))];
      return { text: `いちばん ${long ? "ながい" : "みじかい"} テープは どれ？`, answer: target, choices: names, unit: "",
        fig: bars(names.map((n, i) => [n, lens[i]])), h2: blocks(names.map((n, i) => [n, lens[i]])) + say("□の かずで くらべよう。"), h1: "はしが そろっているから、さきを くらべよう。", why: `こたえは「${target}」だよ。` };
    } },

    { id: "kasa", icon: "🥛", name: "かさ", gen(lv) {
      const [a, b] = shuffle([2, 3, 4, 5, 6, 7, 8]);
      const fig = blocks([["やかん", a], ["すいとう", b]]);
      const h2 = match("🥛", a, "🥛", b) + say("うえが やかん、したが すいとう。");
      if (lv === 3) return { text: "おなじ コップで はかりました。ちがいは コップ なんばいぶん？", answer: Math.abs(a - b), unit: "はいぶん", fig, h2,
        shiki: `${Math.max(a, b)}-${Math.min(a, b)}`, h1: "コップの かずを くらべよう。", why: `${Math.max(a, b)}はいと ${Math.min(a, b)}はいの ちがいだよ。` };
      const many = lv === 1 || Math.random() < 0.5;
      const target = (many ? a > b : a < b) ? "やかん" : "すいとう";
      return { text: `おなじ コップで はかりました。みずが ${many ? "おおく" : "すくなく"} はいるのは どっち？`, answer: target,
        choices: ["やかん", "すいとう"], unit: "", fig, h2, h1: "コップ なんばいぶんか かぞえよう。", why: `こたえは「${target}」だよ。` };
    } },

    { id: "hirosa", icon: "🟩", name: "ひろさ", gen(lv) {
      let a = rnd(4, lv === 1 ? 8 : 14), b = rnd(4, lv === 1 ? 8 : 14);
      if (a === b) b = a === 4 ? 5 : a - 1;
      const grid = n => `<div class="grid">${"<i></i>".repeat(n)}</div>`;
      const fig = `<div class="pair">${label("あか", grid(a))}${label("あお", grid(b).replace("grid", "grid blue"))}</div>`;
      const h2 = match("🟥", a, "🟦", b) + say("あかと あおを 1こずつ くみに したよ。");
      if (lv === 3) return { text: "じんとりゲームを しました。ひろいほうは、□いくつぶん ひろい？", answer: Math.abs(a - b), unit: "こぶん", fig, h2,
        shiki: `${Math.max(a, b)}-${Math.min(a, b)}`, h1: "それぞれの □を かぞえよう。", why: `${Math.max(a, b)}こと ${Math.min(a, b)}この ちがいだよ。` };
      const target = a > b ? "あか" : "あお";
      return { text: "じんとりゲームを しました。ひろいのは どっち？", answer: target, choices: ["あか", "あお"], unit: "", fig, h2,
        h1: "□の かずを かぞえて くらべよう。", why: `あかは ${a}こ、あおは ${b}こだよ。` };
    } },

    { id: "tokei", icon: "🕒", name: "とけい", gen(lv) {
      const h = rnd(1, 12), m = lv === 1 ? pick([0, 30]) : lv === 2 ? rnd(1, 11) * 5 : rnd(1, 59);
      const fmt = (h, m) => m === 0 ? `${h}じ` : m === 30 && lv === 1 ? `${h}じはん` : `${h}じ${m}ふん`.replace(/([013468])ふん$/, "$1ぷん");
      const answer = fmt(h, m), set = new Set([answer]);
      while (set.size < 4) set.add(fmt(pick([h, h % 12 + 1, (h + 10) % 12 + 1]), lv === 1 ? pick([0, 30]) : lv === 2 ? rnd(1, 11) * 5 : pick([m, rnd(1, 59)])));
      return { text: "とけいは なんじ（なんぷん）かな？", answer, choices: shuffle([...set]), unit: "", fig: clock(h, m), h2: clock(h, m, true) + say("くろい みじかい はり →「じ」<br>あかい ながい はり → あかい すうじで「ふん」"),
        h1: "みじかい はりが「じ」、ながい はりが「ふん」だよ。", why: `こたえは ${answer}だよ。` };
    } },

    { id: "katachi", icon: "🔺", name: "かたち", gen(lv) {
      if (lv === 3) {
        const n = rnd(2, 5), [shape, per] = pick([["さんかく", 3], ["しかく", 4]]);
        return { text: `ぼうで ${shape}を ${num(n, "こ")}、べつべつに つくります。ぼうは なんぼん いる？`, answer: n * per, unit: "ほん",
          shiki: Array(n).fill(per).join("+"), h2: shapes(Array(n).fill(shape)) + say(`1こに ${per}ほん。${per}を ${n}かい たそう。`), h1: `${shape} 1こに ぼうは ${per}ほん いるよ。`, why: `${per}を ${n}かい たすと ${n * per}だよ。` };
      }
      const things = lv === 1
        ? [["🎲", "さいころ", "はこの かたち"], ["📦", "はこ", "はこの かたち"], ["🥫", "かんづめ", "つつの かたち"], ["🔋", "でんち", "つつの かたち"], ["⚽", "ボール", "ボールの かたち"], ["🔮", "すいしょうだま", "ボールの かたち"]]
        : [["🕒", "とけい", "まる"], ["🍪", "クッキー", "まる"], ["📐", "じょうぎ", "さんかく"], ["🔺", "はた", "さんかく"], ["🖼️", "がく", "しかく"], ["✉️", "ふうとう", "しかく"]];
      const [icon, name, answer] = pick(things);
      const choices = lv === 1 ? ["はこの かたち", "つつの かたち", "ボールの かたち"] : ["まる", "さんかく", "しかく"];
      return { text: `${name}は どの かたちに ちかい？`, answer, choices, unit: "", fig: `<div class="big">${icon}</div>`, h2: shapes(choices) + say("どれと にているかな？"),
        h1: lv === 1 ? "ころがるかな？ つめるかな？" : "かどが いくつ あるか みてみよう。", why: `${name}は「${answer}」だね。` };
    } },

    { id: "seiri", icon: "📊", name: "せいりする", gen(lv) {
      const list = shuffle([["りんご", "🍎"], ["みかん", "🍊"], ["ぶどう", "🍇"], ["もも", "🍑"]]).slice(0, 3);
      const counts = shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, 3);
      const fig = `<div class="graph">${list.map(([n, icon], i) => `<div><p>${`<span>${icon}</span>`.repeat(counts[i])}</p><b>${n}</b></div>`).join("")}</div>`;
      const h2 = list.map(([n, ic], i) => label(n, `<div class="row">${Array.from({ length: counts[i] }, (_, k) => `<span class="num">${ic}<small>${k + 1}</small></span>`).join("")}</div>`)).join("");
      if (lv === 1) {
        const i = rnd(0, 2);
        return { text: `${list[i][0]}は なんこ？`, answer: counts[i], unit: "こ", fig, h2, h1: `${list[i][0]}の れつを かぞえよう。`, why: `${list[i][0]}は ${counts[i]}こだよ。` };
      }
      const max = Math.max(...counts), min = Math.min(...counts);
      if (lv === 2) {
        const names = list.map(v => v[0]), answer = names[counts.indexOf(max)];
        return { text: "いちばん おおい くだものは どれ？", answer, choices: names, unit: "", fig, h2, h1: "いちばん たかい れつを さがそう。", why: `${answer}が ${max}こで いちばん おおいよ。` };
      }
      return { text: "いちばん おおい ものと、いちばん すくない ものの ちがいは なんこ？", answer: max - min, unit: "こ", fig, h2,
        shiki: `${max}-${min}`, h1: "いちばん たかい れつと ひくい れつを くらべよう。", why: `${max}こと ${min}この ちがいだよ。` };
    } },
  ];

  return { units };
})();
if (typeof module !== "undefined") module.exports = G1;
