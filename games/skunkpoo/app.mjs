import {drawAnimal,CHAR_FACE,CHAR_COLOR} from './view.mjs';
import {buildLevel,WORLD,STORY_INTRO,STORY_BOSS,STORY_CLEAR} from './engine.mjs';
import {animals,stages} from './stages.mjs';
import {load,persist} from './save.mjs';
import {bookAnimals} from './book.mjs';
import {createHost,createGuest,validRoom,newRoom} from './network.mjs';

const $=id=>document.getElementById(id);
const canvas=$('game'),ctx=canvas.getContext('2d');
let save=load();
let settings={bgm:true,se:true};
try{Object.assign(settings,JSON.parse(localStorage.getItem('skunkpoo_settings_v1'))||{})}catch{}
const saveSettings=()=>{try{localStorage.setItem('skunkpoo_settings_v1',JSON.stringify(settings))}catch{}};

let W=390,H=844,DPR=1,scale=1,viewW=460,viewH=900;
function resize(){
  W=innerWidth;H=innerHeight;DPR=Math.min(2,devicePixelRatio||1);
  canvas.width=W*DPR;canvas.height=H*DPR;
  scale=W/460;viewW=460;viewH=H/scale;
}
addEventListener('resize',resize);resize();
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());

/* ---------- 音 ---------- */
let AC=null,seGain=null,bossTimer=null,bossStep=0;
function audio(){
  if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();
    seGain=AC.createGain();seGain.gain.value=.5;seGain.connect(AC.destination);
    // 再開できたらBGMの予約を現在時刻に合わせ直す
    AC.onstatechange=()=>{if(AC.state==='running')ensureBgm();updateSoundHint();};}
  // iOSでは 'suspended' だけでなく 'interrupted' になることがある
  if(AC.state!=='running')resumeAudio();
  return AC;
}
/* バックグラウンドで止まったAudioContextを再開し、BGMを鳴らし直す。
   音量設定（seGain・settings）はそのまま維持する。 */
let audioResumePromise=null;
function unlockAudio(){
  // iOS向け：無音バッファを1回流して音声セッションを起こす
  if(!AC||AC.state!=='running')return;
  try{const b=AC.createBuffer(1,1,AC.sampleRate),s=AC.createBufferSource();
    s.buffer=b;s.connect(AC.destination);s.start(0);}catch{}
}
/* 自動再生がブラウザに止められた時だけ、タイトルに小さな案内を出す。
   最初のタップ（どこでも）で resumeAudio() が走り、BGMが始まる。 */
function updateSoundHint(){
  const el=$('soundHint');if(!el)return;
  el.hidden=!(screen==='title'&&settings.bgm&&(!AC||AC.state!=='running'));
}
function ensureBgm(){
  if(!settings.bgm||bgmMode==='none')return;
  if(!bgmTimer){const m=bgmMode;bgmMode='none';setBgm(m);}
  else if(AC&&bgmNextT<AC.currentTime){bgmNextT=AC.currentTime+.06;bgmSchedule();}
}
function resumeAudio(){
  if(!AC)return Promise.resolve(false);
  if(AC.state==='running'){ensureBgm();updateSoundHint();return Promise.resolve(true);}
  // 自動再生制限で止められた resume() は未完了のまま残ることがある。
  // その約束を再利用すると最初のタップでも再試行されなくなるため、毎回呼ぶ。
  audioResumePromise=(async()=>{
    try{await AC.resume();}catch{}
    unlockAudio();
    if(AC.state==='running')ensureBgm();
    updateSoundHint();
    return AC.state==='running';
  })().finally(()=>{audioResumePromise=null;});
  return audioResumePromise;
}
function tone(f,dur=.15,type='sine',vol=.5,slide=0,delay=0){
  if(!settings.se)return;const ac=audio(),t=ac.currentTime+delay;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(seGain);o.start(t);o.stop(t+dur+.02);
}
function noise(dur=.2,vol=.4,freq=1200,delay=0){
  if(!settings.se)return;const ac=audio(),t=ac.currentTime+delay;
  const len=ac.sampleRate*dur,buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=ac.createBufferSource();src.buffer=buf;
  const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;
  const g=ac.createGain();g.gain.value=vol;
  src.connect(f);f.connect(g);g.connect(seGain);src.start(t);
}
const SE={
  jump:()=>tone(420,.18,'square',.18,520),
  stomp:()=>{tone(220,.12,'square',.3,-120);noise(.08,.2,700)},
  acorn:()=>{tone(1180,.09,'sine',.35);tone(1560,.14,'sine',.3,0,.06)},
  note:()=>[880,1108,1318,1760].forEach((f,i)=>tone(f,.22,'triangle',.35,0,i*.09)),
  hurt:()=>tone(300,.25,'sawtooth',.25,-180),
  switch:()=>tone(660,.1,'triangle',.3,330),
  smoke:()=>noise(.5,.5,500),
  shield:()=>tone(520,.2,'triangle',.35,260),
  splash:()=>{noise(.35,.5,900);tone(500,.2,'sine',.2,-260)},
  spin:()=>{tone(300,.35,'square',.18,700);noise(.3,.25,1600)},
  sonar:()=>{tone(1560,.4,'sine',.3,-500);tone(2090,.4,'sine',.18,-700,.12)},
  rock:()=>{noise(.5,.7,300);tone(90,.4,'sine',.6,-40)},
  bridge:()=>[392,523,659].forEach((f,i)=>{noise(.09,.35,600,i*.16);tone(f,.18,'triangle',.3,0,i*.16)}),
  calm:()=>{tone(784,.25,'triangle',.35);tone(1046,.35,'triangle',.3,0,.1)},
  bossHit:()=>tone(180,.2,'square',.3,-60),
  throw:()=>tone(700,.15,'sine',.15,-350),
  combo:()=>[523,659,784,1046,1318].forEach((f,i)=>tone(f,.3,'square',.22,0,i*.08)),
  clear:()=>[523,659,784,1046,784,1046,1318].forEach((f,i)=>tone(f,.35,'triangle',.4,0,i*.16)),
  click:()=>tone(880,.07,'triangle',.25),
  step:()=>noise(.05,.07,500),
  checkpoint:()=>[659,880].forEach((f,i)=>tone(f,.2,'triangle',.35,0,i*.1)),
  spring:()=>tone(300,.28,'square',.22,900),
  item:()=>[1046,1318,1568].forEach((f,i)=>tone(f,.2,'triangle',.35,0,i*.07)),
  heal:()=>[784,988,1175].forEach((f,i)=>tone(f,.28,'sine',.35,0,i*.1)),
  sonarHit:()=>{tone(2090,.18,'sine',.32,-900);noise(.1,.18,3200)},
};
/* BGMはWeb Audio生成のオリジナル曲（<audio>要素を使わないので
   Brave等のメディア検出ダイアログが出ない） */
let bgmMode='none',bgmTimer=null,bgmStep=0,bgmNextT=0;
function toneAt(f,t,dur,type='sine',vol=.3,slide=0){
  const ac=AC;if(!ac)return;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.03);
  g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(seGain);o.start(t);o.stop(t+dur+.05);
}
function padAt(freqs,t,dur,vol){
  const ac=AC;if(!ac)return;
  for(const f of freqs)for(const det of[-4,4]){
    const o=ac.createOscillator(),g=ac.createGain(),fl=ac.createBiquadFilter();
    o.type='triangle';o.frequency.value=f;o.detune.value=det;
    fl.type='lowpass';fl.frequency.value=1400;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);
    g.gain.linearRampToValueAtTime(0,t+dur);
    o.connect(fl);fl.connect(g);g.connect(seGain);o.start(t);o.stop(t+dur+.05);
  }
}
function noiseAt(t,dur,vol,freq){
  const ac=AC;if(!ac)return;
  const len=Math.floor(ac.sampleRate*dur),buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=ac.createBufferSource();src.buffer=buf;
  const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;
  const g=ac.createGain();g.gain.value=vol;
  src.connect(f);f.connect(g);g.connect(seGain);src.start(t);
}
function kickAt(t,vol=.5){
  const ac=AC;if(!ac)return;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(150,t);
  o.frequency.exponentialRampToValueAtTime(45,t+.16);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);
  o.connect(g);g.connect(seGain);o.start(t);o.stop(t+.22);
}
// 幻想的な森の曲：Am7 - Fmaj7 - Cmaj7 - G6、きらめくアルペジオと笛の旋律
const FOREST_CHORDS=[
  {root:110,tones:[220,261.63,329.63,392]},
  {root:87.31,tones:[174.61,220,261.63,329.63]},
  {root:130.81,tones:[261.63,329.63,392,493.88]},
  {root:98,tones:[196,246.94,293.66,329.63]},
];
const FOREST_LEAD=[440,0,523.25,659.25,0,587.33,523.25,0,440,0,349.23,440,523.25,0,0,0,
  523.25,0,659.25,783.99,0,659.25,587.33,0,493.88,0,587.33,493.88,440,0,0,0];
// ボス曲：Dマイナーの疾走感＋不穏な旋律
const BOSS_BASS=[73.42,73.42,73.42,87.31,73.42,73.42,98,92.5];
const BOSS_LEAD=[587.33,0,554.37,587.33,0,698.46,0,587.33,523.25,0,466.16,523.25,0,440,0,0];
function bgmSchedule(){
  if(!AC||bgmMode==='none'||!settings.bgm)return;
  if(AC.state!=='running')return; // 止まっている間は予約を積まない（復帰時に再開）
  if(bgmNextT<AC.currentTime-.5)bgmNextT=AC.currentTime+.06; // 復帰直後の追いつき再生を防ぐ
  const stepDur=bgmMode==='boss'?.19:bgmMode==='title'?.34:.27;
  while(bgmNextT<AC.currentTime+.35){
    const t=Math.max(bgmNextT,AC.currentTime+.02),step=bgmStep;
    if(bgmMode==='boss'){
      const bar=Math.floor(step/16)%2;
      if(step%4===0)kickAt(t,.55);
      if(step%4===2)noiseAt(t,.06,.16,6000);
      if(step%2===0)toneAt(BOSS_BASS[(step/2)%8]*(bar?1.189:1),t,.2,'sawtooth',.16);
      const l=BOSS_LEAD[step%16];
      if(l)toneAt(l,t,.17,'square',.075);
      if(step%16===0)padAt([146.83,174.61,220],t,stepDur*16,.05);
    }else{
      const chord=FOREST_CHORDS[Math.floor(step/16)%4];
      const inBar=step%16;
      if(inBar===0){
        padAt(chord.tones,t,stepDur*16,bgmMode==='title'?.045:.06);
        toneAt(chord.root,t,stepDur*8,'sine',.22);
        toneAt(chord.root*1.5,t+stepDur*8,stepDur*8,'sine',.14);
      }
      // きらめくアルペジオ（上行）
      const arp=chord.tones[[0,1,2,3,2,1][step%6]]*2;
      toneAt(arp,t,stepDur*1.8,'sine',bgmMode==='title'?.05:.075);
      if(step%8===4)toneAt(arp*1.5,t,stepDur*2.4,'sine',.035);
      // 笛の旋律
      const l=FOREST_LEAD[step%32];
      if(l&&bgmMode!=='title')toneAt(l,t,stepDur*2.6,'triangle',.11);
      if(l&&bgmMode==='title'&&step%2===0)toneAt(l,t,stepDur*3.4,'sine',.07);
      // 葉擦れのシェイカー
      if(bgmMode==='forest'&&step%2===1)noiseAt(t,.05,.028,5200);
    }
    bgmStep++;bgmNextT=t+stepDur;
  }
}
function setBgm(mode){
  if(bgmMode===mode&&bgmTimer)return;
  bgmMode=mode;
  if(bgmTimer){clearInterval(bgmTimer);bgmTimer=null}
  if(!settings.bgm||mode==='none')return;
  audio();bgmStep=0;bgmNextT=AC.currentTime+.06;
  bgmSchedule();
  bgmTimer=setInterval(bgmSchedule,110);
}
/* 通知・別アプリから画面に戻ったら音を復帰させる。
   iOSでは復帰イベントだけでは再開できない場合があるため、
   戻った後の最初のタップ／キー入力でも再開を試みる。 */
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeAudio();});
addEventListener('pageshow',()=>resumeAudio());
addEventListener('focus',()=>resumeAudio());
for(const ev of['pointerdown','touchend','click','keydown'])
  document.addEventListener(ev,()=>{
    if(AC&&AC.state!=='running')resumeAudio();
    else if(AC)ensureBgm();
  },{capture:true,passive:true});

/* ---------- 画面遷移 ---------- */
let screen='title';
const screens=['title','stageSelect','book','upgrade','settings','clear','join'];
function show(name){
  screen=name;
  screens.forEach(s=>$(s).hidden=s!==name);
  $('hud').hidden=name!=='play';
  if(name==='title'){setBgm('title');refreshTitle()}
  if(name==='play')setBgm(G.bossActive&&!G.bossCalm?'boss':'forest');
}
function refreshTitle(){
  $('continueBtn').hidden=!(save.cleared.length||save.notes.length||save.points>0);
  $('soundBtn').textContent=settings.bgm||settings.se?'🔊':'🔇';
  updateSoundHint();
}
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{SE.click();show(b.dataset.back)});
$('soundBtn').onclick=()=>{audio();SE.click();show('settings');refreshSettings()};
function refreshSettings(){
  $('bgmToggle').textContent=`BGM: ${settings.bgm?'ON':'OFF'}`;
  $('seToggle').textContent=`SE: ${settings.se?'ON':'OFF'}`;
}
$('bgmToggle').onclick=()=>{settings.bgm=!settings.bgm;saveSettings();refreshSettings();
  const m=bgmMode;bgmMode='none';if(settings.bgm)setBgm(m==='none'?'title':m);else setBgm('none');};
$('seToggle').onclick=()=>{settings.se=!settings.se;saveSettings();refreshSettings();SE.click()};

/* ステージ選択 */
function renderStages(){
  $('stageList').innerHTML=stages.map((s,i)=>{
    const cleared=save.cleared.includes(s.id);
    const locked=i>0;
    return `<button class="stage-card ${locked?'locked':''}" data-stage="${i}">
      <span class="num">${locked?'🔒':cleared?'⭐':'🌲'}</span>
      <span><b>${s.id==='ex'?'EX':`ステージ${s.id}`} ${s.name}</b>
      <small>ボス：${s.boss}${locked?' · じゅんびちゅう':cleared?' · クリアずみ':''}</small></span></button>`;
  }).join('');
  document.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{
    if(+b.dataset.stage>0){toast('このステージは じゅんびちゅうだよ');return}
    SE.click();startGame(true);
  });
}
$('stageBtn').onclick=()=>{audio();SE.click();renderStages();show('stageSelect')};

/* 図鑑 */
const NOTE_TITLES={1:'落ち葉のかくれ家',2:'川をつくりかえるビーバー',3:'夜の音の地図',31:'キノコの地下ネットワーク',32:'冬ごもりの準備'};
function noteStats(){
  const main=save.notes.filter(n=>n>=1&&n<=30).length;
  const bonus=save.notes.filter(n=>n>30).length;
  const total=save.notes.length;
  return {main,bonus,total,pct:Math.round(total/32*100)};
}
function renderBook(){
  const ns=noteStats();
  $('noteCount').textContent=`📝 ${ns.total}/32・${ns.pct}%`;
  $('bookList').innerHTML=noteCard(ns)+bookAnimals.map(a=>`
    <article class="book-card">
      <img src="${a.img}" alt="${a.name}" loading="lazy">
      <h3>${a.char}（${a.name}）</h3>
      <div class="skill-name">わざ：${a.skill}</div>
      <p>${a.body}</p>
      <a class="src" href="${a.src}" target="_blank" rel="noopener">写真：${a.credit} / Wikimedia Commons</a>
    </article>`).join('');
}
function noteCard(ns){
  return `<article class="book-card"><h3>📝 <ruby>生態<rt>せいたい</rt></ruby>メモの<ruby>達成度<rt>たっせいど</rt></ruby></h3>
     <div class="note-pct">${ns.total} / 32まい（${ns.pct}%）</div>
     <div class="note-progress"><div style="width:${ns.pct}%"></div></div>
     <div class="note-sub">ほんぺんメモ ${ns.main}/30まい ・ ボーナスメモ ${ns.bonus}/2まい<br>
     ${ns.main>=30?'ほんぺんメモを全部あつめた！EXステージが開くよ。':`あと ${30-ns.main}まいで、ほんぺんメモが全部そろうよ。`}</div>
     ${save.notes.length?`<ul class="note-list">${[...save.notes].sort((a,b)=>a-b).map(n=>
       `<li class="${n>30?'bonus':''}">${n>30?'⭐ ボーナス':'📝'} ${NOTE_TITLES[n]||('メモ No.'+n)}</li>`).join('')}</ul>`
       :'<p>ステージでメモを<ruby>見<rt>み</rt></ruby>つけてみよう。</p>'}</article>`;
}
$('bookBtn').onclick=()=>{audio();SE.click();renderBook();show('book')};

