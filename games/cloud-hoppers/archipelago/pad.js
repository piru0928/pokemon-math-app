import {makeRaceView,raceControls} from './gourmet-view.js?v=45'
import {makeQuickStage,quickPlayerName,quickRoundLabel,quickScores,quickSignal,quickStrike,quickTags} from './quick-stage.js?v=38'
import {bomberTitle} from './bomber-rally.js?v=38'
import {bomberButton,bomberCounter,bomberHud,bomberResult,bomberSound,bomberStatus} from './bomber-view.js?v=38'
import {playEffect,soundEnabled,toggleSound,unlockSound} from './sound.js?v=34'
import {joinRoom,validRoom} from './room.js?v=59'
import {setupAirRide} from './air-ride.js?v=59'
import {setupMikawaGuest} from './mikawa-rail.js?v=66'
import {readScene} from './room-scene.js?v=33'
import {makeView} from './view.js?v=33'
import {currentZone} from './world.js?v=33'
import {courseGoal,residentAction} from './engine.js?v=33'
const $=id=>document.getElementById(id)
const race=$('guest-race'),raceUI=race.querySelector('.race-controls')
const renderRace=makeRaceView({canvas:race.querySelector('canvas'),hud:race.querySelector('.race-hud'),
  notice:race.querySelector('.race-notice'),controls:raceUI,scores:$('guest-race-result').querySelector('ol')})
const raceInput=raceControls(raceUI,input=>{
  if(mode!=='race')return
  Object.assign(state,input)
  transmit()
  input.jump=input.tap=false
})
const airState={steer:0,charging:false,attack:false}
let mkChoice=null
const airGuest=setupAirRide({guest:true,sendInput:input=>{
  Object.assign(airState,input);transmit()}})
const mikawaGuest=setupMikawaGuest({
  panel:$('guest-mikawa'),canvas:$('guest-mikawa-canvas'),when:$('guest-mikawa-when'),
  dest:$('guest-mikawa-dest'),players:$('guest-mikawa-players'),log:$('guest-mikawa-log'),
  action:$('guest-mikawa-action'),zoom:$('guest-mikawa-zoom'),home:$('guest-mikawa-home'),sound:$('guest-mikawa-sound')
},choice=>{mkChoice=choice;transmit()})
const room=new URL(location.href).searchParams.get('room')
const state={x:0,z:0,holdJump:false,jump:false,tap:false}
let link,stickId,jumpId,attackId,seat,scene,view,lastScene=0,lastDraw=0,goal=''
let mode='waiting'
let miniFrame,miniPress,miniCue,bomberReceivedAt,bomberSentToken,miniLastPhase,miniToken,miniDraw,miniSoundReady=false
const positions=new Map()
const settings={lessMotion:matchMedia('(prefers-reduced-motion: reduce)').matches}
const waiting='操作待ち。1Pがステージ選択するまで待ってね。'
const main=document.querySelector('main')
function resize(){
  main.style.setProperty('--pad-height',Math.floor(visualViewport?.height??innerHeight)+'px')
}
resize()
addEventListener('resize',resize)
visualViewport?.addEventListener('resize',resize)
const stick=$('stick'),jump=$('jump'),attack=$('attack')
const text={
  closed:'接続が切れました。ホストを確認してね。',
  failed:'へやに入れませんでした。招待リンクと通信を確認してね。',
  full:'このへやは 4人そろっています。'
}

