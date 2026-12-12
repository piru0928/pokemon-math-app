import {solves} from './riddles.js?v=9'
import {createLink} from './link.js?v=9'
import {abilities, heroes, regions, stages, secretStages} from './world.js?v=9'
import {createRun, advance, partyChange, runSave, gatesOpen, canHelp, canInspect, canRiddle} from './engine.js?v=12'
import {makeView} from './view.js?v=12'
import {playMusic, pauseMusic, playEffect, soundEnabled, toggleSound, unlockSound, playNote, playTitleMusic, playDeparture, getVolume, setVolume} from './sound.js?v=12'

const $=id=>document.getElementById(id)
const storageKey='popo-archipelago-v1'
const defaults=()=>({
  coins:0,medals:0,rescues:{},cleared:{},scores:{},trophies:{},upgrades:{},power:'breeze',
  easy:false,lessMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
  party:[0],flip:[false,false,false],resume:null
})
let save=defaults()
try{
  const stored=JSON.parse(localStorage.getItem(storageKey))
  if(stored)save={...save,...stored}
}catch{}
const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(save))}catch{}}

const view=makeView($('scene'))
let run=null,tab='map',notice=0,previous=0,lastHud='',finishAt=0,mapSelected=null,mapSpot=null
const hasCleared=id=>Boolean(save.cleared[id])
const touch=new Map(),keys=new Set(),queued=new Map()
const flicks=new Map()
const swipeDeadZone=16,tapRadius=8,holdDelay=440
let hostLink, pairing, lastRemoteAction, nextRemoteSync=0
let gamepadBack=[],padNodes=[],skillNames=[]

function viewport(){
  document.documentElement.style.setProperty('--viewport',Math.floor(visualViewport?.height??innerHeight)+'px')
}
viewport()
addEventListener('resize',viewport)
visualViewport?.addEventListener('resize',viewport)
document.addEventListener('contextmenu',event=>{if(run)event.preventDefault()})
document.addEventListener('touchmove',event=>{
  if(run&&!run.pause&&event.cancelable)event.preventDefault()
},{passive:false})

function button(label,onClick,className=''){
  const element=document.createElement('button')
  element.type='button';element.textContent=label;element.className=className;element.onclick=onClick
  return element
}

function node(tag,text,cls=''){
  const element=document.createElement(tag)
  if(text)element.textContent=text
  if(cls)element.className=cls
  return element
}

function show(screen){
  ;['title','town','play'].forEach(id=>$(id).hidden=id!==screen)
  document.body.classList.toggle('in-game',screen==='play')
}

function goTown(){
  pauseMusic();run=null;clearInput();tab='map'
  show('town');renderTown()
}
$('begin').onclick=()=>{
  $('begin').disabled=true
  $('title').classList.add('departing')
  pauseMusic()
  unlockSound().then(playDeparture)
  setTimeout(()=>{
    goTown();$('title').classList.remove('departing');$('begin').disabled=false
  },save.lessMotion?120:570)
}
$('to-title').onclick=()=>{show('title');playTitleMusic()}
$('map-options').onclick=()=>{tab=tab==='map'?'settings':'map';renderTown()}
$('title-sound').onclick=()=>{
  if(!soundEnabled())toggleSound()
  playTitleMusic()
}
$('title-sound').textContent='♪ タイトルの きょく'
playTitleMusic()

function facility(title,body,...items){
  const box=node('section','','facility')
  box.append(node('h3',title),node('p',body),...items)
  return box
}

function stageAvailable(stage){
  if(stage.hiddenBoss)return hasCleared(stage.source)
  if(hasCleared(stage.id))return true
  if(stage.id==='relay')return hasCleared('return')||(hasCleared('beacon')&&hasCleared('vault'))
  if(stage.optional)return hasCleared('beacon')
  const index=stages.indexOf(stage)
  return index===0||hasCleared(stages[index-1].id)
}

function formatTime(seconds){
  return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
}

function select(label,options,value,onChange){
  const container=node('label',label)
  const control=node('select')
  control.setAttribute('aria-label',label)
  for(const [key,text] of options)control.add(new Option(text,key))
  control.value=String(value);control.onchange=()=>onChange(control.value)
  container.append(control)
  return container
}

function changeSetting(field,value){
  save[field]=value;persist()
}

