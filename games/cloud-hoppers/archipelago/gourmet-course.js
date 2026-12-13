import {drawHeroModel} from './actors.js?v=32'
import {heroes} from './world.js?v=33'
import {center,course,dashPads,finish,raceHalfWidth as halfWidth,raceObstacles,trackHeight} from './gourmet-race.js?v=42'

const gaps=course.filter(tile=>tile.type==='gap')
const ledges=course.filter(tile=>tile.type==='ledge')
const bounds=[-100,finish+85,...gaps.flatMap(h=>[h.from,h.to]),...ledges.flatMap(h=>[h.from,h.to])].sort((a,b)=>a-b)
const terrain=bounds.slice(1).flatMap((end,index)=>{
  const start=bounds[index]
  if(gaps.some(gap=>gap.from===start&&gap.to===end))return []
  const height=trackHeight((start+end)/2)
  const count=Math.ceil((end-start)/26)
  return Array.from({length:count},(_,i)=>({
    a:start+(end-start)*i/count,b:start+(end-start)*(i+1)/count,height,
    cap:i===0,back:i===count-1
  }))
})

export function makeGourmetCourse(canvas){
  const ctx=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let camera
  function polygon(points,fill,stroke){
    ctx.beginPath();points.forEach((point,i)=>i?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y))
    ctx.closePath();ctx.fillStyle=fill;ctx.fill()
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}
  }
  function oval(x,y,rx,ry,fill){
    ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()
  }
  function text(value,x,y,size,color){
    ctx.textAlign='center';ctx.font='900 '+size+'px system-ui'
    ctx.strokeStyle='#163546';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeText(value,x,y)
    ctx.fillStyle=color;ctx.fillText(value,x,y)
  }
  return (frame,own)=>{
    const {width:w,height:h}=canvas.getBoundingClientRect()
    if(!w||!h)return
    const ratio=Math.min(devicePixelRatio||1,1.6),pw=Math.round(w*ratio),ph=Math.round(h*ratio)
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const scale=Math.min(w/305,h/330),pitch=.67
    const target={x:center(own.z)*.7+own.x*.3,z:own.z-77,
      yaw:Math.atan2(center(own.z+105)-center(own.z-35),140)*.74}
    if(!camera||camera.token!==frame.token||Math.abs(camera.z-target.z)>105)camera={...target,token:frame.token}
    else for(const axis of ['x','z','yaw'])camera[axis]+=(target[axis]-camera[axis])*.13
    const cos=Math.cos(camera.yaw),sin=Math.sin(camera.yaw)
    const project=(x,z,y=0)=>{
      const dx=x-camera.x,dz=z-camera.z,depth=dx*sin+dz*cos
      const s=scale*Math.min(1.8,530/Math.max(295,530+depth))
      return {x:w*.45+(dx*cos-dz*sin)*s,y:h*.86-(depth*pitch+y)*s,s,depth:depth-y*.42}
    }
    const sky=ctx.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#3f92aa');sky.addColorStop(.45,'#b5e7d9');sky.addColorStop(1,'#e4efc6')
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
    oval(w*.79,h*.16,w*.115,w*.115,'#fff3bd')
    for(let i=0;i<10;i++){
      const x=((w*(i*.317+.08)-camera.x*.22+w*4)%w)
      const y=h*(.18+(i%5)*.123)
      oval(x,y,24+i*3,7+i%3*3,i%2?'#fff8d17d':'#f5fff3a6')
      oval(x-13,y-4,18,7,'#f7fff48c')
    }
    for(let i=0;i<7;i++){
      const x=w*(i*.19-.06)+Math.sin(i*3+camera.x*.015)*22,y=h*(.31+i%3*.08)
      polygon([{x:x-26,y},{x:x+32,y},{x:x+8,y:y+37}],i%2?'#577f8888':'#6294939e')
      oval(x+3,y,29,5,'#8fc5a1')
    }
    const visible=z=>z>own.z-140&&z<own.z+840
    const at=(z,offset,y)=>project(center(z)+offset,z,y)
    for(let i=terrain.length-1;i>=0;i--){
      const {a,b,height,cap,back}=terrain[i]
      if(!visible(a)&&!visible(b))continue
      const p=(z,offset,y=height)=>at(z,offset,y)
      const gapFront=gaps.some(g=>g.to===a)
      const gapBack=gaps.some(g=>g.from===b)
      const frontDepth=gapFront?24:58
      const backDepth=gapBack?29:58
      for(const side of [-halfWidth,halfWidth]){
        polygon([p(a,side),p(b,side),p(b,side,height-backDepth),p(a,side,height-frontDepth)],
          side<0?'#47766e':'#396175')
        polygon([p(a,side),p(b,side),p(b,side,height-7),p(a,side,height-7)],'#a4c580')
      }
      if(cap||back){
        const edge=cap?a:b
        const depth=cap?frontDepth:backDepth
        polygon([p(edge,-halfWidth),p(edge,halfWidth),p(edge,halfWidth,height-depth),p(edge,-halfWidth,height-depth)],
          cap?'#426b72':'#36566a','#345866')
        polygon([p(edge,-halfWidth),p(edge,halfWidth),p(edge,halfWidth,height-6),p(edge,-halfWidth,height-6)],'#e4ba71')
      }
      polygon([p(a,-halfWidth),p(a,halfWidth),p(b,halfWidth),p(b,-halfWidth)],i%2?'#91c77c':'#92c87c')
      const road=halfWidth-17
      polygon([p(a,-road),p(a,road),p(b,road),p(b,-road)],height?'#dcbc86':i%2?'#f2dba2':'#efd79c')
      for(const edge of [-halfWidth+5,halfWidth-5])polygon([p(a,edge),p(a,edge+2),p(b,edge+2),p(b,edge)],'#e9f3ac')
      if(gapFront||gapBack){
        const edge=gapFront?a:b,inside=edge+(gapFront?6:-6)
        polygon([p(edge,-halfWidth),p(edge,halfWidth),p(inside,halfWidth),p(inside,-halfWidth)],'#244d60')
        for(let x=-halfWidth+6;x<halfWidth-12;x+=18)polygon([
          p(edge,x),p(edge,x+8),p(inside,x+12),p(inside,x+4)
        ],'#ffe299')
      }
    }
    for(const z of [0,finish]){
      if(!visible(z))continue
      for(let i=0;i<20;i++){
        const tile=halfWidth/10,left=-halfWidth+i*tile
        polygon([at(z,left,1),at(z,left+tile,1),at(z+9,left+tile,1),at(z+9,left,1)],i%2?'#304759':'#fff8d4')
      }
      if(z===0&&camera.z>=0)continue
      const post=halfWidth-6,gateHeight=z===0?153:84
      for(const offset of [-post,post]){
        polygon([at(z,offset-3,1),at(z,offset+3,1),at(z,offset+3,gateHeight),at(z,offset-3,gateHeight)],'#fff5cf')
      }
      const top=offset=>at(z,offset,gateHeight)
      const bottom=offset=>at(z,offset,gateHeight-(z===0?8:22))
      polygon([bottom(-post),bottom(post),top(post),top(-post)],z?'#dd795e':'#417f83')
      if(z===0)polygon([at(z,-38,gateHeight-20),at(z,38,gateHeight-20),top(38),top(-38)],'#417f83')
      const label=at(z,0,gateHeight-16)
      text(z?'ゴール':'スタート',label.x,label.y,Math.max(10,15*label.s),'#fff8e6')
    }
    for(const pad of dashPads){
      if(!visible(pad.z))continue
      const p=(dx,dz)=>project(pad.x+dx,pad.z+dz,1)
      polygon([p(-25,-16),p(25,-16),p(25,16),p(-25,16)],'#247772','#adffe3')
      for(const dx of [-12,12]){
        polygon([p(dx-8,-6),p(dx,9),p(dx+8,-6),p(dx,-1)],'#e0ffd5')
      }
    }
    for(const tile of course){
      if(tile.type!=='lift'||!visible(tile.from))continue
      for(let i=0;i<8;i++){
        const phase=(frame.elapsed/(reduced?1e10:850)+i/8)%1,z=tile.from+(tile.to-tile.from)*(i%3)/3
        const dot=at(z,Math.sin(i*2+phase*5)*26,phase*77+4)
        oval(dot.x,dot.y,Math.max(1,3*dot.s),Math.max(1,7*dot.s),'#dbffffcf')
      }
      const dot=at(tile.from+20,0,2)
      oval(dot.x,dot.y,29*dot.s,10*dot.s,'#a9f4e893')
    }
    const objects=[
      ...raceObstacles.map(value=>({kind:'obstacle',value})),
      ...frame.food.map(value=>({kind:'food',value})),
      ...frame.players.map(value=>({kind:'player',value}))
    ].filter(o=>visible(o.value.z)).sort((a,b)=>project(b.value.x,b.value.z).depth-project(a.value.x,a.value.z).depth)
    const labels=[]
    for(const {kind,value:p} of objects){
      const floor=trackHeight(p.z),shadow=project(p.x,p.z,floor)
      if(!gaps.some(g=>p.z>=g.from&&p.z<g.to)){
        oval(shadow.x,shadow.y,(kind==='obstacle'?p.width:15)*shadow.s,5*shadow.s,'#3043524b')
      }
      if(kind==='obstacle'){
        const q=project(p.x,p.z,floor+p.height*.5),s=q.s
        if(p.type==='log'){
          ctx.fillStyle='#82543e';ctx.fillRect(q.x-31*s,q.y-8*s,62*s,17*s)
          oval(q.x-31*s,q.y,6*s,8.5*s,'#e8bb7c');oval(q.x-31*s,q.y,3*s,5*s,'#b68157')
          ctx.fillStyle='#b97a52';ctx.fillRect(q.x-23*s,q.y-5*s,48*s,3*s)
        }else{
          const point=(x,y)=>({x:q.x+x*s,y:q.y+y*s})
          polygon([point(-22,12),point(-19,-7),point(-8,-16),point(10,-15),point(20,-4),point(22,12)],'#526b77','#ccd8c9')
          polygon([point(-19,-7),point(-8,-16),point(10,-15),point(20,-4),point(-2,0)],'#92aaa7')
        }
      }else if(kind==='food'){
        const q=project(p.x,p.z,floor+p.y+9),s=q.s
        const point=(x,y)=>({x:q.x+x*s,y:q.y+y*s})
        if(p.type===0){
          polygon([point(-12,8),point(-7,-5),point(0,-12),point(7,-5),point(12,8)],'#fff8e8','#d9bba2')
          polygon([point(-5,8),point(-5,1),point(5,1),point(5,8)],'#29463e')
        }else if(p.type===1){
          oval(q.x,q.y,9*s,9*s,'#dd5b54');oval(q.x-3*s,q.y-3*s,2*s,2*s,'#ffa28b')
          oval(q.x+3*s,q.y-10*s,5*s,2*s,'#5b9b58')
        }else{
          polygon([point(-12,7),point(-12,-3),point(4,-8),point(13,-4),point(13,7)],'#ffe0a2','#ae7970')
          polygon([point(-12,1),point(13,-1),point(13,2),point(-12,4)],'#f69b9c')
          oval(q.x+2*s,q.y-8*s,4*s,4*s,'#e85967')
          if(reduced||Math.floor(frame.elapsed/180)%2===0)text('✦',q.x+13*s,q.y-9*s,12*s,'#ffed9d')
        }
      }else{
        const age=p.event?frame.elapsed-p.event.at:Infinity
        const q=project(p.x,p.z,floor+p.y+62)
        drawHeroModel(ctx,project,{...p,hero:heroes[p.seat],dz:p.dy||1,
          grounded:p.y<2,floating:p.y>=2,running:Math.hypot(p.dx,p.dy)>.05,moveSpeed:p.boost?220:160,
          power:'breeze',flash:p.windAt===null?0:Math.max(0,.26-(frame.elapsed-p.windAt)/1000)},
          floor+p.y,frame.elapsed/1000,p.seat,reduced,null,camera.yaw,pitch)
        if(p.windAt!==null&&frame.elapsed-p.windAt<460){
          const k=(frame.elapsed-p.windAt)/460,ring=project(p.x,p.z,floor+p.y+13)
          ctx.strokeStyle='rgba(230,255,250,'+(1-k)+')';ctx.lineWidth=3
          ctx.beginPath();ctx.ellipse(ring.x,ring.y,(20+k*55)*ring.s,(8+k*22)*ring.s,0,0,Math.PI*2);ctx.stroke()
        }
        if(p.boost)text('»',shadow.x,shadow.y+12,22*shadow.s,'#caffef')
        labels.push({q,seat:p.seat,popup:age<1000&&p.event.type==='food'})
        if(age<1000&&p.event.type==='food'){
          ctx.save();ctx.globalAlpha=Math.min(1,(1000-age)/250)
          text('+'+p.event.points,q.x,q.y-16-(reduced?0:age*.025),Math.max(16,22*q.s),'#ffe08a')
          ctx.restore()
        }
      }
    }
    const placed=[]
    labels.sort((a,b)=>Number(b.seat===own.seat)-Number(a.seat===own.seat)||b.q.y-a.q.y)
    for(const {q,seat,popup} of labels){
      const ownLabel=seat===own.seat
      const size=ownLabel?11:Math.max(8,Math.min(10,11*q.s))
      let y=q.y+(popup?4:0)
      while(placed.some(p=>Math.abs(p.x-q.x)<18&&Math.abs(p.y-y)<12))y-=12
      placed.push({x:q.x,y})
      text(ownLabel?'▼':seat+1+'P',q.x,y,size,ownLabel?'#fff3af':'#ffffff')
    }
  }
}
