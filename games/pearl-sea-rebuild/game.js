import {dayLength,maxNets,sites,quality,cages,labels,pearlColors,fresh,reading,stage,tick,advance,work,prices,sell,record,implantCost,expansionCost} from './model.mjs?v=4'
import {setSound,harvestSound,purchaseSound,splashSound,implantSound,cleanSound,rareSound} from './sound.js?v=4'

const saveKey='pearl-sea-rebuild-v1'
const get=id=>document.getElementById(id)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
function load(fallback=fresh()){
  try{
    const saved=JSON.parse(localStorage.getItem(saveKey))
    if(saved?.beds&&saved.stock&&Number.isFinite(saved.updated)){
      const farm={...fresh(),...saved}
      if(!farm.collection||typeof farm.collection!=='object')farm.collection=fresh().collection
      if(!farm.collection.colors||typeof farm.collection.colors!=='object')farm.collection.colors={}
      return farm
    }
  }catch{}
  return fallback
}
let farm=load(),selected=0,tab='work',metric=0,busy=false,fleetSig=''
if(!farm.history.length)record(farm)
let sound=true
try{sound=localStorage.getItem(saveKey+':sound')!=='off'}catch{}
get('sound').setAttribute('aria-pressed',String(sound))
document.addEventListener('click',()=>{if(sound)setSound(true)},{once:true,capture:true})
get('sound').onclick=()=>{
  sound=!sound
  setSound(sound)
  try{localStorage.setItem(saveKey+':sound',sound?'on':'off')}catch{}
  get('sound').setAttribute('aria-pressed',String(sound))
}
function save(){
  try{localStorage.setItem(saveKey,JSON.stringify(farm))}
  catch{get('note').textContent='この環境では進み具合を保存できません。'}
}
function reconcile(){
  farm=load(farm)
  const {day,lost}=farm
  if(!advance(farm,Date.now()))return
  if(day!==farm.day||lost!==farm.lost){
    get('note').textContent=farm.lost>lost?'貝が '+(farm.lost-lost)+'つ失われました。':'操業 '+farm.day+'日目。最新の海況を確認できます。'
  }
  save()
}
const vibrate=pattern=>{try{navigator.vibrate?.(pattern)}catch{}}
const button=(label,action,disabled=false)=>'<button data-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
const total=items=>items.reduce((sum,item)=>sum+item,0)
const metrics=[
  {name:'水温',key:'temp',unit:'℃',max:35,color:'#ffbd83'},
  {name:'えさ（プランクトン）',key:'food',unit:'',max:5,color:'#82d6a2'},
  {name:'溶存酸素',key:'oxygen',unit:'mg/L',max:10,color:'#87d8ee'},
  {name:'育つ速さ',key:'rate',unit:'倍',max:1.6,color:'#e1c3fe'}
]
function conditions(){
  const sea=reading(farm.site,farm.day)
  const gauges=metrics.map(item=>{
    const value=sea[item.key]
    return '<div class="gauge"><span>'+item.name+'</span><b>'+Number(value.toFixed(2))+' '+item.unit+'</b>'+
      '<meter min="0" max="'+item.max+'" value="'+value+'" style="--metric:'+item.color+'"></meter></div>'
  }).join('')
  return '<h3>今日の海況 · '+sea.name+'</h3><div class="gauges">'+gauges+'</div>'+
    '<p>'+(sea.red?'赤潮警報が出ています。':sea.debris?'漂着ごみに注意。':'赤潮・漂着ごみの警報なし。')+'</p>'+
    '<h3>海況の推移 · 最大30日</h3><div class="metrics">'+metrics.map((item,i)=>'<button data-action="metric'+i+'" aria-pressed="'+(metric===i)+'">'+item.name+'</button>').join('')+'</div>'+
    '<canvas id="history" height="105" aria-label="'+metrics[metric].name+'の推移"></canvas>'+
    '<details><summary>数値と漁場の記録</summary><ol class="history-values">'+farm.history.map(point=>{
      const water=reading(point.site,point.day)
      return '<li>'+point.day+'日目 · '+water.name+' · '+Number(water[metrics[metric].key].toFixed(2))+' '+metrics[metric].unit+'</li>'
    }).join('')+'</ol></details><details><summary>くわしい説明</summary><p>水温・えさ・酸素はゲーム内の推定値です。45秒で1日、留守中は1回につき最大5日ぶん進みます。</p></details>'
}
function drawHistory(){
  const chart=get('history')
  if(!chart)return
  const item=metrics[metric],points=farm.history
  const width=Math.max(220,chart.clientWidth),height=105,pad=30
  chart.width=width*devicePixelRatio;chart.height=height*devicePixelRatio
  const ctx=chart.getContext('2d')
  ctx.scale(devicePixelRatio,devicePixelRatio)
  ctx.font='10px system-ui';ctx.fillStyle='#b0d2ca';ctx.strokeStyle='#487276'
  for(let i=0;i<=2;i++){
    const y=10+i*38
    ctx.fillText(String(item.max*(1-i/2)),2,y+3)
    ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(width-10,y);ctx.stroke()
  }
  const pointAt=(point,index)=>[pad+(width-pad-10)*index/Math.max(1,points.length-1),86-76*reading(point.site,point.day)[item.key]/item.max]
  ctx.strokeStyle=item.color;ctx.fillStyle=item.color;ctx.lineWidth=2
  ctx.beginPath()
  points.forEach((point,index)=>{const [x,y]=pointAt(point,index);if(index)ctx.lineTo(x,y);else ctx.moveTo(x,y)})
  ctx.stroke()
  points.forEach((point,index)=>{const [x,y]=pointAt(point,index);ctx.beginPath();ctx.arc(x,y,2.4,0,Math.PI*2);ctx.fill()})
  ctx.fillText(points[0].day+'日目',pad,102)
  if(points.length>1)ctx.fillText(points.at(-1).day+'日目',width-46,102)
}
function collectionHtml(){
  const c=farm.collection
  if(!c||!c.total)return ''
  const chips=pearlColors.filter(color=>c.colors[color.name]).map(color=>
    '<span class="chip"><span class="dot" style="background:radial-gradient(circle at 32% 28%,#fff,'+color.mid+' 55%,'+color.edge+')"></span>'+color.name+' ×'+c.colors[color.name]+'</span>').join('')
  return '<div class="collection"><span>集めた真珠</span>'+chips+
    '<span class="chip">いちばん大きい '+c.biggest+'mm</span>'+
    (c.best>=0?'<span class="chip">最高 '+quality[c.best]+'</span>':'')+
    (c.rare?'<span class="chip">✨レア ×'+c.rare+'</span>':'')+'</div>'
}
function desk(){
  if(tab==='conditions')return conditions()
  if(tab==='chart'){
    return '<h3>漁場を選ぶ</h3>'+sites.map((place,index)=>{
      const info=reading(index,farm.day)
      const fee=index===farm.site?0:4
      return '<div class="line"><span><b>'+place.name+'</b><br>'+info.temp+'℃ · '+(info.red?'⚠ 赤潮':info.debris?'ごみ注意':'平常')+' · 育つ速さ '+(info.rate>=.95?'速い':info.rate>=.75?'ふつう':'ゆっくり')+'</span>'+
        button(index===farm.site?'ここにいる':'移す · 4コイン','site'+index,index===farm.site||farm.coins<fee)+'</div>'
    }).join('')
  }
  if(tab==='market'){
    const quote=prices(farm.day)
    const expected=farm.stock.reduce((sum,count,index)=>sum+(count?Math.ceil(count*quote[index]/100):0),0)
    const good=farm.stock[1]+farm.stock[2]
    return '<h3>市場 · 真珠 '+total(farm.stock)+'粒</h3><div class="stock">'+quality.map((label,index)=>'<span>'+label+'<b>'+farm.stock[index]+'粒</b><small>100粒で'+quote[index]+'コイン</small></span>').join('')+'</div>'+
      '<div class="actions">'+button(total(farm.stock)?'全部売る ＋'+expected+'コイン':'売る真珠がない','sell',!total(farm.stock))+
      (good>=300?button('工房へ300粒納品','order'):'')+'</div>'+
      (good<300?'<p>工房の注文まで、上珠以上あと'+(300-good)+'粒</p>':'')+collectionHtml()+
      '<details><summary>これまでの記録</summary><p>売上 '+farm.sales+' ／ 支出 '+farm.spent+' ／ 差引 '+(farm.sales-farm.spent)+'コイン · 納品 '+farm.orders+'回</p></details>'
  }
  const bed=farm.beds[selected],phase=stage(bed)
  const actions={
    empty:()=>button('🐚 100こ · 無料','seed100')+button('🐚 500こ · 15コイン','seed500',farm.coins<15)+button('🐚 1,000こ · 30コイン','seed1000',farm.coins<30),
    nursery:()=>'',implant:()=>button('核を入れる · '+implantCost(bed.count)+'コイン','implant',farm.coins<implantCost(bed.count)),
    grow:()=>'',harvest:()=>button('✨ 真珠をとる！','harvest')
  }
  const ready=farm.beds.findIndex(b=>stage(b)==='harvest')
  const implantReady=farm.beds.findIndex(b=>stage(b)==='implant')
  const mission=ready>=0?'✨ '+(ready+1)+'番の網で真珠がとれるよ！'
    :implantReady>=0?'🐚 '+(implantReady+1)+'番の網に核を入れられるよ'
    :farm.beds.every(b=>!b)?(total(farm.stock)?'💰 市場で真珠を売ろう':'🐚 まずは小さい貝を入れよう')
    :'🌊 貝が育つのを待とう。よごれたら掃除してね'
  const pct=bed?Math.round(bed.progress*100):0
  return '<p class="mission">'+mission+'</p><h3>'+cages[selected]+' · '+labels[phase]+'</h3>'+
    (bed?'<div class="bedbar"><span style="width:'+pct+'%"></span></div><p>貝 '+bed.count.toLocaleString()+'こ · 元気 '+Math.round(bed.health)+'%'+(bed.fouling>=1?' · よごれあり':'')+(bed.debris?' · ごみあり':'')+' · 育ち具合 '+pct+'%</p>':'')+
    '<div class="actions primary-actions">'+actions[phase]()+
    (bed&&(bed.fouling>=.5||bed.debris)?button('🧹 網を掃除','clean'):'')+
    (farm.sales>0&&farm.beds.length<maxNets?button('網を増やす · '+expansionCost(farm.beds.length)+'コイン','expand',farm.coins<expansionCost(farm.beds.length)):'')+'</div>'
}
function badgeFor(bed){
  const phase=stage(bed)
  if(phase==='harvest')return '✨'
  if(phase==='implant')return '👆'
  if(bed&&(bed.fouling>=.5||bed.debris))return '🧹'
  if(phase==='empty')return '＋'
  return ''
}
function shellSize(bed){
  if(!bed)return 13
  return Math.round(13+(bed.implanted?9:bed.progress*9))
}
function render(){
  const sea=reading(farm.site,farm.day)
  get('coins').textContent=farm.coins.toLocaleString()+' コイン'
  get('clock').textContent='貝 '+farm.beds.reduce((sum,bed)=>sum+(bed?.count??0),0).toLocaleString()+'こ ／ 翌朝まで '+Math.ceil((1-farm.phase)*dayLength/1000)+'秒'
  get('day').textContent='操業 '+farm.day+'日目'
  get('alert').textContent=sea.red?'赤潮警報':sea.debris?'漂着ごみ注意':'海況 平常'
  document.querySelector('.sea').dataset.red=sea.red
  get('site').textContent=sea.name
  get('water').textContent=sea.temp+'℃ · えさ '+(sea.food>=2.8?'多い':sea.food>=1.8?'ふつう':'少ない')+' · 育つ速さ '+(sea.rate>=.95?'速い':sea.rate>=.75?'ふつう':'ゆっくり')
  const sig=tab+'|'+selected+'|'+farm.beds.map(bed=>stage(bed)+':'+(bed?.count??0)+':'+badgeFor(bed)).join(',')
  if(sig!==fleetSig){
    fleetSig=sig
    get('fleet').innerHTML=farm.beds.map((bed,index)=>{
      const phase=stage(bed)
      return '<button class="cage'+(phase==='harvest'||phase==='implant'?' ready':'')+(bed&&(bed.fouling>=.5||bed.debris)?' dirty':'')+
        '" style="--d:'+(-index*1.35)+'s" data-index="'+index+'" aria-pressed="'+(tab==='work'&&selected===index)+'"><b>'+cages[index]+'</b>'+
        '<span class="viz"><span class="shell" style="font-size:'+shellSize(bed)+'px">🐚</span>'+
        (bed?.implanted?'<span class="pearldot"></span>':'')+
        (badgeFor(bed)?'<span class="badge">'+badgeFor(bed)+'</span>':'')+'</span>'+
        '<span>'+({empty:'あいてる',nursery:'貝が育ち中',implant:'核入れOK！',grow:'真珠が育ち中',harvest:'とれる！'})[phase]+'</span>'+
        '<progress max="1" value="'+(bed?.progress??0)+'" aria-label="育成の進み具合"></progress></button>'
    }).join('')
  }else{
    farm.beds.forEach((bed,index)=>{
      const control=get('fleet').children[index]
      if(!control)return
      control.querySelector('progress').value=bed?.progress??0
      const shell=control.querySelector('.shell')
      if(shell)shell.style.fontSize=shellSize(bed)+'px'
    })
  }
  const markup=desk()
  if(get('desk').dataset.view!==markup){
    get('desk').innerHTML=markup
    get('desk').dataset.view=markup
    drawHistory()
  }
  for(const control of document.querySelectorAll('[data-tab]'))control.setAttribute('aria-pressed',String(control.dataset.tab===tab))
  if(reducedMotion)drawSea(0)
}

