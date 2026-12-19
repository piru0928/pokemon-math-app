export const dayLength = 45_000
export const sites = [
  { name: '潮待ち湾', km: '0.4', temp: 25, food: 3.1, flow: .74 },
  { name: '白波の沖', km: '2.1', temp: 24, food: 2.4, flow: 1.02 },
  { name: '青瀬', km: '5.6', temp: 22, food: 1.5, flow: 1.19 }
]
export const quality = ['並珠', '上珠', '特選']
export const maxNets = 8
export const cages = Array.from({length:maxNets},(_,i)=>'養殖網 '+(i+1))
export const sizes = [100,500,1000]
export const implantCost = count=>Math.max(1,Math.ceil(count*.06))
export const expansionCost = count=>70+count*5
export const labels = { empty: 'あいてる', nursery: '貝が育ち中', implant: '核を入れられる！', grow: '真珠が育ち中', harvest: '真珠がとれる！' }

export const pearlColors = [
  { name: 'しろ', base: '#fff6e8', mid: '#f3dfc2', edge: '#c9a87c', glow: '#ffe9b8' },
  { name: 'さくらいろ', base: '#ffe3ec', mid: '#f7b8cc', edge: '#cf7d9b', glow: '#ffd3e2' },
  { name: 'みずいろ', base: '#e2f4f6', mid: '#a9d3dc', edge: '#6f9aa8', glow: '#c8eef2' },
  { name: 'きんいろ', base: '#fff0bf', mid: '#eec25e', edge: '#b8862b', glow: '#ffe28a' },
  { name: 'くろ', base: '#8d93a8', mid: '#3c4157', edge: '#171a26', glow: '#aab4d6' }
]
export function rollPearl(grade, rng = Math.random) {
  const weights = [[62, 22, 10, 5, 1], [48, 26, 13, 10, 3], [34, 27, 15, 16, 8]][grade] ?? [62, 22, 10, 5, 1]
  let pick = rng() * 100, color = 0
  while (color < weights.length - 1 && pick >= weights[color]) { pick -= weights[color]; color++ }
  const size = Math.round((6.2 + grade * .9 + rng() * 2.6) * 10) / 10
  const luster = ['やわらかい光', 'つやつや', 'ぴかぴか'][grade] ?? 'やわらかい光'
  const rare = (color >= 3 && size >= 9.4) || size >= 10.3
  return { grade, color, colorName: pearlColors[color].name, size, luster, rare }
}
export function fresh(now = Date.now()) {
  return { day: 1, updated: now, coins: 160, spent: 0, sales: 0, lost: 0,
    site: 0, beds: [null, null], stock: [0, 0, 0], orders: 0, phase: 0, history: [],
    collection: { colors: {}, total: 0, best: -1, biggest: 0, rare: 0 }, lastPearl: null }
}

export function reading(site, day) {
  const place = sites[site]
  const phase = (day - 1) % 6
  const temp = place.temp + [0,1,1,0,-1,0][phase]
  const food = Math.round((place.food + [0,.3,.6,.2,-.2,0][phase])*10)/10
  const red = (day + site*2) % 11 === 5 || (day + site*2) % 11 === 6
  const debris = (day + site) % 5 === 3
  const rate = Math.max(.6, 1-Math.abs(temp-24)*.095) * (.66+food*.13) * place.flow
  const oxygen=Number(Math.max(3,8.7-(temp-20)*.22-(red?2.1:0)).toFixed(1))
  return {...place,temp,food,rate,red,debris,oxygen}
}

export function stage(bed) {
  if (!bed) return 'empty'
  if (!bed.implanted) return bed.progress >= 1 ? 'implant' : 'nursery'
  return bed.progress >= 1 ? 'harvest' : 'grow'
}

