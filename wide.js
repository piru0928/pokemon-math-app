// iPadなど大きいタッチ画面では、スマホ向けの幅でページを開き、画面の横はばいっぱいに拡大する。
// viewport の指定を無視するブラウザ（デスクトップ表示）でも効くように、iframe を拡大する。
(() => {
  const short = Math.min(screen.width, screen.height);
  if (window !== top || navigator.maxTouchPoints < 1 || short < 700 || innerWidth < 700) return;
  const base = Number(document.currentScript.dataset.w) || 500;
  window.stop(); // このまま読み込まず、下の枠の中で開き直す
  document.documentElement.innerHTML = `<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title></title><style>html,body{margin:0;height:100%;overflow:hidden}iframe{position:fixed;left:0;top:0;border:0;transform-origin:0 0}</style></head><body></body>`;
  const frame = document.createElement("iframe");
  frame.allow = "autoplay; fullscreen; clipboard-write; web-share; camera; microphone; accelerometer; gyroscope";
  const fit = () => {
    // 1画面の高さ（約600）が 入らないときは、拡大をひかえる
    const scale = Math.max(1, Math.min(innerWidth / base, innerHeight / 600));
    frame.style.width = innerWidth / scale + "px";
    frame.style.height = innerHeight / scale + "px";
    frame.style.transform = `scale(${scale})`;
  };
  // 中で ページを移動したら、アドレスと題名も あわせる（再読み込みで 同じページにもどる）
  frame.onload = () => {
    try {
      document.title = frame.contentDocument.title;
      history.replaceState(null, "", frame.contentWindow.location.href);
    } catch {}
  };
  frame.src = location.href;
  fit();
  addEventListener("resize", fit);
  document.body.append(frame);
})();