/* ---------- 海面キャンバス：揺れるブイ・網・貝 ---------- */
const canvas=get('seaCanvas'),ctx=canvas.getContext('2d')
let netSpots=[],particles=[],ripples=[]
function spawnBubbles(x,y,count=12){
  for(let i=0;i<count;i++)particles.push({kind:'bubble',x:x+(Math.random()-.5)*46,y:y+(Math.random()-.5)*16,r:1.6+Math.random()*3.6,vy:.35+Math.random()*.7,life:1})
}
function spawnSparkles(x,y,count=10){
  for(let i=0;i<count;i++)particles.push({kind:'spark',x:x+(Math.random()-.5)*70,y:y+(Math.random()-.5)*40,r:2+Math.random()*3,vy:.2+Math.random()*.4,life:1})
}
function drawShell(x,y,size,open,glow){
  ctx.save();ctx.translate(x,y)
  const grad=ctx.createLinearGradient(0,-size,0,size)
  grad.addColorStop(0,'#f9e7d6');grad.addColorStop(.55,'#eec9ae');grad.addColorStop(1,'#c98a63')
  ctx.fillStyle=grad
  ctx.beginPath();ctx.ellipse(0,size*.22,size,size*.62,0,0,Math.PI);ctx.closePath();ctx.fill()
  ctx.save();ctx.translate(0,-size*.08);ctx.rotate(open?-.5:-.06)
  ctx.beginPath();ctx.ellipse(0,0,size,size*.66,0,Math.PI,0);ctx.closePath();ctx.fill()
  ctx.strokeStyle='rgba(150,90,55,.5)';ctx.lineWidth=1
  for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(i*size*.42,-size*.58);ctx.stroke()}
  ctx.restore()
  if(glow>0){
    const pearl=ctx.createRadialGradient(-glow*.3,-glow*.3,1,0,0,glow*1.9)
    pearl.addColorStop(0,'rgba(255,255,255,.95)');pearl.addColorStop(.45,'rgba(255,233,184,.85)');pearl.addColorStop(1,'rgba(255,233,184,0)')
    ctx.fillStyle=pearl;ctx.beginPath();ctx.arc(0,-size*.05,glow*1.9,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#fff6e8';ctx.beginPath();ctx.arc(0,-size*.05,glow,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
}
function drawSea(now){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const dpr=Math.min(2,devicePixelRatio||1)
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=w*dpr;canvas.height=h*dpr}
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,w,h)
  const t=reducedMotion?0:now/1000
  const red=document.querySelector('.sea').dataset.red==='true'
  const water=ctx.createLinearGradient(0,0,0,h)
  if(red){water.addColorStop(0,'rgba(120,52,38,.62)');water.addColorStop(1,'rgba(58,23,36,.86)')}
  else{water.addColorStop(0,'rgba(18,105,110,.55)');water.addColorStop(.5,'rgba(10,70,82,.68)');water.addColorStop(1,'rgba(5,42,52,.88)')}
  ctx.fillStyle=water;ctx.fillRect(0,0,w,h)
  // 光の筋
  ctx.save();ctx.globalCompositeOperation='lighter'
  for(let i=0;i<4;i++){
    const x=w*(.14+i*.24)+Math.sin(t*.22+i*1.7)*16
    const ray=ctx.createLinearGradient(x,0,x+44,h)
    ray.addColorStop(0,'rgba(190,243,213,.07)');ray.addColorStop(1,'rgba(190,243,213,0)')
    ctx.fillStyle=ray
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+30,0);ctx.lineTo(x+86,h);ctx.lineTo(x+18,h);ctx.closePath();ctx.fill()
  }
  ctx.restore()
  // 水面の波
  for(let row=0;row<3;row++){
    ctx.strokeStyle='rgba(210,245,230,'+(.34-row*.09)+')';ctx.lineWidth=1.6
    ctx.beginPath()
    for(let x=0;x<=w;x+=6){
      const y=12+row*13+Math.sin(x/46+t*.9+row*1.4)*3.2
      if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)
    }
    ctx.stroke()
  }
  // ただよう泡・プランクトン
  ctx.fillStyle='rgba(220,248,238,.5)'
  for(let i=0;i<22;i++){
    const bx=(i*67)%w+Math.sin(t*.5+i)*5
    const by=h-((i*43+t*(7+i%5))%(h*.92))
    ctx.beginPath();ctx.arc(bx,by,1+(i%3)*.7,0,Math.PI*2);ctx.fill()
  }
  // 網とブイ
  const n=farm.beds.length
  netSpots=[]
  farm.beds.forEach((bed,index)=>{
    const cx=w*(index+.5)/n
    const bobY=reducedMotion?0:Math.sin(t*1.05+index*1.35)*4.5
    const buoyY=h*.365+bobY
    const sway=reducedMotion?0:Math.sin(t*.72+index*1.1)*.055
    const netW=Math.min(66,w/n*.74),netH=Math.min(66,h*.27)
    const netTop=buoyY+24,netCx=cx+Math.sin(sway)*netH*.6,netCy=netTop+netH/2
    netSpots.push({x:netCx,y:netCy,r:Math.max(34,netW*.72),buoyY})
    // ロープ
    ctx.strokeStyle='rgba(232,220,190,.75)';ctx.lineWidth=1.6
    ctx.beginPath();ctx.moveTo(cx,buoyY+7);ctx.quadraticCurveTo(cx+Math.sin(sway)*14,netTop-8,netCx,netTop);ctx.stroke()
    // 選択リング
    if(tab==='work'&&selected===index){
      ctx.save();ctx.strokeStyle='rgba(255,233,184,'+(.65+Math.sin(t*2.4)*.25)+')';ctx.lineWidth=2;ctx.setLineDash([6,5])
      ctx.beginPath();ctx.ellipse(netCx,netCy,netW*.66,netH*.62,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    }
    // 網
    ctx.save();ctx.translate(netCx,netTop);ctx.rotate(sway)
    ctx.beginPath()
    ctx.moveTo(-netW/2,0);ctx.lineTo(netW/2,0);ctx.lineTo(netW*.34,netH);ctx.quadraticCurveTo(0,netH+9,-netW*.34,netH);ctx.closePath()
    ctx.fillStyle=bed?'rgba(16,58,64,.55)':'rgba(16,58,64,.28)';ctx.fill()
    ctx.save();ctx.clip()
    ctx.strokeStyle='rgba(190,230,214,.4)';ctx.lineWidth=1
    for(let x=-netW;x<netW;x+=9){
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+netH*.5,netH+8);ctx.stroke()
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-netH*.5,netH+8);ctx.stroke()
    }
    if(bed&&bed.fouling>0){
      ctx.fillStyle='rgba(110,180,90,'+Math.min(.5,bed.fouling*.18)+')'
      for(let i=0;i<7;i++){ctx.beginPath();ctx.arc(-netW/2+((i*29)%Math.max(10,netW)),(i*17)%netH,6+(i%3)*3,0,Math.PI*2);ctx.fill()}
    }
    if(bed?.debris){
      ctx.fillStyle='rgba(150,110,70,.85)'
      ctx.fillRect(-netW*.28,netH*.3,15,5);ctx.fillRect(netW*.08,netH*.58,12,5)
    }
    ctx.restore()
    ctx.beginPath()
    ctx.moveTo(-netW/2,0);ctx.lineTo(netW/2,0);ctx.lineTo(netW*.34,netH);ctx.quadraticCurveTo(0,netH+9,-netW*.34,netH);ctx.closePath()
    ctx.strokeStyle='rgba(220,240,228,.8)';ctx.lineWidth=1.6;ctx.stroke()
    // 貝たち
    if(bed){
      const grow=bed.implanted?1:.45+bed.progress*.55
      const size=(6.5+grow*6.5)*Math.min(1,netW/58)
      const glow=bed.implanted?1.6+bed.progress*4.6*(1+Math.sin(t*2.2+index)*.12):0
      const spots=[[-.24,.34],[.22,.3],[0,.58],[-.2,.76],[.24,.74]]
      spots.forEach(([fx,fy],i)=>drawShell(fx*netW,fy*netH,size*(i===2?1.18:.88),stage(bed)==='harvest',i===2?glow:glow*.55))
    }else{
      ctx.fillStyle='rgba(255,233,184,.9)';ctx.font='bold 19px system-ui';ctx.textAlign='center'
      ctx.fillText('＋',0,netH*.58)
    }
    ctx.restore()
    // ブイ
    ctx.save();ctx.translate(cx,buoyY);ctx.rotate(reducedMotion?0:Math.sin(t*1.05+index*1.35)*.09)
    ctx.fillStyle='#e86a4e';ctx.beginPath();ctx.ellipse(0,0,15,8.5,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#fff3d6';ctx.beginPath();ctx.ellipse(0,-2.4,15,4.6,0,Math.PI,0);ctx.fill()
    ctx.fillStyle='#c74e35';ctx.fillRect(-2.2,-13,4.4,7)
    ctx.restore()
    ctx.strokeStyle='rgba(220,248,238,.45)';ctx.lineWidth=1.3
    ctx.beginPath();ctx.ellipse(cx,buoyY+9,20+Math.sin(t*1.4+index)*3,4.4,0,0,Math.PI*2);ctx.stroke()
    // 状態アイコン
    const badge=badgeFor(bed)
    if(badge&&badge!=='＋'){
      ctx.font='16px system-ui';ctx.textAlign='center'
      ctx.fillText(badge,cx,buoyY-20+(reducedMotion?0:Math.sin(t*2+index)*2.6))
    }
  })
  // 波紋
  ripples=ripples.filter(ripple=>ripple.life>0)
  for(const ripple of ripples){
    ripple.r+=1.5;ripple.life-=.022
    ctx.strokeStyle='rgba(225,250,240,'+(ripple.life*.7)+')';ctx.lineWidth=1.8
    ctx.beginPath();ctx.ellipse(ripple.x,ripple.y,ripple.r,ripple.r*.34,0,0,Math.PI*2);ctx.stroke()
  }
  // 泡・きらきら
  particles=particles.filter(p=>p.life>0&&p.y>-12)
  for(const p of particles){
    p.y-=p.vy;p.x+=Math.sin(t*3+p.r*7)*.35;p.life-=.011
    if(p.kind==='bubble'){
      ctx.strokeStyle='rgba(225,250,240,'+(p.life*.85)+')';ctx.lineWidth=1.2
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.stroke()
      ctx.fillStyle='rgba(255,255,255,'+(p.life*.7)+')'
      ctx.beginPath();ctx.arc(p.x-p.r*.35,p.y-p.r*.35,p.r*.28,0,Math.PI*2);ctx.fill()
    }else{
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(t*2+p.r)
      ctx.fillStyle='rgba(255,233,160,'+p.life+')'
      ctx.beginPath()
      for(let i=0;i<4;i++){ctx.lineTo(0,-p.r*2.1);ctx.lineTo(p.r*.55,-p.r*.55);ctx.rotate(Math.PI/2)}
      ctx.closePath();ctx.fill();ctx.restore()
    }
  }
}
function seaLoop(now){drawSea(now);requestAnimationFrame(seaLoop)}
if(!reducedMotion)requestAnimationFrame(seaLoop)

