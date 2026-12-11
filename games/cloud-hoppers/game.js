import {heroes,trails,ground,formName,initialTrail,objective,useSkill,powers,bossPhase} from './trail.js?v=lantern'
import {soundEnabled,toggleSound,unlockSound,playMusic,pauseMusic,playEffect} from './audio.js?v=lantern'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
let width=canvas.width
const height=canvas.height
const get=id=>document.getElementById(id)
const controls=[
  {keys:['ArrowLeft','ArrowRight','ArrowUp','Slash']},
  {keys:['KeyA','KeyD','KeyW','KeyS']},
  {keys:['KeyJ','KeyL','KeyI','KeyK']}
]
const pressed=new Set(),touches=new Map(),jumpTaps=new Set(),skillTaps=new Set()
const playableKeys=new Set(controls.flatMap(player=>player.keys))
const sparkles=[]
let players=[],round=0,playing=false,nextRound=0,progress=initialTrail(),camera=0

function soundButton(){
  get('sound').textContent=soundEnabled()?'🔊':'🔇'
  get('sound').setAttribute('aria-pressed',String(soundEnabled()))
}
soundButton()
get('sound').onclick=()=>{toggleSound();soundButton()}
document.addEventListener('click',()=>unlockSound(),{once:true,capture:true})
function fitViewport(){
  document.documentElement.style.setProperty('--visible-height',Math.floor(window.visualViewport?.height??innerHeight)+'px')
}
window.visualViewport?.addEventListener('resize',fitViewport)
window.addEventListener('resize',fitViewport)
fitViewport()
const stageView=canvas.closest('.stage')
new ResizeObserver(([entry])=>{
  const box=entry.contentRect
  const visibleWidth=Math.min(1480,Math.max(840,Math.round(height*box.width/Math.max(1,box.height))))
  if(width!==visibleWidth)canvas.width=width=visibleWidth
}).observe(stageView)
const pads=get('touch')
const menuTouches=new Map()
const padButtons=[]
const grip=get('grip')
const padActions=[['left','◀','ひだり'],['right','▶','みぎ'],['jump','ふわっ ↑','ジャンプとふわふわ'],['skill','わざ','わざ']]

