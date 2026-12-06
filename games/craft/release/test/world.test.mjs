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
test('defeat restores HP and preserves rewards and equipment',()=>{
  const s=fresh()
  Object.assign(s,{hp:0,level:20,gear:4,party:[0],charge:64})
  deposit(s,0,1500)
  defeat(s)
  assert.deepEqual([s.hp,s.level,s.gear,s.party,s.charge,s.bag[0]],[MAX_HP(20),20,4,[0],0,999])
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
  assert.deepEqual(s.pets,[{id:6,level:1,xp:0,bond:0,trait:''}])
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
  map.set('craft-forest-release-v2:1','{broken')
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


test('six maze plans have unique turns and paths from landing to trial and boss',async()=>{
  const {mazeWalls,blocksStep}=await import('../src/world.mjs')
  const plans=islands.map((_,i)=>mazeWalls(i))
  assert.equal(new Set(plans.map(JSON.stringify)).size,6)
  for(const [i,walls] of plans.entries()){
    assert.ok(walls.every(w=>w.rx>0))
    const queue=[[0,9]], visited=new Set(['0,9'])
    for(let n=0;n<queue.length;n++){
      const [x,z]=queue[n]
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=x+dx,b=z+dz,key=a+','+b
        if(Math.abs(a)>26||b>16||b<-32||visited.has(key)||walls.some(w=>blocksStep(w,a,b)))continue
        visited.add(key);queue.push([a,b])
      }
    }
    assert.ok(visited.has('0,'+(i===0?-8:-18)),islands[i].name+' trial')
    assert.ok(visited.has('0,-25'),islands[i].name+' boss')
  }
})

test('all island trials accept solutions and reject their start state',async()=>{
  const {storyPuzzles,puzzleSolved,rotatePipe}=await import('../src/world.mjs')
  const answers=[[1,2],[1,2,0],[10,10,12,3,12,5,10,9,3],[1,1,2,2],[2,3,1,4,0],
    [10,12,13,5,3,5,6,10,6,3,9,7,12,5,9,6]]
  storyPuzzles.forEach((trial,i)=>{
    assert.equal(puzzleSolved(trial,trial.layout??(trial.type==='balance'?[0,0,0]:[])),false,trial.title)
    assert.ok(puzzleSolved(trial,answers[i]),trial.title)
    if(trial.layout)trial.layout.forEach((mask,j)=>{
      assert.ok([mask,rotatePipe(mask),rotatePipe(rotatePipe(mask)),rotatePipe(rotatePipe(rotatePipe(mask)))].includes(answers[i][j]))
    })
  })
})


test('special moves have unique range rules and status effects',async()=>{
  const {skillHits,skillArea}=await import('../src/world.mjs')
  const origin={x:0,z:0}, facing=[0,1]
  assert.equal(new Set(skills.map(s=>s.shape)).size,5)
  assert.equal(skills[1].heal,.5)
  assert.equal(skills[2].slow,4)
  assert.equal(skills[3].stun,1.5)
  assert.ok(skillHits(skills[2],origin,facing,{x:2,z:4}))
  assert.ok(!skillHits(skills[2],origin,facing,{x:0,z:-3}))
  assert.ok(skillHits(skills[3],origin,facing,{x:2,z:3}))
  assert.ok(!skillHits(skills[3],origin,facing,{x:0,z:-1}))
  assert.ok(skillHits(skills[4],origin,facing,{x:.5,z:8}))
  assert.ok(!skillHits(skills[4],origin,facing,{x:2,z:7}))
  assert.equal(skillArea(skills[4],origin,[1,0]).x,5)
})
test('six bosses have separate early and late attack sets',async()=>{
  const {bossProfiles}=await import('../src/world.mjs')
  assert.equal(new Set(bossProfiles.map(p=>p.moves.join(','))).size,6)
  assert.equal(new Set(bossProfiles.map(p=>p.hp)).size,6)
  assert.ok(bossProfiles.every(p=>p.moves.join(',')!==p.fierce.join(',')))
})


test('islands rise from their shore and have different slopes',async()=>{
  const {terrainHeight}=await import('../src/world.mjs')
  islands.forEach((_,i)=>{
    assert.equal(terrainHeight(i,0,10),0)
    assert.ok(terrainHeight(i,0,-26)>terrainHeight(i,0,-8))
    assert.notEqual(terrainHeight(i,-15,-27),terrainHeight(i,15,-27))
    assert.equal(terrainHeight(i,30,-18),0)
  })
})
test('bosses allow ordinary attacks to charge specials even on overleveled saves',async()=>{
  const {bossDamage,bossProfiles}=await import('../src/world.mjs')
  for(const boss of bossProfiles){
    assert.ok(bossDamage(1e6,100,boss.armor,boss.hp)*4<boss.hp)
    assert.ok(bossDamage(1e6,100,boss.armor,boss.hp,true)>bossDamage(1e6,100,boss.armor,boss.hp))
  }
})

test('all six islands have two or three solvable clues before the boss',async()=>{
  const {islandClues,storyPuzzles,mazeWalls,blocksStep,puzzleSolved}=await import('../src/world.mjs')
  const answers=[[0,2,1],[0,1,2],[1,5],[1,0,2,3],[2,0,1,2],[2,1,3,0]]
  for(const [index,clues] of islandClues.entries()){
    assert.equal(clues.length+1,index<3?2:3)
    assert.ok(puzzleSolved(clues[0],answers[index]))
    for(const clue of clues){
      assert.ok(clue.z>-19.35)
      assert.ok(!mazeWalls(index).some(wall=>blocksStep(wall,clue.x,clue.z)))
    }
    assert.ok(storyPuzzles[index])
  }
  assert.ok(puzzleSolved(islandClues[3][1],[1,1,2]))
  assert.ok(puzzleSolved(islandClues[4][1],[1,3]))
  assert.ok(puzzleSolved(islandClues[5][1],[0,1,2,1,0,2]))
})

test('new clothing is represented by dedicated model parts and old MP is discarded',async()=>{
  const {shopWear,craftWear}=await import('../src/world.mjs')
  const model=art.character(new three.Scene())
  for(const [name,part] of [...shopWear.slice(4),...craftWear]){
    assert.ok(model.options[name],name)
    art.dress(model,{[part]:name})
    assert.equal(model.options[name].visible,true,name)
  }
  art.dress(model,{})
  assert.ok(model.wear.every(piece=>!piece.visible))
  assert.equal('mp' in decode(JSON.stringify({...fresh(),mp:1})),false)
})

test('erasing a slot also erases its backup and leaves the other slots intact',async()=>{
  const {eraseSlot}=await import('../src/save.mjs')
  const values=new Map()
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)}
  save(storage,1,{...fresh(),level:81,cutinMode:0})
  save(storage,1,{...fresh(),level:82,cutinMode:2})
  save(storage,2,{...fresh(),level:25})
  assert.equal(load(storage,1).cutinMode,2)
  assert.equal(eraseSlot(storage,1),true)
  assert.equal(load(storage,1),null)
  assert.equal(load(storage,2).level,25)
})

