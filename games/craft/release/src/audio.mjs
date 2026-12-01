// Original themes arranged for plucked strings, a soft lead, and a low pedal.
const field={
  step:.23,
  melody:[7,null,9,11,12,null,11,9,4,null,7,9,11,null,7,null,
    5,null,9,12,14,null,12,9,7,5,4,2,0,null,null,null],
  chords:[[0,4,7,11],[-3,0,4,7],[-7,-3,0,4],[-5,-1,2,5]]
}
const battle={
  step:.16,
  melody:[7,7,10,12,14,null,12,10,8,8,12,15,17,null,15,12,
    14,14,12,10,7,5,3,5,7,null,10,9,5,2,7,null],
  chords:[[0,3,7,10],[-4,0,3,7],[-2,2,5,9],[-5,-1,2,5]]
}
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
export function soundEngine() {
  let ctx,music,effects,last=0,beat=0,theme,levels=[.4,.7],pending=null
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
          last=0
        }
        if(ctx.state==='running')return Promise.resolve()
        pending??=Promise.resolve(ctx.resume()).catch(()=>{}).finally(()=>{pending=null})
        return pending
      } catch {return Promise.resolve()}
    },
    levels(m,e) {levels=[m,e];if(ctx){music.gain.value=m;effects.gain.value=e}},
    play,
    attack:play,
    tick(active,boss) {
      if(!active||!ctx||ctx.state!=='running')return
      const score=boss?battle:field,now=ctx.currentTime
      if(theme!==score||last<now-.45){if(theme!==score)beat=0;theme=score;last=now}
      while(last<now+.08){
        const n=beat++%score.melody.length,lead=score.melody[n],chord=score.chords[Math.floor(n/8)]
        const start=Math.max(now,last)
        if(lead!=null){
          note(lead,start,boss?.29:.49,.10,music,'triangle')
          note(lead+12,start+.013,.16,.023,music,'sine')
        }
        note(chord[[0,2,1,3][n%4]]+5,start,.31,.044,music,'sine')
        if(n%4===0)note(chord[0]-12,start,.61,.12,music,'triangle')
        if(n%8===0)for(const tone of chord)note(tone-5,start,.94,.034,music,'sine')
        last+=score.step
      }
    }
  }
}
