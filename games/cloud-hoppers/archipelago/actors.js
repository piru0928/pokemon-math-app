// Lightweight, articulated meshes projected with the same camera as the terrain.
const TAU=Math.PI*2
function sphere(rings,sides){
  const points=[[0,1,0],[0,-1,0]]
  for(let row=1;row<rings;row++){
    const latitude=Math.PI*row/rings
    for(let column=0;column<sides;column++){
      const longitude=TAU*column/sides
      points.push([Math.sin(latitude)*Math.cos(longitude),Math.cos(latitude),Math.sin(latitude)*Math.sin(longitude)])
    }
  }
  return points
}
const fullSphere=sphere(12,24),smallSphere=sphere(7,14)
// Soft, round motion: anticipation, hold, then an overshooting release.
export const easeOutBack=t=>{const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)}
export const easeInOut=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2
function outlineColor(hex){
  if(!/^#[0-9a-f]{6}$/i.test(hex))return hex
  const rgb=[1,3,5].map(o=>Math.round(parseInt(hex.slice(o,o+2),16)*.52+28))
  return 'rgb('+rgb.join(',')+')'
}
const materials=new Map()
function material(hex){
  if(!materials.has(hex)){
    const rgb=[1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16))
    const color=(gain,white)=>'rgb('+rgb.map(value=>Math.min(255,Math.round(value*gain+white))).join(',')+')'
    materials.set(hex,[color(.5,122),color(.78,83),color(1,25),color(.91,9),color(.66,9)])
  }
  return materials.get(hex)
}
function softMaterial(ctx,color,{left,right,top,bottom}){
  const width=right-left,height=bottom-top
  if(Math.max(width,height)<5)return color
  const x=left+width*.34,y=top+height*.27
  const gradient=ctx.createRadialGradient(x,y,0,left+width*.51,top+height*.51,Math.max(width,height)*.65)
  const shades=material(color)
  for(const [i,offset] of [0,.15,.34,.67,1].entries())gradient.addColorStop(offset,shades[i])
  return gradient
}

