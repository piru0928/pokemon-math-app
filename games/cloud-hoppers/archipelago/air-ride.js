// きらりんエアライド: 本編と同じ投影メッシュ・テーマ色で空島を一周するレース（オリジナル）
import {drawHeroModel} from './actors.js?v=47'
// コースは閉じた周回路。プレイヤーはコース沿いの距離 s と横位置 lat で進むので迷わない。
import {pauseMusic,playMiniMusic} from './sound.js?v=49'
const $=id=>document.getElementById(id)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const lerp=(a,b,t)=>a+(b-a)*t
const TAU=Math.PI*2
const LAPS=2,ROAD_HALF=150,GRASS_HALF=305,MAX_SPEED=640
const THEME={sky:['#73bebb','#ebefbb'],land:'#5aab74',side:'#4c7059',tint:'#77c99b'}

// ---- コース（空島をぐるっと一周） ----
const CONTROL=[[0,-980],[540,-850],[900,-450],[860,80],[540,450],[580,880],[120,1050],
  [-400,900],[-800,540],[-730,40],[-910,-440],[-500,-860]]
function buildCourse(){
  const pts=[],N=CONTROL.length,per=24
  for(let i=0;i<N;i++){
    const p0=CONTROL[(i+N-1)%N],p1=CONTROL[i],p2=CONTROL[(i+1)%N],p3=CONTROL[(i+2)%N]
    for(let j=0;j<per;j++){const t=j/per,t2=t*t,t3=t2*t
      const f=(a,b,c,d)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)
      pts.push({x:f(p0[0],p1[0],p2[0],p3[0]),z:f(p0[1],p1[1],p2[1],p3[1])})}
  }
  let len=0
  pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length]
    p.s=len;len+=Math.hypot(q.x-p.x,q.z-p.z)})
  pts.forEach((p,i)=>{const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length]
    let tx=b.x-a.x,tz=b.z-a.z;const m=Math.hypot(tx,tz)||1;tx/=m;tz/=m
    p.tx=tx;p.tz=tz;p.nx=tz;p.nz=-tx // 法線（右手側）
    p.ang=Math.atan2(tx,tz)})
  pts.forEach((p,i)=>{const b=pts[(i+4)%pts.length]
    let d=b.ang-p.ang;while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU
    p.curve=d}) // 正=右カーブ
  return{pts,len}
}
const COURSE=buildCourse(),TRACK_LEN=COURSE.len
function at(s,lat=0,y=0){
  const pts=COURSE.pts
  let d=((s%TRACK_LEN)+TRACK_LEN)%TRACK_LEN
  let lo=0,hi=pts.length-1
  while(lo<hi){const mid=(lo+hi+1)>>1;if(pts[mid].s<=d)lo=mid;else hi=mid-1}
  const p=pts[lo],q=pts[(lo+1)%pts.length]
  const segLen=((q.s-p.s)+TRACK_LEN)%TRACK_LEN||1,t=(d-p.s)/segLen
  const x=lerp(p.x,q.x,t),z=lerp(p.z,q.z,t)
  let tx=lerp(p.tx,q.tx,t),tz=lerp(p.tz,q.tz,t);const m=Math.hypot(tx,tz)||1;tx/=m;tz/=m
  return{x:x+tz*lat*ROAD_HALF,z:z-tx*lat*ROAD_HALF,y,tx,tz,curve:lerp(p.curve,q.curve,t),idx:lo}
}
// アイテム配置（s はコース全長に対する割合）
const ITEMS=[]
for(let i=0;i<14;i++)ITEMS.push({type:'star',s:(i+.5)/14*TRACK_LEN,lat:[-.55,0,.55][i%3],taken:false})
for(let i=0;i<4;i++)ITEMS.push({type:'boost',s:(i+.22)/4*TRACK_LEN,lat:0,taken:false})
for(let i=0;i<3;i++)ITEMS.push({type:'ramp',s:(i+.62)/3*TRACK_LEN,lat:[-.4,.4,0][i],taken:false})
for(let i=0;i<5;i++)ITEMS.push({type:'rock',s:(i+.38)/5*TRACK_LEN,lat:[-.6,.15,.65,-.2,.5][i],baseLat:[-.6,.15,.65,-.2,.5][i],taken:false})
// 取れるアイテムカプセル（ターボ／バリア／ライバルスロー）
const CAPSULES=[{kind:'turbo',label:'ターボ！',icon:'⚡',color:'#ffd93d'},
  {kind:'shield',label:'バリア！',icon:'🫧',color:'#8fd8ff'},
  {kind:'slow',label:'ライバル スロー！',icon:'🐌',color:'#c3b2ff'}]
for(let i=0;i<9;i++)ITEMS.push({type:'capsule',kind:i%3,s:(i+.72)/9*TRACK_LEN,lat:[-.45,.45,0][i%3],taken:false})
// コピー能力（オリジナル）: 敵キャラに触れるとコピー、短タップで攻撃
const ABILITIES={
  fire:{label:'ほのお',icon:'🔥',color:'#ff7a45'},
  ice:{label:'こおり',icon:'❄️',color:'#8fd8ff'},
  bolt:{label:'でんき',icon:'⚡',color:'#ffe066'},
  sword:{label:'けん',icon:'🗡️',color:'#c3f8e0'},
  bomb:{label:'ボム',icon:'💣',color:'#b8a7e8'},
}
const ENEMY_KINDS=Object.keys(ABILITIES)
const ENEMIES=[]
for(let i=0;i<10;i++)ENEMIES.push({kind:ENEMY_KINDS[i%5],s:(i+.35)/10*TRACK_LEN,lat:[-.5,.45,0,-.35,.55][i%5],taken:0})
// マシン（性能差）: top=最高速, accel=加速, handling=曲がりやすさ, glide=滑空性能
const MACHINES=[
  {id:'star',name:'ほしマシン',icon:'⭐',color:'#ffd93d',top:1,accel:1,handling:1,glide:1,desc:'バランス型'},
  {id:'rocket',name:'ロケット号',icon:'🚀',color:'#ff8fa3',top:1.14,accel:.8,handling:.68,glide:.8,desc:'速いが曲がりにくい'},
  {id:'wing',name:'つばさ号',icon:'🪽',color:'#8fd8ff',top:.94,accel:.95,handling:1.05,glide:1.65,desc:'滑空が得意'},
  {id:'dash',name:'ダッシュ号',icon:'💨',color:'#7fd08a',top:.97,accel:1.55,handling:1.25,glide:.9,desc:'加速と小回り'},
]
// コース上の乗り換えパッド（乗るとそのマシンに変わる）
const PADS=[]
for(let i=0;i<4;i++)PADS.push({machine:i,s:(i+.55)/4*TRACK_LEN,lat:[.6,-.6,.55,-.55][i]})
// 空中リング（滑空でくぐるとブースト）
const RINGS=[]
for(let i=0;i<3;i++)RINGS.push({s:(i+.68)/3*TRACK_LEN,lat:[-.3,.3,0][i],y:150})
// 近道レーン（虹色の橋。外側を走ると速く進めるが細い）
const SHORTCUT={from:.30,to:.42,lat:.78}
const DECOR=[]
for(let i=0;i<46;i++)DECOR.push({s:i/46*TRACK_LEN+40,lat:(i%2?1:-1)*(1.38+(i%3)*.22),kind:i%5===4?'flower':'tree',seed:i*1.7})
// ---- 音（オリジナル作曲・Web Audio生成） ----
const AudioFX={
  ctx:null,master:null,muted:false,bgmTimer:null,step:0,nextT:0,engine:null,wind:null,
  ensure(){if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return
    this.ctx=new C();const comp=this.ctx.createDynamicsCompressor();comp.connect(this.ctx.destination)
    this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.9;this.master.connect(comp)},
  tone(f,at,dur,vol=.12,type='triangle',slide=0){if(!this.ctx)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain()
    o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),at+dur)
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+dur)
    o.connect(g);g.connect(this.master);o.start(at);o.stop(at+dur+.05)},
  noise(at,dur,vol=.2,freq=1200,type='bandpass'){if(!this.ctx)return;const c=this.ctx,len=c.sampleRate*dur,
    buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)
    const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq
    const g=c.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(this.master);s.start(at)},
  beep(go){this.ensure();if(!this.ctx)return;const t=this.ctx.currentTime
    if(go){this.noise(t,.28,.5,2600,'highpass');this.tone(150,t,.3,.35,'sine',-90);this.tone(880,t,.5,.14,'square')}
    else this.tone(440,t,.22,.16,'square')},
  se(name){this.ensure();if(!this.ctx)return;const t=this.ctx.currentTime
    if(name==='star'){[1318,1760,2217].forEach((f,i)=>this.tone(f,t+i*.05,.22,.1,'sine'))}
    else if(name==='boost'){this.noise(t,.5,.22,900);this.tone(300,t,.5,.12,'sawtooth',700)}
    else if(name==='crash'){this.noise(t,.3,.35,300,'lowpass');this.tone(110,t,.3,.25,'sine',-50)}
    else if(name==='jump'){this.tone(420,t,.35,.12,'sine',520)}
    else if(name==='lap'){[784,1046,1318].forEach((f,i)=>this.tone(f,t+i*.09,.3,.12))}
    else if(name==='item'){[1046,1318,1568,2093].forEach((f,i)=>this.tone(f,t+i*.06,.3,.11,'sine'))}
    else if(name==='shield'){this.tone(660,t,.4,.1,'sine',440);this.tone(990,t+.08,.4,.07,'sine',330)}
    else if(name==='slow'){this.tone(880,t,.55,.1,'triangle',-520)}
    else if(name==='charge'){this.tone(520,t,.3,.07,'sine',380)}
    else if(name==='copy'){[784,1046,1318,1760].forEach((f,i)=>this.tone(f,t+i*.05,.25,.1,'sine'))}
    else if(name==='fire'){this.noise(t,.35,.2,700)}
    else if(name==='ice'){this.tone(1568,t,.3,.1,'sine',-700)}
    else if(name==='bolt'){this.noise(t,.18,.22,3200,'highpass');this.tone(1175,t,.2,.09,'square',-500)}
    else if(name==='sword'){this.noise(t,.16,.18,2400,'bandpass')}
    else if(name==='bomb'){this.noise(t,.45,.32,220,'lowpass');this.tone(90,t,.4,.25,'sine',-40)}
    else if(name==='swap'){[659,880,1175].forEach((f,i)=>this.tone(f,t+i*.06,.25,.1))}
    else if(name==='ring'){[1318,1760,2093].forEach((f,i)=>this.tone(f,t+i*.05,.3,.1,'sine'))}
    else if(name==='goal'){[523,659,784,1046,784,1046,1318].forEach((f,i)=>this.tone(f,t+i*.13,.45,.14))}},
  startBgm(){this.ensure();if(!this.ctx||this.bgmTimer)return;this.step=0;this.nextT=this.ctx.currentTime+.06
    const mel=[659,784,880,784,1046,880,784,659,587,659,784,659,880,784,659,0,
               659,784,880,1046,1175,1046,880,784,880,784,659,587,523,587,659,0]
    const bass=[131,0,196,0,147,0,220,0,110,0,165,0,131,0,196,0,131,0,196,0,147,0,220,0,98,0,147,0,131,0,196,0]
    const spb=60/156/2
    this.bgmTimer=setInterval(()=>{if(!this.ctx)return
      while(this.nextT<this.ctx.currentTime+.18){const i=this.step%32,t=this.nextT
        if(mel[i])this.tone(mel[i],t,.24,.075,'triangle')
        if(mel[i])this.tone(mel[i]*2,t,.12,.02,'sine')
        if(bass[i])this.tone(bass[i],t,.3,.11,'sine')
        if(i%4===0)this.noise(t,.05,.05,180,'lowpass')
        if(i%2===1)this.noise(t,.03,.025,7000,'highpass')
        this.step++;this.nextT+=spb}},60)},
  stopBgm(){if(this.bgmTimer){clearInterval(this.bgmTimer);this.bgmTimer=null}this.setEngine(0,false)},
  setEngine(ratio,on){if(!this.ctx)return;const c=this.ctx
    if(on&&!this.engine){const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter()
      o.type='sawtooth';f.type='lowpass';f.frequency.value=520;g.gain.value=0
      o.connect(f);f.connect(g);g.connect(this.master);o.start();this.engine={o,g}}
    if(this.engine){this.engine.o.frequency.setTargetAtTime(55+ratio*165,c.currentTime,.08)
      this.engine.g.gain.setTargetAtTime(on?.028+ratio*.03:0,c.currentTime,.1)}},
  toggleMute(){this.muted=!this.muted;if(this.master)this.master.gain.value=this.muted?0:.9;return this.muted}
}

