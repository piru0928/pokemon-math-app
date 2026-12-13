import {riddles} from './riddles.js?v=9'
export const abilities = {
  breeze: {name:'そよかぜ',color:'#b8fff1',icon:'〰',range:245,size:40,damage:1,description:'はねから まっすぐ かぜを とばす。'},
  vortex: {name:'リーフ（つむじ風）',color:'#62e6a4',icon:'葉',range:450,size:48,damage:1,description:'緑の 竜巻が てきを つらぬき、風車を 回す。'},
  echo: {name:'つきの なみ',color:'#a6caff',icon:'☽',range:430,size:42,damage:1,description:'とおくの ベルにも とどく ながい なみ。'},
  stone: {name:'ストーン（いわくだき）',color:'#c99562',icon:'岩',range:82,size:63,damage:3,description:'足もとを たたき、近くの 岩や よろいを くだく。'},
  fire: {name:'ファイア（ひのたま）',color:'#ff8250',icon:'炎',range:285,size:33,damage:1,description:'ひのたまを つづけて とばす。燭台に 火を つける。'},
  spark: {name:'スパーク（かみなり）',color:'#ffe470',icon:'雷',range:136,size:136,damage:2,description:'まわりに 電気を ひろげ、発電スイッチを 入れる。'},
  light: {name:'ほしの ひかり',color:'#ffe67f',icon:'✦',range:315,size:52,damage:1,description:'くらい みちを てらし、ひかる とびらを ひらく。'}
}

export const enemyTypes={
  vortex:{name:'リーフスライム',body:'#58bf7c',accent:'#a5eb7b'},
  stone:{name:'ゴツゴツ岩んこ',body:'#a47a5a',accent:'#d1a47b'},
  fire:{name:'ヒノコロン',body:'#f57346',accent:'#ffcb65'},
  spark:{name:'ビリビリバッチ',body:'#5a9de0',accent:'#ffe76d'}
}
export const copyLocks={
  stone:{label:'ひびわれ岩',opened:'岩が くだけた！',clue:'岩んこから ストーンを コピーしよう。'},
  fire:{label:'消えた 燭台',opened:'火が ともって とびらが ひらいた！',clue:'ヒノコロンから ファイアを コピーしよう。'},
  spark:{label:'発電スイッチ',opened:'電気が つながって ゲートが ひらいた！',clue:'ビリビリバッチから スパークを コピーしよう。'}
}
const stageLocks={
  canopy:'spark',valley:'fire',bells:'spark',terrace:'stone',tower:'spark',beacon:'fire',vault:'stone',return:'fire'
}

export const heroes = [
  {name:'ポポ',color:'#f781aa',wing:'#ffb4cc',speed:282,jump:469,mark:'羽'},
  {name:'ルゥ',color:'#72d9bb',wing:'#c3f8e0',speed:323,jump:509,mark:'葉'},
  {name:'トント',color:'#eab17e',wing:'#ffe4b7',speed:255,jump:435,mark:'岩'},
  {name:'ミナモ',color:'#91c9fa',wing:'#d9ebff',speed:295,jump:470,mark:'波'}
]

export const regions = [
  {name:'わかばの おか',cue:'かざぐるまと くもの はし',icon:'❋',tint:'#77c99b',sky:['#73bebb','#ebefbb'],land:'#5aab74',side:'#4c7059',motif:'tree'},
  {name:'つきかげの たに',cue:'つきと ベルの たに',icon:'☾',tint:'#9dafea',sky:['#555f9c','#d9bedf'],land:'#8e9bd1',side:'#515d8a',motif:'crystal'},
  {name:'ゆうやけの いしば',cue:'いわの むこうへ',icon:'◆',tint:'#e4ab71',sky:['#bc7585','#f9d5a4'],land:'#d19c72',side:'#936c69',motif:'rock'},
  {name:'あらしの とうだい',cue:'かみなりぐもの うえへ',icon:'✦',tint:'#8acedb',sky:['#3d537a','#aac8d3'],land:'#73b5b6',side:'#415c77',motif:'tower'}
]

