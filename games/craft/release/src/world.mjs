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
export const normalDamage = raw => raw*.42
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
  {title:'にんじんの 石板',type:'sum',instruction:'石を えらんで、にんじんを 7本に そろえよう。',hint:'2本の石と 5本の石を たしてみよう。',tokens:[1,2,5,6],target:7},
  {title:'こだまの 鐘',type:'memory',instruction:'鐘の順番を おぼえて、同じ順番で ならそう。',hint:'低い音・高い音・中くらいの音・低い音 の順。',tokens:['ド','ミ','ソ'],solution:[0,2,1,0]},
  {title:'潮の 水路',type:'pipes',instruction:'管を タップして 回そう。左の水源から 右の出口へ 水を とどけよう。',hint:'左上から 右へ進み、右はしの列を 下ってみよう。',width:3,source:0,exit:8,layout:[5,10,3,3,12,5,10,9,3]},
  {title:'市場の てんびん',type:'balance',instruction:'三つの 荷物を 左右に 分け、どちらも 10 に しよう。右には 重さ2の おもりが あるよ。',hint:'左に 6 と 4、右に 8 を のせよう。',tokens:[8,6,4],target:10,base:2},
  {title:'金庫の ならべかえ',type:'order',instruction:'棚に 4つの鉱石を 左から 並べよう。金は一番左。鉄は石のすぐ右。虹は鉄より右。',hint:'金の次は石。鉄と虹が その右に ならぶよ。',tokens:['虹','鉄','金','石'],solution:[2,3,1,0]},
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
  if(puzzle.type==='sum')return value.reduce((sum,i)=>sum+puzzle.tokens[i],0)===puzzle.target
  if(puzzle.type==='pipes')return Boolean((value[puzzle.exit]&2)&&pipeReach(value,puzzle.width,puzzle.source).has(puzzle.exit))
  if(puzzle.type==='balance'){
    const total=side=>puzzle.tokens.reduce((sum,token,i)=>sum+(value[i]===side?token:0),0)
    return total(1)===puzzle.target&&total(2)+puzzle.base===puzzle.target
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
  const cap=maximum*(special?.040:level>=65?.011:.014)
  return Math.min(amount*(1-armor),cap)
}

