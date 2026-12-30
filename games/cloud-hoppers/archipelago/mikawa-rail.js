// ぽぽっと みかわすごろく: 愛知県三河地方の市町村をめぐる、すごろく＋物件経営ミニゲーム（オリジナル）
import {drawHeroModel} from './actors.js?v=47'
import {pauseMusic,playMiniMusic} from './sound.js?v=49'
const $=id=>document.getElementById(id)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const rnd=n=>Math.floor(Math.random()*n)
const pick=a=>a[rnd(a.length)]
const rb=(k,r)=>`<ruby>${k}<rt>${r}</rt></ruby>`
const fmt=n=>(n<0?'−':'')+Math.abs(Math.round(n)).toLocaleString()+'万円'

// ---- 駅データ: 三河地方の実際の鉄道路線の駅をマスにする（x,y は概ねの位置関係） ----
const STATIONS=[
 {id:"kariya",name:"刈谷",yomi:"かりや",x:10,y:44,type:"prop",props:[["高速オアシス", 1000, 8], ["交通公園", 600, 9]]},
 {id:"nodashinmachi",name:"野田新町",yomi:"のだしんまち",x:13,y:47,type:"pass"},
 {id:"higashikariya",name:"東刈谷",yomi:"ひがしかりや",x:16,y:49,type:"pass"},
 {id:"mikawaanjo",name:"三河安城",yomi:"みかわあんじょう",x:20,y:51,type:"event"},
 {id:"anjo",name:"安城",yomi:"あんじょう",x:24,y:53,type:"prop",props:[["農業公園", 800, 9], ["そうめん工場", 500, 11]]},
 {id:"nishiokazaki",name:"西岡崎",yomi:"にしおかざき",x:33,y:52,type:"pass"},
 {id:"okazaki",name:"岡崎",yomi:"おかざき",x:39,y:50,type:"prop",props:[["お城", 1200, 7], ["花火工場", 900, 10], ["八丁みそ蔵", 700, 12]]},
 {id:"aimi",name:"相見",yomi:"あいみ",x:44,y:54,type:"pass"},
 {id:"kota",name:"幸田",yomi:"こうた",x:48,y:57,type:"card"},
 {id:"sangane",name:"三ケ根",yomi:"さんがね",x:52,y:60,type:"pass"},
 {id:"mikawashiotsu",name:"三河塩津",yomi:"みかわしおつ",x:55,y:63,type:"event"},
 {id:"gamagori",name:"蒲郡",yomi:"がまごおり",x:58,y:66,type:"prop",props:[["みかん畑", 700, 11], ["水族館", 900, 8], ["温泉旅館", 1400, 7]]},
 {id:"mikawamiya",name:"三河三谷",yomi:"みかわみや",x:62,y:67,type:"pass"},
 {id:"mikawaotsuka",name:"三河大塚",yomi:"みかわおおつか",x:66,y:67,type:"pass"},
 {id:"aichimito",name:"愛知御津",yomi:"あいちみと",x:70,y:66,type:"card"},
 {id:"nishikozakai",name:"西小坂井",yomi:"にしこざかい",x:74,y:65,type:"pass"},
 {id:"toyohashi",name:"豊橋",yomi:"とよはし",x:79,y:63,type:"prop",props:[["路面電車", 1100, 7], ["ちくわ工場", 600, 11], ["動物園", 1000, 8]]},
 {id:"chiryu",name:"知立",yomi:"ちりゅう",x:17,y:40,type:"prop",props:[["花しょうぶ園", 500, 10], ["知立神社", 600, 9]]},
 {id:"shinanjo",name:"新安城",yomi:"しんあんじょう",x:22,y:45,type:"card"},
 {id:"uto",name:"宇頭",yomi:"うとう",x:27,y:46,type:"pass"},
 {id:"yahagibashi",name:"矢作橋",yomi:"やはぎばし",x:32,y:46,type:"pass"},
 {id:"higashiokazaki",name:"東岡崎",yomi:"ひがしおかざき",x:37,y:45,type:"prop",props:[["駅前商店街", 900, 9], ["乙川の船着場", 600, 10]]},
 {id:"okazakikoenmae",name:"岡崎公園前",yomi:"おかざきこうえんまえ",x:41,y:44,type:"event"},
 {id:"miai",name:"美合",yomi:"みあい",x:46,y:44,type:"pass"},
 {id:"motojuku",name:"本宿",yomi:"もとじゅく",x:51,y:45,type:"pass"},
 {id:"ko",name:"国府",yomi:"こう",x:62,y:52,type:"prop",props:[["国府の宿場", 700, 10], ["みかん園", 600, 11]]},
 {id:"ina",name:"伊奈",yomi:"いな",x:68,y:57,type:"pass"},
 {id:"odabuchi",name:"小田渕",yomi:"おだぶち",x:73,y:60,type:"pass"},
 {id:"sanage",name:"猿投",yomi:"さなげ",x:34,y:8,type:"event"},
 {id:"hiratobashi",name:"平戸橋",yomi:"ひらとばし",x:33,y:12,type:"pass"},
 {id:"koshido",name:"越戸",yomi:"こしど",x:32,y:16,type:"pass"},
 {id:"umetsubo",name:"梅坪",yomi:"うめつぼ",x:31,y:20,type:"card"},
 {id:"toyotashi",name:"豊田市",yomi:"とよたし",x:30,y:24,type:"prop",props:[["クルマ工場", 3000, 8], ["スタジアム", 1500, 6], ["お茶畑", 600, 10]]},
 {id:"kamigomo",name:"上挙母",yomi:"かみごろも",x:29,y:28,type:"pass"},
 {id:"tsuchihashi",name:"土橋",yomi:"つちはし",x:26,y:32,type:"pass"},
 {id:"wakabayashi",name:"若林",yomi:"わかばやし",x:22,y:36,type:"pass"},
 {id:"shigehara",name:"重原",yomi:"しげはら",x:15,y:45,type:"pass"},
 {id:"kariyashi",name:"刈谷市",yomi:"かりやし",x:9,y:49,type:"pass"},
 {id:"ogakie",name:"小垣江",yomi:"おがきえ",x:9,y:54,type:"event"},
 {id:"yoshihama",name:"吉浜",yomi:"よしはま",x:11,y:58,type:"pass"},
 {id:"mikawatakahama",name:"三河高浜",yomi:"みかわたかはま",x:12,y:62,type:"pass"},
 {id:"takahamaminato",name:"高浜港",yomi:"たかはまみなと",x:11,y:66,type:"pass"},
 {id:"hekinanchuo",name:"碧南中央",yomi:"へきなんちゅうおう",x:10,y:70,type:"card"},
 {id:"hekinan",name:"碧南",yomi:"へきなん",x:10,y:74,type:"prop",props:[["みりん蔵", 700, 11], ["水族館", 800, 8]]},
 {id:"minamianjo",name:"南安城",yomi:"みなみあんじょう",x:22,y:52,type:"pass"},
 {id:"hekaifurui",name:"碧海古井",yomi:"へきかいふるい",x:21,y:57,type:"pass"},
 {id:"horinaikoen",name:"堀内公園",yomi:"ほりないこうえん",x:20,y:61,type:"event"},
 {id:"sakurai",name:"桜井",yomi:"さくらい",x:20,y:65,type:"pass"},
 {id:"minamisakurai",name:"南桜井",yomi:"みなみさくらい",x:19,y:69,type:"pass"},
 {id:"yonetsu",name:"米津",yomi:"よねづ",x:21,y:73,type:"pass"},
 {id:"nishio",name:"西尾",yomi:"にしお",x:24,y:76,type:"prop",props:[["抹茶畑", 900, 12], ["うなぎ養殖場", 800, 10]]},
 {id:"nishioguchi",name:"西尾口",yomi:"にしおぐち",x:26,y:80,type:"pass"},
 {id:"kamiyokosuka",name:"上横須賀",yomi:"かみよこすか",x:28,y:83,type:"pass"},
 {id:"fukuchi",name:"福地",yomi:"ふくち",x:30,y:86,type:"pass"},
 {id:"kirayoshida",name:"吉良吉田",yomi:"きらよしだ",x:33,y:89,type:"card"},
 {id:"mikawatoriha",name:"三河鳥羽",yomi:"みかわとば",x:38,y:88,type:"pass"},
 {id:"nishihazu",name:"西幡豆",yomi:"にしはず",x:42,y:86,type:"pass"},
 {id:"higashihazu",name:"東幡豆",yomi:"ひがしはず",x:46,y:84,type:"event"},
 {id:"kodomonokuni",name:"こどもの国",yomi:"こどものくに",x:49,y:82,type:"card"},
 {id:"nishiura",name:"西浦",yomi:"にしうら",x:52,y:79,type:"pass"},
 {id:"katahara",name:"形原",yomi:"かたはら",x:55,y:75,type:"pass"},
 {id:"mikawakashima",name:"三河鹿島",yomi:"みかわかしま",x:56,y:71,type:"pass"},
 {id:"gamagorikyoteijomae",name:"蒲郡競艇場前",yomi:"がまごおりきょうていじょうまえ",x:57,y:68,type:"pass"},
 {id:"yawata",name:"八幡",yomi:"やわた",x:64,y:49,type:"pass"},
 {id:"suwacho",name:"諏訪町",yomi:"すわちょう",x:66,y:47,type:"pass"},
 {id:"inariguchi",name:"稲荷口",yomi:"いなりぐち",x:67,y:45,type:"pass"},
 {id:"toyokawainari",name:"豊川稲荷",yomi:"とよかわいなり",x:68,y:43,type:"prop",props:[["いなり寿司屋", 600, 12], ["門前商店街", 1000, 8]]},
 {id:"rokuna",name:"六名",yomi:"ろくな",x:40,y:46,type:"pass"},
 {id:"nakaokazaki",name:"中岡崎",yomi:"なかおかざき",x:41,y:42,type:"card"},
 {id:"kitaokazaki",name:"北岡崎",yomi:"きたおかざき",x:42,y:38,type:"pass"},
 {id:"daimon",name:"大門",yomi:"だいもん",x:43,y:34,type:"pass"},
 {id:"kitanomasuzuka",name:"北野桝塚",yomi:"きたのますづか",x:42,y:30,type:"event"},
 {id:"suenohara",name:"末野原",yomi:"すえのはら",x:40,y:27,type:"pass"},
 {id:"mikawatoyota",name:"三河豊田",yomi:"みかわとよた",x:37,y:25,type:"pass"},
 {id:"shinkamigomo",name:"新上挙母",yomi:"しんかみごろも",x:34,y:23,type:"pass"},
 {id:"shintoyota",name:"新豊田",yomi:"しんとよた",x:31,y:22,type:"event"},
 {id:"funamachi",name:"船町",yomi:"ふなまち",x:78,y:59,type:"pass"},
 {id:"shimoji",name:"下地",yomi:"しもじ",x:76,y:55,type:"pass"},
 {id:"kozakai",name:"小坂井",yomi:"こざかい",x:73,y:52,type:"event"},
 {id:"ushikubo",name:"牛久保",yomi:"うしくぼ",x:71,y:49,type:"pass"},
 {id:"toyokawa",name:"豊川",yomi:"とよかわ",x:69,y:46,type:"prop",props:[["いなり寿司屋", 700, 11], ["自衛隊グッズ店", 500, 10]]},
 {id:"mikawaichinomiya",name:"三河一宮",yomi:"みかわいちのみや",x:68,y:42,type:"card"},
 {id:"nagayama",name:"長山",yomi:"ながやま",x:69,y:38,type:"pass"},
 {id:"ejima",name:"江島",yomi:"えじま",x:70,y:35,type:"pass"},
 {id:"tojo",name:"東上",yomi:"とうじょう",x:72,y:32,type:"pass"},
 {id:"nodajo",name:"野田城",yomi:"のだじょう",x:74,y:29,type:"event"},
 {id:"shinshiro",name:"新城",yomi:"しんしろ",x:76,y:26,type:"prop",props:[["滝の茶屋", 500, 10], ["桜並木公園", 600, 9]]},
 {id:"higashishinmachi",name:"東新町",yomi:"ひがししんまち",x:78,y:22,type:"pass"},
 {id:"chausu",name:"茶臼山",yomi:"ちゃうすやま",x:80,y:19,type:"pass"},
 {id:"mikawatogo",name:"三河東郷",yomi:"みかわとうごう",x:82,y:16,type:"pass"},
 {id:"omi",name:"大海",yomi:"おおみ",x:84,y:13,type:"card"},
 {id:"torii",name:"鳥居",yomi:"とりい",x:86,y:11,type:"pass"},
 {id:"nagashinojo",name:"長篠城",yomi:"ながしのじょう",x:88,y:9,type:"event"},
 {id:"honnagashino",name:"本長篠",yomi:"ほんながしの",x:90,y:7,type:"pass"},
 {id:"mikawaono",name:"三河大野",yomi:"みかわおおの",x:92,y:5,type:"pass"},
 {id:"yuyaonsen",name:"湯谷温泉",yomi:"ゆやおんせん",x:93,y:8,type:"card"},
 {id:"mikawamakihara",name:"三河槙原",yomi:"みかわまきはら",x:94,y:12,type:"pass"},
 {id:"kakidaira",name:"柿平",yomi:"かきだいら",x:93,y:16,type:"pass"},
 {id:"mikawakawai",name:"三河川合",yomi:"みかわかわい",x:91,y:19,type:"pass"},
 {id:"ikeba",name:"池場",yomi:"いけば",x:89,y:16,type:"pass"},
 {id:"toei",name:"東栄",yomi:"とうえい",x:87,y:13,type:"event"},
 {id:"shintoyohashi",name:"新豊橋",yomi:"しんとよはし",x:80,y:67,type:"card"},
 {id:"yagyubashi",name:"柳生橋",yomi:"やぎゅうばし",x:80,y:70,type:"pass"},
 {id:"koike",name:"小池",yomi:"こいけ",x:79,y:73,type:"pass"},
 {id:"aichidaigakumae",name:"愛知大学前",yomi:"あいちだいがくまえ",x:78,y:75,type:"pass"},
 {id:"nansakae",name:"南栄",yomi:"なんさかえ",x:78,y:78,type:"event"},
 {id:"takashi",name:"高師",yomi:"たかし",x:77,y:80,type:"pass"},
 {id:"ashihara",name:"芦原",yomi:"あしはら",x:76,y:82,type:"pass"},
 {id:"ueta",name:"植田",yomi:"うえた",x:75,y:84,type:"pass"},
 {id:"mukaigaoka",name:"向ヶ丘",yomi:"むかいがおか",x:74,y:86,type:"pass"},
 {id:"oshimizu",name:"大清水",yomi:"おおしみず",x:73,y:88,type:"card"},
 {id:"roji",name:"老津",yomi:"おいつ",x:72,y:90,type:"pass"},
 {id:"sugiyama",name:"杉山",yomi:"すぎやま",x:71,y:91,type:"pass"},
 {id:"yagumadai",name:"やぐま台",yomi:"やぐまだい",x:70,y:92,type:"pass"},
 {id:"toyoshima",name:"豊島",yomi:"とよしま",x:69,y:93,type:"event"},
 {id:"kande",name:"神戸",yomi:"かんべ",x:68,y:94,type:"pass"},
 {id:"mikawatahara",name:"三河田原",yomi:"みかわたはら",x:66,y:95,type:"prop",props:[["メロン畑", 900, 12], ["菜の花畑", 700, 11]]},
 {id:"josui",name:"浄水",yomi:"じょうすい",x:28,y:16,type:"pass"},
 {id:"miyoshigaoka",name:"三好ケ丘",yomi:"みよしがおか",x:24,y:12,type:"event"},
]
const LINES=[
 {name:"JR東海道線",color:"#f68b1e",stations:["kariya", "nodashinmachi", "higashikariya", "mikawaanjo", "anjo", "nishiokazaki", "okazaki", "aimi", "kota", "sangane", "mikawashiotsu", "gamagori", "mikawamiya", "mikawaotsuka", "aichimito", "nishikozakai", "toyohashi"]},
 {name:"名鉄名古屋本線",color:"#e60012",stations:["chiryu", "shinanjo", "uto", "yahagibashi", "higashiokazaki", "okazakikoenmae", "miai", "motojuku", "ko", "ina", "odabuchi", "toyohashi"]},
 {name:"名鉄三河線",color:"#00a650",stations:["sanage", "hiratobashi", "koshido", "umetsubo", "toyotashi", "kamigomo", "tsuchihashi", "wakabayashi", "chiryu", "shigehara", "kariya", "kariyashi", "ogakie", "yoshihama", "mikawatakahama", "takahamaminato", "hekinanchuo", "hekinan"]},
 {name:"名鉄西尾線",color:"#92278f",stations:["shinanjo", "minamianjo", "hekaifurui", "horinaikoen", "sakurai", "minamisakurai", "yonetsu", "nishio", "nishioguchi", "kamiyokosuka", "fukuchi", "kirayoshida"]},
 {name:"名鉄蒲郡線",color:"#ec008c",stations:["kirayoshida", "mikawatoriha", "nishihazu", "higashihazu", "kodomonokuni", "nishiura", "katahara", "mikawakashima", "gamagorikyoteijomae", "gamagori"]},
 {name:"名鉄豊川線",color:"#8dc63f",stations:["ko", "yawata", "suwacho", "inariguchi", "toyokawainari"]},
 {name:"愛知環状鉄道",color:"#0072bc",stations:["okazaki", "rokuna", "nakaokazaki", "kitaokazaki", "daimon", "kitanomasuzuka", "suenohara", "mikawatoyota", "shinkamigomo", "shintoyota"]},
 {name:"JR飯田線",color:"#00a19a",stations:["toyohashi", "funamachi", "shimoji", "kozakai", "ushikubo", "toyokawa", "mikawaichinomiya", "nagayama", "ejima", "tojo", "nodajo", "shinshiro", "higashishinmachi", "chausu", "mikawatogo", "omi", "torii", "nagashinojo", "honnagashino", "mikawaono", "yuyaonsen", "mikawamakihara", "kakidaira", "mikawakawai", "ikeba", "toei"]},
 {name:"豊橋鉄道渥美線",color:"#f26522",stations:["shintoyohashi", "yagyubashi", "koike", "aichidaigakumae", "nansakae", "takashi", "ashihara", "ueta", "mukaigaoka", "oshimizu", "roji", "sugiyama", "yagumadai", "toyoshima", "kande", "mikawatahara"]},
 {name:"名鉄豊田線",color:"#009ad6",stations:["miyoshigaoka", "josui", "umetsubo"]},
]
const TRANSFERS=[["okazakikoenmae", "nakaokazaki"], ["toyotashi", "shintoyota"], ["toyokawa", "toyokawainari"], ["toyohashi", "shintoyohashi"], ["mikawashiotsu", "gamagorikyoteijomae"]]
const EDGES=[]
for(const line of LINES)for(let i=0;i+1<line.stations.length;i++)EDGES.push([line.stations[i],line.stations[i+1]])
for(const t of TRANSFERS)EDGES.push(t)
const LINE_OF={}
for(const line of LINES)for(const id of line.stations)(LINE_OF[id]??=[]).push(line.name)
// ---- Ver.57 桃鉄式マス構成: 駅マス＝物件、駅と駅の間＝プラス／マイナス／カード／イベント ----
const STATION_COUNT=STATIONS.length
for(const st of STATIONS){
  if(st.type!=='prop'){ // 主要駅以外も物件駅にする（名産品1件）
    let h=0;for(const c of st.id)h=(h*31+c.charCodeAt(0))>>>0
    st.type='prop';st.minor=true
    st.props=[[st.name+'の名産品屋',300+(h%7)*100,8+(h>>>3)%7]]
  }
}
const MID_TYPES=['plus','minus','card','plus','event','plus','minus','card','plus','minus']
const MIDS=[];const MID_EDGES=[];const seenEdge=new Set()
for(const [a,b] of EDGES){
  const key=[a,b].sort().join('|');if(seenEdge.has(key))continue;seenEdge.add(key)
  const A=STATIONS.find(s=>s.id===a),B=STATIONS.find(s=>s.id===b)
  let h=0;for(const c of key)h=(h*33+c.charCodeAt(0))>>>0
  const type=MID_TYPES[h%MID_TYPES.length]
  const amt=type==='plus'?100+(h>>>4)%3*100:type==='minus'?50+(h>>>4)%4*50:0
  const mid={id:'mid:'+key,name:type==='plus'?'プラス マス':type==='minus'?'マイナス マス':type==='card'?'カード マス':'イベント マス',
    yomi:'',x:(A.x+B.x)/2,y:(A.y+B.y)/2,type,amt,mid:true,from:a,to:b}
  MIDS.push(mid);STATIONS.push(mid);MID_EDGES.push([a,mid.id],[mid.id,b])
}
const ST=Object.fromEntries(STATIONS.map(s=>[s.id,s]))
const ADJ={};STATIONS.forEach(s=>ADJ[s.id]=[])
MID_EDGES.forEach(([a,b])=>{ADJ[a].push(b);ADJ[b].push(a)})
function midIcon(s){return s.type==='plus'?'＋':s.type==='minus'?'−':s.type==='card'?'🃏':'✨'}
function nodeLabel(id,fromId){const s=ST[id];if(!s.mid)return s.name+'（'+(s.yomi||'')+'）'+(G&&id===G.dest?' 🚩目的地':'')
  const other=s.from===fromId?s.to:s.from
  return midIcon(s)+(s.amt?s.amt+'万':'')+' → '+ST[other].name}
