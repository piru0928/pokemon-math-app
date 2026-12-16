export const duration=48
export const stepSize=.2
export const target=10
export const hillStart=115
export const hillEnd=310
export const grade=.075
export const ambient=24
export const parameters=[
  {id:'ratio',name:'減速比',unit:':1',min:3,max:12,step:.5,value:6,help:'大きくすると駆動力が増え、同じ車速でもモーターの回転数が上がる。'},
  {id:'fc',name:'主電源出力上限',unit:'kW',min:2,max:12,step:.5,value:6,help:'主電源は出力変更に時間がかかる。急な負荷は蓄電池が補う。'},
  {id:'capacity',name:'蓄電池容量',unit:'kWh',min:.5,max:3,step:.1,value:1.1,help:'容量の大きなパックは内部抵抗が小さく、電圧降下を抑えやすい。'},
  {id:'flow',name:'冷却流量',unit:'L/min',min:1,max:15,step:1,value:4,help:'流量を増やすと放熱とポンプ消費電力の両方が増える。'},
  {id:'gain',name:'速度制御ゲイン',unit:'',min:.5,max:8,step:.5,value:3,help:'応答が速くなる一方、指令の遅れがあると振動しやすい。'},
  {id:'current',name:'インバータ電流定格',unit:'A',min:50,max:170,step:5,value:85,help:'定格を超えると過電流保護で駆動を絞る。'},
]
export const defaults=Object.fromEntries(parameters.map(p=>[p.id,p.value]))
export function normalizeDesign(values){
  return Object.fromEntries(parameters.map(({id,min,max,value})=>{
    const n=values?.[id]
    return [id,Number.isFinite(n)?clamp(n,min,max):value]
  }))
}

const clamp=(value,min,max)=>Math.max(min,Math.min(value,max))
export function initialState(){
  return {time:0,distance:0,speed:0,current:0,phaseCurrent:0,voltage:100,soc:.72,temperature:ambient,
    fcPower:0,batteryPower:0,energy:0,rpm:0,traction:0,loss:0,peakTemp:ambient,peakCurrent:0,peakCommandVoltage:0,peakPower:0,
    lowVoltage:Infinity,trackingError:0,samples:0,lastSign:0,reversals:0,command:0,delayed:0,applied:0,overcurrent:false,slope:0,cooling:0}
}

export function step(state,design){
  if(state.time>=duration-1e-8)return state
  const dt=stepSize
  const slope=state.distance>=hillStart&&state.distance<hillEnd?grade:0
  const mass=610+design.capacity*12
  const drag=mass*9.81*(.012+slope)+.44*state.speed**2
  const error=target-state.speed
  const desired=clamp((drag*.92+design.gain*220*error)*.31/design.ratio,0,73)
  // Motor torque follows a delayed command, with voltage limiting the available current at high speed.
  const phaseRequest=state.applied/.48
  const protectedCurrent=Math.min(phaseRequest,design.current*1.12)
  const rpm=state.speed/.31*design.ratio*60/(2*Math.PI)
  const backEmf=rpm*.023
  const phaseCurrent=Math.min(protectedCurrent,Math.max(0,(state.voltage-backEmf)/.15))
  const torque=phaseCurrent*.48
  const traction=torque*design.ratio/.31*.91
  const pump=8+design.flow**2*1.8
  const copper=.15*phaseCurrent**2
  const switching=35+.014*phaseCurrent*state.voltage
  const motorPower=traction*state.speed/.91
  const load=motorPower+copper+switching+pump
  const ocv=91+12*state.soc
  const resistance=.19/design.capacity
  const batteryLimit=state.soc>.08?ocv**2/(4*resistance)*.91:0
  const fcPower=Math.max(0,state.fcPower+clamp(clamp(load+(state.soc<.65?250:0),0,design.fc*1000)-state.fcPower,-900*dt,1100*dt))
  const batteryPower=clamp(load-fcPower,-2200,batteryLimit)
  const busCurrent=(ocv-Math.sqrt(Math.max(0,ocv**2-4*resistance*batteryPower)))/(2*resistance)
  const voltage=ocv-busCurrent*resistance
  const delivered=clamp((fcPower+Math.max(0,batteryPower))/Math.max(load,1),0,1)
  const batteryLoss=busCurrent**2*resistance
  const loss=(copper+switching)*delivered+batteryLoss
  const cooling=(8+design.flow*3.4)*(state.temperature-ambient)
  const temperature=state.temperature+(loss-cooling)*dt/1250
  const speed=Math.max(0,state.speed+(traction*delivered-drag)/mass*dt)
  const time=Math.round((state.time+dt)*10)/10
  const sign=Math.abs(error)>.35?Math.sign(error):state.lastSign
  const tracking=time>=10
  return {
    ...state,time,slope,speed,distance:state.distance+(speed+state.speed)*.5*dt,
    command:state.command+(desired-state.command)*.44,delayed:state.command,applied:state.delayed,
    rpm,traction:traction*delivered,current:busCurrent,phaseCurrent,voltage,fcPower,batteryPower,
    temperature,loss,cooling,soc:clamp(state.soc-(batteryPower+batteryLoss)*dt/(design.capacity*3600000),0,1),
    energy:state.energy+(fcPower/.52+batteryPower+batteryLoss)*dt/3600,
    peakTemp:Math.max(state.peakTemp,temperature),peakCommandVoltage:Math.max(state.peakCommandVoltage,backEmf+.15*phaseRequest),
    peakPower:Math.max(state.peakPower,load),peakCurrent:Math.max(state.peakCurrent,phaseCurrent),
    lowVoltage:Math.min(state.lowVoltage,voltage),overcurrent:phaseCurrent>design.current,
    reversals:state.reversals+Number(tracking&&state.lastSign&&sign!==state.lastSign),
    trackingError:state.trackingError+(tracking?Math.abs(error):0),samples:state.samples+Number(tracking),lastSign:sign
  }
}

export function requirements(state,design){
  const meanError=state.samples?state.trackingError/state.samples:null
  return [
    {name:'目標距離',value:state.distance,limit:425,unit:'m',min:true,fix:'減速比・FC出力・蓄電池容量を見直す'},
    {name:'平均速度誤差（10秒以降）',value:meanError,limit:1.35,unit:'m/s',fix:'速度制御ゲインと減速比を見直す'},
    {name:'最高温度',value:state.peakTemp,limit:63,unit:'°C',fix:'冷却流量を増やすか、駆動電流を抑える'},
    {name:'最大モーター電流',value:state.peakCurrent,limit:design.current,unit:'A',fix:'電流定格、減速比、速度ゲインを見直す'},
    {name:'消費エネルギー',value:state.energy,limit:175,unit:'Wh',fix:'駆動損失、主電源への電力分配、冷却の消費を見直す'}
  ].map(row=>({...row,pass:row.value!==null&&(row.min?row.value>=row.limit:row.value<=row.limit)}))
}
