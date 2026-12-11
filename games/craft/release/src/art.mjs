import * as T from './three.module.min.mjs'
import {terrainHeight} from './world.mjs'
import {wildlifeMeshes} from './quaternius.mjs'
import {monsterMeshes} from './monsters.mjs'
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
// Shape the silhouettes directly from a continuous surface rather than stacking spheres.
function shapedSurface(form) {
  const g=new T.SphereGeometry(1,28,20)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const [x,y,z]=form(p.getX(i),p.getY(i),p.getZ(i))
    p.setXYZ(i,x,y,z)
  }
  g.computeVertexNormals()
  return g
}
const rabbitSkull=shapedSurface((x,y,z)=>{
  const taper=1-.26*Math.max(0,z)-.16*Math.max(0,-y)
  return [x*taper,y-.21*Math.max(0,z),z+.24*Math.max(0,z)**2]
})
const rabbitEar=shapedSurface((x,y,z)=>[
  x*(1-.42*Math.max(0,y))+.17*y*y+.08*y,
  y,z*(1-.48*Math.max(0,y))-.17*y*y
])
const coatShape=shapedSurface((x,y,z)=>{
  const widening=1+.13*Math.max(0,-y)-.16*Math.max(0,y)
  return [x*widening,y,z*widening+.19*y]
})
const whiskerGeometry=(()=> {
  const curve=new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.47,.11,-.06),new T.Vector3(1,.085,-.22)])
  return new T.TubeGeometry(curve,9,.015,4,false)
})()
const shapedMesh=(p,g,c,x,y,z,sx,sy,sz)=>sculpt(p,g,c,x,y,z,sx,sy,sz)
function joint(parent,x=0,y=0,z=0) {
  const group=new T.Group()
  group.position.set(x,y,z)
  parent.add(group)
  return group
}
const dark=0x36324b,cream=0xffecce,rose=0xf49ab0
function shadow(parent,radius,opacity=.16) {
  const m=new T.Mesh(disc,new T.MeshBasicMaterial({color:0x223c35,transparent:true,opacity,depthWrite:false}))
  m.rotation.x=-Math.PI/2
  m.scale.set(radius,radius*.8,1)
  m.position.y=.016
  parent.add(m)
}
const storyJackets=[
  0x537da9,0x886f49,0xa74d5e,0xb46c78,0xad824c,0x5e8270,0x776582,0x718fa6,
  0x928b71,0x6f9a9c,0xc5868f,0xa293af,0x5d8194,0xa15c4d,0x7a925c,0x836c9e,0x6c8d87
]
function stitchedCoat(body,color,variant) {
  oval(body,color,0,.695,.04,.409,.46,.319)
  const light=new T.Color(color).offsetHSL(0,-.08,.11).getHex()
  for(const side of [-1,1]){
    prism(body,light,side*.117,.863,.34,.079,.105,.025).rotation.z=side*.39
    const pocket=oval(body,light,side*.225,.573,.292,.064,.053,.022)
    pocket.rotation.z=side*.14
  }
  for(let j=0;j<3;j++){
    oval(body,0xd7a85f,0,.586+j*.089,.36,.027,.030,.016)
    oval(body,0x8a6554,-.003,.590+j*.089,.375,.009,.009,.007)
  }
  if([2,3,4,5,6,7,11,12,16].includes(variant)){
    const bib=oval(body,0xf9ebd1,0,.54,.332,.22,.218,.037)
    bib.rotation.z=.025
    for(let n=0;n<4;n++)oval(body,light,(n-1.5)*.071,.464,.368,.025,.025,.011)
  }
}
const furMaterials=new Map()
let furMap
function furMaterial(color) {
  if(!furMap) {
    const size=128,data=new Uint8Array(size*size*4)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const lane=Math.sin(x*2.53+Math.sin(y*.11+x*.33)*.86)
      const fleck=Math.sin(x*19.172+y*45.35)*.2
      const value=128+Math.round(62*lane+30*fleck)
      const offset=(y*size+x)*4
      data.set([value,value,value,255],offset)
    }
    furMap=new T.DataTexture(data,size,size)
    furMap.wrapS=furMap.wrapT=T.RepeatWrapping
    furMap.repeat.set(2,1)
    furMap.magFilter=T.LinearFilter
    furMap.minFilter=T.LinearMipmapLinearFilter
    furMap.generateMipmaps=true
    furMap.needsUpdate=true
  }
  if(!furMaterials.has(color)){
    furMaterials.set(color,new T.MeshStandardMaterial({color,roughness:.97,bumpMap:furMap,bumpScale:.021}))
  }
  return furMaterials.get(color)
}
// The rig is shared so the same equipment and actions work for every character.
// Each entry sets its own proportions and adds a distinct sculpted silhouette.
const castModels=[
  {head:[.96,1.06,.96],body:[.95,1.02,.96],ears:[.93,1.05]},
  {head:[1.10,.91,1.08],body:[1.10,.91,1.10],ears:[.87,.91],item:'tam'},
  {head:[.91,1.04,.93],body:[.91,1.07,.92],ears:[1.16,1.02],item:'shawl'},
  {head:[1.02,.92,1.03],body:[1.07,.89,1.01],ears:[.93,.80],item:'basket'},
  {head:[1.12,.97,.96],body:[.85,.84,.88],ears:[.63,.73],item:'flower'},
  {head:[.89,1.00,.97],body:[1.01,1.19,1.07],ears:[1.06,1.12],item:'apron'},
  {head:[.94,.94,1.02],body:[1.18,.89,1.19],item:'lacy-bonnet'},
  {head:[.88,1.12,.93],body:[.84,1.16,.98],item:'bonnet'},
  {head:[1.05,.91,1.08],body:[1.14,.89,1.08],item:'neckcloth'},
  {head:[1.0,.91,1.11],body:[1.05,.91,1.01],item:'sailor'},
  {head:[.92,1.06,.93],body:[.93,1.06,.97],item:'mittens'},
  {head:[1.12,.89,.92],body:[.85,.89,.81],item:'pinafore'},
  {head:[.93,1.08,1.02],body:[1.05,1.19,1.08],item:'skirt'},
  {head:[.87,1.08,1.04],body:[.9,1.07,.87],item:'brush-tail'},
  {head:[1.12,.91,.92],body:[1.13,.94,1.02],item:'seed-bag'},
  {head:[1.15,.81,.99],body:[.92,.91,1.01],item:'reed'},
  {head:[.90,1.04,1.15],body:[.82,.98,.88],item:'house-keys'}
]

