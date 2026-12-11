import {areas} from './areas.js?v=wind'
import {soundEnabled,toggleSound,unlockSound,playMusic,pauseMusic,playEffect} from './audio.js?v=wind'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const width=canvas.width,height=canvas.height
const get=id=>document.getElementById(id)
const controls=[
  {keys:['ArrowLeft','ArrowRight','ArrowUp'],color:'#ffc472'},
  {keys:['KeyA','KeyD','KeyW'],color:'#9ad9ba'},
  {keys:['KeyJ','KeyL','KeyI'],color:'#cdb7ed'}
]
const pressed=new Set(),touches=new Map(),jumpTaps=new Set()
const playableKeys=new Set(controls.flatMap(player=>player.keys))
const sparkles=[]
let players=[],seeds=[],round=0,total=0,playing=false,nextRound=0

function soundButton(){
  get('sound').textContent=soundEnabled()?'🔊':'🔇'
  get('sound').setAttribute('aria-pressed',String(soundEnabled()))
}
soundButton()
get('sound').onclick=()=>{toggleSound();soundButton()}
document.addEventListener('click',()=>unlockSound(),{once:true,capture:true})
const pads=get('touch')
const menuTouches=new Map()
const padButtons=[]
const padActions=[['left','◀','ひだり'],['right','▶','みぎ'],['jump','ふわっ ↑','ジャンプとふわふわ']]

function renderPads(count){
  padButtons.length=0
  pads.style.setProperty('--players',count)
  pads.replaceChildren(...controls.slice(0,count).map(({keys,color},index)=>{
    const group=document.createElement('section')
    group.className='pad'
    group.style.setProperty('--player-color',color)
    group.setAttribute('aria-label',(index+1)+'人目')
    const label=document.createElement('span')
    label.className='pad-label';label.textContent=(index+1)+'P'
    group.append(label)
    padActions.forEach(([action,title,name],i)=>{
      const button=document.createElement('button')
      button.type='button';button.textContent=title;button.dataset.key=keys[i]
      button.dataset.action=action
      button.setAttribute('aria-label',(index+1)+'人目 '+name)
      group.append(button);padButtons.push(button)
    })
    return group
  }))
}

function syncPads(){
  const keys=new Set(touches.values())
  for(const button of padButtons)button.classList.toggle('held',keys.has(button.dataset.key))
}

function pressPad(id,button){
  const key=button.dataset.key
  touches.set(id,key)
  if(button.dataset.action==='jump')jumpTaps.add(key)
  syncPads()
}

function clearInput(){
  pressed.clear();touches.clear();jumpTaps.clear();menuTouches.clear()
  for(const player of players)player.held=false
  syncPads()
}

function loadRound(){
  const area=areas[round]
  seeds=area.seeds.map(([x,y])=>({x,y,found:false}))
  get('round').textContent=area.name+' '+(round+1)+' / '+areas.length
  get('score').textContent='たね 0 / '+seeds.length
  get('area-hint').textContent=area.hint
  playMusic(round)
}

function lobby(complete=false){
  playing=false;clearInput();pauseMusic()
  get('heading').textContent=complete?'風の木が さいたよ！':'風のたねを あつめよう'
  get('intro').textContent=complete?'あつめた たねは '+total+'こ。もういちど あそぶ？':'ポポを はずませて、空に うかぶ たねを あつめよう。ふしぎな 木を みんなで さかせよう！'
  get('start').textContent=complete?'もういちど':'はじめる'
  get('hud').hidden=get('touch').hidden=get('reset').hidden=get('area-hint').hidden=true
  get('lobby').hidden=false
}

function showTitle(){
  players=[];seeds=[];total=0;round=0;sparkles.length=0
  lobby()
  get('lobby').hidden=true
  get('title-screen').hidden=false
  get('open-lobby').focus()
}
get('open-lobby').onclick=()=>{
  get('title-screen').hidden=true
  lobby()
  get('start').focus()
}
get('lobby-back').onclick=showTitle

