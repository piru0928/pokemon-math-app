import {MAX_HP, clamp, friends, pets, petTraits, recipes, skills, islands} from './world.mjs'

export function fresh() {
  return {
    version:1, level:1, xp:0, hp:MAX_HP(1), savedAt:0, charge:0, bells:0, bag:[0,0,0,0,0,0],
    gear:0, cutinMode:2, gateLayout:1, routeGates:[], gates:[],clues:[0,0,0,0,0,0], weapon:'sword', skill:0, island:0, unlocked:0, cleared:[], hidden:[], rescued:[],
    party:[], allies:{}, eggs:[], pets:[], activePet:null, log:[], claimed:[], treasures:[],
    study:[0,0,0,0,0,0], studyAwards:[], songs:[], inventory:{}, trialAttempts:{}, placed:[], outfit:{}, override:{}, music:.4, effects:.7
  }
}

const prefix = slot => 'craft-forest-release-v2:'+slot
const legacyPrefix = slot => 'craft-forest-release-v1:'+slot
const int = (value,min,max,fallback) => Number.isInteger(value) ? clamp(value,min,max) : fallback
const number = (value,min,max,fallback) => Number.isFinite(value) ? clamp(value,min,max) : fallback
const indices = (array,max) => Array.isArray(array) ? [...new Set(array.filter(value=>Number.isInteger(value)&&value>=0&&value<max))] : []
const object = value => value && typeof value==='object' && !Array.isArray(value)
export function decode(raw) {
  if (!raw) return null
  try {
    const data=JSON.parse(raw)
    if (!object(data) || data.version!==1 || !Number.isInteger(data.level)) return null
    const state=fresh()
    for (const key of ['allies','inventory','outfit','override']) if (object(data[key])) state[key]=data[key]
    for (const key of ['eggs','pets','placed','log','claimed']) if (Array.isArray(data[key])) state[key]=data[key]
    state.eggs=state.eggs.filter(e=>object(e)&&indices([e.id],pets.length).length).map(e=>({id:e.id,steps:number(e.steps,0,60,0)}))
    state.pets=state.pets.filter(e=>object(e)&&indices([e.id],pets.length).length).map(e=>({id:e.id,level:int(e.level,1,100,1),xp:int(e.xp,0,100000,0),bond:int(e.bond,0,12,0),trait:petTraits.some(t=>t.id===e.trait)?e.trait:''}))
    if(object(data.trialAttempts))state.trialAttempts=Object.fromEntries(Object.entries(data.trialAttempts).filter(([,v])=>Number.isSafeInteger(v)&&v>=0).slice(0,100))
    state.placed=state.placed.filter(e=>object(e)&&typeof e.name==='string'&&[e.x,e.z,e.rotation].every(Number.isFinite))
    state.log=[...new Set(state.log.filter(e=>typeof e==='string'))]
    state.study=state.study.map((_,i)=>int(data.study?.[i],0,9999,0))
    state.studyAwards=Array.isArray(data.studyAwards)?[...new Set(data.studyAwards.filter(key=>typeof key==='string'&&/^[0-5]:(?:[1-9]|[1-9][0-9]|100)\.[0-4]$/.test(key)))]:[]
    state.level=int(data.level,1,100,1)
    state.xp=int(data.xp,0,100000,0)
    state.hp=number(data.hp,1,MAX_HP(state.level),MAX_HP(state.level))
    state.savedAt=number(data.savedAt,0,8640000000000000,0)
    state.charge=number(data.charge,0,100,0)
    state.bells=int(data.bells,0,99999999,0)
    state.cutinMode=int(data.cutinMode,0,2,2)
    if(data.gateLayout!==1&&state.cutinMode===1)state.cutinMode=2
    if(data.gateLayout===1){
      state.routeGates=indices(data.routeGates,islands.length)
      state.clues=state.clues.map((_,i)=>int(data.clues?.[i],0,i<3?1:2,0))
    }
    state.gates=indices(data.gates,islands.length)
    state.gear=int(data.gear,0,6,0)
    if(state.gear){
      const gearRecipe=recipes.find(item=>item.kind==='gear'&&item.rank===state.gear)
      state.inventory[gearRecipe.name]=Math.max(1,state.inventory[gearRecipe.name]??0)
    }
    state.weapon=data.weapon==='staff'?'staff':'sword'
    state.skill=int(data.skill,0,skills.length-1,0)
    if (skills[state.skill].level>state.level) state.skill=0
    state.unlocked=int(data.unlocked,0,islands.length-1,0)
    state.island=int(data.island,0,state.unlocked,0)
    state.bag=state.bag.map((_,i)=>int(data.bag?.[i],0,999,0))
    for (const k of ['cleared','hidden','songs','treasures']) state[k]=indices(data[k],islands.length)
    for(const i of state.treasures){
      const name=islands[i].treasure
      if(!Object.hasOwn(state.inventory,name)&&!state.placed.some(item=>item.name===name))state.inventory[name]=1
    }
    state.rescued=indices(data.rescued,friends.length)
    state.party=indices(data.party,friends.length).filter(i=>state.rescued.includes(i)).slice(0,2)
    state.activePet=state.pets.some(p=>p.id===data.activePet)?data.activePet:null
    state.music=number(data.music,0,1,.4)
    state.effects=number(data.effects,0,1,.7)
    return state
  } catch {return null}
}
export function load(storage, slot) {
  try {
    const primary=storage.getItem(prefix(slot))
    if(primary==='null')return null
    const backup=storage.getItem(prefix(slot)+':backup')
    if(primary!=null||backup!=null)return decode(primary)??decode(backup)
    const legacy=legacyPrefix(slot)
    return decode(storage.getItem(legacy))??decode(storage.getItem(legacy+':backup'))
  } catch {return null}
}
export function save(storage, slot, state) {
  try {
    const key=prefix(slot), old=storage.getItem(key)
    if (decode(old)) storage.setItem(key+':backup',old)
    const savedAt=Date.now()
    storage.setItem(key,JSON.stringify({...state,savedAt}))
    state.savedAt=savedAt
    return true
  } catch {return false}
}

export function eraseSlot(storage,slot) {
  if(![1,2,3].includes(slot))return false
  try {
    storage.removeItem(prefix(slot)+':backup')
    storage.setItem(prefix(slot),'null')
    return true
  } catch {return false}
}