function pathTo(from,to){if(from===to)return[from];const prev={[from]:null},q=[from]
  while(q.length){const c=q.shift();for(const n of ADJ[c])if(!(n in prev)){prev[n]=c
    if(n===to){const path=[to];let cur=to;while(prev[cur]){cur=prev[cur];path.unshift(cur)}return path}q.push(n)}}
  return[from]}
function dist(a,b){ // BFS
  if(a===b)return 0;const seen={[a]:0},q=[a]
  while(q.length){const c=q.shift();for(const n of ADJ[c])if(!(n in seen)){seen[n]=seen[c]+1;if(n===b)return seen[n];q.push(n)}}
  return 99}
function nextToward(from,to,avoid){
  let best=null,bd=1e9
  for(const n of ADJ[from]){if(n===avoid&&ADJ[from].length>1)continue
    const d=dist(n,to);if(d<bd){bd=d;best=n}}
  return best||ADJ[from][0]}

function previewPath(from,first,steps){
  const path=[from,first];let prev=from,cur=first
  while(path.length<=steps&&cur!==G.dest){
    const opts=ADJ[cur].filter(n=>n!==prev||ADJ[cur].length===1)
    let next=opts.includes(G.dest)?G.dest:nextToward(cur,G.dest,prev)
    if(!opts.includes(next))next=opts[0]
    prev=cur;cur=next;path.push(cur)
  }
  return path
}
function previewSummary(path){
  const names=path.slice(1).map(id=>ST[id].mid?midIcon(ST[id])+(ST[id].amt?ST[id].amt+'万':''):ST[id].name)
  const end=path[path.length-1]
  return {route:names.join(' → '),end,endName:ST[end].mid?ST[end].name:ST[end].name+'駅',destDist:dist(end,G.dest)}
}
const CHARS=[
 {name:'ポポ',color:'#f781aa',wing:'#ffb4cc',dark:'#c94f78',kind:'popo',mark:'羽',icon:'🐥',card:'#1f6fd6',cardDark:'#14509e'},
 {name:'ちゃちゃ',color:'#d99a55',wing:'#f2c184',dark:'#8a5a24',kind:'dog',mark:'岩',icon:'🐶',card:'#e05252',cardDark:'#b03030'},
 {name:'うさこ',color:'#c9b8f5',wing:'#eadfff',dark:'#7a5fc0',kind:'rabbit',mark:'波',icon:'🐰',card:'#2e9e5b',cardDark:'#1e7340'},
 {name:'たぬきち',color:'#8fbf6f',wing:'#cde8a8',dark:'#3d7d42',kind:'tanuki',mark:'葉',icon:'🦝',card:'#e8a812',cardDark:'#b97e06'},
]
// ---- Ver.58 地域の名産・名所（マップ上の絵） ----
const LANDMARKS=[
 {x:33.5,y:39.5,icon:'🏯',label:'岡崎城',major:true},
 {x:44,y:47.5,icon:'🍲',label:'八丁味噌'},
 {x:46.5,y:39,icon:'🎆',label:'岡崎花火'},
 {x:19,y:80.5,icon:'🍵',label:'西尾抹茶',major:true},
 {x:28.5,y:72,icon:'🐟',label:'西尾うなぎ'},
 {x:62,y:72.5,icon:'🍊',label:'蒲郡みかん',major:true},
 {x:64.5,y:61.5,icon:'🐠',label:'蒲郡水族館'},
 {x:84.5,y:59.5,icon:'🍜',label:'豊橋カレーうどん',major:true},
 {x:84,y:68,icon:'🚋',label:'豊橋路面電車'},
 {x:72,y:20.5,icon:'⛰️',label:'新城の山',major:true},
 {x:83,y:15,icon:'🌸',label:'茶臼山高原'},
 {x:61,y:90.5,icon:'🥬',label:'田原キャベツ',major:true},
 {x:72.5,y:89,icon:'🍈',label:'渥美メロン'},
 {x:24.5,y:19,icon:'🚗',label:'豊田クルマ',major:true},
 {x:72.5,y:39.5,icon:'⛩️',label:'豊川稲荷',major:true},
 {x:4.5,y:69,icon:'🍶',label:'碧南みりん'},
 {x:16.5,y:60,icon:'👹',label:'高浜鬼瓦'},
 {x:27.5,y:48.5,icon:'🍐',label:'安城なし'},
 {x:12.5,y:35.5,icon:'🌸',label:'知立花しょうぶ'},
 {x:5,y:39.5,icon:'🎡',label:'刈谷交通公園'},
 {x:36,y:94,icon:'🏖️',label:'吉良の海'},
 {x:49,y:85,icon:'♨️',label:'西浦温泉'},
 {x:48,y:74,icon:'⛵',label:'三河湾'},
 {x:57,y:53,icon:'🍊',label:'国府みかん'},
]
// ---- Ver.59 ジオラマの景色（木・家並み・田畑。駅や線路の近くは避けて配置） ----
const LAND_POLY=[[4,6],[30,2],[58,2],[92,6],[97,26],[90,52],[86,72],[76,96],[62,97],[58,80],[40,78],[22,82],[6,76],[2,52],[3,28]]
const DECOR=[],FIELD_PATCHES=[]
{
  let seed=1234567
  const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  const inLand=(px,py)=>{let inside=false
    for(let i=0,j=LAND_POLY.length-1;i<LAND_POLY.length;j=i++){
      const [xi,yi]=LAND_POLY[i],[xj,yj]=LAND_POLY[j]
      if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside}
    return inside}
  const inBay=(px,py)=>((px-55)/13.5)**2+((py-80)/6)**2<1
  const clearOf=(px,py,rad)=>STATIONS.every(s=>Math.hypot(s.x-px,(s.y-py)*1.25)>rad)
    &&LANDMARKS.every(l=>Math.hypot(l.x-px,(l.y-py)*1.25)>rad+.2)
  for(let gx=3;gx<98;gx+=2.7)for(let gy=3;gy<98;gy+=2.7){
    const px=gx+(rand()-.5)*2.3,py=gy+(rand()-.5)*2.3
    if(!inLand(px,py)||inBay(px,py)||!clearOf(px,py,2.55))continue
    const rr=rand()
    DECOR.push({x:px,y:py,kind:rr<.52?'pine':rr<.8?'tree':rr<.92?'house':'flower',v:rand()})
  }
  const patchCols=['#f3ecc9','#e2f0d2','#f6e3e8','#eaf2d4','#f0e8cc']
  for(let i=0;i<130&&FIELD_PATCHES.length<52;i++){
    const px=5+rand()*90,py=5+rand()*90
    if(!inLand(px,py)||inBay(px,py)||!clearOf(px,py,3.1))continue
    FIELD_PATCHES.push({x:px,y:py,rx:1.9+rand()*1.7,rot:rand()*3,color:patchCols[i%patchCols.length]})
  }
}
const CARDS={
 express:{name:'急行カード',icon:'🚃',desc:'サイコロ2個で進む'},
 limited:{name:'特急カード',icon:'🚄',desc:'サイコロ3個で進む'},
 warp:{name:'ぶっとびカード',icon:'🌀',desc:'どこかの駅へワープ'},
 dest:{name:'目的地へんこう',icon:'🎯',desc:'目的地を近くの駅に変える'},
 steal:{name:'おすそわけカード',icon:'💸',desc:'いちばんお金持ちから100万円もらう'},
 barrier:{name:'バリアカード',icon:'🛡️',desc:'びんぼうオバケを1回はね返す（自動）'},
 six:{name:'6の目カード',icon:'🎲',desc:'サイコロが必ず6になる'},
}
const CARD_KEYS=Object.keys(CARDS)

// ---- 音（オリジナル作曲・Web Audio生成） ----
const Snd={ctx:null,master:null,muted:false,timer:null,step:0,nextT:0,
 ensure(){if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return
  this.ctx=new C();const comp=this.ctx.createDynamicsCompressor();comp.connect(this.ctx.destination)
  this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.9;this.master.connect(comp)},
 tone(f,at,dur,vol=.12,type='triangle',slide=0){if(!this.ctx)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain()
  o.type=type;o.frequency.setValueAtTime(f,at);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),at+dur)
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+dur)
  o.connect(g);g.connect(this.master);o.start(at);o.stop(at+dur+.05)},
 noise(at,dur,vol=.2,freq=1200,type='bandpass'){if(!this.ctx)return;const c=this.ctx,len=Math.max(1,c.sampleRate*dur|0),
  buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)
  const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq
  const g=c.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(this.master);s.start(at)},
 se(name){this.ensure();if(!this.ctx)return;const t=this.ctx.currentTime
  if(name==='dice'){for(let i=0;i<5;i++)this.noise(t+i*.07,.05,.18,2400,'highpass')}
  else if(name==='step')this.tone(660,t,.09,.07,'sine',180)
  else if(name==='buy'){[880,1175,1568].forEach((f,i)=>this.tone(f,t+i*.07,.2,.1,'sine'))}
  else if(name==='arrive'){[523,659,784,1046,784,1046,1318,1568].forEach((f,i)=>this.tone(f,t+i*.11,.4,.13))}
  else if(name==='card'){[1046,1318].forEach((f,i)=>this.tone(f,t+i*.06,.16,.09,'sine'))}
  else if(name==='bad'){this.tone(220,t,.4,.12,'sawtooth',-110);this.noise(t,.25,.12,400,'lowpass')}
  else if(name==='ghost'){[392,370,349,330].forEach((f,i)=>this.tone(f,t+i*.22,.34,.1,'sine',-30))}
  else if(name==='settle'){[784,880,1046,1318].forEach((f,i)=>this.tone(f,t+i*.12,.35,.11))}
  else if(name==='click')this.tone(880,t,.07,.06,'sine')
  else if(name==='whistle'){this.tone(1568,t,.32,.07,'sine',392);this.tone(2093,t+.05,.26,.05,'sine',-260)}
  else if(name==='cash'){this.noise(t,.08,.16,5200,'highpass');[1318,1760,2349].forEach((f,i)=>this.tone(f,t+.05+i*.06,.22,.09,'sine'))}
  else if(name==='coin')this.tone(1975,t,.14,.07,'sine',660)
  else if(name==='pop')this.tone(520,t,.12,.1,'sine',520)
  else if(name==='sparkle'){[1568,2093,2637,3136].forEach((f,i)=>this.tone(f,t+i*.055,.2,.07,'sine'))}
  else if(name==='hop')this.tone(440,t,.11,.06,'sine',330)
  else if(name==='train'){this.noise(t,.045,.1,900,'bandpass');this.noise(t+.09,.045,.1,900,'bandpass');this.tone(392,t,.12,.025,'sine')}},
 startBgm(){this.ensure();if(!this.ctx||this.timer)return;this.step=0;this.nextT=this.ctx.currentTime+.06
  // 旅情のある、のんびりしたワルツ風オリジナル曲
  const mel=[523,659,784,659,880,784,659,587,523,587,659,587,494,587,659,0,
             587,740,880,740,988,880,740,659,587,659,740,659,587,494,440,0]
  const bass=[131,196,165,196,147,220,165,196,131,196,165,196,123,185,147,196,
              147,220,185,220,165,247,185,220,147,220,185,220,147,196,131,196]
  const spb=60/132/2
  this.timer=setInterval(()=>{if(!this.ctx)return
   while(this.nextT<this.ctx.currentTime+.18){const i=this.step%32,t=this.nextT
    if(mel[i])this.tone(mel[i],t,.3,.06,'triangle')
    if(bass[i])this.tone(bass[i],t,.3,.05,'sine')
    if(i%4===2)this.noise(t,.04,.015,6000,'highpass')
    this.nextT+=spb;this.step++}},90)},
 stopBgm(){if(this.timer){clearInterval(this.timer);this.timer=null}}}

// ---- ゲーム状態 ----
let G=null,runToken=0,choiceResolve=null
let mkRoom=null,mkOpenRoom=null,choiceSeq=0,currentChoice=null
const remoteConnected=p=>!!mkRoom&&mkRoom.seats().includes(p.i)
const humanActive=p=>p.human&&(!p.remote||remoteConnected(p))
function choiceValue(b){
  if(b.dataset.card)return b.dataset.card
  if(b.dataset.go)return b.dataset.go
  if(b.dataset.buy!==undefined&&b.dataset.buy!=='')return b.dataset.buy
  return b.dataset.act
}
function newGame(humans,years,remoteSeats=[]){
  const players=CHARS.map((c,i)=>({i,name:c.name,color:c.color,dark:c.dark,icon:c.icon,card:c.card,cardDark:c.cardDark,human:i<humans,remote:remoteSeats.includes(i),
    pos:'okazaki',prev:null,money:1000,props:[],cards:[pick(CARD_KEYS),pick(CARD_KEYS)],barrier:false,mood:null,moodUntil:0,anim:null,faceX:1}))
  G={players,years,year:1,month:4,turn:0,dest:null,poverty:-1,log:[],over:false,
     owners:{}} // owners: "stationId:index" -> player i
  setDest(true)
}
function setDest(first){
  const dests=STATIONS.filter(s=>s.type==='prop'&&!s.minor)
  const far=dests.filter(s=>G.players.every(p=>dist(p.pos,s.id)>=18))
  G.dest=pick(far.length?far:dests).id
  if(!first)log('🎯 つぎの目的地は '+ST[G.dest].name+'（'+(ST[G.dest].yomi||ST[G.dest].name)+'）！')
}
function assets(p){return p.money+p.props.reduce((a,pr)=>a+pr.price,0)}
function income(p){ // 年間収益（独占で1.5倍）
  let total=0;const bySt={}
  p.props.forEach(pr=>{(bySt[pr.st]=bySt[pr.st]||[]).push(pr)})
  for(const [st,list] of Object.entries(bySt)){
    const full=ST[st].props&&list.length===ST[st].props.length
    list.forEach(pr=>total+=pr.price*pr.rate/100*(full?1.5:1))}
  return Math.round(total)}
function log(msg){G.log.unshift(msg);G.log=G.log.slice(0,30);renderLog()}
// ---- 演出（粒子・浮き文字・表情・サイコロ・オバケ） ----
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let particles=[],floaters=[],diceFx=null,ghostFx=0,mkHighlight=[],mkPreview=null,mkPreviewFocus=null,mkScene=null,mkCameraFocus=null,ghostPos=null
function burst(stId,colors,n=26,power=1){if(reduced)return;const s=ST[stId];if(!s)return
 for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=(.4+Math.random())*power
  particles.push({x:s.x,y:s.y,vx:Math.cos(a)*v*7,vy:Math.sin(a)*v*7-7,born:performance.now(),life:750+Math.random()*650,
   size:2+Math.random()*3.4,color:pick(colors),shape:rnd(3),rot:Math.random()*7})}}
