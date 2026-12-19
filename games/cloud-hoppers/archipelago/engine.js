import {abilities, heroes, makeMap, wardens, stages, plateHeight, copyLocks} from './world.js?v=33'

const length = (x,z)=>Math.hypot(x,z)
const distance = (a,b)=>length(a.x-b.x,a.z-b.z)
const near = (a,b,r)=>distance(a,b)<r&&Math.abs(a.y-(b.h??b.y??0))<90
const bound=(value,min,max)=>Math.max(min,Math.min(max,value))

const airBoostLimit=5
export const pickupDuration=.8

function collect(run,player,sound,message,item,icon){
  if(sound==='equip'||sound==='important')run.pickup={player,elapsed:0}
  run.emit(sound,message,{player,item,icon})
}

function heroAt(index, origin, stage, power){
  return {
    hero:heroes[index],x:origin.x,z:origin.z,y:0,vy:0,dx:0,dz:1,
    hp:5,grounded:true,coyote:0,buffer:0,airBoosts:0,
    attack:false,charge:0,cooldown:0,guard:false,guardTime:0,
    stun:0,flash:0,form:null,power:stage.trial?stage.ability:power
  }
}

function bossAt(key, partySize, arenaZ){
  const type=wardens[key]
  return {key,...type,x:0,z:arenaZ+370,y:0,arenaZ,health:type.hp+Math.max(0,partySize-1),state:'rest',phaseTime:0,cooldown:0,attackYaw:Math.PI}
}

export function createRun(stage, selections, settings, resume, emit){
  const map=makeMap(stage)
  const origin=resume?.checkpoint?map.checkpoint:map.start
  const difficulty=Math.min(8,Math.max(0,stages.findIndex(item=>item.id===stage.id)))
  const enemies=map.enemies.map((enemy,i)=>({...enemy,
    health:enemy.hp+Math.floor(difficulty/3),maxHealth:enemy.hp+Math.floor(difficulty/3),startX:enemy.x,startZ:enemy.z,
    rank:settings.easy?Math.max(0,difficulty-2):difficulty,index:i,pose:'roam',clock:0
  }))
  const run={
    stage,map,settings,localParty:[...selections],players:selections.map((index,i)=>({
      ...heroAt(index,{x:origin.x+(i-1)*55,z:origin.z},stage,i?'breeze':settings.power),seat:i,helper:i>0
    })),
    enemies,projectiles:[],sparks:[],spirits:[],time:0,coins:resume?.coins??0,collected:new Set(resume?.collected??[]),
    copyUnlocked:Boolean(resume?.copyUnlocked),
    blockSmashed:Boolean(resume?.blockSmashed??resume?.checkpoint),followTrail:[],
    windKey:Boolean(resume?.windKey??resume?.checkpoint),fan:Boolean(resume?.fan??resume?.checkpoint),
    bridgeOpen:Boolean(resume?.bridgeOpen??resume?.checkpoint),sealOpen:Boolean(resume?.sealOpen??resume?.checkpoint),
    marks:resume?.marks??0,lights:new Set(resume?.lights??[]),rescued:resume?.rescued??false,marksMistake:false,
    checkpoint:Boolean(resume?.checkpoint),boss:stage.boss?bossAt(stage.boss,selections.length,map.arenaZ):null,
    cargo:map.delivery?{...map.delivery,dx:0,dz:0,done:resume?.delivered??false}:null,
    bossIndex:0,recoveries:new Set(),respawns:0,hits:0,finished:false,pause:false,emit
  }
  if(run.bridgeOpen&&map.devices?.bridge)map.platforms.push(map.devices.bridge)
  if(stage.hiddenBoss){
    const boss=run.boss
    boss.name=stage.bossTitle;boss.hp+=2+Math.floor(stage.bossRank/2);boss.health+=2+Math.floor(stage.bossRank/2)
    boss.attackInterval=Math.max(boss.windup+boss.activeTime+.85,boss.attackInterval-stage.bossRank*.1)
    boss.color=['#675383','#ac5974','#6689b8','#8454a3','#627462','#9d434a','#515cc4','#8a4a9f','#48346b','#398494','#677c3f'][stage.bossRank]
  }
  if(resume){
    run.time=resume.time??0
    run.players.forEach((player,i)=>{
      const info=resume.players?.[i]
      if(info){
        player.power=abilities[info.power]?info.power:'breeze'
        player.form=info.form==='block'&&(!map.mouthful||run.blockSmashed)?info.previousForm??null:info.form
        player.previousForm=info.previousForm
      }
    })
  }
  for(const player of run.players){
    if(map.copyPowers&&player.power!=='breeze'&&!map.copyPowers.includes(player.power))player.power='breeze'
  }
  return run
}

export function runSave(run){
  return {
    id:run.stage.id,delivered:run.cargo?.done,checkpoint:run.checkpoint,coins:run.coins,collected:[...run.collected],rescued:run.rescued,
    copyUnlocked:run.copyUnlocked,blockSmashed:run.blockSmashed,windKey:run.windKey,fan:run.fan,bridgeOpen:run.bridgeOpen,sealOpen:run.sealOpen,marks:run.marks,lights:[...run.lights],time:Math.floor(run.time),players:run.localParty.map((_,seat)=>{
      const p=run.players.find(member=>member.seat===seat&&!member.remote)
      return p?{power:p.power,form:p.form,previousForm:p.previousForm}:null
    })
  }
}

export function setRemotePlayers(run,seats){
  const leader=run.players[0]
  const roster=[leader]
  for(let seat=1;seat<=3;seat++){
    const remote=seats.includes(seat)
    if(!remote&&seat>=run.localParty.length)continue
    const existing=run.players.find(p=>p.seat===seat)
    if(existing&&Boolean(existing.remote)===remote){roster.push(existing);continue}
    const spot=recoverySpot(run,leader,leader)
    const character=heroAt(run.localParty[seat]??seat,spot,run.stage,'breeze')
    Object.assign(character,spot,{seat,remote,helper:!remote,stun:remote?1:0})
    roster.push(character)
  }
  run.players=roster
}

