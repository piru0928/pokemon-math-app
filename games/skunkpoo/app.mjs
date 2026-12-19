import {drawAnimal,CHAR_FACE,CHAR_COLOR} from './view.mjs';
import {buildLevel,WORLD,STORY_INTRO,STORY_BOSS,STORY_CLEAR} from './engine.mjs';
import {animals,stages} from './stages.mjs';
import {load,persist} from './save.mjs';
import {bookAnimals} from './book.mjs';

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
    seGain=AC.createGain();seGain.gain.value=.5;seGain.connect(AC.destination);}
  if(AC.state==='suspended')AC.resume();
  return AC;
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
};
const music=$('music');music.volume=.45;
let bgmMode='none';
function setBgm(mode){
  if(bgmMode===mode)return;bgmMode=mode;
  stopBossBgm();
  if(!settings.bgm||mode==='none'){music.pause();return}
  if(mode==='boss'){music.pause();startBossBgm();return}
  music.play().catch(()=>{});
}
function startBossBgm(){
  if(!settings.bgm)return;audio();bossStep=0;
  const bass=[110,110,130.8,98,110,110,164.8,146.8];
  const lead=[440,0,523,0,659,523,440,0,392,0,494,0,587,494,440,0];
  const tick=()=>{
    if(bgmMode!=='boss'||!settings.bgm)return;
    const s=bossStep++;
    if(s%2===0)tone(bass[(s/2)%8],.24,'triangle',.5);
    const l=lead[s%16];if(l)tone(l,.18,'square',.12);
    if(s%4===2)noise(.05,.12,3000);
    bossTimer=setTimeout(tick,215);
  };tick();
}
function stopBossBgm(){if(bossTimer){clearTimeout(bossTimer);bossTimer=null}}

/* ---------- 画面遷移 ---------- */
let screen='title';
const screens=['title','stageSelect','book','upgrade','settings','clear'];
function show(name){
  screen=name;
  screens.forEach(s=>$(s).hidden=s!==name);
  $('hud').hidden=name!=='play';
  if(name==='title'){setBgm('forest');refreshTitle()}
  if(name==='play')setBgm(G.bossActive&&!G.bossCalm?'boss':'forest');
}
function refreshTitle(){
  $('continueBtn').hidden=!(save.cleared.length||save.notes.length||save.points>0);
  $('soundBtn').textContent=settings.bgm||settings.se?'🔊':'🔇';
}
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{SE.click();show(b.dataset.back)});
$('soundBtn').onclick=()=>{audio();SE.click();show('settings');refreshSettings()};
function refreshSettings(){
  $('bgmToggle').textContent=`BGM: ${settings.bgm?'ON':'OFF'}`;
  $('seToggle').textContent=`SE: ${settings.se?'ON':'OFF'}`;
}
$('bgmToggle').onclick=()=>{settings.bgm=!settings.bgm;saveSettings();refreshSettings();
  const m=bgmMode;bgmMode='none';setBgm(settings.bgm?'forest':'none');if(!settings.bgm)bgmMode=m;};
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
function renderBook(){
  $('noteCount').textContent=`📝 ${save.notes.length}/30`;
  $('bookList').innerHTML=bookAnimals.map(a=>`
    <article class="book-card">
      <img src="${a.img}" alt="${a.name}" loading="lazy">
      <h3>${a.char}（${a.name}）</h3>
      <div class="skill-name">わざ：${a.skill}</div>
      <p>${a.body}</p>
      <a class="src" href="${a.src}" target="_blank" rel="noopener">写真：${a.credit} / Wikimedia Commons</a>
    </article>`).join('')+
    `<article class="book-card"><h3>📝 生態メモ ${save.notes.length}/30</h3>
     <p>${save.notes.length?`あつめたメモ：${save.notes.map(n=>'No.'+n).join('、')}`:'ステージでメモを見つけてみよう。全部あつめるとEXステージが開くよ。'}</p></article>`;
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
  dialogQueue=[...lines];dialogDone=done||null;
  $('dialog').hidden=false;nextDialog(true);
}
function nextDialog(first){
  const line=dialogQueue.shift();
  if(!line){$('dialog').hidden=true;const d=dialogDone;dialogDone=null;d&&d();return}
  $('dialogFace').textContent=CHAR_FACE[line.face];
  $('dialogName').textContent=line.name;
  $('dialogText').textContent=line.text;
  $('dialogNext').textContent=dialogQueue.length?'つぎへ ▶':'▶ スタート！';
  if(!first)SE.click();
}
$('dialogNext').onclick=()=>{audio();nextDialog()};