function floater(stId,text,color='#fff3a6',dy=0){floaters.push({x:ST[stId].x,y:ST[stId].y,text,color,dy,born:performance.now()})}
function setMood(p,mood,ms=1800){p.mood=mood;p.moodUntil=performance.now()+ms}
function celebrate(p,stId=p.pos){setMood(p,'happy',2200);burst(stId,['#ff7fa5','#ffd93d','#7fe0c3','#8fd8ff','#c9b8f5'],42,1.25)}

// ---- 描画（Ver.59: 一画面に約4駅の大きな拡大＋斜め上から見下ろす3D俯瞰） ----
let cv,ctx2,rafId=null
let mkView={x:50,y:50,s:1,overview:false}
let mkVisibleStations=0,mkLastDraw=0
const MK_TILT=.72 // 地面の奥行きを圧縮して、斜め上から見下ろす感じにする
const MK_ZOOM=7.0 // Ver.62 通常カメラ倍率（少し引いて余白を作る）
const MK_SPREAD=1.5 // Ver.62 マス間隔を1.5倍に広げる（全体表示では1倍に戻る）
function drawTrain(x,cx,cy,p,i,time,dpr,moving=false,angle=0,sc=1){
  const flip=Math.cos(angle)<0?-1:1
  const bob=moving&&!reduced?Math.sin(time/55+i)*1.1*dpr*sc:0
  x.save();x.translate(cx,cy+13*dpr*sc+bob);x.scale(flip*dpr*sc,dpr*sc)
  // 車体の影と台車・車輪
  x.beginPath();x.ellipse(2,16,27,4.5,0,0,7);x.fillStyle='rgba(39,68,53,.30)';x.fill()
  x.fillStyle='#33424e';x.beginPath();x.roundRect(-20,8,15,6,2);x.fill();x.beginPath();x.roundRect(7,8,15,6,2);x.fill()
  for(const wx of[-16,-8,11,19]){x.beginPath();x.arc(wx,14.5,3.4,0,7);x.fillStyle='#202b33';x.fill();
    x.beginPath();x.arc(wx,14.5,1.25,0,7);x.fillStyle='#cfd8dc';x.fill();
    if(moving&&!reduced){x.strokeStyle='#90a4ae';x.lineWidth=1;x.beginPath();
      x.moveTo(wx,14.5);x.lineTo(wx+Math.cos(time/45+wx)*3,14.5+Math.sin(time/45+wx)*3);x.stroke()}}
  // 車体（屋根の面を見せて立体に。路線らしい帯・窓・ドア・前照灯）
  const body=x.createLinearGradient(0,-14,0,12);body.addColorStop(0,'#ffffff');body.addColorStop(.55,'#eef7fa');body.addColorStop(1,'#c7dde8')
  x.beginPath();x.roundRect(-27,-13,54,24,7);x.fillStyle=body;x.fill()
  x.strokeStyle='rgba(38,70,88,.55)';x.lineWidth=1.4;x.stroke()
  x.beginPath();x.roundRect(-27,-16.5,54,7,3.5) // 屋根（俯瞰で見える上面）
  const roof=x.createLinearGradient(0,-17,0,-9);roof.addColorStop(0,'#ffffff');roof.addColorStop(1,'#d7e6ee')
  x.fillStyle=roof;x.fill();x.strokeStyle='rgba(38,70,88,.4)';x.lineWidth=1;x.stroke()
  x.fillStyle='rgba(120,150,165,.5)';x.fillRect(-18,-15.4,13,3.4);x.fillRect(4,-15.4,13,3.4) // 屋根の機器
  x.fillStyle=p.color;x.fillRect(-27,2.5,54,5.2)
  x.fillStyle=p.dark;x.fillRect(-27,7.7,54,1.5)
  x.fillStyle='#bfe9f7';x.strokeStyle='rgba(38,70,88,.45)';x.lineWidth=1
  for(const wx of[-22,-13,8,17]){x.beginPath();x.roundRect(wx,-9,7.5,8,2);x.fill();x.stroke()}
  x.beginPath();x.roundRect(-3,-10,8,20,2);x.fillStyle='rgba(191,233,247,.75)';x.fill();x.stroke()
  x.beginPath();x.moveTo(1,-10);x.lineTo(1,10);x.stroke()
  // 前面・パンタグラフ・ライト
  x.beginPath();x.roundRect(21,-12,7,22,4);x.fillStyle=p.color;x.fill()
  x.beginPath();x.arc(26.5,-5,2.3,0,7);x.fillStyle='#fff6a3';x.fill();x.strokeStyle='#d9a441';x.stroke()
  x.strokeStyle='#455a64';x.lineWidth=1.5;x.lineCap='round'
  x.beginPath();x.moveTo(-8,-16);x.lineTo(-3,-22);x.lineTo(3,-22);x.lineTo(7,-16);x.stroke()
  x.beginPath();x.moveTo(-5,-23.5);x.lineTo(6,-23.5);x.stroke()
  if(moving&&!reduced){x.strokeStyle='rgba(255,255,255,.75)';x.lineWidth=1.6
    for(let k=0;k<3;k++){const yy=-8+k*7,xx=-31-((time/18+k*9)%14)
      x.beginPath();x.moveTo(xx,yy);x.lineTo(xx-8,yy);x.stroke()}}
  x.restore()
}
function drawChar(x,cx,cy,p,i,time,dpr,moving=false,angle=0,sc=1){
  const mood=performance.now()<p.moodUntil?p.mood:null
  const t=time/1000
  const hop=moving?0:Math.abs(Math.sin(t*3.1+i*1.7))*(reduced?0:2.2)*dpr*sc
  const shake=mood==='scared'&&!reduced?Math.sin(time/28)*1.6*dpr*sc:0
  const jump=mood==='happy'&&!reduced?Math.abs(Math.sin(t*7+i))*7*dpr*sc:0
  drawTrain(x,cx,cy,p,i,time,dpr,moving,angle,sc)
  cx+=shake;cy-=hop+jump+13*dpr*sc
  const kind=CHARS[i].kind
  // 耳・しっぽ（本編メッシュの後ろに付ける個性）
  x.save();x.translate(cx,cy);x.scale(dpr*sc,dpr*sc)
  const ear=(ex,ey,rx,ry,rot,color)=>{x.beginPath();x.ellipse(ex,ey,rx,ry,rot,0,7);x.fillStyle=color;x.fill();
    x.strokeStyle='rgba(70,45,60,.35)';x.lineWidth=1;x.stroke()}
  if(kind==='rabbit'){ear(-7,-31,4.4,13,-.22,'#c9b8f5');ear(7,-31,4.4,13,.22,'#c9b8f5');
    ear(-7,-31,2,8.5,-.22,'#ffb7d5');ear(7,-31,2,8.5,.22,'#ffb7d5')}
  else if(kind==='dog'){ear(-12,-20,5,10,.55,'#a96f35');ear(12,-20,5,10,-.55,'#a96f35')}
  else if(kind==='tanuki'){ear(-10,-25,5.5,6,-.4,'#7d9b57');ear(10,-25,5.5,6,.4,'#7d9b57');
    x.beginPath();x.ellipse(15,-4,6,10,-.7,0,7);x.fillStyle='#8a6a45';x.fill();
    x.beginPath();x.ellipse(16,-8,4.6,3.4,-.7,0,7);x.fillStyle='#e8d3ae';x.fill()}
  x.restore()
  // 本編と同じ投影メッシュで描く（丸い体・羽・足・顔）
  const scale=.41*dpr*sc
  const project=(wx,wz,wy)=>({x:cx+wx*scale,y:cy-wy*scale+wz*scale*.16,s:scale,depth:wz})
  const fake={hero:{color:CHARS[i].color,wing:CHARS[i].wing,mark:CHARS[i].mark},
    x:0,z:0,dx:(p.faceX||1)*.38,dz:-1,running:moving,grounded:true,moveSpeed:moving?240:0,
    reaction:null,flash:0,charge:0,floating:false,power:'breeze',form:null}
  drawHeroModel(x,project,fake,0,t,i,reduced,mood==='happy'?{progress:(t*.9+i*.2)%1}:null,0,.45,0)
  // 表情の上乗せ
  x.save();x.translate(cx,cy);x.scale(dpr*sc,dpr*sc);x.textAlign='center'
  if(mood==='happy'){x.font='11px system-ui';x.fillText('♪',13,-30+Math.sin(t*6)*2);x.fillText('✦',-14,-24)}
  else if(mood==='scared'){x.font='11px system-ui';x.fillText('💦',14,-27);x.fillText('💦',-15,-21)}
  else if(mood==='sad'){x.strokeStyle='#5b8fd6';x.lineWidth=1.8;x.lineCap='round'
    for(const sx of[-9,9]){x.beginPath();x.moveTo(sx,-24);x.lineTo(sx-2,-17);x.stroke()}}
  x.restore()
  if(G&&G.turn===i&&!G.over){ // いまの番の子の名前
    x.font=`900 ${10*dpr*sc}px system-ui`;const w=x.measureText(p.name).width+12*dpr*sc
    x.beginPath();x.roundRect(cx-w/2,cy-58*dpr*sc,w,15*dpr*sc,7*dpr*sc);x.fillStyle='rgba(23,57,77,.88)';x.fill()
    x.strokeStyle='#ffcf3d';x.lineWidth=1.6*dpr*sc;x.stroke()
    x.fillStyle='#fff8df';x.textAlign='center';x.fillText(p.name,cx,cy-47*dpr*sc);x.textAlign='left'}
}
function drawGhost(x,cx,cy,time,dpr,sc=1){
  const bob=reduced?0:Math.sin(time/260)*3.5*dpr*sc;cy+=bob
  x.save();x.translate(cx,cy);x.scale(dpr*sc,dpr*sc)
  x.beginPath();x.moveTo(-11,10)
  x.bezierCurveTo(-13,-8,-7,-17,0,-17);x.bezierCurveTo(7,-17,13,-8,11,10)
  x.lineTo(7,6);x.lineTo(3.5,10);x.lineTo(0,6);x.lineTo(-3.5,10);x.lineTo(-7,6);x.closePath()
  const g=x.createLinearGradient(0,-17,0,11);g.addColorStop(0,'#f4efff');g.addColorStop(1,'#b9a7e8')
  x.fillStyle=g;x.fill();x.strokeStyle='#6d57a8';x.lineWidth=1.6;x.stroke()
  x.fillStyle='#3d2d66'
  x.beginPath();x.ellipse(-4,-6,2.1,3,0,0,7);x.fill()
  x.beginPath();x.ellipse(4,-6,2.1,3,0,0,7);x.fill()
  x.beginPath();x.ellipse(0,1,3,3.8,0,0,7);x.fill()
  x.fillStyle='rgba(255,150,190,.65)'
  x.beginPath();x.ellipse(-7.5,-1,2.6,1.7,0,0,7);x.fill()
  x.beginPath();x.ellipse(7.5,-1,2.6,1.7,0,0,7);x.fill()
  x.restore()
}
function drawDiceFx(x,W,H,time,dpr){
  if(!diceFx)return
  const age=Math.max(0,time-diceFx.start);if(age>1350){diceFx=null;return}
  const rolling=age<820
  const pop=age<140?age/140:1,scale=(0.6+0.4*pop)*dpr
  const vals=rolling?diceFx.values.map(()=>1+Math.floor(age/70+Math.random()*6)%6):diceFx.values
  const size=46*scale,gap=10*scale,total=vals.length*size+(vals.length-1)*gap
  let cx=W/2-total/2;const bounce=rolling?Math.abs(Math.sin(age/95))*16:0;const cy=H*.30-bounce*dpr
  x.save();x.translate(W/2,cy);x.rotate(rolling?Math.sin(age/48)*.14:0);x.translate(-W/2,-cy)
  for(const v of vals){
    x.beginPath();x.roundRect(cx,cy-size/2,size,size,10*scale)
    x.fillStyle='#fffdf2';x.fill();x.strokeStyle='#c94f78';x.lineWidth=2.4*scale;x.stroke()
    const pips={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],
      5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]}[v]
    for(const [px,py] of pips||[[0,0]]){x.beginPath();x.arc(cx+size/2+px*size*.26,cy+py*size*.26,size*.085,0,7)
      x.fillStyle=v===1?'#e33':'#333a4d';x.fill()}
    cx+=size+gap}
  x.restore()
  if(!rolling){x.font=`900 ${19*dpr}px system-ui`;x.textAlign='center'
    x.lineWidth=4*dpr;x.strokeStyle='#17394d';const label=diceFx.values.reduce((a,b)=>a+b,0)+' マス！'
    x.strokeText(label,W/2,cy+size*.85);x.fillStyle='#ffe565';x.fillText(label,W/2,cy+size*.85);x.textAlign='left'}
}
function shade(hex,f){const n=parseInt(hex.slice(1),16)
  const r=Math.min(255,Math.max(0,Math.round((n>>16)*f))),g=Math.min(255,Math.max(0,Math.round((n>>8&255)*f))),b=Math.min(255,Math.max(0,Math.round((n&255)*f)))
  return `rgb(${r},${g},${b})`}