test('special damage has a 100x base and level 100 defeats a full-health boss on contact',async()=>{
  const {power,normalDamage,specialDamage,bossDamage,bossProfiles}=await import('../src/world.mjs')
  const state={...fresh(),level:100}
  assert.equal(specialDamage(state,{power:1}),100*normalDamage(power(state)))
  for(const boss of bossProfiles)assert.equal(bossDamage(1,state.level,boss.armor,boss.hp,true),boss.hp)
})

test('old pets gain bond, can select a trait and retain it across a save',async()=>{
  const {petGrowth,trainPet}=await import('../src/world.mjs')
  const state=decode(JSON.stringify({...fresh(),pets:[{id:0,level:5,xp:3}]}))
  const pet=state.pets[0]
  assert.equal(trainPet(pet,'heal'),false)
  assert.equal(petGrowth(pet,true),true)
  petGrowth(pet,true)
  assert.equal(pet.bond,6)
  assert.equal(pet.level,6)
  assert.equal(trainPet(pet,'heal'),true)
  assert.equal(decode(JSON.stringify(state)).pets[0].trait,'heal')
})

test('old equipped strength is available independently of a cosmetic outfit',async()=>{
  const {defense,power}=await import('../src/world.mjs')
  const state=decode(JSON.stringify({...fresh(),level:81,gear:3,override:{服:'花のドレス'}}))
  assert.equal(state.inventory['鉄の装備'],1)
  const damage=power(state)
  state.override.服='木の葉ポンチョ'
  assert.equal(power(state),damage)
  assert.ok(defense(state)>.14)
  state.gear=0
  assert.equal(defense(state),0)
  assert.ok(power(state)<damage)
})

test('flower clues stay consistent while other trials can vary',async()=>{
  const {trialVariant,storyPuzzles,islandClues,puzzleSolved}=await import('../src/world.mjs')
  const order=islandClues[0][0]
  const variants=[0,1,2].map(i=>trialVariant(order,i,()=>.2))
  assert.equal(new Set(variants.map(v=>v.solution.join("-"))).size,1)
  for(const trial of variants){
    assert.ok(puzzleSolved(trial,trial.solution))
    assert.equal(puzzleSolved(trial,trial.layout),false)
  }
  const balance=[0,1,2].map(i=>trialVariant(storyPuzzles[3],i))
  for(const trial of balance)assert.ok(puzzleSolved(trial,[1,1,2,2]))
  for(let i=0;i<3;i++)assert.equal(puzzleSolved(storyPuzzles[2],trialVariant(storyPuzzles[2],i).layout),false)
})