export const gatesOpen=run=>(!run.map.devices?.seal||run.sealOpen)&&(!run.map.devices?.bridge||run.bridgeOpen)&&(!run.map.mouthful||run.blockSmashed)&&(!run.map.copyLock||run.copyUnlocked)&&(!run.cargo||run.cargo.done)&&run.marks>=run.map.bells.length&&run.lights.size>=run.map.glow.length

export function courseGoal(run){
  const devices=run.map.devices
  if(devices?.fan&&!run.fan)return 'うちわを さがそう'
  if(devices?.bridge&&!run.bridgeOpen)return 'リーフの 竜巻を 風車へ'
  if(run.map.mouthful&&!run.blockSmashed){
    return run.players[0].form==='block'?'ブロックで かべを こわそう':'おおきな ブロックを ほおばろう'
  }
  if(devices?.key&&!run.windKey)return run.map.goal
  if(devices?.seal&&!run.sealOpen)return 'カギを もって とびらへ'
  if(run.cargo&&!run.cargo.done)return '荷物を はこぼう'
  if(run.lights.size<run.map.glow.length)return 'ひかり '+run.lights.size+'/'+run.map.glow.length
  if(run.marks<run.map.bells.length)return '仕掛け '+run.marks+'/'+run.map.bells.length
  if(run.map.copyLock&&!run.copyUnlocked&&run.players[0].z>=run.map.arenaZ-35){
    return copyLocks[run.map.copyLock.kind].label+'を うごかそう'
  }
  if(run.boss?.health&&run.checkpoint)return '番人に いどもう'
  if(devices?.bridge||devices?.seal||run.checkpoint)return 'ゴールへ すすもう'
  return run.map.goal??'ゴールへ すすもう'
}

export const recoveryTime=.48

function pose(p,kind,amount){
  p.reaction={kind,amount,age:0}
}

function burst(run,x,z,y,color,count=10,kind='spark'){
  for(let i=0;i<count;i++){
    const angle=i*2.39996
    if(kind==='smoke'){
      run.sparks.push({x:x+Math.cos(angle)*9,z:z+Math.sin(angle)*9,y:y+2,dx:Math.cos(angle)*46,dz:Math.sin(angle)*46,dy:26+(i%3)*9,life:.5+(i%3)*.13,color,kind})
    }else if(kind==='star'){
      run.sparks.push({x,z,y,dx:Math.cos(angle)*88,dz:Math.sin(angle)*88,dy:95+(i%3)*22,life:.55+(i%3)*.12,color,kind})
    }else{
      run.sparks.push({x,z,y,dx:Math.cos(angle)*103,dz:Math.sin(angle)*103,dy:75+i*4,life:.48+(i%3)*.11,color,kind})
    }
  }
}

function windTarget(run,p,range){
  const mark=run.map.bells[run.marks]
  const ahead=target=>{
    if(!target)return false
    const x=target.x-p.x,z=target.z-p.z,d=Math.hypot(x,z)
    return d<=range+32&&Math.abs((target.h??0)-p.y)<85&&x*p.dx+z*p.dz>=d*.78
  }
  // If the player is aiming at a bell or a crate, preserve the intentional shot.
  if(ahead(run.map.copyLock)||ahead(run.map.devices?.turbine)||ahead(mark)||(!run.cargo?.done&&ahead(run.cargo)))return null
  const targets=run.boss?.health&&gatesOpen(run)?[...run.enemies,run.boss]:run.enemies
  let best=null,score=Infinity
  for(const target of targets){
    const d=distance(p,target)
    const h=target.h??target.y??0
    if(!target.health||target.health<0||d>Math.min(360,range+44)||Math.abs(h-p.y)>144)continue
    const facing=((target.x-p.x)*p.dx+(target.z-p.z)*p.dz)/Math.max(d,1)
    const weight=d+(1-facing)*52
    if(weight<score){best=target;score=weight}
  }
  return best
}

function fire(run,p,held){
  if(p.form==='block'){
    slamBlock(run,p)
  }else{
    shootWind(run,p,held)
  }
  if(p!==run.players[0])return
  for(const helper of run.players.filter(member=>member.helper)){
    helper.dx=p.dx;helper.dz=p.dz
    shootWind(run,helper,0)
  }
}

function shootWind(run,p,held){
  const power=abilities[p.power]
  const upgrade=run.settings.upgrades[p.power]??0
  const charged=held>.29
  const range=power.range+(charged?85:0)+upgrade*(p.power==='echo'?75:45)
  const target=['spark','stone','vortex'].includes(p.power)?null:windTarget(run,p,range)
  const direction=target&&distance(p,target)>1
    ? {dx:(target.x-p.x)/distance(p,target),dz:(target.z-p.z)/distance(p,target)}
    : {dx:p.dx,dz:p.dz}
  const pulse=p.power==='spark',stone=p.power==='stone'
  run.projectiles.push({
    target,support:p.helper,sourceX:p.x,x:p.x+(target?0:p.dx*21),z:p.z+(target?0:p.dz*21),y:p.y+(stone?10:28),...direction,
    size:power.size*(charged?1.35:1)+(p.power==='vortex'?upgrade*13:0),damage:p.helper?1:power.damage+(charged?1:0)+(p.power==='stone'?upgrade:Math.min(1,upgrade)),
    left:pulse?.26:range,radius:pulse?24:undefined,range:power.range,kind:p.power,color:power.color,seen:new Set()
  })
  p.flash=.26;p.attackDirection=direction;p.cooldown=p.power==='fire'?.13:stone?.4:pulse?.43:charged?.3:.21
  pose(p,'attack',charged?.24:.16)
  burst(run,p.x,p.z,p.y+33,power.color,7,p.power)
  if(!p.helper&&p.hero===heroes[1]&&charged&&p.y<155){
    p.vy=Math.max(p.vy,225)
    for(const ally of run.players)if(ally!==p&&near(ally,p,105)){
      ally.vy=Math.max(ally.vy,165)
    }
  }
  if(!p.helper)run.emit('wind',charged?'かぜを ためて放った！':'')
}

