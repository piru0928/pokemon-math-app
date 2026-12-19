import {spinCooldown} from './gourmet-race.js?v=49'
import {gourmetStages} from './gourmet-stages.js?v=49'
import {makeGourmetCourse} from './gourmet-course.js?v=49'
import {makeQuickStage,quickPlayerName} from './quick-stage.js?v=38'
import {playEffect} from './sound.js?v=49'

export const raceIdle=()=>({x:0,z:0,holdJump:false,jump:false,tap:false})

export function raceControls(root,send,keyboard=false){
  const state=raceIdle(), keys=new Set(), stick=root.querySelector('.race-stick')
  const knob=stick.firstElementChild
  let held
  function updateStick(event){
    const box=stick.getBoundingClientRect()
    const x=(event.clientX-box.left-box.width/2)/(box.width*.34)
    const z=-(event.clientY-box.top-box.height/2)/(box.height*.34)
    const length=Math.max(1,Math.hypot(x,z))
    state.x=x/length;state.z=z/length
    knob.style.transform='translate('+state.x*26+'px,'+(-state.z*26)+'px)'
    send(state)
  }
  stick.onpointerdown=event=>{
    event.preventDefault()
    if(held!==undefined)return
    held=event.pointerId;stick.setPointerCapture(held);updateStick(event)
  }
  stick.onpointermove=event=>{if(event.pointerId===held)updateStick(event)}
  stick.onlostpointercapture=event=>{
    if(event.pointerId!==held)return
    held=undefined;state.x=state.z=0;knob.style.transform='';send(state)
  }
  const jump=root.querySelector('[data-race-jump]'),wind=root.querySelector('[data-race-wind]')
  const lift=()=>{state.holdJump=state.jump=true;send(state)}
  const release=()=>{state.holdJump=false;send(state)}
  const gust=()=>{state.tap=true;send(state)}
  jump.onpointerdown=e=>{e.preventDefault();jump.setPointerCapture(e.pointerId);lift()}
  jump.onlostpointercapture=release
  wind.onpointerdown=e=>{e.preventDefault();gust()}
  jump.onclick=e=>{if(!e.detail){lift();release()}}
  // 画面のどこでも: ドラッグ=移動 / タップ=ジャンプ / フリック=くるっ
  const field=(root.closest('.race-panel')||document).querySelector('.race-field');let dragId,dragX=0,dragY=0,dragT=0,moved=0
  field.addEventListener('pointerdown',e=>{if(dragId!==undefined||e.target.closest('button'))return;dragId=e.pointerId;dragX=e.clientX;dragY=e.clientY;dragT=performance.now();moved=0;field.setPointerCapture(dragId)})
  field.addEventListener('pointermove',e=>{if(e.pointerId!==dragId)return;const dx=e.clientX-dragX,dy=e.clientY-dragY;moved=Math.max(moved,Math.hypot(dx,dy));const l=Math.max(1,Math.hypot(dx,dy)/55);state.x=dx/55/l;state.z=-dy/55/l;knob.style.transform='translate('+state.x*26+'px,'+(-state.z*26)+'px)';send(state)})
  const endDrag=e=>{if(e.pointerId!==dragId)return;dragId=undefined;const dt=performance.now()-dragT;state.x=state.z=0;knob.style.transform='';send(state);if(moved<14&&dt<300){lift();setTimeout(release,140)}else if(moved>70&&dt<280)gust()}
  field.addEventListener('pointerup',endDrag);field.addEventListener('pointercancel',endDrag)
  wind.onclick=e=>{if(!e.detail)gust()}
  function key(event){
    if(!keyboard||root.hidden||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyX'].includes(event.code))return
    if(event.type==='keydown'&&event.target.closest('button')&&['Space','KeyX'].includes(event.code))return
    event.preventDefault()
    if(event.type==='keydown'){
      if(keys.has(event.code))return
      keys.add(event.code)
    }else keys.delete(event.code)
    state.x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
    state.z=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
    if(event.code==='Space'){if(event.type==='keydown')lift();else release()}
    if(event.code==='KeyX'&&event.type==='keydown')gust()
    send(state)
  }
  document.addEventListener('keydown',key)
  document.addEventListener('keyup',key)
  function reset(){
    keys.clear();held=undefined;knob.style.transform=''
    Object.assign(state,raceIdle())
    send(state)
  }
  addEventListener('blur',reset)
  return {state,reset}
}

const colors=['#ee78aa','#64b8ee','#d18df1','#7edaaa']
const label=p=>quickPlayerName(p.seat,p.human)
const timeText=ms=>(ms/1000).toFixed(2)+'秒'

function progressBar(bar){
  const markers=colors.map((color,seat)=>{
    const dot=document.createElement('span')
    dot.style.setProperty('--runner',color)
    dot.textContent=String(seat+1)
    bar.append(dot)
    return dot
  })
  return (frame,seat)=>{
    const {finish}=gourmetStages[frame.stageId]
    bar.hidden=frame.phase==='finished'
    for(const p of frame.players){
      const dot=markers[p.seat]
      dot.classList.toggle('own',p.seat===seat)
      const group=frame.players.filter(other=>Math.abs(other.z-p.z)<100)
      const index=group.indexOf(p)
      const fan=(index-(group.length-1)/2)*7
      dot.style.setProperty('--fan',fan+'px')
      dot.style.setProperty('--stack',group.length>1&&index%2?'4px':'0px')
      dot.style.setProperty('--progress',Math.max(0,Math.min(100,p.z/finish*100))+'%')
      dot.title=label(p)+' · '+p.rank+'位'
    }
  }
}

export function makeRaceView({canvas,hud,notice,controls,scores}){
  const draw=makeGourmetCourse(canvas)
  const progress=progressBar(canvas.parentElement.querySelector('.race-progress-track'))
  const celebrate=makeQuickStage(canvas)
  const heard=new Map()
  const countdownEl=document.createElement('div')
  countdownEl.className='race-countdown';countdownEl.hidden=true
  countdownEl.setAttribute('aria-live','polite')
  canvas.parentElement.append(countdownEl)
  let token,phase,lastDraw=0,lastWind=null,finishedAt=0,tally=-1,lastCount=null,goUntil=0,lastCrackle=0
  const positions=new Map()
  const heading=canvas.closest(".race-panel").querySelector(".race-stage-name")
  const cumulative=canvas.closest(".race-panel").querySelector(".race-standings")
  const action=controls.querySelector('[data-race-wind]')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  return (frame,seat)=>{
    if(token!==frame.token){token=frame.token;phase=null;heard.clear();positions.clear();lastWind=null;lastCount=null;goUntil=0}
    const stage=gourmetStages[frame.stageId]
    const {finish,limit:timeLimit}=stage
    setText(heading,(frame.grandPrix?(stage.id+1)+'/3 · ':'')+stage.name)
    const own=frame.players[seat]
    const finished=frame.phase==='finished'
    const winner=finished?frame.players[(frame.grandPrix?frame.standings:frame.results)[0]]:null
    cumulative.hidden=!finished||!frame.grandPrix
    progress(frame,seat)
    controls.hidden=finished||!own.human||own.time!==null
    if(!finished){
      action.disabled=own.cooldown>0||own.tornado||own.recovery>0||frame.phase!=='running'
      action.style.setProperty('--charge',(1-own.cooldown/spinCooldown)*100+'%')
      action.classList.toggle('super-ready',own.balloon)
      setText(action,own.tornado?'スーパー竜巻！':own.balloon?'スーパー竜巻':'くるっ')
    }
    setText(hud,finished?(frame.grandPrix?'累計 ':'総合 ') + ((frame.grandPrix?frame.standings:frame.results).indexOf(seat)+1)+'位 · '+frame.totals[seat]+'pt':own.rank+'位 · '+Math.floor(own.z/finish*100)+'% · '+own.food+'pt · あと'+Math.ceil((timeLimit-frame.elapsed)/1000)+'秒')
    const mostRecent=[...frame.players].filter(p=>p.finishRank!==null).sort((a,b)=>b.finishRank-a.finishRank)[0]
    if(!finished)setText(notice,frame.phase==='countdown'?'よーい…':
      frame.elapsed<850?'スタート！':
      own.shock>0?'ビリビリ！ しびれて うごけない！':mostRecent?label(mostRecent)+' ゴール！ '+timeText(mostRecent.time)+' / ＋'+mostRecent.bonus+'pt':
      own.event?.type==='fall'&&frame.elapsed-own.event.at<1300?'もう一度「ふわっ」で わたろう！':
      own.tornado?'スーパー竜巻！':
      own.event?.type==='spin-hit'&&frame.elapsed-own.event.at<900?(own.event.lost?'スピン！ −'+own.event.lost+'pt':'スピン！'):
      own.event?.type==='balloon'&&frame.elapsed-own.event.at<1100?'スーパー竜巻をゲット！':
      own.boost?'ダッシュ！':
      own.event?.type==='bump'&&frame.elapsed-own.event.at<750?'ぶつかった！':'')
    if(frame.phase==='countdown'){
      const value=String(Math.max(1,frame.countdown))
      if(lastCount!==value){
        lastCount=value;playEffect('count')
        countdownEl.textContent=value
        countdownEl.classList.remove('pop');void countdownEl.offsetWidth
        countdownEl.classList.add('pop')
      }
      countdownEl.hidden=false
    }else if(frame.phase==='running'&&frame.elapsed<1150){
      if(lastCount!=='GO!'){
        lastCount='GO!';countdownEl.textContent='GO!'
        countdownEl.classList.remove('pop');void countdownEl.offsetWidth
        countdownEl.classList.add('pop','go')
      }
      countdownEl.hidden=false
    }else{
      countdownEl.hidden=true;countdownEl.classList.remove('go')
      if(frame.phase!=='countdown')lastCount=null
    }
    if(phase!==frame.phase){
      notice.classList.toggle('race-award',finished)
      if(frame.phase==='running')playEffect('go')
      if(finished){
        finishedAt=performance.now();tally=-1
        cumulative.querySelector('h3').textContent=frame.more?'ここまでの 総合順位':'グランプリ 総合順位'
        cumulative.querySelector('ol').replaceChildren(...frame.standings.map((seat,index)=>{
          const row=document.createElement('li')
          row.textContent=(index===0&&!frame.more?'♛ ':'')+(index+1)+'位 '+label(frame.players[seat])+' · '+frame.totals[seat]+'pt'
          return row
        }))
      }
      phase=frame.phase
    }
    if(finished){
      const age=performance.now()-finishedAt
      const reveal=reduced||age>=2200?2:age>=1050?1:0
      if(reveal!==tally){
        tally=reveal
        const final=reveal===2
        const order=final?frame.results:[...frame.players].sort((a,b)=>a.rank-b.rank).map(p=>p.seat)
        playEffect(final?'fanfare':reveal?'combo':'count')
        scores.replaceChildren(...order.map((seat,index)=>{
          const p=frame.players[seat],row=document.createElement('li')
          row.classList.toggle('winner',final&&index===0)
          const name=document.createElement('strong'),time=document.createElement('span'),sum=document.createElement('span')
          name.textContent=(final?(index+1)+'位 ':'')+label(p)
          time.textContent=p.time===null?'時間切れ':p.finishRank+'着 '+timeText(p.time)
          sum.textContent=reveal?p.bonus+'＋'+p.food+'＝'+(p.bonus+p.food)+'pt':p.bonus+'pt'
          row.append(name,time,sum)
          return row
        }))
      }
      notice.classList.toggle('race-award',reveal===2&&!frame.more)
      setText(notice,reveal===0?'ゴール順位ボーナス':reveal===1?'たべものポイントを プラス！':
        frame.more?'第'+(stage.id+1)+'レース 終了！':
        (frame.grandPrix?'♛ ':'')+label(winner)+' が優勝！ · '+frame.totals[winner.seat]+'pt')
      if(reveal===2&&!frame.more)celebrate({...frame,champion:winner.seat},performance.now()/1000)
      else draw(frame,own)
      return
    }
    if(own.windAt!==null&&own.windAt!==lastWind){lastWind=own.windAt;playEffect('wind')}
    for(const p of frame.players){
      if(!p.event||heard.get(p.seat)===p.event.id)continue
      heard.set(p.seat,p.event.id)
      if(p.event.type==='finish'&&p.seat===seat)playEffect('fanfare')
      if(p.seat===seat&&p.event.type==='food')playEffect(p.event.combo>=3?'combo':'eat')
      if(p.seat===seat&&p.event.type==='dash')playEffect('dash')
      if(p.seat===seat&&p.event.type==='bump')playEffect('bump')
      if(p.seat===seat&&p.event.type==='spin-hit')playEffect('hurt')
      if(p.seat===seat&&p.event.type==='fall')playEffect('fall')
      if(p.seat===seat&&p.event.type==='tornado')playEffect('spin')
      if(p.seat===seat&&p.event.type==='balloon')playEffect('balloon')
      if(p.seat===seat&&p.event.type==='shock')playEffect('shock')
    }
    if(frame.phase==='running'&&own.shock===0){
      const nearShock=stage.shocks.some(s=>own.z>s.from-230&&own.z<s.to&&own.y<30)
      if(nearShock&&performance.now()-lastCrackle>650){lastCrackle=performance.now();playEffect('crackle')}
    }
    const now=performance.now()
    const amount=1-Math.exp(-Math.min(70,now-lastDraw)/46)
    lastDraw=now
    const players=frame.players.map(p=>{
      const before=positions.get(p.seat)
      const pos=before&&Math.hypot(before.x-p.x,before.z-p.z)<36
        ?{x:before.x+(p.x-before.x)*amount,y:before.y+(p.y-before.y)*amount,z:before.z+(p.z-before.z)*amount}
        :{x:p.x,y:p.y,z:p.z}
      positions.set(p.seat,pos)
      return {...p,...pos}
    })
    draw({...frame,players},players[seat])
  }
}
