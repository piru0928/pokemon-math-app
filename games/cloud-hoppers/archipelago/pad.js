import {joinRoom,validRoom} from './room.js?v=33'
import {readScene} from './room-scene.js?v=33'
import {makeView} from './view.js?v=33'
import {currentZone} from './world.js?v=33'
import {courseGoal,residentAction} from './engine.js?v=33'
const $=id=>document.getElementById(id)
const room=new URL(location.href).searchParams.get('room')
const state={x:0,z:0,holdJump:false,jump:false,tap:false}
let link,stickId,jumpId,attackId,seat,scene,view,lastScene=0,lastDraw=0,goal=''
let mode='waiting'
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
  const vector=mode==='playing'&&view?view.worldVector(state.x,state.z):{x:0,z:0}
  const input=mode==='playing'?{...state,...vector}:{...vector,holdJump:false,jump:false,tap:false}
  if(link?.send(input)){state.jump=false;state.tap=false}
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
  mode=next
  if(next!=='playing')neutral()
  const inStage=next==='playing'||next==='paused'
  main.classList.toggle('playing',inStage)
  $('field').hidden=!inStage
  $('guest-goal').hidden=!inStage
  $('controls').hidden=next!=='playing'
  if(!inStage)$('guest-talk').hidden=true
  $('status').hidden=!message
  $('status').textContent=message
}
function receive(frame){
  lastScene=performance.now()
  if(frame?.mode==='waiting'){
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
  if(scene&&now-lastScene>2500){
    setMode('waiting','通信を まっています…')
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
