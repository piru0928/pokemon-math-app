import {joinRoom,validRoom} from './room.js?v=28'
const $=id=>document.getElementById(id)
const room=new URL(location.href).searchParams.get('room')
const state={x:0,z:0,holdJump:false,jump:false,tap:false}
let link,stickId,jumpId,attackId
const stick=$('stick'),jump=$('jump'),attack=$('attack')
const text={
  closed:'接続が切れました。ホストを確認してね。',
  failed:'へやに入れませんでした。招待リンクと通信を確認してね。',
  full:'このへやは 4人そろっています。'
}

function transmit(){
  if(link?.send(state)){state.jump=false;state.tap=false}
}
function neutral(){
  stickId=jumpId=attackId=undefined
  Object.assign(state,{x:0,z:0,holdJump:false,jump:false,tap:false})
  $('thumb').style.transform=''
  jump.classList.remove('held');attack.classList.remove('held')
  transmit()
}
function status(mode,seat){
  if(mode==='ready'){
    $('seat').textContent=seat+1+'P'
    $('status').textContent='ホストの画面を 見てあそぼう'
    $('controls').hidden=false;$('retry').hidden=true
    return
  }
  neutral()
  $('seat').textContent='なかまパッド'
  $('status').textContent=text[mode]
  $('controls').hidden=true;$('retry').hidden=false
}
async function connect(){
  link?.close();link=null;neutral()
  $('retry').hidden=true
  $('status').textContent='へやに つないでいます…'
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
