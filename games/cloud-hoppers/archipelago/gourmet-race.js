import {gourmetStages} from './gourmet-stages.js?v=49'
export const raceTitle='きらめき グルメレース'
export const spinCooldown=2000
const comboWindow=2200
const recoveryTime=800
const bonuses=[50,30,15,0]
const difficultySettings={
  easy:{speed:118,jump:.55,food:.24},
  normal:{speed:145,jump:.76,food:.49},
  hard:{speed:167,jump:.9,food:.76},
  expert:{speed:184,jump:.99,food:.94}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const foodTypes=[{name:'おにぎり',points:10},{name:'りんご',points:10},{name:'ケーキ',points:30}]
export function createRace({id,seats,difficulty,now,random=Math.random,stageId=0,grandPrix=false,
  totals=[0,0,0,0],tiebreak=[0,0,0,0]}){
  const stage=gourmetStages[stageId]??gourmetStages[0]
  return {id,phase:'countdown',start:now+3000,now,elapsed:0,random,eventId:0,stage,grandPrix,totals,tiebreak,difficulty,seats,
    settings:difficultySettings[difficulty]??difficultySettings.normal,
    food:stage.items.map(item=>({...item})),
    players:[0,1,2,3].map(seat=>({seat,human:seats.includes(seat),x:(seat-1.5)*42,z:0,
      peak:0,y:0,vy:0,food:0,dy:0,dx:0,hover:0,nextWind:0,windAt:null,event:null,combo:0,lastFood:-Infinity,balloon:false,tornadoUntil:0,hitAt:null,
      spinDashUntil:0,recoverUntil:0,affected:new Set(),
      finishRank:null,time:null,bonus:0,fall:0,plan:null,obstacle:null,boostUntil:0,slowUntil:0,shockUntil:0,shockImmuneUntil:0,shoveX:0,shoveZ:0}))}
}

export function nextGourmetRace(race,now){
  if(!race.grandPrix||race.phase!=='finished'||race.stage.id>=gourmetStages.length-1)return race
  return createRace({id:race.id+'-next',seats:race.seats,difficulty:race.difficulty,now,random:race.random,
    stageId:race.stage.id+1,grandPrix:true,
    totals:race.players.map(p=>race.totals[p.seat]+p.food+p.bonus),
    tiebreak:race.players.map(p=>race.tiebreak[p.seat]+p.bonus)})
}

function event(race,player,type,details={}){
  player.event={id:++race.eventId,type,at:race.elapsed,...details}
}
function botInput(race,p){
  const {settings,food,random}=race
  const {tiles:course,center,obstacles:raceObstacles}=race.stage
  const hazard=course.find(h=>h.type!=='lift'&&h.to>p.z&&h.from-p.z<108)
  if(hazard&&p.plan?.hazard!==hazard)p.plan={hazard,jump:random()<settings.jump,retry:race.elapsed+450+random()*420}
  const target=food.find(f=>!f.taken&&f.z>p.z&&f.z-p.z<110&&((f.id*17+p.seat*13)%100)/100<settings.food)
  const shock=race.stage.shocks.find(s=>s.to>p.z&&s.from-p.z<195)
  const onShockSide=shock&&(p.x-center(p.z))*shock.side>-6
  const preferred=shock?center(p.z+30)-shock.side*race.stage.width*.34
    :target?.x??center(p.z+26)+(p.seat-1.5)*25
  const obstacle=raceObstacles.find(o=>o.z>=p.z-12&&o.z-p.z<58&&Math.abs(o.x-p.x)<o.width+9)
  const seekCake=target?.type===2&&target.z-p.z<68
  const holdJump=!!(obstacle||seekCake||shock&&onShockSide&&p.z>shock.from-42||hazard&&(p.plan.jump||race.elapsed>=p.plan.retry||p.fall>0)&&p.z>hazard.from-45)
  const steer=p.y>0?.2:shock?.88:.75
  return {x:clamp((preferred-p.x)/38,-1,1)*steer,z:1,holdJump,
    jump:holdJump&&p.y===0,tap:!!target&&target.type!==3&&Math.hypot(target.x-p.x,target.z-p.z)<76}
}
function collect(race,p,item){
  item.taken=true
  if(item.type===3){
    p.balloon=true
    event(race,p,'balloon')
    return
  }
  p.combo=race.elapsed-p.lastFood<=comboWindow?p.combo+1:1
  p.lastFood=race.elapsed
  const points=foodTypes[item.type].points+Math.min(20,(p.combo-1)*4)
  p.food+=points
  event(race,p,'food',{points,combo:p.combo})
}

function gust(race,p,radius,superSpin){
  for(const rival of race.players){
    if(rival===p||rival.time!==null||p.affected.has(rival.seat)||
      race.elapsed<rival.tornadoUntil||race.elapsed<rival.recoverUntil)continue
    const dx=rival.x-p.x,dz=rival.z-p.z,distance=Math.hypot(dx,dz)
    if(distance>=radius||Math.abs(rival.y-p.y)>48)continue
    p.affected.add(rival.seat)
    const power=superSpin?420:115
    rival.shoveX+=(distance?dx/distance:rival.seat>p.seat?1:-1)*power
    rival.shoveZ+=(distance?dz/distance:0)*power*.63
    rival.slowUntil=Math.max(rival.slowUntil,race.elapsed+1500)
    rival.hitAt=race.elapsed
    const lost=Math.min(10,rival.food)
    rival.food-=lost
    rival.combo=0;rival.lastFood=-Infinity
    event(race,rival,'spin-hit',{lost})
  }
}

function spin(race,p,x,z){
  const powered=p.balloon
  p.balloon=false;p.affected.clear()
  p.nextWind=race.elapsed+spinCooldown
  p.windAt=race.elapsed;p.spinDashUntil=race.elapsed+360
  if(powered){
    p.tornadoUntil=race.elapsed+3000
    p.slowUntil=0;p.hitAt=null;p.shoveX=0;p.shoveZ=0
    event(race,p,'tornado')
  }
  const dx=x||z?x:p.dx,dz=x||z?z:p.dy||1
  const magnitude=Math.hypot(dx,dz)||1
  p.shoveX+=dx/magnitude*175;p.shoveZ+=dz/magnitude*175
  gust(race,p,powered?120:70,powered)
  const nearby=race.food.filter(item=>!item.taken&&!item.pull&&item.type!==3&&Math.hypot(item.x-p.x,item.z-p.z)<96)
    .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
  for(const item of nearby){
    item.pull={at:race.elapsed,seat:p.seat,x:item.x,z:item.z,y:race.stage.trackHeight(item.z)+item.y}
  }
}

function advancePulls(race){
  for(const item of race.food){
    if(item.taken||!item.pull)continue
    const p=race.players[item.pull.seat]
    if(race.elapsed<p.recoverUntil||p.time!==null){
      item.x=item.pull.x;item.z=item.pull.z;item.pull=null;item.attractY=null
      continue
    }
    const t=clamp((race.elapsed-item.pull.at)/240,0,1)
    item.attractY=item.pull.y+(race.stage.trackHeight(p.z)+p.y-item.pull.y)*t+Math.sin(Math.PI*t)*14
    item.x=item.pull.x+(p.x-item.pull.x)*t
    item.z=item.pull.z+(p.z-item.pull.z)*t
    if(t===1)collect(race,p,item)
  }
}

function stepPlayer(race,p,input,dt){
  const {tiles:course,finish,width,center,trackHeight,pads:dashPads,obstacles:raceObstacles}=race.stage
  let {x=0,z=0,holdJump=false,jump=false,tap=false}=input??{}
  if(race.elapsed<p.recoverUntil)return
  const shocked=race.elapsed<p.shockUntil
  if(shocked){x=0;z=0;holdJump=false;jump=false;tap=false}
  const tornado=race.elapsed<p.tornadoUntil
  if(tap&&race.elapsed>=p.nextWind&&!tornado)spin(race,p,x,z)
  const powered=race.elapsed<p.tornadoUntil
  const dash=powered?1.8:race.elapsed<p.boostUntil?1.5:race.elapsed<p.spinDashUntil?1.16:1
  const slow=shocked?.1:!powered&&race.elapsed<p.slowUntil?.57:1
  const speed=(p.human?160:race.settings.speed)*1.5*dash*slow
  const norm=Math.max(1,Math.hypot(x,z))
  const previous=p.z
  p.shoveX*=Math.pow(.025,dt);p.shoveZ*=Math.pow(.025,dt)
  p.x+=(x/norm*speed+p.shoveX)*dt
  p.z=clamp(p.z+(z/norm*speed+p.shoveZ)*dt,0,finish)
  const laneLimit=width-5
  p.x=clamp(p.x,center(p.z)-laneLimit,center(p.z)+laneLimit)
  p.dx=x;p.dy=z
  const lift=course.find(h=>h.type==='lift'&&p.z>=h.from&&p.z<=h.to)
  if(lift&&Math.abs(p.x-center(p.z))<34&&p.y<47){
    p.vy=Math.max(p.vy,130);p.hover=1
  }else if(jump&&p.y===0){p.vy=149;p.hover=1}
  if(p.y>0||p.vy>0){
    const hovering=holdJump&&p.hover>0
    if(hovering)p.hover=Math.max(0,p.hover-dt)
    p.vy-=dt*(hovering?205:365)
    if(hovering)p.vy=Math.max(p.vy,-23)
    p.y=Math.max(0,p.y+p.vy*dt)
    if(!p.y)p.vy=0
  }
  const rise=trackHeight(p.z)-trackHeight(previous)
  if(rise>p.y)p.z=previous
  else if(rise)p.y-=rise
  const hazard=course.find(h=>p.z>=h.from&&p.z<h.to)
  if(hazard?.type==='gap'&&p.y<4){
    p.z=hazard.from-42
    p.x=center(p.z);p.y=0;p.vy=0
    p.recoverUntil=race.elapsed+recoveryTime
    p.shoveX=0;p.shoveZ=0;p.fall++
    event(race,p,'fall')
    return
  }
  const obstacle=raceObstacles.find(o=>p.y<o.height&&Math.abs(p.x-o.x)<o.width&&Math.abs(p.z-o.z)<16)
  if(!powered&&obstacle&&p.obstacle!==obstacle){
    p.slowUntil=race.elapsed+700;p.shoveZ=0
    event(race,p,'bump')
  }
  p.obstacle=obstacle
  const shockZone=race.stage.shocks.find(s=>p.z>=s.from&&p.z<s.to)
  if(!powered&&shockZone&&p.y<4&&race.elapsed>=p.shockImmuneUntil){
    const offset=p.x-center(p.z)
    if(offset>=shockZone.lo&&offset<=shockZone.hi){
      p.shockUntil=race.elapsed+950
      p.shockImmuneUntil=race.elapsed+2400
      p.slowUntil=Math.max(p.slowUntil,race.elapsed+1500)
      p.hitAt=race.elapsed;p.shoveX=0;p.shoveZ=-55
      p.combo=0;p.lastFood=-Infinity
      event(race,p,'shock')
    }
  }
  const pad=dashPads.find(pad=>Math.abs(pad.z-p.z)<18&&Math.abs(pad.x-p.x)<25)
  if(pad&&p.y<4&&z>.1&&p.dashPad!==pad){
    p.boostUntil=race.elapsed+1250
    event(race,p,'dash')
  }
  p.dashPad=pad
  p.peak=Math.max(p.z,p.peak)
  if(powered)gust(race,p,120,true)
  for(const item of race.food){
    if(item.taken||item.pull||Math.hypot(item.x-p.x,item.z-p.z)>19||Math.abs(p.y-item.y)>(item.type===2?17:21))continue
    collect(race,p,item)
  }
}
export function tickRace(race,now,inputs,connected){
  if(race.phase==='finished')return
  const {finish,limit:timeLimit}=race.stage
  const previous=race.now
  race.now=now
  if(now<race.start)return
  race.phase='running'
  race.elapsed=Math.min(timeLimit,now-race.start)
  const dt=clamp((now-Math.max(previous,race.start))/1000,0,.05)
  const crossed=[]
  for(const p of race.players){
    if(p.time!==null)continue
    if(p.human&&p.seat!==0&&!connected.includes(p.seat))p.human=false
    const previousZ=p.z
    stepPlayer(race,p,p.human?inputs[p.seat]:botInput(race,p),dt)
    if(p.z>=finish)crossed.push({p,previousZ})
  }
  advancePulls(race)
  crossed.sort((a,b)=>b.previousZ-a.previousZ)
  let ranked=race.players.filter(p=>p.time!==null).length
  for(const {p} of crossed){
    p.finishRank=++ranked;p.time=race.elapsed;p.bonus=bonuses[ranked-1]
    event(race,p,'finish')
  }
  if(ranked===4||race.elapsed>=timeLimit)race.phase='finished'
}
export function raceFrame(race){
  const order=[...race.players].sort((a,b)=>(a.finishRank??5)-(b.finishRank??5)||b.z-a.z||a.seat-b.seat)
  const results=[...order].sort((a,b)=>(b.food+b.bonus)-(a.food+a.bonus)||order.indexOf(a)-order.indexOf(b))
  const totals=race.players.map(p=>race.totals[p.seat]+p.food+p.bonus)
  const standings=[...order].sort((a,b)=>totals[b.seat]-totals[a.seat]||
    (race.tiebreak[b.seat]+b.bonus)-(race.tiebreak[a.seat]+a.bonus)||order.indexOf(a)-order.indexOf(b))
  return {stageId:race.stage.id,grandPrix:race.grandPrix,more:race.grandPrix&&race.stage.id<gourmetStages.length-1,
    totals,standings:standings.map(p=>p.seat),mode:'quick',variant:'gourmet',phase:race.phase,token:race.id,
    countdown:Math.ceil(Math.max(0,race.start-race.now)/1000),elapsed:race.elapsed,
    players:race.players.map(p=>({seat:p.seat,human:p.human,x:p.x,z:p.z,y:p.y,dx:p.dx,dy:p.dy,
      food:p.food,bonus:p.bonus,rank:order.indexOf(p)+1,boost:race.elapsed<p.boostUntil,windAt:p.windAt,
      cooldown:Math.max(0,p.nextWind-race.elapsed),balloon:p.balloon,tornado:race.elapsed<p.tornadoUntil,
      hitAt:p.hitAt,shock:Math.max(0,p.shockUntil-race.elapsed),recovery:Math.max(0,p.recoverUntil-race.elapsed),time:p.time,finishRank:p.finishRank,event:p.event})),
    food:race.food.filter(f=>!f.taken).map(f=>[f.id,f.x,f.z,f.attractY??null]),results:results.map(p=>p.seat)}
}
