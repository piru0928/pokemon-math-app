export const difficulties={
  easy:{label:'かんたん',min:550,max:750},
  normal:{label:'ふつう',min:350,max:480},
  hard:{label:'むずかしい',min:240,max:320},
  expert:{label:'おに',min:170,max:220}
}
const responseWindow=1700
const durations={slash:720}
const between=(random,min,max)=>min+(max-min)*random()

function startRound(match,now,connected){
  match.round++
  match.token=match.id+':'+match.round
  match.phase='waiting'
  match.waitAt=now
  match.cueAt=now+between(match.random,2000,6000)
  match.feintAt=now+between(match.random,450,match.cueAt-now-380)
  match.endAt=match.cueAt+responseWindow
  match.winner=null
  for(const player of match.players){
    player.human=match.seats.includes(player.seat)&&connected.includes(player.seat)
    player.reaction=null
    player.foul=false
    player.botAt=null
    if(!player.human){
      const {min,max}=difficulties[match.difficulty]
      const fooled=match.difficulty==='expert'&&match.random()<.09
      player.botAt=fooled?match.feintAt+100:match.cueAt+between(match.random,min,max)
    }
  }
}

export function createMatch({id,seats,difficulty,now,random=Math.random}){
  const match={
    id,seats,difficulty,random,round:0,
    players:[0,1,2,3].map(seat=>({seat,wins:0,best:Infinity})),
    champion:null
  }
  startRound(match,now,seats)
  return match
}

export function press(match,seat,now,token=match.token,reaction=undefined){
  if(!match||token!==match.token||!['waiting','cue'].includes(match.phase)||now>=match.endAt)return false
  const player=match.players[seat]
  if(!player||!player.human||player.foul||player.reaction!==null)return false
  if(match.phase==='waiting'||now<match.cueAt||reaction===null){
    player.foul=true
  }else if(reaction===undefined){
    player.reaction=now-match.cueAt
  }else if(Number.isFinite(reaction)&&reaction>=0&&reaction<=responseWindow){
    // The guest measures its own visible cue. Never allow a future reaction.
    player.reaction=Math.min(reaction,now-match.cueAt)
  }else return false
  return true
}

export function tickMatch(match,now){
  if(!match)return
  if(match.phase==='waiting'||match.phase==='cue'){
    if(now>=match.cueAt)match.phase='cue'
    for(const player of match.players){
      if(player.botAt===null||now<player.botAt)continue
      if(player.botAt<match.cueAt)player.foul=true
      else player.reaction=player.botAt-match.cueAt
      player.botAt=null
    }
    if(match.phase==='cue'&&(now>=match.endAt||match.players.every(p=>p.foul||p.reaction!==null))){
      const winner=match.players.filter(p=>p.reaction!==null).sort((a,b)=>a.reaction-b.reaction||a.seat-b.seat)[0]
      if(winner){
        match.winner=winner.seat
        winner.wins++
        winner.best=Math.min(winner.best,winner.reaction)
      }
      match.phase='slash';match.slashAt=now
    }
  }else if(match.phase==='slash'&&now>=match.slashAt+durations.slash){
    if(match.round<3)match.phase='result'
    else{
      match.phase='finished'
      const ranking=match.players.slice().sort((a,b)=>b.wins-a.wins||a.best-b.best)
      match.champion=ranking[0].wins?ranking[0].seat:null
    }
  }
}

export function nextRound(match,now,connected){
  if(match?.phase==='result')startRound(match,now,connected)
}

export function quickFrame(match,now){
  if(!match)return {mode:'quick-lobby'}
  return {
    mode:'quick',round:match.round,token:match.token,phase:match.phase,winner:match.winner,champion:match.champion,
    feint:match.phase==='waiting'&&now>=match.feintAt&&now<match.feintAt+420,
    slash:match.phase==='slash'?Math.min(1,(now-match.slashAt)/durations.slash):0,
    players:match.players.map(({seat,human,wins,foul,reaction})=>({seat,human,wins,foul,reaction}))
  }
}
