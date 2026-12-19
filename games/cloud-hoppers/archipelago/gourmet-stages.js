const definitions=[
  {
    name:'そうげんダッシュ',rating:'★☆☆',seconds:30,finish:6800,width:155,limit:50000,section:850,
    center:z=>Math.sin(z/460)*35,
    sky:['#438eab','#bce9cf','#e8f5b8'],grass:['#91c77c','#92c87c'],road:['#efd79c','#f2dba2'],rock:'#47766e',
    tiles:[[390,442,'gap'],[735,780,'gap']],
    pads:[[145,0],[290,0],[530,12],[635,0]],obstacles:[[645,87,'log']],
    food:[[105,0,0],[165,0,1],[225,0,0],[285,0,1],[345,0,0],[485,0,0],[550,0,1],[615,0,0],[684,0,1],[810,0,0],[570,78,3]]
  },
  {
    name:'かぜのうきしまロード',rating:'★★☆',seconds:40,finish:8500,width:134,limit:65000,section:1062.5,
    center:z=>Math.sin(z/200)*82+Math.sin(z/95)*26,
    sky:['#3c81c6','#b6e4fa','#edf9ff'],grass:['#cbe8ed','#d8f3f3'],road:['#eaf4f5','#f4fcfc'],rock:'#6d94b6',
    tiles:[[205,315,'ledge',27],[385,463,'gap'],[635,720,'lift'],[715,804,'gap'],[875,975,'ledge',32]],
    pads:[[100,38],[553,-47]],obstacles:[[335,-58,'rock'],[960,76,'log']],
    food:[[120,-55,0],[265,-22,2],[315,52,1],[430,10,2],[515,54,1],[680,0,2],[760,-18,2],[910,43,2],[1000,-45,1],[580,60,3]]
  },
  {
    name:'てんくうグルメキャッスル',rating:'★★★',seconds:50,finish:10400,width:111,limit:85000,section:1300,
    center:z=>Math.sin(z/180)*64+Math.sin(z/85)*24,
    sky:['#6e598f','#efa390','#ffe2ad'],grass:['#bc8b55','#e7b85c'],road:['#dcb76f','#f4ce80'],rock:'#865a67',
    tiles:[[270,351,'gap'],[458,540,'gap'],[685,765,'ledge',30],[858,937,'gap'],[1010,1070,'lift'],[1060,1153,'gap']],
    pads:[[199,27],[400,-26],[793,16],[984,0]],obstacles:[[145,-26,'log'],[405,46,'rock'],[607,9,'log'],[790,-53,'rock'],[1217,16,'log']],
    food:[[108,55,0],[246,28,2],[313,-45,2],[499,35,2],[583,-45,3],[650,15,1],[731,-32,2],[838,48,3],[899,-30,2],[1108,9,2],[1194,-42,3],[1250,54,0]]
  }
]

export const gourmetStages=definitions.map((config,id)=>{
  const {section,finish,center}=config
  const repetitions=Math.ceil(finish/section)
  const tiles=[],pads=[],obstacles=[],food=[]
  for(let n=0;n<repetitions;n++){
    const start=n*section
    const side=n%2===0?1:-1
    const drift=n%3*9
    for(const [from,to,type,height] of config.tiles){
      const position=start+from+drift
      if(position>finish-160)continue
      tiles.push({from:position,to:start+to+drift,type,height})
    }
    for(const [z,offset] of config.pads)if(start+z<finish-20)pads.push({z:start+z,x:center(start+z)+offset*side})
    for(const [z,offset,type] of config.obstacles)if(start+z<finish-30){
      obstacles.push({z:start+z,x:center(start+z)+offset*side,type,width:type==='log'?35:20,height:type==='log'?21:27})
    }
    for(const [z,offset,type] of config.food)if(start+z<finish-20&&(type!==3||n%2===0||id===2)){
      food.push({id:food.length,z:start+z,x:center(start+z)+offset*side,type,y:type===2?40:type===3?16:0,taken:false})
    }
  }
  // Electric floor: replaces the old yellow/black striped warning strips.
  // A live electric patch sits on the straight after each gap, covering one
  // side of the road so the other side stays a safe lane. Touching it
  // while grounded shocks you.
  const shocks=tiles.filter(tile=>tile.type==='gap').map((gap,index)=>{
    const side=index%2===0?1:-1
    return {from:gap.to+72,to:gap.to+140,side,
      lo:side>0?10:-config.width+8,hi:side>0?config.width-8:-10}
  })
  return {...config,id,tiles,pads,obstacles,items:food,shocks,trackHeight:z=>
    tiles.find(h=>h.type==='ledge'&&z>=h.from&&z<h.to)?.height??0}
})
