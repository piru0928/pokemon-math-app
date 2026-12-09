import {waters,trays,freshFarm,survey,market,stockValue,addStock,contractCount,fulfillContract,careInterval,seaConditions,advanceShell} from './farm.js?v=0.8.0'
import {setSound,harvestSound,purchaseSound} from './sound.js?v=0.8.0'
const baseKey='pearl-garden-beta-v1'
const slotKey=slot=>slot===1?baseKey:baseKey+':'+slot
let activeSlot=null
const species=[
  {name:'しろい しんじゅ',color:'#f5efff',value:5},
  {name:'さくら しんじゅ',color:'#ffc2dd',value:9},
  {name:'そら色の しんじゅ',color:'#a9ddff',value:14},
  {name:'にじの しんじゅ',color:'#ffe4a4',value:24}
]
species.push(
  {name:'つきの しんじゅ',color:'#d1c6ff',value:42},
  {name:'ほしの しんじゅ',color:'#ffdc91',value:75},
  {name:'あさひの しんじゅ',color:'#ffad95',value:125},
  {name:'しんかいの しんじゅ',color:'#96ffe5',value:220},
  {name:'黒蝶の しんじゅ',color:'#696d8b',value:145},
  {name:'金色の しんじゅ',color:'#ffcd65',value:300}
)
const seeds=[
  {name:'ちいさな核',cost:0,time:30_000,unlock:0,kinds:[0,1,2,3],tone:'#e1e6ff',size:.85},
  {name:'おおきな核',cost:10,time:95_000,unlock:15,kinds:[2,3,4,5],tone:'#c6aaff',size:1.03},
  {name:'黒蝶のピース',cost:35,time:240_000,unlock:55,kinds:[8,7,8,7],tone:'#777ea8',size:1.12},
  {name:'ゴールドのピース',cost:60,time:360_000,unlock:90,kinds:[6,9,9,9],tone:'#ffe0a1',size:1.2}
]
const maxBeds=24
const tools=[
  {name:'潮通しネット',cost:35,info:'次に入れる核の育成が 25%短くなる'},
  {name:'貝そうじブラシ',cost:25,info:'掃除1回で 1.2秒 → 2.4秒 短くなる'},
  {name:'真珠の レンズ',cost:65,info:'次の核から めずらしい真珠が 出やすくなる'},
  {name:'自動 核入れ機',cost:140,info:'空いた貝に 選んだ核を入れる。費用は 核ごと'},
  {name:'自動 浜揚げ機',cost:200,info:'育った貝から真珠を回収。閉じている間も最大2時間ぶん'}
]
const get=id=>document.getElementById(id)
const grades=['ちいさな真珠','テリのある真円','花珠クラス','バロック真珠']
const fresh=()=>({coins:0,feed:0,beds:[null],book:Array(species.length).fill(0),harvests:0,seed:0,tools:[],grades:[0,0,0,0],farm:freshFarm(),automationOff:[],autoSince:0})
function load(slot,fallback=null){
  try{
    const data=JSON.parse(localStorage.getItem(slotKey(slot)))
    if(data&&Array.isArray(data.beds)&&data.beds.length>=1&&data.beds.length<=maxBeds&&Array.isArray(data.book)){
      return {...fresh(),...data,farm:{...freshFarm(data.beds.length),...data.farm},book:species.map((_,i)=>data.book[i]??0)}
    }
  }catch{}
  return fallback
}
let state=fresh(),views=[],shownLots=''
const say=message=>{get('status').textContent=message}
function save(){
  try{localStorage.setItem(slotKey(activeSlot),JSON.stringify(state))}
  catch{say('このブラウザでは ほぞん できなかったよ。')}
}
function change(action){
  state=load(activeSlot,state)
  updateShells(Date.now(),isRunning(4))
  action()
  automate()
  save()
  render()
}
function seedType(){return seeds[state.seed]??seeds[0]}
function duration(seed=seedType(),now=Date.now()){return Math.max(1000,Math.round(seed.time/(1+.13*state.feed)*(hasTool(0)?.75:1)/survey(state.farm.zone,now).rate))}
function hasTool(index){return state.tools.includes(index)}
function feedStrength(){return hasTool(1)?2400:1200}
const toolButtons=tools.map(({name,cost,info},index)=>{
  const row=document.createElement('div');row.className='upgrade'
  const description=document.createElement('div')
  const title=document.createElement('strong');title.textContent=name
  const detail=document.createElement('div');detail.textContent=info
  description.append(title,detail)
  const button=document.createElement('button');button.type='button'
  button.onclick=()=>change(()=>{
    if(hasTool(index)||state.coins<cost)return
    spend(cost);state.tools.push(index)
    flash(button.parentElement,'buy')
    say(name+'を つかえるように なったよ。')
    if(index>=3)state.autoSince=Date.now()
    purchaseFeedback()
  })
  row.append(description,button);get('tools').append(row)
  return button
})
const soundKey='pearl-garden-sound'
let soundWanted=true
try{soundWanted=localStorage.getItem(soundKey)!=='off'}catch{}
function soundButton(){
  get('sound').setAttribute('aria-pressed',String(soundWanted))
  get('sound').textContent=soundWanted?'🔊':'🔇'
  get('sound').title=soundWanted?'おとを とめる':'おとを つける'
}
soundButton()
function startAudio(){if(soundWanted)setSound(true)}
document.addEventListener('click',startAudio,{once:true,capture:true})
get('sound').onclick=()=>{
  soundWanted=!soundWanted
  try{localStorage.setItem(soundKey,soundWanted?'on':'off')}catch{}
  setSound(soundWanted)
  soundButton()
}
function purchaseFeedback(){
  purchaseSound()
  get('coins').animate([{color:'#ffe481',transform:'scale(1.18)'},{color:'#fff1ad',transform:'scale(1)'}],
    {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:350})
}
function celebrate(item,count=1,reward=item.value){
  const effect=get('celebration')
  const glow=document.createElement('button')
  glow.type='button';glow.tabIndex=-1
  glow.onclick=()=>glow.remove()
  glow.className='pearl-flash';glow.style.setProperty('--pearl',item.color)
  const pearl=document.createElement('span');pearl.className='harvest-orb'
  const title=document.createElement('strong')
  title.textContent=count===1?item.name:'真珠 '+count+'こ！'
  const detail=document.createElement('span')
  detail.textContent=item.grade+' · 売値の目安 '+reward+'コイン'
  glow.append(pearl,title,detail)
  effect.replaceChildren(glow)
  setTimeout(()=>glow.remove(),1950)
  harvestSound()
}
function flash(element,kind){
  if(!element)return
  const old=element.querySelector(':scope > .action-spark')
  if(old)old.remove()
  const spark=document.createElement('span')
  spark.className='action-spark '+kind
  spark.setAttribute('aria-hidden','true')
  spark.textContent={plant:'＋',clean:'✧',lift:'✦',buy:'✓'}[kind]
  element.append(spark)
  setTimeout(()=>spark.remove(),650)
}
function flashBed(index,kind){flash(views[index]?.card,kind)}
function costBed(){return 5*state.beds.length**2}
function costFeed(){return 10*(state.feed+1)**2}
function formatTime(ms){
  const seconds=Math.ceil(ms/1000)
  return seconds<60?seconds+'秒':Math.floor(seconds/60)+'分 '+String(seconds%60).padStart(2,'0')+'秒'
}
function plant(index,now,core=state.seed){
  const seed=seeds[core]??seeds[0]
  if(state.beds[index]||!state.farm.shells||state.coins<seed.cost)return false
  const time=duration(seed,now)
  const roll=Math.random()*(hasTool(2)?.68:1)
  const rarity=state.harvests===0?0:roll<.05?3:roll<.17?2:roll<.42?1:0
  spend(seed.cost)
  state.farm.shells--
  state.beds[index]={start:now,ready:now+time,time,zone:state.farm.zone,seed:core,kind:seed.kinds[rarity],care:0,careAt:now,health:100,fouling:0,baroque:Math.random()<.12}
  return true
}
function harvest(index,now){
  const pearl=state.beds[index]
  if(!pearl||pearl.dead||now<pearl.ready)return null
  const base=species[pearl.kind]
  const time=pearl.time??Math.max(1,pearl.ready-pearl.start)
  const resting=Math.min(1,Math.max(0,(now-pearl.start)/time))
  const score=resting*.55+Math.min(.6,(pearl.care??0)*.07)-(100-(pearl.health??100))*.004-(pearl.fouling??0)*.002
  const grade=pearl.baroque?3:score>=.81?2:score>=.50?1:0
  const item={...base,grade:grades[grade],value:Math.round(base.value*[1,1.15,1.5,1.3][grade])}
  state.grades[grade]++
  state.beds[index]=null
  addStock(state.farm.stock,pearl.kind,grade,item.value)
  state.book[pearl.kind]++
  state.harvests++
  return item
}
function feedPearl(pearl,now){
  const time=pearl.time??pearl.ready-pearl.start
  if(pearl.dead)return false
  const reduction=Math.max(0,Math.min(feedStrength(),pearl.ready-now))
  if(!reduction&&!pearl.fouling)return false
  pearl.fouling=Math.max(0,(pearl.fouling??0)-28)
  pearl.time=time
  pearl.care=(pearl.care??0)+1
  pearl.ready-=reduction
  return true
}
const bedTransitions=new Map()
let touchButton=null
const bedList=get('beds')
let touchOrigin=null,lastTap=null
document.addEventListener('touchstart',event=>{
  touchOrigin=event.touches.length===1?event.changedTouches[0]:null
},{passive:true})
document.addEventListener('touchcancel',()=>{touchOrigin=null})
document.addEventListener('touchend',event=>{
  const origin=touchOrigin
  touchOrigin=null
  const touch=event.changedTouches[0]
  if(!origin||origin.identifier!==touch.identifier||Math.hypot(touch.clientX-origin.clientX,touch.clientY-origin.clientY)>12){
    lastTap=null
    return
  }
  const now=performance.now()
  const repeated=lastTap&&now-lastTap.time<340&&Math.hypot(touch.clientX-lastTap.x,touch.clientY-lastTap.y)<32
  lastTap={time:now,x:touch.clientX,y:touch.clientY}
  if(repeated&&event.cancelable&&!event.target.closest('a,button,input,select,summary'))event.preventDefault()
},{passive:false})
for(const type of ['contextmenu','selectstart','dblclick','dragstart']){
  document.addEventListener(type,event=>event.preventDefault())
}
bedList.addEventListener('touchstart',event=>{
  if(event.touches.length!==1){touchButton=null;return}
  const touch=event.changedTouches[0]
  const button=event.target.closest('.bed')?.querySelector('button')
  touchButton=button?{button,id:touch.identifier,x:touch.clientX,y:touch.clientY}:null
},{passive:true})
bedList.addEventListener('touchmove',event=>{
  if(!touchButton)return
  for(const touch of event.changedTouches){
    if(touch.identifier===touchButton.id&&Math.hypot(touch.clientX-touchButton.x,touch.clientY-touchButton.y)>10)touchButton=null
  }
},{passive:true})
bedList.addEventListener('touchcancel',()=>{touchButton=null})
bedList.addEventListener('touchend',event=>{
  const tap=touchButton
  touchButton=null
  if(!tap||![...event.changedTouches].some(touch=>touch.identifier===tap.id))return
  if(event.cancelable)event.preventDefault()
  if(!tap.button.disabled)tap.button.click()
},{passive:false})

