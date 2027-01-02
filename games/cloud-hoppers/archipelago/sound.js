// そよかぜポポ sound: all music and effects are original, synthesized with
// Web Audio. Bright marimba / flute / strings / light drums, bouncy march
// feel. The quick-draw (iaido) effects keep their original plain tones.
const M=0,m=1 // chord quality: major / minor
// chords: [rootMidi, quality] one per bar (8 eighth notes). melody: eighth
// notes, 0 = rest. style: march | waltz | calm | drive | tense
const scores=[
  {bpm:132,swing:.08,style:'march',chords:[[48,M],[53,M],[55,M],[48,M],[45,m],[53,M],[55,M],[48,M]],
   melody:[72,0,76,79,81,0,79,76,77,0,81,84,81,0,77,74,76,0,79,84,83,0,79,76,74,76,77,79,81,0,79,0]},
  {bpm:104,swing:.12,style:'calm',chords:[[45,m],[41,M],[48,M],[43,M],[45,m],[41,M],[52,M],[45,m]],
   melody:[76,0,0,79,81,0,79,0,77,0,0,76,74,0,72,0,76,0,0,79,84,0,81,79,76,0,74,0,72,0,0,0]},
  {bpm:118,swing:.1,style:'march',chords:[[41,M],[46,M],[48,M],[41,M],[43,m],[46,M],[48,M],[41,M]],
   melody:[77,0,81,84,82,0,81,77,79,0,82,86,84,0,82,79,81,0,84,89,88,0,84,81,79,81,82,84,81,0,77,0]},
  {bpm:144,swing:.04,style:'drive',chords:[[50,m],[46,M],[53,M],[57,M],[50,m],[46,M],[55,m],[57,M]],
   melody:[74,74,0,77,81,0,79,77,74,74,0,77,79,0,81,0,82,0,81,79,77,0,74,77,81,0,86,84,81,0,79,0]},
  {bpm:126,swing:.08,style:'march',chords:[[43,M],[48,M],[50,M],[43,M],[40,m],[48,M],[50,M],[43,M]],
   melody:[79,0,83,86,88,0,86,83,84,0,88,91,88,0,84,81,83,0,86,91,90,0,86,83,81,83,84,86,83,0,79,0]}
]
const titleScore={bpm:138,swing:.08,style:'march',chords:[[48,M],[53,M],[55,M],[48,M],[45,m],[50,m],[55,M],[48,M]],
  melody:[72,76,79,84,81,0,79,76,77,81,84,89,88,0,84,81,79,83,86,91,88,0,86,83,84,81,79,76,72,0,76,0,
          81,84,88,93,91,0,88,84,86,89,91,96,93,0,89,86,88,84,81,79,76,79,72,0,0,0,0,0,0,0,0]}
const mapScore={bpm:112,swing:.14,style:'waltz',chords:[[48,M],[45,m],[53,M],[55,M],[48,M],[45,m],[50,m],[55,M]],
  melody:[72,0,0,76,0,0,79,0,0,76,0,0,77,0,0,81,0,0,79,0,0,74,0,0,72,0,0,76,0,0,74,0,0,71,0,0]}
const bossScore={bpm:152,swing:.02,style:'tense',chords:[[45,m],[45,m],[41,M],[40,M],[45,m],[45,m],[43,M],[40,M]],
  melody:[69,0,69,72,76,0,75,72,69,0,69,72,74,0,72,71,69,0,69,72,76,0,79,76,80,0,79,76,74,72,71,0]}
const menuScore={bpm:124,swing:.1,style:'march',chords:[[53,M],[48,M],[50,m],[55,M],[53,M],[48,M],[55,M],[53,M]],
  melody:[77,0,81,84,81,0,77,74,72,0,76,79,81,0,79,76,74,0,77,82,81,0,77,74,76,79,81,84,89,0,84,0]}
const gourmetScore={bpm:156,swing:.06,style:'drive',chords:[[48,M],[55,M],[53,M],[55,M],[48,M],[55,M],[53,M],[55,M]],
  melody:[79,81,84,81,79,76,79,81,84,86,88,86,84,81,84,86,88,86,84,81,79,81,84,81,79,76,74,76,72,0,79,0]}
