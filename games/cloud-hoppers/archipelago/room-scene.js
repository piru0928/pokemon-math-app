import {makeMap,stages,secretStages,trials} from './world.js?v=33'

const courses=new Map([...stages,...secretStages,...trials].map(stage=>[stage.id,stage]))
const point=({x,y,z,h,kind,life})=>({x,y,z,h,kind,life})

export function sceneFrame(run){
  if(!run||run.finished)return {mode:'waiting'}
  const flags={}
  for(const key of ['coins','marks','rescued','checkpoint','fan','windKey','sealOpen','bridgeOpen','blockSmashed','copyUnlocked']){
    flags[key]=run[key]
  }
  return {
    mode:run.pause?'paused':'playing',stage:run.stage.id,round:run.roomRound,time:run.time,flags,
    players:run.players.map(p=>({
      x:p.x,y:p.y,z:p.z,dx:p.dx,dz:p.dz,vy:p.vy,seat:p.seat,hero:p.hero,form:p.form,power:p.power,hp:p.hp,
      ground:p.grounded,running:p.running,floating:p.floating,moveSpeed:p.moveSpeed,
      helper:p.helper,down:p.down,stun:p.stun,guard:p.guard,charge:p.charge,flash:p.flash,
      returning:p.returning,recovering:p.recovering,reaction:p.reaction,attackDirection:p.attackDirection
    })),
    pickups:[...run.collected],recoveries:[...run.recoveries],lights:[...run.lights],
    moving:run.map.platforms.filter(p=>p.motion).map(p=>[p.x,p.h]),
    enemies:run.enemies.filter(enemy=>enemy.health>0).map(({x,z,h,kind,health,pose,style,aimX,aimZ})=>({x,z,h,kind,health,pose,style,aimX,aimZ})),
    spirits:run.spirits.map(point),
    projectiles:run.projectiles.slice(-32).map(({x,y,z,dx,dz,size,kind,color,radius})=>({x,y,z,dx,dz,size,kind,color,radius})),
    sparks:run.sparks.slice(-64).map(({x,y,z,kind,color,life})=>({x,y,z,kind,color,life})),
    boss:run.boss&&{
      ...point(run.boss),key:run.boss.key,shape:run.boss.shape,name:run.boss.name,
      color:run.boss.color,accent:run.boss.accent,health:run.boss.health,state:run.boss.state,
      poseProgress:run.boss.poseProgress,attackYaw:run.boss.attackYaw,patternType:run.boss.patternType,
      attackEffect:run.boss.attackEffect,target:run.boss.target,hitAt:run.boss.hitAt
    },
    cargo:run.cargo&&{x:run.cargo.x,z:run.cargo.z,done:run.cargo.done},
    pickup:run.pickup&&{seat:run.pickup.player.seat,elapsed:run.pickup.elapsed},
    residentSpeech:run.residentSpeech,
    inhale:run.inhale&&{elapsed:run.inhale.elapsed}
  }
}

export function readScene(frame,previous,settings){
  const stage=courses.get(frame?.stage)
  if(!stage||!['playing','paused'].includes(frame.mode)||!frame.flags)return null
  const groups=['players','moving','enemies','spirits','projectiles','sparks','pickups','recoveries','lights']
  if(groups.some(key=>!Array.isArray(frame[key]))||!frame.players.length||frame.players.length>4)return null
  const map=previous&&previous.roomRound===frame.round&&previous.stage===stage?previous.map:makeMap(stage)
  const bridge=map.devices?.bridge
  if(bridge&&frame.flags.bridgeOpen&&!map.platforms.includes(bridge))map.platforms.push(bridge)
  map.platforms.filter(p=>p.motion).forEach((p,i)=>{
    if(frame.moving[i])[p.x,p.h]=frame.moving[i]
  })
  const players=frame.players.map(({ground,...player})=>({...player,grounded:ground}))
  const pickupPlayer=players.find(p=>p.seat===frame.pickup?.seat)
  return {
    ...frame.flags,stage,map,settings,players,roomRound:frame.round,time:frame.time,
    collected:new Set(frame.pickups),recoveries:new Set(frame.recoveries),lights:new Set(frame.lights),
    boss:frame.boss,enemies:frame.enemies,spirits:frame.spirits,projectiles:frame.projectiles,sparks:frame.sparks,
    cargo:frame.cargo&&{...map.delivery,...frame.cargo},residentSpeech:frame.residentSpeech,inhale:frame.inhale,
    pickup:pickupPlayer?{player:pickupPlayer,elapsed:frame.pickup.elapsed}:null
  }
}
