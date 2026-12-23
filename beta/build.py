# ベータ版のページを作り直す: python3 beta/build.py
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
BETA = ROOT / 'beta'
MATH = ['addition', 'subtraction', 'multiplication', 'division']
index = (ROOT / 'index.html').read_text()
pages = [p for p in re.findall(r'href="(?:\./)?([\w-]+\.html)"', index) if p[:-5] not in MATH + ['index']]

NAV = '''<style>
  html { padding-top: 52px; }
  #nav-back { position: fixed; top: 8px; left: 8px; z-index: 9000; display: flex; align-items: center; height: 40px; padding: 0 16px;
    background: #fff; color: #444; border: 2px solid #ffb74d; border-radius: 20px; font: bold 15px sans-serif; text-decoration: none; box-shadow: 0 2px 6px rgba(0,0,0,.15); }
</style>
<a id="nav-back" href="index.html">← もどる</a>'''

def add_nav(s):
    return re.sub(r'<body[^>]*>', lambda m: m.group(0) + '\n' + NAV, s, count=1)

def strip_back(s):
    s = re.sub(r'<a\b[^>]*href="(?:https://piru0928\.github\.io/pokemon-math-app/)?index\.html"[^>]*>(?:(?!</a>).)*?(?:もど|戻|トップ)(?:(?!</a>).)*?</a>', '', s, flags=re.S)
    return re.sub(r'<button onclick="history\.back\(\)"[^>]*>[^<]*もどる</button>', '', s)

def up(s):  # 画像などは1つ上のフォルダを参照する
    return re.sub(r'(src|href)="((?:favicon\.png|[\w-]+\.gif))"', r'\1="../\2"', s)

for name in pages:
    (BETA / name).write_text(add_nav(up(strip_back((ROOT / name).read_text()))))

for name in MATH + ['zukan']:
    f = BETA / f'{name}.html'
    s = f.read_text()
    if 'id="nav-back"' not in s:
        s = add_nav(strip_back(s))
    f.write_text(s)

# トップページ
s = up(index)
s = re.sub(r'href="(?:\./)?((?:games|simulator|hiragana-check|katakana-check|kanji-check)/[^"]*)"', r'href="../\1"', s)
s = s.replace('<span>わりざん</span></a></li>', '<span>わりざん</span></a></li>\n        <li><a href="zukan.html" class="menu-item"><span>📖 ずかん</span></a></li>')
s = re.sub(r'(<div id="version-info">)[^<]*', r'\1Ver 3.4.0 β | 2026-12-24', s)
s = s.replace('</head>', '''<style>
  body { padding: 8px 10px 0; }
  h1#main-title { font-size: 20px; margin: 2px 0 8px; }
  .container { padding-bottom: 110px; }
  .container > .category { padding: 10px; margin: 0; }
  .container > .category h2 { font-size: 17px; margin: 0 0 8px; }
  .container > .category h2 img { width: 32px; height: 32px; }
  .container ul { gap: 8px; margin: 0; }
  #tab-game ul { display: grid; grid-template-columns: 1fr 1fr; }
  #tab-game li { grid-column: auto; margin: 0; min-width: 0; }
  #tab-game .menu-item { zoom: .56; height: 100%; box-sizing: border-box; }
  .disclaimer { position: fixed; left: 0; right: 0; bottom: 60px; margin: 0; padding: 3px 8px; font-size: 7.5px; line-height: 1.35; background: rgba(255,248,238,.95); }
  .disclaimer p { margin: 0; }
  #tabbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 100; display: flex; background: #fff; border-top: 2px solid #ffd59a; padding-bottom: env(safe-area-inset-bottom); }
  #tabbar button { flex: 1; min-width: 0; height: 58px; padding: 0; border: 0; background: none; color: #777; font: bold 9px 'M PLUS Rounded 1c', sans-serif; white-space: nowrap; }
  #tabbar button span { display: block; font-size: 21px; line-height: 1.3; }
  #tabbar button[aria-pressed="true"] { background: #ffb74d; color: #fff; }
  #version-info { position: static; text-align: right; }
</style>
</head>''', 1)
s = s.replace('width=device-width, initial-scale=1.0', 'width=device-width, initial-scale=1.0, viewport-fit=cover', 1)
i = s.rindex('</body>')
s = s[:i] + '''<nav id="tabbar"></nav>
<script>
(() => {
  // 見出しの言葉, アイコン, タブの名前
  const TABS = [["さんすう","🔢","さんすう"], ["こくご","📚","こくご"], ["えいご","🔤","えいご"], ["しゃかい","🌏","しゃかい"],
    ["プログラミング","🤖","プログラム"], ["スペシャル","⭐","スペシャル"], ["ゲーム","🎮","ゲーム"]];
  const cats = [...document.querySelectorAll(".container > .category")];
  const title = c => c.querySelector("h2").textContent.trim();
  const find = key => cats.find(c => title(c).includes(key));
  // シミュレーターは ゲームのタブにまとめる
  const sim = find("シミュレーター"), game = find("ゲーム");
  game.id = "tab-game";
  game.querySelector("ul").append(...sim.querySelectorAll("li"));
  sim.remove();
  const bar = document.getElementById("tabbar");
  function show(key) {
    TABS.forEach(([k], i) => {
      find(k).style.display = k === key ? "" : "none";
      bar.children[i].setAttribute("aria-pressed", k === key);
    });
    try { localStorage.setItem("beta_tab_v2", key); } catch {}
    window.scrollTo(0, 0);
  }
  for (const [key, icon, name] of TABS) {
    const b = document.createElement("button");
    b.innerHTML = `<span>${icon}</span>${name}`;
    b.onclick = () => show(key);
    bar.append(b);
  }
  let saved;
  try { saved = localStorage.getItem("beta_tab_v2"); } catch {}
  show(TABS.some(t => t[0] === saved) ? saved : "さんすう");
})();
</script>
''' + s[i:]
s = re.sub(r'(<a\b[^>]*?href=")\.\./((?:games|simulator|hiragana-check|katakana-check|kanji-check)/[^"]*)"', r'\1play.html?p=\2"', s)
(BETA / 'index.html').write_text(s)
def patch(name, html):
    f = BETA / name
    f.write_text(f.read_text().replace('</body>', html + '\n</body>', 1))

