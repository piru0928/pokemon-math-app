// ぽぽっと みかわすごろく: 愛知県三河地方の市町村をめぐる、すごろく＋物件経営ミニゲーム（オリジナル）
import {drawHeroModel} from './actors.js?v=47'
const $=id=>document.getElementById(id)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const rnd=n=>Math.floor(Math.random()*n)
const pick=a=>a[rnd(a.length)]
const fmt=n=>(n<0?'−':'')+Math.abs(Math.round(n)).toLocaleString()+'万円'

// ---- 駅（市町村）データ: x,y は三河地方の概ねの位置関係（yは北が小さい） ----
const STATIONS=[
 {id:'miyoshi',name:'みよし',kanji:'みよし市',x:26,y:12,type:'prop',props:[['なし園',400,12],['公園の売店',500,8]]},
 {id:'toyota',name:'豊田',yomi:'とよた',kanji:'豊田市',x:40,y:16,type:'prop',props:[['クルマ工場',3000,8],['スタジアム',1500,6],['お茶畑',600,10]]},
 {id:'shitara',name:'設楽',yomi:'したら',kanji:'設楽町',x:64,y:12,type:'event'},
 {id:'toei',name:'東栄',yomi:'とうえい',kanji:'東栄町',x:82,y:14,type:'event'},
 {id:'chiryu',name:'知立',yomi:'ちりゅう',kanji:'知立市',x:20,y:34,type:'card'},
 {id:'kariya',name:'刈谷',yomi:'かりや',kanji:'刈谷市',x:12,y:42,type:'prop',props:[['高速オアシス',1000,8],['交通公園',600,9]]},
 {id:'okazaki',name:'岡崎',yomi:'おかざき',kanji:'岡崎市',x:45,y:36,type:'prop',props:[['お城',1200,7],['花火工場',900,10],['八丁みそ蔵',700,12]]},
 {id:'shinshiro',name:'新城',yomi:'しんしろ',kanji:'新城市',x:77,y:31,type:'prop',props:[['滝の茶屋',500,10],['桜並木公園',600,9]]},
 {id:'anjo',name:'安城',yomi:'あんじょう',kanji:'安城市',x:30,y:50,type:'prop',props:[['農業公園',800,9],['そうめん工場',500,11]]},
 {id:'takahama',name:'高浜',yomi:'たかはま',kanji:'高浜市',x:14,y:55,type:'event'},
 {id:'kota',name:'幸田',yomi:'こうた',kanji:'幸田町',x:49,y:55,type:'card'},
 {id:'toyokawa',name:'豊川',yomi:'とよかわ',kanji:'豊川市',x:68,y:50,type:'prop',props:[['いなり寿司屋',600,12],['門前商店街',1000,8]]},
 {id:'hekinan',name:'碧南',yomi:'へきなん',kanji:'碧南市',x:11,y:69,type:'prop',props:[['みりん蔵',700,11],['水族館',800,8]]},
 {id:'nishio',name:'西尾',yomi:'にしお',kanji:'西尾市',x:29,y:68,type:'prop',props:[['抹茶畑',900,12],['うなぎ養殖場',800,10]]},
 {id:'gamagori',name:'蒲郡',yomi:'がまごおり',kanji:'蒲郡市',x:54,y:70,type:'prop',props:[['みかん畑',700,11],['水族館',900,8],['温泉旅館',1400,7]]},
 {id:'toyohashi',name:'豊橋',yomi:'とよはし',kanji:'豊橋市',x:81,y:63,type:'prop',props:[['路面電車',1100,7],['ちくわ工場',600,11],['動物園',1000,8]]},
 {id:'tahara',name:'田原',yomi:'たはら',kanji:'田原市',x:70,y:88,type:'card'},
]
const EDGES=[['miyoshi','toyota'],['miyoshi','chiryu'],['toyota','okazaki'],['toyota','shitara'],
 ['chiryu','kariya'],['chiryu','anjo'],['kariya','takahama'],['anjo','okazaki'],['anjo','takahama'],
 ['anjo','nishio'],['takahama','hekinan'],['hekinan','nishio'],['nishio','kota'],['nishio','gamagori'],
 ['okazaki','kota'],['okazaki','toyokawa'],['kota','gamagori'],['gamagori','toyokawa'],
 ['toyokawa','toyohashi'],['toyohashi','tahara'],['toyokawa','shinshiro'],['shinshiro','shitara'],
 ['shinshiro','toei'],['shitara','toei'],['okazaki','shinshiro']]
const ST=Object.fromEntries(STATIONS.map(s=>[s.id,s]))
const ADJ={};STATIONS.forEach(s=>ADJ[s.id]=[])
EDGES.forEach(([a,b])=>{ADJ[a].push(b);ADJ[b].push(a)})
function dist(a,b){ // BFS
  if(a===b)return 0;const seen={[a]:0},q=[a]
  while(q.length){const c=q.shift();for(const n of ADJ[c])if(!(n in seen)){seen[n]=seen[c]+1;if(n===b)return seen[n];q.push(n)}}
  return 99}
function nextToward(from,to,avoid){
  let best=null,bd=1e9
  for(const n of ADJ[from]){if(n===avoid&&ADJ[from].length>1)continue
    const d=dist(n,to);if(d<bd){bd=d;best=n}}
  return best||ADJ[from][0]}

const CHARS=[
 {name:'ポポ',color:'#f781aa',wing:'#ffb4cc',dark:'#c94f78',kind:'popo',mark:'羽'},
 {name:'ちゃちゃ',color:'#d99a55',wing:'#f2c184',dark:'#8a5a24',kind:'dog',mark:'岩'},
 {name:'うさこ',color:'#c9b8f5',wing:'#eadfff',dark:'#7a5fc0',kind:'rabbit',mark:'波'},
 {name:'たぬきち',color:'#8fbf6f',wing:'#cde8a8',dark:'#3d7d42',kind:'tanuki',mark:'葉'},
]
// 駅名ラベルの置き場所（dx,dy は駅中心からのpx）。路線や隣の駅名と重ならない向きに逃がす
const LABEL={miyoshi:[-4,-24],toyota:[0,-25],shitara:[2,-24],toei:[6,-23],chiryu:[-24,-8],kariya:[-25,-6],
 okazaki:[-40,-26],shinshiro:[25,-12],anjo:[-31,0],takahama:[-27,4],kota:[24,8],toyokawa:[26,-8],
 hekinan:[-24,10],nishio:[-22,14],gamagori:[8,24],toyohashi:[26,2],tahara:[24,8]}
const CARDS={
 express:{name:'急行カード',icon:'🚃',desc:'サイコロ2個で進む'},
 limited:{name:'特急カード',icon:'🚄',desc:'サイコロ3個で進む'},
 warp:{name:'ぶっとびカード',icon:'🌀',desc:'どこかの駅へワープ'},
 dest:{name:'目的地へんこう',icon:'🎯',desc:'目的地を近くの駅に変える'},
 steal:{name:'おすそわけカード',icon:'💸',desc:'いちばんお金持ちから100万円もらう'},
 barrier:{name:'バリアカード',icon:'🛡️',desc:'びんぼうオバケを1回はね返す（自動）'},
 six:{name:'6の目カード',icon:'🎲',desc:'サイコロが必ず6になる'},
}
const CARD_KEYS=Object.keys(CARDS)

