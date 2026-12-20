const key='skunkpoo_save_v1'
export function load(){
  let value
  try{value=JSON.parse(localStorage.getItem(key))}catch{}
  return {
    version:1,points:Number.isInteger(value?.points)?Math.max(0,value.points):0,
    notes:[...new Set(Array.isArray(value?.notes)?value.notes.filter(n=>Number.isInteger(n)&&n>=1&&n<=32):[])],
    levels:Array.from({length:5},(_,i)=>Math.max(1,Math.min(3,Math.floor(Number(value?.levels?.[i])||1)))),
    cleared:Array.isArray(value?.cleared)?value.cleared.filter(id=>typeof id==='string'):[]
  }
}
export function persist(save){
  try{localStorage.setItem(key,JSON.stringify(save));return true}catch{return false}
}