get('start').onclick=()=>{
  const count=Number(document.querySelector('input[name=players]:checked').value)
  players=controls.slice(0,count).map(({color},index)=>({
    x:width/2+(index-(count-1)/2)*56,y:458,vx:0,vy:0,color,
    grounded:true,boost:true,held:false,squash:0,face:1
  }))
  renderPads(count)
  document.querySelector('details').open=false
  playing=true;round=0;total=0;nextRound=0;sparkles.length=0
  loadRound()
  get('lobby').hidden=true
  get('hud').hidden=get('touch').hidden=get('reset').hidden=get('area-hint').hidden=false
}
get('reset').onclick=showTitle

addEventListener('keydown',event=>{
  if(!playing||!playableKeys.has(event.code)||event.metaKey||event.ctrlKey||event.altKey)return
  event.preventDefault();pressed.add(event.code)
  if(!event.repeat&&controls.some(player=>player.keys[2]===event.code))jumpTaps.add(event.code)
})
addEventListener('keyup',event=>pressed.delete(event.code))
addEventListener('blur',clearInput)
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()})
document.addEventListener('contextmenu',event=>event.preventDefault())
document.addEventListener('touchstart',event=>{
  let handled=false
  for(const touch of event.changedTouches){
    const button=touch.target.closest('button')
    if(!button)continue
    handled=true
    if(button.dataset.key)pressPad(touch.identifier,button)
    else menuTouches.set(touch.identifier,button)
  }
  if(handled&&event.cancelable)event.preventDefault()
},{passive:false})
document.addEventListener('touchmove',event=>{
  if(event.cancelable)event.preventDefault()
  for(const touch of event.changedTouches){
    const button=menuTouches.get(touch.identifier)
    if(button&&!button.contains(document.elementFromPoint(touch.clientX,touch.clientY))){
      menuTouches.delete(touch.identifier)
    }
  }
},{passive:false})
function endTouches(event){
  const taps=new Set()
  for(const touch of event.changedTouches){
    touches.delete(touch.identifier)
    const button=menuTouches.get(touch.identifier)
    menuTouches.delete(touch.identifier)
    if(event.type==='touchend'&&button&&!button.hidden&&
       button.contains(document.elementFromPoint(touch.clientX,touch.clientY)))taps.add(button)
  }
  syncPads()
  if(taps.size&&event.cancelable)event.preventDefault()
  for(const button of taps)button.click()
}
document.addEventListener('touchend',endTouches,{passive:false})
document.addEventListener('touchcancel',endTouches)
pads.addEventListener('pointerdown',event=>{
  const button=event.target.closest('[data-key]')
  if(event.pointerType==='touch'||event.button!==0||!button)return
  event.preventDefault()
  pads.setPointerCapture(event.pointerId)
  pressPad('pointer-'+event.pointerId,button)
})
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  pads.addEventListener(type,event=>{
    if(touches.delete('pointer-'+event.pointerId))syncPads()
  })
}

function input(index,gamepad){
  const [left,right,jump]=controls[index].keys.map(key=>pressed.has(key)||[...touches.values()].includes(key))
  const axis=gamepad?.axes[0]??0
  const tapped=jumpTaps.delete(controls[index].keys[2])
  return [
    Number(right||axis>.3||Boolean(gamepad?.buttons[15]?.pressed))-
    Number(left||axis<-.3||Boolean(gamepad?.buttons[14]?.pressed)),
    jump||tapped||Boolean(gamepad?.buttons[0]?.pressed)
  ]
}

function scatter(x,y,color){
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6
    sparkles.push({x,y,vx:Math.cos(angle)*80,vy:Math.sin(angle)*80,life:.55,color})
  }
}

