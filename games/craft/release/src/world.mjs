export const materials = ['木', '石', '鉄', '金', 'ダイヤ', '虹色鉱石']
export const islands = [
  { name:'こくごの島', boss:'スライム王', theme:'flower', ground:0x8fc76d, accent:0xffb5ab, hp:140, treasure:'星のティアラ', puzzle:'switch', landmarks:[[-8,-11],[6,-8],[-4,2]], rescue:[0,1,2] },
  { name:'えいごの島', boss:'サミュエル・ウィスカーズ', theme:'music', ground:0x95b98b, accent:0xb79dea, hp:420, treasure:'音楽のオルゴール', puzzle:'song', landmarks:[[-7,3],[7,0],[1,-12]], rescue:[3,4,5] },
  { name:'さんすうの島', boss:'トミー・ブロック', theme:'water', ground:0x80c4a5, accent:0x69d9dd, hp:850, treasure:'海の真珠', puzzle:'mirror', landmarks:[[-9,-5],[6,3],[-3,-13]], rescue:[6,7,8] },
  { name:'しゃかいの島', boss:'ジンジャー', theme:'market', ground:0xb2bd77, accent:0xffa77a, hp:1420, treasure:'お店の宝箱', puzzle:'switch', landmarks:[[-6,4],[6,-4],[-6,-10]], rescue:[9,10,11] },
  { name:'プログラミングの島', boss:'ピクルズ', theme:'gold', ground:0xc2bd72, accent:0xffd887, hp:2230, treasure:'黄金の王冠', puzzle:'mirror', landmarks:[[8,-11],[-6,-3],[5,5]], rescue:[12,13] },
  { name:'ぼうけんの島', boss:'トッドさん', theme:'castle', ground:0x7fb291, accent:0xef91aa, hp:3400, treasure:'王国の虹石', puzzle:'song', landmarks:[[-7,1],[7,1],[0,-14]], rescue:[14,15] }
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
  {name:'レインボースター',level:1,color:0xffcb68,effect:'star',shape:'strike',range:6,power:3.8,stun:.55,detail:'近い敵 1体に 星を 落として、ひるませる'},
  {name:'ハートシャワー',level:5,color:0xff799e,effect:'heart',shape:'circle',range:3.6,power:1.8,heal:.5,detail:'近くの 敵を 攻撃し、HPを 半分 回復'},
  {name:'ゆめかわバブル',level:10,color:0x85d9ff,effect:'bubble',shape:'cone',range:7,power:2.65,slow:4,detail:'前方に 空から 泡を 降らせ、当たった 敵を 遅くする'},
  {name:'ミラクルフラワー',level:15,color:0xa8e87e,effect:'flower',shape:'garden',range:6,power:3.5,stun:1.5,detail:'前方に 花畑を 作って 敵の 動きを 止める'},
  {name:'ミラクルレインボー',level:20,color:0xe79bff,effect:'rainbow',shape:'beam',range:10,power:5.4,detail:'空から 虹色の 光が 降り、前方に 並んだ 敵を 貫く'}
]
export function skillArea(skill,origin,facing) {
  const [x,z]=facing
  if(skill.shape==='garden')return {x:origin.x+x*3.2,z:origin.z+z*3.2,radius:2.8}
  if(skill.shape==='beam')return {x:origin.x+x*skill.range/2,z:origin.z+z*skill.range/2,radius:1.35,length:skill.range,angle:Math.atan2(x,z)}
  return {x:origin.x,z:origin.z,radius:skill.range}
}
export function skillHits(skill,origin,facing,target) {
  if(skill.shape==='cone'){
    const x=target.x-origin.x,z=target.z-origin.z, distance=Math.hypot(x,z)
    return distance<skill.range&&(distance<.7||x*facing[0]+z*facing[1]>.57*distance)
  }
  return insideAttack(skillArea(skill,origin,facing),target.x,target.z)
}

