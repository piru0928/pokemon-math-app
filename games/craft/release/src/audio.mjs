const songs=[
  [0,4,7,12,11,7,9,4,5,9,12,14,12,9,7,2],
  [0,7,5,10,8,7,3,5,0,5,7,12,10,8,7,3]
]
const notes={hit:[2,0],staff:[9,14,19],roll:[3,10],find:[0,4,7,12],star:[0,5,9,12,19],heart:[12,9,5,7,12],bubble:[4,9,14,16,21],flower:[0,4,8,11,15],rainbow:[0,2,4,7,9,12,17],song:[0,2,7,9,12],boss:[0,3,7,15,19]}
export function soundEngine() {
  let ctx,music,effects,last=0,beat=0
  function note(step,start,length,gain,bus,type='triangle',base=261.63) {
    if(!ctx || ctx.state!=='running' || gain<=0)return
    const source=ctx.createOscillator(),envelope=ctx.createGain()
    source.type=type
    source.frequency.value=base*2**(step/12)
    envelope.gain.setValueAtTime(.0001,start)
    envelope.gain.exponentialRampToValueAtTime(gain,start+.024)
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length)
    source.connect(envelope)
    envelope.connect(bus)
    source.start(start)
    source.stop(start+length+.01)
  }
  return {
    start() {
      try {
        if(!ctx) {
          ctx=new AudioContext()
          music=ctx.createGain()
          effects=ctx.createGain()
          music.connect(ctx.destination)
          effects.connect(ctx.destination)
        }
        void ctx.resume().catch(()=>{})
      } catch {}
    },
    levels(m,e) {if(ctx){music.gain.value=m;effects.gain.value=e}},
    play(id,variant=0) {
      if(!ctx)return
      notes[id]?.forEach((n,i)=>note(n+variant*2,ctx.currentTime+i*.071,.2,.15,effects,id==='hit'?'triangle':'sine',id==='hit'?110:392))
    },
    attack(kind) {
      if(!ctx)return
      const sounds={
        beam:{type:'sawtooth',base:130,steps:[0,7,12,19],gap:.10,len:.34},
        fire:{type:'triangle',base:105,steps:[12,7,3,0],gap:.08,len:.24},
        lightning:{type:'square',base:255,steps:[15,3,14,1],gap:.043,len:.10},
        impact:{type:'sine',base:82,steps:[12,5,0],gap:.05,len:.22},
        charge:{type:'sine',base:330,steps:[0,5,7],gap:.10,len:.14}
      }
      const cue=sounds[kind]
      cue.steps.forEach((n,i)=>note(n,ctx.currentTime+i*cue.gap,cue.len,.09,effects,cue.type,cue.base))
    },
    tick(active,boss) {
      if(!active||!ctx||ctx.state!=='running'||ctx.currentTime<last)return
      const phrase=songs[boss?1:0], now=ctx.currentTime, n=beat++%phrase.length
      last=now+(boss?.22:.32)
      note(phrase[n],now,.38,.105,music)
      if(n%2===0)note([0,5,9,7][Math.floor(n/4)]-19,now,.5,.12,music,'sine')
      if(n%4===0)note(phrase[n]+7,now+.14,.45,.055,music,'sine')
    }
  }
}
