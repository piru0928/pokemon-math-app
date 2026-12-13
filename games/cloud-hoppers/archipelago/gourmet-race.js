export const raceTitle='きらめき グルメレース'
export const finish=2880
export const raceHalfWidth=134
export const timeLimit=55000
const bonuses=[50,30,15,0]
const difficultySettings={
  easy:{speed:118,jump:.55,food:.24},
  normal:{speed:145,jump:.76,food:.49},
  hard:{speed:167,jump:.9,food:.76},
  expert:{speed:184,jump:.99,food:.94}
}
export const course=[
  {from:430,to:488,type:'gap'},{from:745,to:825,type:'ledge'},
  {from:1060,to:1140,type:'lift'},{from:1135,to:1225,type:'gap'},
  {from:1625,to:1715,type:'ledge'},{from:1990,to:2055,type:'gap'},
  {from:2320,to:2400,type:'lift'},{from:2395,to:2485,type:'gap'}
]
export const center=z=>Math.sin(z/232)*50+Math.sin(z/102)*12
export const trackHeight=z=>course.some(h=>h.type==='ledge'&&z>=h.from&&z<h.to)?20:0
export const dashPads=[[212,-40],[585,39],[932,-40],[1330,45],[1880,-40],[2180,38],[2590,0]]
  .map(([z,offset])=>({z,x:center(z)+offset}))
