import {readFile,writeFile} from 'node:fs/promises'
const source = name => readFile(new URL('../'+name,import.meta.url),'utf8')
const [html,css,three,license] = await Promise.all([
  source('index.html'),source('style.css'),source('src/three.module.min.mjs'),source('src/THREE-LICENSE.txt')
])
const bundle = []
const engine = three.match(/export\{([^}]+)\};\s*$/)
if(!engine)throw Error('Three.js export list is missing')
const names = engine[1].split(',').map(line=>{
  const [internal,publicName=internal]=line.trim().split(/\s+as\s+/)
  return publicName+':'+internal
})
bundle.push('const T=(()=>{'+three.slice(0,engine.index)+'\nreturn {'+names.join(',')+'}})()')
for(const name of ['world','save','quaternius','monsters','book-art','portraits','icons','art','audio','game']){
  let module = (await source('src/'+name+'.mjs')).replace(/^import .*\n/gm,'')
  const exports = [...module.matchAll(/^export (?:const|function) (\w+)/gm)].map(m=>m[1])
  module=module.replace(/^export /gm,'')
  const inputs={art:'const {terrainHeight}=world\n'+'const {wildlifeMeshes}=quaternius\nconst {monsterMeshes}=monsters\n',save:'const {MAX_HP,clamp,friends,pets,petTraits,recipes,skills,islands}=world\n',
    game:'const {portraits}=portraitBundle\nconst {weaponIcon,techniqueIcon,gearIcon,menuIcon,setIcon}=icons\nconst {bookArt}=bookImages\nconst {'+(await source('src/game.mjs')).match(/import \{([^}]+)\} from '\.\/world\.mjs'/)[1]+'}=world\nconst {fresh,load,save,eraseSlot}=storage\nconst {soundEngine}=sound\n'}
  const alias={portraits:'portraitBundle',icons:'icons',monsters:'monsters','book-art':'bookImages',quaternius:'quaternius',world:'world',save:'storage',art:'art',audio:'sound',game:'game'}
  bundle.push('const '+alias[name]+'=(()=>{\n'+(inputs[name]??'')+module+'\nreturn {'+exports.join(',')+'}\n})()')
}
const script=('/**\n'+license+'\n*/\n'+bundle.join('\n')).replace(/<\/script/gi,'<\\/script')
const cast=await readFile(new URL('../cast-preview.webp',import.meta.url))
let output = html.replace('./cast-preview.webp','data:image/webp;base64,'+cast.toString('base64')).replace('<link rel="stylesheet" href="./style.css">',()=>'<style>\n'+css+'</style>')
  .replace('  <script type="module" src="./src/game.mjs"></script>','')
  .replace('</body>',()=>'<script>\n'+script+'\n</script>\n</body>')
for(const tune of ['isles','guardians']){
  const audio=await readFile(new URL('../music/'+tune+'.mp3',import.meta.url))
  output=output.replace('./music/'+tune+'.mp3','data:audio/mpeg;base64,'+audio.toString('base64'))
}
const scores={}
for(const prefix of ['island','boss'])for(let i=0;i<6;i++){
  const name=prefix+'-'+i
  const audio=await readFile(new URL('../music/'+name+'.mp3',import.meta.url))
  scores[name]='data:audio/mpeg;base64,'+audio.toString('base64')
}
const storyArt=await readFile(new URL('../story/scenes.webp',import.meta.url))
output=output.replace('data-score-assets=""',"data-score-assets='"+JSON.stringify(scores)+"'")
  .replace('./story/scenes.webp','data:image/webp;base64,'+storyArt.toString('base64'))
for(const name of ['chapters','aftermath','duels','river','voyages','rescue']){
  const extra=await readFile(new URL('../story/'+name+'.webp',import.meta.url))
  output=output.replace('./story/'+name+'.webp','data:image/webp;base64,'+extra.toString('base64'))
}
await writeFile(process.argv[2]??'craft-forest-preview.html',output)