function slamBlock(run,p){
  p.flash=.26;p.attackDirection={dx:p.dx,dz:p.dz};p.cooldown=.35
  pose(p,'attack',.23)
  const wall=run.map.mouthful?.wall
  if(wall&&!run.blockSmashed&&Math.abs(p.z-wall.z)<117&&Math.abs(p.x-wall.x)<wall.width/2&&Math.abs(p.y-wall.h)<105){
    run.blockSmashed=true
    p.blockRelease=.27
    burst(run,wall.x,wall.z,wall.h+43,'#f5c290',36,'stone')
    run.emit('clear','かべを こわした！');run.emit('save','')
  }else{
    burst(run,p.x,p.z,p.y+12,'#ffdfa4',14,'ring')
    run.emit('hit','')
  }
}

export function canMouthful(run,p){
  const item=run.map.mouthful?.item
  return Boolean(p===run.players[0]&&item&&!run.blockSmashed&&!run.inhale&&p.form!=='block'&&near(p,item,110))
}

function followHelpers(run,leader,dt){
  if(run.players.length===1)return
  const trail=run.followTrail
  const last=trail.at(-1)
  if(last&&distance(leader,last)>320)trail.length=0
  if(!trail.length){
    for(const gap of [88,44]){
      const x=leader.x-leader.dx*gap,z=leader.z-leader.dz*gap
      if(floorBelow(run,{x,z,y:leader.y})===leader.y)trail.push({x,y:leader.y,z,grounded:true})
    }
  }
  if(!last||!trail.length||distance(leader,last)>6||Math.abs(leader.y-last.y)>6){
    trail.push({x:leader.x,y:leader.y,z:leader.z,grounded:leader.grounded})
    if(trail.length>72)trail.shift()
  }
  for(const [index,p] of run.players.entries()){
    if(!p.helper)continue
    let target=trail.at(-1),gap=index*51
    for(let i=trail.length-2;i>=0&&gap>0;i--){
      gap-=distance(target,trail[i])
      target=trail[i]
    }
    const dx=target.x-p.x,dz=target.z-p.z,span=Math.hypot(dx,dz)
    p.cooldown=Math.max(0,p.cooldown-dt);p.flash=Math.max(0,p.flash-dt)
    if(p.reaction)p.reaction.age+=dt
    if(span>3&&p.flash<=0){p.dx=dx/span;p.dz=dz/span}
    const ease=span>280?1:Math.min(1,dt*15)
    p.x+=dx*ease;p.z+=dz*ease;p.y+=(target.y-p.y)*ease
    p.grounded=target.grounded;p.running=p.grounded&&span>9;p.moveSpeed=Math.min(span*15,315)
    p.floating=!p.grounded&&leader.floating
  }
}

function bossPoint(b,forward){
  return {x:b.origin.x+Math.sin(b.attackYaw)*forward,z:b.origin.z+Math.cos(b.attackYaw)*forward}
}

const bossPatterns={
  roll(b,t){
    const range=b.attackRange
    const point=bossPoint(b,range.length*t)
    b.x=bound(point.x,-365,365)
    b.z=bound(point.z,b.arenaZ+55,b.arenaZ+630)
    const trail={x:b.x,z:b.z,radius:range.radius}
    b.attackEffect=trail
    return p=>distance(p,trail)<=range.radius
  },
  crescent(b,t){
    const {length,width,depth}=b.attackRange
    const point=bossPoint(b,35+length*t)
    const halfWidth=width*(.47+.53*t)
    b.attackEffect={...point,width:halfWidth,depth}
    const dx=Math.sin(b.attackYaw),dz=Math.cos(b.attackYaw)
    return p=>{
      const x=p.x-point.x,z=p.z-point.z
      const side=x*dz-z*dx
      const forward=x*dx+z*dz
      return Math.abs(side)<=halfWidth&&Math.abs(forward+depth*(side/halfWidth)**2)<=depth
    }
  },
  sweep(b,t){
    const {radius,angle}=b.attackRange
    const active=t>.17&&t<.92
    b.attackEffect=active?{...b.origin,radius,angle}:null
    const dx=Math.sin(b.attackYaw),dz=Math.cos(b.attackYaw)
    return p=>{
      const x=p.x-b.origin.x,z=p.z-b.origin.z
      return active&&Math.hypot(x,z)<=radius&&Math.abs(Math.atan2(x*dz-z*dx,x*dx+z*dz))<=angle
    }
  },
  lightning(b,t){
    const active=t>=.18&&t<=.76
    b.attackEffect=active?{...b.target,radius:b.attackRange.radius}:null
    return p=>active&&distance(p,b.target)<=b.attackRange.radius
  },
  shockwave(b,t){
    const {radius,width}=b.attackRange
    const wave=radius*t
    b.attackEffect={...b.origin,radius:wave,width}
    return p=>Math.abs(distance(p,b.origin)-wave)<=width
  }
}

