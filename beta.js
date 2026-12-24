// 全ページ共通: すみに浮いているバージョン表示を、タイトルの下にまとめる
addEventListener("DOMContentLoaded", () => {
  const ver = document.querySelector("#version-info, #version-tag, span.ver") ||
    [...document.querySelectorAll("span")].find(e => /^Ver [\d.]+$/.test(e.textContent.trim()));
  const title = document.querySelector("h1");
  if (!ver || !title) return;
  ver.style.cssText = "position:static;display:block;width:100%;margin:0 auto 4px;padding:0;background:none;text-align:center;font-size:9px;line-height:1.3;color:#999";
  ver.querySelectorAll("br").forEach(br => br.replaceWith("　"));
  title.after(ver);
});

// 画面の高さに おさまらないときは、中身を少しずつ縮める
// （ずかんは一覧なのでスクロール、カタミノはドラッグがずれないよう別に調整）
addEventListener("load", () => {
  if (/(index|play|zukan|katamino|step)\.html$|\/$/.test(location.pathname)) return;
  const base = document.createElement("style");
  base.textContent = "body{min-height:0!important;box-sizing:border-box} br + br{display:none}";
  document.head.append(base);
  const targets = () => [...document.body.children].filter(e =>
    !/^(SCRIPT|STYLE)$/.test(e.tagName) && !["fixed", "absolute"].includes(getComputedStyle(e).position));
  let timer;
  const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(fit, 60); });
  const watch = () => observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  function fit() {
    observer.disconnect();
    const list = targets();
    const over = () => document.documentElement.scrollHeight > innerHeight + 1;
    let z = 1;
    list.forEach(e => e.style.zoom = "");
    while (over() && z > 0.62) {
      z -= 0.02;
      list.forEach(e => e.style.zoom = z);
    }
    watch();
  }
  addEventListener("resize", fit);
  document.addEventListener("load", fit, true); // 画像が届いたあと
  fit();
});
