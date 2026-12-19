import {gourmetStages} from './gourmet-stages.js?v=49'
import {miniRecordLabel,recordMiniFrame} from './mini-records.js?v=43'
import {createRace,nextGourmetRace,raceFrame,raceTitle,tickRace} from './gourmet-race.js?v=49'
import {makeRaceView,raceControls} from './gourmet-view.js?v=55'
import {createMatch,difficulties,nextRound,press,quickFrame,tickMatch} from './quick-draw.js?v=36'
import {makeQuickStage,quickPlayerName,quickRoundLabel,quickScores,quickSignal,quickStrike,quickTags} from './quick-stage.js?v=38'
import {bomberFrame,bomberTitle,createBomber,pressBomber,tickBomber} from './bomber-rally.js?v=38'
import {bomberButton,bomberCounter,bomberHud,bomberResult,bomberSound,bomberStatus} from './bomber-view.js?v=48'
import {pauseMusic,playEffect,playMiniMusic,unlockSound} from './sound.js?v=49'

export function setupQuickMenu({room,showTitle,showGame,openRoom}){
  const $=id=>document.getElementById(id)
  const canvas=$('quick-canvas'),draw=makeQuickStage(canvas)
  const rules=$('quick-rules'),game=$('quick-match'),menu=$('quick-menu')
  const number=$('quick-people'),difficulty=$('quick-difficulty')
  const result=$('quick-result'), scores=$('quick-scores'), strike=$('quick-strike')
  const race=$('host-race'),raceUI=race.querySelector('.race-controls')
  const raceInput=raceControls(raceUI,()=>{},true)
  const renderRace=makeRaceView({canvas:race.querySelector('canvas'),hud:race.querySelector('.race-hud'),
    notice:race.querySelector('.race-notice'),controls:raceUI,scores})
  let active=false,variant='quick',match,lastPhase='',lastSignal='',lastSeats='',lastFrame,lastCountdown=-1,lastRaceEvent=0
  function humanSeats(){
    return [0,...room.seats().slice(0,Number(number.value)-1)]
  }
  function lobby(){
    playMiniMusic('menu')
    for(const game of ['quick','bomber','gourmet'])$(game+'-best').textContent=miniRecordLabel(game)
    match=null;lastFrame=null;race.hidden=true;raceUI.hidden=true;raceInput.reset();game.hidden=true;menu.hidden=false;result.hidden=true
  }
  const format=$('gourmet-format'),stageSelect=$('gourmet-stage')
  for(const stage of gourmetStages)stageSelect.add(new Option(stage.name+' '+stage.rating+' 約'+stage.seconds+'秒',stage.id))
  format.onchange=()=>$('gourmet-course-setting').hidden=format.value==='gp'
  function start(){
    const seats=humanSeats()
    const create=variant==='gourmet'?createRace:variant==='bomber'?createBomber:createMatch
    match=create({id:crypto.randomUUID(),seats,difficulty:difficulty.value,grandPrix:format.value==='gp',stageId:format.value==='gp'?0:Number(stageSelect.value),roundLimit:Number($('quick-round-limit').value),now:performance.now()})
    lastPhase='';lastSignal='';lastFrame=null;scores.hidden=false
    menu.hidden=true;game.hidden=false;result.hidden=true
    const gourmet=variant==='gourmet',bomber=variant==='bomber'
    race.hidden=!gourmet
    $('quick-duel').hidden=gourmet
    raceInput.reset()
    game.classList.toggle('bomber',bomber)
    $('quick-heading-title').textContent=bomber?bomberTitle:'しっぷう はやうち'
    $('quick-signal').classList.remove('cue')
    if(gourmet){lastFrame=raceFrame(match);renderRace(lastFrame,0)}
    else if(bomber)renderBomber(performance.now())
    else{
      const frame=quickFrame(match,performance.now())
      quickStrike(strike,frame,0)
      $('quick-round').textContent=quickRoundLabel(frame)
      $('quick-signal').textContent='かまえて…'
    }
    rules.hidden=true;$('quick-menu').hidden=true
    lastCountdown=-1;lastRaceEvent=0
    // Iaido (quick) keeps its original silent-tension presentation.
    if(variant==='quick')pauseMusic();else playMiniMusic(variant)
    playEffect('start')
    unlockSound()
  }
  function strikeNow(){
    if(!match)return
    if(variant==='bomber')pressBomber(match,0,performance.now())
    else if(variant==='quick')press(match,0,performance.now())
  }
  function updateLobby(){
    const seats=humanSeats()
    const label='空き枠：COM '+(4-seats.length)+'人'
    const connections=room.seats().map(seat=>seat+1+'P接続完了').join(' · ')
    const key=label+' · '+connections
    if(key!==lastSeats){
      lastSeats=key
      $('quick-rule-lineup').textContent=label
      $('quick-attendance').textContent='現在 '+(room.seats().length+1)+'人（最大4人）'
      $('quick-lineup').textContent=connections
      $('quick-lineup').hidden=!connections
    }
  }
  for(const [id,item] of Object.entries(difficulties))difficulty.add(new Option(item.label,id))
  difficulty.value='normal'
  $('open-quick').onclick=()=>{
    active=true;showGame();lobby()
  }
  $('quick-leave').onclick=()=>{
    active=false;lobby();showTitle()
  }
  function openRules(selected){
    variant=selected
    $('quick-rules-title').textContent={quick:'しっぷう はやうち',bomber:bomberTitle,gourmet:raceTitle}[variant]
    for(const option of ['quick','bomber','gourmet'])$(option+'-rules-copy').hidden=variant!==option
    $('gourmet-options').hidden=variant!=='gourmet'
    $('quick-round-setting').hidden=variant!=='quick'
    number.value=String(Math.max(1,room.seats().length+1))
    updateLobby();$('quick-menu').hidden=true;rules.hidden=false
  }
  $('quick-select').onclick=()=>openRules('quick')
  $('bomber-select').onclick=()=>openRules('bomber')
  $('gourmet-select').onclick=()=>openRules('gourmet')
  $('quick-connect').onclick=openRoom
  $('quick-close-rules').onclick=()=>{rules.hidden=true;$('quick-menu').hidden=false}
  $('quick-start').onclick=start
  $('quick-next').onclick=()=>{
    if(variant==='gourmet'){
      const next=nextGourmetRace(match,performance.now())
      if(next===match)return
      match=next;lastPhase='';result.hidden=true;raceInput.reset()
      for(const seat of room.seats())room.input(seat)
      lastFrame=raceFrame(match);renderRace(lastFrame,0)
    }else nextRound(match,performance.now(),[0,...room.seats()])
  }
  $('quick-retry').onclick=()=>{
    lobby();updateLobby();$('quick-menu').hidden=true;rules.hidden=false
  }
  $('quick-back-list').onclick=lobby
  const backMenu=$('quick-back-menu')
  backMenu.addEventListener('pointerdown',event=>event.stopPropagation())
  backMenu.onclick=()=>{raceInput.reset();lobby()}
  strike.addEventListener('pointerdown',event=>{
    if(event.button===0){event.preventDefault();strikeNow()}
  })
  strike.onclick=event=>{if(event.detail===0)strikeNow()}
  document.querySelector('.quick-field').addEventListener('pointerdown',event=>{if(event.button===0){event.preventDefault();strikeNow()}})
  document.addEventListener('keydown',event=>{
    if(!active||!match||variant==='gourmet'||event.repeat||!['Space','KeyX'].includes(event.code)||event.target.tagName==='BUTTON')return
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
      recordMiniFrame(frame,0)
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
      if(variant==='gourmet'){
        const connected=room.seats(),inputs={0:raceInput.state}
        for(const seat of connected)inputs[seat]=room.input(seat)
        tickRace(match,now,inputs,connected)
        raceInput.state.jump=raceInput.state.tap=false
        lastFrame=raceFrame(match)
        renderRace(lastFrame,0)
        if(lastFrame.phase==='countdown'&&lastFrame.countdown!==lastCountdown){
          lastCountdown=lastFrame.countdown
          if(lastCountdown>0)playEffect('count')
        }
        if(lastFrame.phase==='finished'&&lastPhase!=='finished'){
          recordMiniFrame(lastFrame,0)
          result.hidden=false
          $('quick-result-title').textContent='けっか発表 · 順位ボーナス＋たべもの＝合計'
          $('quick-next').hidden=!lastFrame.more
          $('quick-next').textContent='つぎの ステージへ！'
          $('quick-retry').hidden=lastFrame.more
        }
        lastPhase=lastFrame.phase
        return
      }
      if(variant==='bomber'){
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
          recordMiniFrame(frame,0)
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
