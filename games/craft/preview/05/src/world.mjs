export const materials = ['木', '石', '鉄', '金', 'ダイヤ', '虹色鉱石']
export const islands = [
  { name:'はじまりの島', boss:'スライム王', theme:'flower', ground:0x8fc76d, accent:0xffb5ab, hp:140, treasure:'星のティアラ', puzzle:'switch', landmarks:[[-8,-11],[6,-8],[-4,2]], rescue:[0,1,2] },
  { name:'おんがくの島', boss:'サミュエル・ウィスカーズ', theme:'music', ground:0x95b98b, accent:0xb79dea, hp:420, treasure:'音楽のオルゴール', puzzle:'song', landmarks:[[-7,3],[7,0],[1,-12]], rescue:[3,4,5] },
  { name:'みずの島', boss:'トミー・ブロック', theme:'water', ground:0x80c4a5, accent:0x69d9dd, hp:850, treasure:'海の真珠', puzzle:'mirror', landmarks:[[-9,-5],[6,3],[-3,-13]], rescue:[6,7,8] },
  { name:'おみせの島', boss:'ジンジャー', theme:'market', ground:0xb2bd77, accent:0xffa77a, hp:1420, treasure:'お店の宝箱', puzzle:'switch', landmarks:[[-6,4],[6,-4],[-6,-10]], rescue:[9,10,11] },
  { name:'おうごんの島', boss:'ピクルズ', theme:'gold', ground:0xc2bd72, accent:0xffd887, hp:2230, treasure:'黄金の王冠', puzzle:'mirror', landmarks:[[8,-11],[-6,-3],[5,5]], rescue:[12,13] },
  { name:'きつねの王国', boss:'トッドさん', theme:'castle', ground:0x7fb291, accent:0xef91aa, hp:3400, treasure:'王国の虹石', puzzle:'song', landmarks:[[-7,1],[7,1],[0,-14]], rescue:[14,15] }
]
export const friends = [
  ['ベンジャミン','rabbit',0xb5865d,'swift'],['フロプシー','rabbit',0xc6a786,'guard'],
  ['モプシー','rabbit',0xcda575,'heal'],['カトンテール','rabbit',0xd9b897,'pierce'],
  ['ラビットおくさん','rabbit',0xbb9072,'spark'],['ティギーおばさん','hedgehog',0xa88362,'swift'],
  ['ジェマイマ','duck',0xffedd6,'guard'],['パドルダックのレベッカ','duck',0xe3d7c4,'heal'],
  ['こねこのトム','cat',0xaaa29e,'spark'],['ミトン','cat',0xcaa68a,'heal'],
  ['モペット','cat',0xbcaebc,'pierce'],['タビタおくさん','cat',0xb09889,'swift'],
  ['ナトキン','squirrel',0xc47750,'spark'],['ティミー','squirrel',0xad7956,'heal'],
  ['ジェレミー・フィッシャー','frog',0x8eaf70,'pierce'],['ティトルマウスおくさん','mouse',0xc2a288,'guard']
]
export const skills = [
  {name:'レインボースター', level:1, color:0xffcb68, effect:'star', range:5, power:3.4},
  {name:'ハートシャワー', level:5, color:0xff799e, effect:'heart', range:4, power:2, heal:.5},
  {name:'ゆめかわバブル', level:10, color:0x85d9ff, effect:'bubble', range:7, power:2.8, slow:4},
  {name:'ミラクルフラワー', level:15, color:0xa8e87e, effect:'flower', range:5, power:4, slow:2},
  {name:'ミラクルレインボー', level:20, color:0xe79bff, effect:'rainbow', range:8, power:5}
]
export const slots = ['頭','顔','服','背中','足','エフェクト']
export const recipes = [
  ...materials.map((material,i)=>({name:material+'の装備', material:i, cost:5, kind:'gear', rank:i+1})),
  {name:'おはなのベンチ',material:0,cost:6,kind:'furniture'},
  {name:'石のランプ',material:1,cost:5,kind:'furniture'},
  {name:'小さな工房',material:0,cost:12,kind:'building'}
]
export const seasons = [
  {name:'ふゆ', item:'雪のマント', boss:'ゆきの女王', color:0xbcdde9},
  {name:'はる', item:'花のかんむり', boss:'さくらの守り手', color:0xf2a9b9},
  {name:'なつ', item:'海色のブーツ', boss:'なみの王', color:0x60cbd2},
  {name:'あき', item:'木の実のぼうし', boss:'もみじの守り手', color:0xeab472}
]
export const seasonAt = (date = new Date()) => seasons[Math.floor((date.getMonth()+1)%12/3)]
export const pets = [...islands.map((i,n)=>({name:i.theme==='flower'?'ぷるる':i.boss+'のこ',element:n%3,color:i.accent})),
  {name:'たこりん',element:1,color:0xec9fa8},{name:'しずく',element:2,color:0xedd381},
  ...seasons.map(s=>({name:s.name+'のこ',element:2,color:s.color}))]
