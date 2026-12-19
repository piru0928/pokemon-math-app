import {animals,stages} from './stages.mjs'
export const dt=1/60
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const map=stages[0].map
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
export function createWorld(levels){
  return {time:0,notice:'音の乱れで、森のアライグマがおびえている。川をこえて様子を見にいこう。',
    autoBattle:false,events:[],bridge:false,rock:true,reveal:0,wall:0,waterEnemy:0,teamReady:0,combo:0,notes:[],clear:false,
    boss:{...map.boss,hp:34,calm:0,marked:0,smoke:0,attack:0,stun:0,next:2,hit:false,atkCount:0,stunResist:0},
    players:animals.map((_,id)=>({id,x:100+(id%3)*27,y:265+Math.floor(id/3)*53,level:levels[id],
      hp:4+levels[id],ready:0,down:0,guard:0,dash:0,dx:1,dy:0,skillAt:-10,warp:0,hurt:0}))}
}
function notice(world,text){world.notice=text}
function ev(world,type,id){(world.events??=[]).push({type,id})}
function stunBoss(world,dur){
  const boss=world.boss,t=world.time
  if(t<boss.stunResist)dur*=.4
  boss.stun=Math.max(boss.stun,t+dur);boss.stunResist=t+dur+3
}
function revive(p,world){p.down=0;p.hp=4+p.level;if(world)ev(world,'revive',p.id)}
function damage(p,world){
  if(p.down||p.guard>world.time||p.hurt>world.time)return
  p.hp--;p.hurt=world.time+1;ev(world,'hurt',p.id)
  if(p.hp===0){p.down=world.time+10;ev(world,'down',p.id)}
}
function soothe(world,hits,calm){
  const boss=world.boss
  boss.hp=Math.max(0,boss.hp-hits)
  boss.calm=Math.min(100,boss.calm+calm)
  if(boss.calm>=100&&!world.calmDone){world.calmDone=true;ev(world,'calm');notice(world,'アライグマは おちついた！ 右の出口へいこう。')}
  else if(!boss.hp)notice(world,'アライグマが へたりこんだ。みんなの わざで おちつかせよう。')
}
export function skill(world,id){
  const p=world.players[id],t=world.time
  if(p.down||t<p.ready||world.clear)return
  p.ready=t+animals[id][3]*(1-(p.level-1)*.12)
  p.skillAt=t;ev(world,'skill',id)
  const boss=world.boss
  const rockTarget=id===3&&world.rock&&distance(p,map.rock)<130
  if(id===0||id===3||id===4){
    const target=rockTarget?map.rock:boss.calm<100&&distance(p,boss)<280?boss:null
    if(target){
      const d=distance(p,target)
      if(d>0){p.dx=(target.x-p.x)/d;p.dy=(target.y-p.y)/d}
    }
  }
  if(id===0&&distance(p,boss)<165&&boss.calm<100){
    boss.smoke=t+3;boss.attack=0;stunBoss(world,1.2);notice(world,'くさくさスモーク！ アライグマの 足がとまった！');soothe(world,0,1.5)
  }
  if(id===1){p.guard=t+1.5;world.wall=t+5;if(world.autoBattle)notice(world,'トゲトゲまんまるシールド！')}
  if(id===2&&distance(p,map.bridge)<155){
    if(!world.bridge)ev(world,'bridge',2);world.bridge=true;world.waterEnemy=t+4;notice(world,'じゃぶじゃぶダムビルド！ 渡れる橋が できた！')
  }
  if(id===2){
    let helped=false
    for(const ally of world.players){
      if(ally===p||distance(ally,p)>120)continue
      if(ally.down){revive(ally,world);helped=true}
      else if(ally.hp<4+ally.level){ally.hp++;helped=true}
    }
    if(helped)ev(world,'heal',2);if(helped&&world.autoBattle)notice(world,'じゃぶじゃぶダムビルド！ なかまを 回復！')
  }
  if(id===3){
    p.dash=t+.42
    if(distance(p,map.rock)<105&&world.rock){
      world.rock=false;ev(world,'rock',3);notice(world,'ひび割れ岩が くずれた！')
    }
    if(distance(p,boss)<110&&boss.calm<100){notice(world,'ぐるぐる甲羅アタック！');soothe(world,boss.stun>t?2:1,boss.marked>t||boss.smoke>t?2.2:1.2)}
  }
  if(id===4){
    world.reveal=t+8
    if(distance(p,boss)<245&&boss.calm<100){
      boss.marked=t+5;notice(world,'ピピッとエコーソナー！ じゃくてんが みえた！');soothe(world,1,1.5)
    }else notice(world,'ピピッとエコーソナー！ 隠れた足あととメモが見える！')
  }
}
function combo(world,seat,solo){
  const p=world.players[seat],t=world.time
  if(p.down||world.teamReady>t)return
  if(world.autoBattle&&distance(p,world.boss)>=175)return
  if(!world.players.some(q=>q!==p&&!q.down&&distance(q,p)<=135&&(solo||world.autoBattle||t-q.skillAt<=1.5)))return
  world.teamReady=t+15;world.combo=t+.75;ev(world,'combo',seat)
  if(world.boss.calm<100&&distance(p,world.boss)<175){
    stunBoss(world,2);world.boss.attack=0
    notice(world,'みんなでドッカン！なかよしスペシャル！')
    if(solo){
      for(const ally of world.players){
        if(ally!==p&&!ally.down&&distance(p,ally)<135)skill(world,ally.id)
      }
    }
    soothe(world,2,7)
  }
  else notice(world,'みんなでドッカン！なかよしスペシャル！')
}
function move(p,x,y,world){
  const nextX=clamp(x,25,map.width-25),nextY=clamp(y,75,map.height-30)
  const river=nextX>map.river.start&&nextX<map.river.end
  if(river&&p.id!==4&&!(world.bridge&&Math.abs(nextY-310)<42)&&!(world.wall>world.time&&Math.abs(nextY-250)<20))return
  if(nextX>=655&&nextX<=704&&world.rock)return
  const inThorns=p.x>765&&p.x<820&&Math.abs(p.y-315)<65
  if(!inThorns&&nextX>765&&nextX<820&&Math.abs(nextY-315)<65&&p.id!==4&&!(p.id===3&&p.dash>world.time)){
    if(p.id===world.leader)damage(p,world);return
  }
  p.x=nextX;p.y=nextY
}
function battleInput(world,p){
  const boss=world.boss,t=world.time,d=distance(p,boss)
  const urgent=world.players.find(ally=>ally!==p&&(ally.down||ally.hp<=2))
  const target=p.id===2&&urgent?urgent:boss
  const radius=[135,44,urgent?85:110,85,190][p.id]
  const range=distance(p,target)
  const side=p.y<boss.y?-1:1
  const retreat=target===boss&&d<radius-36&&p.id!==1&&p.id!==3
  // 仲間ごとにボスのまわりの持ち場を分けて、固まらないようにする
  const slotAngle=Math.PI+(p.id-2)*.62
  const slot=target===boss?{x:boss.x+Math.cos(slotAngle)*radius,y:boss.y+Math.sin(slotAngle)*radius*.82}:target
  const slotDist=distance(p,slot)
  let x=slotDist>16?slot.x-p.x:retreat?p.x-boss.x:0
  if(x<0&&p.x<=855&&slotDist<=16)x=0
  const y=slotDist>16?slot.y-p.y:retreat?(p.y-boss.y||side*20):0
  const skill=[
    d<160&&(boss.attack||boss.hp===0||boss.marked>t),
    d<95&&Boolean(boss.attack)&&boss.attack-t<.48,
    range<=120&&Boolean(urgent||world.players.some(ally=>ally!==p&&ally.hp<4+ally.level&&distance(p,ally)<120)),
    d<105&&(boss.stun>t||boss.marked>t||boss.hp===0),
    d<242
  ][p.id]
  return {x,y,skill:Boolean(skill)}
}
export function tick(world,inputs,leader,solo){
  world.time+=dt;world.leader=leader
  if(world.clear)return
  const t=world.time
  const lead=world.players[leader]
  if(world.boss.calm<100&&!world.autoBattle&&world.players.some(p=>p.x>=875&&inputs[p.id])){
    world.autoBattle=true;ev(world,'bossStart')
    world.notice='みんなで アライグマを おちつかせよう！'
  }
  if(world.boss.calm>=100)world.autoBattle=false
  for(const p of world.players){
    if(p.down){if(t>=p.down)revive(p,world);else continue}
    const input=world.autoBattle?battleInput(world,p):inputs[p.id]
    if(input?.revive!==undefined){
      const ally=world.players[input.revive]
      if(ally?.down&&distance(ally,p)<95)revive(ally,world)
    }
    if(input?.warp&&t>=p.warp){
      const group=world.players.filter(q=>q!==p&&!q.down)
      const anchor=group.reduce((best,q)=>!best||group.filter(a=>distance(a,q)<135).length>
        group.filter(a=>distance(a,best)<135).length?q:best,null)
      if(anchor){for(const [ox,oy] of [[-18,18],[18,18],[-18,-18],[18,-18],[0,34],[0,-34]]){const nx=anchor.x+ox,ny=anchor.y+oy;if(nx>430&&nx<570&&p.id!==4)continue;if(nx>=655&&nx<=704&&world.rock)continue;p.x=nx;p.y=ny;break}p.warp=t+4;ev(world,'warp',p.id)}
    }
    if(input?.skill&&t>=p.ready){skill(world,p.id);if(!solo||world.autoBattle)combo(world,p.id,false)}
    if(input?.combo&&solo)combo(world,p.id,true)
    let x=input?.x??0,y=input?.y??0
    if(!input&&p!==lead){
      // 個体ごとの隊形スロット（リーダーの向きに合わせて回転）へ向かう
      const slots=[[-74,-58],[-92,6],[-74,66],[-140,-34],[-140,44]]
      const [ox,oy]=slots[p.id]
      const fx=lead.dx||1,fy=lead.dy||0
      const tx=lead.x+ox*fx-oy*fy,ty=lead.y+ox*fy+oy*fx
      if(distance(p,{x:tx,y:ty})>20){x=tx-p.x;y=ty-p.y}
      if(world.bridge&&(p.x<430&&lead.x>570||p.x>570&&lead.x<430)){
        const fromLeft=p.x<430
        if(Math.abs(p.y-310)>22){x=(fromLeft?398:602)-p.x;y=310-p.y}
        else{x=(fromLeft?602:398)-p.x;y=310-p.y}
      }
    }
    const length=Math.hypot(x,y)
    if(length>.08&&p.dash<=t){p.dx=x/length;p.dy=y/length}
    const dash=p.dash>t
    const speed=(dash?320:animals[p.id][2])*(1+(p.level-1)*.08)
    if(dash||length>.08)move(p,p.x+p.dx*speed*dt,p.y+p.dy*speed*dt,world)
    for(const note of map.notes){
      if(world.notes.includes(note.id)||note.hidden&&world.reveal<t||distance(note,p)>=30)continue
      world.notes.push(note.id);ev(world,'note',p.id);notice(world,'生態メモ「'+note.title+'」を発見！')
    }
    if(world.boss.calm>=100&&distance(p,map.exit)<41&&!world.clear){world.clear=true;ev(world,'clear')}
  }
  // 分離：近すぎる仲間同士を押し合って重なりを防ぐ
  for(let i=0;i<world.players.length;i++)for(let j=i+1;j<world.players.length;j++){
    const a=world.players[i],b=world.players[j]
    if(a.down||b.down)continue
    const d=distance(a,b)
    if(d<58){
      const ux=d>0?(a.x-b.x)/d:1,uy=d>0?(a.y-b.y)/d:0,push=Math.min(1.8,(58-d)*.06)
      const wa=a.id===leader?.25:1,wb=b.id===leader?.25:1
      move(a,a.x+ux*push*wa,a.y+uy*push*wa,world)
      move(b,b.x-ux*push*wb,b.y-uy*push*wb,world)
    }
  }
  const boss=world.boss
  if(!boss.hp||boss.calm>=100||boss.stun>t)return
  const candidates=world.players.filter(p=>!p.down&&p.x>870).sort((a,b)=>distance(a,boss)-distance(b,boss))
  const target=candidates[boss.atkCount%3===2?Math.min(2,candidates.length-1):0]
  if(!target){boss.attack=0;return}
  if(!boss.attack&&t>boss.next){boss.atkCount++;ev(world,'bossWindup');boss.attack=t+(boss.hp>22?.82:boss.hp>11?.68:.55);boss.hit=false;boss.swiped=false;notice(world,'まえ足を かいた！ よこに よけよう')}
  if(boss.attack&&t>=boss.attack){if(!boss.swiped){boss.swiped=true;ev(world,'bossSwipe')}
    const d=distance(target,boss)
    if(d>1){
      boss.x=clamp(boss.x+(target.x-boss.x)/d*(boss.hp>11?215:275)*dt,892,1190)
      boss.y=clamp(boss.y+(target.y-boss.y)/d*(boss.hp>11?215:275)*dt,90,565)
    }
    if(!boss.hit&&d<54){
      boss.hit=true
      if(target.guard>t){ev(world,'reflect',target.id);stunBoss(world,1.5);boss.attack=0;boss.next=t+2;notice(world,'トゲトゲまんまるシールドで はねかえした！');soothe(world,1,3)}else damage(target,world)
    }
    if(boss.attack&&t>boss.attack+.45){boss.attack=0;boss.next=t+1.25}
  }
}

