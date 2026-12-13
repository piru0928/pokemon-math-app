import {center,course,finish,foodTypes,timeLimit} from './gourmet-race.js?v=39'
import {makeQuickStage,quickPlayerName} from './quick-stage.js?v=38'
import {playEffect} from './sound.js?v=34'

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
  jump.onpointerdown=e=>{jump.setPointerCapture(e.pointerId);lift()}
  jump.onlostpointercapture=release
  wind.onpointerdown=gust
  jump.onclick=e=>{if(!e.detail){lift();release()}}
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
const foodIcons=['🍙','🍎','🍰']
const label=p=>quickPlayerName(p.seat,p.human)
const timeText=ms=>(ms/1000).toFixed(2)+'秒'

function makeTrack(canvas){
  const ctx=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  return (frame,own)=>{
    const {width:w,height:h}=canvas.getBoundingClientRect()
    if(!w||!h)return
    const ratio=Math.min(devicePixelRatio,1.6),scale=Math.min(w/300,h/340)
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const sky=ctx.createLinearGradient(0,0,w,h)
    sky.addColorStop(0,'#bde9f4');sky.addColorStop(1,'#f5f1d1')
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
    const x=(x)=>w*.5+(x-center(own.z))*scale*.82
    const y=(z)=>h*.70-(z-own.z)*scale
    const top=own.z+h*.70/scale,bottom=own.z-h*.3/scale
    for(let i=Math.floor(bottom/86);i<=Math.ceil(top/86);i++){
      ctx.fillStyle=i%2?'#ffffffab':'#ffffff70'
      ctx.beginPath();ctx.ellipse(w*(.18+((i+400)%4)*.24),y(i*86),w*.17,12,0,0,Math.PI*2);ctx.fill()
    }
    function strip(z1,z2,left,right,fill){
      const at=(z,side)=>ctx.lineTo(x(center(z)+side),y(z))
      ctx.fillStyle=fill;ctx.beginPath()
      for(let z=z1;z<z2;z+=8)at(z,left)
      at(z2,left);at(z2,right)
      for(let z=z2-8;z>z1;z-=8)at(z,right)
      at(z1,right);ctx.closePath();ctx.fill()
    }
    let start=-65
    for(const gap of [...course.filter(c=>c.type==='gap'),{from:finish+70,to:finish+70}]){
      const a=Math.max(bottom-14,start),b=Math.min(top+14,gap.from)
      if(b>a){
        strip(a,b,-101,102,'#568b80');strip(a,b,-96,96,'#a3d989')
        strip(a,b,-72,72,'#f7db9c')
      }
      start=gap.to
    }
    ctx.textAlign='center';ctx.textBaseline='middle'
    for(const tile of course){
      if(tile.from>top+20||tile.to<bottom-20)continue
      const z=(tile.from+tile.to)/2
      if(tile.type==='ledge'){
        strip(tile.from,tile.to,-92,92,'#c5a879')
        strip(tile.from+8,tile.to,-89,89,'#fae8b0')
        ctx.fillStyle='#6f4d31';ctx.font='bold 13px system-ui';ctx.fillText('▲ だんさ',x(center(z)),y(tile.from+8))
      }else if(tile.type==='lift'){
        strip(tile.from,tile.to,-34,34,'#9bf0ecaa')
        ctx.fillStyle='#146a78';ctx.font='bold 18px system-ui'
        const offset=reduced?0:(frame.elapsed*.09)%22
        for(let i=0;i<3;i++)ctx.fillText('↑',x(center(z)),y(tile.from+12+i*19+offset))
      }else{
        ctx.fillStyle='#1f535b';ctx.font='bold 14px system-ui';ctx.fillText('ふわっ！',x(center(z)),y(z))
      }
    }
    if(finish<=top&&finish>=bottom){
      for(let i=0;i<16;i++){
        ctx.fillStyle=i%2?'#203f55':'#fff'
        ctx.fillRect(x(center(finish)-96+i*12),y(finish),12*scale*.82,9)
      }
      ctx.fillStyle='#174056';ctx.font='bold 17px system-ui';ctx.fillText('ゴール！',x(center(finish)),y(finish+22))
    }
    ctx.font=Math.max(18,Math.min(26,scale*24))+'px system-ui'
    for(const item of frame.food){
      if(item.z<bottom-20||item.z>top+20)continue
      ctx.fillText(foodIcons[item.type],x(item.x),y(item.z))
    }
    for(const p of [...frame.players].sort((a,b)=>b.z-a.z)){
      if(p.z<bottom||p.z>top)continue
      const px=x(p.x),py=y(p.z),body=py-p.y*scale
      const accent=colors[p.seat], stride=reduced?0:Math.sin(frame.elapsed/80+p.seat)*Math.min(3,Math.hypot(p.dx,p.dy)*3)
      ctx.fillStyle='#38454459';ctx.beginPath();ctx.ellipse(px,py+4,15,6,0,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#f5a14a'
      for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(px+side*7,body+5+side*stride,6,4,0,0,Math.PI*2);ctx.fill()}
      const gloss=ctx.createRadialGradient(px-5,body-14,2,px,body-8,15)
      gloss.addColorStop(0,'#fff0ec');gloss.addColorStop(1,accent)
      ctx.fillStyle=gloss;ctx.beginPath();ctx.ellipse(px,body-7,14,13,0,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#263843'
      for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(px+side*4,body-8,1.5,2.5,0,0,Math.PI*2);ctx.fill()}
      if(p.seat===own.seat){ctx.fillStyle='#25566a';ctx.font='bold 13px system-ui';ctx.fillText('▼',px,body-28)}
      const age=p.event?frame.elapsed-p.event.at:Infinity
      const windAge=p.windAt===null?Infinity:frame.elapsed-p.windAt
      if(windAge<550){
        ctx.strokeStyle='#ecfffb';ctx.lineWidth=3
        ctx.beginPath();ctx.ellipse(px,body,20+windAge*.05,10+windAge*.03,0,0,Math.PI*2);ctx.stroke()
      }
      if(age<950&&p.event.type==='food'){
        ctx.fillStyle='#173f47';ctx.font='bold 13px system-ui'
        ctx.fillText('+'+p.event.points,px,body-37-(reduced?0:age*.005))
      }
    }
  }
}

