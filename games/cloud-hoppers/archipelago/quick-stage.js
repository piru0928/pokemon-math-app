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
  function draw(frame,time){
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
    const awarding=pose.phase==='finished'&&pose.champion!==null
    if(awarding&&finale!==pose.token){finale=pose.token;finaleAt=time}
    if(!awarding)finale=null
    const elapsed=Math.max(0,time-finaleAt)
    const audience=pose.players.filter(p=>p.seat!==pose.champion)
    const cast=awarding?[...audience,pose.players.find(p=>p.seat===pose.champion)]
      :pose.players.filter(p=>p.eligible!==false).sort((a,b)=>corners[a.seat][1]-corners[b.seat][1])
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
      const sx=awarding?width*(champion?.5:[.22,.78,.5][index]):width*(.5+x*(1-shift*2))
      const sy=awarding?height*(champion?.64:[.75,.75,.9][index]):height*(y+(y>.6?-.29:.29)*shift)+height*.055
      const bounce=champion&&!reduced&&elapsed<5?Math.abs(Math.sin(elapsed*9))*unit*10:0
      ctx.globalAlpha=player.foul&&!awarding?.42:1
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
  const key=frame.roundLimit+':'+frame.players.map(p=>[p.seat,p.human,p.wins,p.foul,p.eligible]).join('|')
  if(element.dataset.key===key)return
  element.dataset.key=key
  element.replaceChildren(...frame.players.map(player=>{
    const tag=document.createElement('div')
    tag.className='quick-tag'+(player.foul?' foul':'')
    tag.style.setProperty('--tag',heroes[player.seat].wing)
    const name=document.createElement('strong')
    name.textContent=quickPlayerName(player.seat,player.human)
    const marks=document.createElement('span')
    marks.textContent=player.eligible===false?'おうえん':player.foul?'おてつき':stars(player,frame.roundLimit)
    marks.setAttribute('aria-label',player.eligible===false||player.foul?marks.textContent:player.wins+'勝')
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
