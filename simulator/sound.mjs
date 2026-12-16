const patterns={
  story:[['sine',262,0,.38,.022],['sine',392,.12,.5,.018],['triangle',523,.22,.43,.009]],
  snap:[['triangle',750,0,.045,.036]],
  fitted:[['sine',440,0,.10,.035],['triangle',660,.075,.14,.027]],
  pass:[['sine',784,0,.15,.037]],
  fail:[['sine',262,0,.15,.031],['sine',196,.095,.17,.022]],
  complete:[['sine',392,0,.28,.022],['sine',494,.07,.25,.025],['triangle',587,.13,.30,.026],['sine',784,.19,.32,.021]]
}

export function mountSound(button,{read,save}){
  let enabled=read('se-enabled',true)!==false
  let context,volume
  const Audio=globalThis.AudioContext??globalThis.webkitAudioContext
  function show(){
    button.textContent=enabled?'SE ON':'SE OFF'
    button.setAttribute('aria-pressed',String(enabled))
  }
  function unlock(){
    if(!enabled||!Audio)return
    try{
      if(!context){
        context=new Audio()
        volume=context.createGain()
        volume.gain.value=.7
        volume.connect(context.destination)
      }
      if(context.state==='suspended')context.resume().catch(()=>{})
    }catch{}
  }
  function play(name){
    if(!enabled||context?.state!=='running')return
    for(const [type,pitch,offset,length,level] of patterns[name]){
      const at=context.currentTime+offset
      const tone=context.createOscillator(),gain=context.createGain()
      tone.type=type;tone.frequency.value=pitch
      gain.gain.setValueAtTime(.0001,at)
      gain.gain.exponentialRampToValueAtTime(level,at+.008)
      gain.gain.exponentialRampToValueAtTime(.0001,at+length)
      tone.connect(gain);gain.connect(volume)
      tone.start(at);tone.stop(at+length+.005)
      tone.onended=()=>{tone.disconnect();gain.disconnect()}
    }
  }
  button.onclick=()=>{
    enabled=!enabled
    save('se-enabled',enabled)
    if(volume)volume.gain.value=enabled?.7:0
    if(enabled)unlock()
    show()
  }
  show()
  return {unlock,play}
}
