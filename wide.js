// iPadなど大きいタッチ画面では、スマホ向けのレイアウトを画面の横はばいっぱいに拡大する
(() => {
  const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
  if (window !== top || navigator.maxTouchPoints < 1 || short < 700) return;
  let meta = document.querySelector('meta[name="viewport"]');
  if (!meta) { meta = document.createElement("meta"); meta.name = "viewport"; document.head.append(meta); }
  const landscape = matchMedia("(orientation: landscape)");
  const fit = () => {
    // たて向き：はば500。よこ向き：1画面の高さ（約660）が 切れないはば
    const width = landscape.matches ? Math.max(500, Math.round(660 * long / (short - 80))) : 500;
    meta.content = `width=${width}, user-scalable=no, viewport-fit=cover`;
  };
  fit();
  landscape.addEventListener("change", fit);
})();