function transmit(){
  const vector=mode==='race'?{x:state.x,z:state.z}:mode==='playing'&&view?view.worldVector(state.x,state.z):{x:0,z:0}
  const input=mode==='playing'||mode==='race'?{...state,...vector}:{...vector,holdJump:false,jump:false,tap:false}
  if(mode==='air')input.air={...airState}
  if(mkChoice)input.mk=mkChoice
  if(link?.send(mode==='quick'&&miniPress?{...input,mini:miniPress}:input)){
    state.jump=false;state.tap=false;miniPress=null;mkChoice=null;airState.attack=false
  }
}
function neutral(){
  stickId=jumpId=attackId=undefined
  Object.assign(state,{x:0,z:0,holdJump:false,jump:false,tap:false})
  $('thumb').style.transform=''
  jump.classList.remove('held');attack.classList.remove('held')
  transmit()
}
function setMode(next,message){
  if(mode===next&&$('status').textContent===message)return
  const prev=mode
  mode=next
  if(prev==='air'&&next!=='air')airGuest.stopGuest()
  if(prev==='mikawa'&&next!=='mikawa')mikawaGuest.stop()
  $('guest-mikawa').hidden=next!=='mikawa'
  if(next!=='playing')neutral()
  if(next!=='race'){race.hidden=true;raceUI.hidden=true;raceInput.reset()}
  $('guest-quick').hidden=next!=='quick'
  $('guest-quick-sound').hidden=true
  const inStage=next==='playing'||next==='paused'
  main.classList.toggle('playing',inStage)
  $('field').hidden=!inStage
  $('guest-goal').hidden=!inStage
  $('controls').hidden=next!=='playing'
  if(!inStage)$('guest-talk').hidden=true
  $('status').hidden=!message
  $('status').textContent=message
}
function quickRound(frame){
  const newRound=miniToken!==frame.token
  if(newRound){
    miniCue=undefined;miniToken=frame.token;miniLastPhase=''
    miniPress=null
  }
  if(frame.variant==='bomber'){
    $('guest-quick').classList.add('bomber')
    bomberSound(frame,miniFrame)
    bomberReceivedAt=performance.now()
    miniFrame=frame
    miniDraw??=makeQuickStage($('guest-quick-canvas'))
    setMode('quick','')
    return
  }
  $('guest-quick').classList.remove('bomber')
  $('guest-quick-title').textContent='しっぷうの はやうち'
  $('guest-quick-scores').hidden=false
  if(miniCue===undefined&&frame.phase==='cue')miniCue=performance.now()
  miniFrame=frame
  miniDraw??=makeQuickStage($('guest-quick-canvas'))
  setMode('quick','')
  const button=$('guest-quick-strike')
  const signal=$('guest-quick-signal')
  const text=quickSignal(frame,seat)
  if(signal.textContent!==text)signal.textContent=text
  signal.classList.toggle('cue',text==='！')
  $('guest-quick-round').textContent=quickRoundLabel(frame)
  quickStrike(button,frame,seat)
  quickTags(frame,$('guest-quick-tags'))
  if(miniLastPhase===frame.phase)return
  miniLastPhase=frame.phase
  if(frame.phase==='cue')playEffect('quickCue')
  if(frame.phase==='slash'&&frame.winner!==null)playEffect('quickSlash')
  const showing=frame.phase==='result'||frame.phase==='finished'
  $('guest-quick-result').hidden=!showing
  if(frame.phase==='finished'&&frame.champion!==null)playEffect('clear')
  if(showing){
    const winner=frame.phase==='finished'?frame.champion:frame.winner
    $('guest-quick-winner').textContent=winner===null?'勝者なし':quickPlayerName(winner,frame.players[winner].human)+(frame.phase==='finished'?' が優勝！':' の勝ち！')
    if(frame.finalPending){
      $('guest-quick-winner').textContent=frame.final?'決勝 やりなおし · 1Pを まってね':'同点！ 決勝へ · 1Pを まってね'
    }
    quickScores(frame,$('guest-quick-scores'))
  }
}
function strikeQuick(){
  if(mode!=='quick'||!miniFrame||$('guest-quick-strike').disabled)return
  unlockSound()
  if(miniFrame.variant==='bomber'){
    const remaining=Math.max(0,miniFrame.remaining-(performance.now()-bomberReceivedAt))
    if(!remaining||bomberSentToken===miniFrame.token)return
    bomberSentToken=miniFrame.token
    miniPress={token:miniFrame.token,reaction:remaining}
    $('guest-quick-strike').disabled=true
    transmit()
    return
  }
  miniPress={token:miniFrame.token,reaction:miniCue===undefined?null:Math.max(0,performance.now()-miniCue)}
  $('guest-quick-strike').disabled=true
  transmit()
}
$('guest-quick-sound').onclick=()=>{
  if(!soundEnabled())toggleSound()
  unlockSound()
  miniSoundReady=true
  $('guest-quick-sound').hidden=true
}
$('guest-quick-strike').onpointerdown=event=>{
  if(event.button===0){event.preventDefault();strikeQuick()}
}
$('guest-quick-strike').onclick=event=>{if(event.detail===0)strikeQuick()}

