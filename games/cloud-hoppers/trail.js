export const ground=458
export const heroes=[
  {name:'ポポ',color:'#f78eb7',badge:'芽',speed:238,reach:77,hit:1,jump:426},
  {name:'ルゥ',color:'#9ad9ba',badge:'羽',speed:282,reach:68,hit:1,jump:460},
  {name:'トント',color:'#ef9e86',badge:'岩',speed:207,reach:68,hit:2,jump:402},
  {name:'ミナモ',color:'#9eddf6',badge:'波',speed:237,reach:108,hit:1,jump:425},
  {name:'コメット',color:'#cdb7ed',badge:'灯',speed:252,reach:89,hit:1,jump:441}
]
export const trails=[
  {bossName:'木のゴロン',power:'gust',name:'風車の峠',width:1850,sky:['#8acadd','#f9edbd'],hill:['#8ab3a0','#a4c5a5'],ledge:['#537d70','#b1d68a'],
    ledges:[[0,ground,1850],[752,335,122],[850,257,182],[1310,349,140]],
    first:370,gate:550,station:690,form:'spring',lever:[924,257],wall:1100,stone:1300,boss:1540,goal:1780},
  {bossName:'ミカヅキガ',power:'ripple',name:'月明かりの谷',width:2220,sky:['#3c5485','#cab6e2'],hill:['#5d6594','#8275a6'],ledge:['#46557c','#a5bae0'],
    ledges:[[0,ground,838],[1063,ground,1157],[1085,349,175],[1630,354,132]],
    first:382,gate:558,station:721,form:'glider',lever:[1195,349],wall:1370,stone:1510,boss:1830,goal:2150,skipGate:true,skipStone:true,current:[820,1060]},
  {bossName:'よろいのカニ',power:'stone',name:'夕焼けの岩棚',width:2140,sky:['#b97983','#fbd7a2'],hill:['#a87679','#d59a81'],ledge:['#785565','#efba85'],
    ledges:[[0,ground,2140],[756,328,150],[935,231,145],[1550,340,125]],
    first:345,gate:560,station:708,form:'spring',lever:[1007,231],wall:1240,stone:1410,boss:1800,goal:2070,skipGate:true,skipStone:true,switches:[[810,328],[1007,231],[1160,458]]},
  {bossName:'雷のフクロウ',power:'spark',name:'あらしの灯台',width:2910,sky:['#263c62','#739caa'],hill:['#455170','#526982'],ledge:['#35465d','#7fd3c5'],
    ledges:[[0,ground,840],[911,403,90],[1080,ground,1830],[1090,352,150],[1270,270,134],[1830,349,110]],
    first:390,gate:578,station:730,form:'glider',lever:[1341,270],wall:1500,stone:1680,boss:2120,goal:2430,skipGate:true,skipStone:true,skipLever:true,beams:[1160,1400,1630],
    secret:2820},
  {bossName:'風喰いランタン',power:'gust',name:'灯台のうら',width:1650,
    sky:['#211b40','#80506b'],hill:['#4d375d','#6d456a'],ledge:['#534368','#e7a3bc'],
    ledges:[[0,ground,1650],[230,405,80],[325,367,80],[420,325,110],[550,370,110],[680,410,105]],
    first:0,gate:0,station:0,form:'glider',lever:[0,0],wall:0,stone:800,boss:1170,goal:1570,
    skipGate:true,skipLever:true,bonus:[[268,385],[366,345],[473,303],[608,350],[729,385]]}
]
export const formName={spring:'ばねの くつ',glider:'風の マント'}
export const powers={
  gust:{name:'つむじ風',color:'#aaf1dd',reach:135,hit:1},
  ripple:{name:'月のなみ',color:'#a9d4ff',reach:170,hit:1},
  stone:{name:'岩くだき',color:'#ffd0a0',reach:80,hit:2},
  spark:{name:'ほしの灯',color:'#fff397',reach:120,hit:2}
}
export const initialTrail=(round=0,count=1)=>({
  firstHp:trails[round].bonus?0:2,gate:Boolean(trails[round].skipGate),lever:Boolean(trails[round].skipLever),stone:Boolean(trails[round].skipStone),switches:0,bonus:0,bossHp:5+round*2+count-1,charge:0,bossTime:0,target:null
})
export function bossPhase(progress,round){
  const cycle=Math.floor(progress.bossTime/3.6)
  const time=progress.bossTime-cycle*3.6
  const dive=round>=2&&cycle%2===1
  return {cycle,time,dive,mode:time<1.05?'warn':time<(round===4?2.65:round===3?2.35:2.05)?'attack':'open'}
}
export function objective(stage,progress){
  if(stage.bonus&&!progress.stone)return '階段をのぼって、光を5つ集めよう。奥の扉が開くよ'
  if(stage.switches&&!progress.lever)return '階段の風鈴を番号の順に鳴らそう '+progress.switches+'/3'
  if(stage.beams&&progress.bossHp)return '足場を渡り、点滅する雷を跳び越えよう'
  if(progress.firstHp)return '敵に近づいて「わざ」。風の力を受け継ごう'
  if(!progress.gate)return '風車の前で「わざ」。風を送って門を開こう'
  if(stage.current&&!progress.lever)return '気流に乗って谷を越え、レバーで「わざ」'
  if(!progress.lever)return stage.form==='spring'?'台で「わざ」→ ばねで跳ねて、高いレバーへ':'台で「わざ」→ マントで谷を渡り、レバーへ'
  if(!progress.stone)return '大岩の前で「わざ」。大技を放とう！'
  if(progress.bossHp)return '赤い予告をよけて、光ったすきに わざ！'
  return '光るゴールへ すすもう！'
}
const near=(player,x,y,reach=player.hero.reach)=>Math.abs(player.x-x)<=reach&&Math.abs(player.y-y)<=62
export function useSkill(stage,progress,player,round=0){
  if(progress.firstHp&&near(player,stage.first,ground)){
    progress.firstHp=Math.max(0,progress.firstHp-player.hero.hit)
    if(!progress.firstHp){progress.charge++;player.power=stage.power;return 'inherit'}
    return 'hit'
  }
  if(!progress.gate&&!progress.firstHp&&near(player,stage.gate,ground)){
    progress.gate=true;progress.charge++;return 'wind'
  }
  if(stage.switches&&!progress.lever&&near(player,...stage.switches[progress.switches],60)){
    progress.switches++
    progress.lever=progress.switches===stage.switches.length
    return 'switch'
  }
  if(!stage.bonus&&progress.gate&&!progress.lever&&near(player,stage.station,ground)){
    player.form=stage.form
    return 'transform'
  }
  if(!stage.switches&&progress.gate&&!progress.lever&&(stage.current||player.form===stage.form)&&near(player,...stage.lever,74)){
    progress.lever=true;progress.charge++;return 'switch'
  }
  if(progress.lever&&!progress.stone&&progress.charge>=3&&near(player,stage.stone,ground)){
    progress.stone=true;progress.charge=0;return 'burst'
  }
  const power=powers[player.power]
  if(progress.stone&&progress.bossHp&&near(player,stage.boss,ground,power?.reach??player.hero.reach+26)){
    if(bossPhase(progress,round).mode!=='open')return 'guard'
    progress.bossHp=Math.max(0,progress.bossHp-(power?.hit??player.hero.hit))
    return progress.bossHp?'hit':'win'
  }
  return 'swing'
}
