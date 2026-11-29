import * as T from './three.module.min.mjs'
const sphere = new T.SphereGeometry(1,20,14)
const cube = new T.BoxGeometry(1,1,1)
const cone = new T.ConeGeometry(1,1,12)
const crystal = new T.OctahedronGeometry(1)
const cylinder = new T.CylinderGeometry(.72,1,1,16)
const eyewear = new T.TorusGeometry(.116,.015,8,20)
const disc = new T.CircleGeometry(1,24)
const starShape = new T.Shape()
for(let i=0;i<10;i++){
  const a=i*Math.PI/5+Math.PI/2,r=i%2?.44:1
  starShape[i===0?'moveTo':'lineTo'](Math.cos(a)*r,Math.sin(a)*r)
}
starShape.closePath()
const swipeGeometry = new T.RingGeometry(1.04,1.72,30,1,-1.16,2.32)
const starGeometry = new T.ExtrudeGeometry(starShape,{depth:.18,bevelEnabled:true,bevelSize:.08,bevelThickness:.065,bevelSegments:2,steps:1})
const palette = new Map()
const material = color => {
  if (!palette.has(color)) palette.set(color,new T.MeshStandardMaterial({color,roughness:.82}))
  return palette.get(color)
}
function sculpt(parent,geometry,color,x,y,z,sx,sy,sz) {
  const mesh=new T.Mesh(geometry,material(color))
  mesh.position.set(x,y,z)
  mesh.scale.set(sx,sy,sz)
  parent.add(mesh)
  return mesh
}
const oval = (p,c,x,y,z,sx,sy=sx,sz=sx) => sculpt(p,sphere,c,x,y,z,sx,sy,sz)
const block = (p,c,x,y,z,sx,sy,sz) => sculpt(p,cube,c,x,y,z,sx,sy,sz)
const prism = (p,c,x,y,z,sx,sy,sz) => sculpt(p,crystal,c,x,y,z,sx,sy,sz)
function joint(parent,x=0,y=0,z=0) {
  const group=new T.Group()
  group.position.set(x,y,z)
  parent.add(group)
  return group
}
const dark=0x36324b,cream=0xffecce,rose=0xf49ab0
function shadow(parent,radius) {
  const m=new T.Mesh(disc,new T.MeshBasicMaterial({color:0x223c35,transparent:true,opacity:.16,depthWrite:false}))
  m.rotation.x=-Math.PI/2
  m.scale.set(radius,radius*.8,1)
  m.position.y=.016
  parent.add(m)
}
export function character(parent,{kind='hero',coat=0xd1a6db,variant=0,boss=false}={}) {
  const root=joint(parent), body=joint(root)
  shadow(root,.6)
  const slime=kind==='slime'||kind==='octopus'
  const short=kind==='hamster'||kind==='sheep'
  const head=joint(body,0,slime?.69:1.45,0)
  oval(head,coat,0,0,0,slime?.84:short?.67:.58,slime?.65:.51,.49)
  if(!slime) {
    oval(body,coat,0,.72,0,.43,.49,.32)
    const clothing=[0x458e87,0x4b87aa,0xde735f,0x8970aa,0xc9934e][variant%5]
    oval(body,clothing,0,.66,.04,.39,.37,.31)
    if(variant%3===0){
      block(body,cream,0,.87,.317,.42,.12,.1)
      oval(body,0xffcd69,0,.74,.36,.08)
    }else if(variant%3===1){
      for(let n=0;n<3;n++) oval(body,cream,0,.58+n*.13,.344,.042)
    }else{
      block(body,cream,-.15,.65,.34,.13,.32,.05).rotation.z=-.38
    }
    if(kind==='squirrel'){
      oval(body,coat,.4,.7,-.48,.32,.64,.26).rotation.z=-.6
      oval(body,cream,.48,.86,-.59,.17,.37,.18).rotation.z=-.6
    }
    if(kind==='cat'&&variant%2===0){
      for(const side of [-1,1])for(let i=0;i<2;i++)
        oval(head,dark,side*.44,-.02-i*.09,.34,.12,.015,.058).rotation.z=side*(.1+i*.18)
    }
    if(kind==='bear'&&variant%2===1) {
      for(const side of [-1,1])oval(head,0xf2d8ce,side*.28,.07,.38,.19,.25,.13).rotation.z=side*.4
    }
    if(kind==='wolf'||kind==='cat') oval(body,coat,.38,.42,-.38,.13,.44,.14).rotation.z=-.82
    if(kind==='hedgehog') for(let i=0;i<8;i++){
      const a=Math.PI*i/7
      sculpt(head,cone,0x684d70,.53*Math.cos(a),.53*Math.sin(a),-.14,.2,.48,.19).rotation.z=a-Math.PI/2
    }
    for (const sign of [-1,1]) {
      const ear=joint(head,sign*.42,.37,-.025)
      ear.rotation.z=-sign*.18
      if(kind==='rabbit'){
        oval(ear,coat,0,.26,0,.13,.42,.13)
        oval(ear,rose,0,.29,.095,.075,.28,.065)
      }else if(['wolf','cat','squirrel'].includes(kind)){
        sculpt(ear,cone,coat,0,.15,0,.2,.49,.16)
        sculpt(ear,cone,rose,0,.12,.11,.11,.31,.07)
      }else if(kind==='sheep'){
        oval(ear,0x996e55,sign*.09,-.06,0,.22,.16,.18)
        oval(ear,cream,sign*.14,-.04,.08,.11,.10,.13)
      }else{
        oval(ear,coat,0,.07,0,.21,.22,.15)
        oval(ear,rose,0,.08,.112,.12,.13,.045)
      }
    }
  }
  if(kind==='octopus'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      const leg=oval(body,coat,Math.cos(a)*.61,.27,Math.sin(a)*.61,.52,.13,.16)
      leg.rotation.y=-a
      for(let j=0;j<3;j++)oval(body,cream,Math.cos(a)*(.68+j*.12),.33,Math.sin(a)*(.68+j*.12),.055,.045,.055)
    }
  }
  if(kind==='bard'){
    for(const side of [-1,1]){
      const ear=oval(head,0x855478,side*.46,.20,-.02,.18,.34,.16)
      ear.rotation.z=side*.74
    }
    oval(body,0xdfac5c,.08,.68,.35,.245,.27,.098)
    block(body,0x9d6848,.295,.86,.45,.08,.43,.052).rotation.z=-.55
    oval(body,0x814867,.075,.69,.453,.064,.075,.02)
  }
  if(kind==='hero'){
    for(let i=0;i<5;i++) oval(head,0xf1b2ce,Math.cos(i*1.25)*.09+.39,Math.sin(i*1.25)*.09+.3,.38,.075)
    oval(head,0xffd86b,.39,.3,.435,.055)
    block(body,0xae6549,0,.72,-.31,.52,.48,.23)
    oval(body,0x783d6d,0,.74,-.18,.46,.38,.22)
    for(const side of [-1,1])oval(body,0xd8819f,side*.32,.74,.16,.20,.085,.13).rotation.z=side*.23
  }
  if(kind==='sheep') for(let i=0;i<7;i++) oval(head,cream,(i-3)*.14,.4+Math.sin(i*.6)*.08,.28,.14)
  if(!slime) oval(head,cream,0,-.18,.41,kind==='wolf'?.31:.27,.18,kind==='wolf'?.24:.14)
  const eyes=[]
  for (const sign of [-1,1]) {
    const eye=joint(head,sign*(slime?.29:.219),.055,.442)
    oval(eye,dark,0,0,.026,.074,.105,.04)
    oval(eye,0xfffcf2,-.019,.029,.06,.021)
    eyes.push(eye)
    oval(head,rose,sign*.327,-.113,.399,.105,.052,.048)
  }
  if(variant%6===0&&!slime&&kind!=='hero') {
    for(const side of [-1,1]) {
      const lens=new T.Mesh(eyewear,material(0x63536a))
      lens.position.set(side*.219,.055,.514)
      head.add(lens)
    }
    block(head,0x63536a,0,.055,.52,.14,.028,.027)
  }
  if(!slime) oval(head,dark,0,-.13,kind==='wolf'?.62:.548,.064,.044,.028)
  else oval(head,dark,0,-.1,.5,.09,.04,.025)
  if(boss){
    const crown=joint(head,0,.52,0)
    sculpt(crown,cylinder,0xffc154,0,.064,0,.32,.18,.32)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      prism(crown,i===1?0xef738e:0xffd679,Math.cos(a)*.25,.24,Math.sin(a)*.25,.093,.22,.093)
    }
  }
  const legs=[],arms=[]
  if(!slime)for(const sign of [-1,1]) {
    const leg=joint(body,sign*.21,.4,0), arm=joint(body,sign*.42,.92,0)
    oval(leg,coat,0,-.18,.025,.15,.24,.19)
    oval(leg,0x79566c,0,-.29,.08,.16,.13,.2)
    oval(arm,coat,sign*.02,-.15,.014,.128,.228,.14)
    legs.push(leg)
    arms.push(arm)
  }
  const hand=arms[1]??body
  const sword=joint(hand,.04,-.27,.14), staff=joint(hand,.04,-.27,.14)
  block(sword,0xcf884d,0,.12,0,.1,.28,.1)
  block(sword,0xffc963,0,.23,0,.32,.09,.105)
  prism(sword,0xe4faff,0,.61,0,.153,.46,.047)
  block(staff,0x825da9,0,.33,0,.08,.79,.08)
  prism(staff,0xffafe6,0,.8,0,.17,.24,.16)
  const wear=[]
  const hat=joint(head,0,.59,0)
  oval(hat,0xffc664,0,0,0,.43,.09,.43)
  oval(hat,0xf4a36f,0,.09,0,.29,.14,.29)
  wear.push(hat)
  wear.push(joint(head,0,.07,.521),joint(body,0,.68,.33),joint(body,0,.77,-.34),joint(body,0,.125,.12),joint(body,0,.33,0))
  block(wear[1],0xffd36e,0,0,0,.54,.105,.08)
  oval(wear[2],0xf58ca7,0,0,0,.32,.28,.09)
  block(wear[3],0x6ebbbb,0,0,0,.52,.52,.12)
  for(const s of [-1,1]) oval(wear[4],0x71c9ce,s*.21,0,0,.171,.14,.214)
  for(let i=0;i<5;i++) prism(wear[5],0xffd777,Math.cos(i*1.256)*.68,0,Math.sin(i*1.256)*.68,.064,.11,.064)
  return {root,body,head,eyes,arms,legs,sword,staff,wear,slime}
}
export function animate(model,time,walking=false,action='',elapsed=0) {
  const {body,head,legs,arms,eyes,slime}=model
  body.position.y=walking?Math.abs(Math.sin(time*10))*.105:Math.sin(time*3)*.028
  body.rotation.set(0,0,0)
  body.position.z=0
  body.scale.y=slime?1+Math.sin(time*6)*.12:1
  head.rotation.y=Math.sin(time*2)*.055
  eyes.forEach(eye=>eye.scale.y=time%4.1<.13?.13:1)
  legs.forEach((leg,i)=>leg.rotation.x=walking?Math.sin(time*10+i*Math.PI)*.72:0)
  arms.forEach((arm,i)=>{arm.rotation.x=walking?Math.sin(time*10+i*Math.PI+Math.PI)*.46:0;arm.rotation.z=0})
  if(action==='roll') {
    const turn=elapsed*Math.PI*2
    body.rotation.x=turn
    body.position.y=1.12*(1-Math.cos(turn))+.30*Math.sin(Math.PI*elapsed)
    body.position.z=-1.12*Math.sin(turn)
  }
  if(action==='swim') {
    body.rotation.x=.52
    arms.forEach((arm,i)=>arm.rotation.x=Math.sin(time*12+Math.PI*i)*1.4)
  }
  if(action==='sword' && arms[1]) arms[1].rotation.z=-2.1+elapsed*3.75
  if(action==='staff' && arms[1]) arms[1].rotation.x=-2.54*Math.sin(Math.PI*elapsed)
  if(action==='special'||action==='song') {
    body.position.y=.32*Math.sin(Math.PI*elapsed)
    arms.forEach((arm,i)=>arm.rotation.z=(i?1:-1)*1.85*Math.sin(Math.PI*elapsed))
  }
}
function randomizer(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
export function tulip(parent,x,z,color,scale=1) {
  const flower=joint(parent,x,0,z)
  flower.scale.setScalar(scale)
  block(flower,0x428950,0,.16,0,.035,.34,.035)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5
    oval(flower,color,Math.sin(a)*.1,.36,Math.cos(a)*.1,.077,.106,.08)
  }
  oval(flower,0xffd56c,0,.367,0,.067)
  oval(flower,0x76ad55,.067,.111,0,.105,.037,.045).rotation.z=.49
}
export function resource(parent,id,x,z) {
  const tree=joint(parent,x,0,z)
  shadow(tree,.62)
  if(id===0) {
    sculpt(tree,cylinder,0x9d6749,0,.79,0,.26,1.58,.25)
    for(let i=0;i<5;i++) {
      const a=i*2.4,dx=Math.cos(a)*.6,dz=Math.sin(a)*.6
      oval(tree,[0x5ca95f,0x72bc68,0x8acb6d][i%3],dx,1.8+(i%3)*.29,dz,.69,.68,.67)
      oval(tree,0xffad82,dx*1.7,1.73+(i%3)*.27,dz*1.7,.107)
    }
  }else{
    for(let i=0;i<3;i++){
      const item=prism(tree,[0,0xa7b4ae,0x8095a1,0xe6ac50,0x77d7d9,0xd3a7f1][id],(i-1)*.33,.39,i*.12,.34,.44+(i%2)*.18,.38)
      item.rotation.z=(1-i)*.27
    }
  }
  return tree
}
export function furniture(parent,name,x,z,color=0xf0a879) {
  const p=joint(parent,x,0,z)
  shadow(p,.74)
  if(name.includes('ベンチ')){
    block(p,0xb77450,0,.36,0,1.45,.13,.62)
    for(const sign of [-1,1]) block(p,0x875d58,sign*.51,.18,0,.13,.36,.48)
    block(p,color,0,.61,-.24,1.46,.32,.12)
  } else if(name.includes('ランプ')) {
    sculpt(p,cylinder,0x788087,0,.079,0,.4,.15,.4)
    block(p,0x756a76,0,.55,0,.14,1.1,.14)
    oval(p,0xffdc88,0,1.17,0,.24,.28,.24)
    sculpt(p,cone,color,0,1.49,0,.33,.24,.33)
  } else if(name==='沈没船') {
    for(let i=0;i<6;i++)block(p,0x946b5d,(i-2.5)*.38,.23+i*.06,0,.4,.39,1.1+Math.sin(i*Math.PI/5)*.88)
    block(p,0x805b4f,-.18,1.15,0,.17,2.23,.15).rotation.z=-.39
    block(p,0xadb6a4,.27,1.12,.19,.9,.69,.048).rotation.z=-.31
  } else if(name==='海底遺跡') {
    block(p,0x708e9d,0,.17,0,2.7,.34,1.54)
    for(const side of [-1,1]) {
      block(p,0x87a5a9,side*.97,.76,0,.39,1.5,.47)
      block(p,0x9fb8b1,side*.97,1.54,0,.57,.19,.54)
    }
    block(p,0x8caeb1,0,1.77,0,2.48,.34,.55)
  } else if(name.includes('宝')) {
    block(p,0x9d624e,0,.3,0,1,.6,.7)
    oval(p,color,0,.6,0,.52,.24,.36)
    block(p,0xffd572,0,.45,.365,.19,.23,.08)
  }else{
    block(p,0xffddaa,0,.89,0,2.36,1.78,1.74)
    sculpt(p,cone,color,0,2.08,0,1.78,1.02,1.55).rotation.y=Math.PI/4
    block(p,0x8b5b57,0,.58,.879,.53,1.16,.06)
    for(const sign of [-1,1]){
      block(p,0x538d9a,sign*.71,1.03,.882,.47,.46,.07)
      block(p,cream,sign*.71,1.03,.925,.046,.46,.04)
    }
  }
  return p
}
export function terrain(parent,data,index,mode,season) {
  const group=joint(parent), random=randomizer(index+37), underground=mode==='hidden'||mode==='deep'
  const ground=underground?(mode==='deep'?0x6caeba:0xa995b8):data.ground
  const waterColor=underground?0x61a9b4:0x58bbc6
  block(group,waterColor,0,-.63,0,140,.25,140)
  if(mode==='title'){
    const cloud=joint(group,-6,4,-18)
    for(let i=0;i<7;i++) oval(cloud,0xfff8e6,(i-3)*.62,Math.sin(i*.51)*.5,0,1,.48,.43)
    const other=cloud.clone()
    other.position.set(9,3.5,-20)
    group.add(other)
  }
  if(mode==='home'){
    block(group,0xd3a373,0,-.13,0,17,.25,15)
    for(let i=-7;i<=7;i++)block(group,i%2===0?0xeac294:0xe0b585,i,.005,0,.95,.018,14.9)
    block(group,0xf4d998,0,1.3,-7.4,17,2.6,.3)
    block(group,0x73a797,0,.024,-1,5.5,.025,4.1)
    furniture(group,'おはなのベンチ',-4,-5,data.accent)
    furniture(group,'石のランプ',4,-5,data.accent)
    return group
  }
  const expanded=mode==='island'
  block(group,0xbd8869,0,-.42,expanded?-8:-2,expanded?55.8:25.8,.5,expanded?52:34)
  block(group,0xf6d7a1,0,-.21,expanded?-8:-2,expanded?56:26,.23,expanded?52:34)
  block(group,ground,0,-.105,expanded?-8:-2,expanded?54:24,.21,expanded?50:32)
  for(let i=0;i<(expanded?64:43);i++){
    const x=(random()-.5)*(expanded?52:22),z=expanded?-32+random()*48:-17+random()*30
    block(group,i%2===0?ground:0x99bd83,x,.006,z,.38+random()*.7,.012,.48)
    if(i%2===0) tulip(group,x,z,[data.accent,0xffe59d,season.color][i%3],.65+random()*.47)
  }
  for(let i=0;i<19;i++) {
    const side=i%2===0?-1:1,z=-22+random()*43
    block(group,0xa9e7dd,side*((expanded?29:14)+random()*10),-.493,z,1+random()*2,.014,.07)
  }
  if(underground) {
    for(let i=0;i<8;i++) prism(group,data.accent,(i%2===0?-1:1)*(8+random()*2),.7,-15+i*3,.85,1.4,.85)
    furniture(group,mode==='deep'?'沈没船':'石のランプ',-5,-7,data.accent)
    furniture(group,'海底遺跡',6,-11,0x7b8caa)
  }else{
    for(const [x,z] of data.landmarks){
      if(data.theme==='flower')resource(group,0,x,z)
      if(data.theme==='music'){
        const stage=block(group,0x8c769e,x,.2,z,2.25,.4,1.7)
        stage.rotation.y=.12
        for(let i=0;i<4;i++) block(group,i%2?0xffdfaa:0xb99ed7,x+i*.3-.45,.77+i*.13,z,.16,1.1+i*.24,.16)
      }
      if(data.theme==='water') for(let i=0;i<5;i++) oval(group,i%2?0xfd9e9f:0xa08dec,x+i*.26-.5,.45+i*.06,z,.145,.56,.153).rotation.z=(i-2)*.14
      if(data.theme==='market') furniture(group,'おみせ',x,z,data.accent)
      if(data.theme==='gold') for(let i=0;i<3;i++) prism(group,data.accent,x+i*.5-.5,.85+i*.2,z,.48,.85+i*.2,.48)
      if(data.theme==='castle') furniture(group,'王国の塔',x,z,data.accent).scale.setScalar(1.4)
    }
  }
  if(mode==='island'||mode==='title')for(let i=0;i<(expanded?33:18);i++){
    const x=Math.sin(i*2.47)*(.85+(i%4)*.37),z=10-i*1.21
    const tile=block(group,0xd9cd98,x,.012,z,.75,.018,.48)
    tile.rotation.y=i*.46
  }
  if(expanded) {
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const x=side*(14+i*.9),z=-3-i*8
      resource(group,0,x,z)
      for(let j=0;j<3;j++)tulip(group,x-side*(j+1),z+1.2,data.accent)
    }
    furniture(group,'石のランプ',0,-30,data.accent)
  }
  return group
}
export function butterfly(parent,x,z,i) {
  const p=joint(parent,x,1,z),wings=[]
  for(const side of [-1,1]){
    const pivot=joint(p)
    oval(pivot,[0xf2abcc,0xffdc8d,0xb8a8e8][i%3],side*.112,.018,0,.136,.027,.117)
    oval(pivot,0xffe9b4,side*.078,.021,.088,.075,.025,.083)
    wings.push(pivot)
  }
  oval(p,0x6f6872,0,.028,0,.036,.029,.13)
  return time=>{
    p.position.set(x+Math.sin(time*1.06+i)*.88,1.06+Math.sin(time*2.04+i)*.29,z+Math.cos(time*.88+i)*.7)
    p.rotation.y=time*.64+i
    wings.forEach((w,j)=>w.rotation.z=(j===0?-1:1)*Math.sin(time*15+i)*.77)
  }
}
export function view(canvas) {
  const scene=new T.Scene()
  scene.background=new T.Color(0xa8dfdf)
  scene.fog=new T.FogExp2(0xb4e3df,.023)
  const camera=new T.PerspectiveCamera(44,1,.1,100)
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.outputColorSpace=T.SRGBColorSpace
  scene.add(new T.HemisphereLight(0xfff2d8,0x7d9698,2))
  const light=new T.DirectionalLight(0xffeed1,2.0)
  light.position.set(-6,12,5)
  scene.add(light)
  let width=0,height=0
  const size=()=>{
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h||w===width&&h===height)return
    width=w
    height=h
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(size).observe(canvas)
  size()
  const point=new T.Vector3()
  const portraitScene=new T.Scene()
  const portraitCamera=new T.PerspectiveCamera(38,1,.1,40)
  portraitScene.add(new T.HemisphereLight(0xffeedc,0xc6b4f1,2.65))
  const heroPortrait=character(portraitScene,{})
  return {scene,camera,draw(x,z,dt,title=false,angle=0,overhead=false) {
    point.set(x+(title?4:Math.sin(angle)*(overhead?7:12)),title?5.6:overhead?22:15,z+(title?7:Math.cos(angle)*(overhead?7:12)))
    camera.position.lerp(point,Math.min(1,dt*6))
    camera.lookAt(x-Math.sin(angle)*3.15,0,z-(title?1.2:Math.cos(angle)*3.15))
    renderer.render(scene,camera)
  }, portrait(progress,color,appearance) {
    portraitScene.background=new T.Color(color).lerp(new T.Color(0x292a58),.68)
    heroPortrait.sword.visible=false
    heroPortrait.staff.visible=false
    dress(heroPortrait,appearance)
    heroPortrait.root.rotation.y=.56-progress*1.04
    animate(heroPortrait,progress,false,'special',progress)
    portraitCamera.aspect=camera.aspect
    portraitCamera.updateProjectionMatrix()
    portraitCamera.position.set(.45,1.88,4.55-progress*.9)
    portraitCamera.lookAt(0,1.27,0)
    renderer.render(portraitScene,portraitCamera)
  }, project(position) {
    point.copy(position)
    point.y+=1.65
    point.project(camera)
    return [(point.x+1)*50,(1-point.y)*50]
  }}
}
export function remove(object) {
  object.removeFromParent()
  object.traverse(child=>{
    if(child.geometry && ![sphere,cube,cone,crystal,cylinder,disc,starGeometry,eyewear,swipeGeometry].includes(child.geometry)) child.geometry.dispose()
    if(child.material && child.material.isMeshBasicMaterial) child.material.dispose()
  })
}
export function ring(parent,x,z,radius,color) {
  const geometry=new T.RingGeometry(radius*.91,radius,40)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(x,.021,z)
  parent.add(mesh)
  return mesh
}
export function particle(parent,x,y,z,color,type) {
  if(type==='bubble') return oval(parent,color,x,y,z,.18)
  if(type==='flower'){
    const p=joint(parent,x,y,z)
    for(let i=0;i<5;i++) oval(p,color,Math.sin(i*1.26)*.12,0,Math.cos(i*1.26)*.12,.09)
    oval(p,0xffdf6d,0,.03,0,.08)
    return p
  }
  if(type==='heart'){
    const p=joint(parent,x,y,z)
    oval(p,color,-.075,.04,0,.09)
    oval(p,color,.075,.04,0,.09)
    prism(p,color,0,-.035,0,.15,.14,.07)
    return p
  }
  if(type==='star'||type==='rainbow')return sculpt(parent,starGeometry,color,x,y,z,.14,.14,.14)
  return prism(parent,color,x,y,z,.13,.22,.105)
}

