import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Scene} from '../src/three.module.min.mjs'

class Element {
  children=[]
  style={}
  classList={toggle(){},add(){},remove(){}}
  dataset={}
  listeners={}
  textContent=''
  hidden=false
  captures=new Set()
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}
  setPointerCapture(id){this.captures.add(id)}
  hasPointerCapture(id){return this.captures.has(id)}
  releasePointerCapture(id){this.captures.delete(id);this.listeners.lostpointercapture?.({pointerId:id})}
  addEventListener(type,callback){this.listeners[type]=callback}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.textContent="";this.children=items}
  setAttribute(){}
  getContext(){return {clearRect(){},fillRect(){}}}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
  remove(){}
  closest(){return null}
  click(){if(!this.disabled)this.onclick?.()}
}

test('real game flow creates three slots, moves, defeats the first boss, travels and reloads a slot without WebGL',async()=>{
  const nodes=new Map(),events=new Map(),records=new Map()
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)}
  const plain=node=>typeof node==='string'?node:node===undefined?'':node.textContent+
    (node.tagName==='rt'?'':node.children.filter(child=>child?.tagName!=='rt').map(plain).join(''))
  const byText=(parent,value)=>get(parent).children.find(child=>plain(child)===value)

  const finishStory=()=>{
    let next
    while((next=byText('chapter-actions','つぎの ページ')))next.click()
  }
  const pageEvents=new Map()
  globalThis.document={getElementById:get,createElement:tagName=>Object.assign(new Element(),{tagName}),addEventListener:(type,fn)=>pageEvents.set(type,fn),hidden:false}
  globalThis.localStorage={getItem:key=>records.get(key),setItem:(key,value)=>records.set(key,value)}
  globalThis.addEventListener=(type,fn)=>events.set(type,fn)
  globalThis.setInterval=()=>0
  globalThis.setTimeout=()=>0
  let frames=[],view
  globalThis.requestAnimationFrame=fn=>{frames.push(fn)}
  globalThis.testGraphics={scene:new Scene(),draw(x,z,_dt,_title,angle,mode,actor){view={x,z,angle,mode,y:actor.position.y}},project(){return [50,50]}}
  const hook=registerHooks({load(url,context,next){
    const result=next(url,context)
    if(url.endsWith('/art.mjs')) {
      const source=Buffer.from(result.source).toString().replace('export function view(canvas) {','export function view(canvas) { return globalThis.testGraphics }\nfunction webglView(canvas) {')
      return {...result,source}
    }
    return result
  }})
  try {
    await import('../src/game.mjs')
    let ms=0
    const step=count=>{
      for(let i=0;i<count;i++){
        const queue=frames
        frames=[];ms+=25
        queue.forEach(draw=>draw(ms))
      }
    }
    const touch=(target,type,pointerId,clientX=50,clientY=50,timeStamp=ms)=>{
      get(target).listeners[type]({pointerId,clientX,clientY,timeStamp,pointerType:'touch',preventDefault(){}})
      if(type==='pointerup'||type==='pointercancel')get(target).captures.delete(pointerId)
    }
    const drag=(id,x,y)=>{
      touch('world','pointerdown',id,50,50)
      touch('world','pointermove',id,x,y,ms+185)
    }
    const key=(type,k)=>events.get(type)({key:k,preventDefault(){},target:new Element()})
    const data=n=>JSON.parse(records.get('craft-forest-release-v1:'+n))
    assert.equal(get('slot-list').children.length,3)
    records.set('craft-forest-release-v1:1',JSON.stringify({version:1,level:1,weapon:"staff",gates:[0],cleared:[],clues:[1]}))
    get('slot-list').children[0].children[0].click()
    assert.equal(plain(get('chapter-title')),'はじまりの島')
    finishStory()
    get('chapter-actions').children[0].click()
    step(6)
    assert.equal(get('island').textContent,'はじまりの島')
    assert.equal(data(1).weapon,'staff')
    assert.ok(get('chapter-detail').children.some(child=>child.tagName==='ruby'))
    drag(1,50,7)
    step(35)
    touch('world','pointerup',1)
    assert.ok(view.z>7.3,'the first locked gate stops movement even when held')
    step(5)
    get('interact').click()
    assert.equal(get('menu-title').textContent,'はなの みちしるべ')
    const order=()=>get('menu-body').children.find(child=>child.className==='order-row').children
    byText('menu-body','こたえを たしかめる').click()
    assert.equal(data(1).clues[0],0,'a wrong sequence never unlocks its gate')
    for(const [i,label] of ['めが でる','みずを やる','はなが さく'].entries()){
      const j=order().findIndex(tile=>tile.textContent===label)
      if(i!==j){order()[i].click();order()[j].click()}
    }
    byText('menu-body','こたえを たしかめる').click()
    assert.equal(get('puzzle-clear').hidden,false)
    assert.equal(data(1).clues[0],1)
    assert.deepEqual(data(1).routeGates,[])
    drag(1,50,7)
    step(134)
    touch('world','pointerup',1)
    assert.ok(view.y>1,'walking into the maze should climb the hill')
    step(5)
    get('interact').click()
    assert.equal(get('menu-title').textContent,'にんじんの 石板')
    byText('menu-body','こたえを たしかめる').click()
    assert.deepEqual(data(1).routeGates,[])
    for(const label of ['2本','5本']){
      const choices=get('menu-body').children.flatMap(el=>el.children)
      choices.find(child=>child.textContent===label).click()
    }
    byText('menu-body','こたえを たしかめる').click()
    assert.deepEqual(data(1).routeGates,[0])
    byText('chapter-actions','ボスの はなしを きく').click()
    finishStory()
    byText('chapter-actions','たいけつに すすむ').click()
    drag(1,50,7)
    step(119)
    touch('world','pointerup',1)
    step(20)
    assert.deepEqual(data(1).cleared,[])
    const battleStart=ms
    for(let frame=0;frame<180&&get('charge').value<100;frame++)step(1)
    assert.equal(get('charge').value,100,'ordinary attacks charge the gauge without input')
    step(15)
    const bossHp=get('bosshp').value
    key('keydown','q')
    step(24)
    assert.ok(get('bosshp').value>bossHp*.8,'large special damage waits for its visible impact')
    const start={...view}
    drag(7,94,50)
    step(9)
    touch('world','pointerup',7)
    assert.ok(Math.hypot(view.x-start.x,view.z-start.z)>.42,'movement resumes while the effect falls')
    step(14)
    assert.ok(get('bosshp').value<bossHp,'the falling effect applies damage')
    let warned=false
    for(let turn=0;turn<1400&&!data(1).cleared.length;turn++){
      const cue=get('bossbar').dataset.warning==='true'
      if(cue&&!warned){
        key('keydown','s')
        key('keydown',' ')
        step(15)
        key('keyup','s')
        key('keydown','w')
        step(8)
        key('keyup','w')
      }else if(!cue&&get('charge').value===100)key('keydown','q')
      warned=cue
      step(4)
    }
    const battleSeconds=(ms-battleStart)/1000
    assert.ok(battleSeconds<45,'devastating specials shorten the battle')
    console.info('First boss, simulated combat:',battleSeconds.toFixed(1),'seconds')
    assert.deepEqual(data(1).cleared,[0])
    assert.deepEqual(data(1).rescued,[0,1,2])
    step(65)
    assert.equal(get('chapter-kicker').textContent,'しま クリア！')
    finishStory()
    step(20)
    byText('chapter-actions','⛵ おんがくの島へ しゅっぱつ').click()
    assert.equal(plain(get('chapter-title')),'おんがくの島')
    finishStory()
    get('chapter-actions').children[0].click()
    step(6)
    assert.equal(get('island').textContent,'おんがくの島')
    get('more').click()
    get('menu-body').children[0].children.find(child=>plain(child)==='せってい').click()
    byText('menu-body','タイトルへ').click()
    byText('menu-body','ほぞんして もどる').click()
    const reentry={...data(1),island:0}
    records.set('craft-forest-release-v1:1',JSON.stringify(reentry))
    get('slot-list').children[0].children[0].click()
    assert.deepEqual(data(1).cleared,[0])
    assert.equal(data(1).clues[0],0)
    assert.ok(!data(1).routeGates.includes(0))
    finishStory()
    get('chapter-actions').children[0].click()
    get('more').click()
    get('menu-body').children[0].children.find(child=>plain(child)==='せってい').click()
    byText('menu-body','タイトルへ').click()
    byText('menu-body','ほぞんして もどる').click()
    get('slot-list').children[1].children[0].click()
    assert.equal(plain(get('chapter-title')),'はじまりの島')
    finishStory()
    get('chapter-actions').children[0].click()
    step(6)
    assert.equal(get('island').textContent,'はじまりの島')
    assert.equal(data(2).level,1)
    assert.equal(data(1).island,0)
    key('keydown','a')
    step(52)
    key('keyup','a')
    get('interact').click()
    step(6)
    assert.equal(get('island').textContent,'おうちの なか')
    key('keydown','s')
    step(15)
    key('keyup','s')
    get('interact').click()
    step(6)
    assert.equal(get('island').textContent,'はじまりの島')

    drag(16,94,50)
    step(18)
    touch('world','pointerup',16)
    drag(16,50,7)
    step(16)
    touch('world','pointerup',16)
    step(3)
    get('interact').click()
    step(16)
    assert.equal(data(2).bag[0],3,'a visible tree grants wood')

    // Independent pointer IDs, hold-to-move with an action, and recovery on cancel.
    drag(11,94,50)
    touch('world','pointerdown',12,5,50)
    touch('world','pointerup',12)
    step(4)
    const beforeRoll=view.x
    key('keydown',' ')
    step(17)
    assert.ok(view.x>beforeRoll+2,'held stick and dodge should move right')
    touch('world','pointerdown',13,60,70)
    touch('world','pointermove',13,106,70)
    assert.equal(get('world').captures.has(13),false,'extra field touches do not change the camera')
    touch('world','pointercancel',11)
    const stoppedX=view.x
    step(6)
    assert.equal(view.x,stoppedX,'cancelled joystick cannot keep moving')
    drag(25,94,50)
    events.get('blur')()
    assert.equal(get('world').captures.size,0)
    step(2)
    assert.equal(view.x,stoppedX,'losing focus releases movement')
    key('keydown','s')
    step(10)
    key('keyup','s')
    const beforeFlick=view.x
    touch('world','pointerdown',26,50,50)
    touch('world','pointermove',26,117,50,ms+75)
    touch('world','pointerup',26,117,50,ms+110)
    step(14)
    assert.ok(view.x>beforeFlick+2.4,'a quick release triggers a roll')
    touch('world','pointerdown',31,50,50)
    touch('world','pointermove',31,50,117,ms+70)
    step(9)
    const held=view.z
    touch('world','pointerup',31,50,117,ms)
    step(8)
    assert.equal(view.z,held,'a held drag walks and never rolls on release')
    let prevented=0
    const browserScroll=menu=>pageEvents.get('touchmove')({
      cancelable:true,target:{closest:()=>menu?get('menu'):null},preventDefault(){prevented++}
    })
    browserScroll(false)
    browserScroll(true)
    assert.equal(prevented,1,'game swipes block page scroll while menus allow it')
  } finally {hook.deregister()}
})
