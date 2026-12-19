// きらりんエアライド: 本編と同じ疑似3D投影で、空島を一周するコースを走るミニゲーム（オリジナル）
// コースは閉じた周回路。プレイヤーはコース沿いの距離 s と横位置 lat で進むので迷わない。
const $=id=>document.getElementById(id)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const lerp=(a,b,t)=>a+(b-a)*t
const TAU=Math.PI*2
const LAPS=2,ROAD_HALF=95,GRASS_HALF=185,MAX_SPEED=640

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
for(let i=0;i<5;i++)ITEMS.push({type:'rock',s:(i+.38)/5*TRACK_LEN,lat:[-.6,.15,.65,-.2,.5][i],taken:false})
const DECOR=[]
for(let i=0;i<46;i++)DECOR.push({s:i/46*TRACK_LEN+40,lat:(i%2?1:-1)*(1.72+(i%3)*.1),kind:i%5===4?'flower':'tree',seed:i*1.7})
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

const RIVALS=[
  {name:'ちゃちゃ',color:'#c98a4b',machine:'#ffb347',skill:.895},
  {name:'うさこ',color:'#f6f0f5',machine:'#ff8fb5',skill:.935},
  {name:'たぬきち',color:'#9a7b5f',machine:'#7fd08a',skill:.87},
  {name:'みけ',color:'#f2e3c9',machine:'#7fc4e8',skill:.885},
  {name:'かえるん',color:'#8fd07a',machine:'#ffe066',skill:.885},
]