export const stages = [
  {id:'mill',region:0,name:'かざぐるまの こみち',intro:'かざぐるまの そばで なぞを とこう。',ability:'vortex',route:'meadow',gate:'wind'},
  {id:'canopy',region:0,name:'くもの き',intro:'たねが きに なる じゅんを かんがえよう。',ability:'vortex',route:'canopy',boss:'wood'},
  {id:'valley',region:1,name:'つきの かぜ',intro:'つきの かたちを くらべてみよう。',ability:'echo',route:'air',gate:'echo'},
  {id:'bells',region:1,name:'こだまの どうくつ',intro:'ベルの おとを きいてみよう。',ability:'echo',route:'bells',boss:'moth'},
  {id:'terrace',region:2,name:'ゆうやけの いわだな',intro:'いしの おもさを かぞえよう。',ability:'stone',route:'terrace',gate:'stone'},
  {id:'quarry',region:2,name:'よろいの いしば',intro:'はこの いろの ならびを あてよう。',ability:'stone',route:'quarry',boss:'crab'},
  {id:'tower',region:3,name:'かみなりぐもの みち',intro:'ひかりの しるしを よくみよう。',ability:'light',route:'storm',gate:'light'},
  {id:'beacon',region:3,name:'とうだいの てっぺん',intro:'ひかりの あいずを おくろう。',ability:'light',route:'tower',boss:'owl'},
  {id:'vault',region:3,name:'とうだいの うら',intro:'階段に散った光を集めると、番人の扉が開く。',ability:'vortex',route:'vault',boss:'lantern',optional:true},
  {id:'return',region:1,name:'かぜが もどった よるの たに',intro:'強い風と雷で、以前とは道が変わった。',ability:'echo',route:'return',boss:'moth',optional:true},
  {id:'relay',region:3,name:'5にんの ばんにん',intro:'次々と現れる番人を倒そう。',ability:'breeze',route:'relay',boss:'wood',optional:true}
]

const secretNames=['はねの モグラ','ねむりの オオグモ','つきの トビウオ','こだまの コウモリ','いわの タヌキ','あかよろいの ザリガニ','いなずまの ツバメ','まよいびの ランタン','まっくら コウモリ','よぎりの クジャク','かぜの おおゴロン']
const secretDesigns=['wood','crab','moth','moth','wood','crab','owl','lantern','moth','owl','wood']
export const secretStages=stages.map((stage,i)=>({
  id:'secret-'+stage.id,source:stage.id,region:stage.region,name:secretNames[i],
  intro:'ひみつの ボスだ。あしもとの しるしを よけて、ひかったら かぜ！',
  ability:stage.ability,route:'relay',boss:secretDesigns[i],hiddenBoss:true,
  bossTitle:secretNames[i],bossRank:i
}))

export const trials = [
  {id:'tvortex',region:0,name:'つむじかぜの輪',ability:'vortex',route:'training',trial:true},
  {id:'techo',region:1,name:'遠くの風鈴',ability:'echo',route:'training',trial:true},
  {id:'tstone',region:2,name:'岩扉の道',ability:'stone',route:'training',trial:true},
  {id:'tlight',region:3,name:'消えない道しるべ',ability:'light',route:'training',trial:true},
  {id:'sail-run',region:1,name:'雲わたりの帆',ability:'echo',route:'air',trial:true,slalom:true},
  {id:'delivery',region:2,name:'風の荷物はこび',intro:'箱のうしろから風を送り、金色の台へ運ぼう。',ability:'breeze',route:'training',trial:true,delivery:true}
]

