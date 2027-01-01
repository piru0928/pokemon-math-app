// ゲームの保護者ロック（この端末のブラウザに保存する簡易的なもの）
const Lock = (() => {
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const until = () => Number(read("parent_until")) || 0;
  const left = () => Math.max(0, until() - Date.now());
  const MINUTES = [1, 15, 30, 60];

  function ask(done, unlockOnly = false) {
    if (document.getElementById("lock-modal")) return;
    const box = document.createElement("div");
    box.id = "lock-modal";
    box.innerHTML = `<style>
      #lock-modal { position: fixed; inset: 0; z-index: 20000; background: rgba(40,30,10,.75); display: flex; align-items: center; justify-content: center; font-family: sans-serif; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
      #lock-modal .panel { background: #fff; border-radius: 20px; padding: 16px; width: min(300px, 90vw); text-align: center; color: #444; }
      #lock-modal h2 { font-size: 17px; margin: 4px 0; }
      #lock-modal .msg { font-size: 13px; min-height: 20px; color: #c0392b; margin: 4px 0; }
      #lock-modal .dots { font-size: 28px; letter-spacing: 10px; margin: 4px 0 8px; }
      #lock-modal .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      #lock-modal button { min-height: 48px; border: 2px solid #ffb74d; border-radius: 12px; background: #fff8ee; font-size: 20px; font-weight: bold; color: #444; }
      #lock-modal .times { grid-template-columns: 1fr 1fr; }
      #lock-modal .forgot { margin-top: 10px; font-size: 11px; color: #999; padding: 6px; }
    </style><div class="panel"></div>`;
    document.body.append(box);
    const panel = box.querySelector(".panel");
    const close = () => box.remove();

    function pad(title, onFull, note = "", forgot = false) {
      let typed = "";
      panel.innerHTML = `<h2>${title}</h2><div class="msg">${note}</div><div class="dots">○○○○</div><div class="keys"></div>
        ${forgot ? '<div class="forgot">番号を忘れたとき：ここを10秒長おし</div>' : ""}`;
      const keys = panel.querySelector(".keys");
      for (const k of [1,2,3,4,5,6,7,8,9,"やめる",0,"けす"]) {
        const b = document.createElement("button");
        b.textContent = k;
        if (typeof k === "string") b.style.fontSize = "14px";
        b.onclick = () => {
          if (k === "やめる") return close();
          typed = k === "けす" ? typed.slice(0, -1) : typed + k;
          panel.querySelector(".dots").textContent = "●".repeat(typed.length) + "○".repeat(4 - typed.length);
          if (typed.length === 4) { const v = typed; typed = ""; setTimeout(() => onFull(v), 150); }
        };
        keys.append(b);
      }
      const f = panel.querySelector(".forgot");
      if (f) {
        let timer;
        f.onpointerdown = () => { timer = setTimeout(() => { write("parent_pin", null); write("parent_block", null); setup(); }, 10000); };
        f.onpointerup = f.onpointerleave = f.onpointercancel = () => clearTimeout(timer);
        f.oncontextmenu = e => e.preventDefault();
      }
    }
    function setup(note = "") {
      pad("おうちの人へ<br>暗証番号（4けた）を決めてください", first =>
        pad("もう一度 入力してください", second => {
          if (first !== second) return setup("番号が合いません。やり直してください");
          write("parent_pin", first);
          if (unlockOnly) { close(); return done(); }
          times();
        }), note);
    }
    function enter(note = "") {
      pad("🔒 おうちの人の暗証番号", v => {
        const wait = Math.ceil((Number(read("parent_block")) - Date.now()) / 1000);
        if (wait > 0) return enter(`あと ${wait}秒 まってください`);
        if (v === read("parent_pin")) { write("parent_miss", null); if (unlockOnly) { close(); return done(); } return times(); }
        const miss = Number(read("parent_miss") || 0) + 1;
        write("parent_miss", miss >= 3 ? null : miss);
        if (miss >= 3) write("parent_block", Date.now() + 60000);
        enter(miss >= 3 ? "3回まちがえました。1分まってください" : "番号がちがいます");
      }, note, true);
    }
    function times() {
      panel.innerHTML = `<h2>何分 あそびますか？</h2><div class="keys times"></div>`;
      for (const m of MINUTES) {
        const b = document.createElement("button");
        b.textContent = `${m}分`;
        b.onclick = () => {
          write("parent_until", Date.now() + m * 60000);
          write("parent_warn", Math.min(60, m * 30) * 1000);
          close();
          done();
        };
        panel.querySelector(".keys").append(b);
      }
    }
    read("parent_pin") ? enter() : setup();
  }

  return { ask, askUnlock: done => ask(done, true), left, open: () => left() > 0, stop: () => write("parent_until", null), warnAt: () => Number(read("parent_warn")) || 60000 };
})();