function tend(index){
  change(()=>{
    const pearl=state.beds[index],now=Date.now()
    if((bedTransitions.get(index)??0)>now)return
    if(!pearl){
      if(plant(index,now)){flashBed(index,'plant');say(seedType().name+'を 入れたよ。')}
    }else if(pearl.dead){
      state.beds[index]=null
      bedTransitions.set(index,now+400)
      say('死んだ貝を ネットから はずしたよ。')
    }else if(pearl.trash){
      pearl.trash=false
      flashBed(index,'clean')
      say('ネットの ごみを 回収したよ。')
    }else if(now>=pearl.ready){
      const item=harvest(index,now)
      say(item.name+' · '+item.grade+'！ 市場に はこんだよ。')
      flashBed(index,'lift')
      celebrate(item)
      bedTransitions.set(index,now+400)
    }else{
      if(feedPearl(pearl,now)){flashBed(index,'clean');say(pearl.ready<=now?'浜揚げ できるよ！':'貝を そうじしたよ。')}
      if(pearl.ready<=now)bedTransitions.set(index,now+400)
    }
  })
}
get('plant-all').onclick=()=>change(()=>{
  const now=Date.now()
  let planted=0
  state.beds.forEach((_,i)=>{if(plant(i,now)){planted++;flashBed(i,'plant')}})
  if(planted)say(planted+'つの 貝に 核を 入れたよ。')
})
get('trash-all').onclick=()=>change(()=>{
  let count=0
  state.beds.forEach((pearl,index)=>{
    if(pearl?.trash&&!pearl.dead){pearl.trash=false;count++;flashBed(index,'clean')}
  })
  if(count)say(count+'つの 区画から ごみを 回収したよ。')
})
get('clean-all').onclick=()=>change(()=>{
  const now=Date.now()
  let cleaned=0
  state.beds.forEach((pearl,index)=>{
    if(pearl&&feedPearl(pearl,now)){
      cleaned++
      flashBed(index,'clean')
      if(pearl.ready<=now)bedTransitions.set(index,now+400)
    }
  })
  if(cleaned)say(cleaned+'つの 貝を そうじしたよ。')
})
get('harvest-all').onclick=()=>change(()=>{
  const now=Date.now()
  let value=0,count=0,best=null
  state.beds.forEach((_,i)=>{
    const item=harvest(i,now)
    if(item){count++;value+=item.value;flashBed(i,'lift');if(!best||item.value>best.value)best=item}
  })
  if(best)celebrate(best,count,value)
  if(count)say('しんじゅ '+count+'こを 市場へ はこんだよ。')
})
get('add').onclick=()=>change(()=>{
  if(state.beds.length>=maxBeds||state.coins<costBed())return
  spend(costBed())
  state.beds.push(null)
  flash(get('add').parentElement,'buy')
  say('貝 '+state.beds.length+'を ふやしたよ。')
  purchaseFeedback()
})
get('feed').onclick=()=>change(()=>{
  if(state.coins<costFeed())return
  spend(costFeed())
  state.feed++
  flash(get('feed').parentElement,'buy')
  say('手入れ Lv.'+state.feed+'！ つぎの 核の 育つ時間が 短くなるよ。')
  purchaseFeedback()
})
const seedSelect=get('seed')
seeds.forEach((seed,index)=>seedSelect.add(new Option(seed.name,index)))
seedSelect.onchange=()=>change(()=>{
  const index=Number(seedSelect.value)
  if(state.harvests>=seeds[index].unlock){
    state.seed=index
    state.autoSince=Date.now()
    say('次に入れる核：'+seeds[index].name)
  }
})
function spend(cost){
  state.coins-=cost
  state.farm.expenses+=cost
}
function receive(amount){
  state.coins+=amount
  state.farm.sales+=amount
}
function chooseBusiness(name){
  for(const button of document.querySelectorAll('[data-business]')){
    const selected=button.dataset.business===name
    button.setAttribute('aria-pressed',String(selected))
    get(button.dataset.business+'-panel').hidden=!selected
  }
}
for(const button of document.querySelectorAll('[data-business]'))button.onclick=()=>chooseBusiness(button.dataset.business)
const nurseryButtons=trays.map((tray,index)=>{
  const button=document.createElement('button')
  button.onclick=()=>change(()=>{
    if(state.farm.nursery||state.coins<tray.cost)return
    spend(tray.cost)
    const count=index?Math.max(6,state.beds.length*2):Math.max(3,state.beds.length)
    state.farm.nursery={ready:Date.now()+tray.wait,count}
    say(tray.name+'を 海に 下ろしたよ。')
  })
  get('nursery-actions').append(button)
  return button
})
const nurseryCollect=document.createElement('button')
nurseryCollect.textContent='育った貝を 受け取る'
nurseryCollect.onclick=()=>change(()=>{
  const nursery=state.farm.nursery
  if(!nursery||nursery.ready>Date.now())return
  state.farm.shells+=nursery.count
  state.farm.nursery=null
  say('育った貝 '+nursery.count+'つを 受け取ったよ。')
})
get('nursery-actions').append(nurseryCollect)
const waterCards=waters.map((water,index)=>{
  const card=document.createElement('div')
  card.className='business-card'
  const title=document.createElement('strong')
  title.textContent=water.name+' · 岸から '+water.km+' km'
  const reading=document.createElement('p')
  const button=document.createElement('button')
  button.onclick=()=>change(()=>{
    if(state.farm.zone===index)return
    if(!state.farm.leases.includes(index)){
      if(state.coins<water.fee)return
      spend(water.fee)
      state.farm.leases.push(index)
    }
    state.farm.zone=index
    state.autoSince=Date.now()
    say('つぎの養殖は '+water.name+'で はじめるよ。')
  })
  const evacuate=document.createElement('button')
  evacuate.textContent='ここへ 貝を 避難'
  evacuate.onclick=()=>change(()=>{
    const now=Date.now()
    if(!state.farm.leases.includes(index)||seaConditions(index,now).redTide)return
    const moving=state.beds.filter(pearl=>pearl&&!pearl.dead&&seaConditions(pearl.zone??0,now).redTide)
    for(const pearl of moving){pearl.zone=index;pearl.careAt=now}
    if(moving.length)say(moving.length+'つの 貝を '+water.name+'へ 移したよ。')
  })
  card.append(title,reading,button,evacuate);get('waters-list').append(card)
  return {reading,button,evacuate}
})
get('sell-all').onclick=()=>change(()=>{
  if(!state.farm.stock.length)return
  const amount=stockValue(state.farm.stock)
  receive(amount)
  state.farm.stock=[]
  say('市場で 売れたよ！ ＋'+amount+'コイン')
  purchaseFeedback()
})
get('contract').onclick=()=>change(()=>{
  const amount=fulfillContract(state.farm.stock)
  if(!amount)return
  state.farm.stock=state.farm.stock.filter(lot=>lot.count)
  receive(amount)
  state.farm.contracts++
  say('工房に とどけたよ！ ＋'+amount+'コイン')
  purchaseFeedback()
})
function renderBusiness(now){
  if(get('business').hidden)return
  const farm=state.farm,nursery=farm.nursery
  get('nursery-stock').textContent='核を入れられる貝 '+farm.shells+'つ'
  get('nursery-status').textContent=nursery?(nursery.ready>now?'稚貝 '+nursery.count+'つ · あと '+formatTime(nursery.ready-now):nursery.count+'つの 貝が 育ったよ！'):'採苗かごは 無料で 使えるよ。'
  nurseryButtons.forEach((button,index)=>{
    const tray=trays[index]
    button.textContent=tray.name+' · '+(tray.cost?tray.cost+'コイン':'無料')
    button.hidden=Boolean(nursery)
    button.disabled=state.coins<tray.cost
  })
  nurseryCollect.hidden=!nursery
  nurseryCollect.disabled=!nursery||nursery.ready>now
  waterCards.forEach(({reading,button,evacuate},index)=>{
    const info=survey(index,now)
    const conditions=seaConditions(index,now)
    reading.textContent=info.temp+'℃ · クロロフィル '+info.chlorophyll+' µg/L · 成長 ×'+info.rate.toFixed(2)+(conditions.redTide?' · 赤潮警報':conditions.debris?' · 漂着ごみ注意':'')
    evacuate.hidden=!farm.leases.includes(index)||conditions.redTide||
      !state.beds.some(pearl=>pearl&&!pearl.dead&&seaConditions(pearl.zone??0,now).redTide)
    button.textContent=farm.zone===index?'使用中':farm.leases.includes(index)?'この漁場を 使う':'契約する · '+info.fee+'コイン'
    button.disabled=farm.zone===index||(!farm.leases.includes(index)&&state.coins<info.fee)
  })
  get('loss-report').textContent='これまでに 死んだ貝 '+(farm.losses??0)+'つ'
  const quote=market(now)
  get('market-rate').textContent='いまの相場 '+Math.round(quote.rate*100)+'% · 更新まで '+formatTime(quote.expires-now)
  const count=farm.stock.reduce((n,lot)=>n+lot.count,0)
  get('market-stock').textContent='販売待ち '+count+'こ · 市場価格 '+stockValue(farm.stock,now)+'コイン'
  const lotsKey=JSON.stringify(farm.stock)
  if(lotsKey!==shownLots){
    shownLots=lotsKey
    get('lots').replaceChildren(...farm.stock.map(lot=>{
      const row=document.createElement('li')
      row.textContent=species[lot.kind].name+' · '+grades[lot.grade]+' ×'+lot.count
      return row
    }))
  }
  get('sell-all').disabled=!count
  const eligible=contractCount(farm.stock)
  get('contract-status').textContent='対象の在庫 '+eligible+'こ · 基本の売値の45%増し＋10コイン'
  get('contract').disabled=eligible<3
  get('ledger').textContent='売上 '+farm.sales+' ／ 支出 '+farm.expenses+' ／ 差し引き '+(farm.sales-farm.expenses)+'コイン · 納品 '+farm.contracts+'回'
}
function show(screen){
  for(const button of document.querySelectorAll('[data-screen]')){
    const selected=button.dataset.screen===screen
    get(button.dataset.screen).hidden=!selected
    button.setAttribute('aria-pressed',selected)
  }
  if(screen==='business')renderBusiness(Date.now())
}
for(const button of document.querySelectorAll('[data-screen]'))button.onclick=()=>show(button.dataset.screen)
const autoControls=[get('auto-core'),get('auto-harvest')]
function isRunning(index){return hasTool(index)&&!state.automationOff.includes(index)}
autoControls.forEach((button,offset)=>{
  const index=offset+3
  button.onclick=()=>change(()=>{
    if(!hasTool(index))return
    if(isRunning(index))state.automationOff.push(index)
    else{
      state.automationOff=state.automationOff.filter(value=>value!==index)
      state.autoSince=Date.now()
    }
  })
})
function assess(pearl,now){
  const living=!pearl.dead
  const changed=advanceShell(pearl,now)
  if(living&&pearl.dead)state.farm.losses=(state.farm.losses??0)+1
  return changed
}
function updateShells(now,autoLift){
  let changed=false
  for(const pearl of state.beds){
    if(pearl&&assess(pearl,autoLift?Math.min(pearl.ready,now):now))changed=true
  }
  return changed
}
function automate(now=Date.now()){
  const insert=isRunning(3),lift=isRunning(4)
  if(!insert&&!lift)return false
  const before=state.harvests
  let changed=false
  state.beds.forEach((_,i)=>{
    let next=now
    if(lift){
      while(state.beds[i]&&!state.beds[i].dead&&state.beds[i].ready<=now){
        next=Math.max(state.beds[i].ready,now-2*60*60*1000,state.autoSince)
        const pearl=state.beds[i]
        if(assess(pearl,Math.min(pearl.ready,next)))changed=true
        if(pearl.dead||pearl.ready>next)break
        if(!harvest(i,next))break
        changed=true
        if(!insert)break
        if(plant(i,next)){flashBed(i,'plant')}
      }
    }
    if(insert&&!state.beds[i]&&plant(i,now)){changed=true;flashBed(i,'plant')}
  })
  const collected=state.harvests-before
  if(collected)say('自動で '+collected+'こ 浜揚げしたよ。')
  return changed
}
function refresh(){
  if(activeSlot===null||document.hidden)return
  const now=Date.now(),lift=isRunning(4)
  const due=state.beds.some(pearl=>pearl?!pearl.dead&&
    (!Number.isFinite(pearl.careAt)||Math.min(lift?pearl.ready:now,now)-pearl.careAt>=careInterval||lift&&pearl.ready<=now):
    isRunning(3)&&state.farm.shells>0&&state.coins>=seedType().cost)
  if(due){
    state=load(activeSlot,state)
    const changed=updateShells(now,isRunning(4))
    if(automate(now)||changed)save()
  }
  render()
}
function welcome(){
  const count=state.beds.filter(pearl=>pearl&&!pearl.dead&&pearl.ready<=Date.now()).length
  if(count)say('おかえり！ '+count+'つの 貝で 浜揚げ できるよ。')
}
document.addEventListener('visibilitychange',()=>{if(activeSlot!==null&&!document.hidden){refresh();welcome()}})
addEventListener('pageshow',event=>{if(activeSlot!==null&&event.persisted){refresh();welcome()}})
function renderSlots(){
  const options=[1,2,3].map(slot=>{
    const data=load(slot)
    const button=document.createElement('button')
    button.type='button'
    const title=document.createElement('strong')
    title.textContent='データ '+slot
    const detail=document.createElement('span')
    detail.textContent=data?'しんじゅ '+data.harvests+'こ · 貝 '+data.beds.length+'つ':'はじめる'
    button.append(title,detail)
    button.onclick=()=>openSlot(slot)
    const row=document.createElement('div');row.className='slot-row'
    row.append(button)
    if(data){
      const erase=document.createElement('button')
      erase.type='button';erase.className='danger';erase.textContent='けす'
      erase.setAttribute('aria-label','データ '+slot+'を けす')
      erase.onclick=()=>askErase(slot)
      row.append(erase)
    }
    return row
  })
  get('slots').replaceChildren(...options)
}
const eraseDialog=get('erase-dialog')
let eraseSlot=null
function askErase(slot){
  eraseSlot=slot
  eraseDialog.returnValue='cancel'
  get('erase-heading').textContent='データ '+slot+'を けす？'
  eraseDialog.showModal()
}
eraseDialog.addEventListener('close',()=>{
  if(eraseDialog.returnValue==='erase'&&eraseSlot!==null){
    try{localStorage.removeItem(slotKey(eraseSlot));renderSlots()}
    catch{get('save-heading').textContent='データを けせなかったよ。'}
    get('slots').children[eraseSlot-1].firstElementChild.focus()
  }
  eraseSlot=null
})
function openSlot(slot){
  activeSlot=slot
  bedTransitions.clear()
  bedList.scrollTop=0
  const saved=load(slot)
  state=saved??fresh()
  say('')
  show('yard')
  const changed=updateShells(Date.now(),isRunning(4))
  if(automate()||changed||!saved)save()
  get('saves').hidden=true
  get('garden').hidden=false
  get('change-slot').hidden=false
  get('change-slot').textContent='データ '+slot
  render()
  welcome()
  get('change-slot').focus()
}
get('change-slot').onclick=()=>{
  const previous=activeSlot
  activeSlot=null
  get('garden').hidden=true
  get('change-slot').hidden=true
  renderSlots()
  get('saves').hidden=false
  get('slots').children[previous-1].firstElementChild.focus()
}
addEventListener('storage',event=>{
  if(event.key===null||[1,2,3].some(slot=>event.key===slotKey(slot))){
    if(activeSlot===null)renderSlots()
    else if(event.key===null||event.key===slotKey(activeSlot)){
      state=load(activeSlot)??fresh()
      render()
    }
  }
})