/* ---------- 貝が開く演出・出来栄えモーダル ---------- */
const stageEl=get('stage'),bigShell=get('bigShell')
function sparkleLayer(count=9){
  const layer=get('stageSparkles');layer.innerHTML=''
  for(let i=0;i<count;i++){
    const s=document.createElement('span');s.textContent='✨'
    s.style.left=(4+Math.random()*86)+'%';s.style.top=(2+Math.random()*62)+'%'
    s.style.animationDelay=(Math.random()*.8)+'s'
    layer.append(s)
  }
}
function openStage(text){
  busy=true
  bigShell.className='bigshell'
  get('stageSparkles').innerHTML=''
  get('pearlInfo').hidden=true
  get('stageClose').hidden=true
  get('stageMarket').hidden=true
  get('stageText').textContent=text
  stageEl.hidden=false
}
function closeStage(){stageEl.hidden=true;busy=false;render()}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,reducedMotion?Math.min(ms,140):ms))
async function playImplant(){
  openStage('貝が開くよ…')
  vibrate(18)
  await wait(420)
  bigShell.classList.add('open')
  await wait(560)
  bigShell.classList.add('drop-nucleus')
  get('stageText').textContent='核が入る…'
  await wait(720)
  bigShell.classList.remove('open')
  vibrate([24,40,24])
  await wait(520)
  sparkleLayer(7)
  get('stageText').textContent='核を入れたよ！真珠が育ちはじめる ✨'
  get('stageClose').hidden=false
  await wait(1500)
  if(!stageEl.hidden&&get('pearlInfo').hidden)closeStage()
}
async function playHarvest(pearl){
  const color=pearlColors[pearl.color]??pearlColors[0]
  openStage('貝が開くよ…')
  const pearlPx=Math.round(66+pearl.size*3.4)
  get('bigPearl').style.width=pearlPx+'px';get('bigPearl').style.height=pearlPx+'px';get('bigPearl').style.marginLeft=(-pearlPx/2)+'px'
  get('bigPearl').style.background='radial-gradient(circle at 32% 26%,#fff 0 12%,'+color.base+' 34%,'+color.mid+' 68%,'+color.edge+' 100%)'
  get('bigPearl').style.boxShadow='0 0 '+(pearl.rare?56:34)+'px '+color.glow+',inset -10px -12px 22px #0003'
  vibrate(18)
  await wait(460)
  bigShell.classList.add('open')
  await wait(600)
  bigShell.classList.add('show-pearl')
  if(pearl.rare)bigShell.classList.add('rare')
  sparkleLayer(pearl.rare?15:9)
  vibrate(pearl.rare?[30,50,30,50,60]:[26,45,26])
  get('stageText').textContent=pearl.rare?'✨ レアな真珠だ！ ✨':'真珠がとれた！'
  await wait(650)
  get('pearlInfo').innerHTML='<span class="grade">'+quality[pearl.grade]+'</span>'+
    (pearl.rare?'<span class="rare-tag">レア</span>':'')+
    (pearl.isNewColor?'<span class="new-tag">はじめての色！</span>':'')+
    '<br>'+pearl.colorName+' · 大きさ '+pearl.size+'mm · '+pearl.luster+
    '<br>ぜんぶで '+pearl.count.toLocaleString()+'粒とれたよ'
  get('pearlInfo').hidden=false
  get('stageClose').hidden=false
  get('stageMarket').hidden=false
}
get('stageClose').onclick=closeStage
get('stageMarket').onclick=()=>{tab='market';closeStage()}
stageEl.addEventListener('click',event=>{
  if(event.target===stageEl&&!get('stageClose').hidden)closeStage()
})

