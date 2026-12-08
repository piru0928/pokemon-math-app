const key='pearl-garden-beta-v1'
const species=[
  {name:'しろい しんじゅ',color:'#f5efff',value:5},
  {name:'さくら しんじゅ',color:'#ffc2dd',value:9},
  {name:'そら色の しんじゅ',color:'#a9ddff',value:14},
  {name:'にじの しんじゅ',color:'#ffe4a4',value:24}
]
const get=id=>document.getElementById(id)
const fresh=()=>({coins:0,feed:0,beds:[null],book:[0,0,0,0],harvests:0})
function load(fallback=fresh()){
  try{
    const data=JSON.parse(localStorage.getItem(key))
    if(data&&Array.isArray(data.beds)&&data.beds.length>=1&&data.beds.length<=6&&
       Array.isArray(data.book)&&data.book.length===species.length)return data
  }catch{}
  return fallback
}
let state=load()
const beds=get('beds')
let views=[]
function save(){
  try{localStorage.setItem(key,JSON.stringify(state))}
  catch{get('status').textContent='このブラウザでは ほぞん できなかったよ。'}
}
function change(action){
  state=load(state)
  action()
  save()
  if(views.length!==state.beds.length)buildBeds()
  render()
}
function duration(){return Math.round(20_000*Math.pow(.78,state.feed))}
function costBed(){return 5*state.beds.length**2}
function costFeed(){return 10*(state.feed+1)**2}
function pick(){
  if(state.harvests===0)return 0
  const roll=Math.random()
  return roll<.05?3:roll<.17?2:roll<.42?1:0
}

function tend(index){
  change(()=>{
    const pearl=state.beds[index]
    const now=Date.now()
    if(!pearl){
      const time=duration()
      state.beds[index]={start:now,ready:now+time,kind:pick()}
      get('status').textContent='貝に たねを 入れたよ。'
    }else if(now>=pearl.ready){
      const item=species[pearl.kind]
      state.beds[index]=null
      state.coins+=item.value
      state.book[pearl.kind]++
      state.harvests++
      get('status').textContent=item.name+' を みつけた！ ＋'+item.value+'コイン'
    }
  })
}
get('add').onclick=()=>change(()=>{
  if(state.beds.length>=6||state.coins<costBed())return
  state.coins-=costBed()
  state.beds.push(null)
})
get('feed').onclick=()=>change(()=>{
  if(state.feed>=4||state.coins<costFeed())return
  state.coins-=costFeed()
  state.feed++
  get('status').textContent='つぎに 入れる たねが はやく 育つよ。'
})
addEventListener('storage',event=>{
  if(event.key!==key)return
  state=load()
  if(views.length!==state.beds.length)buildBeds()
  render()
})

function buildBeds(){
  views=state.beds.map((_,index)=>{
    const card=document.createElement('article')
    card.className='bed'
    card.innerHTML='<h3></h3><div class="shell" aria-hidden="true"></div><progress max="1" aria-label="育ちぐあい"></progress><span class="timer"></span><button type="button"></button>'
    const [heading,shell,progress,timer,button]=card.children
    heading.textContent='貝 '+(index+1)
    button.onclick=()=>tend(index)
    return {card,shell,progress,timer,button}
  })
  beds.replaceChildren(...views.map(view=>view.card))
}
const pages=species.map(()=>{
  const entry=document.createElement('li')
  get('book').append(entry)
  return entry
})
function render(){
  const now=Date.now()
  views.forEach(({shell,progress,timer,button},index)=>{
    const pearl=state.beds[index]
    const remaining=pearl?Math.max(0,pearl.ready-now):0
    const fraction=pearl?Math.max(0,1-remaining/(pearl.ready-pearl.start)):0
    progress.value=fraction
    shell.style.setProperty('--shine',fraction)
    timer.textContent=remaining?'あと '+Math.ceil(remaining/1000)+'びょう':pearl?'しゅうかく できるよ':'たねを まっているよ'
    button.textContent=remaining?'そだてているよ':pearl?'しゅうかく':'たねを 入れる'
    button.disabled=remaining>0
  })
  get('coins').textContent=state.coins
  get('total').textContent=state.harvests
  get('bed-info').textContent='貝 '+state.beds.length+' / 6'
  get('add').textContent=state.beds.length===6?'ぜんぶ そろった':'貝を ふやす · '+costBed()+'コイン'
  get('add').disabled=state.beds.length===6||state.coins<costBed()
  get('feed-info').textContent='育つ時間 '+Math.ceil(duration()/1000)+'びょう'
  get('feed').textContent=state.feed===4?'いちばん はやい':'えさを よくする · '+costFeed()+'コイン'
  get('feed').disabled=state.feed===4||state.coins<costFeed()
  for(const [index,item] of species.entries()){
    pages[index].textContent=state.book[index]?'● '+item.name+' ×'+state.book[index]:'○ ？？？'
    pages[index].style.color=state.book[index]?item.color:''
  }
}
buildBeds()
render()
setInterval(render,500)
