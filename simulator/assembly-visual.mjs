const components=[
  {name:'電源モジュール',className:'power-module'},
  {name:'配線・締結部',className:'wire-module'},
  {name:'冷却ユニット',className:'cooler-module'},
  {name:'筐体カバー',className:'cover-module'}
]

export function makeChassis(work,{fitted=-1,selected=-1,scanning=false}={}){
  const picture=document.createElement('figure')
  picture.className='assembly-picture'+(scanning?' scanning':'')
  picture.setAttribute('aria-label','1台目の機体構成')
  const base=document.createElement('div')
  base.className='assembly-base'
  picture.append(base)
  for(const [id,component] of components.entries()){
    const part=document.createElement('div')
    const installed=work.find(item=>item.id===id)
    part.className='assembly-part '+component.className
    if(installed)part.classList.add('installed')
    if(fitted===id)part.classList.add('fitted')
    if(selected===id)part.classList.add('selected')
    part.dataset.part=String(id)
    part.textContent=component.name
    picture.append(part)
  }
  return picture
}

export function tuneSlider({slider,output,readout,target,tolerance,sound}){
  const lower=target-tolerance,upper=target+tolerance
  const percent=value=>100*(value-Number(slider.min))/(Number(slider.max)-Number(slider.min))
  slider.style.setProperty('--safe-start',percent(lower)+'%')
  slider.style.setProperty('--safe-end',percent(upper)+'%')
  let previousZone=false
  let previousSnap=false
  function update(commit=false,initial=false){
    const value=Number(slider.value)
    const inZone=value>=lower&&value<=upper
    const snapped=Math.abs(value-target)<=1
    if(commit&&snapped)slider.value=String(target)
    output.textContent=slider.value
    readout.textContent=snapped?'中心に合いました':inZone?'適正レンジ内':'適正レンジ外'
    readout.classList.toggle('good',inZone)
    slider.classList.toggle('in-zone',inZone)
    slider.classList.toggle('snapped',snapped)
    if(!initial&&((inZone&&!previousZone)||(snapped&&!previousSnap)))sound.play('snap')
    previousZone=inZone;previousSnap=snapped
  }
  slider.addEventListener('pointerdown',sound.unlock)
  slider.addEventListener('keydown',sound.unlock)
  slider.addEventListener('input',()=>update())
  slider.addEventListener('change',()=>update(true))
  update(false,true)
}
