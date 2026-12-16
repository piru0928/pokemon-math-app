import {mountSound} from './sound.mjs?v=3'
import {mountProduction} from './production.mjs?v=3'
import {
  ambient,defaults,duration,grade,hillEnd,hillStart,initialState,normalizeDesign,
  parameters,requirements,step,target
} from './model.mjs'

const $=id=>document.getElementById(id)
const prefix='fc-hybrid-prototype-v1:'
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}catch{return fallback}
}
function save(key,value){
  try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}catch{return false}
}
const lessons=[
  {name:'高校物理',formula:'F = ma　/　F勾配 ≈ mg × 勾配　/　P = VI',body:'上りに入ると勾配抵抗が増える。速度を保つには駆動力、電流、入力電力が増える。コースの坂と電流グラフの立ち上がりを比べよう。'},
  {name:'機械・熱流体',formula:'T車輪 ≈ Tモーター × ギア比 × η　/　CΔT ≈ (P損失 − P放熱)Δt',body:'減速比を上げると駆動力は増えるが、回転数も上がる。冷却流量を増やすと温度の上昇を抑えられる一方、ポンプの消費が増える。'},
  {name:'電気工学',formula:'Vバス = V開放 − IR　/　P発熱 = I²R',body:'主電源の出力追従が間に合わない場面では、蓄電池が差分を供給する。蓄電池容量を変えて、バス電圧と電力分担を確認しよう。'},
  {name:'半導体・制御',formula:'I指令 ≈ T指令 / Kt　/　Vモーター ≈ 逆起電力 + IR',body:'速度ゲインを大きくすると指令が強くなる。応答遅れで速度が目標を行き来する場合は、グラフと速度の振動表示を確認しよう。'},
  {name:'定格・FMEA',formula:'故障モード → 局所影響 → 車両への影響 → 対策',body:'例：電流定格超過 → インバータの発熱・保護動作 → 登坂で失速。電流定格や減速比を見直し、距離とエネルギーの判定も再確認しよう。'}
]
const comparison={...defaults,ratio:7,fc:8,flow:8,current:160,gain:2}
let design=normalizeDesign(read('design',defaults))
let history=read('history',[])
if(!Array.isArray(history))history=[]
let state=initialState(),samples=[state],running=false,timer=0,finished=false
const inputs=new Map()
const sound=mountSound($('se-toggle'),{read,save})
const production=mountProduction({read,save,sound,pause:()=>{pause();render()},log})
const fmt=(value,digits=1)=>value===null||!Number.isFinite(value)?'—':value.toFixed(digits)

function showLesson(index,focus=false){
  const selected=lessons[index]
  for(const [i,button] of [...$('topics').children].entries()){
    button.setAttribute('aria-selected',String(i===index))
    button.tabIndex=i===index?0:-1
    if(focus&&i===index)button.focus()
  }
  $('lesson').setAttribute('aria-labelledby','topic-'+index)
  $('lesson').replaceChildren()
  const code=document.createElement('code')
  code.className='formula';code.textContent=selected.formula
  const body=document.createElement('p');body.textContent=selected.body
  $('lesson').append(code,body)
}
lessons.forEach((lesson,index)=>{
  const button=document.createElement('button')
  button.type='button';button.id='topic-'+index;button.role='tab'
  button.setAttribute('aria-controls','lesson')
  button.textContent=lesson.name;button.onclick=()=>showLesson(index)
  button.onkeydown=event=>{
    const next=event.key==='ArrowRight'?index+1:event.key==='ArrowLeft'?index-1:null
    if(next===null)return
    event.preventDefault()
    showLesson((next+lessons.length)%lessons.length,true)
  }
  $('topics').append(button)
})
showLesson(0)

for(const parameter of parameters){
  const section=document.createElement('div');section.className='parameter'
  const line=document.createElement('div');line.className='row spread'
  const label=document.createElement('label');label.textContent=parameter.name;label.htmlFor=parameter.id
  const output=document.createElement('output');output.htmlFor=parameter.id
  const input=document.createElement('input');input.type='range';input.id=parameter.id
  Object.assign(input,{min:parameter.min,max:parameter.max,step:parameter.step,value:design[parameter.id]})
  const hint=document.createElement('p');hint.className='hint';hint.textContent=parameter.help;hint.id='hint-'+parameter.id
  input.setAttribute('aria-describedby',hint.id)
  input.oninput=()=>{output.textContent=input.value+' '+parameter.unit}
  input.onchange=()=>changeDesign({...design,[parameter.id]:Number(input.value)})
  inputs.set(parameter.id,{input,output})
  output.textContent=input.value+' '+parameter.unit
  line.append(label,output);section.append(line,input,hint);$('design').append(section)
}