export const wardens = {
  wood:{name:'きの ゴロン',color:'#a36f4e',accent:'#a5e378',hp:5,shape:'log',attackInterval:5,triggerDistance:325,patternType:'roll',windup:.92,activeTime:.68,attackRange:{length:290,radius:54,height:66}},
  moth:{name:'ミカヅキガ',color:'#9277cd',accent:'#e9cbff',hp:6,shape:'moth',attackInterval:4.5,triggerDistance:440,patternType:'crescent',windup:.74,activeTime:1.08,attackRange:{length:470,width:107,depth:27,height:70}},
  crab:{name:'よろいのカニ',color:'#cf6357',accent:'#ffc59a',hp:7,shape:'crab',attackInterval:3.55,triggerDistance:235,patternType:'sweep',windup:1.13,activeTime:.46,attackRange:{radius:218,angle:1.12,height:62}},
  owl:{name:'かみなり フクロウ',color:'#6682c8',accent:'#fff0a5',hp:8,shape:'owl',attackInterval:4.85,triggerDistance:425,patternType:'lightning',windup:1.34,activeTime:.42,attackRange:{radius:83,height:240}},
  lantern:{name:'かぜくい ランタン',color:'#8a4a9f',accent:'#ffc878',hp:10,shape:'lantern',attackInterval:3.95,triggerDistance:245,patternType:'shockwave',windup:.83,activeTime:.76,attackRange:{radius:252,width:23,height:42}}
}

const tile = (x,z,w,d,h=0) => ({x,z,w,d,h})
const bridge = [tile(0,-100,600,720),tile(0,600,450,370),tile(0,1920,850,690)]
const step = {
  meadow:[tile(0,930,620,1020),tile(-430,1060,300,390,40),tile(420,1390,270,390,50)],
  canopy:[tile(0,935,260,250,70),tile(-100,1160,270,260,125),tile(100,1380,300,240,170),tile(0,1600,340,380,70),tile(390,1360,290,430,150)],
  air:[tile(0,950,210,210),tile(-185,1290,270,225,55),tile(172,1580,300,265,65),tile(0,1810,350,160,20)],
  bells:[tile(-160,900,290,400),tile(145,1170,330,430,60),tile(-165,1490,350,365,90),tile(0,1750,580,260,30)],
  terrace:[tile(0,940,500,320),tile(-180,1220,390,370,60),tile(155,1530,415,380,110),tile(0,1800,430,200,35)],
  quarry:[tile(0,945,550,1050),tile(275,1130,260,430,60),tile(-280,1510,235,300,85)],
  storm:[tile(-145,935,300,245),tile(90,1170,310,240,35),tile(-100,1400,280,250,80),tile(135,1640,270,250,115),tile(0,1830,350,155,25)],
  tower:[tile(0,935,480,280,20),tile(-170,1160,300,280,55),tile(140,1390,335,275,100),tile(0,1610,440,390,55)],
  vault:[tile(0,935,570,290,35),tile(0,1140,490,245,75),tile(0,1350,425,230,125),tile(0,1540,350,245,170),tile(0,1750,300,265,80)],
  return:[tile(120,950,310,220),tile(-195,1240,310,220,90),tile(145,1550,275,245,75),tile(0,1770,340,220,30)],
  relay:[tile(0,930,600,1040)],
  training:[tile(0,925,600,420)]
}

// Landings are [z, outgoing x, elevation]. A leg runs between two landings.
const courseLayouts={
  mill:{width:238,landings:[[405,-240,0],[1040,0,20],[1610,0,46]],bridge:1,
    goal:'風車に そよかぜを あてよう'},
  canopy:{width:166,landings:[[330,310,0],[1010,-145,34],[1470,0,64],[1720,0,34]],moving:[1,2],
    goal:'ゆれる あしばを わたろう'},
  valley:{width:195,landings:[[320,-320,0],[845,245,35],[1310,245,149],[1660,0,98],[1850,0,55]],lift:2,
    goal:'上昇気流で 高いだんへ'},
  bells:{width:214,landings:[[370,235,0],[815,235,26],[1210,-220,150],[1640,0,124],[1850,0,92]],lift:2,key:2,
    goal:'風に のって 高台のカギへ'},
  terrace:{width:274,landings:[[485,-245,0],[900,210,32],[1310,0,65],[1650,0,95]],
    goal:'石のだんを のぼろう'},
  quarry:{width:208,landings:[[365,335,0],[880,335,18],[1380,-200,42],[1710,0,65]],bridge:2,fan:true,
    goal:'うちわを さがそう'},
  tower:{width:164,landings:[[330,-345,0],[755,285,24],[1295,285,56],[1650,0,78]],moving:[1,3],
    goal:'雷を よけて あしばを わたろう'},
  beacon:{width:223,landings:[[445,270,0],[945,-195,30],[1350,-195,156],[1730,0,121]],lift:2,
    goal:'風に のって 灯台へ'},
  vault:{width:242,landings:[[375,-250,0],[795,-250,33],[1145,280,65],[1510,0,97],[1810,0,71]],
    goal:'ひかりを さがそう'},
  return:{width:158,landings:[[340,335,0],[765,-280,36],[1195,280,72],[1590,0,106],[1830,0,76]],moving:[1,2,3],
    goal:'空の あしばを つないで わたろう'}
}