// The projected outline of a convex part is the hull of its existing mesh.
function silhouette(projected,extremes){
  if(projected.length>128){
    // Points strictly inside the diamond of known mesh points cannot affect the outline.
    const [top,right,bottom,left]=extremes
    const edge=(a,b)=>({x:b.x-a.x,y:b.y-a.y,k:(b.y-a.y)*a.x-(b.x-a.x)*a.y})
    const edges=[edge(top,right),edge(right,bottom),edge(bottom,left),edge(left,top)]
    projected=projected.filter(point=>edges.some(e=>e.x*point.y-e.y*point.x+e.k<.00001))
  }
  projected.sort((a,b)=>a.x-b.x||a.y-b.y)
  const hull=[]
  function append(point,limit){
    while(hull.length>limit){
      const a=hull[hull.length-2],b=hull[hull.length-1]
      if((b.x-a.x)*(point.y-a.y)>(b.y-a.y)*(point.x-a.x))break
      hull.pop()
    }
    hull.push(point)
  }
  for(const point of projected)append(point,1)
  const lower=hull.length
  for(let i=projected.length-2;i>=0;i--)append(projected[i],lower)
  hull.pop()
  return hull
}
function ellipsoid(parts,color,x,y,z,rx,ry,rz,roll=0,pitch=0){
  parts.push({color,x,y,z,rx,ry,rz,roll,pitch})
}
function drawMesh(ctx,project,position,yaw,parts){
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  const visible=[]
  for(const part of parts){
    const r=Math.cos(part.roll),s=Math.sin(part.roll)
    const c=Math.cos(part.pitch),t=Math.sin(part.pitch)
    const center=project(position.x,position.z,position.y+part.y)
    const points=part.points??(Math.max(part.rx,part.ry,part.rz)*center.s>18?fullSphere:smallSphere)
    const projection=[]
    let left,top,right,bottom,depth=Infinity
    for(const [vx,vy,vz] of points){
      const x=vx*part.rx,baseY=vy*part.ry,baseZ=vz*part.rz
      const y=baseY*c-baseZ*t,z=baseY*t+baseZ*c+part.z
      const turnedX=x*r-y*s+part.x,turnedY=x*s+y*r+part.y
      const q=project(position.x+turnedX*cos+z*sin,position.z+z*cos-turnedX*sin,position.y+turnedY)
      projection.push(q)
      if(!left||q.x<left.x)left=q
      if(!right||q.x>right.x)right=q
      if(!top||q.y<top.y)top=q
      if(!bottom||q.y>bottom.y)bottom=q
      depth=Math.min(depth,q.depth)
    }
    const outline=silhouette(projection,[top,right,bottom,left])
    if(outline.length>2)visible.push({outline,depth,color:part.color,left:left.x,right:right.x,top:top.y,bottom:bottom.y})
  }
  visible.sort((a,b)=>b.depth-a.depth)
  ctx.lineJoin='round';ctx.lineCap='round'
  for(const part of visible){
    const {outline,color}=part
    const shading=softMaterial(ctx,color,part)
    const trace=()=>{ctx.beginPath();ctx.moveTo(outline[0].x,outline[0].y)
      for(let i=1;i<outline.length;i++) ctx.lineTo(outline[i].x,outline[i].y)
      ctx.closePath()}
    trace();ctx.fillStyle=shading;ctx.fill()
    // A soft shade pooled along the lower edge keeps the form round.
    const w=part.right-part.left,h=part.bottom-part.top
    if(w>34&&h>26){
      ctx.save();trace();ctx.clip()
      ctx.fillStyle='rgba(96,44,82,.16)'
      ctx.beginPath();ctx.ellipse((part.left+part.right)/2,part.bottom-h*.02,w*.46,h*.3,0,0,TAU);ctx.fill()
      ctx.restore()
    }
    trace()
    ctx.strokeStyle=outlineColor(color)
    ctx.lineWidth=Math.max(.6,Math.min(1.9,w*.028))
    ctx.stroke()
  }
}

const rockMesh=[[-1,-.6,-.8],[-.95,.52,-1],[-.55,1,-.6],[.65,1,-.65],[1,.52,-.65],[.85,-.8,-.65],
  [-1,-.7,.68],[-.95,.5,.88],[-.55,1,.64],[.65,1,.64],[1,.6,.85],[.85,-.8,.65]]
const crestMesh=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[.18,1,.1]]

function copyHat(parts,p,y){
  const add=(...args)=>ellipsoid(parts,...args)
  const gem=(points,...args)=>{add(...args);parts.at(-1).points=points}
  switch(p.power){
    case 'vortex':
      add('#31895a',0,y,0,24,5,19)
      add('#64cf7d',0,y+5,0,18,8,15)
      add('#c9f1a1',10,y+15,-1,5,16,4,-.58)
      add('#75d761',16,y+21,1,5,15,4,-.63)
      break
    case 'stone':
      gem(rockMesh,'#9a684d',0,y+7,0,23,12,20)
      gem(rockMesh,'#dcc199',-12,y+12,9,11,8,8,.24)
      gem(rockMesh,'#bc956c',12,y+16,-4,12,8,10,-.27)
      break
    case 'fire':
    case 'spark':{
      const fire=p.power==='fire'
      const base=fire?'#c63730':'#ce981d'
      const light=fire?'#ff8450':'#fff084'
      add(base,0,y+1,0,21,7,16)
      for(const side of [-1,0,1]){
        gem(crestMesh,light,side*13,y+(side?10:15),2,8,side?11:15,7,side*.24)
      }
      add(fire?'#ffe39c':'#75d9ff',0,y+6,14,5,5,3)
      break
    }
    default:
      add('#f4e2a1',14,y-23,13,6,7,4,.27)
  }
}

