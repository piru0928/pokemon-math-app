import {criteria,defaultLine,defaultRequirements,equipment,evaluateLine,evaluateWork,inspect,inspections,stations,workTarget} from './production-model.mjs'

const $=id=>document.getElementById(id)
const names=['設計検証','製造要件','ライン設計','1台目組立','出荷検査']
const fixed=(value,digits=1)=>Number.isFinite(value)?value.toFixed(digits):'—'

function node(tag,text,className){
  const element=document.createElement(tag)
  if(text!==undefined)element.textContent=text
  if(className)element.className=className
  return element
}
function button(text,callback,{primary=false,disabled=false}={}){
  const element=node('button',text,primary?'primary':undefined)
  element.type='button';element.disabled=disabled;element.onclick=callback
  return element
}
function panel(title){
  const element=node('section',undefined,'panel')
  element.append(node('h2',title))
  return element
}
function select(label,options,value,onChange){
  const wrapper=node('label',label,'production-input')
  const input=node('select')
  for(const [id,text] of options)input.add(new Option(text,id))
  input.value=value
  input.onchange=()=>onChange(input.value)
  wrapper.append(input)
  return wrapper
}

export function mountProduction({read,save,pause,log}){
  const host=$('production'),nav=$('phases')
  let data=read('production',null)
  let phase=data?.phase??0
  if(!data?.snapshot)phase=0
  function store(){
    if(data){data.phase=phase;save('production',data)}
  }
  function unlocked(index){
    if(index===0)return true
    if(!data)return false
    if(index===1)return true
    if(index===2)return data.requirementsAccepted
    if(index===3)return data.lineOn
    return data.work.length===stations.length
  }
  function go(index){
    if(!unlocked(index))return
    if(index)pause()
    phase=index;store();render()
  }
  function approve(design,state){
    const previous=data?.snapshot?.design
    if(!previous||Object.keys(design).some(key=>previous[key]!==design[key])){
      data={snapshot:null,requirements:{...defaultRequirements},requirementsAccepted:false,
        line:defaultLine(),lineOn:false,work:[],inspections:[]}
    }
    data.snapshot={design:{...design},measured:{
      distance:state.distance,peakTemp:state.peakTemp,peakCurrent:state.peakCurrent,
      commandVoltage:state.peakCommandVoltage,energy:state.energy,power:state.peakPower
    }}
    store();render()
  }
  function resetBuild(){
    data.work=[];data.inspections=[]
  }
  function updateRequirements(key,value){
    data.requirements[key]=value
    data.requirementsAccepted=false;data.lineOn=false;resetBuild()
    store();render()
  }
  function updateLine(){
    data.lineOn=false;resetBuild()
    store();render()
  }

  function specifications(){
    const {design,measured}=data.snapshot
    const details=panel('引き継いだ合格設計')
    const metrics=node('dl',undefined,'production-specs')
    for(const [label,value] of [
      ['最大指令電圧（推定）',fixed(measured.commandVoltage)+' V'],['減速比',design.ratio+':1'],
      ['冷却流量',design.flow+' L/min'],['速度制御ゲイン',String(design.gain)],
      ['最高温度',fixed(measured.peakTemp)+' °C'],['最大電流',fixed(measured.peakCurrent)+' A'],
      ['ピーク消費電力',fixed(measured.power/1000,2)+' kW'],['消費エネルギー',fixed(measured.energy)+' Wh']
    ])metrics.append(node('dt',label),node('dd',value))
    details.append(metrics)
    return details
  }
  function requirementsPage(){
    const section=panel('製造要件')
    const config=data.requirements
    const change=key=>value=>updateRequirements(key,key==='priority'?value:Number(value))
    const fields=node('div',undefined,'production-options')
    fields.append(
      select('品質マージン',[[2,'2%'],[4,'4%'],[8,'8%'],[12,'12%']],config.margin,change('margin')),
      select('重点管理',[['thermal','熱界面と冷却'],['electrical','締結・絶縁と通電']],config.priority,change('priority')),
      select('目標タクト',[[45,'45 秒'],[55,'55 秒'],[65,'65 秒']],config.takt,change('takt')),
      select('予算上限',[[75,'75 pt'],[98,'98 pt'],[120,'120 pt']],config.budget,change('budget'))
    )
    const c=criteria(data.snapshot,config)
    section.append(fields,node('p','締結工具 '+c.torque+' 目盛 · 熱界面管理 '+c.interface+' 目盛'),
      node('p','絶縁 '+fixed(c.insulation,2)+' MΩ 以上 · 出荷温度 '+c.thermal+' °C 以下 · 設計電流 '+fixed(c.current)+' A 以下','hint'),
      button('製造要件を確定',()=>{
        data.requirementsAccepted=true
        go(2)
      },{primary:true}))
    return section
  }
  function linePage(){
    const section=panel('ライン設計')
    const {line,requirements}=data
    const result=evaluateLine(line,requirements)
    section.append(node('p','受入を先頭、検査を最後に置きます。中間工程は前後を調整できます。','hint'))
    const summary=node('div',undefined,'production-options')
    for(const [title,value,valid] of [
      ['タクト',result.bottleneck.time+' / '+requirements.takt+' 秒',result.bottleneck.time<=requirements.takt],
      ['設備予算',result.cost+' / '+requirements.budget+' pt',result.cost<=requirements.budget],
      ['推定ばらつき率',fixed(result.risk)+'%',true]
    ]){
      const item=node('div',undefined,'metric')
      item.append(node('span',title),node('strong',value,valid?'good':'danger'));summary.append(item)
    }
    section.append(summary)
    for(const [index,row] of result.rows.entries()){
      const station=node('article',undefined,'station')
      const heading=node('div',undefined,'row spread')
      heading.append(node('h3',stations[row.id].name+(row.time===result.bottleneck.time?' · ボトルネック':'')))
      const move=node('div',undefined,'row')
      for(const [delta,text] of [[-1,'↑ 前へ'],[1,'↓ 後へ']]){
        const next=index+delta
        move.append(button(text,()=>{
          ;[line.order[index],line.order[next]]=[line.order[next],line.order[index]]
          updateLine()
        },{disabled:next<0||next>=stations.length}))
      }
      const bar=node('progress');bar.max=Math.max(85,result.bottleneck.time);bar.value=row.time
      bar.setAttribute('aria-label',stations[row.id].name+' '+row.time+'秒')
      heading.append(move)
      station.append(heading,bar,node('small',row.time+' 秒 / '+row.cost+' pt'),
        select('設備・検査レベル',equipment.map((e,id)=>[id,e.name]),line.levels[row.id],value=>{
          line.levels[row.id]=Number(value);updateLine()
        }))
      section.append(station)
    }
    if(!result.sequence)section.append(node('p','受入と工程内検査の位置を確認してください。','danger'))
    section.append(button('ラインオン · 1台目を組み立てる',()=>{
      data.lineOn=true;resetBuild();go(3)
      log({title:'ラインオン',detail:result.bottleneck.time+' 秒 · '+result.cost+' pt'})
    },{primary:true,disabled:!result.pass}))
    return section
  }

  function assemblyPage(){
    const section=panel('1台目組立')
    const current=data.work.length
    const done=node('ol',undefined,'production-list')
    for(const work of data.work)done.append(node('li',stations[work.id].name+' · '+work.status))
    section.append(done)
    if(current===stations.length){
      section.append(button('出荷検査へ',()=>go(4),{primary:true}))
      section.append(button('1台目を組み直す',()=>{resetBuild();store();render()}))
      return section
    }
    const id=data.line.order[current],level=data.line.levels[id],{target,tolerance}=workTarget(id,data.snapshot,data.requirements,level)
    section.append(node('h3',(current+1)+' / 4 · '+stations[id].operation),
      node('p','目安 '+target+' 目盛 · 許容 ±'+tolerance+' · '+equipment[level].name,'hint'))
    const label=node('label','作業値 ','production-input'),slider=node('input'),output=node('output','40')
    slider.type='range';slider.min='20';slider.max='85';slider.value='40'
    slider.oninput=()=>{output.textContent=slider.value}
    label.append(slider,output);section.append(label)
    const lock=node('input');lock.type='checkbox'
    if(id===2){
      const label=node('label',' コネクタのロックを確認した')
      label.prepend(lock);section.append(label)
    }
    const actions=node('div',undefined,'row')
    actions.append(button('作業を確定して次工程へ',()=>{
      const work=evaluateWork(id,Number(slider.value),lock.checked,data.snapshot,data.requirements,level)
      data.work.push(work);store();render()
    },{primary:true}))
    section.append(actions)
    return section
  }
  function inspectionPage(){
    const section=panel('出荷検査')
    const complete=data.inspections.length===inspections.length
    const pass=complete&&data.inspections.every(test=>test.passed)
    const list=node('ol',undefined,'production-list')
    for(const [i,name] of inspections.entries()){
      const test=data.inspections[i]
      const row=node('li')
      row.append(node('strong',name+' · '+(test?(test.passed?'合格':'NG'):'未実施'),test?(test.passed?'good':'danger'):''))
      if(test)row.append(node('p',test.result+' · '+test.cause,'hint'))
      list.append(row)
    }
    section.append(list)
    if(!complete){
      section.append(button('検査する · '+inspections[data.inspections.length],()=>{
        data.inspections.push(inspect(data.inspections.length,data.snapshot,data.requirements,data.work))
        if(data.inspections.length===inspections.length){
          const failed=data.inspections.filter(test=>!test.passed)
          log({title:failed.length?'出荷検査 · NG':'出荷合格',detail:failed.length?
            failed.map(test=>inspections[test.id]+' · '+test.cause).join(' / '):'1台目の全4項目が適合'})
        }
        store();render()
      },{primary:true}))
    }else{
      section.append(node('h3',pass?'出荷合格 · 1台目完成':'出荷保留 · NG項目を見直す',pass?'good':'danger'))
      if(pass)section.append(node('p','次フェーズ · 出荷エンドロール／市場調査（今後追加）','hint'))
    }
    if(!pass){
      const actions=node('div',undefined,'row')
      actions.append(button('1台目を組み直す',()=>{resetBuild();go(3)}),
        button('ライン設計へ',()=>go(2)),button('製造要件へ',()=>go(1)),button('設計検証へ',()=>go(0)))
      section.append(actions)
    }
    return section
  }
  function render(){
    $('design-left').hidden=phase!==0
    $('design-center').hidden=phase!==0
    host.hidden=phase===0
    nav.replaceChildren(...names.map((name,index)=>{
      const link=button((index+1)+'. '+name,()=>go(index),{disabled:!unlocked(index),primary:phase===index})
      if(phase===index)link.setAttribute('aria-current','step')
      return link
    }))
    if(!phase)return
    const pages=[requirementsPage,linePage,assemblyPage,inspectionPage]
    host.replaceChildren(specifications(),pages[phase-1]())
  }
  render()
  return {approve}
}