function helpLine(){
  if(save.buttons)return node('p','丸を なぞると あるく。「ふわっ」で うく。「わざ」で かぜ。')
  return node('p','なぞると あるく。タップで かぜ。「ふわっ」を おすと うくよ。ながく おすと ふわふわ。')
}
function advancedSettings(heading,...contents){
  const details=node('details')
  details.append(node('summary',heading),...contents)
  return details
}
function teamSettings(live=false){
  const area=node('div','','settings')
  area.append(select('人数',[[1,'1人'],[2,'2人'],[3,'3人']],save.party.length,value=>{
    const limit=Number(value)
    changeSetting('party',Array.from({length:limit},(_,i)=>save.party[i]??i))
    if(live){partyChange(run,save.party);renderPads();pausePanel(true)}
    else renderTown()
  }))
  save.party.forEach((hero,index)=>{
    if(index)area.append(select(index+1+'P の なかま',heroes.slice(1).map((item,i)=>[i+1,item.name]),hero,value=>{
      save.party[index]=Number(value);persist()
      if(live){partyChange(run,save.party);renderPads()}
    }))
    area.append(select(index+1+'P の そうさ',[[0,'左で移動・右でわざ'],[1,'右で移動・左でわざ']],Number(save.flip[index]),value=>{
      save.flip[index]=Boolean(Number(value));persist()
      if(live)renderPads()
    }))
  })
  return area
}

function cameraSettings(){
  const settings=node('div','','settings')
  function range(label,field,min,max,fallback){
    const control=node('input')
    control.type='range';control.min=min;control.max=max;control.step='.01'
    control.value=save[field]??fallback
    control.setAttribute('aria-label',label)
    control.oninput=()=>changeSetting(field,Number(control.value))
    const row=node('label',label);row.append(control)
    return row
  }
  settings.append(range('左右の角度','cameraAngle',-.62,.62,0),range('見下ろす角度','cameraHeight',.34,.69,.52))
  return advancedSettings('カメラの角度',settings)
}

function connectPanel(){
  const panel=node('div','','pair-host')
  const inviteLabel=node('label','招待コード')
  const invite=node('textarea')
  invite.readOnly=true;invite.rows=2;inviteLabel.append(invite)
  const replyLabel=node('label','返事コード')
  const reply=node('textarea');reply.rows=2;reply.maxLength=45000;replyLabel.append(reply)
  const status=node('p',hostLink?.isOpen()?'2Pと接続中。':'同じ場所で、相手はホスト画面を見ながら操作します。')
  status.setAttribute('role','status')
  const partner=node('a','相手のスマホで「なかまパッド」を開く')
  partner.href='controller.html?v=9';partner.target='_blank';partner.rel='noopener'
  function arrival(state){
    if(state==='connected'){
      status.textContent='2Pがつながったよ。'
      if(save.party.length===1){
        changeSetting('party',[save.party[0],1])
        if(run){partyChange(run,save.party);renderPads()}
      }
    }else status.textContent='接続が切れました。招待コードを作り直せます。'
  }
  const start=button('招待コードを作る',async()=>{
    start.disabled=true
    try{
      hostLink?.close()
      hostLink=createLink('host',arrival)
      pairing=await hostLink.invite()
      invite.value=pairing;status.textContent='招待コードを相手に送り、返事コードを受け取ってね。'
    }catch{status.textContent='招待コードを作れませんでした。2台を同じWi-Fiにつなぎ、もう一度お試しください。'}
    finally{start.disabled=false}
  })
  const copy=button('招待をコピー',async()=>{
    try{await navigator.clipboard.writeText(invite.value);status.textContent='招待コードをコピーしたよ。'}
    catch{invite.focus();invite.select()}
  })
  const apply=button('返事コードでつなぐ',async()=>{
    try{
      if(!hostLink)throw new Error('invite')
      await hostLink.complete(reply.value);status.textContent='接続を待っています。'
    }catch{status.textContent='先に招待を作り、相手の返事コードを貼りつけてください。'}
  })
  const drop=button('接続を切る',()=>{
    hostLink?.close();hostLink=null;pairing=null;invite.value='';reply.value=''
    status.textContent='接続を切りました。'
  })
  invite.value=pairing??''
  panel.append(partner,start,inviteLabel,copy,replyLabel,apply,drop,status)
  return advancedSettings('別のスマホを2Pにする',panel)
}

