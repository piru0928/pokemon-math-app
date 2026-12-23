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
s = re.sub(r'(<div id="version-info">)[^<]*', r'\1Ver 3.1.0 β | 2026-12-24', s)
s = s.replace('</head>', '''<style>
  #beta-top { position: sticky; top: 0; z-index: 50; display: flex; gap: 8px; width: 100%; max-width: 420px; margin: 0 auto 10px; padding: 8px 0; background: #fff8ee; }
  #beta-top button { flex: 1; height: 44px; border: 2px solid #ffb74d; border-radius: 22px; background: #fff; color: #555; font: bold 16px 'M PLUS Rounded 1c', sans-serif; }
  #beta-top button[aria-pressed="true"] { background: #ffb74d; color: #fff; }
  #recent { width: 100%; max-width: 420px; margin: 0 auto 12px; }
  #recent div { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  #recent a { padding: 10px 14px; background: #fff; border: 2px solid #ffd59a; border-radius: 12px; color: #444; font-weight: bold; text-decoration: none; }
  #recent p { margin: 0 0 6px; font-size: 13px; color: #888; text-align: center; }
</style>
</head>''', 1)
s = s.replace('<div class="container">', '''<div id="beta-top"><button data-tab="study">✏️ べんきょう</button><button data-tab="game">🎮 ゲーム</button></div>
  <div id="recent" hidden><p>さいきん あそんだ</p><div></div></div>
  <div class="container">''', 1)
i = s.rindex('</body>')
s = s[:i] + '''<script>
(() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const cats = [...document.querySelectorAll(".container > .category")];
  const buttons = [...document.querySelectorAll("#beta-top button")];
  function show(tab) {
    cats.forEach(c => c.style.display = /ゲーム|シミュレーター/.test(c.querySelector("h2").textContent) === (tab === "game") ? "" : "none");
    buttons.forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === tab));
    write("beta_tab", tab);
  }
  buttons.forEach(b => b.onclick = () => show(b.dataset.tab));
  show(read("beta_tab", "study"));

  const links = [...document.querySelectorAll(".container a[href]")];
  const label = a => (a.querySelector("span")?.childNodes[0]?.textContent || a.getAttribute("aria-label") || a.querySelector("img")?.alt || a.textContent).trim().split("\\n")[0];
  links.forEach(a => a.addEventListener("click", () => {
    const item = { href: a.getAttribute("href"), name: a.dataset.name || label(a) };
    write("beta_recent", [item, ...read("beta_recent", []).filter(r => r.href !== item.href)].slice(0, 4));
  }));
  function renderRecent() {
    const list = read("beta_recent", []);
    document.getElementById("recent").hidden = !list.length;
    document.querySelector("#recent div").replaceChildren(...list.map(r => {
      const a = document.createElement("a"); a.href = r.href; a.textContent = r.name; return a;
    }));
  }
  renderRecent();
  window.addEventListener("pageshow", renderRecent);
})();
</script>
''' + s[i:]
(BETA / 'index.html').write_text(s)
print(len(pages), pages)
