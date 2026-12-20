// 横向きキャラ描画（2D横スクロール用）
// type: 0スカンプー 1ヤマアラシ 2ビーバー 3ハコガメ 4コウモリ 5アライグマ(ボス)
// a: {t,run(0-1),air,hurt,happy,skill,dir,scale}
function ell(c,x,y,rx,ry,rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.fill()}
function circ(c,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function tri(c,x1,y1,x2,y2,x3,y3){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.lineTo(x3,y3);c.closePath();c.fill()}
function eye(c,x,y,happy,hurt){
  c.fillStyle='#26221f';
  if(happy){c.strokeStyle='#26221f';c.lineWidth=2.4;c.beginPath();c.arc(x,y+1,3.4,Math.PI*1.08,Math.PI*1.92);c.stroke()}
  else if(hurt){c.strokeStyle='#26221f';c.lineWidth=2.2;c.beginPath();
    c.moveTo(x-3,y-3);c.lineTo(x+3,y+3);c.moveTo(x+3,y-3);c.lineTo(x-3,y+3);c.stroke()}
  else{circ(c,x,y,3.2);c.fillStyle='#fff';circ(c,x+1.1,y-1.1,1.2)}
}
function cheek(c,x,y){c.fillStyle='rgba(255,150,160,.75)';ell(c,x,y,4.6,3)}
function legs(c,t,run,air,color,xs,y,len=11){
  c.strokeStyle=color;c.lineWidth=6;c.lineCap='round';
  xs.forEach((x,i)=>{
    const ph=t*16+i*Math.PI;
    const sw=air? (i?5:-5) : Math.sin(ph)*8*run;
    const lift=air?3:Math.max(0,Math.cos(ph))*4*run;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+sw,y+len-lift);c.stroke();
    c.fillStyle=color;ell(c,x+sw+2,y+len-lift,4.5,3);
  });
}
export function drawAnimal(c,type,x,y,a={}){
  const t=a.t||0,run=a.run||0,dir=a.dir||1,s=a.scale||1;
  const bob=a.air?0:Math.abs(Math.sin(t*16))*3.2*run+Math.sin(t*3)*1.2;
  const sq=a.squash||0;c.save();c.translate(x,y-bob);c.scale(dir*s*(1+sq),s*(1-sq));
  if(a.hurt&&Math.floor(t*18)%2===0)c.globalAlpha=.45;
  const hurt=a.hurt,happy=a.happy;
  if(type===0){ // スカンク：黒い体・白い背の縞・大きな縞しっぽ
    c.save();c.translate(-20,-26);c.rotate(-.5+Math.sin(t*4)*.08);
    c.fillStyle='#3a3348';ell(c,0,0,13,26,.25);
    c.fillStyle='#fff';ell(c,3,-4,6,20,.25);c.restore();
    legs(c,t,run,a.air,'#332c40',[-11,11],-12);
    c.fillStyle='#453b57';ell(c,0,-24,24,17);
    c.fillStyle='#fff';ell(c,-4,-36,19,7,-.12); // 背の白縞
    c.fillStyle='#5b4d70';ell(c,4,-16,15,9);   // おなか
    circ(c,21,-38,14);
    c.fillStyle='#332c40';circ(c,13,-50,5.5);circ(c,27,-51,5.5);
    c.fillStyle='#ffb7c5';circ(c,13,-50,2.6);circ(c,27,-51,2.6);
    c.fillStyle='#fff';ell(c,22,-47,5,9);      // 顔の白縞
    c.fillStyle='#f2e9ff';ell(c,30,-33,8,6);   // 口元
    c.fillStyle='#26221f';circ(c,37,-36,3);    // 鼻
    eye(c,25,-41,happy,hurt);cheek(c,19,-34);
  }else if(type===1){ // ヤマアラシ：白先の針がびっしり
    legs(c,t,run,a.air,'#6d4a33',[-11,11],-11);
    const puff=a.skill?1.18:1;
    c.save();c.translate(0,-24);c.scale(puff,puff);
    for(let i=0;i<26;i++){
      const ang=Math.PI*(0.55+ (i/25)*1.15), r1=13,r2=27+((i*7)%5);
      const bx=Math.cos(ang)*r1*1.25,by=Math.sin(ang)*r1-2;
      const tx=Math.cos(ang)*r2*1.25,ty=Math.sin(ang)*r2-4;
      c.strokeStyle=i%3?'#5d4030':'#e8dcc8';c.lineWidth=3.4;c.lineCap='round';
      c.beginPath();c.moveTo(bx,by);c.lineTo(tx,ty);c.stroke();
    }
    c.fillStyle='#8a6248';ell(c,0,0,23,16);
    c.fillStyle='#c9a37e';ell(c,6,6,14,8);
    circ(c,20,-8,12.5);
    c.fillStyle='#a87c58';ell(c,29,-4,8,6);
    c.fillStyle='#26221f';circ(c,36,-7,3);
    eye(c,23,-12,happy,hurt);cheek(c,17,-5);
    c.restore();
  }else if(type===2){ // ビーバー：平たい格子しっぽ・オレンジ前歯
    c.save();c.translate(-27,-9);c.rotate(.18+Math.sin(t*6)*.1);
    c.fillStyle='#7a5236';ell(c,0,0,17,8);
    c.strokeStyle='rgba(60,35,18,.55)';c.lineWidth=1.6;
    for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*6,-7);c.lineTo(i*6+3,7);c.stroke();
      c.beginPath();c.moveTo(-15,i*3.4);c.lineTo(15,i*3.4);c.stroke()}
    c.restore();
    legs(c,t,run,a.air,'#8a5f3d',[-11,11],-11);
    c.fillStyle='#b47849';ell(c,0,-23,24,17);
    c.fillStyle='#e5c49a';ell(c,5,-15,14,9);
    circ(c,20,-38,14);
    c.fillStyle='#8a5f3d';circ(c,11,-49,5.5);circ(c,26,-50,5.5);
    c.fillStyle='#ffb7c5';circ(c,11,-49,2.5);circ(c,26,-50,2.5);
    c.fillStyle='#e5c49a';ell(c,29,-32,9,7);
    c.fillStyle='#26221f';circ(c,37,-36,3.2);
    c.fillStyle='#ff9a3d';c.fillRect(29,-30,7,8); // 前歯
    c.strokeStyle='#c96a1e';c.lineWidth=1.2;c.strokeRect(29,-30,7,8);
    eye(c,24,-41,happy,hurt);cheek(c,17,-33);
  }else if(type===3){ // ハコガメ：六角模様の甲羅
    legs(c,t,run,a.air,'#7fae62',[-13,13],-9,9);
    c.fillStyle='#8fc473';ell(c,24,-22,9,7); // 頭
    c.fillStyle='#26221f';circ(c,31,-25,2);
    eye(c,26,-26,happy,hurt);cheek(c,21,-19);
    const spin=a.skill? t*22:0;
    c.save();c.translate(-2,-24);c.rotate(a.skill?Math.sin(spin)*.12:0);
    c.fillStyle='#4e7d3a';ell(c,0,0,27,19);
    c.fillStyle='#619352';ell(c,0,-3,24,16);
    c.fillStyle='#a8c256';
    [[-14,-8],[0,-13],[14,-8],[-8,2],[8,2],[0,-4]].forEach(([hx,hy])=>{
      c.beginPath();for(let i=0;i<6;i++){const an=i*Math.PI/3;
        const px=hx+Math.cos(an)*6.4,py=hy+Math.sin(an)*5.4;
        i?c.lineTo(px,py):c.moveTo(px,py)}c.closePath();c.fill();
    });
    c.strokeStyle='rgba(46,80,32,.6)';c.lineWidth=2;
    c.beginPath();c.ellipse(0,-3,24,16,0,0,Math.PI*2);c.stroke();
    c.restore();
    c.fillStyle='#f2e3ac';ell(c,-2,-9,21,5); // 腹甲
  }else if(type===4){ // コウモリ：膜翼・大きな耳・牙
    const flap=Math.sin(t*(a.air?22:9))*(a.air?.75:.3);
    c.save();c.translate(-4,-30);c.rotate(-.25-flap*.55);
    c.fillStyle='#7a5f9e';
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-26,-16,-40,-6);
    c.quadraticCurveTo(-32,2,-28,0);c.quadraticCurveTo(-24,8,-18,4);
    c.quadraticCurveTo(-12,10,-6,6);c.quadraticCurveTo(-2,8,0,4);c.closePath();c.fill();
    c.fillStyle='#9678bd';ell(c,-16,-3,15,6,-.3);c.restore();
    legs(c,t,run,true,'#6d548f',[-6,7],-12,8);
    c.fillStyle='#88699f';ell(c,2,-24,17,15);
    c.fillStyle='#c9b3e0';ell(c,6,-17,10,8);
    circ(c,16,-40,12.5);
    c.fillStyle='#7a5f9e';
    tri(c,6,-48,9,-63,15,-50);tri(c,19,-50,25,-63,28,-48);
    c.fillStyle='#ffb7c5';tri(c,9,-50,11,-58,14,-51);tri(c,21,-51,24,-58,26,-50);
    c.fillStyle='#c9b3e0';ell(c,23,-34,7,5.5);
    c.fillStyle='#26221f';circ(c,29,-37,2.6);
    c.fillStyle='#fff';tri(c,21,-31,24,-31,22.5,-26);tri(c,26,-31,29,-31,27.5,-26); // 牙
    eye(c,19,-43,happy,hurt);cheek(c,13,-36);
  }else{ // アライグマ（ボス）：仮面模様・輪しっぽ
    c.save();c.translate(-34,-20);c.rotate(-.7+Math.sin(t*3.4)*.12);
    for(let i=0;i<5;i++){c.fillStyle=i%2?'#5d5d66':'#b9b9c2';ell(c,0,-i*11,11-i*.8,8)}
    c.restore();
    legs(c,t,run,a.air,'#6d6d76',[-16,16],-14,14);
    c.fillStyle='#9a9aa4';ell(c,0,-32,33,24);
    c.fillStyle='#e8e4da';ell(c,7,-21,20,13);
    circ(c,28,-54,19);
    c.fillStyle='#7d7d88';circ(c,15,-69,7.5);circ(c,39,-70,7.5);
    c.fillStyle='#e8e4da';circ(c,15,-69,3.6);circ(c,39,-70,3.6);
    c.fillStyle='#3c3c44';ell(c,31,-56,15,8,-.1); // 仮面
    c.fillStyle='#e8e4da';ell(c,41,-45,11,8);
    c.fillStyle='#26221f';circ(c,51,-49,4);
    eye(c,34,-57,happy,hurt);cheek(c,24,-46);
    // 前足
    const paw=a.skill?Math.sin(t*20)*8:Math.sin(t*4)*3;
    c.strokeStyle='#6d6d76';c.lineWidth=8;c.lineCap='round';
    c.beginPath();c.moveTo(22,-34);c.lineTo(38,-24+paw);c.stroke();
    c.fillStyle='#4a4a52';circ(c,39,-23+paw,5);
  }
  c.restore();
}
export const CHAR_FACE=['🦨','🦔','🦫','🐢','🦇','🦝'];
export const CHAR_COLOR=['#51465b','#956650','#b47849','#619352','#88699f','#9a9aa4'];