function renderRoster(){
  const count=Number(document.querySelector('input[name=players]:checked').value)
  const options=get('heroes')
  const choices=[...options.querySelectorAll('select')].map(select=>select.value)
  options.replaceChildren()
  grip.parentElement.hidden=count!==2
  for(let i=1;i<count;i++){
    const label=document.createElement('label')
    label.textContent=(i+1)+'P'
    const select=document.createElement('select')
    select.setAttribute('aria-label',(i+1)+'人目の なかま')
    heroes.slice(1).forEach((hero,index)=>select.add(new Option(hero.name,index+1)))
    select.value=choices[i-1]??String(i)
    label.append(select);options.append(label)
  }
}
document.querySelectorAll('input[name=players]').forEach(input=>input.onchange=renderRoster)
function renderPads(){
  padButtons.length=0
  pads.style.setProperty('--players',players.length)
  pads.dataset.grip=players.length===2?grip.value:''
  pads.replaceChildren(...players.map(({hero},index)=>{
    const {keys}=controls[index]
    const {color}=hero
    const group=document.createElement('section')
    group.className='pad'
    group.style.setProperty('--player-color',color)
    group.setAttribute('aria-label',(index+1)+'人目')
    const label=document.createElement('span')
    label.className='pad-label';label.textContent=(index+1)+'P '+hero.name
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
  if(button.dataset.action==='skill')skillTaps.add(key)
  syncPads()
}

function clearInput(){
  pressed.clear();touches.clear();jumpTaps.clear();skillTaps.clear();menuTouches.clear()
  for(const player of players)player.held=false
  syncPads()
}

function launchRound(){
  progress=initialTrail(round,players.length);camera=0
  players.forEach((player,index)=>Object.assign(player,{
    x:100+index*42,y:ground,vx:0,vy:0,grounded:true,boost:true,form:null,stun:0,flash:0,actionHeld:false,power:trails[round].bonus?'gust':null,cooldown:0,hearts:3
  }))
  get('round').textContent=trails[round].name+' '+(round+1)+' / '+trails.length
  updateGoal()
  playMusic(round)
}
function updateGoal(){
  players.forEach((player,index)=>{
    const button=padButtons[index*4+3]
    if(button)button.textContent=powers[player.power]?.name??'風をおくる'
  })
  get('score').textContent=progress.bossHp&&!progress.stone?'大技 '+progress.charge+'/3':
    progress.bossHp?'番人 '+progress.bossHp:'ゴールへ！'
  get('area-hint').textContent=objective(trails[round],progress)
}
function lobby(complete=false){
  playing=false;clearInput();pauseMusic()
  get('heading').textContent=complete?'ぼうけん クリア！':'風の ぼうけん'
  get('intro').textContent=complete?'ぼうけんを やりとげたよ！':'1Pは ポポ。2P・3Pは なかまを えらべるよ。'
  get('start').textContent=complete?'もういちど':'はじめる'
  get('hud').hidden=get('touch').hidden=get('reset').hidden=get('area-hint').hidden=true
  get('controls-help').hidden=false
  renderRoster()
  get('lobby').hidden=false
}

function showTitle(){
  players=[];round=0;camera=0;nextRound=0;progress=initialTrail();sparkles.length=0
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
  players=[heroes[0],...[...get('heroes').querySelectorAll('select')].map(select=>heroes[Number(select.value)])]
    .map(hero=>({hero,color:hero.color,held:false,squash:0,face:1}))
  renderPads()
  get('controls-help').open=false
  get('controls-help').hidden=true
  playing=true;round=0;nextRound=0;sparkles.length=0
  launchRound()
  get('lobby').hidden=true
  get('hud').hidden=get('touch').hidden=get('reset').hidden=get('area-hint').hidden=false
}
get('reset').onclick=showTitle

addEventListener('keydown',event=>{
  if(!playing||!playableKeys.has(event.code)||event.metaKey||event.ctrlKey||event.altKey)return
  event.preventDefault();pressed.add(event.code)
  if(!event.repeat&&controls.some(player=>player.keys[2]===event.code))jumpTaps.add(event.code)
  if(!event.repeat&&controls.some(player=>player.keys[3]===event.code))skillTaps.add(event.code)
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
    jump||tapped||Boolean(gamepad?.buttons[0]?.pressed),
    skillTaps.delete(controls[index].keys[3]), Boolean(gamepad?.buttons[1]?.pressed)
  ]
}

function scatter(x,y,color){
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6
    sparkles.push({x,y,vx:Math.cos(angle)*80,vy:Math.sin(angle)*80,life:.55,color})
  }
}

function advance(dt,time){
  if(nextRound){
    if(time<nextRound)return
    nextRound=0
    if(round>=3){lobby(true);return}
    round++;launchRound()
  }
  const stage=trails[round]
  const arena=progress.stone&&progress.bossHp&&players.some(player=>player.x>stage.boss-260)
  if(arena)progress.bossTime+=dt
  const phase=bossPhase(progress,round)
  const liveBeam=stage.beams?.[Math.floor(time/2.15)%stage.beams.length]
  const beamOn=time%2.15>1.42
  if(phase.cycle!==progress.target?.cycle){
    progress.target={cycle:phase.cycle,x:players.reduce((lead,player)=>Math.max(lead,player.x),stage.stone+90)}
  }
  if(arena){
    get('score').textContent='♥ '+players.map(player=>player.hearts).join(' / ')+'　番人 '+progress.bossHp
    get('area-hint').textContent=phase.mode==='open'?'今だ！ 光る番人に わざ！':
      phase.dive?'赤い輪から にげよう！':'波が来る！ ふわっとジャンプ'
  }
  const gamepads=Array.from(navigator.getGamepads?.()??[]).filter(Boolean)
  players.forEach((player,index)=>{
    const [direction,jump,skill,padSkill]=input(index,gamepads[index])
    player.cooldown=Math.max(0,player.cooldown-dt)
    if(!player.cooldown&&(skill||(padSkill&&!player.actionHeld))){
      if(stage.secret&&!progress.bossHp&&Math.abs(player.x-stage.goal)<43){
        nextRound=time+.8;playEffect('clear')
        return
      }
      const effect=useSkill(stage,progress,player,round)
      player.cooldown=.32
      player.effect=effect
      const burst=effect==='burst'
      player.flash=burst?.63:.43
      player.windFace=player.face
      scatter(player.x+player.face*25,player.y-21,burst?'#fce499':effect==='transform'?'#c5f8ef':player.color)
      playEffect(effect==='win'||burst?'clear':effect==='inherit'?'seed':effect==='transform'?'float':effect==='guard'?'bounce':player.power==='spark'?'seed':player.power==='ripple'?'float':'wind')
      updateGoal()
      if(effect==='inherit')get('area-hint').textContent=powers[player.power].name+'を うつしとった！'
    }
    player.actionHeld=padSkill
    player.flash=Math.max(0,player.flash-dt)
    player.stun=Math.max(0,player.stun-dt)
    player.vx+=(direction*player.hero.speed-player.vx)*Math.min(1,dt*12)
    if(direction)player.face=direction
    if(jump&&!player.held&&(player.grounded||player.boost)){
      playEffect(player.grounded?'jump':'float')
      if(!player.grounded)player.boost=false
      player.vy=player.grounded?(player.form==='spring'?-700:-player.hero.jump):-350
      player.grounded=false;player.squash=-.22
      scatter(player.x,player.y-8,player.color)
    }
    player.held=jump
    const previousY=player.y
    if(stage.current&&player.x>=stage.current[0]&&player.x<=stage.current[1]){
      player.vy=Math.min(player.vy,-115)
      player.boost=true
    }
    player.vy+=(player.form==='glider'&&jump?370:900)*dt
    if(jump&&player.vy>90)player.vy=90
    let x=Math.max(20,Math.min(stage.width-20,player.x+player.vx*dt))
    for(const [wall,open] of [[stage.gate,progress.gate],[stage.wall,progress.lever],[stage.stone,progress.stone]]){
      if(!open&&player.x<=wall-23&&x>wall-23)x=wall-23
    }
    player.x=x
    player.y+=player.vy*dt
    const ledge=stage.ledges.find(([left,y,w])=>player.vy>=0&&previousY<=y&&player.y>=y&&player.x>left-10&&player.x<left+w+10)
    if(ledge){
      if(!player.grounded&&player.vy>150)player.squash=.25
      player.y=ledge[1];player.vy=0;player.boost=true
    }
    player.grounded=Boolean(ledge)
    if(stage.bonus?.[progress.bonus]){
      const [x,y]=stage.bonus[progress.bonus]
      if(Math.abs(x-player.x)<33&&Math.abs(y-(player.y-16))<40){
        progress.bonus++;scatter(x,y,'#fff1b0');playEffect('seed')
        if(progress.bonus===stage.bonus.length){progress.stone=true;playEffect('clear')}
        updateGoal()
      }
    }
    if(beamOn&&Math.abs(player.x-liveBeam)<29&&player.y>ground-74&&!player.stun){
      player.stun=1;player.vy=-205;player.x=liveBeam-42
      scatter(player.x,player.y-12,'#fce789');playEffect('bounce')
    }
    const hazardX=phase.dive?progress.target.x:stage.boss-(phase.time-1.05)*(195+round*24)
    const radius=phase.dive?62:round===3?58:43
    if(arena&&!player.stun&&phase.mode==='attack'&&Math.abs(player.x-hazardX)<radius&&player.y>ground-40){
      player.hearts--;player.stun=1.25;player.vy=-235
      player.x=Math.max(stage.stone+34,player.x-65)
      scatter(player.x,player.y-18,'#f5a3ae');playEffect('bounce')
      if(!player.hearts){
        player.hearts=3;player.x=stage.stone+37
        if(players.length===1){
          progress.bossHp=initialTrail(round).bossHp
          progress.bossTime=0;progress.target=null
        }
      }
    }
    if(player.y>height+65){
      player.x=stage.beams?stage.station-45:player.x<stage.wall?stage.station-45:stage.stone+35
      player.y=ground-10;player.vy=0;player.boost=true
    }
    player.squash*=Math.pow(.008,dt)
  })
  const lead=players.reduce((best,player)=>player.x>best.x?player:best,players[0])
  for(const player of players){
    if(lead.x-player.x>width*.73){player.x=lead.x-65;player.y=lead.y-65;player.vy=0;player.boost=true}
  }
  const target=Math.max(0,Math.min(stage.width-width,lead.x-width*.58))
  camera+=(target-camera)*Math.min(1,dt*7)
  if(!progress.bossHp&&stage.secret){
    get('area-hint').textContent='右奥の扉は裏ステージ。星の前で「わざ」を押すとクリア'
    if(lead.x>=stage.secret-35){round++;launchRound()}
    return
  }
  if(!progress.bossHp&&lead.x>=stage.goal-38){
    nextRound=time+.8;get('area-hint').textContent='ゴール！';playEffect('clear')
  }
}

function ellipse(x,y,rx,ry,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()
}
function popo(player,time,index){
  const {x,y,color,squash,face,vx}=player
  ctx.save();ctx.translate(x,y-17)
  ctx.scale(1+squash,1-squash);ctx.rotate(vx*.0007)
  ctx.save();ctx.scale(face,1)
  ctx.translate(-16,3);ctx.rotate(player.flash?-1.1+player.flash*3:Math.sin(time*8)*.18)
  ellipse(-7,0,17,7,index?'#fff0d4':'#ffd3e6')
  ellipse(-17,2,9,3,index?'#fff0d4':'#ffd3e6')
  ctx.restore()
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
  const stage=trails[round]
  const sky=ctx.createLinearGradient(0,0,0,height)
  sky.addColorStop(0,stage.sky[0]);sky.addColorStop(1,stage.sky[1])
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,height)
  ellipse(704-camera*.08,86,43,43,round?'#f3e3fa':'#fff0ae')
  for(let i=0;i<7;i++){
    const x=((i*172+time*8-camera*.22)%1100+1100)%1100-105,y=57+(i%3)*80
    ellipse(x,y,61,15,'#f3ffff8f');ellipse(x-7,y-14,31,18,'#f3ffff8f')
  }
  for(let i=0;i<13;i++)ellipse(35+i*155-camera*.29,473,144,88+(i%3)*33,stage.hill[i%2])
  for(let i=0;i<13;i++){
    const x=i*148-camera*.41
    const y=405-(i%3)*33
    ctx.fillStyle=stage.hill[i%2]
    if(round===0){
      ctx.fillRect(x-6,y-14,12,132)
      ellipse(x,y-25,26,49,stage.hill[i%2])
      ellipse(x-8,y-43,14,25,'#daf4bc40')
    }else if(round===1){
      ctx.beginPath();ctx.moveTo(x-24,486);ctx.lineTo(x+8,y-105)
      ctx.lineTo(x+46,479);ctx.fill()
      ellipse(x+8,y-42,4,12,'#d4dcffb0')
    }else if(round===2){
      ctx.beginPath();ctx.moveTo(x-22,486);ctx.lineTo(x-7,y-46)
      ctx.lineTo(x+33,y-46);ctx.lineTo(x+49,486);ctx.fill()
      ctx.fillStyle='#fed6aa47'
      for(let j=0;j<4;j++)ctx.fillRect(x+1,y-36+j*22,28,3)
    }else if(round===3){
      ctx.fillRect(x-12,y-54,46,141)
      ctx.fillStyle='#bad4d462';ctx.fillRect(x+2,y-49,13,17)
      ctx.beginPath();ctx.moveTo(x-23,y-54);ctx.lineTo(x+11,y-84)
      ctx.lineTo(x+44,y-54);ctx.fill()
    }else{
      ctx.strokeStyle='#c99db54d';ctx.lineWidth=8;ctx.beginPath()
      ctx.arc(x,y+9,39,Math.PI,0);ctx.stroke()
      ellipse(x,y+25,6,11,'#ffcaa5a0')
    }
  }
  for(let i=0;i<18;i++){
    const x=((i*157-time*14-camera*.53)%1570+1570)%1570
    const y=125+(i*29)%307+Math.sin(time*1.7+i)*13
    ellipse(x,y,2+i%3,1+(i%2),round===3?'#d1eeff90':'#fff1c290')
  }
  ctx.save();ctx.translate(-camera,0)
  for(const [x,y,w] of stage.ledges){
    ctx.fillStyle=stage.ledge[0];ctx.beginPath();ctx.roundRect(x,y,w,y===ground?75:19,9);ctx.fill()
    ctx.fillStyle=stage.ledge[1];ctx.beginPath();ctx.roundRect(x,y,w,8,4);ctx.fill()
    for(let j=16;j<w-7;j+=37)ellipse(x+j,y+5,3,2,j%2?'#fae198':'#d9edb3')
  }
  if(progress.firstHp)drawEnemy(stage.first,ground-20,25,progress.firstHp,time,false)
  if(!progress.gate){
    obstacle(stage.gate,ground,'#416c72','風の門')
    ctx.save();ctx.translate(stage.gate,ground-174);ctx.rotate(time*.7)
    ctx.fillStyle='#f9de9e'
    for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.fillRect(1,-5,34,10)}
    ctx.restore()
  }
  if(!stage.skipLever&&!stage.switches){
  ellipse(stage.station,ground-7,35,10,'#a3dfd2')
  label(stage.form==='spring'?'ばねの くつ':'風の マント',stage.station,ground-32)
  const [lx,ly]=stage.lever
  ellipse(lx,ly-15,13,15,progress.lever?'#7bc48b':'#f3c66a')
  label('レバー',lx,ly-41)
  }
  stage.switches?.forEach(([x,y],i)=>{
    ellipse(x,y-14,11,14,i<progress.switches?'#93e3b5':'#ffd689')
    label(String(i+1),x,y-34)
  })
  stage.bonus?.forEach(([x,y],i)=>{
    if(i>=progress.bonus)ellipse(x,y,8+Math.sin(time*5+i)*2,11,'#ffeda7')
  })
  if(stage.current)for(let i=0;i<12;i++){
    const [from,to]=stage.current
    const x=from+(i+.5)*(to-from)/12
    const y=ground-(time*106+i*27)%225
    ellipse(x,y,4,17,'#d8ffef80')
  }
  if(stage.beams){
    const x=stage.beams[Math.floor(time/2.15)%stage.beams.length]
    const firing=time%2.15>1.42
    ctx.fillStyle=firing?'#fff488b0':'#ffab6c50'
    ctx.fillRect(x-13,ground-(firing?78:8),26,firing?78:8)
  }
  if(!progress.lever)obstacle(stage.wall,ground,'#52795e',stage.switches?'風鈴の門':'水車の門')
  if(!progress.stone){
    if(stage.bonus)obstacle(stage.stone,ground,'#724d80','光でひらく扉')
    else ellipse(stage.stone,ground-45,27,53,'#8c788c')
    label(stage.bonus?'裏ボスの扉':'大岩',stage.stone,ground-112)
  }
  if(progress.stone&&progress.bossHp){
    const phase=bossPhase(progress,round)
    const x=phase.dive?(progress.target?.x??stage.boss):
      phase.mode==='attack'?stage.boss-(phase.time-1.05)*(195+round*24):stage.boss-122
    if(phase.mode!=='open')ellipse(x,ground-5,phase.mode==='warn'&&!phase.dive?145:52,9,phase.mode==='warn'?'#fb767e91':'#ff845d')
    else ellipse(stage.boss,ground-33,49,47,'#ffe99b9c')
    drawBoss(stage,time)
  }
  for(const player of players){
    const power=powers[player.power]??powers.gust
    if(!player.flash)continue
    const veil=Math.min(1,player.flash/.22)
    ctx.save()
    ctx.globalAlpha=veil
    ctx.strokeStyle=power.color
    ctx.fillStyle=power.color
    ctx.lineWidth=player.power==='stone'?7:4
    const direction=player.windFace??player.face
    const travel=(1-Math.min(1,player.flash/.43))*power.reach
    for(let j=0;j<4;j++){
      const x=player.x+direction*(19+travel+j*9)
      ctx.beginPath()
      ctx.ellipse(x,player.y-24+j*4,16+j*7,4+j*2,-direction*.25,0,Math.PI*1.7)
      ctx.stroke()
    }
    for(let i=1;i<=3;i++){
      const reach=i*power.reach/4
      const x=player.x+direction*reach*(1.25-veil*.5)
      ctx.beginPath()
      const y=player.y-20
      if(player.power==='spark'){
        ctx.moveTo(x,y-12);ctx.lineTo(x+7,y);ctx.lineTo(x,y+12);ctx.lineTo(x-7,y)
        ctx.fill()
      }else if(player.power==='stone'){
        ctx.roundRect(x-8,y+3,16,13,3);ctx.stroke()
      }else if(player.power==='ripple'){
        ctx.arc(x,y,8+i*4,-1.3,1.3);ctx.stroke()
      }else{
        ctx.ellipse(x,y,15,6+i*3,-.6,0,Math.PI*2);ctx.stroke()
      }
    }
    ctx.restore()
  }
  if(!progress.bossHp){
    ellipse(stage.goal,ground-55,39+Math.sin(time*5)*3,56,'#ffe4a8ad')
    ellipse(stage.goal,ground-55,16,26,'#fff5c2')
    label(stage.secret?'わざでクリア':'ゴール',stage.goal,ground-127)
    if(stage.secret){
      ctx.fillStyle='#74476c';ctx.beginPath();ctx.roundRect(stage.secret-29,ground-103,58,101,[29,29,0,0]);ctx.fill()
      ellipse(stage.secret,ground-50,19,38,'#211b40')
      label('うらへの扉 →',stage.secret,ground-117)
    }
  }
  for(const {x,y,color,life} of sparkles)ellipse(x,y,life*7,life*7,color)
  if(players.length){
    players.forEach((player,index)=>{
      popo(player,time,index)
      if(player.form==='spring')ellipse(player.x,player.y-2,13,4,'#f6d377')
      if(player.form==='glider')ellipse(player.x-player.face*16,player.y-20,16,6,'#9be7ea')
      if(player.flash>0){
        ctx.beginPath();ctx.arc(player.x,player.y-22,35+(1-player.flash)*21,0,Math.PI*2)
        ctx.lineWidth=3;ctx.strokeStyle='#fff2b3aa';ctx.stroke()
      }
      label(player.hero.badge,player.x,player.y-55,13)
    })
  }else{
    heroes.slice(0,3).forEach(({color},i)=>popo({x:width/2+(i-1)*64,y:455+Math.sin(time*3+i)*6,color,squash:0,face:1,vx:0},time,i))
  }
  ctx.restore()
}
function label(value,x,y,size=18){
  ctx.font='bold '+size+'px system-ui';ctx.textAlign='center'
  ctx.lineWidth=3;ctx.strokeStyle='#27434c';ctx.strokeText(value,x,y)
  ctx.fillStyle='#fff6d8';ctx.fillText(value,x,y)
}
function obstacle(x,bottom,color,name){
  ctx.fillStyle=color;ctx.fillRect(x-11,bottom-145,27,145)
  for(let i=0;i<5;i++)ellipse(x+2,bottom-16-i*28,16,6,'#96b497')
  label(name,x,bottom-165)
}
function drawBoss(stage,time){
  const x=stage.boss,y=ground-32
  ctx.save();ctx.translate(x,y)
  const breath=Math.sin(time*7)*3
  switch(round){
    case 0:
      ellipse(0,0,34,35,'#a36b46')
      ellipse(0,1,23,25,'#e7b27b')
      ctx.strokeStyle='#aa714d';ctx.lineWidth=3
      ctx.beginPath();ctx.ellipse(0,2,15,18,0,0,Math.PI*2);ctx.stroke()
      ellipse(-17,-29,16,8,'#6aaf69');ellipse(15,-35,19,8,'#89c57c')
      break
    case 1:
      ellipse(-24,-6+breath,28,22,'#ac90e2');ellipse(24,-6+breath,28,22,'#ac90e2')
      ellipse(-25,-9+breath,12,10,'#ead8ff');ellipse(25,-9+breath,12,10,'#ead8ff')
      ellipse(0,0,13,25,'#67508d')
      break
    case 2:
      for(const side of [-1,1]){
        ellipse(side*36,4,20,8,'#b74a4f')
        ellipse(side*43,-11+breath,15,13,'#ec7762')
      }
      ellipse(0,3,31,23,'#dc695b');ellipse(0,-4,26,15,'#ff9f79')
      break
    case 3:
      ellipse(0,0,25,34,'#4657a0')
      ellipse(-27,4+breath,14,27,'#697ccb');ellipse(27,4+breath,14,27,'#697ccb')
      ellipse(-9,-8,10,13,'#d7e4ff');ellipse(9,-8,10,13,'#d7e4ff')
      ellipse(0,8,5,8,'#ffd66b')
      break
    default:
      ellipse(0,-2,33,35,'#7751a0')
      ellipse(0,-5,23,25,'#fa8eb5')
      ellipse(0,-5,13,18,'#ffd28f')
      ellipse(0,-37,15,6,'#cda7e1')
      break
  }
  ellipse(-7,-5,3,5,'#29233d');ellipse(7,-5,3,5,'#29233d')
  ctx.restore()
  label(stage.bossName+' '+progress.bossHp,x,y-56,16)
}
function drawEnemy(x,y,r,hp,time,boss){
  ellipse(x,y+Math.sin(time*6)*3,r,r*.77,boss?'#85669a':'#688497')
  ellipse(x+5,y-4,4,5,'#fff5dc')
  ellipse(x-8,y-4,4,5,'#fff5dc')
  if(boss)label('番人 '+hp,x,y-43)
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
