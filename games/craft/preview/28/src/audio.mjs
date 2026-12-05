const cues={
  hit:[110,'triangle',[7,0,-8],.044,.13],staff:[392,'sine',[0,5,12],.048,.21],
  roll:[190,'triangle',[8,3,-3],.035,.11],find:[392,'sine',[0,4,7,12],.07,.31],
  star:[392,'sine',[0,5,9,12,19],.07,.24],heart:[392,'sine',[12,9,5,7,12],.07,.24],
  bubble:[440,'sine',[4,9,14,16,21],.05,.24],flower:[392,'sine',[0,4,8,11,15],.07,.23],
  rainbow:[392,'sine',[0,2,4,7,9,12,17],.06,.25],song:[392,'sine',[0,2,7,9,12],.08,.24],
  boss:[392,'triangle',[0,4,7,12,16,19],.09,.38],warn:[440,'triangle',[0,5],.096,.14],
  beam:[130,'sawtooth',[0,7,12,19],.10,.34],fire:[105,'triangle',[12,7,3,0],.08,.24],
  lightning:[255,'square',[15,3,14,1],.043,.10],impact:[82,'sine',[12,5,0],.05,.22],
  charge:[330,'sine',[0,5,7],.10,.14]
}
export function soundEngine(tracks) {
  let ctx,music,effects,channels=[],theme=-1,levels=[.4,.7],pending=null
  function note(step,start,length,gain,bus,type='triangle',base=261.63) {
    if(!ctx||ctx.state!=='running')return
    const source=ctx.createOscillator(),envelope=ctx.createGain()
    source.type=type
    source.frequency.value=base*2**(step/12)
    envelope.gain.setValueAtTime(.0001,start)
    envelope.gain.exponentialRampToValueAtTime(gain,start+.012)
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length)
    source.connect(envelope).connect(bus)
    source.start(start)
    source.stop(start+length+.01)
  }
  function play(id,variant=0){
    if(!ctx||!cues[id])return
    const [base,type,steps,gap,length]=cues[id]
    steps.forEach((n,i)=>note(n+variant*2,ctx.currentTime+i*gap,length,type==='square'||type==='sawtooth'?.043:.15,effects,type,base))
  }
  function wake(){
    for(const track of tracks)if(track.paused&&track.getAttribute('src'))void track.play().catch(()=>{})
  }
  return {
    start() {
      try {
        const Audio=globalThis.AudioContext??globalThis.webkitAudioContext
        if(!Audio)return Promise.resolve()
        if(!ctx||ctx.state==='closed'){
          ctx=new Audio()
          music=ctx.createGain()
          effects=ctx.createGain()
          const mix=ctx.createDynamicsCompressor()
          music.connect(mix);effects.connect(mix);mix.connect(ctx.destination)
          music.gain.value=levels[0];effects.gain.value=levels[1]
          channels=tracks.map(track=>{
            const gain=ctx.createGain()
            gain.gain.value=0
            ctx.createMediaElementSource(track).connect(gain).connect(music)
            return gain
          })
        }
        wake()
        if(ctx.state==='running')return Promise.resolve()
        pending??=Promise.resolve(ctx.resume()).catch(()=>{}).finally(()=>{pending=null})
        return pending
      } catch {return Promise.resolve()}
    },
    levels(m,e) {levels=[m,e];if(ctx){music.gain.value=m;effects.gain.value=e}},
    play,
    pitch(index,bell=false){
      if(!ctx||index<0||index>2)return
      const t=ctx.currentTime, step=[0,4,7][index]
      note(step,t,bell?.47:.29,.22,effects,'sine',bell?392:523.25)
      note(step+(bell?19:12),t,.16,.07,effects,'sine',bell?392:523.25)
    },
    attack:play,
    tick(active,boss,island=0,main=false) {
      const channel=boss?1:0
      const name=main?(boss?'boss-':'island-')+island:boss?'guardians':'isles'
      const next=active?name:''
      if(!ctx||theme===next)return
      theme=next
      if(active){
        const config=tracks[0].dataset
        const url=JSON.parse(config.scoreAssets||'{}')[name]??config.scoreRoot+name+'.mp3'
        if(tracks[channel].getAttribute('src')!==url)tracks[channel].src=url
        wake()
      }
      for(const [i,gain] of channels.entries())gain.gain.setTargetAtTime(active&&i===channel?1:0,ctx.currentTime,.19)
    }
  }
}
