import {solves} from './riddles.js?v=9'
import {createLink} from './link.js?v=9'
import {abilities, heroes, regions, stages, trials, secretStages} from './world.js?v=9'
import {createRun, advance, partyChange, runSave, gatesOpen, canHelp, canInspect, canRiddle} from './engine.js?v=10'
import {makeView} from './view.js?v=10'
import {playMusic, pauseMusic, playEffect, soundEnabled, toggleSound, unlockSound, playNote} from './sound.js?v=9'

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
let run=null,tab='map',notice=0,previous=0,lastHud='',finishAt=0
const labels={map:'そらの ちず',workshop:'こうぼうと なかま',trials:'うでだめし',collection:'ずかん',settings:'そうさ'}
const hasCleared=id=>Boolean(save.cleared[id])
const people=()=>Object.keys(save.rescues).length
const tabs=Object.entries(labels)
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

function goTown(target='map'){
  pauseMusic();run=null;clearInput();tab=target
  show('town');renderTown()
}
$('begin').onclick=()=>{unlockSound();goTown()}
$('to-title').onclick=()=>show('title')

function facility(title,body,...items){
  const box=node('section','','facility')
  box.append(node('h3',title),node('p',body),...items)
  return box
}

function stageAvailable(stage){
  if(stage.hiddenBoss)return hasCleared(stage.source)
  if(stage.trial)return stage.region===0||hasCleared(stages[stage.region*2-1].id)
  if(stage.optional)return hasCleared('beacon')&&(stage.id!=='relay'||hasCleared('vault'))
  const index=stages.indexOf(stage)
  return index===0||hasCleared(stages[index-1].id)
}

