import {animals,stages} from './stages.mjs'
const map=stages[0].map
function mix(a,b,t){return a+(b-a)*t}
const rnd=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)}

// 可愛さは残しつつ、動物の特徴を強めた描画。dx,dyで向き（前/後ろ/横）が分かる。
export function drawChibi(c,id,x,y,size,dx,dy,time,moving,opts={}){
  const u=size/60
  const bob=moving?Math.abs(Math.sin(time*12+id*1.7))*4.5*u:Math.sin(time*2.4+id*1.7)*1.4*u
  const step=moving?Math.sin(time*12+id*1.7):0
  const hurt=opts.hurt?Math.sin(time*42)*2.2*u:0
  const back=dy<-.45&&Math.abs(dy)>Math.abs(dx)*.65
  const front=dy>.45&&Math.abs(dy)>Math.abs(dx)*.65
  const flip=back||front?1:(dx<0?-1:1)
  const mx=back||front?0:6 // 横向きは顔が進行方向へ寄る
  const pose=opts.pose // {kind,t} 技モーション
  const pt=pose?Math.sin(Math.min(1,pose.t)*Math.PI):0
  c.save();c.translate(x+hurt,y-bob)
  if(pose&&pose.kind===3)c.rotate(pose.t*Math.PI*4) // 甲羅スピン
  if(opts.sway)c.rotate(Math.sin(time*3.2)*.09)
  c.scale(flip*(1+pt*.07),1-pt*.05)
  const ell=(ex,ey,rx,ry,col,rot=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(ex*u,ey*u,rx*u,ry*u,rot,0,Math.PI*2);c.fill()}
  const circ=(ex,ey,r,col)=>ell(ex,ey,r,r,col)
  const line=(pts,col,w)=>{c.strokeStyle=col;c.lineCap='round';c.lineJoin='round';c.lineWidth=w*u;c.beginPath();pts.forEach(([px,py],i)=>i?c.lineTo(px*u,py*u):c.moveTo(px*u,py*u));c.stroke()}
  const poly=(pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([px,py],i)=>i?c.lineTo(px*u,py*u):c.moveTo(px*u,py*u));c.closePath();c.fill()}
  const eyes=(ex,ey,closed)=>{
    if(closed){line([[ex-10,ey],[ex-4,ey+1]],'#33272e',2);line([[ex+4,ey+1],[ex+10,ey]],'#33272e',2);return}
    circ(ex-7,ey,3.6,'#33272e');circ(ex+7,ey,3.6,'#33272e')
    circ(ex-5.8,ey-1.3,1.3,'#fff');circ(ex+8.2,ey-1.3,1.3,'#fff')
  }
  const cheeks=(ex,ey)=>{ell(ex-13,ey,4.2,2.7,'#ffb3c2bb');ell(ex+13,ey,4.2,2.7,'#ffb3c2bb')}
  const feet=col=>{ell(-9+step*5,25,6.5,3.6,col);ell(9-step*5,25,6.5,3.6,col)}
  const closed=opts.closed
  if(id===0){ // スカンプー：頭から背中への白い縞と、大きく持ち上がる縞しっぽ
    const lift=pose&&pose.kind===0?pt*8:0
    ell(-23,-12-lift,11,21,'#37304a',-.45);ell(-25,-16-lift,5.5,17,'#fff6ea',-.45);ell(-19,-6-lift,3,12,'#fff6ea',-.45)
    ell(0,13,17,14,'#463d55');feet('#332b40')
    if(back){ell(0,-2,8,20,'#fff6ea');circ(-9,-20,6,'#463d55');circ(9,-20,6,'#463d55');circ(0,-12,17,'#463d55');ell(0,-14,6.5,13,'#fff6ea')}
    else{
      circ(mx,-8,19,'#463d55');ell(mx,-19,7,12,'#fff6ea');ell(mx,-6,4.5,8,'#fff6ea')
      circ(mx-12,-23,6,'#463d55');circ(mx+12,-23,6,'#463d55');circ(mx-12,-23,3,'#ffb3c2');circ(mx+12,-23,3,'#ffb3c2')
      ell(mx+8,1,9,7,'#fff6ea');circ(mx+15,-1,2.8,'#33272e');eyes(mx-2,-10,closed);cheeks(mx-2,-3)
      line([[mx+8,5],[mx+12,7],[mx+16,5]],'#33272e',1.8)
    }
  }else if(id===1){ // ヤマアラシ：白い先の針がびっしり。技では丸まる
    const curl=opts.guard||(pose&&pose.kind===1)
    const R=curl?24:21
    for(let i=0;i<26;i++){const a=i/26*Math.PI*2+Math.sin(time*2+i)*.03
      line([[Math.cos(a)*11,3+Math.sin(a)*10],[Math.cos(a)*R,3+Math.sin(a)*(R-2)]],i%2?'#5d4030':'#3f2d24',3.6)
      line([[Math.cos(a)*(R-6),3+Math.sin(a)*(R-8)],[Math.cos(a)*R,3+Math.sin(a)*(R-2)]],'#f2e3c2',3.2)}
    ell(0,7,18,16,'#8a5f43')
    if(!curl){
      feet('#6e4a38');circ(mx,-7,15,'#a97a55');ell(mx+9,1,8,6,'#e8cfae');circ(mx+15,-1,2.8,'#33272e')
      if(!back){eyes(mx-2,-9,closed);cheeks(mx-2,-2);ell(mx+9,7,3.6,4.6,'#fff');line([[mx+9,3],[mx+9,11]],'#d8c8a8',1)}
    }
  }else if(id===2){ // ビーバー：平たい大きな尻尾（格子模様）とオレンジの前歯
    const slap=pose&&pose.kind===2?pt*7:0
    ell(-25,17-slap,15,6.5,'#6e4a30',.2)
    for(let i=0;i<4;i++)line([[-37+i*7,13-slap],[-31+i*7,22-slap]],'#4e3420',1.5)
    line([[-38,17-slap],[-12,17-slap]],'#4e3420',1.5)
    ell(0,13,17,14,'#a06a42');if(!back)ell(3,16,10,9,'#d9b48a');feet('#7a5238')
    circ(mx,-8,18,'#a06a42');circ(mx-11,-22,6,'#8a5a36');circ(mx+11,-22,6,'#8a5a36')
    if(!back){circ(mx-11,-22,3,'#ffb3c2');circ(mx+11,-22,3,'#ffb3c2')
      ell(mx+8,0,9,7,'#e8cfae');circ(mx+15,-3,3,'#33272e');eyes(mx-2,-10,closed);cheeks(mx-2,-3)
      ell(mx+10,7,5,6,'#f59b3c');line([[mx+10,2],[mx+10,12]],'#c97a26',1.4)}
  }else if(id===3){ // ハコガメ：甲羅の六角模様と縁
    feet('#7fae62')
    ell(-2,7,24,20,'#4a703e');ell(-2,4,21,17,'#5d8a4e');ell(-2,1,17,13,'#7fae62')
    for(const [px,py] of [[-13,-5],[0,-9],[11,-3],[-7,4],[6,5],[-17,5],[15,7]]){
      poly([[px-5,py],[px-2,py-4],[px+3,py-4],[px+6,py],[px+3,py+4],[px-2,py+4]],'#e8d98a')}
    c.strokeStyle='#3c5c32';c.lineWidth=2.6*u;c.beginPath();c.ellipse(-2*u,7*u,24*u,20*u,0,0,Math.PI*2);c.stroke()
    if(!back){circ(21,-5,11,'#9cc47e');eyes(20,-7,closed);circ(30,-3,2,'#4a703e');line([[24,2],[29,4]],'#4a703e',1.8);ell(13,1,3.6,2.4,'#ffb3c2bb')}
    else circ(0,-16,8,'#9cc47e')
  }else if(id===4){ // コウモリ：大きな耳と膜の翼、牙
    const flap=Math.sin(time*(moving?17:7)+id)*.4+(pose&&pose.kind===4?.35:0)
    for(const sgn of [-1,1]){
      c.fillStyle='#6e548e';c.beginPath()
      c.moveTo(sgn*7*u,0)
      c.quadraticCurveTo(sgn*32*u,(-18-flap*17)*u,sgn*38*u,(2-flap*12)*u)
      c.quadraticCurveTo(sgn*29*u,-2*u,sgn*27*u,9*u)
      c.quadraticCurveTo(sgn*19*u,2*u,sgn*17*u,13*u)
      c.quadraticCurveTo(sgn*11*u,6*u,sgn*8*u,15*u);c.closePath();c.fill()
      line([[sgn*8,0],[sgn*36,0-flap*12]],'#57436f',2);line([[sgn*8,4],[sgn*26,8-flap*6]],'#57436f',1.6)
    }
    ell(0,10,14,13,'#8a6fae');if(!back)ell(0,14,8,8,'#cdb4e2');feet('#6a5288')
    circ(0,-8,17,'#8a6fae')
    for(const sgn of [-1,1]){poly([[sgn*13,-17],[sgn*19,-36],[sgn*4,-25]],'#8a6fae');poly([[sgn*12,-19],[sgn*16,-31],[sgn*7,-24]],'#ffb3c2')}
    if(!back){ell(0,1,8,6,'#cdb4e2');circ(0,-2,2.6,'#33272e');eyes(0,-10,closed);cheeks(0,-3)
      const open=pose&&pose.kind===4
      ell(-3.4,open?7:5,2.1,open?4.4:3.2,'#fff');ell(3.4,open?7:5,2.1,open?4.4:3.2,'#fff')}
  }else{ // アライグマ：仮面模様と輪のある尻尾
    ell(-26,7,10,18,'#8d8578',-.55)
    for(let i=0;i<4;i++)line([[-34+i*2,-4+i*8],[-20+i*2,1+i*8]],'#4c443e',4.6)
    ell(0,13,18,14,'#9a9184');if(!back)ell(3,16,10,9,'#e6ddcb');feet('#6e665c')
    const paw=opts.paw||0
    circ(mx,-8,19,'#a89e8e');circ(mx-12,-24,7,'#8d8578');circ(mx+12,-24,7,'#8d8578')
    if(!back){
      circ(mx-12,-24,3.4,'#e6ddcb');circ(mx+12,-24,3.4,'#e6ddcb')
      ell(mx,-9,16.5,7.5,'#40382f');ell(mx+9,2,9,7,'#f2ead8');circ(mx+16,0,2.9,'#33272e')
      if(closed){line([[mx-11,-10],[mx-5,-9]],'#f2ead8',2.2);line([[mx+3,-9],[mx+9,-10]],'#f2ead8',2.2)}
      else{circ(mx-8,-10,3.4,'#fff6ea');circ(mx+6,-10,3.4,'#fff6ea');circ(mx-8,-10,1.8,'#33272e');circ(mx+6,-10,1.8,'#33272e')}
      cheeks(mx,-1);line([[mx+8,7],[mx+12,9],[mx+16,7]],'#33272e',1.8)
      if(paw>0){ // 前足を振り上げる／振り下ろす
        const a=-2.2+paw*2.6
        line([[mx+12,8],[mx+12+Math.cos(a)*17,8+Math.sin(a)*17]],'#8d8578',7)
        circ(mx+12+Math.cos(a)*19,8+Math.sin(a)*19,5.5,'#e6ddcb')
      }
    }
  }
  c.restore()
}