function advance(dt,time){
  if(nextRound&&time>=nextRound){
    nextRound=0
    if(round===areas.length-1){lobby(true);return}
    round++
    for(const [index,player] of players.entries()){
      Object.assign(player,{x:width/2+(index-(players.length-1)/2)*56,y:458,vx:0,vy:0,grounded:true,boost:true,inWind:false,bounce:false})
    }
    loadRound()
  }
  const area=areas[round]
  const gamepads=Array.from(navigator.getGamepads?.()??[]).filter(Boolean)
  players.forEach((player,index)=>{
    const [direction,jump]=input(index,gamepads[index])
    player.vx+=(direction*238-player.vx)*Math.min(1,dt*12)
    if(direction)player.face=direction
    if(jump&&!player.held&&(player.grounded||player.boost)){
      playEffect(player.grounded?'jump':'float')
      if(!player.grounded)player.boost=false
      player.vy=player.grounded?-426:-345
      player.grounded=false;player.squash=-.22
      scatter(player.x,player.y-8,player.color)
    }
    player.held=jump
    const pastY=player.y
    player.vy+=900*dt
    if(jump&&player.vy>90)player.vy=90
    const inWind=Boolean(area.wind?.some(([x,bottom,top])=>Math.abs(player.x-x)<35&&player.y<=bottom+7&&player.y>top))
    if(inWind){
      player.vy=Math.max(-310,Math.min(player.vy,36)-1850*dt)
      player.boost=true
      if(!player.inWind){playEffect('wind');scatter(player.x,player.y-10,'#acece9')}
    }
    player.inWind=inWind
    player.x=Math.max(20,Math.min(width-20,player.x+player.vx*dt))
    player.y+=player.vy*dt
    const platform=area.platforms.find(([x,y,w])=>player.vy>=0&&pastY<=y&&player.y>=y&&player.x>x-11&&player.x<x+w+11)
    if(platform){
      if(!player.grounded&&player.vy>150)player.squash=.28
      player.y=platform[1];player.vy=0;player.boost=true
    }
    player.grounded=Boolean(platform)
    if(platform&&area.flowers?.some(([x,y])=>platform[1]===y&&Math.abs(player.x-x)<23)){
      player.vy=-535;player.grounded=false;player.squash=-.25
      playEffect('bounce');scatter(player.x,player.y-3,'#ffc0d7')
    }
    player.squash*=Math.pow(.008,dt)
    for(const seed of seeds){
      if(seed.found||Math.hypot(seed.x-player.x,seed.y-player.y+19)>27)continue
      seed.found=true;total++
      playEffect('seed')
      scatter(seed.x,seed.y,'#ffe27b')
      const count=seeds.filter(item=>item.found).length
      get('score').textContent='たね '+count+' / '+seeds.length
      if(count===seeds.length){nextRound=time+.95;playEffect('clear');get('area-hint').textContent='たねが そろった！'}
    }
  })
}

function ellipse(x,y,rx,ry,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()
}
function popo(player,time,index){
  const {x,y,color,squash,face,vx}=player
  ctx.save();ctx.translate(x,y-17)
  ctx.scale(1+squash,1-squash);ctx.rotate(vx*.0007)
  const flutter=Math.sin(time*10+index)*.2
  ctx.save();ctx.translate(0,-14);ctx.rotate(flutter)
  ellipse(-8,-10,5,12,'#4d987d');ellipse(7,-9,5,10,'#71b187')
  ctx.restore()
  ctx.fillStyle=color;ctx.strokeStyle='#4b5964';ctx.lineWidth=2
  ctx.beginPath();ctx.moveTo(-22,5)
  ctx.bezierCurveTo(-27,-12,-14,-25,0,-17)
  ctx.bezierCurveTo(15,-27,26,-13,22,5)
  ctx.bezierCurveTo(19,21,-19,21,-22,5);ctx.fill();ctx.stroke()
  const blink=Math.sin(time*2.6+index)>.994
  ellipse(face*4-7,-3,2.4,blink?.7:3.2,'#253544')
  ellipse(face*4+7,-3,2.4,blink?.7:3.2,'#253544')
  ctx.beginPath();ctx.arc(face*4,1,4,.14,Math.PI-.14);ctx.stroke()
  ellipse(-9,15,6,3,'#4b5964');ellipse(9,15,6,3,'#4b5964')
  ctx.restore()
}