function castDetails(body,head,profile,ears) {
  if(!profile)return
  head.scale.set(...profile.head)
  body.scale.set(...profile.body)
  ears.forEach((ear,i)=>ear.joint.scale.y=profile.ears?.[i]??1)
  const silk=0xeadcc0
  switch(profile.item){
    case 'tam':
      oval(head,0xb59b6a,-.08,.536,-.20,.043,.047,.036)
      oval(body,0xa59766,0,1.02,.255,.127,.055,.055).rotation.z=-.29
      break
    case 'shawl':
      for(const side of [-1,1])shapedMesh(body,coatShape,0xa85262,side*.171,.965,.103,.205,.27,.16).rotation.z=-side*.41
      oval(body,0xe3be88,0,.921,.296,.045,.048,.031)
      break
    case 'basket': {
      const basket=joint(body,-.337,.49,.284)
      sculpt(basket,cylinder,0xaf8152,0,0,0,.171,.24,.131).rotation.x=Math.PI
      const handle=new T.Mesh(eyewear,material(0xa66e4f))
      handle.position.y=.12; handle.scale.set(1.18,1.42,1.5); basket.add(handle)
      for(let i=0;i<4;i++)oval(basket,0x8e4b5b,(i-1.5)*.055,.125,.035,.039)
      break
    }
    case 'flower':
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5
        oval(head,0xf6e3a6,.17+Math.cos(a)*.045,.32+Math.sin(a)*.045,.257,.043,.037,.027)
      }
      oval(head,0xe9a359,.17,.32,.281,.031)
      break
    case 'apron':
      shapedMesh(body,coatShape,0x738a9a,0,.51,-.025,.39,.31,.288)
      shapedMesh(body,coatShape,silk,0,.544,.258,.265,.31,.106)
      oval(head,silk,0,.379,-.15,.312,.079,.286)
      break
    case 'lacy-bonnet':
      for(let i=0;i<11;i++){
        const a=i*Math.PI/10
        oval(head,silk,Math.cos(a)*.41,.349,-.094+Math.sin(a)*.32,.047,.027,.036)
      }
      shapedMesh(body,coatShape,0xeee0cc,0,.55,.26,.256,.30,.085)
      break
    case 'bonnet':
      shapedMesh(body,coatShape,0xaf758a,0,.644,-.183,.391,.333,.115)
      for(const side of [-1,1])oval(body,0xeac5b8,side*.052,.957,.318,.109,.045,.036).rotation.z=side*.49
      break
    case 'neckcloth':
      shapedMesh(body,coatShape,0xbf8872,0,.994,.192,.239,.112,.138)
      prism(body,0xcc927b,-.10,.823,.306,.086,.169,.029).rotation.z=.38
      break
    case 'sailor':
      for(const side of [-1,1])prism(body,silk,side*.155,.922,.255,.146,.173,.026).rotation.z=-side*.19
      oval(body,0x4f6c92,0,.823,.31,.058,.042,.024)
      break
    case 'mittens':
      for(const side of [-1,1])oval(body,0xf0e1c6,side*.352,.55,.053,.105,.104,.106)
      shapedMesh(body,coatShape,0x87a8a3,0,.974,.20,.208,.089,.126)
      break
    case 'pinafore':
      shapedMesh(body,coatShape,0xf2dfc6,0,.538,.263,.246,.288,.071)
      for(const side of [-1,1])prism(body,0xbc889b,side*.126,.915,.296,.044,.14,.022)
      break
    case 'skirt':
      shapedMesh(body,coatShape,0x897786,0,.53,-.024,.407,.33,.307)
      shapedMesh(body,coatShape,0xd7c19d,0,.79,.273,.227,.247,.067)
      oval(head,0xb7a386,0,.372,-.11,.329,.057,.264)
      break
    case 'brush-tail':
      oval(body,0xb86746,.348,.724,-.467,.268,.696,.214).rotation.z=-.48
      oval(body,0xdeb183,.524,1.001,-.51,.177,.322,.186).rotation.z=-.48
      break
    case 'seed-bag':
      oval(body,0xa48553,.317,.599,.203,.142,.177,.14)
      block(body,0x80624f,.134,.843,.301,.054,.42,.045).rotation.z=.64
      break
    case 'reed':
      block(body,0x91734e,.378,.878,.144,.033,.991,.037).rotation.z=-.44
      oval(body,0x959751,.588,1.332,.157,.066,.147,.037).rotation.z=-.44
      break
    case 'house-keys':
      for(const side of [-1,1]){
        const key=new T.Mesh(eyewear,material(0xc99e58))
        key.scale.setScalar(.32)
        key.position.set(-.222+side*.039,.62,.286)
        body.add(key)
        block(body,0xc99e58,-.222+side*.04,.55,.289,.026,.102,.02)
      }
      shapedMesh(body,coatShape,silk,0,.589,.26,.191,.216,.051)
      break
  }
}
export function character(parent,{kind='hero',coat=0xbb8966,variant=0,boss=false}={}) {
  const root=joint(parent), body=joint(root)
  shadow(root,.6)
  const profile=!boss&&['hero','rabbit','hedgehog','duck','cat','squirrel','frog','mouse'].includes(kind)?castModels[variant]:null
  const rabbit=kind==='rabbit'||kind==='hero'
  const fox=kind==='fox'
  const duck=kind==='duck'
  const mouse=kind==='mouse'
  const frog=kind==='frog'
  const gardener=kind==='gardener'
  const ears=[]
  const slime=kind==='slime'||kind==='octopus'
  const short=kind==='hamster'||kind==='sheep'
  const head=joint(body,0,slime?.69:1.45,0)
  if(rabbit)shapedMesh(head,rabbitSkull,coat,0,.012,.015,.422,.43,.425)
  else if(duck)shapedMesh(head,rabbitSkull,coat,0,.025,.025,.389,.412,.408)
  else oval(head,coat,0,0,0,slime?.84:short?.56:.49,slime?.65:.46,.455)
  const jacket=joint(body)
  if(!slime) {
    oval(body,coat,0,rabbit?.60:.72,0,rabbit?.246:.385,rabbit?.363:.49,rabbit?.212:.30)
    const clothing=boss?([0x8d505a,0x776587,0x506c6d][variant%3]):storyJackets[variant%storyJackets.length]
    if(rabbit){
      shapedMesh(jacket,coatShape,clothing,0,.735,.039,.327,.426,.267)
      const seam=new T.Color(clothing).offsetHSL(0,-.04,.14).getHex()
      for(const side of [-1,1]){
        prism(jacket,seam,side*.105,.964,.258,.069,.125,.023).rotation.z=side*.49
        oval(jacket,seam,side*.182,.589,.241,.061,.047,.017).rotation.z=side*.18
      }
      for(let i=0;i<3;i++)oval(jacket,0xc7a36f,.026,.608+i*.09,.311,.019,.022,.012)
      oval(jacket,0xefe0c2,0,1.126,.176,.15,.086,.13)
      if([2,3,4,5].includes(variant))shapedMesh(jacket,coatShape,0xf1e2c4,.002,.599,.268,.211,.233,.059)
    }else stitchedCoat(jacket,clothing,variant)
    if(rabbit&&kind!=='hero'){
      oval(body,0xf7e5cd,0,.43,-.235,kind==='hero'?.11:.19,.12,kind==='hero'?.095:.20)
    }
    if(duck){
      oval(body,coat,0,.55,-.26,.32,.18,.34)
      for(const side of [-1,1])oval(body,0xfff3dc,side*.30,.65,.07,.11,.27,.24).rotation.z=side*.28
      const bonnet=joint(head,0,.352,-.092)
      bonnet.rotation.z=-.12
      const felt=variant===7?0xb888a0:0x7593b2
      oval(bonnet,felt,0,.053,-.048,.397,.146,.32)
      shapedMesh(bonnet,coatShape,felt,0,-.005,.084,.41,.052,.33)
      for(const side of [-1,1])oval(bonnet,0xe8c2b2,side*.352,-.20,.068,.034,.23,.04).rotation.z=-side*.16
      for(const side of [-1,1])oval(head,0xdba59d,side*.11,-.29,.423,.12,.045,.046).rotation.z=side*.41
    }
    if(fox){
      oval(body,0xc5784a,.43,.36,-.30,.16,.62,.22).rotation.z=-.82
      oval(body,cream,.77,.61,-.33,.13,.24,.18).rotation.z=-.82
    }
    if(mouse)oval(body,0xd6a393,.32,.34,-.34,.05,.36,.046).rotation.z=-.95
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
      if(rabbit){
        ear.position.set(sign*.214,.315,-.105)
        const spread=[.21,.27,.16,.21,.29,.16][variant%6]
        ear.rotation.z=-sign*spread+(sign===1?.055:0)
        const height=.423+(sign===1?.036:0)-(variant===4?.075:0)
        shapedMesh(ear,rabbitEar,coat,0,.275,-.019,.101,height,.072)
        shapedMesh(ear,rabbitEar,0xd3a69a,0,.303,.037,.063,height*.81,.027)
        shapedMesh(ear,rabbitEar,0xe9bfab,.013,.315,.055,.034,height*.68,.011)
        ear.rotation.x=(sign===1?-.145:.055)+(variant===3?.13:0)
        ears.push({joint:ear,z:ear.rotation.z,x:ear.rotation.x,sign})
      }else if(duck||gardener){
        if(gardener)oval(ear,coat,sign*.05,-.34,0,.113,.165,.10)
      }else if(frog){
        ear.position.set(sign*.316,.28,.045)
        oval(ear,coat,0,0,0,.22,.244,.202)
        oval(ear,0xd9d8ac,0,.035,.15,.143,.17,.107)
        oval(ear,dark,0,.045,.222,.068,.102,.036)
      }else if(mouse){
        ear.position.x=sign*.423
        oval(ear,coat,0,.065,0,.242,.25,.104)
        oval(ear,0xd7a19f,0,.068,.089,.159,.167,.04)

      }else if(['wolf','cat','squirrel','fox'].includes(kind)){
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
  if(kind==='rabbit'&&variant===1){
    oval(head,0x768454,0,.408,-.12,.308,.056,.267).rotation.z=-.1
    oval(head,0x899266,0,.47,-.157,.236,.097,.201).rotation.z=-.1
  }
  if(kind==='rabbit'&&[2,3,4].includes(variant)){
    const bow=joint(head,-.305,.435,.215)
    oval(bow,storyJackets[variant],-.093,.012,0,.095,.060,.041).rotation.z=.4
    oval(bow,storyJackets[variant],.093,.012,0,.095,.060,.041).rotation.z=-.4
    oval(bow,0xf4c8a0,0,0,.019,.04,.041,.030)
  }
  if(gardener){
    oval(head,0x8b6347,0,.48,0,.62,.09,.52)
    oval(head,0xb78855,0,.59,-.04,.42,.18,.36)
    oval(head,0xf7eed9,-.12,-.173,.475,.18,.095,.073).rotation.z=.27
    oval(head,0xf7eed9,.12,-.173,.475,.18,.095,.073).rotation.z=-.27
  }
  if(kind==='sheep') for(let i=0;i<7;i++) oval(head,cream,(i-3)*.14,.4+Math.sin(i*.6)*.08,.28,.14)
  if(rabbit){
    // The bridge, small split muzzle and silk-fine whiskers give the rabbit its side profile.
    oval(head,coat,0,-.139,.349,.202,.179,.189).rotation.x=-.22
    for(const side of [-1,1]){
      const cheek=oval(head,0xeacfae,side*.082,-.193,.419,.106,.101,.115)
      cheek.rotation.z=side*.28
      for(let i=0;i<3;i++){
        const whisker=shapedMesh(head,whiskerGeometry,0x8a776a,side*.101,-.185-i*.031,.502,side*(.265+i*.022),.235,.35)
        whisker.rotation.z=side*(.17-i*.22)
      }
    }
    oval(head,0xf5e2c7,0,-.254,.417,.099,.067,.085)
  }else if(fox||mouse){
    for(const side of [-1,1]){
      oval(head,0xf6e3ca,side*.13,-.16,.423,.202,.162,fox?.17:.137)
      oval(head,0xf4b0a0,side*.31,-.133,.441,.082,.038,.023)
      for(let n=0;n<3;n++)oval(head,0xad765d,side*(.234+n*.044),-.129+(n%2)*.045,.489-n*.016,.012)
    }
    oval(head,0xffeedb,0,-.23,.458,.119,.101,.063)
  }else if(!slime&&!duck&&!gardener)oval(head,cream,0,-.18,.41,kind==='wolf'?.31:.27,.18,kind==='wolf'?.24:.14)
  if(duck){
    oval(head,0xcc8050,0,-.15,.491,.215,.082,.178)
    oval(head,0xe8a864,0,-.107,.536,.222,.073,.166)
  }
  const eyes=[]
  if(!frog)for (const sign of [-1,1]) {
    const eye=joint(head,sign*(rabbit?.245:duck?.187:slime?.29:.207),rabbit?.05:.055,rabbit?.317:duck?.365:.416)
    if(rabbit){
      eye.rotation.y=sign*.57
      eye.rotation.z=-sign*.17
      oval(eye,0xb58a6a,0,-.002,0,.073,.088,.029)
      oval(eye,0x66493c,0,0,.02,.061,.072,.03)
      oval(eye,0x39302c,-sign*.008,.001,.038,.038,.054,.022)
      oval(eye,0xf8e9d4,-.014,.025,.056,.013,.014,.006)
      oval(head,coat,sign*.242,.15,.288,.081,.022,.024).rotation.z=-sign*.18
      eyes.push(eye)
      continue
    }
    eye.scale.setScalar(duck?.76:.83)
    if(!slime) oval(eye,0xf3cbb2,0,.002,.011,.105,.13,.045)
    oval(eye,0x603f39,0,-.005,.041,.085,.112,.043)
    oval(eye,0x302635,0,.008,.069,.060,.082,.028)
    oval(eye,0xfffcf2,-.023,.043,.088,.026)
    oval(eye,0xffe4cb,.031,-.036,.085,.012)
    eyes.push(eye)
    if(!duck)oval(head,rose,sign*.307,-.119,.392,.077,.035,.028)
  }
  if(variant%6===0&&!slime&&kind!=='hero') {
    for(const side of [-1,1]) {
      const lens=new T.Mesh(eyewear,material(0x63536a))
      lens.position.set(side*.219,.055,.514)
      head.add(lens)
    }
    block(head,0x63536a,0,.055,.52,.14,.028,.027)
  }
  if(rabbit){
    oval(head,0x76524a,0,-.155,.509,.054,.035,.031)
    oval(head,0xba8871,-.014,-.144,.533,.016,.010,.007)
    for(const side of [-1,1])oval(head,0x745a4a,side*.034,-.225,.508,.048,.010,.012).rotation.z=side*.25
  }else if(fox||mouse){
    oval(head,0x92645f,0,-.13,.554,.067,.042,.033)
    oval(head,0xc99586,-.016,-.117,.577,.024,.012,.008)
    for(const side of [-1,1])oval(head,0x9a615a,side*.062,-.208,.54,.075,.012,.014).rotation.z=side*.29
  }else if(gardener)oval(head,coat,0,-.11,.498,.117,.112,.129)
  else if(!slime&&!duck&&!frog)oval(head,dark,0,-.13,kind==='wolf'?.62:.548,.064,.044,.028)
  else oval(head,dark,0,-.1,.5,.09,.04,.025)
  if(boss&&!gardener){
    const crown=joint(head,0,.52,0)
    sculpt(crown,cylinder,0xffc154,0,.064,0,.32,.18,.32)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      prism(crown,i===1?0xef738e:0xffd679,Math.cos(a)*.25,.24,Math.sin(a)*.25,.093,.22,.093)
    }
  }
  const legs=[],arms=[],sleeves=[]
  if(!slime)for(const sign of [-1,1]) {
    const leg=joint(body,sign*(rabbit?.153:.192),.42,rabbit?-.052:0), arm=joint(body,sign*(rabbit?.329:.378),.98,0)
    oval(leg,coat,0,-.18,.025,rabbit?.121:.15,.224,rabbit?.136:.19)
    oval(leg,rabbit?coat:duck?0xe6aa67:0x79566c,0,-.312,.105,rabbit?.121:.17,.104,rabbit?.221:.202)
    if(rabbit)oval(leg,0xe3c3a7,0,-.28,.213,.081,.054,.087)
    if(duck)for(let toe=-1;toe<=1;toe++)oval(leg,0xe7ab68,toe*.070,-.297,.249,.043,.044,.075)
    oval(arm,coat,sign*.015,rabbit?-.29:-.176,.018,rabbit?.078:.123,rabbit?.095:.212,rabbit?.085:.135)
    const sleeve=boss?([0x8d505a,0x776587,0x506c6d][variant%3]):storyJackets[variant%storyJackets.length]
    sleeves.push(shapedMesh(arm,coatShape,sleeve,sign*.007,rabbit?-.137:-.086,.025,rabbit?.095:.139,rabbit?.231:.173,rabbit?.104:.144))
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
  const hat=joint(head,0,.38,.028)
  const cloth=joint(body)
  const back=joint(body,0,.72,-.24)
  wear.push(hat,joint(head,0,.07,.521),cloth,back,joint(body,0,.125,.12),joint(body,0,.33,0))
  block(wear[1],0xffd36e,0,0,0,.54,.105,.08)
  const acorn=joint(hat)
  oval(acorn,0x738b59,0,0,.016,.36,.061,.32)
  oval(acorn,0xa77850,0,.062,-.009,.285,.145,.253)
  oval(acorn,0x6e5440,-.038,.198,-.04,.038,.083,.038).rotation.z=.35
  shapedMesh(cloth,coatShape,0x9ba8b3,0,.733,.035,.345,.428,.28)
  shapedMesh(cloth,coatShape,0x566b79,0,.555,.041,.354,.061,.288)
  for(let i=0;i<3;i++)oval(cloth,0xf5d798,0,.67+i*.104,.32,.029,.029,.012)
  for(const s of [-1,1]) oval(wear[4],0x71c9ce,s*.21,0,0,.171,.14,.214)
  for(let i=0;i<5;i++) prism(wear[5],0xffd777,Math.cos(i*1.256)*.68,0,Math.sin(i*1.256)*.68,.064,.11,.064)
  if(!slime&&!duck&&!frog&&!gardener){
    const colors=new Set([coat,0xf6e3ca,0xffeedb])
    body.traverse(mesh=>{
      if(!mesh.isMesh)return
      const color=mesh.material.color.getHex()
      if(colors.has(color))mesh.material=furMaterial(color)
    })
  }
  const options={'木の実のぼうし':acorn}
  const dress=joint(cloth)
  shapedMesh(dress,coatShape,0xed9297,0,.829,.033,.309,.291,.263)
  sculpt(dress,cylinder,0xd87599,0,.455,.038,.369,.35,.288)
  sculpt(dress,cylinder,0xffe0c7,0,.307,.038,.378,.052,.296)
  oval(dress,0xf6cda3,0,.617,.04,.322,.044,.27)
  for(const side of [-1,1])oval(dress,0xffe0c7,side*.111,1.027,.202,.123,.038,.107).rotation.z=-side*.23
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5
    oval(dress,0xffe7bb,Math.cos(a)*.045,.812+Math.sin(a)*.045,.293,.029,.029,.014)
  }
  oval(dress,0xf6b25c,0,.812,.305,.028,.028,.024)
  options['花のドレス']=dress
  const backpack=joint(back,0,-.041,-.099)
  shapedMesh(backpack,coatShape,0x936440,0,0,-.037,.259,.292,.154)
  shapedMesh(backpack,coatShape,0xc89562,0,.134,-.127,.248,.135,.072)
  shapedMesh(backpack,coatShape,0xa77348,0,-.093,-.166,.183,.112,.063)
  block(backpack,0xffd38c,0,.063,-.191,.072,.069,.026)
  for(const side of [-1,1]){
    oval(backpack,0x77472e,side*.215,.155,.132,.038,.22,.202).rotation.z=side*.10
    oval(backpack,0xe1a476,side*.215,-.105,-.135,.02,.133,.03)
  }
  options['旅のかばん']=backpack
  const tiara=joint(hat,0,-.055,.19)
  for(const side of [-1,0,1])prism(tiara,0xffce6a,side*.123,.09+(side===0?.08:0),.12,.066,.139,.06)
  options['星のティアラ']=tiara
  const goldCrown=joint(hat,0,-.04,.06)
  sculpt(goldCrown,cylinder,0xd99536,0,.05,0,.248,.091,.224)
  for(let i=0;i<7;i++)prism(goldCrown,0xffda74,Math.cos(i*.898)*.204,.155,Math.sin(i*.898)*.183,.046,.19,.046)
  oval(goldCrown,0xe66e65,0,.16,.224,.052,.049,.035)
  options['黄金の王冠']=goldCrown
  const pearl=joint(wear[1],.29,-.082,.023)
  oval(pearl,0xfff4ed,0,0,0,.065,.065,.055)
  oval(pearl,0xc1e3ed,-.017,.022,.04,.023,.017,.009)
  options['海の真珠']=pearl
  const rainbow=joint(wear[5])
  for(let i=0;i<7;i++)prism(rainbow,[0xff848e,0xffbc6a,0xffdf81,0x8fdbac,0x8ce7ed,0x91a4ef,0xd090e4][i],Math.cos(i*.898)*.67,Math.sin(i)*.11,Math.sin(i*.898)*.67,.075,.15,.075)
  options['王国の虹石']=rainbow
  const crown=joint(hat,0,0,.06)
  for(let i=0;i<7;i++){
    const angle=i*Math.PI*2/7
    oval(crown,0xf39ca6,Math.cos(angle)*.25,.023,Math.sin(angle)*.22,.081,.047,.086)
  }
  options['花のかんむり']=crown
  const glasses=joint(wear[1],0,0,.024)
  for(const side of [-1,1]){
    const lens=new T.Mesh(eyewear,material(0xdca962))
    lens.position.x=side*.211
    glasses.add(lens)
  }
  block(glasses,0xdca962,0,0,0,.24,.034,.035)
  options['ほしのめがね']=glasses
  const cloak=joint(wear[3],0,0,-.06)
  oval(cloak,0xbcdcf0,0,-.125,0,.355,.43,.11)
  oval(cloak,0xf1ead6,0,.214,.04,.265,.082,.112)
  options['雪のマント']=cloak
  if(kind==='hero'){
    const hood=joint(hat,0,-.19,-.065)
    oval(hood,0xe6bc64,0,.16,-.12,.407,.298,.30)
    oval(hood,0xf9d985,0,.142,.16,.374,.07,.28)
    options['雨のフード']=hood
    const beret=joint(hat,0,.027,.06)
    oval(beret,0x8d5e42,-.041,.015,0,.367,.128,.28).rotation.z=-.22
    oval(beret,0x583d35,-.081,.149,-.04,.033,.063,.032)
    options['どんぐりベレー']=beret
    for(const [name,color,big] of [['まるめがね',0x695b7d,false],['しずくゴーグル',0x5ac3cd,true]]){
      const frame=joint(wear[1],0,0,.055)
      for(const side of [-1,1]){
        sculpt(frame,eyewear,color,side*.18,0,0,big?1.32:1.06,big?1.2:1.06,1)
        if(big)oval(frame,0xa4e2e9,side*.18,0,-.024,.123,.108,.025)
      }
      block(frame,color,0,0,0,.16,.036,.042)
      options[name]=frame
    }
    const sailor=joint(cloth)
    shapedMesh(sailor,coatShape,0xdce8e8,0,.72,.043,.345,.429,.266)
    block(sailor,0x397691,0,.932,-.174,.43,.044,.27)
    for(const side of [-1,1])block(sailor,0x397691,side*.096,.943,.243,.069,.235,.04).rotation.z=side*.46
    prism(sailor,0xc95064,0,.783,.285,.052,.12,.032)
    options['海風のセーラー']=sailor
    const poncho=joint(cloth)
    sculpt(poncho,cylinder,0x61875b,0,.81,.019,.421,.50,.282)
    shapedMesh(poncho,coatShape,0x9cb978,0,.95,.142,.34,.119,.159)
    prism(poncho,0xf0c982,0,.837,.30,.044,.06,.041)
    options['木の葉ポンチョ']=poncho
    const leafBag=joint(back,0,-.02,-.13)
    shapedMesh(leafBag,coatShape,0x507d66,0,0,-.07,.276,.28,.165)
    oval(leafBag,0xa4b873,0,.11,-.205,.234,.15,.058).rotation.z=-.24
    block(leafBag,0xd4ac6e,0,.01,-.25,.061,.063,.020)
    for(const side of [-1,1])oval(leafBag,0x576f45,side*.21,.14,.13,.046,.22,.23)
    options['森のリュック']=leafBag
    const pouch=joint(back,.18,-.15,-.12)
    shapedMesh(pouch,coatShape,0xa27457,0,0,-.052,.169,.138,.125)
    oval(pouch,0xc99a71,0,.064,-.133,.163,.072,.056)
    block(pouch,0xffd78c,0,.009,-.189,.051,.059,.025)
    oval(pouch,0x795945,-.16,.24,.19,.03,.28,.23).rotation.z=.55
    options['たんけんポーチ']=pouch
    for(const [name,color,trim,boot] of [['赤いくつ',0xab4a52,0xf7d692,false],['金のくつ',0xca9b41,0xffdb76,true],['海色のブーツ',0x508a99,0xa6d7d9,true]]){
      const shoes=joint(wear[4])
      for(const side of [-1,1]){
        oval(shoes,color,side*.153,-.025,.035,.135,.097,.18)
        oval(shoes,trim,side*.153,-.079,.049,.138,.039,.177)
        if(boot)sculpt(shoes,cylinder,color,side*.153,.091,-.025,.112,.18,.125)
        else block(shoes,trim,side*.153,.045,.075,.17,.028,.051)
      }
      options[name]=shoes
    }
    for(const [name,colors] of [['ほたるの光',[0xffdf72,0xdde794]],['虹のひかり',[0xee93a4,0xf8d583,0xa0d7a9,0x9fc4e9]]]){
      const glints=joint(wear[5])
      for(let i=0;i<7;i++){
        const a=i*Math.PI*2/7
        const mark=name==='ほたるの光'?oval:prism
        mark(glints,colors[i%colors.length],Math.cos(a)*.73,.24+Math.sin(i)*.18,Math.sin(a)*.73,.046,.058,.046)
      }
      options[name]=glints
    }
  }
  if(kind==='hero'){
    const petals=joint(hat,0,-.035,.05)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      oval(petals,i%2?0xe397a8:0xfcc0b5,Math.cos(a)*.28,0,Math.sin(a)*.21,.081,.049,.078)
    }
    options['花びらのかんむり']=petals
    const pin=joint(cloth)
    shapedMesh(pin,coatShape,0x826eab,0,.73,.025,.334,.42,.272)
    for(const side of [-1,1])oval(pin,0xf7d58d,side*.065,.86,.31,.032,.038,.022)
    block(pin,0xf7d58d,.088,.918,.313,.018,.13,.021)
    options['音符ブローチ']=pin
    const shell=joint(back,0,-.06,-.16)
    shapedMesh(shell,coatShape,0xddaf9b,0,0,-.03,.245,.23,.13)
    for(let i=-2;i<=2;i++)oval(shell,0xffd2ad,i*.065,.03,-.13,.025,.18,.029).rotation.z=i*-.23
    options['貝がらのかばん']=shell
    const apron=joint(cloth)
    shapedMesh(apron,coatShape,0xdf9c66,0,.716,.023,.344,.415,.273)
    shapedMesh(apron,coatShape,0xf2e1b4,0,.59,.24,.225,.27,.076)
    for(let i=-2;i<=2;i++)block(apron,0xba785d,i*.061,.56,.312,.017,.24,.027)
    options['しましまエプロン']=apron
    const cap=joint(hat,0,-.055,.04)
    oval(cap,0xae7740,0,0,0,.323,.107,.279)
    oval(cap,0xf4c777,0,.067,-.025,.272,.16,.234)
    block(cap,0xf9dd9d,0,.001,.19,.41,.07,.29)
    options['金すなのフード']=cap
    const boots=joint(wear[4])
    for(const side of [-1,1]){
      oval(boots,0x36566f,side*.153,-.022,.034,.14,.111,.177)
      sculpt(boots,cylinder,0x345370,side*.153,.094,-.015,.113,.195,.122)
      block(boots,0xe9b959,side*.153,.08,.105,.078,.057,.027)
    }
    options['王国のブーツ']=boots
  }
  const joyFace=joint(head,0,slime?-.19:rabbit?-.228:-.235,slime?.477:rabbit?.528:.541)
  oval(joyFace,0x674050,0,0,0,rabbit?.058:.096,rabbit?.039:.057,.021)
  oval(joyFace,0xf79f9c,0,-.026,.019,.052,.025,.009)
  joyFace.visible=false
  for(const piece of wear)piece.visible=false
  castDetails(body,head,profile,ears)
  return {root,body,head,eyes,arms,legs,sword,staff,wear,slime,ears,options,joyFace,jacket,sleeves,bodyShape:profile?.body??[1,1,1]}

}
export function animate(model,time,walking=false,action='',elapsed=0) {
  const {body,head,legs,arms,eyes,slime,ears,joyFace}=model
  body.position.y=walking?Math.abs(Math.sin(time*10))*.105:Math.sin(time*3)*.028
  body.rotation.set(0,0,0)
  body.position.z=0
  body.scale.y=slime?1+Math.sin(time*6)*.12:model.bodyShape[1]
  if(model.pack==='bat')body.position.y=.73+Math.sin(time*9)*.25
  head.rotation.y=Math.sin(time*2)*.083
  head.rotation.x=Math.sin(time*2.8)*.055
  head.rotation.z=Math.sin(time*1.4)*.068
  if(joyFace)joyFace.visible=action==='cheer'
  eyes.forEach(eye=>eye.scale.y=time%4.1<.13?.15:1)
  for(const ear of ears){
    ear.joint.rotation.z=ear.z+Math.sin(time*(walking?11:2.2)+ear.sign)*.075
    ear.joint.rotation.x=ear.x+(walking?Math.sin(time*10+ear.sign)*.16:.035*Math.sin(time*3))
  }
  legs.forEach((leg,i)=>leg.rotation.x=walking?Math.sin(time*10+i*Math.PI)*.72:0)
  arms.forEach((arm,i)=>{arm.rotation.x=walking?Math.sin(time*10+i*Math.PI+Math.PI)*.46:0;arm.rotation.z=0})
  if(action==='cheer'){
    body.position.y=Math.abs(Math.sin(elapsed*Math.PI*3))*.62
    body.rotation.z=Math.sin(elapsed*Math.PI*4)*.16
    head.rotation.x=-.15
    arms.forEach((arm,i)=>{arm.rotation.z=(i?1:-1)*(1.3+Math.sin(elapsed*Math.PI*4)*.4)})
    eyes.forEach(eye=>eye.scale.y=.68)
  }
  if(action==='sit'||action==='tea'){
    body.position.y=-.27
    legs.forEach(leg=>leg.rotation.x=-1.1)
    arms.forEach(arm=>arm.rotation.x=-.41)
    if(action==='tea')arms[0].rotation.x=-.55-Math.max(0,Math.sin(time*1.9))*.8
  }
  if(action==='hurt'){
    const bend=(1-elapsed)**1.6
    body.rotation.x=-.55*bend
    body.position.y+=Math.sin(Math.PI*elapsed)*.15
    head.rotation.x=-.28*bend
    eyes.forEach(eye=>eye.scale.y=.25+elapsed*.75)
    arms.forEach((arm,i)=>{arm.rotation.z=(i?1:-1)*bend*.9;arm.rotation.x=-bend*.45})
  }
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
  if(action==='gather'){
    body.position.y=-.17*Math.sin(Math.PI*elapsed)
    head.rotation.x=.3*Math.sin(Math.PI*elapsed)
    arms.forEach(arm=>{arm.rotation.x=-1.3*Math.sin(Math.PI*elapsed)})
  }
  if(action==='chop'&&arms[1])arms[1].rotation.x=-1.85*Math.sin(1.5*Math.PI*elapsed)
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
export function rewardBeacon(parent,height) {
  const pointer=joint(parent,0,height,0)
  sculpt(pointer,crystal,0x784919,0,0,0,.29,.4,.29)
  sculpt(pointer,crystal,0xffef76,0,.07,0,.25,.36,.25)
  return pointer
}
export function resource(parent,id,x,z) {
  const tree=joint(parent,x,0,z)
  tree.userData.resource=id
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
  shadow(p,.88,.29)
  if(name==='看板'){
    for(const side of [-1,1])block(p,0x79523d,side*.31,.42,0,.13,.84,.15)
    block(p,0x895c41,0,.91,0,1.24,.63,.18)
    block(p,0xe5ba82,0,.91,.107,1.08,.48,.042)
    block(p,0x725c47,-.03,1.01,.14,.62,.048,.02)
    block(p,0x725c47,-.13,.85,.14,.41,.048,.02)
    for(const side of [-1,1])oval(p,0xaf8250,side*.46,1.06,.142,.029)
  }else if(name==='飛び石'){
    shadow(p,.33)
    oval(p,0x9a93a0,0,.046,0,.66,.062,.61)
    oval(p,0xc4b8b8,.08,.088,0,.51,.026,.51)
  }else if(name==='小川のタイル'){
    block(p,0x4f9cba,0,.028,0,1.65,.056,1.12)
    for(const sign of [-1,1])block(p,0x87d1d6,0,.073,sign*.27,1.5,.018,.047)
  }else if(name==='木のさく'){
    for(const side of [-1,1])block(p,0x89533f,side*.62,.36,0,.13,.72,.18)
    block(p,0xb58156,0,.29,0,1.65,.11,.12)
    block(p,0xb58156,0,.54,0,1.65,.12,.12)
  }else if(name==='小さな畑'){
    block(p,0xa67952,0,.095,0,1.4,.19,1.3)
    for(let i=0;i<3;i++)block(p,0x775443,(i-1)*.42,.198,0,.34,.05,1.18)
    for(let i=0;i<5;i++)oval(p,0x75a654,(i%3-1)*.44,.31,(Math.floor(i/3)-.5)*.56,.16,.13,.14)
  }else if(name==='庭のポンプ'){
    sculpt(p,cylinder,0x809194,0,.34,0,.20,.66,.20)
    block(p,0x648693,.18,.59,0,.45,.10,.13)
    block(p,0xa77251,-.16,.77,0,.48,.09,.12).rotation.z=.48
  }else if(name==='鳥の水浴び場'){
    sculpt(p,cylinder,0xb6a69b,0,.25,0,.20,.50,.20)
    oval(p,0x8a9392,0,.48,0,.53,.14,.49)
    oval(p,0x7abec5,0,.56,0,.435,.05,.403)
  }else if(name==='ピクニックの切り株'){
    sculpt(p,cylinder,0x9f6944,0,.24,0,.47,.46,.47)
    oval(p,0xd4a368,0,.478,0,.37,.041,.37)
  }else if(name==='精錬炉'){
    block(p,0x677577,0,.32,0,.95,.62,.82)
    oval(p,0x8a7a70,0,.68,0,.465,.37,.4)
    block(p,0x443b40,0,.36,.42,.59,.33,.06)
    for(let i=0;i<3;i++)prism(p,[0xffa664,0xffd688,0xe87b57][i],(i-1)*.14,.34,.46,.12,.20,.07)
  }else if(name==='休息のテント'){
    prism(p,0xe0a77a,0,.56,0,1.12,1.12,.9)
    oval(p,0x806555,0,.25,.52,.38,.33,.06)
    block(p,0xe4cb9a,0,.12,.59,.66,.06,.48)
  }else if(name==='航海の地図台'){
    block(p,0x94674e,0,.41,0,.63,.81,.56)
    block(p,0x7da4a5,0,.83,0,1.23,.13,.83)
    for(let i=0;i<4;i++)oval(p,0xd2c78e,(i%2-.5)*.63,.91,(Math.floor(i/2)-.5)*.43,.14,.038,.11)
  }else if(name==='水車'){
    block(p,0xa77a54,0,.55,-.3,.94,1.1,.26)
    const wheel=joint(p,0,.7,.03)
    p.userData.wheel=wheel
    const rim=new T.TorusGeometry(.42,.049,8,24)
    sculpt(wheel,rim,0x846344,0,0,0,1,1,1)
    for(let i=0;i<6;i++)block(wheel,0xc89b62,0,0,0,.057,.83,.06).rotation.z=i*Math.PI/6
  }else if(name==='卓上ランタン'){
    block(p,0x665752,0,.06,0,.23,.1,.22)
    const bulb=oval(p,0xffdc88,0,.18,0,.106,.13,.10)
    p.userData.bulb=bulb
    const lamp=new T.PointLight(0xffcb74,3.5,2.6,2)
    lamp.position.y=.21;p.add(lamp);p.userData.glow=lamp
    lightFurniture(p,true)
    sculpt(p,cone,0x70605a,0,.34,0,.17,.16,.16)
    for(const x of [-.11,.11])for(const z of [-.10,.10])block(p,0x695344,x,.19,z,.023,.27,.023)
  }else if(name==='丸いテーブル'){
    sculpt(p,cylinder,0xc78357,0,.65,0,.72,.13,.72)
    sculpt(p,cylinder,0x86563c,0,.33,0,.14,.62,.14)
    oval(p,0x875f4c,0,.07,0,.38,.06,.39)
    for(const x of [-.29,.28]){
      oval(p,cream,x,.733,.23,.108,.021,.10)
      oval(p,0xacc3ad,x,.785,.23,.066,.064,.064)
    }
    oval(p,cream,-.25,.82,-.19,.132,.125,.118)
    oval(p,0x8fb59c,-.25,.938,-.19,.089,.025,.079)
    block(p,0x819dac,.30,.749,-.15,.23,.052,.25).rotation.y=.22
  }else if(name==='花のプランター'){
    block(p,0xb86f61,0,.25,0,1,.47,.56)
    block(p,0x785040,0,.49,0,.9,.044,.47)
    for(let i=0;i<5;i++){
      const x=(i-2)*.18,y=.62+(i%2)*.12
      block(p,0x628d59,x,y-.065,0,.04,.23,.045)
      for(let j=0;j<5;j++)oval(p,i%2?0xf8cb74:0xef96b5,x+Math.sin(j*1.256)*.054,y+.08+Math.cos(j*1.256)*.054,.028,.049,.043,.039)
      oval(p,0xd88947,x,y+.08,.059,.033,.033,.023)
    }
  }else if(name==='低い本だな'){
    block(p,0xa47b56,0,.49,0,1.18,.91,.40)
    block(p,0x725643,0,.54,.207,.95,.57,.037)
    for(let i=0;i<7;i++)block(p,[0x728788,0xa46a62,0xc39c64][i%3],i*.11-.34,.46,.25,.091,.41-(i%3)*.061,.14)
    block(p,0xbb9368,0,.86,.024,1.22,.11,.46)
  }else if(name.includes('作業台')){
    block(p,0xa77349,0,.72,0,1.55,.17,.73)
    for(const x of [-.6,.6])block(p,0x775443,x,.34,0,.16,.68,.59)
    block(p,0xb5b5a7,.39,.83,.1,.40,.06,.17)
    block(p,0xecca83,-.37,.85,-.09,.38,.07,.23)
  }else if(name.includes('ベンチ')||name.includes('いす')){
    if(name==='こがねのベンチ')color=0xe5b858
    if(name==='はなのいす')color=0xe4a3a7
    block(p,0xb77450,0,.36,0,1.45,.13,.62)
    for(const sign of [-1,1]) block(p,0x875d58,sign*.51,.18,0,.13,.36,.48)
    block(p,color,0,.61,-.24,1.46,.32,.12)
  } else if(name.includes('ランプ')) {
    sculpt(p,cylinder,0x788087,0,.079,0,.4,.15,.4)
    block(p,0x756a76,0,.55,0,.14,1.1,.14)
    const light=oval(p,0xffdc88,0,1.17,0,.24,.28,.24)
    p.userData.bulb=light
    const lamp=new T.PointLight(0xffcb74,8,4.5,2)
    lamp.position.set(0,1.31,.08);p.add(lamp)
    p.userData.glow=lamp
    lightFurniture(p,true)
    if(name==='ほしのランプ')color=0xd69b53
    if(name==='音楽のランプ')color=0xa79ce0
    if(name==='貝のランプ')color=0x8ecbd1
    if(name==='王国のランプ')color=0xa75b74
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
  } else if(name==='音楽のオルゴール'){
    block(p,0x98715d,0,.24,0,.95,.48,.66)
    block(p,0x63496a,0,.5,0,.90,.085,.59)
    for(let i=0;i<5;i++)block(p,0xf2cc80,(i-2)*.105,.55,0,.075,.036,.42-i*.03)
    oval(p,0xe7a47f,.47,.33,.18,.12,.065,.065)
  } else if(name.includes('宝')) {
    block(p,0x9d624e,0,.3,0,1,.6,.7)
    const lid=joint(p,0,.58,-.31)
    oval(lid,color,0,.02,.31,.52,.24,.36)
    p.userData.chestLid=lid
    if(name==='空の宝箱')lid.rotation.x=-1.2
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
  if(name==='おうち'){
    block(p,0x9c6250,.62,2.33,-.32,.32,1.08,.39)
    block(p,0xbc8165,.62,2.88,-.32,.43,.13,.48)
    oval(p,0xeec377,.17,.55,.932,.042,.042,.025)
    for(const x of [-.71,.71]){
      block(p,0xeaa457,x,1.03,.918,.41,.39,.042)
      block(p,cream,x,1.03,.95,.036,.39,.026)
      block(p,cream,x,1.03,.95,.41,.034,.026)
      block(p,0xbf775e,x,.8,.966,.53,.10,.16)
    }
    const lamp=new T.PointLight(0xffb45c,0,6,2)
    lamp.position.set(0,1.03,1.13);p.add(lamp);p.userData.windowLight=lamp
    for(let j=0;j<3;j++)oval(p,0xbcaa92,0,.075,1.02+j*.18,.48+j*.05,.04,.22)
  }
  return p
}
const wildlifeGeometry=new Map()
const bakedMeshes={...wildlifeMeshes,...monsterMeshes}
export function wildlife(parent,name,x,z,rotation=0) {
  if(!wildlifeGeometry.has(name)){
    wildlifeGeometry.set(name,bakedMeshes[name].map(([color,encoded])=>{
      const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0))
      const input=new DataView(bytes.buffer)
      const positions=new Float32Array(bytes.length/2)
      for(let i=0;i<positions.length;i++)positions[i]=input.getInt16(i*2,true)/4000
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(positions,3))
      geometry.computeVertexNormals()
      return {geometry,material:material(new T.Color(...color).getHex())}
    }))
  }
  const animal=joint(parent,x,0,z)
  animal.rotation.y=rotation
  for(const part of wildlifeGeometry.get(name))animal.add(new T.Mesh(part.geometry,part.material))
  shadow(animal,name==='fox'?.58:.72)
  return animal
}
export function monsterCharacter(parent,name) {
  const model=character(parent,{kind:'slime'})
  for(const piece of model.body.children)piece.visible=false
  wildlife(model.body,name,0,0,0)
  model.pack=name
  return model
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
  if(expanded){
    const geometry=new T.PlaneGeometry(54,50,72,66).rotateX(-Math.PI/2).translate(0,0,-8)
    const points=geometry.attributes.position
    for(let i=0;i<points.count;i++)points.setY(i,terrainHeight(index,points.getX(i),points.getZ(i)))
    geometry.computeVertexNormals()
    group.add(new T.Mesh(geometry,material(ground)))
    // Stone bands at the raised banks give the slopes depth from side angles.
    for(const side of [-1,1])for(let z=-30;z<=4;z+=3){
      const y=terrainHeight(index,side*24,z)
      block(group,0x9c8f73,side*24,y-.18,z,.65,.34,2.45)
    }
  }else block(group,ground,0,-.105,-2,24,.21,32)
  if(mode==='base'||mode==='visit'){
    // Soft, overlapping pigments break up evenly colored ground.
    const pigments=[0x9eba77,0xa8c17c,0xb7c787,0x9bb67a,0xb0c383]
    for(let i=0;i<88;i++){
      const x=(random()-.5)*22,z=-15+random()*29
      const mottling=oval(group,pigments[i%5],x,.005,z,.55+random()*1.25,.009,.4+random()*.9)
      mottling.rotation.y=random()*Math.PI
      if(i%4===0)tulip(group,x,z,[0xf5c399,0xf4d79b,0xc9a8d6][i%3],.65+random()*.36)
      if(i%4===2)oval(group,0xb8ab93,x,.034,z,.11,.05,.079)
    }
    for(let i=0;i<12;i++){
      const x=-11+i*2
      resource(group,0,x,-15+Math.sin(i*1.8)*1.8).scale.setScalar(1.15+i%3*.19)
      block(group,i%2?0xca9b83:0xb98e7a,x,.22,-12.6,1.94,.44,.38)
      block(group,0xe1ad91,x,.47,-12.6,1.94,.12,.51)
    }
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const tree=resource(group,0,side*(10.3+i%2*.55),-8+i*3.3)
      tree.scale.setScalar(1.32+i*.11)
    }
    return group
  }
  const firstProp=group.children.length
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
    furniture(group,mode==='deep'?'沈没船':'石のランプ',-5,-7,data.accent).userData.landmark='wreck'
    furniture(group,'海底遺跡',6,-11,0x7b8caa).userData.landmark='ruins'
  }else{
    for(const [x,z] of data.landmarks){
      if(data.theme==='flower')resource(group,0,x,z)
      if(data.theme==='music'){
        const stage=block(group,0x8c769e,x,.2,z,2.25,.4,1.7)
        stage.rotation.y=.12
        for(let i=0;i<4;i++) block(group,i%2?0xffdfaa:0xb99ed7,x+i*.3-.45,.77+i*.13,z,.16,1.1+i*.24,.16)
      }
      if(data.theme==='water') for(let i=0;i<5;i++) oval(group,i%2?0xfd9e9f:0xa08dec,x+i*.26-.5,.45+i*.06,z,.145,.56,.153).rotation.z=(i-2)*.14
      if(data.theme==='market') furniture(group,'おみせ',x,z,data.accent).userData.landmark='shop'
      if(data.theme==='gold')resource(group,3,x,z)
      if(data.theme==='castle') furniture(group,'王国の塔',x,z,data.accent).userData.landmark='tower'
    }
  }
  if(mode==='island'||mode==='title')for(let i=0;i<(expanded?33:18);i++){
    const x=Math.sin(i*2.47)*(.85+(i%4)*.37),z=10-i*1.21
    const tile=block(group,0xd9cd98,x,.012,z,.75,.018,.48)
    tile.rotation.y=i*.46
  }
  if(expanded) {
    wildlife(group,'fox',-8,7,.58).userData.animal='fox'
    wildlife(group,'deer',14,-6,-.6).userData.animal='deer'
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const x=side*(14+i*.9),z=-3-i*8
      resource(group,0,x,z)
      for(let j=0;j<3;j++)tulip(group,x-side*(j+1),z+1.2,data.accent)
    }
    furniture(group,'看板',0,-30,data.accent).userData.landmark='lookout'
  }
  if(expanded)for(const model of group.children.slice(firstProp)){
    model.position.y+=terrainHeight(index,model.position.x,model.position.z)
  }
  return group
}
export function gardenMotes(parent) {
  const motes=Array.from({length:18},(_,i)=>oval(parent,i%3===0?0xffbfc1:0xffeba7,0,0,0,.046,.042,.06))
  return time=>motes.forEach((m,i)=>{
    m.position.set(Math.sin(i*2.71)*9+Math.cos(time*.4+i)*.65,.48+(i%5)*.27+Math.sin(time+i)*.24,4+Math.cos(i*1.74)*10+Math.sin(time*.38+i)*1.2)
    m.scale.setScalar(.045+Math.sin(time*1.6+i)*.016)
  })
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
  const camera=new T.PerspectiveCamera(44,1,.09,270)
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.outputColorSpace=T.SRGBColorSpace
  const sky=new T.HemisphereLight(0xfff2d8,0x7d9698,2)
  scene.add(sky)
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
  const portraitRim=new T.DirectionalLight(0xffd491,2.8)
  portraitRim.position.set(-3,4,-2)
  portraitScene.add(portraitRim)
  const portraitStars=new T.Group()
  portraitScene.add(portraitStars)
  for(let i=0;i<13;i++){
    const a=i*2.399
    const radius=1.2+(i%3)*.34
    const star=sculpt(portraitStars,starGeometry,i%3?0xffdb87:0xffb9ce,Math.cos(a)*radius,1.33+Math.sin(a)*radius*.65,-.38,
      .05+(i%3)*.021,.05+(i%3)*.021,.05)
    star.rotation.z=a
  }
  const heroPortrait=character(portraitScene,{})
  return {scene,camera,draw(x,z,dt,title=false,angle=0,viewMode=0,actor=null,gaze=[0,-1],wide=false,garden=-1,overview=0) {
    const y=actor?.position.y??0
    const first=!title&&viewMode===1&&!wide, map=!title&&viewMode===2&&!wide
    const palette=garden===2?[0x415178,0x9db5ea,.82,0x8e91d0,.63]:garden===1?[0xf5bc96,0xffccaa,1.5,0xffb085,1.55]:[0xa8dfdf,0xfff2d8,2,0xffeed1,2]
    scene.background.setHex(palette[0])
    scene.fog.color.setHex(palette[0])
    sky.color.setHex(palette[1]);sky.intensity=palette[2]
    light.color.setHex(palette[3]);light.intensity=palette[4]
    const altitude=map?Math.max(84,75/Math.max(.38,camera.aspect)):(wide?30:garden>=0?15:22)
    camera.fov=first?61:44
    camera.updateProjectionMatrix()
    if(first){
      camera.position.set(x+gaze[0]*.14,y+1.52,z+gaze[1]*.14)
      camera.lookAt(x+gaze[0]*9,y+1.16,z+gaze[1]*9)
    }else if(map){
      camera.position.set(0,altitude,1.5)
      camera.lookAt(0,0,-8)
    }else{
      point.set(x+(title?4:garden>=0?-1.05:Math.sin(angle)*13),title?5.6:y+altitude,z+(title?7:Math.cos(angle)*(garden>=0?9:13)))
      const follow=1-overview
      if(overview>0){
        const framingHeight=Math.max(34,17/Math.max(.24,camera.aspect))
        point.set(point.x*follow+x*overview,point.y*follow+framingHeight*overview,point.z*follow+(z+framingHeight*.42)*overview)
      }
      if(overview===1)camera.position.copy(point)
      else camera.position.lerp(point,Math.min(1,dt*6))
      camera.lookAt(garden>=0?x:(x-Math.sin(angle)*3.7)*follow,y,garden>=0?z-.65:z-(title?1.2:Math.cos(angle)*3.7))
    }
    if(actor)actor.visible=!first
    const oldFog=scene.fog
    if(map)scene.fog=null
    renderer.render(scene,camera)
    scene.fog=oldFog
    if(actor)actor.visible=true
  }, portrait(progress,color,appearance,windowElement) {
    const bounds=canvas.getBoundingClientRect(),frame=windowElement.getBoundingClientRect()
    if(!frame.width||!frame.height)return
    const x=frame.left-bounds.left,y=bounds.bottom-frame.bottom
    portraitScene.background=new T.Color(color).lerp(new T.Color(0x292a58),.68)
    heroPortrait.sword.visible=false
    heroPortrait.staff.visible=false
    dress(heroPortrait,appearance)
    portraitStars.rotation.z=progress*.22
    portraitStars.position.z=progress*.53
    portraitStars.scale.setScalar(.88+progress*.21)
    heroPortrait.root.rotation.y=.62-progress*1.03
    animate(heroPortrait,progress,false,'special',progress)
    portraitCamera.aspect=frame.width/frame.height
    portraitCamera.updateProjectionMatrix()
    portraitCamera.position.set(.7-progress*1.1,1.84+Math.sin(progress*Math.PI)*.16,3.65-progress*.32)
    portraitCamera.lookAt(0,1.59,0)
    renderer.setViewport(x,y,frame.width,frame.height)
    renderer.setScissor(x,y,frame.width,frame.height)
    renderer.setScissorTest(true)
    renderer.render(portraitScene,portraitCamera)
    renderer.setScissorTest(false)
    renderer.setViewport(0,0,bounds.width,bounds.height)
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
    if(child.geometry && ![...wildlifeGeometry.values()].some(parts=>parts.some(p=>p.geometry===child.geometry)) && ![sphere,cube,cone,crystal,cylinder,disc,starGeometry,eyewear,swipeGeometry,rabbitSkull,rabbitEar,coatShape,whiskerGeometry,energyTube].includes(child.geometry)) child.geometry.dispose()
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

export function warnActor(model,on) {
  if(Boolean(model.warning)===Boolean(on))return
  model.warning=on
  model.body.traverse(mesh=>{
    if(!mesh.isMesh)return
    if(on){
      mesh.userData.warningMaterial=mesh.material
      mesh.material=material(0xffe3a1)
    }else if(mesh.userData.warningMaterial){
      mesh.material=mesh.userData.warningMaterial
      delete mesh.userData.warningMaterial
    }
  })
}
export function dress(model,items) {
  if(model.jacket)model.jacket.visible=!items['服']
  model.sleeves?.forEach(mesh=>{
    mesh.visible=!items['服']||items['服']==='花のドレス'
    mesh.userData.originalSleeve??=mesh.material
    mesh.material=items['服']==='花のドレス'?material(0xed9297):mesh.userData.originalSleeve
  })
  model.wear.forEach((piece,i)=>{
    const name=items[['頭','顔','服','背中','足','エフェクト'][i]]
    piece.visible=Boolean(name)
    const specific=model.options[name]
    for(const child of piece.children)child.visible=specific?child===specific:!Object.values(model.options).includes(child)
    if(!name||specific)return
    let seed=0
    for(const ch of name)seed=Math.imul(seed,31)+ch.codePointAt(0)
    const color=new T.Color().setHSL((seed>>>0)%360/360,.65,.56)
    let n=0
    piece.traverse(mesh=>{
      if(mesh.isMesh&&mesh.visible&&!Object.values(model.options).some(option=>option===mesh.parent))mesh.material=material(color.clone().offsetHSL(0,0,(n++%2)*.20).getHex())
    })
  })
}
export function fitting(canvas,config={}) {
  const avatarScene=new T.Scene()
  avatarScene.background=new T.Color(0xc4dec7)
  avatarScene.add(new T.HemisphereLight(0xfff4dd,0x9aa8c5,2.6))
  const model=character(avatarScene,config)
  const camera=new T.PerspectiveCamera(39,1,.1,20)
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  let yaw=.2, pointer=null, previousX=0
  function drawPreview(){
    model.root.rotation.y=yaw
    const width=canvas.clientWidth||300,height=canvas.clientHeight||188
    renderer.setSize(width,height,false)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    camera.position.set(.25,1.46,camera.aspect<1.2?4.9:4.3)
    camera.lookAt(0,1.22,0)
    renderer.render(avatarScene,camera)
  }
  const paint=(items={},part,weapon=null)=>{
    dress(model,items)
    model.sword.visible=weapon==='sword';model.staff.visible=weapon==='staff'
    if(part==='背中')yaw=Math.PI-.38
    drawPreview()
  }
  canvas.addEventListener('pointerdown',event=>{
    if(pointer!=null)return
    pointer=event.pointerId;previousX=event.clientX
    canvas.setPointerCapture(pointer)
  })
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer)return
    yaw+=(event.clientX-previousX)*.024
    previousX=event.clientX
    drawPreview()
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    canvas.addEventListener(type,event=>{if(event.pointerId===pointer)pointer=null})
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return
    event.preventDefault();yaw+=event.key==='ArrowLeft'?-.24:.24;drawPreview()
  })
  canvas.tabIndex=0
  return {paint,dispose(){remove(model.root);renderer.dispose();renderer.forceContextLoss()}}
}