function receive(frame){
  lastScene=performance.now()
  if(frame?.mode==='air'){
    scene=null;positions.clear();miniFrame=null
    if(frame.phase==='setup'){
      setMode('waiting','きらりん エアライドの 準備中。1Pが スタートするまで 待ってね。')
      return
    }
    setMode('air','')
    airGuest.applyGuest(frame,seat)
    return
  }
  if(frame?.mode==='mikawa'){
    scene=null;positions.clear();miniFrame=null
    if(frame.phase==='setup'){
      setMode('waiting','ぽぽっと みかわすごろくの 準備中。1Pが スタートするまで 待ってね。')
      return
    }
    setMode('mikawa','')
    mikawaGuest.apply(frame,seat)
    return
  }
  if(frame?.mode==='quick'&&frame.variant==='gourmet'){
    scene=null;positions.clear()
    const changed=miniFrame?.token!==frame.token
    setMode('race','')
    if(changed)raceInput.reset()
    race.hidden=false
    miniFrame=frame
    $('guest-race-result').hidden=frame.phase!=='finished'
    return
  }
  if(frame?.mode==='quick'){
    scene=null;positions.clear()
    quickRound(frame);return
  }
  if(frame?.mode==='quick-lobby'){
    scene=null;positions.clear();miniFrame=null;miniToken=null
    setMode('waiting','ミニゲームの 準備中。1Pが スタートするまで 待ってね。')
    $('guest-quick-sound').hidden=miniSoundReady
    return
  }
  if(frame?.mode==='waiting'){
    miniFrame=null;miniToken=null
    scene=null;positions.clear();setMode('waiting',waiting);return
  }
  const next=readScene(frame,scene,settings)
  const own=next?.players.find(p=>p.seat===seat)
  if(!own)return
  const newRound=scene?.roomRound!==next.roomRound
  scene=next
  view??=makeView($('scene'))
  if(newRound){
    positions.clear();view.reset(own.x,own.z,settings)
  }
  const zone=currentZone(scene.map,own.z)
  const title=(zone?zone.name+' · ':scene.stage.name+' · ')+courseGoal(scene)
  if(goal!==title){goal=title;$('guest-goal').textContent=title}
  setMode(frame.mode,frame.mode==='paused'?'操作待ち。1Pがゲームを再開するまで待ってね。':'')
  attack.textContent=residentAction(scene,own)||'こうげき'
  const speech=scene.residentSpeech
  const line=$('guest-talk')
  line.hidden=!speech||speech.seat!==seat||speech.until<=scene.time
  if(!line.hidden&&line.textContent!==speech.message)line.textContent=speech.message
}
function status(next,value){
  if(next==='ready'){
    seat=value
    $('seat').textContent=seat+1+'P'
    $('retry').hidden=true
    setMode('waiting',waiting)
  }else if(next==='scene')receive(value)
  else{
    scene=null;positions.clear()
    $('seat').textContent='なかまパッド'
    setMode('waiting',text[next])
    $('retry').hidden=false
  }
}
function render(now){
  if((scene||miniFrame)&&now-lastScene>2500){
    setMode('waiting','通信を まっています…')
  }
  if(mode==='race'&&miniFrame)renderRace(miniFrame,seat)
  if(mode==='quick'&&miniFrame){
    if(miniFrame.variant==='bomber'){
      const elapsed=Math.max(0,now-bomberReceivedAt)
      const frame={...miniFrame,remaining:Math.max(0,miniFrame.remaining-elapsed),
        event:miniFrame.event?{...miniFrame.event,age:miniFrame.event.age+elapsed}:null}
      const setText=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
      setText('guest-quick-title',bomberTitle)
      setText('guest-quick-round',bomberCounter(frame))
      setText('guest-quick-signal',bomberStatus(frame,seat))
      $('guest-quick-signal').classList.remove('cue')
      bomberHud($('guest-bomber-hud'),frame,seat)
      bomberButton($('guest-quick-strike'),frame,seat,bomberSentToken===frame.token)
      quickTags(frame,$('guest-quick-tags'))
      $('guest-quick-result').hidden=frame.phase!=='finished'
      $('guest-quick-scores').hidden=true
      if(frame.phase==='finished')setText('guest-quick-winner',bomberResult(frame))
      miniDraw(frame,now/1000,seat)
    }else miniDraw(miniFrame,now/1000)
  }
  if(scene&&view&&mode!=='waiting'){
    const amount=1-Math.exp(-Math.min(60,now-lastDraw)*.036)
    const players=scene.players.map(player=>{
      const previous=positions.get(player.seat)
      const close=previous&&Math.hypot(previous.x-player.x,previous.z-player.z)<200
      const position=close?{
        x:previous.x+(player.x-previous.x)*amount,
        y:previous.y+(player.y-previous.y)*amount,
        z:previous.z+(player.z-previous.z)*amount
      }:{x:player.x,y:player.y,z:player.z}
      positions.set(player.seat,position)
      return {...player,...position}
    })
    const pickup=scene.pickup&&{...scene.pickup,player:players.find(p=>p.seat===scene.pickup.player.seat)}
    view.draw({...scene,players,pickup},mode==='paused'||pickup?scene.time:now/1000,seat)
  }
  lastDraw=now
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
async function connect(){
  link?.close();link=null;neutral()
  $('retry').hidden=true
  setMode('waiting','へやに つないでいます…')
  try{link=await joinRoom(room,status)}catch{status('failed')}
}
function steer(event){
  const area=stick.getBoundingClientRect()
  const radius=area.width*.34
  const x=(event.clientX-area.left-area.width/2)/radius
  const z=(area.top+area.height/2-event.clientY)/radius
  const length=Math.hypot(x,z)
  state.x=length<.12?0:x/Math.max(1,length)
  state.z=length<.12?0:z/Math.max(1,length)
  $('thumb').style.transform='translate('+state.x*radius+'px,'+-state.z*radius+'px)'
  transmit()
}
stick.onpointerdown=event=>{
  if(stickId!==undefined||event.button!==0)return
  event.preventDefault();stickId=event.pointerId
  stick.setPointerCapture(stickId);steer(event)
}
stick.onpointermove=event=>{if(event.pointerId===stickId)steer(event)}
jump.onpointerdown=event=>{
  if(jumpId!==undefined||event.button!==0)return
  event.preventDefault();jumpId=event.pointerId;jump.setPointerCapture(jumpId)
  state.jump=true;state.holdJump=true;jump.classList.add('held');transmit()
}
attack.onpointerdown=event=>{
  if(attackId!==undefined||event.button!==0)return
  event.preventDefault();attackId=event.pointerId;attack.setPointerCapture(attackId)
  state.tap=true;attack.classList.add('held');transmit()
}
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  stick.addEventListener(type,event=>{
    if(event.pointerId!==stickId)return
    stickId=undefined;state.x=state.z=0;$('thumb').style.transform='';transmit()
  })
  jump.addEventListener(type,event=>{
    if(event.pointerId!==jumpId)return
    jumpId=undefined;state.holdJump=false;jump.classList.remove('held');transmit()
  })
  attack.addEventListener(type,event=>{
    if(event.pointerId!==attackId)return
    attackId=undefined;attack.classList.remove('held')
  })
}
document.addEventListener('contextmenu',event=>event.preventDefault())
document.addEventListener('visibilitychange',()=>{if(document.hidden)neutral()})
window.addEventListener('blur',neutral)
window.addEventListener('pagehide',()=>{neutral();link?.close()})
window.addEventListener('pageshow',event=>{if(event.persisted)status('closed')})
$('retry').onclick=connect
setInterval(transmit,80)
if(validRoom(room))connect()
else $('status').textContent='ホストの QRコードを 読みとってね。'