/* トースト */
let toastTimer=null;
function toast(msg,ms=2200){
  const el=$('toast');el.textContent=msg;el.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),ms);
}

/* ---------- ゲーム状態 ---------- */
const SPEED=[305,275,295,245,320];
let G=null;
function newGame(){
  const lv=buildLevel();
  return {
    t:0,level:lv,camX:0,shake:0,hitStop:0,
    char:0,order:[0,1,2,3,4],
    x:180,y:WORLD.groundY,vx:0,vy:0,dir:1,onGround:true,coyote:0,jumpBuf:0,
    hearts:5,invuln:0,hurtT:0,happyT:0,skillT:0,skillCd:0,dashT:0,shieldT:0,
    acorns:0,combo:0,trail:[],particles:[],projectiles:[],floaters:[],
    bridge:false,bridgeAnim:0,rockBroken:false,hiddenShown:false,
    checkpoint:{x:180,y:WORLD.groundY},
    bossActive:false,bossCalm:false,boss:{x:lv.bossX,y:WORLD.groundY,vx:0,vy:0,dir:-1,calm:0,state:'idle',timer:1.6,hurtT:0,happyT:0},
    calmCd:{},introDone:false,bossIntroDone:false,cleared:false,stepT:0,signShown:new Set(),
  };
}
function startGame(withStory){
  audio();G=newGame();show('play');updateHud(true);setBgm('forest');
  if(withStory)dialog(STORY_INTRO,()=>{G.introDone=true;toast('→ すすもう！')});
  else G.introDone=true;
}
$('startBtn').onclick=()=>{SE.click();startGame(true)};
$('continueBtn').onclick=()=>{SE.click();startGame(false)};
$('menuBtn').onclick=()=>{SE.click();setBgm('forest');show('title')};
$('clearTitle').onclick=()=>{SE.click();show('title')};
$('clearAgain').onclick=()=>{SE.click();startGame(false)};

/* なかまアイコン */
const iconsEl=$('charIcons');
iconsEl.innerHTML=animals.map((a,i)=>
  `<button class="char-icon" data-char="${i}" style="background:${CHAR_COLOR[i]}" aria-label="${a[0]}に交代">${CHAR_FACE[i]}</button>`).join('');
iconsEl.querySelectorAll('[data-char]').forEach(b=>b.onclick=()=>switchChar(+b.dataset.char));
function switchChar(i){
  if(!G||screen!=='play'||G.char===i)return;
  G.char=i;G.order=[i,...G.order.filter(c=>c!==i)];
  SE.switch();burst(G.x,G.y-30,'#ffe45e',10,140);
  toast(`${animals[i][0]}！ ${animals[i][4]}`,1400);updateHud(true);
}
function updateHud(force){
  if(!G)return;
  $('hearts').textContent='❤️'.repeat(Math.max(0,G.hearts))+'🖤'.repeat(Math.max(0,5-G.hearts));
  $('acornCount').textContent=`🌰 ${G.acorns}　📝 ${save.notes.length}/3`;
  iconsEl.querySelectorAll('.char-icon').forEach((el,i)=>el.classList.toggle('active',i===G.char));
  $('skillBtn').textContent='わざ！';
  $('comboBtn').hidden=G.combo<100;
  $('bossHud').hidden=!G.bossActive;
  if(G.bossActive){
    $('calmFill').style.width=G.boss.calm+'%';
    $('bossMood').textContent=G.bossCalm?'😊 なかよし':G.boss.calm>66?'🥺 だいぶ落ち着いた':G.boss.calm>33?'😟 すこし落ち着いた':'😡 おびえてる';
  }
}