const lampOn=new T.MeshStandardMaterial({color:0xffd68c,emissive:0xffa33c,emissiveIntensity:1.3})
export function lightFurniture(model,lit){
  const bulb=model?.userData.bulb
  if(!bulb)return
  bulb.material=lit?lampOn:material(0x444c52)
  model.userData.glow.visible=lit
}

export function gate(parent,z,color,height=()=>0) {
  const root=joint(parent,0,0,z)
  for(let x=-29;x<=29;x+=2){
    const floor=height(x,z)
    block(root,color,x,floor+.49,0,2,.97,.55)
    block(root,0x705848,x,floor+.94,0,2,.14,.62)
    block(root,0xffebaf,x,floor+1.05,0,.21,.28,.37)
  }
  const floor=height(0,z)
  for(const side of [-1,1]){
    block(root,0x785e48,side*1.43,floor+1.03,0,.32,2.06,.72)
    prism(root,0xffdc83,side*1.43,floor+2.16,0,.23,.30,.23)
  }
  block(root,color,0,floor+2.04,0,3.24,.34,.67)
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

export function mazeWall(parent,wall,theme) {
  const colors={
    flower:[0x568c58,0x87b76b],music:[0x817291,0xc2a6c9],water:[0x719b9d,0xda9892],
    market:[0x996f55,0xd4ac6c],gold:[0x9c8251,0xe9c66e],castle:[0x858b94,0xc1c3be]
  }
  const [base,top]=colors[theme]
  const root=joint(parent,wall.x,0,wall.z), span=wall.rx*2
  const height=theme==='castle'||theme==='gold'?1.20:.86
  block(root,base,0,height/2,0,span,height,wall.rz*2)
  const divisions=Math.max(1,Math.ceil(span/2.35))
  for(let i=0;i<divisions;i++){
    const x=((i+.5)/divisions-.5)*span
    const width=span/divisions
    if(theme==='flower')oval(root,top,x,height-.09,0,width*.51,.34,wall.rz*.99)
    else if(theme==='water')oval(root,top,x,height+.033,0,width*.35,.26,.29)
    else{
      block(root,top,x,height+.013,0,width*.89,.14,wall.rz*2.05)
      if(theme==='music')block(root,top,x,height+.25,0,.15,.45+(i%3)*.11,.16)
      if(theme==='gold')prism(root,top,x,height+.19,0,.19,.39,.19)
      if(theme==='castle'&&i%2===0)block(root,top,x,height+.24,0,width*.61,.38,.59)
    }
  }
  return root
}

export function bossCostume(model,index) {
  const {head,body}=model
  if(index===0){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      oval(body,0xffdf86,Math.cos(a)*.75,.57,Math.sin(a)*.75,.102,.132,.095)
    }
  }else if(index===1){
    for(const side of [-1,1])oval(head,0x745c9c,side*.58,.18,0,.23,.23,.2)
    block(body,0xddac6c,.35,.57,.34,.38,.37,.20)
  }else if(index===2){
    for(const side of [-1,1]){
      const shell=oval(body,0x80bfc1,side*.42,.83,0,.28,.25,.33)
      shell.rotation.z=side*.36
    }
  }else if(index===3){
    for(const side of [-1,1])prism(body,0xe3a954,side*.45,.85,.09,.18,.25,.2)
    block(body,0xaa5a50,0,.48,.36,.42,.21,.07)
  }else if(index===4){
    for(const side of [-1,1])prism(body,0xfad06c,side*.43,.87,0,.26,.35,.29)
    prism(body,0xffeb98,0,.74,.39,.16,.24,.12)
  }else{
    oval(body,0x8b3963,0,.65,-.3,.5,.43,.18)
    for(const side of [-1,1])oval(body,0xc95473,side*.42,.87,.09,.22,.13,.23)
    prism(body,0xffdb95,0,.76,.38,.13,.2,.065)
  }
}

