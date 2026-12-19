import qrCode from '../cloud-hoppers/archipelago/vendor/qrcode-generator-2.0.4.mjs'
import {animals,stages} from './stages.mjs'
import {createWorld,tick,dt,distance} from './engine.mjs'
import {load,persist} from './save.mjs'
import {connectRoom,validRoom} from './network.mjs'
import {makeView} from './view.mjs'

const $=id=>document.getElementById(id)
const saved=load(),canvas=$('field'),view=makeView(canvas)
const invited=new URLSearchParams(location.search).get('room')
const guest=validRoom(invited)
let world=createWorld(saved.levels),previous,lastPacket=0,seat=0,link,invite=''
let active=!guest,done=false,nextFrame=0,updated=performance.now(),accumulator=0
const input={x:0,y:0}
const buttons=[...$('stick').querySelectorAll('button')]
const held=new Map()
function moveInput(){
  input.x=0;input.y=0
  for(const cell of held.values()){input.x+=Number(cell.dataset.x);input.y+=Number(cell.dataset.y)}
}
function resetInput(){held.clear();moveInput()}
addEventListener('blur',resetInput)
for(const button of buttons){
  button.onpointerdown=event=>{
    event.preventDefault();button.setPointerCapture(event.pointerId)
    held.set(event.pointerId,button);moveInput()
  }
  button.onlostpointercapture=event=>{held.delete(event.pointerId);moveInput()}
}
const keys=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight']
for(const name of ['keydown','keyup'])document.addEventListener(name,event=>{
  if($('modal').open||!keys.includes(event.code))return
  event.preventDefault()
  if(name==='keydown')held.set(event.code,buttons[keys.indexOf(event.code)])
  else held.delete(event.code)
  moveInput()
})
function text(tag,value){
  const element=document.createElement(tag);element.textContent=value;return element
}
function button(name,action){
  const element=text('button',name);element.type='button';element.onclick=action;return element
}
function showDialog(...nodes){
  resetInput();$('dialog-content').replaceChildren(...nodes)
  if(!$('modal').open)$('modal').showModal()
}
function store(){
  if(!persist(saved))$('connection').textContent='このブラウザーでは セーブできません。'
}
const switches=animals.map(([name],id)=>button(name,()=>{
  if(guest||link?.reserved().includes(id))return
  seat=id;resetInput()
}))
$('switches').append(...switches)
$('skill').onclick=()=>{input.skill=true}
$('combo').onclick=()=>{input.combo=true}
$('gather').onclick=()=>{input.warp=true}
canvas.onclick=event=>{
  const point=view.point(event),own=world.players[seat]
  const fallen=world.players.find(p=>p.down&&distance(p,point)<55&&distance(own,p)<95)
  if(fallen)input.revive=fallen.id
}
$('book').onclick=()=>{
  const first=stages[0].map.notes
  const list=first.map(note=>text('p',saved.notes.includes(note.id)?note.title+'　'+note.body:'？　森を たんけんして 見つけよう。'))
  showDialog(text('h2','北米ネイチャー図鑑'),text('p',saved.notes.length+' / 30 枚'),
    ...list,text('p',saved.notes.length===30?'EX「太古の氷河洞窟」解放':'30枚で EX「太古の氷河洞窟」解放'))
}
function upgrades(){
  const rows=animals.map(([name],id)=>{
    const level=saved.levels[id],cost=level*2
    const purchase=button(name+' Lv.'+level+(level<3?' → '+(level+1)+'（'+cost+'pt）':' 最大'),()=>{
      if(saved.points<cost||saved.levels[id]>=3)return
      saved.points-=cost;saved.levels[id]++;store()
      if(!link){const p=world.players[id];p.level=saved.levels[id];if(!p.down)p.hp=Math.min(4+p.level,p.hp+1)}
      upgrades()
    })
    purchase.disabled=level>=3||saved.points<cost||!!link
    return purchase
  })
  showDialog(text('h2','どんぐりで 強化'),text('p','どんぐり '+saved.points+' pt'),
    text('p','Lv.3まで。ハートが増え、走る速さとわざの待ち時間がよくなる。'+(link?' 強化はソロでできます。':'')),...rows)
}
$('upgrade').onclick=upgrades
function status(message){$('connection').textContent=message}
function network(room,host){
  if(typeof globalThis.Peer!=='function'){status('通信の読み込みに失敗しました。');return}
  link=connectRoom({room,host,onStatus:status,onSeat:id=>{seat=id;active=true},
    onFrame:frame=>{previous=world;world=frame;lastPacket=performance.now()}})
}
$('room').onclick=()=>{
  if(guest){link?.reconnect();return}
  if(!invite){
    const random=crypto.getRandomValues(new Uint8Array(8))
    const room=[...random].map(n=>(n%36).toString(36)).join('')
    const url=new URL(location.href);url.search='';url.searchParams.set('room',room)
    invite=url.href;seat=0;network(room,true)
  }
  const qr=qrCode(0,'M');qr.addData(invite);qr.make()
  const img=document.createElement('img');img.src=qr.createDataURL(5,10);img.alt='へやに入る QR コード'
  const anchor=text('a',invite);anchor.href=invite
  showDialog(text('h2','なかまを よぶ'),img,anchor,button('リンクを コピー',async()=>{
    try{await navigator.clipboard.writeText(invite);status('リンクを コピーしました。')}
    catch{status('上のリンクを 長押しして コピーしてください。')}
  }))
}
if(guest){
  $('room').textContent='もう一度つなぐ'
  status('へやに つないでいます…')
  network(invited,false)
}else if(invited)status('招待URLの へや番号を 確認してください。')