export function record(farm) {
  const point={day:farm.day,site:farm.site}
  if(farm.history.at(-1)?.day===farm.day)farm.history[farm.history.length-1]=point
  else farm.history.push(point)
  if(farm.history.length>30)farm.history.shift()
}
function exposure(farm,fraction) {
  const sea=reading(farm.site,farm.day)
  farm.beds=farm.beds.map(bed=>{
    if(!bed)return null
    bed.fouling=Math.min(3,bed.fouling+fraction)
    if(sea.debris)bed.debris=true
    const stress=(sea.red?22:0)+(bed.debris?8:0)+(bed.fouling>=2.8?9:0)
    bed.health=Math.max(0,Math.min(100,bed.health+(stress?-stress:5)*fraction))
    if(!bed.health){farm.lost+=bed.count;return null}
    const rate=sea.rate*(1-bed.fouling*.105)*(bed.debris?.72:1)*(sea.red?.42:1)
    bed.progress=Math.min(1,bed.progress+fraction*rate/(bed.implanted?1.9:0.95))
    return bed
  })
}
export function advance(farm,now){
  const elapsed=Math.max(0,now-farm.updated)
  let left=Math.min(elapsed,dayLength*5)/dayLength
  while(left>1e-8){
    const step=Math.min(left,1-farm.phase)
    exposure(farm,step)
    farm.phase+=step
    left-=step
    if(farm.phase>=1-1e-8){farm.day++;farm.phase=0;record(farm)}
  }
  if(elapsed)farm.updated=now
  return elapsed
}
export function tick(farm){
  advance(farm,farm.updated+(1-farm.phase)*dayLength+.001)
}

export function work(farm,index,action,count=100) {
  const bed=farm.beds[index],phase=stage(bed)
  if(action==='seed'&&phase==='empty'&&sizes.includes(count)){
    const fee=count===100?0:count===500?15:30
    if(farm.coins<fee)return ''
    farm.coins-=fee;farm.spent+=fee
    farm.beds[index]={count,progress:0,health:100,fouling:0,debris:false,care:0,implanted:false}
    return '小さい貝を '+count+'こ 入れました。育つのを待とう！'
  }
  if(action==='implant'&&phase==='implant'&&farm.coins>=implantCost(bed.count)){
    const cost=implantCost(bed.count)
    farm.coins-=cost;farm.spent+=cost;bed.implanted=true;bed.progress=0
    return '核を入れました。真珠が育ちはじめます！'
  }
  if(action==='clean'&&bed&&(bed.fouling||bed.debris)){
    bed.debris=false;bed.fouling=0;bed.care++;bed.health=Math.min(100,bed.health+8)
    return '網をきれいにしました。貝が元気になった！'
  }
  if(action==='harvest'&&phase==='harvest'){
    const grade=bed.health>=85&&bed.care>=3?2:bed.health>=60&&bed.care>=1?1:0
    const pearl=rollPearl(grade)
    if(!farm.collection||typeof farm.collection!=='object')farm.collection={colors:{},total:0,best:-1,biggest:0,rare:0}
    if(!farm.collection.colors)farm.collection.colors={}
    pearl.isNewColor=!farm.collection.colors[pearl.colorName]
    pearl.count=bed.count
    farm.collection.colors[pearl.colorName]=(farm.collection.colors[pearl.colorName]||0)+1
    farm.collection.total=(farm.collection.total||0)+1
    farm.collection.best=Math.max(farm.collection.best??-1,grade)
    farm.collection.biggest=Math.max(farm.collection.biggest||0,pearl.size)
    if(pearl.rare)farm.collection.rare=(farm.collection.rare||0)+1
    farm.lastPearl=pearl
    farm.stock[grade]+=bed.count;farm.beds[index]=null
    return '✨ '+quality[grade]+'が '+bed.count+'粒とれた！ 市場で売ろう。'
  }
  return ''
}

export function prices(day){return [7,12,21].map(base=>Math.round(base*[1,.85,1.2,1.05][(day-1)%4]))}
export function sell(farm,order=false) {
  const rate=prices(farm.day)
  let earned
  if(order){
    if(farm.stock[1]+farm.stock[2]<300)return 0
    const good=Math.min(farm.stock[1],300),best=300-good
    farm.stock[1]-=good;farm.stock[2]-=best
    earned=Math.round((good*rate[1]+best*rate[2])*.014)
    farm.orders++
  }else{
    earned=farm.stock.reduce((sum,count,index)=>sum+(count?Math.ceil(count*rate[index]/100):0),0)
    farm.stock.fill(0)
  }
  farm.sales+=earned;farm.coins+=earned
  return earned
}