const energyTube=new T.CylinderGeometry(1,1,1,12)
export function energy(parent,from,to,color,radius=.24) {
  const start=new T.Vector3(from.x,from.y??0,from.z)
  const end=new T.Vector3(to.x,to.y??0,to.z)
  const delta=end.clone().sub(start)
  const root=joint(parent,start.x,start.y,start.z)
  root.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize())
  const make=(c,opacity,size)=>{
    const mesh=new T.Mesh(energyTube,new T.MeshBasicMaterial({color:c,transparent:true,opacity,depthWrite:false}))
    mesh.position.y=delta.length()/2
    mesh.scale.set(size,delta.length(),size)
    root.add(mesh)
  }
  make(color,.6,radius*1.49)
  make(0xfff2d3,.97,radius*.51)
  return root
}

export function modelThumbnails(configs) {
  const images=new Map()
  if(typeof WebGL2RenderingContext==='undefined')return images
  let renderer
  try {
    renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
    renderer.setSize(144,144)
    const scene=new T.Scene()
    scene.add(new T.HemisphereLight(0xfff3d1,0x9aaccb,2.6))
    const key=new T.DirectionalLight(0xfff3df,1.65)
    key.position.set(3,5,5)
    scene.add(key)
    const camera=new T.PerspectiveCamera(36,1,.1,20)
    for(const [id,config] of configs){
      const model=character(scene,config)
      if(config.costume!=null)bossCostume(model,config.costume)
      model.sword.visible=model.staff.visible=false
      dress(model,config.items??{})
      model.root.rotation.y=-.42
      const eyeLevel=config.kind==='slime'||config.kind==='octopus'?.85:1.16
      camera.position.set(.12,eyeLevel+.28,4.72)
      camera.lookAt(0,eyeLevel,0)
      renderer.render(scene,camera)
      images.set(id,renderer.domElement.toDataURL('image/webp',.83))
      remove(model.root)
    }
  } finally {
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
  return images
}
