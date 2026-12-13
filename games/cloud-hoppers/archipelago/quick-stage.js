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
    for(const player of [...pose.players].sort((a,b)=>corners[a.seat][1]-corners[b.seat][1])){
      const [x,y]=corners[player.seat]
      const shift=pose.phase==='slash'&&pose.winner===player.seat&&!reduced
        ?1-Math.exp(-pose.slash*21):0
      const sx=width*(.5+x*(1-shift*2)),sy=height*(y+(y>.6?-.29:.29)*shift)+height*.055
      ctx.globalAlpha=player.foul?.42:1
      ctx.fillStyle='#26494b93';ctx.beginPath()
      ctx.ellipse(sx,sy,24*unit,7*unit,0,0,Math.PI*2);ctx.fill()
      drawHeroModel(ctx,(mx,mz,my)=>({x:sx+mx*unit,y:sy-(my+mz*.38)*unit,s:unit,depth:mz-my*.36}),
        {hero:heroes[player.seat],x:0,z:0,dx:-x,dz:y>.6?.8:-.8,grounded:true,vy:0,
          power:'breeze',flash:0},0,time,player.seat,true,null,0,.38)
      ctx.globalAlpha=1
      ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.fillStyle='#fff9df'
      ctx.fillText(player.foul?'おてつき！':quickPlayerName(player.seat,player.human),sx,sy+19)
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

export function quickSignal(frame,seat){
  if(!frame)return ''
  if(frame.players.find(p=>p.seat===seat)?.foul&&['waiting','cue'].includes(frame.phase))return 'おてつき！'
  return phases[frame.phase]??''
}

export function quickScores(frame,element){
  const lines=frame.players.map(player=>{
    const result=player.foul?'おてつき！':player.reaction===null?'反応なし':(player.reaction/1000).toFixed(2)+'びょう'
    const li=document.createElement('li')
    const badge=frame.winner===player.seat?' ★':''
    li.textContent=quickPlayerName(player.seat,player.human)+' · '+result+' · '+player.wins+'勝'+badge
    return li
  })
  element.replaceChildren(...lines)
}