const bomberScore={bpm:140,swing:.04,style:'tense',chords:[[50,m],[50,m],[46,M],[48,M],[50,m],[50,m],[51,M],[57,M]],
  melody:[74,0,74,77,74,0,81,79,74,0,74,77,79,0,77,74,75,0,75,79,82,0,79,75,81,0,79,77,74,0,69,0]}

// Legacy plain-tone effects. quickCue / quickSlash / clear are the iaido
// (quick-draw) sounds and stay exactly as they were.
const legacyEffects={
  quickCue:[91,98],quickSlash:[81,72,60,84],clear:[72,76,79,84,88]
}
let ctx,bus,music,sfx,noiseBuf,timer,next=0,step=0,area=0,started=false
let enabled=true
const volumes={music:1,effects:1}
try{
  const saved=JSON.parse(localStorage.getItem('popo-archipelago-volumes')??'{}')
  for(const channel of Object.keys(volumes))if(Number.isFinite(saved?.[channel]))volumes[channel]=Math.max(0,Math.min(1,saved[channel]))
}catch{}
// 共通の音設定（トップで決めた一括の音オン/オフ。旧形式 {bgm, se} も読み替える）。
// このゲームの音量に重ねて効かせる
const commonGate={bgm:true,se:true}
try{const c=JSON.parse(localStorage.getItem('common_audio_v1')??'null');if(c){if(typeof c.on==='boolean'){commonGate.bgm=c.on;commonGate.se=c.on}else{commonGate.bgm=c.bgm!==false;commonGate.se=c.se!==false}}}catch{}
const effVolume=channel=>volumes[channel]*((channel==='music'?commonGate.bgm:commonGate.se)?1:0)
export const getVolume=channel=>volumes[channel]
export function setVolume(channel,level){
  if(!Object.hasOwn(volumes,channel)||!Number.isFinite(level))return
  volumes[channel]=Math.max(0,Math.min(1,level))
  const gain=channel==='music'?music:sfx
  if(gain)gain.gain.setTargetAtTime(effVolume(channel),ctx.currentTime,.035)
  try{localStorage.setItem('popo-archipelago-volumes',JSON.stringify(volumes))}catch{}
  if(!enabled&&volumes[channel]>0)toggleSound()
  else unlockSound()
}
try{enabled=localStorage.getItem('popo-archipelago-sound')!=='off'}catch{}
export function soundEnabled(){return enabled}
const freq=pitch=>440*2**((pitch-69)/12)
function tone(output,pitch,at,duration,volume,wave='sine'){
  const oscillator=ctx.createOscillator(), envelope=ctx.createGain()
  oscillator.type=wave
  oscillator.frequency.value=freq(pitch)
  envelope.gain.setValueAtTime(.0001,at)
  envelope.gain.exponentialRampToValueAtTime(volume,at+.014)
  envelope.gain.exponentialRampToValueAtTime(.0001,at+duration)
  oscillator.connect(envelope).connect(output)
  oscillator.start(at)
  oscillator.stop(at+duration)
}
// --- instruments -----------------------------------------------------------
function marimba(output,pitch,at,volume=.09,duration=.34){
  tone(output,pitch,at,duration,volume,'sine')
  tone(output,pitch+12,at,duration*.4,volume*.32,'sine')
  tone(output,pitch+19,at,duration*.18,volume*.1,'triangle')
}
function flute(output,pitch,at,duration,volume=.05){
  const osc=ctx.createOscillator(),gain=ctx.createGain(),lfo=ctx.createOscillator(),lfoGain=ctx.createGain()
  osc.type='sine';osc.frequency.value=freq(pitch)
  lfo.frequency.value=5.4;lfoGain.gain.setValueAtTime(0,at)
  lfoGain.gain.linearRampToValueAtTime(freq(pitch)*.006,at+Math.min(.18,duration*.5))
  lfo.connect(lfoGain).connect(osc.frequency)
  gain.gain.setValueAtTime(.0001,at)
  gain.gain.exponentialRampToValueAtTime(volume,at+.045)
  gain.gain.setValueAtTime(volume,at+Math.max(.05,duration-.07))
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
  osc.connect(gain).connect(output)
  osc.start(at);osc.stop(at+duration+.02);lfo.start(at);lfo.stop(at+duration+.02)
}
function strings(output,pitches,at,duration,volume=.02){
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass';filter.frequency.value=2100;filter.Q.value=.4
  const gain=ctx.createGain()
  gain.gain.setValueAtTime(.0001,at)
  gain.gain.exponentialRampToValueAtTime(volume,at+duration*.3)
  gain.gain.setValueAtTime(volume,at+duration*.72)
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
  filter.connect(gain).connect(output)
  for(const pitch of pitches)for(const detune of[-6,6]){
    const osc=ctx.createOscillator()
    osc.type='sawtooth';osc.frequency.value=freq(pitch);osc.detune.value=detune
    osc.connect(filter);osc.start(at);osc.stop(at+duration+.02)
  }
}
function bass(output,pitch,at,duration,volume=.11){
  tone(output,pitch,at,duration,volume,'triangle')
  tone(output,pitch-12,at,duration*.8,volume*.5,'sine')
}
function noise(output,at,duration,volume,filterType,filterFreq){
  const src=ctx.createBufferSource();src.buffer=noiseBuf;src.loop=true
  const filter=ctx.createBiquadFilter();filter.type=filterType;filter.frequency.value=filterFreq
  const gain=ctx.createGain()
  gain.gain.setValueAtTime(volume,at)
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
  src.connect(filter).connect(gain).connect(output)
  src.start(at,Math.random());src.stop(at+duration+.02)
}
function kick(at,volume=.16){
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type='sine'
  osc.frequency.setValueAtTime(150,at)
  osc.frequency.exponentialRampToValueAtTime(52,at+.11)
  gain.gain.setValueAtTime(volume,at)
  gain.gain.exponentialRampToValueAtTime(.0001,at+.16)
  osc.connect(gain).connect(music);osc.start(at);osc.stop(at+.18)
}
const hat=(at,volume=.028)=>noise(music,at,.045,volume,'highpass',6500)
const clap=(at,volume=.05)=>{noise(music,at,.09,volume,'bandpass',1700);noise(music,at+.018,.07,volume*.7,'bandpass',1900)}
const snare=(at,volume=.055)=>noise(music,at,.11,volume,'bandpass',1900)
// --- scheduler -------------------------------------------------------------
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)unlockSound()
})
function scoreFor(){
  return area===-1?titleScore:area===-2?mapScore:area===-3?bossScore
    :area===-4?menuScore:area===-5?gourmetScore:area===-6?bomberScore:scores[area]
}
function schedule(){
  if(!started||!enabled||document.hidden||ctx?.state!=='running')return
  const score=scoreFor()
  const unit=60/score.bpm/2
  if(next<ctx.currentTime)next=ctx.currentTime+.035
  while(next<ctx.currentTime+.28){
    const at=next+(step%2?unit*score.swing:0)
    const bar=Math.floor(step/8)%score.chords.length
    const [root,quality]=score.chords[bar]
    const third=quality===m?15:16
    const inBar=step%8
    const note=score.melody[step%score.melody.length]
    if(note){
      marimba(music,note,at,score.style==='calm'?.07:.085)
      if(inBar%2===0)flute(music,note,at,unit*1.7,score.style==='calm'?.045:.03)
    }
    if(inBar===0){
      strings(music,[root+12,root+third,root+19],at,unit*8,score.style==='calm'?.026:.017)
      bass(music,root,at,unit*1.8)
      if(score.style!=='calm'&&score.style!=='waltz')kick(at)
    }
    if(score.style==='waltz'){
      if(inBar===2||inBar===4){bass(music,root+7,at,unit*1.4,.07);marimba(music,root+third,at,.035);marimba(music,root+19,at,.035)}
      if(inBar===6)bass(music,root+7,at,unit*1.4,.07)
    }else if(score.style==='calm'){
      if(inBar===4)bass(music,root+7,at,unit*2,.08)
      if(inBar===2||inBar===6)marimba(music,root+19,at,.03,.5)
    }else{
      if(inBar===2||inBar===6){
        bass(music,root+7,at,unit*1.2,.09)
        marimba(music,root+third,at,.04);marimba(music,root+19,at,.04);marimba(music,root+24,at,.03)
        if(score.style==='march')clap(at,.038);else snare(at)
      }
      if(inBar===4){bass(music,root,at,unit*1.2,.1);kick(at,.13)}
      if(step%2===1)hat(at,score.style==='drive'||score.style==='tense'?.04:.026)
      if((score.style==='drive'||score.style==='tense')&&inBar===7)snare(at,.035)
    }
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
      const comp=ctx.createDynamicsCompressor()
      comp.threshold.value=-16;comp.knee.value=22;comp.ratio.value=6
      comp.attack.value=.004;comp.release.value=.18
      music.connect(bus);sfx.connect(bus);bus.connect(comp).connect(ctx.destination)
      bus.gain.value=.8
      music.gain.value=effVolume('music');sfx.gain.value=effVolume('effects')
      noiseBuf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const data=noiseBuf.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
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
  if(ctx)bus.gain.setTargetAtTime(enabled?.8:0,ctx.currentTime,.035)
  if(enabled)unlockSound()
  return enabled
}
function playTrack(index){
  if(started&&area===index)return
  area=index;step=0;started=true
  if(ctx){next=ctx.currentTime+.035
    if(music){music.gain.cancelScheduledValues(ctx.currentTime)
      music.gain.setTargetAtTime(effVolume('music'),ctx.currentTime,.03)}}
  unlockSound()
  schedule()
}
// 現在鳴っているBGMの状態（検証用）。started=false なら無音。
export const musicState=()=>({started,area})
export const playMusic=index=>playTrack(index%scores.length)
export const playMapMusic=()=>playTrack(-2)
export const playBossMusic=()=>playTrack(-3)
export const playMiniMusic=kind=>playTrack(kind==='gourmet'?-5:kind==='bomber'?-6:-4)
export function pauseMusic(){
  started=false
  // 先読みで予約済みの音も含めて確実に止める（他BGMとの重なり防止）
  if(ctx&&music){music.gain.cancelScheduledValues(ctx.currentTime)
    music.gain.setTargetAtTime(0,ctx.currentTime,.02)}
}
// --- effects ---------------------------------------------------------------
function sweep(from,to,at,duration,volume,wave='sine'){
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type=wave
  osc.frequency.setValueAtTime(freq(from),at)
  osc.frequency.exponentialRampToValueAtTime(freq(to),at+duration)
  gain.gain.setValueAtTime(.0001,at)
  gain.gain.exponentialRampToValueAtTime(volume,at+.02)
  gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
  osc.connect(gain).connect(sfx);osc.start(at);osc.stop(at+duration+.02)
}
function arp(pitches,at,gap=.07,volume=.085){
  pitches.forEach((pitch,i)=>marimba(sfx,pitch,at+i*gap,volume,.42))
}
const effectVoices={
  select:t=>marimba(sfx,88,t,.07,.22),
  back:t=>marimba(sfx,76,t,.06,.22),
  start:t=>arp([72,76,79,84],t,.06,.09),
  jump:t=>sweep(64,84,t,.22,.09,'triangle'),
  float:t=>{sweep(72,83,t,.3,.06);noise(sfx,t,.22,.02,'bandpass',1200)},
  inhale:t=>{sweep(88,64,t,.34,.07);noise(sfx,t,.34,.045,'bandpass',900)},
  spit:t=>{sweep(67,91,t,.18,.1,'triangle');noise(sfx,t,.12,.04,'highpass',2000)},
  wind:t=>{noise(sfx,t,.4,.06,'bandpass',700);sweep(62,81,t,.36,.05)},
  spin:t=>{sweep(72,96,t,.32,.07);noise(sfx,t,.32,.05,'bandpass',1500)},
  bounce:t=>sweep(55,79,t,.24,.1,'triangle'),
  coin:t=>{marimba(sfx,88,t,.09,.3);marimba(sfx,95,t+.07,.08,.42)},
  seed:t=>arp([79,84,91],t,.055,.08),
  eat:t=>{marimba(sfx,84,t,.1,.2);marimba(sfx,91,t+.06,.09,.3);noise(sfx,t,.08,.03,'bandpass',800)},
  combo:t=>arp([84,88,91,96],t,.045,.08),
  balloon:t=>arp([76,84,88,96],t,.05,.085),
  dash:t=>{noise(sfx,t,.28,.07,'bandpass',1100);sweep(67,88,t,.24,.05)},
  bump:t=>{tone(sfx,48,t,.16,.12,'triangle');noise(sfx,t,.1,.05,'lowpass',500)},
  fall:t=>sweep(84,55,t,.42,.08,'triangle'),
  hit:t=>{noise(sfx,t,.12,.07,'bandpass',1600);marimba(sfx,79,t,.08,.25)},
  hurt:t=>{sweep(72,58,t,.3,.09,'triangle');marimba(sfx,55,t,.07,.3)},
  guard:t=>{tone(sfx,65,t,.2,.09,'triangle');tone(sfx,77,t+.03,.24,.06)},
  warn:t=>{marimba(sfx,74,t,.09,.25);marimba(sfx,74,t+.14,.09,.25)},
  change:t=>arp([72,79,84,91],t,.06,.09),
  rescue:t=>arp([72,76,79,84,88],t,.07,.09),
  save:t=>arp([76,84,88],t,.08,.07),
  count:t=>{tone(sfx,86,t,.16,.11,'square');tone(sfx,86,t,.16,.05,'sine')},
  go:t=>{
    // starter pistol: sharp crack, body thump and a short echo tail
    noise(sfx,t,.05,.34,'highpass',1800)
    noise(sfx,t,.16,.3,'bandpass',950)
    noise(sfx,t+.02,.34,.12,'lowpass',700)
    sweep(66,40,t,.22,.16,'triangle')
    noise(sfx,t+.19,.22,.05,'bandpass',1100)
    noise(sfx,t+.38,.3,.028,'bandpass',900)
    arp([79,84,88],t+.03,.05,.07)
  },
  shock:t=>{
    for(let i=0;i<7;i++)noise(sfx,t+i*.085,.07,.1,'highpass',2600)
    sweep(95,72,t,.55,.07,'sawtooth')
    sweep(88,64,t+.12,.45,.05,'square')
  },
  crackle:t=>{noise(sfx,t,.05,.035,'highpass',3200);noise(sfx,t+.07,.04,.028,'highpass',3800)},
  fanfare:t=>{
    arp([72,76,79,84],t,.09,.1)
    arp([76,79,84,88],t+.36,.09,.1)
    flute(sfx,96,t+.72,.85,.06);flute(sfx,91,t+.72,.85,.04)
    marimba(sfx,84,t+.72,.1,.9);marimba(sfx,79,t+.72,.08,.9)
    noise(sfx,t+.72,.5,.025,'highpass',6000)
  },
  bomberReturn:t=>{sweep(67,84,t,.14,.09,'triangle');marimba(sfx,88,t+.1,.07,.25)},
  bomberJust:t=>{arp([84,91,96],t,.04,.09);noise(sfx,t,.16,.04,'highpass',5000)},
  bomberBlast:t=>{
    noise(sfx,t,.55,.16,'lowpass',900);noise(sfx,t,.3,.1,'bandpass',300)
    sweep(60,36,t,.5,.14,'triangle')
  }
}
export function playEffect(name){
  if(!enabled||ctx?.state!=='running')return
  const t=ctx.currentTime+.008
  if(effectVoices[name]){effectVoices[name](t);return}
  ;(legacyEffects[name]??[]).forEach((pitch,index)=>{
    tone(sfx,pitch,t+index*.052,name==='clear'?.36:.17,.065,index?'sine':'triangle')
  })
}
export function playNote(pitch){
  if(enabled&&ctx?.state==='running')marimba(sfx,pitch,ctx.currentTime+.01,.13,.6)
}
export const playTitleMusic=()=>playTrack(-1)
export function playDeparture(){
  if(!enabled||ctx?.state!=='running')return
  const t=ctx.currentTime+.02
  arp([72,76,79,84,88,91],t,.07,.09)
  flute(sfx,96,t+.42,.6,.05)
  noise(sfx,t,.5,.02,'bandpass',1000)
}
