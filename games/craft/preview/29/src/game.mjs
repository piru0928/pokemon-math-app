import {weaponIcon,techniqueIcon,gearIcon,menuIcon,setIcon} from './icons.mjs'
import {bookArt} from './book-art.mjs'
import * as art from './art.mjs'
import {soundEngine} from './audio.mjs'
import {normalDamage,specialDamage,chargePerHit,terrainHeight,bossDamage,skillArea,skillHits,bossProfiles,islandStory,storyChapterPages,gardenCatalog,gardenLayer,gardenShape,gardenCategory,gardenPosition,nearestGardenCell,fixedGardenObstacles,materialsTrial,houseShare,readHouseShare,islandMazes,mazeWalls,blocksStep,storyPuzzles,hiddenLight,hiddenPaving,unsolvedOrder,islandClues,rotatePipe,pipeReach,puzzleSolved,trialVariant,trails,islands,materials,friends,skills,slots,recipes,shopWear,craftWear,localWear,localFurniture,seasonAt,seasons,pets,petTraits,petGrowth,trainPet,bonuses,collectionSize,collectionEntries,treasureKinds,treasureUses,treasureFurniture,discoveries,wearParts,patterns,insideAttack,claim,record,MAX_HP,defense,power,clamp,defeat,deposit,gainXP,rollVoyage,awardEgg,walkEggs} from './world.mjs'
import {fresh,load,save,eraseSlot} from './save.mjs'

const get=id=>document.getElementById(id)
const canvas=get('world'), dialog=get('menu'), title=get('title'), map=get('map').getContext('2d')
const audio=soundEngine([get('music-isles'),get('music-guardians')])
let render
try {render=art.view(canvas)} catch {
  get('loading').textContent='3Dをひらけません。WebGL 2が使えるブラウザでおためしください。'
  get('cast-preview').hidden=false
}
if(render) startGame(render)

