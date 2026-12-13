import {returnWindow} from './bomber-rally.js?v=37'
import {quickPlayerName} from './quick-stage.js?v=37'
import {playEffect} from './sound.js?v=34'

export function bomberStatus(frame,seat){
  if(frame.phase==='finished')return '優勝！'
  const {event}=frame
  if(frame.phase==='blast')return quickPlayerName(event.seat,frame.players[event.seat].human)+' が だつらく！'
  if(event?.type==='just'&&event.age<650)return 'ジャスト！'
  if(event?.type==='early'&&event.seat===seat)return 'はやすぎ！'
  if(!frame.players[seat]?.alive)return 'おうえん中'
  if(frame.to===seat)return frame.remaining<=returnWindow?'いまだ！':'ばくだんが くる！'
  return quickPlayerName(frame.to,frame.players[frame.to].human)+' に むかっている'
}

export function bomberButton(button,frame,seat,pending=false){
  const player=frame.players[seat]
  const active=player?.alive&&player.human&&frame.phase==='rally'&&frame.to===seat&&
    !frame.attempted&&!pending&&frame.remaining>0
  const state=active?(frame.remaining<=returnWindow?'ready':'waiting'):'closed'
  if(button.dataset.state!==state)button.dataset.state=state
  button.disabled=!active
  const label=player?.alive===false?'おうえん中':'うちかえす！'
  if(button.textContent!==label)button.textContent=label
}

export function bomberSound(frame,previous){
  if(frame.phase==='finished'&&previous?.phase!=='finished')playEffect('clear')
  else if(frame.event&&frame.event.id!==previous?.event?.id){
    const effect={just:'quickSlash',return:'quickCue',blast:'hit'}[frame.event.type]
    if(effect)playEffect(effect)
  }
}

export function bomberResult(frame){
  return quickPlayerName(frame.champion,frame.players[frame.champion].human)+' が優勝！ · 最長 '+frame.record+'ラリー'
}

export function bomberCounter(frame){
  if(frame.phase==='finished')return '最長 '+frame.record+'ラリー'
  return frame.rally+'ラリー · 残り'+frame.players.filter(p=>p.alive).length+'人'
}