export function setupAirRide(){
  const panel=$('air-race'),canvas=$('air-canvas'),ctx=canvas.getContext('2d')
  const hud=$('air-hud'),notice=$('air-notice'),result=$('air-result')
  let raf=0,last=0,state=null,steerDrag=0,dragging=false,boostHeld=false,keys={}
  const bestKey='soyopopo-air-best'

  function newState(){
    ITEMS.forEach(it=>it.taken=false)
    return{phase:'count',count:3.999,pos:0,lat:0,speed:0,lap:1,time:0,boost:.45,boosting:0,
      air:0,airV:0,spin:0,stars:0,finished:false,finishTime:0,steer:0,camAng:null,
      rivals:RIVALS.map((r,i)=>({...r,dist:70+i*55,lat:[-.55,.5,-.15,.65,-.7][i],phase:i*1.3,finished:0}))}
  }
  function rankOf(st){return 1+st.rivals.filter(r=>r.finished||r.dist>st.pos).length}
  function showNotice(text,ms=1400){notice.textContent=text;notice.hidden=false
    clearTimeout(showNotice.t);showNotice.t=setTimeout(()=>notice.hidden=true,ms)}
  function start(){
    $('quick-menu').hidden=true;$('quick-match').hidden=true;panel.hidden=false;result.hidden=true
    state=newState();last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)
    AudioFX.ensure();AudioFX.startBgm();showNotice('3',800);AudioFX.beep(false)
  }
  function leave(){cancelAnimationFrame(raf);state=null;panel.hidden=true
    $('quick-menu').hidden=false;AudioFX.stopBgm()}

  function update(dt){
    const st=state;if(!st)return
    if(st.phase==='count'){const prev=Math.ceil(st.count);st.count-=dt;const now=Math.ceil(st.count)
      if(now!==prev&&now>0){showNotice(String(now),800);AudioFX.beep(false)}
      if(st.count<=0){st.phase='race';showNotice('GO!',900);AudioFX.beep(true)}
      return}
    if(st.phase!=='race')return
    st.time+=dt
    const here=at(st.pos,st.lat)
    let steer=steerDrag+(keys.ArrowLeft?-1:0)+(keys.ArrowRight?1:0)
    steer=clamp(steer,-1,1);st.steer=steer
    const speedRatio=st.speed/MAX_SPEED
    st.lat+=steer*dt*1.35*Math.max(.3,speedRatio)
    st.lat-=here.curve*speedRatio*dt*1.15 // カーブの遠心力で外へ
    st.lat=clamp(st.lat,-1.5,1.5)
    const drifting=Math.abs(steer)>.75&&speedRatio>.55&&st.air<=0
    if(drifting)st.boost=clamp(st.boost+dt*.16,0,1)
    if(boostHeld&&st.boost>0&&st.spin<=0){st.boosting=.25;st.boost=clamp(st.boost-dt*.42,0,1)}
    else st.boosting=Math.max(0,st.boosting-dt)
    const offroad=Math.abs(st.lat)>1.02&&st.air<=0
    let target=MAX_SPEED*(offroad?.45:1)*(st.boosting>0?1.3:1)
    if(st.spin>0){st.spin-=dt;target=MAX_SPEED*.18}
    st.speed+=clamp(target-st.speed,-900*dt,430*dt)
    st.pos+=st.speed*dt
    if(st.air>0||st.airV>0){st.air+=st.airV*dt;st.airV-=1500*dt;if(st.air<=0){st.air=0;st.airV=0}}
    // アイテム判定
    const lapPos=((st.pos%TRACK_LEN)+TRACK_LEN)%TRACK_LEN
    for(const it of ITEMS){if(it.taken||st.air>26)continue
      let ds=Math.abs(lapPos-it.s);ds=Math.min(ds,TRACK_LEN-ds)
      if(ds<34&&Math.abs(st.lat-it.lat)<.42){
        if(it.type==='star'){it.taken=true;st.stars++;st.boost=clamp(st.boost+.22,0,1);AudioFX.se('star');showNotice('★ ブーストチャージ！',700)}
        else if(it.type==='boost'){st.boosting=Math.max(st.boosting,.9);AudioFX.se('boost');showNotice('ブースト！',700)}
        else if(it.type==='ramp'&&st.air<=0){st.airV=430;st.air=1;AudioFX.se('jump');showNotice('ジャンプ！',700)}
        else if(it.type==='rock'&&st.spin<=0){st.spin=1.1;st.speed*=.35;AudioFX.se('crash');showNotice('いたっ！ 岩にぶつかった',900)}
      }}
    const lapNow=Math.floor(st.pos/TRACK_LEN)+1
    if(lapNow>st.lap&&lapNow<=LAPS){st.lap=lapNow;AudioFX.se('lap');showNotice('ラストラップ！',1200)
      ITEMS.forEach(it=>{if(it.type==='star')it.taken=false})}
    for(const r of st.rivals){if(r.finished)continue
      const gap=r.dist-st.pos
      const rubber=clamp(1-gap/9000,.93,1.08)
      r.dist+=MAX_SPEED*r.skill*rubber*dt*(0.97+0.05*Math.sin(st.time*.7+r.phase))
      r.lat=clamp(Math.sin(r.dist/700+r.phase)*.6,-.75,.75)
      if(r.dist>=TRACK_LEN*LAPS)r.finished=st.time}
    if(st.pos>=TRACK_LEN*LAPS&&!st.finished){st.finished=true;st.finishTime=st.time;st.phase='goal'
      AudioFX.se('goal');showResult()}
    AudioFX.setEngine(clamp(st.speed/MAX_SPEED,0,1.3)/1.3,true)
  }

  function showResult(){
    const st=state,rank=rankOf(st)
    const best=Number(localStorage.getItem(bestKey)||0)
    if(!best||st.finishTime<best)localStorage.setItem(bestKey,String(st.finishTime))
    const rows=[{name:'ポポ（あなた）',time:st.finishTime,you:true},
      ...st.rivals.map(r=>({name:r.name,time:r.finished||st.finishTime+Math.max(1,(TRACK_LEN*LAPS-r.dist)/MAX_SPEED)}))]
      .sort((a,b)=>a.time-b.time)
    result.innerHTML=`<h2>${rank===1?'🏆 ゆうしょう！':rank+'位で ゴール！'}</h2>
      <p>タイム ${st.finishTime.toFixed(1)}秒 · ★${st.stars}こ</p>
      <ol>${rows.map((r,i)=>`<li class="${r.you?'you':''}">${i+1}位 ${r.name} <span>${r.time.toFixed(1)}秒</span></li>`).join('')}</ol>
      <div class="quick-actions"><button id="air-retry" type="button" class="primary">もういちど</button>
      <button id="air-back2" type="button">ミニゲームえらびへ</button></div>`
    result.hidden=false
    $('air-retry').onclick=start;$('air-back2').onclick=leave
    const card=$('air-best');if(card)card.textContent='ベスト '+Math.min(best||1e9,st.finishTime).toFixed(1)+'秒'
  }

  // ---- 描画：本編 view.js と同じ投影式 ----
  let W=0,H=0,camX=0,camZ=0,viewCos=1,viewSin=0,projScale=1
  const PITCH=.46
  function project(x,z,y=0){
    const dx=x-camX,dz=z-camZ
    const depth=dz*viewCos+dx*viewSin
    const horizontal=dx*viewCos-dz*viewSin
    const size=Math.min(1.85,900/Math.max(490,900+depth))
    const unit=projScale*size
    return{x:W*.5+horizontal*unit,y:H*.74-(depth*PITCH+y)*unit,s:unit,depth}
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
  function drawMachine(pos,lat,y,color,machine,name,tilt,bob,boosting,isPlayer){
    const c=at(pos,lat,0)
    const base=project(c.x,c.z,0)
    if(base.depth<-160||base.depth>2600)return
    const u=base.s // 1ワールド単位のピクセル
    // 影
    oval(base.x,base.y,42*u,42*u*PITCH,'rgba(20,60,50,.28)')
    // 星型マシン（地面に寝た星）
    const cy=y+bob
    const star=[]
    for(let k=0;k<10;k++){const a=Math.atan2(c.tx,c.tz)+k*Math.PI/5
      const r=k%2?30:52
      star.push(project(c.x+Math.sin(a)*r,c.z+Math.cos(a)*r,cy+8))}
    if(boosting){const back=at(pos-46,lat,cy+10),bp=project(back.x,back.z,back.y)
      const mid=project(c.x,c.z,cy+12)
      ctx.strokeStyle='rgba(120,220,255,.9)';ctx.lineWidth=Math.max(3,14*u);ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(mid.x,mid.y);ctx.lineTo(bp.x,bp.y);ctx.stroke()
      ctx.strokeStyle='rgba(255,240,170,.95)';ctx.lineWidth=Math.max(2,7*u)
      ctx.beginPath();ctx.moveTo(mid.x,mid.y);ctx.lineTo(bp.x,bp.y);ctx.stroke()}
    poly(star,machine,'rgba(90,50,30,.55)')
    // まるい体（後ろ姿）
    const body=project(c.x,c.z,cy+44)
    const R=34*u
    ctx.save();ctx.translate(body.x,body.y);ctx.rotate(tilt)
    ctx.fillStyle=color;ctx.strokeStyle='rgba(90,50,30,.5)';ctx.lineWidth=Math.max(1,2.2*u)
    ctx.beginPath();ctx.ellipse(0,0,R,R*.94,0,0,TAU);ctx.fill();ctx.stroke()
    // うで
    ctx.beginPath();ctx.ellipse(-R*1.02,R*.28,R*.34,R*.5,.5,0,TAU);ctx.fill();ctx.stroke()
    ctx.beginPath();ctx.ellipse(R*1.02,R*.28,R*.34,R*.5,-.5,0,TAU);ctx.fill();ctx.stroke()
    // ほっぺ（横から少し見える）
    ctx.fillStyle='rgba(244,93,143,.8)'
    ctx.beginPath();ctx.ellipse(-R*.82,R*.12,R*.2,R*.13,0,0,TAU);ctx.fill()
    ctx.beginPath();ctx.ellipse(R*.82,R*.12,R*.2,R*.13,0,0,TAU);ctx.fill()
    // 羽根飾り
    ctx.fillStyle='#7fd0a8';ctx.beginPath();ctx.ellipse(R*.3,-R*1.02,R*.17,R*.44,.6,0,TAU);ctx.fill()
    ctx.fillStyle='#a8e6c3';ctx.beginPath();ctx.ellipse(R*.58,-R*.9,R*.15,R*.38,1.0,0,TAU);ctx.fill()
    ctx.restore()
    if(name&&u>.32){ctx.font='800 '+Math.max(10,15*u)+'px system-ui';ctx.textAlign='center'
      ctx.lineJoin='round';ctx.lineWidth=3.4;ctx.strokeStyle='#223e48'
      const ny=body.y-R*1.75
      ctx.strokeText(name,body.x,ny);ctx.fillStyle='#fff9d4';ctx.fillText(name,body.x,ny)}
  }
  function drawTree(d){
    const c=at(d.s,d.lat,0),base=project(c.x,c.z,0)
    if(base.depth<-200||base.depth>2400)return
    const u=base.s
    if(d.kind==='flower'){for(let i=0;i<5;i++){const a=d.seed+i*1.26
        oval(base.x+Math.cos(a)*16*u,base.y+Math.sin(a)*7*u,6*u,4*u,['#ff8fb5','#ffd93d','#ffffff'][i%3])}
      return}
    oval(base.x,base.y,26*u,26*u*PITCH,'rgba(20,60,50,.22)')
    ctx.fillStyle='#795c4a';ctx.fillRect(base.x-4*u,base.y-34*u,8*u,34*u)
    oval(base.x,base.y-52*u,34*u,40*u,'#3c8d68')
    oval(base.x-14*u,base.y-38*u,22*u,26*u,'#4e9e5f')
    oval(base.x+15*u,base.y-40*u,20*u,24*u,'#57ab6b')
    oval(base.x-9*u,base.y-64*u,15*u,17*u,'#6fbf7f')
  }
  function drawItem(it,time){
    const c=at(it.s,it.lat,0),base=project(c.x,c.z,0)
    if(base.depth<-160||base.depth>2300)return
    const u=base.s
    if(it.type==='boost'){
      groundQuad(it.s-30,it.s+30,-.62,.62,'rgba(255,205,64,.95)',2)
      for(const off of[-16,8]){const a=at(it.s+off,-.3,3),b=at(it.s+off,.3,3),m=at(it.s+off+20,0,3)
        poly([project(a.x,a.z,a.y),project(b.x,b.z,b.y),project(m.x,m.z,m.y)],'#ff8c42')}
    }else if(it.type==='ramp'){
      const a=at(it.s-34,it.lat-.42,0),b=at(it.s-34,it.lat+.42,0)
      const c2=at(it.s+30,it.lat+.42,44),d=at(it.s+30,it.lat-.42,44)
      poly([project(a.x,a.z,0),project(b.x,b.z,0),project(c2.x,c2.z,44),project(d.x,d.z,44)],'#ffb347','rgba(160,90,30,.6)')
      const e=at(it.s+30,it.lat-.42,0),f=at(it.s+30,it.lat+.42,0)
      poly([project(d.x,d.z,44),project(c2.x,c2.z,44),project(f.x,f.z,0),project(e.x,e.z,0)],'#e07b39')
    }else if(it.type==='rock'){
      oval(base.x,base.y,30*u,30*u*PITCH,'rgba(20,60,50,.25)')
      ctx.fillStyle='#8d99ae';ctx.strokeStyle='#5d6b82';ctx.lineWidth=Math.max(1,2*u)
      ctx.beginPath();ctx.moveTo(base.x-30*u,base.y);ctx.lineTo(base.x-18*u,base.y-42*u)
      ctx.lineTo(base.x+6*u,base.y-56*u);ctx.lineTo(base.x+30*u,base.y-24*u);ctx.lineTo(base.x+27*u,base.y)
      ctx.closePath();ctx.fill();ctx.stroke()
      ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath()
      ctx.moveTo(base.x-18*u,base.y-42*u);ctx.lineTo(base.x+6*u,base.y-56*u);ctx.lineTo(base.x+2*u,base.y-20*u)
      ctx.closePath();ctx.fill()
    }else{ // star
      const bobY=Math.sin(time*3+it.s)*5
      const p=project(c.x,c.z,44+bobY),R=24*u
      oval(base.x,base.y,18*u,18*u*PITCH,'rgba(20,60,50,.2)')
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(time*1.6)
      ctx.fillStyle='#ffd93d';ctx.strokeStyle='#e8a13a';ctx.lineWidth=Math.max(1,3*u);ctx.beginPath()
      for(let k=0;k<10;k++){const a=k*Math.PI/5-Math.PI/2,r=k%2?R*.45:R
        ctx[k?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}
      ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
    }
  }
  function drawArch(){
    // スタート／ゴールのアーチ
    for(const side of[-1.12,1.12]){const c=at(0,side,0)
      const b=project(c.x,c.z,0),t=project(c.x,c.z,150)
      ctx.strokeStyle='#e85d75';ctx.lineWidth=Math.max(3,13*b.s);ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(t.x,t.y);ctx.stroke()}
    const a=at(0,-1.12,150),b=at(0,1.12,150),a2=at(0,-1.12,118),b2=at(0,1.12,118)
    poly([project(a.x,a.z,150),project(b.x,b.z,150),project(b2.x,b2.z,118),project(a2.x,a2.z,118)],'#fff5f5','#e85d75')
    const m=at(0,0,134),mp=project(m.x,m.z,134)
    if(mp.s>.3){ctx.font='900 '+Math.max(11,26*mp.s)+'px system-ui';ctx.textAlign='center'
      ctx.fillStyle='#e85d75';ctx.fillText('GOAL',mp.x,mp.y+9*mp.s)}
  }
  function drawMinimap(st){
    const mw=Math.min(118,W*.32),mh=mw*.92,x0=W-mw-10,y0=10
    ctx.save()
    ctx.fillStyle='rgba(16,48,66,.55)'
    ctx.beginPath();ctx.roundRect(x0-6,y0-6,mw+12,mh+12,12);ctx.fill()
    const pts=COURSE.pts
    const mx=p=>x0+(p.x+1150)/2300*mw,my=p=>y0+(p.z+1250)/2500*mh
    ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=5;ctx.lineJoin='round';ctx.beginPath()
    pts.forEach((p,i)=>i?ctx.lineTo(mx(p),my(p)):ctx.moveTo(mx(p),my(p)));ctx.closePath();ctx.stroke()
    ctx.strokeStyle='#8fd6e8';ctx.lineWidth=2.4;ctx.stroke()
    const dot=(pos,color,r)=>{const c=at(pos,0,0)
      ctx.fillStyle=color;ctx.strokeStyle='#17394d';ctx.lineWidth=1.4
      ctx.beginPath();ctx.arc(x0+(c.x+1150)/2300*mw,y0+(c.z+1250)/2500*mh,r,0,TAU);ctx.fill();ctx.stroke()}
    st.rivals.forEach(r=>dot(r.dist,r.machine,3.4))
    dot(st.pos,'#ffffff',5)
    ctx.restore()
  }
  function draw(){
    const st=state;if(!st)return
    W=canvas.width;H=canvas.height;if(!W)return
    const time=performance.now()/1000
    // カメラ：プレイヤーの少し先を見て、進行方向を向く（向きはなめらかに追従）
    const me=at(st.pos,st.lat*.42,0)
    const targetAng=Math.atan2(me.tx,me.tz)
    if(st.camAng===null)st.camAng=targetAng
    let da=targetAng-st.camAng;while(da>Math.PI)da-=TAU;while(da<-Math.PI)da+=TAU
    st.camAng+=da*.09
    const fx=Math.sin(st.camAng),fz=Math.cos(st.camAng)
    camX=me.x+fx*150;camZ=me.z+fz*150
    viewSin=fx;viewCos=fz
    projScale=Math.min(W/430,H/350)
    // 空と雲海
    const sky=ctx.createLinearGradient(0,0,0,H)
    sky.addColorStop(0,'#5db9ec');sky.addColorStop(.55,'#aee3f7');sky.addColorStop(1,'#e8f9ff')
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H)
    oval(W*.8,H*.12,W*.07,W*.07,'#fff3b0')
    ctx.fillStyle='rgba(255,255,255,.85)'
    for(let i=0;i<8;i++){const cx=((i*197-st.pos*.12)%(W+260)+(W+260))%(W+260)-130
      const cy=H*(.08+(i%3)*.08),s=W*(.05+(i%3)*.02)
      ctx.beginPath();ctx.ellipse(cx,cy,s*1.7,s*.5,0,0,TAU);ctx.ellipse(cx+s,cy+s*.14,s*1.15,s*.42,0,0,TAU);ctx.fill()}
    // 遠くの空島
    for(let i=0;i<4;i++){const cx=((i*331-st.pos*.3)%(W+340)+(W+340))%(W+340)-170
      const cy=H*(.34+(i%2)*.07),s=W*.11
      ctx.fillStyle='#b08968';ctx.beginPath();ctx.moveTo(cx-s,cy);ctx.lineTo(cx+s,cy);ctx.lineTo(cx,cy+s*.8);ctx.closePath();ctx.fill()
      oval(cx,cy,s,s*.26,'#79c98a');oval(cx-s*.3,cy-s*.3,s*.2,s*.3,'#4e9e5f')}
    // 地面（島・崖・コース）を奥から描く
    const step=TRACK_LEN/220
    const segs=[]
    for(let i=0;i<220;i++){const s=i*step,c=at(s+step/2,0,0)
      const p=project(c.x,c.z,0)
      if(p.depth>-420&&p.depth<2700)segs.push({s,depth:p.depth,i})}
    segs.sort((a,b)=>b.depth-a.depth)
    for(const{ s,i }of segs){
      const alt=i%2===0
      // 崖（島の側面）
      groundQuad(s,s+step,-GRASS_HALF/ROAD_HALF,-GRASS_HALF/ROAD_HALF,'#a67c52',0) // 幅0は描かれない保険
      const gl=-GRASS_HALF/ROAD_HALF,gr=GRASS_HALF/ROAD_HALF
      const a=at(s,gl,0),b=at(s+step,gl,0),a2=at(s,gl,-170),b2=at(s+step,gl,-170)
      poly([project(a.x,a.z,0),project(b.x,b.z,0),project(b2.x,b2.z,-170),project(a2.x,a2.z,-170)],alt?'#b08968':'#a67c52')
      const c=at(s,gr,0),d=at(s+step,gr,0),c2=at(s,gr,-170),d2=at(s+step,gr,-170)
      poly([project(c.x,c.z,0),project(d.x,d.z,0),project(d2.x,d2.z,-170),project(c2.x,c2.z,-170)],alt?'#a67c52':'#96703f')
      // 草原
      groundQuad(s,s+step,gl,gr,alt?'#74c77e':'#69bd72')
      // コース縁（赤白）
      groundQuad(s,s+step,-1.14,-1,alt?'#ff8fa3':'#fff5f5',1)
      groundQuad(s,s+step,1,1.14,alt?'#ff8fa3':'#fff5f5',1)
      // 路面
      const nearStart=Math.min(s,TRACK_LEN-s)<step*1.2
      groundQuad(s,s+step,-1,1,nearStart?'#f7f7f7':(alt?'#f2dfae':'#ecd49c'),1.5)
      if(nearStart){for(let k=0;k<6;k++)if((k+(s>step?1:0))%2===0)
        groundQuad(s,s+step,-1+k/3,-1+(k+1)/3,'#33424f',2)}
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
    st.rivals.forEach(r=>{const c=at(r.dist,r.lat,0)
      ents.push({depth:project(c.x,c.z,0).depth,
        fn:()=>drawMachine(r.dist,r.lat,0,r.color,r.machine,r.name,
          Math.sin(st.time*2+r.phase)*.07,Math.sin(time*7+r.phase)*4,false,false)})})
    ents.push({depth:project(me.x,me.z,0).depth,
      fn:()=>drawMachine(st.pos,st.lat,st.air,'#ffb7c9','#ffd93d',null,
        st.steer*.3+(st.spin>0?Math.sin(time*16)*.5:0),Math.sin(time*8)*4,st.boosting>0,true)})
    ents.sort((a,b)=>b.depth-a.depth).forEach(e=>e.fn())
    if(st.boosting>0){ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=3;ctx.lineCap='round'
      for(let i=0;i<8;i++){const y=Math.random()*H,x0=Math.random()<.5?Math.random()*W*.18:W-Math.random()*W*.18
        ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0,y+36+Math.random()*44);ctx.stroke()}}
    drawMinimap(st)
    const rank=rankOf(st)
    hud.innerHTML=`<strong>${rank}位</strong><span>${Math.min(st.lap,LAPS)}/${LAPS}周</span>`+
      `<span>${st.time.toFixed(1)}秒</span><span>${Math.round(st.speed/MAX_SPEED*138)}km/h</span>`+
      `<span class="air-gauge"><i style="width:${Math.round(st.boost*100)}%"></i></span>`
  }
  function frame(now){
    if(!state)return
    const dt=clamp((now-last)/1000,0,.05);last=now
    const r=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1)
    if(canvas.width!==Math.round(r.width*dpr)){canvas.width=r.width*dpr;canvas.height=r.height*dpr}
    update(dt);draw()
    raf=requestAnimationFrame(frame)
  }

  // 操作
  let startX=0
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();dragging=true;startX=e.clientX;steerDrag=0
    canvas.setPointerCapture(e.pointerId)})
  canvas.addEventListener('pointermove',e=>{if(dragging)steerDrag=clamp((e.clientX-startX)/70,-1,1)})
  const endDrag=()=>{dragging=false;steerDrag=0}
  canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag)
  const boostBtn=$('air-boost')
  boostBtn.addEventListener('pointerdown',e=>{e.preventDefault();boostHeld=true})
  for(const ev of['pointerup','pointerleave','pointercancel'])boostBtn.addEventListener(ev,()=>boostHeld=false)
  document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'&&state)boostHeld=true})
  document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Space')boostHeld=false})
  $('air-select').onclick=()=>{AudioFX.ensure();start()}
  $('air-leave').onclick=leave
  $('air-sound').onclick=e=>{e.target.textContent=AudioFX.toggleMute()?'🔇':'🔊'}
  const best=Number(localStorage.getItem(bestKey)||0)
  if(best)$('air-best').textContent='ベスト '+best.toFixed(1)+'秒'
  // テスト用フック（自動検証で状態を読むため）
  window.__airRide={get state(){return state},start,TRACK_LEN}
}