// Shared route positions for the pins, flight path and cursor.
const courseSpots=[[18,81],[40,72],[65,77],[81,60],[63,47],[37,50],[19,32],[45,22],[79,19],[63,32],[89,38]]
function renderMap(body){
  const routes=stages.filter(stage=>!stage.optional||hasCleared('beacon')||stageAvailable(stage))
  const selected=routes.find(stage=>stage.id===mapSelected)??routes.filter(stageAvailable).at(-1)??routes[0]
  const board=node('section','','sky-map')
  board.setAttribute('aria-label','そらの ちず')
  const detail=node('section','','sky-detail')
  const title=node('h3')
  const cue=node('p')
  const actions=node('div','','sky-actions')
  detail.append(title,cue,actions)
  const rider=node('span','','sky-rider')
  rider.setAttribute('aria-hidden','true')
  rider.append(node('i','','sky-glider'),node('i','','sky-popo'))
  const painter=document.createElementNS('http://www.w3.org/2000/svg','svg')
  painter.classList.add('sky-path')
  painter.setAttribute('aria-hidden','true')
  painter.setAttribute('viewBox','0 0 100 100')
  painter.setAttribute('preserveAspectRatio','none')
  for(let i=1;i<routes.length;i++){
    const [x,z]=courseSpots[i-1], [endX,endZ]=courseSpots[i]
    const path=document.createElementNS(painter.namespaceURI,'line')
    path.setAttribute('x1',x);path.setAttribute('y1',z);path.setAttribute('x2',endX);path.setAttribute('y2',endZ)
    painter.append(path)
  }
  board.append(painter)
  const pins=routes.map((stage,i)=>{
    const region=regions[stage.region], spot=courseSpots[i]
    const pin=button('',()=>choose(stage),'sky-pin')
    pin.style.setProperty('--pin-x',spot[0]+'%');pin.style.setProperty('--pin-y',spot[1]+'%')
    pin.style.setProperty('--island',region.tint)
    pin.setAttribute('aria-label',stage.name);pin.dataset.locked=String(!stageAvailable(stage))
    pin.append(node('span',stageAvailable(stage)?region.icon:'🔒','sky-island'),node('small',String(i+1)))
    board.append(pin);return pin
  })
  let flight=0
  function choose(stage,animate=true){
    const i=routes.indexOf(stage), spot=courseSpots[i]
    const available=stageAvailable(stage)
    mapSelected=stage.id
    pins.forEach((pin,index)=>pin.setAttribute('aria-pressed',String(index===i)))
    title.textContent=stage.name
    cue.textContent=available?(hasCleared(stage.id)?'クリアずみ · ': '')+regions[stage.region].cue:'まえの コースを クリアすると ひらくよ。'
    const depart=button('この コースへ',()=>start(stage),'primary')
    depart.disabled=!available
    actions.replaceChildren(depart)
    const secret=secretStages.find(item=>item.source===stage.id&&stageAvailable(item))
    if(secret)actions.append(button('ひみつの ボスへ',()=>start(secret)))
    if(available){
      if(animate&&mapSpot!==i){
        playEffect('coin')
        if(!save.lessMotion){
          const marker=++flight
          depart.disabled=true
          setTimeout(()=>{if(marker===flight)depart.disabled=false},385)
        }
      }
      mapSpot=i
      rider.style.left=spot[0]+'%';rider.style.top=spot[1]+'%'
    }
  }
  if(mapSpot!==null&&courseSpots[mapSpot]){
    rider.style.left=courseSpots[mapSpot][0]+'%';rider.style.top=courseSpots[mapSpot][1]+'%'
  }
  board.append(rider)
  body.append(board,detail)
  const previousStage=[...routes,...secretStages].find(stage=>stage.id===save.resume?.id&&stageAvailable(stage))
  if(previousStage)body.append(button('つづきから · '+previousStage.name,()=>start(previousStage,save.resume),'sky-resume'))
  choose(selected,false)
}
function renderTown(){
  const body=$('town-body')
  body.replaceChildren()
  $('map-options').textContent=tab==='map'?'オプション':'ちずへ'
  $('map-heading').textContent=tab==='map'?'そらの ちず':'オプション'
  if(tab==='map'){
    renderMap(body)
  }else{
    const settings=node('div','','settings compact-options')
    settings.append(select('プレイヤー人数',[[1,'1人'],[2,'2人'],[3,'3人']],save.party.length,value=>{
      changeSetting('party',Array.from({length:Number(value)},(_,i)=>save.party[i]??i))
    }))
    function volumeRow(name,channel){
      const row=node('label',name)
      const slider=node('input')
      slider.type='range';slider.min=0;slider.max=100;slider.step=5
      slider.value=Math.round(getVolume(channel)*100)
      slider.setAttribute('aria-label',name)
      const value=node('output',slider.value+'%')
      slider.oninput=()=>{
        setVolume(channel,Number(slider.value)/100)
        value.textContent=slider.value+'%'
      }
      row.append(slider,value)
      return row
    }
    settings.append(volumeRow('BGMの おと','music'),volumeRow('こうかおん','effects'))
    body.append(settings,button('タイトルへ もどる',()=>{show('title');playTitleMusic()},'title-return'))

  }
}

