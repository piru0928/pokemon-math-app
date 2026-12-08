import {toggleSound,harvestSound} from './sound.js?v=0.3.0'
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
  {name:'しんかいの しんじゅ',color:'#96ffe5',value:220}
)
const seeds=[
  {name:'ふつうの たね',cost:0,time:30_000,unlock:0,kinds:[0,1,2,3],tone:'#e1e6ff'},
  {name:'月の たね',cost:10,time:95_000,unlock:15,kinds:[2,3,4,5],tone:'#c6aaff'},
  {name:'深海の たね',cost:35,time:240_000,unlock:55,kinds:[4,5,6,7],tone:'#67efd9'}
]
const maxBeds=24
const tools=[
  {name:'自動給餌器',cost:35,info:'つぎの育成が 25%短く。閉じている間も有効'},
  {name:'おおきな スプーン',cost:25,info:'えさやりが 1.2秒 → 2.4秒に'},
  {name:'真珠の レンズ',cost:65,info:'つぎにまく種から めずらしい真珠が 出やすくなる'}
]
const get=id=>document.getElementById(id)
const fresh=()=>({coins:0,feed:0,beds:[null],book:Array(species.length).fill(0),harvests:0,seed:0,tools:[]})
function load(slot,fallback=null){
  try{
    const data=JSON.parse(localStorage.getItem(slotKey(slot)))
    if(data&&Array.isArray(data.beds)&&data.beds.length>=1&&data.beds.length<=maxBeds&&Array.isArray(data.book)){
      return {...fresh(),...data,book:species.map((_,i)=>data.book[i]??0)}
    }
  }catch{}
  return fallback
}
let state=fresh(),views=[]
const say=message=>{get('status').textContent=message}
function save(){
  try{localStorage.setItem(slotKey(activeSlot),JSON.stringify(state))}
  catch{say('このブラウザでは ほぞん できなかったよ。')}
}
function change(action){
  state=load(activeSlot,state)
  action()
  save()
  render()
}
function seedType(){return seeds[state.seed]??seeds[0]}
function duration(seed=seedType()){return Math.max(1000,Math.round(seed.time/(1+.13*state.feed)*(hasTool(0)?.75:1)))}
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
    state.coins-=cost;state.tools.push(index)
    say(name+'を つかえるように なったよ。')
  })
  row.append(description,button);get('tools').append(row)
  return button
})
get('sound').onclick=async()=>{
  const enabled=await toggleSound()
  get('sound').setAttribute('aria-pressed',String(enabled))
  get('sound').textContent=enabled?'おとを とめる':'おとを つける'
}
function celebrate(item){
  const effect=get('celebration')
  const glow=document.createElement('span')
  glow.className='pearl-flash';glow.style.setProperty('--pearl',item.color)
  glow.textContent='✦'
  effect.replaceChildren(glow)
  setTimeout(()=>glow.remove(),1000)
  harvestSound()
}
function costBed(){return 5*state.beds.length**2}
function costFeed(){return 10*(state.feed+1)**2}
function formatTime(ms){
  const seconds=Math.ceil(ms/1000)
  return seconds<60?seconds+'秒':Math.floor(seconds/60)+'分 '+String(seconds%60).padStart(2,'0')+'秒'
}
function plant(index,now){
  const seed=seedType()
  if(state.beds[index]||state.coins<seed.cost)return false
  const time=duration(seed)
  const roll=Math.random()*(hasTool(2)?.68:1)
  const rarity=state.harvests===0?0:roll<.05?3:roll<.17?2:roll<.42?1:0
  state.coins-=seed.cost
  state.beds[index]={start:now,ready:now+time,time,seed:state.seed,kind:seed.kinds[rarity]}
  return true
}
function harvest(index,now){
  const pearl=state.beds[index]
  if(!pearl||now<pearl.ready)return null
  const item=species[pearl.kind]
  state.beds[index]=null
  state.coins+=item.value
  state.book[pearl.kind]++
  state.harvests++
  return item
}
function feedPearl(pearl,now){
  const time=pearl.time??pearl.ready-pearl.start
  const reduction=Math.min(feedStrength(),pearl.ready-now)
  if(reduction<=0)return
  pearl.time=time
  pearl.ready-=reduction
  say(pearl.ready<=now?'しゅうかく できるよ！':'えさを あげたよ！')
}
const bedTransitions=new Map()
let touchButton=null
const bedList=get('beds')
bedList.addEventListener('touchstart',event=>{
  if(event.touches.length!==1){touchButton=null;return}
  const touch=event.changedTouches[0]
  const button=event.target.closest('button')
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
      if(plant(index,now))say('貝に たねを 入れたよ。')
    }else if(now>=pearl.ready){
      const item=harvest(index,now)
      say(item.name+'！ ＋'+item.value+'コイン')
      celebrate(item)
      bedTransitions.set(index,now+400)
    }else{
      feedPearl(pearl,now)
      if(pearl.ready<=now)bedTransitions.set(index,now+400)
    }
  })
}
get('plant-all').onclick=()=>change(()=>{
  const now=Date.now()
  let planted=0
  state.beds.forEach((_,i)=>{if(plant(i,now))planted++})
  if(planted)say(planted+'つの 貝に たねを 入れたよ。')
})
get('harvest-all').onclick=()=>change(()=>{
  const now=Date.now()
  const before=state.coins
  let count=0,best=null
  state.beds.forEach((_,i)=>{
    const item=harvest(i,now)
    if(item){count++;if(!best||item.value>best.value)best=item}
  })
  if(best)celebrate(best)
  if(count)say('しんじゅ '+count+'こ！ ＋'+(state.coins-before)+'コイン')
})
get('add').onclick=()=>change(()=>{
  if(state.beds.length>=maxBeds||state.coins<costBed())return
  state.coins-=costBed()
  state.beds.push(null)
  say('貝 '+state.beds.length+'を ふやしたよ。')
})
get('feed').onclick=()=>change(()=>{
  if(state.coins<costFeed())return
  state.coins-=costFeed()
  state.feed++
  say('えさ Lv.'+state.feed+'！ つぎの たねの 育つ時間が 短くなるよ。')
})
const seedSelect=get('seed')
seeds.forEach((seed,index)=>seedSelect.add(new Option(seed.name,index)))
seedSelect.onchange=()=>change(()=>{
  const index=Number(seedSelect.value)
  if(state.harvests>=seeds[index].unlock)state.seed=index
})
function show(screen){
  for(const button of document.querySelectorAll('[data-screen]')){
    const selected=button.dataset.screen===screen
    get(button.dataset.screen).hidden=!selected
    button.setAttribute('aria-pressed',selected)
  }
}
for(const button of document.querySelectorAll('[data-screen]'))button.onclick=()=>show(button.dataset.screen)
function welcome(){
  const count=state.beds.filter(pearl=>pearl&&pearl.ready<=Date.now()).length
  if(count)say('おかえり！ '+count+'つの 貝で しゅうかく できるよ。')
}
document.addEventListener('visibilitychange',()=>{if(activeSlot!==null&&!document.hidden){render();welcome()}})
addEventListener('pageshow',event=>{if(activeSlot!==null&&event.persisted){render();welcome()}})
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
    return button
  })
  get('slots').replaceChildren(...options)
}
function openSlot(slot){
  activeSlot=slot
  bedTransitions.clear()
  bedList.scrollTop=0
  const saved=load(slot)
  state=saved??fresh()
  say('')
  show('yard')
  if(!saved)save()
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
  get('slots').children[previous-1].focus()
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
    button.onclick=()=>tend(index)
    return {index,card,badge:heading.lastElementChild,shell,progress,timer,button}
  })
  get('beds').replaceChildren(...views.map(view=>view.card))
}
const pages=species.map(()=>{
  const entry=document.createElement('li')
  get('book').append(entry)
  return entry
})
function render(){
  const now=Date.now()
  const count=state.beds.length
  if(viewKey!==count){viewKey=count;buildBeds(count)}
  const seed=seedType()
  views.forEach(({index,card,badge,shell,progress,timer,button})=>{
    const pearl=state.beds[index]
    const remaining=pearl?Math.max(0,pearl.ready-now):0
    const time=pearl?(pearl.time??pearl.ready-pearl.start):0
    const planted=pearl?seeds[pearl.seed]:null
    const fraction=pearl?Math.max(0,1-remaining/time):0
    card.dataset.state=remaining?'growing':pearl?'ready':'empty'
    badge.textContent=remaining?(planted?.name??'育成中'):pearl?'収穫できる！':'空き'
    progress.value=fraction
    shell.style.setProperty('--shine',pearl?(.25+fraction*.75):0)
    shell.style.setProperty('--growth',pearl?(.32+fraction*.68):.35)
    shell.style.setProperty('--pearl',pearl&&!remaining?species[pearl.kind].color:planted?.tone??'#dfe8fa')
    timer.textContent=remaining?(fraction<.25?'核':fraction<.55?'真珠袋':'真珠層')+' · '+formatTime(remaining):pearl?'タップで しゅうかく':(seed.cost?seed.cost+'コイン':'むりょう')+' · '+formatTime(duration(seed))
    button.textContent=remaining?('えさ 無料 · −'+feedStrength()/1000+'秒'):pearl?'しゅうかく':'たねを 入れる'
    button.disabled=!pearl&&state.coins<seed.cost
  })
  const ready=state.beds.filter(pearl=>pearl&&pearl.ready<=now).length
  get('plant-all').disabled=!state.beds.includes(null)||state.coins<seed.cost
  get('harvest-all').disabled=!ready
  get('harvest-all').textContent='まとめて しゅうかく'+(ready?' ('+ready+')':'')
  get('coins').textContent=state.coins.toLocaleString('ja-JP')
  get('total').textContent=state.harvests.toLocaleString('ja-JP')
  get('bed-info').textContent='貝 '+state.beds.length+' / '+maxBeds
  get('add').textContent=state.beds.length===maxBeds?'ぜんぶ そろった':'貝を ふやす · '+costBed()+'コイン'
  get('add').disabled=state.beds.length===maxBeds||state.coins<costBed()
  get('feed-info').textContent='えさ Lv.'+state.feed+' ／ '+formatTime(duration())
  get('feed').textContent='えさを よくする · '+costFeed()+'コイン'
  get('feed').disabled=state.coins<costFeed()
  for(const [index,type] of seeds.entries()){
    const option=seedSelect.options[index]
    const unlocked=state.harvests>=type.unlock
    option.disabled=!unlocked
    option.textContent=type.name+(unlocked?' · '+(type.cost?type.cost+'コイン':'無料')+' · '+species[type.kinds[0]].value+'〜'+species[type.kinds.at(-1)].value+'コイン'+'報酬':'（収穫 '+type.unlock+'こで 解放）')
  }
  if(document.activeElement!==seedSelect)seedSelect.value=state.seed
  tools.forEach(({cost},index)=>{
    toolButtons[index].textContent=hasTool(index)?'入手ずみ':cost+'コイン'
    toolButtons[index].disabled=hasTool(index)||state.coins<cost
  })
  for(const [index,item] of species.entries()){
    pages[index].textContent=state.book[index]?'● '+item.name+' ×'+state.book[index]:'○ ？？？'
    pages[index].style.color=state.book[index]?item.color:''
  }
}
renderSlots()
setInterval(()=>{if(activeSlot!==null)render()},350)