/* きょうか */
function renderUpgrade(){
  $('pointCount').textContent=`🌰 ${save.points}pt`;
  $('upgradeList').innerHTML=animals.map((a,i)=>{
    const lv=save.levels[i],cost=lv===1?2:lv===2?4:null;
    return `<div class="upgrade-card"><span class="face">${CHAR_FACE[i]}</span>
      <div class="info"><b>${a[0]}</b><small>Lv.${lv} · ${a[4]}</small></div>
      ${cost?`<button data-up="${i}" ${save.points<cost?'disabled':''}>${cost}ptで強化</button>`:'<b>MAX</b>'}
    </div>`;
  }).join('');
  document.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{
    const i=+b.dataset.up,cost=save.levels[i]===1?2:4;
    if(save.points<cost)return;
    save.points-=cost;save.levels[i]++;persist(save);SE.note();renderUpgrade();
  });
}
$('upgradeBtn').onclick=()=>{audio();SE.click();renderUpgrade();show('upgrade')};

/* ダイアログ */
let dialogQueue=[],dialogDone=null;
function dialog(lines,done){
  coopEvent({kind:'dialog',lines});
  dialogQueue=[...lines];dialogDone=done||null;
  $('dialog').hidden=false;nextDialog(true);
}
function nextDialog(first){
  const line=dialogQueue.shift();
  if(!line){$('dialog').hidden=true;coopEvent({kind:'dialogClose'});
    const d=dialogDone;dialogDone=null;d&&d();return}
  $('dialogFace').textContent=CHAR_FACE[line.face];
  $('dialogName').innerHTML=line.name;
  $('dialogText').innerHTML=line.text;
  $('dialogNext').textContent=dialogQueue.length?'つぎへ ▶':'▶ スタート！';
  if(!first)SE.click();
}
$('dialogNext').onclick=()=>{audio();nextDialog()};

/* トースト */
let toastTimer=null;
function toast(msg,ms=2200){
  coopEvent({kind:'toast',msg,ms});
  const el=$('toast');el.innerHTML=msg;el.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),ms);
}

/* ---------- 協力プレイ状態 ---------- */
// mode: 'solo' | 'host' | 'guest'。taken: seat(1-4) -> 担当動物index。
// 1Pは誰も担当していない動物の間だけ交代できる。
let coop={mode:'solo',room:null,net:null,mySeat:0,myChar:null,taken:{},
  hostChar:0,started:false,lastSnap:0,lastInput:0,pendingSkill:false,pendingCombo:false,
  jumpQueued:false,downQueued:false,ended:false,buddyChar:null};
const takenChars=()=>Object.values(coop.taken);
const seatOfChar=c=>{const e=Object.entries(coop.taken).find(([,v])=>v===c);return e?+e[0]:null};
function coopEvent(ev){if(coop.mode==='host'&&G)G.events.push(ev)}

/* ---------- ゲーム状態 ---------- */
const SPEED=[305,275,295,245,320];
let G=null;
function newGame(){
  const lv=buildLevel();
  return {
    t:0,level:lv,camX:0,shake:0,hitStop:0,
    char:0,order:[0,1,2,3,4],
    x:180,y:WORLD.groundY,vx:0,vy:0,dir:1,onGround:true,coyote:0,jumpBuf:0,
    hearts:5,invuln:0,hurtT:0,happyT:0,skillT:0,skillCd:0,dashT:0,shieldT:0,landT:0,windT:0,
    acorns:0,combo:0,trail:[],particles:[],projectiles:[],floaters:[],
    bridge:false,bridgeAnim:0,rockBroken:false,hiddenShown:false,
    checkpoint:{x:180,y:WORLD.groundY},
    bossActive:false,bossCalm:false,boss:{x:lv.bossX,y:WORLD.groundY,vx:0,vy:0,dir:-1,calm:0,state:'idle',timer:1.6,hurtT:0,happyT:0},
    calmCd:{},introDone:false,bossIntroDone:false,cleared:false,stepT:0,signShown:new Set(),guests:{},events:[],buddy:null,
  };
}
function startGame(withStory){
  if(coop.mode==='guest')return;
  audio();G=newGame();ensureBuddy();show('play');updateHud(true);setBgm('forest');
  if(coop.mode==='host'){
    coop.started=true;
    coop.net.broadcast({type:'started',hostChar:G.char,taken:coop.taken});
    spawnGuestsAtHost();
    publishSnapshot(true);
  }
  if(withStory)dialog(STORY_INTRO,()=>{G.introDone=true;toast('→ すすもう！')});
  else G.introDone=true;
}
$('startBtn').onclick=()=>{SE.click();startGame(true)};
$('continueBtn').onclick=()=>{SE.click();startGame(false)};
$('menuBtn').onclick=()=>{SE.click();leaveToTitle()};
$('clearTitle').onclick=()=>{SE.click();leaveToTitle()};
$('clearAgain').onclick=()=>{SE.click();if(coop.mode!=='guest')startGame(false)};
function leaveToTitle(){
  if(coop.mode==='host'){coop.net?.close();coop={...coop,mode:'solo',net:null,taken:{},started:false}}
  else if(coop.mode==='guest'){coop.net?.close();coop={...coop,mode:'solo',net:null,myChar:null,taken:{},started:false}}
  setBgm('title');show('title');
}
function makeActor(char,x,y){
  return {char,x,y,vx:0,vy:0,dir:1,onGround:true,coyote:0,jumpBuf:0,
    invuln:0,hurtT:0,happyT:0,skillT:0,skillCd:0,dashT:0,shieldT:0,stepT:0,landT:0,windT:0,
    remote:{axis:0,jumpHeld:false},dropT:0,dropY:null,stand:null,isBuddy:false,
    aiSkillCd:2,stuckT:0,warpCd:0};
}
function spawnGuestsAtHost(){
  if(!G)return;
  for(const [seat,char] of Object.entries(coop.taken)){
    if(!G.guests[char])G.guests[char]=makeActor(char,G.x-40-seat*36,G.y);
  }
}
function actors(){
  if(!G)return[];
  return [G,...(G.buddy?[G.buddy]:[]),...Object.values(G.guests)];
}
/* ---------- なかまAI（2P担当の自動動物） ---------- */
// 空いている動物のうち1匹がAIとして1Pについてくる。離れすぎたらワープで戻る。
function freeChars(){
  if(!G)return[];
  const taken=takenChars();
  return [0,1,2,3,4].filter(c=>c!==G.char&&!taken.includes(c));
}
function ensureBuddy(){
  if(!G||coop.mode==='guest')return;
  const free=freeChars();
  if(!free.length){G.buddy=null;return}
  if(G.buddy&&free.includes(G.buddy.char))return;
  const char=G.order.find(c=>free.includes(c))??free[0];
  if(!G.buddy){
    G.buddy=makeActor(char,G.x-64,G.y);G.buddy.isBuddy=true;
  }else{
    G.buddy.char=char;burst(G.buddy.x,G.buddy.y-30,'#ffe45e',10,150);
  }
}
function warpBuddy(reason){
  const B=G.buddy;if(!B)return;
  burst(B.x,B.y-30,'#aee9ff',14,200);
  B.x=G.x-G.dir*92;B.y=G.y;B.vx=G.vx*.5;B.vy=0;B.stuckT=0;B.warpCd=1;
  burst(B.x,B.y-30,'#ffe45e',16,220);
  floater(B.x,B.y-96,'ワープ！','#35b6d9');SE.switch();
}
function buddyInput(dt){
  const B=G.buddy;
  B.aiSkillCd=Math.max(0,B.aiSkillCd-dt);B.warpCd=Math.max(0,B.warpCd-dt);
  const dx=G.x-G.dir*92-B.x, dy=G.y-B.y;
  // 離れすぎ・落ちた・詰まったらワープ（カービィの仲間方式）
  if(B.warpCd<=0&&(Math.abs(G.x-B.x)>560||B.y>G.y+300))warpBuddy();
  let axis=0;
  if(Math.abs(dx)>26)axis=Math.max(-1,Math.min(1,dx/70));
  if(B.onGround&&axis!==0&&Math.abs(B.vx)<24)B.stuckT+=dt;else B.stuckT=0;
  if(B.stuckT>1.4&&B.warpCd<=0)warpBuddy();
  // ジャンプ判断：1Pが跳んだ／段差・トゲ・谷・上の足場
  let jump=false;
  const aheadX=B.x+(axis!==0?Math.sign(axis):B.dir)*46;
  const groundAhead=solids().some(sd=>!(sd.kind==='rock'&&sd.broken)&&
    aheadX>sd.x-6&&aheadX<sd.x+sd.w&&sd.y>=B.y-8&&sd.y<B.y+150);
  const thornAhead=G.level.thorns.some(t=>aheadX>t.x-10&&aheadX<t.x+t.w+10)&&B.y>WORLD.groundY-90;
  const wallAhead=solids().some(sd=>(sd.kind==='rock'&&!sd.broken||sd.kind==='ground')&&
    aheadX>sd.x-8&&aheadX<sd.x+sd.w+8&&B.y>sd.y+20&&B.y-46<sd.y+sd.h);
  if(B.onGround&&axis!==0&&(!groundAhead||thornAhead||wallAhead))jump=true;
  if(B.onGround&&dy<-84&&Math.abs(dx)<300)jump=true; // 1Pが上の足場
  if(B.onGround&&!G.onGround&&G.vy<-200&&Math.abs(dx)<300)jump=true; // 1Pに合わせて跳ぶ
  if(jump)B.jumpBuf=.14;
  // 1Pが下の段にいたら、すり抜け床から降りる
  if(B.onGround&&dy>96&&B.stand&&(B.stand.kind==='log'||B.stand.kind==='moving'))applyDown(B);
  // コウモリは羽ばたいて高さを合わせる
  const jumpHeld=B.char===4?(dy<-30||!B.onGround&&B.y>G.y-40):jump;
  // 自動わざ：敵・ボスが近づいたら
  if(B.aiSkillCd<=0&&B.skillCd<=0&&!G.cleared){
    const foe=G.level.enemies.filter(e=>e.alive)
      .sort((a,b)=>Math.abs(a.x-B.x)-Math.abs(b.x-B.x))[0];
    const bossNear=G.bossActive&&!G.bossCalm&&Math.abs(G.boss.x-B.x)<360;
    const riverNear=B.char===2&&!G.bridge&&B.x>G.level.river.x-300&&B.x<G.level.river.x+G.level.river.w+120;
    if(riverNear){useSkill(B,true);B.aiSkillCd=3}
    else if(bossNear||(foe&&Math.abs(foe.x-B.x)<250&&Math.abs(foe.y-(B.y-30))<190)){
      const tx=bossNear?G.boss.x:foe.x;
      // スカンプーは後方噴射なので敵に背を向ける
      B.dir=B.char===0?(tx<B.x?1:-1):(tx<B.x?-1:1);
      useSkill(B,true);B.aiSkillCd=2.6;
    }
  }
  return {axis,jumpHeld};
}
function applyDown(A){
  if(!G||G.cleared)return;
  if(A.onGround&&A.stand&&(A.stand.kind==='log'||A.stand.kind==='moving'||A.stand.kind==='bridge')){
    A.dropT=.32;A.dropY=A.stand.y;A.onGround=false;A.y+=4;A.vy=60;
    if(A===G)SE.step();
  }else if(!A.onGround){
    A.vy=Math.max(A.vy,940); // 急降下
  }else{
    A.landT=.25; // しゃがむ
  }
}
function pressDown(){
  if(coop.mode==='guest'){coop.downQueued=true;return}
  if(G)applyDown(G);
}
function switchNext(dir=1){
  if(!G||screen!=='play')return;
  if(coop.mode==='guest'){toast('自分の動物を操作中だよ',1300);return}
  const free=freeChars();
  if(!free.length){toast('交代できる動物がいないよ',1500);return}
  const order=G.order.filter(c=>free.includes(c));
  switchChar(dir>0?order[0]:order[order.length-1]);
}

/* なかまアイコン */
const iconsEl=$('charIcons');
iconsEl.innerHTML=animals.map((a,i)=>
  `<button class="char-icon" data-char="${i}" style="background:${CHAR_COLOR[i]}" aria-label="${a[0]}に交代">${CHAR_FACE[i]}<span class="badge"></span></button>`).join('');
iconsEl.querySelectorAll('[data-char]').forEach(b=>b.onclick=()=>switchChar(+b.dataset.char));
function switchChar(i){
  if(!G||screen!=='play'||G.char===i)return;
  if(coop.mode==='guest'){toast('自分の動物を操作中だよ',1300);return}
  const seat=seatOfChar(i);
  if(seat){toast(`${animals[i][0]}は ${seat+1}Pが担当中！`,1600);SE.click();return}
  const prev=G.char;
  if(G.buddy&&G.buddy.char===i){
    // なかまAIと場所ごと入れ替わる（動物はその場に残る）
    const B=G.buddy;
    [G.x,B.x]=[B.x,G.x];[G.y,B.y]=[B.y,G.y];
    [G.vx,B.vx]=[B.vx,G.vx];[G.vy,B.vy]=[B.vy,G.vy];
    [G.dir,B.dir]=[B.dir,G.dir];G.trail=[];
    B.char=prev;B.stuckT=0;
  }
  G.char=i;G.order=[i,...G.order.filter(c=>c!==i)];
  ensureBuddy();
  SE.switch();burst(G.x,G.y-30,'#ffe45e',10,140);
  toast(`${animals[i][0]}！ ${animals[i][4]}`,1400);updateHud(true);
  if(coop.mode==='host')coop.net.broadcast({type:'lobby',hostChar:G.char,taken:coop.taken,started:coop.started});
}
function updateHud(force){
  if(!G)return;
  $('hearts').textContent='❤️'.repeat(Math.max(0,G.hearts))+'🖤'.repeat(Math.max(0,5-G.hearts));
  const stageNotes=G.level.notes.filter(n=>n.got).length;
  $('acornCount').textContent=`🌰 ${G.acorns}　📝 ${stageNotes}/${G.level.notes.length}`;
  iconsEl.querySelectorAll('.char-icon').forEach((el,i)=>{
    el.classList.toggle('active',i===G.char);
    const seat=seatOfChar(i);
    const isHostChar=coop.mode==='guest'&&i===coop.hostChar;
    el.classList.toggle('taken',!!seat||isHostChar);
    const badge=el.querySelector('.badge');
    if(badge)badge.textContent=seat?`${seat+1}P`:isHostChar?'1P':(G.buddy&&G.buddy.char===i)||coop.buddyChar===i?'AI':'';
  });
  $('skillBtn').textContent='わざ！';
  const cf=$('comboFill');if(cf){cf.style.width=G.combo+'%';
    $('comboWrap').classList.toggle('full',G.combo>=100)}
  $('comboBtn').hidden=G.combo<100;
  $('bossHud').hidden=!G.bossActive;
  if(G.bossActive){
    $('calmFill').style.width=G.boss.calm+'%';
    $('bossMood').textContent=G.bossCalm?'😊 なかよし':G.boss.calm>66?'🥺 だいぶ おちついた':G.boss.calm>33?'😟 すこし おちついた':'😡 おびえてる';
  }
  const coopHud=$('coopHud');
  if(coopHud){
    if(coop.mode==='solo'){coopHud.hidden=true}
    else{
      coopHud.hidden=false;
      const n=1+Object.keys(coop.taken).length;
      const mine=coop.mode==='host'?'1P':`${coop.mySeat+1}P`;
      coopHud.textContent=`👥 ${n}人 · あなたは${mine}${coop.mode==='host'?'（ホスト）':''}`;
    }
  }
}