function drawMap(highlight,time=performance.now()){
  if(!cv)return
  if(highlight)mkHighlight=highlight
  const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1)
  if(cv.width!==Math.round(r.width*dpr)||cv.height!==Math.round(r.height*dpr)){cv.width=r.width*dpr;cv.height=r.height*dpr}
  const W=cv.width,H=cv.height,x=ctx2
  if(W<10||H<10)return
  // カメラ: 今の番の子を大きく拡大して追う（一画面に約4駅。全体表示も切替可）
  let tx=50,ty=50,ts=1
  if(G&&!mkView.overview){const cur=G.players[G.turn]
    if(cur?.anim){const a=ST[cur.anim.from],b=ST[cur.anim.to],k=Math.min(1,(time-cur.anim.start)/cur.anim.dur)
      tx=a.x+(b.x-a.x)*k;ty=a.y+(b.y-a.y)*k}
    else if(cur){tx=ST[cur.pos].x;ty=ST[cur.pos].y}
    ts=MK_ZOOM
    if(mkCameraFocus){tx=mkCameraFocus.x;ty=mkCameraFocus.y;ts=mkCameraFocus.s}
    else if(mkPreview&&cur&&!cur.anim){ // 分岐の先が見える範囲までだけ引く（密集しすぎない下限つき）
      const pts=[ST[cur.pos],...mkPreview.paths.flatMap(o=>o.path.map(id=>ST[id]))]
      const xs=pts.map(q=>q.x),ys=pts.map(q=>q.y)
      const spanX=Math.max(...xs)-Math.min(...xs),spanY=Math.max(...ys)-Math.min(...ys)
      ts=Math.max(3.4,Math.min(MK_ZOOM,92/(MK_SPREAD*(spanX+7)),92/(MK_SPREAD*MK_TILT*(spanY+7))))
      tx=tx*.35+(Math.min(...xs)+Math.max(...xs))/2*.65
      ty=ty*.35+(Math.min(...ys)+Math.max(...ys))/2*.65
    }}
  const dtF=mkLastDraw?Math.max(0,Math.min(.12,(time-mkLastDraw)/1000)):.016;mkLastDraw=time
  const ease=reduced?1:1-Math.exp(-dtF*6.5)
  mkView.x+=(tx-mkView.x)*ease;mkView.y+=(ty-mkView.y)*ease;mkView.s+=(ts-mkView.s)*ease
  mkView.x=Math.max(-25,Math.min(125,mkView.x));mkView.y=Math.max(-25,Math.min(125,mkView.y))
  mkView.s=Math.max(.8,Math.min(10.4,mkView.s))
  // 斜め俯瞰の投影: 奥（上）ほど小さく、手前（下）ほど大きく
  const spread=1+(MK_SPREAD-1)*Math.max(0,Math.min(1,(mkView.s-1)/2))
  const proj=(lx,ly)=>{
    const sy=H*.54+(ly-mkView.y)/100*H*mkView.s*spread*MK_TILT
    const mul=Math.max(.72,Math.min(1.18,.78+.4*(sy/H)))
    return {x:W/2+(lx-mkView.x)/100*W*mkView.s*spread*mul,y:sy,mul}}
  const px=s=>proj(s.x,s.y).x, py=s=>proj(s.x,s.y).y
  const zk=Math.max(.55,Math.min(1.06,.52+mkView.s*.068)) // ズームに応じた物の大きさ（間隔に対して小さめ）
  const uCss=r.width*mkView.s*spread/100 // 地図1単位の画面px（CSS）
  const month=G?G.month:4
  const season=month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter'
  const sea=x.createLinearGradient(0,0,0,H)
  sea.addColorStop(0,season==='winter'?'#e2f2f8':'#d3eff8');sea.addColorStop(1,season==='winter'?'#9cc9dc':'#8fcbe4')
  x.fillStyle=sea;x.fillRect(0,0,W,H)
  // 波のきらめき
  x.strokeStyle='rgba(255,255,255,.28)';x.lineWidth=1.4*dpr;x.lineCap='round'
  for(let i=0;i<14;i++){const wx=((i*67+time*.008*(1+i%3))%(W+40))-20,wy=H*(.06+(i*37%88)/100)
    x.beginPath();x.arc(wx,wy,7*dpr,Math.PI*1.08,Math.PI*1.72);x.stroke()}
  // 陸地（ジオラマの台のように、影と縁の厚みつき）
  const landPath=()=>{x.beginPath();LAND_POLY.forEach(([lx,ly],i)=>{const q=proj(lx,ly);i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y)});x.closePath()}
  const lg=x.createLinearGradient(0,0,0,H)
  const landCols={spring:['#eef8dc','#cfe9bd'],summer:['#e2f4d2','#b5ddab'],autumn:['#f6ecd2','#ddcf9f'],winter:['#f4f9f4','#d3e6da']}[season]
  lg.addColorStop(0,landCols[0]);lg.addColorStop(1,landCols[1])
  x.save();x.translate(0,9*dpr);landPath();x.fillStyle='rgba(47,94,72,.4)';x.fill();x.restore()
  landPath();x.fillStyle=lg;x.fill();x.strokeStyle='rgba(140,185,125,.65)';x.lineWidth=2*dpr;x.stroke()
  // 田畑のパッチ（地面の模様。文字なしでジオラマらしく）
  if(mkView.s>1.4){x.globalAlpha=.2*Math.min(1,(mkView.s-1.4)/1.4)
    for(const f of FIELD_PATCHES){if(Math.abs(f.x-mkView.x)>64/mkView.s+8||Math.abs(f.y-mkView.y)>74/(mkView.s*MK_TILT)+8)continue
      const q=proj(f.x,f.y)
      if(q.x<-90*dpr||q.x>W+90*dpr||q.y<-60*dpr||q.y>H+60*dpr)continue
      x.beginPath();x.ellipse(q.x,q.y,f.rx/100*W*mkView.s*q.mul,f.rx/100*W*mkView.s*q.mul*MK_TILT*.8,f.rot,0,7)
      x.fillStyle=f.color;x.fill()}
    x.globalAlpha=1}
  const bay=proj(55,80)
  x.beginPath();x.ellipse(bay.x,bay.y,.13*W*mkView.s*bay.mul,.055*H*mkView.s*MK_TILT*bay.mul,-.25,0,7)
  x.fillStyle='#8fcbe4';x.fill()
  if(mkView.s<1.6){ // 地名は全体表示のときだけ（拡大時は情報を絞る）
    x.fillStyle='rgba(36,96,128,.75)';x.font=`700 ${10*dpr}px system-ui`
    const b1=proj(50.5,81.5),b2=proj(80,94);x.fillText('三河湾',b1.x,b1.y);x.fillText('遠州灘',b2.x,b2.y)
    x.fillStyle='rgba(70,120,60,.55)';x.font=`800 ${11*dpr}px system-ui`
    const a1=proj(7.5,20),a2=proj(68.5,18.5);x.fillText('西三河',a1.x,a1.y);x.fillText('東三河',a2.x,a2.y)}
  if(!reduced){const icons={spring:'🌸',summer:'✦',autumn:'🍂',winter:'❄️'}[season]
    x.font=`${11*dpr}px system-ui`;x.globalAlpha=.22
    for(let i=0;i<8;i++){const sx=((i*83+time*.018*(1+i%3))%(W+30))-15
      const sy=((i*61+time*.012*(1+i%4))%(H+30))-15
      x.fillText(icons,sx,sy)}
    x.globalAlpha=1}
  // レイヤー: ①背景・建物（装飾/名所）→②線路→③マス→④駅名ラベル→⑤キャラ・移動先マーカー
  const labelJobs=[],labelObstacles=[]
  const queueLabel=job=>labelJobs.push(job)
  const drawables=[]
  const nearCenter=(lx,ly,rad)=>Math.hypot(lx-mkView.x,(ly-mkView.y)*1.25)<rad
  const cullX=64/(mkView.s*spread)+5,cullY=74/(mkView.s*spread*MK_TILT)+5
  const culled=(lx,ly)=>Math.abs(lx-mkView.x)>cullX||Math.abs(ly-mkView.y)>cullY
  // 木・家並み（ジオラマの景色。拡大時だけ）
  if(mkView.s>1.8)for(const d of DECOR){
    if(culled(d.x,d.y))continue
    const q=proj(d.x,d.y)
    if(q.x<-40*dpr||q.x>W+40*dpr||q.y<-50*dpr||q.y>H+30*dpr)continue
    drawables.push({layer:0,y:d.y,fn:()=>{
      const k=zk*q.mul*dpr*(.62+d.v*.42)
      x.globalAlpha=.55*Math.min(1,(mkView.s-1.8)/1.4)
      x.beginPath();x.ellipse(q.x+3*k,q.y+2*k,9*k,3.2*k,0,0,7);x.fillStyle='rgba(60,95,60,.3)';x.fill()
      if(d.kind==='pine'){
        x.fillStyle='#7a5a3d';x.fillRect(q.x-1.6*k,q.y-7*k,3.2*k,7*k)
        const greens=season==='autumn'?['#d9a877','#c99568','#b9855a']:season==='winter'?['#a9c6b4','#9ab8a6','#8aa898']:['#8fbf96','#7fb088','#6f9e7a']
        greens.forEach((c,li)=>{const w=(13-li*3.4)*k,top=q.y-(13+li*8)*k
          x.beginPath();x.moveTo(q.x-w/2,top+11*k);x.lineTo(q.x,top);x.lineTo(q.x+w/2,top+11*k);x.closePath()
          x.fillStyle=c;x.fill()})
      }else if(d.kind==='tree'){
        x.fillStyle='#7a5a3d';x.fillRect(q.x-1.8*k,q.y-9*k,3.6*k,9*k)
        const cols=season==='spring'?['#f2cdd9','#eab9c9','#e0a6ba']:season==='autumn'?['#eec493','#e2b47c','#d6a268']:season==='winter'?['#dde9de','#cfdfd2','#c2d4c6']:['#a3cda3','#93bd93','#82ab82']
        ;[[-6,-13,7.5],[6,-13,7.5],[0,-19,9]].forEach(([ox,oy,rr],ci)=>{
          x.beginPath();x.arc(q.x+ox*k,q.y+oy*k,rr*k,0,7);x.fillStyle=cols[ci];x.fill()})
      }else if(d.kind==='house'){
        const bw=15*k,bh=9*k,bx=q.x-bw/2,by=q.y-bh
        x.fillStyle=['#f7f1e2','#f6ecec','#eef3f6','#f7f2dc'][Math.floor(d.v*4)%4];x.fillRect(bx,by,bw,bh)
        x.fillStyle='rgba(0,0,0,.14)';x.fillRect(bx+bw,by-3*k,4*k,bh) // 側面
        x.beginPath();x.moveTo(bx-2*k,by);x.lineTo(q.x,by-7*k);x.lineTo(bx+bw+2*k,by);x.closePath()
        x.fillStyle=['#c98a86','#93a9bd','#a9ba94','#d3a87e'][Math.floor(d.v*7)%4];x.fill()
        x.fillStyle='#9fd8ef';x.fillRect(bx+3*k,by+3*k,4*k,4*k);x.fillRect(bx+bw-7*k,by+3*k,4*k,4*k)
      }else{ // 花畑の点々
        const cols=['#f2b8c9','#f2df9a','#ffffff','#d8cdea']
        for(let fi=0;fi<7;fi++){const a=fi*2.4+d.v*7
          x.beginPath();x.arc(q.x+Math.cos(a)*7*k,q.y+Math.sin(a)*2.6*k,1.9*k,0,7)
          x.fillStyle=cols[fi%4];x.fill()}
      }
      x.globalAlpha=1
    }})
  }
  // 名産・名所（台座の上に浮かぶ絵。名前は主要なもの・近くのものだけ）
  for(const lm of LANDMARKS){
    if(culled(lm.x,lm.y))continue
    const q=proj(lm.x,lm.y)
    if(q.x<-50*dpr||q.x>W+50*dpr||q.y<-60*dpr||q.y>H+50*dpr)continue
    if(!lm.major&&mkView.s<1.7)continue
    drawables.push({layer:0,y:lm.y,fn:()=>{
      const k=zk*q.mul*dpr
      const rx=13*k,ry=5.2*k,ph=6*k
      x.beginPath();x.ellipse(q.x+3*k,q.y+ph+2*k,rx*.95,ry*.8,0,0,7);x.fillStyle='rgba(70,120,60,.3)';x.fill()
      x.fillStyle='#e3d6ba';x.fillRect(q.x-rx,q.y,rx*2,ph) // 台座の側面
      x.beginPath();x.ellipse(q.x,q.y+ph,rx,ry,0,0,Math.PI);x.fillStyle='#d6c6a4';x.fill()
      x.beginPath();x.ellipse(q.x,q.y,rx,ry,0,0,7)
      const tg=x.createLinearGradient(q.x,q.y-ry,q.x,q.y+ry);tg.addColorStop(0,'#fffdf2');tg.addColorStop(1,'#ffe9b8')
      x.fillStyle=tg;x.fill();x.strokeStyle='rgba(150,105,35,.75)';x.lineWidth=1.6*k;x.stroke()
      const bob=reduced?0:Math.sin(time/520+lm.x)*1.6*k
      x.globalAlpha=.82;x.font=`${20*k}px system-ui`;x.textAlign='center'
      x.fillText(lm.icon,q.x,q.y-7*k+bob);x.textAlign='left';x.globalAlpha=1
      labelObstacles.push({x:q.x-rx,y:q.y-30*k,w:rx*2,h:30*k+ph})
      if(!mkPreview&&(lm.major||nearCenter(lm.x,lm.y,7))&&(mkView.s>1.35||lm.major))
        queueLabel({text:lm.label,cx:q.x,cy:q.y+ph,priority:lm.major?50:34,
          font:700,size:9.5,fg:'#5a4315',bg:'rgba(255,248,220,.94)',border:'rgba(180,135,55,.65)',gap:ry+3*dpr,prefer:'below'})
    }})
  }
  drawables.sort((a,b)=>a.y-b.y).forEach(d=>d.fn());drawables.length=0 // ①背景・建物を先に描く
  // 線路: 影＋砕石の路盤＋枕木＋路線色の帯＋2本のレール（盛り土の上に敷いた感じ）
  x.lineCap='round';x.lineJoin='round'
  const bedW=Math.max(5.5,Math.min(15,uCss*.42))*dpr
  const segVisible=(a,b)=>Math.max(a.x,b.x)>-60*dpr&&Math.min(a.x,b.x)<W+60*dpr&&Math.max(a.y,b.y)>-60*dpr&&Math.min(a.y,b.y)<H+60*dpr
  for(const line of LINES){
    const pts=line.stations.map(id=>proj(ST[id].x,ST[id].y))
    const visSegs=[]
    for(let i=0;i+1<pts.length;i++)if(segVisible(pts[i],pts[i+1]))visSegs.push(i)
    if(!visSegs.length)continue
    const bedPath=dy=>{x.beginPath();for(const i of visSegs){x.moveTo(pts[i].x,pts[i].y+dy);x.lineTo(pts[i+1].x,pts[i+1].y+dy)}}
    bedPath(3.5*dpr);x.strokeStyle='rgba(60,85,60,.22)';x.lineWidth=bedW*1.3;x.stroke()
    bedPath(0);x.strokeStyle='#fff3cf';x.lineWidth=bedW*1.3;x.stroke() // クリーム色の縁取り
    bedPath(0);x.strokeStyle='rgba(216,198,168,.97)';x.lineWidth=bedW;x.stroke()
    bedPath(0);x.strokeStyle='rgba(255,253,242,.85)';x.lineWidth=bedW*.62;x.stroke()
    for(let i=0;i+1<pts.length;i++){
      const a=pts[i],b=pts[i+1];if(!segVisible(a,b))continue
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1
      const ux=dx/len,uy=dy/len,nx=-uy,ny=ux
      const gap=Math.max(8,uCss*.42)*dpr,half=bedW*.44
      x.strokeStyle='rgba(154,122,85,.55)';x.lineWidth=Math.max(1.2,bedW*.16);x.beginPath()
      for(let d=gap*.45;d<len;d+=gap){const cx=a.x+ux*d,cy=a.y+uy*d
        x.moveTo(cx-nx*half,cy-ny*half);x.lineTo(cx+nx*half,cy+ny*half)}
      x.stroke()
      x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y)
      x.strokeStyle=line.color;x.lineWidth=Math.max(1.8,bedW*.27);x.globalAlpha=1;x.stroke();x.globalAlpha=1
      const off=bedW*.24
      for(const o of[-off,off]){
        x.beginPath();x.moveTo(a.x+nx*o,a.y+ny*o);x.lineTo(b.x+nx*o,b.y+ny*o)
        x.strokeStyle='#3d4a54';x.lineWidth=Math.max(1.2,bedW*.15);x.stroke()
        x.beginPath();x.moveTo(a.x+nx*(o-bedW*.04),a.y+ny*(o-bedW*.04));x.lineTo(b.x+nx*(o-bedW*.04),b.y+ny*(o-bedW*.04))
        x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=Math.max(.6,bedW*.05);x.stroke()
      }
    }
  }
  // 乗換連絡（点線）
  x.strokeStyle='rgba(90,90,90,.65)';x.lineWidth=1.6*dpr;x.setLineDash([3*dpr,3.4*dpr])
  TRANSFERS.forEach(([a,b])=>{const A=proj(ST[a].x,ST[a].y),B=proj(ST[b].x,ST[b].y)
    x.beginPath();x.moveTo(A.x,A.y);x.lineTo(B.x,B.y);x.stroke()})
  x.setLineDash([])
  // 移動中の子の通った道を光らせる
  if(G)for(const p of G.players)if(p.anim){
    const a=proj(ST[p.anim.from].x,ST[p.anim.from].y),b=proj(ST[p.anim.to].x,ST[p.anim.to].y)
    const k=Math.min(1,(time-p.anim.start)/p.anim.dur)
    x.beginPath();x.moveTo(a.x,a.y);x.lineTo(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k)
    x.strokeStyle=p.color;x.lineWidth=4*zk*dpr;x.globalAlpha=.75;x.stroke();x.globalAlpha=1}
  // 目的地までの道のり（今の番の子から点線で案内）
  if(G&&!G.over&&!mkPreview){const cur=G.players[G.turn]
    if(cur&&!cur.anim){const path=pathTo(cur.pos,G.dest)
      x.beginPath();path.forEach((id,i)=>{const q=proj(ST[id].x,ST[id].y);i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y)})
      x.strokeStyle='rgba(255,80,80,.85)';x.lineWidth=4*zk*dpr;x.setLineDash([1*dpr,8*dpr]);x.lineCap='round';x.stroke();x.setLineDash([])}}
  // 分岐プレビューの進路（地面に色の点線。番号は物の上に後で描く）
  const previewColors=['#ffcf3d','#4dd0e1','#ff8fb3','#a5d66d']
  if(mkPreview&&G&&!mkView.overview){
    mkPreview.paths.forEach((o,oi)=>{
      const focused=!mkPreviewFocus||mkPreviewFocus===o.option
      x.globalAlpha=focused?1:.22
      const pts=o.path.map(id=>proj(ST[id].x,ST[id].y))
      const routePath=()=>{x.beginPath();pts.forEach((q,i)=>i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y))}
      routePath();x.strokeStyle=previewColors[oi%previewColors.length];x.globalAlpha*=.38
      x.lineWidth=15*zk*dpr;x.stroke();x.globalAlpha=focused?1:.22 // 光る帯
      routePath();x.strokeStyle='rgba(255,253,242,.97)';x.lineWidth=10*zk*dpr;x.stroke()
      routePath();x.strokeStyle=previewColors[oi%previewColors.length];x.lineWidth=6.2*zk*dpr
      x.setLineDash([11*zk*dpr,7*zk*dpr]);x.stroke();x.setLineDash([])
      if(focused)for(let i=0;i+1<pts.length;i++){ // 進む向きの矢印
        const a=pts[i],b=pts[i+1],ang=Math.atan2(b.y-a.y,b.x-a.x)
        const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,sz=8.5*zk*dpr
        x.save();x.translate(mx,my);x.rotate(ang);x.beginPath()
        x.moveTo(sz,0);x.lineTo(-sz*.7,-sz*.62);x.lineTo(-sz*.7,sz*.62);x.closePath()
        x.fillStyle=previewColors[oi%previewColors.length];x.fill()
        x.strokeStyle='#17394d';x.lineWidth=1.4*dpr;x.stroke();x.restore()}
      x.globalAlpha=1
    })
  }
  // ---- 立体物（レイヤー順＋奥のものから手前へ描く） ----
  // 駅と間のマス
  mkVisibleStations=0
  for(const s of STATIONS){
    if(culled(s.x,s.y))continue
    const q=proj(s.x,s.y),cx=q.x,cy=q.y
    const onScr=cx>-60*dpr&&cx<W+60*dpr&&cy>-70*dpr&&cy<H+60*dpr
    if(!onScr)continue
    if(!s.mid&&cx>0&&cx<W&&cy>0&&cy<H)mkVisibleStations++
    const isDest=G&&G.dest===s.id,hi=mkHighlight.includes(s.id),major=s.type==='prop'&&!s.minor
    drawables.push({layer:1,y:s.y,fn:()=>{
      const k=zk*q.mul*dpr
      if(isDest){const pulse=reduced?0:Math.sin(time/240)*2.4*k
        x.beginPath();x.ellipse(cx,cy+6*k,24*k+pulse,(24*k+pulse)*.42,0,0,7);x.fillStyle='rgba(255,90,90,.3)';x.fill()
        x.beginPath();x.ellipse(cx,cy+6*k,30*k+pulse*1.6,(30*k+pulse*1.6)*.42,0,0,7)
        x.strokeStyle='rgba(255,90,90,.55)';x.lineWidth=2*k;x.stroke()
        x.font=`${18*k}px system-ui`;x.fillText('🚩',cx+8*k,cy-34*k+(reduced?0:Math.sin(time/300)*1.6*k))
        const ay=cy-(58+(reduced?0:Math.abs(Math.sin(time/320))*7))*k // 目的地の金色矢印
        x.beginPath();x.moveTo(cx-6*k,ay-16*k);x.lineTo(cx+6*k,ay-16*k);x.lineTo(cx+6*k,ay-5*k)
        x.lineTo(cx+13*k,ay-5*k);x.lineTo(cx,ay+9*k);x.lineTo(cx-13*k,ay-5*k);x.lineTo(cx-6*k,ay-5*k);x.closePath()
        const ag=x.createLinearGradient(cx,ay-16*k,cx,ay+9*k);ag.addColorStop(0,'#ffe565');ag.addColorStop(1,'#f5a623')
        x.fillStyle=ag;x.fill();x.strokeStyle='#a86a08';x.lineWidth=1.6*k;x.stroke()}
      if(hi){x.beginPath();x.ellipse(cx,cy+5*k,21*k+(reduced?0:Math.sin(time/160)*2*k),(21*k)*.45,0,0,7)
        x.fillStyle='rgba(255,214,64,.5)';x.fill();x.strokeStyle='#f5a623';x.lineWidth=2.6*k;x.stroke()}
      if(s.mid){
        // 間のマスは厚みのある円柱。色と記号でプラス／マイナスが一目で分かる
        const rx=15*k,ry=10.5*k,th=6*k
        const col=s.type==='plus'?'#1d9e75':s.type==='minus'?'#e05252':s.type==='card'?'#f5b921':'#9b6dd6'
        x.beginPath();x.ellipse(cx+3*k,cy+th+3*k,rx*.95,ry*.55,0,0,7);x.fillStyle='rgba(39,68,53,.3)';x.fill()
        x.fillStyle=shade(col,.62);x.fillRect(cx-rx,cy,rx*2,th)
        x.beginPath();x.ellipse(cx,cy+th,rx,ry,0,0,Math.PI);x.fillStyle=shade(col,.62);x.fill()
        x.beginPath();x.ellipse(cx,cy,rx,ry,0,0,7)
        const tg=x.createLinearGradient(cx,cy-ry,cx,cy+ry);tg.addColorStop(0,shade(col,1.18));tg.addColorStop(1,col)
        x.fillStyle=tg;x.fill();x.strokeStyle='rgba(23,57,77,.55)';x.lineWidth=4.6*k;x.stroke();x.strokeStyle='#fffdf2';x.lineWidth=2.8*k;x.stroke()
        x.save();x.translate(cx,cy);x.scale(1,.84)
        x.fillStyle='#fff';x.font=`900 ${(s.type==='card'||s.type==='event'?15:19)*k}px system-ui`;x.textAlign='center'
        x.fillText(midIcon(s),0,6*k);x.restore();x.textAlign='left'
        labelObstacles.push({x:cx-rx,y:cy-ry,w:rx*2,h:ry*2+th})
        // 金額ラベルは近くのマス・候補マスだけ（密集を避ける）
        if(!mkPreview&&s.amt&&(hi||nearCenter(s.x,s.y,6.4))&&mkView.s>3){
          queueLabel({text:(s.type==='plus'?'＋':'−')+s.amt+'万円',cx,cy:cy+th,priority:hi?92:70,
            font:900,size:10.5,fg:'#fff',
            bg:s.type==='minus'?'rgba(160,40,40,.95)':'rgba(16,110,80,.95)',
            border:'rgba(255,253,242,.92)',gap:ry+3*dpr,prefer:'below'})
        }
        return
      }
      // 駅舎（正面＋側面＋屋根の立体）とホーム
      const bw=(major?35:25)*k,bh=(major?19:14)*k
      const bx=cx-bw/2,by=cy-(bh+9*k),dx=9*k,dy=-6*k
      x.beginPath();x.ellipse(cx+5*k,cy+10*k,bw*.66,5*k,0,0,7);x.fillStyle='rgba(39,68,53,.28)';x.fill()
      // 丸いマス（駅の停車位置。線路の上にくっきり）
      x.beginPath();x.ellipse(cx,cy+7*k,(major?19:16)*k,(major?8.5:7.5)*k,0,0,7)
      x.fillStyle='#fffdf2';x.fill();x.strokeStyle=major?'#d63a3a':'#2e9e5b';x.lineWidth=3*k;x.stroke()
      // ホーム（厚みつき）
      x.beginPath();x.ellipse(cx,cy+9*k,bw*.64,7.5*k,0,0,7);x.fillStyle='#b8a888';x.fill()
      x.beginPath();x.ellipse(cx,cy+6*k,bw*.64,7.5*k,0,0,7);x.fillStyle='#e6dcc4';x.fill()
      x.strokeStyle='rgba(120,100,70,.5)';x.lineWidth=1*k;x.stroke()
      // 側面
      x.beginPath();x.moveTo(bx+bw,by);x.lineTo(bx+bw+dx,by+dy);x.lineTo(bx+bw+dx,by+dy+bh);x.lineTo(bx+bw,by+bh);x.closePath()
      x.fillStyle='#e3d3b4';x.fill();x.strokeStyle='rgba(90,70,45,.45)';x.stroke()
      // 正面
      const wg=x.createLinearGradient(0,by,0,by+bh);wg.addColorStop(0,'#fffaf0');wg.addColorStop(1,'#f3e5c8')
      x.fillStyle=wg;x.fillRect(bx,by,bw,bh)
      x.strokeStyle='rgba(90,70,45,.55)';x.lineWidth=1*k;x.strokeRect(bx,by,bw,bh)
      // 屋根（左右の面＋妻面）
      const roofCol=major?'#b85450':'#7d9b8a',peak=11*k
      x.beginPath();x.moveTo(bx-3*k,by);x.lineTo(cx,by-peak);x.lineTo(cx+dx,by-peak+dy);x.lineTo(bx-3*k+dx,by+dy);x.closePath()
      x.fillStyle=shade(roofCol,1.12);x.fill()
      x.beginPath();x.moveTo(cx,by-peak);x.lineTo(bx+bw+3*k,by);x.lineTo(bx+bw+3*k+dx,by+dy);x.lineTo(cx+dx,by-peak+dy);x.closePath()
      x.fillStyle=shade(roofCol,.82);x.fill()
      x.beginPath();x.moveTo(bx,by);x.lineTo(cx,by-peak);x.lineTo(bx+bw,by);x.closePath()
      x.fillStyle='#f7ecd4';x.fill();x.strokeStyle='rgba(90,70,45,.4)';x.stroke()
      // 窓・ドア・¥の看板（物件駅の印）
      x.fillStyle='#9fd8ef';x.strokeStyle='rgba(70,110,130,.5)';x.lineWidth=.8*k
      const wins=major?3:2
      for(let wi=0;wi<wins;wi++){const wx=bx+(5+wi*(bw-10*k)/wins)
        x.beginPath();x.roundRect(wx,by+bh*.42,(bw-10*k)/wins-4*k,bh*.4,1.5*k);x.fill();x.stroke()}
      x.beginPath();x.roundRect(cx-7.5*k,by+2*k,15*k,9*k,2.5*k)
      x.fillStyle='#274435';x.fill();x.strokeStyle='#ffcf3d';x.lineWidth=1.1*k;x.stroke()
      x.fillStyle='#ffd93d';x.font=`900 ${8*k}px system-ui`;x.textAlign='center'
      x.fillText('¥',cx,by+9*k);x.textAlign='left'
      // 停車位置の点
      x.beginPath();x.arc(cx,cy+5*k,3.6*k,0,7);x.fillStyle='#fff';x.fill()
      x.strokeStyle=isDest?'#e33':'#2e7d5b';x.lineWidth=1.8*k;x.stroke()
      labelObstacles.push({x:bx,y:by-peak,w:bw+dx,h:bh+peak+16*k})
      const labelOn=cx>6*dpr&&cx<W-6*dpr&&cy>-10*dpr&&cy<H+10*dpr
      if(labelOn&&(major||hi||isDest||mkView.s>2)){
        queueLabel({text:s.name,sub:(major||hi||isDest)?s.yomi:'',cx,cy,
          priority:isDest?100:hi?94:major?88:82,font:800,size:major?12.5:11,
          fg:'#274435',subFg:'#6d8a76',bg:'rgba(255,253,242,.95)',border:'rgba(90,130,90,.5)',
          gap:(bh+peak+10*k),prefer:'above'})
      }
    }})
  }
  // キャラクター（電車に乗って。奥行き順に混ぜて描く）
  let charOrder=[]
  if(G){
    charOrder=G.players.map((p,i)=>{
      let cx,cy,moving=false,mapY,mul=1
      let angle=(p.faceX||1)<0?Math.PI:0
      if(p.anim){const a=ST[p.anim.from],b=ST[p.anim.to]
        const k=Math.min(1,(time-p.anim.start)/p.anim.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2
        const lx=a.x+(b.x-a.x)*e,ly=a.y+(b.y-a.y)*e,q=proj(lx,ly)
        cx=q.x;cy=q.y-(reduced?0:Math.sin(k*Math.PI)*2.5*dpr);moving=true;mapY=ly;mul=q.mul
        angle=Math.atan2(py(b)-py(a),px(b)-px(a))}
      else if(mkScene?.type==='goal'){
        const s=ST[G.dest],q=proj(s.x,s.y),offsets=[0,-66,66,-128,128]
        const slot=p.i===mkScene.winner?0:1+G.players.filter(qq=>qq.i!==mkScene.winner&&qq.i<p.i).length
        const os=Math.min(1,zk)*dpr
        cx=q.x+offsets[slot]*os;cy=q.y+(slot===0?20:9)*os;mapY=s.y+(slot===0?.4:0);mul=q.mul
        angle=slot===0?0:(offsets[slot]<0?0:Math.PI)
      }
      else{const s=ST[p.pos],q=proj(s.x,s.y),same=G.players.filter(qq=>qq.pos===p.pos&&!qq.anim),kk=same.indexOf(p)
        cx=q.x+(kk-(same.length-1)/2)*54*zk*dpr;cy=q.y+(12+(kk%2?11:-7))*zk*dpr;mapY=s.y;mul=q.mul*(same.length>2?.8:1)}
      return{p,i,cx,cy,moving,angle,mapY,sc:zk*mul}})
    for(const o of charOrder)drawables.push({layer:3,y:o.mapY+.01,fn:()=>{
      // 同じマスでも見分けられるよう、足元にプレイヤー色の輪と番号バッジ
      x.beginPath();x.ellipse(o.cx,o.cy+16*o.sc*dpr,20*o.sc*dpr,6.5*o.sc*dpr,0,0,7)
      x.fillStyle='rgba(255,253,242,.92)';x.fill();x.strokeStyle=o.p.color;x.lineWidth=3*dpr;x.stroke()
      x.beginPath();x.arc(o.cx-21*o.sc*dpr,o.cy-24*o.sc*dpr,8.5*dpr,0,7)
      x.fillStyle=o.p.color;x.fill();x.strokeStyle='#fffdf2';x.lineWidth=1.8*dpr;x.stroke()
      x.fillStyle='#fff';x.font=`900 ${10*dpr}px system-ui`;x.textAlign='center'
      x.fillText(String(o.i+1)+'P',o.cx-21*o.sc*dpr,o.cy-24*o.sc*dpr+3.4*dpr);x.textAlign='left'
      drawChar(x,o.cx,o.cy,o.p,o.i,time,dpr,o.moving,o.angle,o.sc)}})
    const ghostOwner=charOrder.find(o=>G.poverty===o.i)
    if(ghostOwner)drawables.push({layer:3,y:ghostOwner.mapY+.02,fn:()=>{
      const orbit=reduced?0:time/420,gs=zk*ghostOwner.sc/zk
      const gx=ghostOwner.cx+Math.cos(orbit)*30*dpr*gs,gy=ghostOwner.cy-46*dpr*gs+Math.sin(orbit*1.7)*6*dpr*gs
      if(!ghostPos)ghostPos={x:gx,y:gy}
      ghostPos.x+=(gx-ghostPos.x)*.045;ghostPos.y+=(gy-ghostPos.y)*.045
      x.strokeStyle='rgba(150,120,220,.45)';x.lineWidth=2*dpr;x.setLineDash([2*dpr,5*dpr])
      x.beginPath();x.moveTo(ghostPos.x,ghostPos.y+8*dpr)
      x.quadraticCurveTo(ghostOwner.cx,ghostOwner.cy-62*dpr*gs,ghostOwner.cx,ghostOwner.cy-30*dpr*gs);x.stroke();x.setLineDash([])
      drawGhost(x,ghostPos.x,ghostPos.y,time,dpr,gs)
    }})
    else ghostPos=null
  }
  drawables.sort((a,b)=>(a.layer-b.layer)||(a.y-b.y)).forEach(d=>d.fn())
  // 遠くの霞（俯瞰の空気感）と画面端の陰影
  const haze=x.createLinearGradient(0,0,0,H*.34)
  haze.addColorStop(0,'rgba(205,238,250,.26)');haze.addColorStop(1,'rgba(190,228,248,0)')
  x.fillStyle=haze;x.fillRect(0,0,W,H*.34)
  const vig=x.createRadialGradient(W/2,H*.52,Math.min(W,H)*.42,W/2,H*.52,Math.max(W,H)*.78)
  vig.addColorStop(0,'rgba(20,50,60,0)');vig.addColorStop(1,'rgba(20,50,60,.09)')
  x.fillStyle=vig;x.fillRect(0,0,W,H)
  // 分岐プレビューの番号と終点（⑤マーカーとして駅名ラベルの上に描く）
  const previewMarkers=[]
  if(mkPreview&&G&&!mkView.overview){
    mkPreview.paths.forEach((o,oi)=>{
      const focused=!mkPreviewFocus||mkPreviewFocus===o.option
      previewMarkers.push(()=>{x.globalAlpha=focused?.97:.2
      o.path.slice(1).forEach((id,i)=>{
        const q=proj(ST[id].x,ST[id].y),rr=12*zk*dpr
        x.beginPath();x.arc(q.x,q.y-4*zk*dpr,rr,0,7);x.fillStyle=previewColors[oi%previewColors.length];x.fill()
        x.strokeStyle='#fffdf2';x.lineWidth=4.4*dpr;x.stroke()
        x.strokeStyle='#17394d';x.lineWidth=1.6*dpr;x.stroke()
        x.fillStyle='#17394d';x.font=`900 ${12.5*zk*dpr}px system-ui`;x.textAlign='center'
        x.fillText(String(i+1),q.x,q.y-4*zk*dpr+4.3*zk*dpr);x.textAlign='left'})
      const endId=o.path[o.path.length-1],eq=proj(ST[endId].x,ST[endId].y)
      x.beginPath();x.ellipse(eq.x,eq.y+5*zk*dpr,17*zk*dpr+(reduced?0:Math.sin(time/180+oi)*1.6*dpr),8*zk*dpr,0,0,7)
      x.strokeStyle=previewColors[oi%previewColors.length];x.lineWidth=3.2*dpr;x.stroke()
      x.globalAlpha=1})
      const endId2=o.path[o.path.length-1],eq2=proj(ST[endId2].x,ST[endId2].y)
      if(focused&&eq2.x>-20*dpr&&eq2.x<W+20*dpr&&eq2.y>-20*dpr&&eq2.y<H+20*dpr)
        queueLabel({text:'🏁 '+previewSummary(o.path).endName,cx:eq2.x,cy:eq2.y,priority:96,
          font:900,size:10.5,fg:'#17394d',bg:'rgba(255,248,220,.97)',border:previewColors[oi%previewColors.length],gap:22*zk*dpr,prefer:'above'})
    })
  }
  // ラベルを重ならない場所へ置く（優先度の高いものから。重なる低優先は出さない）
  {
    const placed=[...labelObstacles]
    const overlap=(a,b)=>a.x<b.x+b.w+2*dpr&&a.x+a.w+2*dpr>b.x&&a.y<b.y+b.h+2*dpr&&a.y+a.h+2*dpr>b.y
    const jobs=labelJobs.map(j=>{
      x.font=`${j.font} ${j.size*dpr}px system-ui`;const w1=x.measureText(j.text).width
      x.font=`600 ${7.5*dpr}px system-ui`;const w2=j.sub?x.measureText(j.sub).width:0
      return {...j,pw:Math.max(w1,w2)+12*dpr,ph:(j.sub?26:18)*dpr}
    }).sort((a,b)=>b.priority-a.priority)
    for(const j of jobs){
      const gap=j.gap||12*dpr
      const cand={
        above:[j.cx-j.pw/2,j.cy-gap-j.ph],below:[j.cx-j.pw/2,j.cy+gap],
        left:[j.cx-gap-j.pw,j.cy-j.ph/2],right:[j.cx+gap,j.cy-j.ph/2],
        aboveLeft:[j.cx-gap-j.pw,j.cy-gap-j.ph],aboveRight:[j.cx+gap,j.cy-gap-j.ph],
        belowLeft:[j.cx-gap-j.pw,j.cy+gap],belowRight:[j.cx+gap,j.cy+gap],
      }
      const order=j.prefer==='below'
        ?['below','above','right','left','belowRight','belowLeft','aboveRight','aboveLeft']
        :['above','below','right','left','aboveRight','aboveLeft','belowRight','belowLeft']
      let best=null,bestScore=1e9
      for(const key of order){
        let [lx,ly]=cand[key]
        lx=Math.max(2*dpr,Math.min(W-j.pw-2*dpr,lx));ly=Math.max(2*dpr,Math.min(H-j.ph-2*dpr,ly))
        const rect={x:lx,y:ly,w:j.pw,h:j.ph}
        const hits=placed.filter(q=>overlap(rect,q)).length
        const score=hits*100+Math.hypot(lx+j.pw/2-j.cx,ly+j.ph/2-j.cy)/dpr
        if(score<bestScore){bestScore=score;best=rect}
        if(hits===0)break
      }
      if(!best)continue
      if(bestScore>=100&&j.priority<78)continue // 低優先ラベルは重なるくらいなら出さない
      placed.push(best)
      x.beginPath();x.roundRect(best.x,best.y,j.pw,j.ph,7*dpr);x.fillStyle=j.bg;x.fill()
      x.strokeStyle=j.border;x.lineWidth=1.1*dpr;x.stroke()
      x.fillStyle=j.fg;x.font=`${j.font} ${j.size*dpr}px system-ui`;x.textAlign='center'
      x.fillText(j.text,best.x+j.pw/2,best.y+(j.sub?12.5:13)*dpr)
      if(j.sub){x.fillStyle=j.subFg||j.fg;x.font=`600 ${7.5*dpr}px system-ui`
        x.fillText(j.sub,best.x+j.pw/2,best.y+22*dpr)}
      x.textAlign='left'
    }
  }
  previewMarkers.forEach(fn=>fn())
  // 目的地が画面外なら、端に方向と残りマス数を出す
  if(G&&!G.over&&!mkPreview&&!mkScene){const cur=G.players[G.turn]
    if(cur&&!cur.anim){const dq=proj(ST[G.dest].x,ST[G.dest].y)
      if(dq.x<24*dpr||dq.x>W-24*dpr||dq.y<24*dpr||dq.y>H-24*dpr){
        const ang=Math.atan2(dq.y-H/2,dq.x-W/2)
        const ex0=W/2+Math.cos(ang)*(W/2-52*dpr)
        const ey=Math.max(30*dpr,Math.min(H-58*dpr,H/2+Math.sin(ang)*(H/2-30*dpr)))
        const label='🚩 '+ST[G.dest].name+' あと'+dist(cur.pos,G.dest)+'マス'
        x.font=`900 ${12*dpr}px system-ui`;const lw=x.measureText(label).width+34*dpr
        const ex=Math.max(lw/2+4*dpr,Math.min(W-lw/2-4*dpr,ex0))
        x.beginPath();x.roundRect(ex-lw/2,ey-15*dpr,lw,30*dpr,15*dpr)
        x.fillStyle='rgba(122,46,46,.94)';x.fill();x.strokeStyle='#ffb3b3';x.lineWidth=1.8*dpr;x.stroke()
        x.save();x.translate(ex-lw/2+16*dpr,ey);x.rotate(ang);x.fillStyle='#ffe565'
        x.beginPath();x.moveTo(8*dpr,0);x.lineTo(-5*dpr,-6*dpr);x.lineTo(-5*dpr,6*dpr);x.closePath();x.fill();x.restore()
        x.fillStyle='#fff8df';x.textAlign='center';x.fillText(label,ex+9*dpr,ey+4.5*dpr);x.textAlign='left'}}}
  // ライバルが画面外でも、端のマーカーで位置が分かる
  if(G&&!mkView.overview)for(const o of charOrder){
    if(o.i===G.turn)continue
    if(o.cx>18*dpr&&o.cx<W-18*dpr&&o.cy>18*dpr&&o.cy<H-18*dpr)continue
    const ex=Math.max(34*dpr,Math.min(W-34*dpr,o.cx)),ey=Math.max(24*dpr,Math.min(H-24*dpr,o.cy))
    const ang=Math.atan2(o.cy-H/2,o.cx-W/2)
    x.beginPath();x.roundRect(ex-31*dpr,ey-13*dpr,62*dpr,26*dpr,13*dpr)
    x.fillStyle='rgba(23,57,77,.9)';x.fill();x.strokeStyle=o.p.color;x.lineWidth=2.2*dpr;x.stroke()
    x.save();x.translate(ex-19*dpr,ey);x.rotate(ang);x.fillStyle=o.p.color
    x.beginPath();x.moveTo(7*dpr,0);x.lineTo(-5*dpr,-5*dpr);x.lineTo(-5*dpr,5*dpr);x.closePath();x.fill();x.restore()
    x.fillStyle='#fff8df';x.font=`900 ${10*dpr}px system-ui`;x.textAlign='center'
    x.fillText(o.p.name,ex+8*dpr,ey+3.5*dpr);x.textAlign='left'
  }
  // 粒子
  particles=particles.filter(pt=>time-pt.born<pt.life)
  for(const pt of particles){const age=(time-pt.born)/1000,k=(time-pt.born)/pt.life
    const q=proj(pt.x+pt.vx*age,pt.y+pt.vy*age+16*age*age)
    x.save();x.translate(q.x,q.y);x.rotate(pt.rot+age*5);x.globalAlpha=1-k;x.fillStyle=pt.color
    const ps=pt.size*zk*dpr
    if(pt.shape===0){x.beginPath();x.arc(0,0,ps,0,7);x.fill()}
    else if(pt.shape===1)x.fillRect(-ps,-ps*.55,ps*2,ps*1.1)
    else{x.font=`${ps*3.4}px system-ui`;x.textAlign='center';x.fillText('✦',0,ps)}
    x.restore()}
  x.globalAlpha=1
  // 浮き文字
  floaters=floaters.filter(f=>time-f.born<1500)
  for(const f of floaters){const k=(time-f.born)/1500
    x.globalAlpha=1-k*k;x.font=`900 ${14*zk*dpr}px system-ui`;x.textAlign='center'
    const q=proj(f.x,f.y),cx=q.x,cy=q.y-(30+k*32)*zk*dpr+f.dy*dpr
    x.lineWidth=3.6*dpr;x.strokeStyle='#17394d';x.strokeText(f.text,cx,cy)
    x.fillStyle=f.color;x.fillText(f.text,cx,cy);x.textAlign='left'}
  x.globalAlpha=1
  // 目的地発表・ゴールお迎え・決算・カードのシーン演出
  if(mkScene){
    const age=time-mkScene.start
    const titles={dest:mkScene.final?'目的地決定！':'目的地は…？',goal:'目的地に到着！',settle:'3月決算！',card:'カード使用！'}
    const pop=reduced?1:Math.min(1,age/260),scale=.75+.25*(1-Math.pow(1-pop,3))
    if(!reduced&&(mkScene.type==='goal'||(mkScene.type==='dest'&&mkScene.final))){ // 紙吹雪
      const cols=['#ff7fa5','#ffd93d','#7fe0c3','#8fd8ff','#c9b8f5','#ff9f43']
      for(let i=0;i<46;i++){const fx=((i*97+((time/9)*(1+i%3)))%(W+30))-15
        const fy=((i*61+time/7*(1+i%4))%(H*.72))-10
        x.save();x.translate(fx,fy);x.rotate(time/300+i);x.globalAlpha=.85
        x.fillStyle=cols[i%cols.length];x.fillRect(-3.4*dpr,-2*dpr,6.8*dpr,4*dpr);x.restore()}
      x.globalAlpha=1}
    x.save();x.translate(W/2,54*dpr);x.scale(scale,scale)
    const bw2=Math.min(W*.46,168*dpr)
    x.fillStyle='#a81f24' // リボンの尾
    for(const sgn of[-1,1]){x.beginPath();x.moveTo(sgn*(bw2-6*dpr),-8*dpr);x.lineTo(sgn*(bw2+22*dpr),-16*dpr)
      x.lineTo(sgn*(bw2+15*dpr),0);x.lineTo(sgn*(bw2+22*dpr),16*dpr);x.lineTo(sgn*(bw2-6*dpr),10*dpr);x.closePath();x.fill()}
    x.beginPath();x.roundRect(-bw2,-30*dpr,bw2*2,60*dpr,14*dpr)
    const rg=x.createLinearGradient(0,-30*dpr,0,30*dpr)
    if(mkScene.type==='settle'){rg.addColorStop(0,'#2e7d5b');rg.addColorStop(1,'#1e5c40')}
    else if(mkScene.type==='card'){rg.addColorStop(0,'#5b4a9e');rg.addColorStop(1,'#3d2d73')}
    else{rg.addColorStop(0,'#e63b3b');rg.addColorStop(1,'#b01e24')}
    x.fillStyle=rg;x.fill();x.strokeStyle='#ffcf3d';x.lineWidth=3*dpr;x.stroke()
    x.strokeStyle='rgba(255,248,223,.65)';x.lineWidth=1.2*dpr
    x.beginPath();x.roundRect(-bw2+5*dpr,-25*dpr,bw2*2-10*dpr,50*dpr,10*dpr);x.stroke()
    x.textAlign='center';x.lineWidth=4*dpr;x.strokeStyle='rgba(90,20,10,.55)'
    x.font=`900 ${23*dpr}px system-ui`;x.fillStyle='#ffe565'
    x.strokeText(titles[mkScene.type]||'',0,-3*dpr);x.fillText(titles[mkScene.type]||'',0,-3*dpr)
    x.font=`900 ${14*dpr}px system-ui`;x.fillStyle='#fff8df'
    const sub=mkScene.type==='dest'?(mkScene.final?'目指せ！ '+mkScene.candidate+'駅':mkScene.candidate+'…？')
      :mkScene.type==='goal'?'みんなが駅でお迎えしているよ！'
      :mkScene.type==='settle'?'物件の収益を計算中…'
      :(mkScene.cardName||'')
    x.strokeText(sub,0,19*dpr);x.fillText(sub,0,19*dpr);x.textAlign='left';x.restore()
    if(mkScene.type==='card'&&mkScene.cardIcon){
      const flip=reduced?1:Math.abs(Math.cos(Math.min(1,age/620)*Math.PI))
      x.save();x.translate(W/2,H*.42);x.scale(Math.max(.12,flip),1);x.rotate(reduced?0:Math.sin(age/180)*.05)
      x.beginPath();x.roundRect(-52*dpr,-72*dpr,104*dpr,144*dpr,14*dpr)
      const cg=x.createLinearGradient(0,-72*dpr,0,72*dpr);cg.addColorStop(0,'#fff3c4');cg.addColorStop(1,'#ffd9ec')
      x.fillStyle=cg;x.fill();x.strokeStyle='#fff';x.lineWidth=3*dpr;x.stroke()
      x.font=`${46*dpr}px system-ui`;x.textAlign='center';x.fillText(mkScene.cardIcon,0,-8*dpr)
      x.fillStyle='#4a2e4d';x.font=`900 ${14*dpr}px system-ui`;x.fillText(mkScene.cardName||'',0,28*dpr)
      x.font=`700 ${10*dpr}px system-ui`;x.fillStyle='#7a5a7d';x.fillText(mkScene.cardDesc||'',0,48*dpr)
      x.textAlign='left';x.restore()
    }
  }
  drawDiceFx(x,W,H,time,dpr)
  // オバケ登場の暗転
  const gAge=time-ghostFx
  if(ghostFx&&gAge<900){x.fillStyle=`rgba(35,22,70,${.34*Math.sin(Math.PI*gAge/900)})`;x.fillRect(0,0,W,H)}
}
async function destinationReveal(token,first=false){
  if(!G||token!==runToken)return
  const dest=ST[G.dest]
  const candidates=STATIONS.filter(q=>q.type==='prop'&&!q.minor)
  mkScene={type:'dest',start:performance.now(),candidate:dest.name,final:false,first}
  mkCameraFocus={x:dest.x,y:dest.y,s:6.6}
  Snd.se('whistle')
  const cycles=reduced?1:14
  for(let i=0;i<cycles;i++){
    if(token!==runToken){mkScene=null;mkCameraFocus=null;return}
    const c=candidates[(i*7+rnd(candidates.length))%candidates.length]
    mkScene.candidate=c.name
    setAction(`<div class="mk-card mk-scene-card mk-dest-card">
      <div class="mk-ribbon">${first?'さいしょの':''}${rb('目的地','もくてきち')}は…？</div>
      <div class="mk-roulette">${c.name}<small>${c.yomi||''}</small></div>
      <p class="mk-note">みんなで見守ろう… どこになるかな？</p></div>`)
    Snd.se('click');drawMap()
    await sleep(reduced?80:75+i*13)
  }
  mkScene={type:'dest',start:performance.now(),candidate:dest.name,final:true,first}
  Snd.se('arrive');Snd.se('sparkle');celebrate(G.players[0],G.dest)
  G.players.forEach(q=>setMood(q,'happy',2400))
  log(`🚩 目的地は${dest.name}（${dest.yomi||''}）に決まりましたぞ！`)
  renderStatus()
  setAction(`<div class="mk-card mk-scene-card mk-dest-card">
    <div class="mk-ribbon">${rb('目的地','もくてきち')}${rb('決定','けってい')}！</div>
    <div class="mk-aim">${rb('目指','めざ')}せ！ ${dest.name}${rb('駅','えき')}（${dest.yomi||''}）</div>
    <div class="mk-distances">${G.players.map(q=>`<span style="--c:${q.card||q.color}"><b>${q.icon||''} ${q.name}</b> あと${dist(q.pos,G.dest)}マス</span>`).join('')}</div>
    <button class="mk-btn primary big mk-depart" data-act="ok"><span class="mk-depart-main">🎲 ${first?'しゅっぱつ！':'つぎの目的地へ！'} 🚂</span></button></div>`)
  drawMap()
  await waitChoice()
  mkScene=null;mkCameraFocus=null
  if(token!==runToken)return
  const curP=G.players[G.turn];mkView.x=ST[curP.pos].x;mkView.y=ST[curP.pos].y;mkView.s=MK_ZOOM // 現在地へ即座に戻す
  renderStatus()
}
function renderLog(){const el=$('mk-log');if(el&&G)el.innerHTML=
  `<div class="mk-conductor"><span aria-hidden="true">🧑‍✈️</span><small>${rb('車掌','しゃしょう')}さん</small></div>`+
  `<div class="mk-log-lines">${(G.log.length?G.log.slice(0,1):['みかわの旅へ、しゅっぱつ！']).map(m=>`<div>${m}</div>`).join('')}</div>`}