function log(entry){
  history=[{...entry,date:new Date().toISOString(),design:{...design}},...history].slice(0,24)
  save('history',history)
  drawHistory()
}
function drawHistory(){
  if(!history.length)return
  $('history').replaceChildren(...history.map(entry=>{
    const article=document.createElement('article')
    const heading=document.createElement('h3');heading.textContent=entry.title
    const summary=document.createElement('p');summary.textContent=entry.detail
    const button=document.createElement('button');button.textContent='この設計を読み込む'
    button.onclick=()=>changeDesign(entry.design)
    article.append(heading,summary,button)
    return article
  }))
}
function changeDesign(next){
  const normalized=normalizeDesign(next)
  const changed=parameters.filter(p=>design[p.id]!==normalized[p.id])
  if(!changed.length)return
  const detail=changed.map(p=>p.name+' '+design[p.id]+' → '+normalized[p.id]).join(' / ')
  design=normalized
  save('design',design)
  for(const p of parameters){
    const {input,output}=inputs.get(p.id)
    input.value=design[p.id];output.textContent=design[p.id]+' '+p.unit
  }
  reset()
  log({title:'設計変更',detail})
}
$('recommended').onclick=()=>changeDesign(comparison)
$('memo').value=read('memo','')
$('memo').oninput=()=>{
  $('memo-status').textContent=save('memo',$('memo').value)?'保存済み':'保存できません'
}
drawHistory()

const definitions=[
  ['speed','車速','m/s','#70e1c4',14],
  ['phaseCurrent','モーター電流','A','#ffd088',185],
  ['temperature','温度','°C','#ff9786',88],
  ['voltage','バス電圧','V','#abd0ff',115],
  ['fcPower','主電源出力','kW','#70e1c4',12,1000],
  ['batteryPower','蓄電池出力','kW','#cea7ff',12,1000],
]
const charts=definitions.map(([id,name,unit,color,max,divisor=1])=>{
  const metric=document.createElement('div');metric.className='metric'
  const caption=document.createElement('span');caption.textContent=name
  const value=document.createElement('strong')
  metric.append(caption,value);$('metrics').append(metric)
  const box=document.createElement('div');box.className='plot'
  const title=document.createElement('small');title.textContent=name+' ['+unit+']'
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-label',name+'の時系列');canvas.setAttribute('role','img')
  box.append(title,canvas);$('plots').append(box)
  return {id,color,max,divisor,unit,canvas,value}
})

function canvasBox(canvas){
  const {width,height}=canvas.getBoundingClientRect()
  const dpr=Math.min(2,window.devicePixelRatio||1)
  const w=Math.round(width*dpr),h=Math.round(height*dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d')
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,width,height)
  return {ctx,width,height}
}

function paintTrack(){
  const {ctx,width:w,height:h}=canvasBox($('track'))
  const scale=(w-32)/500
  const left=16,road=x=>h*.69-Math.max(0,Math.min(hillEnd,x)-hillStart)*.003*h
  const x=d=>left+Math.min(500,d)*scale
  const background=ctx.createLinearGradient(0,0,0,h);background.addColorStop(0,'#102735');background.addColorStop(1,'#11212c')
  ctx.fillStyle=background;ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#183442';ctx.beginPath();ctx.moveTo(x(0),h)
  for(const d of [0,hillStart,hillEnd,500])ctx.lineTo(x(d),road(d))
  ctx.lineTo(x(500),h);ctx.closePath();ctx.fill()
  ctx.strokeStyle='#81b9bb';ctx.lineWidth=3;ctx.beginPath()
  for(const [i,d] of [0,hillStart,hillEnd,500].entries())i?ctx.lineTo(x(d),road(d)):ctx.moveTo(x(d),road(d))
  ctx.stroke()
  ctx.font='12px system-ui';ctx.fillStyle='#cce2e5';ctx.fillText('平坦路',x(0)+2,h-10)
  ctx.fillText('上り '+(grade*100)+'%',x(hillStart)+4,h-10)
  ctx.fillText('425 m',x(425)-27,road(425)-34)
  ctx.strokeStyle='#84e1c5';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(x(425),road(425)-29);ctx.lineTo(x(425),road(425)+16);ctx.stroke();ctx.setLineDash([])
  const y=road(state.distance),car=x(state.distance)
  ctx.save();ctx.translate(car,y-7);ctx.rotate(state.slope?-.22:0)
  ctx.fillStyle=state.temperature>=57?'#ff9d79':'#70e1c4'
  ctx.beginPath();ctx.roundRect(-13,-10,26,10,3);ctx.fill()
  ctx.fillStyle='#c4f4e7';ctx.fillRect(-7,-15,11,6)
  ctx.fillStyle='#081318'
  for(const tire of [-8,8]){ctx.beginPath();ctx.arc(tire,0,4,0,Math.PI*2);ctx.fill()}
  ctx.restore()
}
function drawChart(chart){
  const {ctx,width:w,height:h}=canvasBox(chart.canvas)
  const min=chart.id==='batteryPower'?-3:chart.id==='temperature'?ambient:0
  const max=Math.max(chart.max,...samples.map(sample=>Math.ceil(sample[chart.id]/chart.divisor/10)*10))
  const py=value=>h-14-(value-min)/(max-min)*(h-21)
  ctx.font='9px system-ui';ctx.fillStyle='#a9bdc9'
  ctx.fillText(String(max),1,10);ctx.fillText(String(min),1,h-15)
  ctx.fillText('0',19,h-2);ctx.fillText('48 s',w-24,h-2)
  ctx.strokeStyle='#2b4150';ctx.beginPath();ctx.moveTo(18,5);ctx.lineTo(18,h-14);ctx.lineTo(w,h-14);ctx.stroke()
  const limit={speed:target,phaseCurrent:design.current,temperature:63}[chart.id]
  if(limit!==undefined){
    ctx.strokeStyle='#9faea9';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(18,py(limit));ctx.lineTo(w,py(limit));ctx.stroke();ctx.setLineDash([])
  }
  ctx.strokeStyle=chart.color;ctx.lineWidth=2;ctx.beginPath()
  samples.forEach((sample,i)=>{
    const x=18+(w-18)*sample.time/duration,y=py(sample[chart.id]/chart.divisor)
    i?ctx.lineTo(x,y):ctx.moveTo(x,y)
  })
  ctx.stroke()
}