/* ---------- 入力 ---------- */
const input={axis:0,left:false,right:false,jumpHeld:false,dragAxis:0};
let pointer=null;const activePointers=new Set();
canvas.addEventListener('pointerdown',e=>{
  audio();
  if(screen!=='play')return;
  activePointers.add(e.pointerId);
  if(activePointers.size===2){switchNext(1);pointer=null;input.dragAxis=0;return}
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false,jumped:false,down:false};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!pointer||e.pointerId!==pointer.id)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(Math.abs(dx)>14||Math.abs(dy)>14)pointer.moved=true;
  input.dragAxis=Math.max(-1,Math.min(1,dx/55));
  if(dy<-42&&!pointer.jumped){pointer.jumped=true;pressJump()}
  if(dy>52&&!pointer.down){pointer.down=true;pressDown()}
});
function pointerEnd(e){
  activePointers.delete(e.pointerId);
  if(!pointer||e.pointerId!==pointer.id)return;
  const dt=performance.now()-pointer.t;
  if(screen==='play'&&!pointer.moved&&dt<280&&!pointer.jumped)pressJump();
  pointer=null;input.dragAxis=0;
}
canvas.addEventListener('pointerup',pointerEnd);
canvas.addEventListener('pointercancel',pointerEnd);
function bindHold(el,on,off){
  el.addEventListener('pointerdown',e=>{e.preventDefault();audio();on()});
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>el.addEventListener(ev,()=>off&&off()));
}
bindHold($('leftBtn'),()=>input.left=true,()=>input.left=false);
bindHold($('rightBtn'),()=>input.right=true,()=>input.right=false);
bindHold($('jumpBtn'),()=>pressJump(),()=>{input.jumpHeld=false});
$('downBtn').addEventListener('pointerdown',e=>{e.preventDefault();audio();pressDown()});
$('switchBtn').addEventListener('pointerdown',e=>{e.preventDefault();audio();switchNext(1)});
$('skillBtn').addEventListener('pointerdown',e=>{e.preventDefault();audio();useSkill()});
$('comboBtn').addEventListener('pointerdown',e=>{e.preventDefault();audio();useCombo()});
const keys={};
addEventListener('keydown',e=>{
  if(e.repeat)return;keys[e.code]=true;audio();
  if(screen!=='play')return;
  if(e.code==='Space'||e.code==='ArrowUp')pressJump();
  if(e.code==='ArrowDown'||e.code==='KeyS')pressDown();
  if(e.code==='Tab'){e.preventDefault();switchNext(e.shiftKey?-1:1)}
  if(e.code==='KeyX')useSkill();
  if(e.code==='KeyC')switchChar(G.order[1]);
  if(e.code==='KeyV')useCombo();
});
addEventListener('keyup',e=>{keys[e.code]=false;
  if(e.code==='Space'||e.code==='ArrowUp')input.jumpHeld=false});
function pressJump(){input.jumpHeld=true;
  if(coop.mode==='guest'){coop.jumpQueued=true;return}
  if(G)G.jumpBuf=.14}

/* ---------- エフェクト ---------- */
function burst(x,y,color,n=12,spd=200,life=.6,size=5){
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=spd*(.3+Math.random()*.7);
    G.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,life:life*(0.6+Math.random()*.7),max:life,color,size:size*(0.6+Math.random())});}
}
function dust(x,y,n=6){for(let i=0;i<n;i++)
  G.particles.push({x:x+(Math.random()-.5)*30,y:y-2,vx:(Math.random()-.5)*90,vy:-20-Math.random()*50,
    life:.5,max:.5,color:'rgba(220,200,160,.8)',size:5+Math.random()*6});}
function floater(x,y,text,color='#fff'){G.floaters.push({x,y,text,color,life:1.3})}
function heartsFx(x,y,n=6){for(let i=0;i<n;i++)
  G.floaters.push({x:x+(Math.random()-.5)*60,y:y-Math.random()*30,text:'💗',color:'#fff',life:1.2,small:true});}

/* ---------- わざ ---------- */
function useSkill(A=G,quiet=false){
  if(!G||screen!=='play'||!$('dialog').hidden||A.skillCd>0||G.cleared)return;
  if(coop.mode==='guest'){coop.pendingSkill=true;return}
  const lv=save.levels[A.char];
  A.skillT=.55;A.skillCd=.55;
  const bx=A.x+A.dir*34,by=A.y-34;
  if(A.char===0){ // くさくさスモーク：お尻（尻尾の付け根）から後方へ噴射
    SE.smoke();if(!quiet)toast('くさくさスモーク！',1100);
    const rx=A.x-A.dir*30,ry=A.y-26;
    G.projectiles.push({kind:'smoke',x:rx,y:ry,vx:-A.dir*340,vy:-24,life:1.1,r:26+lv*6});
    for(let i=0;i<18;i++)G.particles.push({x:rx,y:ry,
      vx:-A.dir*(150+Math.random()*260),vy:-30+(Math.random()-.5)*110,
      life:.85,max:.85,color:i%2?'rgba(150,220,120,.85)':'rgba(90,160,80,.85)',size:12+Math.random()*14});
    // 「くさ〜い！」は煙幕が当たった時だけ（敵・ボス側で表示）
  }else if(A.char===1){ // まんまるシールド
    SE.shield();A.shieldT=1.6+lv*.4;A.invuln=Math.max(A.invuln,A.shieldT);
    if(!quiet)toast('トゲトゲまんまるシールド！',1100);burst(A.x,A.y-30,'#e8dcc8',12,160);
  }else if(A.char===2){ // ダムビルド / 水しぶき
    const r=G.level.river;
    if(!G.bridge&&A.x>r.x-260&&A.x<r.x+r.w+160){
      G.bridge=true;SE.bridge();toast('じゃぶじゃぶダムビルド！ 橋ができた！',2000);
      G.level.solids.push({x:r.x-10,y:552,w:r.w+20,h:26,kind:'bridge'});
      for(let i=0;i<8;i++)setTimeout(()=>{if(G)dust(r.x+40+i*48,556,4)},i*110);
      G.combo=Math.min(100,G.combo+15);
    }else{
      SE.splash();if(!quiet)toast('じゃぶじゃぶダムビルド！',1100);
      G.projectiles.push({kind:'splash',x:bx,y:by,vx:A.dir*400,vy:-260,life:1,r:18+lv*4,grav:900});
      burst(bx,by,'#7fd4ff',14,220);
    }
  }else if(A.char===3){ // 甲羅アタック
    SE.spin();A.dashT=.62;A.vx=A.dir*(520+lv*60);A.invuln=Math.max(A.invuln,.7);
    if(!quiet)toast('ぐるぐる甲羅アタック！',1100);dust(A.x,A.y,10);
  }else{ // エコーソナー：音の波で攻撃＋かくれメモ発見
    SE.sonar();if(!quiet)toast('ピピッとエコーソナー！<ruby>音<rt>おと</rt></ruby>で<ruby>攻撃<rt>こうげき</rt></ruby>！',1300);
    G.projectiles.push({kind:'sonar',x:A.x+A.dir*16,y:A.y-40,vx:A.dir*(230+lv*40),vy:0,life:.95,r:18,maxR:170+lv*45,dir:A.dir});
    for(let i=0;i<10;i++)G.particles.push({x:A.x+A.dir*24,y:A.y-40+(Math.random()-.5)*36,
      vx:A.dir*(220+Math.random()*220),vy:(Math.random()-.5)*90,
      life:.5,max:.5,color:'rgba(140,230,255,.9)',size:4+Math.random()*4});
    for(const note of G.level.notes){
      if(note.hidden&&!note.got&&Math.abs(note.x-A.x)<560&&!note.shown){
        note.shown=true;G.hiddenShown=true;SE.note();toast('✨ かくれた<ruby>生態<rt>せいたい</rt></ruby>メモを<ruby>発見<rt>はっけん</rt></ruby>！',2200);
        burst(note.x,note.y,'#ffe45e',20,200);
      }
    }
  }
  coopEvent({kind:'se',name:['smoke','shield','splash','spin','sonar'][A.char]});
  updateHud();
}
function useCombo(A=G){
  if(!G||G.combo<100||screen!=='play')return;
  if(coop.mode==='guest'){coop.pendingCombo=true;return}
  G.combo=0;SE.combo();G.shake=.5;G.hitStop=.12;
  toast('みんなでドッカン！なかよしスペシャル！',2000);
  for(const P of actors())
    ['#ffe45e','#ff9ecb','#7fd4ff','#a8e063'].forEach(col=>burst(P.x,P.y-60,col,12,380,1,7));
  G.level.enemies.forEach(e=>{if(e.alive&&actors().some(P=>Math.abs(e.x-P.x)<520)){e.alive=false;burst(e.x,e.y,'#fff',16,260)}});
  if(G.bossActive&&!G.bossCalm)addCalm(25,'combo');
  G.hearts=Math.min(5,G.hearts+1);heartsFx(A.x,A.y-70,8);updateHud();
  coopEvent({kind:'se',name:'combo'});
}
function addCalm(amount,method){
  const b=G.boss;if(G.bossCalm)return;
  const now=G.t;
  if(method!=='combo'&&G.calmCd[method]&&now-G.calmCd[method]<2.2)return;
  G.calmCd[method]=now;
  b.calm=Math.min(100,b.calm+amount);b.happyT=.8;b.state='stunned';b.timer=Math.max(b.timer,.9);
  SE.calm();heartsFx(b.x,b.y-110,7);
  floater(b.x,b.y-150,`おちつき +${amount}`,'#ffe45e');
  G.combo=Math.min(100,G.combo+15);
  if(b.calm>=100){
    G.bossCalm=true;b.state='friend';setBgm('forest');SE.note();
    setTimeout(()=>{if(G&&screen==='play')dialog(STORY_CLEAR,()=>toast('→ ゴールの旗へ！',2600))},700);
  }
  updateHud();
}
function hurt(A,fromX){
  if(A.invuln>0||A.shieldT>0||G.cleared)return;
  if(A.isBuddy){A.invuln=1.3;A.hurtT=.6;A.vx=(A.x<fromX?-1:1)*300;A.vy=-420;
    burst(A.x,A.y-34,'#ffd28a',10,200);return}
  G.hearts--;A.invuln=1.3;A.hurtT=.6;A.vx=(A.x<fromX?-1:1)*300;A.vy=-380;G.shake=.35;
  SE.hurt();coopEvent({kind:'se',name:'hurt'});
  burst(A.x,A.y-34,'#ff8a8a',12,220);updateHud();
  if(G.hearts<=0){
    toast('つかれちゃった… チェックポイントから<ruby>再開<rt>さいかい</rt></ruby>！',2400);
    G.hearts=5;actors().forEach(P=>respawn(P));
  }
}
function respawn(A){
  A.x=G.checkpoint.x+(A===G?0:(A.char-2)*36);A.y=G.checkpoint.y;A.vx=0;A.vy=0;
  if(A===G)G.trail=[];
  burst(A.x,A.y-30,'#fff',16,200);
}

