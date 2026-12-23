// さんすう4ページ共通のしくみ
const GENERATORS = {
  addition(level) {
    let num1, num2, correctAnswer;
    switch(level) {
        case 1: // 1~5
          num1 = Math.floor(Math.random() * 5) + 1;
          num2 = Math.floor(Math.random() * 5) + 1;
          break;
        case 2: // 1~10
          num1 = Math.floor(Math.random() * 10) + 1;
          num2 = Math.floor(Math.random() * 10) + 1;
          break;
        case 3: // 1~20 (桁上がりなし)
          num1 = Math.floor(Math.random() * 9) + 1; // 1~9
          num2 = Math.floor(Math.random() * (10 - (num1 % 10))); // 1の位を足して10にならない範囲
          if(num1 < 10) num1 += 10; // 片方を10台にする
          break;
        case 4: // 1~20 (桁上がりあり)
          num1 = Math.floor(Math.random() * 15) + 3;
          num2 = Math.floor(Math.random() * 10) + 5;
          while(num1 + num2 > 20) { num1--; }
          break;
        case 5: // 1~100
          num1 = Math.floor(Math.random() * 50) + 1;
          num2 = Math.floor(Math.random() * 50) + 1;
          break;
      }

    correctAnswer = num1 + num2;
    return { a: num1, b: num2, answer: correctAnswer };
  },
  subtraction(level) {
    let num1, num2, correctAnswer;
    switch(level) {
        case 1: // 5まで
          num1 = Math.floor(Math.random() * 5) + 1;
          num2 = Math.floor(Math.random() * (num1 + 1));
          break;
        case 2: // 10まで
          num1 = Math.floor(Math.random() * 10) + 1;
          num2 = Math.floor(Math.random() * (num1 + 1));
          break;
        case 3: // 20まで（繰り下がりなし）
          let unit1 = Math.floor(Math.random() * 9) + 1; 
          num2 = Math.floor(Math.random() * (unit1 + 1)); 
          num1 = unit1 + 10;
          break;
        case 4: // 20まで（繰り下がりあり）
          num1 = Math.floor(Math.random() * 9) + 11; 
          num2 = Math.floor(Math.random() * 9) + (num1 - 9); 
          if (num2 >= num1) num2 = num1 - 1;
          break;
        case 5: // 100まで
          num1 = Math.floor(Math.random() * 90) + 10;
          num2 = Math.floor(Math.random() * (num1 + 1));
          break;
      }

    correctAnswer = num1 - num2;
    return { a: num1, b: num2, answer: correctAnswer };
  },
  multiplication(level) {
    let num1, num2, correctAnswer;
    switch(level) {
        case 1: // 2~5の段（九九の基礎）
          num1 = Math.floor(Math.random() * 4) + 2;
          num2 = Math.floor(Math.random() * 9) + 1;
          break;
        case 2: // 6~9の段
          num1 = Math.floor(Math.random() * 4) + 6;
          num2 = Math.floor(Math.random() * 9) + 1;
          break;
        case 3: // 10台 × 1桁（例: 12 × 4）
          num1 = Math.floor(Math.random() * 9) + 11;
          num2 = Math.floor(Math.random() * 8) + 2;
          break;
        case 4: // 2桁 × 1桁（例: 45 × 3）
          num1 = Math.floor(Math.random() * 80) + 20;
          num2 = Math.floor(Math.random() * 7) + 3;
          break;
        case 5: // 2桁 × 2桁（例: 15 × 12）
          num1 = Math.floor(Math.random() * 20) + 11;
          num2 = Math.floor(Math.random() * 20) + 11;
          break;
      }

    correctAnswer = num1 * num2;
    return { a: num1, b: num2, answer: correctAnswer };
  },
  division(level) {
    let num1, num2, correctAnswer;
    switch(level) {
        case 1: // 九九の逆（答えが2~5）
          correctAnswer = Math.floor(Math.random() * 4) + 2;
          num2 = Math.floor(Math.random() * 8) + 2;
          num1 = correctAnswer * num2;
          break;
        case 2: // 九九の逆（答えが6~9）
          correctAnswer = Math.floor(Math.random() * 4) + 6;
          num2 = Math.floor(Math.random() * 8) + 2;
          num1 = correctAnswer * num2;
          break;
        case 3: // 2桁 ÷ 1桁（答えが10台）
          correctAnswer = Math.floor(Math.random() * 9) + 11;
          num2 = Math.floor(Math.random() * 5) + 2;
          num1 = correctAnswer * num2;
          break;
        case 4: // 100以上の数 ÷ 1桁
          correctAnswer = Math.floor(Math.random() * 30) + 20;
          num2 = Math.floor(Math.random() * 7) + 3;
          num1 = correctAnswer * num2;
          break;
        case 5: // 2桁で割る（答えが1桁）
          correctAnswer = Math.floor(Math.random() * 8) + 2;
          num2 = Math.floor(Math.random() * 15) + 11;
          num1 = correctAnswer * num2;
          break;
      }

    
    return { a: num1, b: num2, answer: correctAnswer };
  },
};