function showFeedback(text,seconds=2.75){
  $('feedback').textContent=text;notice=performance.now()+seconds*1000
}

function showRiddle(){
  if(!run||run.pause||run.riddleSolved)return
  const {riddle}=run.map
  let picks=[]
  run.pause=true;clearInput()
  function render(missed=false){
    const options=node('div','','riddle-options')
    const sequence=node('p',picks.length?picks.map(i=>riddle.options[i]).join(' → '):'こたえを えらんでね')
    sequence.setAttribute('role','status')
    for(const [index,label] of riddle.options.entries()){
      options.append(button(label,()=>{
        if(riddle.sounds)playNote(riddle.sounds[index])
        picks.push(index)
        if(picks.length<riddle.answer.length){render();return}
        if(solves(riddle,picks)){
          run.riddleSolved=true;run.pause=false;$('overlay').hidden=true;clearInput()
          changeSetting('resume',runSave(run))
          playEffect('clear');showFeedback('せいかい！ とびらが ひらいたよ。')
        }else{picks=[];playEffect('guard');render(true)}
      }))
    }
    const back=button('やめる',()=>{run.pause=false;$('overlay').hidden=true;clearInput()})
    dialog(riddle.title,node('p',riddle.prompt),sequence,options,
      node('p',missed?'もういちど。 '+riddle.hint:''),button('ヒント',()=>render(true)),back)
  }
  render()
}

let cutinTimer
function equipmentCutin(message,detail){
  const card=$('cutin')
  clearTimeout(cutinTimer)
  const icon=abilities[detail.item]?.icon??(detail.item==='sail'?'⛵':'↟')
  card.replaceChildren(node('b',icon),node('span','てに いれた！'),node('strong',detail.player.hero.name+' · '+message))
  card.style.setProperty('--equip-color',abilities[detail.item]?.color??detail.player.hero.wing)
  card.hidden=false
  card.getAnimations().forEach(animation=>animation.cancel())
  if(!save.lessMotion)card.animate([{opacity:0,transform:'translate(-50%, -18px) scale(.82)'},{opacity:1,transform:'translate(-50%, 0) scale(1)'}],{duration:240,easing:'ease-out'})
  cutinTimer=setTimeout(()=>{card.hidden=true},1650)
}
function onEvent(kind,message,detail){
  if(kind==='riddle'){showRiddle();return}
  playEffect(kind==='equip'?'change':kind)
  if(kind==='equip')equipmentCutin(message,detail)
  else if(message)showFeedback(message)
  if(kind==='save'&&run){changeSetting('resume',runSave(run))}
  if((kind==='change'||kind==='equip')&&run){
    for(const p of run.players)if(p.power!=='breeze')save.trophies['ability-'+p.power]=abilities[p.power].name
    persist()
  }
}

const gestureControls=[['move','うごく'],['jump','ふわっ'],['attack','わざ']]