function draw(time){
  const area=areas[round]
  const sky=ctx.createLinearGradient(0,0,0,height)
  sky.addColorStop(0,area.sky[0]);sky.addColorStop(1,area.sky[1])
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,height)
  ellipse(700,91,49,49,'#fff0ae')
  for(let i=0;i<5;i++){
    const x=((i*198+time*9)%990)-75,y=66+(i%3)*80
    ellipse(x,y,62,15,'#f5ffffad');ellipse(x-7,y-12,30,18,'#f5ffffad')
  }
  for(let i=0;i<6;i++)ellipse(78+i*152,465,155,94+(i%3)*33,area.hill[i%2])
  for(const [x,y,w] of area.platforms){
    ctx.fillStyle=area.ledge[0];ctx.beginPath();ctx.roundRect(x,y,w,y===458?75:21,10);ctx.fill()
    ctx.fillStyle=area.ledge[1];ctx.beginPath();ctx.roundRect(x,y,w,8,4);ctx.fill()
    for(let i=20;i<w-8;i+=31)ellipse(x+i,y+6,3,2,i%2?'#fae198':'#d9edb3')
  }
  for(const [x,bottom,top] of area.wind??[]){
    const stream=ctx.createLinearGradient(0,top,0,bottom)
    stream.addColorStop(0,'#c9fff500');stream.addColorStop(.35,'#c9fff550');stream.addColorStop(1,'#e5fff698')
    ctx.fillStyle=stream;ctx.fillRect(x-30,top,60,bottom-top)
    for(let i=0;i<9;i++){
      const y=bottom-((time*105+i*26)%(bottom-top))
      ellipse(x+Math.sin(i*2+time*3)*21,y,2.8,6,'#dbfff0d0')
    }
  }
  for(const [x,y] of area.flowers??[]){
    for(let i=0;i<5;i++)ellipse(x+(i-2)*8,y-7-Math.cos(time*2+i)*2,10,7,'#f0a4bf')
    ellipse(x,y-9,9,5,'#ffe4a0')
  }
  if(!playing&&total>0){
    ctx.fillStyle='#805a47';ctx.fillRect(409,314,22,144)
    for(let i=0;i<9;i++)ellipse(420+Math.cos(i*2.4)*65,319+Math.sin(i*2.4)*45,46,37,i%2?'#e9b7bb':'#ffdf95')
  }
  for(const seed of seeds){
    if(seed.found)continue
    const y=seed.y+Math.sin(time*4+seed.x)*4
    ellipse(seed.x,y,13,13,'#fff0ab80');ellipse(seed.x,y,7,10,'#ffe17a')
    ellipse(seed.x-2,y-3,2,3,'#fffbe1')
  }
  for(const {x,y,color,life} of sparkles)ellipse(x,y,life*7,life*7,color)
  if(players.length)players.forEach((player,index)=>popo(player,time,index))
  else controls.forEach(({color},i)=>popo({x:width/2+(i-1)*64,y:455+Math.sin(time*3+i)*6,color,squash:0,face:1,vx:0},time,i))
}

let last=performance.now()
function frame(now){
  const dt=Math.min((now-last)/1000,.03),time=now/1000
  last=now
  if(playing)advance(dt,time)
  for(let i=sparkles.length-1;i>=0;i--){
    const particle=sparkles[i]
    particle.x+=particle.vx*dt;particle.y+=particle.vy*dt;particle.life-=dt
    if(particle.life<=0)sparkles.splice(i,1)
  }
  draw(time);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