function advanceBoss(run,dt){
  const b=run.boss
  if(!b?.health||!gatesOpen(run))return
  const contenders=run.players.filter(p=>p.hp>0&&!p.helper&&!p.down&&!p.recovering&&p.z>=run.map.arenaZ)
  if(b.state==='rest'&&!contenders.length)return
  b.cooldown=Math.max(0,b.cooldown-dt)
  if(b.state==='rest'||b.state==='open'){
    if(b.patternType==='roll'&&b.returnFrom){
      b.phaseTime=Math.min(.6,b.phaseTime+dt)
      const t=b.phaseTime/.6
      b.x=b.returnFrom.x+(b.origin.x-b.returnFrom.x)*t
      b.z=b.returnFrom.z+(b.origin.z-b.returnFrom.z)*t
      if(t===1)b.returnFrom=null
    }
    b.state='open'
    if(b.cooldown>0||b.returnFrom)return
    const target=contenders.reduce((closest,p)=>!closest||distance(p,b)<distance(closest,b)?p:closest,null)
    if(!target||distance(target,b)>b.triggerDistance)return
    b.origin={x:b.x,z:b.z}
    b.target={x:target.x,z:target.z}
    if(distance(target,b)>1)b.attackYaw=Math.atan2(target.x-b.x,target.z-b.z)
    b.cooldown=Math.max(b.windup+b.activeTime+.65,b.attackInterval*(run.settings.easy?1.2:1)*(b.health<=b.hp/2?.88:1))
    b.state='aim';b.phaseTime=0;b.poseProgress=0;b.struck=new Set()
    run.emit('warn',b.name+' が身がまえた！')
    return
  }
  b.phaseTime+=dt
  if(b.state==='aim'){
    b.poseProgress=Math.min(1,b.phaseTime/b.windup)
    if(b.poseProgress<1)return
    b.state='attack';b.phaseTime=0
  }
  const t=b.poseProgress=Math.min(1,b.phaseTime/b.activeTime)
  const hits=bossPatterns[b.patternType](b,t)
  for(const p of contenders){
    if(p.y>b.attackRange.height||b.struck.has(p)||!hits(p))continue
    b.struck.add(p)
    hurt(run,p,b)
  }
  if(t<1)return
  if(b.patternType==='roll')b.returnFrom={x:b.x,z:b.z}
  b.state='open';b.phaseTime=0;b.poseProgress=0;b.attackEffect=null
}

function bossElevation(b){
  const height=b.patternType==='lightning'?105:b.patternType==='crescent'?67:0
  if(b.state==='aim')return height*Math.min(1,b.poseProgress*2.5)
  return b.state==='attack'?height:0
}

function hurt(run,p,origin){
  if(p.helper||p.stun>0||p.down||p.recovering>0)return
  if(p.guard){
    if(p.guardTime<.24){
      p.stun=.64
      run.emit('guard','かぜで はじいた！')
    }
    return
  }
  p.hp--;p.stun=1.05;run.hits++;pose(p,'hurt',-.25)
  p.vy=210
  const n=distance(p,origin)||1
  p.x+=38*(p.x-origin.x)/n;p.z+=38*(p.z-origin.z)/n
  burst(run,p.x,p.z,p.y+24,'#ffe27a',8,'star');burst(run,p.x,p.z,p.y+10,'#ffffff',4,'smoke')
  run.emit('hurt','')
  if(p.hp<=0){
    if(run.players.length>1&&run.players.some(other=>other!==p&&!other.helper&&other.hp>0)){
      p.down=3
      run.emit('hurt',p.hero.name+'に近づいて「たすける」！')
    }else resetPlayer(run,p,true)
  }
}

function recoverySpot(run,p,nearby){
  const origin=nearby??p.safeSpot??(run.checkpoint?run.map.checkpoint:run.map.start)
  const offset=(run.players.indexOf(p)-(run.players.length-1)/2)*54
  const preferred={x:origin.x+offset,z:origin.z}
  const support=run.map.platforms.filter(plate=>onPlate(preferred.x,preferred.z,plate))
    .sort((a,b)=>Math.abs(plateHeight(a,preferred.z)-(origin.y??0))-Math.abs(plateHeight(b,preferred.z)-(origin.y??0)))[0]
  if(support)return {...preferred,y:plateHeight(support,preferred.z)}
  if(nearby){
    const y=floorBelow(run,nearby)
    if(Number.isFinite(y))return {x:nearby.x,z:nearby.z,y}
    return recoverySpot(run,p)
  }
  const first=run.map.platforms[0]
  return {x:first.x+offset,z:first.z+first.d/2,y:first.h}
}

function resetPlayer(run,p,defeated=false){
  const spot=recoverySpot(run,p)
  Object.assign(p,{...spot,vy:0,grounded:true,airBoosts:0,stun:1.55,recovering:recoveryTime,shot:null,floating:false,returning:true,
    down:0,coyote:0,buffer:0,attack:false,charge:0,hp:defeated?5:Math.max(1,p.hp)})
  burst(run,spot.x,spot.z,spot.y+12,p.hero.wing,12,'ring')
  run.respawns++
  run.emit('hurt',p.safeSpot?'手前の あしばへ もどったよ':run.checkpoint?'しるしへ もどったよ':'いりぐちへ もどったよ')
}

const onPlate=(x,z,plate)=>Math.abs(x-plate.x)<=plate.w/2&&z>=plate.z&&z<=plate.z+plate.d
export function floorBelow(run,p){
  return run.map.platforms.reduce((highest,plate)=>{
    if(!onPlate(p.x,p.z,plate))return highest
    const h=plateHeight(plate,p.z)
    return h<=p.y+1?Math.max(highest,h):highest
  },-Infinity)
}

export const nearbySkillPost=(run,player)=>[run.map.skillPost,run.map.explorePost]
  .find(post=>post&&player.power!==post.kind&&near(player,post,112))

export function stageResident(run){
  return !run.stage.trial&&!run.stage.hiddenBoss&&(!run.stage.optional||run.map.zones)?run.map.friend:null
}

export function residentAction(run,player){
  const resident=stageResident(run)
  if(!resident||player.helper||player.down||player.recovering||
    distance(player,resident)>82||Math.abs(player.y-(resident.h??0))>42)return ''
  return run.rescued?'はなす':'たすける'
}

function talkToResident(run,player){
  const rescued=run.rescued
  run.rescued=true
  const clue=run.map.friend.tip??'道の さきに ゴールが あるよ。'
  const message=(rescued?'住民「':'住民「たすけてくれて ありがとう！ ')+clue+'」'
  run.residentSpeech={seat:player.seat,message,until:run.time+5}
  run.emit(rescued?'hint':'rescue',message)
  if(!rescued){
    const {x,z,h}=run.map.friend
    burst(run,x,z,h+24,'#f9de92',19)
    run.emit('save','')
  }
}