patch('maze.html', """<style>
  html { padding-top: 0; }
  body { padding: 4px 10px; }
  .nav-header { justify-content: flex-end; height: 44px; margin: 0; }
  h1 { font-size: 1rem; margin: 0; }
  .rule-badge { margin: 0 0 4px; font-size: .72rem; }
  .subtitle { margin: 0 0 4px; font-size: .68rem; }
  .game-container { gap: 6px; }
  .map-grid { width: min(100%, max(180px, calc(100dvh - 350px))); margin: 0 auto; }
  .command-palette { padding: 4px; }
  .program-area { min-height: 34px; max-height: 62px; overflow-y: auto; padding: 4px; }
  .btn-main { padding: 9px; }
  .footer { display: none; }
</style>""")

patch('capital-quiz.html', """<style>
  body { padding: 8px 12px; }
  #flag-display { font-size: 60px; margin: 4px; }
  #answer-area { display: none !important; }
  #choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; max-width: 420px; margin: 10px auto; }
  #choices button { min-height: 56px; font-size: 18px; font-weight: bold; color: #c2185b; background: #fff; border: 3px solid #f06292; border-radius: 12px; }
  #pokemon-img { width: 90px; height: 90px; }
</style>
<script>
  // 4つから えらぶ
  const choices = document.createElement("div");
  choices.id = "choices";
  document.getElementById("answer-area").after(choices);
  const baseQuestion = newQuestion, baseAnswer = processAnswer;
  newQuestion = () => {
    baseQuestion();
    const right = currentQuestion.capital;
    const others = [...new Set(quizData.map(q => q.capital))].filter(c => c !== right).sort(() => Math.random() - 0.5).slice(0, 3);
    choices.replaceChildren(...[right, ...others].sort(() => Math.random() - 0.5).map(c => {
      const b = document.createElement("button");
      b.textContent = c;
      b.onclick = () => {
        choices.style.display = "none";
        document.getElementById("user-input").value = c;
        baseAnswer();
      };
      return b;
    }));
    choices.style.display = "grid";
  };
  window.onload = newQuestion;
</script>""")

patch('katamino.html', """<style>
  html { height: auto !important; }
  body { padding-top: 0 !important; padding-bottom: 0 !important; min-height: 0 !important; }
  .ver, .footer { display: none !important; }
  #title-row { height: 36px; margin-bottom: 4px; }
  .pk-sprite { width: 36px; height: 36px; }
  #gc { padding: 6px 12px 8px; }
</style>""")

patch('step.html', """<style>
  body { height: calc(100dvh - 52px) !important; box-sizing: border-box; }
  .pokemon-item { max-height: 62px; }
  #clue { max-height: 110px; }
</style>""")

patch('formality-ranking.html', """<style>
  body { padding-bottom: 60px !important; }
  #main-card, #ranking-box { margin-top: 0; }
  #ranking-box { font-size: 14px; }
  #rank-list { max-height: calc(100dvh - 210px); overflow-y: auto; }
  body[data-tab="quiz"] #ranking-box, body[data-tab="rank"] #main-card { display: none !important; }
  #pagetabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 100; display: flex; background: #fff; border-top: 2px solid #ffd59a; padding-bottom: env(safe-area-inset-bottom); }
  #pagetabs button { flex: 1; height: 54px; border: 0; background: none; color: #777; font: bold 15px sans-serif; }
  body[data-tab="quiz"] #pagetabs [data-t="quiz"], body[data-tab="rank"] #pagetabs [data-t="rank"] { background: #ffb74d; color: #fff; }
</style>
<nav id="pagetabs"><button data-t="quiz">✏️ クイズ</button><button data-t="rank">🌍 ランキング</button></nav>
<script>
  document.body.dataset.tab = "quiz";
  document.querySelectorAll("#pagetabs button").forEach(b => b.onclick = () => { document.body.dataset.tab = b.dataset.t; scrollTo(0, 0); });
</script>""")

for f in BETA.glob('*.html'):
    s = f.read_text()
    if f.name not in ('index.html', 'play.html') and 'src="beta.js"' not in s:
        f.write_text(s.replace('</body>', '<script src="beta.js"></script>\n</body>', 1))

print(len(pages), pages)
