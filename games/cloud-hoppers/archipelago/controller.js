import {createLink} from './link.js?v=9'
const $=id=>document.getElementById(id)
let link,pointer=null,action='わざ',floatPointer=null
let pulse
const status=message=>{$('remote-status').textContent=message}
function stop(){
  clearInterval(pulse);pointer=null;floatPointer=null
  $('pair').hidden=false;$('remote-game').hidden=true
}
$('pair-button').onclick=async()=>{
  $('pair-button').disabled=true
  try{
    link?.close()
    link=createLink('guest',(state,value)=>{
      if(state==='connected'){
        status('つながったよ！');$('pair').hidden=true;$('remote-game').hidden=false
        clearInterval(pulse);pulse=setInterval(()=>send(),45)
      }else if(state==='action'){
        action=value;$('remote-action').textContent=value
      }else{stop();status('接続が切れました。新しい招待コードでつなぎなおせます。')}
    })
    $('answer').value=await link.accept($('invite').value)
    status('返事コードをホストへ送ってね。')
  }catch{status('接続コードを読み込めません。ホストの招待コードを確認してください。')}
  finally{$('pair-button').disabled=false}
}
$('copy-answer').onclick=async()=>{
  const answer=$('answer')
  try{await navigator.clipboard.writeText(answer.value);status('返事コードをコピーしたよ。')}
  catch{answer.focus();answer.select()}
}
$('disconnect').onclick=()=>{link?.close();stop()}
function send(eventAction){
  const hold=pointer&&!pointer.moved&&performance.now()-pointer.start>320
  link?.send({
    kind:'control',x:pointer?.dx??0,z:pointer?.dz??0,action:eventAction,
    guard:Boolean(hold),glide:floatPointer!==null
  })
}
const surface=$('remote-touch')
surface.addEventListener('pointerdown',event=>{
  if(pointer||event.button!==0||!link?.isOpen())return
  event.preventDefault()
  pointer={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,dz:0,moved:false,start:performance.now()}
  surface.setPointerCapture(event.pointerId)
})
function update(event){
  const x=event.clientX-pointer.x,z=pointer.y-event.clientY
  const length=Math.hypot(x,z)
  if(length>=10)pointer.moved=true
  if(pointer.moved){
    const scale=Math.max(38,length)
    pointer.dx=x/scale;pointer.dz=z/scale
  }
}
surface.addEventListener('pointermove',event=>{if(pointer?.id===event.pointerId)update(event)})
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  surface.addEventListener(type,event=>{
    if(pointer?.id!==event.pointerId)return
    update(event)
    const time=performance.now(),elapsed=time-pointer.start
    let pending
    if(type==='pointerup'){
      if(!pointer.moved)pending=['たすける','しらべる','なぞを とく'].includes(action)?'interact':elapsed>320?'charged':'tap'
    }
    pointer=null;send(pending)
  })
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pointer=null;floatPointer=null;send()}
})
const float=$('remote-float')
float.addEventListener('pointerdown',event=>{
  if(floatPointer!==null||event.button!==0)return
  event.preventDefault()
  floatPointer=event.pointerId;float.setPointerCapture(event.pointerId);send('jump')
})
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  float.addEventListener(type,event=>{
    if(floatPointer===event.pointerId){floatPointer=null;send()}
  })
}
window.addEventListener('pagehide',()=>link?.close())
