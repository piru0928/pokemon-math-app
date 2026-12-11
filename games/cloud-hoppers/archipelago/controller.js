import {createLink} from './link.js?v=7'
const $=id=>document.getElementById(id)
let link,pointer=null,action='わざ',glide=0
let pulse
const status=message=>{$('remote-status').textContent=message}
function stop(){
  clearInterval(pulse);pointer=null;glide=0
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
    guard:Boolean(hold),glide:performance.now()<glide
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
    const pendingUp=z>=24&&z>=Math.abs(x)*1.6&&performance.now()-pointer.start<=190
    pointer.dx=pendingUp?0:x/scale;pointer.dz=pendingUp?0:z/scale
  }
}
surface.addEventListener('pointermove',event=>{if(pointer?.id===event.pointerId)update(event)})
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  surface.addEventListener(type,event=>{
    if(pointer?.id!==event.pointerId)return
    update(event)
    const time=performance.now(),elapsed=time-pointer.start
    const up=pointer.y-event.clientY,side=Math.abs(pointer.x-event.clientX)
    let pending
    if(type==='pointerup'){
      if(pointer.moved&&elapsed<=190&&up>=24&&up>=side*1.6){pending='jump';glide=time+1850}
      else if(!pointer.moved)pending=['たすける','しらべる'].includes(action)?'interact':elapsed>320?'charged':'tap'
    }
    pointer=null;send(pending)
  })
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pointer=null;glide=0;send()}
})
window.addEventListener('pagehide',()=>link?.close())