export function drawHeroModel(ctx,project,p,y,time,index,lessMotion,celebration,cameraYaw,cameraPitch,inhale=0){
  const parts=[],shape=p.hero
  const motion=lessMotion?.25:1
  const stride=!celebration&&p.running&&p.grounded?Math.sin(time*(p.moveSpeed>205?19:12)+index*.65)*motion:0
  const bounce=Math.abs(stride)*(p.moveSpeed>205?5:2.8)
  const reaction=p.reaction
  const spring=reaction?Math.cos(reaction.age*21)*Math.exp(-reaction.age*10)*reaction.amount:0
  let stretch=1+motion*(spring*1.26+(p.grounded?-.045+Math.abs(stride)*.058:p.vy>10?.15:-.065))
  // Key poses with easing instead of a plain sine wobble: crouch before the
  // leap, hold the squash on landing, then release with an overshoot.
  if(reaction&&!lessMotion){
    if(reaction.kind==='jump'){
      stretch=reaction.age<.08?.84+.1*easeInOut(reaction.age/.08)
        :.94+.19*easeOutBack(Math.min(1,(reaction.age-.08)/.22))
    }else if(reaction.kind==='land'){
      stretch=reaction.age<.1?.8
        :.8+.2*easeOutBack(Math.min(1,(reaction.age-.1)/.26))
    }
  }
  const puff=easeInOut(Math.min(1,inhale))
  const attack=p.flash>0?(1-p.flash/.26):0
  const floatBob=p.floating&&!lessMotion?Math.sin(time*2.1+index)*3.2:0
  const bodyY=27+bounce+floatBob-(p.power==='stone'&&p.flash>0?6*Math.sin(attack*Math.PI):0)
  const bodyLean=(p.running?.12:0)-(p.flash>0?.19:0)+(p.floating&&!lessMotion?Math.sin(time*1.7+index)*.09:0)
  ellipsoid(parts,shape.color,0,bodyY,0,(24+puff*6)/stretch,23*stretch,20+puff*3,0,bodyLean)
  ellipsoid(parts,shape.wing,0,bodyY-7,11,13,10,9)
  for(const side of [-1,1]){
    const step=stride*side
    const flight=p.grounded?0:7
    const stepUp=Math.max(0,step)*8
    const sole=p.form==='spring'?'#e9b658':shape.mark==='葉'?'#247b72':'#b64977'
    const footZ=p.grounded?step*12:0
    ellipsoid(parts,sole,side*10,5+stepUp+flight,footZ,9.5,5.5,13.5,side*.1,step*.35)
    if(p.form==='spring')ellipsoid(parts,'#f8e28c',side*10,8+stepUp+flight,footZ,7,2,9)
    const flap=celebration?-.95:p.flash>0?-.9+attack*2.4:p.charge>.13?-.85:Math.sin(time*(p.floating?13:9)+index)*.55*motion
    const wing=side*(p.floating?21:19)
    for(let feather=0;feather<2;feather++){
      ellipsoid(parts,shape.wing,wing+side*feather*(celebration?1:3),bodyY+(celebration?12+feather*5:2-feather*3),p.flash>0?12*attack:0,
        9.5-feather*1.5,4.6,6.5,side*(celebration?-flap:flap+.2*feather),p.flash>0?-.54:0)
    }
  }
  if(p.power==='breeze'){
    ellipsoid(parts,shape.mark==='葉'?'#379d7d':'#6bc7a4',-5,bodyY+23,0,4,12,5,-.48)
    ellipsoid(parts,'#b8e894',6,bodyY+22,0,4,10,5,.62)
  }else copyHat(parts,p,bodyY+17)
  if(shape.mark==='葉')ellipsoid(parts,'#f3cf70',0,bodyY-12,16,15,3,4)
  if(p.form==='sail')ellipsoid(parts,'#dcf095',0,bodyY+11,-14,26,4,13,0,-.55)
  const spin=celebration?celebration.progress:p.flash>0&&(p.power==='vortex'||p.power==='breeze')?attack:0
  const yaw=Math.atan2(p.dx,p.dz)+(lessMotion?0:spin*TAU)
  const position={x:p.x,z:p.z,y}
  // Draw the hero larger than its collision size so the face reads on screen.
  const HERO_SCALE=1.24
  const scaleParts=list=>list.forEach(part=>{part.x*=HERO_SCALE;part.y*=HERO_SCALE;part.z*=HERO_SCALE;part.rx*=HERO_SCALE;part.ry*=HERO_SCALE;part.rz*=HERO_SCALE})
  scaleParts(parts)
  drawMesh(ctx,project,position,yaw,parts)

  // Paint only the facial details on the camera-facing surface of the body.
  const relativeYaw=yaw-cameraYaw
  const viewX=Math.sin(relativeYaw)
  const viewZ=-Math.cos(relativeYaw)
  const facesCamera=(x,y,z)=>viewX*x/(24*24)+cameraPitch*y/(23*23)+viewZ*z/(20*20)>0
  const face=[]
  const eyeZ=21
  const blink=!lessMotion&&((time+index*.8)%4.2)<.09
  for(const side of [-1,1]){
    const eyeX=side*7
    if(facesCamera(eyeX,5,eyeZ)){
      ellipsoid(face,'#422943',eyeX,bodyY+5,eyeZ,4.2,blink?1.1:7.2,2.4)
      if(!blink)ellipsoid(face,'#fff6dc',eyeX-.8,bodyY+7.6,eyeZ+1.6,1.35,1.8,1)
    }
    if(facesCamera(side*13,-1,16)){
      ellipsoid(face,shape.mark==='葉'?'#f2b84b':'#f45d8f',side*13.5,bodyY-1.5,16,5.6+puff*1.6,3.7+puff,2.5)
    }
  }
  if(facesCamera(0,-2,20))ellipsoid(face,'#713b5a',0,bodyY-2.5,20,2.8+puff*5.2,1.9+puff*4.6,1.2)
  scaleParts(face)
  drawMesh(ctx,project,position,yaw,face)
}

