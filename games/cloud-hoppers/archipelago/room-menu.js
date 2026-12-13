import {hostRoom} from './room.js?v=30'

async function drawInvite(canvas,url){
  const {default:qrcode}=await import('./vendor/qrcode-generator-2.0.4.mjs')
  const qr=qrcode(0,'M')
  qr.addData(url)
  qr.make()
  const modules=qr.getModuleCount(),unit=5,margin=4
  canvas.width=canvas.height=(modules+margin*2)*unit
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#102b32'
  for(let row=0;row<modules;row++){
    for(let col=0;col<modules;col++){
      if(qr.isDark(row,col))ctx.fillRect((col+margin)*unit,(row+margin)*unit,unit,unit)
    }
  }
}

export function setupRoomMenu(change){
  const byId=id=>document.getElementById(id)
  const panel=byId('room-menu'),create=byId('room-create'),stop=byId('room-stop')
  const status=byId('room-status'),invite=byId('room-invite'),link=byId('room-link')
  let room
  const update=(seats,offline=false)=>{
    status.textContent=(seats.length?seats.map(seat=>seat+1+'P接続完了').join(' · ')+'（'+(seats.length+1)+'人）':'参加を まっています（あと3人）')
      +(offline?' · 新規参加の接続を 復旧中':'')
    change(seats)
  }
  byId('open-room').onclick=()=>panel.showModal()
  byId('room-back').onclick=()=>panel.close()
  create.onclick=async()=>{
    create.disabled=true
    status.textContent='へやを 作っています…'
    try{
      room=await hostRoom(update)
      const url=new URL('./pad.html',location.href)
      url.searchParams.set('room',room.room)
      await drawInvite(byId('room-qr'),url.href)
      link.href=url.href
      invite.hidden=false;create.hidden=true;stop.hidden=false
      update(room.seats())
    }catch{
      room?.close();room=null
      status.textContent='へやを 作れませんでした。通信を確かめて もういちど。'
    }finally{create.disabled=false}
  }
  byId('room-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(link.href);byId('room-copy').textContent='コピーしたよ'}
    catch{link.focus()}
  }
  stop.onclick=()=>{
    room?.close();room=null
    create.hidden=false;stop.hidden=true;invite.hidden=true
    change([])
    status.textContent='へやを とじました。'
    byId('room-copy').textContent='リンクを コピー'
  }
  return {seats:()=>room?.seats()??[],input:seat=>room?.input(seat),publish:frame=>room?.publish(frame)}
}
