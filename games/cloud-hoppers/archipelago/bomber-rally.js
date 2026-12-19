export const bomberTitle='ぽんぽん ボンバーラリー'
export const returnWindow=300
export const justWindow=105
const guestGrace=160
const bots={
  easy:{limit:5,miss:.84,just:.04},
  normal:{limit:10,miss:.64,just:.13},
  hard:{limit:16,miss:.36,just:.32},
  expert:{limit:23,miss:.23,just:.78}
}

function launch(match,now,from){
  const choices=match.players.filter(p=>p.alive&&p.seat!==from)
  const target=choices[Math.floor(match.random()*choices.length)]
  const duration=from===null?1550:Math.max(460,1450-match.speed*46)
  const arrive=now+duration
  match.flight={
    from,to:target.seat,start:now,arrive,attempted:false,
    token:match.id+':'+(++match.sequence),botAt:null
  }
  if(target.human)return
  const bot=bots[match.difficulty]
  const pressure=Math.max(0,match.rally-bot.limit)
  const miss=match.rally<bot.limit?.015:Math.min(.94,bot.miss+pressure*.035)
  if(match.random()<miss)return
  const just=match.random()<bot.just
  match.flight.botAt=arrive-(just?45+match.random()*45:140+match.random()*120)
}

export function createBomber({id,seats,difficulty,now,random=Math.random}){
  const match={
    id,random,difficulty:bots[difficulty]?difficulty:'normal',
    players:[0,1,2,3].map(seat=>({seat,human:seats.includes(seat),alive:true})),
    phase:'rally',sequence:0,speed:0,rally:0,record:0,event:null,champion:null
  }
  launch(match,now,null)
  return match
}

function returned(match,seat,now,remaining){
  const just=remaining<=justWindow
  match.rally++
  match.record=Math.max(match.rally,match.record)
  match.speed+=just?2:1
  match.event={id:match.sequence,type:just?'just':'return',seat,at:now}
  launch(match,now,seat)
}

export function pressBomber(match,seat,now,token,shownRemaining){
  const flight=match.flight
  const remaining=flight.arrive-now
  if(match.phase!=='rally'||flight.to!==seat||!match.players[seat].human||
    !match.players[seat].alive||flight.attempted||remaining<(shownRemaining===undefined?0:-guestGrace)||
    (token!==undefined&&token!==flight.token))return false

  // Guests time their own displayed bomb. A bounded correction absorbs transit delay.
  const timing=shownRemaining===undefined?remaining:Math.max(0,remaining,Math.min(shownRemaining,remaining+220))
  flight.attempted=true
  if(timing>returnWindow){
    match.event={id:flight.token,type:'early',seat,at:now}
    return false
  }
  returned(match,seat,now,timing)
  return true
}

export function tickBomber(match,now,connected){
  for(const player of match.players){
    if(player.seat===0||!player.human||connected.includes(player.seat))continue
    player.human=false
    if(match.phase==='rally'&&match.flight.to===player.seat&&!match.flight.attempted){
      match.flight.botAt=Math.max(now,match.flight.arrive-180)
    }
  }
  const flight=match.flight
  if(match.phase==='rally'){
    if(flight.botAt!==null&&now>=flight.botAt&&flight.botAt<=flight.arrive){
      returned(match,flight.to,now,flight.arrive-flight.botAt)
    }else if(now>=flight.arrive+(match.players[flight.to].human&&flight.to!==0&&!flight.attempted?guestGrace:0)){
      match.players[flight.to].alive=false
      match.event={id:match.sequence,type:'blast',seat:flight.to,at:now}
      match.phase='blast'
    }
  }else if(match.phase==='blast'&&now-match.event.at>=1100){
    const survivors=match.players.filter(p=>p.alive)
    if(survivors.length===1){
      match.champion=survivors[0].seat
      match.phase='finished'
    }else{
      match.phase='rally'
      match.speed=0
      match.rally=0
      launch(match,now,null)
    }
  }
}

export function bomberFrame(match,now){
  const {flight,event}=match
  return {
    mode:'quick',variant:'bomber',phase:match.phase,champion:match.champion,
    players:match.players,token:flight.token,from:flight.from,to:flight.to,attempted:flight.attempted,
    duration:flight.arrive-flight.start,remaining:Math.max(0,flight.arrive-now),
    rally:match.rally,speed:match.speed,record:match.record,
    event:event?{...event,age:now-event.at}:null
  }
}

export function bomberTiming(frame){
  if(frame.phase!=='rally'||frame.attempted||frame.remaining<=0)return 'closed'
  if(frame.remaining<=justWindow)return 'just'
  return frame.remaining<=returnWindow?'ready':'waiting'
}

export function bomberDanger(frame){
  if(frame.speed>=12||frame.rally>=10)return 3
  if(frame.speed>=6||frame.rally>=5)return 2
  return frame.speed>0?1:0
}