// Enemies use the same projected mesh as the hero so their feet, facing and
// size agree with the terrain instead of reading as flat screen stickers.
export function drawEnemyModel(ctx,project,enemy,look,time,lessMotion,cameraYaw,cameraPitch){
  const parts=[]
  const motion=lessMotion?.25:1
  const ready=enemy.pose==='ready',strike=enemy.pose==='strike',rest=enemy.pose==='rest'
  const phase=time*(enemy.style==='drift'?5.2:7.4)+(enemy.index??0)*1.7
  const hop=ready||strike||rest?0:Math.abs(Math.sin(phase))*5*motion
  // Anticipation crouch, strike stretch, tired pant: pose reads at a glance.
  const squash=ready?.82:strike?1.14:rest?1+Math.sin(time*9)*.045*motion:1+Math.sin(phase)*.07*motion
  const widen=ready?1.14:strike?.9:1
  const add=(color,x,y,z,rx,ry,rz,roll=0,pitch=0)=>ellipsoid(parts,color,
    x*widen,(y+hop)*squash,z,rx*widen,ry*squash,rz,roll,pitch)
  const gem=(points,...args)=>{add(...args);parts.at(-1).points=points}
  let face={eyeY:26,eyeZ:22,eyeX:8,mouthY:18,mouthZ:23,cheek:'#ffb3a0'}
  switch(enemy.kind){
    case 'stone':{
      gem(rockMesh,'#b08a68',0,25,0,27,24,23)
      gem(rockMesh,look.accent,-13,40,6,13,10,11,.3)
      gem(rockMesh,'#8a6248',14,42,-5,12,11,10,-.35)
      add('#6fae62',-5,46,10,15,6,10,.25)          // moss cap
      add('#8fd07a',9,43,12,8,4,6,-.4)
      add('#8fd07a',4,50,10,7,3.5,5,-.3)
      for(const side of [-1,1]){
        add('#8a6248',side*27,16,2,8,13,9,side*.5) // stubby arms
        add('#6e4f3a',side*13,4,8,10,5,12)         // feet
      }
      add('#5d4634',0,13,20,12,4,4)                // jaw shadow
      face={eyeY:31,eyeZ:22,eyeX:9,mouthY:19,mouthZ:23,cheek:'#c99a72',brow:true}
      break
    }
    case 'fire':{
      add(look.body,0,24,0,22,23,19)
      add(look.accent,0,42,-2,15,20,13,.12)
      add('#ff9a4d',-9,50,-3,8,15,7,-.4)
      add('#ffc95e',8,54,-2,7,17,6,.35)
      add('#fff0a8',0,30,12,11,14,8)               // bright core
      add('#fff8cf',0,22,17,6,8,4)
      for(const side of [-1,1]){
        add('#d94f30',side*21,20,2,6,10,6,side*.7) // flame arms
        add('#8a4a35',side*10,3,7,8,4.5,10)        // feet
      }
      face={eyeY:30,eyeZ:19,eyeX:8,mouthY:20,mouthZ:20,cheek:'#ffb37a'}
      break
    }
    case 'spark':{
      add(look.body,0,25,0,24,23,20)
      add('#8fc7f2',0,16,12,14,11,9)               // pale belly
      gem(crestMesh,look.accent,0,52,0,9,17,7,.15) // lightning crest
      gem(crestMesh,'#fff3a0',-13,46,-2,6,11,5,-.5)
      gem(crestMesh,'#fff3a0',13,46,-2,6,11,5,.5)
      for(const side of [-1,1]){
        add('#3d7fc4',side*24,20,2,7,10,7,side*.6) // arms
        add('#2f5f96',side*11,3,8,9,4.5,11)        // feet
        add(look.accent,side*17,24,15,5,5,3)       // cheek sparks
      }
      face={eyeY:31,eyeZ:20,eyeX:8.5,mouthY:21,mouthZ:21,cheek:'#ffe98a'}
      break
    }
    default:{ // vortex leaf slime
      add(look.body,0,23,0,25,22,21)
      add('#8fe0a4',0,14,12,15,11,9)               // pale belly
      add('#3f9e5f',0,45,0,4,7,4,-.2)              // sprout stem
      add(look.accent,-8,52,0,11,4.5,6,-.55)       // leaves
      add('#7ed957',8,54,1,10,4,5.5,.6)
      for(const side of [-1,1]){
        add('#45a869',side*24,17,3,6.5,9,6.5,side*.65)
        add('#2f7d4c',side*11,3,9,9,4.5,11)
      }
      face={eyeY:28,eyeZ:21,eyeX:8.5,mouthY:18,mouthZ:22,cheek:'#ffb3c8'}
    }
  }
  if(enemy.style==='guard')add('#cfe8ff',0,26,17,20,24,5) // shield plate reads as guard
  const yaw=ready||strike?Math.atan2(enemy.aimX||0,enemy.aimZ||1)
    :cameraYaw+Math.PI+Math.sin(phase*.5)*.35*motion
  const position={x:enemy.x,z:enemy.z,y:enemy.h}
  drawMesh(ctx,project,position,yaw,parts)
  // Face painted only while that surface turns toward the camera.
  parts.length=0
  const relativeYaw=yaw-cameraYaw
  const viewX=Math.sin(relativeYaw),viewZ=-Math.cos(relativeYaw)
  const sees=(x,y,z)=>viewX*x/576+cameraPitch*(y-24)/529+viewZ*z/441>0
  for(const side of [-1,1]){
    const x=side*face.eyeX
    if(sees(x,face.eyeY,face.eyeZ)){
      add('#26304a',x,face.eyeY,face.eyeZ,3.4,ready?2.2:5.6,2)
      if(!ready)add('#fff8e1',x-.8,face.eyeY+2,face.eyeZ+1.4,1.15,1.5,.8)
      if(face.brow)add('#4c382a',x,face.eyeY+7,face.eyeZ,5.5,2,2,side*(ready?-.5:-.28))
    }
    if(sees(side*15,face.mouthY+2,face.eyeZ-4))
      add(face.cheek,side*15.5,face.mouthY+2,face.eyeZ-5,4.6,3,2.2)
  }
  if(sees(0,face.mouthY,face.mouthZ))
    add(strike?'#a33e4e':'#5d3a4a',0,face.mouthY,face.mouthZ,strike?4.6:3.2,strike?3.6:2,1.4)
  drawMesh(ctx,project,position,yaw,parts)
}

