// そよかぜエアライド: 浮遊マシンで空島コースを周回するミニゲーム（オリジナル）
const $=id=>document.getElementById(id)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const lerp=(a,b,t)=>a+(b-a)*t
const SEG=200,ROAD=3300,CAM_H=920,CAM_D=.84,PLAYER_Z=CAM_H*CAM_D,DRAW=64,LAPS=2
const MAX_SPEED=2750

function buildTrack(){
  const segs=[]
  const add=(n,curve,hill)=>{const y0=segs.length?segs[segs.length-1].y2:0
    for(let i=0;i<n;i++){const t=(i+1)/n;segs.push({curve:curve*Math.sin(Math.PI*Math.min(1,t*1.15)),
      y1:lerp(y0,y0+hill,(i)/n),y2:lerp(y0,y0+hill,t),items:[]})}}
  add(14,0,0);add(16,1.6,500);add(12,-2.2,-300);add(18,2.8,900);add(10,0,-700)
  add(16,-3.2,400);add(14,1.2,-900);add(18,-1.8,700);add(12,3.4,-200);add(16,0,300)
  add(14,-2.6,-600);add(18,2.0,500);add(12,-1.4,-500);add(10,0,0)
  // 高さを閉じる（最後が0に戻るよう補正）
  const total=segs.length,endY=segs[total-1].y2
  segs.forEach((s,i)=>{s.y1-=endY*i/total;s.y2-=endY*(i+1)/total;s.index=i})
  const put=(i,type,x)=>{if(segs[i%total])segs[i%total].items.push({type,x,taken:false})}
  for(let i=10;i<total;i+=9)put(i,'star',[-.55,0,.55][(i/9|0)%3])
  for(let i=26;i<total;i+=34)put(i,'boost',0)
  for(let i=40;i<total;i+=47)put(i,'ramp',[-.4,.4][(i/47|0)%2])
  for(let i=33;i<total;i+=29)put(i,'rock',[-.6,.15,.65][(i/29|0)%3])
  return segs
}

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
  const segs=buildTrack(),trackLen=segs.length*SEG
  let raf=0,last=0,state=null,steerDrag=0,dragging=false,boostHeld=false,keys={}
  const bestKey='soyopopo-air-best'

  function newState(){
    segs.forEach(s=>s.items.forEach(it=>it.taken=false))
    return{phase:'count',count:3.999,pos:0,x:0,speed:0,lap:1,time:0,boost:.45,boosting:0,
      air:0,airV:0,spin:0,stars:0,finished:false,finishTime:0,skyX:0,
      rivals:RIVALS.map((r,i)=>({...r,dist:-260-i*190,lane:[-.55,.5,-.15,.65,-.7][i],phase:Math.random()*6,finished:0}))}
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
    const seg=segs[Math.floor(st.pos/SEG)%segs.length]
    // ステアリング
    let steer=steerDrag+(keys.ArrowLeft?-1:0)+(keys.ArrowRight?1:0)
    steer=clamp(steer,-1,1);st.steer=steer
    const speedRatio=st.speed/MAX_SPEED
    st.x+=steer*dt*1.55*Math.max(.25,speedRatio)
    st.x-=seg.curve*speedRatio*dt*.20 // 遠心力
    st.x=clamp(st.x,-1.7,1.7)
    st.skyX+=seg.curve*speedRatio*dt*14
    // ブースト／ドリフト
    const drifting=Math.abs(steer)>.75&&speedRatio>.55&&st.air<=0
    if(drifting)st.boost=clamp(st.boost+dt*.16,0,1)
    if(boostHeld&&st.boost>0&&st.spin<=0){st.boosting=.25;st.boost=clamp(st.boost-dt*.42,0,1)}
    else st.boosting=Math.max(0,st.boosting-dt)
    const offroad=Math.abs(st.x)>1.05&&st.air<=0
    let target=MAX_SPEED*(offroad?.42:1)*(st.boosting>0?1.32:1)
    if(st.spin>0){st.spin-=dt;target=MAX_SPEED*.18}
    st.speed+=clamp(target-st.speed,-2600*dt,950*dt)
    st.pos+=st.speed*dt
    // ジャンプ
    if(st.air>0||st.airV>0){st.air+=st.airV*dt;st.airV-=2600*dt;if(st.air<=0){st.air=0;st.airV=0}}
    // アイテム判定
    const idx=Math.floor(st.pos/SEG)%segs.length
    for(const it of segs[idx].items){if(it.taken||st.air>60)continue
      if(Math.abs(st.x-it.x)<.38){
        if(it.type==='star'){it.taken=true;st.stars++;st.boost=clamp(st.boost+.22,0,1);AudioFX.se('star');showNotice('★ ブーストチャージ！',700)}
        else if(it.type==='boost'){st.boosting=Math.max(st.boosting,.9);AudioFX.se('boost');showNotice('ブースト！',700)}
        else if(it.type==='ramp'&&st.air<=0){st.airV=1150;st.air=1;AudioFX.se('jump');showNotice('ジャンプ！',700)}
        else if(it.type==='rock'&&st.spin<=0){st.spin=1.1;st.speed*=.35;AudioFX.se('crash');showNotice('いたっ！ 岩にぶつかった',900)}
      }}
    // 周回
    const lapNow=Math.floor(st.pos/trackLen)+1
    if(lapNow>st.lap&&lapNow<=LAPS){st.lap=lapNow;AudioFX.se('lap');showNotice('ラストラップ！',1200)
      segs.forEach(s=>s.items.forEach(it=>{if(it.type==='star')it.taken=false}))}
    // ライバル
    for(const r of st.rivals){if(r.finished)continue
      const gap=r.dist-st.pos
      const rubber=clamp(1-gap/26000,.94,1.07)
      r.dist+=MAX_SPEED*r.skill*rubber*dt*(0.97+0.05*Math.sin(st.time*.7+r.phase))
      r.lane=clamp(Math.sin(r.dist/2600+r.phase)*.62,-.75,.75)
      if(r.dist>=trackLen*LAPS)r.finished=st.time}
    if(st.pos>=trackLen*LAPS&&!st.finished){st.finished=true;st.finishTime=st.time;st.phase='goal'
      AudioFX.se('goal');showResult()}
    AudioFX.setEngine(clamp(st.speed/MAX_SPEED,0,1.3)/1.3,true)
  }

  function showResult(){
    const st=state,rank=rankOf(st)
    const best=Number(localStorage.getItem(bestKey)||0)
    if(!best||st.finishTime<best)localStorage.setItem(bestKey,String(st.finishTime))
    const rows=[{name:'ポポ（あなた）',time:st.finishTime,you:true},
      ...st.rivals.map(r=>({name:r.name,time:r.finished||st.finishTime+Math.max(1,(trackLen*LAPS-r.dist)/MAX_SPEED)}))]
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

  // ---- 描画 ----
  function poly(x1,y1,x2,y2,x3,y3,x4,y4,color){ctx.fillStyle=color;ctx.beginPath()
    ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x3,y3);ctx.lineTo(x4,y4);ctx.closePath();ctx.fill()}
  function drawMachine(cx,cy,s,color,machine,tilt,bob,boosting,isPlayer){
    ctx.save();ctx.translate(cx,cy+bob);ctx.rotate(tilt)
    if(boosting){const fl=.8+Math.random()*.5
      ctx.fillStyle='rgba(120,220,255,.85)';ctx.beginPath()
      ctx.moveTo(-s*.32,s*.30);ctx.lineTo(0,s*(.30+.55*fl));ctx.lineTo(s*.32,s*.30);ctx.closePath();ctx.fill()
      ctx.fillStyle='rgba(255,240,170,.9)';ctx.beginPath()
      ctx.moveTo(-s*.16,s*.30);ctx.lineTo(0,s*(.30+.34*fl));ctx.lineTo(s*.16,s*.30);ctx.closePath();ctx.fill()}
    // 浮遊マシン（星型ボード）
    ctx.fillStyle='rgba(20,50,70,.28)';ctx.beginPath();ctx.ellipse(0,s*.52,s*.62,s*.13,0,0,7);ctx.fill()
    ctx.fillStyle=machine;ctx.strokeStyle='rgba(90,50,30,.55)';ctx.lineWidth=Math.max(1,s*.035)
    ctx.beginPath();ctx.moveTo(0,-s*.62);ctx.quadraticCurveTo(s*.14,-s*.18,s*.72,-s*.05)
    ctx.quadraticCurveTo(s*.30,s*.10,s*.40,s*.48);ctx.quadraticCurveTo(0,s*.30,-s*.40,s*.48)
    ctx.quadraticCurveTo(-s*.30,s*.10,-s*.72,-s*.05);ctx.quadraticCurveTo(-s*.14,-s*.18,0,-s*.62)
    ctx.closePath();ctx.fill();ctx.stroke()
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(-s*.16,-s*.12,s*.20,s*.09,-.5,0,7);ctx.fill()
    // まるい体
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(0,-s*.52,s*.42,s*.40,0,0,7);ctx.fill();ctx.stroke()
    ctx.fillStyle=color
    ctx.beginPath();ctx.ellipse(-s*.46,-s*.42,s*.14,s*.20,.5,0,7);ctx.fill();ctx.stroke()
    ctx.beginPath();ctx.ellipse(s*.46,-s*.42,s*.14,s*.20,-.5,0,7);ctx.fill();ctx.stroke()
    // 羽根飾り
    ctx.fillStyle='#7fd0a8';ctx.beginPath();ctx.ellipse(s*.16,-s*.94,s*.09,s*.22,.6,0,7);ctx.fill()
    ctx.fillStyle='#a8e6c3';ctx.beginPath();ctx.ellipse(s*.30,-s*.88,s*.08,s*.19,1.0,0,7);ctx.fill()
    if(!isPlayer){ // ライバルは顔が見える
      ctx.fillStyle='#333';ctx.beginPath();ctx.ellipse(-s*.14,-s*.58,s*.045,s*.075,0,0,7);ctx.fill()
      ctx.beginPath();ctx.ellipse(s*.14,-s*.58,s*.045,s*.075,0,0,7);ctx.fill()
      ctx.fillStyle='rgba(244,93,143,.75)'
      ctx.beginPath();ctx.ellipse(-s*.26,-s*.44,s*.09,s*.055,0,0,7);ctx.fill()
      ctx.beginPath();ctx.ellipse(s*.26,-s*.44,s*.09,s*.055,0,0,7);ctx.fill()}
    ctx.restore()
  }
  function draw(){
    const st=state;if(!st)return
    const w=canvas.width,h=canvas.height;if(!w)return
    // 空
    const sky=ctx.createLinearGradient(0,0,0,h*.62)
    sky.addColorStop(0,'#5db9ec');sky.addColorStop(.7,'#aee3f7');sky.addColorStop(1,'#e8f9ff')
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#fff3b0';ctx.beginPath();ctx.arc(w*.82,h*.13,w*.07,0,7);ctx.fill()
    // 雲と空島（視差）
    ctx.fillStyle='rgba(255,255,255,.92)'
    for(let i=0;i<7;i++){const cx=((i*173-st.skyX*2.2)%(w+240)+(w+240))%(w+240)-120,cy=h*(.07+(i%3)*.07),s=w*(.05+(i%3)*.018)
      ctx.beginPath();ctx.ellipse(cx,cy,s*1.7,s*.55,0,0,7);ctx.ellipse(cx+s,cy+s*.15,s*1.2,s*.45,0,0,7);ctx.fill()}
    for(let i=0;i<4;i++){const cx=((i*311-st.skyX*4.5)%(w+320)+(w+320))%(w+320)-160,cy=h*(.30+(i%2)*.06),s=w*.10
      ctx.fillStyle='#79c98a';ctx.beginPath();ctx.ellipse(cx,cy,s,s*.30,0,Math.PI,0);ctx.fill()
      ctx.fillStyle='#b08968';ctx.beginPath();ctx.moveTo(cx-s,cy);ctx.lineTo(cx+s,cy);ctx.lineTo(cx,cy+s*.85);ctx.closePath();ctx.fill()
      ctx.fillStyle='#4e9e5f';ctx.beginPath();ctx.arc(cx-s*.3,cy-s*.32,s*.22,0,7);ctx.arc(cx+s*.25,cy-s*.26,s*.17,0,7);ctx.fill()}
    // コース
    const renderPos=st.pos%trackLen
    const baseSeg=Math.floor(renderPos/SEG)%segs.length
    const basePct=(renderPos%SEG)/SEG
    const playerY=lerp(segs[baseSeg].y1,segs[baseSeg].y2,basePct)
    let maxY=h,x=0,dx=-(segs[baseSeg].curve*basePct)
    const drawn=[]
    for(let n=0;n<DRAW;n++){
      const seg=segs[(baseSeg+n)%segs.length]
      const looped=baseSeg+n>=segs.length
      const camZ=renderPos-PLAYER_Z-(looped?trackLen:0)
      const p1={wx:x,wy:seg.y1,wz:(baseSeg+n)*SEG},p2={wx:x+dx,wy:seg.y2,wz:(baseSeg+n+1)*SEG}
      for(const p of[p1,p2]){const cz=p.wz-camZ;p.scale=CAM_D/Math.max(1,cz)
        p.sx=w/2+p.scale*(p.wx-st.x*ROAD)*w/2
        p.sy=h*.56-p.scale*(p.wy-(playerY+CAM_H))*h/2
        p.sw=p.scale*ROAD*w/2}
      x+=dx;dx+=seg.curve
      if(p1.sy>=maxY||p2.sy>=p1.sy&&n>2){drawn.push(null);continue}
      maxY=p1.sy;drawn.push({seg,p1,p2,n})
    }
    for(let n=DRAW-1;n>=0;n--){const d=drawn[n];if(!d)continue;const{seg,p1,p2}=d
      const alt=(seg.index>>1)%2===0
      ctx.fillStyle=alt?'#69bd72':'#5fb368';ctx.fillRect(0,p2.sy,w,p1.sy-p2.sy+1)
      const r1=p1.sw*.09,r2=p2.sw*.09
      poly(p1.sx-p1.sw-r1,p1.sy,p1.sx-p1.sw,p1.sy,p2.sx-p2.sw,p2.sy,p2.sx-p2.sw-r2,p2.sy,alt?'#ff8fa3':'#fff5f5')
      poly(p1.sx+p1.sw+r1,p1.sy,p1.sx+p1.sw,p1.sy,p2.sx+p2.sw,p2.sy,p2.sx+p2.sw+r2,p2.sy,alt?'#ff8fa3':'#fff5f5')
      const startLine=seg.index===0
      poly(p1.sx-p1.sw,p1.sy,p1.sx+p1.sw,p1.sy,p2.sx+p2.sw,p2.sy,p2.sx-p2.sw,p2.sy,
        startLine?'#f7f7f7':alt?'#8fd6e8':'#84cde4')
      if(alt&&!startLine){const lw=p1.sw*.035
        poly(p1.sx-lw,p1.sy,p1.sx+lw,p1.sy,p2.sx+p2.sw*.035,p2.sy,p2.sx-p2.sw*.035,p2.sy,'rgba(255,255,255,.75)')}
      // アイテム
      for(const it of seg.items){if(it.taken)continue
        const ix=p1.sx+it.x*p1.sw,iy=p1.sy,s=p1.sw*.30
        if(s<2)continue
        if(it.type==='boost'){poly(ix-p1.sw*.5,p1.sy,ix+p1.sw*.5,p1.sy,
            p2.sx+(it.x)*p2.sw+p2.sw*.5,p2.sy,p2.sx+it.x*p2.sw-p2.sw*.5,p2.sy,'rgba(255,210,80,.9)')
          ctx.fillStyle='#ff8c42';ctx.beginPath();const ay=(p1.sy+p2.sy)/2
          ctx.moveTo(ix-s*.4,ay);ctx.lineTo(ix+s*.4,ay);ctx.lineTo(ix,ay-s*.35);ctx.closePath();ctx.fill()}
        else if(it.type==='star'){const bobY=Math.sin(performance.now()/300+seg.index)*s*.12
          ctx.save();ctx.translate(ix,iy-s*.75+bobY);ctx.rotate(performance.now()/700)
          ctx.fillStyle='#ffd93d';ctx.strokeStyle='#e8a13a';ctx.lineWidth=Math.max(1,s*.06);ctx.beginPath()
          for(let k=0;k<10;k++){const a=k*Math.PI/5-Math.PI/2,rr=k%2?s*.22:s*.5
            ctx[k?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr)}
          ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
        else if(it.type==='rock'){ctx.fillStyle='#8d99ae';ctx.strokeStyle='#5d6b82';ctx.lineWidth=Math.max(1,s*.05)
          ctx.beginPath();ctx.moveTo(ix-s*.55,iy);ctx.lineTo(ix-s*.35,iy-s*.75);ctx.lineTo(ix+s*.1,iy-s*1.0)
          ctx.lineTo(ix+s*.55,iy-s*.45);ctx.lineTo(ix+s*.5,iy);ctx.closePath();ctx.fill();ctx.stroke()}
        else if(it.type==='ramp'){poly(ix-s*.8,iy,ix+s*.8,iy,ix+s*.55,iy-s*.55,ix-s*.55,iy-s*.55,'#ffb347')
          ctx.strokeStyle='#e07b39';ctx.lineWidth=Math.max(1,s*.07);ctx.strokeRect(ix-s*.55,iy-s*.55,s*1.1,s*.08)}
      }
    }
    // ライバル
    const sorted=[...st.rivals].sort((a,b)=>b.dist-a.dist)
    for(const r of sorted){const ahead=r.dist-st.pos
      if(ahead<-300||ahead>DRAW*SEG*.92)continue
      const n=Math.floor(ahead/SEG)+Math.floor((renderPos%SEG)/SEG)
      const d=drawn[clamp(n,0,DRAW-1)];if(!d)continue
      const s=d.p1.sw*.44;if(s<3)continue
      drawMachine(d.p1.sx+r.lane*d.p1.sw,d.p1.sy-s*.55,s,r.color,r.machine,
        Math.sin(st.time*2+r.phase)*.06,Math.sin(st.time*7+r.phase)*s*.05,false,false)}
    // プレイヤー
    const airPx=st.air*.16
    const tilt=(st.steer||0)*.28+(st.spin>0?Math.sin(performance.now()/60)*.5:0)
    drawMachine(w/2+(st.steer||0)*w*.03,h*.86-airPx,w*.21,'#ffb7c9','#ffd93d',tilt,
      Math.sin(performance.now()/240)*4,st.boosting>0,true)
    if(st.boosting>0){ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=3
      for(let i=0;i<8;i++){const y=Math.random()*h,x0=Math.random()<.5?Math.random()*w*.2:w-Math.random()*w*.2
        ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0,y+40+Math.random()*50);ctx.stroke()}}
    // HUD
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
}