// ---- 音（オリジナル作曲・Web Audio生成） ----
const Snd={ctx:null,master:null,muted:false,timer:null,step:0,nextT:0,
 ensure(){if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return
  this.ctx=new C();const comp=this.ctx.createDynamicsCompressor();comp.connect(this.ctx.destination)
  this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.9;this.master.connect(comp)},
 tone(f,at,dur,vol=.12,type='triangle',slide=0){if(!this.ctx)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain()
  o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),at+dur)
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+dur)
  o.connect(g);g.connect(this.master);o.start(at);o.stop(at+dur+.05)},
 noise(at,dur,vol=.2,freq=1200,type='bandpass'){if(!this.ctx)return;const c=this.ctx,len=Math.max(1,c.sampleRate*dur|0),
  buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)
  const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq
  const g=c.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(this.master);s.start(at)},
 se(name){this.ensure();if(!this.ctx)return;const t=this.ctx.currentTime
  if(name==='dice'){for(let i=0;i<5;i++)this.noise(t+i*.07,.05,.18,2400,'highpass')}
  else if(name==='step')this.tone(660,t,.09,.07,'sine',180)
  else if(name==='buy'){[880,1175,1568].forEach((f,i)=>this.tone(f,t+i*.07,.2,.1,'sine'))}
  else if(name==='arrive'){[523,659,784,1046,784,1046,1318,1568].forEach((f,i)=>this.tone(f,t+i*.11,.4,.13))}
  else if(name==='card'){[1046,1318].forEach((f,i)=>this.tone(f,t+i*.06,.16,.09,'sine'))}
  else if(name==='bad'){this.tone(220,t,.4,.12,'sawtooth',-110);this.noise(t,.25,.12,400,'lowpass')}
  else if(name==='ghost'){[392,370,349,330].forEach((f,i)=>this.tone(f,t+i*.22,.34,.1,'sine',-30))}
  else if(name==='settle'){[784,880,1046,1318].forEach((f,i)=>this.tone(f,t+i*.12,.35,.11))}
  else if(name==='click')this.tone(880,t,.07,.06,'sine')
  else if(name==='whistle'){this.tone(1568,t,.32,.07,'sine',392);this.tone(2093,t+.05,.26,.05,'sine',-260)}
  else if(name==='cash'){this.noise(t,.08,.16,5200,'highpass');[1318,1760,2349].forEach((f,i)=>this.tone(f,t+.05+i*.06,.22,.09,'sine'))}
  else if(name==='coin')this.tone(1975,t,.14,.07,'sine',660)
  else if(name==='pop')this.tone(520,t,.12,.1,'sine',520)
  else if(name==='sparkle'){[1568,2093,2637,3136].forEach((f,i)=>this.tone(f,t+i*.055,.2,.07,'sine'))}
  else if(name==='hop')this.tone(440,t,.11,.06,'sine',330)},
 startBgm(){this.ensure();if(!this.ctx||this.timer)return;this.step=0;this.nextT=this.ctx.currentTime+.06
  // 旅情のある、のんびりしたワルツ風オリジナル曲
  const mel=[523,659,784,659,880,784,659,587,523,587,659,587,494,587,659,0,
             587,740,880,740,988,880,740,659,587,659,740,659,587,494,440,0]
  const bass=[131,196,165,196,147,220,165,196,131,196,165,196,123,185,147,196,
              147,220,185,220,165,247,185,220,147,220,185,220,147,196,131,196]
  const spb=60/132/2
  this.timer=setInterval(()=>{if(!this.ctx)return
   while(this.nextT<this.ctx.currentTime+.18){const i=this.step%32,t=this.nextT
    if(mel[i])this.tone(mel[i],t,.3,.06,'triangle')
    if(bass[i])this.tone(bass[i],t,.3,.05,'sine')
    if(i%4===2)this.noise(t,.04,.015,6000,'highpass')
    this.nextT+=spb;this.step++}},90)},
 stopBgm(){if(this.timer){clearInterval(this.timer);this.timer=null}}}

// ---- ゲーム状態 ----
let G=null,runToken=0,choiceResolve=null
function newGame(humans,years){
  const players=CHARS.map((c,i)=>({i,name:c.name,color:c.color,dark:c.dark,human:i<humans,
    pos:'okazaki',prev:null,money:1000,props:[],cards:[pick(CARD_KEYS),pick(CARD_KEYS)],barrier:false,mood:null,moodUntil:0,anim:null,faceX:1}))
  G={players,years,year:1,month:4,turn:0,dest:null,poverty:-1,log:[],over:false,
     owners:{}} // owners: "stationId:index" -> player i
  setDest(true)
}
function setDest(first){
  const far=STATIONS.filter(s=>G.players.every(p=>dist(p.pos,s.id)>=4))
  G.dest=pick(far.length?far:STATIONS).id
  if(!first)log('🎯 つぎの目的地は '+ST[G.dest].name+'（'+(ST[G.dest].yomi||ST[G.dest].name)+'）！')
}
function assets(p){return p.money+p.props.reduce((a,pr)=>a+pr.price,0)}
function income(p){ // 年間収益（独占で1.5倍）
  let total=0;const bySt={}
  p.props.forEach(pr=>{(bySt[pr.st]=bySt[pr.st]||[]).push(pr)})
  for(const [st,list] of Object.entries(bySt)){
    const full=ST[st].props&&list.length===ST[st].props.length
    list.forEach(pr=>total+=pr.price*pr.rate/100*(full?1.5:1))}
  return Math.round(total)}
function log(msg){G.log.unshift(msg);G.log=G.log.slice(0,30);renderLog()}
// ---- 演出（粒子・浮き文字・表情・サイコロ・オバケ） ----
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let particles=[],floaters=[],diceFx=null,ghostFx=0,mkHighlight=[]
function burst(stId,colors,n=26,power=1){if(reduced)return;const s=ST[stId];if(!s)return
 for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=(.4+Math.random())*power
  particles.push({x:s.x,y:s.y,vx:Math.cos(a)*v*7,vy:Math.sin(a)*v*7-7,born:performance.now(),life:750+Math.random()*650,
   size:2+Math.random()*3.4,color:pick(colors),shape:rnd(3),rot:Math.random()*7})}}
function floater(stId,text,color='#fff3a6',dy=0){floaters.push({x:ST[stId].x,y:ST[stId].y,text,color,dy,born:performance.now()})}
function setMood(p,mood,ms=1800){p.mood=mood;p.moodUntil=performance.now()+ms}
function celebrate(p,stId=p.pos){setMood(p,'happy',2200);burst(stId,['#ff7fa5','#ffd93d','#7fe0c3','#8fd8ff','#c9b8f5'],42,1.25)}

