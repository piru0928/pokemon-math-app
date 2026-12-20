// 横向きキャラ描画（2D横スクロール用）β1.4.0 詳細グラフィック版
// type: 0スカンプー 1ヤマアラシ 2ビーバー 3ハコガメ 4コウモリ 5アライグマ(ボス)
// a: {t,run(0-1),air,hurt,happy,skill,dir,scale}
// 毛並み・陰影・質感・種ごとの特徴（縞・針・平たい尾・甲羅の鱗板・翼膜の骨・仮面模様）を描き込む。
function ell(c,x,y,rx,ry,rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fill()}
function circ(c,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function tri(c,x1,y1,x2,y2,x3,y3){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.lineTo(x3,y3);c.closePath();c.fill()}
// 縦グラデーションの楕円（光は上から）
function gell(c,x,y,rx,ry,top,mid,bot,rot=0){
  const g=c.createLinearGradient(x,y-ry,x,y+ry);
  g.addColorStop(0,top);g.addColorStop(.55,mid);g.addColorStop(1,bot);
  c.fillStyle=g;ell(c,x,y,rx,ry,rot);
}
function gcirc(c,x,y,r,top,mid,bot){gell(c,x,y,r,r,top,mid,bot)}
// 毛並み：楕円の内側に流れに沿った短い線を重ねる（決定的な疑似乱数で毎フレーム同じ模様）
function fur(c,cx,cy,rx,ry,color,n=42,ang=-.35,len=7,alpha=.5,seed=1){
  c.save();c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);c.clip();
  c.strokeStyle=color;c.globalAlpha*=alpha;c.lineWidth=1.5;c.lineCap='round';
  let s=seed*7919+13;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
  for(let i=0;i<n;i++){
    const a=rnd()*Math.PI*2,r=Math.sqrt(rnd());
    const x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;
    const l=len*(.6+rnd()*.8),dx=Math.cos(ang)*l,dy=Math.sin(ang)*l+l*.28;
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(x+dx*.5,y+dy*.5-1.2,x+dx,y+dy);c.stroke();
  }
  c.restore();
}
// 輪郭の毛羽立ち：楕円の縁から外へ短い毛
function fringe(c,cx,cy,rx,ry,color,n=26,seed=2,len=5){
  c.save();c.strokeStyle=color;c.lineWidth=1.5;c.lineCap='round';
  let s=seed*104729+7;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
  for(let i=0;i<n;i++){
    const a=(i/n)*Math.PI*2+(rnd()-.5)*.2;
    if(Math.sin(a)>.75)continue; // 下側は脚に隠れる
    const x=cx+Math.cos(a)*rx,y=cy+Math.sin(a)*ry;
    const l=len*(.6+rnd()*.9);
    c.beginPath();c.moveTo(x,y);
    c.lineTo(x+Math.cos(a)*l-Math.sin(a)*2,y+Math.sin(a)*l+Math.abs(Math.cos(a))*1.6);c.stroke();
  }
  c.restore();
}
// ひげ
function whiskers(c,x,y,n=4,spread=.16,len=15){
  c.save();c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1.1;c.lineCap='round';
  for(let i=0;i<n;i++){
    const a=-spread+(i/(n-1))*spread*2;
    c.beginPath();c.moveTo(x,y+i*1.6-2);
    c.quadraticCurveTo(x+len*.55,y+Math.sin(a)*len*.6,x+len,y+Math.sin(a)*len+2.5);c.stroke();
  }
  c.restore();
}
function eye(c,x,y,happy,hurt,r=3.4){
  if(happy){c.strokeStyle='#26221f';c.lineWidth=2.4;c.lineCap='round';
    c.beginPath();c.arc(x,y+1,r,Math.PI*1.08,Math.PI*1.92);c.stroke();return}
  if(hurt){c.strokeStyle='#26221f';c.lineWidth=2.2;c.lineCap='round';c.beginPath();
    c.moveTo(x-r*.9,y-r*.9);c.lineTo(x+r*.9,y+r*.9);
    c.moveTo(x+r*.9,y-r*.9);c.lineTo(x-r*.9,y+r*.9);c.stroke();return}
  // 虹彩＋瞳孔＋ハイライト2つで生き物らしく
  c.fillStyle='#4a2f1d';circ(c,x,y,r);
  c.fillStyle='#1c1512';circ(c,x+.4,y,r*.62);
  c.fillStyle='#fff';circ(c,x+r*.38,y-r*.42,r*.34);circ(c,x-r*.3,y+r*.34,r*.17);
}
function cheek(c,x,y){c.fillStyle='rgba(255,150,160,.55)';ell(c,x,y,4.8,3.1)}
function nose(c,x,y,r=3){
  gell(c,x,y,r,r*.82,'#5a4a4a','#33292c','#1e181b');
  c.fillStyle='rgba(255,255,255,.75)';ell(c,x-r*.34,y-r*.36,r*.34,r*.22,-.5);
}
// 脚：太もも→すね→足（つま先・爪つき）。far=trueは奥側で暗く
function legs(c,t,run,air,color,dark,xs,y,len=11){
  xs.forEach((x,i)=>{
    const far=i===0;
    const ph=t*16+i*Math.PI+(far?.5:0);
    const sw=air?(i?5:-5):Math.sin(ph)*8.5*run;
    const lift=air?3.5:Math.max(0,Math.cos(ph))*4.5*run;
    const fx=x+sw,fy=y+len-lift,kx=x+sw*.45+2.5,ky=y+len*.52-lift*.5;
    c.strokeStyle=far?dark:color;c.lineCap='round';
    c.lineWidth=7.5;c.beginPath();c.moveTo(x,y-3);c.lineTo(kx,ky);c.stroke();
    c.lineWidth=5.2;c.beginPath();c.moveTo(kx,ky);c.lineTo(fx,fy-1.5);c.stroke();
    // 足と爪
    c.fillStyle=far?dark:color;ell(c,fx+2.6,fy,5,3);
    c.strokeStyle='rgba(240,232,220,.9)';c.lineWidth=1.2;
    for(let k=0;k<3;k++){c.beginPath();c.moveTo(fx+5.6,fy-1.6+k*1.7);
      c.lineTo(fx+8.2,fy-1.1+k*1.7);c.stroke()}
  });
}
// 耳（外耳＋内耳＋毛）
function ear(c,x,y,r,outer,inner,tuft){
  gcirc(c,x,y,r,outer,outer,inner);
  c.fillStyle=inner;circ(c,x+.6,y+.8,r*.58);
  c.fillStyle='rgba(255,183,197,.85)';circ(c,x+.9,y+1.2,r*.36);
  if(tuft){c.strokeStyle=outer;c.lineWidth=1.6;c.lineCap='round';
    for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(x+i*2,y-r*.7);
      c.lineTo(x+i*3.2,y-r*1.45);c.stroke()}}
}
export function drawAnimal(c,type,x,y,a={}){
  const t=a.t||0,run=a.run||0,dir=a.dir||1,s=a.scale||1;
  const bob=a.air?0:Math.abs(Math.sin(t*16))*3.2*run+Math.sin(t*3)*1.2;
  const sq=a.squash||0;c.save();c.translate(x,y-bob);c.scale(dir*s*(1+sq),s*(1-sq));
  if(a.hurt&&Math.floor(t*18)%2===0)c.globalAlpha=.45;
  const hurt=a.hurt,happy=a.happy;
  if(type===0){ // スカンク：ふさふさの縞しっぽ・背の白縞・ひげ・爪
    // しっぽ（毛束を何層も重ねた大きな羽根状）
    c.save();c.translate(-19,-24);c.rotate(-.52+Math.sin(t*4)*.09);
    gell(c,0,0,14,28,'#4a415c','#37304a','#241f33',.22);
    fringe(c,0,-2,13,27,'#37304a',22,3,4);
    // 白い毛の流れ（中央の太い縞）
    gell(c,3.5,-5,6.5,21,'#ffffff','#f4f1ea','#d9d4c8',.22);
    fur(c,3,-6,6,20,'#cfc9ba',30,.9,8,.55,4);
    fur(c,-5,2,7,22,'#5d5173',34,.9,8,.5,5);
    fringe(c,3,-8,6,19,'#f4f1ea',14,6,3.6);
    c.restore();
    legs(c,t,run,a.air,'#3d354e','#2a2438',[-11,11],-12);
    // 体
    gell(c,0,-24,24,17,'#574b6e','#443a58','#2e2740');
    fringe(c,-2,-25,23,16,'#443a58',20,7,3.2);
    fur(c,0,-24,23,16,'#65587f',46,-.5,7,.45,8);
    fur(c,0,-20,22,14,'#241f33',30,-.5,6,.4,9);
    // 背の白縞（頭からしっぽへ2本に分かれる）
    gell(c,-5,-36.5,19,6.4,'#ffffff','#f6f3ec','#ddd8cc',-.12);
    fur(c,-5,-36,18,5.6,'#cfc9ba',26,-.15,6,.5,10);
    gell(c,4,-16,14,8.5,'#6a5c84','#584b70','#403656'); // おなか
    // 頭
    ear(c,12,-49,6,'#3d354e','#241f33');
    ear(c,27,-50,6,'#3d354e','#241f33');
    gcirc(c,21,-38,14,'#574b6e','#443a58','#2e2740');
    fur(c,19,-38,13,13,'#65587f',30,-.4,5.5,.4,11);
    gell(c,22,-46.5,4.6,8.6,'#ffffff','#f6f3ec','#ddd8cc'); // 顔の白縞
    gell(c,30,-33,8.4,6.2,'#fdfaf2','#f2e9ff','#d8cdea');   // 口元
    nose(c,37.5,-36,3.1);
    c.strokeStyle='rgba(60,45,70,.7)';c.lineWidth=1.4;c.lineCap='round';
    c.beginPath();c.arc(33,-30.5,3.6,.15*Math.PI,.8*Math.PI);c.stroke();
    whiskers(c,33,-34,4,.15,14);
    eye(c,25,-41,happy,hurt);cheek(c,18,-33.5);
  }else if(type===1){ // ヤマアラシ（カナダヤマアラシ）：白先の針が層状にびっしり
    legs(c,t,run,a.air,'#7a5638','#5d4030',[-11,11],-11);
    const puff=a.skill?1.18:1;
    c.save();c.translate(0,-24);c.scale(puff,puff);
    // 針3層：奥（長く暗い）→中→手前（白い先端が目立つ）。各針は根元が暗く先が白い帯模様
    for(let layer=0;layer<3;layer++){
      const n=30-layer*5;
      for(let i=0;i<n;i++){
        const f=i/(n-1);
        const ang=Math.PI*(0.52+f*1.22)+layer*.07;
        const r1=10+layer*2.4,r2=(30-layer*3.4)+((i*7+layer*3)%5);
        const bx=Math.cos(ang)*r1*1.28,by=Math.sin(ang)*r1-2;
        const mx=Math.cos(ang)*(r1+(r2-r1)*.55)*1.28,my=Math.sin(ang)*(r1+(r2-r1)*.55)-3;
        const tx=Math.cos(ang)*r2*1.28,ty=Math.sin(ang)*r2-4.5;
        c.lineCap='round';
        c.strokeStyle=layer===0?'#4a3226':'#5d4030';c.lineWidth=3.6-layer*.5;
        c.beginPath();c.moveTo(bx,by);c.lineTo(mx,my);c.stroke();
        c.strokeStyle=i%4===0?'#d8c9a8':'#f2ead6';c.lineWidth=2.7-layer*.4;
        c.beginPath();c.moveTo(mx,my);c.lineTo(tx,ty);c.stroke();
      }
    }
    // 体（針の下の毛）
    gell(c,0,0,23,16,'#9a7250','#82603f','#5d4030');
    fur(c,0,1,22,15,'#b08a5e',40,-.5,6,.45,12);
    gell(c,6,6,14,8,'#d8b98e','#c9a37e','#a87c58');
    // 頭（短い毛・小さな耳・ひげ）
    ear(c,15,-16,4.6,'#82603f','#5d4030');
    gcirc(c,20,-8,12.5,'#b08a5e','#9a7250','#75522f');
    fur(c,19,-8,12,12,'#c9a37e',28,-.4,5,.45,13);
    gell(c,29,-4,8.4,6.2,'#e0c096','#c9a37e','#a87c58');
    nose(c,36.5,-7,3);
    whiskers(c,32,-5,4,.15,13);
    eye(c,23,-12,happy,hurt);cheek(c,16,-4.5);
    c.restore();
  }else if(type===2){ // ビーバー：防水の毛・平たい鱗しっぽ・水かき・オレンジ前歯
    // しっぽ（平たく、鱗模様と光沢）
    c.save();c.translate(-27,-8);c.rotate(.16+Math.sin(t*6)*.1);
    gell(c,0,0,18,8.4,'#8a6248','#6d4a33','#4a3220');
    c.save();c.beginPath();c.ellipse(0,0,18,8.4,0,0,Math.PI*2);c.clip();
    c.strokeStyle='rgba(46,28,14,.65)';c.lineWidth=1.5;
    for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(i*5.4,-8);c.lineTo(i*5.4+3.4,8);c.stroke();
      c.beginPath();c.moveTo(-18,i*2.9);c.lineTo(18,i*2.9);c.stroke()}
    c.fillStyle='rgba(255,235,200,.28)';ell(c,-4,-4,12,3.4,-.12);
    c.restore();c.restore();
    legs(c,t,run,a.air,'#9a6a42','#75502f',[-11,11],-11);
    // 体（つやのある毛）
    gell(c,0,-23,24,17,'#c98f5c','#a87347','#7a5236');
    fringe(c,-2,-24,23,16,'#a87347',18,14,3);
    fur(c,0,-24,23,16,'#e0aa72',48,-.5,7,.45,15);
    fur(c,0,-19,22,13,'#7a5236',30,-.5,6,.38,16);
    gell(c,5,-15,14,9,'#f0d3a4','#e5c49a','#c9a37e');
    // 前足（小さな手・指）
    c.strokeStyle='#9a6a42';c.lineWidth=6.4;c.lineCap='round';
    const pawY=-20+Math.sin(t*8)*1.6*run;
    c.beginPath();c.moveTo(14,-24);c.lineTo(23,pawY);c.stroke();
    c.fillStyle='#7a5236';circ(c,24,pawY,4);
    c.strokeStyle='#5d4030';c.lineWidth=1.3;
    for(let k=0;k<3;k++){c.beginPath();c.moveTo(26,pawY-2+k*2);
      c.lineTo(29.4,pawY-2.6+k*2.2);c.stroke()}
    // 頭
    ear(c,10,-48,6,'#8a5f3d','#5d4030');
    ear(c,26,-49,6,'#8a5f3d','#5d4030');
    gcirc(c,20,-38,14,'#c98f5c','#a87347','#7a5236');
    fur(c,18,-39,13,13,'#e0aa72',30,-.4,5.5,.4,17);
    gell(c,29,-32,9.4,7.2,'#f4dcb2','#e5c49a','#c9a37e');
    nose(c,37.5,-36,3.3);
    // 前歯（オレンジ・中央の溝）
    const tg=c.createLinearGradient(0,-31,0,-21);
    tg.addColorStop(0,'#ffb35c');tg.addColorStop(1,'#e07b24');
    c.fillStyle=tg;
    c.beginPath();c.rect(28.6,-30.6,7.6,9.4);c.fill();
    c.strokeStyle='#b35a14';c.lineWidth=1.2;c.stroke();
    c.beginPath();c.moveTo(32.4,-30.4);c.lineTo(32.4,-21.6);c.stroke();
    whiskers(c,33,-34,4,.15,14);
    eye(c,24,-41,happy,hurt);cheek(c,16,-32.5);
  }else if(type===3){ // ハコガメ：鱗板のある甲羅・皮膚の斑点・くちばし・爪
    legs(c,t,run,a.air,'#8fbc70','#6d9a52',[-13,13],-9,9);
    // 首と頭（斑点のある皮膚）
    c.strokeStyle='#8fbc70';c.lineWidth=9;c.lineCap='round';
    c.beginPath();c.moveTo(16,-20);c.lineTo(25,-22);c.stroke();
    gell(c,27,-23,9.6,7.4,'#a8d18a','#8fbc70','#6d9a52');
    c.fillStyle='rgba(240,220,140,.85)';
    [[23,-27],[29,-29],[32,-24],[25,-20]].forEach(([px,py])=>circ(c,px,py,1.5));
    // くちばし状の口
    c.strokeStyle='#5d7d42';c.lineWidth=1.8;
    c.beginPath();c.moveTo(30,-19.5);c.quadraticCurveTo(35,-18.6,36.4,-20.6);c.stroke();
    eye(c,28.5,-26.5,happy,hurt,3);cheek(c,23,-19);
    const spin=a.skill?t*22:0;
    c.save();c.translate(-2,-24);c.rotate(a.skill?Math.sin(spin)*.12:0);
    // 甲羅の土台と縁（マージナル鱗板）
    gell(c,0,0,28,19.5,'#6d9a52','#4e7d3a','#33511f');
    c.strokeStyle='rgba(38,66,26,.8)';c.lineWidth=2;
    for(let i=0;i<9;i++){
      const a0=Math.PI*(0.06+i*.11),a1=Math.PI*(0.06+(i+1)*.11);
      c.beginPath();
      c.moveTo(Math.cos(a0)*21.5,-Math.sin(a0)*13.6-2);
      c.lineTo(Math.cos(a0)*27.4,-Math.sin(a0)*18.8);
      c.stroke();
    }
    gell(c,0,-3.4,24.5,16.4,'#7fae62','#5d8a46','#3f662e');
    // 背甲の鱗板（六角・黄橙の斑・つや）
    const scutes=[[-15,-9,7],[0,-14,7.6],[15,-9,7],[-8.5,1.5,6.6],[8.5,1.5,6.6],[0,-5,6.8]];
    scutes.forEach(([hx,hy,hr],si)=>{
      const g=c.createRadialGradient(hx-2,hy-3,1,hx,hy,hr*1.25);
      g.addColorStop(0,'#d8c25e');g.addColorStop(.55,'#a8c256');g.addColorStop(1,'#6d9a3e');
      c.fillStyle=g;
      c.beginPath();for(let i=0;i<6;i++){const an=i*Math.PI/3+.52;
        const px=hx+Math.cos(an)*hr,py=hy+Math.sin(an)*hr*.84;
        i?c.lineTo(px,py):c.moveTo(px,py)}c.closePath();c.fill();
      c.strokeStyle='rgba(46,80,32,.85)';c.lineWidth=1.8;c.stroke();
      c.fillStyle='rgba(240,200,90,.8)';circ(c,hx,hy,1.7);
      c.fillStyle='rgba(255,255,240,.4)';ell(c,hx-2.2,hy-2.8,2.6,1.5,-.5);
    });
    // 甲羅全体のハイライト
    c.fillStyle='rgba(255,255,230,.22)';ell(c,-8,-13,13,5.4,-.32);
    c.restore();
    // 腹甲
    gell(c,-2,-8.6,21.5,5.2,'#f8ecc0','#f2e3ac','#d8c282');
    c.strokeStyle='rgba(160,130,70,.7)';c.lineWidth=1.4;
    [-12,0,12].forEach(px=>{c.beginPath();c.moveTo(px,-12.6);c.lineTo(px,-5);c.stroke()});
  }else if(type===4){ // コウモリ：翼膜と指骨・大きな耳・鼻葉・牙
    const flap=Math.sin(t*(a.air?22:9))*(a.air?.75:.3);
    // 奥の翼（暗い）
    c.save();c.translate(-2,-31);c.rotate(-.1-flap*.4);c.globalAlpha*=.75;
    c.fillStyle='#5d4780';
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-22,-20,-38,-14);
    c.quadraticCurveTo(-30,-4,-25,-6);c.quadraticCurveTo(-20,2,-14,-1);
    c.quadraticCurveTo(-8,5,-3,1);c.closePath();c.fill();c.restore();
    // 手前の翼（膜＋指の骨＋爪）
    c.save();c.translate(-4,-30);c.rotate(-.25-flap*.55);
    const wg=c.createLinearGradient(0,-18,0,12);
    wg.addColorStop(0,'#9a7ab8');wg.addColorStop(.6,'#7a5f9e');wg.addColorStop(1,'#5d4780');
    c.fillStyle=wg;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-27,-17,-42,-7);
    c.quadraticCurveTo(-34,2,-29,.5);c.quadraticCurveTo(-25,9,-18,4.5);
    c.quadraticCurveTo(-12,11,-6,6.5);c.quadraticCurveTo(-2,9,0,4);c.closePath();c.fill();
    // 指骨（膜を張る骨の線）
    c.strokeStyle='rgba(62,44,92,.85)';c.lineWidth=2;c.lineCap='round';
    [[-41,-7],[-29,.5],[-18,4.5],[-6,6.5]].forEach(([tx,ty])=>{
      c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(tx*.55,ty*.55-4,tx,ty);c.stroke();
    });
    c.strokeStyle='rgba(220,200,245,.5)';c.lineWidth=1.2;
    [[-35,-11],[-23,-1],[-12,3]].forEach(([tx,ty])=>{
      c.beginPath();c.moveTo(-2,-2);c.lineTo(tx,ty);c.stroke();
    });
    // 翼の爪（親指）
    c.strokeStyle='#e8dcc8';c.lineWidth=1.8;
    c.beginPath();c.moveTo(0,-2);c.quadraticCurveTo(4,-7,7,-8);c.stroke();
    c.restore();
    legs(c,t,run,true,'#7a5f9e','#5d4780',[-6,7],-12,8);
    // 体（ふわふわの毛）
    gell(c,2,-24,17,15,'#a582bd','#88699f','#5d4780');
    fringe(c,0,-25,16,14,'#88699f',18,18,3.2);
    fur(c,2,-25,16,14,'#c0a3d4',40,-.5,6,.45,19);
    gell(c,6,-17,10,8,'#e0cff2','#c9b3e0','#a582bd');
    // 耳（大きな耳介＋内側のひだ）
    [[6,-48,9,-64,16,-50],[19,-50,26,-64,29,-48]].forEach(([x1,y1,x2,y2,x3,y3])=>{
      const g=c.createLinearGradient(x2,y2,x1,y1);
      g.addColorStop(0,'#9678bd');g.addColorStop(1,'#6d548f');
      c.fillStyle=g;tri(c,x1,y1,x2,y2,x3,y3);
      c.fillStyle='rgba(255,183,197,.9)';
      tri(c,x1+3.4,y1-1.4,x2,y2+6.5,x3-3,y3-1.2);
      c.strokeStyle='rgba(93,71,128,.7)';c.lineWidth=1.2;
      c.beginPath();c.moveTo(x1+4,y1-2);c.lineTo(x2,y2+8);c.stroke();
    });
    gcirc(c,16,-40,12.5,'#a582bd','#88699f','#5d4780');
    fur(c,14,-41,11.5,11.5,'#c0a3d4',26,-.4,5,.4,20);
    // 鼻葉と口元
    gell(c,23,-34,7.4,5.8,'#e0cff2','#c9b3e0','#a582bd');
    gell(c,26.5,-38.5,3.6,3,'#d8a8bc','#b87f96','#8a5a70');
    nose(c,29.5,-37,2.4);
    c.fillStyle='#fff';
    tri(c,20.6,-31,23.8,-31,22.2,-25.6);tri(c,25.6,-31,28.8,-31,27.2,-25.6); // 牙
    eye(c,19,-43,happy,hurt);cheek(c,12,-35.5);
  }else{ // アライグマ（ボス）：仮面模様・輪しっぽ・指のある前足
    // しっぽ（輪模様＋毛羽立ち）
    c.save();c.translate(-33,-18);c.rotate(-.68+Math.sin(t*3.4)*.12);
    for(let i=0;i<6;i++){
      const yy=-i*10.4,rr2=11.5-i*.85;
      gell(c,0,yy,rr2,8.2,i%2?'#6d6d76':'#cfcfd6',i%2?'#55555f':'#b9b9c2',i%2?'#3c3c44':'#92929e');
      fringe(c,0,yy,rr2-1,7.4,i%2?'#55555f':'#b9b9c2',10,21+i,3);
    }
    fur(c,0,-24,9,26,'#e8e8ee',26,1.2,6,.4,27);
    c.restore();
    legs(c,t,run,a.air,'#7d7d88','#55555f',[-16,16],-14,14);
    // 体
    gell(c,0,-32,33,24,'#b5b5be','#9a9aa4','#6d6d76');
    fringe(c,-3,-33,32,23,'#9a9aa4',22,28,3.4);
    fur(c,0,-33,32,23,'#cfcfd6',56,-.5,8,.45,29);
    fur(c,0,-26,30,19,'#6d6d76',36,-.5,7,.38,30);
    gell(c,7,-21,20,13,'#f4f0e6','#e8e4da','#c9c2b2');
    // 頭
    ear(c,14,-68,8,'#7d7d88','#55555f',true);
    ear(c,40,-69,8,'#7d7d88','#55555f',true);
    gcirc(c,28,-54,19,'#b5b5be','#9a9aa4','#6d6d76');
    fur(c,25,-55,18,18,'#cfcfd6',36,-.4,6,.4,31);
    // 仮面模様（目の周りから頬へ尖る）
    const mg=c.createLinearGradient(16,-64,46,-46);
    mg.addColorStop(0,'#55555f');mg.addColorStop(1,'#2e2e36');
    c.fillStyle=mg;
    c.beginPath();
    c.moveTo(13,-58);c.quadraticCurveTo(24,-65,36,-62);
    c.quadraticCurveTo(47,-59,47,-52);c.quadraticCurveTo(40,-46,30,-47);
    c.quadraticCurveTo(18,-48,13,-52);c.closePath();c.fill();
    c.fillStyle='rgba(255,255,255,.16)';ell(c,30,-60,11,3.4,-.14);
    // 鼻筋の白い線
    gell(c,38,-58,4.4,8,'#f4f0e6','#e8e4da','#c9c2b2',.3);
    gell(c,42,-45,11,8,'#fbf8f0','#e8e4da','#c9c2b2');
    nose(c,52,-49,4);
    c.strokeStyle='rgba(70,64,58,.75)';c.lineWidth=1.6;c.lineCap='round';
    c.beginPath();c.arc(46,-41,4.4,.15*Math.PI,.8*Math.PI);c.stroke();
    whiskers(c,46,-46,4,.15,16);
    eye(c,34,-56,happy,hurt,4);cheek(c,23,-45);
    // 前足（指つき）
    const paw=a.skill?Math.sin(t*20)*8:Math.sin(t*4)*3;
    c.strokeStyle='#7d7d88';c.lineWidth=9;c.lineCap='round';
    c.beginPath();c.moveTo(22,-34);c.lineTo(38,-24+paw);c.stroke();
    fur(c,30,-29+paw*.5,9,6,'#cfcfd6',12,-.6,5,.4,32);
    c.fillStyle='#4a4a52';circ(c,40,-23+paw,5.4);
    c.strokeStyle='#33333b';c.lineWidth=1.7;
    for(let k=0;k<4;k++){c.beginPath();c.moveTo(43.4,-26.4+paw+k*2.2);
      c.quadraticCurveTo(47,-26+paw+k*2.2,48.4,-24.6+paw+k*2.2);c.stroke()}
  }
  c.restore();
}
export const CHAR_FACE=['🦨','🦔','🦫','🐢','🦇','🦝'];
export const CHAR_COLOR=['#51465b','#956650','#b47849','#619352','#88699f','#9a9aa4'];
