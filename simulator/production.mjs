import {makeStory} from './story.mjs?v=4'
import {makeChassis,tuneSlider} from './assembly-visual.mjs?v=3'
import {criteria,defaultLine,defaultRequirements,equipment,evaluateLine,evaluateWork,inspect,inspections,stations,workTarget} from './production-model.mjs?v=3'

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

export function mountProduction({read,save,pause,log,sound}){
  const host=$('production'),nav=$('phases')
  let data=read('production',null)
  let phase=data?.phase??0
  let fitted=-1,inspectionTimer=0,scanning=false,fault=null,celebrate=false
  if(!data?.snapshot)phase=0
  const story=makeStory({read,save,sound,refresh:render,go,log})
  story.capture(data)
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
  function stopScan(){
    clearTimeout(inspectionTimer)
    inspectionTimer=0;scanning=false
  }
  function go(index){
    if(!unlocked(index))return
    story.leave()
    if(index!==phase){
      stopScan()
      document.querySelectorAll('.parameter.cause-highlight').forEach(element=>element.classList.remove('cause-highlight'))
    }
    if(index)pause()
    phase=index;store();render()
  }
  function approve(design,state){
    const previous=data?.snapshot?.design
    stopScan()
    fault=null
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
    stopScan();fitted=-1;celebrate=false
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
      station.id='production-station-'+row.id
      if(fault?.source==='assembly'&&fault.stationId===row.id){
        station.classList.add('cause-highlight')
        station.append(node('p','NGに関係する工程','danger'))
      }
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
    section.append(makeChassis(data.work,{fitted,selected:fault?.source==='assembly'?fault.stationId:-1}))
    fitted=-1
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
    if(level>0)section.append(node('small',level===2?'記録付き治具 · 緑帯の中央に合わせると作業値を固定できます。':'専用治具 · 広がった緑帯が合わせ込みの目安です。','guide-tip'))
    const label=node('label','作業値 ','production-input'),slider=node('input'),output=node('output','40')
    slider.type='range';slider.min='20';slider.max='85';slider.value='40'
    const readout=node('span',undefined,'range-readout')
    tuneSlider({slider,output,readout,target,tolerance,sound})
    label.append(slider,output,readout);section.append(label)
    const lock=node('input');lock.type='checkbox'
    if(id===2){
      const label=node('label',' コネクタのロックを確認した')
      label.prepend(lock);section.append(label)
    }
    const actions=node('div',undefined,'row')
    actions.append(button('作業を確定して次工程へ',()=>{
      const work=evaluateWork(id,Number(slider.value),lock.checked,data.snapshot,data.requirements,level)
      sound.unlock();sound.play('fitted')
      fitted=id;data.work.push(work);store();render()
    },{primary:true}))
    section.append(actions)
    return section
  }
  function scanNext(){
    inspectionTimer=setTimeout(()=>{
      if(!scanning||phase!==4)return
      const test=inspect(data.inspections.length,data.snapshot,data.requirements,data.work)
      data.inspections.push(test)
      const complete=data.inspections.length===inspections.length
      sound.play(test.passed?'pass':'fail')
      if(complete){
        scanning=false
        const failed=data.inspections.filter(result=>!result.passed)
        celebrate=!failed.length
        if(celebrate)sound.play('complete')
        log({title:failed.length?'出荷検査 · NG':'出荷合格',detail:failed.length?
          failed.map(result=>inspections[result.id]+' · '+result.cause).join(' / '):'1台目の全4項目が適合'})
      }
      store()
      const openEnding=complete&&celebrate&&story.capture(data)
      render()
      if(openEnding)inspectionTimer=setTimeout(()=>{if(phase===4&&!story.active)story.open('front')},1000)
      else if(!complete)scanNext()
    },650)
  }
  function focusFault(test){
    fault=test
    if(test.source==='design'){
      go(0)
      const input=$(test.parameter)
      input.closest('.parameter').classList.add('cause-highlight')
      input.focus()
    }else{
      go(2)
      $('production-station-'+test.stationId)?.scrollIntoView({block:'nearest'})
    }
  }
  function inspectionPage(){
    const section=panel('出荷検査')
    const complete=data.inspections.length===inspections.length
    const pass=complete&&data.inspections.every(test=>test.passed)
    const scanIndex=data.inspections.length
    const reports=data.inspections.map((test,index)=>test.stationId===undefined?
      inspect(index,data.snapshot,data.requirements,data.work):test)
    const selected=reports.find(test=>!test.passed)?.stationId
    section.append(makeChassis(data.work,{selected,scanning}))
    const list=node('ol',undefined,'production-list inspection-list')
    list.setAttribute('aria-label','検査結果')
    if(pass&&celebrate)list.classList.add('all-pass')
    for(const [i,name] of inspections.entries()){
      const test=reports[i]
      const active=scanning&&scanIndex===i
      const row=node('li',undefined,test?(test.passed?'pass':'fail'):active?'scanning':'')
      row.style.setProperty('--lamp-delay',i*105+'ms')
      row.setAttribute('aria-current',active?'step':'false')
      const lamp=node('span',undefined,'inspection-lamp')
      lamp.setAttribute('aria-hidden','true')
      const detail=node('div')
      detail.append(node('strong',name+' · '+(test?(test.passed?'合格':'NG'):active?'走査中…':'未実施')))
      if(test){
        detail.append(node('p',test.result+' · '+test.cause,'hint'))
        if(!test.passed){
          detail.append(node('p','関連要素 · '+(test.source==='design'?
            ({ratio:'減速比',current:'インバータ電流定格',flow:'冷却流量'}[test.parameter]):stations[test.stationId].name),'cause-name'))
          detail.append(button(test.source==='design'?'関連する設計値へ':'関連するライン工程へ',()=>focusFault(test)))
        }
      }
      row.append(lamp,detail);list.append(row)
    }
    const status=node('p',scanning?inspections[scanIndex]+'を走査中…':pass?'出荷合格 · 1台目完成':
      complete?'出荷保留 · NG項目を見直す':'検査待ち','scan-status')
    status.setAttribute('role','status')
    if(pass)status.classList.add('shipment-badge')
    if(pass&&celebrate)status.classList.add('shipment-confirm')
    section.append(list,status)
    if(!complete){
      section.append(button(scanning?'検査を実行中…':scanIndex?'残りの検査を再開':'出荷検査を開始',()=>{
        if(scanning)return
        sound.unlock();scanning=true;render();scanNext()
      },{primary:true,disabled:scanning}))
    }
    if(pass)section.append(button('出荷エンドロールを見る',()=>story.open('front'),{primary:true}))
    if(!pass&&!scanning){
      const actions=node('div',undefined,'row')
      actions.append(button('1台目を組み直す',()=>{resetBuild();go(3)}),
        button('ライン設計へ',()=>go(2)),button('製造要件へ',()=>go(1)),button('設計検証へ',()=>go(0)))
      section.append(actions)
    }
    celebrate=false
    return section
  }
  function render(){
    $('design-left').hidden=phase!==0||story.active
    $('design-center').hidden=phase!==0||story.active
    host.hidden=phase===0&&!story.active
    nav.replaceChildren(...names.map((name,index)=>{
      const link=button((index+1)+'. '+name,()=>go(index),{disabled:!unlocked(index),primary:phase===index&&!story.active})
      if(phase===index&&!story.active)link.setAttribute('aria-current','step')
      return link
    }))
    if(story.available)nav.append(button('出荷エンドロール',()=>{pause();story.open('front')}))
    if(story.unlocked)nav.append(button('裏ステージ',()=>{pause();story.open('field')}))
    if(story.active){host.replaceChildren(story.render());return}
    if(!phase)return
    const pages=[requirementsPage,linePage,assemblyPage,inspectionPage]
    host.replaceChildren(specifications(),pages[phase-1]())
  }
  render()
  return {approve}
}
