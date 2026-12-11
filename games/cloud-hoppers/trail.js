export const ground=458
export const heroes=[
  {name:'ポポ',color:'#ffc472',badge:'芽',speed:238,reach:77,hit:1,jump:426},
  {name:'ルゥ',color:'#9ad9ba',badge:'羽',speed:282,reach:68,hit:1,jump:460},
  {name:'トント',color:'#ef9e86',badge:'岩',speed:207,reach:68,hit:2,jump:402},
  {name:'ミナモ',color:'#9eddf6',badge:'波',speed:237,reach:108,hit:1,jump:425},
  {name:'コメット',color:'#cdb7ed',badge:'灯',speed:252,reach:89,hit:1,jump:441}
]
export const trails=[
  {name:'風車の峠',width:1850,sky:['#8acadd','#f9edbd'],hill:['#8ab3a0','#a4c5a5'],ledge:['#537d70','#b1d68a'],
    ledges:[[0,ground,1850],[752,335,122],[850,257,182],[1310,349,140]],
    first:370,gate:550,station:690,form:'spring',lever:[924,257],wall:1100,stone:1300,boss:1540,goal:1780},
  {name:'月明かりの谷',width:2220,sky:['#3c5485','#cab6e2'],hill:['#5d6594','#8275a6'],ledge:['#46557c','#a5bae0'],
    ledges:[[0,ground,838],[1063,ground,1157],[1085,349,175],[1630,354,132]],
    first:382,gate:558,station:721,form:'glider',lever:[1195,349],wall:1370,stone:1510,boss:1830,goal:2150}
]
export const formName={spring:'ばねの くつ',glider:'風の マント'}
export const initialTrail=()=>({firstHp:2,gate:false,lever:false,stone:false,bossHp:5,charge:0})
export function objective(stage,progress){
  if(progress.firstHp)return '敵に近づいて「わざ」。風の力を受け継ごう'
  if(!progress.gate)return '風車の前で「わざ」。風を送って門を開こう'
  if(!progress.lever)return stage.form==='spring'?'台で「わざ」→ ばねで跳ねて、高いレバーへ':'台で「わざ」→ マントで谷を渡り、レバーへ'
  if(!progress.stone)return '大岩の前で「わざ」。大技を放とう！'
  if(progress.bossHp)return '谷の番人に近づいて「わざ」！'
  return '光るゴールへ すすもう！'
}
const near=(player,x,y,reach=player.hero.reach)=>Math.abs(player.x-x)<=reach&&Math.abs(player.y-y)<=62
export function useSkill(stage,progress,player){
  if(progress.firstHp&&near(player,stage.first,ground)){
    progress.firstHp=Math.max(0,progress.firstHp-player.hero.hit)
    if(!progress.firstHp){progress.charge++;return 'inherit'}
    return 'hit'
  }
  if(!progress.gate&&!progress.firstHp&&near(player,stage.gate,ground)){
    progress.gate=true;progress.charge++;return 'wind'
  }
  if(progress.gate&&!progress.lever&&near(player,stage.station,ground)){
    player.form=stage.form
    return 'transform'
  }
  if(progress.gate&&!progress.lever&&player.form===stage.form&&near(player,...stage.lever,74)){
    progress.lever=true;progress.charge++;return 'switch'
  }
  if(progress.lever&&!progress.stone&&progress.charge>=3&&near(player,stage.stone,ground)){
    progress.stone=true;progress.charge=0;return 'burst'
  }
  if(progress.stone&&progress.bossHp&&near(player,stage.boss,ground,player.hero.reach+26)){
    progress.bossHp=Math.max(0,progress.bossHp-player.hero.hit)
    return progress.bossHp?'hit':'win'
  }
  return 'swing'
}