export const islandStory = [
  {
    chapter:'第一章　花畑の約束',
    arrival:'ある朝、海の六つの灯が消え、妹たちの船が霧の向こうへ流された。畑には青いリボンと、泥だらけの小さな王冠が残っていた。\n\nピーターは助けを求める足跡を追う。右のスティックで歩き、すばやくはじくと回避できる。',
    trial:'石板の裏にベンジャミンの手紙があった。「王さまはぼくらを食べないよ。こんなに雨が降るのに、畑の下の子たちには水が一滴も来ないんだ」',
    reason:'「今年も港の水門が閉じた。わしの民は、つぎの雨まで持たぬ。灯を消せば王国も話を聞くだろう」\n\nピーターは水門を調べると約束する。だが王は、リボンを返せば誰も戻ってこないと思っている。',
    ending:'王は冠を置き、かくまっていた子どもたちを帰した。代わりにピーターが受け取ったのは、むかし水門を開けたという歌の、最初の一節だった。'
  },{
    chapter:'第二章　忘れられた二番',
    arrival:'音楽の島では毎晩、鐘が鳴る。けれど、海に向かって歌うはずの二番が誰にも思い出せない。古い録音の裏には「谷の村は渡し舟の地図から外すこと」と書いてあった。',
    trial:'三つの音がそろうと、納屋の床下から小さな声がした。「ここに歌を持ってきたのは村のおばあちゃん。鐘つきはその人の名前を消したんだ」',
    reason:'サミュエルはオルゴールを抱いた。「谷で飢えたとき、王国は港の歌ばかり褒めた。返したら、また私たちの声だけが消される」\n\nピーターは、消された名を入れて歌おうと言う。サミュエルは、まず歌を奪わずに守れる子か確かめたい。',
    ending:'二人は谷のおばあちゃんの名を入れて歌った。戻った二番には「水は低い方へ、舟は弱い人の方へ」。歌とともに水の島への潮が動き始める。'
  },{
    chapter:'第三章　川の底の鍵',
    arrival:'水の島では、海へ向かうはずの川が逆に流れていた。足もとの泥に埋まった旗は、見捨てられた谷の船のものだ。',
    trial:'水路がつながると、島の下の古い避難所が見えた。アナグマたちが道具を置き、寝ている子どものふとんを高い棚に上げていた。',
    reason:'トミーは真珠の水門を閉ざす。「上流と下流の両方に水を流せば、ここは底まで沈む。置き去りにされた子を守るのが先だ」\n\nピーターが見つけたのは、帳簿から消された古い排水路。トミーは子どもたちが渡りきるまで、鍵を手放さない。',
    ending:'真珠を使って脇の水路を開く。水は谷へ向かい、避難所も無事だった。水門の管理に、市場への借りを示すジンジャーの印が見つかる。'
  },{
    chapter:'第四章　値札の裏側',
    arrival:'店の島には品物が山積みだが、港へ運ぶ子はみな空腹だった。値札の裏には値段の代わりに、雨が降らなかった日が一日ずつ刻まれている。',
    trial:'荷物の記録をたどると、王国へ出す分をジンジャーが隠し、お金のない家へ配っていた。だが交換に使った証文で、親の借金が子どもにまで引き継がれている。',
    reason:'「証文をなくしたら、明日から誰が穀物を貸す？」とジンジャー。「きれいごとでは、この町は食べていけない」\n\nピーターは市場の独占を解き、島同士で穀物を預け合うと提案する。ジンジャーには、まず今夜の食事が必要だ。',
    ending:'トミーの船が谷の豆を運び、店は借金の古い証文を破った。倉庫には、王冠の印があれば誰でも灯を管理できると記した、王家の古い規則が残っていた。'
  },{
    chapter:'第五章　重すぎる王冠',
    arrival:'黄金の島では、灯の台座よりも王冠の飾りだけが磨かれていた。ピクルズが夜ごと見張る扉の向こうで、交代の鐘が一度も鳴らない。',
    trial:'金庫の奥に警備隊の名簿があった。嵐の日、子どもたちを舟へ乗せたピクルズの部下たちは「持ち場を離れた」と書かれていた。',
    reason:'「冠を渡せば、誰があの子たちの働きを証明してくれる？」ピクルズは古い命令書を離さない。\n\nピーターは、役目を一人で背負ったからこそ失われたものがあると話す。名簿を持って、ともに最後の島へ行きたい。',
    ending:'ピクルズは冠と名簿を持って門を開けた。彼もかつてトッドに嵐から救われた一人だった。王国へ運ぶのは告発状だけでなく、もう一度島々で灯を守るための約束だ。'
  },{
    chapter:'最終章　虹を分ける日',
    arrival:'王国の鐘楼には、消えた五つの灯を引き込む管がつながっていた。前の大嵐で海を閉じたのはトッド。閉じなければ街が沈み、閉じたために谷への救助は来なかった。',
    trial:'歌をつなぐと、王家の虹石には六つの持ち手が見つかった。一人で握ると明るい光で街だけを守る。持ち手を分けると細い光の道がすべての島へ延びる。',
    reason:'トッドは眠っている子を背に立つ。「二度と誰も海に渡さない。それが助けられなかった者たちとの約束だ」\n\nピーターは閉ざした港の外にも家族がいると告げる。次の高波までに虹石を取り戻さなければ、六つの島はまた離れ離れになる。',
    ending:'トッドが虹石を離すと、サミュエルの歌、トミーの水路、ジンジャーの船、ピクルズの鐘が道をつないだ。スライム王の岸に初めて王国の舟が着く。トッドは谷の名前を航海図に書き加え、次の嵐には一緒に舵を取ると約束した。'
  }
]