function renderPads(){
  const root=$('pads')
  $('view').dataset.party=String(run.players.length)
  $('view').classList.toggle('gesture-mode',!save.buttons)
  root.dataset.count=String(run.players.length);root.style.setProperty('--party',run.players.length)
  padNodes=[];skillNames=[]
  root.replaceChildren(...run.players.map((p,index)=>{
    const block=node('div','','pad compact-pad')
    block.style.setProperty('--hero',p.hero.wing)
    block.dataset.flip=Boolean(save.flip[index])
    block.append(node('div',(index+1)+'P '+p.hero.name,'pad-tag'))
    if(!save.buttons)block.classList.add('swipe-pad')
    const move=node('div','','directions')
    const skills=node('div','','actions')
    for(const [key,label] of gestureControls){
      if(!save.buttons&&key!=='jump')continue
      const element=button(label,null)
      element.dataset.control=key;element.dataset.player=index
      element.setAttribute('aria-label',(index+1)+'人目 '+label)
      if(key==='move'){
        element.textContent=''
        element.append(node('span','✣','stick-thumb'),node('small','うごく','stick-label'))
        move.append(element)
      }else{
        skills.append(element)
        if(key==='attack'){
          const text=element.firstChild
          const ability=node('small','','attack-label')
          element.append(ability);skillNames[index]={text,ability}
        }
      }
      padNodes.push(element)
    }
    if(!save.buttons)block.append(node('span','','gesture-label'))
    else block.append(move)
    block.append(skills)
    return block
  }))
}
const bindings=[
  ['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyZ','KeyX','KeyC','KeyV'],
  ['KeyW','KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyR'],
  ['KeyI','KeyJ','KeyK','KeyL','KeyN','KeyM','Comma','KeyO']
]
const actions=['up','left','down','right','jump','attack','guard','interact']
const codes=new Set(bindings.flat())
const enqueue=(i,key)=>{if(!queued.has(i))queued.set(i,new Set());queued.get(i).add(key)}
function clearInput(){
  keys.clear();touch.clear();flicks.clear();queued.clear();gamepadBack=[]
  padNodes.forEach(element=>{
    element.classList.remove('is-down')
    if(element.dataset.control==='move')element.firstElementChild.style.transform=''
  })
  run?.players.forEach(player=>{player.attack=false;player.charge=0;player.shot=null})
}
function findControl(e){
  return e.target.closest('button[data-control]')
}
$('pads').addEventListener('pointerdown',event=>{
  const control=findControl(event)
  if(!control||event.button!==0||run?.pause)return
  event.preventDefault()
  const i=Number(control.dataset.player),key=control.dataset.control
  const use=key==='attack'&&describeAction(i)!=='わざ'
  const activation={i,key:use?'interact':key,seen:false,x:0,z:0,control}
  touch.set(event.pointerId,activation)
  if(key==='move')steer(activation,event)
  if(use)enqueue(i,'interact')
  $('pads').setPointerCapture(event.pointerId)
  if(key==='jump'||key==='interact')enqueue(i,key)
})
function steer(activation,event){
  const box=activation.control.getBoundingClientRect()
  const x=(event.clientX-box.left-box.width/2)/(box.width*.37)
  const z=(box.top+box.height/2-event.clientY)/(box.height*.37)
  const strength=Math.hypot(x,z)
  activation.x=strength>.16?x/Math.max(1,strength):0
  activation.z=strength>.16?z/Math.max(1,strength):0
  const thumb=activation.control.firstElementChild
  thumb.style.transform='translate('+activation.x*15+'px,'+-activation.z*15+'px)'
}
$('pads').addEventListener('pointermove',event=>{
  const activation=touch.get(event.pointerId)
  if(activation?.key==='move')steer(activation,event)
})
for(const name of ['pointerup','pointercancel','lostpointercapture']){
  $('pads').addEventListener(name,event=>{
    const activation=touch.get(event.pointerId)
    if(!activation)return
    if(name==='pointerup'&&activation.key==='attack'&&!activation.seen)enqueue(activation.i,'tap')
    if(name!=='pointerup'&&activation.key==='attack'&&run?.players[activation.i]){
      const p=run.players[activation.i];p.attack=false;p.charge=0
    }
    if(activation.key==='move')activation.control.firstElementChild.style.transform=''
    touch.delete(event.pointerId)
  })
}
addEventListener('keydown',event=>{
  if(!run||event.altKey||event.metaKey||event.ctrlKey)return
  if(event.code==='Escape'&&!event.repeat){if(run.pause)resumeRun();else pausePanel();return}
  if(!codes.has(event.code)||run.pause)return
  event.preventDefault()
  keys.add(event.code)
  if(event.repeat)return
  bindings.forEach((row,i)=>{
    const action=actions[row.indexOf(event.code)]
    if(action==='jump'||action==='interact')enqueue(i,action)
  })
})
addEventListener('keyup',event=>keys.delete(event.code))
const surface=$('scene')
for(const action of ['pointerdown','touchend','keydown'])document.addEventListener(action,()=>{unlockSound()},{capture:true,passive:true})
surface.addEventListener('pointerdown',event=>{
  if(!run||run.pause||run.finished||save.buttons||event.button!==0)return
  event.preventDefault()
  const box=surface.getBoundingClientRect()
  const fraction=(event.clientX-box.left)/box.width
  const i=Math.max(0,Math.min(run.players.length-1,Math.floor(fraction*run.players.length)))
  if([...touch.values()].some(flag=>flag.key==='surface'&&flag.i===i))return
  touch.set(event.pointerId,{i,key:'surface',originX:event.clientX,originY:event.clientY,x:0,z:0,moved:false,drift:0,start:performance.now()})
  surface.setPointerCapture(event.pointerId)
})
function updateSurface(flag,event){
  const x=event.clientX-flag.originX,z=flag.originY-event.clientY
  const distance=Math.hypot(x,z)
  flag.drift=Math.max(flag.drift,distance)
  if(distance>=swipeDeadZone)flag.moved=true
  if(flag.moved){
    const strength=Math.max(0,Math.min(1,(distance-tapRadius)/34))
    flag.x=x/Math.max(1,distance)*strength;flag.z=z/Math.max(1,distance)*strength
  }
}
surface.addEventListener('pointermove',event=>{
  const flag=touch.get(event.pointerId)
  if(flag?.key==='surface')updateSurface(flag,event)
})
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  surface.addEventListener(type,event=>{
    const flag=touch.get(event.pointerId)
    if(flag?.key!=='surface')return
    touch.delete(event.pointerId)
    if(type!=='pointerup'||!run||run.pause)return
    updateSurface(flag,event)
    const duration=performance.now()-flag.start
    if(flag.moved){
      if(duration<155)flicks.set(flag.i,{x:flag.x,z:flag.z,until:performance.now()+105})
    }else if(flag.drift<=tapRadius){
      const action=describeAction(flag.i)
      enqueue(flag.i,action!=='わざ'?'interact':duration>=holdDelay?'charged':'tap')
    }
  })
}
function describeAction(i){
  const player=run.players[i]
  if(canHelp(run,player))return 'たすける'
  if(canRiddle(run,player))return 'なぞを とく'
  if(canInspect(player,run.map.skillPost)&&player.power!==run.map.skillPost.kind)return 'しらべる'
  return 'わざ'
}
function getInputs(){
  const controllers=Array.from(navigator.getGamepads?.()??[]).filter(Boolean)
  const flags=[...touch.values()]
  return run.players.map((player,index)=>{
    if(index===1&&hostLink?.isOpen()){
      const input=hostLink.input()
      return {...input,...view.worldVector(input.x,input.z)}
    }
    const pad=controllers[index]
    const held=key=>keys.has(bindings[index][actions.indexOf(key)])||flags.some(flag=>flag.i===index&&flag.key===key)
    const gesture=flags.find(flag=>flag.i===index&&flag.key==='surface')
    const flick=flicks.get(index)
    if(flick&&flick.until<=performance.now())flicks.delete(index)
    const stickTouch=gesture??flags.find(flag=>flag.i===index&&flag.key==='move')??flicks.get(index)
    const extra=queued.get(index)??new Set()
    const press=buttonId=>Boolean(pad?.buttons[buttonId]?.pressed)
    const stick=(direction)=>Math.abs(pad?.axes[direction]??0)>.20?pad.axes[direction]:0
    const now=[press(0),press(3)]
    const last=gamepadBack[index]??[false,false]
    gamepadBack[index]=now
    flags.forEach(flag=>{if(flag.i===index)flag.seen=true})
    for(const element of padNodes){
      if(Number(element.dataset.player)===index)element.classList.toggle('is-down',held(element.dataset.control))
    }
    queued.delete(index)
    const x=Number(held('right')||press(15))-Number(held('left')||press(14))+stick(0)+(stickTouch?.x??0)
    const z=Number(held('up')||press(12))-Number(held('down')||press(13))-stick(1)+(stickTouch?.z??0)
    // Touch and analog sticks follow the view. Keyboard directions stay useful across camera angles.
    const mapped=view.worldVector(x,z)
    return {
      ...mapped,
      jump:extra.has('jump')||(now[0]&&!last[0]),holdJump:held('jump')||now[0],
      attack:held('attack')||press(1),tap:extra.has('tap')||extra.has('charged'),charged:extra.has('charged'),
      guard:held('guard')||press(2)||Boolean(gesture&&!gesture.moved&&gesture.drift<=tapRadius&&performance.now()-gesture.start>=holdDelay&&describeAction(index)==='わざ')||(held('attack')&&run.players[index].charge>.29),interact:extra.has('interact')||(now[1]&&!last[1])
    }
  })
}