export const canHelp=(run,player)=>run.players.some(other=>other!==player&&other.down&&near(player,other,105))

function advanceHero(run,p,i,input,dt){
  if(p.reaction)p.reaction.age+=dt
  if(p.blockRelease>0){
    p.blockRelease=Math.max(0,p.blockRelease-dt)
    if(!p.blockRelease){p.form=p.previousForm??null;p.previousForm=null}
  }
  if(p.recovering>0){
    p.recovering=Math.max(0,p.recovering-dt)
    p.stun=Math.max(0,p.stun-dt)
    if(!p.recovering){p.returning=false;pose(p,'land',-.19)}
    return
  }
  if(p.down){
    p.down=Math.max(0,p.down-dt)
    const helper=run.players.find(other=>other!==p&&other.guard&&near(other,p,96))
    if(helper||!p.down){
      if(helper){p.hp=3;p.stun=1;run.emit('clear',p.hero.name+'を助けた！')}
      else resetPlayer(run,p,true)
      p.down=0
    }
    return
  }
  p.stun=Math.max(0,p.stun-dt);p.flash=Math.max(0,p.flash-dt)
  p.cooldown=Math.max(0,p.cooldown-dt)
  p.guardTime=input.guard?(p.guard?p.guardTime+dt:0):0
  if(input.guard&&!p.guard&&!p.grounded)p.vy=Math.min(p.vy,-40)
  p.guard=input.guard
  const size=length(input.x,input.z)
  if(size>.08){p.dx=input.x/size;p.dz=input.z/size}
  if(input.jump)p.buffer=.16
  else p.buffer=Math.max(0,p.buffer-dt)
  p.coyote=p.grounded?.13:Math.max(0,p.coyote-dt)
  if(p.buffer&&(p.coyote||p.airBoosts<airBoostLimit)){
    const groundJump=Boolean(p.coyote)
    if(groundJump){
      p.vy=p.form==='spring'?630:p.hero.jump
      p.airBoosts=0
    }else{
      p.vy=Math.min(360,Math.max(0,p.vy)+245)
      p.airBoosts++
    }
    p.coyote=0;p.grounded=false;p.buffer=0
    p.floatCeiling=p.y+(groundJump?(p.form==='sail'?184:127):76)
    pose(p,'jump',.23)
    burst(run,p.x,p.z,p.y+3,'#ffffff',6,'smoke')
    run.emit('jump','')
  }
  if(input.attack)p.charge+=dt
  if((p.attack&&!input.attack&&p.power!=='fire')||input.tap||(p.power==='fire'&&input.attack&&!p.cooldown)){
    const held=input.charged?.31:p.charge
    p.shot={held:Math.max(held,p.shot?.held??0),left:.22}
    p.charge=0
  }
  if(p.shot){
    if(!p.cooldown){fire(run,p,p.shot.held);p.shot=null}
    else if((p.shot.left-=dt)<=0)p.shot=null
  }
  p.attack=input.attack
  const oldY=p.y,oldZ=p.z,oldX=p.x
  const speed=(p.guard?.6:p.form==='block'?.86:1)*p.hero.speed
  p.x=bound(p.x+input.x/Math.max(1,size)*speed*dt,-770,770)
  p.z=bound(p.z+input.z/Math.max(1,size)*speed*dt,-205,run.map.finish.z+70)
  const bridgeLimit=run.map.devices?.bridgeLimit
  if(bridgeLimit!==undefined&&!run.bridgeOpen&&oldZ<=bridgeLimit)p.z=Math.min(p.z,bridgeLimit)
  const blockWall=run.map.mouthful?.wall
  if(blockWall&&!run.blockSmashed&&oldZ<=blockWall.z-21)p.z=Math.min(p.z,blockWall.z-21)
  const copyLock=run.map.copyLock
  if(copyLock&&!run.copyUnlocked&&oldZ<=copyLock.z-25)p.z=Math.min(p.z,copyLock.z-25)
  if(!gatesOpen(run)&&oldZ<=run.map.gateZ-27)p.z=Math.min(p.z,run.map.gateZ-27)
  if(run.map.walkable&&!run.map.platforms.some(plate=>onPlate(p.x,p.z,plate))){
    // The painted railing is solid in the walking courses.
    if(run.map.platforms.some(plate=>onPlate(oldX,p.z,plate)))p.x=oldX
    else if(run.map.platforms.some(plate=>onPlate(p.x,oldZ,plate)))p.z=oldZ
    else {p.x=oldX;p.z=oldZ}
  }
  // Raised ledges have solid sides. Walk up shallow steps and jump onto taller ones.
  for(const plate of run.map.platforms){
    if(!onPlate(p.x,p.z,plate))continue
    const h=plateHeight(plate,p.z)
    const staying=onPlate(oldX,oldZ,plate)
    if(plate.rise&&p.grounded&&Math.abs(p.y-h)<=38){
      p.y=h;p.vy=0
    }else if(!staying&&h>p.y){
      if(p.grounded&&h-p.y<=38){p.y=h;p.vy=0}
      else if(h-p.y>8){p.x=oldX;p.z=oldZ}
    }
  }
  const current=run.map.currents.some(w=>distance(p,w)<w.r)
  const floating=Boolean(input.holdJump&&!p.grounded)
  const easy=run.settings.easy
  const sailCourse=run.stage.slalom&&p.form==='sail'
  p.floating=floating
  if(floating&&!sailCourse&&p.y>=p.floatCeiling&&p.vy>0)p.vy=0
  const gravity=floating?(sailCourse&&p.vy>=0?1120:easy?130:195):1120
  p.vy-=gravity*dt
  if(floating){
    const descent=easy?64:p.form==='sail'?135:105
    p.vy=Math.max(-descent,p.vy)
  }
  const updraft=run.map.devices?.updraft
  if(updraft&&distance(p,updraft)<=updraft.r&&p.y>=updraft.h-12&&p.y<updraft.h+210){
    p.vy=Math.max(p.vy,360)
    p.floatCeiling=updraft.h+218
  }
  if(current&&p.y<230){
    p.vy=Math.max(p.vy,p.form==='sail'?150:86)
  }
  p.y+=p.vy*dt
  const surface=run.map.platforms.reduce((highest,plate)=>{
    if(!onPlate(p.x,p.z,plate))return highest
    const h=plateHeight(plate,p.z)
    return p.vy<=0&&Math.max(oldY,p.y-p.vy*dt)>=h-.8&&p.y<=h?Math.max(highest,h):highest
  },-Infinity)
  const wasGrounded=p.grounded
  const moving=size>.1
  if(wasGrounded&&moving&&!p.running&&(!p.reaction||p.reaction.age>.23))pose(p,'step',-.13)
  p.moveSpeed=Math.min(1,size)*speed
  p.running=wasGrounded&&moving
  if(p.running&&p.moveSpeed>205){
    p.trailT=(p.trailT??0)-dt
    if(p.trailT<=0){p.trailT=.09;burst(run,p.x-p.dx*14,p.z-p.dz*14,p.y+3,'#ffffff',1,'smoke')}
  }
  p.grounded=surface!==-Infinity
  if(p.grounded){
    if(!wasGrounded&&p.vy<-70){
      pose(p,'land',-Math.min(.29,-p.vy*.00065))
      burst(run,p.x,p.z,surface+3,'#ffffff',7,'smoke');burst(run,p.x,p.z,surface+12,'#ffe9a8',4,'star')
    }
    p.y=surface;p.vy=0;p.airBoosts=0;p.floatCeiling=undefined
    const plate=run.map.platforms.find(t=>onPlate(p.x,p.z,t)&&plateHeight(t,p.z)===surface)
    p.platform=plate?.motion?plate:null
    if(run.map.devices&&plate&&!plate.motion){
      const z=bound(p.z,plate.z+10,plate.z+plate.d-10)
      p.safeSpot={x:bound(p.x,plate.x-plate.w/2+12,plate.x+plate.w/2-12),z,y:plateHeight(plate,z)}
    }
  }
  if(p.y< -222){resetPlayer(run,p);return}

  for(let index=0;index<run.map.pickups.length;index++){
    const point=run.map.pickups[index]
    if(!run.collected.has(index)&&near(p,point,49)){
      run.collected.add(index);run.coins++
      burst(run,point.x,point.z,point.h+15,'#ffe3a4',9,'light')
      collect(run,p,'coin','',null,'✧')
    }
  }
  for(let index=0;index<run.map.recoveries.length;index++){
    const point=run.map.recoveries[index]
    if(!run.recoveries.has(index)&&p.hp<5&&near(p,point,52)){
      run.recoveries.add(index)
      for(const member of run.players)if(!member.down)member.hp=Math.min(5,member.hp+2)
      burst(run,point.x,point.z,point.h+15,'#aaf5bc',11)
      collect(run,p,'rescue','',null,'♥')
    }
  }
  for(let index=0;index<run.map.glow.length;index++){
    const point=run.map.glow[index]
    if(!run.lights.has(index)&&near(p,point,52)){
      run.lights.add(index)
      burst(run,point.x,point.z,point.h+15,'#ffe3a4')
      collect(run,p,'coin','',null,'✦')
    }
  }
  if(copyLock&&!run.copyUnlocked&&near(p,copyLock,110))hint(run,copyLocks[copyLock.kind].clue)
  if(input.interact&&residentAction(run,p)){
    talkToResident(run,p)
    return
  }
  const post=run.map.formPost
  if(post&&p.form!==post.form&&near(p,post,52)){
    p.form=post.form;burst(run,p.x,p.z,p.y+22,p.hero.wing,13,'ring');collect(run,p,'equip',post.form==='sail'?'かぜの ほ':'ばねの くつ',post.form);return
  }
  for(const spirit of run.spirits){
    if(spirit.life>0&&run.time>=(spirit.readyAt??0)&&near(p,spirit,48)){
      spirit.life=0
      if(p.power===spirit.kind)continue
      p.power=spirit.kind
      burst(run,p.x,p.z,p.y+27,abilities[p.power].color,18,p.power)
      collect(run,p,'equip',abilities[p.power].name,p.power);return
    }
  }
  if(input.interact&&canHelp(run,p)){
    const other=run.players.find(other=>other!==p&&other.down&&near(p,other,105))
    other.hp=3;other.down=0;other.stun=1
    run.emit('rescue',other.hero.name+'を助けた！')
    return
  }
  const skillPost=nearbySkillPost(run,p)
  const devices=run.map.devices
  if(devices){
    for(const [flag,label,icon] of [['windKey','かぜの カギ','⚿'],['fan','かぜの うちわ','✦']]){
      const point=flag==='windKey'?devices.key:devices.fan
      if(point&&!run[flag]&&distance(p,point)<43&&Math.abs(p.y-point.h)<28){
        run[flag]=true
        collect(run,p,'important',label,flag,icon)
        run.emit('save','')
        return
      }
    }
    if(devices.seal&&!run.sealOpen&&near(p,devices.seal,94)){
      if(run.windKey){
        run.sealOpen=true;run.emit('clear','かぜの カギで とびらが ひらいた！');run.emit('save','')
      }else hint(run,'カギが どこかの たかだいに ありそうだ…')
    }
    if(devices.turbine&&!run.bridgeOpen&&near(p,devices.turbine,105)){
      hint(run,!devices.fan||run.fan?'リーフスライムを たおして、竜巻を 風車に あてよう。':'風車を 回せる どうぐが ありそうだ…')
    }
  }
  if(input.interact&&canMouthful(run,p)){
    run.inhale={player:p,elapsed:0}
    run.emit('wind','')
    return
  }
  if(input.interact&&skillPost){
    p.power=skillPost.kind;burst(run,p.x,p.z,p.y+27,abilities[p.power].color,16,p.power);collect(run,p,'equip',abilities[p.power].name,p.power);return
  }
  if(!run.checkpoint&&p.z>=run.map.checkpoint.z+10&&p.grounded&&(!run.stage.trial||run.stage.slalom)){
    run.checkpoint=true
    for(const player of run.players)player.hp=Math.max(player.hp,3)
    run.emit('save','チェックポイント')
  }
  for(const w of run.map.hazards){
    if((run.time+w.offset)%2.9>2.02&&near(p,w,51)&&p.y<w.h+69)hurt(run,p,w)
  }
  if(gatesOpen(run)&&!run.boss?.health&&near(p,run.map.finish,72)){
    run.finished=true
    run.emit('clear',run.stage.trial?'腕試し クリア！':'コース クリア！')
  }
}

