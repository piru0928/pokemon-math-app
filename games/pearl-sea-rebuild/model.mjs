export const dayLength = 90_000
export const sites = [
  { name: '潮待ち湾', km: '0.4', temp: 25, food: 3.1, flow: .74 },
  { name: '白波の沖', km: '2.1', temp: 24, food: 2.4, flow: 1.02 },
  { name: '青瀬', km: '5.6', temp: 22, food: 1.5, flow: 1.19 }
]
export const quality = ['並珠', '上珠', '特選']
export const cages = ['かご A', 'かご B', 'かご C']
export const labels = { empty: '空き', nursery: '稚貝を育成', implant: '挿核待ち', grow: '真珠層を形成', harvest: '浜揚げ待ち' }

export function fresh(now = Date.now()) {
  return { day: 1, updated: now, coins: 60, spent: 0, sales: 0, lost: 0,
    site: 0, beds: [null, null], stock: [0, 0, 0], orders: 0 }
}

export function reading(site, day) {
  const place = sites[site]
  const phase = (day - 1) % 6
  const temp = place.temp + [0,1,1,0,-1,0][phase]
  const food = Math.round((place.food + [0,.3,.6,.2,-.2,0][phase])*10)/10
  const red = (day + site*2) % 11 === 5 || (day + site*2) % 11 === 6
  const debris = (day + site) % 5 === 3
  const rate = Math.max(.6, 1-Math.abs(temp-24)*.095) * (.66+food*.13) * place.flow
  return {...place,temp,food,rate,red,debris}
}

export function stage(bed) {
  if (!bed) return 'empty'
  if (!bed.implanted) return bed.progress >= 1 ? 'implant' : 'nursery'
  return bed.progress >= 1 ? 'harvest' : 'grow'
}

export function tick(farm) {
  farm.day++
  const sea = reading(farm.site,farm.day)
  farm.beds = farm.beds.map(bed => {
    if (!bed) return null
    bed.fouling = Math.min(3,bed.fouling+1)
    if (sea.debris) bed.debris = true
    const stress = (sea.red ? 28 : 0)+(bed.debris ? 12 : 0)+(bed.fouling===3 ? 13 : 0)
    bed.health = Math.max(0,Math.min(100,bed.health+(stress ? -stress : 4)))
    if (!bed.health) { farm.lost+=bed.count; return null }
    const rate=sea.rate * (1-bed.fouling*.1) * (bed.debris?.7:1) * (sea.red?.35:1)
    bed.progress=Math.min(1,bed.progress+rate/(bed.implanted?3:1.6))
    return bed
  })
}

export function advance(farm,now) {
  const elapsed=Math.floor((now-farm.updated)/dayLength)
  for(let i=0;i<Math.min(5,elapsed);i++)tick(farm)
  if(elapsed>0)farm.updated+=elapsed*dayLength
}

export function work(farm,index,action) {
  const bed=farm.beds[index],phase=stage(bed)
  if(action==='seed'&&phase==='empty'){
    farm.beds[index]={count:3,progress:0,health:100,fouling:0,debris:false,care:0,implanted:false}
    return '採苗かごを下ろしました。稚貝3つを育てます。'
  }
  if(action==='implant'&&phase==='implant'&&farm.coins>=6){
    farm.coins-=6;farm.spent+=6;bed.implanted=true;bed.progress=0
    return '3つの母貝に挿核しました。'
  }
  if(action==='clean'&&bed&&(bed.fouling||bed.debris)){
    bed.debris=false;bed.fouling=0;bed.care++;bed.health=Math.min(100,bed.health+8)
    return '網のごみと付着物を取り除きました。'
  }
  if(action==='harvest'&&phase==='harvest'){
    const grade=bed.health>=85&&bed.care>=3?2:bed.health>=60&&bed.care>=1?1:0
    farm.stock[grade]+=bed.count;farm.beds[index]=null
    return quality[grade]+'を '+bed.count+'粒、浜揚げしました。市場で販売できます。'
  }
  return ''
}

export function prices(day){return [7,12,21].map(base=>Math.round(base*[1,.85,1.2,1.05][(day-1)%4]))}
export function sell(farm,order=false) {
  const rate=prices(farm.day)
  let earned
  if(order){
    if(farm.stock[1]+farm.stock[2]<3)return 0
    const good=Math.min(farm.stock[1],3),best=3-good
    farm.stock[1]-=good;farm.stock[2]-=best
    earned=Math.round((good*rate[1]+best*rate[2])*1.4)
    farm.orders++
  }else{
    earned=farm.stock.reduce((sum,count,index)=>sum+count*rate[index],0)
    farm.stock.fill(0)
  }
  farm.sales+=earned;farm.coins+=earned
  return earned
}
