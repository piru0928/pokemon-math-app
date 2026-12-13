import {createMatch,difficulties,nextRound,press,quickFrame,tickMatch} from './quick-draw.js?v=36'
import {makeQuickStage,quickPlayerName,quickRoundLabel,quickScores,quickSignal,quickStrike,quickTags} from './quick-stage.js?v=38'
import {bomberFrame,bomberTitle,createBomber,pressBomber,tickBomber} from './bomber-rally.js?v=38'
import {bomberButton,bomberCounter,bomberHud,bomberResult,bomberSound,bomberStatus} from './bomber-view.js?v=38'
import {pauseMusic,playEffect,unlockSound} from './sound.js?v=34'

export function setupQuickMenu({room,showTitle,showGame,openRoom}){
  const $=id=>document.getElementById(id)
  const canvas=$('quick-canvas'),draw=makeQuickStage(canvas)
  const rules=$('quick-rules'),game=$('quick-match'),menu=$('quick-menu')
  const number=$('quick-people'),difficulty=$('quick-difficulty')
  const result=$('quick-result'), scores=$('quick-scores'), strike=$('quick-strike')
  let active=false,bomber=false,match,lastPhase='',lastSignal='',lastSeats='',lastFrame
  function humanSeats(){
    return [0,...room.seats().slice(0,Number(number.value)-1)]
  }
  function lobby(){
    match=null;game.hidden=true;menu.hidden=false;result.hidden=true
  }
  function start(){
    const seats=humanSeats()
    const create=bomber?createBomber:createMatch
    match=create({id:crypto.randomUUID(),seats,difficulty:difficulty.value,roundLimit:Number($('quick-round-limit').value),now:performance.now()})
    lastPhase='';lastSignal='';lastFrame=null;scores.hidden=false
    menu.hidden=true;game.hidden=false;result.hidden=true
    game.classList.toggle('bomber',bomber)
    $('quick-heading-title').textContent=bomber?bomberTitle:'しっぷうの はやうち'
    $('quick-signal').classList.remove('cue')
    if(bomber)renderBomber(performance.now())
    else{
      const frame=quickFrame(match,performance.now())
      quickStrike(strike,frame,0)
      $('quick-round').textContent=quickRoundLabel(frame)
      $('quick-signal').textContent='かまえて…'
    }
    if(rules.open)rules.close()
    unlockSound()
  }
  function strikeNow(){
    if(!match)return
    if(bomber)pressBomber(match,0,performance.now())
    else press(match,0,performance.now())
  }
  function updateLobby(){
    const seats=humanSeats()
    const label='空き枠：COM '+(4-seats.length)+'人'
    const connections=room.seats().map(seat=>seat+1+'P接続完了').join(' · ')
    const key=label+' · '+connections
    if(key!==lastSeats){
      lastSeats=key
      $('quick-rule-lineup').textContent=label
      $('quick-lineup').textContent=connections
      $('quick-lineup').hidden=!connections
    }
  }
  for(const [id,item] of Object.entries(difficulties))difficulty.add(new Option(item.label,id))
  difficulty.value='normal'
  $('open-quick').onclick=()=>{
    active=true;pauseMusic();showGame();lobby()
  }
  $('quick-leave').onclick=()=>{
    active=false;lobby();showTitle()
  }
  function openRules(isBomber){
    bomber=isBomber
    $('quick-rules-title').textContent=bomber?bomberTitle:'しっぷうの はやうち'
    $('quick-rules-copy').hidden=bomber
    $('bomber-rules-copy').hidden=!bomber
    $('quick-round-setting').hidden=bomber
    number.value=String(Math.max(1,room.seats().length+1))
    updateLobby();rules.showModal()
  }
  $('quick-select').onclick=()=>openRules(false)
  $('bomber-select').onclick=()=>openRules(true)
  $('quick-connect').onclick=openRoom
  $('quick-close-rules').onclick=()=>rules.close()
  $('quick-start').onclick=start
  $('quick-next').onclick=()=>{
    nextRound(match,performance.now(),[0,...room.seats()])
  }
  $('quick-retry').onclick=()=>{
    lobby();updateLobby();rules.showModal()
  }
  $('quick-back-list').onclick=lobby
  strike.addEventListener('pointerdown',event=>{
    if(event.button===0){event.preventDefault();strikeNow()}
  })
  strike.onclick=event=>{if(event.detail===0)strikeNow()}
  document.addEventListener('keydown',event=>{
    if(!active||!match||event.repeat||!['Space','KeyX'].includes(event.code)||event.target.tagName==='BUTTON')return
    event.preventDefault();strikeNow()
  })
  function renderBomber(now){
    const frame=bomberFrame(match,now)
    bomberSound(frame,lastFrame)
    lastFrame=frame
    quickTags(frame,$('quick-tags'))
    bomberButton(strike,frame,0)
    bomberHud($('bomber-hud'),frame,0)
    const signal=bomberStatus(frame,0)
    if(signal!==lastSignal){
      lastSignal=signal
      $('quick-signal').textContent=signal
    }
    const counter=bomberCounter(frame)
    if($('quick-round').textContent!==counter)$('quick-round').textContent=counter
    if(frame.phase==='finished'&&lastPhase!=='finished'){
      result.hidden=false
      $('quick-result-title').textContent=bomberResult(frame)
      scores.hidden=true
      $('quick-next').hidden=true
      $('quick-retry').hidden=false
    }
    lastPhase=frame.phase
    draw(frame,now/1000,0)
  }
  return {
    active:()=>active,
    frame:()=>lastFrame??quickFrame(match,performance.now()),
    tick(now){
      if(!active)return
      if(!match){lastFrame=null;updateLobby();return}
      if(bomber){
        const connected=room.seats()
        for(const seat of connected){
          const mini=room.input(seat)?.mini
          if(Number.isFinite(mini?.reaction))pressBomber(match,seat,now,mini.token,mini.reaction)
        }
        tickBomber(match,now,connected)
        renderBomber(now)
        return
      }
      // Timestamp the cue on the frame it actually becomes visible.
      if(match.phase==='waiting'&&now>match.cueAt){
        const delay=now-match.cueAt
        match.cueAt=now;match.endAt+=delay
        for(const player of match.players)if(player.botAt!==null&&player.botAt>=now-delay)player.botAt+=delay
      }
      for(const seat of room.seats()){
        const input=room.input(seat)
        if(input?.mini)press(match,seat,now,input.mini.token,input.mini.reaction)
      }
      tickMatch(match,now)
      const frame=lastFrame=quickFrame(match,now)
      quickTags(frame,$('quick-tags'))
      quickStrike(strike,frame,0)
      const signal=quickSignal(frame,0)
      if(signal!==lastSignal){
        lastSignal=signal
        $('quick-signal').textContent=signal
        $('quick-signal').classList.toggle('cue',signal==='！')
      }
      if(frame.phase!==lastPhase){
        lastPhase=frame.phase
        $('quick-round').textContent=quickRoundLabel(frame)
        const showing=frame.phase==='result'||frame.phase==='finished'
        result.hidden=!showing
        if(frame.phase==='cue')playEffect('quickCue')
        if(frame.phase==='slash'&&frame.winner!==null)playEffect('quickSlash')
        if(frame.phase==='finished'&&frame.champion!==null)playEffect('clear')
        if(showing){
          quickScores(frame,scores)
          const winner=frame.phase==='finished'?frame.champion:frame.winner
          const winnerName=winner===null?'勝者なし':quickPlayerName(winner,frame.players[winner].human)
          $('quick-result-title').textContent=winner===null?winnerName:winnerName+(frame.phase==='finished'?' が優勝！':' の勝ち！')
          if(frame.finalPending){
            $('quick-result-title').textContent=frame.final?'勝者なし · 決勝を やりなおす':'同点！ 首位の メンバーで 決勝へ'
          }
          $('quick-next').textContent=frame.finalPending?(frame.final?'決勝を やりなおす':'決勝へ'):'つぎの ラウンド'
          $('quick-next').hidden=frame.phase==='finished'
          $('quick-retry').hidden=frame.phase!=='finished'
        }
      }
      draw(frame,now/1000)
    }
  }
}