/* ---------- 入力 ---------- */
const input={axis:0,left:false,right:false,jumpHeld:false,dragAxis:0};
let pointer=null;
canvas.addEventListener('pointerdown',e=>{
  audio();
  if(screen!=='play')return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false,jumped:false};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!pointer||e.pointerId!==pointer.id)return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  if(Math.abs(dx)>14||Math.abs(dy)>14)pointer.moved=true;
  input.dragAxis=Math.max(-1,Math.min(1,dx/55));
  if(dy<-42&&!pointer.jumped){pointer.jumped=true;pressJump()}
});
function pointerEnd(e){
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
$('skillBtn').addEventListener('pointerdown',e=>{e.preventDefault();audio();useSkill()});
$('comboBtn').addEventListener('pointerdown',e=>{e.preventDefault();audio();useCombo()});
const keys={};
addEventListener('keydown',e=>{
  if(e.repeat)return;keys[e.code]=true;audio();
  if(screen!=='play')return;
  if(e.code==='Space'||e.code==='ArrowUp')pressJump();
  if(e.code==='KeyX')useSkill();
  if(e.code==='KeyC')switchChar(G.order[1]);
  if(e.code==='KeyV')useCombo();
});
addEventListener('keyup',e=>{keys[e.code]=false;
  if(e.code==='Space'||e.code==='ArrowUp')input.jumpHeld=false});
function pressJump(){input.jumpHeld=true;if(G)G.jumpBuf=.14}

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
function useSkill(){
  if(!G||screen!=='play'||!$('dialog').hidden||G.skillCd>0||G.cleared)return;
  const lv=save.levels[G.char];
  G.skillT=.55;G.skillCd=.55;
  const bx=G.x+G.dir*34,by=G.y-34;
  if(G.char===0){ // くさくさスモーク
    SE.smoke();toast('くさくさスモーク！',1100);
    G.projectiles.push({kind:'smoke',x:bx,y:by,vx:G.dir*330,vy:-30,life:1.1,r:26+lv*6});
    for(let i=0;i<16;i++)G.particles.push({x:bx,y:by,vx:G.dir*(120+Math.random()*220),vy:(Math.random()-.5)*140,
      life:.8,max:.8,color:i%2?'rgba(150,220,120,.85)':'rgba(90,160,80,.85)',size:12+Math.random()*14});
  }else if(G.char===1){ // まんまるシールド
    SE.shield();G.shieldT=1.6+lv*.4;G.invuln=Math.max(G.invuln,G.shieldT);
    toast('トゲトゲまんまるシールド！',1100);burst(G.x,G.y-30,'#e8dcc8',12,160);
  }else if(G.char===2){ // ダムビルド / 水しぶき
    const r=G.level.river;
    if(!G.bridge&&G.x>r.x-260&&G.x<r.x+r.w+160){
      G.bridge=true;SE.bridge();toast('じゃぶじゃぶダムビルド！ 橋ができた！',2000);
      G.level.solids.push({x:r.x-10,y:552,w:r.w+20,h:26,kind:'bridge'});
      for(let i=0;i<8;i++)setTimeout(()=>{if(G)dust(r.x+40+i*48,556,4)},i*110);
      G.combo=Math.min(100,G.combo+15);
    }else{
      SE.splash();toast('じゃぶじゃぶダムビルド！',1100);
      G.projectiles.push({kind:'splash',x:bx,y:by,vx:G.dir*400,vy:-260,life:1,r:18+lv*4,grav:900});
      burst(bx,by,'#7fd4ff',14,220);
    }
  }else if(G.char===3){ // 甲羅アタック
    SE.spin();G.dashT=.62;G.vx=G.dir*(520+lv*60);G.invuln=Math.max(G.invuln,.7);
    toast('ぐるぐる甲羅アタック！',1100);dust(G.x,G.y,10);
  }else{ // エコーソナー
    SE.sonar();toast('ピピッとエコーソナー！',1100);
    G.projectiles.push({kind:'sonar',x:G.x,y:G.y-40,vx:0,vy:0,life:.8,r:20,maxR:300+lv*70});
    const note=G.level.notes.find(n=>n.hidden&&!n.got);
    if(note&&Math.abs(note.x-G.x)<560&&!G.hiddenShown){
      G.hiddenShown=true;SE.note();toast('✨ かくれた生態メモを発見！',2200);
      burst(note.x,note.y,'#ffe45e',20,200);
    }
  }
  updateHud();
}
function useCombo(){
  if(!G||G.combo<100||screen!=='play')return;
  G.combo=0;SE.combo();G.shake=.5;G.hitStop=.12;
  toast('みんなでドッカン！なかよしスペシャル！',2000);
  ['#ffe45e','#ff9ecb','#7fd4ff','#a8e063'].forEach((col,i)=>burst(G.x,G.y-60,col,22,380,1,7));
  G.level.enemies.forEach(e=>{if(e.alive&&Math.abs(e.x-G.x)<520){e.alive=false;burst(e.x,e.y,'#fff',16,260)}});
  if(G.bossActive&&!G.bossCalm)addCalm(25,'combo');
  G.hearts=Math.min(5,G.hearts+1);heartsFx(G.x,G.y-70,8);updateHud();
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
function hurt(fromX){
  if(G.invuln>0||G.shieldT>0||G.cleared)return;
  G.hearts--;G.invuln=1.3;G.hurtT=.6;G.vx=(G.x<fromX?-1:1)*300;G.vy=-380;G.shake=.35;
  SE.hurt();burst(G.x,G.y-34,'#ff8a8a',12,220);updateHud();
  if(G.hearts<=0){
    toast('つかれちゃった… チェックポイントから再開！',2400);
    G.hearts=5;respawn();
  }
}
function respawn(){
  G.x=G.checkpoint.x;G.y=G.checkpoint.y;G.vx=0;G.vy=0;G.trail=[];
  burst(G.x,G.y-30,'#fff',16,200);
}

/* ---------- 更新 ---------- */
function solids(){return G.level.solids}
function update(dt){
  if(screen!=='play'||!G||!$('dialog').hidden)return;
  if(G.hitStop>0){G.hitStop-=dt;return}
  G.t+=dt;
  const axis=(input.right||keys.ArrowRight?1:0)-(input.left||keys.ArrowLeft?1:0)+input.dragAxis;
  const ax=Math.max(-1,Math.min(1,axis));
  const maxSp=SPEED[G.char]*(G.dashT>0?1.9:1);
  if(G.dashT<=0){
    if(ax!==0){G.vx+=ax*2600*dt;G.dir=ax>0?1:-1}
    else G.vx*=Math.pow(G.onGround?0.0001:0.12,dt);
    G.vx=Math.max(-maxSp,Math.min(maxSp,G.vx));
  }
  // ジャンプ
  G.coyote=G.onGround?.12:Math.max(0,G.coyote-dt);
  G.jumpBuf=Math.max(0,G.jumpBuf-dt);
  const bat=G.char===4;
  if(G.jumpBuf>0&&(G.coyote>0||bat)){
    if(bat&&!G.onGround){G.vy=-430;SE.jump();dust(G.x,G.y,3)}
    else{G.vy=-(960+save.levels[G.char]*25);SE.jump();dust(G.x,G.y,7);
      G.vx+=ax*60;}
    G.jumpBuf=0;G.coyote=0;G.onGround=false;
  }
  const grav=bat&&input.jumpHeld&&G.vy>0?900:2250;
  G.vy+=grav*dt;
  if(!input.jumpHeld&&G.vy<-420&&!bat)G.vy+=2600*dt; // ジャンプカット
  G.vy=Math.min(G.vy,bat?420:1150);
  const prevY=G.y,prevX=G.x;
  G.x+=G.vx*dt;G.y+=G.vy*dt;
  G.x=Math.max(40,Math.min(WORLD.w-40,G.x));
  if(G.bossActive&&!G.bossCalm)G.x=Math.max(G.level.arenaX+30,Math.min(5480,G.x));
  // 当たり判定
  const wasGround=G.onGround;G.onGround=false;
  for(const s of solids()){
    if(s.kind==='rock'&&G.rockBroken)continue;
    const overlapX=G.x+17>s.x&&G.x-17<s.x+s.w;
    if(!overlapX)continue;
    if(G.vy>=0&&prevY<=s.y+14&&G.y>=s.y){
      if(!wasGround&&G.vy>520){dust(G.x,s.y,9);G.shake=Math.max(G.shake,.12)}
      G.y=s.y;G.vy=0;G.onGround=true;
    }else if(s.kind==='rock'||s.kind==='ground'){
      // 横からぶつかる（岩・段差）
      if(G.y>s.y+16&&G.y-46<s.y+s.h){
        if(s.kind==='rock'&&G.char===3&&G.dashT>0){breakRock(s)}
        else if(prevX+17<=s.x+4){G.x=s.x-17;if(G.dashT>0)G.vx=0}
        else if(prevX-17>=s.x+s.w-4){G.x=s.x+s.w+17;if(G.dashT>0)G.vx=0}
      }
    }
  }
  // 落下（谷・川）
  const river=G.level.river;
  const inRiver=G.x>river.x&&G.x<river.x+river.w&&!G.bridge;
  if(G.y>(inRiver?river.y+26:WORLD.h+40)){
    SE.splash();G.hearts--;updateHud();
    toast(inRiver?'川に落ちちゃった！ビーバーで橋をかけよう':'落ちちゃった！',2000);
    if(G.hearts<=0)G.hearts=5;
    respawn();return;
  }
  // トゲ
  const thornImmune=[1,3,4].includes(G.char)||G.dashT>0||G.shieldT>0;
  if(G.onGround&&!thornImmune&&G.level.thorns.some(t=>G.x>t.x&&G.x<t.x+t.w))hurt(G.x+G.dir*40);
  // 足音・土煙
  if(G.onGround&&Math.abs(G.vx)>150){
    G.stepT-=dt;
    if(G.stepT<=0){G.stepT=.24;SE.step();dust(G.x-G.dir*14,G.y,2)}
  }
  // タイマー類
  G.invuln=Math.max(0,G.invuln-dt);G.hurtT=Math.max(0,G.hurtT-dt);
  G.happyT=Math.max(0,G.happyT-dt);G.skillT=Math.max(0,G.skillT-dt);
  G.skillCd=Math.max(0,G.skillCd-dt);G.dashT=Math.max(0,G.dashT-dt);
  G.shieldT=Math.max(0,G.shieldT-dt);G.shake=Math.max(0,G.shake-dt);
  if(G.bridge)G.bridgeAnim=Math.min(1,G.bridgeAnim+dt*1.4);
  // 仲間の追従トレイル
  G.trail.unshift({x:G.x,y:G.y,dir:G.dir,air:!G.onGround});
  if(G.trail.length>90)G.trail.pop();
  // 看板
  for(const s of G.level.signs){
    if(Math.abs(G.x-s.x)<60&&!G.signShown.has(s.x)){G.signShown.add(s.x);toast(s.text,2800)}
  }
  // チェックポイント
  for(const cp of G.level.checkpoints){
    if(!cp.hit&&G.x>cp.x){cp.hit=true;G.checkpoint={x:cp.x,y:WORLD.groundY};
      SE.checkpoint();toast('🚩 チェックポイント！',1500);burst(cp.x,WORLD.groundY-70,'#ffe45e',14,220)}
  }
  // どんぐり
  for(const a of G.level.acorns){
    if(!a.got&&Math.abs(a.x-G.x)<34&&Math.abs(a.y-(G.y-30))<52){
      a.got=true;G.acorns++;G.combo=Math.min(100,G.combo+8);SE.acorn();
      burst(a.x,a.y,'#ffcf6e',8,150);updateHud();
    }
  }
  // 生態メモ
  for(const n of G.level.notes){
    if(n.got||(n.hidden&&!G.hiddenShown))continue;
    if(Math.abs(n.x-G.x)<40&&Math.abs(n.y-(G.y-34))<64){
      n.got=true;SE.note();burst(n.x,n.y,'#ffe45e',22,260);
      if(!save.notes.includes(n.id)){save.notes.push(n.id);save.points+=1;persist(save)}
      dialog([{face:G.char,name:`📝 生態メモ「${n.title}」`,text:n.body}],()=>updateHud());
      updateHud();
    }
  }
  updateEnemies(dt);updateProjectiles(dt);updateBoss(dt);
  // パーティクル
  for(const p of G.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=380*dt}
  G.particles=G.particles.filter(p=>p.life>0);
  for(const f of G.floaters){f.life-=dt;f.y-=42*dt}
  G.floaters=G.floaters.filter(f=>f.life>0);
  // ボス開始
  if(!G.bossActive&&G.x>G.level.arenaX){
    G.bossActive=true;setBgm('boss');G.shake=.5;SE.bossHit();
    dialog(STORY_BOSS,()=>toast('技で「おちつき」を100%に！',2600));
    updateHud();
  }
  // ゴール
  if(G.bossCalm&&!G.cleared&&G.x>G.level.goalX)clearStage();
  // カメラ
  const targetX=Math.max(0,Math.min(WORLD.w-viewW,G.x-viewW*.38));
  G.camX+=(targetX-G.camX)*Math.min(1,dt*7);
}
function breakRock(s){
  G.rockBroken=true;G.shake=.6;G.hitStop=.1;SE.rock();
  burst(s.x+32,s.y+80,'#b8a888',30,360,1,9);
  toast('岩がくずれた！道が開いた！',2000);G.combo=Math.min(100,G.combo+15);updateHud();
}
function updateEnemies(dt){
  for(const e of G.level.enemies){
    if(!e.alive)continue;
    e.t+=dt;
    e.x=e.baseX+Math.sin(e.t*.9)*e.range;
    e.y=(e.kind==='crow'?470:430)+Math.sin(e.t*3.2)*26;
    const dx=G.x-e.x,dy=(G.y-30)-e.y;
    if(Math.abs(dx)<40&&Math.abs(dy)<44){
      if(G.vy>140&&G.y-46<e.y){ // 踏みつけ
        e.alive=false;G.vy=input.jumpHeld?-980:-640;SE.stomp();G.hitStop=.05;
        burst(e.x,e.y,'#fff',16,260);floater(e.x,e.y-30,'ぽよん！','#ffe45e');
        G.combo=Math.min(100,G.combo+10);updateHud();
      }else if(G.dashT>0||G.shieldT>0){
        e.alive=false;SE.stomp();burst(e.x,e.y,'#fff',16,260);
      }else hurt(e.x);
    }
  }
}
function updateProjectiles(dt){
  for(const p of G.projectiles){
    p.life-=dt;
    if(p.kind==='sonar'){p.r+=(p.maxR-p.r)*dt*7}
    else{p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.grav)p.vy+=p.grav*dt}
    // 敵に当たる
    for(const e of G.level.enemies){
      if(e.alive&&p.kind!=='sonar'&&Math.hypot(e.x-p.x,e.y-p.y)<p.r+22){
        e.alive=false;p.life=0;SE.stomp();burst(e.x,e.y,'#c8f0b0',16,260);
        floater(e.x,e.y-30,'くさ〜い！','#a8e063');
      }
    }
    // ボスに当たる
    const b=G.boss;
    if(G.bossActive&&!G.bossCalm&&p.kind!=='bossAcorn'){
      const d=Math.hypot(b.x-p.x,(b.y-55)-p.y);
      if(p.kind==='sonar'&&d<p.r&&p.r>60){addCalm(12,'sonar');p.life=Math.min(p.life,.15)}
      else if(p.kind==='smoke'&&d<p.r+44){addCalm(18,'smoke');p.life=0}
      else if(p.kind==='splash'&&d<p.r+44){addCalm(12,'splash');p.life=0;burst(p.x,p.y,'#7fd4ff',16,260)}
    }
    if(p.kind==='bossAcorn'){
      p.vy+=1500*dt;
      if(Math.abs(p.x-G.x)<30&&Math.abs(p.y-(G.y-30))<46){p.life=0;hurt(p.x)}
      if(p.y>WORLD.groundY){p.life=0;dust(p.x,WORLD.groundY,4)}
    }
  }
  G.projectiles=G.projectiles.filter(p=>p.life>0);
}
function updateBoss(dt){
  const b=G.boss;
  if(!G.bossActive)return;
  b.hurtT=Math.max(0,b.hurtT-dt);b.happyT=Math.max(0,b.happyT-dt);
  b.dir=G.x<b.x?-1:1;
  if(G.bossCalm){b.x+=(G.level.goalX-120-b.x)*dt*.8;return}
  b.timer-=dt;
  if(b.state==='idle'){
    b.x+=Math.sin(G.t*1.4)*22*dt;
    if(b.timer<=0){
      const dist=Math.abs(G.x-b.x);
      if(dist<330&&Math.random()<.55){b.state='telegraph';b.timer=.65;SE.throw()}
      else{b.state='throw';b.timer=.5}
    }
  }else if(b.state==='throw'){
    if(b.timer<=0){
      const dx=G.x-b.x;
      G.projectiles.push({kind:'bossAcorn',x:b.x+b.dir*40,y:b.y-96,vx:dx*.85,vy:-560,life:2.4,r:13});
      SE.throw();b.state='idle';b.timer=1.5-Math.min(.6,b.calm/160);
    }
  }else if(b.state==='telegraph'){
    if(b.timer<=0){b.state='charge';b.timer=.85;b.vx=b.dir*560;SE.bossHit()}
  }else if(b.state==='charge'){
    b.x+=b.vx*dt;dust(b.x,b.y,2);
    if(Math.abs(b.x-G.x)<58&&Math.abs((G.y)-(b.y))<70){
      if(G.shieldT>0){addCalm(20,'shield');b.vx*=-.4;b.state='stunned';b.timer=1.1;G.shake=.4}
      else if(G.dashT>0){addCalm(15,'spin');b.state='stunned';b.timer=1.1}
      else{hurt(b.x);b.state='idle';b.timer=1.2}
    }
    if(b.timer<=0){b.state='idle';b.timer=1.3}
  }else if(b.state==='stunned'){
    if(b.timer<=0){b.state='idle';b.timer=1.1}
  }
  b.x=Math.max(G.level.arenaX+90,Math.min(5450,b.x));
  // 踏みつけ・甲羅で落ち着かせる
  if(Math.abs(b.x-G.x)<62&&G.vy>160&&G.y-50<b.y-70){
    G.vy=input.jumpHeld?-980:-660;SE.stomp();addCalm(10,'stomp');
  }else if(G.dashT>0&&Math.abs(b.x-G.x)<66&&Math.abs(G.y-b.y)<76){
    addCalm(15,'spin');
  }
}
function clearStage(){
  G.cleared=true;SE.clear();setBgm('forest');
  const first=!save.cleared.includes('1');
  if(first){save.cleared.push('1');save.points+=3}
  const bonus=Math.floor(G.acorns/10);
  if(bonus)save.points+=bonus;
  persist(save);
  for(let i=0;i<5;i++)setTimeout(()=>G&&burst(G.x+(Math.random()-.5)*260,G.y-160-Math.random()*120,
    ['#ffe45e','#ff9ecb','#7fd4ff','#a8e063'][i%4],26,340,1.2,7),i*220);
  $('clearText').textContent='アライグマと友達になって、森を抜けた！巨木への旅はまだまだ続くよ。';
  $('clearStats').innerHTML=`<span>🌰 ${G.acorns}</span><span>📝 ${save.notes.length}/30</span><span>⭐ +${(first?3:0)+bonus}pt</span>`;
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
    if(s.kind==='rock'&&G.rockBroken)continue;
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
  // トゲ茂み
  for(const th of lv.thorns){
    const x=sx(th.x),y=sy(WORLD.groundY);
    if(x+th.w<-30||x>viewW+30)continue;
    for(let bx=0;bx<th.w;bx+=30){
      ctx.fillStyle='#3f6b34';
      ctx.beginPath();ctx.arc(x+bx+15,y-12,19,Math.PI,0);ctx.fill();
      ctx.strokeStyle='#2c4d24';ctx.lineWidth=3;ctx.lineCap='round';
      for(let sp=0;sp<5;sp++){const a=Math.PI*(.15+sp*.18);
        ctx.beginPath();ctx.moveTo(x+bx+15+Math.cos(a)*10,y-12-Math.sin(a)*8);
        ctx.lineTo(x+bx+15+Math.cos(a)*24,y-12-Math.sin(a)*24);ctx.stroke();}
      ctx.fillStyle='#e84a6b';
      ctx.beginPath();ctx.arc(x+bx+8,y-22,3.6,0,7);ctx.arc(x+bx+22,y-16,3.6,0,7);ctx.fill();
    }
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
      sign(x+10,y-196,G.bossCalm?'ゴール！':'ボスを落ち着かせよう');
    }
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
    if(n.got||(n.hidden&&!G.hiddenShown))continue;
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
    ctx.fillStyle='#4a5068';ctx.beginPath();ctx.ellipse(0,0,21,14,0,0,7);ctx.fill();
    ctx.fillStyle='#6a7290';ctx.beginPath();ctx.ellipse(4,5,13,8,0,0,7);ctx.fill();
    ctx.beginPath();ctx.arc(17,-9,10,0,7);ctx.fillStyle='#4a5068';ctx.fill();
    ctx.fillStyle='#ffb84d';ctx.beginPath();ctx.moveTo(25,-11);ctx.lineTo(38,-7);ctx.lineTo(25,-4);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(19,-11,4.4,0,7);ctx.fill();
    ctx.fillStyle='#26221f';ctx.beginPath();ctx.arc(20,-11,2.4,0,7);ctx.fill();
    ctx.strokeStyle='#26221f';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(13,-17);ctx.lineTo(22,-14);ctx.stroke();
  }else{ // ハチ
    const flap=Math.sin(t*42+e.t)*.5;
    ctx.fillStyle='rgba(220,240,255,.85)';
    ctx.save();ctx.rotate(-.5-flap);ctx.beginPath();ctx.ellipse(-4,-16,15,7,-.6,0,7);ctx.fill();ctx.restore();
    ctx.save();ctx.rotate(.3+flap);ctx.beginPath();ctx.ellipse(8,-16,13,6,.5,0,7);ctx.fill();ctx.restore();
    ctx.fillStyle='#ffcf3d';ctx.beginPath();ctx.ellipse(0,0,19,14,0,0,7);ctx.fill();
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
  G.level.enemies.forEach(e=>e.alive&&drawEnemy(e,sx,sy,t));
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
  // 仲間（後ろから）
  const followers=G.order.slice(1);
  [...followers].reverse().forEach((type,ri)=>{
    const i=followers.length-ri;
    const p=G.trail[Math.min(G.trail.length-1,i*15)]||{x:G.x-i*44,y:G.y,dir:G.dir,air:false};
    const fx=sx(p.x),fy=sy(p.y)+Math.abs(Math.sin(t*9+i*1.7))*-7;
    ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(fx,sy(p.y)+3,24,6,0,0,7);ctx.fill();
    drawAnimal(ctx,type,fx,fy,{t:t+i,dir:p.dir,scale:.82,run:Math.abs(G.vx)>40?.8:.15,air:p.air,happy:G.happyT>0});
  });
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
    hurt:G.hurtT>0,happy:G.happyT>0,skill:G.skillT>0});
  // 名前
  sign(px,py-104,animals[G.char][0]);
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
      ctx.strokeStyle=`rgba(140,230,255,${Math.max(0,p.life)})`;ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(x,y,p.r,0,7);ctx.stroke();
      ctx.strokeStyle=`rgba(140,230,255,${Math.max(0,p.life*.6)})`;
      ctx.beginPath();ctx.arc(x,y,p.r*.66,0,7);ctx.stroke();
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
  const {sx,sy}=drawScene(camX,t,false);
  // 地面
  const gy=viewH*.505;
  ctx.fillStyle='#75502f';ctx.fillRect(0,gy,viewW,viewH-gy+40);
  ctx.fillStyle='#6db84f';rr(-4,gy-8,viewW+8,26,12);ctx.fill();
  ctx.fillStyle='#8fd45f';rr(-4,gy-8,viewW+8,13,7);ctx.fill();
  for(let gx=0;gx<viewW;gx+=46){
    const px=gx-((camX*1.6)%46);
    ctx.strokeStyle='#4e9a3a';ctx.lineWidth=2.4;
    for(let b=-1;b<=1;b++){ctx.beginPath();ctx.moveTo(px+b*4,gy-6);
      ctx.quadraticCurveTo(px+b*6,gy-16,px+b*9,gy-20);ctx.stroke()}
    if(gx%184===0){ctx.fillStyle='#ff9ecb';
      for(let p=0;p<5;p++){const a=p/5*Math.PI*2;
        ctx.beginPath();ctx.arc(px+16+Math.cos(a)*4.6,gy-15+Math.sin(a)*4.6,3.4,0,7);ctx.fill()}
      ctx.fillStyle='#ffb84d';ctx.beginPath();ctx.arc(px+16,gy-15,3,0,7);ctx.fill();}
  }
  // 5匹が元気に走る
  const baseY=gy-2;
  for(let i=4;i>=0;i--){
    const x=viewW*.5+70-i*58+Math.sin(t*2+i)*4;
    const y=baseY-Math.abs(Math.sin(t*7+i*1.3))*(i===4?26:12);
    ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(x,baseY+3,26,6,0,0,7);ctx.fill();
    drawAnimal(ctx,i,x,y,{t:t+i*1.3,dir:1,scale:i===0?1.15:.95,run:1,air:i===4,happy:true});
  }
}

/* ---------- メインループ ---------- */
let last=performance.now(),titleT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.033,(now-last)/1000);last=now;
  ctx.setTransform(DPR*scale,0,0,DPR*scale,0,0);
  if(screen==='play'&&G){update(dt);drawGame(G.t)}
  else{titleT+=dt;drawTitleScene(titleT)}
}
requestAnimationFrame(frame);
refreshTitle();
document.addEventListener('pointerdown',()=>{audio();
  if(screen==='title'&&settings.bgm&&bgmMode==='forest')music.play().catch(()=>{});
},{once:false});
window.__skunk={
  get G(){return G},get screen(){return screen},start:()=>startGame(false),
  teleport:x=>{G.x=x;G.y=WORLD.groundY;G.vy=0;G.camX=Math.max(0,x-160)},
  setChar:i=>switchChar(i),skill:()=>useSkill(),jump:()=>pressJump(),
  calm:v=>{if(G.bossActive)addCalm(v,'combo')},
};
