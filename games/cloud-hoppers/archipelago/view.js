import {drawHeroModel,drawBossModel} from './actors.js?v=46'
import {abilities, regions, plateHeight, enemyTypes, copyLocks} from './world.js?v=33'
import {gatesOpen, floorBelow, nearbySkillPost, residentAction, stageResident, recoveryTime, pickupDuration} from './engine.js?v=46'

// Follow the next stretch of the course rather than rotating under a held
// screen-relative movement input. Look ahead through corners for a smooth turn.
function courseHeading(nodes,player){
  let nearest=Infinity,index=1,progress=0
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i],dx=b.x-a.x,dz=b.z-a.z
    const length=dx*dx+dz*dz
    if(!length)continue
    const t=Math.max(0,Math.min(1,((player.x-a.x)*dx+(player.z-a.z)*dz)/length))
    const distance=(player.x-a.x-t*dx)**2+(player.z-a.z-t*dz)**2
    if(distance<nearest){nearest=distance;index=i;progress=t}
  }
  const from=nodes[index-1],to=nodes[index]
  let x=from.x+(to.x-from.x)*progress,z=from.z+(to.z-from.z)*progress
  const startX=x,startZ=z
  let ahead=155
  for(let i=index;i<nodes.length&&ahead>0;i++){
    const target=nodes[i],dx=target.x-x,dz=target.z-z
    const length=Math.hypot(dx,dz)
    if(length<=ahead){x=target.x;z=target.z;ahead-=length}
    else {x+=dx*ahead/length;z+=dz*ahead/length;ahead=0}
  }
  return Math.abs(x-startX)+Math.abs(z-startZ)>1
    ?Math.atan2(x-startX,z-startZ):Math.atan2(to.x-from.x,to.z-from.z)
}