function renderStatus(){
  if(!G)return
  $('mk-when').innerHTML=`<small>${G.year}${rb('年目','ねんめ')}</small><b>${G.month}${rb('月','がつ')}</b>`
  const d=ST[G.dest],cur=G.players[G.turn]
  const dd=cur?dist(cur.pos,G.dest):0
  const dirs=['➡️','↘️','⬇️','↙️','⬅️','↖️','⬆️','↗️']
  const ang=cur?Math.atan2(d.y-ST[cur.pos].y,d.x-ST[cur.pos].x):0
  const arrow=dd===0?'🎉':dirs[Math.round(((ang*180/Math.PI)+360)%360/45)%8]
  $('mk-dest').innerHTML=`<span class="mk-dest-flag" aria-hidden="true">🚩</span><span class="mk-dest-name">${rb('目的地','もくてきち')}：<b>${d.name}</b></span><span class="mk-dest-left">${arrow} あと${dd}マス</span><span aria-hidden="true">🍑</span>`
  $('mk-players').innerHTML=G.players.map((p,i)=>
    `<div class="mk-chip${G.turn===i&&!G.over?' turn':''}" style="--c:${p.card||p.color};--cd:${p.cardDark||p.dark}">
      <i class="mk-pno">${i+1}P</i>
      <b>${p.name}${G.poverty===i?' 👻':''}<span class="mk-picon" aria-hidden="true">${p.icon||'🚃'}</span></b>
      <span class="mk-money">${fmt(p.money)}</span><small title="資産${Math.round(assets(p))}万円">${ST[p.pos].mid?'線路上':ST[p.pos].name} → あと${dist(p.pos,G.dest)}マス</small></div>`).join('')
  drawMap()
}
function setAction(html){$('mk-action').innerHTML=html}
function waitChoice(){return new Promise(res=>{choiceResolve=res})}
// QR参加者の番は、相手の端末からの選択を待つ（切断したら自動で進める）
function waitChoiceFor(p){
  const id=++choiceSeq;currentChoice={id,seat:p.i}
  const token=runToken
  if(!p.remote)return waitChoice().then(v=>{if(currentChoice?.id===id)currentChoice=null;return v})
  const actionEl=$('mk-action');actionEl?.classList.add('mk-remote-wait')
  return new Promise(res=>{
    let done=false
    const finish=v=>{if(done)return;done=true;clearInterval(timer)
      actionEl?.classList.remove('mk-remote-wait')
      if(currentChoice?.id===id)currentChoice=null;res(v)}
    choiceResolve=v=>finish(v)
    const timer=setInterval(()=>{
      if(token!==runToken){finish(null);return}
      const inp=mkRoom?.input(p.i)
      if(inp?.mk&&inp.mk.id===id){finish(inp.mk.value);return}
      if(!remoteConnected(p)){
        const btns=[...document.querySelectorAll('#mk-action button:not(:disabled)')]
        const btn=btns.find(b=>b.dataset.act==='ok')||btns.find(b=>b.dataset.act==='dice')||btns[0]
        finish(btn?choiceValue(btn):'ok')
      }
    },130)
  })
}
function choose(v){if(choiceResolve){const r=choiceResolve;choiceResolve=null;r(v)}}