// ---- 描画 ----
let cv,ctx2,rafId=null
function drawChar(x,cx,cy,p,i,time,dpr,moving=false){
  const mood=performance.now()<p.moodUntil?p.mood:null
  const t=time/1000
  const hop=moving?0:Math.abs(Math.sin(t*3.1+i*1.7))*(reduced?0:2.2)*dpr
  const shake=mood==='scared'&&!reduced?Math.sin(time/28)*1.6*dpr:0
  const jump=mood==='happy'&&!reduced?Math.abs(Math.sin(t*7+i))*7*dpr:0
  cx+=shake;cy-=hop+jump
  const kind=CHARS[i].kind
  // 影
  x.beginPath();x.ellipse(cx,cy+3*dpr,13*dpr,4*dpr,0,0,7);x.fillStyle='rgba(39,68,53,.28)';x.fill()
  // 耳・しっぽ（本編メッシュの後ろに付ける個性）
  x.save();x.translate(cx,cy);x.scale(dpr,dpr)
  const ear=(ex,ey,rx,ry,rot,color)=>{x.beginPath();x.ellipse(ex,ey,rx,ry,rot,0,7);x.fillStyle=color;x.fill();
    x.strokeStyle='rgba(70,45,60,.35)';x.lineWidth=1;x.stroke()}
  if(kind==='rabbit'){ear(-7,-31,4.4,13,-.22,'#c9b8f5');ear(7,-31,4.4,13,.22,'#c9b8f5');
    ear(-7,-31,2,8.5,-.22,'#ffb7d5');ear(7,-31,2,8.5,.22,'#ffb7d5')}
  else if(kind==='dog'){ear(-12,-20,5,10,.55,'#a96f35');ear(12,-20,5,10,-.55,'#a96f35')}
  else if(kind==='tanuki'){ear(-10,-25,5.5,6,-.4,'#7d9b57');ear(10,-25,5.5,6,.4,'#7d9b57');
    x.beginPath();x.ellipse(15,-4,6,10,-.7,0,7);x.fillStyle='#8a6a45';x.fill();
    x.beginPath();x.ellipse(16,-8,4.6,3.4,-.7,0,7);x.fillStyle='#e8d3ae';x.fill()}
  x.restore()
  // 本編と同じ投影メッシュで描く（丸い体・羽・足・顔）
  const scale=.41*dpr
  const project=(wx,wz,wy)=>({x:cx+wx*scale,y:cy-wy*scale+wz*scale*.16,s:scale,depth:wz})
  const fake={hero:{color:CHARS[i].color,wing:CHARS[i].wing,mark:CHARS[i].mark},
    x:0,z:0,dx:(p.faceX||1)*.38,dz:-1,running:moving,grounded:true,moveSpeed:moving?240:0,
    reaction:null,flash:0,charge:0,floating:false,power:'breeze',form:null}
  drawHeroModel(x,project,fake,0,t,i,reduced,mood==='happy'?{progress:(t*.9+i*.2)%1}:null,0,.45,0)
  // 表情の上乗せ
  x.save();x.translate(cx,cy);x.scale(dpr,dpr);x.textAlign='center'
  if(mood==='happy'){x.font='11px system-ui';x.fillText('♪',13,-30+Math.sin(t*6)*2);x.fillText('✦',-14,-24)}
  else if(mood==='scared'){x.font='11px system-ui';x.fillText('💦',14,-27);x.fillText('💦',-15,-21)}
  else if(mood==='sad'){x.strokeStyle='#5b8fd6';x.lineWidth=1.8;x.lineCap='round'
    for(const sx of[-9,9]){x.beginPath();x.moveTo(sx,-24);x.lineTo(sx-2,-17);x.stroke()}}
  x.restore()
  if(G&&G.turn===i&&!G.over){ // いまの番の子の名前
    x.font=`900 ${10*dpr}px system-ui`;const w=x.measureText(p.name).width+12*dpr
    x.beginPath();x.roundRect(cx-w/2,cy-49*dpr,w,15*dpr,7*dpr);x.fillStyle='rgba(23,57,77,.88)';x.fill()
    x.strokeStyle='#ffcf3d';x.lineWidth=1.6*dpr;x.stroke()
    x.fillStyle='#fff8df';x.textAlign='center';x.fillText(p.name,cx,cy-38*dpr);x.textAlign='left'}
}
function drawGhost(x,cx,cy,time,dpr){
  const bob=reduced?0:Math.sin(time/260)*3.5*dpr;cy+=bob
  x.save();x.translate(cx,cy);x.scale(dpr,dpr)
  x.beginPath();x.moveTo(-11,10)
  x.bezierCurveTo(-13,-8,-7,-17,0,-17);x.bezierCurveTo(7,-17,13,-8,11,10)
  x.lineTo(7,6);x.lineTo(3.5,10);x.lineTo(0,6);x.lineTo(-3.5,10);x.lineTo(-7,6);x.closePath()
  const g=x.createLinearGradient(0,-17,0,11);g.addColorStop(0,'#f4efff');g.addColorStop(1,'#b9a7e8')
  x.fillStyle=g;x.fill();x.strokeStyle='#6d57a8';x.lineWidth=1.6;x.stroke()
  x.fillStyle='#3d2d66'
  x.beginPath();x.ellipse(-4,-6,2.1,3,0,0,7);x.fill()
  x.beginPath();x.ellipse(4,-6,2.1,3,0,0,7);x.fill()
  x.beginPath();x.ellipse(0,1,3,3.8,0,0,7);x.fill()
  x.fillStyle='rgba(255,150,190,.65)'
  x.beginPath();x.ellipse(-7.5,-1,2.6,1.7,0,0,7);x.fill()
  x.beginPath();x.ellipse(7.5,-1,2.6,1.7,0,0,7);x.fill()
  x.restore()
}
function drawDiceFx(x,W,H,time,dpr){
  if(!diceFx)return
  const age=time-diceFx.start;if(age>1050){diceFx=null;return}
  const rolling=age<620
  const pop=age<140?age/140:1,scale=(0.6+0.4*pop)*dpr
  const vals=rolling?diceFx.values.map(()=>1+Math.floor(age/70+Math.random()*6)%6):diceFx.values
  const size=46*scale,gap=10*scale,total=vals.length*size+(vals.length-1)*gap
  let cx=W/2-total/2;const cy=H*.30+Math.sin(age/55)*(rolling?7:0)*dpr
  x.save();x.translate(W/2,cy);x.rotate(rolling?Math.sin(age/48)*.14:0);x.translate(-W/2,-cy)
  for(const v of vals){
    x.beginPath();x.roundRect(cx,cy-size/2,size,size,10*scale)
    x.fillStyle='#fffdf2';x.fill();x.strokeStyle='#c94f78';x.lineWidth=2.4*scale;x.stroke()
    const pips={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],
      5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]}[v]
    for(const [px,py] of pips){x.beginPath();x.arc(cx+size/2+px*size*.26,cy+py*size*.26,size*.085,0,7)
      x.fillStyle=v===1?'#e33':'#333a4d';x.fill()}
    cx+=size+gap}
  x.restore()
  if(!rolling){x.font=`900 ${19*dpr}px system-ui`;x.textAlign='center'
    x.lineWidth=4*dpr;x.strokeStyle='#17394d';const label=diceFx.values.reduce((a,b)=>a+b,0)+' マス！'
    x.strokeText(label,W/2,cy+size*.85);x.fillStyle='#ffe565';x.fillText(label,W/2,cy+size*.85);x.textAlign='left'}
}
function drawMap(highlight,time=performance.now()){
  if(!cv)return
  if(highlight)mkHighlight=highlight
  const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1)
  if(cv.width!==Math.round(r.width*dpr)||cv.height!==Math.round(r.height*dpr)){cv.width=r.width*dpr;cv.height=r.height*dpr}
  const W=cv.width,H=cv.height,x=ctx2
  const px=s=>s.x/100*W, py=s=>s.y/100*H
  const sea=x.createLinearGradient(0,0,0,H);sea.addColorStop(0,'#b5e6f5');sea.addColorStop(1,'#4fa8d4')
  x.fillStyle=sea;x.fillRect(0,0,W,H)
  // 波のきらめき
  x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=1.4*dpr;x.lineCap='round'
  for(let i=0;i<14;i++){const wx=((i*67+time*.008*(1+i%3))%(W+40))-20,wy=H*(.06+(i*37%88)/100)
    x.beginPath();x.arc(wx,wy,7*dpr,Math.PI*1.08,Math.PI*1.72);x.stroke()}
  const land=[[4,6],[30,2],[58,2],[92,6],[97,26],[90,52],[86,72],[76,96],[62,97],[58,80],[40,78],[22,82],[6,76],[2,52],[3,28]]
  x.beginPath();land.forEach(([lx,ly],i)=>i?x.lineTo(lx/100*W,ly/100*H):x.moveTo(lx/100*W,ly/100*H));x.closePath()
  const lg=x.createLinearGradient(0,0,0,H);lg.addColorStop(0,'#dcf5bd');lg.addColorStop(1,'#a9dd8d')
  x.fillStyle=lg;x.fill();x.strokeStyle='#7fbd68';x.lineWidth=2.4*dpr;x.stroke()
  // 山と木の飾り（駅と重ならない場所に薄く）
  x.font=`${13*dpr}px system-ui`;x.globalAlpha=.5
  for(const [tx,ty,e] of [[34,26,'🌲'],[56,22,'⛰️'],[66,38,'🌲'],[24,62,'🌷'],[60,60,'🌲'],[86,44,'🌲']])
    x.fillText(e,tx/100*W,ty/100*H)
  x.globalAlpha=1
  x.beginPath();x.ellipse(.55*W,.80*H,.13*W,.055*H,-.25,0,7);x.fillStyle='#4fa8d4';x.fill()
  x.fillStyle='rgba(36,96,128,.75)';x.font=`700 ${10*dpr}px system-ui`
  x.fillText('三河湾',.505*W,.815*H);x.fillText('遠州灘',.80*W,.94*H)
  x.fillStyle='rgba(70,120,60,.55)';x.font=`800 ${11*dpr}px system-ui`
  x.fillText('西三河',.075*W,.20*H);x.fillText('東三河',.685*W,.185*H)
  // 路線（枕木つき）
  x.strokeStyle='#fffdf2';x.lineWidth=6*dpr;x.lineCap='round'
  EDGES.forEach(([a,b])=>{x.beginPath();x.moveTo(px(ST[a]),py(ST[a]));x.lineTo(px(ST[b]),py(ST[b]));x.stroke()})
  x.strokeStyle='#8a6a45';x.lineWidth=2*dpr;x.setLineDash([2.5*dpr,5*dpr])
  EDGES.forEach(([a,b])=>{x.beginPath();x.moveTo(px(ST[a]),py(ST[a]));x.lineTo(px(ST[b]),py(ST[b]));x.stroke()})
  x.setLineDash([])
  // 移動中の子の通った道を光らせる
  if(G)for(const p of G.players)if(p.anim){
    const a=ST[p.anim.from],b=ST[p.anim.to],k=Math.min(1,(time-p.anim.start)/p.anim.dur)
    x.beginPath();x.moveTo(px(a),py(a));x.lineTo(px(a)+(px(b)-px(a))*k,py(a)+(py(b)-py(a))*k)
    x.strokeStyle=p.color;x.lineWidth=4*dpr;x.globalAlpha=.75;x.stroke();x.globalAlpha=1}
  // 駅
  for(const s of STATIONS){
    const cx=px(s),cy=py(s),isDest=G&&G.dest===s.id,hi=mkHighlight.includes(s.id)
    if(isDest){const pulse=reduced?0:Math.sin(time/240)*2.4*dpr
      x.beginPath();x.arc(cx,cy,16*dpr+pulse,0,7);x.fillStyle='rgba(255,90,90,.30)';x.fill()
      x.beginPath();x.arc(cx,cy,20*dpr+pulse*1.6,0,7);x.strokeStyle='rgba(255,90,90,.5)';x.lineWidth=2*dpr;x.stroke()
      x.font=`${16*dpr}px system-ui`;x.fillText('🚩',cx+3*dpr,cy-14*dpr+(reduced?0:Math.sin(time/300)*1.6*dpr))}
    if(hi){x.beginPath();x.arc(cx,cy,15*dpr+(reduced?0:Math.sin(time/160)*2*dpr),0,7)
      x.fillStyle='rgba(255,214,64,.55)';x.fill();x.strokeStyle='#f5a623';x.lineWidth=2.6*dpr;x.stroke()}
    x.beginPath();x.arc(cx,cy,8*dpr,0,7)
    x.fillStyle=s.type==='card'?'#ffd93d':s.type==='event'?'#c39bff':'#ffffff';x.fill()
    x.strokeStyle=isDest?'#e33':'#4a7a5c';x.lineWidth=2.2*dpr;x.stroke()
    x.fillStyle='#4a5a3a';x.font=`900 ${8.5*dpr}px system-ui`;x.textAlign='center'
    x.fillText(s.type==='card'?'🃏':s.type==='event'?'✨':'¥',cx,cy+3*dpr)
    // 駅名ピル（名前＋読み）。置き場所は駅ごとに固定して重なりを避ける
    const [ldx,ldy]=LABEL[s.id]||[0,-22]
    const label=s.name,sub=s.yomi||''
    x.font=`800 ${11*dpr}px system-ui`;const w1=x.measureText(label).width
    x.font=`600 ${7.5*dpr}px system-ui`;const w2=sub?x.measureText(sub).width:0
    const pw=Math.max(w1,w2)+10*dpr,ph=(sub?24:16)*dpr
    const lx=Math.max(2*dpr,Math.min(W-pw-2*dpr,cx+ldx*dpr-pw/2)),ly=Math.max(2*dpr,Math.min(H-ph-2*dpr,cy+ldy*dpr-ph/2))
    x.beginPath();x.roundRect(lx,ly,pw,ph,7*dpr);x.fillStyle='rgba(255,253,242,.92)';x.fill()
    x.strokeStyle='rgba(90,130,90,.45)';x.lineWidth=1*dpr;x.stroke()
    x.fillStyle='#274435';x.font=`800 ${11*dpr}px system-ui`
    x.fillText(label,lx+pw/2,ly+(sub?11.5:12)*dpr)
    if(sub){x.fillStyle='#6d8a76';x.font=`600 ${7.5*dpr}px system-ui`;x.fillText(sub,lx+pw/2,ly+20.5*dpr)}
    x.textAlign='left'
  }
  // キャラクター（奥の子から描く）
  if(G){
    const order=G.players.map((p,i)=>{
      let cx,cy,moving=false
      if(p.anim){const a=ST[p.anim.from],b=ST[p.anim.to]
        const k=Math.min(1,(time-p.anim.start)/p.anim.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2
        cx=px(a)+(px(b)-px(a))*e;cy=py(a)+(py(b)-py(a))*e-Math.sin(k*Math.PI)*(reduced?0:13*dpr);moving=true}
      else{const s=ST[p.pos],same=G.players.filter(q=>q.pos===p.pos&&!q.anim),k=same.indexOf(p)
        cx=px(s)+(k-(same.length-1)/2)*24*dpr;cy=py(s)+13*dpr+(k%2?3:-2)*dpr}
      return{p,i,cx,cy,moving}}).sort((a,b)=>a.cy-b.cy)
    for(const o of order)drawChar(x,o.cx,o.cy,o.p,o.i,time,dpr,o.moving)
    const ghostOwner=order.find(o=>G.poverty===o.i)
    if(ghostOwner)drawGhost(x,ghostOwner.cx+20*dpr,ghostOwner.cy-27*dpr,time,dpr)
  }
  // 粒子
  particles=particles.filter(pt=>time-pt.born<pt.life)
  for(const pt of particles){const age=(time-pt.born)/1000,k=(time-pt.born)/pt.life
    const cx=(pt.x+pt.vx*age)/100*W,cy=(pt.y+pt.vy*age+16*age*age)/100*H
    x.save();x.translate(cx,cy);x.rotate(pt.rot+age*5);x.globalAlpha=1-k;x.fillStyle=pt.color
    if(pt.shape===0){x.beginPath();x.arc(0,0,pt.size*dpr,0,7);x.fill()}
    else if(pt.shape===1)x.fillRect(-pt.size*dpr,-pt.size*.55*dpr,pt.size*2*dpr,pt.size*1.1*dpr)
    else{x.font=`${pt.size*3.4*dpr}px system-ui`;x.textAlign='center';x.fillText('✦',0,pt.size*dpr)}
    x.restore()}
  x.globalAlpha=1
  // 浮き文字
  floaters=floaters.filter(f=>time-f.born<1500)
  for(const f of floaters){const k=(time-f.born)/1500
    x.globalAlpha=1-k*k;x.font=`900 ${13*dpr}px system-ui`;x.textAlign='center'
    const cx=f.x/100*W,cy=f.y/100*H-(26+k*30)*dpr+f.dy*dpr
    x.lineWidth=3.6*dpr;x.strokeStyle='#17394d';x.strokeText(f.text,cx,cy)
    x.fillStyle=f.color;x.fillText(f.text,cx,cy);x.textAlign='left'}
  x.globalAlpha=1
  drawDiceFx(x,W,H,time,dpr)
  // オバケ登場の暗転
  const gAge=time-ghostFx
  if(ghostFx&&gAge<900){x.fillStyle=`rgba(35,22,70,${.34*Math.sin(Math.PI*gAge/900)})`;x.fillRect(0,0,W,H)}
}
function renderLog(){const el=$('mk-log');if(el&&G)el.innerHTML=G.log.slice(0,2).map(m=>`<div>${m}</div>`).join('')}
function renderStatus(){
  if(!G)return
  $('mk-when').textContent=`${G.year}年目 ${G.month}月`
  const d=ST[G.dest];$('mk-dest').innerHTML=`🚩 目的地：${d.name}（${d.yomi||d.name}）`
  $('mk-players').innerHTML=G.players.map((p,i)=>
    `<div class="mk-chip${G.turn===i&&!G.over?' turn':''}" style="--c:${p.color}">
      <b>${p.name}${G.poverty===i?' 👻':''}</b>
      <span>${fmt(p.money)}</span><small>資産${Math.round(assets(p))}万・${p.props.length}件</small></div>`).join('')
  drawMap()
}
function setAction(html){$('mk-action').innerHTML=html}
function waitChoice(){return new Promise(res=>{choiceResolve=res})}
function choose(v){if(choiceResolve){const r=choiceResolve;choiceResolve=null;r(v)}}

