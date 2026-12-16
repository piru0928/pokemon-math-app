import {cases,evaluateField,parts,selectCase} from './field-model.mjs'
import {equipment,stations} from './production-model.mjs'

function node(tag,text,className){
  const item=document.createElement(tag)
  if(text!==undefined)item.textContent=text
  if(className)item.className=className
  return item
}
function button(text,onClick,primary=false){
  const item=node('button',text,primary?'primary':undefined)
  item.type='button';item.onclick=onClick
  return item
}
const title='裏ステージ：市場不具合対応と信頼回復'
const steps=['A 市場報告','B 分解調査','C 原因究明','D 対策立案','E 効果確認','F 信頼回復']

export function makeStory({read,save,sound,refresh,go,log}){
  let record=read('story',null),view=null,timer=0,chapter=0,paused=false,fast=false,runningTest=false
  const persist=()=>save('story',record)
  function leave(){
    clearTimeout(timer);view=null;runningTest=false
  }
  function capture(production){
    if(production?.inspections?.length!==4||production.inspections.some(item=>!item.passed))return false
    const source=JSON.stringify([production.snapshot,production.line,production.work,production.inspections])
    if(record?.source===source)return false
    const shipment=JSON.parse(JSON.stringify(production))
    record={source,shipment,kind:selectCase(shipment),clearedAt:new Date().toISOString(),frontSeen:false,
      step:0,observed:[],measures:[],result:null,recovered:false}
    persist()
    return true
  }
  function open(which){
    if(!record)return
    clearTimeout(timer);sound.unlock()
    runningTest=false;view=which;chapter=0;paused=false;fast=matchMedia('(prefers-reduced-motion: reduce)').matches
    if(which!=='field')sound.play('story')
    refresh()
  }
  function restart(){
    Object.assign(record,{step:0,observed:[],measures:[],result:null,recovered:false,feedback:''})
    persist();open('field')
  }
  function advance(step){
    record.step=step;record.feedback='';persist();refresh()
  }
  function actions(section){
    const row=node('div',undefined,'row')
    row.append(button('設計検証へ',()=>go(0)),button('ライン設計へ',()=>go(2)),button('出荷エンドロールを再視聴',()=>open('front')))
    if(record.frontSeen)row.append(button('裏ステージを再挑戦',restart))
    section.append(row)
  }
  function endRoll(section,recovery){
    const {shipment}=record,{design,measured}=shipment.snapshot
    const memo=String(read('memo','')).split('\n').map(line=>line.trim()).filter(Boolean).slice(0,3).join(' / ').slice(0,220)
    const cards=recovery?[
      ['現場から届いた一報',cases[record.kind].symptom],
      ['分解で見つけた手がかり',cases[record.kind].evidence],
      ['対策を機体と工程へ',cases[record.kind].design+'。'+cases[record.kind].process+'。'],
      ['信頼を取り戻した日','負荷と耐久の再試験を通過。現場は、次の坂へ向かいました。'+(record.planMemo?' 対策メモ「'+record.planMemo+'」':'')]
    ]:[
      ['一つひとつの数値が、1台になる','指令電圧 '+measured.commandVoltage.toFixed(1)+' V · ギア比 '+design.ratio+':1 · 冷却 '+design.flow+' L/min · 制御ゲイン '+design.gain],
      ['作る方法を決めた日',shipment.line.order.map(id=>stations[id].name+' / '+equipment[shipment.line.levels[id]].name).join(' · ')],
      ['1台目を送り出す',shipment.work.map(item=>stations[item.id].name+' '+item.status).join(' · ')+'。出荷検査は全4項目合格。'],
      ['ノートから現場へ',memo?'欄外メモ「'+memo+'」':'力学、熱、電気の式を、工程と試験で確かめました。1台目が工場を離れ、現場へ向かいます。']
    ]
    const done=chapter>=cards.length
    if(done&&!recovery&&!record.frontSeen){record.frontSeen=true;persist()}
    if(!done){
      const card=node('article',undefined,'story-card')
      card.append(node('h3',cards[chapter][0]),node('p',cards[chapter][1]))
      section.append(card)
      const controls=node('div',undefined,'row')
      controls.append(button(paused?'再生':'一時停止',()=>{paused=!paused;refresh()}),
        button(fast?'通常速度':'早送り ×4',()=>{fast=!fast;refresh()}),
        button('スキップ',()=>{chapter=cards.length;refresh()}))
      section.append(controls)
      if(!paused)timer=setTimeout(()=>{chapter++;sound.play(chapter===cards.length?'complete':'story');refresh()},fast?1100:4400)
    }else{
      section.append(node('h3',recovery?'信頼回復 · 現場運転再開':'表ステージ クリア · 1台目出荷','good'))
      if(!recovery)section.append(button(title,()=>open('field'),true),button('もう一度見る',()=>open('front')))
      else section.append(button('もう一度見る',()=>open('recovery')))
      actions(section)
    }
  }
  function field(section){
    const scenario=cases[record.kind],index=record.step
    section.append(node('p',(steps[index]??steps.at(-1))+' / '+(index+1)+'–6','story-step'))
    if(index===0){
      section.append(node('h3',scenario.name),node('p',scenario.symptom),
        node('p','出荷記録と返却機を照合し、どの部位で現象が起きたかを調べます。','hint'),
        button('返却機を分解する',()=>advance(1),true))
    }
    if(index===1){
      for(const [id,name] of parts.entries()){
        const item=node('article',undefined,'station')
        if(record.observed.includes(id))item.append(node('h3',name),node('p',id===scenario.part?scenario.evidence:'この部位に局所的な異常は見られません。'))
        else item.append(button(name+'を観察',()=>{record.observed.push(id);persist();refresh()}))
        section.append(item)
      }
      const next=button('観察結果から原因を切り分ける',()=>advance(2),true)
      next.disabled=record.observed.length<parts.length;section.append(next)
    }
    if(index===2){
      section.append(node('p',scenario.formula,'formula'),node('p',scenario.evidence))
      for(const [kind,test] of Object.entries(cases)){
        section.append(button(test.direct+' ／ '+test.background,()=>{
          if(kind===record.kind)advance(3)
          else{record.feedback='この仮説であれば '+parts[test.part]+' に異常が出ます。分解時に見つかった痕跡と照合してください。';persist();refresh()}
        }))
      }
      if(record.feedback)section.append(node('p',record.feedback,'danger'))
      section.append(button('分解記録へ戻る',()=>advance(1)))
    }
    if(index===3){
      section.append(node('p',scenario.direct+' ／ '+scenario.background),node('p','追加タクト上限12秒、追加予算24pt。'))
      for(const [id,label,tradeoff] of [
        ['design',scenario.design,'設計費 +12pt・確認 +2秒'],
        ['process',scenario.process,'治具・工程費 +9pt・タクト +6秒'],
        ['screen','全数に追加の選別検査','検査費 +5pt・タクト +9秒。異常を検出するが再発は抑えない']
      ]){
        const row=node('label',undefined,'story-option'),check=node('input')
        check.type='checkbox';check.checked=record.measures.includes(id)
        check.onchange=()=>{
          record.measures=check.checked?[...record.measures,id]:record.measures.filter(value=>value!==id)
          persist();refresh()
        }
        row.append(check,node('span',label),node('small',tradeoff));section.append(row)
      }
      const evaluation=evaluateField(record.shipment,record.kind,record.measures)
      section.append(node('p','追加 '+evaluation.time+' 秒 / '+evaluation.cost+' pt','good'))
      const memo=String(read('memo','')).trim()
      if(memo)section.append(node('blockquote',memo.slice(0,220)))
      section.append(button('対策を適用して再試験へ',()=>{record.result=null;record.planMemo=memo.slice(0,220);advance(4)},true))
    }
    if(index===4){
      section.append(node('p','市場条件を再現した負荷試験と、耐久後の再測定を行います。'))
      if(!record.result){
        const run=button(runningTest?'勾配・熱負荷・振動を確認中…':'負荷・耐久テストを実行',()=>{
          sound.unlock();runningTest=true;refresh()
        },true)
        run.disabled=runningTest
        section.append(run)
        if(runningTest)timer=setTimeout(()=>{
          runningTest=false
          record.result=evaluateField(record.shipment,record.kind,record.measures)
          sound.play(record.result.rows.every(row=>row.pass)?'pass':'fail');persist();refresh()
        },1050)
      }
      else{
        for(const row of record.result.rows)section.append(node('p',row.name+' · '+(row.pass?'適合':'NG')+' · '+row.value,row.pass?'good':'danger'))
        if(record.result.rows.every(row=>row.pass)){
          section.append(button('信頼回復エンドロールへ',()=>{
            record.step=5;record.recovered=true;persist()
            log({title:'市場対策 · 効果確認合格',detail:scenario.name})
            open('recovery')
          },true))
        }
      }
      if(!runningTest)section.append(button('対策を選び直す',()=>advance(3)))
    }
    if(index===5){
      section.append(button('信頼回復エンドロールを再視聴',()=>open('recovery'),true))
      actions(section)
    }
  }

  return {
    get active(){return view!==null},get available(){return !!record},get unlocked(){return !!record?.frontSeen},
    leave,capture,open,
    render(){
      clearTimeout(timer)
      const section=node('section',undefined,'panel story-panel')
      section.append(node('h2',view==='front'?'出荷エンドロール':view==='recovery'?'信頼回復エンドロール':title))
      if(view==='field')field(section)
      else endRoll(section,view==='recovery')
      return section
    }
  }
}