export const raceObstacles=[[338,5,'log'],[669,-33,'rock'],[1490,15,'log'],[1850,38,'rock'],[2700,-10,'log']]
  .map(([z,offset,type])=>({z,x:center(z)+offset,type,width:type==='log'?35:20,height:type==='log'?21:27}))
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const foodTypes=[{name:'おにぎり',points:10},{name:'りんご',points:10},{name:'ケーキ',points:30}]
const foodPositions=[
  [145,-45,0],[220,62,1],[315,-80,2],[385,32,0],[550,55,1],
  [635,-62,0],[706,25,1],[802,-53,2],[895,67,0],[980,-67,1],
  [1100,-4,0],[1180,-20,2],[1300,65,1],[1415,-64,2],[1500,18,0],
  [1580,71,1],[1680,36,2],[1790,-75,1],[1895,-20,0],[2100,44,0],
  [2220,-69,2],[2340,4,1],[2435,0,2],[2540,53,0],[2670,-65,1],[2760,21,0]
]
export function createRace({id,seats,difficulty,now,random=Math.random}){
  return {id,phase:'countdown',start:now+3000,now,elapsed:0,random,eventId:0,
    settings:difficultySettings[difficulty]??difficultySettings.normal,
    food:foodPositions.map(([z,offset,type],i)=>({id:i,z,x:center(z)+offset,type,y:type===2?40:0,taken:false})),
    players:[0,1,2,3].map(seat=>({seat,human:seats.includes(seat),x:(seat-1.5)*42,z:0,
      peak:0,y:0,vy:0,food:0,dy:0,dx:0,hover:0,nextWind:0,windAt:null,event:null,
      finishRank:null,time:null,bonus:0,fall:0,plan:null,obstacle:null,boostUntil:0,slowUntil:0,shoveX:0,shoveZ:0}))}
}
function event(race,player,type,details={}){
  player.event={id:++race.eventId,type,at:race.elapsed,...details}
}
function botInput(race,p){
  const {settings,food,random}=race
  const hazard=course.find(h=>h.type!=='lift'&&h.to>p.z&&h.from-p.z<72)
  if(hazard&&p.plan?.hazard!==hazard)p.plan={hazard,jump:random()<settings.jump,retry:race.elapsed+450+random()*420}
  const target=food.find(f=>!f.taken&&f.z>p.z&&f.z-p.z<110&&((f.id*17+p.seat*13)%100)/100<settings.food)
  const preferred=target?.x??center(p.z+26)+(p.seat-1.5)*25
  const obstacle=raceObstacles.find(o=>o.z>=p.z-12&&o.z-p.z<35&&Math.abs(o.x-p.x)<o.width+9)
  const seekCake=target?.type===2&&target.z-p.z<44
  const holdJump=!!(obstacle||seekCake||hazard&&(p.plan.jump||race.elapsed>=p.plan.retry||p.fall>0)&&p.z>hazard.from-24)
  return {x:clamp((preferred-p.x)/38,-1,1)*.75,z:1,holdJump,
    jump:holdJump&&p.y===0,tap:!!target&&target.type!==2&&target.z-p.z<72}
}
function stepPlayer(race,p,input,dt){
  const {x=0,z=0,holdJump=false,jump=false,tap=false}=input??{}
  const dash=race.elapsed<p.boostUntil?1.37:1
  const slow=race.elapsed<p.slowUntil?.57:1
  const speed=(p.human?160:race.settings.speed)*dash*slow
  const norm=Math.max(1,Math.hypot(x,z))
  const previous=p.z
  p.shoveX*=Math.pow(.025,dt);p.shoveZ*=Math.pow(.025,dt)
  p.x+=(x/norm*speed+p.shoveX)*dt
  p.z=clamp(p.z+(z/norm*speed+p.shoveZ)*dt,0,finish)
  const laneLimit=raceHalfWidth-5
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
    p.z=hazard.from-42;p.x=center(p.z);p.y=0;p.vy=0
    p.shoveX=0;p.shoveZ=0;p.fall++
    event(race,p,'fall')
  }
  const obstacle=raceObstacles.find(o=>p.y<o.height&&Math.abs(p.x-o.x)<o.width&&Math.abs(p.z-o.z)<16)
  if(obstacle&&p.obstacle!==obstacle){
    p.slowUntil=race.elapsed+700;p.shoveZ=0
    event(race,p,'bump')
  }
  p.obstacle=obstacle
  const pad=dashPads.find(pad=>Math.abs(pad.z-p.z)<18&&Math.abs(pad.x-p.x)<25)
  if(pad&&p.y<4&&z>.1&&p.dashPad!==pad){
    p.boostUntil=race.elapsed+1250
    event(race,p,'dash')
  }
  p.dashPad=pad
  p.peak=Math.max(p.z,p.peak)
  if(tap&&race.elapsed>=p.nextWind){
    p.nextWind=race.elapsed+700
    p.windAt=race.elapsed
    for(const rival of race.players){
      if(rival===p||rival.time!==null)continue
      const dx=rival.x-p.x,dz=rival.z-p.z,distance=Math.hypot(dx,dz)
      if(distance>0&&distance<65&&Math.abs(rival.y-p.y)<34){
        rival.shoveX+=dx/distance*112;rival.shoveZ+=dz/distance*37;rival.slowUntil=Math.max(rival.slowUntil,race.elapsed+430)
      }
    }
    for(const food of race.food){
      const dx=food.x-p.x,dz=food.z-p.z
      if(!food.taken&&(food.type!==2||p.y>=22)&&Math.hypot(dx,dz)<76){
        const after=food.z-dz*.69
        if(food.y===0&&course.some(h=>h.type==='gap'&&after>=h.from&&after<h.to))continue
        food.x-=dx*.69;food.z=after
      }
    }
  }
  for(const item of race.food){
    if(item.taken||Math.hypot(item.x-p.x,item.z-p.z)>19||Math.abs(p.y-item.y)>(item.type===2?17:21))continue
    item.taken=true
    const {points}=foodTypes[item.type]
    p.food+=points;event(race,p,'food',{points})
  }
}
export function tickRace(race,now,inputs,connected){
  if(race.phase==='finished')return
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
  return {mode:'quick',variant:'gourmet',phase:race.phase,token:race.id,
    countdown:Math.ceil(Math.max(0,race.start-race.now)/1000),elapsed:race.elapsed,
    players:race.players.map(p=>({seat:p.seat,human:p.human,x:p.x,z:p.z,y:p.y,dx:p.dx,dy:p.dy,
      food:p.food,bonus:p.bonus,rank:order.indexOf(p)+1,boost:race.elapsed<p.boostUntil,windAt:p.windAt,time:p.time,finishRank:p.finishRank,event:p.event})),
    food:race.food.filter(f=>!f.taken),results:results.map(p=>p.seat)}
}