function startGame({scene,draw,project,portrait}) {
  let state=fresh(),slot=1,mode='title',island=0,area,hero,companions=[],enemies=[],nodes=[],markers=[],effects=[],shots=[]
  let flutter=[], voyage, season=seasonAt(), now=0,clock=0,attackIn=0,impactTime=0,recoilDir=[0,0],action,invincible=0,face=[0,1],pending=null,hudTick=0,toastId
  let wildlifeRoam=[],homeReturn, trailHazard=null, maze=[], obstacles=[], pointer, swipeStart, stick=[0,0], keys=new Set()
  const box=get('buttons'), outline=get('slot-list'), chapter=get('chapter')
  let guestItems=[], seated=null, clearUntil=0, puzzleTarget, placedViews=new Map(), flick, playerRing, armVictory, lastCutin=-Infinity, gateLines=[], chapterOpen=false, celebration=null, cutin=null, fitting=null
  const joy=get('joy'),knob=get('knob')
  const gardenTimes=['☀ ひる','🌇 ゆうがた','🌙 よる']
  let gardenTime=0,gardenAreas=[],windowLight,gardenOverviewUntil=0,gardenOverview=0
  const heroAt=()=>hero.root.position
  get('garden-time').onclick=()=>{
    gardenTime=(gardenTime+1)%gardenTimes.length
    get('garden-time').textContent=gardenTimes[gardenTime]
  }
  const dist=p=>Math.hypot(heroAt().x-p.x,heroAt().z-p.z)
  const ready=()=>mode!=='title'&&!dialog.open&&!chapterOpen&&!celebration&&get('garden-editor').hidden
  const active=()=>ready()&&!document.hidden
  const islandBosses=[
    ['slime',0x6bcfb6],['mouse',0x96716a],['hedgehog',0x999185],
    ['cat',0xe29760],['wolf',0xc4ab83],['fox',0xd37a46]
  ]
  const boss=()=>enemies.find(e=>e.boss&&e.hp>0)
  const ground=(x,z)=>mode==='island'?terrainHeight(island,x,z):0
  const set=(x,z)=>heroAt().set(x,ground(x,z),z)
  const groundModel=model=>{
    model.position.y=ground(model.position.x,model.position.z)
    return model
  }
  function toast(message) {
    const target=dialog.open?get('menu-note'):get('toast')
    storyText(target,message)
    clearTimeout(toastId)
    toastId=setTimeout(()=>target.textContent='',4000)
  }
  function persist() {
    if(mode==='title')return false
    const saved=save(localStorage,slot,state)
    if(!saved)toast('セーブできなかったよ。空き容量をたしかめよう')
    return saved
  }
  function mark(id) {record(state,id)}
  function button(text,click,{disabled=false}={}) {
    const item=document.createElement('button')
    item.type='button'; storyText(item,text); item.disabled=disabled; item.onclick=click
    return item
  }
  function showChapter(kind,kicker,heading,detail,choices,rewards=[],illustration=null,position=null) {
    chapterOpen=true
    resetInput()
    chapter.dataset.kind=kind
    storyText(get('chapter-kicker'),kicker)
    storyText(get('chapter-title'),heading)
    storyText(get('chapter-detail'),detail)
    const count=get('chapter-page')
    count.hidden=!position
    count.textContent=position??''
    const reading=chapter.querySelector?.('.chapter-reading')
    if(reading)reading.scrollTop=0
    const picture=get('chapter-art')
    picture.hidden=illustration===null
    if(illustration!==null){
      paintStory(picture,illustration)
      picture.classList.remove('story-moving')
      requestAnimationFrame(()=>picture.classList.add('story-moving'))
    }
    const rewardBox=get('chapter-rewards')
    rewardBox.hidden=!rewards.length
    rewardBox.replaceChildren(...rewards.map(reward=>text(reward)))
    const buttons=choices.map(([label,choose])=>storyText(button(label,()=>{
      chapterOpen=false
      chapter.hidden=true
      audio.start()
      choose?.()
    }),label))
    const lock=kind==='victory'&&choices[0][0]!=='つぎの ページ'
    if(lock)for(const choice of buttons)choice.disabled=true
    get('chapter-actions').replaceChildren(...buttons)
    chapter.hidden=false
    armVictory=lock?{at:clock+.4,buttons}:null
    if(!armVictory)buttons[0].focus?.({preventScroll:true})
  }
  function showStory(kind,kicker,heading,pages,choices,rewards=[]){
    function read(index){
      const page=pages[index],last=index===pages.length-1
      const buttons=last?choices.slice():[['つぎの ページ',()=>read(index+1)]]
      if(index)buttons.push(['まえの ページ',()=>read(index-1)])
      showChapter(kind,kicker,heading,page.text,buttons,last?rewards:[],page.art??null,
        pages.length>1?(index+1)+' / '+pages.length:null)
    }
    read(0)
  }
  function arrival(index,first=false) {
    enter(index)
    const story=islandStory[index],pages=storyChapterPages(index).arrival
    if(first)pages.push({text:'ゆびを すべらせて いどう。すばやく はじくと かいひ。ゲージが いっぱいなら、スティックを とめて ながおししよう。'})
    showStory('arrival',story.chapter,story.island,pages,
      [[first?'ぼうけんを はじめる':'しまを たんけんする']])
  }
  const sceneCaptions=[
    '花畑の川辺で青いリボンを見つけるピーター','干上がった川でスライム王と出会うピーター',
    '霧の谷に立つ鐘の塔','納屋でオルゴールを抱くサミュエル',
    '川をさかのぼる流れと沈んだ船','水の下で子どもたちを守るトミー',
    'パンが並ぶ市場とおなかをすかせた子どもたち','豆を積んだ船を迎えるジンジャー',
    '金鉱の入り口を守るピクルズ','王冠と救助の記録を見つめるピーターとピクルズ',
    '消えた島の明かりを見つめるトッドさん','虹の石の光を島々へ届けるピーターとトッドさん',
    '岩の上に残されたベンジャミンの手紙','川に小舟を出し、妹たちを送り届ける王さま',
    '納屋の床下から聞こえる声に耳をすますピーター','谷に向かって一緒に歌うサミュエルとピーター',
    '水の下の部屋で眠っている子どもたち','別の水路の門を開くトミーとピーター',
    'パンの代金が書かれた帳面を読むピーター','空っぽの粉袋の前でピーターに話すジンジャー',
    '金庫で救助隊の名前を見つけるピーター','門を開け、王冠を渡すピクルズ',
    '六つの持ち手のある虹の石を見つけるピーター','嵐の中で海の門を守ろうとするトッドさん'
  ]
  function paintStory(node,i){
    node.classList.add('storybook-panel')
    const attrs=get('game').dataset
    const [url,cell,cols,rows]=i<12?[attrs.storyArt,i,3,4]:i<24?[attrs.storyExtra,i-12,3,4]:
      i<48?[attrs.storyAftermath,i-24,4,6]:i<54?[attrs.storyDuel,i-48,3,2]:i<56?[attrs.storyRiver,i-54,1,2]:[attrs.storyRescue,i-56,1,2]
    node.style.backgroundImage='url("'+url+'")'
    node.dataset.artShape=i>=48&&i<54?'square':'wide'
    node.style.aspectRatio=i<24?'16 / 9':i<48?'9 / 4':i<54?'1 / 1':'16 / 9'
    node.style.backgroundSize=(100*cols)+'% '+(100*rows)+'%'
    node.style.backgroundPosition=(cols===1?0:(cell%cols)*100/(cols-1))+'% '+Math.floor(cell/cols)*100/(rows-1)+'%'
    node.setAttribute?.('role','img')
    node.setAttribute?.('aria-label',sceneCaptions[i]??({54:'増水した川で、スライム王が水門の板を押さえている',55:'水門の板に手を伸ばしたピーターを、スライム王が体当たりで止める',56:'ピーターが急流の中のスライム王の手をつかむ',57:'ピーターとスライム王が同じ取っ手で水車を回す'}[i])??(i>=48?'ピーターが 島を 守るため 対決を 決める場面':['島を たんけんする ピーター','対決を終えた 島のまもり手','ピーターと まもり手の 仲なおり','つぎの旅へ 向かう ピーター'][(i-24)%4]))
    return node
  }
  function storyText(node,value) {
    // 文節（スペース区切り）を .nb 単位で包み、単語・文節の途中改行を防ぐ。
    // 長すぎる塊（13字超）は包まず、従来どおり折り返せるままにする（はみ出し防止）。
    node.replaceChildren()
    const parse=(parent,chunk)=>{
      const parts=chunk.split(/\{([^{}|]+)\|([^{}|]+)\}/g)
      for(let i=0;i<parts.length;i+=3){
        if(parts[i])parent.append(parts[i])
        if(i+1<parts.length){
          const ruby=document.createElement('ruby'),rt=document.createElement('rt')
          rt.textContent=parts[i+2]
          ruby.append(parts[i+1],rt)
          parent.append(ruby)
        }
      }
    }
    for(const segment of String(value).split(/(\s+)/)){
      if(!segment)continue
      if(/^\s+$/.test(segment)){node.append(segment);continue}
      for(const piece of segment.split(/(\n+)/)){
        if(!piece)continue
        if(/^\n+$/.test(piece)){node.append(piece);continue}
        const plain=piece.replace(/\{([^{}|]+)\|[^{}|]+\}/g,'$1')
        if(plain.length<=13){
          const unit=document.createElement('span')
          unit.className='nb'
          parse(unit,piece)
          node.append(unit)
        }else parse(node,piece)
      }
    }
    return node
  }
  function text(value) {
    return storyText(document.createElement('p'),value)
  }
  function open(label,...children) {
    dialog.dataset.screen=label==='そうび'?'gear':''
    get('menu-title').textContent=label
    get('menu-body').replaceChildren(...children)
    if(!dialog.open)dialog.showModal()
    resetInput()
  }
  function close(){if(dialog.open)dialog.close()}
  dialog.addEventListener('close',()=>{get('menu-note').textContent='';fitting?.dispose();fitting=null})
  get('menu-close').onclick=close
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return
    const rect=dialog.getBoundingClientRect()
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close()
  })
  function slotsUI(){
    outline.replaceChildren(...[1,2,3].map(n=>{
      const data=load(localStorage,n)
      const row=document.createElement('div')
      row.className='save-row'
      const start=button(data?'データ '+n+'　Lv.'+data.level:'データ '+n+'　はじめる',()=>{
        slot=n;lastCutin=-Infinity
        state=load(localStorage,n)??fresh()
        audio.start();audio.levels(state.music,state.effects)
        title.hidden=true;box.hidden=false
        arrival(state.island,!data)
        persist()
      })
      if(data){
        const note=document.createElement('small')
        note.textContent=islands[data.island].name+' · ◇ '+data.bells+' ベル'+(data.savedAt?' · '+new Date(data.savedAt).toLocaleDateString('ja-JP'):'')
        start.append(note)
      }
      row.append(start)
      if(data)row.append(button('けす',()=>open('データ '+n+'を けす',text('この スロットの ぼうけんを けしますか？ もとには もどせません。'),
        button('データ '+n+'を けす',()=>{
          if(!eraseSlot(localStorage,n)){toast('データを けせなかったよ');return}
          close();slotsUI()
        }),button('キャンセル',close))))
      return row
    }))
    get('loading').hidden=true
  }
  function visual(model,weapon=null,items={}) {
    model.sword.visible=weapon==='sword'
    model.staff.visible=weapon==='staff'
    art.dress(model,items)
  }
  function spawn(x,z,config) {
    const model=config.pack?art.monsterCharacter(area,config.pack):art.character(area,config)
    model.root.position.set(x,ground(x,z),z)
    visual(model)
    model.root.scale.setScalar(config.boss?1.5:.75)
    const hp=config.hp??45
    if(config.boss&&mode==='island')art.bossCostume(model,island)
    enemies.push({...config,model,hp,max:hp,lap:0,phase:0,slow:0,stun:0,guard:hp*.014})
  }
  function marker(name,x,z,fn,shape='宝箱') {
    const touchesWall=(a,b)=>maze.some(w=>Math.abs(w.x-a)<w.rx+.78&&Math.abs(w.z-b)<w.rz+.63)
    if(touchesWall(x,z)){
      const offsets=[1.42,-1.42,2.1,-2.1]
      const offset=offsets.find(d=>!touchesWall(x,z+d))
      if(offset!=null)z+=offset
    }
    const model=groundModel(art.furniture(area,shape,x,z,islands[island].accent))
    markers.push({name,model,fn,position:model.position})
    obstacles.push({x,z,rx:shape==='看板'?.66:.56,rz:.46})
    return model
  }
  function house(x,z) {
    const home=groundModel(art.furniture(area,'おうち',x,z,0xe5947d))
    if(mode==='base')windowLight=home.userData.windowLight
    obstacles.push({x,z,rx:1.32,rz:1.04})
    markers.push({name:'おうちに はいる',position:{x,z:z+1.65},fn:()=>{
      homeReturn={island,mode,x,z:z+1.9}
      enter(island,'home')
      toast('おうちで ひとやすみ')
    }})
  }
  function addCompanions() {
    companions.forEach(o=>art.remove(o.model.root))
    companions=state.party.map(id=>{
      const [,kind,coat,ability]=friends[id]
      const model=art.character(area,{kind,coat,variant:id+1})
      model.root.scale.setScalar(.72)
      visual(model,['spark','pierce','heal'].includes(ability)?'staff':'sword')
      return {model,ability,id,cooldown:0,cast:0}
    })
    const pet=state.pets.find(p=>p.id===state.activePet)
    if(pet) {
      const model=art.character(area,{kind:pet.level>=6?'wolf':'slime',coat:pets[pet.id].color,variant:pet.id+2})
      model.root.scale.setScalar(.45);visual(model)
      companions.push({model,ability:'pet',id:pet.id,cooldown:0,cast:0})
    }
    companions.forEach((p,i)=>p.model.root.position.set(heroAt().x+i-1,0,heroAt().z+1.4))
  }
  function enter(index,next='island') {
    get('garden-editor').hidden=true
    seated=null;windowLight=null;gardenAreas=[];clearUntil=0;get('puzzle-clear').hidden=true
    cutin=null;gateLines=[];puzzleTarget=null;placedViews=new Map()
    get('cutin').hidden=true
    if(area)art.remove(area)
    if(next==='island'&&mode!=='home'){
      state.clues[index]=0
      state.routeGates=state.routeGates.filter(i=>i!==index)
    }
    mode=next;island=index
    gardenOverviewUntil=mode==='base'?clock+2.8:0
    gardenOverview=mode==='base'?1:0
    if(mode==='island')state.island=index
    season=seasonAt()
    const data=islands[index]
    area=art.terrain(scene,data,index,mode,season)
    flutter=mode==='title'||mode==='island'?[[-1,5],[3,1],[-4,-1],[6,6]].map(([x,z],i)=>art.butterfly(area,x,z,i)):[]
    if(mode==='base')flutter.push(art.gardenMotes(area))
    hero=art.character(area,{})
    playerRing=mode==='title'?null:art.ring(area,0,0,.63,0xffe7a5)
    visual(hero,mode==='title'?null:state.weapon,{...state.outfit,...state.override})
    set(0,mode==='title'?4:mode==='home'?3:9.5)
    enemies=[];nodes=[];markers=[];wildlifeRoam=[];trailHazard=null;maze=mode==='island'?mazeWalls(index):[];obstacles=[];companions=[];effects=[];shots=[]
    action=null;celebration=null;invincible=0;attackIn=0;impactTime=0;pending=null;resetInput()
    if(mode==='title'){
      const lookout=art.character(area,{kind:'duck',coat:0xffead2,variant:7})
      visual(lookout)
      lookout.root.position.set(2.25,0,-.3)
      lookout.root.rotation.y=-.26
      art.resource(area,0,2.9,-.2)
      for(let i=0;i<2;i++){
        const [,kind,coat]=friends[i]
        const model=art.character(area,{kind,coat,variant:i+1})
        model.root.position.set(i===0?-1.75:1.65,0,2.45)
        model.root.rotation.y=i===0?.34:-.36
        visual(model)
        companions.push({model})
      }
      return
    }
    addCompanions()
    if(['home','base','island'].includes(next))state.placed.filter(p=>(p.zone??'base')===decorationZone()).forEach(showFurniture)
    if(next==='home'){
      marker('そとへ でる',0,5,()=>{
        if(!homeReturn)return
        const {island:index,mode:outside,x,z}=homeReturn
        enter(index,outside)
        set(x,z)
      },'石のランプ')
      marker('ひとやすみ',0,-4,()=>{defeat(state);persist();toast('HPが いっぱいに なったよ！')},'おはなのベンチ')
      return
    }
    if(next==='materials'){
      let round=0
      const spots=[[-5,4],[1,-3],[6,-9]]
      for(const [id,[x,z]] of spots.entries())marker('そざいの なぞ '+(id+1),x,z,()=>{
        const trial=materialsTrial(id,round++)
        openTrial(trial,()=>{
          close()
          const material=(id*2+round)%materials.length, count=32+Math.floor(Math.random()*21)
          const x=heroAt().x,z=heroAt().z
          const pickup=groundModel(art.resource(area,material,x-.9,z+.75))
          const bonus={name:materials[material]+' ×'+count+' を ひろう',model:pickup,position:pickup.position,fn:()=>{
            deposit(state,material,count);mark('material:'+material)
            markers=markers.filter(p=>p!==bonus);art.remove(pickup)
            audio.play('find');toast(materials[material]+' ×'+count+' ひろったよ');persist()
          }}
          markers.push(bonus)
          toast('そざいの 山が できたよ！')
        },true)
      },'看板')
      return
    }
    if(next==='visit'){
      guestItems.forEach(p=>{
        const model=groundModel(art.furniture(area,p.name,p.x,p.z,0xc5a974))
        model.rotation.y=p.rotation
        const layer=gardenLayer(p.name)
        if(layer==='卓上')model.position.y+=.72
        art.lightFurniture(model,p.lit)
        if(layer==='家具')obstacles.push({x:p.x,z:p.z,rx:.56,rz:.46})
      })
      marker('おうちに かえる',2,10,()=>{enter(0,'base');toast('おうちに かえったよ')},'看板')
      return
    }
    if(next==='base'){
      recognizeGarden()
      marker('にわの しょうたい',-4,10,sharing,'看板')
      house(-4,5)
      for(const model of area.children)if(model.userData.resource===0&&model.position.z>-12)nodes.push({id:0,model,until:0})
      return
    }
    if(['deep','hidden','secret','season','voyage'].includes(next)) {
      const config = next==='hidden'?{name:data.boss+'のまもり手',hp:data.hp*.72,kind:'wolf',coat:data.accent}
        :next==='deep'?{name:'巨大タコリーナ',hp:1900,kind:'octopus',coat:0xe58ba4}
        :next==='secret'?{name:'マグレガーさん',hp:8500,kind:'gardener',coat:0xe8bb91}
        :next==='season'?{name:season.boss,hp:8500,kind:'rabbit',coat:season.color}
        :{name:['しおかぜの王','きらめきの王','コハクの王'][voyage.variant],hp:4500+voyage.variant*900,kind:['slime','wolf','bear'][voyage.variant],coat:data.accent}
      spawn(0,-7,{...config,boss:true,variant:index+1})
      if(next==='deep'||next==='hidden'){
        const deep=next==='deep'
        const ruin=area.children.find(model=>model.userData.landmark==='ruins')
        const key=deep?'海底のたから':'洞窟のたから:' + index
        const opened=()=>Boolean(state.inventory[key])
        for(const model of area.children.filter(o=>o.userData.landmark==='wreck'||o.userData.landmark==='ruins')){
          const {x,z}=model.position
          const wreck=model.userData.landmark==='wreck'
          obstacles.push({x,z,rx:1.45,rz:1})
          markers.push({name:wreck?(deep?'船を しらべる':'ランプを しらべる'):'遺跡を しらべる',position:{x,z:z+1.35},fn:()=>{
            if(wreck){toast(deep?'古い 船だ。ちかくに しんじゅが あるかも':'ランプが どうくつを てらしている');return}
            toast(opened()?'石柱の まえの たからばこは、もう あけたよ。':'石柱の まえに、たからばこが あるよ。')
          }})
        }
        if(ruin){
          const found=()=>toast('この たからばこは もう あけたよ')
          const {x,z}=ruin.position
          const chest=marker(opened()?'✓ かいふうずみ':'たからを ひらく',x,z+2.2,opened()?found:()=>{
            if(opened()){found();return}
            state.inventory[key]=1
            const material=deep?4:index, quantity=deep?5:6
            if(deep)state.bells+=160
            deposit(state,material,quantity);mark('material:'+material)
            const prompt=markers.find(item=>item.model===chest)
            prompt.name='✓ かいふうずみ';prompt.fn=found
            chest.userData.chestLid.rotation.x=-1.2
            persist();audio.play('find');toast(materials[material]+' ×'+quantity+'を みつけた！')
          },opened()?'空の宝箱':'宝箱')
        }
      }
      if(next==='deep'){
        marker('しんじゅを ひろう',-5,-2,()=>{if(state.inventory['海底のしんじゅ']){toast('もう ひろったよ');return}state.inventory['海底のしんじゅ']=1;deposit(state,4,3);toast('しんじゅを みつけた！');persist()})
      }
      return
    }
    house(-6,8)
    const trail=trails[index]
    for(const [x,z] of trail.props){
      const prop=groundModel(art.trailProp(area,data.theme,x,z,data.accent))
      if(prop.userData.resource!=null)continue
      art.remove(prop)
      marker(trail.title+'の 案内',x,z,()=>toast(trail.title+'。ミニマップで ぬけ道を さがそう'),'看板')
    }
    const [hx,hz,radius]=trail.hazard
    trailHazard={x:hx,z:hz,radius,phase:0}
    marker(trail.title,5,-3,()=>toast('赤い じめんは あぶないよ。ころがって よけよう！'),'看板')
    maze.forEach(wall=>groundModel(art.mazeWall(area,wall,data.theme)))
    const trial=storyPuzzles[index], clues=islandClues[index]
    const trialCount=clues.length+1
    const signposts=[]
    const gateTasks=[]
    const doors=[]
    const currentClue=()=>state.clues[index]
    const updateObjective=()=>{
      gateLines=gateLocked()?doors.slice(currentClue()).map(door=>door.z):[]
      for(const door of doors)if(door.model?.parent&&!gateLines.includes(door.z))art.remove(door.model)
      puzzleTarget=gateLocked()?gateTasks[currentClue()]:null
      for(const [i,post] of signposts.entries())post.userData.nextClue=gateLocked()&&i===currentClue()
    }
    clues.forEach((clue,i)=>{
      const solve=()=>{
        if(!gateLocked()||currentClue()>i){toast('この なぞは とけているよ');return}
        if(currentClue()<i){toast('ミニマップの きいろい しるしへ いこう');return}
        openTrial(clue,()=>{
          state.clues[index]=i+1
          updateObjective()
          close();audio.play('find');persist()
          toast((i+1)+' / '+trialCount+' クリア！　つぎの しるしを さがそう')
        })
      }
      gateTasks.push({name:clue.title,z:clue.z-1.25,fn:solve})
      signposts.push(marker(clue.title,clue.x,clue.z,solve,'看板'))
    })
    if(gateLocked())for(const [i,z] of [...clues.map(clue=>clue.z-1.25),-20].entries()){
      doors.push({z,model:i>=currentClue()?art.gate(area,z,data.accent,ground):null})
    }
    if(doors.length)marker('もんを しらべる',3.7,-18.73,()=>toast(gateLocked()?'なぞ '+currentClue()+' / '+trialCount+'　きいろい しるしへ':'もんは ひらいているよ'),'看板')
    const solveFinal=()=>{
      if(gateLocked()&&currentClue()<clues.length){toast('さきに きいろい しるしの なぞを とこう');return}
      openTrial(trial,()=>{
        if(!state.gates.includes(index))state.gates.push(index)
        if(!state.routeGates.includes(index))state.routeGates.push(index)
        updateObjective()
        close();audio.play('find');persist()
        const story=islandStory[index], pages=storyChapterPages(index)
        showStory('arrival','なぞの てがかり','てがかりを みつけた！',pages.clue,[
          ['ボスの はなしを きく',()=>showStory('arrival','たいけつ',story.boss,pages.dialogue,[['たいけつに すすむ']])]
        ])
      })
    }
    gateTasks.push({name:trial.title,z:-20,fn:solveFinal})
    signposts.push(marker(trial.title,1.05,index===0?-8:-18,solveFinal,'看板'))
    updateObjective()
    spawn(0,-25,{name:data.boss,boss:true,hp:bossProfiles[index].hp,kind:islandBosses[index][0],coat:islandBosses[index][1],variant:index+1})
    ;[[-6,1],[5,-6],[-13,-14],[14,-10],[3,-19]].forEach(([x,z],i)=>spawn(x,z,{hp:25+index*35,pack:(i+index)%3===1?'bat':'slime'}))
    for(const [x,z,i] of [[-4,7,0],[5,7,1],[7,-4,index],[-7,-2,Math.min(index+1,5)],[4,-12,index],[-14,-24,Math.min(index+1,5)],[16,-22,index],[-12,10,0],[12,8,1],[-17,-8,Math.min(index+1,5)],[17,-3,index],[-23,-21,Math.min(index+1,5)],[23,-13,index]]) {
      groundModel(art.resource(area,i,x,z))
    }
    area.traverse(model=>{
      const animal=model.userData.animal
      if(animal){
        const {x,z}=model.position
        wildlifeRoam.push({model,x,z,t:animal==='fox'?0:1.4})
        markers.push({name:animal==='fox'?'キツネを 観察':'シカを 観察',position:model.position,fn:()=>{
          audio.play('find')
          toast(animal==='fox'?'キツネは においを たどっているよ':'シカが あたりを みわたしているよ')
        }})
      }
      if(model.userData.resource!=null)nodes.push({id:model.userData.resource,model,until:0})
      const landmark=model.userData.landmark
      if(!landmark)return
      const {x,z}=model.position
      const task=landmark==='shop'?()=>shop(0,index):()=>toast(landmark==='tower'?'城の 塔だ。先には トッドさんの 庭が あるよ':'高台から 島の 外れが 見えるよ')
      markers.push({name:landmark==='shop'?'おみせを ひらく':'見晴らしを みる',position:{x,z:z+1.5},fn:task})
      obstacles.push({x,z,rx:landmark==='lookout'?.66:1.31,rz:1.02})
    })
    if(index!==3)marker('しまの おみせ',5.5,11,()=>shop(0,index),'おみせ')
    if(state.treasures.includes(index))marker('✓ かいふうずみ',-23,-24,()=>toast('この たからばこは もう あけたよ'),'空の宝箱')
    else marker('たからを ひらく',-23,-24,treasure)
    marker('みはらし台',15,-28,()=>toast('にしに たから、ひがしに ひみつの とびらが あるよ'),'看板')
    marker('ひみつの とびら',23,-18,puzzle,'看板')
    if(index===2)marker('うみに もぐる',26,2,()=>{enter(index,'deep');toast('海底遺跡を さがそう！')},'石のランプ')
  }
  function trialCleared(theme){
    const banner=get('puzzle-clear')
    banner.hidden=true
    banner.dataset.theme=theme??''
    banner.textContent=theme==='flower'?'🌸 はなが さいたよ！':'✦ クリア！'
    void banner.offsetWidth
    banner.hidden=false
    clearUntil=clock+.9
  }
  let activeTrial=0
  function openTrial(original,done,fixed=null) {
    const session=++activeTrial
    const attempt=state.trialAttempts[original.title]??0
    state.trialAttempts[original.title]=attempt+1
    persist()
    const trial=fixed?original:trialVariant(original,attempt)
    let selected=-1, turned=-1, swapped=[], sounding=-1, lastFill=0, lastTilt=0
    const vault=trial.theme==='vault', mirrors=trial.theme==='mirror', flower=trial.theme==='flower'
    const shells=trial.theme==='shells', scales=trial.theme==='scales', delivery=trial.theme==='delivery', paving=trial.theme==='paving'
    const bells=trial.theme==='bells', musicbox=trial.theme==='musicbox'
    const mine=original.title==='こうざんの あかり'
    const signal=index=>{
      const lamp=document.createElement('span')
      lamp.className='mine-signal'
      lamp.dataset.signal=String(index)
      lamp.setAttribute?.('aria-hidden','true')
      return lamp
    }
    let value=trial.layout?.slice()??(trial.type==='balance'?trial.tokens.map(()=>0):[])
    let clue=false, showing=false, display=[], replay=0, finishing=false
    const grid=items=>{
      const row=document.createElement('div')
      row.className='trial-grid'
      row.append(...items)
      return row
    }
    function celebrateTrial(){
      if(finishing)return
      finishing=true
      render()
      const firstVault=vault&&!state.inventory['金庫のごほうび']
      const caption=text(delivery?'パンが やけた！ かごで おとどけ。':paving?'いしが ひかり、ひみつの とびらが ひらく！':vault?(firstVault?'カチッ！ 金庫が ひらいた！　金 ×5':'カチッ！ 金庫が ひらいた！'):mirrors?'出口に ひかりが とどいた！':'クリア！　水が ながれたよ')
      if(delivery){
        const parcel=document.createElement('span')
        parcel.className='delivery-parcel';parcel.textContent='🥖';parcel.setAttribute('aria-hidden','true')
        const basket=document.createElement('span');basket.className='delivery-basket';basket.textContent='🧺';basket.setAttribute('aria-hidden','true')
        caption.append(parcel,basket)
      }
      caption.className=delivery?'delivery-clear':paving?'paving-clear':vault||mirrors?'gold-clear':'water-clear'
      get('menu-body').prepend(caption)
      get('menu').scrollTop=0
      audio.play('find')
      setTimeout(()=>{
        if(!dialog.open||!caption.isConnected)return
        if(firstVault){
          state.inventory['金庫のごほうび']=1
          deposit(state,3,5);mark('material:3');persist()
        }
        if(original===storyPuzzles[2])waterFlow()
        done();trialCleared()
        if(firstVault)toast('金庫の ごほうび　金 ×5')
      },vault?1050:mirrors?800:paving?1250:delivery?950:1250)
    }
    function tryWin(message='もうすこし。形や 順番を たしかめよう'){
      if(puzzleSolved(trial,value)){if(vault||delivery||paving)celebrateTrial();else{done();trialCleared(trial.theme);if(flower)burst(heroAt(),0xffa5cd,'star',14)}return}
      selected=-1
      if(trial.type==='memory'){value=[];render()}
      if(trial.type==='order')render()
      toast(message)
    }
    function render() {
      const content=[]
      if(trial.type==='pipes'){
        const reached=pipeReach(value,trial.width,trial.source)
        const board=grid(value.map((mask,i)=>{
          const cell=button('',()=>{
            turned=i
            value[i]=rotatePipe(value[i])
            if(puzzleSolved(trial,value))celebrateTrial()
            else render()
          },{disabled:finishing})
          cell.className='pipe-cell'+(reached.has(i)?' flowing':'')+(mirrors&&i===turned?' mirror-turn':'')
          const points=[[16,0],[32,16],[16,32],[0,16]]
          const lines=points.map(([x,y],d)=>mask&(1<<d)?`<path d="M16 16L${x} ${y}"/>`:'').join('')
          const directions=['上','右','下','左'].filter((_,d)=>mask&(1<<d)).join('・')
          cell.setAttribute?.('aria-label',Math.floor(i/trial.width)+1+'段目 '+(i%trial.width+1)+'列 '+directions+(i===trial.source?' 水源':i===trial.exit?' 出口':'')+' 回す')
          cell.innerHTML=`<svg viewBox="0 0 32 32" aria-hidden="true">${lines}<circle cx="16" cy="16" r="4"/></svg>`
          if(i===trial.source||i===trial.exit){
            const label=document.createElement('small')
            label.textContent=i===trial.source?'入口':'出口'
            cell.append(label)
          }
          return cell
        }))
        board.className='pipe-board'+(mirrors?' mirror-board':'')+(finishing?' solved':'')
        board.style.gridTemplateColumns='repeat('+trial.width+',1fr)'
        content.push(board)
      }else if(musicbox){
        const keys=grid(trial.tokens.map((name,i)=>{
          const key=button(name,()=>{
            sounding=i;value.push(i);audio.pitch(i);render()
          },{disabled:showing||value.length===trial.solution.length})
          key.className='music-key'+(sounding===i?' sounding':'')
          return key
        }))
        keys.className='music-keys'
        const progress=text((showing?'おてほん':'いれた おと')+'　'+(showing?display.length:value.length)+' / '+trial.solution.length)
        progress.className='music-progress'
        progress.setAttribute('aria-live','polite')
        const listen=button(showing?'とめる':'♪ おてほんを きく',()=>{
          const id=++replay
          showing=!showing;display=[];sounding=-1;render()
          if(!showing)return
          const current=()=>id===replay&&session===activeTrial&&dialog.open&&get('menu-title').textContent===trial.title
          trial.solution.forEach((tone,i)=>setTimeout(()=>{
            if(!current())return
            display.push(tone);sounding=tone;audio.pitch(tone);render()
          },90+i*540))
          setTimeout(()=>{if(current()){showing=false;sounding=-1;render()}},trial.solution.length*540+110)
        })
        content.push(listen,keys,progress,button('こたえを たしかめる',()=>{
          if(!puzzleSolved(trial,value))sounding=-1
          tryWin('もういちど おてほんを きいてみよう')
        },{disabled:showing||value.length!==trial.solution.length}))
      }else if(trial.type==='order'){
        const row=grid(value.map((token,i)=>{
          const tile=button(String(trial.tokens[token]),()=>{
            if(bells){sounding=token;audio.pitch(trial.pitches[token],true)}
            if(selected<0){selected=i;swapped=[]}
            else{
              swapped=i===selected?[]:[i,selected]
              ;[value[i],value[selected]]=[value[selected],value[i]]
              selected=-1
            }
            render()
          },{disabled:finishing})
          tile.setAttribute?.('aria-pressed',String(selected===i))
          tile.className='order-tile'+(paving?' paving-tile':delivery?' delivery-tile':'')+(vault?' vault-slot':flower?' flower-tile':bells?' bell-tile':'')+(swapped.includes(i)?' swapped':'')
          if(paving||delivery){tile.dataset.art=String(token);tile.style.setProperty('--stage',String(i))}
          if(bells){
            tile.dataset.bell=String(token)
            tile.classList.toggle('sounding',sounding===token)
            const bell=document.createElement('span');bell.className='bell-picture';bell.setAttribute('aria-hidden','true')
            tile.prepend(bell)
          }
          if(vault){
            const gem=document.createElement('span')
            gem.className='vault-gem';gem.dataset.gem=['rainbow','iron','gold','stone','diamond'][token]
            gem.setAttribute('aria-hidden','true');tile.prepend(gem)
          }
          if(flower||trial.icons?.[token]){
            const icon=document.createElement('span')
            icon.textContent=flower?['🌱','🌼','💧'][token]:trial.icons[token];icon.setAttribute('aria-hidden','true')
            icon.className='trial-stone'
            tile.prepend(icon)
          }
          return tile
        }))
        row.className='order-row'+(paving?' paving-row':delivery?' delivery-row':'')+((paving||delivery)&&finishing?' steps-complete':'')+(vault?' vault-row':flower?' flower-row':bells?' bell-row':'')+(vault&&finishing?' vault-open':'')
        if(bells&&sounding>=0){
          const height=trial.pitches[sounding]
          const echo=text('こだま　'+['低い','まんなか','高い'][height]+' おと　'+['●○○','●●○','●●●'][height])
          echo.className='echo-height';echo.setAttribute('role','status');content.push(echo)
        }
        content.push(text(flower?'あそびかた：2まいの 絵を 1まいずつ おすと、場所が いれかわるよ。':'2つの アイコンを おすと いれかわるよ。'),row,button('こたえを たしかめる',()=>tryWin('まだ じゅんばんが ちがうよ。いれかえて みよう'),{disabled:finishing}))
      }else if(shells){
        const shell=(kind)=>{const item=document.createElement('span');item.className='shell-piece';item.dataset.shell=String(kind%3);item.setAttribute('aria-hidden','true');return item}
        const gathered=value.flatMap(i=>Array.from({length:trial.tokens[i]},(_,n)=>(i+n)%3))
        const basket=document.createElement('div');basket.className='shell-basket'
        basket.append(...Array.from({length:trial.target},(_,i)=>{
          const slot=document.createElement('span');slot.className='shell-slot'+(gathered[i]!==undefined&&i>=lastFill?' just-filled':'')
          if(gathered[i]!==undefined)slot.append(shell(gathered[i]))
          return slot
        }))
        const count=text('かごの かいがら　'+gathered.length+' / '+trial.target+(gathered.length>trial.target?'　おおすぎるよ':''))
        count.setAttribute('role','status');count.className='shell-count'
        const piles=grid(trial.tokens.map((amount,i)=>{
          const used=value.includes(i)
          const choice=button('',()=>{
            lastFill=gathered.length
            value=used?value.filter(j=>j!==i):[...value,i]
            if(!used)audio.play('find')
            render()
          })
          choice.className='shell-pile'
          choice.setAttribute('aria-label','かいがら '+amount+'こ')
          choice.setAttribute('aria-pressed',String(used))
          choice.dataset.pile=String(i+1)
          choice.append(...Array.from({length:amount},(_,n)=>shell(i+n)))
          return choice
        }))
        piles.className='shell-piles'
        content.push(count,basket,piles,button('かずを たしかめる',()=>tryWin()))
      }else if(scales){
        const weights=[1,2].map(side=>value.reduce((total,where,i)=>total+(where===side?trial.tokens[i]:0),0))
        const balanced=weights.every(weight=>weight===trial.target)&&value.every(Boolean)
        const tilt=Math.max(-12,Math.min(12,(weights[1]-weights[0])*1.55))
        const scale=document.createElement('div')
        scale.className='puzzle-scale'+(balanced?' balanced':'')
        const beam=document.createElement('span');beam.className='scale-beam'
        beam.style.setProperty('--before-tilt',lastTilt+'deg');beam.style.setProperty('--tilt',tilt+'deg')
        const pans=[1,2].map(side=>{
          const pan=button((side===1?'左':'右')+'の さら · '+weights[side-1],()=>{
            if(selected<0){toast('まず にもつを えらぼう');return}
            value[selected]=side;selected=-1
            if(puzzleSolved(trial,value))audio.play('find')
            render()
          })
          pan.className='scale-pan'
          const direction=side===1?-1:1
          pan.style.setProperty('--pan-before',lastTilt*direction*1.2+'px')
          pan.style.setProperty('--pan-after',tilt*direction*1.2+'px')
          if(selected>=0)pan.classList.add('ready-pan')
          return pan
        })
        scale.append(beam,...pans)
        lastTilt=tilt
        const cargo=grid(trial.tokens.map((weight,i)=>{
          const item=button(weight+'　'+['まだ のせていない','左の さら','右の さら'][value[i]],()=>{selected=selected===i?-1:i;render()})
          item.className='scale-cargo';item.setAttribute('aria-pressed',String(selected===i))
          const icon=document.createElement('span');icon.textContent=['📦','🧰','🧱'][i];icon.setAttribute('aria-hidden','true');item.prepend(icon)
          return item
        }))
        cargo.className='scale-cargo-list'
        content.push(scale,text(balanced?'ぴったり！ 左右が つりあったよ。':'にもつを えらんで、左か 右の さらを おそう。'),cargo,
          button('えらんだ にもつを おろす',()=>{value[selected]=0;selected=-1;render()},{disabled:selected<0||value[selected]===0}),
          button('てんびんを たしかめる',()=>tryWin('にもつを ぜんぶ のせて、左と 右を '+trial.target+' に しよう')))
      }else if(trial.type==='balance'){
        const totals=value.reduce((sum,side,i)=>{if(side)sum[side-1]+=trial.tokens[i];return sum},[0,trial.base])
        const pan=text('左 '+totals[0]+'　　右 '+totals[1])
        pan.className='trial-score'
        content.push(pan,grid(trial.tokens.map((token,i)=>button(token+' → '+['台','左','右'][value[i]],()=>{
          value[i]=(value[i]+1)%3
          render()
        }))),button('てんびんを たしかめる',()=>tryWin('左右を '+trial.target+' に そろえよう')))
      }else{
        const memory=trial.type==='memory', sum=trial.type==='sum'
        const numbers=sum?value.reduce((total,i)=>total+trial.tokens[i],0):null
        const chart=text(memory&&showing?'お手本　'+display.map(i=>trial.tokens[i]).join(' ・ '):
          sum?'あつめた かず　'+numbers+' / '+trial.target:value.length?'置いた 順　'+value.map(i=>trial.tokens[i]).join(' ・ '):'まだ えらんでいないよ')
        chart.className='trial-score'
        if(mine){
          chart.classList.add('signal-sequence')
          chart.textContent=showing?'おてほん':value.length?'えらんだ あかり':'まだ えらんでいないよ'
          chart.append(...(showing?display:value).map(signal))
        }
        content.push(chart)
        if(memory)content.push(button(showing?'お手本を 閉じる':'お手本を 見る',()=>{
          showing=!showing
          const id=++replay
          display=[]
          render()
          if(!showing)return
          trial.solution.forEach((tone,i)=>setTimeout(()=>{
            if(id!==replay||!dialog.open||get('menu-title').textContent!==trial.title)return
            display.push(tone);audio.play('find',tone);render()
          },i*480))
          setTimeout(()=>{
            if(id!==replay||!dialog.open||get('menu-title').textContent!==trial.title)return
            showing=false;render()
          },trial.solution.length*480+600)
        }))
        content.push(grid(trial.tokens.map((token,i)=>{
          const used=!memory&&value.includes(i)
          const label=sum?token+(trial.unit??'こ')+(used?' ✓':''):String(token)
          const choice=button(label,()=>{
            if(used&&sum)value=value.filter(j=>i!==j)
            else if(!used){
              value.push(i)
              if(memory)audio.play('find',i)
              if(memory&&value.length===trial.solution.length&&!puzzleSolved(trial,value)){
                value=[]
                toast('もういちど はじめから えらぼう')
              }
            }
            render()
          },{disabled:showing||used&&!sum||memory&&value.length>=trial.solution.length})
          if(mine){
            choice.textContent=''
            choice.setAttribute?.('aria-label',trial.tokens[i]+'の ランプ')
            choice.append(signal(i))
          }
          return choice
        })))
        content.push(button('こたえを たしかめる',()=>tryWin()))
      }
      const help=button(clue?'ヒントを とじる':'ヒントを みる',()=>{clue=!clue;swapped=[];turned=-1;render()},{disabled:finishing})
      const reset=button('やりなおす',()=>{
        showing=false;replay++;display=[];selected=-1;swapped=[];turned=-1;sounding=-1;lastFill=0
        value=trial.theme==='stones'||vault?unsolvedOrder(trial.solution):trial.layout?.slice()??(trial.type==='balance'?trial.tokens.map(()=>0):[])
        render()
      },{disabled:finishing})
      const instruction=text(trial.instruction)
      instruction.className='lesson-question'+(trial.icons||vault?' illustrated-order':'')
      open(trial.title,instruction,...content,grid([help,reset]),...(clue?[mine?panelGrid(trial.solution.map(signal)):text(trial.hint)]:[]))
    }
    render()
  }
  function treasure() {
    const data=islands[island],i=island
    if(!state.treasures.includes(i)) {
      state.treasures.push(i);mark('treasure:'+i)
      state.inventory[data.treasure]=(state.inventory[data.treasure]??0)+1
      const chest=markers.find(m=>m.fn===treasure)
      if(chest){
        chest.name='✓ かいふうずみ'
        chest.fn=()=>toast('この たからばこは もう あけたよ')
        if(chest.model.userData.chestLid)chest.model.userData.chestLid.rotation.x=-1.2
      }
      if(i===0)state.outfit['頭']=data.treasure
      if(i===1&&!state.songs.includes(i)) state.songs.push(i)
      if(i===3)state.inventory['おはなのベンチ']=(state.inventory['おはなのベンチ']??0)+1
      if(i===4)state.inventory['ひっさつの石']=1
      if(i===5)awardEgg(state,5)
      toast(data.treasure+' ×1　'+treasureUses[i])
    }else {toast('この たからばこは からっぽだよ');return}
    visual(hero,state.weapon,{...state.outfit,...state.override})
    audio.play('find');persist()
  }
  function waterFlow(){
    for(let i=0;i<18;i++){
      const z=-20+i*.4
      const mesh=art.particle(area,-2+(i%3)*.24,ground(-2,z)+.2,z,0x82e6ff,'bubble')
      mesh.scale.setScalar(.72)
      effects.push({mesh,life:1.65,max:1.65,track:(actor,t)=>{
        actor.position.z=z+t*4
        actor.position.y=ground(actor.position.x,actor.position.z)+.18+Math.sin(t*9+i)*.08
      }})
    }
  }
  function puzzle(){
    const type=islands[island].puzzle
    const trial=type==='song'?
      {title:'ひみつの オカリナ',type:'memory',tokens:['ド','ミ','ソ','ラ'],solution:island===5?[3,1,2,0,3]:[0,2,1,3],instruction:'とびらの おとを おぼえて、おなじ じゅんに ならそう。',hint:island===5?'ラ・ミ・ソ・ド・ラ':'ド・ソ・ミ・ラ'}:
      type==='mirror'?
      hiddenLight:
      hiddenPaving
    openTrial(trial,()=>{close();enter(island,'hidden');toast('ひみつの どうくつへ！')})
  }
  const decorationZone=()=>mode==='island'?'island:'+island:mode==='home'?'home:'+island:mode
  function recognizeGarden(announce=false){
    if(mode!=='base')return
    const placed=state.placed.filter(p=>(p.zone??'base')==='base')
    const closeTo=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<3.8
    const rest=p=>/いす|ベンチ|切り株/.test(p.name)
    const zones=[
      ['森のカフェ','🫖',placed.find(p=>p.name==='丸いテーブル'&&placed.some(q=>rest(q)&&closeTo(p,q)))],
      ['鍛冶屋コーナー','⚒️',placed.find(p=>p.name==='精錬炉'&&placed.some(q=>/作業台|工房/.test(q.name)&&closeTo(p,q)))]
    ].filter(row=>row[2]).map(([name,icon,center])=>({name,icon,center,seats:placed.filter(p=>rest(p)&&closeTo(center,p))}))
    const additions=zones.filter(zone=>!gardenAreas.some(old=>old.name===zone.name))
    gardenAreas=zones
    if(announce&&additions.length)toast(additions.map(zone=>zone.icon+' '+zone.name).join('・')+' が できたよ！')
    return additions.length
  }
  function showFurniture(p){
    const layer=gardenLayer(p.name)
    const m=layer==='床'?groundModel(art.furniture(area,p.name,p.x,p.z,islands[island].accent)):
      marker(p.name,p.x,p.z,()=>placement(p),p.name)
    const obstruction=layer==='床'?null:obstacles.at(-1)
    if(layer==='卓上'){m.position.y+=.72;obstacles.pop()}
    m.rotation.y=p.rotation
    art.lightFurniture(m,p.lit!==false)
    placedViews.set(p,{model:m,obstacle:layer==='家具'?obstruction:null})
  }
  function removeFurniture(p){
    const view=placedViews.get(p)
    if(!view)return
    art.remove(view.model)
    markers=markers.filter(item=>item.model!==view.model)
    obstacles=obstacles.filter(item=>item!==view.obstacle)
    placedViews.delete(p)
  }
  function standUp(){
    if(!seated)return
    const chair=seated
    seated=null
    const points=[0,1,-1,2].map(i=>chair.rotation+i*Math.PI/2)
      .flatMap(angle=>[1.1,1.65].map(distance=>[chair.x+Math.sin(angle)*distance,chair.z+Math.cos(angle)*distance]))
    const open=points.find(([x,z])=>Math.abs(x)<(mode==='home'?7.4:11)&&z>(mode==='home'?-6.5:-17)&&z<(mode==='home'?6.7:13)&&!blockedField(x,z))
    if(open)set(...open)
    else set(0,mode==='home'?3:9.5)
  }
  function sharing(){
    const label=text('かぐの はいちだけを 共有できるよ。コードを もらったら、したに はりつけよう。')
    const output=document.createElement('textarea')
    output.value=houseShare(state.placed)
    output.readOnly=true
    output.setAttribute('aria-label','じぶんの にわの コード')
    output.onclick=()=>output.select()
    const input=document.createElement('textarea')
    input.maxLength=3600
    input.setAttribute('aria-label','ともだちの にわの コード')
    open('にわの しょうたい',label,output,button('コードを コピー',async()=>{
      try{await navigator.clipboard.writeText(output.value);toast('コピーしたよ')}
      catch{output.select();toast('コードを えらんだよ')}
    }),input,button('コードの にわを みる',()=>{
      const layout=readHouseShare(input.value)
      if(!layout){toast('コードを たしかめよう');return}
      guestItems=layout
      close();enter(0,'visit')
    }))
  }
  function placement(p){
    const actions=[]
    if(p.name==='音楽のオルゴール')actions.push(button('オルゴールを ならす',()=>{audio.play('song');toast('♪ オルゴールが なったよ')}))
    if(p.name==='お店の宝箱')actions.push(button('たからものを みる',()=>collection(5)))
    const neighbors=state.placed.filter(q=>q!==p&&(q.zone??'base')===(p.zone??'base')&&Math.hypot(q.x-p.x,q.z-p.z)<2)
    if(p.name==='丸いテーブル'){
      const top=neighbors.find(q=>gardenLayer(q.name)==='卓上'&&Math.hypot(q.x-p.x,q.z-p.z)<.3)
      if(top)actions.push(button('卓上ランタンを しらべる',()=>placement(top)))
    }
    if(p.name==='休息のテント')actions.push(button('ひとやすみ',()=>{
      state.hp=MAX_HP(state.level);audio.play('find');persist();close();toast('HPが いっぱいに なったよ')
    }))
    if(p.name==='航海の地図台')actions.push(button('しまの ちずを ひらく',travel))
    if(p.name==='精錬炉')actions.push(button('石12こ → 鉄3こ',()=>{
      if(state.bag[1]<12||state.bag[2]>996)return
      deposit(state,1,-12);deposit(state,2,3);mark('material:2');persist();close();audio.play('find');toast('鉄が 3こ できたよ')
    },{disabled:state.bag[1]<12||state.bag[2]>996}))
    if(p.name==='小さな畑'){
      actions.push(button(p.growAt?'しゅうかく':'たねを まく',()=>{
        if(!p.growAt){
          p.growAt=Date.now()+(neighbors.some(q=>q.name==='庭のポンプ')?25000:60000)
          toast('たねを まいたよ')
        }else if(Date.now()<p.growAt){toast('もうすこし まとう');return}
        else {p.growAt=0;deposit(state,0,12);toast('木の そざい ×12')}
        persist();close()
      }))
    }
    if(p.name==='庭のポンプ')actions.push(button('みずを くむ',()=>{
      const crop=neighbors.find(q=>q.name==='小さな畑'&&q.growAt>Date.now())
      if(crop){crop.growAt=Math.min(crop.growAt,Date.now()+8000);persist()}
      audio.play('bubble');close();toast(crop?'はたけに みずが とどいたよ':'みずが くめたよ')
    }))
    if(p.name==='水車')actions.push(button('水車を うごかす',()=>{
      const stream=neighbors.some(q=>q.name==='小川のタイル')
      if(!stream){toast('ちかくに 小川を つくろう');return}
      if((p.readyAt??0)>Date.now()){toast('もうすこし まとう');return}
      p.readyAt=Date.now()+60000;deposit(state,0,6);persist();close();audio.play('find');toast('水車が まわった！ 木の そざい ×6')
      const model=placedViews.get(p)?.model
      if(model)model.userData.spinUntil=clock+2
    }))
    if(p.name==='鳥の水浴び場')actions.push(button('小鳥を よぶ',()=>{
      if(p.birdUntil>clock){toast('もう 小鳥が きているよ');return}
      p.birdUntil=clock+8
      const bird=art.character(area,{kind:'duck',coat:0xffeed8,variant:7})
      bird.root.scale.setScalar(.38);bird.root.position.set(p.x+.35,ground(p.x,p.z),p.z+.32)
      visual(bird,null,{})
      effects.push({mesh:bird.root,life:7,max:7,track:(_,t)=>art.animate(bird,clock,false,t<.2?'cheer':'',t)})
      close();audio.play('song');toast('小鳥が あそびに きたよ')
    }))

    if(p.name.includes('ベンチ')||p.name.includes('いす')||p.name.includes('切り株'))actions.push(button('すわる',()=>{
      close()
      set(p.x+Math.sin(p.rotation)*.22,p.z+Math.cos(p.rotation)*.22)
      hero.root.rotation.y=p.rotation;seated=p
      toast('すこし ひとやすみ')
    }))
    if(p.name.includes('ランプ')||p.name.includes('ランタン'))actions.push(button(p.lit===false?'あかりを つける':'あかりを けす',()=>{
      p.lit=p.lit===false
      art.lightFurniture(placedViews.get(p)?.model,p.lit)
      persist();close()
    }))
    if(p.name==='低い本だな')actions.push(button('えほんを よむ',()=>journal()))
    if(p.name.includes('工房')||p.name.includes('作業台'))actions.push(button('ここで クラフト',()=>craft()))
    open(p.name,...actions,...(mode==='base'||mode==='home'?[button('はいちを かえる',()=>editor())]:[]),
      button('しまう',()=>{
        state.placed=state.placed.filter(o=>o!==p)
        state.inventory[p.name]=(state.inventory[p.name]??0)+1
        removeFurniture(p);recognizeGarden();persist();close()
      }))
  }
  const gardenIcon=name=>({stone:'🪨',fence:'🪵',plot:'🌱',pump:'🚰',birds:'🐦',stump:'🪵',forge:'🔥',tent:'⛺',map:'🗺️',water:'💧',wheel:'⚙️',tableLamp:'🏮'})[gardenShape(name)]??(/ランプ|ランタン/.test(name)?'🏮':name.includes('テーブル')?'🫖':name.includes('本だな')?'📚':/いす|ベンチ/.test(name)?'🪑':/花|プランター/.test(name)?'🌷':/工房|作業台/.test(name)?'🛠️':'🏡')
  function editor(preselect){
    if(mode!=='home'&&mode!=='base')return
    close();standUp();resetInput()
    const panel=get('garden-editor')
    const zone=decorationZone(), room=mode==='home', cols=room?8:12, rows=room?8:14
    const stock=[...recipes.filter(r=>r.kind==='furniture'||r.kind==='building'),...localFurniture.map(([name])=>({name})),...treasureFurniture]
    let draft=state.placed.filter(p=>(p.zone??'base')===zone).map(p=>({...p}))
    const history=[]
    const totals={...state.inventory}
    for(const item of draft)totals[item.name]=(totals[item.name]??0)+1
    const groups=['くらし・おにわ','あそび・なかま','ぼうけん・しせつ','ギミック・とくべつ']
    let category=0, layer=preselect?gardenLayer(preselect):'家具', picked=preselect??null, selected=-1, gesture=null, armed=false
    const board=get('garden-grid'),palette=get('garden-palette'), controls=get('garden-controls'), note=get('garden-note')
    const inventory=name=>(totals[name]??0)-draft.filter(p=>p.name===name).length
    const cell=(p)=>nearestGardenCell(mode,p)
    const matches=(i,l)=>draft.find(p=>cell(p)===i&&gardenLayer(p.name)===l)
    const fixed=i=>{
      const p=gardenPosition(mode,i)
      return fixedGardenObstacles[mode].some(o=>Math.abs(p.x-o.x)<o.rx&&Math.abs(p.z-o.z)<o.rz)
    }
    const at=(i,wanted)=>matches(i,wanted)??matches(i,'卓上')??matches(i,'家具')??matches(i,'床')
    const surface=i=>matches(i,'家具')?.name==='丸いテーブル'
    const placementIssue=(i,kind)=>matches(i,kind)?'ここには もう かぐが あるよ':fixed(i)&&kind!=='床'?'ここには おけないよ':kind==='卓上'&&!surface(i)?'ひかる テーブルの 上に おこう':''
    const canPlaceAt=i=>Boolean(picked&&inventory(picked)>0&&!placementIssue(i,layer))
    const snapshot=()=>draft.map(p=>({...p}))
    const saveHistory=snap=>{history.push(snap);if(history.length>30)history.shift()}
    const removeAt=i=>{
      const target=matches(i,layer)
      draft=draft.filter(p=>p!==target&&!(layer==='家具'&&cell(p)===i&&gardenLayer(p.name)==='卓上'))
    }
    const tiles=Array.from({length:cols*rows},(_,i)=>{
      const tile=button('',()=>{
        selected=i
        const before=snapshot()
        if(picked&&place(i))saveHistory(before)
        else if(!picked||layer!=='卓上'){const target=at(i);if(target){layer=gardenLayer(target.name);picked=null}}
        render()
      })
      tile.className='garden-cell';tile.dataset.cell=String(i)
      return tile
    })
    board.style.gridTemplateColumns='repeat('+cols+',1fr)'
    board.style.gridTemplateRows='repeat('+rows+',1fr)'
    board.replaceChildren(...tiles)
    function message(value){storyText(note,value)}
    function place(i){
      if(!canPlaceAt(i))return false
      draft.push({name:picked,...gardenPosition(mode,i),rotation:0,zone})
      return true
    }
    function move(i,to){
      const source=matches(i,layer)
      if(!source||i===to||placementIssue(to,layer))return
      const position=gardenPosition(mode,to)
      if(layer==='家具'){
        const top=matches(i,'卓上')
        if(top)Object.assign(top,position)
      }
      Object.assign(source,position);selected=to
    }
    function render(){
      const stacked=draft.reduce((all,p)=>{
        const i=cell(p)
        ;(all[i]??=[]).push(p)
        return all
      },{})
      tiles.forEach((tile,i)=>{
        tile.textContent=''
        tile.classList.toggle('fixed',fixed(i))
        tile.classList.toggle('focused',i===selected)
        const suggested=canPlaceAt(i)
        tile.classList.toggle('placement-ready',suggested)
        tile.classList.toggle('table-ready',suggested&&layer==='卓上')
        for(const p of stacked[i]??[]){
          const mark=document.createElement('span')
          mark.className='garden-object'
          mark.dataset.layer=gardenLayer(p.name)
          mark.dataset.shape=gardenShape(p.name)
          mark.textContent=gardenIcon(p.name)
          const direction=document.createElement('i')
          direction.style.transform='rotate('+p.rotation+'rad)'
          mark.append(direction)
          mark.classList.toggle('chosen',i===selected&&!picked&&gardenLayer(p.name)===layer)
          tile.append(mark)
        }
        tile.setAttribute('aria-label',(i%cols+1)+'れつ '+(Math.floor(i/cols)+1)+'だん '+(stacked[i]?.map(p=>p.name).join('、')??'あき')+(suggested?'、ここに おける':''))
      })
      const target=!picked&&matches(selected,layer)
      controls.hidden=!target
      controls.replaceChildren(...(target?[
        text(target.name),
        button('まわす',()=>{saveHistory(snapshot());target.rotation+=Math.PI/2;render()}),
        button('しまう',()=>{saveHistory(snapshot());removeAt(selected);render()})
      ]:[]))
      const categoryBar=get('garden-tabs'),tabX=categoryBar.querySelector?.('.filter-tabs')?.scrollLeft??0
      categoryBar.replaceChildren(tabs(['すべて','おにわ','あそび','ぼうけん','とくべつ'],category,i=>{category=i;palette.scrollTop=0;render()}))
      const tabRow=categoryBar.querySelector?.('.filter-tabs')
      if(tabRow)tabRow.scrollLeft=tabX
      const scroll=palette.scrollTop
      palette.replaceChildren(panelGrid(stock.filter(p=>(totals[p.name]??0)>0&&(!category||gardenCategory(p.name)===groups[category-1])).map(item=>{
        const icon=iconTile(item.name,gardenIcon(item.name),'×'+inventory(item.name),()=>{
          picked=picked===item.name?null:item.name;layer=gardenLayer(item.name);armed=false;selected=-1;render()
        })
        icon.setAttribute('aria-pressed',String(picked===item.name))
        return icon
      })))
      palette.scrollTop=scroll
      get('garden-undo').disabled=!history.length
      const combos=draft.some(p=>p.name==='水車'&&draft.some(q=>q.name==='小川のタイル'&&Math.hypot(p.x-q.x,p.z-q.z)<2))
      const hasTarget=Boolean(picked&&tiles.some((_,i)=>canPlaceAt(i)))
      const issue=selected>=0&&picked?placementIssue(selected,layer):''
      const title=picked?(inventory(picked)<1?'もちものが ないよ':layer==='卓上'&&!hasTarget?'あいている テーブルが ひつようだよ':issue||(layer==='卓上'?'ひかる テーブルの 上に おこう':'ひかる マスに '+picked+' を おこう')):combos?'水車と 小川が つながった！':'かぐを えらんで、マスを おそう'
      message(armed?'もういちど おすと この場所の かぐを 全部しまうよ':title)
    }
    const hit=event=>{
      const tile=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-cell]')
      return tile&&board.contains(tile)?Number(tile.dataset.cell):-1
    }
    board.onpointerdown=e=>{
      const i=hit(e)
      if(i<0||gesture)return
      e.preventDefault();board.setPointerCapture(e.pointerId)
      const pointed=document.elementFromPoint(e.clientX,e.clientY)?.closest('.garden-object')?.dataset.layer
      const source=at(i,picked?layer:pointed)
      if(source&&!canPlaceAt(i)&&(!picked||layer!=='卓上')){layer=gardenLayer(source.name);picked=null}
      gesture={id:e.pointerId,from:i,last:i,before:snapshot(),paint:Boolean(picked)&&(layer==='床'||picked==='木のさく'),changed:false}
      armed=false;selected=i
      if(gesture.paint)gesture.changed=place(i)
      render()
    }
    board.onpointermove=e=>{
      if(!gesture||gesture.id!==e.pointerId)return
      const i=hit(e)
      if(i<0||i===gesture.last)return
      if(gesture.paint){
        const a=gesture.last,x0=a%cols,y0=Math.floor(a/cols),x1=i%cols,y1=Math.floor(i/cols)
        const span=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))
        for(let j=1;j<=span;j++){
          const x=Math.round(x0+(x1-x0)*j/span),y=Math.round(y0+(y1-y0)*j/span)
          if(place(y*cols+x))gesture.changed=true
        }
      }
      gesture.last=i;selected=i;render()
    }
    board.onpointerup=e=>{
      if(!gesture||gesture.id!==e.pointerId)return
      const {from,last,before,paint,changed}=gesture
      if(!paint){
        if(!picked&&matches(from,layer)&&last!==from)move(from,last)
        else if(picked&&last===from)place(from)
      }
      if(changed||JSON.stringify(draft)!==JSON.stringify(before))saveHistory(before)
      gesture=null
      render()
    }
    board.onpointercancel=()=>{if(gesture)draft=gesture.before;gesture=null;render()}
    get('garden-undo').onclick=()=>{if(history.length){draft=history.pop();armed=false;render()}}
    get('garden-clear').onclick=()=>{
      if(armed){saveHistory(snapshot());draft=[];selected=-1;armed=false}
      else armed=true
      render()
    }
    get('garden-done').onclick=()=>{
      for(const name of Object.keys(totals))state.inventory[name]=inventory(name)
      for(const p of state.placed.filter(p=>(p.zone??'base')===zone))removeFurniture(p)
      state.placed=state.placed.filter(p=>(p.zone??'base')!==zone).concat(draft)
      for(const p of draft)showFurniture(p)
      if(blockedField(heroAt().x,heroAt().z)){
        for(let i=0;i<cols*rows;i++){
          const {x,z}=gardenPosition(mode,i)
          if(!blockedField(x,z)){set(x,z);break}
        }
      }
      panel.hidden=true;persist();audio.play('find');if(!recognizeGarden(true))toast('にわの はいちを ほぞんしたよ')
    }
    panel.hidden=false
    render()
  }
  function gardenTalk(ally){
    if(!ready()||mode!=='base'||!ally.gardenIcon||dist(ally.model.root.position)>2.3)return
    const name=friends[ally.id]?.[0]??'なかま'
    ally.model.root.rotation.y=Math.atan2(heroAt().x-ally.model.root.position.x,heroAt().z-ally.model.root.position.z)
    const tea=ally.gardenIcon==='🫖'
    audio.play('find')
    burst(ally.model.root.position,0xffd997,'star',5)
    open(name,text(tea?'おちゃ、いい におい！ となりで ひとやすみ しよう。':'ここは きもちが いいね。もう すこし やすんで いこう。'),button('また あとで',close))
  }
  function interact(){
    if(!ready())return
    if(seated){standUp();return}
    if(pending?.fn){pending.fn();return}
    const node=pending
    if(!node||action?.type==='roll')return
    faceTo(node.model.position)
    action={type:node.id===0?'chop':'gather',t:0,life:.32}
    node.until=Date.now()+[22,25,35,45,60,90][node.id]*1000
    deposit(state,node.id,3);mark('material:'+node.id)
    burst(node.model.position,0xffdc9a,'star',8)
    toast(materials[node.id]+' ×3');audio.play('find');persist()
  }
  function lift(mesh){
    mesh.position.y+=ground(mesh.position.x,mesh.position.z)
    return mesh
  }
  const fieldWarning=(zone,color)=>lift(art.warning(area,zone,color))
  function burst(p,color,type,count) {
    for(let i=0;i<count;i++) {
      const angle=i*6.283/count
      effects.push({mesh:art.particle(area,p.x,ground(p.x,p.z)+.55,p.z,color,type),vx:Math.cos(angle)*3,vz:Math.sin(angle)*3,life:.72,max:.72})
    }
  }
  function floating(p,n,incoming=false) {
    const [x,y]=project(p)
    const label=text(typeof n==='number'&&n<1?n.toFixed(1):String(Math.round(n)))
    label.className=incoming?'damage incoming':'damage'
    label.style.left=clamp(x,6,94)+'%'
    label.style.top=clamp(y,18,86)+'%'
    get('fx').append(label)
    label.addEventListener('animationend',()=>label.remove(),{once:true})
  }
  function hit(enemy,amount,charged=true) {
    if(enemy.hp<=0||!reachable(enemy))return
    if(charged)amount=normalDamage(amount)
    if(enemy.boss){
      const armor=mode==='island'?bossProfiles[island].armor:.1
      const opening=enemy.recovery>0&&enemy.recovery<=1.15
      amount=bossDamage(amount,state.level,armor,enemy.max,!charged)
      if(charged){
        const multiplier=opening?1.4:1
        amount=Math.min(amount,enemy.guard)*multiplier
        enemy.guard=Math.max(0,enemy.guard-amount)
      }
    }
    enemy.hp-=amount
    if(amount>0){enemy.flash=.22;enemy.poseHold=charged?.045:.065}
    const impact=enemy.model.root.position
    burst(impact,charged?0xffdb80:0xffaade,charged?'spark':'star',charged?4:7)
    if(amount>=.05)floating(enemy.model.root.position,amount)
    if(charged)state.charge=Math.min(100,state.charge+chargePerHit(enemy.boss))
    if(enemy.hp>0)return
    enemy.fall={t:0,scale:enemy.model.root.scale.x}
    for(const m of enemy.warnings??[])art.remove(m)
    enemy.warnings=[]
    burst(impact,0xffc57c,'star',enemy.boss?22:8)
    const xp=enemy.boss?150+island*230:24+island*30,bells=enemy.boss?115+island*45:12
    const earnsXP=state.level<100
    gainXP(state,xp)
    state.bells+=bells
    for(const id of state.party)state.allies[id]=Math.min(100,(state.allies[id]??1)+(enemy.boss?3:1))
    const pet=state.pets.find(p=>p.id===state.activePet)
    if(pet){
      const bond=pet.bond??0
      if(petGrowth(pet,enemy.boss)){creatureImages.delete('pet:'+pet.id);addCompanions()}
      if(bond<6&&pet.bond>=6)toast('ペットの とくせいを えらべるよ！')
    }
    if(enemy.boss){
      audio.play('boss');defeat(state)
      if(mode==='island'){
        const firstClear=!state.cleared.includes(island)
        if(firstClear)state.cleared.push(island)
        mark('boss:'+island)
        state.unlocked=Math.max(state.unlocked,Math.min(5,island+1))
        state.level=Math.max(state.level,[5,13,23,33,43,53][island])
        defeat(state)
        for(const id of islands[island].rescue) {
          if(!state.rescued.includes(id))state.rescued.push(id)
          mark('friend:'+id)
        }
        const won=island, lastIsland=won===islands.length-1
        const choices=[lastIsland?['⌂ おうちへ かえる',()=>{enter(0,'base');persist()}]:
          ['⛵ '+islandStory[won+1].island+'へ しゅっぱつ',()=>{arrival(won+1);persist()}],
          ['🔍 このしまを たんけんする']]
        if(!firstClear)choices.reverse()
        resetInput()
        celebration={t:0,position:impact.clone(),done:()=>showStory('victory',
          lastIsland?'ぼうけん クリア！':'しま クリア！',islandStory[won].boss+'に\nかった！',
          storyChapterPages(won).ending,choices,['◇ +'+bells+' ベル',...(earnsXP?['★ +'+xp+' けいけんち']:[])])}
      }else if(mode==='hidden'){
        if(!state.hidden.includes(island))state.hidden.push(island)
        awardEgg(state,island);mark('hidden:'+island)
        toast('ボスの たまごを みつけた！')
      }else if(mode==='deep'){awardEgg(state,6);mark('extra:deep');toast('たこりんの たまごを みつけた！')}
      else if(mode==='secret'){awardEgg(state,7);mark('extra:secret');toast('マグレガーさんを たおした！')}
      else if(mode==='season'){awardEgg(state,8+['ふゆ','はる','なつ','あき'].indexOf(season.name));mark('extra:'+season.name);toast(season.name+'の たまごを みつけた！')}
      else {
        const prize=islands[voyage.prize].treasure
        state.inventory[prize]=(state.inventory[prize]??0)+1
        deposit(state,voyage.prize,8)
        toast(prize+'を みつけた！')
      }
    }
    persist()
  }
  function faceTo(p) {
    const x=p.x-heroAt().x,z=p.z-heroAt().z
    const distance=Math.hypot(x,z)
    if(distance<.05)return
    face=[x/distance,z/distance]
    hero.root.rotation.y=Math.atan2(x,z)
  }
  const gateLocked=()=>mode==='island'&&!state.routeGates.includes(island)
  const separated=(a,b)=>gateLines.some(z=>(a<z)!==(b<z))
  const reachable=enemy=>!separated(heroAt().z,enemy.model.root.position.z)
  const mazeStops=(x,z)=>gateLines.some(line=>Math.abs(z-line)<.6)||maze.some(wall=>blocksStep(wall,x,z))
  const blockedField=(x,z)=>mazeStops(x,z)
    ||obstacles.some(o=>Math.abs(o.x-x)<(o.rx??1.45)&&Math.abs(o.z-z)<(o.rz??1.13))
    ||nodes.some(n=>n.model.visible&&Math.hypot(n.model.position.x-x,n.model.position.z-z)<(n.id===0?.48:.55))
  function clearTrail(a,b) {
    if(separated(a.z,b.z))return false
    if(!maze.length)return true
    const samples=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.48)
    for(let i=1;i<samples;i++){
      const t=i/samples
      if(mazeStops(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false
    }
    return true
  }
  function moveAroundWall(position,dx,dz){
    if(!mazeStops(position.x+dx,position.z))position.x+=dx
    if(!mazeStops(position.x,position.z+dz))position.z+=dz
  }
  function attackTarget(position,reach) {
    return enemies.filter(e=>e.hp>0&&reachable(e)&&e.model.root.position.distanceTo(position)<reach&&clearTrail(position,e.model.root.position))
      .sort((a,b)=>a.model.root.position.distanceTo(position)-b.model.root.position.distanceTo(position))[0]
  }
  const weaponReach=weapon=>weapon==='sword'?2.75:6.4
  function strike() {
    if(!ready()||impactTime>0||action||attackIn>0)return
    const weapon=state.weapon, h=heroAt()
    const reach=weaponReach(weapon)
    const enemy=attackTarget(h,reach)
    if(enemy)faceTo(enemy.model.root.position)
    attackIn=weapon==='sword'?.34:.55
    action={type:weapon,life:.32,t:0}
    audio.play(weapon==='sword'?'hit':'staff')
    if(weapon==='staff'){
      shots.push({mesh:art.particle(area,h.x,h.y+1.1,h.z,0xf5a8ff,'bubble'),enemy,t:0,
        target:{x:h.x+face[0]*reach,z:h.z+face[1]*reach,y:0},damage:power(state)*1.12,color:0xf4a7ff})
    }else{
      effects.push({mesh:lift(art.slash(area,h.x,h.z,hero.root.rotation.y)),vx:0,vz:0,life:.29,max:.29,sweep:true})
      if(enemy)hit(enemy,power(state))
    }
  }
  function hurt(amount,origin) {
    if(invincible>0)return
    const h=heroAt(), dx=h.x-origin.x,dz=h.z-origin.z,d=Math.hypot(dx,dz)
    standUp()
    amount=Math.max(1,Math.round(amount*(1-defense(state))))
    state.hp=Math.max(0,state.hp-amount)
    invincible=.56;impactTime=.34
    recoilDir=d>.05?[dx/d,dz/d]:[-face[0],-face[1]]
    action=null
    hero.root.rotation.y=Math.atan2(-recoilDir[0],-recoilDir[1])
    burst(h,0xeee0bc,'dust',5)
    floating(h,'−'+Math.round(amount),true)
    burst(h,0xff7d69,'spark',8)
    get('ouch').classList.remove('react')
    requestAnimationFrame(()=>get('ouch').classList.add('react'))
    audio.play('hit')
  }
  function dodge() {
    if(!ready()||impactTime>0||action?.type==='roll')return
    const [x,z]=direction()
    const vector=[x,z]
    const magnitude=Math.hypot(...vector)
    action={type:'roll',t:0,life:.38,dir:magnitude>.1?vector.map(v=>v/magnitude):face}
    invincible=.74;audio.play('roll')
  }
  function special() {
    if(!ready()||cutin||impactTime>0||action?.type==='roll'||action?.type==='special')return
    if(state.charge<100){toast('てきに あてて ゲージを ためよう');return}
    const skill=skills[state.skill]
    state.charge=0
    invincible=Math.max(invincible,.38)
    const origin=heroAt().clone()
    const closest=attackTarget(origin,skill.range)
    if(closest)faceTo(closest.model.root.position)
    const facing=[...face]
    const show=state.cutinMode===2||(state.cutinMode===1&&clock-lastCutin>=8)
    cutin={t:0,skill,origin,facing,damage:specialDamage(state,skill),show}
    if(show){
      lastCutin=clock
      get('cutin').querySelector?.('span')?.replaceChildren(skill.name+'！')
      get('cutin').hidden=false
    }
    action=null
    audio.play(skill.effect)
    persist()
  }
  function showSkillField({skill,origin,facing,damage}) {
    const zone=skillArea(skill,origin,facing)
    const within=enemy=>enemy.hp>0&&reachable(enemy)&&skillHits(skill,origin,facing,enemy.model.root.position)
      &&clearTrail(origin,enemy.model.root.position)
    const struck=new Set()
    const apply=enemy=>{
      if(enemy.hp<=0||struck.has(enemy))return
      struck.add(enemy)
      enemy.slow=Math.max(enemy.slow,skill.slow??0)
      enemy.stun=Math.max(enemy.stun,skill.stun??0)
      hit(enemy,damage,false)
    }
    const add=(mesh,life=.9,vy=0)=>effects.push({mesh,life,max:life,vx:0,vz:0,vy})
    const particle=(x,y,z,type=skill.effect,color=skill.color)=>art.particle(area,x,ground(x,z)+y,z,color,type)
    function impact(point,radius) {
      for(const enemy of enemies){
        const at=enemy.model.root.position
        if(within(enemy)&&Math.hypot(at.x-point.x,at.z-point.z)<radius)apply(enemy)
      }
    }
    function fall(mesh,from,to,duration,complete){
      effects.push({mesh,life:duration,max:duration,vx:0,vz:0,vy:0,track:(actor,t)=>{
        actor.position.y=from+(to-from)*t*t
      },complete})
    }
    const candidates=enemies.filter(within)
    if(skill.shape==='strike'){
      const target=candidates.sort((a,b)=>Math.hypot(a.model.root.position.x-origin.x,a.model.root.position.z-origin.z)
        -Math.hypot(b.model.root.position.x-origin.x,b.model.root.position.z-origin.z))[0]
      const point=target?.model.root.position.clone()??{x:origin.x+facing[0]*2,z:origin.z+facing[1]*2}
      const mesh=particle(point.x,4.4,point.z)
      mesh.scale.multiplyScalar(2.7)
      const y=ground(point.x,point.z)
      fall(mesh,y+4.4,y+.55,.31,()=>{
        burst(point,skill.color,'star',15)
        if(target&&within(target)&&Math.hypot(target.model.root.position.x-point.x,target.model.root.position.z-point.z)<1.7)apply(target)
      })
    }else if(skill.shape==='cone'||skill.shape==='beam'){
      const rainbow=skill.shape==='beam'
      const colors=[0xff7d9f,0xffc16b,0x95d9ac,0x82c9ff,0xc99de7]
      const points=candidates.map(e=>e.model.root.position.clone())
      for(let n=0;n<(rainbow?8:11);n++){
        const d=skill.range*(n+1)/(rainbow?9:12)
        const spread=rainbow?((n%3)-1)*.84:Math.sin(n*2.4)*d*.43
        points.push({x:origin.x+facing[0]*d+facing[1]*spread,z:origin.z+facing[1]*d-facing[0]*spread})
      }
      for(const [i,p] of points.entries()){
        const y=ground(p.x,p.z)
        const color=rainbow?colors[i%colors.length]:skill.color
        const height=rainbow?6.9+(i%3)*.85:3.8+(i%4)*.65
        const mesh=rainbow
          ?art.energy(area,{x:p.x,y:y+height,z:p.z},{x:p.x,y:y+height+2.25,z:p.z},color,.21)
          :particle(p.x,height,p.z,'bubble',color)
        if(!rainbow)mesh.scale.multiplyScalar(1.45)
        fall(mesh,y+height,y+.33,(rainbow?.34:.26)+(i%4)*.07,()=>{
          impact(p,rainbow?1.48:1.6)
          burst(p,color,rainbow?'star':'bubble',rainbow?7:4)
          if(rainbow){
            const column=art.energy(area,{x:p.x,y:y+.25,z:p.z},{x:p.x,y:y+3.65,z:p.z},color,.19)
            effects.push({mesh:column,life:.47,max:.47,vx:0,vz:0,vy:0,energy:true})
          }
        })
      }
    }else{
      add(fieldWarning(zone,skill.color))
      for(let i=0;i<12;i++){
        const a=i*2.4,r=Math.sqrt((i+1)/12)*zone.radius*.88
        add(particle(zone.x+Math.sin(a)*r,.3,zone.z+Math.cos(a)*r),1.05,skill.shape==='circle'?1.1:.18)
      }
      candidates.forEach(apply)
      if(skill.heal){state.hp=Math.min(MAX_HP(state.level),state.hp+MAX_HP(state.level)*skill.heal);persist()}
    }
  }
  function travel() {
    const move=(i,next)=>{close();if(next==='island')arrival(i);else enter(i,next);persist()}
    const unlocked=state.cleared.includes(5)
    const allClear=islands.every((_,i)=>state.cleared.includes(i))
    const paid=iconTile('ふしぎな 島','⛵','100ベル',()=>{
      open('ふしぎな 島',text('100ベル つかって いきますか？'),button('100ベルで しゅっぱつ',()=>{
        if(state.bells<100)return
        state.bells-=100;voyage=rollVoyage();move(voyage.island,'voyage')
      },{disabled:state.bells<100}),button('もどる',travel))
    },!unlocked)
    paid.classList.add('paid-trip')
    const mapPanel=document.createElement('div')
    mapPanel.className='sea-chart'
    const points=[[18,88],[46,77],[76,64],[48,53],[19,44],[47,31],[56,12],[84,25]]
    const routes=document.createElement('div')
    routes.className='route-thread'
    routes.setAttribute('aria-hidden','true')
    const line=indices=>'<polyline points="'+indices.map(i=>points[i].join(',')).join(' ')+'"/>'
    routes.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none">'+line([0,1,2,3,4,5,6])+line([6,7])+'</svg>'
    mapPanel.append(routes)
    const compass=document.createElement('span');compass.className='sea-compass';compass.textContent='N ✥';compass.setAttribute('aria-hidden','true');mapPanel.append(compass)
    const locations=[
      {name:'おうち',icon:'🏡',note:'なかまと ひとやすみ。庭の かぐを ならべられるよ。',mode:'base'},
      ...islands.map((data,i)=>({name:data.name,icon:['🌷','🎶','⛲','🏘️','⛰️','🏰'][i],note:['川と 花の こみち','音を たよりに すすむ島','水門で 川の ながれを かえる島','島だけの おみせと いしだたみ','金色の 岩が つらなる こうざん','王国の お城と 海の 灯台'][i],material:materialIcons[i]+' '+materials[i],mode:'island',i,locked:i>state.unlocked})),
      {name:'そざいの島',icon:'💎',note:allClear?'なぞを といて たくさんの 素材を ひろおう。':'6つの島を クリアすると いけるよ。',material:allClear?materials.join('・'):'',mode:'materials',locked:!allClear}
    ]
    // The field mode, not the saved story island, identifies the active place.
    const originMode=mode==='home'?homeReturn?.mode??'base':mode
    const originIsland=mode==='home'?homeReturn?.island??island:island
    let here=locations.findIndex(loc=>loc.mode===originMode&&(originMode!=='island'||loc.i===originIsland))
    if(here<0){
      const names={deep:'海の そこ',hidden:'ひみつの どうくつ',secret:'マグレガーさんの にわ',season:season.boss,voyage:'ふしぎな 島',visit:'ともだちの にわ'}
      here=locations.length
      locations.push({name:names[originMode]??'いまの ばしょ',icon:'⚓',note:'いま いる ばしょだよ。',mode:originMode})
      points.push([17,17])
    }
    const current=text('いま ここ　'+locations[here].name);current.className='sea-current'
    const footer=document.createElement('div');footer.className='sea-footer'
    const extras=button('ほかの 行き先',()=>open('ほかの 行き先',paid,
      panelGrid([iconTile('マグレガーさん','🌱',mode==='secret'?'いま ここ':'ちょうせん',()=>move(5,'secret'),!unlocked||mode==='secret'),
        iconTile(season.boss,'🍂',mode==='season'?'いま ここ':'きせつの ちょうせん',()=>move(0,'season'),!unlocked||mode==='season')]),
      button('海図に もどる',travel)))
    const info=document.createElement('div');info.className='sea-detail'
    const boat=document.createElement('span');boat.className='sea-boat';boat.textContent='⛵';boat.hidden=true;mapPanel.append(boat)
    const position=(node,point)=>{node.style.setProperty('--sea-x',point[0]+'%');node.style.setProperty('--sea-y',point[1]+'%')}
    let sailing=false
    function sail(i){
      if(sailing)return
      sailing=true
      const start=points[here<0?0:here],end=points[i]
      position(boat,start);boat.hidden=false
      const loc=locations[i]
      footer.replaceChildren(button(loc.name+'へ しゅっぱつ中',()=>{},{disabled:true}))
      const indices=here>=8?[here,0]:[here]
      while(indices.at(-1)!==i)indices.push(indices.at(-1)+Math.sign(i-indices.at(-1)))
      const animation=boat.animate?.(indices.map(j=>({left:points[j][0]+'%',top:points[j][1]+'%'})),{duration:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?80:1050,fill:'forwards'})
      position(boat,end)
      const arrive=()=>{if(dialog.open&&mapPanel.isConnected)move(loc.i??0,loc.mode)}
      if(animation)animation.onfinish=arrive;else arrive()
    }
    function select(i){
      if(sailing)return
      const loc=locations[i]
      pins.forEach((pin,j)=>pin.setAttribute('aria-pressed',String(i===j)))
      const title=document.createElement('strong');title.textContent=(i===here?'いま ここ　':'えらんだ 島　')+loc.name
      let landscape
      if(loc.mode==='island'){
        landscape=paintStory(document.createElement('div'),storyChapterPages(loc.i).arrival[0].art)
      }else if(loc.mode==='base'||loc.mode==='materials'){
        landscape=document.createElement('div')
        landscape.className='sea-side-art'
        landscape.dataset.scene=loc.mode
        landscape.setAttribute('role','img')
        landscape.setAttribute('aria-label',loc.mode==='base'?'花に囲まれたウサギのおうち':'鉱石と小道が見えるそざいの島')
      }
      landscape?.classList.add('sea-landscape')
      const description=document.createElement('div');description.className='sea-summary'
      description.append(title,text(loc.note))
      if(loc.material)description.append(text('とれる そざい　'+loc.material))
      info.replaceChildren(...(landscape?[landscape]:[]),description)
      if(i===here)footer.replaceChildren(button('いま ここ',()=>{},{disabled:true}),extras)
      else if(loc.locked)footer.replaceChildren(button('まだ いけないよ',()=>{},{disabled:true}),extras)
      else footer.replaceChildren(button(loc.name+'へ しゅっぱつ',()=>sail(i)),extras)
    }
    const pins=locations.map((loc,i)=>{
      const pin=button('',()=>select(i));position(pin,points[i]);pin.className='sea-pin'
      pin.setAttribute('aria-label',loc.name+(i===here?'、いま ここ':loc.locked?'、まだ いけない':''))
      const art=document.createElement('span');art.className='sea-land';art.textContent=loc.locked?'☁️':loc.icon
      const name=document.createElement('span');name.className='sea-name';name.textContent=loc.name
      pin.append(art,name)
      if(i===here){pin.setAttribute('aria-current','location');const mark=document.createElement('small');mark.textContent='いまここ';pin.append(mark)}
      mapPanel.append(pin);return pin
    })
    select(here)
    open('ふねで おでかけ',current,mapPanel,info,footer)
    dialog.dataset.screen='voyage'
    dialog.scrollTop=0

  }
  const materialIcons=['🪵','🪨','⛓','🟡','💎','✧']
  const abilityNames={swift:'すばやい',guard:'まもり',heal:'かいふく',pierce:'とおくから こうげき',spark:'まほう'}
  function panelGrid(cards){
    const grid=document.createElement('div')
    grid.className='panel-grid'
    grid.append(...cards)
    return grid
  }
  function card(name,detail,icon,illustration,control,caption){
    const item=document.createElement('article')
    item.className='panel-card'
    const media=document.createElement(illustration?'img':'div')
    if(illustration){media.src=illustration;media.alt=caption??name+'のゲーム内モデル';media.loading='lazy'}
    else{
      media.className='card-icon'
      if(icon.startsWith('<svg'))media.innerHTML=icon
      else media.textContent=icon
      media.setAttribute('aria-hidden','true')
    }
    const label=document.createElement('strong')
    label.textContent=name
    item.append(media,label,text(detail))
    if(control)item.append(control)
    return item
  }
  function tabs(labels,current,onChange){
    const row=document.createElement('div')
    row.className='filter-tabs'
    row.setAttribute?.('role','group')
    row.append(...labels.map((label,i)=>{
      const tab=button(label,()=>onChange(i))
      tab.setAttribute?.('aria-pressed',String(i===current))
      return tab
    }))
    return row
  }
  const itemIcons=new Map([...shopWear.map(([name,,,icon])=>[name,icon]),...craftWear.map(([name,,,,icon])=>[name,icon]),...localWear.map(([name,,,icon])=>[name,icon])])
  const slotIcons=['👒','👓','👗','🎒','👢','✨']
  const wearIcon=(name,part)=>itemIcons.get(name)??slotIcons[slots.indexOf(part)]??'◇'
  function iconTile(name,icon,detail,onClick,disabled=false){
    const control=button('',onClick,{disabled})
    control.className='icon-tile'
    const image=document.createElement('span')
    image.className='tile-icon';image.setAttribute?.('aria-hidden','true')
    if(icon.startsWith('<svg'))image.innerHTML=icon
    else image.textContent=icon
    const label=document.createElement('strong')
    label.textContent=name
    const sub=document.createElement('small')
    sub.textContent=detail
    control.append(image,label,sub)
    return control
  }
  function craft(page=0,subcategory=0) {
    const groups=['つよさ','おしゃれ','かぐ']
    const categories=['くらし・おにわ','あそび・なかま','ぼうけん・しせつ','ギミック・とくべつ']
    const bag=document.createElement('div')
    bag.className='bag-strip'
    materials.forEach((name,i)=>{
      const item=document.createElement('span')
      item.textContent=materialIcons[i]+' '+name+' '+state.bag[i]
      bag.append(item)
    })
    const cards=recipes.filter(r=>page===0?r.kind==='gear':page===1?r.kind==='wear':['building','furniture'].includes(r.kind)&&gardenCategory(r.name)===categories[subcategory]).map(r=>{
      const held=state.bag[r.material], owned=state.inventory[r.name]??0
      const ranking=r.kind==='gear', wearable=r.kind==='wear'
      const made=(ranking||wearable)&&owned>0
      const canMake=!made&&held>=r.cost
      const make=button(made?'✓ さくせいずみ':!canMake?'そざいが たりない':ranking&&r.rank>state.gear?'Lv.'+state.gear+' → '+r.rank+' にする':'つくる',()=>{
        deposit(state,r.material,-r.cost)
        state.inventory[r.name]=owned+1
        if(ranking&&r.rank>state.gear){
          state.gear=r.rank
          state.outfit['服']=r.name
          visual(hero,state.weapon,{...state.outfit,...state.override})
        }
        persist();craft(page,subcategory);toast(r.name+'が できた！')
      },{disabled:!canMake})
      const icon=ranking?gearIcon(r.rank):r.icon??(r.kind==='building'?'🏠':gardenIcon(r.name))
      const detail=made?(ranking?'つよさ Lv.'+r.rank:r.part):materialIcons[r.material]+' '+materials[r.material]+' '+held+' / '+r.cost+(ranking?'  ·  Lv.'+r.rank:wearable?'  ·  '+r.part:'')
      const tile=card(r.name,detail,icon,null,make)
      if(canMake)tile.classList.add('available')
      if(!ranking&&!wearable&&owned>0)tile.append(button(owned+'こ · おく',()=>{
        if(mode!=='base'&&mode!=='home'){toast('おうちで おけるよ');return}
        editor(r.name)
      }))
      return tile
    })
    const grid=panelGrid(cards)
    grid.classList.add('craft-grid')
    open('クラフト',tabs(groups,page,craft),...(page===2?[tabs(categories,subcategory,i=>craft(2,i))]:[]),bag,
      ...(page===0?[text('いまの つよさ Lv.'+state.gear+'　ようふくは「そうび」で えらべるよ')]:[]),grid)
  }
  function shop(page=0,local=null) {
    const goods=local===null?[...shopWear,[season.item,wearParts[season.item],180,wearIcon(season.item,wearParts[season.item])]]:
      [localWear[local],localFurniture[local]]
    const items=page===0?goods.map(([name,part,cost,icon])=>{
      const owned=part!=='かぐ'&&Boolean(state.inventory[name])
      const buy=button(owned?'✓ こうにゅうずみ':'かう',()=>{
        if(state.bells<cost||owned)return
        state.bells-=cost;state.inventory[name]=(state.inventory[name]??0)+1;persist();shop(page,local);toast(name+'を かったよ！')
      },{disabled:owned||state.bells<cost})
      return card(name,part+' · '+cost+'ベル',icon,null,buy)
    }):materials.map((m,i)=>card(m,'もちもの '+state.bag[i]+'こ',materialIcons[i],null,
      button('1こ うる · 8ベル',()=>{deposit(state,i,-1);state.bells+=8;persist();shop(page,local);toast('1こ うったよ')},{disabled:!state.bag[i]})))
    open(local===null?'おみせ':'しまの おみせ',text('◇ '+state.bells+' ベル'+(local===null?'':'　この しま げんてい')),tabs(['かう','うる'],page,p=>shop(p,local)),panelGrid(items))
  }
  function buildPortraits(entries){
    const missing=entries.filter(([id])=>!creatureImages.has(id)).map(([id])=>[id,collectionModel(id)]).filter(([,config])=>config)
    if(!missing.length)return
    try {for(const [id,src] of art.modelThumbnails(missing))creatureImages.set(id,src)} catch {}
  }
  function team(page=0) {
    const list=page===0?friends.map((f,i)=>['friend:'+i,...f]):state.pets.map(p=>['pet:'+p.id,pets[p.id].name,null,null,null,p])
    buildPortraits(list.filter(([id])=>page===1||state.rescued.includes(Number(id.split(':')[1]))))
    const cards=list.map(([id,name,kind,,ability,pet])=>{
      const i=Number(id.split(':')[1]),known=Boolean(pet)||state.rescued.includes(i)
      const selected=pet?state.activePet===i:state.party.includes(i)
      const change=known?button(selected?'はずす':pet?'つれていく':state.party.length===2?'いれかえる':'なかまに する',()=>{
        if(pet)state.activePet=selected?null:i
        else if(selected)state.party=state.party.filter(j=>j!==i)
        else if(state.party.length<2)state.party.push(i)
        else {
          open('だれと いれかえる？',text(name+'と いれかえる なかまを えらぼう。'),...state.party.map((member,index)=>
            button(friends[member][0]+'と いれかえる',()=>{
              state.party[index]=i;addCompanions();persist();team(page)
            })),button('もどる',()=>team(page)))
          return
        }
        addCompanions();persist();team(page)
      }):null
      const tile=card(known?name:'？？？',known?'Lv.'+(pet?.level??state.allies[i]??1)+(pet?'':' · '+abilityNames[ability]):'まだ あっていない',
        known?(pet?'🐾':'🐇'):'●',known?creatureImages.get(id):null,change)
      tile.classList.add('portrait-card')
      if(pet){
        tile.append(text('なかよし '+(pet.bond??0)+' / 12'+(pet.trait?' · '+petTraits.find(t=>t.id===pet.trait).name:'')))
        tile.append(button('とくせい',()=>open('ペットの とくせい',
          text((pet.bond??0)<6?'いっしょに しょうりして「なかよし」を 6に しよう。':'とくせいを ひとつ えらぼう。'),
          ...petTraits.map(trait=>iconTile(trait.name,trait.id==='heal'?'♥':trait.id==='haste'?'➠':'✦',
            (pet.trait===trait.id?'✓ ':'')+trait.detail,()=>{
              if(trainPet(pet,trait.id)){persist();team(1)}
            },(pet.bond??0)<6)),button('もどる',()=>team(1)))))
      }
      if(selected){tile.classList.add('selected');const badge=text('★ いっしょに ぼうけん中');badge.className='status-badge';tile.append(badge)}
      return tile
    })
    open('なかま と ペット',tabs(['なかま','ペット'],page,team),
      ...(page===0?[text('メンバー '+state.party.length+' / 2　ここで いれかえられるよ')]:[]),
      ...(page===1?state.eggs.map(e=>text(pets[e.id].name+'の たまご　'+Math.floor(e.steps/60*100)+'%')):[]),
      ...(cards.length?[panelGrid(cards)]:[text('まだ ペットが いないよ')]))
  }
  const creatureImages=new Map()
  function collectionModel(id) {
    const [kind,key]=id.split(':'),i=Number(key)
    if(id==='hero')return {}
    if(kind==='friend'){const [,kind,coat]=friends[i];return {kind,coat,variant:i+1}}
    if(kind==='boss')return {kind:islandBosses[i][0],coat:islandBosses[i][1],variant:i+1,boss:true,costume:i}
    if(kind==='hidden')return {kind:'wolf',coat:islands[i].accent,variant:i+1,boss:true}
    if(kind==='pet'){
      const pet=state.pets.find(p=>p.id===i)
      return {kind:pet?.level>=6?'wolf':'slime',coat:pets[i].color,variant:i+2}
    }
    if(id==='extra:deep')return {kind:'octopus',coat:0xe58ba4,boss:true}
    if(id==='extra:secret')return {kind:'gardener',coat:0xe8bb91,boss:true}
    if(kind==='extra')return {kind:'rabbit',coat:seasons.find(season=>season.name===key).color,boss:true,variant:2}
    if(kind==='treasure'&&treasureKinds[i]==='そうび'){const name=islands[i].treasure;return {items:{[wearParts[name]]:name}}}
    return null
  }
  const silhouettes=[
    '',
    '<path d="M8 22c0-4 2-6 4-7-1-2-4-11-1-12 2-1 4 5 5 9 1-4 3-10 5-9 3 1 0 10-1 12 2 1 4 3 4 7 0 5-4 7-8 7s-8-2-8-7Z"/>',
    '<path d="M4 21c0-4 6-9 12-9s12 5 12 9c0 5-5 7-12 7S4 26 4 21Zm5-11-2-6 6 4 3-5 3 5 6-4-2 6Z"/>',
    '<path d="M10 6l6 3 6-3 7 6-4 6-4-2v12H11V16l-4 2-4-6Z"/>',
    '<path d="m16 4 10 7 2 10-12 7-12-7 2-10Z"/>'
  ].map(shape=>'<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">'+shape+'</svg>')
  function collection(page=0){
    const groups=['すべて','なかま','てき','そうび','そざい','たからもの']
    const category=id=>id==='hero'||/^(friend|pet):/.test(id)?1:/^(boss|hidden|extra):/.test(id)?2:id.startsWith('treasure:')?5:id.startsWith('wear:')?3:4
    const clothing=page===3?Object.keys(wearParts).filter(name=>!islands.some(island=>island.treasure===name)).map(name=>['wear:'+name,name]):[]
    const list=[['hero','ピーター'],...collectionEntries,...clothing].filter(([id])=>page===0||category(id)===page)
    const seen=id=>id==='hero'||(id.startsWith('wear:')?Boolean(state.inventory[id.slice(5)]):id.startsWith('treasure:')?state.treasures.includes(Number(id.split(':')[1]))||Boolean(state.inventory[islands[Number(id.split(':')[1])]?.treasure])||state.log.includes(id):state.log.includes(id))
    buildPortraits(list.filter(([id])=>seen(id)))
    const entries=panelGrid(list.map(([id,name])=>{
      const [kind,key]=id.split(':'),i=Number(key)
      const known=seen(id)
      const icons=['👑','🎵','🦪','🧰','👑','💎']
      const icon=!known?silhouettes[category(id)===5?4:category(id)]:kind==='wear'?wearIcon(name,wearParts[name]):kind==='material'?materialIcons[i]:kind==='treasure'?icons[i]:kind==='pet'?'🐾':'🐇'
      const flavor=kind==='hero'?'森を ぼうけんする 主人公':kind==='boss'?['花畑と村を まもる王','谷の歌を 知っている','水のかぎを まもる','町に パンを とどける','王冠を まもる みはり役','海のもんを しめた 王さま'][i]:
        kind==='friend'?abilityNames[friends[i][3]]:kind==='material'?'クラフトに つかう そざい':kind==='wear'?'つける ところ · '+wearParts[name]:kind==='treasure'?treasureKinds[i]+' · '+treasureUses[i]+(treasureKinds[i]==='かぐ'?' · '+(state.inventory[name]??0)+'こ':''):kind==='pet'?'たまごから うまれた なかま':'かくれた 場所に すむ まもり手'
      const hint=category(id)===1?'島の なかまや たまごを さがそう':category(id)===2?'島や ひみつの 場所を たんけん':category(id)===3?'おみせ や たからばこを しらべよう':'木や 石を しらべよう'
      const use=known&&kind==='treasure'?(treasureKinds[i]==='そうび'?button('そうびで みる',()=>wardrobe(wearParts[name])):
        button('おうちで おく',()=>{if(mode==='base'||mode==='home')editor(name);else toast('おうちの にわで おけるよ')},{disabled:!state.inventory[name]})):null
      const tile=card(known?name:'？？？',known?flavor:'みはっけん · '+hint,icon,known?creatureImages.get(id):null,use)
      tile.classList.add('portrait-card')
      if(!known)tile.classList.add('undiscovered')
      if(known&&name.length>11)tile.classList.add('long-name')
      return tile
    }))
    if(page===5)for(const name of ['海底のたから','海底のしんじゅ']){
      if(state.inventory[name])entries.append(card(name,'コレクション · '+state.inventory[name]+'こ',name.includes('しんじゅ')?'🦪':'💎'))
    }
    const originals=panelGrid([
      card('ピーター','原作：マグレガーさんの 畑に 入る場面','',bookArt.peter,null,'畑に入るピーターの原作挿絵'),
      card('フロプシー・モプシー・カトンテール','原作：木の実を つむ きょうだいの場面','',bookArt.sisters,null,'木の実をつむ3姉妹の原作挿絵'),
      card('ラビットおくさん','原作：子どもたちに 話す場面','',bookArt['mrs-rabbit'],null,'ラビットおくさんと子どもたちの原作挿絵'),
      card('マグレガーさん','原作：畑で ピーターを 見つける場面','',bookArt.mcgregor,null,'畑のマグレガーさんとピーターの原作挿絵')
    ])
    const chapterLabel=text('原作の えほん')
    chapterLabel.className='panel-section-label'
    open('ずかん',tabs(groups,page,collection),text(page===0?discoveries(state)+' / '+collectionSize+' はっけん':list.filter(([id])=>seen(id)).length+' / '+list.length+' はっけん'),
      ...(page===0?[panelGrid(bonuses.map(n=>button(n+'%の ごほうび'+(state.claimed.includes(n)?'　✓':''),()=>{
        if(claim(state,n)){persist();collection(page);toast('ベルを もらったよ！')}
      },{disabled:state.claimed.includes(n)||discoveries(state)*100<collectionSize*n}))),entries,chapterLabel,originals]:[entries]))
  }
  function options() {
    const sliders=[['♪ BGM','music'],['🔔 こうかおん','effects']].map(([label,key])=>{
      const field=document.createElement('label'), input=document.createElement('input'), value=document.createElement('output')
      const sync=()=>{value.textContent=state[key]===0?'ミュート':Math.round(state[key]*100)+'%'}
      field.className='sound-slider'
      field.textContent=label;input.type='range';input.min='0';input.max='1';input.step='.05';input.value=state[key]
      input.oninput=()=>{state[key]=Number(input.value);audio.levels(state.music,state.effects);sync()}
      input.onchange=persist;sync();field.append(input,value);return field
    })
    const saved=text('')
    const syncDate=()=>{saved.textContent='さいごの ほぞん　'+(state.savedAt?new Date(state.savedAt).toLocaleString('ja-JP'):'まだ ありません')}
    syncDate()
    const exit=button('タイトルへ',()=>open('タイトルへ',text('ほぞんして タイトルに もどりますか？'),
      button('ほぞんして もどる',()=>{
        if(!persist())return
        close();enter(0,'title');title.hidden=false;box.hidden=true;slotsUI()
      }),button('キャンセル',options)))
    exit.className='subtle-action'
    open('せってい',...sliders,text('ひっさつの えんしゅつ'),tabs(['なし','すくなめ','いつも'],state.cutinMode,value=>{state.cutinMode=value;persist();options()}),button('こうかおんを ためす',()=>{
      audio.levels(state.music,state.effects);void audio.start().then(()=>audio.play('find'))
    }),text('じどうで ほぞんするよ'),saved,button('いま ほぞん',()=>{
      if(persist()){syncDate();toast('✓ ほぞんしました！')}
    }),exit)
  }
  function wardrobe(initialPart){
    const preview=document.createElement('canvas')
    preview.className='gear-preview'
    preview.setAttribute('aria-label','そうび中の キャラクター')
    const stage=document.createElement('div'), choices=document.createElement('div'), powerButton=button('',()=>choosePower())
    stage.className='gear-stage';choices.className='gear-choices'
    const appearance=()=>({...state.outfit,...state.override})
    const gear=()=>recipes.filter(r=>r.kind==='gear'&&state.inventory[r.name]>0)
    const choosePower=()=>{
      fitting?.dispose();fitting=null
      const select=(rank,name)=>{
        state.gear=rank
        if(name)state.outfit['服']=name
        else if(recipes.some(r=>r.kind==='gear'&&r.name===state.outfit['服']))delete state.outfit['服']
        visual(hero,state.weapon,appearance());persist();wardrobe()
      }
      open('きょうかそうび',text('みための ふくを かさねても、つよさは この そうびで きまるよ。'),
        button('はずす',()=>select(0,null)),...gear().map(r=>iconTile(r.name,gearIcon(r.rank),state.gear===r.rank?'✓ そうび中':'つよさ Lv.'+r.rank,()=>select(r.rank,r.name))),button('もどる',wardrobe))
    }
    let selected=Math.max(0,slots.indexOf(initialPart)),page=0
    function render(){
      const equipped=appearance(),part=slots[selected]
      powerButton.textContent='きょうかそうび　'+(state.gear?'Lv.'+state.gear:'なし')
      const tiles=slots.map((slot,i)=>{
        const item=equipped[slot]
        const tile=iconTile(slot,wearIcon(item,slot),item??'なし',()=>{
          selected=i;page=0;render()
        })
        tile.setAttribute('aria-pressed',String(selected===i))
        tile.classList.add('gear-slot')
        return tile
      })
      // The canvas stays attached, preserving its context during slot changes.
      if(!stage.contains(preview))stage.append(preview)
      stage.querySelectorAll('.gear-slot').forEach(tile=>tile.remove())
      stage.append(...tiles)
      const items=[null,...new Set([...Object.keys(state.inventory).filter(name=>wearParts[name]===part&&state.inventory[name]>0),state.outfit[part]].filter(Boolean))]
      if(part==='服')items.unshift('基本の見た目')
      const size=6,pages=Math.ceil(items.length/size)
      const cards=items.slice(page*size,(page+1)*size).map(name=>{
        const tile=iconTile(name??'なし',name?wearIcon(name,part):'—','',()=>{
          if(name==='基本の見た目')delete state.override[part]
          else state.override[part]=name
          visual(hero,state.weapon,appearance())
          persist();render()
        })
        tile.setAttribute('aria-pressed',String((equipped[part]??null)===name))
        return tile
      })
      const grid=panelGrid(cards)
      const footer=document.createElement('div')
      footer.className='gear-pages'
      footer.append(button('‹',()=>{page--;render()},{disabled:page===0}),text(part+'　'+(page+1)+' / '+pages),
        button('›',()=>{page++;render()},{disabled:page+1===pages}))
      choices.replaceChildren(grid,footer)
      fitting?.paint(equipped,part)
    }
    fitting?.dispose();fitting=null
    open('そうび',stage,powerButton,choices)
    render()
    try {fitting=art.fitting(preview);fitting.paint(appearance(),slots[selected])}
    catch {preview.setAttribute('aria-label','3Dプレビューを ひらけません')}
  }
  const techniqueDescriptions=[
    '近くの てきに 星を おとす','まわりを 攻撃し、HPも 回復','あわで 前の てきを おそくする',
    '花畑で てきの 足を とめる','前に ならんだ てきを つらぬく'
  ]
  function techniques(person=0){
    const people=[{name:'ピーター',config:{}},...state.rescued.map(id=>{
      const [name,kind,coat,ability]=friends[id]
      return {name,config:{kind,coat,variant:id+1},ability,id}
    })]
    const chosen=people[person]??people[0], ally=chosen.id!==undefined
    const pane=document.createElement('canvas')
    pane.className='status-avatar'
    pane.setAttribute?.('aria-label',chosen.name+'の 3Dモデル。よこへ なぞると まわせる')
    const pick=document.createElement('select')
    pick.setAttribute?.('aria-label','キャラクターを えらぶ')
    pick.append(...people.map((p,i)=>{
      const option=document.createElement('option')
      option.value=String(i);option.textContent=p.name;return option
    }))
    pick.value=String(person)
    pick.onchange=()=>techniques(Number(pick.value))
    const level=ally?state.allies[chosen.id]??1:state.level
    const summary=document.createElement('div'), heroCard=document.createElement('div')
    summary.className='status-summary';heroCard.className='status-profile'
    if(people.length===1){const name=document.createElement('strong');name.textContent=chosen.name;summary.append(name)}
    else summary.append(pick)
    summary.append(text('Lv.'+level))
    if(ally){
      summary.append(text('やくわり　'+abilityNames[chosen.ability]),text('こうげき '+Math.round(normalDamage((5+level*1.9)*(chosen.ability==='spark'?1.6:1)))))
    }else{
      summary.append(text('HP '+Math.ceil(state.hp)+' / '+MAX_HP(state.level)),text('こうげき '+Math.round(normalDamage(power(state)*(state.weapon==='staff'?1.12:1)))+'　ぼうぎょ '+Math.round(defense(state)*100)+'%'))
      const weapons=document.createElement('div');weapons.className='status-weapons';weapons.setAttribute('aria-label','ぶき')
      for(const [id,label] of [['sword','けん'],['staff','まほうのつえ']]){
        const choice=button(label,()=>{
          if(state.weapon===id)return
          state.weapon=id
          visual(hero,id,{...state.outfit,...state.override})
          persist();hud();techniques(person)
        })
        choice.setAttribute('aria-pressed',String(state.weapon===id));weapons.append(choice)
      }
      summary.append(text('ぶき · '+(state.weapon==='sword'?'ちかくを すばやく きる':'とおくへ まほうを とばす')),weapons)
    }
    heroCard.append(pane,summary)
    const section=document.createElement('div');section.className='status-techniques'
    if(!ally){
      const heading=document.createElement('div');heading.className='status-skill-heading'
      const caption=document.createElement('strong');caption.textContent='ひっさつ'
      const instruction=text('ゲージが いっぱいなら、スティックを ながおし。わざの ほうへ ゆびを すべらせて はなそう。')
      const help=button('？',()=>{
        instruction.hidden=!instruction.hidden
        help.setAttribute('aria-expanded',String(!instruction.hidden))
      })
      help.setAttribute('aria-label','ひっさつの つかいかた');help.setAttribute('aria-expanded','false')
      instruction.hidden=true
      heading.append(caption,help)
      const list=document.createElement('div');list.className='technique-list'
      list.append(...skills.map((skill,i)=>{
        const card=document.createElement('article');card.className='skill-info'
        const name=document.createElement('strong');name.textContent=skill.name
        const badge=document.createElement('small');badge.textContent=(state.level<skill.level?'🔒 Lv.'+skill.level+' · ':'')+['こうげき','かいふく','そくどダウン','あしどめ','つらぬく'][i]
        const icon=document.createElement('span');icon.className='skill-art';icon.innerHTML=techniqueIcon(i);icon.setAttribute('aria-hidden','true')
        card.append(icon,name,badge,text(techniqueDescriptions[i]))
        return card
      }))
      section.append(heading,instruction,list)
    }
    fitting?.dispose();fitting=null
    open('ステータス',heroCard,...(ally?[]:[section]))
    dialog.dataset.screen='status'
    dialog.scrollTop=0
    try {
      fitting=art.fitting(pane,chosen.config)
      fitting.paint(ally?{}:{...state.outfit,...state.override},null,ally?null:state.weapon)
    }catch{}
  }
  function journal(index=Math.min(state.island,state.unlocked),number=0){
    const story=islandStory[index], pages=storyChapterPages(index)
    const gate=state.gates.includes(index)||state.cleared.includes(index)
    const chapters=[...pages.arrival,...(gate?[...pages.clue,...pages.dialogue]:[]),
      ...(state.cleared.includes(index)?pages.ending:[])]
    const page=chapters[number]
    const headings=document.createElement('div')
    headings.className='journal-chapters'
    headings.append(tabs(islandStory.slice(0,state.unlocked+1).map((_,i)=>String(i+1)),index,journal))
    const body=document.createElement('div')
    body.className='journal-page'
    body.append(storyText(document.createElement('h3'),story.chapter))
    if(page.art!==undefined)body.append(paintStory(document.createElement('div'),page.art))
    body.append(text(page.text))
    const navigation=panelGrid([
      button('‹ まえ',()=>journal(index,number-1),{disabled:number===0}),
      button('つぎ ›',()=>journal(index,number+1),{disabled:number===chapters.length-1})
    ])
    open('たびのてちょう',headings,text((number+1)+' / '+chapters.length+' ページ'),body,navigation)
    dialog.scrollTop=0
  }
  get('more').onclick=()=>{
    if(!ready())return
    const entries=[['クラフト','craft',craft],['おみせ','shop',shop],['そうび','gear',wardrobe],['ステータス','palette',()=>techniques()],
      ['なかま','team',team],['ずかん','book',collection],['たびのてちょう','journal',()=>journal()],['せってい','settings',options]]
    const shortcuts=panelGrid(entries.map(([label,icon,click])=>{
      const tile=iconTile(label,menuIcon(icon),'',()=>click())
      if(icon==='journal')tile.classList.add('journal-shortcut')
      return tile
    }))
    shortcuts.classList.add('main-menu-grid')
    open('メニュー',shortcuts,iconTile('ほかのしまへ',menuIcon('travel'),'ふねで おでかけ',travel))
  }
  get('home-create').onclick=()=>{if(ready()&&(mode==='base'||mode==='home'))editor()}
  get('interact').onclick=interact
  const flickPanel=get('skill-flick')
  function cancelFlick(){
    if(flick)clearTimeout(flick.timer)
    flick=null;flickPanel.hidden=true
  }
  function revealFlick(){
    if(!flick||flick.revealed||!ready()||state.charge<100)return
    stick=[0,0]
    flick.revealed=true
    flick.tiles=skills.map((skill,i)=>{
      const tile=document.createElement('div')
      tile.className='flick-tile'
      tile.innerHTML=techniqueIcon(i)
      tile.append(text(skill.name))
      if(state.level<skill.level)tile.append(text('Lv.'+skill.level))
      tile.classList.toggle('locked',state.level<skill.level)
      return tile
    })
    flickPanel.replaceChildren(...flick.tiles)
    flickPanel.hidden=false
    const bounds=canvas.getBoundingClientRect(),w=flickPanel.offsetWidth,h=flickPanel.offsetHeight
    flickPanel.style.left=clamp(flick.x-bounds.left-w/2,8,bounds.width-w-8)+'px'
    const y=flick.y-bounds.top
    flickPanel.style.top=clamp(y>=h+35?y-h-24:y+26,8,bounds.height-h-8)+'px'
  }
  function flickTarget(e){
    if(!flick.revealed||Math.hypot(e.clientX-flick.x,e.clientY-flick.y)<24)return -1
    return flick.tiles.findIndex(tile=>{
      const r=tile.getBoundingClientRect()
      return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom
    })
  }
  function resetStick(){
    cancelFlick()
    const captured=pointer
    swipeStart=null
    pointer=null
    stick=[0,0]
    knob.style.transform='translate(-50%,-50%)'
    joy.hidden=true
    if(captured!=null&&canvas.hasPointerCapture?.(captured))canvas.releasePointerCapture(captured)
  }
  function resetInput(){
    cancelFlick()
    resetStick()
    keys.clear()
  }
  function steer(event) {
    const x=event.clientX-swipeStart.x,y=event.clientY-swipeStart.y
    const r=Math.hypot(x,y), divisor=Math.max(r,37)
    stick=r<7?[0,0]:[x/divisor,y/divisor]
    knob.style.transform='translate(calc(-50% + '+(stick[0]*32)+'px),calc(-50% + '+(stick[1]*32)+'px))'

  }
  canvas.addEventListener('pointerdown',event=>{
    if(!ready()||event.button>0||pointer!=null)return
    pointer=event.pointerId
    swipeStart={x:event.clientX,y:event.clientY,t:event.timeStamp}
    const bounds=canvas.getBoundingClientRect()
    joy.style.left=(event.clientX-bounds.left)+'px'
    joy.style.top=(event.clientY-bounds.top)+'px'
    joy.hidden=false
    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
    flick={x:event.clientX,y:event.clientY,revealed:false,timer:setTimeout(revealFlick,360)}
  })
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer)return
    if(flick?.revealed){
      const index=flickTarget(event)
      flick.tiles.forEach((tile,i)=>tile.classList.toggle('aimed',i===index))
      return
    }
    if(flick&&Math.hypot(event.clientX-flick.x,event.clientY-flick.y)>8)cancelFlick()
    steer(event)
  })
  canvas.addEventListener('pointerup',event=>{
    if(event.pointerId!==pointer)return
    const choosing=Boolean(flick?.revealed)
    const index=choosing?flickTarget(event):-1
    if(!choosing&&event.timeStamp-swipeStart.t<=170&&Math.hypot(event.clientX-swipeStart.x,event.clientY-swipeStart.y)>46){
      steer(event)
      dodge()
    }
    resetStick()
    if(index<0)return
    if(state.level<skills[index].level){toast('Lv.'+skills[index].level+'で おぼえるよ');return}
    state.skill=index;persist();special()
  })
  for(const type of ['pointercancel','lostpointercapture'])
    canvas.addEventListener(type,event=>{if(event.pointerId===pointer)resetStick()})
  const movement=['arrowleft','arrowright','arrowup','arrowdown','a','w','s','d']
  function direction() {
    if(stick.some(Boolean))return stick
    const has=(...all)=>all.some(k=>keys.has(k))?1:0
    const x=has('arrowright','d')-has('arrowleft','a'), z=has('arrowdown','s')-has('arrowup','w'), r=Math.max(1,Math.hypot(x,z))
    return [x/r,z/r]
  }
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase()
    if(!ready())return
    if(movement.includes(k)){e.preventDefault();keys.add(k)}
    if(e.repeat)return
    if(k===' '&&!e.target.closest('button')){e.preventDefault();dodge()}
    if(k==='e')interact()
    if(k==='q')special()
  })
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  addEventListener('blur',resetInput)
  document.addEventListener('contextmenu',e=>{if(e.target.closest('#game'))e.preventDefault()})
  document.addEventListener('pointerdown',()=>{if(mode!=='title')audio.start()},{capture:true})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.tick(false,false);resetInput();persist()}})
  addEventListener('pagehide',persist)
  setInterval(persist,15000)

  function attackPattern(e,dt) {
    const p=e.model.root.position, d=dist(p)
    if(!reachable(e))return
    if(e.recovery>0){
      e.recovery=Math.max(0,e.recovery-dt)
      return
    }
    if((d>11||!clearTrail(p,heroAt()))&&e.lap===0)return
    e.slow=Math.max(0,e.slow-dt)
    e.stun=Math.max(0,e.stun-dt)
    if(e.stun>0)return
    const profile=e.boss&&mode==='island'?bossProfiles[island]:null
    const fierce=Boolean(profile&&e.hp<=e.max*.45)
    if(d>1.32&&(!e.zone&&(e.lap<1.1||!e.boss))&&d<11) {
      const dx=(heroAt().x-p.x)/d,dz=(heroAt().z-p.z)/d
      const speed=(e.slow>0?.32:1)*(profile?profile.speed*(fierce?1.19:1):e.boss?1.2:.78)
      moveAroundWall(p,dx*speed*dt,dz*speed*dt)
      e.model.root.rotation.y=Math.atan2(dx,dz)
    }
    if(!e.boss){
      if(!e.zone&&d<2.25){
        const zone={x:heroAt().x,z:heroAt().z,radius:1.45}
        e.zone=[zone];e.warnings=[fieldWarning(zone,0xff694b)];e.lap=.01
      }
      if(e.zone&&(e.lap+=dt)>1.08){
        art.remove(e.warnings[0]);e.warnings=[]
        const [zone]=e.zone
        burst(zone,0xff9a73,'star',7)
        if(insideAttack(zone,heroAt().x,heroAt().z))hurt(8+island*4,p)
        e.zone=null;e.lap=0;e.recoil=.29
      }
      return
    }
    e.lap+=dt
    const moves=profile?(fierce?profile.fierce:profile.moves):patterns[islands[island].theme]
    const windup=profile?profile.windup*(fierce?.75:1):1.32
    if(e.lap>=windup&&!e.zone) {
      const pattern=moves[e.phase%moves.length]
      e.pattern=pattern
      const h=heroAt(), angle=Math.atan2(h.x-p.x,h.z-p.z)
      const center={x:(h.x+p.x)/2,z:(h.z+p.z)/2,angle,radius:profile?.damage>40?1.12:.9,length:11}
      const triple=[-1,0,1].map(i=>({x:h.x+Math.cos(angle)*i*3.35,z:h.z-Math.sin(angle)*i*3.35,radius:1.38}))
      e.zone=pattern==='line'?[center]
        :pattern==='cross'?[{...center,x:h.x,z:h.z},{...center,x:h.x,z:h.z,angle:angle+Math.PI/2}]
        :pattern==='leap'?[{x:h.x,z:h.z,radius:fierce?3.1:2.65}]
        :pattern==='triple'?triple
        :pattern==='dash'?[{...center,length:Math.min(8,d)+2.7,radius:1.45,landing:{x:h.x,z:h.z}}]
        :[{x:p.x,z:p.z,radius:fierce?3.75:2.9}]
      e.warnings=e.zone.map(zone=>fieldWarning(zone,pattern==='leap'?0xff995e:0xe85b69))
      e.fireAt=e.lap+(fierce?1.43:1.72)
      audio.attack('charge')
    }
    if(e.zone&&e.lap>=e.fireAt) {
      const pattern=e.pattern
      for(const m of e.warnings??[])art.remove(m)
      e.warnings=[]
      const zones=e.zone
      const damage=Math.min(MAX_HP(state.level)*.15,profile?Math.round(profile.damage*(fierce?.77:.64)):mode==='secret'||mode==='season'?124:14+island*10)
      e.recovery=(pattern==='triple'?.67:pattern==='dash'||pattern==='leap'?.33:0)+1.15
      playBossAttack(e,pattern,zones,damage)
      e.zone=null;e.lap=0;e.phase++;e.recoil=.36
    }
  }
  function playBossAttack(enemy,pattern,zones,damage) {
    const start=enemy.model.root.position.clone()
    const track=(mesh,duration,simulate,complete)=>effects.push({
      mesh,life:duration,max:duration,vx:0,vz:0,vy:0,
      track:simulate,complete
    })
    const connects=zonesToCheck=>{
      if(active()&&enemy.hp>0&&zonesToCheck.some(zone=>insideAttack(zone,heroAt().x,heroAt().z)))
        hurt(damage,start)
    }
    const beam=(from,to,color,time,radius)=>{
      const mesh=art.energy(area,from,to,color,radius)
      effects.push({mesh,life:time,max:time,vx:0,vz:0,vy:0,energy:true})
    }
    if(pattern==='line'||pattern==='cross'){
      const lightning=pattern==='cross'
      audio.attack(lightning?'lightning':'beam')
      for(const zone of zones){
        const x=Math.sin(zone.angle)*zone.length/2,z=Math.cos(zone.angle)*zone.length/2
        const from={x:zone.x-x,z:zone.z-z,y:ground(zone.x-x,zone.z-z)+.87}
        const to={x:zone.x+x,z:zone.z+z,y:ground(zone.x+x,zone.z+z)+.87}
        beam(from,to,lightning?0xac9dff:0xfa7d73,lightning?.54:.78,lightning?.16:.31)
        if(lightning)for(let n=0;n<3;n++){
          const i=(n+1)/4
          const px=from.x+(to.x-from.x)*i,pz=from.z+(to.z-from.z)*i
          beam({x:px-.45,y:ground(px,pz)+3.5,z:pz-.26},{x:px,y:ground(px,pz)+.16,z:pz},0x97d8ff,.43,.13)
        }
      }
      connects(zones)
    }else if(pattern==='triple'){
      audio.attack('fire')
      for(const [i,zone] of zones.entries()){
        const duration=.51+i*.08
        const landing=fieldWarning(zone,0xffb574)
        track(landing,duration,(mesh,t)=>art.fade(mesh,.47+t*.38),null)
        const p=art.particle(area,start.x,start.y+1,start.z,0xffa35d,'bubble')
        p.scale.multiplyScalar(2.1)
        const targetY=ground(zone.x,zone.z)+.32
        track(p,duration,(mesh,t)=>{
          mesh.position.set(start.x+(zone.x-start.x)*t,start.y+1+(targetY-start.y-1)*t+Math.sin(t*Math.PI)*1.7,start.z+(zone.z-start.z)*t)
        },()=>{
          burst(zone,0xff9d60,'spark',12)
          connects([zone])
        })
      }
    }else if(pattern==='dash'||pattern==='leap'){
      const target=pattern==='dash'?zones[0].landing:zones[0]
      const allowed=clearTrail(start,target)&&!blockedField(target.x,target.z)
      audio.attack('impact')
      if(allowed){
        const indicator=fieldWarning(zones[0],0xfcb081)
        enemy.attacking=true
        track(indicator,.33,(_mesh,t)=>{
          if(enemy.hp<=0)return
          const x=start.x+(target.x-start.x)*t,z=start.z+(target.z-start.z)*t
          enemy.model.root.position.set(x,ground(x,z)+(pattern==='leap'?Math.sin(t*Math.PI)*1.45:0),z)
        },()=>{
          enemy.attacking=false
          if(enemy.hp>0)enemy.model.root.position.set(target.x,ground(target.x,target.z),target.z)
          burst(target,0xf3b57c,'dust',14)
          connects(zones)
        })
      }else{
        burst(start,0xf3b57c,'dust',9)
        connects(zones)
      }
    }else{
      audio.attack('impact')
      for(const zone of zones){
        const ring=fieldWarning(zone,0xffa77b)
        track(ring,.55,(mesh,t)=>{
          mesh.scale.setScalar(.35+t*.65)
          art.fade(mesh,.78*(1-t))
        },null)
        burst(zone,0xff896c,'star',10)
      }
      connects(zones)
    }
  }
  function mapDraw(){
    map.clearRect(0,0,110,110)
    map.fillStyle='#b2e2df';map.fillRect(0,0,110,110)
    map.fillStyle='#e6daa9';map.fillRect(13,5,84,100)
    map.fillStyle='#a9ca87';map.fillRect(18,9,74,92)
    const point=(p,color,sz)=>{map.fillStyle=color;map.fillRect(55+p.x*(mode==='island'?1.47:3.2)-sz/2,(mode==='island'?67:61)+p.z*(mode==='island'?1.69:2.85)-sz/2,sz,sz)}
    map.fillStyle='#486e64'
    for(const gate of gateLines){map.fillStyle='#b6845e';map.fillRect(14,67+gate*1.69,82,2)}
    map.fillStyle='#486e64'
    for(const wall of maze)map.fillRect(55+(wall.x-wall.rx)*1.47,67+(wall.z-wall.rz)*1.69,wall.rx*2*1.47,Math.max(2,wall.rz*2*1.69))
    for(const node of markers)point(node.position,node.model?.userData.nextClue?'#ffea82':'#d1bc72',node.model?.userData.nextClue?8:3)
    for(const e of enemies)if(e.hp>0)point(e.model.root.position,e.boss?'#a44462':'#ce7481',e.boss?7:3)
    point(heroAt(),'#276859',7)
  }
  const attackNames={pulse:'衝撃波',leap:'ジャンプ',line:'直線攻撃',cross:'十字攻撃',dash:'突進',triple:'三連撃'}
  function hud() {
    get('island').textContent=({materials:'そざいの島',visit:'ともだちの にわ',base:'おうちの にわ',home:'おうちの なか',deep:'海のそこ',hidden:'ひみつの どうくつ',secret:'マグレガーさんの にわ',season:season.name+'の島',voyage:'ふしぎな島'})[mode]??islands[island].name
    get('rank').textContent='Lv.'+state.level+'　◇ '+state.bells+' ベル'
    get('hp').max=MAX_HP(state.level);get('hp').value=state.hp
    get('charge').value=state.charge
    const e=boss()
    get('bossbar').hidden=!e||dist(e.model.root.position)>14
    get('bossbar').dataset.warning=e?.zone&&e.strikeCue?'true':'false'
    if(e){get('bossname').textContent=e.name+(e.recovery>0&&e.recovery<=1.15?' · はんげきの チャンス！':e.zone?' · '+attackNames[e.pattern]:mode==='island'&&e.hp<=e.max*.45?' · 攻撃強化':'');get('bosshp').max=e.max;get('bosshp').value=e.hp}
    joy.classList.toggle('charged',state.charge>=100)
    const weaponKey=state.weapon+':'+state.gear
    const weaponArt=weaponIcon(state.weapon,state.gear)
    setIcon(get('held-weapon'),weaponKey,weaponArt)
    setIcon(get('held-skill'),'skill:'+state.skill,techniqueIcon(state.skill))
    get('garden-time').hidden=mode!=='base'
    get('home-create').hidden=(mode!=='base'&&mode!=='home')
    get('interact').disabled=!seated&&!pending
    const interact=get('interact').querySelector?.('.command-label')
    if(interact)interact.textContent=seated?'たつ':pending?.name??(pending?.id===0?'木を きる':pending?.id===1?'石を ひろう':pending?'鉱石を ほる':'しらべる')
    mapDraw()
  }
  function advance(dt) {
    const [dx,dz]=direction()
    if(Math.hypot(dx,dz)>.06){standUp();gardenOverviewUntil=0}
    const staggering=impactTime>0
    const moving=!staggering&&Math.hypot(dx,dz)>.06, prevX=heroAt().x,prevZ=heroAt().z
    const swim=mode==='deep'||(mode==='island'&&island===2&&Math.abs(heroAt().x)>26.7)
    const roll=action?.type==='roll'
    const speed=staggering?11*impactTime/.34:roll?9:swim?3.6:4.6
    if(roll&&moving){
      const magnitude=Math.hypot(dx,dz)
      const mixed=[action.dir[0]*.8+dx/magnitude*.2,action.dir[1]*.8+dz/magnitude*.2]
      const length=Math.hypot(...mixed)
      action.dir=mixed.map(component=>component/length)
    }
    const [vx,vz]=staggering?recoilDir:roll?action.dir:[dx,dz]
    const width=mode==='home'?7.55:mode==='island'?(island===2?29:26.5):11.35
    const x=clamp(prevX+vx*speed*dt,-width,width)
    const z=clamp(prevZ+vz*speed*dt,mode==='home'?-6.5:mode==='island'?-32:-17,mode==='home'?6.8:mode==='island'?16:13)
    const blocked=blockedField
    const nextX=blocked(x,prevZ)?prevX:x
    set(nextX,blocked(nextX,z)?prevZ:z)
    const distance=Math.hypot(heroAt().x-prevX,heroAt().z-prevZ)
    if(!staggering&&distance>.001&&walkEggs(state,distance)){addCompanions();persist();toast('たまごが かえったよ！');audio.play('find')}
    if(moving&&!roll){face=[dx,dz];hero.root.rotation.y=Math.atan2(dx,dz)}
    if(roll)hero.root.rotation.y=Math.atan2(vx,vz)
    invincible=Math.max(0,invincible-dt)
    if(trailHazard){
      const trap=trailHazard
      trap.phase+=dt
      if(trap.phase>=1.55&&trap.phase<2.65&&!trap.warning)
        trap.warning=fieldWarning(trap,0xe86c4c)
      if(trap.phase>=2.65&&trap.warning){
        art.remove(trap.warning);trap.warning=null
        burst(trap,0xf69663,'spark',9)
        if(insideAttack(trap,heroAt().x,heroAt().z))hurt(8+island*4,trap)
      }
      if(trap.phase>4)trap.phase=0
    }
    attackIn-=dt
    if(!action&&attackIn<=0&&attackTarget(heroAt(),weaponReach(state.weapon)))strike()
    impactTime=Math.max(0,impactTime-dt)
    if(action){
      action.t+=dt
      if(action.type==='roll'&&Math.floor(action.t*19)!==Math.floor((action.t-dt)*19)){
        effects.push({mesh:lift(art.wake(area,hero)),vx:0,vz:0,life:.27,max:.27})
        burst(heroAt(),0xefe1bc,'dust',2)
      }
      if(action.t>=action.life){const done=action.done;action=null;done?.()}
    }
    const t=clock
    art.animate(hero,t,moving,impactTime>0?'hurt':action?.type??(seated?'sit':swim?'swim':''),impactTime>0?1-impactTime/.34:action?clamp(action.t/action.life,0,1):0)
    hero.root.position.y=ground(heroAt().x,heroAt().z)+(swim?-.38:0)
    companions.forEach((ally,i)=>{
      const {model,ability,id}=ally, p=model.root.position
      const caster=['spark','pierce','heal'].includes(ability), reach=caster?4.4:1.8
      const target=swim?null:enemies.find(e=>e.hp>0&&reachable(e)&&e.model.root.position.distanceTo(p)<8.6
        &&e.model.root.position.distanceTo(heroAt())<13&&clearTrail(p,e.model.root.position))
      const enemy=target?.model.root.position
      const targetGap=enemy?p.distanceTo(enemy):Infinity
      let x=heroAt().x+(i-1)*1.2,z=heroAt().z+1.55+i*.4
      const routine=mode==='base'&&gardenAreas.length?gardenAreas[i%gardenAreas.length]:null
      const seat=routine?.seats[Math.floor(i/gardenAreas.length)]
      const relax=seat&&Math.hypot(seat.x-heroAt().x,seat.z-heroAt().z)<9
      if(relax){
        x=seat.x+Math.sin(seat.rotation)*.72
        z=seat.z+Math.cos(seat.rotation)*.72
      }
      ally.gardenIcon=relax&&Math.hypot(x-p.x,z-p.z)<.5?routine.icon:null
      if(enemy){x=enemy.x+(i%2===0?-1:1)*reach*.68;z=enemy.z+reach*.52}
      const dx=x-p.x,dz=z-p.z,gap=Math.hypot(dx,dz)
      const move=gap>.22&&ally.cast<=0
      const beforeX=p.x,beforeZ=p.z
      if(move){
        const speed=Math.min(gap,dt*(enemy?5.8:6.6))
        const nextZ=p.z+dz/gap*speed
        moveAroundWall(p,dx/gap*speed,nextZ-p.z)
      }
      const lag=Math.hypot(p.x-heroAt().x,p.z-heroAt().z)
      ally.stranded=!relax&&lag>3.5&&(lag>9||!clearTrail(p,heroAt())||move&&Math.hypot(p.x-beforeX,p.z-beforeZ)<.011)?(ally.stranded??0)+dt:0
      if(ally.stranded>1.25){
        const hero=heroAt()
        const safe=[[.68,1.1],[-.68,1.1],[1,0],[-1,0],[0,-1.1]].map(([x,z])=>({x:hero.x+x,z:hero.z+z}))
          .find(candidate=>!blockedField(candidate.x,candidate.z)&&clearTrail(hero,candidate))
        if(safe){
          p.set(safe.x,ground(safe.x,safe.z),safe.z);ally.stranded=0;ally.cast=0
          burst(p,0xffe9ab,'spark',4)
          return
        }
      }
      p.y=ground(p.x,p.z)+(swim?-.38:0)
      if(move||enemy)model.root.rotation.y=enemy&&targetGap<reach?Math.atan2(enemy.x-p.x,enemy.z-p.z):Math.atan2(dx,dz)
      ally.cooldown-=dt
      ally.cast=Math.max(0,ally.cast-dt)
      if(enemy&&targetGap<reach&&ally.cooldown<=0){
        ally.cooldown=ability==='swift'?1:1.35;ally.cast=.34
        const pet=ability==='pet'?state.pets.find(o=>o.id===id):null
        const advantage=pet&&(pets[id].element+1)%3===island%3?1.55:1
        const damage=pet?(6+pet.level*3)*advantage*(pet.trait==='power'?1.25:1):(5+(state.allies[id]??1)*1.9)*(ability==='spark'?1.6:1)
        if(pet?.trait==='haste')ally.cooldown*=.73
        if(pet?.trait==='heal')state.hp=Math.min(MAX_HP(state.level),state.hp+Math.ceil(MAX_HP(state.level)*.025))
        if(ability==='heal'||ability==='guard')state.hp=Math.min(MAX_HP(state.level),state.hp+(ability==='heal'?9:4))
        if(caster){
          shots.push({mesh:art.particle(area,p.x,p.y+1,p.z,0x7ddfcd,'bubble'),enemy:target,t:0,damage,color:0x7ddfcd})
        }else{
          effects.push({mesh:lift(art.slash(area,p.x,p.z,model.root.rotation.y)),vx:0,vz:0,life:.22,max:.22,sweep:true})
          hit(target,damage)
        }
      }
      if(ally.gardenIcon)art.animate(model,t+i*.32,false,ally.gardenIcon==='🫖'?'tea':'sit');else art.animate(model,t+i*.31,move,swim?'swim':ally.cast>0?(caster?'staff':'sword'):'',1-ally.cast/.34)
    })
    for(const e of enemies){
      if(e.hp<=0)continue
      if(e.boss){
        e.guard=Math.min(e.max*.014,e.guard+e.max*dt*.60/65)
      }
      const timeToStrike=e.zone?(e.boss?e.fireAt:1.08)-e.lap:Infinity
      if(timeToStrike<.66&&!e.strikeCue){e.strikeCue=true;audio.play('warn')}
      if(!e.zone)e.strikeCue=false
      attackPattern(e,dt)
      art.warnActor(e.model,e.zone&&timeToStrike<.66&&Math.floor(timeToStrike*6)%2===0)
      e.flash=Math.max(0,(e.flash??0)-dt)
      if(!e.attacking)e.model.root.position.y=ground(e.model.root.position.x,e.model.root.position.z)+e.flash*.8
      e.recoil=Math.max(0,(e.recoil??0)-dt)
      e.poseHold=Math.max(0,(e.poseHold??0)-dt)
      if(!e.poseHold||e.zone||e.attacking)art.animate(e.model,t+e.phase,!e.zone&&e.recoil===0,e.recoil?'sword':'',1-e.recoil/.36)
      if(e.zone){e.model.body.scale.y*=.78+Math.sin(e.lap*10)*.07;e.model.body.rotation.x=-.25}
      if(e.recoil>0)e.model.body.rotation.x=-e.recoil*1.6
    }
    if(state.hp<=0){defeat(state);enter(0,'base');persist();toast('おうちで げんきに なったよ');return}
    for(let i=shots.length-1;i>=0;i--){
      const q=shots[i],target=q.enemy?.model.root.position??q.target
      q.t+=dt
      q.mesh.position.x+= (target.x-q.mesh.position.x)*Math.min(1,dt*12)
      q.mesh.position.y+= (.8+target.y-q.mesh.position.y)*Math.min(1,dt*12)
      q.mesh.position.z+= (target.z-q.mesh.position.z)*Math.min(1,dt*12)
      if(Math.floor(q.t*20)!==Math.floor((q.t-dt)*20)){
        const {x,y,z}=q.mesh.position
        const mote=art.particle(area,x,y,z,0xdab9ff,'spark')
        mote.scale.multiplyScalar(.48)
        effects.push({mesh:mote,vx:0,vz:0,life:.22,max:.22,scale:.48})
      }
      if(q.t>.36){burst(target,q.color,'bubble',7);if(q.enemy)hit(q.enemy,q.damage);art.remove(q.mesh);shots.splice(i,1)}
    }
    for(const n of nodes)n.model.visible=now>=n.until
    const talks=mode==='base'?companions.filter(ally=>ally.gardenIcon).map(ally=>({name:'なかまと はなす',position:ally.model.root.position,fn:()=>gardenTalk(ally)})):[]
    pending=[...markers,...nodes.filter(n=>n.model.visible),...talks]
      .filter(o=>dist(o.position??o.model.position)<1.78&&clearTrail(heroAt(),o.position??o.model.position))
      .sort((a,b)=>dist(a.position??a.model.position)-dist(b.position??b.model.position))[0]
    if(puzzleTarget&&heroAt().z-puzzleTarget.z>=.49&&heroAt().z-puzzleTarget.z<1.07)pending=puzzleTarget

  }
  function frame(ms) {
    const dt=Math.min(.05,(ms-clock*1000)/1000||.017)
    clock=ms/1000;now=Date.now()
    if(armVictory&&clock>=armVictory.at){
      for(const choice of armVictory.buttons)choice.disabled=false
      armVictory=null
    }
    if(clearUntil&&clock>=clearUntil){get('puzzle-clear').hidden=true;clearUntil=0}
    if(active())advance(dt)
    const threat=boss()
    audio.tick(mode!=='title'&&!document.hidden,Boolean(threat&&dist(threat.model.root.position)<12&&!gateLocked()),island,mode==='island')
    for(const e of enemies)if(e.fall){
      const root=e.model.root, fall=e.fall
      fall.t+=dt
      const progress=Math.min(1,fall.t/(e.boss?.72:.35))
      root.scale.setScalar(fall.scale*Math.max(.04,1-progress))
      root.rotation.y+=dt*(e.boss?6:9)
      root.position.y=ground(root.position.x,root.position.z)+Math.sin(progress*Math.PI)*.75
      if(progress===1){root.visible=false;e.fall=null}
    }
    if(celebration&&!cutin){
      const c=celebration
      c.t+=dt
      hero.root.rotation.y=Math.atan2(face[0],face[1])
      art.animate(hero,clock,false,'cheer',c.t/1.05)
      companions.forEach(({model},i)=>art.animate(model,clock+i*.3,false,'cheer',c.t/1.05))
      if(!c.burst&&c.t>.48){
        c.burst=true
        burst(c.position,0xffdc75,'star',16)
        burst(c.position,0xfcaeaa,'flower',7)
      }
      if(c.t>=1.05){
        art.animate(hero,clock)
        companions.forEach(({model},i)=>art.animate(model,clock+i*.3))
        celebration=null;c.done()
      }
    }
    if(mode==='title'){
      art.animate(hero,clock)
      companions.forEach(({model},i)=>art.animate(model,clock+i*.45,true))
    }
    for(let i=effects.length-1;i>=0;i--){
      const e=effects[i]
      e.life-=dt
      if(e.life<=0){
        art.remove(e.mesh);effects.splice(i,1)
        e.complete?.()
        continue
      }
      if(e.track){e.track(e.mesh,1-e.life/e.max);continue}
      e.mesh.position.x+=e.vx*dt;e.mesh.position.z+=e.vz*dt
      e.mesh.position.y+=dt*(e.vy??.68)
      const remaining=e.life/e.max
      if(e.sweep){
        e.mesh.rotation.y+=dt*4.6
        e.mesh.scale.setScalar(1+(1-remaining)*.35)
        art.fade(e.mesh,remaining*.8)
      }else if(e.energy)art.fade(e.mesh,Math.min(.99,remaining*4))
      else e.mesh.scale.setScalar(Math.max(.12,remaining)*(e.scale??1))
    }
    if(mode!=='title'&&(hudTick-=dt)<=0){hud();hudTick=.096}
    flutter.forEach(move=>move(clock))
    if(mode==='island'&&active())for(const animal of wildlifeRoam){
      animal.t+=dt*.75
      const p=animal.model.position, x=animal.x+Math.cos(animal.t)*1.05,z=animal.z+Math.sin(animal.t)*.92
      if(!mazeStops(x,z)){
        animal.model.rotation.y=Math.atan2(-Math.sin(animal.t),Math.cos(animal.t))
        p.set(x,ground(x,z)+Math.abs(Math.sin(clock*6))*.075,z)
      }
    }
    if(cutin){
      cutin.t+=dt
      if(cutin.t>=(cutin.show?.54:0)){
        const cast=cutin
        cutin=null
        get('cutin').hidden=true
        showSkillField(cast)
      }
    }
    for(const {model} of placedViews.values())if(model.userData.wheel&&model.userData.spinUntil>clock)model.userData.wheel.rotation.z+=dt*4
    if(playerRing){
      const p=heroAt()
      playerRing.position.set(p.x,ground(p.x,p.z)+.034,p.z)
    }
    if(windowLight)windowLight.intensity=[0,4,13][gardenTime]
    for(const {model} of placedViews.values()){
      const {bulb,glow}=model.userData
      if(bulb&&glow?.visible&&mode==='base'){
        bulb.rotation.z=Math.sin(clock*8+model.position.x)*.16
        glow.intensity=(gardenTime===2?10:gardenTime===1?5:3.5)+Math.sin(clock*9+model.position.x)*.45
      }
    }
    if(action?.type==='roll')gardenOverviewUntil=0
    const overviewTarget=mode==='base'&&clock<gardenOverviewUntil?1:0
    gardenOverview+=(overviewTarget-gardenOverview)*Math.min(1,dt*7)
    draw(heroAt().x,heroAt().z,dt,mode==='title',0,0,hero.root,face,false,mode==='base'?gardenTime:-1,gardenOverview)
    const life=get('garden-life')
    const living=mode==='base'&&ready()?companions.filter(ally=>ally.gardenIcon):[]
    life.hidden=!living.length
    if(living.length){
      while(life.children.length<living.length)life.append(button('',()=>{}))
      while(life.children.length>living.length)life.lastElementChild.remove()
      living.forEach((ally,i)=>{
        const [x,y]=project(ally.model.root.position),bubble=life.children[i]
        bubble.textContent=ally.gardenIcon
        bubble.disabled=dist(ally.model.root.position)>2.3
        bubble.setAttribute('aria-label','なかまと はなす')
        bubble.onclick=()=>gardenTalk(ally)
        bubble.style.left=x+'%';bubble.style.top=(y-2)+'%'
      })
    }
    if(cutin?.show&&portrait)portrait(cutin.t/.54,cutin.skill.color,{...state.outfit,...state.override},get('cutin-portrait'))
    requestAnimationFrame(frame)
  }
  enter(0,'title');slotsUI();requestAnimationFrame(frame)
}