function windingCourse(layout){
  const {width,landings}=layout
  const platforms=[tile(0,-125,338,245)]
  const nodes=[{x:0,z:50}]
  const devices={}
  let x=0,end=120,h=0
  const half=76
  landings.forEach(([z,nextX,nextH],i)=>{
    const start=z-half
    const span=start-end
    const leg=tile(x,end,width,span,h)
    if(i===layout.bridge){
      devices.bridge=leg
      devices.turbine={x,z:end-31,h}
      devices.bridgeLimit=end-6
      if(layout.fan)devices.fan={x:x-width*.27,z:end-100,h}
    }else if(layout.moving?.includes(i)){
      const count=Math.ceil(span/155)
      for(let j=1;j<=count;j++){
        const depth=68,at=end+span*j/(count+1)-depth/2
        const moving=tile(x,at,width*.64,depth,h+11+Math.min(j,3)*5)
        moving.motion={x,z:at,h:moving.h,side:34+j*7,lift:14+j*2}
        platforms.push(moving)
      }
    }else{
      platforms.push(leg)
    }
    if(i===layout.lift)devices.updraft={x,z:start-48,h,r:61}
    platforms.push(tile((x+nextX)/2,start,Math.abs(nextX-x)+width,half*2,nextH))
    nodes.push({x,z})
    if(nextX!==x)nodes.push({x:nextX,z})
    if(i===layout.key)devices.key={x:nextX,z:z+29,h:nextH}
    x=nextX;end=z+half;h=nextH
  })
  if(end<1920)platforms.push(tile(0,end,width,1920-end,h))
  platforms.push(tile(0,1920,850,690))
  if(devices.key)devices.seal={x:0,z:2050,h:0}
  nodes.push({x:0,z:2480})
  return {platforms,nodes,devices,goal:layout.goal}
}

function placeOnCourse(point,platforms){
  if(!point||point.z>=1920)return point
  const safe=platforms.filter(p=>!p.motion)
  const nearest=(p)=>Math.max(p.z+12,Math.min(p.z+p.d-12,point.z))
  const distance=(p)=>Math.hypot(p.x-point.x,(nearest(p)-point.z)*4)
  const candidates=safe.filter(p=>point.z>=p.z&&point.z<=p.z+p.d)
  const plate=candidates.reduce((best,p)=>!best||Math.abs(p.x-point.x)<Math.abs(best.x-point.x)?p:best,null)
  const landing=plate??safe.reduce((best,p)=>distance(p)<distance(best)?p:best)
  if(!plate)return placeOnCourse({...point,x:landing.x,z:nearest(landing)},[landing])
  const room=Math.min(plate.w/2-38,plate.d<=188?plate.w/2-38:55)
  return {...point,x:Math.max(plate.x-room,Math.min(plate.x+room,point.x)),h:plate.h}
}

export function plateHeight(plate,z){
  return plate.h+(plate.rise??0)*Math.max(0,Math.min(1,(z-plate.z)/plate.d))
}

// [opening turn, opening length, highland turn, highland length, cliff height]
const regionRoutes={
  mill:[-235,1060,285,1420,136],canopy:[285,1160,-315,1510,156],
  valley:[-310,1120,240,1570,150],bells:[250,1050,-275,1490,172],
  terrace:[-300,1250,315,1420,147],quarry:[315,1140,-290,1550,184],
  tower:[-275,1210,290,1580,167],beacon:[280,1110,-310,1600,184],
  vault:[-245,1190,265,1770,141],return:[320,1220,-295,1970,164]
}