function hint(run,text){
  if(run.time<(run.nextHint??0))return
  run.nextHint=run.time+3.5
  run.emit('hint',text)
}

function advanceWind(run,dt){
  for(const bolt of run.projectiles){
    if(bolt.target?.health>0&&!bolt.seen.has(bolt.target)){
      const target=bolt.target
      const dx=target.x-bolt.x,dz=target.z-bolt.z
      const current=Math.atan2(bolt.dz,bolt.dx),desired=Math.atan2(dz,dx)
      const delta=Math.atan2(Math.sin(desired-current),Math.cos(desired-current))
      const angle=current+bound(delta,-14*dt,14*dt)
      bolt.dx=Math.cos(angle);bolt.dz=Math.sin(angle)
      bolt.y+=bound((target.h??target.y??0)+25-bolt.y,-200*dt,200*dt)
    }
    const pulse=bolt.kind==='spark'
    const velocity=(bolt.kind==='fire'?840:bolt.kind==='stone'?430:650)*dt
    if(pulse){
      bolt.left-=dt
      bolt.radius=24+(bolt.range-24)*(1-Math.max(0,bolt.left)/.26)
    }else{
      bolt.x+=bolt.dx*velocity;bolt.z+=bolt.dz*velocity;bolt.left-=velocity
    }
    const reach={...bolt,h:bolt.y}
    const hits=(target,extra)=>near(reach,target,pulse?bolt.radius:bolt.size+extra)
    for(const enemy of run.enemies){
      if(enemy.health<=0||bolt.seen.has(enemy)||!hits(enemy,20))continue
      bolt.seen.add(enemy)
      const shield=enemy.style==='guard'&&enemy.pose!=='strike'&&bolt.dz>.74&&bolt.kind!=='stone'
      enemy.health-=shield?Math.max(1,Math.ceil(bolt.damage*.6)):bolt.damage
      burst(run,enemy.x,enemy.z,enemy.h+27,bolt.color,8)
      run.emit('hit','')
      if(enemy.health<=0){
        if(enemy.respawn)enemy.returnAt=run.time+5
        run.spirits=run.spirits.filter(spirit=>spirit.enemy!==enemy.index)
        run.spirits.push({x:enemy.x,z:enemy.z,h:enemy.h,kind:enemy.kind,life:20,readyAt:run.time+.22,enemy:enemy.index})
      }
      if(bolt.kind==='fire'){burst(run,enemy.x,enemy.z,enemy.h+25,bolt.color,14,'fire');bolt.left=0;break}

    }
    if(bolt.kind==='fire'&&bolt.left<=0)continue
    const cargo=run.cargo
    if(!bolt.support&&cargo&&!cargo.done&&!bolt.seen.has(cargo)&&near(reach,cargo,bolt.size+42)){
      bolt.seen.add(cargo)
      const force=bolt.damage>1?360:248
      cargo.dx=bolt.dx*force
      cargo.dz=bolt.dz*force
      run.emit('hit','箱が うごいた！')
      burst(run,cargo.x,cargo.z,20,bolt.color,6)
    }
    const devices=run.map.devices
    if(!bolt.support&&devices?.turbine&&!run.bridgeOpen&&(!devices.fan||run.fan)&&hits(devices.turbine,28)&&(!devices.turbine.power||bolt.kind===devices.turbine.power)){
      run.bridgeOpen=true
      run.map.platforms.push(devices.bridge)
      burst(run,devices.turbine.x,devices.turbine.z,devices.turbine.h+38,bolt.color,16)
      run.emit('clear','風車が 回って はしが かかった！')
      run.emit('save','')
    }
    const lock=run.map.copyLock
    if(!bolt.support&&lock&&!run.copyUnlocked&&bolt.kind===lock.kind&&hits(lock,30)){
      run.copyUnlocked=true
      burst(run,lock.x,lock.z,lock.h+38,bolt.color,22,bolt.kind)
      run.emit('clear',copyLocks[lock.kind].opened);run.emit('save','')
    }
    const mark=run.map.bells[run.marks]
    if(!bolt.support&&mark&&near(reach,mark,bolt.size+32)){
      const matched=mark.kind==='wind'||mark.kind===bolt.kind
      if(matched&&!bolt.seen.has(mark)){
        bolt.seen.add(mark);run.marks++
        burst(run,mark.x,mark.z,mark.h+50,bolt.color,16)
        run.emit('coin',run.marks===run.map.bells.length?'仕掛けが ひらいた！':'風鈴 '+run.marks+' / '+run.map.bells.length)
      }else if(!matched&&!bolt.seen.has(mark)){
        bolt.seen.add(mark)
        run.emit('guard',abilities[mark.kind].name+'の印だ。近くで能力をさがそう')
      }
    }
    const boss=run.boss
    if(boss?.health&&boss.state!=='rest'&&gatesOpen(run)&&!bolt.seen.has(boss)&&hits(boss,52)){
      bolt.seen.add(boss)
      const armoured=(boss.key==='crab'&&Math.abs(bolt.sourceX-boss.x)<=85&&bolt.kind!=='stone')||
        (boss.key==='lantern'&&Math.abs(bolt.sourceX-boss.x)<=75&&bolt.kind!=='vortex')
      const exposed=boss.state==='open'||(boss.key==='moth'&&bolt.kind==='echo')
      const damage=exposed&&!armoured?bolt.damage:Math.max(1,Math.ceil(bolt.damage*.6))
      boss.health=Math.max(0,boss.health-damage)
      if(bolt.kind==='fire'){burst(run,boss.x,boss.z,boss.y+40,bolt.color,14,'fire');bolt.left=0}
      boss.hitAt=run.time
      burst(run,boss.x,boss.z,boss.y+48,bolt.color,18)
      run.emit('hit','')
      if(boss.health===0&&run.stage.id==='relay'&&run.bossIndex<4){
        run.bossIndex++
        run.boss=bossAt(Object.keys(wardens)[run.bossIndex],run.players.length,run.map.arenaZ)
        run.emit('change','つぎは '+run.boss.name+'！')
      }else if(!boss.health)run.emit('clear','道が ひらいた！')
    }
  }
  run.projectiles=run.projectiles.filter(b=>b.left>0)
}

