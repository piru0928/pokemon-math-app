import {dayLength,maxNets,sites,quality,cages,labels,fresh,reading,stage,tick,advance,work,prices,sell,record,implantCost,expansionCost} from './model.mjs?v=3'
import {setSound,harvestSound,purchaseSound} from './sound.js?v=3'

const saveKey='pearl-sea-rebuild-v1'
const get=id=>document.getElementById(id)
function load(fallback=fresh()){
  try{
    const saved=JSON.parse(localStorage.getItem(saveKey))
    if(saved?.beds&&saved.stock&&Number.isFinite(saved.updated))return {...fresh(),...saved}
  }catch{}
  return fallback
}
let farm=load(),selected=0,tab='work',metric=0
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
      (good<300?'<p>工房の注文まで、上珠以上あと'+(300-good)+'粒</p>':'')+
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
function render(){
  const sea=reading(farm.site,farm.day)
  get('coins').textContent=farm.coins.toLocaleString()+' コイン'
  get('clock').textContent='貝 '+farm.beds.reduce((sum,bed)=>sum+(bed?.count??0),0).toLocaleString()+'こ ／ 翌朝まで '+Math.ceil((1-farm.phase)*dayLength/1000)+'秒'
  get('day').textContent='操業 '+farm.day+'日目'
  get('alert').textContent=sea.red?'赤潮警報':sea.debris?'漂着ごみ注意':'海況 平常'
  document.querySelector('.sea').dataset.red=sea.red
  get('site').textContent=sea.name
  get('water').textContent=sea.temp+'℃ · えさ '+(sea.food>=2.8?'多い':sea.food>=1.8?'ふつう':'少ない')+' · 育つ速さ '+(sea.rate>=.95?'速い':sea.rate>=.75?'ふつう':'ゆっくり')
  const fleet=farm.beds.map((bed,index)=>
    '<button class="cage'+(stage(bed)==='harvest'||stage(bed)==='implant'?' ready':'')+'" data-index="'+index+'" aria-pressed="'+(tab==='work'&&selected===index)+'"><b>'+cages[index]+'</b><span>'+labels[stage(bed)]+(bed?' · '+bed.count.toLocaleString()+'こ':'')+'</span>'+
    '<progress max="1" value="'+(bed?.progress??0)+'" aria-label="育成の進み具合"></progress></button>').join('')
  if(get('fleet').children.length!==farm.beds.length||get('fleet').dataset.selection!==tab+selected){
    get('fleet').innerHTML=fleet
    get('fleet').dataset.selection=tab+selected
  }else{
    farm.beds.forEach((bed,index)=>{
      const control=get('fleet').children[index]
      control.querySelector('span').textContent=labels[stage(bed)]+(bed?' · '+bed.count.toLocaleString()+'こ':'')
      control.querySelector('progress').value=bed?.progress??0
    })
  }
  const markup=desk()
  if(get('desk').dataset.view!==markup){
    get('desk').innerHTML=markup
    get('desk').dataset.view=markup
    drawHistory()
  }
  for(const control of document.querySelectorAll('[data-tab]'))control.setAttribute('aria-pressed',String(control.dataset.tab===tab))
}
get('fleet').onclick=event=>{
  const control=event.target.closest('[data-index]')
  if(!control)return
  selected=Number(control.dataset.index);tab='work';render()
}
for(const control of document.querySelectorAll('[data-tab]')){
  control.onclick=()=>{tab=control.dataset.tab;render()}
}
get('desk').onclick=event=>{
  const control=event.target.closest('[data-action]')
  if(!control||control.disabled)return
  reconcile()
  const action=control.dataset.action
  let message
  if(action.startsWith('metric')){metric=Number(action.at(-1));render();return}
  if(action.startsWith('site')){
    const index=Number(action.at(-1))
    if(farm.coins>=4&&farm.site!==index){
      farm.coins-=4;farm.spent+=4;farm.site=index;record(farm)
      message='網を '+sites[index].name+'へ 移しました。'
    }
  }else if(action==='sell'||action==='order'){
    const earned=sell(farm,action==='order')
    if(earned){message='真珠が売れました。＋'+earned+'コイン';purchaseSound()}
  }else if(action==='expand'){
    const cost=expansionCost(farm.beds.length)
    if(farm.beds.length<maxNets&&farm.coins>=cost){
      farm.coins-=cost;farm.spent+=cost;farm.beds.push(null)
      message='養殖網を増設しました。';purchaseSound()
    }
  }else{
    const sow=action.startsWith('seed')
    message=work(farm,selected,sow?'seed':action,sow?Number(action.slice(4)):undefined)
    if(message&&action==='harvest')harvestSound()
    else if(message)purchaseSound()
  }
  if(message){
    get('note').textContent=message
    get('note').animate([{opacity:.45},{opacity:1}],{duration:300})
    if(action==='harvest'||action==='sell'||action==='order')celebrate(action==='harvest'?'✨':'🪙')
  }
  save();render()
}
function celebrate(icon){
  const layer=document.createElement('div');layer.className='burst';layer.setAttribute('aria-hidden','true')
  for(let i=0;i<14;i++){const s=document.createElement('span');s.textContent=icon;
    s.style.left=(8+Math.random()*84)+'%';s.style.animationDelay=(Math.random()*.35)+'s';layer.append(s)}
  document.body.append(layer);setTimeout(()=>layer.remove(),1800)
}
get('next').onclick=()=>{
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
