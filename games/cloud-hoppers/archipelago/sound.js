const scores=[
  {bpm:116,root:[48,45,53,55],melody:[72,76,79,76,74,72,69,72,77,81,84,81,79,74,76,71]},
  {bpm:126,root:[50,53,48,55],melody:[74,77,81,86,84,81,77,79,76,72,76,79,83,79,74,71]},
  {bpm:105,root:[45,48,53,50],melody:[76,79,81,84,83,79,76,72,77,76,72,69,74,77,81,77]},
  {bpm:122,root:[48,52,53,55],melody:[79,76,72,76,83,79,76,79,84,81,77,81,86,83,79,74]},
  {bpm:132,root:[45,41,48,43],melody:[69,76,77,76,65,72,76,72,72,79,81,79,67,74,77,83]}
]
const titleScore={bpm:140,root:[48,53,55,48,45,50,55,48],melody:[
  72,76,79,81,77,79,84,79,74,77,83,81,79,76,72,76,
  81,84,88,86,86,81,77,81,79,83,89,86,84,79,76,72
]}
const mapScore={bpm:101,root:[48,45,41,43],melody:[
  72,76,81,76,69,72,76,79,77,81,84,81,74,77,79,71
]}
const bossScore={bpm:157,root:[45,41,50,40],melody:[
  69,72,76,77,72,77,81,80,74,77,81,84,76,80,83,88
]}
const effects={
  quickCue:[91,98],quickSlash:[81,72,60,84],
  jump:[64,71,76],float:[72,76,83],seed:[77,81,89],wind:[62,69,74,81],
  bounce:[55,67,79],clear:[72,76,79,84,88],
  coin:[76,88],rescue:[72,76,79,86],change:[65,72,81],guard:[53,65],hit:[58,71],warn:[50,55],hurt:[55,49],save:[64,72,76]
}
let ctx,bus,music,sfx,timer,next=0,step=0,area=0,started=false
let enabled=true
const volumes={music:1,effects:1}
try{
  const saved=JSON.parse(localStorage.getItem('popo-archipelago-volumes')??'{}')
  for(const channel of Object.keys(volumes))if(Number.isFinite(saved?.[channel]))volumes[channel]=Math.max(0,Math.min(1,saved[channel]))
}catch{}
export const getVolume=channel=>volumes[channel]
export function setVolume(channel,level){
  if(!Object.hasOwn(volumes,channel)||!Number.isFinite(level))return
  volumes[channel]=Math.max(0,Math.min(1,level))
  const gain=channel==='music'?music:sfx
  if(gain)gain.gain.setTargetAtTime(volumes[channel],ctx.currentTime,.035)
  try{localStorage.setItem('popo-archipelago-volumes',JSON.stringify(volumes))}catch{}
  if(!enabled&&volumes[channel]>0)toggleSound()
  else unlockSound()
}
try{enabled=localStorage.getItem('popo-archipelago-sound')!=='off'}catch{}
export function soundEnabled(){return enabled}
function tone(output,pitch,at,duration,volume,wave='sine'){
  const oscillator=ctx.createOscillator(), envelope=ctx.createGain()
  oscillator.type=wave
  oscillator.frequency.value=440*2**((pitch-69)/12)
  envelope.gain.setValueAtTime(.0001,at)
  envelope.gain.exponentialRampToValueAtTime(volume,at+.014)
  envelope.gain.exponentialRampToValueAtTime(.0001,at+duration)
  oscillator.connect(envelope).connect(output)
  oscillator.start(at)
  oscillator.stop(at+duration)
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)unlockSound()
})

function schedule(){
  if(!started||!enabled||document.hidden||ctx?.state!=='running')return
  const score=area===-1?titleScore:area===-2?mapScore:area===-3?bossScore:scores[area]
  const beat=60/score.bpm,unit=beat/2
  if(next<ctx.currentTime)next=ctx.currentTime+.035
  while(next<ctx.currentTime+.24){
    const note=step%score.melody.length
    const root=score.root[Math.floor(note/4)]
    tone(music,score.melody[note],next,unit*.84,.048,'triangle')
    tone(music,score.melody[note]-12,next+.015,unit*.69,.026)
    if(note%4===0){
      tone(music,root,next,unit*1.3,.09,'triangle')
      for(const semitones of [12,19,24])tone(music,root+semitones,next+.017,unit*1.5,.018)
    }else if(note%4===2)tone(music,root+7,next,unit*.95,.06)
    next+=unit;step++
  }
}
export async function unlockSound(){
  if(!enabled)return
  const Audio=window.AudioContext??window.webkitAudioContext
  if(!Audio)return
  try{
    if(!ctx){
      ctx=new Audio()
      bus=ctx.createGain();music=ctx.createGain();sfx=ctx.createGain()
      music.connect(bus);sfx.connect(bus);bus.connect(ctx.destination)
      bus.gain.value=.65
      music.gain.value=volumes.music;sfx.gain.value=volumes.effects
    }
    if(ctx.state!=='running')await ctx.resume()
    if(!enabled)return
    if(!timer)timer=setInterval(schedule,90)
    schedule()
  }catch{}
}
export function toggleSound(){
  enabled=!enabled
  try{localStorage.setItem('popo-archipelago-sound',enabled?'on':'off')}catch{}
  if(ctx)bus.gain.setTargetAtTime(enabled?.65:0,ctx.currentTime,.035)
  if(enabled)unlockSound()
  return enabled
}
function playTrack(index){
  if(started&&area===index)return
  area=index;step=0;started=true
  if(ctx)next=ctx.currentTime+.035
  unlockSound()
  schedule()
}
export const playMusic=index=>playTrack(index%scores.length)
export const playMapMusic=()=>playTrack(-2)
export const playBossMusic=()=>playTrack(-3)
export function pauseMusic(){started=false}
export function playEffect(name){
  if(!enabled||ctx?.state!=='running')return
  ;(effects[name]??[]).forEach((pitch,index)=>{
    tone(sfx,pitch,ctx.currentTime+.008+index*.052,name==='clear'?.36:.17,.065,index?'sine':'triangle')
  })
}

export function playNote(pitch){
  if(enabled&&ctx?.state==='running')tone(sfx,pitch,ctx.currentTime+.01,.33,.13,'sine')
}

export const playTitleMusic=()=>playTrack(-1)
export function playDeparture(){
  if(!enabled||ctx?.state!=='running')return
  for(const [i,pitch] of [72,76,79,86,91].entries()){
    tone(sfx,pitch,ctx.currentTime+.02+i*.065,.2+i*.03,.085,i%2?'sine':'triangle')
  }
}