export const bonuses = [25,50,75,100]
export const MAX_HP = level => 100+level*12
export const power = state => 18+state.level*7+state.gear*17
export const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
export const record = (state, id) => {
  if (!state.log.includes(id)) state.log.push(id)
}
export function gainXP(state, amount) {
  state.xp += amount
  while (state.level < 100 && state.xp >= state.level * 12) {
    state.xp -= state.level*12
    state.level++
    state.hp = MAX_HP(state.level)
  }
  if(state.level===100) state.xp=0
}
export function defeat(state) {
  state.hp = MAX_HP(state.level)
  state.mp = 100
  state.charge = 0
}
export function deposit(state, index, amount) {
  state.bag[index] = clamp(state.bag[index]+amount,0,999)
}
export function rollVoyage(random = Math.random) {
  return {island:Math.floor(random()*islands.length), variant:Math.floor(random()*3), prize:Math.floor(random()*islands.length)}
}
export function awardEgg(state, id) {
  if (!state.eggs.some(egg=>egg.id===id) && !state.pets.some(pet=>pet.id===id)) state.eggs.push({id,steps:0})
}
export function walkEggs(state, distance) {
  for (const egg of state.eggs) egg.steps += distance
  const ready = state.eggs.filter(egg=>egg.steps>=60)
  for(const egg of ready) {
    state.pets.push({id:egg.id,level:1,xp:0})
    record(state,'pet:'+egg.id)
    state.activePet ??= egg.id
  }
  state.eggs = state.eggs.filter(egg=>egg.steps<60)
  return ready.length
}
export const collectionEntries = [
  ...islands.flatMap((island,i)=>[
    ['boss:'+i,island.boss], ['treasure:'+i,island.treasure], ['hidden:'+i,island.name+'の かくしボス']
  ]),
  ...materials.map((name,i)=>['material:'+i,name]),
  ...friends.map(([name],i)=>['friend:'+i,name]),
  ...pets.map((pet,i)=>['pet:'+i,pet.name]),
  ['extra:deep','巨大タコリーナ'],['extra:secret','マグレガーさん'],
  ...seasons.map(s=>['extra:'+s.name,s.boss])
]
export const collectionSize = collectionEntries.length
export const discoveries = state => collectionEntries.filter(([id])=>state.log.includes(id)).length
export function claim(state, milestone) {
  if (!bonuses.includes(milestone) || state.claimed.includes(milestone) || discoveries(state)*100<collectionSize*milestone) return false
  state.claimed.push(milestone)
  state.bells += milestone*5
  return true
}

export const wearParts = {
  '星のティアラ':'頭','木の実のぼうし':'頭','花のかんむり':'頭',
  'ほしのめがね':'顔','花のドレス':'服','旅のかばん':'背中',
  '雪のマント':'背中','海色のブーツ':'足','きらきら':'エフェクト',
  ...Object.fromEntries(recipes.filter(r=>r.kind==='gear').map(r=>[r.name,'服']))
}

export const patterns = {
  flower:['pulse','leap','pulse'],
  music:['line','pulse','cross'],
  water:['leap','cross','line'],
  market:['cross','leap','pulse'],
  gold:['line','leap','cross'],
  castle:['cross','pulse','line']
}
export function insideAttack(zone, x, z) {
  const dx=x-zone.x,dz=z-zone.z
  if(zone.length) {
    const across=dx*Math.cos(zone.angle)-dz*Math.sin(zone.angle)
    const along=dx*Math.sin(zone.angle)+dz*Math.cos(zone.angle)
    return Math.abs(across)<zone.radius&&Math.abs(along)<zone.length/2
  }
  return Math.hypot(dx,dz)<zone.radius
}

export const trails = [
  {title:'花の林', props:[[-10,-3],[10,-8],[-11,-15],[11,-24]], hazard:[7,-14,2]},
  {title:'こだまの音庭', props:[[-7,-4],[8,-10],[-10,-19],[9,-26]], hazard:[-6,-13,2.4]},
  {title:'珊瑚の入り江', props:[[-12,-5],[-8,-12],[12,-15],[14,-24]], hazard:[9,-11,2.7]},
  {title:'風の市場', props:[[9,-3],[-10,-6],[13,-13],[-12,-26]], hazard:[-7,-15,2.2]},
  {title:'金鉱の峡谷', props:[[-12,-10],[11,-14],[-14,-22],[8,-24]], hazard:[7,-17,2.9]},
  {title:'王国の外庭', props:[[10,-4],[-11,-10],[11,-23],[-10,-26]], hazard:[-7,-17,2.8]}
]

export const islandLessons=[
  {title:'たしざんの もん',questions:[['にんじんが 2本。3本 ふえると？',['4本','5本','6本'],1],['どんぐり 4こ と 3こで？',['7こ','6こ','8こ'],0]]},
  {title:'ひきざんの もん',questions:[['ベルが 8こ。3こ つかうと？',['4こ','6こ','5こ'],2],['ことりが 6わ。2わ とぶと？',['4わ','2わ','3わ'],0]]},
  {title:'とけいの もん',questions:[['長い はりは 12、短い はりは 3。なんじ？',['12じ','3じ','6じ'],1],['2じの 1じかんあと は？',['1じ','4じ','3じ'],2]]},
  {title:'かけざんの もん',questions:[['リンゴが 1かごに 2こ。3かごで？',['6こ','5こ','4こ'],0],['パンが 3こずつ 2さら。ぜんぶで？',['5こ','6こ','9こ'],1]]},
  {title:'こくごの もん',questions:[['「山」の よみかたは？',['かわ','やま','そら'],1],['「川」の よみかたは？',['かわ','いけ','みず'],0]]},
  {title:'えいごの もん',questions:[['rabbit は どの どうぶつ？',['ねこ','しか','うさぎ'],2],['fox は どの どうぶつ？',['きつね','いぬ','あひる'],0]]}
]