const residentTips={
  mill:'リーフスライムから リーフを コピーして、竜巻を 風車に あてると はしが かかるよ。',
  canopy:'ゆれる あしばが 近づいたら ふわっ。足が ついたら、つぎの あしばを 待ってね。',
  valley:'風の柱に 入ると ぐんと うかぶよ。高い あしばが 見えたら そちらへ うごいてね。',
  bells:'風の柱で 高いだんへ。ひかる カギを 見つけたら、奥の とびらへ もっていこう。',
  terrace:'小さな だんは 歩いて のぼれるよ。大きな だんの 前では ふわっと うこう。',
  quarry:'うちわを ひろって、リーフの 竜巻を 風車に あてると はしが かかるよ。',
  tower:'雷が 光った場所から はなれてね。あしばが 近づいたら ふわっと わたろう。',
  beacon:'とうだいの 高いだんは、下から ふき上がる 風に のると とどくよ。',
  vault:'小さな ひかりが あしばに ちらばっているよ。とびらへ 行く前に あつめてね。',
  return:'ゆれる あしばが とおいときは、空中で もういちど ふわっを 押してね。'
}

function extendCourse(map,stage){
  const [turn,openingLength,cliff,highlandLength,top]=regionRoutes[stage.id]
  const shift=point=>{if(point)point.z+=openingLength+(point.z>=1920?highlandLength:0)}
  const last=map.platforms.filter(p=>p.z<1920).at(-1)
  const approachHeight=plateHeight(last,1920)
  for(const plate of map.platforms){
    shift(plate)
    if(plate.motion)plate.motion.z=plate.z
  }
  for(const group of [map.course,map.bells,map.glow,map.hazards,map.currents,map.enemies,map.recoveries,map.pickups]){
    group.forEach(shift)
  }
  for(const point of [map.checkpoint,map.finish,map.formPost,map.skillPost,
    map.devices?.key,map.devices?.fan,map.devices?.turbine,map.devices?.updraft,map.devices?.seal,
    map.devices?.bridge,map.mouthful?.item,map.mouthful?.wall])shift(point)
  if(map.devices?.bridgeLimit!==undefined)map.devices.bridgeLimit+=openingLength
  map.gateZ+=openingLength+(map.gateZ>=1920?highlandLength:0)

  const ramp=(x,z,width,depth,from,to)=>({...tile(x,z,width,depth,from),rise:to-from})
  const bendSign=Math.sign(turn),cliffSign=Math.sign(cliff)
  const openingIsland={x:turn+bendSign*199,z:700,h:117}
  const ridgeStart=1920+openingLength
  const opening=[
    tile(0,-125,410,415),
    tile(turn/2,290,Math.abs(turn)+195,148),
    ramp(turn,438,194,190,0,56),
    tile(turn/2,628,Math.abs(turn)+198,152,56),
    ramp(0,780,190,openingLength-905,56,0),
    {...tile(openingIsland.x,openingIsland.z-58,128,116,openingIsland.h),sidePath:true}
  ]
  const width=stage.region===2?175:151
  const gapStart=ridgeStart+545
  const landing=ridgeStart+754
  const topApproach=top-58
  const island={x:-cliffSign*216,z:ridgeStart+841,h:top+66}
  const highland=[
    tile(0,ridgeStart,width,178,approachHeight),
    tile(cliff/2,ridgeStart+178,Math.abs(cliff)+width,150,approachHeight),
    ramp(cliff,ridgeStart+328,width,217,approachHeight,topApproach),
    tile(cliff/2,landing,Math.abs(cliff)+width,176,top),
    ramp(0,landing+176,width,highlandLength-1050,top,0),
    tile(0,ridgeStart+highlandLength-120,width,120),
    {...tile(island.x,island.z-60,130,120,island.h),sidePath:true}
  ]
  if(['canopy','tower','return'].includes(stage.id)){
    const z=gapStart+71,x=cliff,h=topApproach+23
    highland.push({...tile(x,z,width*.66,72,h),motion:{x,z,h,side:37,lift:16}})
  }
  map.friend={...openingIsland,tip:residentTips[stage.id]}
  map.pickups.push({...openingIsland,x:openingIsland.x-bendSign*23,z:openingIsland.z+38},island)
  map.explorePost={...island,x:island.x+cliffSign*22,z:island.z-31,kind:stage.ability}
  map.enemies.push({x:cliffSign*78,z:landing+92,h:top,kind:stage.ability,hp:3,style:stage.region%2?'drift':'guard'})
  map.branches=[
    {x:turn,z:openingIsland.z,h:56,label:'よりみち · 住民'},
    {x:0,z:island.z,h:top,label:'よりみち · 能力と きらめき'}
  ]
  map.arenaZ=ridgeStart+highlandLength
  map.zones=[
    {z:-125,name:'1/4 はじまりの丘'},
    {z:openingLength-125,name:'2/4 '+['風のこみち','月あかりの谷','石の回廊','あらしの道'][stage.region]},
    {z:ridgeStart,name:'3/4 空の尾根'},
    {z:map.arenaZ,name:'4/4 ゴール前'}
  ]
  map.platforms.unshift(...opening)
  map.platforms.push(...highland)
  map.course.unshift({x:0,z:50},{x:0,z:365},{x:turn,z:365},{x:turn,z:704},{x:0,z:704})
  map.course.splice(map.course.length-1,0,
    {x:0,z:ridgeStart+249},{x:cliff,z:ridgeStart+249},
    {x:cliff,z:landing+88},{x:0,z:landing+88})
  const lock=stageLocks[stage.id]
  const finalPower=lock??'vortex'
  const openingPower=({vault:'spark',return:'vortex'})[stage.id]??finalPower
  const powerAt=z=>z<map.arenaZ?openingPower:finalPower
  map.copyPowers=[...new Set([openingPower,finalPower])]
  if(map.enemies.length<4)map.enemies.unshift({x:24,z:220,h:0,hp:2,style:'bumper'})
  for(const source of [...map.enemies,map.skillPost,map.explorePost]){
    if(source)source.kind=powerAt(source.z)
  }
  if(map.devices.turbine){
    const t=map.devices.turbine
    map.enemies.push({x:t.x-48,z:t.z-32,h:t.h,kind:'vortex',hp:2,style:'bumper',respawn:true})
    map.devices.turbine.power='vortex'
  }
  if(lock){
    map.copyLock={x:0,z:map.arenaZ+140,h:0,kind:lock}
    map.enemies.push({x:48,z:map.arenaZ+43,h:0,kind:lock,hp:2,style:'bumper',respawn:true})
  }
  return map
}