function start(stage,resume){
  unlockSound()
  if(!stage.hiddenBoss)mapSelected=stage.id
  run=createRun(stage,save.party,save,resume,onEvent)
  view.reset(run.players[0].x,run.players[0].z,save)
  finishAt=0;lastHud='';clearInput();show('play');window.scrollTo(0,0)
  $('overlay').hidden=true;$('cutin').hidden=true;$('view').dataset.party=save.party.length;renderPads();updateHud()
  showFeedback(stage.id==='mill'&&!hasCleared('mill')?(save.buttons?'丸でうごく · ふわっで跳ぶ · わざで風':'なぞって あるく · タップで かぜ · ふわっで うく'):stage.intro??(stage.slalom?'帆でふたつの谷を渡り、空の光を6つ集めよう。':abilities[stage.ability].description),4)
  playMusic(stage.region)
  changeSetting('resume',runSave(run))
}

function updateHud(){
  const hud=$('hud')
  const boss=run.boss
  const engaging=boss?.health&&run.players.some(player=>player.z>1980)
  const trail=run.map.riddle&&!run.riddleSolved?'なぞを とこう':run.cargo&&!run.cargo.done?'荷物をはこぶ':!gatesOpen(run)?run.map.glow.length?'光 '+run.lights.size+'/'+run.map.glow.length:'仕掛け '+run.marks+'/'+run.map.bells.length:'✧ '+run.coins
  const hearts=run.players.map((p,i)=>(i+1)+'P '+('♥'.repeat(Math.max(0,p.hp))||'＋')).join('　')
  const key=[run.stage.id,trail,hearts,Boolean(hostLink?.isOpen()),engaging?boss.name:'',engaging?boss.health:''].join('|')
  if(key!==lastHud){
    lastHud=key
    const left=node('div','','hud-detail')
    left.append(node('div',run.stage.name+'　'+trail,'hud-pill'),node('div',hearts+(hostLink?.isOpen()?'　2P 接続中':''),'hud-pill'))
    hud.replaceChildren(left)
    if(engaging){
      const status=node('div',boss.name);status.id='boss-meter'
      const meter=node('progress')
      meter.max=boss.hp+Math.max(0,run.players.length-1);meter.value=boss.health
      meter.setAttribute('aria-label',boss.name+'の体力')
      status.append(meter);hud.append(status)
    }
    const control=button('Ⅱ',()=>pausePanel());control.id='pause';control.setAttribute('aria-label','ポーズ')
    hud.append(control)
  }
  if(hostLink?.isOpen()&&run.players[1]){
    const action=describeAction(1)
    if(action!==lastRemoteAction||performance.now()>=nextRemoteSync){
      hostLink.send({action});lastRemoteAction=action;nextRemoteSync=performance.now()+700
    }
  }
  run.players.forEach((p,i)=>{
    const entry=skillNames[i]
    if(!entry){
      const label=$('pads').children[i]?.querySelector('.gesture-label')
      const action=describeAction(i)
      if(label)label.textContent=action==='わざ'?'タップで '+abilities[p.power].name:'タップ · '+action
      return
    }
    const action=describeAction(i)
    entry.text.nodeValue=action
    entry.ability.textContent=action==='わざ'?abilities[p.power].name:''
    entry.ability.parentElement.setAttribute('aria-label',(i+1)+'人目 '+action)
  })
}

