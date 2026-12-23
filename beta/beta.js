// ベータ共通: すみに浮いているバージョン表示を、タイトルの下にまとめる
addEventListener("DOMContentLoaded", () => {
  const ver = document.querySelector("#version-info, #version-tag, span.ver") ||
    [...document.querySelectorAll("span")].find(e => /^Ver [\d.]+$/.test(e.textContent.trim()));
  const title = document.querySelector("h1");
  if (!ver || !title) return;
  ver.style.cssText = "position:static;display:block;width:100%;margin:0 auto 4px;padding:0;background:none;text-align:center;font-size:9px;line-height:1.3;color:#999";
  ver.querySelectorAll("br").forEach(br => br.replaceWith("　"));
  title.after(ver);
});