export function warning(parent,zone,color) {
  if(!zone.length){
    const root=joint(parent,zone.x,.025,zone.z)
    const base=new T.Mesh(disc,new T.MeshBasicMaterial({color,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide}))
    base.rotation.x=-Math.PI/2
    base.scale.setScalar(zone.radius)
    root.add(base)
    ring(root,0,0,zone.radius,0xff7556)
    return root
  }
  const fill=new T.Mesh(new T.PlaneGeometry(zone.radius*2,zone.length),new T.MeshBasicMaterial({
    color,transparent:true,opacity:.54,side:T.DoubleSide,depthWrite:false
  }))
  const root=joint(parent,zone.x,.031,zone.z)
  root.rotation.y=zone.angle
  fill.rotation.x=-Math.PI/2
  root.add(fill)
  return root
}
export function wake(parent,model) {
  const root=joint(parent,model.root.position.x,.025,model.root.position.z)
  root.rotation.y=model.root.rotation.y
  const mist=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({
    color:0xe0e6b1,transparent:true,opacity:.29,depthWrite:false
  }))
  mist.position.y=.63
  mist.scale.set(.37,.59,.21)
  root.add(mist)
  return root
}

export function slash(parent,x,z,angle) {
  const root=joint(parent,x,.48,z)
  root.rotation.y=angle-Math.PI/2
  const blade=new T.Mesh(swipeGeometry,new T.MeshBasicMaterial({
    color:0xffedaa,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false
  }))
  blade.rotation.x=-Math.PI/2
  root.add(blade)
  return root
}
export function fade(object,opacity) {
  object.traverse(child=>{
    if(child.material?.isMeshBasicMaterial&&child.material.transparent)child.material.opacity=opacity
  })
}

