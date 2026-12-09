export const waters=[
  {name:'入り江',km:.3,temp:25,chlorophyll:3.2,fee:0,distanceRate:1},
  {name:'沖のいかだ',km:2,temp:23,chlorophyll:2.1,fee:45,distanceRate:1.22},
  {name:'外海のいかだ',km:5,temp:21,chlorophyll:1.2,fee:120,distanceRate:1.42}
]
export const trays=[
  {name:'湾内の採苗かご',cost:0,wait:18_000},
  {name:'稚貝の育成トレイ',cost:12,wait:34_000}
]
export const freshFarm=(shells=1)=>({shells,zone:0,leases:[0],nursery:null,stock:[],sales:0,expenses:0,contracts:0})
const phaseAt=now=>Math.floor(now/360_000)
export function survey(zone,now=Date.now()){
  const place=waters[zone]
  const tide=phaseAt(now)%4
  const temp=place.temp+[0,1,0,-1][tide]
  const chlorophyll=Math.round((place.chlorophyll+[0,.5,-.2,.2][tide])*10)/10
  const warmth=Math.max(.58,1-Math.abs(24-temp)*.075)
  const food=.65+Math.min(chlorophyll,3.6)*.14
  return {...place,temp,chlorophyll,rate:place.distanceRate*warmth*food}
}
export function market(now=Date.now()){
  const rate=[1,1.22,.92,1.12][phaseAt(now)%4]
  return {rate,expires:(phaseAt(now)+1)*360_000}
}
export function stockValue(stock,now=Date.now()){
  const {rate}=market(now)
  return stock.reduce((total,lot)=>total+lot.count*Math.max(1,Math.round(lot.value*rate)),0)
}
export function addStock(stock,kind,grade,value){
  const lot=stock.find(item=>item.kind===kind&&item.grade===grade&&item.value===value)
  if(lot)lot.count++
  else stock.push({kind,grade,value,count:1})
}
export const contractCount=stock=>stock.reduce((count,lot)=>count+(lot.grade===1||lot.grade===2?lot.count:0),0)
export function fulfillContract(stock){
  if(contractCount(stock)<3)return 0
  let remaining=3,price=0
  const eligible=stock.filter(lot=>lot.grade===1||lot.grade===2).sort((a,b)=>a.value-b.value)
  for(const lot of eligible){
    const count=Math.min(remaining,lot.count)
    lot.count-=count
    remaining-=count
    price+=count*lot.value
    if(!remaining)break
  }
  return Math.round(price*1.45)+10
}

export const careInterval=15_000
const maxExposure=2*60*60*1000

export function seaConditions(zone,now=Date.now()){
  const phase=Math.floor(now/120_000)
  return {
    redTide:(phase+zone*3)%9===5,
    debris:(phase+zone)%6===3
  }
}

export function advanceShell(pearl,now){
  if(pearl.dead)return false
  if(!Number.isFinite(pearl.careAt)){
    pearl.careAt=now
    pearl.health=100
    pearl.fouling=0
    return true
  }
  const start=Math.max(pearl.careAt,now-maxExposure)
  const steps=Math.floor((now-start)/careInterval)
  if(steps<1)return false
  for(let i=1;i<=steps;i++){
    const at=start+i*careInterval
    const water=seaConditions(pearl.zone??0,at)
    pearl.fouling=Math.min(100,pearl.fouling+3)
    if(water.debris)pearl.trash=true
    const stress=(water.redTide?12:0)+(pearl.trash?5:0)+(pearl.fouling>=50?4:0)
    pearl.health=Math.max(0,Math.min(100,pearl.health+(stress?-stress:2)))
    if(!pearl.health){pearl.dead=true;break}
    if(pearl.ready>at)pearl.ready+=Math.round(careInterval*(pearl.fouling/370+(pearl.trash?.16:0)+(water.redTide?.30:0)))
  }
  pearl.careAt=start+steps*careInterval
  return true
}