export function makeView(canvas){
  const ctx=canvas.getContext('2d',{alpha:false})
  let width=0,height=0,ratio=1,cameraX=0,cameraZ=0,cameraZoom=1,cameraLift=0,cameraYaw=0,cameraPitch=.44,viewCos=1,viewSin=0,projectionScale=1
  let needsDraw=true
  const sizeObserver=new ResizeObserver(()=>{
    const box=canvas.getBoundingClientRect()
    ratio=Math.min(devicePixelRatio||1,1.65)
    width=box.width;height=box.height
    const pixelWidth=Math.round(width*ratio),pixelHeight=Math.round(height*ratio)
    if(canvas.width===pixelWidth&&canvas.height===pixelHeight)return
    canvas.width=pixelWidth;canvas.height=pixelHeight;needsDraw=true
  })
  sizeObserver.observe(canvas)

  function project(x,z,y=0){
    const dx=x-cameraX,dz=z-cameraZ
    const depth=dz*viewCos+dx*viewSin
    const horizontal=dx*viewCos-dz*viewSin
    const size=Math.min(1.85,900/Math.max(490,900+depth))
    const unit=projectionScale*size
    return {x:width*.5+horizontal*unit,y:height*.75-(depth*cameraPitch+y-cameraLift)*unit,s:unit,depth:depth-y*.42}
  }

  function oval(x,y,w,h,color,angle=0){
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,w),Math.max(.1,h),angle,0,Math.PI*2);ctx.fill()
  }
  function polygon(points,color,stroke){
    ctx.beginPath()
    points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y))
    ctx.closePath();ctx.fillStyle=color;ctx.fill()
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}
  }
  function caption(value,x,y,size,color='#fff9d4'){
    ctx.font='800 '+size+'px system-ui'
    ctx.lineJoin='round';ctx.lineWidth=3.6;ctx.strokeStyle='#223e48';ctx.textAlign='center'
    ctx.strokeText(value,x,y);ctx.fillStyle=color;ctx.fillText(value,x,y)
  }

  function scenery(theme,time,region){
    const sky=ctx.createLinearGradient(0,0,0,height)
    sky.addColorStop(0,theme.sky[0]);sky.addColorStop(.73,theme.sky[1]);sky.addColorStop(1,'#d5ede0')
    ctx.fillStyle=sky;ctx.fillRect(0,0,width,height)
    oval(width*.74-cameraX*.021,height*.23,Math.max(20,height*.09),Math.max(20,height*.09),'#fff0c3be')
    for(let i=0;i<11;i++){
      const x=((i*width*.197+time*(4+i%3)-cameraX*.06)%(width*1.55)+width*1.55)%(width*1.55)-width*.19
      const y=height*(.18+(i%5)*.091)
      oval(x,y,width*.095,height*.038,'#f8fff385')
      oval(x+width*.016,y-height*.015,width*.053,height*.039,'#fffdeaa0')
    }
    for(const layer of [0,1,2]){
      const depth=(layer+1)/3
      const drift=cameraX*(.016+depth*.062)+cameraZ*(.011+depth*.034)
      ctx.save();ctx.globalAlpha=.15+depth*.48
      for(let i=0;i<7;i++){
        const x=((i*width*.247-drift*(i%2?.65:1))%(width*1.7)+width*1.7)%(width*1.7)-width*.23
        const y=height*(.33+depth*.25+(i%3)*.038)
        const span=width*(.055+depth*.09)*(i%2?.83:1)
        const rock=height*(.028+depth*.12)
        polygon([{x:x-span*.76,y},{x:x+span*.61,y:y-rock*.16},{x:x+span,y:y+rock*.12},
          {x:x+span*.24,y:y+rock},{x:x-span*.42,y:y+rock*.69}],theme.side)
        oval(x+span*.075,y,span*.85,rock*.15,theme.land)
        if(i%2)drawMotif(x,y-rock*.07,rock*.094,theme,region)
        if(i%3===1)oval(x-span*.55,y+rock*.39,span*.9,rock*.105,'#f1fcf0ad')
      }
      ctx.restore()
    }
    const haze=ctx.createLinearGradient(0,height*.36,0,height)
    haze.addColorStop(0,'#eaf4e600');haze.addColorStop(.55,'#e8f6ec55');haze.addColorStop(1,'#eefbf5d9')
    ctx.fillStyle=haze;ctx.fillRect(0,height*.36,width,height*.64)
  }

  function drawMotif(x,y,u,theme,region){
    if(region===0){
      ctx.fillStyle='#795c4a';ctx.fillRect(x-u*.32,y-u*7,u*.64,u*7)
      oval(x,y-u*7,u*2.6,u*4.3,'#3c8d68')
      oval(x-u*1.1,y-u*8.6,u*1.4,u*2.4,'#77c889')
    }else if(region===1){
      polygon([{x:x-u*2,y},{x:x-u,y:y-u*8},{x:x+u*2.1,y:y-u*5},{x:x+u*2.4,y}], '#8f85c8','#ccd8ff')
      polygon([{x:x-u,y:y-u*8},{x:x+u*.1,y},{x:x-u*2,y}], '#cec8ed')
    }else if(region===2){
      polygon([{x:x-u*3,y},{x:x-u*2.6,y:y-u*4},{x:x+u*.6,y:y-u*6},{x:x+u*3,y:y-u*2},{x:x+u*3.6,y}],theme.side)
      polygon([{x:x-u*2.6,y:y-u*4},{x:x+u*.6,y:y-u*6},{x:x+u*3,y:y-u*2}], '#e2b28f')
    }else{
      polygon([{x:x-u*2.4,y},{x:x-u*1.6,y:y-u*8},{x:x+u*1.6,y:y-u*8},{x:x+u*2.4,y}], '#506885')
      polygon([{x:x-u*2.4,y:y-u*8},{x,y:y-u*11},{x:x+u*2.4,y:y-u*8}], '#927579')
      oval(x,y-u*6.6,u*.66,u*.93,'#ffe4a3')
    }
  }

  function ground(plate,theme,region,rail,platforms){
    const {x,z,w,d,h}=plate
    const far=plateHeight(plate,z+d)
    const a=project(x-w/2,z,h),b=project(x+w/2,z,h),c=project(x+w/2,z+d,far),e=project(x-w/2,z+d,far)
    polygon([a,b,project(x+w/2,z,h-80),project(x-w/2,z,h-80)],theme.side,'#253e4b40')
    polygon([b,c,project(x+w/2,z+d,far-80),project(x+w/2,z,h-80)],'#29485a80')
    polygon([a,e,project(x-w/2,z+d,far-80),project(x-w/2,z,h-80)],theme.side)
    polygon([a,b,c,e],plate.sidePath?theme.tint:theme.land,'#263f4d')
    // Round the plateau corners so the terrain reads soft, not cut out.
    for(const corner of [a,b,c,e])oval(corner.x,corner.y,11*corner.s,6.5*corner.s,plate.sidePath?theme.tint:theme.land)
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(e.x,e.y);ctx.closePath()
    ctx.strokeStyle='#fff4c7';ctx.lineWidth=2;ctx.stroke()
    const rim=project(x+w/2,z,h-7),rimLeft=project(x-w/2,z,h-7)
    polygon([a,b,rim,rimLeft],'#3a5258a6')
    if(rail){
      const edges=[
        [x-w/2,z,0,1,d,-1,0],[x+w/2,z,0,1,d,1,0],
        [x-w/2,z,1,0,w,0,-1],[x-w/2,z+d,1,0,w,0,1]
      ]
      for(const [sx,sz,dx,dz,length,nx,nz] of edges){
        for(let offset=0;offset<length;offset+=56){
          const end=Math.min(offset+56,length),middle=(offset+end)/2
          const px=sx+dx*middle+nx*3,pz=sz+dz*middle+nz*3
          const joins=platforms.some(other=>other!==plate&&Math.abs(plateHeight(other,pz)-plateHeight(plate,pz))<=38&&
            Math.abs(px-other.x)<=other.w/2&&pz>=other.z&&pz<=other.z+other.d)
          if(joins)continue
          const base=project(sx+dx*offset,sz+dz*offset,plateHeight(plate,sz+dz*offset))
          const top=project(sx+dx*offset,sz+dz*offset,plateHeight(plate,sz+dz*offset)+24)
          const reach=project(sx+dx*end,sz+dz*end,plateHeight(plate,sz+dz*end)+24)
          ctx.strokeStyle='#fff4bd';ctx.lineWidth=Math.max(1,3*top.s)
          ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.lineTo(top.x,top.y)
          ctx.lineTo(reach.x,reach.y);ctx.stroke()
        }
      }
    }
    for(let i=0;i<7;i++){
      const pos=project(x-w*.45+i*w*.15,z+10,h-14)
      const low=project(x-w*.39+i*w*.13,z+10,h-68)
      polygon([{x:pos.x-3*pos.s,y:pos.y},{x:pos.x+7*pos.s,y:pos.y},{x:low.x,y:low.y}], '#ccd4b240')
    }
    for(let i=0;i<38;i++){
      const at=z+(i*.317%1)*d
      const pos=project(x+Math.sin(i*3.9)*w*.45,at,plateHeight(plate,at)+.3)
      if(i%4===0){
        oval(pos.x,pos.y,5*pos.s,2*pos.s,'#244d4a42')
        const petal=['#fff4af','#ffd7e8','#ffffff','#ffe0b2'][i%4]
        for(let k=0;k<5;k++){const ang=k/5*Math.PI*2
          oval(pos.x+Math.cos(ang)*2.6*pos.s,pos.y-3*pos.s+Math.sin(ang)*1.7*pos.s,1.9*pos.s,1.5*pos.s,petal)}
        oval(pos.x,pos.y-3*pos.s,1.5*pos.s,1.5*pos.s,'#f7c948')
      }else if(i%3===0){
        ctx.strokeStyle='#dff5c9a6';ctx.lineWidth=Math.max(1,1.4*pos.s);ctx.lineCap='round'
        for(let k=-1;k<=1;k++){ctx.beginPath();ctx.moveTo(pos.x+k*2*pos.s,pos.y)
          ctx.quadraticCurveTo(pos.x+k*3.4*pos.s,pos.y-4*pos.s,pos.x+k*4.6*pos.s,pos.y-6.5*pos.s);ctx.stroke()}
      }else oval(pos.x,pos.y,2.8*pos.s,1.05*pos.s,'#edf2c578')
    }
  }

  function contactShadow(run,x,z,y,radius){
    const h=floorBelow(run,{x,z,y})
    if(!Number.isFinite(h))return
    const floor=project(x,z,h)
    const spread=Math.min(1,Math.max(0,y-h)/190)
    const w=radius*floor.s*(1+spread*.43),v=w*.34
    oval(floor.x,floor.y,w,v,'rgba(16,34,48,'+(.28-spread*.17)+')')
    oval(floor.x,floor.y,w*.68,v*.68,'rgba(22,37,49,'+(.23-spread*.19)+')')
  }

  function blockModel(x,z,y,yaw,w,d,height,colors,face=false){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const at=(side,front,up)=>project(x+side*c+front*s,z+front*c-side*s,y+up)
    const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
    const sides=corners.map(([sx,sz],i)=>{
      const [ex,ez]=corners[(i+1)%4]
      const middle=at((sx+ex)/2,(sz+ez)/2,height/2)
      return {i,depth:middle.depth,points:[at(sx,sz,0),at(ex,ez,0),at(ex,ez,height),at(sx,sz,height)]}
    }).sort((a,b)=>b.depth-a.depth)
    for(const side of sides)polygon(side.points,colors[side.i%2],colors[3])
    polygon(corners.map(([sx,sz])=>at(sx,sz,height)),colors[2],colors[3])
    if(face&&Math.cos(yaw-cameraYaw)<-.22){
      for(const side of [-1,1]){
        const q=at(side*13,d/2+.3,height*.58)
        oval(q.x,q.y,3.4*q.s,5.2*q.s,'#302b45')
        oval(q.x-q.s,q.y-2*q.s,1.1*q.s,1.4*q.s,'#fff7ed')
      }
      const mouth=at(0,d/2+.3,height*.4)
      oval(mouth.x,mouth.y,4*mouth.s,2.7*mouth.s,'#70425c')
    }
  }

  function player(run,p,index,time,easyMotion){
    const recovery=p.returning?Math.max(0,p.recovering/recoveryTime):0
    const visualY=p.y+(easyMotion?16:84)*recovery**1.45
    const origin=project(p.x,p.z,visualY)
    const s=origin.s
    contactShadow(run,p.x,p.z,visualY,29)
    if(recovery){
      const q=project(p.x,p.z,p.y)
      ctx.strokeStyle=p.hero.wing;ctx.lineWidth=2
      ctx.beginPath();ctx.ellipse(q.x,q.y,26*q.s,9*q.s,0,0,Math.PI*2);ctx.stroke()
      caption('もどってる',origin.x,origin.y-70*s,12)
    }
    ctx.save()
    ctx.globalAlpha=p.down?.48:p.stun&&!easyMotion?.78+.22*Math.sin(time*31):1
    if(p.guard||p.charge>.28){
      ctx.strokeStyle=p.guard?'#bdeaff':'#fff1a9';ctx.lineWidth=2.4
      ctx.beginPath();ctx.ellipse(origin.x,origin.y-26*s,35*s,31*s,0,0,Math.PI*2);ctx.stroke()
    }
    const celebration=run.pickup?.player===p?{progress:Math.min(1,run.pickup.elapsed/pickupDuration)}:null
    if(p.form==='block'){
      const pulse=easyMotion?0:Math.sin(p.flash/.26*Math.PI)
      const spin=celebration&&!easyMotion?celebration.progress*Math.PI*2:0
      blockModel(p.x,p.z,visualY,Math.atan2(p.dx,p.dz)+spin,71+pulse*11,57,62-pulse*14,
        ['#cf7494','#a54c76','#ffc1cc','#753d59'],true)
    }else drawHeroModel(ctx,project,p,visualY,time,index,easyMotion,celebration,cameraYaw,cameraPitch,run.inhale?.player===p?Math.min(1,run.inhale.elapsed/.34):0)
    if(p.flash>0&&p.attackDirection&&(p.power==='breeze'||p.form==='block')){
      const {dx,dz}=p.attackDirection
      const progress=1-p.flash/.26
      const rings=easyMotion?1:3
      for(let ring=0;ring<rings;ring++){
        const reach=24+progress*96+ring*16
        const radius=13+progress*31+ring*4
        ctx.globalAlpha=(1-progress)*(.93-ring*.17)
        ctx.strokeStyle='#f5ffff'
        ctx.lineWidth=Math.max(1.4,s*(ring===0?4:2.6))
        ctx.beginPath()
        for(let step=0;step<=20;step++){
          const angle=step/20*Math.PI*(ring===0?2:1.26)+ring*1.2
          const side=Math.cos(angle)*radius
          const point=project(p.x+dx*reach+dz*side,p.z+dz*reach-dx*side,visualY+28+Math.sin(angle)*radius*.64)
          if(step===0)ctx.moveTo(point.x,point.y)
          else ctx.lineTo(point.x,point.y)
        }
        ctx.stroke()
      }
      ctx.globalAlpha=1
    }
    if(p.power!=='breeze'&&p.form!=='block'&&p.flash>0)caption(abilities[p.power].icon,origin.x+22*s,origin.y-62*s,11,abilities[p.power].color)
    ctx.restore()
    if(p.down||index>0)caption(p.down?'たすけて':(p.seat+1)+'P',origin.x,origin.y-66*s,12)
  }

  function drawEnemy(run,enemy,time){
    const q=project(enemy.x,enemy.z,enemy.h)
    const look=enemyTypes[enemy.kind]??enemyTypes.vortex
    const ready=enemy.pose==='ready',strike=enemy.pose==='strike'
    contactShadow(run,enemy.x,enemy.z,enemy.h,22)
    ctx.save()
    ctx.translate(q.x,q.y);ctx.scale(q.s,q.s)
    const shift=ready?5:enemy.style==='drift'&&!run.settings.lessMotion?Math.sin(time*8)*5:0
    ctx.translate(0,shift)
    const lean=enemy.aimX||.55
    ctx.rotate(strike?lean*.38:ready?-lean*.29:0)
    ctx.scale(strike?1.2:ready?.86:1,strike?.8:ready?1.21:1)
    if(enemy.kind==='stone'){
      polygon([{x:-22,y:-3},{x:-24,y:-25},{x:-14,y:-35},{x:16,y:-34},{x:25,y:-23},{x:23,y:-5}],look.body,'#5a453a')
      polygon([{x:-24,y:-25},{x:-14,y:-35},{x:16,y:-34},{x:25,y:-23},{x:-13,y:-20}],look.accent)
      polygon([{x:13,y:-20},{x:25,y:-23},{x:23,y:-5},{x:14,y:-3}], '#73503d')
    }else if(enemy.kind==='fire'){
      oval(0,-16,19,15,look.body)
      polygon([{x:-14,y:-25},{x:-14,y:-40},{x:-3,y:-33},{x:2,y:-54},{x:13,y:-37},{x:15,y:-23}],look.accent,'#ca4934')
      oval(2,-32,4,9,'#fff19f',.12)
    }else if(enemy.kind==='spark'){
      polygon(Array.from({length:20},(_,i)=>{
        const a=i*Math.PI/10,r=i%2?16:27
        return {x:r*Math.cos(a),y:-19+.86*r*Math.sin(a)}
      }),look.accent,'#b7912b')
      oval(0,-18,16,14,look.body)
      polygon([{x:0,y:-45},{x:9,y:-43},{x:3,y:-35},{x:10,y:-35},{x:-2,y:-24},{x:0,y:-34},{x:-5,y:-34}],'#fff4a0','#a87522')
    }else{
      oval(0,-15,22,15,look.body)
      oval(-6,-22,10,6,'#83d8a0')
      oval(-4,-33,13,5,look.accent,-.54)
      oval(9,-39,14,5,'#4c9b59',.73)
    }
    oval(-6,-16,2.5,ready?2:4,'#202f47')
    oval(6,-16,2.5,ready?2:4,'#202f47')
    if(strike)oval(0,-9,5,3,'#a85556')
    ctx.restore()
    caption(look.name,q.x,q.y-49*q.s,Math.max(10,12*q.s))
  }

  function bossAttack(b){
    const effect=b.attackEffect
    const dx=Math.sin(b.attackYaw),dz=Math.cos(b.attackYaw)
    function trace(points,color,width){
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.beginPath()
      points.forEach((point,i)=>i?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y))
      ctx.stroke()
    }
    if(!effect){
      if(b.state==='aim'&&b.patternType==='lightning'){
        const q=project(b.target.x,b.target.z,92+b.poseProgress*32)
        trace([{x:q.x-8,y:q.y-12},{x:q.x+3,y:q.y-6},{x:q.x-3,y:q.y+3},{x:q.x+8,y:q.y+8}],'#fff1a3',2)
      }
      return
    }
    switch(b.patternType){
      case 'roll':{
        const q=project(effect.x-dx*28,effect.z-dz*28,9)
        oval(q.x,q.y,effect.radius*q.s,9*q.s,'#e8dab0aa')
        break
      }
      case 'crescent':{
        const points=Array.from({length:19},(_,i)=>{
          const f=i/9-1,side=effect.width*f,back=effect.depth*f*f
          return project(effect.x+dz*side-dx*back,effect.z-dx*side-dz*back,27+18*(1-f*f))
        })
        trace(points,'#d6b8fff2',9)
        trace(points,'#fff6ff',3)
        break
      }
      case 'sweep':{
        const points=Array.from({length:21},(_,i)=>{
          const a=b.attackYaw+effect.angle*(i/10-1)
          return project(effect.x+Math.sin(a)*effect.radius,effect.z+Math.cos(a)*effect.radius,24)
        })
        trace(points,'#ffd7a7e8',8)
        trace(points,'#fff4dd',3)
        break
      }
      case 'lightning':{
        const q=project(effect.x,effect.z,0)
        const top=project(effect.x,effect.z,245)
        const points=[top,{x:q.x-21*q.s,y:q.y-120*q.s},{x:q.x+13*q.s,y:q.y-91*q.s},{x:q.x-9*q.s,y:q.y-42*q.s},q]
        trace(points,'#ffcf70',10)
        trace(points,'#fff8d6',4)
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          trace([q,project(effect.x+Math.sin(a)*effect.radius,effect.z+Math.cos(a)*effect.radius,13)],'#fff3aa',2)
        }
        break
      }
      case 'shockwave':{
        const points=Array.from({length:33},(_,i)=>{
          const a=i*Math.PI/16
          return project(effect.x+Math.sin(a)*effect.radius,effect.z+Math.cos(a)*effect.radius,24)
        })
        trace(points,'#f2ceffa8',11)
        trace(points,'#fff4ff',3)
        break
      }
    }
  }

  function warden(run,b,time){
    const p=project(b.x,b.z,b.y)
    contactShadow(run,b.x,b.z,b.y,49)
    if(b.state==='open')oval(p.x,p.y-38*p.s,63*p.s,52*p.s,'#ffe3a968')
    drawBossModel(ctx,project,b,time,run.settings.lessMotion,cameraYaw,cameraPitch)
    const sinceHit=run.time-(b.hitAt??-Infinity)
    if(sinceHit<.16){
      ctx.strokeStyle='#fff1bc';ctx.lineWidth=2
      const scale=p.s*(1+(run.settings.lessMotion?0:sinceHit*2))
      ctx.beginPath();ctx.ellipse(p.x,p.y-42*p.s,47*scale,36*scale,0,0,Math.PI*2);ctx.stroke()
    }
    caption(b.name,p.x,p.y-110*p.s,Math.max(11,Math.min(16,p.s*15)))
  }

  function point(run,item,type,time,cleared=false){
    const p=project(item.x,item.z,item.h??0)
    const s=p.s
    if(type==='coin'||type==='glow'){
      const bob=run.settings.lessMotion?0:Math.sin(time*5+item.x)*4
      contactShadow(run,item.x,item.z,(item.h??0)+15+bob,12)
      const r=s*(5+Math.abs(Math.sin(time*4))*5),y=p.y-15*s+bob
      polygon([{x:p.x,y:y-13*s},{x:p.x+r,y:y-3*s},{x:p.x+r*.62,y:y+6*s},{x:p.x,y:y+11*s},{x:p.x-r*.62,y:y+6*s},{x:p.x-r,y:y-3*s}],
        type==='coin'?'#ffde8c':'#fff6ba','#b48055')
      oval(p.x+2*s,p.y-19*s+bob,2*s,3*s,'#fff9e9')
    }else if(type==='recovery'){
      const bob=run.settings.lessMotion?0:Math.sin(time*4)*3
      contactShadow(run,item.x,item.z,(item.h??0)+17-bob,12)
      const y=p.y-17*s+bob
      oval(p.x,y,9*s,11*s,'#b7f9b8')
      caption('+',p.x,y+4*s,Math.max(10,14*s))
    }else if(type==='friend'){
      oval(p.x,p.y,17*s,6*s,'#30465950');oval(p.x,p.y-16*s,15*s,15*s,'#fce59a')
      oval(p.x-5*s,p.y-18*s,2*s,3*s,'#304659');oval(p.x+5*s,p.y-18*s,2*s,3*s,'#304659')
      caption(run.rescued?'♪':'！',p.x,p.y-39*s,16)
    }else if(type==='bell'||type==='post'||type==='form'||type==='checkpoint'){
      oval(p.x,p.y,23*s,7*s,'#30465965')
      ctx.fillStyle='#617c75';ctx.fillRect(p.x-3*s,p.y-43*s,6*s,43*s)
      const ability=abilities[item.kind]
      oval(p.x,p.y-42*s,17*s,18*s,cleared?'#8de5b3':ability?.color??'#ffe9a8')
      caption(type==='form'?(item.form==='spring'?'↑':'帆'):ability?.icon??'◎',p.x,p.y-37*s,Math.max(10,16*s),'#fffde9')
    }else if(type==='door'){
      oval(p.x,p.y-18*s,57*s,21*s,'#15475577')
      oval(p.x,p.y-44*s,38*s,51*s,cleared?'#ffe19a':'#595a8a')
      oval(p.x,p.y-44*s,25*s,38*s,cleared?'#fff4c1':'#344866')
      caption(cleared?'ゴール':'とびら',p.x,p.y-103*s,Math.max(11,16*s))
    }
  }

  function draw(run,time,focusSeat){
    if(!width||!height||run.pause&&!needsDraw)return
    needsDraw=!run.pause
    const mid=run.players.reduce((v,p)=>({x:v.x+p.x,z:v.z+p.z}),{x:0,z:0})
    const count=run.players.length
    const focus=run.players.find(p=>p.seat===focusSeat)
    const center=focus??{x:mid.x/count,z:mid.z/count}
    const spread=focus?0:Math.max(...run.players.map(p=>Math.hypot(p.x-center.x,p.z-center.z)))
    const boss=run.boss?.health&&center.z>=run.map.arenaZ?run.boss:null
    const leader=focus??run.players.find(p=>!p.down)??run.players[0]
    const route=run.map.course
    const facing=Math.atan2(leader.dx,leader.dz)
    const course=courseHeading(route??run.map.cameraRoute,leader)
    const turn=Math.atan2(Math.sin(facing-course),Math.cos(facing-course))
    const heading=course+(Math.abs(turn)<.65?turn*.24:0)
    const chosen=boss?Math.atan2(boss.x-center.x,Math.max(120,boss.z-center.z)):heading
    const smoothing=run.settings.lessMotion?.035:.065
    const difference=Math.atan2(Math.sin(chosen-cameraYaw),Math.cos(chosen-cameraYaw))
    cameraYaw+=difference*smoothing
    const high=Math.min(1,Math.max(0,(leader.y-115)/175))
    const pitch=(run.settings.cameraHeight??.45)-high*.12
    cameraPitch+=(pitch-cameraPitch)*smoothing
    const followDistance=boss?128:104
    const targetX=center.x-Math.sin(cameraYaw)*followDistance
    const targetZ=center.z-Math.cos(cameraYaw)*followDistance
    cameraX+=(targetX-cameraX)*.11
    cameraZ+=(targetZ-cameraZ)*.11
    cameraLift+=(leader.y-cameraLift)*.09
    cameraZoom+=(Math.max(.62,1-spread/880-(boss?.12:0)-high*.15)-cameraZoom)*smoothing
    const focusPickup=run.pickup&&(!focus||run.pickup.player===focus)
    const normalCamera=focusPickup?[cameraX,cameraZ,cameraYaw,cameraPitch,cameraZoom,cameraLift]:null
    if(focusPickup){
      const {player,elapsed}=run.pickup
      cameraYaw=Math.atan2(player.dx,player.dz)+Math.PI+.38
      cameraPitch=.3
      cameraZoom=run.settings.lessMotion?1.9:1.9+.7*Math.min(1,elapsed/.16)
      cameraX=player.x-95*Math.sin(cameraYaw)
      cameraZ=player.z-95*Math.cos(cameraYaw)
      cameraLift=player.y-45
    }
    viewCos=Math.cos(cameraYaw);viewSin=Math.sin(cameraYaw)
    projectionScale=Math.min(width/425,height/332)*cameraZoom
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const theme=regions[run.stage.region]
    scenery(theme,run.settings.lessMotion?0:time,run.stage.region)
    const depth=(x,z)=>(z-cameraZ)*viewCos+(x-cameraX)*viewSin
    const visible=(x,z,margin=0)=>{
      const d=depth(x,z)
      return d>-370-margin&&d<2800+margin
    }
    const commands=[]
    const add=(z,paint,x=0)=>{
      if(visible(x,z,480))commands.push({z:depth(x,z),paint})
    }
    run.map.platforms.slice().sort((a,b)=>depth(b.x,b.z+b.d/2)-depth(a.x,a.z+a.d/2)).forEach(plate=>{
      if(visible(plate.x,plate.z+plate.d/2,Math.hypot(plate.w,plate.d)/2)){
        ground(plate,theme,run.stage.region,run.map.walkable,run.map.platforms)
      }
      const z=plate.z+plate.d*.62
      if(plate.w>260)add(z,()=>{
        const q=project(plate.x-plate.w*.46,z,plateHeight(plate,z))
        drawMotif(q.x,q.y,q.s*4.3,theme,run.stage.region)
      })
    })
    if(route)for(let i=1;i<route.length-2;i++){
      const {x,z}=route[i],next=route[i+1]
      const h=floorBelow(run,{x,z,y:Infinity})
      const length=Math.hypot(next.x-x,next.z-z)
      if(!Number.isFinite(h)||!length||!visible(x,z))continue
      const dx=(next.x-x)/length,dz=(next.z-z)/length
      ctx.beginPath()
      for(const [side,forward] of [[-12,-7],[0,8],[12,-7]]){
        const q=project(x+dx*forward+dz*side,z+dz*forward-dx*side,h+.6)
        if(side===-12)ctx.moveTo(q.x,q.y)
        else ctx.lineTo(q.x,q.y)
      }
      ctx.strokeStyle='#fff9cfb5';ctx.lineWidth=2;ctx.stroke()
    }
    for(const mark of run.map.branches??[])add(mark.z,()=>{
      const q=project(mark.x,mark.z,mark.h)
      oval(q.x,q.y,13*q.s,4*q.s,'#2b455e74')
      polygon([{x:q.x,y:q.y-41*q.s},{x:q.x+12*q.s,y:q.y-29*q.s},{x:q.x,y:q.y-17*q.s},{x:q.x-12*q.s,y:q.y-29*q.s}],'#ffe699')
      caption('✧',q.x,q.y-24*q.s,12*q.s,'#785b40')
      caption(mark.label,q.x,q.y-50*q.s,12)
    },mark.x)
    const mouthful=run.map.mouthful
    if(mouthful&&!run.blockSmashed){
      const {item,wall}=mouthful
      if(run.players[0].form!=='block')add(item.z,()=>{
        const inhale=run.inhale
        const t=inhale?Math.min(1,inhale.elapsed/.34):0
        const p=run.players[0]
        const x=item.x+(p.x-item.x)*t,z=item.z+(p.z-item.z)*t,y=item.h+(p.y+27-item.h)*t
        const size=1-t*.63
        blockModel(x,z,y,t*2,45*size,40*size,43*size,['#699fba','#447d9c','#bce6ef','#376794'])
        if(!inhale){
          const q=project(item.x,item.z,item.h+64)
          caption('タップで ほおばる',q.x,q.y,13)
        }else if(!run.settings.lessMotion){
          for(let i=0;i<8;i++){
            const a=i*.79+t*7, radius=(1-t)*37
            const q=project(x+Math.sin(a)*radius,z+Math.cos(a)*radius,y+17+i%3*6)
            oval(q.x,q.y,6*q.s,2*q.s,'#efffffaf',a)
          }
        }
      },item.x)
      add(wall.z,()=>{
        for(const side of [-1,0,1]){
          const x=wall.x+side*wall.width/3
          blockModel(x,wall.z,wall.h,0,wall.width/3-2,30,85,['#946758','#75504b','#c6a189','#563945'])
          const q=project(x,wall.z-16,wall.h+51)
          caption('ϟ',q.x,q.y,21*q.s,'#ebc8a6')
        }
        const q=project(wall.x,wall.z,wall.h+109)
        caption('ブロックで こわせる かべ',q.x,q.y,13)
      },wall.x)
    }
    const devices=run.map.devices
    if(devices){
      for(const [flag,point,label,glyph] of [
        ['windKey',devices.key,'かぜの カギ','⚿'],['fan',devices.fan,'かぜの うちわ','✦']
      ]){
        if(!point||run[flag])continue
        add(point.z,()=>{
          const bob=run.settings.lessMotion?0:Math.sin(time*4)*6
          const q=project(point.x,point.z,point.h+32+bob)
          oval(q.x,q.y,22*q.s,20*q.s,'#fff1ab82')
          caption(glyph,q.x,q.y+6*q.s,24*q.s,'#fff8cf')
          caption(label,q.x,q.y-28*q.s,13)
        },point.x)
      }
      const turbine=devices.turbine
      if(turbine)add(turbine.z,()=>{
        const q=project(turbine.x,turbine.z,turbine.h+55)
        const base=project(turbine.x,turbine.z,turbine.h)
        ctx.strokeStyle='#705453';ctx.lineWidth=8*q.s
        ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.lineTo(q.x,q.y);ctx.stroke()
        ctx.save();ctx.translate(q.x,q.y)
        ctx.rotate(run.bridgeOpen&&!run.settings.lessMotion?time*3:.25)
        for(let i=0;i<4;i++){
          ctx.rotate(Math.PI/2)
          polygon([{x:0,y:0},{x:34*q.s,y:-11*q.s},{x:44*q.s,y:4*q.s},{x:0,y:6*q.s}], '#ffe7ab','#7d6256')
        }
        ctx.restore()
        oval(q.x,q.y,6*q.s,6*q.s,'#9f7656')
        caption(run.bridgeOpen?'はしが ひらいた':'風車',q.x,q.y-50*q.s,13)
      },turbine.x)
      const air=devices.updraft
      if(air)add(air.z,()=>{
        for(let i=0;i<(run.settings.lessMotion?4:12);i++){
          const rise=(i*23+(run.settings.lessMotion?0:time*130))%245
          const angle=i*2.4+rise*.027
          const q=project(air.x+Math.sin(angle)*42,air.z+Math.cos(angle)*42,air.h+rise)
          ctx.strokeStyle='#f1ffedba';ctx.lineWidth=Math.max(1,2*q.s)
          ctx.beginPath();ctx.ellipse(q.x,q.y,15*q.s,5*q.s,-.43,0,Math.PI*1.6);ctx.stroke()
          if(i%3===0)oval(q.x+5*q.s,q.y-9*q.s,4*q.s,2*q.s,'#ffd2de',angle)
        }
      },air.x)
      if(!run.settings.lessMotion)for(const {x,z,h,d} of run.map.platforms.filter(plate=>plate.motion)){
        add(z,()=>{
          for(let i=0;i<9;i++){
            const phase=(time*.44+i*.137)%1
            const q=project(x+(phase-.5)*155,z+d/2+Math.sin(phase*6+i)*36,h+32+Math.cos(i)*23)
            oval(q.x,q.y,(i%3?10:4)*q.s,2*q.s,i%3?'#f1ffeb8f':'#ffbfd0',-.27)
          }
        },x)
      }
    }
    run.map.bells.forEach((item,i)=>add(item.z,()=>{
      const activated=i<run.marks
      if(item.kind!=='wind'){
        point(run,item,'bell',time,activated)
        return
      }
      const q=project(item.x,item.z,item.h)
      ctx.save();ctx.translate(q.x,q.y);ctx.scale(q.s,q.s)
      ctx.fillStyle='#886555';ctx.fillRect(-9,-94,18,94)
      ctx.translate(0,-95);ctx.rotate(time*(activated?5:.19))
      for(let blade=0;blade<4;blade++){
        ctx.rotate(Math.PI/2)
        polygon([{x:7,y:-4},{x:60,y:-14},{x:52,y:10},{x:7,y:5}],activated?'#fff2a7':'#e8cf9d','#5c6960')
      }
      oval(0,0,11,11,'#bd865a')
      ctx.restore()
    }))
    run.map.pickups.forEach((item,i)=>{if(!run.collected.has(i))add(item.z,()=>point(run,item,'coin',time))})
    run.map.recoveries.forEach((item,i)=>{if(!run.recoveries.has(i))add(item.z,()=>point(run,item,'recovery',time))})
    run.map.glow.forEach((item,i)=>{if(!run.lights.has(i))add(item.z,()=>point(run,item,'glow',time))})
    const resident=stageResident(run)
    if(resident)add(resident.z,()=>{
      point(run,resident,'friend',time)
      const q=project(resident.x,resident.z,resident.h)
      const action=residentAction(run,leader)
      caption(action?'タップで '+action:run.rescued?'たすけた 住民':'風の 住民',q.x,q.y-62*q.s,13)
    },resident.x)
    for(const [item,type] of [[run.map.skillPost,'post'],[run.map.explorePost,'post'],[run.map.formPost,'form']])if(item)add(item.z,()=>{
      point(run,item,type,time)
      if(type==='post'&&run.players.some(player=>nearbySkillPost(run,player)===item)){
        const q=project(item.x,item.z,item.h)
        caption('しらべる',q.x,q.y-68*q.s,13)
      }
    })
    if(!run.stage.trial||run.stage.slalom)add(run.map.checkpoint.z,()=>point(run,run.map.checkpoint,'checkpoint',time,run.checkpoint))
    if(run.cargo){
      const cargo=run.cargo
      add(cargo.target.z,()=>{
        const q=project(cargo.target.x,cargo.target.z)
        oval(q.x,q.y,41*q.s,17*q.s,'#ffde8f')
      })
      add(cargo.z,()=>{
        const q=project(cargo.x,cargo.z)
        const u=q.s
        ctx.fillStyle='#ad6d51';ctx.fillRect(q.x-22*u,q.y-38*u,44*u,36*u)
        ctx.fillStyle='#ffd994';ctx.fillRect(q.x-19*u,q.y-40*u,38*u,7*u)
        ctx.fillStyle='#e5b083';ctx.fillRect(q.x-3*u,q.y-34*u,6*u,28*u)
      })
    }
    const lock=run.map.copyLock
    if(lock)add(lock.z,()=>{
      const q=project(lock.x,lock.z,lock.h)
      if(lock.kind==='stone'){
        if(run.copyUnlocked)return
        for(const offset of [-62,0,62])blockModel(lock.x+offset,lock.z,lock.h,0,60,36,86,
          ['#a07754','#705141','#cca982','#59463c'])
        caption('ϟ   ϟ   ϟ',q.x,q.y-43*q.s,25*q.s,'#fbdb9c')
      }else{
        if(!run.copyUnlocked)blockModel(lock.x,lock.z+22,lock.h,0,128,23,79,
          ['#69778a','#4a5b74','#b4c9dc','#405064'])
        if(lock.kind==='fire'){
          for(const side of [-1,1]){
            const at=project(lock.x+side*53,lock.z,lock.h)
            const u=at.s
            ctx.fillStyle='#966343'
            ctx.fillRect(at.x-4*u,at.y-34*u,8*u,33*u)
            oval(at.x,at.y-35*u,12*u,5*u,'#b98155')
            oval(at.x,at.y-36*u,8*u,3*u,'#634938')
            if(run.copyUnlocked){
              oval(at.x,at.y-47*u,8*u,13*u,'#ff8a45')
              oval(at.x,at.y-45*u,4*u,7*u,'#fff191')
            }
          }
        }else{
          blockModel(lock.x,lock.z-12,lock.h,0,40,34,48,['#336a82','#2b536a','#8bbddd','#244456'])
          const at=project(lock.x,lock.z-30,lock.h+34)
          oval(at.x,at.y,14*at.s,10*at.s,run.copyUnlocked?'#bfff95':'#526778')
          caption('ϟ',at.x,at.y+5*at.s,17*at.s,'#fff2a1')
        }
      }
      if(!run.copyUnlocked)caption(copyLocks[lock.kind].label,q.x,q.y-108*q.s,13)
    },lock.x)
    const goal=run.map.finish
    if(gatesOpen(run)&&!run.boss?.health)add(goal.z,()=>point(run,goal,'door',time,true))
    if(!gatesOpen(run))add(run.map.gateZ,()=>point(run,{x:0,z:run.map.gateZ,h:run.map.gateH},'door',time,false))
    run.map.currents.forEach(area=>add(area.z,()=>{
      for(let i=0;i<6;i++){
        const q=project(area.x+Math.sin(time*3+i)*75,area.z,(time*105+i*27)%190)
        oval(q.x,q.y,22*q.s,3*q.s,'#e3ffefbd',-.35)
      }
    }))
    run.map.hazards.forEach(item=>add(item.z,()=>{
      const q=project(item.x,item.z,item.h)
      const phase=(run.time+item.offset)%2.9
      if(phase<=2.02){
        const tip=q.y-(18+Math.sin(phase*10)*6)*q.s
        polygon([{x:q.x-6*q.s,y:tip},{x:q.x,y:tip-13*q.s},{x:q.x+6*q.s,y:tip},{x:q.x,y:tip+9*q.s}],'#ffefad')
      }
      if(phase>2.02)polygon([{x:q.x-18*q.s,y:q.y-113*q.s},{x:q.x+11*q.s,y:q.y-113*q.s},
        {x:q.x-4*q.s,y:q.y-57*q.s},{x:q.x+17*q.s,y:q.y-58*q.s},{x:q.x-7*q.s,y:q.y}], '#fff2aacc')
    }))
    const b=run.boss
    if(b?.health){
      const effect=b.attackEffect??b.target
      if(effect)add(effect.z,()=>bossAttack(b),effect.x)
      add(b.z,()=>warden(run,b,time),b.x)
    }
    for(const enemy of run.enemies){
      if(enemy.health<=0)continue
      add(enemy.z,()=>drawEnemy(run,enemy,time))
    }
    run.spirits.forEach(item=>add(item.z,()=>{
      const bob=run.settings.lessMotion?0:Math.sin(time*4)*5
      const q=project(item.x,item.z,item.h+24+bob)
      const color=abilities[item.kind].color
      polygon([{x:q.x,y:q.y-17*q.s},{x:q.x+15*q.s,y:q.y},{x:q.x,y:q.y+17*q.s},{x:q.x-15*q.s,y:q.y}],color,'#314958')
      caption(abilities[item.kind].icon,q.x,q.y+5*q.s,14*q.s)
      caption(abilities[item.kind].name,q.x,q.y-26*q.s,Math.max(10,12*q.s))
    },item.x))
    run.projectiles.forEach(bolt=>add(bolt.z,()=>{
      const q=project(bolt.x,bolt.z,bolt.y)
      if(bolt.kind==='spark'){
        const r=Math.max(5,bolt.radius*q.s)
        ctx.save()
        ctx.globalAlpha=.25
        oval(q.x,q.y-r*.17,r,r*.72,'#ffd95f')
        ctx.globalAlpha=.85
        ctx.strokeStyle='#fff099';ctx.lineWidth=Math.max(2,3*q.s)
        for(const tilt of [-.5,.45]){
          ctx.beginPath();ctx.ellipse(q.x,q.y-r*.17,r,r*.54,tilt,0,Math.PI*2);ctx.stroke()
        }
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4
          const x=q.x+Math.cos(a)*r*.88,y=q.y+Math.sin(a)*r*.6
          polygon([{x,y:y-5},{x:x+9,y:y-2},{x:x+4,y:y+1},{x:x+11,y:y+4},{x:x-2,y:y+3}], '#fff4a5')
        }
        ctx.restore()
        return
      }
      if(bolt.kind==='fire'){
        for(let j=3;j>=0;j--){
          const flame=project(bolt.x-bolt.dx*j*12,bolt.z-bolt.dz*j*12,bolt.y+j*2)
          const r=(16-j*3)*flame.s
          oval(flame.x,flame.y,r, r*.75,j===0?'#ff713e':'#d75236c0')
          if(j===0)oval(flame.x-3*flame.s,flame.y-2*flame.s,r*.57,r*.5,'#fff0a4')
        }
        return
      }
      if(bolt.kind==='stone'){
        ctx.strokeStyle='#bb8a63';ctx.lineWidth=Math.max(2,5*q.s)
        ctx.beginPath();ctx.ellipse(q.x,q.y,bolt.size*q.s,13*q.s,bolt.dx*.32,Math.PI,Math.PI*2);ctx.stroke()
        for(let i=-2;i<=2;i++){
          const rock=project(bolt.x+bolt.dz*i*19,bolt.z-bolt.dx*i*19,bolt.y+12+Math.abs(i)*4)
          polygon([{x:rock.x-6*rock.s,y:rock.y},{x:rock.x-3*rock.s,y:rock.y-13*rock.s},{x:rock.x+6*rock.s,y:rock.y-9*rock.s},{x:rock.x+8*rock.s,y:rock.y}],i%2?'#dfa77c':'#936348')
        }
        return
      }
      const count=run.settings.lessMotion?2:5
      for(let j=0;j<count;j++){
        const v=project(bolt.x-bolt.dx*j*10,bolt.z-bolt.dz*j*10,bolt.y+j*(bolt.kind==='vortex'?10:3))
        const spin=run.settings.lessMotion?0:time*12+j*.76
        ctx.strokeStyle=bolt.kind==='vortex'&&j%2?'#d3ffc1':bolt.color
        ctx.lineWidth=Math.max(1,(4-j*.35)*v.s)
        if(bolt.kind==='light'){
          const r=9*v.s*(1-j*.11)
          polygon(Array.from({length:8},(_,i)=>{
            const angle=i*Math.PI/4+spin,radius=i%2?r*.35:r
            return {x:v.x+Math.cos(angle)*radius,y:v.y+Math.sin(angle)*radius}
          }),j%2?'#fff3bb':bolt.color)
        }else{
          ctx.beginPath()
          ctx.ellipse(v.x,v.y,(bolt.size*.46+j*4)*v.s,(6+j*1.8)*v.s,bolt.dx*.32,spin,spin+Math.PI*1.65)
          ctx.stroke()
        }
      }
    },bolt.x))
    run.sparks.forEach(part=>add(part.z,()=>{
      const q=project(part.x,part.z,part.y)
      const r=6*part.life*q.s
      if(run.settings.lessMotion&&part.kind==='spark')return
      if(part.kind==='ring'){
        ctx.strokeStyle=part.color;ctx.lineWidth=1.5
        ctx.beginPath();ctx.ellipse(q.x,q.y,Math.max(.5,(9-r)*q.s),3*q.s,0,0,Math.PI*2);ctx.stroke()
      }else if(part.kind==='smoke'){
        const grow=1+(0.55-part.life)*2.2
        ctx.save();ctx.globalAlpha=Math.max(0,Math.min(.85,part.life*1.7))
        oval(q.x,q.y,7.5*grow*q.s,5.4*grow*q.s,'#ffffff')
        oval(q.x-4*grow*q.s,q.y+1.5*q.s,5*grow*q.s,3.8*grow*q.s,'#f4fbff')
        oval(q.x+4.5*grow*q.s,q.y+1*q.s,4.6*grow*q.s,3.4*grow*q.s,'#eef7ff')
        ctx.restore()
      }else if(part.kind==='star'){
        ctx.save();ctx.translate(q.x,q.y);ctx.rotate(part.life*7)
        ctx.globalAlpha=Math.max(0,Math.min(1,part.life*2.2))
        ctx.fillStyle=part.color;ctx.beginPath()
        for(let k=0;k<10;k++){const ang=k/10*Math.PI*2-Math.PI/2,rad=(k%2?r*.45:r*1.25)
          const px=Math.cos(ang)*rad,py=Math.sin(ang)*rad;k?ctx.lineTo(px,py):ctx.moveTo(px,py)}
        ctx.closePath();ctx.fill();ctx.restore()
      }else if(part.kind==='light'||part.kind==='stone'||part.kind==='fire'){
        polygon([{x:q.x,y:q.y-r*1.6},{x:q.x+r,y:q.y},{x:q.x,y:q.y+r*1.6},{x:q.x-r,y:q.y}],part.color)
      }else oval(q.x,q.y,r,r*.68,part.color)
    }))
    run.players.forEach((p,i)=>add(p.z,()=>player(run,p,i,time,run.settings.lessMotion),p.x))
    commands.sort((a,b)=>b.z-a.z).forEach(({paint})=>paint())
    function edge(target,label,tint,force=false){
      const q=project(target.x,target.z,(target.y??target.h??0)+35)
      const pad=width<340?46:59,top=84,bottom=height-37
      if(bottom<=top+12)return
      if(!force&&q.x>pad&&q.x<width-pad&&q.y>top&&q.y<bottom)return
      const x=Math.max(pad,Math.min(width-pad,q.x))
      const y=Math.max(top,Math.min(bottom,q.y))
      const angle=Math.atan2(q.y-height*.5,q.x-width*.5)
      ctx.save();ctx.translate(x,y);ctx.rotate(angle)
      polygon([{x:13,y:0},{x:-7,y:-9},{x:-3,y:0},{x:-7,y:9}],tint,'#274a50')
      ctx.restore()
      caption(label,x,y+19,11,tint)
    }
    if(count>1)run.players.forEach(p=>{
      if(p===focus)return
      edge(p,p.down?'♥ '+(p.seat+1)+'P たすけて':(p.seat+1)+'P '+p.hero.name,p.down?'#ffabae':p.hero.wing)
    })
    const objective=run.map.copyLock&&!run.copyUnlocked&&center.z>=run.map.arenaZ-80?run.map.copyLock:devices?.bridge&&!run.bridgeOpen?(!devices.fan||run.fan?devices.turbine:devices.fan):devices?.key&&!run.windKey?devices.key:devices?.seal&&!run.sealOpen?devices.seal:mouthful&&!run.blockSmashed?(run.players[0].form==='block'?mouthful.wall:mouthful.item):run.boss?.health?run.boss:gatesOpen(run)?run.map.finish:run.map.bells[run.marks]
    if(objective)edge(objective,objective===run.map.copyLock?copyLocks[objective.kind].label:objective===devices?.key?'カギ':objective===devices?.fan?'うちわ':objective===devices?.turbine?'風車':objective===devices?.seal?'とびら':objective===mouthful?.item?'ブロック':objective===mouthful?.wall?'かべ':objective===run.map.finish?'ゴール':objective===run.boss?'ボス':'めじるし','#fff2ad')
    if(normalCamera)[cameraX,cameraZ,cameraYaw,cameraPitch,cameraZoom,cameraLift]=normalCamera
  }
  return {
    draw,
    worldVector(x,z){
      const c=Math.cos(cameraYaw),s=Math.sin(cameraYaw)
      return {x:x*c+z*s,z:z*c-x*s}
    },
    reset(x,z,settings){
      needsDraw=true
      cameraX=x;cameraZ=z-90;cameraZoom=1;cameraLift=0
      cameraYaw=settings.cameraAngle??0;cameraPitch=settings.cameraHeight??.44
    }
  }
}