export function dress(model,items) {
  model.wear.forEach((piece,i)=>{
    const name=items[['頭','顔','服','背中','足','エフェクト'][i]]
    piece.visible=Boolean(name)
    if(!name)return
    let seed=0
    for(const ch of name)seed=Math.imul(seed,31)+ch.codePointAt(0)
    const color=new T.Color().setHSL((seed>>>0)%360/360,.65,.56)
    let n=0
    piece.traverse(mesh=>{
      if(mesh.isMesh)mesh.material=material(color.clone().offsetHSL(0,0,(n++%2)*.20).getHex())
    })
  })
}
export function fitting(canvas) {
  const avatarScene=new T.Scene()
  avatarScene.background=new T.Color(0xc4dec7)
  avatarScene.add(new T.HemisphereLight(0xfff4dd,0x9aa8c5,2.6))
  const model=character(avatarScene,{})
  const camera=new T.PerspectiveCamera(39,1,.1,20)
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  const paint=(items,part)=>{
    dress(model,items)
    model.sword.visible=model.staff.visible=false
    model.root.rotation.y=part==='背中'?Math.PI-.38:.2
    const width=canvas.clientWidth||300,height=canvas.clientHeight||188
    renderer.setSize(width,height,false)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    camera.position.set(.25,1.46,4.3)
    camera.lookAt(0,1.22,0)
    renderer.render(avatarScene,camera)
  }
  return {paint,dispose(){remove(model.root);renderer.dispose();renderer.forceContextLoss()}}
}

