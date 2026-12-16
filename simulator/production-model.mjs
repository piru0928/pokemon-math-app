export const stations=[
  {name:'受入・部品組付',operation:'部品の位置を合わせる',unit:'位置目盛',target:50,time:51,risk:1.8},
  {name:'締結・接続',operation:'締結工具の指示値を合わせる',unit:'工具目盛',target:60,time:68,risk:3.1},
  {name:'冷却・ハーネス',operation:'熱界面を圧着し、コネクタを固定する',unit:'圧着目盛',target:55,time:61,risk:2.8},
  {name:'工程内検査',operation:'検査治具の基準位置を合わせる',unit:'治具目盛',target:45,time:48,risk:1.7}
]
export const equipment=[
  {name:'手作業・目視',cost:11,time:0,risk:1,tolerance:7},
  {name:'専用治具・標準チェック',cost:22,time:-17,risk:.52,tolerance:12},
  {name:'ガイド治具・記録付き検査',cost:33,time:-28,risk:.30,tolerance:17}
]
export const defaultRequirements={margin:4,priority:'thermal',takt:55,budget:98}
export const defaultLine=()=>({order:[0,1,2,3],levels:[0,0,0,0]})

export function criteria(snapshot,requirements){
  const {design,measured}=snapshot
  return {
    torque:60+Math.round(design.fc/3),
    insulation:1+requirements.margin*.1+(requirements.priority==='electrical'?.25:0),
    thermal:Math.max(63-requirements.margin-(requirements.priority==='thermal'?1:0),ambientFloor),
    current:design.current*(1-requirements.margin/100),
    interface:Math.max(8,Math.round((measured.peakTemp-24)/2+requirements.margin)),
  }
}
const ambientFloor=45

export function evaluateLine(line,requirements){
  const rows=line.order.map(id=>{
    const station=stations[id],level=equipment[line.levels[id]]
    const scrutiny=requirements.priority==='thermal'&&id===2||requirements.priority==='electrical'&&id===1
    return {id,time:station.time+level.time+(scrutiny?7:0)+Math.round(requirements.margin/2),
      risk:station.risk*level.risk*(scrutiny?.76:1),cost:level.cost}
  })
  const bottleneck=rows.reduce((a,b)=>a.time>=b.time?a:b)
  const cost=rows.reduce((total,row)=>total+row.cost,0)
  const risk=100*(1-rows.reduce((probability,row)=>probability*(1-row.risk/100),1))
  const sequence=line.order[0]===0&&line.order.at(-1)===3
  return {rows,bottleneck,cost,risk,sequence,pass:sequence&&cost<=requirements.budget&&bottleneck.time<=requirements.takt}
}

export function workTarget(id,snapshot,requirements,levelIndex){
  const station=stations[id],checks=criteria(snapshot,requirements)
  const target=id===1?checks.torque:id===2?station.target+Math.round(checks.interface/4):station.target
  const tolerance=Math.max(3,equipment[levelIndex].tolerance-Math.floor(requirements.margin/3))
  return {target,tolerance}
}
export function evaluateWork(id,value,locked,snapshot,requirements,levelIndex){
  const {target,tolerance}=workTarget(id,snapshot,requirements,levelIndex)
  const error=Math.abs(value-target)+(id===2&&!locked?16:0)
  return {id,value,locked,error,status:error<=tolerance*.6?'OK':error<=tolerance?'注意':'ばらつき'}
}

export const inspections=['外観・組付','電気・絶縁','機能・駆動','熱・安全']
export function inspect(id,snapshot,requirements,work){
  const {measured}=snapshot
  const checks=criteria(snapshot,requirements)
  const stationId=[0,2,1,2][id]
  const operation=work.find(item=>item.id===stationId)
  const error=operation?.error??30
  const designValues=[measured.distance,measured.peakCurrent,measured.peakCurrent,measured.peakTemp]
  const designLimits=[425,checks.current,checks.current,checks.thermal]
  const designPass=id===0?designValues[id]>=designLimits[id]:designValues[id]<=designLimits[id]
  const measuredValue=[error,Math.max(0,3.2-error*.12),measured.peakCurrent+error*.8,measured.peakTemp+error*.48][id]
  const limit=[12,checks.insulation,snapshot.design.current,checks.thermal][id]
  const assemblyPass=id===1?measuredValue>=limit&&operation?.locked:measuredValue<=limit
  const passed=designPass&&assemblyPass
  const unit=['目盛','MΩ','A','°C'][id]
  const result=measuredValue.toFixed(1)+' '+unit+(id===1?' ≥ ':' ≤ ')+limit.toFixed(1)+' '+unit
  const cause=!designPass?'設計起因 · 製造マージンを含めた基準に届きません。':!assemblyPass?
    '組立起因 · '+stations[operation?.id??0].name+'の作業値や固定を確認してください。':'基準内です。'
  return {id,passed,result,cause,stationId,source:passed?null:designPass?'assembly':'design',parameter:['ratio','current','current','flow'][id]}
}
