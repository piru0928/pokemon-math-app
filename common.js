// ポケモンおべんきょう 共通の仕組み（試作）
// 対象: トップ(index.html) / play.html / みんなでバンド / そよかぜポポ / しぜんのふしぎ
// 1) play.html 経由（iframe内）判定 → html.in-play を付け、ゲーム側のトップ戻りボタンを隠す
// 2) 音の共通オン/オフ（BGM・効果音を一括、localStorage: common_audio_v1）を window.CommonAudio で提供
// 3) 全ゲーム記録の書き出し・読み込み（保護者ロックの先、読み込み前に確認＋今の記録を自動で控える）
// 4) versions.json からサイト版番号・カードの ?v= ・ゲーム内版表示を決める
// 5) トップページ: プルリフレッシュ（引っ張って更新）自体の無効化と、表示ずれへの復帰処理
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
      if (a) {
        if (typeof a.on === "boolean") return { on: a.on };
        // 旧形式 {bgm, se} からの読み替え: どちらか一方でもオフにしていたら、オフを引き継ぐ
        return { on: a.bgm !== false && a.se !== false };
      }
    } catch {}
    return { on: true };
  };
  let audio = loadAudio();
  function paintToggles() {
    const b = document.getElementById("ca-audio");
    if (b) {
      b.setAttribute("aria-pressed", String(audio.on));
      b.title = audio.on ? "音 オン（タップで オフ）" : "音 オフ（タップで オン）";
    }
  }
  window.CommonAudio = {
    // bgm / se は旧呼び出し互換（どちらも一括設定 on を返す）
    get: () => ({ on: audio.on, bgm: audio.on, se: audio.on }),
    on: () => audio.on,
    bgmOn: () => audio.on,
    seOn: () => audio.on,
    set(patch) {
      let on = audio.on;
      if (patch) {
        if (typeof patch.on === "boolean") on = patch.on;
        else if (patch.bgm === false || patch.se === false) on = false;
        else if (patch.bgm === true || patch.se === true) on = true;
      }
      audio = { on };
      try { localStorage.setItem(AKEY, JSON.stringify(audio)); } catch {}
      document.dispatchEvent(new CustomEvent("common-audio-change", { detail: { on: audio.on, bgm: audio.on, se: audio.on } }));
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
    const b = document.getElementById("ca-audio"), r = document.getElementById("ca-records");
    if (b) b.onclick = () => CommonAudio.set({ on: !audio.on });
    if (r) r.onclick = () => CommonRecords.open();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireTop);
  else wireTop();

  // ── 5) トップページのプルリフレッシュ対策
  // トップページは1画面に収まる作りで通常のスクロール量がほぼ0のため、下に引っ張って
  // 更新した直後の再読み込みで、ブラウザ（iOS Brave 等）が引っ張った分のずれを残すと、
  // ページ最上部のボタンが画面外にはみ出して押せなくなることがある。
  // そろえ直しだけでは実機で解消しなかったため、引っ張る操作自体を止める。
  // あわせて読み込み直後の先頭へのそろえ直しも残す（利用者が自分でスクロールした後は触らない）。
  // #top-row のあるページ（トップ）だけで動く。
  if (document.getElementById("top-row")) {
    try { history.scrollRestoration = "manual"; } catch {}
    // 先頭で下へ引く動きだけを無効化する（プルリフレッシュ／ラバーバンド防止）。
    // 中でスクロールする要素（バージョン履歴・記録パネル・隠しゲーム）と入力欄は対象外にし、
    // 通常のタップや、スクロールできる状態での操作は妨げない。
    let pullStartY = null;
    document.addEventListener("touchstart", e => {
      pullStartY = e.touches.length === 1 ? e.touches[0].clientY : null;
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (pullStartY === null || e.touches.length !== 1) return;
      const t = e.target;
      if (t && t.closest && t.closest("#version-info, #common-records-modal, #game-overlay, input, textarea, select")) return;
      if (window.scrollY <= 0 && e.touches[0].clientY - pullStartY > 8) e.preventDefault();
    }, { passive: false });
    document.addEventListener("touchend", () => { pullStartY = null; }, { passive: true });
    document.addEventListener("touchcancel", () => { pullStartY = null; }, { passive: true });
    const snapTop = () => {
      if (window.scrollY !== 0) window.scrollTo(0, 0);
      // スクロール量が0でも表示だけずれている場合は、1px動かして戻し、再配置を促す
      const vv = window.visualViewport;
      if (window.scrollY === 0 && vv && vv.offsetTop > 0) {
        window.scrollTo(0, 1);
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener("pageshow", snapTop);
    window.addEventListener("load", snapTop);
    // ブラウザUIの開閉が落ち着くまでの短い間だけ、ビューポート変化にも追随する
    if (window.visualViewport) {
      const until = Date.now() + 2000;
      const onResize = () => { if (Date.now() <= until) snapTop(); };
      window.visualViewport.addEventListener("resize", onResize);
      setTimeout(() => window.visualViewport.removeEventListener("resize", onResize), 2200);
    }
    setTimeout(snapTop, 400);
  }
})();
