import {animals,stages} from './stages.mjs'
const map=stages[0].map
function mix(a,b,t){return a+(b-a)*t}
export function makeView(canvas){
  const c=canvas.getContext('2d')
  const atlas=new Image()
  atlas.src=new URL('./assets/animals.webp',import.meta.url)
  function animalSprite(id,x,y,size,facing,time,activity){
    if(!atlas.complete||!atlas.naturalWidth)return false
    const step=Math.sin(time*(activity?15:4)+id)* (activity?3:1)
    c.save();c.translate(x,y+step);c.scale(facing<-.08?-1:1,1)
    c.drawImage(atlas,(id%3)*192,Math.floor(id/3)*192,192,192,-size/2,-size*.81,size,size)
    c.restore()
    return true
  }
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
    const focus=actors[id]??actors[0],scale=Math.max(.66,Math.min(1.25,w/570))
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
    if(!animalSprite(5,boss.x,boss.y,117,boss.x-focus.x>0?-1:1,world.time,boss.attack)){
    dot(boss.x,boss.y,25,'#8b7c73')
    dot(boss.x-17,boss.y-19,8,'#5b504e');dot(boss.x+17,boss.y-19,8,'#5b504e')
    c.fillStyle='#443d49';c.fillRect(boss.x-17,boss.y-6,34,12)
    dot(boss.x-8,boss.y,3,'#fff4de');dot(boss.x+8,boss.y,3,'#fff4de')
    }
    if(boss.marked>world.time&&boss.calm<100){
      c.strokeStyle='#8ff5eb';c.lineWidth=3;c.beginPath();c.arc(boss.x,boss.y,33,0,Math.PI*2);c.stroke()
      label('✦',boss.x,boss.y+5,20)
    }
    label(boss.calm<100?'アライグマ':'おちついた',boss.x,boss.y-36)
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
      if(!animalSprite(p.id,p.x,p.y,p.id===4?70:59,p.dx,world.time,age<.6||world.autoBattle)){
      dot(p.x-p.dx*15,p.y-p.dy*15,11,color)
      if(p.id===0){dot(p.x-p.dx*12,p.y-p.dy*12,4,'#fff1da')}
      if(p.id===1)for(let i=0;i<6;i++)dot(p.x+Math.cos(i)*15,p.y+Math.sin(i)*15,4,'#6e4541')
      dot(p.x,p.y,16,color)
      dot(p.x-10,p.y-13,5,color);dot(p.x+10,p.y-13,5,color)
      dot(p.x-5,p.y-2,2.4,'#fff8df');dot(p.x+5,p.y-2,2.4,'#fff8df')
      }
      c.globalAlpha=1
      label(p.down?'おこす '+Math.ceil(p.down-world.time)+'秒':p.id===id?'▼':'',p.x,p.y-26,13)
    }
  }
  return {draw,point(event){
    const box=canvas.getBoundingClientRect()
    return {x:camera.x+(event.clientX-box.left)/camera.scale,y:camera.y+(event.clientY-box.top)/camera.scale}
  }}
}