// ---- ターン進行 ----
async function playGame(token){
  while(!G.over&&token===runToken){
    for(let i=0;i<4&&token===runToken;i++){
      G.turn=i;renderStatus()
      await takeTurn(G.players[i],token)
      if(G.over||token!==runToken)return
    }
    // 月が進む
    G.month++
    if(G.month>12){G.month=3;await settlement(token);if(G.over||token!==runToken)return}
  }
}
async function settlement(token){
  Snd.se('settle');Snd.se('sparkle')
  G.players.forEach((p,i)=>setTimeout(()=>{burst(p.pos,['#ffd93d','#ffe9a3','#ffb347'],22,1);Snd.se('coin')},i*160))
  const rows=G.players.map(p=>{const inc=income(p);p.money+=inc;return{p,inc}})
  const last=G.year>=G.years
  log(`🧾 ${G.year}年目の決算！ 物件の収益が入ったよ`)
  renderStatus()
  setAction(`<div class="mk-card"><h3>🧾 ${G.year}年目の決算</h3>`+
    rows.map(({p,inc})=>`<div class="mk-row"><span style="color:${p.dark}">● ${p.name}</span><span>収益 <b data-count="${inc}">+0万円</b></span><b>資産 ${fmt(assets(p))}</b></div>`).join('')+
    `<button class="mk-btn primary" data-act="ok">${last?'最終結果へ':'つぎの年へ'}</button></div>`)
  document.querySelectorAll('#mk-action [data-count]').forEach(el=>{
    const target=Number(el.dataset.count),t0=performance.now()
    const tick=now=>{const k=Math.min(1,(now-t0)/950),e=1-Math.pow(1-k,3)
      el.textContent='+'+fmt(target*e);if(k<1&&token===runToken)requestAnimationFrame(tick)}
    requestAnimationFrame(tick)})
  await waitChoice();if(token!==runToken)return
  if(last){G.over=true;renderStatus();showResult();return}
  G.year++;G.month=4
  log(`🌸 ${G.year}年目のはじまり！ 目的地は ${ST[G.dest].name}`)
}
function showResult(){
  Snd.se('arrive');Snd.se('sparkle');Snd.stopBgm()
  const rank=[...G.players].sort((a,b)=>assets(b)-assets(a))
  setAction(`<div class="mk-card"><h3>🏆 最終結果</h3>`+
    rank.map((p,i)=>`<div class="mk-row"><span>${['🥇','🥈','🥉','4位'][i]} <b style="color:${p.dark}">${p.name}</b>${p.human?'':'（COM）'}</span><span>所持金 ${fmt(p.money)}</span><b>総資産 ${fmt(assets(p))}</b></div>`).join('')+
    `<p class="mk-note">優勝は ${rank[0].name}！ 三河めぐり、おつかれさま！</p>
     <button class="mk-btn primary" data-act="again">もういちど</button>
     <button class="mk-btn" data-act="menu">ミニゲームへ</button></div>`)
  celebrate(rank[0]);G.players.forEach(p=>{if(p!==rank[0])setMood(p,'sad',2400)});log(`🏆 優勝は ${rank[0].name}！`)
}
async function takeTurn(p,token){
  renderStatus()
  // びんぼうオバケのいたずら
  if(G.poverty===p.i)await povertyMischief(p,token)
  if(token!==runToken)return
  let diceCount=1,forced=null
  // カード使用（サイコロの前）
  if(p.human){
    while(true){
      const usable=p.cards.filter(c=>c!=='barrier')
      setAction(`<div class="mk-turn"><b style="color:${p.dark}">● ${p.name}の番</b><span>${ST[p.pos].name}（${ST[p.pos].yomi||''}）・${fmt(p.money)}</span></div>
        ${usable.length?`<div class="mk-cards">${usable.map((c,i)=>`<button class="mk-cardbtn" data-card="${c}">${CARDS[c].icon} ${CARDS[c].name}<small>${CARDS[c].desc}</small></button>`).join('')}</div>`:''}
        <button class="mk-btn primary big" data-act="dice">🎲 サイコロをふる</button>`)
      const v=await waitChoice();if(token!==runToken)return
      if(v==='dice')break
      const used=await useCard(p,v,token)
      if(used==='dice2')diceCount=2
      if(used==='dice3')diceCount=3
      if(used==='six')forced=6
      if(token!==runToken)return
      if(used==='moved')return // ワープ等で移動完了扱い→到着処理済み
    }
  }else{
    setAction(`<div class="mk-turn"><b style="color:${p.dark}">● ${p.name}（COM）の番</b><span>${ST[p.pos].name}・${fmt(p.money)}</span></div>`)
    await sleep(650);if(token!==runToken)return
    const d=dist(p.pos,G.dest)
    const ci=p.cards.findIndex(c=>(c==='limited'&&d>=9)||(c==='express'&&d>=7)||(c==='six'&&d===6))
    if(ci>=0){const c=p.cards.splice(ci,1)[0];log(`${p.name}は ${CARDS[c].name} を使った！`);Snd.se('card')
      diceCount=c==='limited'?3:c==='express'?2:1;if(c==='six')forced=6;await sleep(500)}
  }
  // サイコロ（転がるアニメーション＋音）
  Snd.se('dice');Snd.se('pop')
  const diceVals=forced?[forced]:Array.from({length:diceCount},()=>1+rnd(6))
  const steps=diceVals.reduce((a,b)=>a+b,0)
  diceFx={values:diceVals,start:performance.now()}
  setMood(p,'happy',1200)
  log(`🎲 ${p.name}は ${steps} 出た！`)
  setAction(`<div class="mk-dice">🎲 ${p.name}は ${steps} マス進む！</div>`)
  await sleep(reduced?350:900);if(token!==runToken)return
  Snd.se('whistle')
  await moveSteps(p,steps,token)
}
async function useCard(p,key,token){
  const i=p.cards.indexOf(key);if(i<0)return null
  p.cards.splice(i,1);Snd.se('card');Snd.se('sparkle');burst(p.pos,['#fff3a6','#ffd93d','#ffb7d5'],24,1);floater(p.pos,CARDS[key].icon+' '+CARDS[key].name);setMood(p,'happy',1400);log(`${p.name}は ${CARDS[key].name} を使った！`)
  if(key==='express')return 'dice2'
  if(key==='limited')return 'dice3'
  if(key==='six')return 'six'
  if(key==='warp'){
    const dests=STATIONS.filter(s=>s.id!==p.pos)
    burst(p.pos,['#b79ced','#8fd8ff','#fff'],30,1.1);p.prev=null;p.pos=pick(dests).id;renderStatus();burst(p.pos,['#b79ced','#8fd8ff','#fff'],30,1.1);Snd.se('sparkle')
    log(`🌀 ${p.name}は ${ST[p.pos].name} にワープした！`);await sleep(700)
    await arrive(p,token);return 'moved'}
  if(key==='dest'){
    const near=STATIONS.filter(s=>dist(p.pos,s.id)>=2&&dist(p.pos,s.id)<=4)
    if(near.length)G.dest=pick(near).id
    log(`🎯 目的地が ${ST[G.dest].name} に変わった！`);renderStatus();await sleep(600);return null}
  if(key==='steal'){
    const others=G.players.filter(q=>q!==p).sort((a,b)=>b.money-a.money)
    const amt=Math.min(100,Math.max(0,others[0].money));others[0].money-=amt;p.money+=amt;Snd.se('cash');floater(p.pos,'+'+fmt(amt),'#ffe565');setMood(others[0],'sad',1600)
    log(`💸 ${others[0].name}から ${fmt(amt)} おすそわけしてもらった！`);renderStatus();await sleep(600);return null}
  return null
}
async function moveSteps(p,steps,token){
  for(let s=steps;s>0;s--){
    if(token!==runToken)return
    const opts=ADJ[p.pos].filter(n=>n!==p.prev||ADJ[p.pos].length===1)
    let next
    if(p.human&&opts.length>1){
      drawMap(opts)
      setAction(`<div class="mk-turn"><b>あと ${s} マス</b><span>どっちへ進む？ 地図の光る駅かボタンで選んでね</span></div>
        <div class="mk-choices">${opts.map(o=>`<button class="mk-btn" data-go="${o}">${ST[o].name}（${ST[o].yomi||''}）${o===G.dest?' 🚩':''}</button>`).join('')}</div>`)
      next=await waitChoice();mkHighlight=[];if(token!==runToken)return
    }else{
      next=opts.includes(G.dest)?G.dest:nextToward(p.pos,G.dest,p.prev)
      if(!opts.includes(next))next=opts[0]
      await sleep(p.human?260:380)
    }
    p.faceX=ST[next].x>=ST[p.pos].x?1:-1
    p.anim={from:p.pos,to:next,start:performance.now(),dur:reduced?120:(p.human?430:470)}
    Snd.se('hop');setTimeout(()=>Snd.se('step'),p.anim.dur*.72)
    await sleep(p.anim.dur);if(token!==runToken)return
    p.prev=p.pos;p.pos=next;p.anim=null;renderStatus()
    if(p.pos===G.dest){await arriveDest(p,token);return}
  }
  await arrive(p,token)
}
async function arriveDest(p,token){
  const reward=600+rnd(5)*100
  p.money+=reward;Snd.se('arrive');celebrate(p);floater(p.pos,'賞金 +'+fmt(reward),'#ffe565')
  log(`🚩 ${p.name}が目的地 ${ST[p.pos].name} に到着！ 賞金 ${fmt(reward)}！`)
  setAction(`<div class="mk-card"><h3>🚩 目的地に到着！</h3><p>${p.name}は ${ST[p.pos].name} に着いて、賞金 <b>${fmt(reward)}</b> をもらった！</p>
    <button class="mk-btn primary" data-act="ok">やったー！</button></div>`)
  renderStatus()
  if(p.human)await waitChoice();else await sleep(900)
  if(token!==runToken)return
  setDest(false)
  // びんぼうオバケは最下位へ
  const last=[...G.players].filter(q=>q!==p).sort((a,b)=>assets(a)-assets(b))[0]
  attachPoverty(last)
  renderStatus()
  await arrive(p,token,true)
}
function attachPoverty(p){
  if(!p||G.poverty===p.i)return
  if(p.cards.includes('barrier')){
    p.cards.splice(p.cards.indexOf('barrier'),1)
    log(`🛡️ ${p.name}のバリアカードが、びんぼうオバケをはね返した！`);Snd.se('card');return}
  G.poverty=p.i;Snd.se('ghost');ghostFx=performance.now();setMood(p,'scared',2600);burst(p.pos,['#b9a7e8','#6d57a8','#e6defc'],26,.9)
  log(`👻 びんぼうオバケ「すっから」が ${p.name} に取り憑いた…！`)
}
async function povertyMischief(p,token){
  Snd.se('ghost');ghostFx=performance.now();setMood(p,'scared',2400);burst(p.pos,['#b9a7e8','#6d57a8'],20,.8)
  const kind=rnd(4);let msg=''
  if(kind===0){const amt=Math.min(p.money,50+rnd(10)*10);p.money-=amt;msg=`👻 すっからが ${p.name} のお金を ${fmt(amt)} へらした…`}
  else if(kind===1&&p.cards.length){const c=p.cards.splice(rnd(p.cards.length),1)[0];msg=`👻 すっからが ${p.name} の ${CARDS[c].name} を捨てた…`}
  else if(kind===2&&p.props.length){const pr=p.props.splice(rnd(p.props.length),1)[0]
    delete G.owners[pr.st+':'+pr.idx];const back=Math.round(pr.price/2);p.money+=back
    msg=`👻 すっからが ${ST[pr.st].name}の「${pr.name}」を勝手に売った…（${fmt(back)}）`}
  else{const amt=Math.min(p.money,30+rnd(8)*10);p.money-=amt;msg=`👻 すっからが ${p.name} のおやつ代 ${fmt(amt)} を使った…`}
  log(msg);setMood(p,'sad',2000);renderStatus()
  setAction(`<div class="mk-card ghost"><h3>👻 びんぼうオバケ「すっから」</h3><p>${msg}</p>
    ${p.human?'<button class="mk-btn primary" data-act="ok">しかたない…</button>':''}</div>`)
  if(p.human)await waitChoice();else await sleep(900)
}
async function arrive(p,token,fromDest=false){
  if(token!==runToken)return
  const s=ST[p.pos]
  // すれ違いでオバケが移る
  if(G.poverty>=0&&G.poverty!==p.i){
    const holder=G.players[G.poverty]
    if(holder.pos===p.pos){log(`👻 すっからが ${holder.name} から ${p.name} に乗り移った！`);G.poverty=-1;attachPoverty(p);renderStatus()}}
  if(s.type==='card'){
    const c=pick(CARD_KEYS);p.cards.push(c);Snd.se('card');Snd.se('sparkle');burst(p.pos,['#fff3a6','#ffd93d'],22,.9);floater(p.pos,CARDS[c].icon+' '+CARDS[c].name);setMood(p,'happy',1500)
    log(`🃏 ${p.name}は ${CARDS[c].name} をもらった！`)
    setAction(`<div class="mk-card"><h3>🃏 カード駅</h3><p>${CARDS[c].icon} <b>${CARDS[c].name}</b> をもらった！<br><small>${CARDS[c].desc}</small></p>
      ${p.human?'<button class="mk-btn primary" data-act="ok">OK</button>':''}</div>`)
    if(p.human)await waitChoice();else await sleep(700)
    return}
  if(s.type==='event'){
    const evs=[
      ()=>{const a=100+rnd(20)*10;p.money+=a;return `🎉 ${s.name}のお祭りで ${fmt(a)} もらった！`},
      ()=>{const a=Math.min(p.money,50+rnd(15)*10);p.money-=a;return `💦 ${s.name}で落とし物をして ${fmt(a)} なくした…`},
      ()=>{const c=pick(CARD_KEYS);p.cards.push(c);return `🃏 ${s.name}の人から ${CARDS[c].name} をもらった！`},
      ()=>{const a=50+rnd(10)*10;p.money+=a;return `🍡 ${s.name}の名物を売って ${fmt(a)} もうけた！`},
    ]
    const msg=pick(evs)();log(msg);const bad=msg.includes('なくした');Snd.se(bad?'bad':'card');if(bad)setMood(p,'sad',1800);else{burst(p.pos,['#ffd93d','#7fe0c3','#ffb7d5'],24,1);setMood(p,'happy',1500)}renderStatus()
    setAction(`<div class="mk-card"><h3>✨ イベント駅</h3><p>${msg}</p>
      ${p.human?'<button class="mk-btn primary" data-act="ok">OK</button>':''}</div>`)
    if(p.human)await waitChoice();else await sleep(700)
    return}
  // 物件駅
  const list=s.props.map((pr,idx)=>({name:pr[0],price:pr[1],rate:pr[2],idx,owner:G.owners[s.id+':'+idx]}))
  if(p.human){
    while(true){
      const cur=s.props.map((pr,idx)=>({name:pr[0],price:pr[1],rate:pr[2],idx,owner:G.owners[s.id+':'+idx]}))
      setAction(`<div class="mk-card"><h3>🏠 ${s.name}（${s.yomi||''}）の物件</h3>
        <p class="mk-note">所持金 ${fmt(p.money)}・決算で収益率ぶん入るよ。全部そろえると収益1.5倍！</p>
        ${cur.map(pr=>`<div class="mk-row"><span>${pr.name}<small> 収益率${pr.rate}%</small></span>
          ${pr.owner!==undefined?`<span style="color:${G.players[pr.owner].dark}">● ${G.players[pr.owner].name}のもの</span>`
            :`<button class="mk-btn small" data-buy="${pr.idx}" ${p.money<pr.price?'disabled':''}>${fmt(pr.price)}で買う</button>`}</div>`).join('')}
        <button class="mk-btn primary" data-act="ok">買わないで進む</button></div>`)
      const v=await waitChoice();if(token!==runToken)return
      if(v==='ok')break
      const pr=cur[Number(v)]
      if(pr&&pr.owner===undefined&&p.money>=pr.price){
        p.money-=pr.price;G.owners[s.id+':'+pr.idx]=p.i
        p.props.push({st:s.id,idx:pr.idx,name:pr.name,price:pr.price,rate:pr.rate})
        Snd.se('cash');celebrate(p);floater(p.pos,'🏠 '+pr.name+' GET!','#ffe565',-16);log(`🏠 ${p.name}は ${s.name}の「${pr.name}」を ${fmt(pr.price)} で買った！`);renderStatus();await sleep(reduced?60:520);if(token!==runToken)return}
    }
  }else{
    const buyable=list.filter(pr=>pr.owner===undefined&&p.money>=pr.price+200)
      .sort((a,b)=>b.rate-a.rate)
    if(buyable.length&&Math.random()<.85){
      const pr=buyable[0];p.money-=pr.price;G.owners[s.id+':'+pr.idx]=p.i
      p.props.push({st:s.id,idx:pr.idx,name:pr.name,price:pr.price,rate:pr.rate})
      Snd.se('cash');celebrate(p);floater(p.pos,'🏠 '+pr.name+' GET!','#ffe565',-16);log(`🏠 ${p.name}は ${s.name}の「${pr.name}」を ${fmt(pr.price)} で買った！`);renderStatus()
      setAction(`<div class="mk-turn"><b>${p.name}が物件を買った！</b><span>${s.name}「${pr.name}」${fmt(pr.price)}</span></div>`)
      await sleep(700)
    }
  }
}