export const bossProfiles=[
  {hp:180,speed:1.25,damage:19,armor:.03,windup:1.25,moves:['pulse','leap'],fierce:['leap','pulse','line']},
  {hp:570,speed:1.55,damage:29,armor:.11,windup:1.12,moves:['line','triple'],fierce:['triple','line','cross']},
  {hp:1130,speed:1.40,damage:43,armor:.14,windup:1.10,moves:['leap','triple','pulse'],fierce:['cross','leap','triple']},
  {hp:2050,speed:1.85,damage:58,armor:.12,windup:1.02,moves:['dash','cross'],fierce:['dash','triple','cross']},
  {hp:2950,speed:1.23,damage:72,armor:.29,windup:1.16,moves:['pulse','cross','line'],fierce:['triple','cross','pulse']},
  {hp:4800,speed:2.20,damage:92,armor:.19,windup:.91,moves:['dash','cross','triple'],fierce:['dash','cross','dash','leap']}
]
export const slots = ['頭','顔','服','背中','足','エフェクト']
export const shopWear = [
  ['花のドレス','服',100,'🌸'],['ほしのめがね','顔',120,'👓'],['旅のかばん','背中',140,'🎒'],['きらきら','エフェクト',160,'✨'],
  ['雨のフード','頭',190,'☔'],['まるめがね','顔',130,'👓'],['海風のセーラー','服',230,'⚓'],['森のリュック','背中',250,'🍃'],['赤いくつ','足',145,'👞'],['ほたるの光','エフェクト',270,'💡']
]
export const craftWear = [
  ['どんぐりベレー','頭',0,8,'🌰'],['しずくゴーグル','顔',1,8,'🥽'],['木の葉ポンチョ','服',0,12,'🍃'],['たんけんポーチ','背中',2,8,'👜'],['金のくつ','足',3,8,'👢'],['虹のひかり','エフェクト',5,8,'🌈']
]
export const recipes = [
  ...materials.map((material,i)=>({name:material+'の装備', material:i, cost:5, kind:'gear', rank:i+1})),
  ...craftWear.map(([name,part,material,cost,icon])=>({name,part,material,cost,icon,kind:'wear'})),
  {name:'おはなのベンチ',material:0,cost:6,kind:'furniture'},
  {name:'石のランプ',material:1,cost:5,kind:'furniture'},
  {name:'小さな工房',material:0,cost:12,kind:'building'},
  {name:'読書のいす',material:0,cost:6,kind:'furniture'},
  {name:'ほしのランプ',material:3,cost:5,kind:'furniture'},
  {name:'おえかき作業台',material:0,cost:9,kind:'furniture'},
  {name:'丸いテーブル',material:0,cost:7,kind:'furniture'},
  {name:'花のプランター',material:1,cost:5,kind:'furniture'},
  {name:'低い本だな',material:0,cost:8,kind:'furniture'}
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
export const defense = state => Math.min(.30,state.gear*.05)
export const power = state => 18+state.level*7+state.gear*17
export const normalDamage = raw => raw*.42
export const specialDamage = (state,skill) => normalDamage(power(state))*100*skill.power*(state.inventory['ひっさつの石']?1.2:1)
export const chargePerHit = boss => boss?40:34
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
    state.pets.push({id:egg.id,level:1,xp:0,bond:0,trait:''})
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
  '星のティアラ':'頭','黄金の王冠':'頭','海の真珠':'顔','王国の虹石':'エフェクト','木の実のぼうし':'頭','花のかんむり':'頭',
  'ほしのめがね':'顔','花のドレス':'服','旅のかばん':'背中',
  '雪のマント':'背中','海色のブーツ':'足','きらきら':'エフェクト',
  ...Object.fromEntries([...shopWear,...craftWear].map(([name,part])=>[name,part])),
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

export const islandMazes=[
  {name:'生け垣の庭', walls:[[3,[0,17]],[-4,[-13,0]],[-13,[0,16]]]},
  {name:'音柱の回廊', walls:[[5,[-13,11]],[-2,[1,20]],[-10,[-15,12]],[-16,[0,18]]]},
  {name:'珊瑚の入江', walls:[[4,[7,19]],[-3,[-16,-4]],[-10,[-20,13]],[-16,[-3,16]]]},
  {name:'荷箱の市場', walls:[[6,[-12,21]],[-1,[-5,13]],[-8,[-20,5]],[-14,[-8,17]]]},
  {name:'鉱脈の峡谷', walls:[[6,[2,19]],[0,[-17,-7]],[-6,[0,15]],[-11,[-11,21]],[-16,[0,12]]]},
  {name:'王城の庭園', walls:[[5,[-20,10]],[-1,[-6,20]],[-7,[-15,4]],[-12,[-4,18]],[-16,[-17,9]]]}
]

export function mazeWalls(index) {
  const end=index===2?30:27
  return islandMazes[index].walls.flatMap(([z,gaps])=>{
    let left=-end
    const half=index<2?2.4:2.15
    return [...gaps,end+half].map(gap=>{
      const right=gap-half
      const wall={x:(left+right)/2,z,rx:(right-left)/2,rz:.64}
      left=gap+half
      return wall
    })
  })
}
export const blocksStep=(wall,x,z)=>Math.abs(wall.x-x)<wall.rx+.23&&Math.abs(wall.z-z)<wall.rz+.23

export const storyPuzzles=[
  {title:'にんじんの 石板',type:'sum',unit:'本',instruction:'石を えらんで、にんじんを 7本に そろえよう。',hint:'2本の石と 5本の石を たしてみよう。',tokens:[1,2,5,6],target:7},
  {title:'こだまの 鐘',type:'order',theme:'bells',instruction:'鐘を おして ひびきを きこう。低い 音から 高い 音へ、左から 右に ならべよう。',hint:'鐘を おすと、音の たかさが しるしで わかるよ。',tokens:['もも色','青','金色'],pitches:[2,0,1],solution:[1,2,0]},
  {title:'潮の 水路',type:'pipes',instruction:'管を タップして 回そう。左の水源から 右の出口へ 水を とどけよう。',hint:'左上から 右へ進み、右はしの列を 下ってみよう。',width:3,source:0,exit:8,layout:[5,10,3,3,12,5,10,9,3]},
  {title:'市場の てんびん',type:'balance',instruction:'4つの にもつを ぜんぶ つかい、ひだりも みぎも 12 に しよう。みぎには はじめから 4 の おもりが あるよ。',hint:'ひだりに 7 と 5、みぎに のこりを のせよう。',tokens:[7,5,5,3],target:12,base:4,all:true},
  {title:'金庫の ならべかえ',type:'order',theme:'vault',instruction:'5つの こうせきを ならべよう。\n・金は いちばん 左。\n・鉄は 石の すぐ 右。\n・ダイヤは 鉄の すぐ 右。\n・虹は いちばん 右。',hint:'いちばん 左と いちばん 右を きめてから、まんなかの 3つを ならべよう。',tokens:['虹','鉄','金','石','ダイヤ'],solution:[2,3,1,4,0]},
  {title:'王城の 光の配線',type:'pipes',instruction:'左の光を 右の扉まで つなごう。枝分かれには まぎらわしい道も あるよ。',hint:'入口のすぐ右で下がり、下から 2段目で右へ、3列目で上へ向かう道を さがそう。',width:4,source:0,exit:7,layout:[5,3,13,5,3,10,6,5,6,3,12,7,12,5,9,6]}
]
export const rotatePipe=mask=>((mask<<1)&15)|(mask>>3)

export function pipeReach(board,width,source) {
  const reached=new Set()
  if(!(board[source]&8))return reached
  const queue=[source]
  reached.add(source)
  for(let n=0;n<queue.length;n++){
    const p=queue[n], x=p%width, y=Math.floor(p/width)
    const neighbors=[y>0?p-width:-1,x<width-1?p+1:-1,y<board.length/width-1?p+width:-1,x>0?p-1:-1]
    neighbors.forEach((next,d)=>{
      if(next<0||reached.has(next)||!(board[p]&(1<<d))||!(board[next]&(1<<((d+2)%4))))return
      queue.push(next)
      reached.add(next)
    })
  }
  return reached
}
export function puzzleSolved(puzzle,value) {
  if(puzzle.type==='studyDivide')return value.length===puzzle.tokens.length&&value.every(side=>side===1||side===2)&&[1,2].every(side=>puzzle.tokens.reduce((sum,weight,i)=>sum+(value[i]===side?weight:0),0)===puzzle.target)
  if(puzzle.type==='studySum')return puzzle.preset+[...new Set(value)].reduce((sum,i)=>sum+puzzle.tokens[i],0)===puzzle.target
  if(puzzle.type==='studyCode'){const trace=studyCodeTrace(puzzle,value);return value.length<=puzzle.limit&&(!puzzle.conditional||value.includes(5))&&!trace.stuck&&trace.path.at(-1)===puzzle.goal}
  if(puzzle.type==='sum')return value.reduce((sum,i)=>sum+puzzle.tokens[i],0)===puzzle.target
  if(puzzle.type==='pipes')return Boolean((value[puzzle.exit]&2)&&pipeReach(value,puzzle.width,puzzle.source).has(puzzle.exit))
  if(puzzle.type==='balance'){
    const total=side=>puzzle.tokens.reduce((sum,token,i)=>sum+(value[i]===side?token:0),0)
    return (!puzzle.all||value.every(side=>side>0))&&total(1)===puzzle.target&&total(2)+puzzle.base===puzzle.target
  }
  return value.length===puzzle.solution.length&&value.every((token,i)=>token===puzzle.solution[i])
}

const hillside=[
  [1.4,2.1,-.55],[1.1,2.8,.65],[.8,1.75,-.65],
  [1.8,2.8,.5],[2.15,3.4,-.45],[1.95,3.55,.6]
]
export function terrainHeight(index,x,z) {
  if(Math.abs(x)>27||z>17||z<-33)return 0
  const [lower,upper,tilt]=hillside[index]
  const ramp=(from,to)=>clamp((from-z)/(from-to),0,1)
  const side=clamp((x+18)/36,0,1)
  const edge=clamp((27-Math.abs(x))/3,0,1)
  return edge*(lower*ramp(6,-1)+(upper-lower)*ramp(-13,-19)+tilt*(side-.5)*ramp(4,-16))
}
export function bossDamage(amount,level,armor,maximum,special=false) {
  if(special&&level===100)return maximum
  const cap=maximum*(special?.85:level>=65?.009:.012)
  return Math.min(amount*(1-armor),cap)
}

export const islandStory = [
  {
    chapter:'{第|だい}1{章|しょう}　{花畑|はなばたけ}の やくそく',
    island:'こくごの{島|しま}', boss:'スライム{王|おう}',
    arrival:'ある{朝|あさ}、{海|うみ}の 6つの あかりが きえた。{妹|いもうと}たちの {船|ふね}は、きりの むこうへ。\n{花畑|はなばたけ}で {青|あお}い リボンと どろだらけの かんむりを {見|み}つけた ピーターは、やくそくを {思|おも}いだした。「また この {花畑|はなばたけ}で {会|あ}おうね」',
    trial:'あしあとの {先|さき}には、ベンジャミンの {手紙|てがみ}が あった。「{妹|いもうと}たちは {船|ふね}で {待|ま}ってるよ。でも {川|かわ}の {水|みず}が ふえて、{船|ふね}も {村|むら}も あぶない。{水門|すいもん}へ いそいで！」',
    reason:'「むこうの {町|まち}が {水|みず}の もんを しめた。あかりを けせば、{町|まち}の {人|ひと}も わしらの こまりごとに {気|き}づくと {思|おも}ったんだ」\n\nピーターは {水|みず}の もんを さがすと やくそくした。でも {王|おう}さまは、まだ {船|ふね}を かえして くれない。',
    ending:'{王|おう}さまは {妹|いもうと}たちを {船|ふね}に のせた。「{水|みず}の もんを あける {歌|うた}が ある。まずは {歌|うた}の {島|しま}へ いくんだ」'
  },{
    chapter:'{第|だい}2{章|しょう}　わすれられた {歌|うた}',
    island:'えいごの{島|しま}', boss:'サミュエル・ウィスカーズ',
    arrival:'おんがくの{島|しま}では、まいばん かねが なる。でも {歌|うた}の つづきを、だれも おぼえて いない。\n\n{古|ふる}い ちずには、たにの {村|むら}だけ のっていなかった。',
    trial:'なやの {下|した}から {声|こえ}が した。「{歌|うた}を つくったのは、たにの おばあちゃん。なのに だれも {名前|なまえ}を よんで くれないんだ」',
    reason:'サミュエルは オルゴールを だきしめた。「これを {町|まち}に わたしたら、また {村|むら}が わすれられる」\n\n「なら、おばあちゃんの {名前|なまえ}を よんで、いっしょに うたおう」と ピーターは こたえた。',
    ending:'ふたりは おばあちゃんの {名前|なまえ}を よび、{歌|うた}の つづきを ならった。「{水|みず}を たにへ、{船|ふね}を まつ {人|ひと}の ところへ」'
  },{
    chapter:'{第|だい}3{章|しょう}　{川|かわ}の {底|そこ}の かぎ',
    island:'さんすうの{島|しま}', boss:'トミー・ブロック',
    arrival:'{水|みず}の {島|しま}では、{海|うみ}へ むかう はずの {川|かわ}が、さかさまに ながれていた。ピーターは {水|みず}の {下|した}に、{古|ふる}い {船|ふね}の はたを みつけた。',
    trial:'{水|みず}の {道|みち}を つなぐと、{島|しま}の {下|した}に へやが あらわれた。おおあめから にげた {子|こ}たちが、そこで ねむっていた。',
    reason:'トミーは {水|みず}の もんの かぎを かくした。「ここを あけたら、あの {子|こ}たちの へやが しずむ！」\n\nピーターは べつの {水|みず}の {道|みち}を みつけた。でも トミーは、みんなが {安全|あんぜん}に なるまで かぎを わたせない。',
    ending:'{水|みず}は べつの {道|みち}を とおって、たにへ とどいた。へやも ぶじだった。{水|みず}の もんには、おみせの {島|しま}の しるしが ついていた。'
  },{
    chapter:'{第|だい}4{章|しょう}　パンの ねだん',
    island:'しゃかいの{島|しま}', boss:'ジンジャー',
    arrival:'おみせには パンが {山|やま}の ように つんである。でも、パンを はこぶ {子|こ}たちは、おなかを すかせていた。',
    trial:'ジンジャーは お{金|かね}の ない {家|いえ}に パンを わけていた。でも かわりに「{大人|おとな}に なったら お{金|かね}を かえす」と、{子|こ}どもに やくそく させていた。',
    reason:'「お{金|かね}が かえって こなければ、おみせが つぶれる。そうしたら みんな、あしたは なにを {食|た}べるんだ？」\n\nピーターは、{島|しま}どうしで {食|た}べものを わけようと {考|かんが}えた。',
    ending:'トミーの {船|ふね}が、たにから {豆|まめ}を はこんできた。ジンジャーは お{金|かね}の やくそくを やめた。おれいに、あかりを まもる かんむりの {話|はなし}を おしえて くれた。'
  },{
    chapter:'{第|だい}5{章|しょう}　おもすぎる かんむり',
    island:'プログラミングの{島|しま}', boss:'ピクルズ',
    arrival:'ピクルズは まいばん、かんむりの へやを まもっていた。けれど、こうたいを しらせる かねは なかなか ならない。',
    trial:'むかしの {紙|かみ}に、{大|おお}あらしから {子|こ}どもを たすけた {人|ひと}たちの {名前|なまえ}が あった。でも {町|まち}では、みんなが 「しごとを さぼった」と {思|おも}われて いた。',
    reason:'「かんむりを わたしたら、この {人|ひと}たちが がんばった ことまで わすれられる！」\n\nピーターは、「この {紙|かみ}を もって、いっしょに {町|まち}へ いこう」と ピクルズに {言|い}った。',
    ending:'ピクルズは かんむりと {紙|かみ}を もって、もんを あけた。ピクルズも むかし、トッドさんに あらしから たすけて もらった ひとりだった。'
  },{
    chapter:'さいごの {章|しょう}　にじを わける {日|ひ}',
    island:'ぼうけんの{島|しま}', boss:'トッドさん',
    arrival:'トッドさんの {町|まち}では、ひとつ、またひとつと あかりが きえかけていた。むかし {町|まち}を あらしから まもるため、{海|うみ}の もんを しめた せいで、たにの {村|むら}へ {船|ふね}が いけなく なってしまったからだ。',
    trial:'にじの {石|いし}には 6つの とってが あった。ひとりで もつと、{町|まち}だけが {明|あか}るくなる。みんなで もつと、6つの {島|しま}に {光|ひかり}が とどく。',
    reason:'「あらしで たすけられなかった {人|ひと}が いる。もう だれも {海|うみ}へ ださない」と トッドさん。\n\n「でも、もんの そとにも かぞくが いるよ」と ピーターは {言|い}った。つぎの なみが くる {前|まえ}に、みんなで にじの {石|いし}を もたなくちゃ！',
    ending:'{歌|うた}と {水|みず}と {船|ふね}と かねが、{島|しま}を つないだ。スライム{王|おう}の {村|むら}にも、はじめて {町|まち}の {船|ふね}が ついた。\n\nトッドさんは たにの {村|むら}を ちずに かいた。「つぎの あらしは、みんなで {船|ふね}を だそう」'
  }
]

// Early signposts introduce a mechanic before the main gate puzzle.
export const islandClues=[
  [{x:1.15,z:8,title:'はなの みちしるべ',type:'order',theme:'flower',tokens:['めが でる','はなが さく','みずを やる'],solution:[0,2,1],instruction:'土から 芽が 出たよ。花が さくまでの できごとを、左から 右へ ならべよう。',hint:'いちばん 左は「めが でる」。その あとで、お水を あげよう。'}],
  [{x:1.15,z:8,title:'ちいさな オルゴール',type:'memory',theme:'musicbox',tokens:['ド','ミ','ソ'],solution:[0,1,2],instruction:'おてほんを きいて、まねして ならそう。',hint:'ひかった けんばんを ひとつずつ おぼえよう。なんどでも きけるよ。'}],
  [{x:1.15,z:8,title:'はまべの かいがら',type:'sum',theme:'shells',tokens:[1,2,3,4,5,6],target:8,instruction:'かいがらを 8こ あつめよう。山を おすと かごに 入るよ。もういちど おすと もどせるよ。',hint:'かごの あいている ところと おなじ かずの 山は あるかな？'}],
  [{x:1.15,z:8,title:'あさの おとどけ',type:'order',theme:'delivery',tokens:['パン','むぎ','かご','おみせ'],icons:['🥖','🌾','🧺','🏪'],solution:[1,0,2,3],instruction:'あさの パンを とどけよう。3つの 手がかりで、左から 右へ ならべよう。\n・むぎを つかうのが いちばん さき。\n・かごに 入れるのは、パンが やけた あと。\n・おみせに つくのは いちばん さいご。',hint:'はじめと おわりを きめてから、まんなかの 2まいを くらべよう。'},
   {x:6.6,z:-4,title:'くらの てんびん',type:'balance',theme:'scales',all:true,tokens:[3,5,8],target:8,base:0,instruction:'にもつを ぜんぶ 使って、左も 右も おもさを 8に しよう。',hint:'いちばん おもい 箱を ひとつの さらに。のこりの 箱は はんたいへ。'}],
  [{x:1.15,z:8,title:'こうざんの あかり',type:'memory',tokens:['あか','みどり','あお'],solution:[2,0,1,2],instruction:'あかりを おぼえて、ひかった じゅんに おそう。',hint:'あお、あか、みどり、あお。'},
   {x:-.9,z:-9,title:'わきみちの こうせき',type:'sum',tokens:[2,4,5,7],target:11,instruction:'えらんだ こうせきの おもさを 11に しよう。',hint:'4と7を あわせよう。'}],
  [{x:1.15,z:8,title:'とうだいの いちにち',type:'order',tokens:['よる','ひる','あさ','ゆうがた'],solution:[2,1,3,0],instruction:'あさから よるまで、そらの いろが かわる じゅんに おそう。',hint:'あさ、ひる、ゆうがた、よる。'},
   {x:-1,z:-9.8,title:'しまの しるし',type:'memory',tokens:['はな','おんがく','みず'],solution:[0,1,2,1,0,2],instruction:'しまの しるしを おてほんと おなじ じゅんに えらぼう。',hint:'はな、おんがく、みず、おんがく、はな、みず。'}]
]

export const petTraits = [
  {id:'power',name:'ちからもち',detail:'ペットの こうげきが 1.25ばい'},
  {id:'heal',name:'いやし',detail:'ペットの こうげきが あたると HPが すこし もどる'},
  {id:'haste',name:'はやあし',detail:'ペットが すばやく こうげきする'}
]
export function trainPet(pet,trait) {
  if((pet.bond??0)<6||!petTraits.some(option=>option.id===trait))return false
  pet.trait=trait
  return true
}
export function petGrowth(pet,boss) {
  pet.bond=Math.min(12,(pet.bond??0)+(boss?3:1))
  if(pet.level>=100)return false
  pet.xp+=boss?3:1
  if(pet.xp<5)return false
  pet.xp-=5
  pet.level++
  return pet.level===6
}

export function shuffled(values,random=Math.random) {
  const copy=values.slice()
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}
export const hiddenPaving={title:'ひみつの いしだたみ',type:'order',theme:'paving',tokens:['よる','ひる','あさ','ゆうがた'],
  icons:['🌙','☀️','🌅','🌇'],solution:[2,1,3,0],instruction:'とびらには、1日の 空を えがいた いしが ある。太陽が のぼってから 星が 出るまで、左から 右へ ならべよう。',hint:'太陽が いちばん 高いのは ひる。太陽が しずむと、月や 星が 見えてくる。'}
export const hiddenLight={title:'ひみつの ひかりの みち',type:'pipes',theme:'mirror',width:4}
export function unsolvedOrder(solution,random=Math.random){
  const layout=shuffled(solution,random)
  if(layout.every((token,i)=>token===solution[i]))layout.push(layout.shift())
  return layout
}

const lightPaths=[[0,1,5,6,10,11],[4,5,1,2,6,7],[8,9,10,6,5,1,2,3],[12,13,9,10,14,15]]
export function lightTrial(original,attempt,random=Math.random){
  const route=lightPaths[attempt%lightPaths.length]
  const solution=Array.from({length:16},()=>1)
  const direction=delta=>({[-4]:1,1:2,4:4,[-1]:8})[delta]
  for(let i=0;i<route.length;i++){
    const before=i?direction(route[i-1]-route[i]):8
    const after=i===route.length-1?2:direction(route[i+1]-route[i])
    solution[route[i]]=before|after
  }
  const layout=solution.map(mask=>{
    const turns=Math.floor(random()*4)
    for(let i=0;i<turns;i++)mask=rotatePipe(mask)
    return mask
  })
  const trial={...original,source:route[0],exit:route.at(-1),layout,solution,
    instruction:'「入口」と「出口」を さがして、いたを まわして 光を つなごう。',
    hint:'入口と出口の だんが ちがうときは、まがった いたを さがそう。'}
  if(puzzleSolved(trial,layout))layout[trial.source]=rotatePipe(layout[trial.source])
  return trial
}
export function trialVariant(original,attempt,random=Math.random){
  const n=attempt%3
  if(original===storyPuzzles[5]||original===hiddenLight)return lightTrial(original,attempt,random)
  if(['vault','flower','bells','delivery','paving'].includes(original.theme))return {...original,layout:unsolvedOrder(original.solution,random)}
  if(original.title==='しまの しるし'){
    if(n===1)original={...original,type:'order',tokens:['かね','にじ','はな','みず'],solution:[2,0,3,1],
      instruction:'けいじばんの ことば：はなが さいた。かねが なった。みずが ながれ、にじが でた。ことばの じゅんに ならべよう。'}
    if(n===2)original={...original,type:'sum',tokens:[2,5,7,8],target:10,
      instruction:'しるしの いしを 2つ えらんで、おもさを 10 に しよう。',hint:'2 と 8 を あわせよう。'}
    if(n!==0)return {...trialVariant({...original,title:'しるしの なぞ'},0,random),title:'しまの しるし'}
  }
  if(original.theme==='shells'){
    const target=[8,7,9][n]
    return {...original,target,tokens:shuffled(original.tokens,random),instruction:original.instruction.replace('8こ',target+'こ')}
  }
  if(original.theme==='scales'){
    const tokens=[[3,5,8],[2,4,6],[4,5,9]][n]
    return {...original,tokens,target:tokens[2],instruction:original.instruction.replace('8に',tokens[2]+'に')}
  }
  if(original.type==='sum'){
    if(n===0)return original
    const pair=n===1?[0,1]:[0,2]
    const target=original.tokens[pair[0]]+original.tokens[pair[1]]
    return {...original,target,instruction:'えらんだ かずを あわせて '+target+' に しよう。',hint:pair.map(i=>original.tokens[i]).join(' と ')+' を あわせよう。'}
  }
  if(original.type==='order'){
    const solution=n===0?original.solution:n===1?original.solution.toReversed():original.solution.slice(1).concat(original.solution[0])
    const hint=solution.map(i=>original.tokens[i]).join(' → ')
    const instruction=n===0?original.instruction:n===1?original.instruction+' こんどは さいごから ぎゃくに。':original.instruction+' こんどは さいしょの ひとつを さいごへ。'
    const layout=shuffled(solution,random)
    if(layout.every((token,i)=>token===solution[i]))layout.push(layout.shift())
    return {...original,solution,hint,instruction,layout}
  }
  if(original.type==='memory'){
    const solution=original.solution.map(i=>(i+n)%original.tokens.length)
    return {...original,solution,hint:original.theme==='musicbox'?original.hint:solution.map(i=>original.tokens[i]).join(' ・ ')}
  }
  if(original.type==='balance'){
    const scale=n+1
    return {...original,tokens:original.tokens.map(v=>v*scale),target:original.target*scale,base:original.base*scale,
      instruction:'ぜんぶの にもつを つかって、ひだりと みぎを '+(original.target*scale)+' に しよう。みぎには おもり '+(original.base*scale)+' が あるよ。',
      hint:'それぞれの おもさを たして、てんびんを そろえよう。'}
  }
  const layout=original.layout.map((mask,i)=>i%3===n?rotatePipe(mask):mask)
  if(puzzleSolved(original,layout))layout[original.source]=rotatePipe(layout[original.source])
  return {...original,layout}
}

export const localWear=[
  ['花びらのかんむり','頭',200,'🌺'],['音符ブローチ','服',270,'🎼'],['貝がらのかばん','背中',320,'🐚'],
  ['しましまエプロン','服',280,'🧺'],['金すなのフード','頭',400,'☀️'],['王国のブーツ','足',480,'👑']
]
export const localFurniture=[
  ['はなのいす','かぐ',180,'🪑'],['音楽のランプ','かぐ',260,'🎵'],['貝のランプ','かぐ',330,'🐚'],
  ['市場の作業台','かぐ',260,'🪚'],['こがねのベンチ','かぐ',360,'✨'],['王国のランプ','かぐ',450,'🏮']
]
localWear.forEach(([name,part])=>{wearParts[name]=part})

const chapterBridges=[
  {
    before:'{青|あお}い リボンは {妹|いもうと}の ものだ。ぬれた {土|つち}には、ちいさな あしあとが {川|かわ}の ほうへ つづいていた。ピーターは リボンを にぎりしめた。「きっと ちかくに いる！」',
    after:'{船|ふね}が きりを ぬけると、とおくで かねが なった。{王|おう}さまが くちずさんだ {歌|うた}は、また とちゅうで とぎれた。\nピーターは {青|あお}い リボンを {妹|いもうと}に かえした。{王|おう}さまも {船|ふね}に のり、{歌|うた}の つづきを さがしに、ふたりで えいごの {島|しま}へ かじを とった。'
  },
  {
    before:'{港|みなと}で {歌|うた}を くちずさむと、とおくの なやから おなじ {音|おと}が かえってきた。\n\n「あの {音|おと}なら、つづきを しっているかも」ピーターは {耳|みみ}を すませて {坂|さか}を のぼった。',
    after:'おぼえた {歌|うた}を うたうと、ふなつきばに うかぶ {木|き}の {葉|は}が、{海|うみ}へ むかわず {川|かわ}へ もどっていく。\n\n{歌|うた}に でてきた さんすうの {島|しま}で、なにかが おきている。ふたりは {船|ふね}を だした。'
  },
  {
    before:'{古|ふる}い はたには、ちずから きえた たにの {村|むら}の しるしが あった。\n\nふねの なかに {人|ひと}は いない。でも {水|みず}の {下|した}から、だれかが こえを ひそめて うたっていた。',
    after:'ひとりの {子|こ}が、しるしを みて いった。「この {島|しま}の おみせが くれた パンだよ。あそこにも、おなかを すかせた {子|こ}が いるの」\n\nトミーは {豆|まめ}を {船|ふね}に つみ、ピーターと しゃかいの {島|しま}へ むかった。'
  },
  {
    before:'ピーターが パンを わけようと すると、{子|こ}どもは そっと てを ひっこめた。「ぼくの {名前|なまえ}も、あの {本|ほん}に かかれるの？」\n\nおみせの おくに、パンの だいきんを かいた {本|ほん}が おいてあった。',
    after:'ジンジャーは パンを ひとつ、ピーターの ふくろに いれた。「プログラミングの {島|しま}に、ねむらず もんを まもる {人|ひと}が いる。あの {人|ひと}にも とどけておくれ」\n\n{港|みなと}の むこうで、かんむりの {島|しま}が {金色|きんいろ}に ひかった。'
  },
  {
    before:'ピーターが パンを さしだすと、ピクルズの おなかが なった。けれど、ピクルズは {目|め}を そらす。\n\n「まだ おれの ばんだ。つぎの {人|ひと}が くるまでは、ここを はなれられない」',
    after:'もんの むこうに、きつねの {王国|おうこく}へ つづく {船|ふね}が あった。ピクルズは {紙|かみ}を だいじに しまう。\n\n「トッドさんに つたえたい。あの日、たにでも みんなが たすけあっていたって」ふたりは ぼうけんの {島|しま}へ むかった。'
  },
  {
    before:'{城|しろ}から {海|うみ}を みると、どの {島|しま}も まっくらだ。{城|しろ}の {窓|まど}に、ぽつんと あかりが ともっている。\n\nピーターが {港|みなと}で {歌|うた}を うたうと、{石|いし}の とびらの むこうから、ちいさな にじの {光|ひかり}が もれた。',
    after:'{家|いえ}に かえる {船|ふね}から、ピーターは あかりを ひとつずつ かぞえた。どの {島|しま}にも、まっている {人|ひと}が いる。\n\nあしたは みんなを {家|いえ}に よぼう。まだ {名前|なまえ}も しらない {島|しま}の はなしを、きっと だれかが きかせてくれる。'
  }
]

const turningPoints=[
  [
    'あらしで {川|かわ}が ふくらんだ。ピーターは {王|おう}さまに かんむりを かえした。{王|おう}さまは {村|むら}に {水|みず}が あふれないよう、{水門|すいもん}の いたを おさえている。でも、{水|みず}の にげみちが ない。このままじゃ {妹|いもうと}たちの {船|ふね}が ながされる！',
    '「{水|みず}の にげみちを あけよう！」ピーターが いたに {手|て}を かけると、{王|おう}さまが たいあたりした。{船|ふね}が おおきく ゆれる。「{妹|いもうと}たちを たすけるんだ！」ピーターは {王|おう}さまに たちむかった。',
    '{王|おう}さまが すべり、{川|かわ}に おちた。かんむりも {岸|きし}に ころがる。ピーターは かんむりには {目|め}も くれず、{王|おう}さまの {手|て}を つかんだ。すぐ そばに、はずれた {水|みず}ぐるまの とってが おちていた。',
    'ふたりで とってを はめ、{水|みず}ぐるまを まわした。{水|みず}が わきの {道|みち}へ ぬけ、{船|ふね}が {岸|きし}に よった。「すまなかった。{水門|すいもん}を ひらく {歌|うた}が あるのに、つづきを わすれて しまったんだ」{王|おう}さまは、はじめの ひとふしを うたった。'
  ],[
    'サミュエルは「また むらが わすれられる」と かねに のぼる。ひびの はいった かねを ならせば、{岩|いわ}が おちて、たにへの {道|みち}まで ふさいでしまう。',
    '「やめて！」ピーターは ひもを おさえる。サミュエルは オルゴールを だいて {飛|と}びかかってきた。かねが なる {前|まえ}に とめなきゃ。',
    'サミュエルが ひざを つくと、ピーターは ひもを ゆるめた。オルゴールを ひろい、「この {歌|うた}は きみの ものだ」と そっと かえした。',
    '「うばう つもりじゃ なかったんだね」。サミュエルは なきながら、たにへ むかって うたった。ピーターも {声|こえ}を そろえた。'
  ],[
    'トミーは {子|こ}どもを まもるため、いつもの {水|みず}の もんを しめようと する。けれど いま しめきると、{行|い}きばを なくした {水|みず}が あふれ、{子|こ}どもたちの へやに {入|はい}ってしまう。',
    'ピーターには、べつの {水|みず}の {道|みち}が みえた。トミーは かぎを わたさず、レバーへ とびかかる。しまる {前|まえ}に、べつの {道|みち}を あけなくちゃ！',
    'かぎが すべりおちた。トミーは まどの {水|みず}が あがるのを {見|み}て、「わしの やりかたじゃ まにあわない」と うなだれた。',
    'ピーターは かぎを トミーに わたした。「ふたりなら あけられる」。トミーが レバーを ひき、ピーターが もんを おすと、{水|みず}は たにへ ながれた。'
  ],[
    'ジンジャーは さいごの パンを {守|まも}ろうと、おみせに かぎを かけた。でも なかには、まだ おなかを すかせた {子|こ}たちが いる。',
    'ピーターが {豆|まめ}を さしだしても、ジンジャーは {鉄|てつ}の かんぬきを もって とおせんぼした。{子|こ}たちを {外|そと}へ だすには、まず かんぬきを はずさなくちゃ。',
    'かんぬきが {床|ゆか}に おちた。ジンジャーは からの {粉|こな}ぶくろを だき、「あしたの パンが なくなるのが こわかった」と うつむいた。',
    'ピーターが {豆|まめ}を わたすと、ジンジャーは うなずいて {店|みせ}を あけた。それから {子|こ}どもの {名前|なまえ}を しるした ちょうめんを とじ、「きょうの パンの だいきんは、もう いらない」と いった。'
  ],[
    'ピクルズは「{王冠|おうかん}を もつ者は、きまりどおり まもり手に かたねばならん」と {剣|けん}を とった。あらしが くるまえに {王国|おうこく}へ いくには、このもんを とおるしかない。',
    '「{王冠|おうかん}が ほしいんじゃない。みんなの {名前|なまえ}を とどけたい」。ピーターは {木|き}の {剣|けん}を かまえ、まもり手の しょうぶを うけた。',
    '{剣|けん}を おとした ピクルズは、{紙|かみ}を にぎって ふるえた。「これで あの {人|ひと}たちの ことは、わすれられて しまうのか」',
    'ピーターは {紙|かみ}を いっしょに とどけようと {手|て}を のばした。ピクルズは その {手|て}に {王冠|おうかん}を のせ、「わたしも いく」と もんを あけた。'
  ],[
    'トッドさんは {町|まち}を まもるため、ひとりで にじの {石|いし}を はこぼうとした。けれど {大|おお}なみが くれば、{船|ふね}の まつ ほかの {島|しま}は まっくらなままだ。',
    '「もう {海|うみ}には ださない」と トッドさんは {門|もん}の {前|まえ}に たつ。ピーターには なみが みえた。{石|いし}を はなして もらうまで、ひきさがれない。',
    'トッドさんが ひざを つくと、ピーターは おちた ランタンを {手|て}わたした。{門|もん}の むこうから、{町|まち}を よぶ {小|ちい}さな {船|ふね}の {声|こえ}が きこえた。',
    '「あの {声|こえ}も、まもらないと」。トッドさんは にじの {石|いし}の とってを ピーターに わたした。ふたりで もちあげると、{海|うみ}に 6つの {光|ひかり}の {道|みち}が のびた。'
  ]
]
export function storyChapterPages(index){
  const story=islandStory[index], more=chapterBridges[index]
  const art=[
    [0,12,54],[2,14,3],[4,16,5],[6,18,19],[8,20,9],[10,22,23]
  ][index]
  const [reason,decision,reaction,reunion]=turningPoints[index]
  const frame=24+index*4
  return {
    arrival:[{text:story.arrival,art:art[0]},{text:more.before+'\n\n'+studySettings[index][2],art:frame}],
    clue:[{text:studySettings[index][3]+'\n\n'+story.trial,art:art[1]}],
    dialogue:[{text:reason,art:art[2]},{text:decision,art:index===0?55:48+index}],
    ending:[{text:reaction,art:index===0?56:frame+1},{text:reunion,art:index===0?57:frame+2},{text:more.after.replace('\n\n','\n'),art:frame+3}]
  }
}

const furnitureNames=new Set([...recipes.filter(r=>r.kind==='furniture'||r.kind==='building').map(r=>r.name),...localFurniture.map(([name])=>name)])
export function houseShare(items){
  return btoa(JSON.stringify(items.flatMap(p=>{
    const id=[...furnitureNames].indexOf(p.name)
    return (p.zone??'base')==='base'&&id>=0?[[id,p.x,p.z,Math.round(p.rotation/(Math.PI/2))%4,p.lit===false?0:1]]:[]
  }).slice(0,40)))
}
export function readHouseShare(code){
  if(code.length>3600)return null
  try{
    const items=JSON.parse(atob(code.trim()))
    if(!Array.isArray(items)||items.length>40)return null
    const names=[...furnitureNames],used=new Set()
    const result=[]
    for(const item of items){
      if(!Array.isArray(item)||item.length!==5||!item.every(Number.isFinite))return null
      const [id,x,z,r,lit]=item
      if(!names[id]||Math.abs(x)>10||z< -14||z>11||!Number.isInteger(r)||Math.abs(r)>3||![0,1].includes(lit)||used.has(x+','+z+','+gardenLayer(names[id])))return null
      used.add(x+','+z+','+gardenLayer(names[id]))
      result.push({name:names[id],x,z,rotation:r*Math.PI/2,lit:Boolean(lit)})
    }
    return result
  }catch{return null}
}

export const gardenCatalog=[
  ['飛び石','床',0,2,'くらし・おにわ','stone'],
  ['木のさく','家具',0,3,'くらし・おにわ','fence'],
  ['小さな畑','家具',0,7,'くらし・おにわ','plot'],
  ['庭のポンプ','家具',2,5,'くらし・おにわ','pump'],
  ['鳥の水浴び場','家具',1,6,'あそび・なかま','birds'],
  ['ピクニックの切り株','家具',0,5,'あそび・なかま','stump'],
  ['精錬炉','家具',1,9,'ぼうけん・しせつ','forge'],
  ['休息のテント','家具',0,12,'ぼうけん・しせつ','tent'],
  ['航海の地図台','家具',1,8,'ぼうけん・しせつ','map'],
  ['小川のタイル','床',1,3,'ギミック・とくべつ','water'],
  ['水車','家具',0,10,'ギミック・とくべつ','wheel'],
  ['卓上ランタン','卓上',2,4,'ギミック・とくべつ','tableLamp']
]
for(const [name,layer,material,cost,category,shape] of gardenCatalog){
  recipes.push({name,kind:'furniture',layer,material,cost,category,shape})
  furnitureNames.add(name)
}
export const treasureKinds=['そうび','かぐ','そうび','かぐ','そうび','そうび']
export const treasureUses=['そうび → 頭','にわで ならして あそぶ','そうび → 顔','にわで もちものを みる','そうび → 頭','そうび → エフェクト']
export const treasureFurniture=islands.filter((_,i)=>treasureKinds[i]==='かぐ').map(island=>({name:island.treasure}))
for(const {name} of treasureFurniture)furnitureNames.add(name)
export const gardenLayer=name=>gardenCatalog.find(row=>row[0]===name)?.[1]??'家具'
export const gardenCategory=name=>gardenCatalog.find(row=>row[0]===name)?.[4]??'くらし・おにわ'
export const gardenShape=name=>gardenCatalog.find(row=>row[0]===name)?.[5]??'existing'
export const fixedGardenObstacles={
  base:[{x:-4,z:5,rx:1.5,rz:1.25}],
  home:[{x:0,z:5,rx:.65,rz:.8},{x:0,z:-4,rx:.8,rz:.8}]
}
export function gardenPosition(mode,index){
  const cols=mode==='home'?8:12, step=mode==='home'?1.5:1.65
  return {x:((index%cols)-(cols-1)/2)*step,z:(Math.floor(index/cols)-(mode==='home'?3.5:6.5))*step}
}
export function nearestGardenCell(mode,p){
  const cols=mode==='home'?8:12,rows=mode==='home'?8:14,step=mode==='home'?1.5:1.65
  return clamp(Math.round(p.x/step+(cols-1)/2),0,cols-1)+cols*clamp(Math.round(p.z/step+(rows-1)/2),0,rows-1)
}
export function materialsTrial(station,r,random=Math.random){
  const index=(station+r)%3
  if(index===0){
    const a=2+Math.floor(random()*7), b=11+Math.floor(random()*7)
    return {title:'そざいの たしざん',type:'sum',unit:'こ',tokens:shuffled([a,b,b+1,b+2],random),target:a+b,
      instruction:'ふたつの かずを あわせて '+(a+b)+' に しよう。',hint:a+' と '+b+' を あわせよう。'}
  }
  if(index===1){
    const tokens=shuffled(['木のいし','海のいし','山のいし','森のいし'],random)
    const solution=[0,1,2,3].map((_,i)=>(i+r)%4)
    const layout=unsolvedOrder(solution,random)
    const [first,second,third,fourth]=solution.map(i=>tokens[i])
    return {title:'そざいの ならび',type:'order',tokens,solution,layout,theme:'stones',
      icons:tokens.map(name=>({'木のいし':'🪵','海のいし':'🐚','山のいし':'⛰️','森のいし':'🌲'})[name]),
      hint:'すぐ 右の 2つは、あいだを あけずに ならべよう。',
      instruction:'手がかりから 4つの いしを ならべよう。\n・'+first+'は いちばん 左。\n・'+third+'は '+second+'の すぐ 右。\n・'+fourth+'は '+third+'より 右。'}
  }
  return lightTrial({...storyPuzzles[5],title:'そざいの みずみち'},r+station,random)
}

export const studyNames=['こくご','えいご','さんすう','しゃかい','プログラミング','まとめ']
export const studySettings=[
  ['花畑の手紙','妹たちの船をさがす','手紙を読んで、花の目印までたどりつこう。','船への道が わかったよ！'],
  ['港からのたのみ','外国の船に合図する','港の船員さんがほしい旗を届けよう。鐘は船が着いた合図だよ。','旗の合図が とどいたよ！'],
  ['水門のしごと','水車を動かして船を助ける','ちょうどいい重さの石を集めて、水車を回そう。','水門がひらいて 水がながれた！'],
  ['パンのとどけ先','町のお店へパンを届ける','地図と町の仕事を調べて、パンが届く道を見つけよう。','おみせに パンが とどいたよ！'],
  ['鉱山のトロッコ','灯台の部品を運ぶ','命令を並べて、トロッコを灯台へ動かそう。','灯台の部品が とどいたよ！'],
  ['あかりをともす日','手紙と地図を使って灯台をともす','船の合図、荷物、トロッコ。島で覚えたことをつないで灯台をともそう。','灯台が ひかったよ！']
]
export const studyLevel=solved=>Math.min(100,1+Math.floor((solved??0)/2))
const studyRoute=[
  [['🏠 家','🌉 はし','🌳 木','🌼 白い花','⛵ 船','⛰ 山'],[0,1,4],'家を 出て、右の はしを わたろう。はしの 下に 船が あるよ。'],
  [['🏠 家','🌉 はし','🌳 木','🌼 白い花','⛵ 船','⛰ 山'],[0,3,4],'家の 下の 白い花へ。花の 右に 船が あるよ。'],
  [['🏠 家','🌳 木','🌼 花','🌉 はし','📮 ポスト','⛵ 船'],[0,3,4,5],'家を 出て 下の はしまで 行こう。右へ 進み、ポストの 向こうの 船へ。']
]
const studyTown=[['🌾 畑','⚙️ 粉ひき小屋','🍞 パン屋','🏪 おみせ'],[0,1,2,3],'麦を 粉に してから パンを やき、おみせに とどけるよ。仕事をする 場所を 左から ならべよう。']
export function studyTrial(island,step,solved=0,random=Math.random){
  const rank=studyLevel(solved), level=Math.min(3,rank), pick=Math.floor(random()*3)
  const subject=island===5?step%5:island
  const common={subject:island,level:rank,story:studySettings[island][2]}
  if(subject===0){
    const [tokens,solution,instruction]=studyRoute[level===3?2:step%2]
    return {...common,type:'studyRoute',width:3,tokens,solution,instruction,title:'こくご：船への 手紙',hint:'家から はじめよう。上・下・右を 地図の マスで たしかめよう。'}
  }
  if(subject===1){
    const colors=[['blue','青','🟦'],['red','赤','🟥'],['yellow','黄','🟨']]
    const [english,color,icon]=colors[(step+pick)%3], count=level===1?1:2+(step+pick)%2
    const phrase=(count===1?'One':count===2?'Two':'Three')+' '+english+' flag'+(count===1?'':'s')+', please.'
    const cards=[[color,icon,count],[color,icon,count===1?2:count-1],colors.filter(c=>c[1]!==color).map(c=>[c[1],c[2],count])[0]]
    const order=shuffled([0,1,2],random)
    return {...common,type:'studyEnglish',title:'えいご：船に 旗を わたそう',instruction:'船員さんが ほしい 旗を えらぼう。',phrase,
      tokens:order.map(i=>cards[i]),solution:[order.indexOf(0)],hint:english+' は「'+color+'」。One は1、Two は2、Three は3。'}
  }
  if(subject===2){
    if(level>=3&&step%2===0){
      const target=6+pick
      const tokens=shuffled([2,target-2,3,target-3],random)
      return {...common,type:'studyDivide',title:'さんすう：2つの 水車',target,tokens,
        instruction:'石を ぜんぶ 使って、ふたつの 水車に 同じ かずを のせよう。ひとつに '+target+'こ だよ。',hint:'2つの 山を たして、水車ひとつぶんに できるかな？'}
    }
    const target=[6,9,12][level-1]+(step+pick)%3, preset=level===1?0:2+pick
    return {...common,type:'studySum',title:'さんすう：水車の 石',target,preset,unit:'こ',tokens:shuffled([1,2,3,4,5,6],random),
      instruction:'水車に 石を '+target+'こ のせよう。'+(preset?'はじめから '+preset+'こ のっているよ。':''),hint:'かごに あと いくつ 入るか、くぼみを かぞえよう。'}
  }
  if(subject===3){
    if(step===0&&level===1){
      const [tokens,solution,instruction]=studyTown
      return {...common,type:'order',theme:'study',tokens,solution,layout:unsolvedOrder(solution,random),title:'しゃかい：パンが とどくまで',instruction,hint:'麦を 刈る人、粉に する人、パンを やく人が いるよ。'}
    }
    const upper=(step+pick)%2===0
    return {...common,type:'studyRoute',title:'しゃかい：橋が 通れない！',width:3,
      tokens:upper?['🏭 倉庫','🚧 工事中','🏪 おみせ','🛣 道','🌳 広場','🛣 道']:['🛣 道','🌳 広場','🛣 道','🏭 倉庫','🚧 工事中','🏪 おみせ'],
      solution:upper?[0,3,4,5,2]:[3,0,1,2,5],blocked:[upper?1:4],
      instruction:'倉庫から おみせへ。工事中の 道を さけ、となりの マスを つないで 走ろう。',hint:'工事の ない だんを まわってみよう。'}
  }
  const commands=['上へ','右へ','下へ','左へ']
  if(level>=2)commands.push('右へ 2回')
  if(level===3)commands.push('右が 岩なら よける')
  const upper=(step+pick)%2===0
  return {...common,type:'studyCode',title:'プログラミング：灯台へ はこぼう',width:3,
    tokens:upper?['🚋 出発','🪨 岩','🏮 灯台','・','・','・']:['・','・','・','🚋 出発','🪨 岩','🏮 灯台'],
    start:upper?0:3,goal:upper?2:5,blocked:[upper?1:4],commands,limit:level===1?4:3,conditional:level===3,
    instruction:'命令を ならべて、トロッコを 灯台へ。'+(level===1?'岩は 通れないよ。':level===2?'3つまでの 命令で。くりかえしも 使えるよ。':'「右が 岩なら よける」を 使って、3つまでの 命令で。'),hint:'岩の ない だんへ 曲がってから、灯台へ 向かおう。'}
}
export function studyCodeTrace(trial,program){
  const path=[trial.start]
  const steps=[]
  for(const [index,command] of program.entries()){
    const step={index,cells:[]}
    steps.push(step)
    if(!Number.isInteger(command)||command<0||command>=trial.commands.length)return {path,stuck:true,steps}
    const current=path.at(-1)
    if(command===5&&!trial.blocked.includes(current+1))continue
    const distance=command===4?2:1
    const direction=command===5?(current<trial.width?2:0):command===4?1:command
    for(let n=0;n<distance;n++){
      const current=path.at(-1), dx=[0,1,0,-1][direction],dz=[-1,0,1,0][direction]
      const column=current%trial.width+dx, next=current+dx+dz*trial.width
      if(column<0||column>=trial.width||next<0||next>=trial.tokens.length||trial.blocked.includes(next))return {path,stuck:true,steps}
      path.push(next)
      step.cells.push(next)
    }
  }
  return {path,stuck:false,steps}
}
