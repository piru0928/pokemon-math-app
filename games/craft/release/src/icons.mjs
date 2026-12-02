// Game controls use vector illustrations so glyph availability never changes their meaning.
const outline='#294b43'
const draw=(body,label='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" ${label?'role="img" aria-label="'+label+'"':'aria-hidden="true"'} fill="none" stroke="${outline}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
const swordPalettes=[
  ['#c99659','#76563c'],['#a3a5a0','#777d78'],['#d9e5e7','#718e9c'],
  ['#ffe38b','#bd8b2d'],['#9ee9f1','#389aaf'],['#e3beff','#976dc6']
]
const blades=[
  'M7 22 20 6l5-1-1 5L11 25Z','M7 22l5-7 4-2 4-7 6-1-1 6L12 25Z',
  'M7 23 23 4l5 0-1 5-16 17Z','M7 22l9-11 2-5 8-2 0 8-5 2-10 12Z',
  'M7 23 19 8l8-5 0 9-15 14Z','M6 23l8-9 1-5 7-2 5-4v8l-5 4-10 12Z'
]
function sword(rank) {
  const [edge,side]=swordPalettes[rank]
  return `<path d="${blades[rank]}" fill="${edge}"/><path d="m10 23 14-16" stroke="${side}"/><path d="m5 21 7 6" stroke="#9a693a" stroke-width="3"/><path d="m8 25-4 5" stroke="#704e38" stroke-width="3"/>`
}
function wand(rank) {
  const [edge,side]=swordPalettes[rank]
  return `<path d="M7 27 23 11" stroke="#6d4c62" stroke-width="4"/><path d="M7 27 23 11" stroke="#bd91b1"/><path d="m23 3 4 4-1 5-5 2-4-4 2-5Z" fill="${edge}" stroke="${side}"/><path d="M12 5v6m-3-3h6m13 9v4m-2-2h4" stroke="#a263be"/>`
}
const skillShapes=[
  '<path d="m16 3 3.6 7.6 8.4 1.2-6 6 1.4 8.5-7.4-4-7.4 4L10 17.8l-6-6 8.4-1.2Z" fill="#ffcc62"/><path d="M4 22v5m-2-2h5m22-21v5m-2-2h4" stroke="#996ca7"/>',
  '<path d="M16 25 6 15C.5 9 9 3 16 10c7-7 15.5-1 10 5Z" fill="#f393b0"/><path d="M7 13c-1-3 1-4 3-4" stroke="#fff0dc"/>',
  '<circle cx="13" cy="19" r="8" fill="#a9ddf1"/><circle cx="23" cy="9" r="5" fill="#e9c5f6"/><path d="M9 16q1-3 4-3" stroke="#fffdf4" stroke-width="2"/>',
  '<path d="M16 28V19q-5 0-8-4m8 6q4-1 8-5" stroke="#65945d" stroke-width="2.2"/><path d="M16 7c-6-8-11 2-5 5-6 6 2 10 5 4 4 6 12 1 5-4 7-4 1-12-5-5Z" fill="#ed9bbe"/><circle cx="16" cy="11" r="2.8" fill="#ffe080"/>',
  '<path d="M4 22a12 12 0 0 1 24 0" stroke="#e782ad" stroke-width="4"/><path d="M8 22a8 8 0 0 1 16 0" stroke="#e9ad5e" stroke-width="3"/><path d="M11 22a5 5 0 0 1 10 0" stroke="#7ebcae" stroke-width="2.5"/><circle cx="4" cy="23" r="3" fill="#fff4dc"/><circle cx="28" cy="23" r="3" fill="#fff4dc"/>'
]
const controlShapes={
  shop:'<path d="M9 11h14l4 15H5ZM12 11V8a4 4 0 0 1 8 0v3" fill="#f2cf8c"/><circle cx="16" cy="19" r="3" fill="#fff2c5"/>',
  journal:'<path d="M8 4h17v24H8a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z" fill="#c99879"/><path d="M11 4v24m4-17h6m-6 5h6"/>',
  settings:'<path d="m13 4 6 0 1 4 4-1 3 5-3 3 3 4-3 5-4-1-1 4h-6l-1-4-4 1-3-5 3-4-3-3 3-5 4 1Z" fill="#a9c8ac"/><circle cx="16" cy="15" r="4" fill="#fff4d3"/>',
  switch:'<path d="M5 11h21l-5-5M27 21H6l5 5" stroke-width="3" stroke="#477d63"/>',
  magic:'<path d="M4 25 10 19m1 9 6-6M3 17l8-5" stroke="#976ca8" stroke-width="2"/><circle cx="21" cy="12" r="8" fill="#e7b8fb"/><path d="M21 8v8m-4-4h8" stroke="#755086"/>',
  palette:'<rect x="6" y="5" width="20" height="22" rx="3" fill="#d9d0e8"/><path d="M11 11h10m-10 5h10m-10 5h6" stroke="#72568a"/>',
  travel:'<path d="M4 21h24l-5 6H9Z" fill="#bf8b5e"/><path d="M16 3v18m0-16-8 12h8m2-11 6 11h-6" fill="#ecd59a"/>',
  book:'<path d="M4 6c5-2 9-1 12 2 3-3 7-4 12-2v19c-5-2-9-1-12 1-3-2-7-3-12-1Z" fill="#f2cd88"/><path d="M16 8v18M7 12l6 2m6 0 6-2M7 17l6 2m6 0 6-2"/>',
  team:'<circle cx="10" cy="12" r="4.5" fill="#ddb181"/><circle cx="22" cy="11" r="4.5" fill="#efb69f"/><path d="M3 26c0-6 3-8 7-8s7 2 7 8ZM17 26c0-6 2-8 5-8s7 2 7 8Z" fill="#92b6a1"/>',
  craft:'<path d="m5 25 12-13 3 3L8 28Z" fill="#bc905e"/><path d="m12 8 5-5 11 8-4 6Z" fill="#a8b9b5"/>',
  gear:'<path d="m10 5 6 4 6-4 6 5-3 8-4-2v11H11V16l-4 2-3-8Z" fill="#a8bbdd"/><path d="M16 9v18m-2-13h4m-4 5h4"/>'
}
export function weaponIcon(weapon,gear=0) {
  return draw(weapon==='staff'?wand(Math.max(0,Math.min(5,gear-1))):sword(Math.max(0,Math.min(5,gear-1))))
}
export function techniqueIcon(skill) {return draw(skillShapes[skill]??skillShapes[0])}
export function gearIcon(rank) {
  const i=Math.max(0,Math.min(5,rank-1)), [edge,side]=swordPalettes[i]
  return draw(`<path d="M16 3 27 7v8c0 6-4 10-11 14C9 25 5 21 5 15V7Z" fill="${edge}" stroke="${side}"/><path d="M16 7v18M9 10l7-3 7 3" stroke="${side}"/>${sword(i)}`)
}
export function menuIcon(key) {return draw(controlShapes[key])}
export function setIcon(element,key,graphic) {
  if(!element||element.dataset.art===key)return
  element.dataset.art=key
  element.innerHTML=graphic
}