const CHARACTERS=[
  {name:'ポポ',color:'#f781aa',wing:'#ffb4cc',mark:'羽',skill:.9},
  {name:'ちゃちゃ',color:'#eab17e',wing:'#ffe4b7',mark:'岩',skill:.895},
  {name:'うさこ',color:'#f6e8f2',wing:'#ffd9ec',mark:'羽',skill:.935},
  {name:'たぬきち',color:'#b08a68',wing:'#e8d3ae',mark:'岩',skill:.87},
  {name:'みけ',color:'#91c9fa',wing:'#d9ebff',mark:'波',skill:.885},
  {name:'かえるん',color:'#72d9bb',wing:'#c3f8e0',mark:'葉',skill:.885},
]

export function setupAirRide(opts={}){
  let room=opts.room??null,openRoom=opts.openRoom??null
  const guestMode=!!opts.guest,sendGuestInput=opts.sendInput??null
  let guestSeat=null,guestFrameAt=0,lastResultRows=null
  const panel=$('air-race'),canvas=$('air-canvas'),ctx=canvas.getContext('2d')
  const hud=$('air-hud'),notice=$('air-notice'),result=$('air-result'),setup=$('air-setup')
  let raf=0,last=0,state=null,keys={}
  let humans=1,localSlots=[0]
  const chosenMachines=[0,1,2,3] // 人間ごとの選択マシン
  const pointers=new Map() // pointerId -> {human,startX,startY,t0,moved}
  const inputs=[0,1,2,3].map(()=>({steer:0,charging:false}))
  const bestKey='soyopopo-air-best'

  function makeRacer(i){
    const ch=CHARACTERS[i],human=i<humans
    return{...ch,index:i,human:human?i:-1,remote:human&&!!room&&room.seats().includes(i),machineIdx:human?chosenMachines[i]:i%4,
      pos:-(i%3)*46,lat:[-.5,0,.5,-.25,.25,-.65][i],speed:0,lap:1,boost:.45,charge:0,charging:false,
      boosting:0,air:0,airV:0,glideTime:0,spin:0,stars:0,shield:0,slow:0,ability:null,abilityCd:0,
      finished:0,steer:0,camAng:null,phase:i*1.3,padCd:0,ringCd:0}
  }
  function newState(){
    ITEMS.forEach(it=>it.taken=false);ENEMIES.forEach(e=>e.taken=0)
    return{phase:'count',count:3.999,time:0,particles:[],projectiles:[],
      racers:CHARACTERS.map((_,i)=>makeRacer(i))}
  }
  function rankOf(st,r){return 1+st.racers.filter(o=>o!==r&&(o.finished||o.pos>r.pos)).length}
  function showNotice(text,ms=1400){notice.textContent=text;notice.hidden=false
    clearTimeout(showNotice.t);showNotice.t=setTimeout(()=>notice.hidden=true,ms)}
  function burst(x,z,y,color,n=14){for(let k=0;k<n;k++)state.particles.push({x,z,y,
    vx:(Math.random()-.5)*180,vz:(Math.random()-.5)*180,vy:60+Math.random()*140,
    life:.55+Math.random()*.3,color})}
  function openSetup(){
    $('quick-menu').hidden=true;$('quick-match').hidden=true;panel.hidden=false
    result.hidden=true;setup.hidden=false;state=null
    const seats=room?room.seats():[]
    if(seats.length)humans=Math.max(humans,Math.min(4,Math.max(...seats)+1))
    pauseMusic();renderSetup()
  }
  function renderSetup(){
    const row=$('air-humans');row.innerHTML=''
    for(let n=1;n<=4;n++){const b=document.createElement('button');b.type='button'
      b.textContent=n+'人';b.className=n===humans?'sel':'';b.onclick=()=>{humans=n;renderSetup()};row.append(b)}
    const att=$('air-attendance')
    if(att){const seats=room?room.seats():[]
      att.textContent=seats.length?seats.map(seat=>seat+1+'P接続完了').join(' · ')+'（自分の端末で操作）'
        :'QRを読み取った なかまは、自分の端末で操作できるよ（2P〜4P）'}
    const box=$('air-machines');box.innerHTML=''
    for(let i=0;i<humans;i++){const m=MACHINES[chosenMachines[i]]
      const b=document.createElement('button');b.type='button';b.className='air-machine-card'
      b.innerHTML=`<strong>${i+1}P ${CHARACTERS[i].name}${room&&room.seats().includes(i)?' 📷':''}</strong><span>${m.icon} ${m.name}</span><small>${m.desc}</small>`
      b.onclick=()=>{chosenMachines[i]=(chosenMachines[i]+1)%MACHINES.length;renderSetup()}
      box.append(b)}
  }
  function start(){
    const seats=room?room.seats():[]
    if(seats.length)humans=Math.max(humans,Math.min(4,Math.max(...seats)+1))
    localSlots=[...Array(humans).keys()].filter(i=>!seats.includes(i))
    if(!localSlots.length)localSlots=[0]
    setup.hidden=true;result.hidden=true;panel.hidden=false
    $('quick-menu').hidden=true;$('quick-match').hidden=true
    state=newState();last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)
    pauseMusic();AudioFX.ensure();AudioFX.startBgm();showNotice('3',800);AudioFX.beep(false)
    $('air-boost').style.display=localSlots.length===1?'':'none'
    notice.style.fontSize=localSlots.length>1?'0.95rem':''
    hud.style.display=localSlots.length===1?'':'none'
    lastResultRows=null
  }
  function leave(){cancelAnimationFrame(raf);state=null;panel.hidden=true;setup.hidden=true
    $('quick-menu').hidden=false;AudioFX.stopBgm();playMiniMusic('menu')}

  function attack(r){
    if(!r.ability||r.abilityCd>0||r.spin>0)return
    r.abilityCd=1.1
    const kind=r.ability
    if(r.human===0||humans===1)AudioFX.se(kind)
    if(kind==='sword'){ // 近くの相手をなぎ払う
      for(const o of state.racers){if(o!==r&&Math.abs(o.pos-r.pos)<130&&Math.abs(o.lat-r.lat)<.8)hitRacer(o,r)}
      const c=at(r.pos+40,r.lat,40);burst(c.x,c.z,40,ABILITIES.sword.color,16)
    }else if(kind==='bomb'){
      state.projectiles.push({owner:r,kind,pos:r.pos+60,lat:r.lat,speed:r.speed+260,life:1.6,arc:1})
    }else{
      state.projectiles.push({owner:r,kind,pos:r.pos+70,lat:r.lat,speed:r.speed+520,life:1.4,arc:0})
    }
    if(r.human===0)showNotice(ABILITIES[kind].icon+' '+ABILITIES[kind].label+'こうげき！',700)
  }
  function hitRacer(o,by){
    if(o.finished||o.spin>0)return
    if(o.shield>0){if(o.human===0)showNotice('バリアで まもった！',800);return}
    o.spin=1.15;o.speed*=.32;o.ability=null
    const c=at(o.pos,o.lat,36);burst(c.x,c.z,36,'#ffe9a8',16)
    if(o.human===0){AudioFX.se('crash');showNotice('いたっ！ 能力を うしなった',900)}
    else if(by&&by.human===0)showNotice('あたった！',700)
  }
  function releaseCharge(r){
    if(r.charge>.12){r.boosting=Math.max(r.boosting,.35+r.charge*1.25)
      if(r.human===0)AudioFX.se('boost')}
    r.charge=0;r.charging=false
  }

  function updateRacer(st,r,dt){
    const m=MACHINES[r.machineIdx]
    r.shield=Math.max(0,r.shield-dt);r.slow=Math.max(0,r.slow-dt)
    r.abilityCd=Math.max(0,r.abilityCd-dt);r.padCd=Math.max(0,r.padCd-dt);r.ringCd=Math.max(0,r.ringCd-dt)
    const here=at(r.pos,r.lat)
    let steer=0,charging=false
    if(r.human>=0){
      const inp=inputs[r.human]
      steer=inp.steer;charging=inp.charging
      if(r.human===0&&localSlots.includes(0))steer+=(keys.ArrowLeft?-1:0)+(keys.ArrowRight?1:0)
      if(r.human===1&&localSlots.includes(1))steer+=(keys.KeyA?-1:0)+(keys.KeyD?1:0)
      if(r.human===0&&localSlots.includes(0)&&keys.Space)charging=true
      if(r.human===1&&localSlots.includes(1)&&keys.KeyS)charging=true
    }else{
      // CPU: ライン取り＋たまにチャージ／能力攻撃
      const targetLat=clamp(Math.sin(r.pos/700+r.phase)*.6,-.75,.75)
      steer=clamp((targetLat-r.lat)*1.6,-1,1)
      charging=(Math.sin(st.time*.5+r.phase*3)>.86)
      if(r.ability&&r.abilityCd<=0&&Math.random()<dt*.25)attack(r)
    }
    steer=clamp(steer,-1,1);r.steer=steer
    const speedRatio=r.speed/MAX_SPEED
    const airborne=r.air>0
    r.lat+=steer*dt*1.35*m.handling*Math.max(.3,speedRatio)*(airborne?.8:1)
    if(!airborne)r.lat-=here.curve*speedRatio*dt*.5
    r.lat=clamp(r.lat,-1.35,1.35)
    // チャージブースト：押さえている間は減速して溜める、離すと発射
    if(charging&&!r.charging&&r.human===0)AudioFX.se('charge')
    if(charging&&r.spin<=0){r.charging=true;r.charge=clamp(r.charge+dt*.85,0,1)}
    else if(r.charging)releaseCharge(r)
    const drifting=Math.abs(steer)>.75&&speedRatio>.55&&!airborne
    if(drifting)r.boost=clamp(r.boost+dt*.16,0,1)
    r.boosting=Math.max(0,r.boosting-dt)
    const lapFrac=(((r.pos%TRACK_LEN)+TRACK_LEN)%TRACK_LEN)/TRACK_LEN
    const inShortcut=lapFrac>SHORTCUT.from&&lapFrac<SHORTCUT.to&&r.lat>SHORTCUT.lat&&!airborne
    const offroad=Math.abs(r.lat)>1.02&&!airborne&&!inShortcut
    let target=MAX_SPEED*m.top*(offroad?.45:1)*(r.boosting>0?1.32:1)*(inShortcut?1.22:1)
    if(r.human<0){const lead=Math.max(...st.racers.map(o=>o.pos))
      target*=r.skill*clamp(1-(lead-r.pos)/9000,.93,1.08)*(.97+.05*Math.sin(st.time*.7+r.phase))}
    if(r.slow>0)target*=.52
    if(r.charging)target*=.55 // 溜め中は減速
    if(r.spin>0){r.spin-=dt;target=MAX_SPEED*.18}
    r.speed+=clamp(target-r.speed,-900*dt,430*m.accel*dt)
    r.pos+=r.speed*dt
    // 滑空：ジャンプ台から飛び、ゆっくり落ちながら進む
    if(r.air>0||r.airV>0){
      r.glideTime+=dt
      r.air+=r.airV*dt
      r.airV-=(r.airV>0?1500:1500/Math.max(.6,m.glide))*dt // 落下は滑空性能で緩やかに
      if(r.airV<-190*m.glide)r.airV=-190*m.glide // 終端落下速度
      if(r.air<=0){r.air=0;r.airV=0
        if(r.glideTime>1.1){r.boosting=Math.max(r.boosting,.7) // 長く滑空して着地でブースト
          if(r.human===0){AudioFX.se('boost');showNotice('ナイス滑空！ 着地ブースト',800)}}
        r.glideTime=0}
    }
    // アイテム・敵・パッド判定
    const lapPos=((r.pos%TRACK_LEN)+TRACK_LEN)%TRACK_LEN
    const near=(s,lat,dsMax,latMax)=>{let ds=Math.abs(lapPos-s);ds=Math.min(ds,TRACK_LEN-ds)
      return ds<dsMax&&Math.abs(r.lat-lat)<latMax}
    if(r.air<90)for(const e of ENEMIES){
      if(e.taken>0||!near(e.s,e.lat,58,.5))continue
      e.taken=6;r.ability=e.kind
      const c=at(e.s,e.lat,36);burst(c.x,c.z,36,ABILITIES[e.kind].color,16)
      if(r.human===0){AudioFX.se('copy');showNotice(ABILITIES[e.kind].icon+' '+ABILITIES[e.kind].label+'を コピー！',1000)}
    }
    if(r.air<=26&&r.padCd<=0)for(const pad of PADS){
      if(!near(pad.s,pad.lat,44,.5)||r.machineIdx===pad.machine)continue
      r.machineIdx=pad.machine;r.padCd=2
      if(r.human===0){AudioFX.se('swap');showNotice(MACHINES[pad.machine].icon+' '+MACHINES[pad.machine].name+'に のりかえ！',1000)}
    }
    if(r.air>60&&r.ringCd<=0)for(const ring of RINGS){
      if(!near(ring.s,ring.lat,46,.55)||Math.abs(r.air-ring.y)>95)continue
      r.ringCd=2;r.boosting=Math.max(r.boosting,1.1)
      const c=at(ring.s,ring.lat,ring.y);burst(c.x,c.z,ring.y,'#ffe9a8',18)
      if(r.human===0){AudioFX.se('ring');showNotice('リングを くぐった！ ブースト',900)}
    }
    for(const it of ITEMS){if(it.taken||r.air>26)continue
      if(!near(it.s,it.lat,50,.45))continue
      if(it.type==='star'){it.taken=true;r.stars++;r.boost=clamp(r.boost+.22,0,1)
        if(r.human===0){AudioFX.se('star');showNotice('★ ブーストチャージ！',700)}}
      else if(it.type==='boost'){r.boosting=Math.max(r.boosting,.9)
        if(r.human===0){AudioFX.se('boost');showNotice('ブースト！',700)}}
      else if(it.type==='ramp'&&r.air<=0){r.airV=560*m.glide**.5;r.air=1;r.glideTime=0
        if(r.human===0){AudioFX.se('jump');showNotice('ジャンプ！ 滑空しよう',800)}}
      else if(it.type==='capsule'){it.taken=true;const cap=CAPSULES[it.kind]
        if(cap.kind==='turbo'){r.boost=1;r.boosting=Math.max(r.boosting,1.6)}
        else if(cap.kind==='shield')r.shield=7
        else for(const o of st.racers)if(o!==r)o.slow=3.2
        if(r.human===0){AudioFX.se(cap.kind==='turbo'?'item':cap.kind);showNotice(cap.icon+' '+cap.label,1000)}
        const c=at(it.s,it.lat,30);burst(c.x,c.z,30,cap.color)}
      else if(it.type==='rock'&&r.spin<=0){
        if(r.shield>0){if(r.human===0){AudioFX.se('shield');showNotice('バリアで はねかえした！',800)}}
        else{r.spin=1.1;r.speed*=.35;r.ability=null
          if(r.human===0){AudioFX.se('crash');showNotice('いたっ！ 岩にぶつかった',900)}}}
    }
    const lapNow=Math.floor(r.pos/TRACK_LEN)+1
    if(lapNow>r.lap&&lapNow<=LAPS){r.lap=lapNow
      if(r.human===0){AudioFX.se('lap');showNotice('ラストラップ！',1200)
        ITEMS.forEach(it=>{if(it.type==='star'||it.type==='capsule')it.taken=false})}}
    if(r.pos>=TRACK_LEN*LAPS&&!r.finished){r.finished=st.time
      if(r.human===0||st.racers.filter(o=>o.human>=0).every(o=>o.finished)){
        st.phase='goal';AudioFX.se('goal');showResult()}}
  }
  function update(dt){
    const st=state;if(!st)return
    if(st.phase==='count'){const prev=Math.ceil(st.count);st.count-=dt;const now=Math.ceil(st.count)
      if(now!==prev&&now>0){showNotice(String(now),800);AudioFX.beep(false)}
      if(st.count<=0){st.phase='race';showNotice('GO!',900);AudioFX.beep(true)}
      return}
    if(st.phase!=='race')return
    st.time+=dt
    st.particles=st.particles.filter(pt=>(pt.life-=dt)>0)
    for(const e of ENEMIES)e.taken=Math.max(0,e.taken-dt)
    // 動く岩ギミック
    for(const it of ITEMS)if(it.type==='rock')it.lat=it.baseLat+Math.sin(st.time*.9+it.s*.01)*.38
    for(const r of st.racers)if(!r.finished)updateRacer(st,r,dt)
    // 能力の弾
    st.projectiles=st.projectiles.filter(pr=>{
      pr.life-=dt;pr.pos+=pr.speed*dt
      if(pr.arc)pr.speed-=60*dt
      for(const o of st.racers){if(o===pr.owner||o.finished)continue
        if(Math.abs(o.pos-pr.pos)<42&&Math.abs(o.lat-pr.lat)<.5&&o.air<80){
          hitRacer(o,pr.owner)
          if(pr.kind==='bomb'){const c=at(pr.pos,pr.lat,36);burst(c.x,c.z,36,ABILITIES.bomb.color,22)
            if(pr.owner.human===0)AudioFX.se('bomb')}
          return false}}
      return pr.life>0})
    const p1=st.racers[0]
    AudioFX.setEngine(clamp(p1.speed/MAX_SPEED,0,1.3)/1.3,true)
  }

  function showResult(){
    const st=state
    const p1=st.racers[0],rank=rankOf(st,p1)
    if(humans===1&&p1.finished){
      const best=Number(localStorage.getItem(bestKey)||0)
      if(!best||p1.finished<best)localStorage.setItem(bestKey,String(p1.finished))
      const card=$('air-best');if(card)card.textContent='ベスト '+Math.min(best||1e9,p1.finished).toFixed(1)+'秒'
    }
    const rows=st.racers.map(r=>({i:r.index,name:r.name+(r.human>=0?'（'+(r.human+1)+'P）':''),you:r.human>=0,
      time:r.finished||st.time+Math.max(1,(TRACK_LEN*LAPS-r.pos)/MAX_SPEED)}))
      .sort((a,b)=>a.time-b.time)
    lastResultRows=rows
    result.innerHTML=`<h2>${rank===1?'🏆 ゆうしょう！':rank+'位で ゴール！'}</h2>
      <p>タイム ${p1.finished?p1.finished.toFixed(1):'-'}秒 · ★${p1.stars}こ</p>
      <ol>${rows.map((r,i)=>`<li class="${r.you?'you':''}">${i+1}位 ${r.name} <span>${r.time.toFixed(1)}秒</span></li>`).join('')}</ol>
      <div class="quick-actions"><button id="air-retry" type="button" class="primary">もういちど</button>
      <button id="air-back2" type="button">ミニゲームえらびへ</button></div>`
    result.hidden=false
    $('air-retry').onclick=openSetup;$('air-back2').onclick=leave
  }

  // ---- 描画：本編 view.js と同じ投影式 ----
  let W=0,H=0,OX=0,OY=0,camX=0,camZ=0,viewCos=1,viewSin=0,projScale=1,camAng=0
  const PITCH=.46
  function project(x,z,y=0){
    const dx=x-camX,dz=z-camZ
    const depth=dz*viewCos+dx*viewSin
    const horizontal=dx*viewCos-dz*viewSin
    const size=Math.min(1.85,900/Math.max(490,900+depth))
    const unit=projScale*size
    return{x:OX+W*.5+horizontal*unit,y:OY+H*.70-(depth*PITCH+y)*unit,s:unit,depth}
  }
  function poly(pts,color,stroke){
    ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()
    ctx.fillStyle=color;ctx.fill()
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.4;ctx.stroke()}
  }
  function oval(x,y,w,h,color){ctx.fillStyle=color;ctx.beginPath()
    ctx.ellipse(x,y,Math.max(.1,w),Math.max(.1,h),0,0,TAU);ctx.fill()}
  // 地面上の四角（コース沿い s0..s1、横 lat0..lat1）
  function groundQuad(s0,s1,lat0,lat1,color,y=0){
    const a=at(s0,lat0,y),b=at(s0,lat1,y),c=at(s1,lat1,y),d=at(s1,lat0,y)
    const pa=project(a.x,a.z,a.y),pb=project(b.x,b.z,b.y),pc=project(c.x,c.z,c.y),pd=project(d.x,d.z,d.y)
    if(Math.max(pa.depth,pb.depth,pc.depth,pd.depth)<-260)return
    poly([pa,pb,pc,pd],color)
  }
  function shade(hex,gain){
    const rgb=[1,3,5].map(o=>Math.min(255,Math.round(parseInt(hex.slice(o,o+2),16)*gain)))
    return 'rgb('+rgb.join(',')+')'
  }
  // 本編 view.js の contactShadow と同じ楕円影
  function contactShadow(x,z,y,radius){
    const f=project(x,z,0),spread=clamp(y/190,0,1)
    const w=radius*f.s*(1+spread*.43)
    oval(f.x,f.y,w,w*PITCH,'rgba(16,34,48,'+(.28-spread*.17)+')')
    oval(f.x,f.y,w*.68,w*.68*PITCH,'rgba(22,37,49,'+(.23-spread*.19)+')')
  }
  function drawMachine(pos,lat,y,hero,machine,name,tilt,bob,boosting,shield,time,ability=null,charge=0){
    const c=at(pos,lat,0)
    const base=project(c.x,c.z,0)
    if(base.depth<-340||base.depth>2800)return
    const u=base.s
    contactShadow(c.x,c.z,y,30)
    const cy=y+bob
    if(boosting){const back=at(pos-58,lat,cy+12),bp=project(back.x,back.z,back.y)
      const mid=project(c.x,c.z,cy+14)
      ctx.strokeStyle='rgba(120,220,255,.85)';ctx.lineWidth=Math.max(3,13*u);ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(mid.x,mid.y);ctx.lineTo(bp.x,bp.y);ctx.stroke()
      ctx.strokeStyle='rgba(255,240,170,.95)';ctx.lineWidth=Math.max(2,6*u)
      ctx.beginPath();ctx.moveTo(mid.x,mid.y);ctx.lineTo(bp.x,bp.y);ctx.stroke()}
    // 星型マシン（本編の質感：グラデーション＋細い縁取り）。キャラより一回り大きい程度に抑える
    const star=[],inner=[]
    for(let k=0;k<10;k++){const a=Math.atan2(c.tx,c.tz)+k*Math.PI/5
      star.push(project(c.x+Math.sin(a)*(k%2?19:34),c.z+Math.cos(a)*(k%2?19:34),cy+7))
      inner.push(project(c.x+Math.sin(a)*(k%2?12:22),c.z+Math.cos(a)*(k%2?12:22),cy+9))}
    const cx=star.reduce((v,q)=>v+q.x,0)/10,cyPx=star.reduce((v,q)=>v+q.y,0)/10
    const grad=ctx.createRadialGradient(cx-10*u,cyPx-8*u,2,cx,cyPx,40*u)
    grad.addColorStop(0,shade(machine,1.18));grad.addColorStop(.6,machine);grad.addColorStop(1,shade(machine,.72))
    poly(star,grad,shade(machine,.55))
    poly(inner,shade(machine,1.12))
    // キャラ本体は本編 actors.js の投影メッシュをそのまま使う
    const fake={hero,x:c.x,z:c.z,running:true,grounded:false,floating:true,moveSpeed:320,vy:0,
      dx:c.tx,dz:c.tz,flash:0,charge:0,power:'breeze',form:undefined,reaction:null}
    ctx.save()
    const pivot=project(c.x,c.z,cy+30)
    ctx.translate(pivot.x,pivot.y);ctx.rotate(tilt);ctx.translate(-pivot.x,-pivot.y)
    drawHeroModel(ctx,project,fake,cy+8,time,hero.index||0,false,null,camAng,PITCH,0)
    ctx.restore()
    if(shield){const q=project(c.x,c.z,cy+34)
      ctx.strokeStyle='rgba(160,225,255,.85)';ctx.lineWidth=Math.max(1.6,3*u)
      ctx.fillStyle='rgba(160,225,255,.16)'
      ctx.beginPath();ctx.ellipse(q.x,q.y,44*u,50*u,0,0,TAU);ctx.fill();ctx.stroke()
      oval(q.x-16*u,q.y-26*u,10*u,6*u,'rgba(255,255,255,.55)')}
    if(charge>0){const q=project(c.x,c.z,cy+52) // チャージゲージ
      ctx.fillStyle='rgba(16,48,66,.55)';ctx.beginPath();ctx.roundRect(q.x-26*u,q.y,52*u,7*u,4*u);ctx.fill()
      ctx.fillStyle=charge>=1?'#ffe565':'#59c2ff';ctx.beginPath()
      ctx.roundRect(q.x-26*u,q.y,52*u*charge,7*u,4*u);ctx.fill()}
    if(ability){const q=project(c.x,c.z,cy+118) // コピー能力アイコン
      oval(q.x,q.y,13*u,13*u,'rgba(255,255,255,.92)')
      ctx.font=Math.max(11,16*u)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillText(ABILITIES[ability].icon,q.x,q.y+1);ctx.textBaseline='alphabetic'}
    if(name&&u>.3){ctx.font='800 '+Math.max(10,14*u)+'px system-ui';ctx.textAlign='center'
      ctx.lineJoin='round';ctx.lineWidth=3.4;ctx.strokeStyle='#223e48'
      const ny=project(c.x,c.z,cy+96).y
      ctx.strokeText(name,base.x,ny);ctx.fillStyle='#fff9d4';ctx.fillText(name,base.x,ny)}
  }
  function drawTree(d){
    const c=at(d.s,d.lat,0),base=project(c.x,c.z,0)
    if(base.depth<-200||base.depth>2600)return
    const u=base.s
    if(!Number.isFinite(base.x+base.y+u))return
    if(d.kind==='flower'){ // 本編 ground() の花と同じ描き方
      for(let i=0;i<4;i++){const px=base.x+Math.cos(d.seed+i*1.7)*20*u,py=base.y+Math.sin(d.seed+i*1.7)*8*u
        oval(px,py,4*u,4*u*PITCH,'rgba(20,50,40,.22)')
        const petal=['#fff4af','#ffd7e8','#ffffff','#ffe0b2'][(i+Math.floor(d.seed))%4]
        for(let k=0;k<5;k++){const ang=k/5*TAU
          oval(px+Math.cos(ang)*2.4*u,py-3*u+Math.sin(ang)*1.6*u,1.8*u,1.5*u,petal)}
        oval(px,py-3*u,1.5*u,1.5*u,'#f7c948')}
      return}
    contactShadow(c.x,c.z,0,20)
    // 幹（本編モチーフ色）＋陰影のある樹冠
    const trunk=ctx.createLinearGradient(base.x-4*u,0,base.x+4*u,0)
    trunk.addColorStop(0,'#5f4636');trunk.addColorStop(.5,'#795c4a');trunk.addColorStop(1,'#4e382a')
    ctx.fillStyle=trunk;ctx.fillRect(base.x-3.4*u,base.y-30*u,6.8*u,30*u)
    const canopy=(x,y,rx,ry,color)=>{oval(x,y,rx,ry,color)
      ctx.strokeStyle='rgba(28,70,52,.35)';ctx.lineWidth=Math.max(.7,1.1*u)
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.stroke()}
    canopy(base.x,base.y-46*u,27*u,32*u,'#3c8d68')
    canopy(base.x-13*u,base.y-34*u,18*u,21*u,'#4e9e5f')
    canopy(base.x+14*u,base.y-36*u,16*u,19*u,'#57ab6b')
    canopy(base.x-8*u,base.y-58*u,14*u,16*u,'#77c889')
    oval(base.x-11*u,base.y-62*u,7*u,5*u,'rgba(255,255,240,.35)')
  }
  function groundRing(s,lat,radius,color){
    const c=at(s,lat,0),q=project(c.x,c.z,.4)
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,1.8*q.s)
    ctx.beginPath();ctx.ellipse(q.x,q.y,radius*q.s,radius*q.s*PITCH,0,0,TAU);ctx.stroke()
    return q
  }
  function drawItem(it,time){
    const c=at(it.s,it.lat,0),base=project(c.x,c.z,0)
    if(base.depth<-160||base.depth>2500)return
    const u=base.s,bob=Math.sin(time*4.4+it.s*.05)*3.5
    if(it.type==='boost'){
      groundQuad(it.s-26,it.s+26,-.5,.5,'rgba(255,205,64,.92)',2)
      groundQuad(it.s-26,it.s+26,-.5,.5,'rgba(255,240,180,.35)',2.4)
      for(const off of[-14,6]){const a=at(it.s+off,-.26,3),b=at(it.s+off,.26,3),m=at(it.s+off+17,0,3)
        poly([project(a.x,a.z,a.y),project(b.x,b.z,b.y),project(m.x,m.z,m.y)],'#ff8c42','rgba(160,90,30,.5)')}
    }else if(it.type==='ramp'){
      const a=at(it.s-30,it.lat-.34,0),b=at(it.s-30,it.lat+.34,0)
      const c2=at(it.s+26,it.lat+.34,38),d=at(it.s+26,it.lat-.34,38)
      const e=at(it.s+26,it.lat-.34,0),f=at(it.s+26,it.lat+.34,0)
      poly([project(d.x,d.z,38),project(c2.x,c2.z,38),project(f.x,f.z,0),project(e.x,e.z,0)],'#c96a35','rgba(120,60,25,.55)')
      poly([project(a.x,a.z,0),project(b.x,b.z,0),project(c2.x,c2.z,38),project(d.x,d.z,38)],'#ffb347','rgba(160,90,30,.55)')
      for(const t of[.33,.66]){const l=at(lerp(it.s-30,it.s+26,t),it.lat-.34,38*t),r=at(lerp(it.s-30,it.s+26,t),it.lat+.34,38*t)
        const lp=project(l.x,l.z,38*t),rp=project(r.x,r.z,38*t)
        ctx.strokeStyle='rgba(255,250,230,.8)';ctx.lineWidth=Math.max(1,3*u)
        ctx.beginPath();ctx.moveTo(lp.x,lp.y);ctx.lineTo(rp.x,rp.y);ctx.stroke()}
    }else if(it.type==='rock'){
      contactShadow(c.x,c.z,0,20)
      const rock=[[-20,0],[-16,-26],[-4,-38],[12,-34],[20,-14],[17,0]]
      poly(rock.map(([dx,dy])=>({x:base.x+dx*u,y:base.y+dy*u})),'#9a8a7a','rgba(70,55,45,.6)')
      poly([[-16,-26],[-4,-38],[2,-12],[-8,-8]].map(([dx,dy])=>({x:base.x+dx*u,y:base.y+dy*u})),'#c9b8a3')
      poly([[12,-34],[20,-14],[17,0],[4,-6]].map(([dx,dy])=>({x:base.x+dx*u,y:base.y+dy*u})),'#7d6f60')
      oval(base.x-3*u,base.y-36*u,9*u,4*u,'#8fd07a') // 苔
    }else if(it.type==='capsule'){
      const cap=CAPSULES[it.kind]
      groundRing(it.s,it.lat,17,'rgba(255,246,186,.9)')
      contactShadow(c.x,c.z,26+bob,9)
      const p=project(c.x,c.z,30+bob),R=15*u
      const grad=ctx.createRadialGradient(p.x-R*.35,p.y-R*.4,1,p.x,p.y,R*1.15)
      grad.addColorStop(0,'#ffffff');grad.addColorStop(.35,cap.color);grad.addColorStop(1,shade(cap.color,.68))
      ctx.fillStyle=grad;ctx.strokeStyle=shade(cap.color,.55);ctx.lineWidth=Math.max(1,1.6*u)
      ctx.beginPath();ctx.arc(p.x,p.y,R,0,TAU);ctx.fill();ctx.stroke()
      ctx.font=Math.max(11,17*u)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillText(cap.icon,p.x,p.y+1);ctx.textBaseline='alphabetic'
      if(Math.sin(time*3+it.s)>.4){const tw=p.x+R+4*u,ty=p.y-R*.7
        poly([{x:tw,y:ty-6*u},{x:tw+1.8*u,y:ty-1.8*u},{x:tw+6*u,y:ty},{x:tw+1.8*u,y:ty+1.8*u},
          {x:tw,y:ty+6*u},{x:tw-1.8*u,y:ty+1.8*u},{x:tw-6*u,y:ty},{x:tw-1.8*u,y:ty-1.8*u}],'#fffbe8')}
    }else{ // star：本編の宝石（coin）と同じ面取り描画
      groundRing(it.s,it.lat,15,'rgba(255,222,140,.85)')
      contactShadow(c.x,c.z,20+bob,8)
      const p=project(c.x,c.z,0),s2=u
      const spin=Math.abs(Math.sin(time*3.2+it.s*.04)),rw=(4+spin*8)*s2,y=p.y-(22+bob)*s2
      poly([{x:p.x,y:y-15*s2},{x:p.x+rw,y:y-4*s2},{x:p.x+rw*.55,y:y+10*s2},{x:p.x,y:y+14*s2},
        {x:p.x-rw*.55,y:y+10*s2},{x:p.x-rw,y:y-4*s2}],'#ffcf5e','#d99a35')
      poly([{x:p.x,y:y-15*s2},{x:p.x+rw,y:y-4*s2},{x:p.x,y:y+1*s2}],'#fff8d8')
      poly([{x:p.x,y:y+1*s2},{x:p.x+rw*.55,y:y+10*s2},{x:p.x,y:y+14*s2}],'#d99a35')
      oval(p.x-rw*.3,y-7*s2,1.8*s2,2.6*s2,'#ffffff')
    }
  }
  function drawEnemy(e,time){
    const c=at(e.s,e.lat,0),base=project(c.x,c.z,0)
    if(base.depth<-160||base.depth>2500)return
    const u=base.s,ab=ABILITIES[e.kind],bob=Math.abs(Math.sin(time*5+e.s)) *10
    contactShadow(c.x,c.z,16+bob,14)
    const p=project(c.x,c.z,26+bob),R=19*u
    const grad=ctx.createRadialGradient(p.x-R*.35,p.y-R*.4,1,p.x,p.y,R*1.15)
    grad.addColorStop(0,'#ffffff');grad.addColorStop(.4,ab.color);grad.addColorStop(1,shade(ab.color,.65))
    ctx.fillStyle=grad;ctx.strokeStyle=shade(ab.color,.5);ctx.lineWidth=Math.max(1,1.8*u)
    ctx.beginPath();ctx.arc(p.x,p.y,R,0,TAU);ctx.fill();ctx.stroke()
    // 目と口（まるまる妖精）
    oval(p.x-6*u,p.y-3*u,2.6*u,3.6*u,'#223e48');oval(p.x+6*u,p.y-3*u,2.6*u,3.6*u,'#223e48')
    oval(p.x-11*u,p.y+4*u,3.4*u,2.2*u,'rgba(255,150,170,.75)');oval(p.x+11*u,p.y+4*u,3.4*u,2.2*u,'rgba(255,150,170,.75)')
    ctx.strokeStyle='#223e48';ctx.lineWidth=Math.max(1,1.6*u);ctx.lineCap='round'
    ctx.beginPath();ctx.arc(p.x,p.y+3*u,4.5*u,.15*Math.PI,.85*Math.PI);ctx.stroke()
    ctx.font=Math.max(11,16*u)+'px system-ui';ctx.textAlign='center'
    ctx.fillText(ab.icon,p.x,p.y-R-4*u)
  }
  function drawPad(pad,time){
    const m=MACHINES[pad.machine]
    groundQuad(pad.s-30,pad.s+30,pad.lat-.42,pad.lat+.42,'rgba(255,255,255,.85)',2.2)
    groundQuad(pad.s-24,pad.s+24,pad.lat-.34,pad.lat+.34,m.color,2.6)
    const c=at(pad.s,pad.lat,0),q=project(c.x,c.z,34+Math.sin(time*3.4+pad.s)*4)
    if(q.depth<-160||q.depth>2500)return
    ctx.font=Math.max(13,22*q.s)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(m.icon,q.x,q.y);ctx.textBaseline='alphabetic'
  }
  function drawRing(ring,time){
    const c=at(ring.s,ring.lat,ring.y),q=project(c.x,c.z,ring.y)
    if(q.depth<-160||q.depth>2600)return
    const R=52*q.s*(1+Math.sin(time*3+ring.s)*.04)
    ctx.strokeStyle='rgba(255,217,61,.95)';ctx.lineWidth=Math.max(2,7*q.s)
    ctx.beginPath();ctx.ellipse(q.x,q.y,R,R*.92,0,0,TAU);ctx.stroke()
    ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=Math.max(1,2.4*q.s)
    ctx.beginPath();ctx.ellipse(q.x,q.y,R*.88,R*.8,0,0,TAU);ctx.stroke()
  }
  function drawArch(){
    // スタート／ゴール：本編の扉アーチ風
    for(const side of[-1.1,1.1]){const c=at(0,side,0)
      const b=project(c.x,c.z,0),t=project(c.x,c.z,168)
      ctx.strokeStyle='#6b5a7a';ctx.lineWidth=Math.max(3,11*b.s);ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(t.x,t.y);ctx.stroke()
      oval(t.x,t.y,9*b.s,9*b.s,'#ffe19a')}
    const a=at(0,-1.1,168),b=at(0,1.1,168),a2=at(0,-1.1,140),b2=at(0,1.1,140)
    poly([project(a.x,a.z,168),project(b.x,b.z,168),project(b2.x,b2.z,140),project(a2.x,a2.z,140)],'#fff5f5','rgba(107,90,122,.7)')
    const m=at(0,0,154),mp=project(m.x,m.z,154)
    if(mp.s>.28){ctx.font='900 '+Math.max(11,24*mp.s)+'px system-ui';ctx.textAlign='center'
      ctx.fillStyle='#e85d75';ctx.fillText('GOAL',mp.x,mp.y+8*mp.s)}
  }
  function drawMinimap(st){
    const mw=localSlots.length>1?Math.min(W*.34,120):Math.min(W*.24,190),mh=mw*.92,x0=OX+W-mw-10,y0=OY+(localSlots.length>1?112:H*.085)
    ctx.save()
    ctx.fillStyle='rgba(16,48,66,.42)'
    ctx.beginPath();ctx.roundRect(x0-6,y0-6,mw+12,mh+12,12);ctx.fill()
    const pts=COURSE.pts
    const mx=p=>x0+(p.x+1150)/2300*mw,my=p=>y0+(p.z+1250)/2500*mh
    ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=5;ctx.lineJoin='round';ctx.beginPath()
    pts.forEach((p,i)=>i?ctx.lineTo(mx(p),my(p)):ctx.moveTo(mx(p),my(p)));ctx.closePath();ctx.stroke()
    ctx.strokeStyle='#8fd6e8';ctx.lineWidth=2.4;ctx.stroke()
    const dot=(pos,color,r)=>{const c=at(pos,0,0)
      ctx.fillStyle=color;ctx.strokeStyle='#17394d';ctx.lineWidth=1.4
      ctx.beginPath();ctx.arc(x0+(c.x+1150)/2300*mw,y0+(c.z+1250)/2500*mh,r,0,TAU);ctx.fill();ctx.stroke()}
    st.racers.forEach(r=>dot(r.pos,r.human>=0?'#ffffff':MACHINES[r.machineIdx].color,r.human>=0?5:3.4))
    ctx.restore()
  }
  function drawView(st,viewer,vp){
    OX=vp.x;OY=vp.y;W=vp.w;H=vp.h
    ctx.save();ctx.beginPath();ctx.rect(OX,OY,W,H);ctx.clip()
    const time=performance.now()/1000
    // カメラ：プレイヤーの少し先を見て、進行方向を向く（向きはなめらかに追従）
    const me=at(viewer.pos,viewer.lat*.42,0)
    const targetAng=Math.atan2(me.tx,me.tz)
    if(viewer.camAng===null)viewer.camAng=targetAng
    let da=targetAng-viewer.camAng;while(da>Math.PI)da-=TAU;while(da<-Math.PI)da+=TAU
    viewer.camAng+=da*.09;camAng=viewer.camAng
    const fx=Math.sin(viewer.camAng),fz=Math.cos(viewer.camAng)
    camX=me.x+fx*175;camZ=me.z+fz*175
    viewSin=fx;viewCos=fz
    projScale=Math.min(W/560,H/440)
    // 空・雲・遠くの空島（本編 view.js scenery と同じ色調・描き方）
    const sky=ctx.createLinearGradient(0,0,0,H)
    sky.addColorStop(0,THEME.sky[0]);sky.addColorStop(.73,THEME.sky[1]);sky.addColorStop(1,'#d5ede0')
    ctx.fillStyle=sky;ctx.fillRect(OX,OY,W,H)
    oval(OX+W*.76,OY+H*.16,H*.042,H*.042,'#fff0c3be')
    for(let i=0;i<9;i++){
      const x=OX+((i*W*.23+time*(3+i%3)-viewer.pos*.02)%(W*1.6)+W*1.6)%(W*1.6)-W*.2
      const y=OY+H*(.1+(i%5)*.07),w=W*(.07+(i%3)*.018)
      oval(x,y,w,w*.3,'#f8fff37a');oval(x-w*.42,y+w*.07,w*.55,w*.22,'#f8fff366')
      oval(x+w*.4,y+w*.06,w*.6,w*.24,'#fffdea7a');oval(x-w*.08,y-w*.14,w*.52,w*.3,'#ffffff8c')}
    for(const layer of[0,1,2]){
      const depth=(layer+1)/3
      ctx.save();ctx.globalAlpha=.035+depth*.11
      for(let i=0;i<7;i++){
        const x=OX+((i*W*.247-viewer.pos*(.008+depth*.02))%(W*1.7)+W*1.7)%(W*1.7)-W*.23
        const y=OY+H*(.3+depth*.2+(i%3)*.035),span=W*(.055+depth*.09)*(i%2?.83:1),rock=H*(.016+depth*.05)
        poly([{x:x-span,y},{x:x+span,y},{x:x+span*.34,y:y+rock*.78},{x,y:y+rock},{x:x-span*.38,y:y+rock*.74}],THEME.side)
        oval(x,y,span,span*.17,THEME.land)
        oval(x-span*.18,y-span*.035,span*.62,span*.11,'#ffffff2e')
        if(i%3===1)oval(x-span*.2,y+rock*.42,span*.72,span*.09,'#f1fcf099')}
      ctx.restore()}
    const haze=ctx.createLinearGradient(0,OY+H*.36,0,OY+H)
    haze.addColorStop(0,'#eaf4e600');haze.addColorStop(.55,'#e8f6ec55');haze.addColorStop(1,'#eefbf5d9')
    ctx.fillStyle=haze;ctx.fillRect(OX,OY+H*.36,W,H*.64)
    // 地面（島・崖・コース）を奥から描く
    const SEG=localSlots.length>1?120:220,step=TRACK_LEN/SEG
    const segs=[]
    for(let i=0;i<SEG;i++){const s=i*step,c=at(s+step/2,0,0)
      const p=project(c.x,c.z,0)
      if(p.depth>-420&&p.depth<2700)segs.push({s,depth:p.depth,i})}
    segs.sort((a,b)=>b.depth-a.depth)
    for(const{ s,i }of segs){
      const alt=i%2===0
      // 崖（島の側面）
      const gl=-GRASS_HALF/ROAD_HALF,gr=GRASS_HALF/ROAD_HALF
      // 崖（本編 ground() と同じグラデーション＋地層線）
      for(const side of[gl,gr]){
        const a=at(s,side,0),b=at(s+step,side,0),a2=at(s,side,-120),b2=at(s+step,side,-120)
        const pa=project(a.x,a.z,0),pb=project(b.x,b.z,0),pa2=project(a2.x,a2.z,-120),pb2=project(b2.x,b2.z,-120)
        const grad=ctx.createLinearGradient(0,Math.min(pa.y,pb.y),0,Math.max(pa2.y,pb2.y))
        grad.addColorStop(0,shade(THEME.side,1.38));grad.addColorStop(.55,THEME.side);grad.addColorStop(1,shade(THEME.side,.62))
        poly([pa,pb,pb2,pa2],grad)
        for(const f of[.34,.62]){
          ctx.strokeStyle='rgba(20,40,44,'+(.1-f*.05)+')';ctx.lineWidth=1.4
          ctx.beginPath()
          ctx.moveTo(pa.x+(pa2.x-pa.x)*f,pa.y+(pa2.y-pa.y)*f)
          ctx.lineTo(pb.x+(pb2.x-pb.x)*f,pb.y+(pb2.y-pb.y)*f);ctx.stroke()}}
      // 草原（本編テーマの land 色、交互にわずかに明暗）
      groundQuad(s,s+step,gl,gr,alt?THEME.land:shade(THEME.land,1.07))
      // 草原の光の斑と花・草（本編 ground() の装飾）
      if(i%3===0){const c=at(s+step/2,(i%2?1:-1)*1.55,.3),q=project(c.x,c.z,.3)
        oval(q.x,q.y,26*q.s,26*q.s*PITCH,'rgba(255,255,230,.07)')}
      if(i%2===0){const c=at(s+step*.3,(i%4<2?1:-1)*1.3,.3),q=project(c.x,c.z,.3)
        if(i%6===0){const petal=['#fff4af','#ffd7e8','#ffffff','#ffe0b2'][i%4]
          for(let k=0;k<5;k++){const ang=k/5*TAU
            oval(q.x+Math.cos(ang)*2.2*q.s,q.y-2.6*q.s+Math.sin(ang)*1.4*q.s,1.6*q.s,1.3*q.s,petal)}
          oval(q.x,q.y-2.6*q.s,1.3*q.s,1.3*q.s,'#f7c948')}
        else{ctx.strokeStyle='rgba(223,245,201,.65)';ctx.lineWidth=Math.max(.7,1.1*q.s);ctx.lineCap='round'
          for(let k=-1;k<=1;k++){ctx.beginPath();ctx.moveTo(q.x+k*1.7*q.s,q.y)
            ctx.quadraticCurveTo(q.x+k*2.8*q.s,q.y-3.4*q.s,q.x+k*3.8*q.s,q.y-5.6*q.s);ctx.stroke()}}}
      // コース縁（赤白）
      groundQuad(s,s+step,-1.14,-1,alt?'#ff8fa3':'#fff5f5',1)
      groundQuad(s,s+step,1,1.14,alt?'#ff8fa3':'#fff5f5',1)
      // 路面
      const nearStart=Math.min(s,TRACK_LEN-s)<step*1.2
      groundQuad(s,s+step,-1,1,nearStart?'#f7f7f7':(alt?'#ecdcb2':'#e6d3a2'),1.5)
      if(nearStart){for(let k=0;k<6;k++)if((k+(s>step?1:0))%2===0)
        groundQuad(s,s+step,-1+k/3,-1+(k+1)/3,'#33424f',2)}
      // 近道レーン（虹色の橋）
      const frac=s/TRACK_LEN
      if(frac>SHORTCUT.from&&frac<SHORTCUT.to){
        groundQuad(s,s+step,SHORTCUT.lat,1.38,['#ff8fa3','#ffd93d','#7fd08a','#8fd8ff'][i%4],2.1)
        groundQuad(s,s+step,1.38,1.44,'#fff5f5',2.2)}
      // 中央の破線と進行方向の矢印
      if(i%4===0)groundQuad(s+step*.15,s+step*.6,-.045,.045,'rgba(255,255,255,.85)',2)
      if(i%22===10){const m=at(s+step*.9,0,2),l=at(s,0,2)
        const lp=at(s,-.34,2),rp=at(s,.34,2)
        poly([project(lp.x,lp.z,2),project(rp.x,rp.z,2),project(m.x,m.z,2)],'rgba(232,93,117,.75)')}
    }
    // 飾り・アイテム・アーチ・キャラを奥行き順に
    const ents=[]
    DECOR.forEach(d=>{const c=at(d.s,d.lat,0);ents.push({depth:project(c.x,c.z,0).depth,fn:()=>drawTree(d)})})
    ITEMS.forEach(it=>{if(it.taken)return;const c=at(it.s,it.lat,0)
      ents.push({depth:project(c.x,c.z,0).depth,fn:()=>drawItem(it,time)})})
    ents.push({depth:project(at(0,0,0).x,at(0,0,0).z,0).depth,fn:drawArch})
    ENEMIES.forEach(e=>{if(e.taken>0)return;const c=at(e.s,e.lat,0)
      ents.push({depth:project(c.x,c.z,0).depth,fn:()=>drawEnemy(e,time)})})
    PADS.forEach(pad=>{const c=at(pad.s,pad.lat,0)
      ents.push({depth:project(c.x,c.z,0).depth,fn:()=>drawPad(pad,time)})})
    RINGS.forEach(ring=>{const c=at(ring.s,ring.lat,ring.y)
      ents.push({depth:project(c.x,c.z,ring.y).depth,fn:()=>drawRing(ring,time)})})
    st.projectiles.forEach(pr=>{const c=at(pr.pos,pr.lat,36)
      ents.push({depth:project(c.x,c.z,36).depth,fn:()=>{
        const q=project(c.x,c.z,36+Math.sin(time*10)*4)
        oval(q.x,q.y,15*q.s,15*q.s,ABILITIES[pr.kind].color)
        ctx.font=Math.max(12,19*q.s)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.fillText(ABILITIES[pr.kind].icon,q.x,q.y);ctx.textBaseline='alphabetic'}})})
    st.racers.forEach(r=>{const c=at(r.pos,r.lat,0)
      ents.push({depth:project(c.x,c.z,0).depth,
        fn:()=>drawMachine(r.pos,r.lat,r.air,r,MACHINES[r.machineIdx].color,
          r===viewer?null:r.name+(r.human>=0?' '+(r.human+1)+'P':''),
          r.steer*.3+(r.spin>0?Math.sin(time*16)*.5:0),Math.sin(time*8+r.phase)*3,
          r.boosting>0,r.shield>0,time,r.ability,r.charging?r.charge:0)})})
    ents.sort((a,b)=>b.depth-a.depth).forEach(e=>e.fn())
    if(viewer.boosting>0){ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=3;ctx.lineCap='round'
      for(let i=0;i<8;i++){const y=OY+Math.random()*H,x0=OX+(Math.random()<.5?Math.random()*W*.18:W-Math.random()*W*.18)
        ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0,y+36+Math.random()*44);ctx.stroke()}}
    for(const pt of st.particles){pt.x+=pt.vx*.016;pt.z+=pt.vz*.016;pt.y+=pt.vy*.016;pt.vy-=320*.016
      const q=project(pt.x,pt.z,Math.max(4,pt.y))
      oval(q.x,q.y,Math.max(1.5,4*q.s),Math.max(1.5,4*q.s),pt.color)}
    if(localSlots.includes(viewer.index))drawMinimap(st)
    const rank=rankOf(st,viewer)
    if(localSlots.length===1){
      hud.innerHTML=`<strong>${rank}位</strong><span>${Math.min(viewer.lap,LAPS)}/${LAPS}周</span>`+
        `<span>${st.time.toFixed(1)}秒</span><span>${Math.round(viewer.speed/MAX_SPEED*138)}km/h</span>`+
        `<span class="air-gauge"><i style="width:${Math.round((viewer.charging?viewer.charge:viewer.boost)*100)}%"></i></span>`+
        (viewer.ability?`<span>${ABILITIES[viewer.ability].icon}${ABILITIES[viewer.ability].label}</span>`:'')+
        (viewer.shield>0?'<span>🫧</span>':'')
      $('air-boost').textContent=viewer.ability?ABILITIES[viewer.ability].icon+' こうげき':'こうげき'
      $('air-boost').style.opacity=viewer.ability?1:.45
    }else{
      // 分割画面用HUD（キャンバス描画）
      const hudY=OY+((humans===2&&viewer.human===0)||(humans>2&&viewer.human<2)?76:8)
      ctx.fillStyle='rgba(23,57,77,.82)';ctx.beginPath()
      ctx.roundRect(OX+6,hudY,Math.min(W-12,230),30,15);ctx.fill()
      ctx.fillStyle='#fff8df';ctx.font='800 14px system-ui';ctx.textAlign='left';ctx.textBaseline='middle'
      ctx.fillText(`${viewer.human+1}P ${rank}位 ${Math.min(viewer.lap,LAPS)}/${LAPS}周 ${Math.round(viewer.speed/MAX_SPEED*138)}km/h`+
        (viewer.ability?' '+ABILITIES[viewer.ability].icon:''),OX+14,hudY+16)
      ctx.textBaseline='alphabetic'
      if(viewer.charging){ctx.fillStyle='rgba(16,48,66,.6)';ctx.beginPath()
        ctx.roundRect(OX+8,OY+H-18,W-16,9,5);ctx.fill()
        ctx.fillStyle=viewer.charge>=1?'#ffe565':'#59c2ff';ctx.beginPath()
        ctx.roundRect(OX+8,OY+H-18,(W-16)*viewer.charge,9,5);ctx.fill()}
    }
    ctx.restore()
  }
  function viewports(cw,ch){
    const n=localSlots.length
    if(n===1)return[{x:0,y:0,w:cw,h:ch}]
    if(n===2)return[{x:0,y:0,w:cw,h:ch/2},{x:0,y:ch/2,w:cw,h:ch/2}]
    return[{x:0,y:0,w:cw/2,h:ch/2},{x:cw/2,y:0,w:cw/2,h:ch/2},
      {x:0,y:ch/2,w:cw/2,h:ch/2},{x:cw/2,y:ch/2,w:cw/2,h:ch/2}]
  }
  function draw(){
    const st=state;if(!st)return
    const cw=canvas.width,ch=canvas.height;if(!cw)return
    if(guestMode&&st.phase==='race'){ // 配信の合間は速度で少し先読みして滑らかに
      const age=Math.min(.14,(performance.now()-guestFrameAt)/1000)
      for(const r of st.racers)if(r.basePos!==undefined)r.pos=r.basePos+r.speed*age
    }
    const vps=viewports(cw,ch)
    localSlots.forEach((slot,i)=>drawView(st,st.racers[slot],vps[i]))
    if(localSlots.length>1){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=3
      ctx.beginPath();ctx.moveTo(0,ch/2);ctx.lineTo(cw,ch/2)
      if(localSlots.length>2){ctx.moveTo(cw/2,0);ctx.lineTo(cw/2,ch)}
      ctx.stroke()}
  }

  function frame(now){
    if(!state)return
    const dt=clamp((now-last)/1000,0,.1);last=now
    if(room&&!guestMode)for(const seat of room.seats()){
      const inp=room.input(seat)
      if(inp?.air){inputs[seat].steer=clamp(inp.air.steer,-1,1);inputs[seat].charging=inp.air.charging
        if(inp.air.attack&&state.phase==='race'){const r=state.racers[seat]
          if(r&&r.ability){r.charge=0;r.charging=false;attack(r)}}}
      else inputs[seat]={steer:0,charging:false}
    }
    const r=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1)
    if(canvas.width!==Math.round(r.width*dpr)){canvas.width=r.width*dpr;canvas.height=r.height*dpr}
    update(dt);draw()
    raf=requestAnimationFrame(frame)
  }

  // 操作：自分の画面を押さえてチャージ（減速）、ドラッグでハンドル、離すとブースト。
  // 短くタップ（ドラッグなし）でコピー能力こうげき。
  function humanAt(e){
    const r=canvas.getBoundingClientRect()
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
    if(localSlots.length===1)return localSlots[0]
    if(localSlots.length===2)return localSlots[y<.5?0:1]
    return localSlots[(y<.5?0:2)+(x<.5?0:1)]
  }
  const guestSend=(attack=false)=>{
    if(guestMode&&sendGuestInput&&guestSeat!==null){
      const inp=inputs[guestSeat]
      sendGuestInput({steer:inp.steer,charging:inp.charging,attack})}}
  canvas.addEventListener('pointerdown',e=>{
    e.preventDefault();if(!state||state.phase!=='race')return
    if(guestMode){AudioFX.ensure();AudioFX.startBgm()}
    const human=humanAt(e)
    if(human===undefined||human>=humans)return
    pointers.set(e.pointerId,{human,startX:e.clientX,t0:performance.now(),moved:0})
    inputs[human].charging=true;inputs[human].steer=0;guestSend()
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    const pt=pointers.get(e.pointerId);if(!pt)return
    const dx=e.clientX-pt.startX
    pt.moved=Math.max(pt.moved,Math.abs(dx))
    inputs[pt.human].steer=clamp(dx/60,-1,1);guestSend()
  })
  const endPointer=e=>{
    const pt=pointers.get(e.pointerId);if(!pt)return
    pointers.delete(e.pointerId)
    const inp=inputs[pt.human];inp.charging=false;inp.steer=0;guestSend()
    // 短タップ＝能力こうげき（チャージブーストは発動しない）
    if(state&&performance.now()-pt.t0<240&&pt.moved<12){
      const r=state.racers[pt.human]
      if(r.ability){r.charge=0;r.charging=false
        if(guestMode)guestSend(true);else attack(r)}
    }
  }
  canvas.addEventListener('pointerup',endPointer)
  canvas.addEventListener('pointercancel',endPointer)
  const boostBtn=$('air-boost')
  boostBtn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()
    if(guestMode){AudioFX.ensure();AudioFX.startBgm();guestSend(true);return}
    if(state)attack(state.racers[localSlots[0]])})
  document.addEventListener('keydown',e=>{keys[e.code]=true
    if(e.code==='KeyX'&&state)attack(state.racers[0])
    if(e.code==='KeyF'&&state&&humans>1)attack(state.racers[1])})
  document.addEventListener('keyup',e=>{keys[e.code]=false})
  $('air-select').onclick=()=>{AudioFX.ensure();openSetup()}
  const connectBtn=$('air-connect')
  if(connectBtn)connectBtn.onclick=()=>openRoom?.()
  if(!guestMode)setInterval(()=>{
    if(panel.hidden||setup.hidden)return
    const seats=room?room.seats():[]
    const need=seats.length?Math.min(4,Math.max(...seats)+1):1
    const att=$('air-attendance')
    const text=seats.length?seats.map(seat=>seat+1+'P接続完了').join(' · ')+'（自分の端末で操作）'
      :'QRを読み取った なかまは、自分の端末で操作できるよ（2P〜4P）'
    if(humans<need){humans=need;renderSetup()}
    else if(att&&att.textContent!==text)renderSetup()
  },900)
  $('air-start').onclick=start
  $('air-leave').onclick=leave
  $('air-sound').onclick=e=>{e.target.textContent=AudioFX.toggleMute()?'🔇':'🔊'}
  const best=Number(localStorage.getItem(bestKey)||0)
  if(best)$('air-best').textContent='ベスト '+best.toFixed(1)+'秒'
  function airFrame(){
    if(panel.hidden)return null
    if(!state||!setup.hidden)return {mode:'air',phase:'setup',seats:room?room.seats():[]}
    const st=state
    return {mode:'air',phase:st.phase,count:st.count,time:st.time,totalHumans:humans,
      notice:notice.hidden?'':notice.textContent,
      racers:st.racers.map(r=>({pos:Math.round(r.pos),lat:+r.lat.toFixed(3),speed:Math.round(r.speed),
        lap:r.lap,air:Math.round(r.air),spin:+r.spin.toFixed(2),shield:+r.shield.toFixed(1),
        ability:r.ability,charge:+r.charge.toFixed(2),charging:r.charging,
        boosting:+r.boosting.toFixed(2),boost:+r.boost.toFixed(2),stars:r.stars,
        finished:r.finished,steer:+r.steer.toFixed(2),machineIdx:r.machineIdx,human:r.human,phase:r.phase})),
      items:ITEMS.map((it,i)=>it.taken?i:-1).filter(i=>i>=0),
      rocks:Object.fromEntries(ITEMS.map((it,i)=>it.type==='rock'?[i,+it.lat.toFixed(3)]:null).filter(Boolean)),
      enemies:ENEMIES.map(e=>e.taken>0?1:0),
      projectiles:st.projectiles.map(pr=>({pos:Math.round(pr.pos),lat:+pr.lat.toFixed(3),kind:pr.kind})),
      result:lastResultRows}
  }
  function guestLoop(){
    if(panel.hidden){raf=0;return}
    const r=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1)
    if(canvas.width!==Math.round(r.width*dpr)){canvas.width=r.width*dpr;canvas.height=r.height*dpr}
    draw()
    raf=requestAnimationFrame(guestLoop)
  }
  function applyGuest(frame,seat){
    guestSeat=seat;localSlots=[seat];humans=frame.totalHumans||humans
    guestFrameAt=performance.now()
    const prevCam=state?.racers.map(r=>r.camAng)
    state={phase:frame.phase,count:frame.count,time:frame.time,
      particles:state?.particles||[],
      projectiles:(frame.projectiles||[]).map(pr=>({...pr,owner:null,speed:0,life:1,arc:0})),
      racers:frame.racers.map((r,i)=>({...CHARACTERS[i],index:i,...r,basePos:r.pos,
        camAng:prevCam?.[i]??null,padCd:0,ringCd:0,abilityCd:0,glideTime:0}))}
    ITEMS.forEach((it,i)=>{it.taken=(frame.items||[]).includes(i)
      if(it.type==='rock'&&frame.rocks?.[i]!==undefined)it.lat=frame.rocks[i]})
    ENEMIES.forEach((e,i)=>{e.taken=frame.enemies?.[i]?6:0})
    notice.textContent=frame.notice||'';notice.hidden=!frame.notice
    hud.style.display='';$('air-boost').style.display=''
    if(frame.phase==='goal'&&frame.result){
      const rank=frame.result.findIndex(row=>row.i===seat)+1
      result.innerHTML=`<h2>${rank===1?'🏆 ゆうしょう！':rank+'位で ゴール！'}</h2>
        <ol>${frame.result.map((row,i)=>`<li class="${row.i===seat?'you':''}">${i+1}位 ${row.name} <span>${row.time.toFixed(1)}秒</span></li>`).join('')}</ol>
        <p>1Pの そうさを まっています。</p>`
      result.hidden=false
    }else result.hidden=true
    panel.hidden=false;setup.hidden=true
    if(!raf)raf=requestAnimationFrame(guestLoop)
  }
  function stopGuest(){
    cancelAnimationFrame(raf);raf=0;state=null;panel.hidden=true;AudioFX.stopBgm()
  }
  window.__airRide={get state(){return state},start,openSetup,TRACK_LEN,setHumans(n){humans=n},attack,enemies:ENEMIES,
    frame:airFrame,applyGuest,get localSlots(){return localSlots},setRoom(r){room=r}}
  return {active:()=>!panel.hidden,frame:airFrame,applyGuest,stopGuest,setRoom(r){room=r}}
}
