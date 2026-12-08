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
  {name:'ふつうの たね',cost:0,time:30_000,unlock:0,kinds:[0,1,2,3]},
  {name:'月の たね',cost:10,time:95_000,unlock:15,kinds:[2,3,4,5]},
  {name:'深海の たね',cost:35,time:240_000,unlock:55,kinds:[4,5,6,7]}
]
const maxBeds=24,bedsPerPage=4
const get=id=>document.getElementById(id)
const fresh=()=>({coins:0,feed:0,beds:[null],book:Array(species.length).fill(0),harvests:0,seed:0})
function load(slot,fallback=null){
  try{
    const data=JSON.parse(localStorage.getItem(slotKey(slot)))
    if(data&&Array.isArray(data.beds)&&data.beds.length>=1&&data.beds.length<=maxBeds&&Array.isArray(data.book)){
      return {...fresh(),...data,book:species.map((_,i)=>data.book[i]??0)}
    }
  }catch{}
  return fallback
}
let state=fresh(),page=0,views=[]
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
function duration(seed=seedType()){return Math.max(1000,Math.round(seed.time/(1+.13*state.feed)))}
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
  const roll=Math.random()
  const rarity=state.harvests===0?0:roll<.05?3:roll<.17?2:roll<.42?1:0
  state.coins-=seed.cost
  state.beds[index]={start:now,ready:now+time,time,taps:0,kind:seed.kinds[rarity]}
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
  const cap=Math.floor(time*.5)
  const reduction=Math.min(1200,cap-(pearl.taps??0),pearl.ready-now)
  if(reduction<=0)return
  pearl.time=time
  pearl.taps=(pearl.taps??0)+reduction
  pearl.ready-=reduction
  say(pearl.ready<=now?'しゅうかく できるよ！':'えさを あげたよ！')
}
function tend(index){
  change(()=>{
    const pearl=state.beds[index],now=Date.now()
    if(!pearl){
      if(plant(index,now))say('貝に たねを 入れたよ。')
    }else if(now>=pearl.ready){
      const item=harvest(index,now)
      say(item.name+'！ ＋'+item.value+'コイン')
    }else feedPearl(pearl,now)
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
  let count=0
  state.beds.forEach((_,i)=>{if(harvest(i,now))count++})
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
  say('つぎに まく たねが はやく 育つよ。')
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
get('prev').onclick=()=>{page--;render()}
get('next').onclick=()=>{page++;render()}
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
  const saved=load(slot)
  state=saved??fresh()
  say('')
  page=0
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

let viewKey=''
function buildBeds(first,count){
  views=Array.from({length:count},(_,offset)=>{
    const index=first+offset
    const card=document.createElement('article')
    card.className='bed'
    card.innerHTML='<h3><span></span><span class="badge"></span></h3><div class="shell" aria-hidden="true"></div><progress max="1" aria-label="育ちぐあい"></progress><span class="timer"></span><button type="button"></button>'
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
  const pageCount=Math.ceil(state.beds.length/bedsPerPage)
  page=Math.max(0,Math.min(page,pageCount-1))
  const first=page*bedsPerPage,count=Math.min(bedsPerPage,state.beds.length-first)
  const nextKey=first+':'+count
  if(viewKey!==nextKey){viewKey=nextKey;buildBeds(first,count)}
  const seed=seedType()
  views.forEach(({index,card,badge,shell,progress,timer,button})=>{
    const pearl=state.beds[index]
    const remaining=pearl?Math.max(0,pearl.ready-now):0
    const time=pearl?(pearl.time??pearl.ready-pearl.start):0
    const canFeed=remaining>0&&(pearl.taps??0)<Math.floor(time*.5)
    const fraction=pearl?Math.max(0,1-remaining/time):0
    card.dataset.state=remaining?'growing':pearl?'ready':'empty'
    badge.textContent=remaining?'育ててる':pearl?'収穫できる！':'空き'
    progress.value=fraction
    shell.style.setProperty('--shine',fraction)
    shell.style.setProperty('--pearl',pearl&&!remaining?species[pearl.kind].color:'#dfe8fa')
    timer.textContent=remaining?'あと '+formatTime(remaining):pearl?'タップで しゅうかく':(seed.cost?seed.cost+'コイン':'むりょう')+' · '+formatTime(duration(seed))
    button.textContent=remaining?(canFeed?'えさを あげる':'あとは 待とう'):pearl?'しゅうかく':'たねを 入れる'
    button.disabled=remaining>0?!canFeed:!pearl&&state.coins<seed.cost
  })
  const ready=state.beds.filter(pearl=>pearl&&pearl.ready<=now).length
  get('plant-all').disabled=!state.beds.includes(null)||state.coins<seed.cost
  get('harvest-all').disabled=!ready
  get('harvest-all').textContent='まとめて しゅうかく'+(ready?' ('+ready+')':'')
  get('pagination').hidden=pageCount===1
  get('prev').disabled=page===0
  get('next').disabled=page===pageCount-1
  get('page').textContent=(page+1)+' / '+pageCount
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
    option.textContent=type.name+(unlocked?'':'（収穫 '+type.unlock+'こで 解放）')
  }
  if(document.activeElement!==seedSelect)seedSelect.value=state.seed
  for(const [index,item] of species.entries()){
    pages[index].textContent=state.book[index]?'● '+item.name+' ×'+state.book[index]:'○ ？？？'
    pages[index].style.color=state.book[index]?item.color:''
  }
}
renderSlots()
setInterval(()=>{if(activeSlot!==null)render()},350)
