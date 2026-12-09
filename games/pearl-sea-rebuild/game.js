import {dayLength,sites,quality,cages,labels,fresh,reading,stage,tick,advance,work,prices,sell} from './model.mjs'

const saveKey='pearl-sea-rebuild-v1'
const get=id=>document.getElementById(id)
function load(){
  try{
    const saved=JSON.parse(localStorage.getItem(saveKey))
    if(saved?.beds&&saved.stock&&Number.isFinite(saved.updated))return saved
  }catch{}
  return fresh()
}
let farm=load(),selected=0,tab='work'
function save(){
  try{localStorage.setItem(saveKey,JSON.stringify(farm))}
  catch{get('note').textContent='この環境では進み具合を保存できません。'}
}
function reconcile(){
  const {day,lost}=farm
  advance(farm,Date.now())
  if(day===farm.day)return
  get('note').textContent=farm.lost>lost?'海が荒れ、貝が '+(farm.lost-lost)+'つ失われました。':'留守のあいだに '+(farm.day-day)+'日進みました。'
  save()
}
const button=(label,action,disabled=false)=>'<button data-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
const total=items=>items.reduce((sum,item)=>sum+item,0)
function desk(){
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
    return '<h3>市場 · 在庫 '+total(farm.stock)+'粒</h3><p>'+quality.map((label,index)=>label+' '+farm.stock[index]+'粒（単価 '+quote[index]+'枚）').join(' ／ ')+'</p>'+
      '<div class="actions">'+button('市場で売る','sell',!total(farm.stock))+button('工房へ上珠以上を3粒納品','order',farm.stock[1]+farm.stock[2]<3)+'</div>'+
      '<p>売上 '+farm.sales+' ／ 支出 '+farm.spent+' ／ 差引 '+(farm.sales-farm.spent)+'枚 · 納品 '+farm.orders+'回</p>'
  }
  const bed=farm.beds[selected],phase=stage(bed)
  const actions={
    empty:()=>button('採苗かごを下ろす','seed'),
    nursery:()=>'',implant:()=>button('挿核する · 6枚','implant',farm.coins<6),
    grow:()=>'',harvest:()=>button('浜揚げする','harvest')
  }
  const hint={
    empty:'無料の採苗で稚貝を3つ育てます。',nursery:'育った母貝には挿核できます。',
    implant:'核と外とう膜の小片を入れ、真珠を育てます。',
    grow:'掃除で潮通しを保ちます。赤潮のときは海図から網を移せます。',
    harvest:'浜揚げした真珠は、状態に応じて選別されます。'
  }
  return '<h3>'+cages[selected]+' · '+labels[phase]+'</h3><p>'+
    (bed?'貝 '+bed.count+'つ · 元気 '+bed.health+'% · 付着物 '+bed.fouling+'/3'+(bed.debris?' · ごみあり':'')+'。 ':'')+hint[phase]+'</p>'+
    '<div class="actions">'+actions[phase]()+button('網を掃除','clean',!bed||!bed.fouling&&!bed.debris)+
    (farm.beds.length<3?button('かごを増設 · 80枚','expand',farm.coins<80):'')+'</div>'
}
function render(){
  const sea=reading(farm.site,farm.day)
  get('coins').textContent=farm.coins+' コイン'
  get('day').textContent='操業 '+farm.day+'日目'
  get('alert').textContent=sea.red?'赤潮警報':sea.debris?'漂着ごみ注意':'海況 平常'
  document.querySelector('.sea').dataset.red=sea.red
  get('site').textContent=sea.name
  get('water').textContent=sea.temp+'℃ · クロロフィル '+sea.food+' µg/L · 岸から '+sea.km+' km'+(farm.lost?' · 損失 '+farm.lost+'つ':'')
  get('fleet').innerHTML=farm.beds.map((bed,index)=>
    '<button class="cage" data-index="'+index+'" aria-pressed="'+(tab==='work'&&selected===index)+'"><b>'+cages[index]+'</b><span>'+labels[stage(bed)]+(bed?' · '+bed.count+'つ':'')+'</span>'+
    '<progress max="1" value="'+(bed?.progress??0)+'" aria-label="育成の進み具合"></progress></button>').join('')
  get('desk').innerHTML=desk()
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
  if(action.startsWith('site')){
    const index=Number(action.at(-1))
    if(farm.coins>=4&&farm.site!==index){
      farm.coins-=4;farm.spent+=4;farm.site=index
      message='網を '+sites[index].name+'へ 移しました。'
    }
  }else if(action==='sell'||action==='order'){
    const earned=sell(farm,action==='order')
    if(earned)message='真珠が売れました。＋'+earned+'コイン'
  }else if(action==='expand'){
    if(farm.beds.length<3&&farm.coins>=80){
      farm.coins-=80;farm.spent+=80;farm.beds.push(null)
      message='3つ目のかごを増設しました。'
    }
  }else message=work(farm,selected,action)
  if(message)get('note').textContent=message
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
  const day=farm.day
  reconcile()
  if(farm.day!==day)render()
},1000)