function stageButton(stage){
  const available=stageAvailable(stage)
  const course=button(stage.name,()=>start(stage),'course')
  course.append(node('small',available?(save.scores[stage.id]?'記録 '+formatTime(save.scores[stage.id]):hasCleared(stage.id)?'クリアずみ':stage.trial?'短いコース':'出発できる'):(stage.optional?'ひとつ前の冒険をクリアすると開く':'前のコースをクリアすると開く')))
  course.disabled=!available
  return course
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

function lunchButton(){
  const buy=button(save.lunch?'おべんとう あり':'おべんとう 3✧',()=>{
    save.coins-=3;save.lunch=true;persist();renderTown();playEffect('coin')
  })
  buy.disabled=Boolean(save.lunch)||save.coins<3
  return buy
}

function renderTown(){
  $('wallet').textContent='✧ '+save.coins+'　◇ '+save.medals+'　住人 '+people()+'/8'
  $('tabs').replaceChildren(...tabs.map(([id,label])=>{
    const item=button(label,()=>{tab=id;renderTown()})
    if(id===tab)item.setAttribute('aria-current','page')
    return item
  }))
  const body=$('town-body')
  body.replaceChildren()
  if(tab==='map'){
    const previousStage=[...stages,...trials,...secretStages].find(stage=>stage.id===save.resume?.id)
    if(previousStage)body.append(facility('まえの冒険',previousStage.name+(save.resume.checkpoint?' · チェックポイント':' · 入り口'),
      button('つづきから',()=>start(previousStage,save.resume),'primary')))
    for(const [i,region] of regions.entries()){
      const box=node('section','','region');box.style.setProperty('--region',region.tint)
      const heading=node('h3')
      heading.append(node('span',region.icon),document.createTextNode(region.name))
      const grid=node('div','','courses')
      grid.append(...stages.filter(stage=>stage.region===i&&!stage.optional).map(stageButton))
      grid.append(...secretStages.filter(stage=>stage.region===i&&stageAvailable(stage)).map(stageButton))
      box.append(heading,node('p',region.cue),grid);body.append(box)
    }
    if(hasCleared('beacon')){
      const box=node('section','','region')
      const grid=node('div','','courses')
      grid.append(...stages.filter(stage=>stage.optional).map(stageButton))
      box.append(node('h3','灯台に灯がともったあと'),node('p','階段の奥や、風が変わった地域を調べよう。'),grid);body.append(box)
    }
  }else if(tab==='workshop'){
    body.append(facility('住人の広場',people()?people()+'人が あそびに来ているよ。':'コースの寄り道で、風の住人をさがそう。'))
    if(people())body.append(facility('つばさ食堂','おかえり。おべんとうがあると冒険で一度だけ体力を回復できるよ。',lunchButton()))
    const rescued=stages.filter(stage=>save.rescues[stage.id])
    for(const stage of rescued){
      body.append(facility(stage.name+'で出会った住人',stage.region%2?'遠い目印には、月のなみが よく届くよ。':'草や葉のゆれを見てごらん。風が通る場所があるよ。'))
    }
    for(const [key,ability] of Object.entries(abilities)){
      const current=save.upgrades[key]??0
      const learned=key==='breeze'||Boolean(save.trophies['ability-'+key])
      const price=6+current*5
      const cost=current+1
      const upgrade=button(current>=2?'さいこうレベル':'強化 '+price+'✧ / '+cost+'◇',()=>{
        save.coins-=price;save.medals-=cost;save.upgrades[key]=current+1;persist();renderTown();playEffect('change')
      })
      upgrade.disabled=!learned||current>=2||save.coins<price||save.medals<cost
      const equip=button(save.power===key?'えらんでいる':'冒険に持っていく',()=>{
        changeSetting('power',key);renderTown()
      })
      equip.disabled=!learned||save.power===key
      body.append(facility(ability.icon+' '+ability.name+' · Lv.'+(current+1),ability.description+(learned?'':' コースや腕だめしで見つかるよ。'),equip,upgrade))
    }
  }else if(tab==='trials'){
    body.append(node('h3','風の練習場'),node('p','短いコースで技を試そう。初クリアで強化用のしるしがもらえる。'))
    const grid=node('div','','courses')
    grid.append(...trials.map(stageButton));body.append(grid)
  }else if(tab==='collection'){
    body.append(node('h3','工房のかざり'),node('p','出会った能力・番人・コースの記録。'))
    const entries=Object.values(save.trophies)
    if(!entries.length)body.append(node('p','冒険を始めると、ここに記録されるよ。','muted'))
    else entries.forEach(item=>body.append(node('div',item,'facility')))
    for(const stage of stages.filter(stage=>save.cleared[stage.id])){
      const track=save.cleared[stage.id]
      const findings=stage.optional?[]:[track.rescued?'住人 ✓':'住人 ＋','光 '+track.coins+'/4']
      body.append(facility(stage.name,[...findings,track.clean?'ノーダメージ ✓':'ノーダメージ ＋','記録 '+formatTime(save.scores[stage.id])].join('　')))
    }
  }else{
    body.append(facility('あそびかた','その場で少し長押ししてから離すと、強い風が出るよ。',helpLine()),facility('なんにんで あそぶ？','2人以上なら横向きが見やすいよ。',teamSettings()))
    const settings=node('div','','settings')
    settings.append(
      select('むずかしさ',[[0,'いつも'],[1,'ゆっくり']],Number(save.easy),value=>changeSetting('easy',Boolean(Number(value)))),
      select('タッチの操作',[[0,'画面をなぞる'],[1,'丸とボタン']],Number(Boolean(save.buttons)),value=>changeSetting('buttons',Boolean(Number(value)))),
      select('ひかり・点滅',[[0,'いつも'],[1,'ひかえめ']],Number(save.lessMotion),value=>changeSetting('lessMotion',Boolean(Number(value)))),
      button(soundEnabled()?'おと　ON':'おと　OFF',()=>{toggleSound();renderTown()})
    )
    body.append(advancedSettings('音・むずかしさ・光の設定',settings))
    body.append(cameraSettings(),connectPanel())
    body.append(advancedSettings('キーボード・ゲームパッド',node('p','1P 矢印 / Z / X / C / V。2P WASD / F / G / H / R。3P IJKL / N / M / , / O。'),node('p','ゲームパッドは人数分つないでね。')))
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
  const lunch=button('おべんとうで回復',()=>{
    save.lunch=false
    for(const p of run.players){p.hp=5;p.down=0}
    persist();playEffect('coin');resumeRun()
  })
  lunch.hidden=!save.lunch
  const controlsMode=button(save.buttons?'タッチ：なぞる に かえる':'タッチ：丸とボタン に かえる',()=>{
    changeSetting('buttons',!save.buttons);renderPads();pausePanel()
  })
  dialog('ひとやすみ',helpLine(),controlsMode,
    button('つづける',resumeRun,'primary'),sound,lunch,
    button('こうぼうへ もどる',()=>{changeSetting('resume',runSave(run));goTown()}),settings,cameraSettings(),connectPanel())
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
  const results=stage.optional||stage.hiddenBoss?'記録を ずかんに残したよ。':stage.trial?(first?'◇ 強化のしるし +2':'腕だめしの記録を保存したよ'):
    '✧ '+run.coins+'/4　'+(run.rescued?'住人を助けた！':'住人は寄り道でさがせるよ')
  const next=stage.id==='beacon'?stages.find(item=>item.id==='vault'):
    !stage.trial&&!stage.optional&&!stage.hiddenBoss?stages[stages.indexOf(stage)+1]:null
  const options=[button('こうぼうへ',()=>goTown(),'primary'),button('もういちど',()=>start(stage))]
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