function advanceCargo(run,dt){
  const cargo=run.cargo
  if(!cargo||cargo.done)return
  cargo.x+=cargo.dx*dt;cargo.z+=cargo.dz*dt
  cargo.dx*=Math.pow(.065,dt);cargo.dz*=Math.pow(.065,dt)
  if(!run.map.platforms.some(plate=>onPlate(cargo.x,cargo.z,plate))){
    Object.assign(cargo,{x:run.map.delivery.x,z:run.map.delivery.z,dx:0,dz:0})
    run.emit('hurt','箱が落ちたよ。元の場所から もういちど')
    return
  }
  if(distance(cargo,cargo.target)<60){
    cargo.done=true
    Object.assign(cargo,{x:cargo.target.x,z:cargo.target.z,dx:0,dz:0})
    run.emit('rescue','荷物が とどいた！')
    burst(run,cargo.x,cargo.z,40,'#ffe294',19)
  }
}

function advanceEnemy(run,enemy,dt){
  if(enemy.health<=0){
    if(!enemy.respawn||run.time<enemy.returnAt)return
    Object.assign(enemy,{x:enemy.startX,z:enemy.startZ,health:enemy.maxHealth,pose:'rest',clock:.8})
    burst(run,enemy.x,enemy.z,enemy.h+18,abilities[enemy.kind].color,10,'ring')
    return
  }
  const target=run.players.filter(p=>!p.helper&&p.hp>0&&!p.down&&!p.recovering)
    .sort((a,b)=>distance(a,enemy)-distance(b,enemy))[0]
  if(!target)return
  const reach=enemy.style==='drift'?220:170
  const close=near(target,enemy,reach)
  if(enemy.pose==='roam'){
    enemy.x=enemy.startX+Math.sin(run.time*(enemy.style==='drift'?2:3))*37
    enemy.z=enemy.startZ+Math.cos(run.time*2)*19
    if(close){
      enemy.pose='ready';enemy.clock=Math.max(.26,.76-enemy.rank*.062)
      const span=distance(target,enemy)||1
      enemy.aimX=(target.x-enemy.x)/span;enemy.aimZ=(target.z-enemy.z)/span
    }
  }else{
    enemy.clock-=dt
    if(enemy.pose==='ready'&&enemy.clock<=0){enemy.pose='strike';enemy.clock=.24+enemy.rank*.018}
    if(enemy.pose==='strike'){
      const speed=125+enemy.rank*23
      const x=enemy.x+enemy.aimX*speed*dt,z=enemy.z+enemy.aimZ*speed*dt
      if(run.map.platforms.some(plate=>plate.h===enemy.h&&onPlate(x,z,plate))){enemy.x=x;enemy.z=z}
      for(const p of run.players)if(near(p,enemy,enemy.style==='guard'?43:35))hurt(run,p,enemy)
      if(enemy.clock<=0){enemy.pose='rest';enemy.clock=Math.max(.22,.9-enemy.rank*.07)}
    }
    if(enemy.pose==='rest'&&enemy.clock<=0)enemy.pose='roam'
  }
}
export function advance(run,inputs,dt){
  if(run.finished||run.pause||run.pickup)return
  run.time+=dt
  for(const plate of run.map.platforms){
    if(!plate.motion)continue
    const motion=plate.motion
    const x=motion.x+Math.sin(run.time*1.15)*motion.side
    const h=motion.h+Math.sin(run.time*1.6)*motion.lift
    for(const p of run.players){
      if(p.grounded&&p.platform===plate){p.x+=x-plate.x;p.y+=h-plate.h}
    }
    plate.x=x;plate.h=h
  }
  advanceBoss(run,dt)
  if(run.boss){
    const height=bossElevation(run.boss)
    run.boss.y=Math.max(height,run.boss.y-260*dt)
  }
  const leader=run.players[0]
  if(run.inhale){
    run.inhale.elapsed+=dt
    if(run.inhale.elapsed>=.34){
      leader.previousForm=leader.form;leader.form='block';leader.cooldown=0;run.inhale=null
      collect(run,leader,'important','おおきな ブロック','block','▣')
      run.emit('save','')
      return
    }
  }else advanceHero(run,leader,0,inputs[0],dt)
  for(const [index,player] of run.players.entries()){
    if(run.pause||run.pickup)break
    if(player.remote)advanceHero(run,player,index,inputs[index]??{x:0,z:0},dt)
  }
  followHelpers(run,leader,dt)
  if(run.pickup)return
  run.enemies.forEach(enemy=>advanceEnemy(run,enemy,dt))
  advanceWind(run,dt)
  advanceCargo(run,dt)
  for(const spirit of run.spirits)spirit.life-=dt
  run.spirits=run.spirits.filter(spirit=>spirit.life>0)
  for(const particle of run.sparks){
    particle.x+=particle.dx*dt;particle.z+=particle.dz*dt;particle.y+=particle.dy*dt
    particle.dy-=(particle.kind==='smoke'?-38:particle.kind==='star'?150:240)*dt;particle.life-=dt
  }
  run.sparks=run.sparks.filter(p=>p.life>0)
}