export function makeView(canvas){
  const c=canvas.getContext('2d')
  let camera={x:0,y:0,scale:1},camInit=false
  const prevPos=new Map(),dust=[]
  const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  const ell=(x,y,rx,ry,color,rot=0)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fill()}
  const label=(text,x,y,size=15,color='#28473b')=>{
    c.font='bold '+size+'px system-ui';c.textAlign='center';c.lineWidth=3.5
    c.strokeStyle='#fff6db';c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)
  }
  function tree(x,y,s,i){
    c.fillStyle='#6e4a30';c.fillRect(x-4*s,y,8*s,26*s)
    dot(x,y-8*s,25*s,'#00000022');dot(x,y-14*s,25*s,i%3?'#b26a3c':'#c08a45')
    dot(x-15*s,y-2*s,16*s,'#a55f38');dot(x+15*s,y-4*s,17*s,i%2?'#c98d4a':'#b26a3c')
    dot(x-7*s,y-22*s,11*s,'#dda855')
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
    const focus=actors[id]??actors[0]
    const scale=w/560 // 倍率は画面幅だけで決める（高さで変わらない）
    const tx=Math.max(0,Math.min(map.width-w/scale,focus.x-w/(2*scale)))
    const ty=Math.max(0,Math.min(Math.max(0,map.height-h/scale),focus.y-h/(2*scale)))
    if(!camInit||Math.hypot(tx-camera.x,ty-camera.y)>320){camera={x:tx,y:ty,scale};camInit=true}
    else camera={x:mix(camera.x,tx,.14),y:mix(camera.y,ty,.14),scale}
    const {x,y}=camera
    c.setTransform(dpr,0,0,dpr,0,0)
    const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#cdb87e');bg.addColorStop(1,'#bfa468')
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.scale(scale,scale);c.translate(-x,-y)
    const vx0=x-40,vx1=x+w/scale+40,vy0=y-40,vy1=y+h/scale+40
    // 地面の質感：草むら・落ち葉・小石・花（移動感の手がかり）
    for(let i=0;i<420;i++){
      const gx=rnd(i)*1260,gy=rnd(i+999)*620
      if(gx<vx0||gx>vx1||gy<vy0||gy>vy1)continue
      const k=i%5
      if(k===0){c.strokeStyle='#8a9a58';c.lineWidth=2;c.beginPath()
        for(let b=-1;b<2;b++){c.moveTo(gx+b*3,gy);c.quadraticCurveTo(gx+b*5,gy-7,gx+b*7,gy-11)}c.stroke()}
      else if(k===1)ell(gx,gy,5,3,['#bd8249','#e5be73','#ad6841'][i%3],rnd(i+7)*3)
      else if(k===2)dot(gx,gy,2.4,'#fff3f6'),dot(gx,gy,1.1,'#f2b84b')
      else if(k===3)ell(gx,gy,4,2.6,'#9a8f7a')
      else dot(gx,gy,2,'#a8b06a')
    }
    // 小道
    c.fillStyle='#dcc08d';c.fillRect(0,268,1260,84)
    for(let i=0;i<70;i++){const sx=rnd(i+55)*1260,sy=276+rnd(i+77)*68
      if(sx>vx0&&sx<vx1)ell(sx,sy,7,4,'#cdb07c')}
    // 川
    ell(430,310,16,330,'#e3cf9e');ell(570,310,16,330,'#e3cf9e')
    const water=c.createLinearGradient(430,0,570,0)
    water.addColorStop(0,'#79c2ba');water.addColorStop(.5,'#3f8b9c');water.addColorStop(1,'#7fc4bd')
    c.fillStyle=water;c.fillRect(430,-10,140,640)
    c.lineCap='round'
    for(let i=0;i<26;i++){
      const yy=((i*47+world.time*46)%650)-15,xx=448+(i%5)*24
      c.strokeStyle=i%3?'#b8e2d8aa':'#ffffffcc';c.lineWidth=2.4
      c.beginPath();c.moveTo(xx,yy);c.quadraticCurveTo(xx+9,yy+4,xx+19,yy);c.stroke()
    }
    for(let i=0;i<14;i++)dot(438+rnd(i+31)*124,(i*83+world.time*30)%620,1.8,'#ffffffbb')
    if(world.bridge){
      for(let i=0;i<14;i++){c.fillStyle=i%2?'#9b684a':'#bb8a5d';c.fillRect(426+i*10.5,272,9.5,76)}
      c.fillStyle='#7a5238';c.fillRect(424,268,152,6);c.fillRect(424,346,152,6)
      for(const px of [432,492,552]){c.fillStyle='#6e4a30';c.fillRect(px,260,7,18);c.fillRect(px,342,7,18)}
    }else{
      label('川は わたれない！',500,246,16,'#1f5f6e')
      label('ビーバーで 橋をつくろう',500,382,15,'#1f5f6e')
    }
    if(world.wall>world.time){
      for(let i=0;i<16;i++){c.strokeStyle=i%2?'#5d4030':'#e8d9b8';c.lineWidth=4
        c.beginPath();c.moveTo(432+i*9,268);c.lineTo(438+i*9,232);c.stroke()}
      label('トゲの橋',500,222,14)
    }
    if(world.waterEnemy>world.time)label('水はねで うき上がった！',500,404)
    // ひびわれ岩の崖
    if(world.rock){
      for(let row=0;row<9;row++)for(let col=0;col<2;col++){
        const bx=656+col*26+(row%2)*8,by=66+row*62
        c.fillStyle=['#8a8f99','#7b8089','#969ca6'][(row+col)%3]
        c.beginPath();c.moveTo(bx,by+58);c.lineTo(bx+3,by+10);c.lineTo(bx+16,by);c.lineTo(bx+29,by+14);c.lineTo(bx+27,by+58);c.closePath();c.fill()
        c.fillStyle='#ffffff33';c.beginPath();c.moveTo(bx+3,by+10);c.lineTo(bx+16,by);c.lineTo(bx+18,by+58);c.lineTo(bx+8,by+58);c.closePath();c.fill()
        if((row+col)%3===0)ell(bx+8,by+16,7,4,'#7d9a5e')
      }
      c.strokeStyle='#2e2a30';c.lineWidth=3.4;c.beginPath()
      c.moveTo(676,238);c.lineTo(688,272);c.lineTo(674,300);c.lineTo(690,334);c.lineTo(678,368);c.stroke()
      c.strokeStyle='#2e2a30';c.lineWidth=2;c.beginPath();c.moveTo(682,286);c.lineTo(700,300);c.moveTo(682,318);c.lineTo(664,332);c.stroke()
      // 看板：ハコガメで壊せる
      c.fillStyle='#7a5238';c.fillRect(626,196,6,44)
      c.fillStyle='#a97a4e';c.beginPath();c.roundRect(584,158,92,42,8);c.fill()
      c.strokeStyle='#7a5238';c.lineWidth=2.5;c.stroke()
      drawChibi(c,3,606,182,34,1,0,world.time,false)
      label('こわせる！',644,186,14,'#4a3220')
      label('ひびわれ岩',680,150,16)
    }else{
      for(let i=0;i<10;i++)ell(656+rnd(i+3)*48,250+rnd(i+9)*130,13,8,'#8a8f99',rnd(i)*2)
    }
    // トゲの茂み
    for(let i=0;i<12;i++){
      const bx=772+(i%3)*20,by=262+Math.floor(i/3)*34
      dot(bx,by,17,'#4e6e42');dot(bx-7,by-6,12,'#5d7f4e');dot(bx+8,by-4,11,'#678a54')
      c.strokeStyle='#e8e0c8';c.lineWidth=2.2
      for(let s=0;s<5;s++){const a=s/5*Math.PI*2+i;c.beginPath();c.moveTo(bx+Math.cos(a)*8,by+Math.sin(a)*8);c.lineTo(bx+Math.cos(a)*19,by+Math.sin(a)*19);c.stroke()}
      dot(bx+5,by+3,2.6,'#d94f5c');dot(bx-8,by+7,2.4,'#d94f5c')
    }
    label('トゲの茂み',792,238,15,'#7a2e35')
    label('ハコガメ・コウモリなら通れる',792,416,12,'#7a2e35')
    // 木々（手前は後で描く）
    const trees=[]
    for(let i=0;i<34;i++){const tx=rnd(i+400)*1260,ty=i%2===0?40+rnd(i+401)*110:470+rnd(i+402)*120
      if(tx>420&&tx<580)continue;trees.push([tx,ty,.8+rnd(i+403)*.5,i])}
    for(const [tx,ty,s,i] of trees)if(ty<300)tree(tx,ty,s,i)
    // 生態メモ
    for(const note of map.notes){
      if(world.notes.includes(note.id)||note.hidden&&world.reveal<world.time)continue
      const bobY=Math.sin(world.time*3+note.id)*4
      dot(note.x,note.y+bobY,17,'#fff3b5');c.strokeStyle='#e8b84b';c.lineWidth=2.5
      c.beginPath();c.arc(note.x,note.y+bobY,17+Math.sin(world.time*4)*2,0,Math.PI*2);c.stroke()
      label('✦',note.x,note.y+bobY+6,19,'#b8860b')
    }
    if(world.reveal>world.time){
      c.strokeStyle='#fff7bd';c.lineWidth=2.5;c.setLineDash([6,9]);c.strokeRect(876,119,85,82);c.setLineDash([])
    }
    if(world.boss.calm>=100){
      ell(map.exit.x,map.exit.y+16,34,10,'#00000022')
      c.fillStyle='#7a5238';c.fillRect(map.exit.x-30,map.exit.y-52,8,68);c.fillRect(map.exit.x+22,map.exit.y-52,8,68)
      c.fillStyle='#a97a4e';c.beginPath();c.roundRect(map.exit.x-40,map.exit.y-72,80,26,9);c.fill()
      label('出口 →',map.exit.x,map.exit.y-54,16,'#fff6db')
      for(let i=0;i<8;i++)dot(map.exit.x+Math.sin(world.time*2+i*2.4)*26,map.exit.y-20+((world.time*22+i*17)%50),2.6,'#ffe98a')
    }
    // 土煙
    for(let i=dust.length-1;i>=0;i--){const d=dust[i];d.life-=1/60;d.x+=d.vx;d.y+=d.vy
      if(d.life<=0){dust.splice(i,1);continue}
      ell(d.x,d.y,5+(0.5-d.life)*16,3.4+(0.5-d.life)*9,'rgba(220,200,160,'+(d.life*.55)+')')}
    const boss=world.boss
    const bossMoving=Boolean(boss.attack&&world.time>=boss.attack)
    ell(boss.x,boss.y+20,30,9,'#00000030')
    if(boss.attack&&boss.hp&&world.time<boss.attack){ // 予告：赤い範囲
      c.fillStyle='rgba(230,90,70,.22)';c.beginPath();c.arc(boss.x,boss.y,58,0,Math.PI*2);c.fill()
      c.strokeStyle='rgba(230,90,70,.7)';c.lineWidth=3;c.stroke()
      label('！',boss.x,boss.y-72,26,'#d94f3c')
    }
    const bossOpts={hurt:boss.stun>world.time,closed:boss.calm>=100,sway:boss.stun>world.time,
      paw:boss.attack?(world.time<boss.attack?Math.min(1,(boss.attack-world.time))*-0+ (1-(boss.attack-world.time)/.8)*.55:.55+Math.min(1,(world.time-boss.attack)/.22)*.45):0}
    drawChibi(c,5,boss.x,boss.y,108,boss.x-focus.x>0?-1:1,bossMoving?(focus.y-boss.y)/60:0,world.time,bossMoving,bossOpts)
    if(bossMoving){c.strokeStyle='rgba(255,240,200,.85)';c.lineWidth=5;c.lineCap='round'
      c.beginPath();c.arc(boss.x,boss.y,44,-.6,1.1);c.stroke()}
    if(boss.stun>world.time)for(let i=0;i<3;i++){
      const a=world.time*4+i*2.1;label('★',boss.x+Math.cos(a)*26,boss.y-52+Math.sin(a)*7,17,'#e8b84b')}
    if(boss.calm>=100)for(let i=0;i<4;i++)
      label('♥',boss.x-30+i*20,boss.y-58-((world.time*16+i*13)%26),16,'#f2789f')
    if(boss.marked>world.time&&boss.calm<100){
      c.strokeStyle='#8ff5eb';c.lineWidth=3;c.beginPath();c.arc(boss.x,boss.y,36,0,Math.PI*2);c.stroke()
      label('✦ じゃくてん',boss.x,boss.y+52,14,'#1f7a72')
    }
    label(boss.calm<100?'アライグマ':'おちついた',boss.x,boss.y-64)
    // 仲間たち
    for(const p of [...actors].sort((a,b)=>a.y-b.y)){
      const prev=prevPos.get(p.id)
      const vx=prev?(p.x-prev.x)*60:0,vy=prev?(p.y-prev.y)*60:0
      const speed=Math.hypot(vx,vy),moving=speed>24&&!p.down
      prevPos.set(p.id,{x:p.x,y:p.y})
      if(moving&&Math.random()<.5&&dust.length<70)
        dust.push({x:p.x-vx*.05,y:p.y+24,vx:-vx*.004,vy:-.25,life:.5})
      const age=world.time-p.skillAt
      const posing=age>=0&&age<.7
      ell(p.x,p.y+20,20,6.5,'#00000030')
      // 技エフェクト
      if(p.id===0&&age>=0&&age<1.9){ // 煙幕
        for(let i=0;i<8;i++){const t=age/1.9,a=i*2.4+age*2
          dot(p.x+p.dx*age*46+Math.cos(a)*(14+t*34),p.y-6+Math.sin(a)*(10+t*22),15+t*17,'rgba(150,170,120,'+(0.5-t*.38)+')')}
        label('くさ〜い！',p.x,p.y-58,14,'#5d7a3a')
      }
      if(p.guard>world.time){c.strokeStyle='rgba(120,230,200,.8)';c.lineWidth=3.5
        c.beginPath();c.arc(p.x,p.y,36+Math.sin(world.time*8)*2,0,Math.PI*2);c.stroke()}
      if(p.id===2&&posing){for(let i=0;i<10;i++){const a=-Math.PI/2+(i-4.5)*.32
        dot(p.x+Math.cos(a)*(24+age*70),p.y+16+Math.sin(a)*(16+age*44)+age*age*60,3.4,'#9fd8e8')}}
      if(p.id===2&&age>=0&&age<1.1)for(let i=0;i<3;i++)
        label('♥',p.x-22+i*22,p.y-46-((age*36+i*11)%30),15,'#f2789f')
      if(p.id===3&&posing){c.strokeStyle='rgba(255,240,200,.8)';c.lineWidth=4;c.lineCap='round'
        for(let i=0;i<3;i++){c.beginPath();c.moveTo(p.x-p.dx*(26+i*13),p.y-8+i*9);c.lineTo(p.x-p.dx*(46+i*13),p.y-8+i*9);c.stroke()}}
      if(p.id===4&&age>=0&&age<1.2){for(let i=0;i<3;i++){const r=16+((age*130+i*38)%115)
        c.strokeStyle='rgba(140,240,235,'+(0.85-r/150)+')';c.lineWidth=3.4
        c.beginPath();c.arc(p.x,p.y-8,r,0,Math.PI*2);c.stroke()}}
      if(world.combo>world.time&&!p.down){const t=1-(world.combo-world.time)/.75
        label('★',p.x+Math.sin(t*9+p.id)*24,p.y-44-t*22,19,'#e8b84b')}
      if(p.hurt>world.time&&!p.down)for(let i=0;i<3;i++){
        const a=world.time*6+i*2.1;label('★',p.x+Math.cos(a)*22,p.y-42+Math.sin(a)*6,15,'#e8b84b')}
      c.globalAlpha=p.down?.6:1
      drawChibi(c,p.id,p.x,p.y,p.id===4?82:74,moving?vx/60:p.dx,moving?vy/60:p.dy,world.time,moving,
        {hurt:p.hurt>world.time,guard:p.guard>world.time,closed:!!p.down,
         pose:posing?{kind:p.id,t:age/.7}:null})
      c.globalAlpha=1
      if(!world.autoBattle||p.id===id)label(animals[p.id][0],p.x,p.y+42,12)
      if(p.down)label('💤 おこす '+Math.ceil(p.down-world.time)+'秒',p.x,p.y-50,13,'#7a4a6e')
      else if(p.id===id)label('▼',p.x,p.y-50,15,'#d94f3c')
      if(posing&&(p.id===id||age<.35))label(animals[p.id][4],p.x,p.y-66,15,'#8a4a1f')
    }
    for(const [tx,ty,s,i] of trees)if(ty>=300)tree(tx,ty,s,i)
  }
  return {draw,point(event){
    const box=canvas.getBoundingClientRect()
    return {x:camera.x+(event.clientX-box.left)/camera.scale,y:camera.y+(event.clientY-box.top)/camera.scale}
  }}
}