export function currentZone(map,z){
  return map.zones?.findLast(zone=>z>=zone.z)
}

export function makeMap(stage) {
  const sailCourse=stage.slalom ? [tile(0,2430,400,230,40),tile(-210,2785,250,185,95),
    tile(170,3095,290,175,110),tile(0,3410,440,410,30)] : []
  const riddle=Boolean(riddles[stage.id])
  const walking=Boolean(riddle||stage.hiddenBoss||stage.optional)
  const course=courseLayouts[stage.id]?windingCourse(courseLayouts[stage.id]):null
  if(stage.id==='mill'){
    course.mouthful={item:{x:0,z:1160,h:20},wall:{x:0,z:1460,h:20,width:238}}
  }
  const platforms=course?.platforms??(walking?[tile(0,1720,850,935)]:stage.trial&&!stage.slalom
    ?[...bridge.slice(0,2),...step.training]:[...bridge,...step[stage.route],...sailCourse])
  const place=point=>course?placeOnCourse(point,platforms):point
  const main = step[stage.route]
  const p = main[Math.floor(main.length / 2)]
  const alternate = stage.route === 'meadow' ? main[1] : p
  const pavilion = main[main.length - 1]
  const target = stage.trial&&!stage.slalom ? 1200 : 2100
  const start = stage.route === 'relay' ? {x:0,z:1810} : {x:0,z:50}
  const bells = course||riddle||stage.slalom||stage.delivery ? [] : stage.trial ? [
    {x:stage.ability==='echo'?195:-110,z:560,h:0,kind:stage.ability},
    {x:0,z:1020,h:0,kind:stage.ability}
  ] : stage.route === 'bells' ? [
    {x:-120,z:1030,h:0,kind:'echo'}, {x:155,z:1460,h:60,kind:'echo'}, {x:-160,z:1630,h:90,kind:'echo'}
  ] : stage.gate ? [{x:0,z:target,h:0,kind:stage.gate}] : []
  const glow = stage.slalom ? [{x:-40,z:1110,h:90},{x:-145,z:1370,h:175},{x:120,z:1630,h:175},{x:0,z:2520,h:90},{x:-210,z:2850,h:140},{x:170,z:3170,h:155}] : stage.route === 'vault' ? main.slice(0,5).map((part,i)=>({x:i%2?-65:55,z:part.z+115,h:0})) : []
  const hazards = ['storm','tower','return'].includes(stage.route) ? main.slice(0,4).map((part,i)=>({x:part.x,z:part.z+135,h:walking?0:part.h,offset:i*.52})) : []
  const currents = !walking&&['air','return'].includes(stage.route) ? [
    {x:-75,z:1085,r:190},{x:-35,z:1370,r:220},{x:75,z:1700,r:170},
    ...(stage.slalom?[{x:-55,z:2690,r:210},{x:-25,z:3020,r:270},{x:70,z:3300,r:205}]:[])
  ] : []
  const friend = walking?{x:[-260,215,-215,270,248,-227,218,-245][stages.indexOf(stage)]??-220,z:1520,h:0}:{x:alternate.x+35,z:alternate.z+120,h:alternate.h}
  const map={
    arenaZ:1920,platforms,start,bells:bells.map(place),glow:glow.map(place),hazards:hazards.map(place),currents,
    friend:place(friend),devices:course?.devices,mouthful:course?.mouthful,goal:course?.goal,walkable:walking&&!course,course:course?.nodes,
    cameraRoute:stage.slalom?[start,{x:0,z:900},{x:-185,z:1370},{x:172,z:1610},
      {x:0,z:2510},{x:-210,z:2850},{x:170,z:3170},{x:0,z:3730}]:[start,{x:0,z:target}],
    delivery:stage.delivery?{x:0,z:628,h:0,target:{x:0,z:1070,h:0}}:null,
    checkpoint:{x:0,z:1970},
    gateH:0,
    gateZ:course?.devices.seal?.z??(stage.slalom?3570:stage.trial&&!stage.slalom ? 1140 : stage.route==='vault'&&!course ? 1890 : 2160),
    finish:stage.slalom?{x:0,z:3730,h:30}:stage.trial&&!stage.slalom ? {x:0,z:1290} : {x:0,z:2480},
    skillPost:stage.trial||stage.route==='relay'?null:place({x:135,z:535,h:0,kind:stage.ability}),
    formPost:['canopy','air','return'].includes(stage.route) ? place({x:-130,z:570,h:0,form:stage.route==='canopy'?'spring':'sail'}) : null,
    enemies:stage.trial||stage.route==='relay'?[]:[
      {x:30,z:410,h:0,kind:stage.ability,hp:2,style:'bumper'},
      {x:pavilion.x,z:pavilion.z+110,h:walking?0:pavilion.h,kind:stage.ability,hp:2,style:stage.region%2?'drift':'guard'},
      ...(['quarry','tower'].includes(stage.route)?[{x:175,z:2020,h:0,kind:stage.ability,hp:4,style:'guard'}]:[])
    ].map(place),
    recoveries:stage.trial?[]:[{x:225,z:2020,h:0}],
    pickups:stage.trial?[]:[{x:-95,z:200,h:0},{x:0,z:710,h:0},{x:walking?Math.min(270,p.x+60):p.x+60,z:p.z+100,h:walking?0:p.h},{x:-200,z:2030,h:0}].map(place)
  }
  return course?extendCourse(map,stage):map
}