test('Peter never shows a backpack in the unequipped pose',()=>{
  const model=art.character(new three.Scene())
  assert.equal(model.wear[3].visible,false)
  assert.equal(model.body.children.some(piece=>piece.position.y===.72&&piece.position.z===-.29),false)
  art.dress(model,{背中:'貝がらのかばん'})
  assert.equal(model.wear[3].visible,true)
  assert.deepEqual(model.wear[3].children.filter(child=>child.visible),[model.options['貝がらのかばん']])
  art.dress(model,{背中:null})
  assert.equal(model.wear[3].visible,false)
})

test('Each illustrated clue, conversation and aftermath use different scenes',async()=>{
  const {storyChapterPages}=await import('../src/world.mjs')
  for(let i=0;i<6;i++){
    const parts=storyChapterPages(i)
    assert.ok(Object.values(parts).flat().length>=6)
    const paintings=Object.values(parts).flat().map(p=>p.art).filter(Number.isInteger)
    assert.equal(new Set(paintings).size,8)
    assert.ok(parts.ending.at(-1).text.length>35)
  }
})

test('castle trials change format or route and remain solvable',async()=>{
  const {islandClues,storyPuzzles,trialVariant,puzzleSolved}=await import('../src/world.mjs')
  const signs=[0,1,2].map(i=>trialVariant(islandClues[5][1],i))
  assert.deepEqual(signs.map(trial=>trial.type),['memory','order','sum'])
  assert.ok(puzzleSolved(signs[2],[0,3]))
  const light=[0,1,2,3].map(i=>trialVariant(storyPuzzles[5],i,()=>.25))
  assert.equal(new Set(light.map(trial=>trial.source+'-'+trial.exit)).size,4)
  assert.equal(new Set(light.map(trial=>trial.solution.join(','))).size,4)
  for(const trial of light){
    assert.ok(puzzleSolved(trial,trial.solution))
    assert.equal(puzzleSolved(trial,trial.layout),false)
  }
})

test('garden codes share only allowed outdoor furniture and read back their state',async()=>{
  const {houseShare,readHouseShare}=await import('../src/world.mjs')
  const lamp={name:'ほしのランプ',x:2,z:5,rotation:Math.PI/2,lit:false}
  const code=houseShare([lamp,{...lamp,name:'花のプランター',zone:'home:0'}])
  assert.deepEqual(readHouseShare(code),[lamp])
  assert.equal(readHouseShare(btoa('[[100,0,0,0,1]]')),null)
  assert.equal(readHouseShare(btoa('[[0,0,19,0,1]]')),null)
})

test('a lit lamp casts light and an unlit lamp has no light source',()=>{
  const lamp=art.furniture(new three.Scene(),'ほしのランプ',0,0)
  assert.equal(lamp.userData.glow.isPointLight,true)
  art.lightFurniture(lamp,false)
  assert.equal(lamp.userData.glow.visible,false)
  art.lightFurniture(lamp,true)
  assert.equal(lamp.userData.glow.visible,true)
  assert.ok(lamp.userData.bulb.material.emissiveIntensity>0)
})

test('garden positions round trip on both grids and keep three layers separate',async()=>{
  const {gardenPosition,nearestGardenCell,gardenLayer}=await import('../src/world.mjs')
  for(const [mode,count] of [['base',168],['home',64]]){
    for(let i=0;i<count;i++)assert.equal(nearestGardenCell(mode,gardenPosition(mode,i)),i)
  }
  assert.deepEqual(['飛び石','丸いテーブル','卓上ランタン'].map(gardenLayer),['床','家具','卓上'])
})

test('materials island rotates puzzle forms and creates solvable rounds',async()=>{
  const {materialsTrial,puzzleSolved}=await import('../src/world.mjs')
  const [sum,order,pipes]=[0,1,2].map(i=>materialsTrial(0,i,()=>.42))
  assert.deepEqual([sum.type,order.type,pipes.type],['sum','order','pipes'])
  const pairs=sum.tokens.flatMap((_,a)=>sum.tokens.map((_,b)=>[a,b])).filter(([a,b])=>a<b)
  assert.ok(pairs.some(pair=>puzzleSolved(sum,pair)))
  assert.equal(new Set(order.layout).size,4)
  assert.equal(order.icons.length,4)
  assert.match(order.hint,/すぐ 右/)
  assert.equal(puzzleSolved(order,order.layout),false)
  for(const trial of [order,pipes])assert.ok(puzzleSolved(trial,trial.solution))
})