function dialog(title,...items){
  const panel=node('div','','dialog')
  panel.setAttribute('role','dialog');panel.setAttribute('aria-label',title)
  panel.append(node('h2',title),...items)
  $('overlay').replaceChildren(panel);$('overlay').hidden=false
  panel.querySelector('button')?.focus({preventScroll:true})
}

function pausePanel(keepSettings=false){
  if(!run||run.finished)return
  run.pause=true;clearInput();pauseMusic()
  hostLink?.send({action:'まってね'})
  const settings=node('details')
  settings.open=keepSettings===true
  settings.append(node('summary','人数とボタン配置'),teamSettings(true))
  const sound=button(soundEnabled()?'おと ON':'おと OFF',()=>{toggleSound();pausePanel()})
  const controlsMode=button(save.buttons?'タッチ：なぞる に かえる':'タッチ：丸とボタン に かえる',()=>{
    changeSetting('buttons',!save.buttons);renderPads();pausePanel()
  })
  dialog('ひとやすみ',helpLine(),controlsMode,
    button('つづける',resumeRun,'primary'),sound,
    button('そらの ちずへ もどる',()=>{changeSetting('resume',runSave(run));goTown()}),settings,cameraSettings(),connectPanel())
}

function resumeRun(){
  if(!run||run.finished)return
  clearInput();run.pause=false;$('overlay').hidden=true;playMusic(run.stage.region)
}