// ---- ターン進行 ----
async function playGame(token){
  while(!G.over&&token===runToken){
    for(let i=0;i<4&&token===runToken;i++){
      G.turn=i;renderStatus()
      await takeTurn(G.players[i],token)
      if(G.over||token!==runToken)return
    }
    // 月が進む
    G.month++
    if(G.month>12){G.month=3;await settlement(token);if(G.over||token!==runToken)return}
  }
}
async function settlement(token){
  mkScene={type:'settle',start:performance.now()};mkCameraFocus=null
  Snd.se('settle');Snd.se('sparkle')
  G.players.forEach((p,i)=>setTimeout(()=>{burst(p.pos,['#ffd93d','#ffe9a3','#ffb347'],22,1);Snd.se('coin')},i*160))
  const rows=G.players.map(p=>{const inc=income(p);p.money+=inc;return{p,inc}})
  const last=G.year>=G.years
  log(`🧾 ${G.year}年目の決算！ 物件の収益が入ったよ`)
  renderStatus()
  setAction(`<div class="mk-card mk-scene-card"><h3>🧾 3月決算！ ${G.year}年目の物件収益</h3><p class="mk-note">持っている物件から、収益率ぶんのお金が入るよ。同じ駅を全部そろえると1.5倍！</p>`+
    rows.map(({p,inc})=>`<div class="mk-row"><span style="color:${p.dark}">● ${p.name}<small> 物件${p.props.length}件</small></span><span>収益 <b data-count="${inc}">+0万円</b></span><b>資産 ${fmt(assets(p))}</b></div>`).join('')+
    `<button class="mk-btn primary" data-act="ok">${last?'最終結果へ':'つぎの年へ'}</button></div>`)
  document.querySelectorAll('#mk-action [data-count]').forEach(el=>{
    const target=Number(el.dataset.count),t0=performance.now()
    const tick=now=>{const k=Math.min(1,(now-t0)/950),e=1-Math.pow(1-k,3)
      el.textContent='+'+fmt(target*e);if(k<1&&token===runToken)requestAnimationFrame(tick)}
    requestAnimationFrame(tick)})
  await waitChoice();mkScene=null;if(token!==runToken)return
  if(last){G.over=true;renderStatus();showResult();return}
  G.year++;G.month=4
  log(`🌸 ${G.year}年目のはじまり！ 目的地は ${ST[G.dest].name}`)
}
function showResult(){
  Snd.se('arrive');Snd.se('sparkle');Snd.stopBgm()
  const rank=[...G.players].sort((a,b)=>assets(b)-assets(a))
  setAction(`<div class="mk-card"><h3>🏆 最終結果</h3>`+
    rank.map((p,i)=>`<div class="mk-row"><span>${['🥇','🥈','🥉','4位'][i]} <b style="color:${p.dark}">${p.name}</b>${p.human?'':'（COM）'}</span><span>所持金 ${fmt(p.money)}</span><b>総資産 ${fmt(assets(p))}</b></div>`).join('')+
    `<p class="mk-note">優勝は ${rank[0].name}！ 三河めぐり、おつかれさま！</p>
     <button class="mk-btn primary" data-act="again">もういちど</button>
     <button class="mk-btn" data-act="menu">ミニゲームへ</button></div>`)
  celebrate(rank[0]);G.players.forEach(p=>{if(p!==rank[0])setMood(p,'sad',2400)});log(`🏆 優勝は ${rank[0].name}！`)
}
async function takeTurn(p,token){
  renderStatus()
  // びんぼうオバケのいたずら
  if(G.poverty===p.i)await povertyMischief(p,token)
  if(token!==runToken)return
  let diceCount=1,forced=null
  // カード使用（サイコロの前）
  if(humanActive(p)){
    while(true){
      const usable=p.cards.filter(c=>c!=='barrier')
      setAction(`<div class="mk-turn" style="--c:${p.card||p.color};--cd:${p.cardDark||p.dark}"><b>${p.icon||''} ${p.name}の番</b><span>${ST[p.pos].mid?ST[p.pos].name:ST[p.pos].name+'駅'}・${fmt(p.money)}・🚩あと${dist(p.pos,G.dest)}マス</span></div>
        ${usable.length?`<div class="mk-cards">${usable.map((c,i)=>`<button class="mk-cardbtn" data-card="${c}">${CARDS[c].icon} ${CARDS[c].name}<small>${CARDS[c].desc}</small></button>`).join('')}</div>`:''}
        <button class="mk-btn primary big mk-depart" data-act="dice"><span class="mk-depart-sub">＼ サイコロを${rb('振','ふ')}る！ ／</span><span class="mk-depart-main">🎲 しゅっぱつ！ 🚂</span></button>`)
      const v=await waitChoiceFor(p);if(token!==runToken)return
      if(v==='dice')break
      const used=await useCard(p,v,token)
      if(used==='dice2')diceCount=2
      if(used==='dice3')diceCount=3
      if(used==='six')forced=6
      if(token!==runToken)return
      if(used==='moved')return // ワープ等で移動完了扱い→到着処理済み
    }
  }else{
    setAction(`<div class="mk-turn" style="--c:${p.card||p.color};--cd:${p.cardDark||p.dark}"><b>${p.icon||''} ${p.name}（COM）の番</b><span>${ST[p.pos].mid?ST[p.pos].name:ST[p.pos].name+'駅'}・${fmt(p.money)}・🚩あと${dist(p.pos,G.dest)}マス</span></div>`)
    await sleep(650);if(token!==runToken)return
    const d=dist(p.pos,G.dest)
    const ci=p.cards.findIndex(c=>(c==='limited'&&d>=24)||(c==='express'&&d>=18)||(c==='six'&&d===6))
    if(ci>=0){const c=p.cards.splice(ci,1)[0];log(`${p.name}は ${CARDS[c].name} を使った！`);Snd.se('card')
      diceCount=c==='limited'?3:c==='express'?2:1;if(c==='six')forced=6
      mkScene={type:'card',start:performance.now(),cardName:CARDS[c].name,cardIcon:CARDS[c].icon,cardDesc:CARDS[c].desc}
      setAction(`<div class="mk-card mk-scene-card"><h3>${CARDS[c].icon} ${CARDS[c].name}</h3><p>${p.name}がカードを使った！ ${CARDS[c].desc}</p></div>`)
      drawMap();await sleep(reduced?250:850);mkScene=null;if(token!==runToken)return}
  }
  // サイコロ（転がるアニメーション＋音）
  Snd.se('dice');Snd.se('pop')
  const diceVals=forced?[forced]:Array.from({length:diceCount},()=>1+rnd(6))
  const steps=diceVals.reduce((a,b)=>a+b,0)
  diceFx={values:diceVals,start:performance.now()}
  setMood(p,'happy',1200)
  log(`🎲 ${p.name}は ${steps} 出た！`)
  setAction(`<div class="mk-dice">🎲 ${p.name}は ${steps} マス${rb('進','すす')}む！ 🚂</div>`)
  await sleep(reduced?350:1180);if(token!==runToken)return
  Snd.se('whistle')
  await moveSteps(p,steps,token)
}
async function useCard(p,key,token){
  const i=p.cards.indexOf(key);if(i<0)return null
  p.cards.splice(i,1);Snd.se('card');Snd.se('sparkle');burst(p.pos,['#fff3a6','#ffd93d','#ffb7d5'],24,1);floater(p.pos,CARDS[key].icon+' '+CARDS[key].name);setMood(p,'happy',1400);log(`${p.name}は ${CARDS[key].name} を使った！`)
  mkScene={type:'card',start:performance.now(),cardName:CARDS[key].name,cardIcon:CARDS[key].icon,cardDesc:CARDS[key].desc}
  setAction(`<div class="mk-card mk-scene-card"><h3>${CARDS[key].icon} ${CARDS[key].name}</h3><p>${p.name}がカードを使った！ ${CARDS[key].desc}</p></div>`)
  drawMap();await sleep(reduced?250:900);mkScene=null;if(token!==runToken)return null
  if(key==='express')return 'dice2'
  if(key==='limited')return 'dice3'
  if(key==='six')return 'six'
  if(key==='warp'){
    const dests=STATIONS.filter(s=>!s.mid&&s.id!==p.pos)
    burst(p.pos,['#b79ced','#8fd8ff','#fff'],30,1.1);p.prev=null;p.pos=pick(dests).id;renderStatus();burst(p.pos,['#b79ced','#8fd8ff','#fff'],30,1.1);Snd.se('sparkle')
    log(`🌀 ${p.name}は ${ST[p.pos].name} にワープした！`);await sleep(700)
    await arrive(p,token);return 'moved'}
  if(key==='dest'){
    const near=STATIONS.filter(s=>s.type==='prop'&&dist(p.pos,s.id)>=10&&dist(p.pos,s.id)<=22)
    if(near.length)G.dest=pick(near).id
    log(`🎯 目的地が ${ST[G.dest].name} に変わった！`);renderStatus();await sleep(600);return null}
  if(key==='steal'){
    const others=G.players.filter(q=>q!==p).sort((a,b)=>b.money-a.money)
    const amt=Math.min(100,Math.max(0,others[0].money));others[0].money-=amt;p.money+=amt;Snd.se('cash');floater(p.pos,'+'+fmt(amt),'#ffe565');setMood(others[0],'sad',1600)
    log(`💸 ${others[0].name}から ${fmt(amt)} おすそわけしてもらった！`);renderStatus();await sleep(600);return null}
  return null
}
async function moveSteps(p,steps,token){
  for(let s=steps;s>0;s--){
    if(token!==runToken)return
    const opts=ADJ[p.pos].filter(n=>n!==p.prev||ADJ[p.pos].length===1)
    let next
    if(humanActive(p)&&opts.length>1){
      mkPreview={from:p.pos,steps:s,paths:opts.map(o=>({option:o,path:previewPath(p.pos,o,s)}))}
      mkPreviewFocus=null
      drawMap(opts)
      setAction(`<div class="mk-turn"><b>あと ${s} マス進む</b><span>🚩目的地まであと${dist(p.pos,G.dest)}マス。色の点線が進路だよ</span></div>
        <div class="mk-choices">${mkPreview.paths.map(({option:o,path})=>{const sm=previewSummary(path)
          return `<button class="mk-btn mk-route" data-go="${o}"><b>${nodeLabel(o,p.pos)}</b><small>🏁 ${sm.endName}・🚩あと${sm.destDist}マス</small></button>`}).join('')}</div>`)
      next=await waitChoiceFor(p);mkHighlight=[];mkPreview=null;mkPreviewFocus=null;if(token!==runToken)return
    }else{
      next=opts.includes(G.dest)?G.dest:nextToward(p.pos,G.dest,p.prev)
      if(!opts.includes(next))next=opts[0]
      await sleep(humanActive(p)?260:380)
    }
    p.faceX=ST[next].x>=ST[p.pos].x?1:-1
    p.anim={from:p.pos,to:next,start:performance.now(),dur:reduced?120:(p.human?520:560)}
    Snd.se('train');setTimeout(()=>Snd.se('train'),p.anim.dur*.55)
    await sleep(p.anim.dur);if(token!==runToken)return
    p.prev=p.pos;p.pos=next;p.anim=null;renderStatus()
    if(p.pos===G.dest){await arriveDest(p,token);return}
    if(s>1)await sleep(reduced?30:110) // 駅で一拍置いて、電車の重さを出す
  }
  await arrive(p,token)
}
async function arriveDest(p,token){
  const reward=600+rnd(5)*100
  p.money+=reward;Snd.se('arrive');Snd.se('whistle');celebrate(p);floater(p.pos,'賞金 +'+fmt(reward),'#ffe565')
  mkScene={type:'goal',start:performance.now(),winner:p.i}
  mkCameraFocus={x:ST[p.pos].x,y:ST[p.pos].y,s:7.0}
  G.players.forEach(q=>setMood(q,'happy',3200))
  G.players.forEach((q,i)=>setTimeout(()=>burst(p.pos,['#ff7fa5','#ffd93d','#7fe0c3','#8fd8ff'],30,1.15),i*180))
  log(`🚩 ${p.name}が目的地 ${ST[p.pos].name} に到着！ 賞金 ${fmt(reward)}！`)
  setAction(`<div class="mk-card mk-scene-card mk-dest-card">
    <div class="mk-ribbon">${rb('目的地','もくてきち')}に${rb('到着','とうちゃく')}！</div>
    <p>${p.icon||''} ${p.name}は ${ST[p.pos].name}${rb('駅','えき')}に着いて、${rb('賞金','しょうきん')} <b>${fmt(reward)}</b> をもらった！<br>みんなが駅でお迎えしているよ🎉</p>
    <button class="mk-btn primary big mk-depart" data-act="ok"><span class="mk-depart-main">🎉 やったー！</span></button></div>`)
  renderStatus()
  drawMap()
  if(humanActive(p))await waitChoiceFor(p);else await sleep(1400)
  mkScene=null;mkCameraFocus=null
  if(token!==runToken)return
  setDest(false)
  await destinationReveal(token,false)
  if(token!==runToken)return
  // びんぼうオバケは最下位へ
  const last=[...G.players].filter(q=>q!==p).sort((a,b)=>assets(a)-assets(b))[0]
  attachPoverty(last)
  renderStatus()
  await arrive(p,token,true)
}
function attachPoverty(p){
  if(!p||G.poverty===p.i)return
  if(p.cards.includes('barrier')){
    p.cards.splice(p.cards.indexOf('barrier'),1)
    log(`🛡️ ${p.name}のバリアカードが、びんぼうオバケをはね返した！`);Snd.se('card');return}
  G.poverty=p.i;Snd.se('ghost');ghostFx=performance.now();setMood(p,'scared',2600);burst(p.pos,['#b9a7e8','#6d57a8','#e6defc'],26,.9)
  log(`👻 びんぼうオバケ「すっから」が ${p.name} に取り憑いた…！`)
}
async function povertyMischief(p,token){
  Snd.se('ghost');ghostFx=performance.now();setMood(p,'scared',2400);burst(p.pos,['#b9a7e8','#6d57a8'],20,.8)
  const kind=rnd(4);let msg=''
  if(kind===0){const amt=Math.min(p.money,50+rnd(10)*10);p.money-=amt;msg=`👻 すっからが ${p.name} のお金を ${fmt(amt)} へらした…`}
  else if(kind===1&&p.cards.length){const c=p.cards.splice(rnd(p.cards.length),1)[0];msg=`👻 すっからが ${p.name} の ${CARDS[c].name} を捨てた…`}
  else if(kind===2&&p.props.length){const pr=p.props.splice(rnd(p.props.length),1)[0]
    delete G.owners[pr.st+':'+pr.idx];const back=Math.round(pr.price/2);p.money+=back
    msg=`👻 すっからが ${ST[pr.st].name}の「${pr.name}」を勝手に売った…（${fmt(back)}）`}
  else{const amt=Math.min(p.money,30+rnd(8)*10);p.money-=amt;msg=`👻 すっからが ${p.name} のおやつ代 ${fmt(amt)} を使った…`}
  log(msg);setMood(p,'sad',2000);renderStatus()
  setAction(`<div class="mk-card ghost"><h3>👻 びんぼうオバケ「すっから」</h3><p>${msg}</p>
    ${humanActive(p)?'<button class="mk-btn primary" data-act="ok">しかたない…</button>':''}</div>`)
  if(humanActive(p))await waitChoiceFor(p);else await sleep(900)
}
async function arrive(p,token,fromDest=false){
  if(token!==runToken)return
  const s=ST[p.pos]
  // すれ違いでオバケが移る
  if(G.poverty>=0&&G.poverty!==p.i){
    const holder=G.players[G.poverty]
    if(holder.pos===p.pos){log(`👻 すっからが ${holder.name} から ${p.name} に乗り移った！`);G.poverty=-1;attachPoverty(p);renderStatus()}}
  if(s.type==='plus'||s.type==='minus'){
    const plus=s.type==='plus',amt=plus?s.amt:Math.min(p.money,s.amt)
    p.money+=plus?amt:-amt
    Snd.se(plus?'cash':'bad');if(plus){burst(p.pos,['#ffd93d','#7fe0c3','#fff3a6'],30,1.1);setMood(p,'happy',1600)}else setMood(p,'sad',1800)
    floater(p.pos,(plus?'＋':'−')+fmt(amt),plus?'#8ff5c8':'#ff9d9d')
    const msg=plus?`💰 プラスマス！ ${p.name}は ${fmt(amt)} もらった！`:`💸 マイナスマス… ${p.name}は ${fmt(amt)} はらった…`
    log(msg);renderStatus()
    setAction(`<div class="mk-card"><h3>${plus?'💰 プラス マス':'💸 マイナス マス'}</h3><p>${msg}</p>
      ${humanActive(p)?'<button class="mk-btn primary" data-act="ok">OK</button>':''}</div>`)
    if(humanActive(p))await waitChoiceFor(p);else await sleep(750)
    return}
  if(s.type==='card'){
    const c=pick(CARD_KEYS);p.cards.push(c);Snd.se('card');Snd.se('sparkle');burst(p.pos,['#fff3a6','#ffd93d'],22,.9);floater(p.pos,CARDS[c].icon+' '+CARDS[c].name);setMood(p,'happy',1500)
    log(`🃏 ${p.name}は ${CARDS[c].name} をもらった！`)
    setAction(`<div class="mk-card"><h3>🃏 カード マス</h3><p>${CARDS[c].icon} <b>${CARDS[c].name}</b> をもらった！<br><small>${CARDS[c].desc}</small></p>
      ${humanActive(p)?'<button class="mk-btn primary" data-act="ok">OK</button>':''}</div>`)
    if(humanActive(p))await waitChoiceFor(p);else await sleep(700)
    return}
  if(s.type==='event'){
    const evs=[
      ()=>{const a=100+rnd(20)*10;p.money+=a;return `🎉 ${s.name}のお祭りで ${fmt(a)} もらった！`},
      ()=>{const a=Math.min(p.money,50+rnd(15)*10);p.money-=a;return `💦 ${s.name}で落とし物をして ${fmt(a)} なくした…`},
      ()=>{const c=pick(CARD_KEYS);p.cards.push(c);return `🃏 ${s.name}の人から ${CARDS[c].name} をもらった！`},
      ()=>{const a=50+rnd(10)*10;p.money+=a;return `🍡 ${s.name}の名物を売って ${fmt(a)} もうけた！`},
    ]
    const msg=pick(evs)();log(msg);const bad=msg.includes('なくした');Snd.se(bad?'bad':'card');if(bad)setMood(p,'sad',1800);else{burst(p.pos,['#ffd93d','#7fe0c3','#ffb7d5'],24,1);setMood(p,'happy',1500)}renderStatus()
    setAction(`<div class="mk-card"><h3>✨ イベント マス</h3><p>${msg}</p>
      ${humanActive(p)?'<button class="mk-btn primary" data-act="ok">OK</button>':''}</div>`)
    if(humanActive(p))await waitChoiceFor(p);else await sleep(700)
    return}
  if(s.type==='pass'){
    log(`🚃 ${p.name}は ${s.name}駅（${s.yomi}）に着いた`)
    setAction(`<div class="mk-turn"><b>🚃 ${s.name}駅</b><span>${(LINE_OF[s.id]||[]).join('・')}</span></div>`)
    await sleep(humanActive(p)?650:350)
    return}
  // 物件駅
  const list=s.props.map((pr,idx)=>({name:pr[0],price:pr[1],rate:pr[2],idx,owner:G.owners[s.id+':'+idx]}))
  if(humanActive(p)&&!list.some(pr=>pr.owner===undefined&&p.money>=pr.price)){
    log(`🚃 ${p.name}は ${s.name}駅（${s.yomi}）に着いた`)
    setAction(`<div class="mk-turn"><b>🚃 ${s.name}駅</b><span>${(LINE_OF[s.id]||[]).join('・')}・🚩あと${dist(p.pos,G.dest)}マス</span></div>`)
    await sleep(600);return}
  if(humanActive(p)){
    while(true){
      const cur=s.props.map((pr,idx)=>({name:pr[0],price:pr[1],rate:pr[2],idx,owner:G.owners[s.id+':'+idx]}))
      setAction(`<div class="mk-card"><h3>🏠 ${s.name}（${s.yomi||''}）の物件</h3>
        <p class="mk-note">所持金 ${fmt(p.money)}・決算で収益率ぶん入るよ。全部そろえると収益1.5倍！</p>
        ${cur.map(pr=>`<div class="mk-row"><span>${pr.name}<small> 収益率${pr.rate}%</small></span>
          ${pr.owner!==undefined?`<span style="color:${G.players[pr.owner].dark}">● ${G.players[pr.owner].name}のもの</span>`
            :`<button class="mk-btn small" data-buy="${pr.idx}" ${p.money<pr.price?'disabled':''}>${fmt(pr.price)}で買う</button>`}</div>`).join('')}
        <button class="mk-btn primary" data-act="ok">買わないで進む</button></div>`)
      const v=await waitChoiceFor(p);if(token!==runToken)return
      if(v==='ok')break
      const pr=cur[Number(v)]
      if(pr&&pr.owner===undefined&&p.money>=pr.price){
        p.money-=pr.price;G.owners[s.id+':'+pr.idx]=p.i
        p.props.push({st:s.id,idx:pr.idx,name:pr.name,price:pr.price,rate:pr.rate})
        Snd.se('cash');celebrate(p);floater(p.pos,'🏠 '+pr.name+' GET!','#ffe565',-16);log(`🏠 ${p.name}は ${s.name}の「${pr.name}」を ${fmt(pr.price)} で買った！`);renderStatus();await sleep(reduced?60:520);if(token!==runToken)return}
    }
  }else{
    const buyable=list.filter(pr=>pr.owner===undefined&&p.money>=pr.price+200)
      .sort((a,b)=>b.rate-a.rate)
    if(buyable.length&&Math.random()<.85){
      const pr=buyable[0];p.money-=pr.price;G.owners[s.id+':'+pr.idx]=p.i
      p.props.push({st:s.id,idx:pr.idx,name:pr.name,price:pr.price,rate:pr.rate})
      Snd.se('cash');celebrate(p);floater(p.pos,'🏠 '+pr.name+' GET!','#ffe565',-16);log(`🏠 ${p.name}は ${s.name}の「${pr.name}」を ${fmt(pr.price)} で買った！`);renderStatus()
      setAction(`<div class="mk-turn"><b>${p.name}が物件を買った！</b><span>${s.name}「${pr.name}」${fmt(pr.price)}</span></div>`)
      await sleep(700)
    }
  }
}

