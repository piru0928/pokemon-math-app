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
  addEventListener(type,callback){this.listeners[type]=callback}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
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
  const byText=(parent,value)=>get(parent).children.find(child=>child.textContent===value)
  globalThis.document={getElementById:get,createElement:()=>new Element(),addEventListener(){},hidden:false}
  globalThis.localStorage={getItem:key=>records.get(key),setItem:(key,value)=>records.set(key,value)}
  globalThis.addEventListener=(type,fn)=>events.set(type,fn)
  globalThis.setInterval=()=>0
  globalThis.setTimeout=()=>0
  let renderFrame
  globalThis.requestAnimationFrame=fn=>{renderFrame=fn}
  globalThis.testGraphics={scene:new Scene(),draw(){},project(){return [50,50]}}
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
    const step=count=>{for(let i=0;i<count;i++)renderFrame(ms+=25)}
    const key=(type,k)=>events.get(type)({key:k,preventDefault(){},target:new Element()})
    const data=n=>JSON.parse(records.get('craft-forest-release-v1:'+n))
    assert.equal(get('slot-list').children.length,3)
    get('slot-list').children[0].click()
    assert.equal(get('chapter-title').textContent,'はじまりの島')
    get('chapter-actions').children[0].click()
    step(6)
    assert.equal(get('island').textContent,'はじまりの島')
    get('weapons').click()
    assert.equal(data(1).weapon,'staff')
    key('keydown','w')
    step(152)
    key('keyup','w')
    step(5)
    get('interact').click()
    assert.equal(get('menu-title').textContent,'にんじんの 石板')
    byText('menu-body','こたえを たしかめる').click()
    assert.deepEqual(data(1).gates,[])
    for(const label of ['2本','5本']){
      const choices=get('menu-body').children.flatMap(el=>el.children)
      choices.find(child=>child.textContent===label).click()
    }
    byText('menu-body','こたえを たしかめる').click()
    assert.deepEqual(data(1).gates,[0])
    key('keydown','w')
    step(99)
    key('keyup','w')
    step(20)
    assert.deepEqual(data(1).cleared,[])
    for(let burst=0;burst<9;burst++){get('attack').click();step(23)}
    assert.deepEqual(data(1).cleared,[0])
    assert.deepEqual(data(1).rescued,[0,1,2])
    step(50)
    assert.equal(get('chapter-kicker').textContent,'しま クリア！')
    byText('chapter-actions','おんがくの島へ しゅっぱつ').click()
    assert.equal(get('chapter-title').textContent,'おんがくの島')
    get('chapter-actions').children[0].click()
    step(6)
    assert.equal(get('island').textContent,'おんがくの島')
    get('more').click()
    byText('menu-body','せってい').click()
    byText('menu-body','タイトルへ').click()
    get('slot-list').children[1].click()
    assert.equal(get('chapter-title').textContent,'はじまりの島')
    get('chapter-actions').children[0].click()
    step(6)
    assert.equal(get('island').textContent,'はじまりの島')
    assert.equal(data(2).level,1)
    assert.equal(data(1).island,1)
    get('auto').click()
    assert.equal(data(2).automatic,true)
    get('auto').click()
    assert.equal(data(2).automatic,false)
    get('technique').click()
    assert.equal(get('menu-title').textContent,'ひっさつわざ')
    assert.ok(byText('menu-body','ハートシャワー　Lv.5').disabled)
    get('menu-close').click()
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
  } finally {hook.deregister()}
})
