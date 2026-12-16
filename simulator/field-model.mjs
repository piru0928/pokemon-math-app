export const parts=['電源系','冷却・熱界面','締結・ハーネス','制御・保護']
export const cases={
  thermal:{part:1,name:'連続登坂で出力低下',symptom:'猛暑日の連続登坂で、温度保護が繰り返し作動した。',
    evidence:'制御の指令は安定。熱界面に接触むらと局所変色があり、放熱側との温度差が広がっている。',
    formula:'ΔT ≈ 発熱 × 熱抵抗',
    direct:'熱界面の接触むらによる熱抵抗増加',background:'長時間の熱負荷と熱界面の確認不足',
    design:'熱マージンを増やす',process:'圧着ガイドと接触面確認を追加'},
  electrical:{part:2,name:'振動後の電圧低下',symptom:'荒れた路面の走行後、勾配でバス電圧が落ち、駆動が途切れた。',
    evidence:'電源側は安定。接続部だけに電圧降下と変色があり、締結の当たりも片寄っている。',
    formula:'V降下 = IR　/　発熱 = I²R',
    direct:'締結部の接触抵抗増加',background:'振動後の締結保持と通電確認の不足',
    design:'ピーク電流の余裕を確保',process:'締結記録と振動後の導通確認を追加'},
  control:{part:3,name:'負荷変動で速度が振動',symptom:'短い坂が続く現場で速度が周期的に上下し、保護制御が作動した。',
    evidence:'配線と冷却系は基準内。速度ログと指令ログは位相がずれ、指令の戻りが遅れている。',
    formula:'指令 ≈ ゲイン × 速度誤差',
    direct:'高ゲインと応答遅れが重なった制御の振動',background:'繰り返し負荷での安定性確認不足',
    design:'ゲインと指令変化率を調整',process:'繰り返し負荷での出荷確認を追加'}
}

export function selectCase(shipment){
  const {design,measured}=shipment.snapshot
  const risks=[
    ['thermal',(measured.peakTemp-24)/30+Math.max(0,8-design.flow)*.12+(shipment.work.find(w=>w.id===2)?.error??0)*.08],
    ['electrical',measured.peakCurrent/design.current+(shipment.work.find(w=>w.id===1)?.error??0)*.09],
    ['control',design.gain/4]
  ]
  return risks.sort((a,b)=>b[1]-a[1])[0][0]
}

export function evaluateField(shipment,kind,measures){
  const {design,measured}=shipment.snapshot
  const has=name=>measures.includes(name)
  const designAction=has('design'),processAction=has('process'),screen=has('screen')
  const heat=(kind==='thermal'?Math.max(68,Math.min(82,measured.peakTemp+28)):measured.peakTemp+13)-(kind==='thermal'&&designAction?10:0)-(kind==='thermal'&&processAction?14:0)
  const current=(kind==='electrical'?Math.max(design.current+8,Math.min(design.current+21,measured.peakCurrent+21)):measured.peakCurrent+3)-(kind==='electrical'&&designAction?14:0)-(kind==='electrical'&&processAction?16:0)
  const oscillation=(kind==='control'?2.1:.65)-(kind==='control'&&designAction?.8:0)-(kind==='control'&&processAction?.7:0)
  const cost=(designAction?12:0)+(processAction?9:0)+(screen?5:0)
  const time=(designAction?2:0)+(processAction?6:0)+(screen?9:0)
  const risk=kind==='thermal'?heat:kind==='electrical'?current:oscillation
  const threshold=kind==='thermal'?63:kind==='electrical'?design.current:1
  const evidenceReady=processAction
  return {heat,current,oscillation,cost,time,rows:[
    {name:'設計要求との整合',pass:measured.distance>=425&&measured.energy<=175,value:measured.distance.toFixed(0)+' m / 425 m 以上 · '+measured.energy.toFixed(1)+' Wh / 175 Wh 以下'},
    {name:'不具合の再現試験',pass:risk<=threshold&&designAction,value:risk.toFixed(1)+' / '+threshold.toFixed(1)},
    {name:'耐久後の安全余裕',pass:risk<=threshold*.97&&designAction&&processAction,value:((threshold-risk)/threshold*100).toFixed(1)+'%（3%以上）'},
    {name:'工程・出荷検査の再現性',pass:evidenceReady,value:evidenceReady?'管理記録と再測定あり':'管理記録なし'},
    {name:'対策の工数・予算',pass:time<=12&&cost<=24,value:'追加 '+time+' 秒 / '+cost+' pt（上限12秒 / 24pt）'}
  ]}
}