/* ---------- 更新 ---------- */
function solids(){return G.level.solids}
function stepActor(A,inp,dt){
  const ax=Math.max(-1,Math.min(1,inp.axis));
  const maxSp=SPEED[A.char]*(A.dashT>0?1.9:1);
  if(A.dashT<=0){
    if(ax!==0){A.vx+=ax*2600*dt;A.dir=ax>0?1:-1}
    else A.vx*=Math.pow(A.onGround?0.0001:0.12,dt);
    A.vx=Math.max(-maxSp,Math.min(maxSp,A.vx));
  }
  A.coyote=A.onGround?.12:Math.max(0,A.coyote-dt);
  A.jumpBuf=Math.max(0,A.jumpBuf-dt);
  const bat=A.char===4;
  if(A.jumpBuf>0&&(A.coyote>0||bat)){
    if(bat&&!A.onGround){A.vy=-430;SE.jump();dust(A.x,A.y,3)}
    else{A.vy=-(960+save.levels[A.char]*25);SE.jump();dust(A.x,A.y,7);A.vx+=ax*60}
    A.jumpBuf=0;A.coyote=0;A.onGround=false;
  }
  const grav=bat&&inp.jumpHeld&&A.vy>0?900:2250;
  A.vy+=grav*dt;
  if(!inp.jumpHeld&&A.vy<-420&&!bat)A.vy+=2600*dt;
  A.vy=Math.min(A.vy,bat?420:1150);
  // 風の通り道
  const wind=G.level.wind;
  if(wind&&A.x>wind.x&&A.x<wind.x+wind.w&&A.y>WORLD.groundY-360){
    A.vx+=520*dt;
    if(A.char===4&&!A.onGround)A.vy-=1500*dt;
    A.windT-=dt;
    if(A.windT<=0){A.windT=.5;
      G.particles.push({x:A.x-90,y:A.y-30-Math.random()*70,vx:420,vy:-14,
        life:.55,max:.55,color:'rgba(255,255,255,.85)',size:4});}
  }
  A.dropT=Math.max(0,(A.dropT||0)-dt);
  const prevY=A.y,prevX=A.x;
  A.x+=A.vx*dt;A.y+=A.vy*dt;
  A.x=Math.max(40,Math.min(WORLD.w-40,A.x));
  if(G.bossActive&&!G.bossCalm)A.x=Math.max(G.level.arenaX+30,Math.min(G.level.goalX-80,A.x));
  const wasGround=A.onGround;A.onGround=false;A.stand=null;
  for(const sd of solids()){
    if(sd.kind==='rock'&&sd.broken)continue;
    if(A.dropT>0&&sd.y===A.dropY&&(sd.kind==='log'||sd.kind==='moving'||sd.kind==='bridge'))continue;
    if(!(A.x+17>sd.x&&A.x-17<sd.x+sd.w))continue;
    if(A.vy>=0&&prevY<=sd.y+14&&A.y>=sd.y){
      if(!wasGround&&A.vy>520){dust(A.x,sd.y,9);G.shake=Math.max(G.shake,.12);A.landT=.22}
      A.y=sd.y;A.vy=0;A.onGround=true;A.stand=sd;
    }else if(sd.kind==='rock'||sd.kind==='ground'){
      if(A.y>sd.y+16&&A.y-46<sd.y+sd.h){
        if(sd.kind==='rock'&&A.char===3&&A.dashT>0){breakRock(sd)}
        else if(prevX+17<=sd.x+4){A.x=sd.x-17;if(A.dashT>0)A.vx=0}
        else if(prevX-17>=sd.x+sd.w-4){A.x=sd.x+sd.w+17;if(A.dashT>0)A.vx=0}
      }
    }
  }
  const river=G.level.river;
  const inRiver=A.x>river.x&&A.x<river.x+river.w&&!G.bridge;
  if(A.y>(inRiver?river.y+26:WORLD.h+40)){
    if(A.isBuddy){warpBuddy();return}
    SE.splash();G.hearts--;updateHud();
    toast(inRiver?'<ruby>川<rt>かわ</rt></ruby>に<ruby>落<rt>お</rt></ruby>ちちゃった！ビーバーで<ruby>橋<rt>はし</rt></ruby>をかけよう':'<ruby>落<rt>お</rt></ruby>ちちゃった！',2000);
    if(G.hearts<=0)G.hearts=5;
    respawn(A);return;
  }
  const thornImmune=A.isBuddy||[1,3,4].includes(A.char)||A.dashT>0||A.shieldT>0;
  // トゲは地面の高さで踏んだ時だけ。丸太・動く足場・橋の上（地面より上）では当たらない。
  const onThornGround=A.onGround&&A.y>WORLD.groundY-24&&(!A.stand||A.stand.kind==='ground');
  if(onThornGround&&!thornImmune&&G.level.thorns.some(t=>A.x>t.x+6&&A.x<t.x+t.w-6))hurt(A,A.x+A.dir*40);
  if(A.onGround&&Math.abs(A.vx)>150){
    A.stepT-=dt;
    if(A.stepT<=0){A.stepT=.24;if(A===G)SE.step();dust(A.x-A.dir*14,A.y,2)}
  }
  // バネきのこ
  for(const sp of G.level.springs||[]){
    sp.squash=Math.max(0,(sp.squash||0)-dt*3);
    if(Math.abs(A.x-sp.x)<34&&A.vy>=-60&&A.y>sp.y-46&&A.y<sp.y+8){
      A.y=sp.y-40;A.vy=-1380;A.onGround=false;A.coyote=0;sp.squash=1;
      SE.spring();coopEvent({kind:'se',name:'spring'});
      burst(sp.x,sp.y-30,'#ff9ecb',12,220);floater(sp.x,sp.y-96,'ぽよ〜ん！','#e84a8a');
    }
  }
  A.landT=Math.max(0,(A.landT||0)-dt);
  A.invuln=Math.max(0,A.invuln-dt);A.hurtT=Math.max(0,A.hurtT-dt);
  A.happyT=Math.max(0,A.happyT-dt);A.skillT=Math.max(0,A.skillT-dt);
  A.skillCd=Math.max(0,A.skillCd-dt);A.dashT=Math.max(0,A.dashT-dt);
  A.shieldT=Math.max(0,A.shieldT-dt);
}
function update(dt){
  if(screen!=='play'||!G||!$('dialog').hidden)return;
  if(coop.mode==='guest')return; // ゲストはスナップショットで動く
  if(G.hitStop>0){G.hitStop-=dt;return}
  G.t+=dt;
  updateMovers(dt,true);
  const axis=(input.right||keys.ArrowRight?1:0)-(input.left||keys.ArrowLeft?1:0)+input.dragAxis;
  stepActor(G,{axis,jumpHeld:input.jumpHeld},dt);
  if(G.buddy)stepActor(G.buddy,buddyInput(dt),dt);
  for(const A of Object.values(G.guests))stepActor(A,A.remote,dt);
  G.shake=Math.max(0,G.shake-dt);
  if(G.bridge)G.bridgeAnim=Math.min(1,G.bridgeAnim+dt*1.4);
  G.trail.unshift({x:G.x,y:G.y,dir:G.dir,air:!G.onGround});
  if(G.trail.length>90)G.trail.pop();
  for(const s of G.level.signs){
    if(Math.abs(G.x-s.x)<60&&!G.signShown.has(s.x)){G.signShown.add(s.x);toast(s.text,2800)}
  }
  for(const cp of G.level.checkpoints){
    if(!cp.hit&&actors().some(A=>A.x>cp.x)){cp.hit=true;G.checkpoint={x:cp.x,y:WORLD.groundY};
      SE.checkpoint();coopEvent({kind:'se',name:'checkpoint'});
      toast('🚩 チェックポイント！',1500);burst(cp.x,WORLD.groundY-70,'#ffe45e',14,220)}
  }
  for(const a of G.level.acorns){
    if(!a.got){const near=actors().find(A=>Math.hypot(a.x-A.x,a.y-(A.y-32))<104);
      if(near){a.x+=(near.x-a.x)*dt*7;a.y+=((near.y-32)-a.y)*dt*7}}
    if(!a.got&&actors().some(A=>Math.abs(a.x-A.x)<34&&Math.abs(a.y-(A.y-30))<52)){
      a.got=true;G.acorns++;G.combo=Math.min(100,G.combo+8);SE.acorn();
      burst(a.x,a.y,'#ffcf6e',8,150);updateHud();
    }
  }
  for(const it of G.level.items||[]){
    if(it.got)continue;
    const finder=actors().find(A=>Math.abs(it.x-A.x)<38&&Math.abs(it.y-(A.y-32))<58);
    if(!finder)continue;
    it.got=true;
    if(it.kind==='berry'){G.hearts=Math.min(5,G.hearts+1);SE.heal();
      coopEvent({kind:'se',name:'heal'});heartsFx(finder.x,finder.y-70,8);
      toast('🍓 あまい木の実！ハートが1つ かいふく！',1800)}
    else if(it.kind==='gold'){G.acorns+=5;G.combo=Math.min(100,G.combo+15);SE.item();
      coopEvent({kind:'se',name:'item'});burst(it.x,it.y,'#ffe45e',24,300);
      toast('⭐ 金どんぐり！どんぐり+5',1800)}
    else{G.combo=Math.min(100,G.combo+30);SE.item();
      coopEvent({kind:'se',name:'item'});burst(it.x,it.y,'#ff9ecb',22,300);
      toast('🔔 なかよしのベル！ゲージ+30',1800)}
    updateHud();
  }
  for(const n of G.level.notes){
    if(n.got||(n.hidden&&!n.shown))continue;
    const finder=actors().find(A=>!A.isBuddy&&Math.abs(n.x-A.x)<40&&Math.abs(n.y-(A.y-34))<64);
    if(finder){
      n.got=true;SE.note();burst(n.x,n.y,'#ffe45e',22,260);
      if(!save.notes.includes(n.id)){save.notes.push(n.id);save.points+=1;persist(save)}
      dialog([{face:finder.char,name:`📝 <ruby>生態<rt>せいたい</rt></ruby>メモ「${n.title}」`,text:n.body}],()=>updateHud());
      updateHud();
    }
  }
  updateEnemies(dt);updateProjectiles(dt);updateBoss(dt);
  for(const p of G.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=380*dt}
  G.particles=G.particles.filter(p=>p.life>0);
  for(const f of G.floaters){f.life-=dt;f.y-=42*dt}
  G.floaters=G.floaters.filter(f=>f.life>0);
  if(!G.bossActive&&actors().some(A=>A.x>G.level.arenaX)){
    G.bossActive=true;setBgm('boss');G.shake=.5;SE.bossHit();
    dialog(STORY_BOSS,()=>toast('わざで「おちつき」を100%に！',2600));
    updateHud();
  }
  if(G.bossCalm&&!G.cleared&&actors().some(A=>A.x>G.level.goalX))clearStage();
  const targetX=Math.max(0,Math.min(WORLD.w-viewW,G.x-viewW*.38));
  G.camX+=(targetX-G.camX)*Math.min(1,dt*7);
}
function breakRock(sd){
  sd.broken=true;if(sd.id==='rock1')G.rockBroken=true;
  G.shake=.6;G.hitStop=.1;SE.rock();coopEvent({kind:'se',name:'rock'});
  burst(sd.x+32,sd.y+80,'#b8a888',30,360,1,9);
  toast('<ruby>岩<rt>いわ</rt></ruby>がくずれた！<ruby>道<rt>みち</rt></ruby>が<ruby>開<rt>ひら</rt></ruby>いた！',2000);G.combo=Math.min(100,G.combo+15);updateHud();
}
function updateMovers(dt,carry){
  for(const sd of G.level.solids){
    if(sd.kind!=='moving')continue;
    const off=Math.sin(G.t*sd.speed*Math.PI*2*.28+sd.phase)*sd.range;
    const nx=sd.axis==='x'?sd.baseX+off:sd.baseX;
    const ny=sd.axis==='y'?sd.baseY+off:sd.baseY;
    const dx=nx-sd.x,dy=ny-sd.y;
    if(carry&&(dx||dy))for(const A of actors()){
      if(Math.abs(A.y-sd.y)<6&&A.x>sd.x-16&&A.x<sd.x+sd.w+16){A.x+=dx;A.y+=dy}
    }
    sd.x=nx;sd.y=ny;
  }
}
function updateEnemies(dt){
  for(const e of G.level.enemies){
    if(!e.alive)continue;
    e.t+=dt;
    const nearA=actors().reduce((m,A)=>Math.abs(A.x-e.x)<Math.abs(m.x-e.x)?A:m,G);
    if(e.kind==='mole'){
      // 土からぴょこっと出て、引っ込む
      const cyc=(e.t%3.4)/3.4;
      e.up=cyc<.18?cyc/.18:cyc<.62?1:cyc<.8?1-(cyc-.62)/.18:0;
      e.x=e.baseX;e.y=WORLD.groundY-e.up*8;
      if(e.up<.55)continue; // 引っ込んでいる間は当たらない
    }else if(e.kind==='frog'){
      e.hopT-=dt;
      if(e.y>=WORLD.groundY-1&&e.hopT<=0&&Math.abs(nearA.x-e.x)<430){
        e.vy=-620;e.vx=Math.sign(nearA.x-e.x||1)*190;e.hopT=1.15+Math.random()*.5;
        dust(e.x,WORLD.groundY,4);
      }
      e.vy=(e.vy||0)+1900*dt;e.x+=(e.vx||0)*dt;e.y+=(e.vy||0)*dt;
      if(e.y>=WORLD.groundY){e.y=WORLD.groundY;e.vy=0;e.vx*=.4}
      e.x=Math.max(e.baseX-260,Math.min(e.baseX+260,e.x));
    }else if(e.kind==='owl'){
      // 大きく回って、時々急降下
      const cyc=e.t%4.6;
      e.x=e.baseX+Math.sin(e.t*.75)*e.range;
      e.y=e.homeY+Math.sin(e.t*2.2)*20+(cyc>3.4&&cyc<4.1?Math.sin((cyc-3.4)/.7*Math.PI)*118:0);
      e.diving=cyc>3.4&&cyc<4.1;
    }else if(e.kind==='bee'){
      // 近づくと少し追いかける
      const chase=Math.abs(nearA.x-e.x)<300?Math.sign(nearA.x-e.x)*46:0;
      e.baseX+=chase*dt;
      e.x=e.baseX+Math.sin(e.t*1.7)*e.range*.7;
      e.y=e.homeY+Math.sin(e.t*4.4)*30;
    }else{ // crow: 時々低く滑空
      e.x=e.baseX+Math.sin(e.t*.9)*e.range;
      e.y=e.homeY+Math.sin(e.t*3.2)*26+Math.max(0,Math.sin(e.t*.45))*54;
    }
    for(const A of actors()){
      if(!e.alive)break;
      const ecy=(e.kind==='mole'||e.kind==='frog')?e.y-26:e.y;
      const dx=A.x-e.x,dy=(A.y-30)-ecy;
      if(Math.abs(dx)<40&&Math.abs(dy)<44){
        const held=A===G?input.jumpHeld:A.remote.jumpHeld;
        if(A.vy>140&&A.y-46<ecy+10){
          e.alive=false;A.vy=held?-980:-640;SE.stomp();G.hitStop=.05;
          burst(e.x,e.y,'#fff',16,260);floater(e.x,e.y-30,'ぽよん！','#ffe45e');
          G.combo=Math.min(100,G.combo+10);updateHud();
        }else if(A.dashT>0||A.shieldT>0){
          e.alive=false;SE.stomp();burst(e.x,e.y,'#fff',16,260);
        }else hurt(A,e.x);
      }
    }
  }
}
function updateProjectiles(dt){
  for(const p of G.projectiles){
    p.life-=dt;
    if(p.kind==='sonar'){p.r+=(p.maxR-p.r)*dt*6;p.x+=p.vx*dt;p.y+=p.vy*dt}
    else{p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.grav)p.vy+=p.grav*dt}
    for(const e of G.level.enemies){
      if(!e.alive||p.kind==='bossAcorn')continue;
      const hitR=p.kind==='sonar'?p.r:p.r+22;
      if(Math.hypot(e.x-p.x,e.y-p.y)<hitR){
        e.alive=false;SE.stomp();G.combo=Math.min(100,G.combo+10);updateHud();
        if(p.kind==='smoke'){burst(e.x,e.y,'#c8f0b0',16,260);
          floater(e.x,e.y-30,'くさ〜い！','#a8e063');p.life=0}
        else if(p.kind==='splash'){burst(e.x,e.y,'#7fd4ff',16,260);
          floater(e.x,e.y-30,'びしょびしょ！','#4db6d9');p.life=0}
        else if(p.kind==='sonar'){SE.sonarHit();burst(e.x,e.y,'#aee9ff',18,280);
          floater(e.x,e.y-30,'ピピッ！きいた！','#35b6d9')}
      }
    }
    const b=G.boss;
    if(G.bossActive&&!G.bossCalm&&p.kind!=='bossAcorn'){
      const d=Math.hypot(b.x-p.x,(b.y-55)-p.y);
      if(p.kind==='sonar'&&d<p.r&&p.r>60){addCalm(12,'sonar');p.life=Math.min(p.life,.15)}
      else if(p.kind==='smoke'&&d<p.r+44){addCalm(18,'smoke');floater(b.x,b.y-150,'くさ〜い！','#a8e063');p.life=0}
      else if(p.kind==='splash'&&d<p.r+44){addCalm(12,'splash');p.life=0;burst(p.x,p.y,'#7fd4ff',16,260)}
    }
    if(p.kind==='bossAcorn'){
      p.vy+=1500*dt;
      for(const A of actors()){
        if(Math.abs(p.x-A.x)<30&&Math.abs(p.y-(A.y-30))<46){p.life=0;hurt(A,p.x);break}
      }
      if(p.y>WORLD.groundY){p.life=0;dust(p.x,WORLD.groundY,4)}
    }
  }
  G.projectiles=G.projectiles.filter(p=>p.life>0);
}
function updateBoss(dt){
  const b=G.boss;
  if(!G.bossActive)return;
  b.hurtT=Math.max(0,b.hurtT-dt);b.happyT=Math.max(0,b.happyT-dt);
  const near=actors().reduce((m,A)=>Math.abs(A.x-b.x)<Math.abs(m.x-b.x)?A:m,G);
  b.dir=near.x<b.x?-1:1;
  if(G.bossCalm){b.x+=(G.level.goalX-120-b.x)*dt*.8;return}
  b.timer-=dt;
  if(b.state==='idle'){
    b.x+=Math.sin(G.t*1.4)*22*dt;
    if(b.timer<=0){
      const dist=Math.abs(near.x-b.x);
      if(dist<330&&Math.random()<.55){b.state='telegraph';b.timer=.65;SE.throw()}
      else{b.state='throw';b.timer=.5}
    }
  }else if(b.state==='throw'){
    if(b.timer<=0){
      const dx=near.x-b.x;
      G.projectiles.push({kind:'bossAcorn',x:b.x+b.dir*40,y:b.y-96,vx:dx*.85,vy:-560,life:2.4,r:13});
      SE.throw();b.state='idle';b.timer=1.5-Math.min(.6,b.calm/160);
    }
  }else if(b.state==='telegraph'){
    if(b.timer<=0){b.state='charge';b.timer=.85;b.vx=b.dir*560;SE.bossHit()}
  }else if(b.state==='charge'){
    b.x+=b.vx*dt;dust(b.x,b.y,2);
    for(const A of actors()){
      if(Math.abs(b.x-A.x)<58&&Math.abs(A.y-b.y)<70){
        if(A.shieldT>0){addCalm(20,'shield');b.vx*=-.4;b.state='stunned';b.timer=1.1;G.shake=.4}
        else if(A.dashT>0){addCalm(15,'spin');b.state='stunned';b.timer=1.1}
        else{hurt(A,b.x);b.state='idle';b.timer=1.2}
        break;
      }
    }
    if(b.state==='charge'&&b.timer<=0){b.state='idle';b.timer=1.3}
  }else if(b.state==='stunned'){
    if(b.timer<=0){b.state='idle';b.timer=1.1}
  }
  b.x=Math.max(G.level.arenaX+90,Math.min(G.level.goalX-110,b.x));
  for(const A of actors()){
    const held=A===G?input.jumpHeld:A.remote.jumpHeld;
    if(Math.abs(b.x-A.x)<62&&A.vy>160&&A.y-50<b.y-70){
      A.vy=held?-980:-660;SE.stomp();addCalm(10,'stomp');
    }else if(A.dashT>0&&Math.abs(b.x-A.x)<66&&Math.abs(A.y-b.y)<76){
      addCalm(15,'spin');
    }
  }
}
function clearStage(){
  G.cleared=true;SE.clear();setBgm('forest');
  coopEvent({kind:'clear',acorns:G.acorns});
  const first=!save.cleared.includes('1');
  if(first){save.cleared.push('1');save.points+=3}
  const bonus=Math.floor(G.acorns/10);
  if(bonus)save.points+=bonus;
  persist(save);
  for(let i=0;i<5;i++)setTimeout(()=>G&&burst(G.x+(Math.random()-.5)*260,G.y-160-Math.random()*120,
    ['#ffe45e','#ff9ecb','#7fd4ff','#a8e063'][i%4],26,340,1.2,7),i*220);
  $('clearText').innerHTML='アライグマと<ruby>友達<rt>ともだち</rt></ruby>になって、<ruby>森<rt>もり</rt></ruby>を<ruby>抜<rt>ぬ</rt></ruby>けた！<ruby>大<rt>おお</rt></ruby>きな<ruby>木<rt>き</rt></ruby>への<ruby>旅<rt>たび</rt></ruby>は、まだまだ<ruby>続<rt>つづ</rt></ruby>くよ。';
  $('clearStats').innerHTML=`<span>🌰 ${G.acorns}</span><span>📝 ${save.notes.length}/32（${Math.round(save.notes.length/32*100)}%）</span><span>⭐ +${(first?3:0)+bonus}pt</span>`;
  setTimeout(()=>{if(G)show('clear')},1100);
}

