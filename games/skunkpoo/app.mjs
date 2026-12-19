import qrCode from '../cloud-hoppers/archipelago/vendor/qrcode-generator-2.0.4.mjs'
import {animals,stages} from './stages.mjs'
import {createWorld,tick,dt,distance} from './engine.mjs'
import {load,persist} from './save.mjs'
import {connectRoom,validRoom} from './network.mjs'
import {makeView,drawChibi} from './view.mjs'
import {bookAnimals} from './book.mjs'

const $=id=>document.getElementById(id)
// タイトル画面のデフォルメ5匹
{const tc=$('titleArt');if(tc){const g=tc.getContext('2d');const draw=t=>{g.clearRect(0,0,tc.width,tc.height);for(let i=0;i<5;i++)drawChibi(g,i,42+i*66,72,i===4?62:58,1,t/1000,true);if(!$('front').hidden)requestAnimationFrame(draw)};requestAnimationFrame(draw)}}
const saved=load(),canvas=$('field'),view=makeView(canvas)
const invited=new URLSearchParams(location.search).get('room')
const guest=validRoom(invited)
let world=createWorld(saved.levels),previous,lastPacket=0,seat=0,link,invite=''
let active=false,done=false,nextFrame=0,updated=performance.now(),accumulator=0
const input={x:0,y:0}
const music=$('music')
let musicEnabled=true
try{musicEnabled=localStorage.getItem('skunkpoo-bgm')!=='off'}catch{}
music.volume=.32
function syncMusic(){
  $('musicToggle').textContent=musicEnabled?'BGM ON':'BGM OFF'
  $('musicToggle').setAttribute('aria-pressed',String(musicEnabled))
  $('titleMusic').textContent=musicEnabled?'♪ ON':'♪ OFF'
  if(musicEnabled&&!document.hidden)music.play().catch(()=>{})
  else music.pause()
}
function toggleMusic(){
  musicEnabled=!musicEnabled
  try{localStorage.setItem('skunkpoo-bgm',musicEnabled?'on':'off')}catch{}
  syncMusic()
}
$('musicToggle').onclick=toggleMusic
$('titleMusic').onclick=toggleMusic
document.addEventListener('pointerdown',syncMusic,{once:true})
document.addEventListener('visibilitychange',syncMusic)
const buttons=[...$('stick').querySelectorAll('button')]
const held=new Map()
let swipe=null, audio
function sound(notes){
  try{
    audio ??= new AudioContext()
    if(audio.state==='suspended')audio.resume().catch(()=>{})
    notes.forEach((frequency,i)=>{
      const start=audio.currentTime+i*.09
      const tone=audio.createOscillator(),gain=audio.createGain()
      tone.type='triangle';tone.frequency.value=frequency
      gain.gain.setValueAtTime(.045,start)
      gain.gain.exponentialRampToValueAtTime(.001,start+.13)
      tone.connect(gain).connect(audio.destination);tone.start(start);tone.stop(start+.14)
    })
  }catch{}
}
function start(){
  $('front').hidden=true;$('play').hidden=false;active=true
  document.body.classList.add('playing');syncMusic()
}
$('solo').onclick=()=>mapMenu()
function mapMenu(){
  active=false;document.body.classList.remove('playing');resetInput();$('front').hidden=false;$('play').hidden=true
  $('front').querySelector('h2').textContent='もりの ちず'
  $('solo').hidden=true;$('party').hidden=true;$('stage').hidden=false
}
$('stage').onclick=()=>{
  world=createWorld(saved.levels);done=false;start();sound([392,523,659])
}
$('party').onclick=()=>{$('room').click()}
$('menu').onclick=()=>{
  const panel=document.querySelector('.toolbar')
  panel.hidden=!panel.hidden;$('menu').setAttribute('aria-expanded',String(!panel.hidden))
}
$('roster').onclick=()=>{
  $('switches').hidden=!$('switches').hidden
  $('roster').setAttribute('aria-expanded',String(!$('switches').hidden))
}
function moveInput(){
  input.x=0;input.y=0
  for(const cell of held.values()){input.x+=Number(cell.dataset.x);input.y+=Number(cell.dataset.y)}
}
function resetInput(){held.clear();swipe=null;moveInput()}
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
  seat=id;resetInput();$('switches').hidden=true;$('roster').setAttribute('aria-expanded','false')
}))
$('switches').append(...switches)
$('skill').onclick=()=>{input.skill=true}
$('combo').onclick=()=>{input.combo=true}
$('gather').onclick=()=>{input.warp=true}
canvas.onpointerdown=event=>{
  if(!active||swipe||world.autoBattle||event.button!==0)return
  event.preventDefault()
  swipe={id:event.pointerId,x:event.clientX,y:event.clientY,start:performance.now(),moved:false}
  canvas.setPointerCapture(event.pointerId)
}
canvas.onpointermove=event=>{
  if(swipe?.id!==event.pointerId)return
  const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y
  if(Math.hypot(dx,dy)<10)return
  swipe.moved=true
  // 8方向（斜め含む）に判定し、指を離さなくても方向転換できる
  const sector=Math.round(Math.atan2(dy,dx)/(Math.PI/4))
  const dirs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
  const [mx,my]=dirs[((sector%8)+8)%8]
  held.set(event.pointerId,{dataset:{x:mx,y:my}})
  moveInput()
}
function endGesture(event,tap=false){
  if(swipe?.id!==event.pointerId)return
  const gesture=swipe
  swipe=null;held.delete(event.pointerId);moveInput()
  if(!tap||gesture.moved||performance.now()-gesture.start>350||
    Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>10||world.autoBattle)return
  const point=view.point(event),own=world.players[seat]
  const fallen=world.players.find(p=>p.down&&distance(p,point)<55&&distance(own,p)<95)
  if(fallen)input.revive=fallen.id
  else if(!own.down&&world.time>=own.ready){
    input.skill=true;sound([[220],[146],[392,523],[131,196],[622,831]][seat])
  }
}
canvas.onpointerup=event=>endGesture(event,true)
canvas.onpointercancel=endGesture
canvas.onlostpointercapture=endGesture
const play=$('play')
for(const type of ['contextmenu','selectstart','dragstart','gesturestart','gesturechange','gestureend','dblclick']){
  play.addEventListener(type,event=>event.preventDefault(),{passive:false})
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetInput()})
$('book').onclick=()=>{
  const wrap=document.createElement('div');wrap.className='book'
  const head=text('h2','北米ネイチャー図鑑');wrap.append(head)
  wrap.append(text('p','生態メモ '+saved.notes.length+' / 30 枚'+(saved.notes.length===30?'・EX「太古の氷河洞窟」解放':'・30枚で EX「太古の氷河洞窟」解放')))
  for(const a of bookAnimals){
    const card=document.createElement('article');card.className='bookCard'
    const img=document.createElement('img');img.src=a.img;img.alt=a.name+'の写真';img.loading='lazy';img.className='bookPhoto'
    const title=document.createElement('h3');title.textContent=a.char+'（'+a.name+'）'
    const skill=text('p','必殺技：'+a.skill)
    const body=document.createElement('p');body.innerHTML=a.body
    const credit=document.createElement('p');credit.className='bookCredit'
    const link=document.createElement('a');link.href=a.src;link.target='_blank';link.rel='noopener';link.textContent='写真：'+a.credit+'（Wikimedia Commons）'
    credit.append(link)
    card.append(img,title,skill,body,credit);wrap.append(card)
  }
  const notesTitle=text('h3','生態メモ');wrap.append(notesTitle)
  for(const note of stages[0].map.notes){
    wrap.append(text('p',saved.notes.includes(note.id)?note.title+'　'+note.body:'？　森を たんけんして 見つけよう。'))
  }
  showDialog(wrap)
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
  link=connectRoom({room,host,onStatus:status,onSeat:id=>{seat=id;start()},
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
  }),button('はじめる',()=>{$('modal').close();start()}))
}
if(guest){
  $('party').textContent='もう一度つなぐ';$('solo').hidden=true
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
    done=true;sound([392,523,659,784])
    if(!saved.cleared.includes('1')){saved.cleared.push('1');saved.points+=3;store()}
    showDialog(text('h2','森に しずけさが もどった！'),
      text('p','アライグマを安心させました。森に残る 音の乱れの なぞは、次の章へ。'),
      text('p','生態メモ '+world.notes.length+'/3'),button('ずかん',()=>$('book').click()),
      ...(!link?[button('ちずへ',()=>{$('modal').close();mapMenu()}),button('もう一度 あそぶ',()=>{
        $('modal').close();world=createWorld(saved.levels);done=false
      })]:[]))
  }
}
function update(now){
  if(world.autoBattle&&swipe)resetInput()
  if(guest){
    if(now>=nextFrame){if(link?.input(input))sent();nextFrame=now+50}
  }else{
    if(link?.reserved().includes(seat)){seat=0;resetInput()}
    accumulator+=Math.min(.12,(now-updated)/1000)
    while(accumulator>=dt){
      if(active&&!$('modal').open||active&&link)tick(world,{...link?.inputs(),[seat]:input},seat,!link)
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
    $('battleHud').hidden=own.x<875&&!world.autoBattle
    $('notice').classList.toggle('bossNotice',own.x>=875)
    $('bossHp').value=world.boss.hp
    $('calm').value=world.boss.calm
    $('hud').textContent=animals[seat][0]+' · '+world.players.map(p=>'♥'+p.hp).join('  ')+' · 生態メモ '+world.notes.length+'/3'
    $('skill').textContent=animals[seat][4]+(remaining?' '+remaining.toFixed(1)+'秒':'')
    $('skill').disabled=Boolean(own.down||remaining||world.clear)
    $('combo').hidden=Boolean(link)||world.autoBattle
    $('skill').hidden=world.autoBattle
    $('autoStatus').hidden=!world.autoBattle
    $('roster').hidden=guest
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