// ---- 画面セットアップ ----
export function setupMikawa(){
  const panel=$('mikawa-race');if(!panel)return
  cv=$('mk-canvas');ctx2=cv.getContext('2d')
  const setupEl=$('mk-setup'),gameEl=$('mk-game')
  let humans=1,years=2
  function showSetup(){
    setupEl.hidden=false;gameEl.hidden=true
    setupEl.innerHTML=`<div class="mk-card setup">
      <h3>🚃 ぽぽっと みかわすごろく</h3>
      <div class="mk-cast">${CHARS.map(c=>`<span style="--c:${c.color}"><i></i>${c.name}</span>`).join('')}</div>
      <p>ポポたちが三河地方（西三河・東三河）の市町村を旅するすごろく。サイコロで跳ねながら進んで目的地を目指し、物件（¥）を買って決算で収益をもらおう。🃏はカード駅、✨はイベント駅。びんぼうオバケ「すっから」に取り憑かれると悪さをされるよ！</p>
      <div class="mk-opt"><span>人間の人数</span><div>${[1,2,3,4].map(n=>`<button class="mk-btn small${humans===n?' sel':''}" data-humans="${n}">${n}人${n>1?'（交代）':''}</button>`).join('')}</div>
      <small>残りはCOMが担当。最大4人対戦</small></div>
      <div class="mk-opt"><span>対戦年数</span><div>${[1,2,3].map(n=>`<button class="mk-btn small${years===n?' sel':''}" data-years="${n}">${n}年</button>`).join('')}</div>
      <small>1年＝4月〜3月の12か月。毎年3月のあと決算</small></div>
      <button class="mk-btn primary big" data-act="start">しゅっぱつ！</button></div>`
  }
  function start(){
    Snd.ensure();Snd.startBgm()
    newGame(humans,years)
    setupEl.hidden=true;gameEl.hidden=false;mkHighlight=[];diceFx=null;particles=[];floaters=[]
    log(`🚃 しゅっぱつ！ 目的地は ${ST[G.dest].name}（${ST[G.dest].yomi||''}）`)
    log('みんな岡崎（おかざき）からスタート。所持金は1000万円')
    renderStatus()
    const token=++runToken
    playGame(token)
  }
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return
    Snd.ensure()
    if(b.dataset.humans){humans=Number(b.dataset.humans);Snd.se('click');showSetup();return}
    if(b.dataset.years){years=Number(b.dataset.years);Snd.se('click');showSetup();return}
    if(b.dataset.act==='start'){start();return}
    if(b.dataset.act==='again'){showSetup();return}
    if(b.dataset.act==='menu'){$('mk-leave').click();return}
    if(b.dataset.card){choose(b.dataset.card);return}
    if(b.dataset.go){choose(b.dataset.go);return}
    if(b.dataset.buy!==undefined&&b.dataset.buy!==''){choose(b.dataset.buy);return}
    if(b.dataset.act)choose(b.dataset.act)
  })
  cv.addEventListener('pointerdown',e=>{
    if(!G||!choiceResolve||!document.querySelector('#mk-action [data-go]'))return
    const r=cv.getBoundingClientRect()
    const mx=(e.clientX-r.left)/r.width*100,my=(e.clientY-r.top)/r.height*100
    let best=null,bd=9
    for(const s of STATIONS){const d=Math.hypot(s.x-mx,(s.y-my)*1.4);if(d<bd){bd=d;best=s}}
    if(best)choose(best.id)
  })
  const loop=time=>{if(panel.hidden){rafId=null;return}drawMap(null,time);rafId=requestAnimationFrame(loop)}
  $('mikawa-select').onclick=()=>{
    $('quick-menu').hidden=true;$('quick-match').hidden=true
    const air=$('air-race');if(air)air.hidden=true
    panel.hidden=false;showSetup();Snd.ensure()
    if(!rafId)rafId=requestAnimationFrame(loop)
  }
  $('mk-leave').onclick=()=>{
    runToken++;choose(null);Snd.stopBgm();panel.hidden=true;$('quick-menu').hidden=false;mkHighlight=[];diceFx=null
  }
  $('mk-sound').onclick=()=>{Snd.muted=!Snd.muted
    if(Snd.master)Snd.master.gain.value=Snd.muted?0:.9
    $('mk-sound').textContent=Snd.muted?'🔇':'🔊'}
  window.addEventListener('resize',()=>{if(!panel.hidden)drawMap()})
  // 検証用フック
  window.__mikawa={get state(){return G},stations:STATIONS,
    debugPoverty(){if(G){attachPoverty(G.players[0]);renderStatus()}},
    debugDest(){if(G){G.dest=ADJ[G.players[0].pos][0];renderStatus()}},
    debugSettle(){if(G){G.month=12;G.turn=3}},
    debugBuy(){if(G){const p=G.players[0];p.pos='toyota';p.money=5000;G.turn=0;renderStatus();arrive(p,runToken)}},
    debugDice(){diceFx={values:[6,4],start:performance.now()}},
    debugCelebrate(){if(G)celebrate(G.players[0])} }
}