// ---- 画面セットアップ ----
export function setupMikawa(opts={}){
  mkRoom=opts.room??null;mkOpenRoom=opts.openRoom??null
  const panel=$('mikawa-race');if(!panel)return
  cv=$('mk-canvas');ctx2=cv.getContext('2d')
  const setupEl=$('mk-setup'),gameEl=$('mk-game')
  let humans=1,years=2
  function showSetup(){
    setupEl.hidden=false;gameEl.hidden=true
    setupEl.innerHTML=`<div class="mk-card setup">
      <div class="mk-cast">${CHARS.map((c,i)=>`<span style="--c:${c.card}"><i>${c.icon}</i>${i+1}P ${c.name}</span>`).join('')}</div>
      <p class="mk-setup-copy">🚃 ${rb('電車','でんしゃ')}に乗ってサイコロの目だけ進み、<span class="mk-nw">${rb('目的地','もくてきち')}を${rb('目指','めざ')}そう！</span><br>🏠 ${rb('駅','えき')}では${rb('物件','ぶっけん')}を買えて、3月の${rb('決算','けっさん')}で${rb('収益','しゅうえき')}がもらえるよ。<br>🟢＋はお金ゲット、🔴−はお支払い、🃏はカード、<span class="mk-nw">✨はイベント。</span>👻びんぼうオバケ「すっから」に気をつけて！</p>
      <div class="mk-opt"><span>${rb('人間','にんげん')}の${rb('人数','にんずう')}</span><div>${[1,2,3,4].map(n=>`<button class="mk-btn small${humans===n?' sel':''}" data-humans="${n}">${n}人${n>1?'（交代）':''}</button>`).join('')}</div>
      <small>残りはCOMが担当。最大4人対戦（全119駅・10路線）</small></div>
      <div class="mk-opt"><button class="mk-btn" data-act="qr">📷 QRで なかまを呼ぶ</button>
      <small id="mk-attendance">QRを読み取った なかまは、自分の端末で操作できるよ（2P〜4P）</small></div>
      <div class="mk-opt"><span>${rb('対戦年数','たいせんねんすう')}</span><div>${[1,2,3].map(n=>`<button class="mk-btn small${years===n?' sel':''}" data-years="${n}">${n}年</button>`).join('')}</div>
      <small>1年＝4月〜3月の12か月。毎年3月のあと決算</small></div>
      <button class="mk-btn primary big mk-depart" data-act="start"><span class="mk-depart-sub">＼ みかわの旅へ ／</span><span class="mk-depart-main">🎲 しゅっぱつ！ 🚂</span></button></div>`
  }
  function start(){
    pauseMusic();Snd.ensure();Snd.startBgm()
    newGame(humans,years,mkRoom?mkRoom.seats():[])
    setupEl.hidden=true;gameEl.hidden=false;mkHighlight=[];mkPreview=null;mkPreviewFocus=null;diceFx=null;particles=[];floaters=[]
    log('みんな岡崎（おかざき）からスタート！所持金は1000万円ですぞ！')
    renderStatus()
    const token=++runToken
    ;(async()=>{await destinationReveal(token,true);if(token===runToken)playGame(token)})()
  }
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return
    Snd.ensure()
    if(b.dataset.humans){humans=Number(b.dataset.humans);Snd.se('click');showSetup();return}
    if(b.dataset.years){years=Number(b.dataset.years);Snd.se('click');showSetup();return}
    if(b.dataset.act==='qr'){mkOpenRoom?.();return}
    if(b.dataset.act==='start'){start();return}
    if(b.dataset.act==='again'){showSetup();return}
    if(b.dataset.act==='menu'){$('mk-leave').click();return}
    if(b.dataset.card){choose(b.dataset.card);return}
    if(b.dataset.go){choose(b.dataset.go);return}
    if(b.dataset.buy!==undefined&&b.dataset.buy!==''){choose(b.dataset.buy);return}
    if(b.dataset.act)choose(b.dataset.act)
  })
  panel.addEventListener('pointerover',e=>{
    const b=e.target.closest?.('[data-go]');if(b&&mkPreview){mkPreviewFocus=b.dataset.go;drawMap()}
  })
  panel.addEventListener('focusin',e=>{
    const b=e.target.closest?.('[data-go]');if(b&&mkPreview){mkPreviewFocus=b.dataset.go;drawMap()}
  })
  cv.addEventListener('pointerdown',e=>{
    if(!G||!choiceResolve||!document.querySelector('#mk-action [data-go]'))return
    const r=cv.getBoundingClientRect()
    const sx=e.clientX-r.left,sy=e.clientY-r.top
    const mul=Math.max(.72,Math.min(1.18,.78+.4*(sy/r.height)))
    const spread=1+(MK_SPREAD-1)*Math.max(0,Math.min(1,(mkView.s-1)/2))
    const mx=mkView.x+(sx/r.width-.5)*100/(mkView.s*spread*mul)
    const my=mkView.y+(sy/r.height-.54)*100/(mkView.s*spread*MK_TILT)
    let best=null,bd=14/mkView.s
    for(const id of mkHighlight){const s=ST[id];const d=Math.hypot(s.x-mx,(s.y-my)*1.4);if(d<bd){bd=d;best=s}}
    if(best)choose(best.id)
  })
  const loop=time=>{if(panel.hidden){rafId=null;return}
    if(!setupEl.hidden){const el=$('mk-attendance')
      if(el){const seats=mkRoom?mkRoom.seats():[]
        const text=seats.length?seats.map(seat=>seat+1+'P接続完了').join(' · ')+'（自分の端末で操作）'
          :'QRを読み取った なかまは、自分の端末で操作できるよ（2P〜4P）'
        if(el.textContent!==text){el.textContent=text
          if(seats.length&&humans<seats.length+1){humans=Math.min(4,seats.length+1);showSetup()}}}}
    drawMap(null,time);rafId=requestAnimationFrame(loop)}
  $('mikawa-select').onclick=()=>{
    $('quick-menu').hidden=true;$('quick-match').hidden=true
    const air=$('air-race');if(air)air.hidden=true
    panel.hidden=false
    if(mkRoom)humans=Math.max(humans,Math.min(4,mkRoom.seats().length+1))
    showSetup();pauseMusic();Snd.ensure()
    if(!rafId)rafId=requestAnimationFrame(loop)
  }
  $('mk-leave').onclick=()=>{
    runToken++;choose(null);Snd.stopBgm();panel.hidden=true;$('quick-menu').hidden=false;playMiniMusic('menu');mkHighlight=[];mkPreview=null;mkPreviewFocus=null;mkScene=null;mkCameraFocus=null;diceFx=null
  }
  $('mk-sound').onclick=()=>{Snd.muted=!Snd.muted
    if(Snd.master)Snd.master.gain.value=Snd.muted?0:.9
    $('mk-sound').textContent=Snd.muted?'🔇':'🔊'}
  window.addEventListener('resize',()=>{if(!panel.hidden)drawMap()})
  const zoomBtn=$('mk-zoom')
  if(zoomBtn)zoomBtn.onclick=()=>{mkView.overview=!mkView.overview
    zoomBtn.textContent=mkView.overview?'🔍 拡大':'🗺 全体';Snd.se('click')}
  // 検証用フック
  window.__mikawa={get state(){return G},stations:STATIONS,lines:LINES,get view(){return mkView},
    debugPoverty(){if(G){attachPoverty(G.players[0]);renderStatus()}},
    debugDest(){if(G){G.dest=ADJ[G.players[0].pos][0];renderStatus()}},
    debugSettle(){if(G){G.month=12;G.turn=3}},
    debugBuy(){if(G){const p=G.players[0];p.pos='toyotashi';p.money=5000;G.turn=0;renderStatus();arrive(p,runToken)}},
    debugDice(){diceFx={values:[6,4],start:performance.now()}},
    debugCelebrate(){if(G)celebrate(G.players[0])},
    mids:MIDS,stationCount:STATION_COUNT,dist,pathTo,
    debugArrive(type){if(G){const m=MIDS.find(m=>m.type===type);if(m){G.players[0].pos=m.id;G.turn=0;renderStatus();arrive(G.players[0],runToken)}}},
    debugZoom(){mkView.s=MK_ZOOM;mkView.overview=false;drawMap()},
    get visibleStations(){return mkVisibleStations},decor:DECOR,
    landmarks:LANDMARKS,get preview(){return mkPreview},previewPath,
    debugMove(n){if(G){G.turn=0;moveSteps(G.players[0],n,runToken)}},
    debugDestReveal(){if(G)destinationReveal(runToken,true)},
    debugGoal(){if(G){G.players[0].pos=G.dest;G.turn=0;renderStatus();arriveDest(G.players[0],runToken)}},
    debugSettleScene(){if(G)settlement(runToken)},
    get scene(){return mkScene},
    setRoom(r){mkRoom=r},frame:()=>mikawaFrame(),get choice(){return currentChoice} }
  function mikawaFrame(){
    if(panel.hidden)return null
    if(!G||!setupEl.hidden)return {mode:'mikawa',phase:'setup',seats:mkRoom?mkRoom.seats():[]}
    const now=performance.now()
    return {mode:'mikawa',phase:G.over?'over':'play',year:G.year,month:G.month,turn:G.turn,
      dest:G.dest,poverty:G.poverty,over:G.over,
      players:G.players.map(p=>({i:p.i,name:p.name,color:p.color,dark:p.dark,human:p.human,
        remote:!!p.remote,pos:p.pos,prev:p.prev,money:p.money,faceX:p.faceX,
        props:p.props.map(pr=>({price:pr.price})),cards:p.cards.length,
        mood:p.mood,moodLeft:Math.max(0,p.moodUntil-now),
        anim:p.anim?{from:p.anim.from,to:p.anim.to,k:Math.min(1,(now-p.anim.start)/p.anim.dur),dur:p.anim.dur}:null})),
      scene:mkScene?{type:mkScene.type,candidate:mkScene.candidate,final:mkScene.final,
        cardName:mkScene.cardName,cardIcon:mkScene.cardIcon,cardDesc:mkScene.cardDesc,
        winner:mkScene.winner,age:now-mkScene.start}:null,
      preview:mkPreview?{paths:mkPreview.paths,focus:mkPreviewFocus}:null,
      highlight:mkHighlight,cameraFocus:mkCameraFocus,
      dice:diceFx?{values:diceFx.values,age:now-diceFx.start}:null,
      choice:currentChoice,
      when:$('mk-when').textContent,whenHtml:$('mk-when').innerHTML,destHtml:$('mk-dest').innerHTML,
      playersHtml:$('mk-players').innerHTML,logHtml:$('mk-log').innerHTML,
      actionHtml:$('mk-action').innerHTML}
  }
  return {active:()=>!panel.hidden,frame:mikawaFrame,setRoom(r){mkRoom=r}}
}

