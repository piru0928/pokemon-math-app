const key='popo-minigame-records-v1'
let records={}
try{records=JSON.parse(localStorage.getItem(key))??{}}catch{}

export function miniRecordLabel(game){
  const value=records[game]
  if(value===undefined)return '未プレイ'
  if(game==='quick')return value===null?'記録なし':'最速 '+(value/1000).toFixed(2)+'秒'
  return game==='bomber'?'優勝 '+value+'回':'最高 '+value+'pt'
}

export function recordMiniFrame(frame,seat){
  const player=frame.players[seat]
  if(!player?.human)return
  const game=frame.variant??'quick',previous=records[game]
  if(game==='quick'){
    if(frame.phase!=='result'&&frame.phase!=='finished')return
    const reaction=player.reaction
    records.quick=Number.isFinite(reaction)?Math.min(previous??Infinity,reaction):previous??null
  }else if(frame.phase==='finished'){
    if(game==='bomber')records.bomber=(previous??0)+Number(frame.champion===seat)
    if(game==='gourmet')records.gourmet=Math.max(previous??0,player.food+player.bonus)
  }
  if(records[game]!==previous){
    try{localStorage.setItem(key,JSON.stringify(records))}catch{}
  }
}