function sent(){
  input.skill=input.warp=input.combo=false;delete input.revive
}
function rewards(){
  for(const id of world.notes){
    if(saved.notes.includes(id))continue
    saved.notes.push(id);saved.points++;store()
  }
  if(world.clear&&!done){
    done=true
    if(!saved.cleared.includes('1')){saved.cleared.push('1');saved.points+=3;store()}
    showDialog(text('h2','森に しずけさが もどった！'),
      text('p','アライグマを安心させました。森に残る 音の乱れの なぞは、次の章へ。'),
      ...(!link?[button('もう一度 あそぶ',()=>{
        $('modal').close();world=createWorld(saved.levels);done=false
      })]:[]))
  }
}
function update(now){
  if(guest){
    if(now>=nextFrame){if(link?.input(input))sent();nextFrame=now+50}
  }else{
    if(link?.reserved().includes(seat)){seat=0;resetInput()}
    accumulator+=Math.min(.12,(now-updated)/1000)
    while(accumulator>=dt){
      tick(world,{...link?.inputs(),[seat]:input},seat,!link)
      sent();accumulator-=dt
    }
    if(link&&now>=nextFrame){link.publish(world);nextFrame=now+1000/15}
  }
  updated=now
  if(active){
    view.draw(world,seat,guest?previous:null,Math.min(1,(now-lastPacket)/67))
    const own=world.players[seat],remaining=Math.max(0,own.ready-world.time)
    const notice=world.clear?'森を クリア！':world.notice
    if($('notice').textContent!==notice)$('notice').textContent=notice
    $('hud').textContent=animals[seat][0]+' · ♥ '+own.hp+'/'+(4+own.level)+' · 生態メモ '+world.notes.length+'/3'
    $('skill').textContent=animals[seat][4]+(remaining?' '+remaining.toFixed(1)+'秒':'')
    $('skill').disabled=Boolean(own.down||remaining||world.clear)
    $('combo').hidden=Boolean(link)
    $('combo').disabled=world.time<world.teamReady||world.clear
    const reserved=link?.reserved()??[]
    for(const [i,control] of switches.entries()){
      control.disabled=guest||reserved.includes(i);control.setAttribute('aria-pressed',String(i===seat))
    }
    if(!guest||lastPacket)rewards()
  }
  requestAnimationFrame(update)
}
requestAnimationFrame(update)