export function drawBossModel(ctx,project,b,time,lessMotion,cameraYaw,cameraPitch){
  const parts=[]
  const motion=lessMotion?.28:1
  const preparing=b.state==='aim',launch=b.state==='attack'
  const progress=b.poseProgress??0
  const windup=preparing?progress**.65:0
  const strike=launch?Math.sin(Math.PI*progress):0
  const yaw=b.attackYaw??Math.PI
  const wingBeat=Math.sin(time*(launch?21:12))*motion
  const lantern=b.shape==='lantern'
  const scaleX=lantern?1+(strike*.28-windup*.32)*motion:1
  const scaleY=lantern?1+(strike*.21-windup*.27)*motion:1
  const scaleZ=scaleX
  const shell=b.color, accent=b.accent
  const eyeY=44
  let face
  const part=(color,x,y,z,rx,ry,rz,roll=0,pitch=0)=>ellipsoid(parts,color,
    x*scaleX,y*scaleY,z*scaleZ,rx*scaleX,ry*scaleY,rz*scaleZ,roll,pitch)
  switch(b.shape){
    case 'log':{
      const roll=(launch?progress*TAU*2:-windup*.35)*motion
      const rollingPart=(color,x,y,z,rx,ry,rz,tilt=0)=>{
        const dy=y-40
        part(color,x,40+dy*Math.cos(roll)-z*Math.sin(roll),dy*Math.sin(roll)+z*Math.cos(roll),rx,ry,rz,tilt,roll)
      }
      rollingPart(shell,0,40,0,46,launch?38:42,40)
      rollingPart('#e8af76',0,42,29,33,32,10)
      rollingPart('#bb854d',0,42,37,25,24,3)
      rollingPart('#f0c887',0,42,39,19,18,3)
      for(const side of [-1,1]){
        rollingPart(accent,side*24,79,0,10,17,8,side*.63)
        rollingPart('#765740',side*26,9,0,12,11,16,side*.25)
      }
      drawMesh(ctx,project,b,yaw,parts)

      // The face is painted onto the end grain and turns with it as the log rolls.
      parts.length=0
      const relativeYaw=yaw-cameraYaw
      const seesFace=(x,y,z)=>{
        const dy=(y-40)/42
        const forward=z/40
        const normalY=dy*Math.cos(roll)-forward*Math.sin(roll)
        const normalZ=dy*Math.sin(roll)+forward*Math.cos(roll)
        return Math.sin(relativeYaw)*x/46+cameraPitch*normalY-Math.cos(relativeYaw)*normalZ>0
      }
      for(const side of [-1,1]){
        const x=side*12
        if(!seesFace(x,eyeY,42))continue
        rollingPart('#29263e',x,eyeY,42,4.6,preparing?3:6.7,2.2,preparing?side*-.24:0)
        if(!preparing)rollingPart('#fff8e1',x-1,eyeY+2,44.1,1.35,1.5,.9)
      }
      if(seesFace(0,33,42))rollingPart('#65412e',0,33,42,preparing?5:7,b.state==='open'?3.4:2,1.5)
      drawMesh(ctx,project,b,yaw,parts)
      return
    }
    case 'moth':
      part('#67528c',0,43,0,18,36,21)
      for(const side of [-1,1]){
        const flap=wingBeat*(launch?.65:.3)
        part(shell,side*34,47+wingBeat*8,0,30,26,8,side*(.47+flap),flap)
        part(accent,side*46,48+wingBeat*10,5,15,12,4,side*(.36+flap))
        part('#6a5194',side*45,47+wingBeat*10,8,6,6,3)
        part(accent,side*11,79,7,4,13,4,side*.55)
      }
      face={eyeY:61,eyeZ:20,eyeX:10,mouthY:49,mouthZ:22,mouthColor:'#513a73'}
      break
    case 'crab':
      part(shell,0,31,0,42,28,36)
      part(accent,0,43,8,38,13,28)
      for(const side of [-1,1]){
        for(let i=0;i<3;i++)part(shell,side*(29+i*4),11,-17+i*15,14,5,5,side*(-.3+windup*.14-strike*.2))
        const lift=5+(windup*41-strike*12)*motion
        const reach=(strike*42-windup*13)*motion
        const swing=side*(.45+windup*.66-strike*.57)
        part(shell,side*43,31+lift,14+reach*.6,14,8,17,swing)
        part(accent,side*53,38+lift,21+reach,17,13,16,swing)
        part(shell,side*50,44+lift+windup*6,34+reach,10,6,9,swing)
        part(accent,side*61,36+lift-windup*6,31+reach,8,5,10,swing)
      }
      face={eyeY:47,eyeZ:35,eyeX:12,mouthY:35,mouthZ:36,mouthColor:'#7e362e'}
      break
    case 'owl':
      part(shell,0,41,0,34,41,30)
      for(const side of [-1,1]){
        const wing=(wingBeat*(preparing?15:7)+strike*13)*motion
        part(shell,side*34,38+wing,0,13,29,11,side*(.43+wingBeat*.45))
        part(accent,side*37,29+wing,3,10,15,7,side*.4)
        part('#f1e8dc',side*13,60,20,14,16,10)
        part(shell,side*19,80,0,7,14,6,side*.4)
      }
      face={eyeY:61,eyeZ:31,eyeX:13,mouthY:46,mouthZ:34,mouthColor:'#ecb85e'}
      break
    default:
      part(shell,0,39,0,36,38,31)
      part('#65486d',0,74,0,39,8,33)
      part('#65486d',0,9,0,40,10,33)
      part(accent,0,43,22,16+strike*10-windup*6,26,12)
      part('#fff2bc',0,45,31,8+strike*4-windup*3,18,4)
      face={eyeY:51,eyeZ:36,eyeX:8,mouthY:41,mouthZ:36,mouthColor:'#74402e'}
  }
  drawMesh(ctx,project,b,yaw,parts)
  parts.length=0
  // Paint facial features over the shell while their surface faces the camera.
  const relativeYaw=yaw-cameraYaw
  const viewX=Math.sin(relativeYaw),viewZ=-Math.cos(relativeYaw)
  const {eyeX,eyeY:height,eyeZ,mouthY,mouthZ,mouthColor}=face
  for(const side of [-1,1]){
    const x=side*eyeX
    if(viewX*side*.31+viewZ+cameraPitch*.12<=0)continue
    part('#29263e',x,height,eyeZ,4.6,preparing?3.4:6.7,2.2,side*(preparing?-.27:.05))
    part('#fff8e1',x-1,height+(preparing?1:2),eyeZ+2,1.35,1.5,.9)
  }
  if(viewZ>0){
    const beak=b.shape==='owl'
    part(mouthColor,0,mouthY,mouthZ,beak?6:5,beak?6:launch?3.4:2.1,beak?4:1.6)
  }
  drawMesh(ctx,project,b,yaw,parts)
}
