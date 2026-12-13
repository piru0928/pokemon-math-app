import {bomberDanger,bomberTiming,justWindow,returnWindow} from './bomber-rally.js?v=38'
import {drawHeroModel} from './actors.js?v=32'
import {heroes} from './world.js?v=33'

export const quickTitle='しっぷうの はやうち'
const names=['ポポ','ルゥ','トント','ミナモ']
const corners=[[-.33,.73],[.32,.73],[.28,.44],[-.27,.44]]
const phases={
  waiting:'かまえて…',cue:'！',slash:'',result:'ラウンド けっか',finished:'たいせん けっか'
}
export function quickPlayerName(seat,human){
  return (human?seat+1+'P':'COM')+' '+names[seat]
}

export function makeQuickStage(canvas){
  const ctx=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let finale,finaleAt=0
  function draw(frame,time,seat){
    const {width,height}=canvas.getBoundingClientRect()
    if(!width||!height)return
    const ratio=Math.min(devicePixelRatio||1,1.6),w=Math.round(width*ratio),h=Math.round(height*ratio)
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const sky=ctx.createLinearGradient(0,0,0,height)
    sky.addColorStop(0,'#133752');sky.addColorStop(.72,'#5e8f8d');sky.addColorStop(1,'#debe88')
    ctx.fillStyle=sky;ctx.fillRect(0,0,width,height)
    ctx.fillStyle='#fce4a0'
    ctx.beginPath();ctx.arc(width*.72,height*.24,Math.min(width,height)*.1,0,Math.PI*2);ctx.fill()
    for(let i=0;i<7;i++){
      const x=(i+.3)*width/7,y=height*(.56+(i%3)*.045)
      ctx.fillStyle=i%2?'#376863':'#477971'
      ctx.beginPath();ctx.moveTo(x-width*.17,height*.76);ctx.lineTo(x,y-height*.28);ctx.lineTo(x+width*.19,height*.77);ctx.fill()
    }
    ctx.fillStyle='#314e55'
    ctx.beginPath();ctx.ellipse(width/2,height*.81,width*.48,height*.13,0,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#70a68a'
    ctx.beginPath();ctx.ellipse(width/2,height*.72,width*.48,height*.19,0,0,Math.PI*2);ctx.fill()
    ctx.strokeStyle='#c9d591';ctx.lineWidth=2
    ctx.beginPath();ctx.ellipse(width/2,height*.72,width*.37,height*.145,0,0,Math.PI*2);ctx.stroke()
    const unit=Math.min(width/420,height/290)
    const pose=frame??{players:heroes.map((_,seat)=>({seat})),slash:0}
    const bomber=pose.variant==='bomber'
    const awarding=pose.phase==='finished'&&pose.champion!==null
    if(awarding&&finale!==pose.token){finale=pose.token;finaleAt=time}
    if(!awarding)finale=null
    const elapsed=Math.max(0,time-finaleAt)
    const audience=pose.players.filter(p=>p.seat!==pose.champion)
    const cast=awarding?[...audience,pose.players.find(p=>p.seat===pose.champion)]
      :pose.players.filter(p=>p.eligible!==false&&(!bomber||p.alive||pose.phase==='blast'&&pose.event.seat===p.seat)).sort((a,b)=>corners[a.seat][1]-corners[b.seat][1])
    if(awarding){
      ctx.fillStyle='#dcab63'
      ctx.fillRect(width*.42,height*.64,width*.16,height*.10)
      ctx.fillStyle='#ffe4a2'
      ctx.beginPath();ctx.ellipse(width/2,height*.64,width*.08,height*.026,0,0,Math.PI*2);ctx.fill()
    }
    for(const player of cast){
      const [x,y]=corners[player.seat]
      const champion=awarding&&player.seat===pose.champion
      const index=audience.indexOf(player)
      const shift=pose.phase==='slash'&&pose.winner===player.seat&&!reduced
        ?1-Math.exp(-pose.slash*21):0
      const launched=bomber&&pose.phase==='blast'&&pose.event.seat===player.seat
      const blast=reduced?0:launched?Math.min(1,pose.event.age/800):0
      const sx=awarding?width*(champion?.5:[.22,.78,.5][index]):width*(.5+x*(1-shift*2+blast*.95))
      const sy=awarding?height*(champion?.64:[.75,.75,.9][index]):height*(y+(y>.6?-.29:.29)*shift)+height*(.055-blast*.26)
      const bounce=champion&&!reduced&&elapsed<5?Math.abs(Math.sin(elapsed*9))*unit*10:0
      ctx.globalAlpha=launched?1-blast:player.foul&&!awarding?.42:1
      ctx.fillStyle='#26494b93';ctx.beginPath()
      ctx.ellipse(sx,sy,24*unit,7*unit,0,0,Math.PI*2);ctx.fill()
      const project=(mx,mz,my)=>({x:sx+mx*unit,y:sy-bounce-(my+mz*.38)*unit,s:unit,depth:mz-my*.36})
      drawHeroModel(ctx,project,
        {hero:heroes[player.seat],x:0,z:0,dx:awarding?(champion?0:.35-.35*index):-x,
          dz:awarding?-1:y>.6?.8:-.8,grounded:true,vy:0,power:'breeze',flash:0},
        0,time,player.seat,true,champion?{progress:0}:null,0,.38)
      ctx.globalAlpha=1
      if(awarding&&!champion){
        const still=reduced||elapsed>5
        const clap=still?4:4+Math.abs(Math.sin(elapsed*17+index*.55))*9
        for(const side of [-1,1]){
          const hand=project(side*clap,22,21)
          ctx.fillStyle=heroes[player.seat].wing
          ctx.beginPath();ctx.ellipse(hand.x,hand.y,5*unit,7*unit,side*.3,0,Math.PI*2);ctx.fill()
        }
        if(clap<7||still){
          const mark=project(0,22,31)
          ctx.strokeStyle='#fff1a8';ctx.lineWidth=1.6
          ctx.beginPath();ctx.moveTo(mark.x-7,mark.y-2);ctx.lineTo(mark.x-3,mark.y+3)
          ctx.moveTo(mark.x+6,mark.y-3);ctx.lineTo(mark.x+3,mark.y+3);ctx.stroke()
        }
      }
    }
    if(awarding&&!reduced&&elapsed<4){
      ctx.save()
      ctx.globalAlpha=Math.min(1,4-elapsed)
      for(let i=0;i<30;i++){
        const t=(elapsed*.25+i*.113)%1
        const x=width*((i*.3819+.04*Math.sin(elapsed*3+i))%1)
        ctx.fillStyle=['#ffdb84','#ffc4da','#adebd7'][i%3]
        ctx.fillRect(x,height*t*.75,3+i%3,3+i%2)
      }
      ctx.restore()
    }
    if(bomber&&!awarding)drawBomb(ctx,pose,width,height,time,reduced,seat)
    if(pose.feint){
      const x=width*(.52+(reduced?0:.035*Math.sin(time*9))),y=height*.36
      ctx.save();ctx.translate(x,y);ctx.rotate(reduced?.7:time*4)
      ctx.fillStyle='#d7e883';ctx.beginPath();ctx.ellipse(0,0,9,4,0,0,Math.PI*2);ctx.fill()
      ctx.restore()
    }
    if(pose.phase==='slash'&&pose.winner!==null){
      const strength=1-pose.slash
      ctx.globalAlpha=strength*.85
      ctx.strokeStyle='#eaffef';ctx.lineWidth=Math.max(2,14*strength)
      ctx.beginPath();ctx.moveTo(width*.08,height*.76);ctx.quadraticCurveTo(width*.62,height*.45,width*.93,height*.5);ctx.stroke()
      ctx.globalAlpha=1
    }
  }
  return draw
}

export function quickRoundLabel(frame){
  return frame.final?'決勝戦':frame.round+' / '+(frame.roundLimit??3)
}

export function quickSignal(frame,seat){
  if(!frame)return ''
  if(frame.players.find(p=>p.seat===seat)?.foul&&['waiting','cue'].includes(frame.phase))return 'おてつき！'
  if(frame.phase==='finished'&&frame.champion!==null)return '優勝！'
  if(frame.final&&frame.phase==='waiting')return '決勝戦 · かまえて…'
  return phases[frame.phase]??''
}

function scoreText(player){
  if(player.eligible===false)return 'おうえん'
  return player.foul?'おてつき！':player.reaction===null?'反応なし':(player.reaction/1000).toFixed(2)+'秒'
}

function stars(player,roundLimit=3){
  return '★'.repeat(player.wins)+'☆'.repeat(roundLimit-player.wins)
}

export function quickTags(frame,element){
  const key=frame.variant+':'+frame.to+':'+frame.roundLimit+':'+frame.players.map(p=>[p.seat,p.human,p.wins,p.foul,p.eligible,p.alive]).join('|')
  if(element.dataset.key===key)return
  element.dataset.key=key
  element.replaceChildren(...frame.players.map(player=>{
    const tag=document.createElement('div')
    tag.className='quick-tag'+(player.foul||player.alive===false?' foul':'')
    tag.style.setProperty('--tag',heroes[player.seat].wing)
    const name=document.createElement('strong')
    name.textContent=quickPlayerName(player.seat,player.human)
    const marks=document.createElement('span')
    marks.textContent=frame.variant==='bomber'?(player.alive?(player.seat===frame.to&&frame.phase==='rally'?'ねらわれ中':''):'だつらく'):player.eligible===false?'おうえん':player.foul?'おてつき':stars(player,frame.roundLimit)
    marks.setAttribute('aria-label',frame.variant==='bomber'||player.eligible===false||player.foul?marks.textContent:player.wins+'勝')
    tag.append(name,marks)
    return tag
  }))
}

export function quickStrike(button,frame,seat){
  const own=frame.players.find(player=>player.seat===seat)
  const canTry=own?.human&&own.eligible!==false&&!own.foul&&own.reaction===null&&['waiting','cue'].includes(frame.phase)
  const state=canTry?(frame.phase==='cue'?'ready':'waiting'):'closed'
  if(button.dataset.state!==state)button.dataset.state=state
  if(button.disabled===canTry)button.disabled=!canTry
  const text=canTry?'うつ！':own?.eligible===false?'おうえん中':'受付終了'
  if(button.textContent!==text)button.textContent=text
}

export function quickScores(frame,element){
  const lines=frame.players.map(player=>{
    const li=document.createElement('li')
    const winner=frame.phase==='finished'?frame.champion:frame.winner
    li.classList.toggle('winner',winner===player.seat)
    const name=document.createElement('strong')
    name.textContent=quickPlayerName(player.seat,player.human)
    const result=document.createElement('span')
    result.textContent=scoreText(player)
    if(player.foul)result.className='foul'
    const marks=document.createElement('span')
    marks.className='quick-stars'
    marks.textContent=stars(player,frame.roundLimit)+' '+player.wins+'勝'
    li.append(name,result,marks)
    return li
  })
  element.replaceChildren(...lines)
}

function drawBomb(ctx,frame,width,height,time,reduced,seat){
  const point=seat=>{
    const [x,y]=seat===null?[0,.57]:corners[seat]
    return [(x+.5)*width,(y+.005)*height]
  }
  const [tx,ty]=point(frame.to)
  if(frame.phase==='blast'){
    const progress=Math.min(1,frame.event.age/1100)
    ctx.save()
    ctx.globalAlpha=1-progress
    for(let i=0;i<18;i++){
      const angle=i*Math.PI*2/18
      const spread=reduced?30:14+progress*(60+i%3*19)
      ctx.fillStyle=['#fff7ac','#ff972f','#f65f43'][i%3]
      ctx.beginPath();ctx.arc(tx+Math.cos(angle)*spread,ty+Math.sin(angle)*spread,4+i%4,0,Math.PI*2);ctx.fill()
    }
    ctx.strokeStyle='#ffdc78';ctx.lineWidth=6*(1-progress)+1
    ctx.beginPath();ctx.arc(tx,ty,12+progress*72,0,Math.PI*2);ctx.stroke()
    ctx.restore()
    return
  }
  const [fx,fy]=point(frame.from)
  const arc=remaining=>{
    const t=1-Math.pow(Math.max(0,Math.min(1,remaining/frame.duration)),.68)
    return [fx+(tx-fx)*t,fy+(ty-fy)*t-Math.sin(t*Math.PI)*height*.13]
  }
  const [entryX,entryY]=arc(returnWindow)
  const path=remaining=>{
    if(remaining>returnWindow)return arc(remaining)
    const ratio=remaining/returnWindow
    return [tx+(entryX-tx)*ratio,ty+(entryY-ty)*ratio]
  }
  const [x,y]=path(frame.remaining)
  const danger=bomberDanger(frame)
  const timing=bomberTiming(frame)
  const just=timing==='just'
  const ready=just||timing==='ready'
  const own=frame.to===seat&&frame.players[seat]?.human
  const pulse=reduced?0:Math.sin(time*(4+danger*3))
  const radius=12+danger*3+pulse*(danger?1.5:0)
  ctx.save()
  if(danger>=2){
    const edge=ctx.createRadialGradient(width/2,height/2,Math.min(width,height)*.22,width/2,height/2,Math.hypot(width,height)*.54)
    edge.addColorStop(0,'rgba(255,47,34,0)')
    edge.addColorStop(1,'rgba(255,47,34,'+(.32+danger*.07+pulse*.08)+')')
    ctx.fillStyle=edge
    ctx.fillRect(0,0,width,height)
  }
  if(own&&timing!=='closed'){
    ctx.strokeStyle='#bdfff2a6';ctx.lineWidth=2;ctx.setLineDash([5,5])
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke()
    ctx.setLineDash([])
  }
  // Ring boundaries share the rendered path and the engine's timing windows.
  for(const [limit,lit,color] of [[returnWindow,ready,'#ffe8a2'],[justWindow,just,'#abffed']]){
    const [rx,ry]=path(limit)
    const distance=Math.hypot(rx-tx,ry-ty)
    ctx.strokeStyle=lit?color:color+'7d'
    ctx.lineWidth=lit?4:2
    ctx.shadowBlur=lit?14:0;ctx.shadowColor=color
    ctx.setLineDash(limit===returnWindow&&!lit?[5,4]:[])
    ctx.beginPath();ctx.arc(tx,ty,Math.max(1,distance),0,Math.PI*2);ctx.stroke()
  }
  ctx.setLineDash([]);ctx.shadowBlur=0
  if(frame.event?.type==='just'&&frame.event.age<560){
    const [sx,sy]=point(frame.event.seat)
    for(let i=0;i<3;i++){
      const age=reduced?.3:frame.event.age/560
      ctx.strokeStyle='rgba(218,255,238,'+(1-frame.event.age/560)+')'
      ctx.lineWidth=3
      ctx.beginPath();ctx.ellipse(sx,sy,(23+i*10)*(1+age),12+i*5,age-.3,0,Math.PI*2);ctx.stroke()
    }
  }
  if(danger>=2){
    for(let i=1;i<=5;i++){
      const [sx,sy]=path(frame.remaining+i*22)
      ctx.fillStyle='rgba(56,23,28,'+(0.28-i*.035)+')'
      ctx.beginPath();ctx.arc(sx,sy-i*2,radius*.52+i,0,Math.PI*2);ctx.fill()
    }
  }
  ctx.shadowBlur=16+danger*5
  ctx.shadowColor=['#ffe65e','#ffb04b','#ff692a','#ff392c'][danger]
  const glow=ctx.createRadialGradient(x-4,y-4,2,x,y,radius)
  glow.addColorStop(0,'#fffde4')
  glow.addColorStop(.5,['#ffe268','#ffc067','#ff9350','#ff6740'][danger])
  glow.addColorStop(1,['#e59835','#e25d29','#c33119','#9f1d25'][danger])
  ctx.fillStyle=glow
  ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill()
  ctx.shadowBlur=0
  ctx.fillStyle='#fff5ab'
  const sparks=4+danger*3
  for(let i=0;i<sparks;i++){
    const a=i*Math.PI*2/sparks+(reduced?0:time*(3+danger))
    const spread=radius+5+(reduced?0:(i%3)*danger*(1+pulse))
    ctx.beginPath();ctx.arc(x+Math.cos(a)*spread,y+Math.sin(a)*spread,1.5+i%2,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
}