const OP = document.body.dataset.op;
const SIGN = { addition: "＋", subtraction: "－", multiplication: "×", division: "÷" }[OP];
const SET_SIZE = 10;
const $ = id => document.getElementById(id);

let q, typed, streak = 0, count = 0, score = 0, answered = false;
let caughtThisSet = [], review = [];
let audio;

function beep(correct) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = audio || new AC();
  if (audio.state === "suspended") audio.resume();
  const now = audio.currentTime;
  const notes = correct ? [[880, 0, .1], [1100, .1, .2]] : [[200, 0, .2], [150, .2, .3]];
  notes.forEach(([freq, delay, dur]) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.connect(gain); gain.connect(audio.destination);
    osc.type = correct ? "sine" : "sawtooth";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.05, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.01, now + delay + dur);
    osc.start(now + delay); osc.stop(now + delay + dur);
  });
}

function startSet() {
  streak = 0; count = 0; score = 0; caughtThisSet = [];
  // まちがえた問題は最大3問、セットの中でもう一度出す
  review = Store.get("missed_" + OP, []).slice(0, 3);
  $("summary").style.display = "none";
  $("play").style.display = "block";
  newQuestion();
}

function newQuestion() {
  if (count >= SET_SIZE) return showSummary();
  answered = false; typed = "";
  const level = streak < 5 ? streak + 1 : Math.floor(Math.random() * 5) + 1;
  const useReview = review.length && count % 3 === 2;
  q = useReview ? review.shift() : GENERATORS[OP](level);
  $("level-display").textContent = useReview ? "ふくしゅう！" : `レベル ${level}`;
  $("progress").textContent = `${count + 1} / ${SET_SIZE} もんめ`;
  $("question").textContent = `${q.a} ${SIGN} ${q.b} ＝ ？`;
  $("answer-display").textContent = "";
  $("result").textContent = "";
  $("pokemon-name").textContent = "";
  $("pokemon-img").style.display = "none";
  $("next-button").style.display = "none";
  $("controls").style.display = "block";
}

function addNum(n) {
  if (typed.length >= 4) return;
  typed += n;
  $("answer-display").textContent = typed;
}

function clearNum() {
  typed = "";
  $("answer-display").textContent = "";
}

function checkAnswer() {
  if (answered || typed === "") return;
  answered = true; count++;
  $("controls").style.display = "none";
  const same = m => m.a === q.a && m.b === q.b;
  let missed = Store.get("missed_" + OP, []).filter(m => !same(m));

  if (Number(typed) === q.answer) {
    streak++; score++; beep(true);
    $("result").textContent = "✨ せいかい！";
    if (streak === 5) {
      Store.set(`cleared-${OP}-stepup`, true);
      $("result").textContent = "🎉 5もん れんぞくせいかい！";
    }
    showPokemon(dexNumber(q.answer));
  } else {
    streak = 0; beep(false);
    missed.push(q);
    $("result").textContent = `残念！ こたえは ${q.answer} だよ`;
  }
  Store.set("missed_" + OP, missed.slice(-20));
  $("status").textContent = `せいかい ${score}もん`;
  $("next-button").textContent = count >= SET_SIZE ? "けっかを見る" : "つぎのもんだいへ！";
  $("next-button").style.display = "inline-block";
}

function showPokemon(num) {
  const isNew = Zukan.add(num);
  if (isNew) caughtThisSet.push(num);
  const asked = count;
  $("pokemon-img").src = spriteUrl(num);
  $("pokemon-img").style.display = "inline";
  const label = name => {
    if (asked !== count || !answered) return;
    $("pokemon-name").innerHTML = `ずかんNo.${num}：${name}` + (isNew ? ' <span class="new-badge">NEW!</span>' : "");
  };
  label("ポケモン");
  pokemonName(num).then(label);
}

function showSummary() {
  $("play").style.display = "none";
  $("summary").style.display = "block";
  $("summary-score").textContent = `${SET_SIZE}もん中 ${score}もん せいかい！`;
  $("summary-new").textContent = caughtThisSet.length
    ? `あたらしく ${caughtThisSet.length}ひき つかまえた！`
    : "こんどは あたらしいポケモンを さがそう！";
  $("summary-imgs").innerHTML = caughtThisSet.map(n => `<img src="${spriteUrl(n)}" alt="No.${n}">`).join("");
}

startSet();