let viewKey=0
function buildBeds(count){
  views=Array.from({length:count},(_,index)=>{
    const card=document.createElement('article')
    card.className='bed'
    card.innerHTML='<h3><span></span><span class="badge"></span></h3><div class="pearl" aria-hidden="true"></div><progress max="1" aria-label="育ちぐあい"></progress><span class="timer"></span><button type="button"></button>'
    const [heading,shell,progress,timer,button]=card.children
    heading.firstElementChild.textContent='貝 '+(index+1)
    card.onclick=event=>{if(!event.target.closest('button')&&!button.disabled)tend(index)}
    button.onclick=()=>tend(index)
    return {index,card,badge:heading.lastElementChild,shell,progress,timer,button}
  })
  bedList.dataset.size=count>12?'many':count>4?'some':'few'
  bedList.replaceChildren(...views.map(view=>view.card))
}
const gradeRows=grades.map(()=>{
  const row=document.createElement('li')
  get('grades').append(row)
  return row
})
const specimenNotes=[
  'ミルクのような白に、やわらかな光。','さくらの花びらのように、ほんのり桃色。',
  '晴れた日の海を映したような青。','見る角度で、色の重なりが変わる。',
  '月明かりのような淡いすみれ色。','あたたかな光を返す、星のような色。',
  '朝日がさした海のような橙色。','深い海で光るような、青緑の輝き。',
  '暗い色に、角度で青や紫がのぞく。','金色に輝き、光の当たるところは明るい。'
]
function showPearl(index){
  if(!state.book[index])return
  const pearl=species[index]
  const dialog=get('pearl-dialog')
  get('pearl-name').textContent=pearl.name
  dialog.style.setProperty('--pearl',pearl.color)
  get('pearl-look').textContent=specimenNotes[index]
  get('pearl-hint').textContent='ヒント：'+seeds.filter(seed=>seed.kinds.includes(index)).map(seed=>seed.name).join('・')+'から 出るよ。'
  get('pearl-count').textContent='これまでに '+state.book[index]+'こ'
  dialog.showModal()
}
const pages=species.map((_,index)=>{
  const entry=document.createElement('li')
  const button=document.createElement('button')
  button.type='button';button.onclick=()=>showPearl(index)
  entry.append(button);get('book').append(entry)
  return button
})
function render(){
  const now=Date.now()
  const count=state.beds.length
  if(viewKey!==count){viewKey=count;buildBeds(count)}
  const seed=seedType()
  views.forEach(({index,card,badge,shell,progress,timer,button})=>{
    const pearl=state.beds[index]
    const dead=Boolean(pearl?.dead)
    const remaining=pearl?Math.max(0,pearl.ready-now):0
    const time=pearl?(pearl.time??pearl.ready-pearl.start):0
    const planted=pearl?seeds[pearl.seed]:null
    const fraction=pearl?Math.max(0,1-remaining/time):0
    card.dataset.state=dead?'dead':remaining?'growing':pearl?'ready':'empty'
    card.dataset.fouled=String((pearl?.fouling??0)>=15)
    card.dataset.trash=String(Boolean(pearl?.trash&&!dead))
    badge.textContent=dead?'死んだ貝':pearl?.trash?'ごみ':(pearl?.fouling??0)>=15?'付着物':remaining?(planted?.name??'育成中'):pearl?'浜揚げOK！':'空き'
    progress.value=dead?0:fraction
    shell.style.setProperty('--shine',pearl?(.25+fraction*.75):0)
    shell.style.setProperty('--growth',pearl?((.32+fraction*.68)*(planted?.size??1)):.35)
    shell.style.setProperty('--pearl',pearl&&!remaining?species[pearl.kind].color:planted?.tone??'#dfe8fa')
    timer.textContent=dead?'取りのぞこう':pearl&&pearl.health<90?'元気 '+pearl.health+'%':count>4?(remaining?formatTime(remaining):pearl?'浜揚げ':'核入れ'):remaining?(fraction<.25?'核':fraction<.55?'真珠袋':'真珠層')+' · '+formatTime(remaining):pearl?'引き上げよう':(seed.cost?seed.cost+'コイン':'むりょう')+' · '+formatTime(duration(seed))
    button.textContent=dead?'貝を はずす':pearl?.trash?'ごみ回収':remaining?('そうじ 無料 · −'+feedStrength()/1000+'秒'):pearl?'浜揚げ':'核を 入れる'
    button.setAttribute('aria-label','貝 '+(index+1)+' · '+badge.textContent+' · '+button.textContent)
    button.disabled=!pearl&&(!state.farm.shells||state.coins<seed.cost)
    if(!pearl&&!state.farm.shells)button.textContent='貝を 育てよう'
  })
  const values=seed.kinds.map(kind=>species[kind].value)
  const water=survey(state.farm.zone,now)
  get('farm-strip').textContent=water.name+' · 育った貝 '+state.farm.shells+'つ · 未販売 '+state.farm.stock.reduce((n,lot)=>n+lot.count,0)+'こ'
  const living=state.beds.filter(pearl=>pearl&&!pearl.dead)
  const red=living.some(pearl=>seaConditions(pearl.zone??0,now).redTide)||seaConditions(state.farm.zone,now).redTide
  const debris=living.filter(pearl=>pearl.trash).length
  const deadCount=state.beds.filter(pearl=>pearl?.dead).length
  get('sea-watch').textContent=red?'赤潮警報 · 経営 → 漁場で避難':deadCount?'死んだ貝 '+deadCount+'つ · タップで取りのぞく':debris?'漂着ごみ '+debris+'か所':'海況 おだやか'
  get('sea-watch').dataset.alert=String(red||deadCount>0||debris>0)
  bedList.closest('.net').dataset.red=String(red)
  get('trash-all').hidden=!debris
  renderBusiness(now)
  get('core-info').textContent='次の核 · '+(seed.cost?seed.cost+'コイン':'むりょう')+' · '+formatTime(duration(seed))+' · 基本報酬 '+Math.min(...values)+'〜'+Math.max(...values)+'コイン'
  gradeRows.forEach((row,index)=>{
    const count=state.grades[index]
    row.dataset.award=count>=10?'gold':count>=1?'earned':''
    row.textContent=(count>=10?'◆ ':count>=1?'◇ ':'')+grades[index]+' ×'+count
  })
  get('automation').hidden=!hasTool(3)&&!hasTool(4)
  autoControls.forEach((button,offset)=>{
    const index=offset+3
    button.hidden=!hasTool(index)
    button.setAttribute('aria-pressed',String(isRunning(index)))
    button.textContent=(offset?'自動 浜揚げ':'自動 核入れ')+' '+(isRunning(index)?'ON':'OFF')
    if(!offset&&isRunning(index)&&state.beds.includes(null)){
      if(!state.farm.shells)button.textContent+=' 貝待ち'
      else if(state.coins<seed.cost)button.textContent+=' コイン待ち'
    }
  })
  get('clean-all').disabled=!state.beds.some(pearl=>pearl&&!pearl.dead&&(pearl.ready>now||pearl.fouling>0))
  const ready=state.beds.filter(pearl=>pearl&&!pearl.dead&&pearl.ready<=now).length
  get('plant-all').disabled=!state.beds.includes(null)||!state.farm.shells||state.coins<seed.cost
  get('harvest-all').disabled=!ready
  get('harvest-all').textContent='まとめて 浜揚げ'+(ready?' ('+ready+')':'')
  get('coins').textContent=state.coins.toLocaleString('ja-JP')
  get('total').textContent=state.harvests.toLocaleString('ja-JP')
  get('bed-info').textContent='貝 '+state.beds.length+' / '+maxBeds
  get('add').textContent=state.beds.length===maxBeds?'ぜんぶ そろった':'貝を ふやす · '+costBed()+'コイン'
  get('add').disabled=state.beds.length===maxBeds||state.coins<costBed()
  get('feed-info').textContent='手入れ Lv.'+state.feed+' ／ '+formatTime(duration())
  get('feed').textContent='手入れを 強化 · '+costFeed()+'コイン'
  get('feed').disabled=state.coins<costFeed()
  for(const [index,type] of seeds.entries()){
    const option=seedSelect.options[index]
    const unlocked=state.harvests>=type.unlock
    option.disabled=!unlocked
    option.textContent=type.name+(unlocked?'':'（浜揚げ '+type.unlock+'こで 解放）')
  }
  if(document.activeElement!==seedSelect)seedSelect.value=state.seed
  tools.forEach(({cost},index)=>{
    toolButtons[index].textContent=hasTool(index)?'入手ずみ':cost+'コイン'
    toolButtons[index].disabled=hasTool(index)||state.coins<cost
    toolButtons[index].parentElement.classList.toggle('owned',hasTool(index))
  })
  get('discoveries').textContent='はっけん：'+state.book.filter(Boolean).length+' / '+species.length+' しゅるい'
  for(const [index,item] of species.entries()){
    pages[index].textContent=state.book[index]?'● '+item.name+' ×'+state.book[index]:'○ ？？？'
    pages[index].style.setProperty('--pearl',item.color)
    pages[index].disabled=!state.book[index]
  }
}
renderSlots()
setInterval(refresh,350)
