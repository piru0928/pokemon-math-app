// ポケモンおべんきょう 共通の仕組み（試作）
// 対象: トップ(index.html) / play.html / みんなでバンド / そよかぜポポ / しぜんのふしぎ
// 1) play.html 経由（iframe内）判定 → html.in-play を付け、ゲーム側のトップ戻りボタンを隠す
// 2) BGM・効果音の共通オン/オフ（localStorage: common_audio_v1）を window.CommonAudio で提供
// 3) 全ゲーム記録の書き出し・読み込み（保護者ロックの先、読み込み前に確認＋今の記録を自動で控える）
// 4) versions.json からサイト版番号・カードの ?v= ・ゲーム内版表示を決める
(() => {
  const scriptSrc = (document.currentScript && document.currentScript.src) || location.href;
  const root = new URL("./", scriptSrc).href;

  // ── 1) play.html 経由かどうか（play.html は iframe でゲームを開く唯一の入口）
  let inPlay = false;
  try { inPlay = window.self !== window.top; } catch { inPlay = true; }
  if (inPlay) document.documentElement.classList.add("in-play");
  window.Common = { inPlay, root };

  // ── 2) 音の共通設定
  const AKEY = "common_audio_v1";
  const loadAudio = () => {
    try {
      const a = JSON.parse(localStorage.getItem(AKEY) || "null");
      if (a) return { bgm: a.bgm !== false, se: a.se !== false };
    } catch {}
    return { bgm: true, se: true };
  };
  let audio = loadAudio();
  function paintToggles() {
    const b = document.getElementById("ca-bgm"), s = document.getElementById("ca-se");
    if (b) { b.textContent = audio.bgm ? "♪ BGM オン" : "♪ BGM オフ"; b.setAttribute("aria-pressed", String(audio.bgm)); }
    if (s) { s.textContent = audio.se ? "🔔 こうかおん オン" : "🔕 こうかおん オフ"; s.setAttribute("aria-pressed", String(audio.se)); }
  }
  window.CommonAudio = {
    get: () => ({ ...audio }),
    bgmOn: () => audio.bgm,
    seOn: () => audio.se,
    set(patch) {
      audio = { ...audio, ...patch };
      try { localStorage.setItem(AKEY, JSON.stringify(audio)); } catch {}
      document.dispatchEvent(new CustomEvent("common-audio-change", { detail: { ...audio } }));
      paintToggles();
    },
  };

  // ── 3) 記録の書き出し・読み込み
  const keepOnImport = k => k.startsWith("parent_") || k === AKEY || k.startsWith("common_records_backup");
  function collect() {
    const d = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) d[k] = localStorage.getItem(k);
    }
    return d;
  }
  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name;
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  const stamp = () => {
    const d = new Date(), p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  };
  function recordsPanel() {
    if (document.getElementById("common-records-modal")) return;
    const box = document.createElement("div");
    box.id = "common-records-modal";
    box.innerHTML = `<div class="panel">
      <h2>きろくの 書き出し・読み込み</h2>
      <p>ぜんぶの ゲームの きろくを 1つの ファイルに まとめます。<br>読み込むと 今の きろくは 入れ替わります（入れる前に 控えを 自動で とります）。</p>
      <div class="msg"></div>
      <button type="button" id="cr-export">⬇ 書き出す</button>
      <button type="button" id="cr-import">⬆ 読み込む</button>
      <input type="file" id="cr-file" accept="application/json,.json" hidden>
      <button type="button" id="cr-close">とじる</button>
    </div>`;
    document.body.append(box);
    const msg = box.querySelector(".msg");
    const close = () => box.remove();
    box.querySelector("#cr-close").onclick = close;
    box.querySelector("#cr-export").onclick = () => {
      const data = collect();
      download(`obenkyou-records-${stamp()}.json`, JSON.stringify({ app: "pokemon-math-app", kind: "records", exportedAt: new Date().toISOString(), data }, null, 1));
      msg.textContent = `書き出しました（${Object.keys(data).length}件）`;
    };
    const fileInput = box.querySelector("#cr-file");
    box.querySelector("#cr-import").onclick = () => fileInput.click();
    fileInput.onchange = () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      f.text().then(text => {
        let parsed;
        try { parsed = JSON.parse(text); } catch { msg.textContent = "ファイルが 読めませんでした"; return; }
        const data = parsed && parsed.data;
        if (!data || typeof data !== "object" || Array.isArray(data)) { msg.textContent = "きろくの ファイルでは ありません"; return; }
        const keys = Object.keys(data).filter(k => !keepOnImport(k));
        if (!confirm(`「${f.name}」から ${keys.length}件の きろくを 読み込みます。\n今の きろくは 入れ替わります（控えは 自動で とります）。\nよろしいですか？`)) return;
        // 読み込み前に、今の記録を自動で控える（この端末内＋ファイルの両方）
        const prev = collect();
        try { localStorage.setItem("common_records_backup", JSON.stringify({ at: new Date().toISOString(), data: prev })); } catch {}
        download(`obenkyou-records-backup-${stamp()}.json`, JSON.stringify({ app: "pokemon-math-app", kind: "records-backup", exportedAt: new Date().toISOString(), data: prev }, null, 1));
        // 入れ替え（保護者ロックと共通設定と控え自体は残す）
        for (const k of Object.keys(prev)) if (!keepOnImport(k)) localStorage.removeItem(k);
        for (const k of keys) { try { localStorage.setItem(k, String(data[k])); } catch {} }
        alert("読み込みました。ページを 読み直します。");
        location.reload();
      }).catch(() => { msg.textContent = "ファイルが 読めませんでした"; });
      fileInput.value = "";
    };
  }
  window.CommonRecords = {
    open() {
      if (window.Lock && typeof Lock.askUnlock === "function") Lock.askUnlock(recordsPanel);
      else alert("おうちの人用の かぎが 読み込めませんでした");
    },
  };

  // ── 4) versions.json の反映
  function applyVersions(V) {
    if (!V) return;
    window.CommonVersions = V;
    const site = V.site, compact = String(site).replace(/\./g, "");
    document.querySelectorAll("[data-site-version]").forEach(el => {
      el.textContent = el.textContent.replace(/^Ver\s*[\d.]+/, "Ver " + site);
    });
    document.querySelectorAll("[data-common-home]").forEach(a => {
      a.setAttribute("href", "index.html?v=" + compact);
    });
    for (const [key, g] of Object.entries(V.games || {})) {
      document.querySelectorAll(`[data-version-for="${key}"]`).forEach(el => {
        el.textContent = g.label + (el.textContent.includes("▾") ? " ▾" : "");
      });
      document.querySelectorAll(`a[data-game="${key}"]`).forEach(a => {
        const raw = a.getAttribute("href") || "";
        const url = new URL(raw, location.href);
        if (url.pathname.endsWith("play.html")) {
          url.searchParams.set("v", compact);
          const p = url.searchParams.get("p") || "";
          url.searchParams.set("p", p.replace(/([?&]v=)[^&]*/, "$1" + g.v));
        } else {
          url.searchParams.set("v", g.v);
        }
        a.href = url.href;
        const small = a.querySelector("small");
        if (small) small.textContent = small.textContent.replace(/(β|Ver\.)\s?[\d.]+\s*$/, g.label);
      });
    }
  }
  fetch(new URL("versions.json", root).href, { cache: "no-cache" })
    .then(r => (r.ok ? r.json() : null))
    .then(V => {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => applyVersions(V));
      else applyVersions(V);
    })
    .catch(() => {});

  // ── トップの共通設定バーの配線
  function wireTop() {
    paintToggles();
    const b = document.getElementById("ca-bgm"), s = document.getElementById("ca-se"), r = document.getElementById("ca-records");
    if (b) b.onclick = () => CommonAudio.set({ bgm: !audio.bgm });
    if (s) s.onclick = () => CommonAudio.set({ se: !audio.se });
    if (r) r.onclick = () => CommonRecords.open();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireTop);
  else wireTop();
})();
