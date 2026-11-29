import {test} from 'node:test'
import assert from 'node:assert/strict'
import {islands,friends,skills,materials,recipes,slots,pets,seasonAt,rollVoyage,deposit,gainXP,defeat,MAX_HP,awardEgg,walkEggs,claim,collectionEntries,discoveries,record} from '../src/world.mjs'
import {fresh,load,save,decode} from '../src/save.mjs'
import * as art from '../src/art.mjs'
import * as three from '../src/three.module.min.mjs'

test('campaign data gives every one of the 16 friends exactly one rescue island',()=>{
  assert.equal(islands.length,6)
  assert.deepEqual(islands.flatMap(i=>i.rescue).sort((a,b)=>a-b),friends.map((_,i)=>i))
  assert.equal(new Set(islands.map(i=>i.treasure)).size,6)
  assert.equal(new Set(islands.map(i=>i.puzzle)).size,3)
})
test('combat data contains five separately identified skills with ordered levels',()=>{
  assert.deepEqual(skills.map(s=>s.level),[1,5,10,15,20])
  assert.equal(new Set(skills.map(s=>s.effect)).size,5)
  assert.ok(skills.some(s=>s.heal)&&skills.some(s=>s.slow))
})
test('crafting covers the six materials and appearance slots are distinct',()=>{
  assert.deepEqual(recipes.filter(r=>r.kind==='gear').map(r=>r.material),materials.map((_,i)=>i))
  assert.equal(new Set(slots).size,6)
})
test('defeat restores HP and MP and preserves rewards and equipment',()=>{
  const s=fresh()
  Object.assign(s,{hp:0,mp:0,level:20,gear:4,party:[0],charge:64})
  deposit(s,0,1500)
  defeat(s)
  assert.deepEqual([s.hp,s.mp,s.level,s.gear,s.party,s.charge,s.bag[0]],[MAX_HP(20),100,20,4,[0],0,999])
  deposit(s,0,-3000)
  assert.equal(s.bag[0],0)
})
test('XP is capped at level 100',()=>{
  const s=fresh()
  gainXP(s,9999999)
  assert.deepEqual([s.level,s.xp,s.hp],[100,0,MAX_HP(100)])
})
test('egg hatches once from distance and goes into the independent pet slot',()=>{
  const s=fresh()
  awardEgg(s,6);awardEgg(s,6)
  assert.equal(walkEggs(s,59),0)
  assert.equal(walkEggs(s,1),1)
  awardEgg(s,6)
  assert.equal(s.eggs.length,0)
  assert.deepEqual(s.pets,[{id:6,level:1,xp:0}])
  assert.equal(s.activePet,6)
  assert.deepEqual(s.party,[])
})
test('season boundaries and voyage draws cover their full ranges',()=>{
  assert.deepEqual([0,2,5,8,11].map(m=>seasonAt(new Date(2026,m,15)).name),['ふゆ','はる','なつ','あき','ふゆ'])
  assert.deepEqual(rollVoyage(()=>0),{island:0,variant:0,prize:0})
  assert.deepEqual(rollVoyage(()=>.9999),{island:5,variant:2,prize:5})
})
test('collection rewards require real discoveries and cannot be claimed twice',()=>{
  const s=fresh()
  record(s,'unknown')
  assert.equal(discoveries(s),0)
  assert.equal(claim(s,25),false)
  for(const [id] of collectionEntries){record(s,id);record(s,id)}
  assert.equal(discoveries(s),collectionEntries.length)
  assert.equal(collectionEntries.filter(([id])=>id.startsWith('pet:')).length,pets.length)
  for(const percent of [25,50,75,100]){
    assert.equal(claim(s,percent),true)
    assert.equal(claim(s,percent),false)
  }
  assert.equal(s.bells,1250)
})
test('three save slots stay isolated and the backup survives a corrupt primary',()=>{
  const map=new Map()
  const store={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)}
  const s=fresh()
  s.bells=12
  assert.ok(save(store,1,s))
  s.bells=54
  assert.ok(save(store,2,s))
  assert.ok(save(store,1,s))
  map.set('craft-forest-release-v1:1','{broken')
  assert.equal(load(store,1).bells,12)
  assert.equal(load(store,2).bells,54)
  assert.equal(load(store,3),null)
})
test('invalid persisted state does not activate locked content',()=>{
  const s=decode(JSON.stringify({version:1,level:1,skill:4,island:5,party:[4],bag:[4000]}))
  assert.deepEqual([s.skill,s.island,s.party,s.bag[0]],[0,0,[],999])
  assert.equal(decode('{"version":9,"level":1}'),null)
})
test('all scene and character meshes can be constructed, animated and removed',()=>{
  const scene=new three.Scene()
  for(const [i,island] of islands.entries()){
    for(const mode of ['title','island','hidden','deep']){
      const area=art.terrain(scene,island,i,mode,seasonAt())
      const animateButterfly=art.butterfly(area,0,0,0)
      animateButterfly(1.8)
      art.remove(area)
    }
  }
  for(const [i,[,kind,coat]] of [...friends,['','hero',0xd2a7d1],['','octopus',0xf08aaa]].entries()){
    const model=art.character(scene,{kind,coat,variant:i,boss:i%2===0})
    for(const action of ['roll','swim','special','song','staff','sword'])art.animate(model,1.3,true,action,.5)
    assert.ok(model.root.children.length)
    art.remove(model.root)
  }
  assert.equal(scene.children.length,0)
})
test('rotated boss warnings match the geometry used for damage',async()=>{
  const {insideAttack}=await import('../src/world.mjs')
  const beam={x:2,z:2,angle:Math.PI/2,length:10,radius:1}
  assert.ok(insideAttack(beam,6,2))
  assert.ok(!insideAttack(beam,2,4))
  assert.ok(!insideAttack(beam,8,2))
  assert.ok(insideAttack({x:1,z:2,radius:2},2,3))
})
