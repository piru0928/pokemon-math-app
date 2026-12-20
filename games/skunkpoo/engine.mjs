// ステージ1「落葉樹のささやき森」横スクロール構成（β1.1.0で大幅延長、β1.2.0でギミック追加）
// 座標: x右+, y下+。地面上面 y=560 が基準。全長約9800。
export const WORLD={w:9800,h:760,groundY:560};
const G=(x,w)=>({x,y:WORLD.groundY,w,h:220,kind:'ground'});
const P=(x,y,w,kind='log')=>({x,y,w,h:22,kind});
export function buildLevel(){
  return {
    solids:[
      G(-200,1290),                 // 0-1090 スタート草原
      P(520,452,150),P(740,372,140),
      G(1180,720),                  // 1180-1900（1050-1180 谷ジャンプ）
      P(1330,448,150),P(1560,362,150),
      G(1900,520),                  // 1900-2420 トゲ茂み区間
      P(2050,440,170),
      // 2420-2820 川（ビーバーのダムで橋）
      G(2820,760),                  // 2820-3580
      P(2980,446,150),P(3220,360,150),
      {x:3600,y:392,w:64,h:168,kind:'rock',id:'rock1'},   // ひびわれ岩1（ハコガメで破壊）
      G(3580,900),                  // 3580-4480
      P(3820,444,160),P(4060,352,160),P(4280,444,140),
      // ---- ここからβ1.1.0追加区間 ----
      G(4480,760),                  // 4480-5240 キノコの丘（分岐：上は足場ルート、下はトゲ）
      P(4580,448,150),P(4800,364,150),P(5020,448,150),
      G(5340,700),                  // 5340-6040（5240-5340 谷）
      P(5480,440,150),P(5720,352,150),P(5920,440,130),
      G(6040,820),                  // 6040-6860 岩場とトゲの回廊
      P(6180,444,150),P(6420,356,150),
      {x:6620,y:392,w:64,h:168,kind:'rock',id:'rock2'},   // ひびわれ岩2
      G(6860,760),                  // 6860-7620 高い足場の分岐（上：メモ、下：敵とトゲ）
      P(6940,452,140),P(7140,372,140),P(7340,292,150),P(7520,380,130),
      // 7620-7760 谷ジャンプ
      G(7760,820),                  // 7760-8580 ボス前の森
      P(7900,446,150),P(8140,360,150),P(8360,446,140),
      G(8580,1420),                 // 8580-10000 ボス広場〜ゴール
      P(8780,448,150),P(9180,448,150),
      // 動く足場（β1.2.0）：トゲの上・谷・高い所・谷越え
      {x:4680,y:392,w:132,h:22,kind:'moving',baseX:4680,baseY:392,axis:'x',range:190,speed:.55,phase:0},
      {x:5246,y:452,w:124,h:22,kind:'moving',baseX:5246,baseY:452,axis:'x',range:86,speed:.8,phase:1.4},
      {x:6320,y:318,w:132,h:22,kind:'moving',baseX:6320,baseY:318,axis:'y',range:74,speed:.7,phase:2.2},
      {x:7588,y:348,w:132,h:22,kind:'moving',baseX:7588,baseY:348,axis:'x',range:120,speed:.65,phase:.6},
    ],
    river:{x:2420,w:400,y:612},
    thorns:[{x:1980,w:300},{x:3920,w:190},{x:4660,w:420},{x:6220,w:260},{x:7000,w:430},{x:7980,w:220}],
    rockX:3600,
    acorns:[300,420,585,800,950,1120,1400,1630,1760,2130,2280,2560,2680,3050,3290,3450,3890,4130,4350,
      4655,4875,5095,5290,5555,5795,5985,6255,6495,6780,7010,7210,7415,7585,7690,7975,8215,8430,8680,8855,9255,9450]
      .map((x,i)=>({x,y:[500,500,400,320,500,470,396,310,500,388,500,470,470,394,308,500,392,300,392,
        396,312,396,470,388,300,388,392,304,500,400,320,240,328,470,394,308,394,500,396,396,500][i],got:false})),
    notes:[
      {id:1,x:805,y:318,title:'落ち葉のかくれ家',hidden:false,got:false,
       body:'<ruby>落<rt>お</rt></ruby>ち<ruby>葉<rt>ば</rt></ruby>の<ruby>下<rt>した</rt></ruby>には、<ruby>小<rt>ちい</rt></ruby>さな<ruby>生<rt>い</rt></ruby>き<ruby>物<rt>もの</rt></ruby>がたくさんすんでいるよ。<ruby>葉<rt>は</rt></ruby>っぱは少しずつくずれて、<ruby>土<rt>つち</rt></ruby>にもどっていくんだ。'},
      {id:2,x:2620,y:420,title:'川をつくりかえるビーバー',hidden:false,got:false,
       body:'ビーバーのダムは<ruby>川<rt>かわ</rt></ruby>の<ruby>流<rt>なが</rt></ruby>れをゆるやかにするよ。すると<ruby>水<rt>みず</rt></ruby>の<ruby>多<rt>おお</rt></ruby>い<ruby>場所<rt>ばしょ</rt></ruby>ができて、<ruby>魚<rt>さかな</rt></ruby>やカエルの<ruby>住<rt>す</rt></ruby>みかが<ruby>増<rt>ふ</rt></ruby>えるんだ。'},
      {id:3,x:4135,y:298,title:'夜の音の地図',hidden:true,got:false,
       body:'コウモリは<ruby>高<rt>たか</rt></ruby>い<ruby>声<rt>こえ</rt></ruby>を<ruby>出<rt>だ</rt></ruby>して、はね<ruby>返<rt>かえ</rt></ruby>ってきた<ruby>音<rt>おと</rt></ruby>を<ruby>聞<rt>き</rt></ruby>くよ。それで、まわりにあるものまでの<ruby>遠<rt>とお</rt></ruby>さがわかるんだ。'},
      {id:31,x:7415,y:238,title:'キノコの地下ネットワーク',hidden:true,got:false,
       body:'キノコの<ruby>根<rt>ね</rt></ruby>っこのような<ruby>糸<rt>いと</rt></ruby>は、<ruby>土<rt>つち</rt></ruby>の<ruby>中<rt>なか</rt></ruby>で<ruby>木<rt>き</rt></ruby>の<ruby>根<rt>ね</rt></ruby>とつながっているよ。<ruby>水<rt>みず</rt></ruby>や<ruby>栄養<rt>えいよう</rt></ruby>を、たがいに<ruby>渡<rt>わた</rt></ruby>し<ruby>合<rt>あ</rt></ruby>っているんだ。'},
      {id:32,x:5795,y:298,title:'冬ごもりの準備',hidden:false,got:false,
       body:'<ruby>秋<rt>あき</rt></ruby>になると、<ruby>動物<rt>どうぶつ</rt></ruby>たちは<ruby>木<rt>き</rt></ruby>の<ruby>実<rt>み</rt></ruby>を<ruby>集<rt>あつ</rt></ruby>めたり、<ruby>体<rt>からだ</rt></ruby>に<ruby>力<rt>ちから</rt></ruby>をためたりするよ。<ruby>寒<rt>さむ</rt></ruby>い<ruby>冬<rt>ふゆ</rt></ruby>を<ruby>元気<rt>げんき</rt></ruby>にすごすためなんだ。'},
    ],
    enemies:[
      {kind:'crow',x:900,y:470,baseX:900,homeY:470,range:130,t:0,alive:true},
      {kind:'mole',x:1450,y:560,baseX:1450,homeY:560,range:0,t:1.2,alive:true},
      {kind:'bee',x:1700,y:430,baseX:1700,homeY:430,range:90,t:2,alive:true},
      {kind:'frog',x:3050,y:560,baseX:3050,homeY:560,range:0,t:0,alive:true,vx:0,vy:0,hopT:1},
      {kind:'crow',x:3150,y:460,baseX:3150,homeY:460,range:150,t:1,alive:true},
      {kind:'bee',x:4250,y:420,baseX:4250,homeY:420,range:100,t:4,alive:true},
      {kind:'crow',x:4950,y:450,baseX:4950,homeY:450,range:160,t:2,alive:true},
      {kind:'owl',x:5550,y:400,baseX:5550,homeY:400,range:190,t:0,alive:true},
      {kind:'bee',x:5650,y:420,baseX:5650,homeY:420,range:110,t:1,alive:true},
      {kind:'mole',x:6450,y:560,baseX:6450,homeY:560,range:0,t:2.6,alive:true},
      {kind:'crow',x:6400,y:455,baseX:6400,homeY:455,range:150,t:3,alive:true},
      {kind:'bee',x:7250,y:425,baseX:7250,homeY:425,range:120,t:0,alive:true},
      {kind:'frog',x:8050,y:560,baseX:8050,homeY:560,range:0,t:0,alive:true,vx:0,vy:0,hopT:.4},
      {kind:'crow',x:8200,y:450,baseX:8200,homeY:450,range:170,t:2,alive:true},
    ],
    // 途中アイテム（β1.2.0）：berry=ハート回復 / gold=金どんぐり+5 / bell=なかよしゲージ+30
    items:[
      {kind:'berry',x:2380,y:498,got:false},
      {kind:'gold',x:3480,y:498,got:false},
      {kind:'bell',x:5120,y:300,got:false},
      {kind:'berry',x:5980,y:498,got:false},
      {kind:'gold',x:7560,y:316,got:false},
      {kind:'bell',x:8280,y:498,got:false},
      {kind:'berry',x:8520,y:498,got:false},
    ],
    // バネきのこ（踏むと大ジャンプ）
    springs:[{x:1886,y:560,squash:0},{x:4446,y:560,squash:0},{x:6846,y:560,squash:0},{x:7746,y:560,squash:0}],
    // 風の通り道（右へ押す。コウモリは浮き上がる）
    wind:{x:6040,w:640},
    // 丸太トンネル（中を通ると金どんぐり）
    hollow:{x:3330,w:300},
    checkpoints:[{x:1200,hit:false},{x:2860,hit:false},{x:4520,hit:false},
      {x:5400,hit:false},{x:6920,hit:false},{x:7820,hit:false},{x:8620,hit:false}],
    signs:[
      {x:330,text:'ドラッグで<ruby>移動<rt>いどう</rt></ruby>、タップでジャンプ！'},
      {x:1080,text:'<ruby>谷<rt>たに</rt></ruby>はジャンプで<ruby>渡<rt>わた</rt></ruby>ろう'},
      {x:1420,text:'モグラは<ruby>土<rt>つち</rt></ruby>から ぴょこっと<ruby>出<rt>で</rt></ruby>てくるよ'},
      {x:1860,text:'バネきのこで <ruby>大<rt>おお</rt></ruby>ジャンプ！'},
      {x:1960,text:'トゲはヤマアラシ・ハコガメ・コウモリなら<ruby>平気<rt>へいき</rt></ruby>'},
      {x:2320,text:'<ruby>川<rt>かわ</rt></ruby>はビーバーの「じゃぶじゃぶダムビルド！」で<ruby>橋<rt>はし</rt></ruby>に'},
      {x:3300,text:'<ruby>丸太<rt>まるた</rt></ruby>トンネルの<ruby>中<rt>なか</rt></ruby>に、なにかあるかも'},
      {x:3460,text:'ひびわれ<ruby>岩<rt>いわ</rt></ruby>はハコガメの<ruby>甲羅<rt>こうら</rt></ruby>アタック！'},
      {x:3980,text:'<ruby>高<rt>たか</rt></ruby>い<ruby>所<rt>ところ</rt></ruby>はコウモリで<ruby>飛<rt>と</rt></ruby>んでみよう。かくれたメモも…？'},
      {x:4520,text:'キノコの<ruby>丘<rt>おか</rt></ruby>！<ruby>上<rt>うえ</rt></ruby>は<ruby>動<rt>うご</rt></ruby>く<ruby>足場<rt>あしば</rt></ruby>、<ruby>下<rt>した</rt></ruby>はトゲだらけ'},
      {x:5520,text:'フクロウは<ruby>急<rt>きゅう</rt></ruby>に<ruby>下<rt>お</rt></ruby>りてくるよ。コウモリの<ruby>音<rt>おと</rt></ruby>でも<ruby>攻撃<rt>こうげき</rt></ruby>できる！'},
      {x:6060,text:'<ruby>風<rt>かぜ</rt></ruby>の<ruby>通<rt>とお</rt></ruby>り<ruby>道<rt>みち</rt></ruby>。コウモリは<ruby>風<rt>かぜ</rt></ruby>に<ruby>乗<rt>の</rt></ruby>って<ruby>浮<rt>う</rt></ruby>かぶよ'},
      {x:6900,text:'<ruby>高<rt>たか</rt></ruby>い<ruby>足場<rt>あしば</rt></ruby>の<ruby>先<rt>さき</rt></ruby>に、なにかありそう…コウモリの<ruby>出番<rt>でばん</rt></ruby>！'},
      {x:7800,text:'ボスの<ruby>広場<rt>ひろば</rt></ruby>はもうすぐ。みんなで<ruby>力<rt>ちから</rt></ruby>を<ruby>合<rt>あ</rt></ruby>わせよう！'},
    ],
    bossX:9150, arenaX:8660, goalX:9660,
  };
}
export const STORY_INTRO=[
  {face:0,name:'スカンプー',text:'<ruby>北<rt>きた</rt></ruby>アメリカの<ruby>森<rt>もり</rt></ruby>は、<ruby>秋<rt>あき</rt></ruby>のにおい。ぼくたち5<ruby>匹<rt>ひき</rt></ruby>は、<ruby>大<rt>おお</rt></ruby>きな<ruby>木<rt>き</rt></ruby>のてっぺんを<ruby>目指<rt>めざ</rt></ruby>して<ruby>旅<rt>たび</rt></ruby>に<ruby>出<rt>で</rt></ruby>るんだ！'},
  {face:2,name:'ビーバー',text:'でも<ruby>最近<rt>さいきん</rt></ruby>、<ruby>森<rt>もり</rt></ruby>の<ruby>動物<rt>どうぶつ</rt></ruby>たちがおびえて、あばれているらしいよ。'},
  {face:4,name:'コウモリ',text:'やっつけるんじゃなくて、<ruby>落<rt>お</rt></ruby>ち<ruby>着<rt>つ</rt></ruby>かせてあげよう。みんなの<ruby>得意<rt>とくい</rt></ruby>なわざが、きっと<ruby>役<rt>やく</rt></ruby>に<ruby>立<rt>た</rt></ruby>つよ。'},
  {face:0,name:'スカンプー',text:'それゆけ！まずは<ruby>落<rt>お</rt></ruby>ち<ruby>葉<rt>ば</rt></ruby>の<ruby>森<rt>もり</rt></ruby>を<ruby>抜<rt>ぬ</rt></ruby>けよう！'},
];
export const STORY_BOSS=[
  {face:5,name:'アライグマ',text:'シャーッ！ここは<ruby>通<rt>とお</rt></ruby>さない！ぼくの<ruby>木<rt>き</rt></ruby>の<ruby>実<rt>み</rt></ruby>、<ruby>全部<rt>ぜんぶ</rt></ruby>とる<ruby>気<rt>き</rt></ruby>だろう！'},
  {face:3,name:'ハコガメ',text:'ちがうよ。ぼくたちは、ただ<ruby>通<rt>とお</rt></ruby>りたいだけ。<ruby>落<rt>お</rt></ruby>ち<ruby>着<rt>つ</rt></ruby>いて…。'},
  {face:0,name:'スカンプー',text:'みんなのわざで、アライグマを<ruby>落<rt>お</rt></ruby>ち<ruby>着<rt>つ</rt></ruby>かせよう！おちつき100%で<ruby>友達<rt>ともだち</rt></ruby>になれるはず！'},
];
export const STORY_CLEAR=[
  {face:5,name:'アライグマ',text:'…ふう。なんだか、ほっとした。ごめんね、ぼく、<ruby>冬<rt>ふゆ</rt></ruby>の<ruby>食<rt>た</rt></ruby>べ<ruby>物<rt>もの</rt></ruby>が<ruby>心配<rt>しんぱい</rt></ruby>で…。'},
  {face:1,name:'ヤマアラシ',text:'<ruby>大丈夫<rt>だいじょうぶ</rt></ruby>。<ruby>森<rt>もり</rt></ruby>の<ruby>木<rt>き</rt></ruby>の<ruby>実<rt>み</rt></ruby>は、みんなの<ruby>分<rt>ぶん</rt></ruby>ちゃんとあるよ。'},
  {face:5,name:'アライグマ',text:'ありがとう！<ruby>大<rt>おお</rt></ruby>きな<ruby>木<rt>き</rt></ruby>への<ruby>道<rt>みち</rt></ruby>はこの<ruby>先<rt>さき</rt></ruby>だよ。<ruby>気<rt>き</rt></ruby>をつけてね！'},
];