function finish(){
  run.pause=true;clearInput();pauseMusic();playEffect('clear')
  const {stage}=run
  const best=save.scores[stage.id]
  const newRecord=!best||run.time<best
  const first=!save.cleared[stage.id]
  if(newRecord)save.scores[stage.id]=run.time
  const past=save.cleared[stage.id]
  save.cleared[stage.id]={
    rescued:run.rescued||Boolean(past?.rescued),clean:!run.hits&&!run.respawns||Boolean(past?.clean),
    coins:Math.max(run.coins,past?.coins??0)
  }
  save.coins+=run.coins+(first?3:0)
  if(stage.trial&&first)save.medals+=2
  if(run.rescued)save.rescues[stage.id]=true
  if(stage.trial)save.trophies['ability-'+stage.ability]=abilities[stage.ability].name
  if(run.boss)save.trophies['boss-'+(stage.hiddenBoss?stage.id:run.boss.key)]=run.boss.name+'を やっつけた'
  save.resume=null;persist()
  const text=stage.id==='beacon'?'港に灯がともった。あらしの灯台のうら階段へ行けるよ。':
    newRecord?'あたらしい記録 '+formatTime(run.time):'タイム '+formatTime(run.time)
  const results=stage.optional||stage.hiddenBoss?'クリアの きろくを のこしたよ。':stage.trial?(first?'◇ 強化のしるし +2':'腕だめしの記録を保存したよ'):
    '✧ '+run.coins+'/4　'+(run.rescued?'なかまを たすけた！':'コース クリア！')
  const next=!stage.trial&&!stage.hiddenBoss?stages[stages.indexOf(stage)+1]:null
  const options=[button('そらの ちずへ',()=>goTown(),'primary'),button('もういちど',()=>start(stage))]
  const secret=secretStages.find(item=>item.source===stage.id)
  if(secret)options.push(button('ひみつの ボスへ',()=>start(secret)))
  if(next)options.push(button(stage.id==='beacon'?'とうだいの うらへ':'つぎの コースへ',()=>start(next)))
  dialog(stage.trial?'腕だめし クリア！':'コース クリア！',node('p',text),node('p',results),...options)
}

addEventListener('blur',clearInput)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&run&&!run.finished){
    changeSetting('resume',runSave(run))
    if(!run.pause)pausePanel()
  }
})

function tick(now){
  const elapsed=Math.min(.04,(now-previous)/1000||0)
  previous=now
  if(run){
    if(run.pause)hostLink?.input()
    if(!run.pause){
      advance(run,getInputs(),elapsed)
      updateHud()
      if(notice&&now>notice){$('feedback').textContent='';notice=0}
      if(run.finished){
        finishAt||=now+420
        if(now>=finishAt)finish()
      }
    }
    view.draw(run,(run.pause?run.time:now/1000))
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
