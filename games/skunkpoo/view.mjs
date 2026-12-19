import {animals,stages} from './stages.mjs'
const map=stages[0].map
function mix(a,b,t){return a+(b-a)*t}
// デフォルメ描画：頭が大きく目が丸い、子ども向けの可愛い姿
export function drawChibi(c,id,x,y,size,facing,time,activity,opts={}){
  const u=size/60
  const bob=activity?Math.abs(Math.sin(time*11+id*1.7))*4*u:Math.sin(time*2.4+id*1.7)*1.4*u
  const step=activity?Math.sin(time*11+id*1.7):0
  const hurt=opts.hurt?Math.sin(time*40)*2*u:0
  const squash=opts.skill?1+Math.sin(Math.min(1,opts.skill)*Math.PI)*.12:1
  c.save();c.translate(x+hurt,y-bob);c.scale((facing<-.08?-1:1)*squash,2-squash>1.12?1.12:1/Math.sqrt(squash))
  const ell=(ex,ey,rx,ry,col,rot=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(ex*u,ey*u,rx*u,ry*u,rot,0,Math.PI*2);c.fill()}
  const circ=(ex,ey,r,col)=>ell(ex,ey,r,r,col)
  const line=(pts,col,w)=>{c.strokeStyle=col;c.lineCap='round';c.lineJoin='round';c.lineWidth=w*u;c.beginPath();pts.forEach(([px,py],i)=>i?c.lineTo(px*u,py*u):c.moveTo(px*u,py*u));c.stroke()}
  const face=(ex,ey,eyeCol='#33272e')=>{
    circ(ex-7,ey,3.4,eyeCol);circ(ex+7,ey,3.4,eyeCol)
    circ(ex-6,ey-1.2,1.2,'#fff');circ(ex+8,ey-1.2,1.2,'#fff')
    ell(ex-12,ey+5,4,2.6,'#ffb3c2aa');ell(ex+12,ey+5,4,2.6,'#ffb3c2aa')
  }
  const feet=(col)=>{ell(-9+step*4,24,6,3.4,col);ell(9-step*4,24,6,3.4,col)}
  if(id===0){ // スカンプー：大きな縞しっぽ
    ell(-24,-8,11,19,'#3a3344',-.5);ell(-26,-12,5,15,'#fff6ea',-.5)
    ell(0,13,17,14,'#463d55');feet('#332b40')
    circ(6,-8,19,'#463d55');ell(6,-20,7,11,'#fff6ea')
    circ(-6,-24,6,'#463d55');circ(18,-24,6,'#463d55');circ(-6,-24,3,'#ffb3c2');circ(18,-24,3,'#ffb3c2')
    ell(13,0,9,7,'#fff6ea');circ(20,-2,2.6,'#33272e');face(4,-10)
    line([[12,4],[16,6],[20,4]],'#33272e',1.8)
  }else if(id===1){ // ヤマアラシ：まんまるトゲ
    for(let i=0;i<14;i++){const a=i/14*Math.PI*2;line([[Math.cos(a)*14,2+Math.sin(a)*13],[Math.cos(a)*25,2+Math.sin(a)*23]],i%2?'#6e4a38':'#e8d9b8',3.4)}
    ell(0,8,19,17,'#8a5f43');feet('#6e4a38')
    circ(5,-6,16,'#a97a55');ell(14,1,8,6,'#e8cfae');circ(20,-1,2.8,'#33272e');face(3,-8)
    ell(13,6,3.4,4.4,'#fff');line([[13,2],[13,9]],'#d8c8a8',1)
  }else if(id===2){ // ビーバー：平たいしっぽと前歯
    ell(-24,16,14,6,'#7a5238',.25)
    for(let i=0;i<3;i++)line([[-34+i*7,12],[-28+i*7,21]],'#5f3f2a',1.4)
    ell(0,13,17,14,'#a06a42');ell(4,16,10,9,'#d9b48a');feet('#7a5238')
    circ(6,-8,18,'#a06a42');circ(-6,-22,6,'#8a5a36');circ(18,-22,6,'#8a5a36');circ(-6,-22,3,'#ffb3c2');circ(18,-22,3,'#ffb3c2')
    ell(13,0,9,7,'#e8cfae');circ(20,-3,3,'#33272e');face(4,-10)
    ell(15,6,4.6,5.4,'#fff');line([[15,1],[15,11]],'#d8c8a8',1.2)
  }else if(id===3){ // ハコガメ：大きな甲羅
    ell(-2,6,23,19,'#5d8a4e');ell(-2,2,18,14,'#7fae62')
    for(const [px,py] of [[-12,-4],[2,-8],[10,2],[-4,6],[-16,6]])ell(px,py,5,4,'#e8d98a')
    c.strokeStyle='#4a703e';c.lineWidth=2.4*u;c.beginPath();c.ellipse(-2*u,6*u,23*u,19*u,0,0,Math.PI*2);c.stroke()
    feet('#7fae62');circ(20,-4,11,'#9cc47e');face(19,-6);circ(29,-2,2,'#4a703e')
    line([[24,3],[28,5]],'#4a703e',1.8)
  }else if(id===4){ // コウモリ：大きな耳と羽
    const flap=Math.sin(time*(activity?16:6)+id)*.35
    for(const sgn of [-1,1]){
      c.fillStyle='#7a5f96';c.beginPath()
      c.moveTo(sgn*8*u,2*u);c.quadraticCurveTo(sgn*30*u,(-14-flap*16)*u,sgn*34*u,(4-flap*10)*u)
      c.quadraticCurveTo(sgn*24*u,0,sgn*24*u,10*u);c.quadraticCurveTo(sgn*16*u,4*u,sgn*10*u,14*u);c.closePath();c.fill()
    }
    ell(0,10,14,13,'#8a6fae');ell(0,14,8,8,'#cdb4e2');feet('#6a5288')
    circ(0,-8,17,'#8a6fae')
    for(const sgn of [-1,1]){c.fillStyle='#8a6fae';c.beginPath();c.moveTo((sgn*12)*u,-18*u);c.lineTo((sgn*17)*u,-34*u);c.lineTo((sgn*4)*u,-24*u);c.closePath();c.fill()
      c.fillStyle='#ffb3c2';c.beginPath();c.moveTo((sgn*11)*u,-20*u);c.lineTo((sgn*14)*u,-30*u);c.lineTo((sgn*7)*u,-23*u);c.closePath();c.fill()}
    ell(0,0,8,6,'#cdb4e2');circ(0,-3,2.4,'#33272e');face(0,-10)
    ell(-3,4,2,3,'#fff');ell(3,4,2,3,'#fff')
  }else{ // アライグマ：仮面模様としっぽの輪
    ell(-25,8,10,17,'#8d8578',-.6)
    for(let i=0;i<3;i++)line([[-32+i*2,-2+i*9],[-19+i*2,3+i*9]],'#57504a',4)
    ell(0,13,18,14,'#9a9184');ell(4,16,10,9,'#e6ddcb');feet('#6e665c')
    circ(6,-8,19,'#a89e8e');circ(-7,-24,7,'#8d8578');circ(19,-24,7,'#8d8578');circ(-7,-24,3.4,'#e6ddcb');circ(19,-24,3.4,'#e6ddcb')
    ell(6,-9,16,7,'#4c443e');ell(14,1,9,7,'#f2ead8');circ(21,-1,2.8,'#33272e')
    circ(-1,-10,3.2,'#fff6ea');circ(13,-10,3.2,'#fff6ea');circ(-1,-10,1.7,'#33272e');circ(13,-10,1.7,'#33272e')
    ell(-8,-1,4,2.6,'#ffb3c2aa');ell(20,-1,4,2.6,'#ffb3c2aa')
    line([[13,6],[17,8],[21,6]],'#33272e',1.8)
  }
  c.restore()
}
export function makeView(canvas){
  const c=canvas.getContext('2d')
  let camera={x:0,y:0,scale:1}
  const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  const label=(text,x,y,size=15)=>{
    c.font='bold '+size+'px system-ui';c.textAlign='center';c.lineWidth=3
    c.strokeStyle='#fff6db';c.strokeText(text,x,y);c.fillStyle='#28473b';c.fillText(text,x,y)
  }
  function draw(world,id,previous,alpha=1){
    const {width:w,height:h}=canvas.getBoundingClientRect()
    if(!w||!h)return
    const dpr=Math.min(devicePixelRatio||1,2)
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const actors=world.players.map((p,i)=>{
      const old=previous?.players[i]
      return old?{...p,x:mix(old.x,p.x,alpha),y:mix(old.y,p.y,alpha)}:p
    })
    const focus=actors[id]??actors[0],scale=Math.max(.66,w/570,h/map.height)
    const x=Math.max(0,Math.min(map.width-w/scale,focus.x-w/(2*scale)))
    const y=Math.max(0,Math.min(map.height-h/scale,focus.y-h/(2*scale)))
    camera={x,y,scale}
    c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#cbb475';c.fillRect(0,0,w,h)
    c.scale(scale,scale);c.translate(-x,-y)
    for(let i=0;i<34;i++){
      const tx=(i*151)%1260,ty=i%2===0?58+(i*17)%66:480+(i*19)%125
      dot(tx+3,ty+10,26,'#8a7043');dot(tx,ty,26,i%3?'#ae693f':'#bd934f')
      dot(tx-7,ty-7,12,'#d9a34e')
    }
    for(let i=0;i<170;i++){
      const lx=(i*127.9)%1260,ly=(i*71.3)%620
      dot(lx,ly,2+i%4,['#bd8249','#e5be73','#ad6841'][i%3])
    }
    c.fillStyle='#d9bb86';c.fillRect(0,272,1260,76)
    const water=c.createLinearGradient(430,0,570,0)
    water.addColorStop(0,'#70b9b4');water.addColorStop(.5,'#418f9c');water.addColorStop(1,'#78bfba')
    c.fillStyle=water;c.fillRect(430,0,140,620)
    c.strokeStyle='#b8e2d8';c.lineWidth=2
    for(let i=0;i<16;i++){
      const yy=(i*42+world.time*17)%620
      c.beginPath();c.moveTo(452+i%3*25,yy);c.lineTo(470+i%3*25,yy);c.stroke()
    }
    if(world.bridge){
      for(let i=0;i<14;i++){c.fillStyle=i%2?'#9b684a':'#bb8a5d';c.fillRect(428+i*10,275,9,70)}
    }else label('ビーバーで 橋をつくる',507,264)
    if(world.wall>world.time){c.fillStyle='#a36856';c.fillRect(428,233,145,34)}
    if(world.waterEnemy>world.time)label('水はねで うき上がった！',500,404)
    if(world.rock){
      c.fillStyle='#7b8390';c.fillRect(655,78,49,510)
      label('ひびわれ岩',679,259)
      c.strokeStyle='#332d35';c.beginPath();c.moveTo(671,276);c.lineTo(684,300);c.lineTo(674,322);c.lineTo(688,347);c.stroke()
    }
    c.fillStyle='#78945c';c.fillRect(765,250,55,130)
    c.font='20px system-ui';c.fillText('▲▲',770,290);c.fillText('▲▲',770,322);c.fillText('▲▲',770,354)
    label('トゲを よけよう',789,237)
    for(const note of map.notes){
      if(world.notes.includes(note.id)||note.hidden&&world.reveal<world.time)continue
      dot(note.x,note.y,15,'#fff3b5');label('✦',note.x,note.y+6,18)
    }
    if(world.reveal>world.time){
      c.strokeStyle='#fff7bd';c.setLineDash([6,9]);c.strokeRect(876,119,85,82);c.setLineDash([])
    }
    const boss=world.boss
    dot(boss.x,boss.y+14,28,'#56755888')
    if(boss.attack&&boss.hp)dot(boss.x,boss.y,46,'#f6bb768e')
    drawChibi(c,5,boss.x,boss.y,104,boss.x-focus.x>0?-1:1,world.time,Boolean(boss.attack),{hurt:boss.stun>world.time})
    if(boss.marked>world.time&&boss.calm<100){
      c.strokeStyle='#8ff5eb';c.lineWidth=3;c.beginPath();c.arc(boss.x,boss.y,33,0,Math.PI*2);c.stroke()
      label('✦',boss.x,boss.y+5,20)
    }
    label(boss.calm<100?'アライグマ':'おちついた',boss.x,boss.y-58)
    if(boss.calm>=100)label('出口 →',map.exit.x,map.exit.y-30)
    for(const p of [...actors].sort((a,b)=>a.y-b.y)){
      const color=animals[p.id][5]
      dot(p.x,p.y+9,18,'#53725677')
      if(p.id===0&&world.time-p.skillAt<1.8){
        for(let i=0;i<6;i++)dot(p.x+Math.cos(i*2)*24,p.y+Math.sin(i*2)*20,19,'#a899b276')
      }
      if(world.time-p.skillAt<.5||world.combo>world.time)dot(p.x,p.y,30,'#ffed9c86')
      if(p.guard>world.time)dot(p.x,p.y,23,'#9bf0da')
      const age=world.time-p.skillAt
      if(age>=0&&age<.65&&p.id>=2){
        c.globalAlpha=1-age/.65
        c.strokeStyle=['#9fffd4','#ffd193','#88eee7'][p.id-2]
        c.lineWidth=4;c.beginPath();c.arc(p.x,p.y,21+age*100,0,Math.PI*2);c.stroke()
        c.globalAlpha=1
      }
      c.globalAlpha=p.down?.55:1
      drawChibi(c,p.id,p.x,p.y,p.id===4?76:68,p.dx,world.time,age<.6||world.autoBattle,{hurt:p.hurt>world.time,skill:age>=0&&age<.65?age/.65:0})
      c.globalAlpha=1
      label(p.down?'おこす '+Math.ceil(p.down-world.time)+'秒':p.id===id?'▼':'',p.x,p.y-44,13)
    }
  }
  return {draw,point(event){
    const box=canvas.getBoundingClientRect()
    return {x:camera.x+(event.clientX-box.left)/camera.scale,y:camera.y+(event.clientY-box.top)/camera.scale}
  }}
}