test('gold mirrors are initially unsolved and every target tile can rotate into a connected route',async()=>{
  const {hiddenLight,trialVariant,puzzleSolved,rotatePipe}=await import('../src/world.mjs')
  for(let seed=0;seed<96;seed++){
    let n=seed
    const random=()=>((n=(n*1664525+1013904223)>>>0)/2**32)
    const trial=trialVariant(hiddenLight,seed,random)
    assert.equal(puzzleSolved(trial,trial.layout),false)
    assert.ok(trial.layout.every((mask,i)=>{
      const a=rotatePipe(mask), b=rotatePipe(a), c=rotatePipe(b)
      return [mask,a,b,c].includes(trial.solution[i])
    }))
    assert.equal(puzzleSolved(trial,trial.solution),true)
  }
})

test('old chest rewards return to their usable categories without duplicating placed furniture',async()=>{
  const {decode}=await import('../src/save.mjs')
  const {islands,treasureFurniture,wearParts}=await import('../src/world.mjs')
  const state=decode(JSON.stringify({version:1,level:6,treasures:[0,1,2,3,4,5],
    placed:[{name:'音楽のオルゴール',x:0,z:1,rotation:0}],inventory:{'お店の宝箱':0}}))
  assert.deepEqual(treasureFurniture.map(item=>item.name),['音楽のオルゴール','お店の宝箱'])
  assert.equal(state.inventory['音楽のオルゴール'],undefined)
  assert.equal(state.inventory['お店の宝箱'],0)
  for(const i of [0,2,4,5]){
    assert.equal(state.inventory[islands[i].treasure],1)
    assert.ok(wearParts[islands[i].treasure])
  }
})

test('beach rounds have several combinations and the new market trials keep their stated rules',async()=>{
  const {islandClues,hiddenPaving,trialVariant,puzzleSolved}=await import('../src/world.mjs')
  for(let i=0;i<3;i++){
    const shells=trialVariant(islandClues[2][0],i)
    assert.ok(shells.tokens.flatMap((_,j)=>shells.tokens.slice(j+1).map((_,k)=>[j,j+k+1])).filter(pair=>puzzleSolved(shells,pair)).length>=2)
    assert.ok(puzzleSolved(trialVariant(islandClues[3][1],i),[1,1,2]))
    assert.equal(puzzleSolved(trialVariant(islandClues[3][1],i),[0,0,0]),false)
    for(const trial of [islandClues[3][0],hiddenPaving]){
      const puzzle=trialVariant(trial,i)
      assert.ok(puzzleSolved(puzzle,trial.solution))
      assert.equal(puzzleSolved(puzzle,puzzle.layout),false)
    }
  }
})

test('beta study trials have reachable answers through all three difficulty bands',async()=>{
  const {studyTrial,studyCodeTrace,studyLevel,puzzleSolved}=await import('../src/world.mjs')
  assert.equal(studyLevel(0),1)
  assert.equal(studyLevel(2),2)
  assert.equal(studyLevel(198),100)
  for(const solved of [0,2,4,40])for(let subject=0;subject<6;subject++){
    for(let step=0;step<(subject===5?5:3);step++)for(const random of [()=>.1,()=>.45,()=>.9]){
      const trial=studyTrial(subject,step,solved,random)
      let answer=trial.solution
      if(trial.type==='studySum'){
        answer=Array.from({length:64},(_,mask)=>trial.tokens.map((_,i)=>i).filter(i=>mask&(1<<i))).find(value=>puzzleSolved(trial,value))
      }
      if(trial.type==='studyDivide')answer=Array.from({length:16},(_,mask)=>trial.tokens.map((_,i)=>mask&(1<<i)?1:2)).find(value=>puzzleSolved(trial,value))
      if(trial.type==='studyCode'){
        const upper=trial.start===0
        answer=trial.conditional?[5,4,upper?0:2]:trial.level>=2?[upper?2:0,4,upper?0:2]:[upper?2:0,1,1,upper?0:2]
        assert.ok(studyCodeTrace(trial,[1]).stuck)
      }
      assert.ok(answer&&puzzleSolved(trial,answer),trial.title)
      assert.equal(puzzleSolved(trial,[]),false,trial.title)
    }
  }
})

test('the parallel beta imports a legacy slot without writing back to it',async()=>{
  const {load,save,eraseSlot}=await import('../src/save.mjs')
  const key='craft-forest-release-v1:1'
  const legacy=JSON.stringify({version:1,level:12,bells:75})
  const records=new Map([[key,legacy]])
  const storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)}
  const beta=load(storage,1)
  assert.equal(beta.level,12)
  beta.bells=130
  assert.equal(save(storage,1,beta),true)
  assert.equal(records.get(key),legacy)
  assert.equal(load(storage,1).bells,130)
  assert.equal(eraseSlot(storage,1),true)
  assert.equal(load(storage,1),null)
  assert.equal(records.get(key),legacy)
})