function render(){
  $('clock').textContent=fmt(state.time)+' / '+duration+' s'
  $('play').textContent=running?'Ⅱ 一時停止':'▶ 再生'
  $('play').disabled=$('step').disabled=finished
  $('design').disabled=running
  $('recommended').disabled=running
  const warnings=[]
  if(state.overcurrent)warnings.push('過電流保護')
  if(state.temperature>=57)warnings.push(state.temperature>63?'温度上限超過':'温度上限に接近')
  if(state.reversals>=4)warnings.push('速度が目標付近で振動')
  const feedback=$('feedback')
  feedback.classList.toggle('danger',warnings.length>0)
  feedback.textContent=warnings.length?warnings.join(' / '):state.time?
    (state.slope?'上り坂 · 勾配抵抗で負荷が増えています。':'平坦路 · 車速と電力分担を確認できます。'):
    '再生か＋1ステップで試験を開始します。'
  $('flow').textContent='蓄電池 '+fmt(state.soc*100,0)+'% · モーター '+fmt(state.rpm,0)+' rpm · 発熱 '+fmt(state.loss,0)+' W · 放熱 '+fmt(state.cooling,0)+' W · 駆動力 '+fmt(state.traction,0)+' N'
  for(const chart of charts){
    chart.value.textContent=fmt(state[chart.id]/chart.divisor)+' '+chart.unit
    chart.value.classList.toggle('danger',chart.id==='temperature'&&state.temperature>=57||chart.id==='phaseCurrent'&&state.overcurrent)
    drawChart(chart)
  }
  paintTrack()
  const rows=requirements(state,design)
  $('requirements').replaceChildren(...rows.map(row=>{
    const item=document.createElement('div');item.className='requirement'
    const line=document.createElement('div');line.className='row spread'
    const name=document.createElement('strong');name.textContent=row.name
    const measure=document.createElement('span')
    measure.textContent=fmt(row.value)+' / '+row.limit+' '+row.unit+(row.min?' 以上':' 以下')
    if(finished){measure.textContent+=' · '+(row.pass?'適合':'不適合');measure.className=row.pass?'good':'danger'}
    line.append(name,measure);item.append(line)
    if(finished&&!row.pass){const fix=document.createElement('small');fix.textContent=row.fix;item.append(fix)}
    return item
  }))
  const passed=rows.every(row=>row.pass)
  const verdict=$('verdict')
  verdict.textContent=finished?(passed?'合格':'不適合'):state.time?'計測中':'試験前'
  verdict.className=finished?(passed?'good':'danger'):''
}
function pause(){
  running=false;clearInterval(timer)
}
function advance(){
  if(finished)return
  state=step(state,design);samples.push(state)
  if(state.time>=duration){
    finished=true;pause()
    const rows=requirements(state,design),failed=rows.filter(row=>!row.pass)
    if(!failed.length)production.approve(design,state)
    log({title:failed.length?'試験結果 · 不適合':'試験結果 · 合格',
      detail:failed.length?failed.map(row=>row.name+' '+fmt(row.value)+' '+row.unit).join(' / '):
        fmt(state.distance,0)+' m · '+fmt(state.peakTemp)+' °C · '+fmt(state.energy)+' Wh'})
  }
  render()
}
function reset(){
  pause();finished=false;state=initialState();samples=[state];render()
}
$('play').onclick=()=>{
  if(running)pause()
  else{running=true;timer=setInterval(advance,75)}
  render()
}
$('step').onclick=()=>{pause();advance()}
$('reset').onclick=reset
new ResizeObserver(render).observe($('track'))
render()