/* ---------- 描画 ---------- */
function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawScene(camX,t,inGame){
  const camY=WORLD.groundY-viewH*.63;
  const sx=wx=>wx-camX, sy=wy=>wy-camY;
  // 空
  const sky=ctx.createLinearGradient(0,0,0,H/scale);
  sky.addColorStop(0,'#6ec3ee');sky.addColorStop(.55,'#b5e3f7');sky.addColorStop(1,'#fdf3cf');
  ctx.fillStyle=sky;ctx.fillRect(0,0,viewW,viewH);
  // 太陽
  const sunX=viewW-78,sunY=86;
  const sg=ctx.createRadialGradient(sunX,sunY,8,sunX,sunY,74);
  sg.addColorStop(0,'rgba(255,244,180,.95)');sg.addColorStop(.35,'rgba(255,224,120,.75)');sg.addColorStop(1,'rgba(255,224,120,0)');
  ctx.fillStyle=sg;ctx.beginPath();ctx.arc(sunX,sunY,74,0,7);ctx.fill();
  ctx.fillStyle='#ffdf6b';ctx.beginPath();ctx.arc(sunX,sunY,30,0,7);ctx.fill();
  // 雲（遠景パララックス）
  ctx.fillStyle='rgba(255,255,255,.92)';
  for(let i=0;i<9;i++){
    const cx=((i*340-camX*.18)%(viewW+320)+(viewW+320))%(viewW+320)-160;
    const cy=52+(i%4)*54+Math.sin(t*.4+i)*4,s=.8+(i%3)*.35;
    ctx.beginPath();
    ctx.ellipse(cx,cy,44*s,17*s,0,0,7);ctx.ellipse(cx-30*s,cy+5*s,30*s,13*s,0,0,7);
    ctx.ellipse(cx+32*s,cy+5*s,32*s,14*s,0,0,7);ctx.fill();
  }
  // 遠くの山・森（中景）
  for(let layer=0;layer<2;layer++){
    const par=layer?.42:.24,base=sy(WORLD.groundY)+(layer?6:-26);
    ctx.fillStyle=layer?'#7fb069':'#a8cfa0';
    ctx.beginPath();ctx.moveTo(0,base);
    for(let x=0;x<=viewW;x+=18){
      const wx=x+camX*par;
      const hgt=(layer?86:150)+Math.sin(wx*.006+layer*2)*36+Math.sin(wx*.017)*16;
      ctx.lineTo(x,base-hgt);
    }
    ctx.lineTo(viewW,base);ctx.closePath();ctx.fill();
  }
  // 背景の木々
  for(let i=0;i<26;i++){
    const wx=i*240+((i*137)%90);
    const x=sx(wx)+ (camX*.0) - camX*.0; // ワールド固定
    const px=wx-camX*.72% (viewW+300);
    const bx=((wx-camX*.72)%(viewW+300)+(viewW+300))%(viewW+300)-150;
    const by=sy(WORLD.groundY)+4,s=.5+((i*29)%40)/90;ctx.globalAlpha=.82;
    ctx.fillStyle='#7a5236';ctx.fillRect(bx-5*s,by-74*s,10*s,74*s);
    const cols=['#e8913d','#d96f32','#e8b13d','#c9552e'];
    ctx.fillStyle=cols[i%4];
    ctx.beginPath();ctx.arc(bx,by-104*s,40*s,0,7);ctx.arc(bx-30*s,by-80*s,28*s,0,7);ctx.arc(bx+30*s,by-80*s,28*s,0,7);ctx.fill();
    ctx.fillStyle='rgba(255,220,150,.5)';
    ctx.beginPath();ctx.arc(bx-12*s,by-116*s,17*s,0,7);ctx.fill();
  }
  ctx.globalAlpha=1;
  if(!inGame)return{camY,sx,sy};
  const lv=G.level;
  // 川
  const r=lv.river;
  if(sx(r.x+r.w)>-40&&sx(r.x)<viewW+40){
    const wy=sy(r.y);
    const wg=ctx.createLinearGradient(0,wy,0,viewH);
    wg.addColorStop(0,'#4db6d9');wg.addColorStop(1,'#1e7fa8');
    ctx.fillStyle=wg;ctx.fillRect(sx(r.x),wy,r.w,viewH-wy);
    ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=3;ctx.lineCap='round';
    for(let i=0;i<12;i++){
      const fx=sx(r.x)+((i*67+t*70)%r.w),fy=wy+12+(i%4)*20;
      ctx.beginPath();ctx.moveTo(fx,fy);ctx.quadraticCurveTo(fx+14,fy-5,fx+30,fy);ctx.stroke();
    }
  }
  // 地面・足場
  for(const s of lv.solids){
    if(s.kind==='rock'&&s.broken)continue;
    const x=sx(s.x),y=sy(s.y);
    if(x+s.w<-30||x>viewW+30)continue;
    if(s.kind==='ground'){
      const gg=ctx.createLinearGradient(0,y,0,y+220);
      gg.addColorStop(0,'#8a5f3d');gg.addColorStop(.25,'#75502f');gg.addColorStop(1,'#5b3d22');
      ctx.fillStyle=gg;ctx.fillRect(x,y,s.w,viewH-y+40);
      ctx.fillStyle='#6db84f';rr(x-2,y-8,s.w+4,26,12);ctx.fill();
      ctx.fillStyle='#8fd45f';rr(x-2,y-8,s.w+4,13,7);ctx.fill();
      // 草・花・落ち葉
      for(let gx=Math.floor(s.x/46)*46;gx<s.x+s.w;gx+=46){
        const px=sx(gx+((gx*13)%23));
        if(px<-20||px>viewW+20)continue;
        ctx.strokeStyle='#4e9a3a';ctx.lineWidth=2.4;
        for(let b=-1;b<=1;b++){ctx.beginPath();ctx.moveTo(px+b*4,y-6);
          ctx.quadraticCurveTo(px+b*6,y-16,px+b*9,y-20-((gx+b*7)%8));ctx.stroke()}
        if((gx/46)%4===0){ctx.fillStyle=['#ff9ecb','#ffe45e','#fff'][Math.abs(gx/46)%3];
          for(let p=0;p<5;p++){const a=p/5*Math.PI*2;
            ctx.beginPath();ctx.arc(px+Math.cos(a)*4.6,y-15+Math.sin(a)*4.6,3.4,0,7);ctx.fill()}
          ctx.fillStyle='#ffb84d';ctx.beginPath();ctx.arc(px,y-15,3,0,7);ctx.fill();}
        if((gx/46)%3===1){ctx.fillStyle='rgba(217,111,50,.8)';
          ctx.beginPath();ctx.ellipse(px+14,y+8,7,3.6,.5,0,7);ctx.fill();}
      }
    }else if(s.kind==='log'||s.kind==='bridge'){
      const n=s.kind==='bridge'?Math.floor(s.w/42):1;
      if(s.kind==='bridge'){
        const shown=Math.floor(n*G.bridgeAnim);
        for(let i=0;i<shown;i++){
          const lx=x+i*42;
          ctx.fillStyle='#8a5f3d';rr(lx,y-4,40,20,8);ctx.fill();
          ctx.fillStyle='#a87c58';rr(lx,y-4,40,8,5);ctx.fill();
          ctx.strokeStyle='rgba(90,55,25,.6)';ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(lx+6,y+6);ctx.lineTo(lx+34,y+6);ctx.stroke();
        }
        ctx.fillStyle='#6d4a33';
        ctx.fillRect(x+8,y+14,12,viewH-y);ctx.fillRect(x+s.w-20,y+14,12,viewH-y);
      }else{
        ctx.fillStyle='#8a5f3d';rr(x,y,s.w,22,11);ctx.fill();
        ctx.fillStyle='#a87c58';rr(x,y,s.w,10,6);ctx.fill();
        ctx.fillStyle='#e5c49a';ctx.beginPath();ctx.ellipse(x+10,y+11,7,9,0,0,7);ctx.fill();
        ctx.beginPath();ctx.ellipse(x+s.w-10,y+11,7,9,0,0,7);ctx.fill();
        ctx.strokeStyle='rgba(90,55,25,.55)';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(x+22,y+15);ctx.lineTo(x+s.w-22,y+15);ctx.stroke();
        ctx.fillStyle='#6db84f';rr(x+8,y-6,s.w-16,10,5);ctx.fill();
      }
    }else if(s.kind==='moving'){
      // 丸太のいかだ＋ロープ＋歯車。動くことが一目で分かる
      ctx.strokeStyle='rgba(90,55,25,.75)';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(x+14,y);ctx.lineTo(x+14,y-64);ctx.moveTo(x+s.w-14,y);ctx.lineTo(x+s.w-14,y-64);ctx.stroke();
      ctx.fillStyle='#8a5f3d';rr(x,y,s.w,24,12);ctx.fill();
      ctx.fillStyle='#c99a63';rr(x,y,s.w,11,6);ctx.fill();
      ctx.strokeStyle='rgba(90,55,25,.55)';ctx.lineWidth=2;
      for(let lx=x+18;lx<x+s.w-8;lx+=24){ctx.beginPath();ctx.moveTo(lx,y+3);ctx.lineTo(lx,y+21);ctx.stroke()}
      ctx.fillStyle='#6db84f';rr(x+8,y-7,s.w-16,10,5);ctx.fill();
      ctx.save();ctx.translate(x+s.w/2,y+30);ctx.rotate(t*2.4);
      ctx.fillStyle='#a87c58';
      for(let i=0;i<6;i++){ctx.rotate(Math.PI/3);ctx.fillRect(-3,-13,6,9)}
      ctx.beginPath();ctx.arc(0,0,8,0,7);ctx.fill();
      ctx.fillStyle='#7a5236';ctx.beginPath();ctx.arc(0,0,3.4,0,7);ctx.fill();ctx.restore();
    }else if(s.kind==='rock'){
      ctx.fillStyle='#8d8578';
      ctx.beginPath();ctx.moveTo(x,y+s.h);ctx.lineTo(x+4,y+34);ctx.lineTo(x+22,y+6);
      ctx.lineTo(x+46,y+2);ctx.lineTo(x+s.w-4,y+30);ctx.lineTo(x+s.w,y+s.h);ctx.closePath();ctx.fill();
      ctx.fillStyle='#a39a89';
      ctx.beginPath();ctx.moveTo(x+8,y+s.h);ctx.lineTo(x+14,y+40);ctx.lineTo(x+30,y+14);
      ctx.lineTo(x+42,y+40);ctx.lineTo(x+40,y+s.h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#4a4438';ctx.lineWidth=3.4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(x+32,y+18);ctx.lineTo(x+24,y+52);ctx.lineTo(x+38,y+82);
      ctx.lineTo(x+28,y+122);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x+24,y+52);ctx.lineTo(x+10,y+70);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x+38,y+82);ctx.lineTo(x+52,y+98);ctx.stroke();
      ctx.fillStyle='#6db84f';rr(x+6,y-4,s.w-12,12,6);ctx.fill();
      sign(x+s.w/2,y-34,'🐢 こわせる！');
    }
  }
  // トゲ茂み（背景と重ならないよう、暗い紫のいばら＋白い大きなトゲ＋警告の赤い実）
  for(const th of lv.thorns){
    const x=sx(th.x),y=sy(WORLD.groundY);
    if(x+th.w<-40||x>viewW+40)continue;
    // 危険ゾーンの影と白い縁取り
    ctx.fillStyle='rgba(40,16,52,.4)';
    ctx.beginPath();ctx.ellipse(x+th.w/2,y+3,th.w/2+8,13,0,0,7);ctx.fill();
    for(let bx=0;bx<th.w;bx+=26){
      const cx=x+bx+13,sway=Math.sin(t*2.2+bx*.14)*2.4;
      // いばらの塊（濃い紫〜黒緑で背景の紅葉と分離）
      const grd=ctx.createRadialGradient(cx-6,y-30,4,cx,y-16,34);
      grd.addColorStop(0,'#4a2b5e');grd.addColorStop(.65,'#2e1a3e');grd.addColorStop(1,'#1d1029');
      ctx.fillStyle=grd;
      ctx.beginPath();ctx.arc(cx+sway,y-12,29,Math.PI,0);ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=2.4;
      ctx.beginPath();ctx.arc(cx+sway,y-12,29,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
      // つる
      ctx.strokeStyle='#5e3a75';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(cx-18,y-4);
      ctx.quadraticCurveTo(cx+sway,y-42,cx+18,y-6);ctx.stroke();
      // 大きな白いトゲ
      for(let sp=0;sp<5;sp++){
        const a=Math.PI*(.1+sp*.2)+Math.sin(bx*1.7+sp)*.06;
        const bx2=cx+sway+Math.cos(a)*14,by2=y-12-Math.sin(a)*13;
        const len=34+((bx+sp*13)%3)*9;
        const tx=cx+sway+Math.cos(a)*len,ty=y-12-Math.sin(a)*(len+4);
        ctx.fillStyle='#fff6e0';
        ctx.beginPath();
        ctx.moveTo(bx2-Math.sin(a)*4.4,by2+Math.cos(a)*4.4);
        ctx.lineTo(tx,ty);
        ctx.lineTo(bx2+Math.sin(a)*4.4,by2-Math.cos(a)*4.4);
        ctx.closePath();ctx.fill();
        ctx.strokeStyle='rgba(90,60,20,.5)';ctx.lineWidth=1.2;ctx.stroke();
      }
      // 警告の赤い実（点滅）
      const blink=.65+Math.sin(t*5+bx)*.35;
      ctx.fillStyle=`rgba(255,64,84,${blink})`;
      ctx.beginPath();ctx.arc(cx-9+sway,y-30,4.6,0,7);ctx.arc(cx+11+sway,y-20,4.2,0,7);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.85)';
      ctx.beginPath();ctx.arc(cx-10.4+sway,y-31.6,1.5,0,7);ctx.fill();
    }
    // ⚠ 看板
    sign(x+th.w/2,y-92,'⚠️ トゲ！');
  }
  // 看板・チェックポイント・ゴール
  for(const s of lv.signs){
    const x=sx(s.x),y=sy(WORLD.groundY);
    if(x<-40||x>viewW+40)continue;
    ctx.fillStyle='#7a5236';ctx.fillRect(x-3,y-44,6,44);
    ctx.fillStyle='#c99a63';rr(x-19,y-72,38,30,6);ctx.fill();
    ctx.strokeStyle='#8a5f3d';ctx.lineWidth=2.4;rr(x-19,y-72,38,30,6);ctx.stroke();
    ctx.fillStyle='#5b3d22';ctx.font='900 17px sans-serif';ctx.textAlign='center';
    ctx.fillText('!',x,y-50);
  }
  for(const cp of lv.checkpoints){
    const x=sx(cp.x),y=sy(WORLD.groundY);
    if(x<-60||x>viewW+60)continue;
    ctx.strokeStyle='#8a5f3d';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-96);ctx.stroke();
    ctx.fillStyle=cp.hit?'#ff8a3d':'#c9c9c9';
    const wv=Math.sin(t*6+cp.x)*4;
    ctx.beginPath();ctx.moveTo(x,y-96);ctx.lineTo(x+42,y-84+wv);ctx.lineTo(x,y-70);ctx.closePath();ctx.fill();
  }
  { // ゴール
    const x=sx(lv.goalX),y=sy(WORLD.groundY);
    if(x>-120&&x<viewW+120){
      ctx.strokeStyle='#6d4a33';ctx.lineWidth=7;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-170);ctx.stroke();
      ctx.fillStyle=G.bossCalm?'#ffcf3d':'#b9b9b9';
      const wv=Math.sin(t*7)*5;
      ctx.beginPath();ctx.moveTo(x,y-170);ctx.lineTo(x+76,y-148+wv);ctx.lineTo(x,y-122);ctx.closePath();ctx.fill();
      ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText('🌰',x+30,y-136+wv*.5);
      sign(x+10,y-196,G.bossCalm?'ゴール！':'ボスを おちつかせよう');
    }
  }
  // 風の通り道（葉っぱの流れ）
  if(lv.wind&&sx(lv.wind.x+lv.wind.w)>-40&&sx(lv.wind.x)<viewW+40){
    for(let i=0;i<16;i++){
      const fx=sx(lv.wind.x)+((i*83+t*330)%lv.wind.w);
      const fy=sy(WORLD.groundY)-40-((i*47)%230)+Math.sin(t*3+i)*9;
      ctx.save();ctx.translate(fx,fy);ctx.rotate(t*4+i);
      ctx.fillStyle=i%2?'rgba(255,180,90,.9)':'rgba(140,220,120,.9)';
      ctx.beginPath();ctx.ellipse(0,0,8,4.4,.5,0,7);ctx.fill();ctx.restore();
    }
  }
  // バネきのこ
  for(const sp of lv.springs||[]){
    const x=sx(sp.x),y=sy(sp.y);
    if(x<-50||x>viewW+50)continue;
    const sq=sp.squash||0,bob=Math.sin(t*3+sp.x)*2;
    ctx.fillStyle='rgba(0,0,0,.2)';ctx.beginPath();ctx.ellipse(x,y+3,26,6,0,0,7);ctx.fill();
    ctx.fillStyle='#fff3d6';rr(x-9,y-24+sq*10,18,24-sq*10,8);ctx.fill();
    ctx.fillStyle='#e84a6b';
    ctx.beginPath();ctx.ellipse(x,y-26+sq*12+bob*(1-sq),30+sq*10,17-sq*7,0,Math.PI,0);ctx.fill();
    ctx.fillStyle='#fff';
    [[-15,-34],[2,-42],[16,-32]].forEach(([dx,dy])=>{
      ctx.beginPath();ctx.arc(x+dx,y+dy+sq*12+bob*(1-sq),4.6,0,7);ctx.fill()});
    ctx.font='15px sans-serif';ctx.textAlign='center';
    ctx.fillText('⬆',x,y-58+bob);
  }
  // 途中アイテム
  for(const it of lv.items||[]){
    if(it.got)continue;
    const x=sx(it.x),y=sy(it.y)+Math.sin(t*3.4+it.x)*5;
    if(x<-40||x>viewW+40)continue;
    const glow=ctx.createRadialGradient(x,y,2,x,y,30);
    glow.addColorStop(0,'rgba(255,240,170,.95)');glow.addColorStop(1,'rgba(255,240,170,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,30,0,7);ctx.fill();
    ctx.font='30px sans-serif';ctx.textAlign='center';
    ctx.fillText(it.kind==='berry'?'🍓':it.kind==='gold'?'⭐':'🔔',x,y+11);
    if(it.kind==='gold'){ctx.font='17px sans-serif';ctx.fillText('🌰',x,y+26)}
  }
  // どんぐり
  for(const a of lv.acorns){
    if(a.got)continue;const x=sx(a.x),y=sy(a.y)+Math.sin(t*3+a.x)*4;
    if(x<-30||x>viewW+30)continue;
    ctx.fillStyle='rgba(255,228,94,.35)';ctx.beginPath();ctx.arc(x,y,17+Math.sin(t*5+a.x)*3,0,7);ctx.fill();
    ctx.fillStyle='#c98a4b';ctx.beginPath();ctx.ellipse(x,y+3,9,11,0,0,7);ctx.fill();
    ctx.fillStyle='#7a5236';ctx.beginPath();ctx.ellipse(x,y-6,10,6,0,Math.PI,0);ctx.fill();
    ctx.strokeStyle='#7a5236';ctx.lineWidth=2.4;
    ctx.beginPath();ctx.moveTo(x,y-11);ctx.quadraticCurveTo(x+3,y-17,x+7,y-18);ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,.65)';ctx.beginPath();ctx.ellipse(x-3,y+1,3,5,-.4,0,7);ctx.fill();
  }
  // 生態メモ
  for(const n of lv.notes){
    if(n.got||(n.hidden&&!n.shown))continue;
    const x=sx(n.x),y=sy(n.y)+Math.sin(t*2.6+n.x)*6;
    if(x<-40||x>viewW+40)continue;
    ctx.fillStyle='rgba(255,228,94,.4)';ctx.beginPath();ctx.arc(x,y,26+Math.sin(t*5)*4,0,7);ctx.fill();
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*2)*.14);
    ctx.fillStyle='#fffbe9';rr(-15,-19,30,38,4);ctx.fill();
    ctx.strokeStyle='#b06a12';ctx.lineWidth=2.4;rr(-15,-19,30,38,4);ctx.stroke();
    ctx.fillStyle='#8fd45f';ctx.beginPath();ctx.ellipse(0,-4,8,11,.5,0,7);ctx.fill();
    ctx.strokeStyle='#4e9a3a';ctx.beginPath();ctx.moveTo(-5,5);ctx.quadraticCurveTo(0,-4,5,-13);ctx.stroke();
    ctx.fillStyle='#b06a12';ctx.font='900 11px sans-serif';ctx.textAlign='center';ctx.fillText('メモ',0,15);
    ctx.restore();
  }
  // 丸太トンネル（前景アーチ。中を通る楽しさ）
  if(lv.hollow){
    const x=sx(lv.hollow.x),y=sy(WORLD.groundY),w=lv.hollow.w;
    if(x+w>-40&&x<viewW+40){
      ctx.fillStyle='rgba(70,45,25,.92)';
      ctx.beginPath();
      ctx.moveTo(x,y);ctx.lineTo(x,y-118);
      ctx.quadraticCurveTo(x+w/2,y-168,x+w,y-118);ctx.lineTo(x+w,y);
      ctx.lineTo(x+w-34,y);ctx.lineTo(x+w-34,y-96);
      ctx.quadraticCurveTo(x+w/2,y-132,x+34,y-96);ctx.lineTo(x+34,y);
      ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(160,110,60,.8)';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(x+8,y-104);
      ctx.quadraticCurveTo(x+w/2,y-150,x+w-8,y-104);ctx.stroke();
      ctx.fillStyle='#6db84f';
      for(let gx=x+16;gx<x+w-10;gx+=34){
        ctx.beginPath();ctx.ellipse(gx,y-128-Math.sin((gx-x)/w*Math.PI)*22,17,8,0,0,7);ctx.fill();
      }
      ctx.font='17px sans-serif';ctx.textAlign='center';ctx.fillText('🍄',x+26,y-8);
      ctx.fillText('🍄',x+w-26,y-8);
    }
  }
  // 舞い落ちる葉（空気感）
  for(let i=0;i<14;i++){
    const fx=((i*173-camX*.55+t*36)%(viewW+80)+(viewW+80))%(viewW+80)-40;
    const fy=((i*97+t*(26+i*3))%(viewH*.72));
    ctx.save();ctx.translate(fx,fy);ctx.rotate(t*2.4+i*1.7);
    ctx.fillStyle=['rgba(232,145,61,.75)','rgba(217,111,50,.7)','rgba(232,177,61,.75)'][i%3];
    ctx.beginPath();ctx.ellipse(0,0,7,3.8,.5,0,7);ctx.fill();ctx.restore();
  }
  return{camY,sx,sy};
}
function sign(x,y,text){
  ctx.font='900 13px sans-serif';
  const w=ctx.measureText(text).width+18;
  ctx.fillStyle='rgba(255,251,233,.94)';rr(x-w/2,y-13,w,26,13);ctx.fill();
  ctx.strokeStyle='#8a5f3d';ctx.lineWidth=2;rr(x-w/2,y-13,w,26,13);ctx.stroke();
  ctx.fillStyle='#5b3d22';ctx.textAlign='center';ctx.fillText(text,x,y+5);
}
function drawEnemy(e,sx,sy,t){
  const x=sx(e.x),y=sy(e.y);
  if(x<-60||x>viewW+60)return;
  ctx.save();ctx.translate(x,y);
  if(e.kind==='crow'){
    const flap=Math.sin(t*16+e.t)*.7,dir=Math.cos(e.t*.9)>0?1:-1;
    ctx.scale(dir,1);
    ctx.save();ctx.rotate(-flap*.5);ctx.fillStyle='#3a3f52';
    ctx.beginPath();ctx.ellipse(-8,-8,22,8,-.5,0,7);ctx.fill();ctx.restore();
    ctx.fillStyle='#2e3348';ctx.beginPath();ctx.moveTo(-16,-2);ctx.lineTo(-38,4);ctx.lineTo(-36,10);ctx.lineTo(-15,7);ctx.closePath();ctx.fill();
    const cg=ctx.createLinearGradient(0,-14,0,14);cg.addColorStop(0,'#5a6484');cg.addColorStop(.55,'#3d435c');cg.addColorStop(1,'#262b3e');
    ctx.fillStyle=cg;ctx.beginPath();ctx.ellipse(0,0,21,14,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(150,180,230,.5)';ctx.lineWidth=1.6;
    for(let fi=0;fi<4;fi++){ctx.beginPath();ctx.arc(-8+fi*6,2+fi*2,8-fi,Math.PI*.15,Math.PI*.85);ctx.stroke()}
    ctx.fillStyle='rgba(120,90,200,.28)';ctx.beginPath();ctx.ellipse(-2,-8,14,5,-.25,0,7);ctx.fill();
    ctx.fillStyle='#6a7290';ctx.beginPath();ctx.ellipse(4,5,13,8,0,0,7);ctx.fill();
    ctx.beginPath();ctx.arc(17,-9,10,0,7);ctx.fillStyle='#4a5068';ctx.fill();
    ctx.fillStyle='#ffb84d';ctx.beginPath();ctx.moveTo(25,-11);ctx.lineTo(38,-7);ctx.lineTo(25,-4);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(19,-11,4.4,0,7);ctx.fill();
    ctx.fillStyle='#26221f';ctx.beginPath();ctx.arc(20,-11,2.4,0,7);ctx.fill();
    ctx.strokeStyle='#26221f';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(13,-17);ctx.lineTo(22,-14);ctx.stroke();
  }else if(e.kind==='mole'){
    const up=e.up??1;
    ctx.fillStyle='#6d4a33';ctx.beginPath();ctx.ellipse(0,2,34,11,0,0,7);ctx.fill();
    ctx.fillStyle='#8a6248';ctx.beginPath();ctx.ellipse(0,-2,27,9,0,0,7);ctx.fill();
    ctx.save();ctx.translate(0,(1-up)*44);
    const mg2=ctx.createLinearGradient(0,-48,0,0);mg2.addColorStop(0,'#96848e');mg2.addColorStop(1,'#5d4f58');
    ctx.fillStyle=mg2;ctx.beginPath();ctx.ellipse(0,-24,21,24,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(220,205,215,.45)';ctx.lineWidth=1.4;
    for(let fi=0;fi<16;fi++){const fx=-16+(fi*37)%32,fy=-42+(fi*23)%30;
      ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx+3,fy+5);ctx.stroke()}
    ctx.fillStyle='#a89aa2';ctx.beginPath();ctx.ellipse(0,-12,13,14,0,0,7);ctx.fill();
    ctx.fillStyle='#ffb7c5';ctx.beginPath();ctx.ellipse(0,-42,8,6,0,0,7);ctx.fill();
    ctx.fillStyle='#e88aa0';ctx.beginPath();ctx.arc(-3,-44,1.8,0,7);ctx.arc(3,-44,1.8,0,7);ctx.fill();
    ctx.fillStyle='#26221f';
    ctx.beginPath();ctx.arc(-9,-34,3,0,7);ctx.arc(9,-34,3,0,7);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillRect(-4,-32,8,7);
    ctx.strokeStyle='#c9b8a8';ctx.lineWidth=1.4;ctx.strokeRect(-4,-32,8,7);
    ctx.fillStyle='#e8dcc8';
    [-24,24].forEach(hx=>{for(let cI=0;cI<3;cI++){
      ctx.beginPath();ctx.moveTo(hx,-16+cI*6);ctx.lineTo(hx+Math.sign(hx)*13,-12+cI*6);
      ctx.lineTo(hx,-9+cI*6);ctx.closePath();ctx.fill()}});
    ctx.restore();
  }else if(e.kind==='frog'){
    const dir=(e.vx||0)>=0?1:-1;ctx.scale(dir,1);
    const air=e.y<WORLD.groundY-4;
    ctx.fillStyle='#4e9a3a';
    ctx.beginPath();ctx.ellipse(-14,-8,13,8,-.5,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(14,-8,13,8,.5,0,7);ctx.fill();
    const fg=ctx.createLinearGradient(0,-38,0,-2);fg.addColorStop(0,'#8fd45f');fg.addColorStop(1,'#4e9a3a');
    ctx.fillStyle=fg;ctx.beginPath();ctx.ellipse(0,-20,24,18,0,0,7);ctx.fill();
    ctx.fillStyle='rgba(44,90,32,.55)';
    [[-14,-28],[-4,-33],[8,-30],[16,-22],[-18,-18]].forEach(([fx,fy])=>{ctx.beginPath();ctx.ellipse(fx,fy,3.6,2.6,.4,0,7);ctx.fill()});
    ctx.fillStyle='rgba(255,255,240,.4)';ctx.beginPath();ctx.ellipse(-8,-31,9,3.6,-.35,0,7);ctx.fill();
    ctx.fillStyle='#d8f0b8';ctx.beginPath();ctx.ellipse(3,-12,15,10,0,0,7);ctx.fill();
    ctx.fillStyle='#6db84f';
    ctx.beginPath();ctx.arc(-9,-38,8,0,7);ctx.arc(11,-38,8,0,7);ctx.fill();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(-9,-39,5.6,0,7);ctx.arc(11,-39,5.6,0,7);ctx.fill();
    ctx.fillStyle='#26221f';
    ctx.beginPath();ctx.arc(-7,-39,2.8,0,7);ctx.arc(13,-39,2.8,0,7);ctx.fill();
    ctx.strokeStyle='#2c5a20';ctx.lineWidth=2.6;ctx.lineCap='round';
    ctx.beginPath();ctx.arc(3,-24,11,.15*Math.PI,.85*Math.PI);ctx.stroke();
    ctx.fillStyle='rgba(255,150,160,.8)';
    ctx.beginPath();ctx.ellipse(-14,-26,5,3.4,0,0,7);ctx.ellipse(19,-26,5,3.4,0,0,7);ctx.fill();
    if(air){ctx.strokeStyle='#4e9a3a';ctx.lineWidth=6;
      ctx.beginPath();ctx.moveTo(8,-12);ctx.lineTo(22,2);ctx.stroke()}
  }else if(e.kind==='owl'){
    const flap=Math.sin(t*9+e.t)*.55,dir=Math.cos(e.t*.75)>0?1:-1;
    ctx.scale(dir,1);
    ctx.save();ctx.rotate(-.35-flap*.6);ctx.fillStyle='#7a5236';
    ctx.beginPath();ctx.ellipse(-16,-8,27,10,-.45,0,7);ctx.fill();
    ctx.fillStyle='#96683f';ctx.beginPath();ctx.ellipse(-18,-10,19,7,-.45,0,7);ctx.fill();ctx.restore();
    const og=ctx.createLinearGradient(0,-19,0,19);og.addColorStop(0,'#c49a6e');og.addColorStop(1,'#7a5236');
    ctx.fillStyle=og;ctx.beginPath();ctx.ellipse(0,0,22,19,0,0,7);ctx.fill();
    ctx.fillStyle='#e5c49a';ctx.beginPath();ctx.ellipse(4,6,13,11,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(122,82,54,.75)';ctx.lineWidth=1.7;
    for(let fi=0;fi<4;fi++){ctx.beginPath();ctx.arc(4,fi*6-4,9-fi,Math.PI*.2,Math.PI*.8);ctx.stroke()}
    ctx.strokeStyle='rgba(90,55,25,.6)';
    for(let fi=0;fi<3;fi++){ctx.beginPath();ctx.arc(-12,-6+fi*8,8,Math.PI*.1,Math.PI*.9);ctx.stroke()}
    ctx.fillStyle='#8a5f3d';ctx.beginPath();ctx.arc(15,-13,14,0,7);ctx.fill();
    ctx.beginPath();ctx.moveTo(5,-24);ctx.lineTo(8,-36);ctx.lineTo(14,-26);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(19,-26);ctx.lineTo(26,-36);ctx.lineTo(27,-24);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(11,-14,6.4,0,7);ctx.arc(22,-14,6.4,0,7);ctx.fill();
    ctx.fillStyle='#26221f';
    ctx.beginPath();ctx.arc(12,-14,3.2,0,7);ctx.arc(23,-14,3.2,0,7);ctx.fill();
    ctx.fillStyle='#ffb84d';
    ctx.beginPath();ctx.moveTo(13,-7);ctx.lineTo(20,-7);ctx.lineTo(16.5,-1);ctx.closePath();ctx.fill();
    if(e.diving){ctx.font='900 20px sans-serif';ctx.textAlign='center';
      ctx.fillStyle='#e84a4a';ctx.fillText('！',16,-44)}
  }else{ // ハチ
    const flap=Math.sin(t*42+e.t)*.5;
    ctx.fillStyle='rgba(220,240,255,.85)';
    ctx.save();ctx.rotate(-.5-flap);ctx.beginPath();ctx.ellipse(-4,-16,15,7,-.6,0,7);ctx.fill();ctx.restore();
    ctx.save();ctx.rotate(.3+flap);ctx.beginPath();ctx.ellipse(8,-16,13,6,.5,0,7);ctx.fill();ctx.restore();
    const bg2=ctx.createLinearGradient(0,-14,0,14);bg2.addColorStop(0,'#ffe27a');bg2.addColorStop(1,'#e8a81e');
    ctx.fillStyle=bg2;ctx.beginPath();ctx.ellipse(0,0,19,14,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(255,240,180,.8)';ctx.lineWidth=1.5;
    for(let fi=0;fi<18;fi++){const fa=fi/18*Math.PI*2;
      ctx.beginPath();ctx.moveTo(Math.cos(fa)*17,Math.sin(fa)*12.5);
      ctx.lineTo(Math.cos(fa)*21.5,Math.sin(fa)*15.5);ctx.stroke()}
    ctx.fillStyle='#3a3325';
    [-9,1,11].forEach(bx=>{ctx.beginPath();ctx.ellipse(bx,0,4,13,0,0,7);ctx.fill()});
    ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-27,3);ctx.lineTo(-18,7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(13,-4,5,0,7);ctx.fill();
    ctx.fillStyle='#26221f';ctx.beginPath();ctx.arc(14,-4,2.6,0,7);ctx.fill();
  }
  ctx.restore();
}
function drawGame(t){
  const shakeX=G.shake>0?(Math.random()-.5)*G.shake*22:0;
  const shakeY=G.shake>0?(Math.random()-.5)*G.shake*16:0;
  ctx.save();ctx.translate(shakeX,shakeY);
  const {sx,sy}=drawScene(G.camX,t,true);
  // 敵
  G.level.enemies.forEach(e=>{
    if(!e.alive)return;
    const ex=sx(e.x),ey=sy(WORLD.groundY);
    if(ex>-60&&ex<viewW+60){ctx.fillStyle='rgba(0,0,0,.18)';
      ctx.beginPath();ctx.ellipse(ex,ey+3,22,5.5,0,0,7);ctx.fill()}
    drawEnemy(e,sx,sy,t)});
  // ボス
  if(G.bossActive||G.x>G.level.arenaX-520){
    const b=G.boss,bx=sx(b.x),by=sy(b.y);
    ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.ellipse(bx,by+4,44,10,0,0,7);ctx.fill();
    if(b.state==='telegraph'){
      ctx.fillStyle='rgba(255,70,70,.25)';
      ctx.fillRect(b.dir<0?bx-330:bx,by-64,330,64);
      ctx.font='900 30px sans-serif';ctx.textAlign='center';
      ctx.fillStyle='#e84a4a';ctx.fillText('！',bx,by-128+Math.sin(t*18)*4);
    }
    drawAnimal(ctx,5,bx,by,{t,dir:b.dir,scale:1.35,
      run:b.state==='charge'?1:.25,air:false,hurt:b.hurtT>0,
      happy:G.bossCalm||b.happyT>0,skill:b.state==='throw'||b.state==='charge'});
    if(G.bossCalm)sign(bx,by-150,'ありがとう！');
  }
  // 仲間（後ろから。担当中の動物は実体で描くので除く）
  const followers=coop.mode==='guest'?[]:
    G.order.slice(1).filter(c=>!G.guests[c]&&(!G.buddy||G.buddy.char!==c));
  [...followers].reverse().forEach((type,ri)=>{
    const i=followers.length-ri;
    const p=G.trail[Math.min(G.trail.length-1,i*15)]||{x:G.x-i*44,y:G.y,dir:G.dir,air:false};
    const fx=sx(p.x),fy=sy(p.y)+Math.abs(Math.sin(t*9+i*1.7))*-7;
    ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(fx,sy(p.y)+3,24,6,0,0,7);ctx.fill();
    drawAnimal(ctx,type,fx,fy,{t:t+i,dir:p.dir,scale:.82,run:Math.abs(G.vx)>40?.8:.15,air:p.air,happy:G.happyT>0});
  });
  // 協力プレイヤーの動物
  for(const A of Object.values(G.guests)){
    const gx=sx(A.x),gy=sy(A.y);
    ctx.fillStyle='rgba(0,0,0,.2)';ctx.beginPath();ctx.ellipse(gx,gy+4,26,7,0,0,7);ctx.fill();
    if(A.shieldT>0){
      ctx.strokeStyle='rgba(160,220,255,.9)';ctx.lineWidth=4;
      ctx.fillStyle='rgba(160,220,255,.22)';
      ctx.beginPath();ctx.arc(gx,gy-32,48+Math.sin(t*10)*3,0,7);ctx.fill();ctx.stroke();
    }
    drawAnimal(ctx,A.char,gx,gy,{t,dir:A.dir,scale:1.08,
      run:Math.min(1,Math.abs(A.vx)/280),air:!A.onGround,
      hurt:A.hurtT>0,happy:A.happyT>0,skill:A.skillT>0,squash:(A.landT||0)*.55});
    const seat=coop.mode==='guest'?(A.char===coop.hostChar?0:seatOfChar(A.char)):seatOfChar(A.char);
    sign(gx,gy-104,`${animals[A.char][0]}${A.char===coop.buddyChar?' AI':seat!=null?' '+(seat+1)+'P':''}`);
  }
  // なかまAI（実体）
  if(G.buddy&&coop.mode!=='guest'){
    const B=G.buddy,bx2=sx(B.x),by2=sy(B.y);
    ctx.fillStyle='rgba(0,0,0,.2)';ctx.beginPath();ctx.ellipse(bx2,by2+4,26,7,0,0,7);ctx.fill();
    if(B.shieldT>0){
      ctx.strokeStyle='rgba(160,220,255,.9)';ctx.lineWidth=4;
      ctx.fillStyle='rgba(160,220,255,.22)';
      ctx.beginPath();ctx.arc(bx2,by2-32,48+Math.sin(t*10)*3,0,7);ctx.fill();ctx.stroke();
    }
    drawAnimal(ctx,B.char,bx2,by2,{t,dir:B.dir,scale:1.02,
      run:Math.min(1,Math.abs(B.vx)/280),air:!B.onGround,
      hurt:B.hurtT>0,happy:B.happyT>0,skill:B.skillT>0,squash:(B.landT||0)*.55});
    sign(bx2,by2-132,animals[B.char][0]+' AI');
  }
  // 主人公
  const px=sx(G.x),py=sy(G.y);
  ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();
  ctx.ellipse(px,py+4,27,7,0,0,7);ctx.fill();
  if(G.shieldT>0){
    ctx.strokeStyle='rgba(160,220,255,.9)';ctx.lineWidth=4;
    ctx.fillStyle='rgba(160,220,255,.22)';
    ctx.beginPath();ctx.arc(px,py-32,48+Math.sin(t*10)*3,0,7);ctx.fill();ctx.stroke();
  }
  drawAnimal(ctx,G.char,px,py,{t,dir:G.dir,scale:1.08,
    run:Math.min(1,Math.abs(G.vx)/280),air:!G.onGround,
    hurt:G.hurtT>0,happy:G.happyT>0,skill:G.skillT>0,squash:(G.landT||0)*.55});
  // 名前
  sign(px,py-104,animals[G.char][0]+(coop.mode==='solo'?'':coop.mode==='host'?' 1P':` ${coop.mySeat+1}P`));
  // 投射物
  for(const p of G.projectiles){
    const x=sx(p.x),y=sy(p.y);
    if(p.kind==='smoke'){
      ctx.fillStyle='rgba(140,210,110,.55)';
      for(let i=0;i<7;i++){ctx.beginPath();
        ctx.arc(x+Math.sin(i*2.4+t*6)*p.r*.6,y+Math.cos(i*1.9+t*5)*p.r*.45,p.r*.62,0,7);ctx.fill()}
      ctx.font='17px sans-serif';ctx.textAlign='center';ctx.fillText('💨',x,y+6);
    }else if(p.kind==='splash'){
      ctx.fillStyle='#4db6d9';ctx.beginPath();ctx.arc(x,y,p.r,0,7);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(x-5,y-6,p.r*.4,0,7);ctx.fill();
    }else if(p.kind==='sonar'){
      const dir=p.dir||1;
      for(let i=0;i<3;i++){
        ctx.strokeStyle=`rgba(90,210,255,${Math.max(0,p.life)*(1-i*.26)})`;
        ctx.lineWidth=5-i;
        ctx.beginPath();
        ctx.arc(x,y,p.r*(1-i*.24),dir>0?-1.05:Math.PI-1.05,dir>0?1.05:Math.PI+1.05);
        ctx.stroke();
      }
      ctx.font='17px sans-serif';ctx.textAlign='center';
      ctx.fillText('♪',x+dir*p.r*.55,y-p.r*.42);
      ctx.fillText('♫',x+dir*p.r*.3,y+p.r*.5);
    }else if(p.kind==='bossAcorn'){
      ctx.save();ctx.translate(x,y);ctx.rotate(t*9);
      ctx.fillStyle='#c98a4b';ctx.beginPath();ctx.ellipse(0,4,10,12,0,0,7);ctx.fill();
      ctx.fillStyle='#7a5236';ctx.beginPath();ctx.ellipse(0,-6,11,6,0,Math.PI,0);ctx.fill();
      ctx.restore();
    }
  }
  // パーティクル・浮き文字
  for(const p of G.particles){
    ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;
    ctx.beginPath();ctx.arc(sx(p.x),sy(p.y),p.size,0,7);ctx.fill();
  }
  ctx.globalAlpha=1;
  for(const f of G.floaters){
    ctx.globalAlpha=Math.min(1,f.life);
    ctx.font=f.small?'17px sans-serif':'900 17px sans-serif';ctx.textAlign='center';
    if(!f.small){ctx.lineWidth=4;ctx.strokeStyle='rgba(60,40,10,.7)';
      ctx.strokeText(f.text,sx(f.x),sy(f.y))}
    ctx.fillStyle=f.color;ctx.fillText(f.text,sx(f.x),sy(f.y));
  }
  ctx.globalAlpha=1;
  ctx.restore();
}
function drawTitleScene(t){
  const camX=(t*36)%1400;
  drawScene(camX,t,false);
  // 動物たちが大きく見える帯（ロゴとメニューの間）
  const gy=viewH*(H<700?.505:.565);
  // 草原の丘
  const mg=ctx.createLinearGradient(0,gy,0,viewH);
  mg.addColorStop(0,'#8fd45f');mg.addColorStop(.35,'#b8e29a');mg.addColorStop(1,'#fdf3cf');
  ctx.fillStyle=mg;ctx.fillRect(0,gy,viewW,viewH-gy+40);
  ctx.fillStyle='#6db84f';
  ctx.beginPath();ctx.ellipse(viewW/2,gy+16,viewW*.72,34,0,Math.PI,0);ctx.fill();
  ctx.fillStyle='#8fd45f';
  ctx.beginPath();ctx.ellipse(viewW/2,gy+12,viewW*.72,28,0,Math.PI,0);ctx.fill();
  for(let gx=0;gx<viewW;gx+=40){
    const px=gx-((camX*1.6)%40);
    ctx.strokeStyle='#4e9a3a';ctx.lineWidth=2.6;
    for(let b=-1;b<=1;b++){ctx.beginPath();ctx.moveTo(px+b*4,gy+8);
      ctx.quadraticCurveTo(px+b*6,gy-4,px+b*10,gy-9);ctx.stroke()}
    if(gx%160===0){ctx.fillStyle='#ff9ecb';
      for(let q=0;q<5;q++){const a=q/5*Math.PI*2;
        ctx.beginPath();ctx.arc(px+18+Math.cos(a)*5,gy-2+Math.sin(a)*5,3.8,0,7);ctx.fill()}
      ctx.fillStyle='#ffb84d';ctx.beginPath();ctx.arc(px+18,gy-2,3.2,0,7);ctx.fill();}
  }
  // 5匹が大きく元気に走る（スカンプー先頭、コウモリは飛ぶ）
  const baseY=gy+6,sc=H<700?1.08:1.3;
  const order=[4,3,1,2,0];
  order.forEach((type,oi)=>{
    const i=4-oi;
    const x=viewW*.5+150-i*75+Math.sin(t*2+i)*4;
    const fly=type===4;
    const y=baseY-(fly?64+Math.sin(t*5)*12:Math.abs(Math.sin(t*7+i*1.3))*13);
    ctx.fillStyle='rgba(0,0,0,.2)';
    ctx.beginPath();ctx.ellipse(x,baseY+4,30*sc*.8,7,0,0,7);ctx.fill();
    drawAnimal(ctx,type,x,y,{t:t+i*1.3,dir:1,scale:(type===0?1.12:.98)*sc,
      run:1,air:fly,happy:true});
  });
  // 名前ラベル（誰が誰か分かる）
  ctx.font='900 12px sans-serif';ctx.textAlign='center';
  // ラベル位置は動物の並び（右からスカンプー・ビーバー・ヤマアラシ・ハコガメ・コウモリ）に合わせる
  [0,2,1,3,4].forEach((type,i)=>{
    const x=viewW*.5+150-i*75+Math.sin(t*2+i)*4;
    const y=baseY+30;
    const label=animals[type][0],w=ctx.measureText(label).width+14;
    ctx.fillStyle='rgba(255,251,233,.92)';rr(x-w/2,y-11,w,21,10);ctx.fill();
    ctx.fillStyle='#5b3d22';ctx.fillText(label,x,y+4);
  });
}

/* ---------- メインループ ---------- */
let last=performance.now(),titleT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.033,(now-last)/1000);last=now;
  ctx.setTransform(DPR*scale,0,0,DPR*scale,0,0);
  if(screen==='play'&&G){
    if(coop.mode==='guest')guestTick(dt,now);
    else update(dt);
    drawGame(G.t);
    if(coop.mode==='host'&&coop.started&&now-coop.lastSnap>66){
      coop.lastSnap=now;publishSnapshot();
    }
  }
  else{titleT+=dt;drawTitleScene(titleT)}
}
requestAnimationFrame(frame);
refreshTitle();
setBgm('title'); // 開いた時からタイトルBGMを試みる（自動再生制限時は最初のタップで開始）
updateSoundHint();
document.addEventListener('pointerdown',()=>{audio();
  if(settings.bgm&&screen==='title'&&bgmMode==='none')setBgm('title');
  else if(settings.bgm&&bgmMode!=='none'&&!bgmTimer){const m=bgmMode;bgmMode='none';setBgm(m)}
  updateSoundHint();
},{once:false});

/* ---------- QR協力プレイ ---------- */
const inviteUrl=()=>location.origin+location.pathname+'?room='+coop.room+
  (new URLSearchParams(location.search).has('local')?'&local=1':'');
async function drawQr(canvasEl,url){
  const ctx2=canvasEl.getContext('2d');
  ctx2.fillStyle='#fff';ctx2.fillRect(0,0,canvasEl.width,canvasEl.height);
  let qrcodeFn=null;
  try{
    const mod=await import('../../cloud-hoppers/archipelago/vendor/qrcode-generator-2.0.4.mjs');
    qrcodeFn=mod.default||mod.qrcode;
  }catch{}
  if(!qrcodeFn){
    try{
      await new Promise((res,rej)=>{
        const sc=document.createElement('script');
        sc.src='https://unpkg.com/qrcode-generator@1.4.4/qrcode.js';
        sc.onload=res;sc.onerror=rej;setTimeout(rej,8000);document.head.append(sc);
      });
      qrcodeFn=window.qrcode;
    }catch{}
  }
  if(!qrcodeFn){
    ctx2.fillStyle='#24351f';ctx2.font='900 15px sans-serif';ctx2.textAlign='center';
    ctx2.fillText('QRを作れませんでした',canvasEl.width/2,canvasEl.height/2-10);
    ctx2.font='700 12px sans-serif';
    ctx2.fillText('下のリンクを送ってね',canvasEl.width/2,canvasEl.height/2+16);
    return false;
  }
  const qr=qrcodeFn(0,'M');qr.addData(url);qr.make();
  const n=qr.getModuleCount(),cell=canvasEl.width/(n+2);
  ctx2.fillStyle='#1c2b1a';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)
    if(qr.isDark(y,x))ctx2.fillRect((x+1)*cell,(y+1)*cell,Math.ceil(cell),Math.ceil(cell));
  return true;
}
function renderCoopPanel(){
  const list=$('coopMembers');
  const rows=[`<div class="coop-row"><span>${CHAR_FACE[G?G.char:0]}</span><b>1P（あなた）</b><span>${animals[G?G.char:0][0]}${coop.started?'':'・交代OK'}</span></div>`];
  for(let seat=1;seat<=4;seat++){
    const char=coop.taken[seat];
    rows.push(char!=null
      ?`<div class="coop-row"><span>${CHAR_FACE[char]}</span><b>${seat+1}P</b><span>${animals[char][0]} 担当中</span></div>`
      :`<div class="coop-row empty"><span>…</span><b>${seat+1}P</b><span>あき</span></div>`);
  }
  list.innerHTML=rows.join('');
  $('coopStartBtn').hidden=coop.started;
  $('coopRoomCode').textContent='へやコード：'+coop.room;
}
function openCoopPanel(){
  $('coopOverlay').hidden=false;renderCoopPanel();
  drawQr($('qrCanvas'),inviteUrl());
  $('inviteUrl').value=inviteUrl();
}
function hostCreateRoom(){
  audio();
  if(coop.mode==='host'){openCoopPanel();return}
  coop={...coop,mode:'host',room:newRoom(),taken:{},started:false,mySeat:0};
  coop.net=createHost({
    room:coop.room,
    onStatus:msg=>{$('coopStatus').textContent=msg},
    onJoin:seat=>{
      coop.net.send(seat,{type:'lobby',hostChar:G?G.char:0,taken:coop.taken,started:coop.started});
      renderCoopPanel();updateHud(true);
      toast(`${seat+1}Pが入ってきた！`,1800);
    },
    onLeave:seat=>{
      const char=coop.taken[seat];
      delete coop.taken[seat];
      if(G&&char!=null)delete G.guests[char];
      ensureBuddy();
      coop.net.broadcast({type:'lobby',hostChar:G?G.char:0,taken:coop.taken,started:coop.started});
      renderCoopPanel();updateHud(true);
      if(char!=null)toast(`${seat+1}Pが抜けた。${animals[char][0]}は空きに戻ったよ`,2200);
    },
    onMessage:(seat,msg)=>hostOnMessage(seat,msg),
  });
  openCoopPanel();
}
function hostOnMessage(seat,msg){
  if(!msg)return;
  if(msg.type==='pick'){
    const char=msg.char;
    const hostChar=G?G.char:0;
    if(!Number.isInteger(char)||char<0||char>4||char===hostChar||takenChars().includes(char)){
      coop.net.send(seat,{type:'pickDenied',hostChar,taken:coop.taken,started:coop.started});
      return;
    }
    const prev=coop.taken[seat];
    if(prev!=null&&G)delete G.guests[prev];
    coop.taken[seat]=char;
    if(G&&coop.started){
      G.guests[char]=makeActor(char,G.x-40-seat*36,G.y);
    }
    ensureBuddy();
    coop.net.send(seat,{type:'picked',char,hostChar,taken:coop.taken,started:coop.started});
    coop.net.broadcast({type:'lobby',hostChar,taken:coop.taken,started:coop.started});
    renderCoopPanel();updateHud(true);
    toast(`${seat+1}Pは${animals[char][0]}担当！`,2000);
  }else if(msg.type==='input'){
    const char=coop.taken[seat];if(char==null||!G)return;
    const A=G.guests[char];if(!A)return;
    A.remote.axis=Math.max(-1,Math.min(1,+msg.axis||0));
    A.remote.jumpHeld=!!msg.jumpHeld;
    if(msg.jump)A.jumpBuf=.14;
    if(msg.down)applyDown(A);
    if(msg.skill)useSkill(A);
    if(msg.combo)useCombo(A);
  }
}
function snapshot(){
  const players={};
  const put=A=>{players[A.char]=[Math.round(A.x),Math.round(A.y),Math.round(A.vx),Math.round(A.vy),
    A.dir,A.onGround?1:0,+A.skillT.toFixed(2),+A.shieldT.toFixed(2),+A.dashT.toFixed(2),+A.hurtT.toFixed(2)]};
  put(G);if(G.buddy)put(G.buddy);Object.values(G.guests).forEach(put);
  return {type:'snap',t:+G.t.toFixed(2),hostChar:G.char,taken:coop.taken,players,
    buddyChar:G.buddy?G.buddy.char:null,
    hearts:G.hearts,combo:Math.round(G.combo),acorns:G.acorns,
    bridge:G.bridge?1:0,hidden:G.hiddenShown?1:0,
    acornGot:G.level.acorns.map(a=>a.got?1:0).join(''),
    itemGot:(G.level.items||[]).map(i=>i.got?1:0).join(''),
    enemyAlive:G.level.enemies.map(e=>e.alive?1:0).join(''),
    enemyPos:G.level.enemies.map(e=>[Math.round(e.x),Math.round(e.y)]),
    notes:G.level.notes.map(n=>(n.got?2:n.shown?1:0)).join(''),
    rocks:G.level.solids.filter(sd=>sd.kind==='rock').map(sd=>sd.broken?1:0).join(''),
    cps:G.level.checkpoints.map(c=>c.hit?1:0).join(''),
    bossActive:G.bossActive?1:0,bossCalm:G.bossCalm?1:0,
    boss:[Math.round(G.boss.x),Math.round(G.boss.y),G.boss.dir,Math.round(G.boss.calm),G.boss.state],
    proj:G.projectiles.map(p=>[p.kind,Math.round(p.x),Math.round(p.y),Math.round(p.r)]),
    cleared:G.cleared?1:0,
    events:G.events.splice(0)};
}
function publishSnapshot(force){
  if(coop.mode!=='host'||!G)return;
  coop.net.broadcast(snapshot());
}
/* ゲスト側 */
function guestJoinRoom(room){
  coop={...coop,mode:'guest',room,myChar:null,taken:{},started:false,ended:false};
  show('join');renderJoin('へやに つないでいます…');
  coop.net=createGuest({
    room,
    onStatus:msg=>{if(screen==='join')renderJoin(msg)},
    onMessage:msg=>guestOnMessage(msg),
    onClose:()=>{
      if(coop.ended)return;
      renderJoin('接続が切れました。「もう一度つなぐ」を押してね。',true);
      if(screen==='play')show('join');
    },
  });
}
function renderJoin(status,reconnect=false){
  $('joinStatus').textContent=status;
  $('joinReconnect').hidden=!reconnect;
  const grid=$('joinAnimals');
  grid.innerHTML=animals.map((a,i)=>{
    const seat=seatOfChar(i);
    const isHost=i===coop.hostChar;
    const mine=i===coop.myChar;
    const dis=isHost||(seat!=null&&!mine);
    return `<button class="join-animal ${mine?'mine':''}" data-pick="${i}" ${dis?'disabled':''}
      style="background:${CHAR_COLOR[i]}">
      <span class="face">${CHAR_FACE[i]}</span><b>${a[0]}</b>
      <small>${mine?'あなた':isHost?'1P担当':seat!=null?`${seat+1}P担当`:'あき'}</small></button>`;
  }).join('');
  grid.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
    audio();SE.click();
    coop.net.send({type:'pick',char:+b.dataset.pick});
  });
}
function guestOnMessage(msg){
  if(!msg)return;
  if(msg.type==='seat'){
    coop.mySeat=msg.seat;
    if(coop.myChar!=null)coop.net.send({type:'pick',char:coop.myChar});
    renderJoin(`${coop.mySeat+1}Pとして参加。担当する動物をえらんでね。`);
  }else if(msg.type==='lobby'||msg.type==='pickDenied'){
    coop.hostChar=msg.hostChar;coop.taken=msg.taken||{};coop.started=msg.started;
    if(screen==='join')renderJoin(msg.type==='pickDenied'
      ?'その動物は担当が決まってるよ。別の動物をえらんでね。'
      :'担当する動物をえらんでね。');
    updateHud(true);
  }else if(msg.type==='picked'){
    coop.myChar=msg.char;coop.hostChar=msg.hostChar;coop.taken=msg.taken;coop.started=msg.started;
    if(coop.started)guestEnterGame();
    else renderJoin(`${animals[coop.myChar][0]}担当！ホストのスタートを待ってね。`);
  }else if(msg.type==='started'){
    coop.hostChar=msg.hostChar;coop.taken=msg.taken;coop.started=true;
    if(coop.myChar!=null)guestEnterGame();
    else renderJoin('ゲームが始まったよ。担当する動物をえらんでね。');
  }else if(msg.type==='snap'){
    applySnapshot(msg);
  }else if(msg.type==='hostEnd'){
    coop.ended=true;
    if(screen==='play')show('join');
    renderJoin('ホストがゲームを終わりました。ありがとう！',false);
    setBgm('title');
  }else if(msg.type==='full'){
    renderJoin('このへやは いっぱいです（最大4人まで参加できます）。');
  }
}
function guestEnterGame(){
  audio();
  if(!G||G.char!==coop.myChar){
    G=newGame();G.char=coop.myChar;G.order=[coop.myChar,...G.order.filter(c=>c!==coop.myChar)];
    G.introDone=true;
  }
  show('play');setBgm(G.bossActive&&!G.bossCalm?'boss':'forest');updateHud(true);
  toast(`${animals[coop.myChar][0]}で参加！`,1800);
}
function applySnapshot(m){
  if(coop.myChar==null)return;
  if(!G||screen!=='play')guestEnterGame();
  coop.hostChar=m.hostChar;coop.taken=m.taken||{};coop.buddyChar=m.buddyChar??null;
  G.t=m.t;G.hearts=m.hearts;G.combo=m.combo;G.acorns=m.acorns;
  G.bridge=!!m.bridge;if(G.bridge&&!G.level.solids.some(sd=>sd.kind==='bridge')){
    const r=G.level.river;
    G.level.solids.push({x:r.x-10,y:552,w:r.w+20,h:26,kind:'bridge'});
  }
  G.hiddenShown=!!m.hidden;
  [...m.acornGot].forEach((v,i)=>G.level.acorns[i].got=v==='1');
  if(m.itemGot)[...m.itemGot].forEach((v,i)=>{if(G.level.items[i])G.level.items[i].got=v==='1'});
  [...m.enemyAlive].forEach((v,i)=>{G.level.enemies[i].alive=v==='1';
    G.level.enemies[i].x=m.enemyPos[i][0];G.level.enemies[i].y=m.enemyPos[i][1]});
  [...m.notes].forEach((v,i)=>{G.level.notes[i].got=v==='2';G.level.notes[i].shown=v!=='0'});
  G.level.solids.filter(sd=>sd.kind==='rock')
    .forEach((sd,i)=>sd.broken=m.rocks[i]==='1');
  [...m.cps].forEach((v,i)=>G.level.checkpoints[i].hit=v==='1');
  const wasBoss=G.bossActive;
  G.bossActive=!!m.bossActive;G.bossCalm=!!m.bossCalm;
  [G.boss.x,G.boss.y,G.boss.dir,G.boss.calm,G.boss.state]=m.boss;
  if(G.bossActive&&!wasBoss)setBgm('boss');
  if(G.bossCalm&&wasBoss)setBgm('forest');
  G.projectiles=m.proj.map(([kind,x,y,r])=>({kind,x,y,r,life:.2,vx:0,vy:0}));
  // プレイヤー位置
  const seen=new Set();
  for(const [charStr,arr] of Object.entries(m.players)){
    const char=+charStr;seen.add(char);
    const [x,y,vx,vy,dir,onGround,skillT,shieldT,dashT,hurtT]=arr;
    if(char===coop.myChar){
      coop.target={x,y,vx,vy,dir,onGround:!!onGround,skillT,shieldT,dashT,hurtT};
      if(Math.hypot(G.x-x,G.y-y)>420){G.x=x;G.y=y;G.camX=Math.max(0,x-160)}
    }else{
      let A=G.guests[char];
      if(!A)A=G.guests[char]=makeActor(char,x,y);
      A.tx=x;A.ty=y;A.vx=vx;A.vy=vy;A.dir=dir;A.onGround=!!onGround;
      A.skillT=skillT;A.shieldT=shieldT;A.dashT=dashT;A.hurtT=hurtT;
    }
  }
  for(const char of Object.keys(G.guests))
    if(!seen.has(+char))delete G.guests[char];
  for(const ev of m.events||[])applyEvent(ev);
  updateHud();
}
function applyEvent(ev){
  if(ev.kind==='toast')toast(ev.msg,ev.ms);
  else if(ev.kind==='dialog'){
    dialogQueue=[...ev.lines];dialogDone=null;
    $('dialog').hidden=false;nextDialog(true);
    $('dialogNext').textContent='ホストがすすめています…';
    $('dialogNext').disabled=true;
  }else if(ev.kind==='dialogClose'){
    $('dialog').hidden=true;$('dialogNext').disabled=false;
  }else if(ev.kind==='se'&&SE[ev.name])SE[ev.name]();
  else if(ev.kind==='clear'){
    SE.clear();setBgm('forest');
    $('clearText').textContent='みんなで森を抜けた！協力ありがとう！';
    $('clearStats').innerHTML=`<span>🌰 ${ev.acorns}</span><span>👥 ${1+Object.keys(coop.taken).length}人</span>`;
    setTimeout(()=>show('clear'),1100);
  }
}
function guestTick(dt,now){
  G.t+=dt;updateMovers(dt,false);
  const tg=coop.target;
  if(tg){
    const k=Math.min(1,dt*14);
    G.x+=(tg.x-G.x)*k;G.y+=(tg.y-G.y)*k;
    G.vx=tg.vx;G.vy=tg.vy;G.dir=tg.dir;G.onGround=tg.onGround;
    G.skillT=tg.skillT;G.shieldT=tg.shieldT;G.dashT=tg.dashT;G.hurtT=tg.hurtT;
  }
  for(const A of Object.values(G.guests)){
    if(A.tx!=null){const k=Math.min(1,dt*14);A.x+=(A.tx-A.x)*k;A.y+=(A.ty-A.y)*k}
  }
  if(G.bridge)G.bridgeAnim=Math.min(1,G.bridgeAnim+dt*1.4);
  G.trail.unshift({x:G.x,y:G.y,dir:G.dir,air:!G.onGround});
  if(G.trail.length>90)G.trail.pop();
  for(const p of G.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=380*dt}
  G.particles=G.particles.filter(p=>p.life>0);
  for(const f of G.floaters){f.life-=dt;f.y-=42*dt}
  G.floaters=G.floaters.filter(f=>f.life>0);
  const targetX=Math.max(0,Math.min(WORLD.w-viewW,G.x-viewW*.38));
  G.camX+=(targetX-G.camX)*Math.min(1,dt*7);
  if(now-coop.lastInput>50){
    coop.lastInput=now;
    const axis=(input.right||keys.ArrowRight?1:0)-(input.left||keys.ArrowLeft?1:0)+input.dragAxis;
    coop.net.send({type:'input',axis:Math.max(-1,Math.min(1,axis)),
      jumpHeld:input.jumpHeld,jump:coop.jumpQueued,down:coop.downQueued,
      skill:coop.pendingSkill,combo:coop.pendingCombo});
    coop.jumpQueued=false;coop.downQueued=false;coop.pendingSkill=false;coop.pendingCombo=false;
  }
}
/* 協力UIボタン */
$('coopBtn').onclick=()=>{SE.click();hostCreateRoom()};
$('hudCoopBtn').onclick=()=>{SE.click();if(coop.mode==='host')openCoopPanel();else hostCreateRoom()};
$('coopCloseBtn').onclick=()=>{SE.click();$('coopOverlay').hidden=true};
$('coopCancelBtn').onclick=()=>{
  SE.click();
  if(coop.mode==='host'){coop.net?.close();coop={...coop,mode:'solo',net:null,taken:{},started:false}}
  $('coopOverlay').hidden=true;updateHud(true);
};
$('coopStartBtn').onclick=()=>{
  SE.click();$('coopOverlay').hidden=true;
  startGame(true);
};
$('copyUrlBtn').onclick=async()=>{
  try{await navigator.clipboard.writeText(inviteUrl());toast('招待リンクをコピーしたよ',1600)}
  catch{$('inviteUrl').select();document.execCommand?.('copy');toast('招待リンクをコピーしたよ',1600)}
};
$('joinReconnect').onclick=()=>{SE.click();coop.ended=false;coop.net.reconnect()};
$('joinTitleBtn').onclick=()=>{SE.click();leaveToTitle()};
/* 招待URLで開いたらゲスト参加 */
{
  const room=new URLSearchParams(location.search).get('room');
  if(room&&validRoom(room))guestJoinRoom(room);
}

window.__skunk={
  get G(){return G},get screen(){return screen},start:()=>startGame(false),
  teleport:x=>{G.x=x;G.y=WORLD.groundY;G.vy=0;G.camX=Math.max(0,x-160)},
  setChar:i=>switchChar(i),skill:()=>useSkill(),jump:()=>pressJump(),
  calm:v=>{if(G.bossActive)addCalm(v,'combo')},
  get coop(){return coop},host:()=>hostCreateRoom(),
  setAxis:v=>{input.dragAxis=v},
  down:()=>pressDown(),switchNext:()=>switchNext(1),
  get buddy(){return G?G.buddy:null},
  audioState:()=>AC?AC.state:'none',
  suspendAudio:()=>AC?AC.suspend():Promise.resolve(),
  resumeAudio:()=>resumeAudio(),
  get bgmMode(){return bgmMode},get bgmPlaying(){return !!bgmTimer},
  get soundHintVisible(){const el=$('soundHint');return !!el&&!el.hidden},
};