export function makeRaceView({canvas,hud,notice,controls,scores}){
  const draw=makeTrack(canvas)
  const celebrate=makeQuickStage(canvas)
  const heard=new Map()
  let token,phase,lastDraw=0,lastWind=null
  const positions=new Map()
  const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  return (frame,seat)=>{
    if(token!==frame.token){token=frame.token;phase=null;heard.clear();positions.clear();lastWind=null}
    const own=frame.players[seat]
    const finished=frame.phase==='finished'
    const winner=finished?frame.players[frame.results[0]]:null
    controls.hidden=finished||!own.human||own.time!==null
    setText(hud,finished?'総合 '+(frame.results.indexOf(seat)+1)+'位 · '+(own.food+own.bonus)+'pt':own.rank+'位 · '+Math.floor(own.z/finish*100)+'% · '+own.food+'pt · あと'+Math.ceil((timeLimit-frame.elapsed)/1000)+'秒')
    const mostRecent=[...frame.players].filter(p=>p.finishRank!==null).sort((a,b)=>b.finishRank-a.finishRank)[0]
    setText(notice,frame.phase==='countdown'?'スタートまで '+frame.countdown:
      finished?label(winner)+' が優勝！ · '+(winner.food+winner.bonus)+'pt':frame.elapsed<850?'スタート！':mostRecent?label(mostRecent)+' ゴール！ '+timeText(mostRecent.time)+' / ＋'+mostRecent.bonus+'pt':
      own.event?.type==='fall'&&frame.elapsed-own.event.at<1300?'もう一度「ふわっ」で わたろう！':'')
    if(phase!==frame.phase){
      notice.classList.toggle('race-award',finished)
      if(frame.phase==='running')playEffect('quickCue')
      if(finished){
        playEffect('clear')
        scores.replaceChildren(...frame.results.map((seat,index)=>{
          const p=frame.players[seat],row=document.createElement('li')
          row.classList.toggle('winner',index===0)
          const name=document.createElement('strong'),time=document.createElement('span'),sum=document.createElement('span')
          name.textContent=(index+1)+'位 '+label(p)
          time.textContent=p.time===null?'時間切れ':p.finishRank+'着 '+timeText(p.time)
          sum.textContent=p.bonus+'＋'+p.food+'＝'+(p.bonus+p.food)+'pt'
          row.append(name,time,sum)
          return row
        }))
      }
      phase=frame.phase
    }
    if(finished){
      celebrate({...frame,champion:winner.seat},performance.now()/1000)
      return
    }
    if(own.windAt!==null&&own.windAt!==lastWind){lastWind=own.windAt;playEffect('wind')}
    for(const p of frame.players){
      if(!p.event||heard.get(p.seat)===p.event.id)continue
      heard.set(p.seat,p.event.id)
      if(p.event.type==='finish')playEffect('quickSlash')
      if(p.seat===seat&&p.event.type==='food')playEffect('coin')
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
