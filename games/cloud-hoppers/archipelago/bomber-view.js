import {bomberDanger,bomberTiming} from './bomber-rally.js?v=38'
import {quickPlayerName} from './quick-stage.js?v=38'
import {playEffect} from './sound.js?v=48'

export function bomberStatus(frame,seat){
  if(frame.phase==='finished')return '優勝！'
  const {event}=frame
  if(frame.phase==='blast')return quickPlayerName(event.seat,frame.players[event.seat].human)+' が だつらく！'
  if(event?.type==='just'&&event.age<650)return 'ジャスト！'
  if(event?.type==='early'&&event.seat===seat)return 'はやすぎ！'
  if(!frame.players[seat]?.alive)return 'おうえん中'
  if(frame.to===seat){
    const timing=bomberTiming(frame)
    if(timing==='just')return 'いまだ！'
    if(timing==='ready')return 'うちかえせる！'
    return 'じぶんが ねらわれ中！'
  }
  return quickPlayerName(frame.to,frame.players[frame.to].human)+' に むかっている'
}

export function bomberButton(button,frame,seat,pending=false){
  const player=frame.players[seat]
  const active=player?.alive&&player.human&&frame.phase==='rally'&&frame.to===seat&&
    !frame.attempted&&!pending&&frame.remaining>0
  const state=active?bomberTiming(frame):'closed'
  if(button.dataset.state!==state)button.dataset.state=state
  button.disabled=!active
  const label=player?.alive===false?'おうえん中':'うちかえす！'
  if(button.textContent!==label)button.textContent=label
}

export function bomberSound(frame,previous){
  if(frame.phase==='finished'&&previous?.phase!=='finished')playEffect('fanfare')
  else if(frame.event&&frame.event.id!==previous?.event?.id){
    const effect={just:'bomberJust',return:'bomberReturn',blast:'bomberBlast'}[frame.event.type]
    if(effect)playEffect(effect)
  }else if(frame.phase==='rally'&&bomberDanger(frame)>=2){
    const interval=bomberDanger(frame)===3?260:430
    const beat=Math.floor((frame.duration-frame.remaining)/interval)
    const lastBeat=previous?.token===frame.token
      ?Math.floor((previous.duration-previous.remaining)/interval):-1
    if(beat>lastBeat)playEffect('warn')
  }
}

export function bomberResult(frame){
  return quickPlayerName(frame.champion,frame.players[frame.champion].human)+' が優勝！ · 最長 '+frame.record+'ラリー'
}

export function bomberCounter(frame){
  if(frame.phase==='finished')return '最長 '+frame.record+'ラリー'
  return frame.rally+'ラリー · 残り'+frame.players.filter(p=>p.alive).length+'人'
}

export function bomberHud(element,frame,seat){
  const danger=bomberDanger(frame)
  const label=frame.phase==='finished'?'けっちゃく':frame.phase==='blast'?'ばくはつ！':
    ['通常 · ゆっくり','加速中！','高温 · かなり速い','超危険！'][danger]
  const target=frame.players[frame.to]
  const own=frame.phase==='rally'&&target.seat===seat&&target.human
  element.dataset.danger=String(frame.phase==='rally'?danger:0)
  element.dataset.own=String(own)
  const text=frame.phase==='rally'?label+'  →  '+(own?'じぶん！':quickPlayerName(target.seat,target.human)):label
  if(element.textContent!==text)element.textContent=text
}