export function gate(parent,z,color) {
  const root=joint(parent,0,0,z)
  for(let x=-26.25;x<=26.25;x+=2.5) {
    block(root,color,x,.33,0,2.5,.66,.43)
    block(root,0xffebaf,x,.7,0,.25,.28,.47)
  }
  for(const side of [-1,1]) {
    block(root,color,side*1.65,1.25,0,.55,2.5,.58)
    prism(root,0xffdc83,side*1.65,2.63,0,.21,.32,.21)
  }
  block(root,color,0,2.37,0,3.5,.42,.57)
  return root
}

export function trailProp(parent,theme,x,z,color) {
  if(theme==='flower')return resource(parent,0,x,z)
  if(theme==='gold')return resource(parent,3,x,z)
  if(theme==='market')return furniture(parent,'小さな工房',x,z,color)
  if(theme==='castle')return furniture(parent,'王国の塔',x,z,color)
  const root=joint(parent,x,0,z)
  for(let i=0;i<4;i++) {
    if(theme==='music'){
      block(root,0x66527f,i*.49-.74,.42+i*.15,0,.27,.8+i*.28,.36)
      oval(root,color,i*.49-.74,.87+i*.31,0,.25,.16,.25)
    }else{
      oval(root,color,i*.42-.6,.49+i*.15,0,.24,.64+i*.13,.23).rotation.z=(i-1.5)*.22
    }
  }
  return root
}
