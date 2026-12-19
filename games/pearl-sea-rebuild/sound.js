let context,master,music,timer,enabled=false,bar=0
const chords=[
  [45,52,55,59,60,64],[41,48,52,55,57,60],
  [43,50,53,57,58,62],[40,47,50,54,55,59],
  [38,45,48,52,53,57],[43,50,53,57,62,64],
  [48,55,59,62,64,67],[40,47,50,55,58,62]
]
function note(bus,midi,when,length,volume,wave='sine',attack=.04){
  const osc=context.createOscillator(),gain=context.createGain()
  osc.type=wave
  osc.frequency.value=440*2**((midi-69)/12)
  gain.gain.setValueAtTime(.0001,when)
  gain.gain.exponentialRampToValueAtTime(volume,when+attack)
  gain.gain.exponentialRampToValueAtTime(.0001,when+length)
  osc.connect(gain).connect(bus)
  osc.start(when)
  osc.stop(when+length)
}
function chord(){
  if(context.state!=='running'||document.hidden)return
  const notes=chords[bar++%chords.length],start=context.currentTime+.045
  note(music,notes[0],start,2.8,.12,'sine',.18)
  notes.slice(2).forEach((pitch,i)=>note(music,pitch,start+i*.014,3.1,.038,'sine',.55))
  const phrase=[notes[3]+12,notes[4]+12,notes[2]+12,notes[5]+12]
  phrase.forEach((pitch,i)=>{
    const when=start+[.32,.95,1.62,2.17][i]
    note(music,pitch,when,1,.029,'triangle')
    note(music,pitch,when+.25,.75,.008)
  })
}
export async function setSound(wanted){
  if(!wanted){
    if(!enabled)return false
    enabled=false
    clearInterval(timer)
    master.gain.setTargetAtTime(0,context.currentTime,.045)
    return false
  }
  if(enabled)return true
  const Audio=window.AudioContext??window.webkitAudioContext
  if(!Audio)return false
  try{
    if(!context){
      context=new Audio()
      master=context.createGain()
      music=context.createBiquadFilter()
      music.type='lowpass';music.frequency.value=1900
      music.connect(master).connect(context.destination)
    }
    await context.resume()
    if(enabled)return true
    enabled=true
    master.gain.setTargetAtTime(.62,context.currentTime,.045)
    chord()
    timer=setInterval(chord,2880)
    return true
  }catch{return false}
}
export function harvestSound(){
  if(!enabled||context.state!=='running')return
  const now=context.currentTime+.02
  ;[74,78,81,85,88].forEach((pitch,i)=>{
    note(master,pitch,now+i*.065,.65,.11,'sine',.018)
  })
}

function ready(){return enabled&&context&&context.state==='running'}
export function splashSound(){
  if(!ready())return
  const now=context.currentTime+.02
  ;[76,72,67].forEach((pitch,i)=>note(master,pitch,now+i*.07,.32,.06,'sine',.02))
}
export function implantSound(){
  if(!ready())return
  const now=context.currentTime+.02
  note(master,57,now,.28,.07,'triangle',.06)          // 貝が開く
  note(master,84,now+.34,.22,.1,'sine',.01)           // 核が入る ぽん
  note(master,64,now+.58,.34,.08,'triangle',.03)      // 閉じる
  note(master,88,now+.72,.5,.06,'sine',.02)           // きらり
}
export function cleanSound(){
  if(!ready())return
  const now=context.currentTime+.02
  ;[72,76,79,84,88].forEach((pitch,i)=>note(master,pitch,now+i*.06,.24,.055,'sine',.015))
}
export function rareSound(){
  if(!ready())return
  const now=context.currentTime+.02
  ;[76,81,85,88,93,97].forEach((pitch,i)=>note(master,pitch,now+i*.09,.8,.1,'sine',.02))
}
export function purchaseSound(){
  if(!enabled||context.state!=='running')return
  const now=context.currentTime+.02
  note(master,69,now,.23,.08,'triangle')
  note(master,76,now+.085,.43,.09,'sine')
}