/* ---------- 操作 ---------- */
function primaryFor(index){
  const bed=farm.beds[index],phase=stage(bed)
  if(phase==='implant')return 'implant'
  if(phase==='harvest')return 'harvest'
  if(bed&&(bed.fouling>=.5||bed.debris))return 'clean'
  return null
}
function doAction(action){
  if(busy)return
  reconcile()
  let message
  if(action.startsWith('metric')){metric=Number(action.at(-1));render();return}
  if(action.startsWith('site')){
    const index=Number(action.at(-1))
    if(farm.coins>=4&&farm.site!==index){
      farm.coins-=4;farm.spent+=4;farm.site=index;record(farm)
      message='網を '+sites[index].name+'へ 移しました。'
      splashSound();vibrate(14)
    }
  }else if(action==='sell'||action==='order'){
    const earned=sell(farm,action==='order')
    if(earned){message='真珠が売れました。＋'+earned+'コイン';purchaseSound();vibrate([18,40,18])}
  }else if(action==='expand'){
    const cost=expansionCost(farm.beds.length)
    if(farm.beds.length<maxNets&&farm.coins>=cost){
      farm.coins-=cost;farm.spent+=cost;farm.beds.push(null)
      message='養殖網を増設しました。';purchaseSound();vibrate(20)
    }
  }else{
    const sow=action.startsWith('seed')
    const spot=netSpots[selected]
    message=work(farm,selected,sow?'seed':action,sow?Number(action.slice(4)):undefined)
    if(message&&action==='harvest'){
      const pearl=farm.lastPearl
      if(pearl?.rare)rareSound();else harvestSound()
      if(spot)spawnSparkles(spot.x,spot.y,16)
      save();render()
      if(pearl)playHarvest(pearl)
    }else if(message&&action==='implant'){
      implantSound()
      if(spot)spawnBubbles(spot.x,spot.y,10)
      save();render()
      playImplant()
    }else if(message&&action==='clean'){
      cleanSound();vibrate([12,30,12])
      if(spot){spawnBubbles(spot.x,spot.y,20);spawnSparkles(spot.x,spot.y,7)}
    }else if(message&&sow){
      splashSound();vibrate(16)
      if(spot){spawnBubbles(spot.x,spot.buoyY+12,16);ripples.push({x:spot.x,y:spot.buoyY+10,r:8,life:1})}
    }else if(message)purchaseSound()
  }
  if(message){
    get('note').textContent=message
    get('note').animate([{opacity:.45},{opacity:1}],{duration:300})
    if(action==='harvest'||action==='sell'||action==='order')celebrate(action==='harvest'?'✨':'🪙')
  }
  save();render()
}
function tapNet(index){
  if(busy)return
  if(tab==='work'&&selected===index){
    const action=primaryFor(index)
    if(action){doAction(action);return}
    const spot=netSpots[index]
    if(spot){spawnBubbles(spot.x,spot.y,8);ripples.push({x:spot.x,y:spot.buoyY+10,r:8,life:1})}
    splashSound();vibrate(8)
    return
  }
  selected=index;tab='work';vibrate(8);render()
}
get('fleet').onclick=event=>{
  const control=event.target.closest('[data-index]')
  if(!control)return
  tapNet(Number(control.dataset.index))
}
canvas.addEventListener('pointerdown',event=>{
  if(busy)return
  const rect=canvas.getBoundingClientRect()
  const x=event.clientX-rect.left,y=event.clientY-rect.top
  let nearest=-1,nearestDist=1e9
  netSpots.forEach((spot,index)=>{
    const dist=Math.hypot(x-spot.x,y-spot.y)
    if(dist<nearestDist){nearestDist=dist;nearest=index}
  })
  if(nearest>=0&&nearestDist<Math.max(52,netSpots[nearest].r+16)){tapNet(nearest);return}
  ripples.push({x,y,r:6,life:1})
  spawnBubbles(x,y,7)
  splashSound();vibrate(6)
})
for(const control of document.querySelectorAll('[data-tab]')){
  control.onclick=()=>{tab=control.dataset.tab;render()}
}
get('desk').onclick=event=>{
  const control=event.target.closest('[data-action]')
  if(!control||control.disabled)return
  doAction(control.dataset.action)
}
function celebrate(icon){
  const layer=document.createElement('div');layer.className='burst';layer.setAttribute('aria-hidden','true')
  for(let i=0;i<14;i++){const s=document.createElement('span');s.textContent=icon;
    s.style.left=(8+Math.random()*84)+'%';s.style.animationDelay=(Math.random()*.35)+'s';layer.append(s)}
  document.body.append(layer);setTimeout(()=>layer.remove(),1800)
}
get('next').onclick=()=>{
  if(busy)return
  reconcile()
  const prior=farm.lost
  tick(farm);farm.updated=Date.now()
  const readyNow=farm.beds.findIndex(b=>stage(b)==='harvest')
  const implantNow=farm.beds.findIndex(b=>stage(b)==='implant')
  get('note').textContent=farm.lost>prior?'貝が '+(farm.lost-prior)+'こ失われました…'
    :readyNow>=0?'✨ '+(readyNow+1)+'番の網で真珠がとれるようになった！'
    :implantNow>=0?'🐚 '+(implantNow+1)+'番の網に核を入れられるようになった！'
    :['朝の見回り。海は穏やかです。','貝たちが少し大きくなりました。','潮の流れが気持ちいい朝です。'][farm.day%3]
  save();render()
}
for(const event of ['contextmenu','selectstart','dblclick']){
  document.addEventListener(event,action=>action.preventDefault())
}
reconcile();save();render()
setInterval(()=>{
  reconcile()
  render()
},1000)

addEventListener('resize',drawHistory)
