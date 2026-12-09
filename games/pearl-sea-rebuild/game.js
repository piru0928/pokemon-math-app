import {dayLength,maxNets,sites,quality,cages,labels,fresh,reading,stage,tick,advance,work,prices,sell,record,implantCost,expansionCost} from './model.mjs?v=2'
import {setSound,harvestSound,purchaseSound} from './sound.js?v=2'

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
  {name:'クロロフィル',key:'food',unit:'µg/L',max:5,color:'#82d6a2'},
  {name:'溶存酸素',key:'oxygen',unit:'mg/L',max:10,color:'#87d8ee'},
  {name:'成長倍率',key:'rate',unit:'倍',max:1.6,color:'#e1c3fe'}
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
    }).join('')+'</ol></details><p>水温・植物プランクトン・酸素はゲーム内の推定値です。90秒で1日、留守中は1回につき最大5日ぶん進みます。</p>'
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
      return '<div class="line"><span><b>'+place.name+'</b> · '+place.km+'km<br>'+info.temp+'℃ · 葉緑素 '+info.food+' µg/L · '+(info.red?'赤潮':info.debris?'漂着ごみ':'平常')+' · 成長 ×'+info.rate.toFixed(2)+'</span>'+
        button(index===farm.site?'停泊中':'移す · 4枚','site'+index,index===farm.site||farm.coins<fee)+'</div>'
    }).join('')
  }
  if(tab==='market'){
    const quote=prices(farm.day)
    return '<h3>市場 · 在庫 '+total(farm.stock)+'粒</h3><p>'+quality.map((label,index)=>label+' '+farm.stock[index]+'粒（単価 '+quote[index]+'枚／100粒）').join(' ／ ')+'</p>'+
      '<div class="actions">'+button('市場で売る','sell',!total(farm.stock))+button('工房へ上珠以上を300粒納品','order',farm.stock[1]+farm.stock[2]<300)+'</div>'+
      '<p>売上 '+farm.sales+' ／ 支出 '+farm.spent+' ／ 差引 '+(farm.sales-farm.spent)+'枚 · 納品 '+farm.orders+'回</p>'
  }
  const bed=farm.beds[selected],phase=stage(bed)
  const actions={
    empty:()=>button('100個体 · 無料','seed100')+button('500個体 · 15枚','seed500',farm.coins<15)+button('1,000個体 · 30枚','seed1000',farm.coins<30),
    nursery:()=>'',implant:()=>button('挿核する · '+implantCost(bed.count)+'枚','implant',farm.coins<implantCost(bed.count)),
    grow:()=>'',harvest:()=>button('浜揚げする','harvest')
  }
  const hint={
    empty:'1枚の網に入れる稚貝の数を選びます。',nursery:'育った母貝には挿核できます。',
    implant:'核と外とう膜の小片を入れ、真珠を育てます。',
    grow:'掃除で潮通しを保ちます。赤潮のときは海図から網を移せます。',
    harvest:'浜揚げした真珠は、状態に応じて選別されます。'
  }
  return '<h3>'+cages[selected]+' · '+labels[phase]+'</h3><p>'+
    (bed?'貝 '+bed.count.toLocaleString()+'個体 · 元気 '+Math.round(bed.health)+'% · 付着物 '+bed.fouling.toFixed(1)+'/3'+(bed.debris?' · ごみあり':'')+'。 ':'')+hint[phase]+'</p>'+
    '<div class="actions">'+actions[phase]()+button('網を掃除','clean',!bed||!bed.fouling&&!bed.debris)+
    (farm.beds.length<maxNets?button('網を増設 · '+expansionCost(farm.beds.length)+'枚','expand',farm.coins<expansionCost(farm.beds.length)):'')+'</div>'
}
function render(){
  const sea=reading(farm.site,farm.day)
  get('coins').textContent=farm.coins.toLocaleString()+' コイン'
  get('clock').textContent='養殖中 '+farm.beds.reduce((sum,bed)=>sum+(bed?.count??0),0).toLocaleString()+' 個体 ／ 翌朝まで '+Math.ceil((1-farm.phase)*dayLength/1000)+'秒'
  get('day').textContent='操業 '+farm.day+'日目'
  get('alert').textContent=sea.red?'赤潮警報':sea.debris?'漂着ごみ注意':'海況 平常'
  document.querySelector('.sea').dataset.red=sea.red
  get('site').textContent=sea.name
  get('water').textContent=sea.temp+'℃ · クロロフィル '+sea.food+' µg/L · 岸から '+sea.km+' km'+(farm.lost?' · 損失 '+farm.lost+'つ':'')
  const fleet=farm.beds.map((bed,index)=>
    '<button class="cage" data-index="'+index+'" aria-pressed="'+(tab==='work'&&selected===index)+'"><b>'+cages[index]+'</b><span>'+labels[stage(bed)]+(bed?' · '+bed.count.toLocaleString()+'個体':'')+'</span>'+
    '<progress max="1" value="'+(bed?.progress??0)+'" aria-label="育成の進み具合"></progress></button>').join('')
  if(get('fleet').children.length!==farm.beds.length||get('fleet').dataset.selection!==tab+selected){
    get('fleet').innerHTML=fleet
    get('fleet').dataset.selection=tab+selected
  }else{
    farm.beds.forEach((bed,index)=>{
      const control=get('fleet').children[index]
      control.querySelector('span').textContent=labels[stage(bed)]+(bed?' · '+bed.count.toLocaleString()+'個体':'')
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
  }
  save();render()
}
get('next').onclick=()=>{
  reconcile()
  const prior=farm.lost
  tick(farm);farm.updated=Date.now()
  get('note').textContent=farm.lost>prior?'貝が '+(farm.lost-prior)+'つ失われました。':'朝の見回りです。網と海況を確認しましょう。'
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