// ---- QR参加者（ゲスト）の画面: ホストのフレームを描き、自分の番の選択を送る ----
export function setupMikawaGuest(els,sendChoice){
  cv=els.canvas;ctx2=cv.getContext('2d')
  let seat=null,frame=null,raf=null,lastActionKey='',lastStatusKey='',lastTurn=-1
  const loop=time=>{if(els.panel.hidden){raf=null;return}drawMap(null,time);raf=requestAnimationFrame(loop)}
  function apply(next,mySeat){
    seat=mySeat;frame=next
    const now=performance.now()
    G={players:next.players.map(p=>({...p,props:p.props||[],cards:new Array(p.cards||0),
        moodUntil:now+(p.moodLeft||0),
        anim:p.anim?{from:p.anim.from,to:p.anim.to,start:now-p.anim.k*p.anim.dur,dur:p.anim.dur}:null})),
      years:2,year:next.year,month:next.month,turn:next.turn,dest:next.dest,
      poverty:next.poverty,log:[],over:next.over,owners:{}}
    if(next.turn!==lastTurn&&!mkView.overview){lastTurn=next.turn;const cur=G.players[G.turn]
      if(cur&&ST[cur.pos]){mkView.x=ST[cur.pos].x;mkView.y=ST[cur.pos].y;mkView.s=MK_ZOOM}}
    mkScene=next.scene?{...next.scene,start:now-next.scene.age}:null
    mkPreview=next.preview;mkPreviewFocus=next.preview?.focus??null
    mkHighlight=next.highlight||[];mkCameraFocus=next.cameraFocus||null
    diceFx=next.dice&&next.dice.age<1350?{values:next.dice.values,start:now-next.dice.age}:null
    const statusKey=[next.when,next.destHtml,next.playersHtml,next.logHtml].join('|')
    if(statusKey!==lastStatusKey){lastStatusKey=statusKey
      els.when.innerHTML=next.whenHtml||next.when;els.dest.innerHTML=next.destHtml
      els.players.innerHTML=next.playersHtml;els.log.innerHTML=next.logHtml}
    const myTurn=!!next.choice&&next.choice.seat===seat
    const actionKey=(next.choice?.id??'-')+'|'+myTurn+'|'+next.actionHtml
    if(actionKey!==lastActionKey){lastActionKey=actionKey
      els.action.innerHTML=next.actionHtml
      els.action.querySelectorAll('button').forEach(b=>{b.disabled=!myTurn})
      els.action.classList.toggle('mk-my-turn',myTurn)}
    if(!raf)raf=requestAnimationFrame(loop)
  }
  els.action.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled||!frame?.choice||frame.choice.seat!==seat)return
    Snd.ensure();sendChoice({id:frame.choice.id,value:choiceValue(b)})
    els.action.querySelectorAll('button').forEach(x=>{x.disabled=true})
  })
  els.canvas.addEventListener('pointerdown',e=>{
    Snd.ensure();Snd.startBgm()
    if(!frame?.choice||frame.choice.seat!==seat||!mkHighlight.length)return
    const r=els.canvas.getBoundingClientRect()
    const sx=e.clientX-r.left,sy=e.clientY-r.top
    const mul=Math.max(.72,Math.min(1.18,.78+.4*(sy/r.height)))
    const spread=1+(MK_SPREAD-1)*Math.max(0,Math.min(1,(mkView.s-1)/2))
    const mx=mkView.x+(sx/r.width-.5)*100/(mkView.s*spread*mul)
    const my=mkView.y+(sy/r.height-.54)*100/(mkView.s*spread*MK_TILT)
    let best=null,bd=14/mkView.s
    for(const id of mkHighlight){const s=ST[id];const d=Math.hypot(s.x-mx,(s.y-my)*1.4);if(d<bd){bd=d;best=s}}
    if(best)sendChoice({id:frame.choice.id,value:best.id})
  })
  if(els.zoom)els.zoom.onclick=()=>{mkView.overview=!mkView.overview
    els.zoom.textContent=mkView.overview?'🔍 拡大':'🗺 全体'}
  if(els.sound)els.sound.onclick=()=>{Snd.muted=!Snd.muted
    if(Snd.master)Snd.master.gain.value=Snd.muted?0:.9
    els.sound.textContent=Snd.muted?'🔇':'🔊'}
  return {apply,stop(){Snd.stopBgm();if(raf)cancelAnimationFrame(raf);raf=null}}
}
