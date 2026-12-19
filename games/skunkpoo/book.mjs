// 生態図鑑：実在動物の写真（Wikimedia Commons、ライセンス表記付き）と生態説明（フリガナ付き）
const photo=file=>`https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=640`
const source=file=>`https://commons.wikimedia.org/wiki/File:${file}`
export const bookAnimals=[
 {name:'シマスカンク',char:'スカンプー',skill:'くさくさスモーク！',
  img:photo('Striped_Skunk_(Mephitis_mephitis)_DSC_0030.jpg'),
  credit:'Dan & Lin Dzurisin / CC BY 2.0',src:source('Striped_Skunk_(Mephitis_mephitis)_DSC_0030.jpg'),
  body:`<ruby>北<rt>きた</rt></ruby>アメリカの<ruby>森<rt>もり</rt></ruby>や<ruby>草原<rt>そうげん</rt></ruby>にすむ、<ruby>白<rt>しろ</rt></ruby>と<ruby>黒<rt>くろ</rt></ruby>のしまもようが<ruby>目印<rt>めじるし</rt></ruby>の<ruby>動物<rt>どうぶつ</rt></ruby>。しまもようは「<ruby>近<rt>ちか</rt></ruby>づくと、くさいにおいの<ruby>液<rt>えき</rt></ruby>を<ruby>出<rt>だ</rt></ruby>すよ」という<ruby>警告<rt>けいこく</rt></ruby>のサイン。おしりの<ruby>腺<rt>せん</rt></ruby>から<ruby>出<rt>で</rt></ruby>る<ruby>液<rt>えき</rt></ruby>は、なんと3メートル<ruby>先<rt>さき</rt></ruby>まで<ruby>届<rt>とど</rt></ruby>くこともある。ふだんはおとなしく、<ruby>虫<rt>むし</rt></ruby>や<ruby>小<rt>ちい</rt></ruby>さな<ruby>動物<rt>どうぶつ</rt></ruby>、<ruby>果物<rt>くだもの</rt></ruby>を<ruby>食<rt>た</rt></ruby>べて<ruby>暮<rt>く</rt></ruby>らしているよ。`},
 {name:'カナダヤマアラシ',char:'ヤマアラシ',skill:'トゲトゲまんまるシールド！',
  img:photo('Porcupine_NPS11952.jpg'),
  credit:'National Park Service / パブリックドメイン',src:source('Porcupine_NPS11952.jpg'),
  body:`<ruby>体<rt>からだ</rt></ruby>に3<ruby>万<rt>まん</rt></ruby><ruby>本<rt>ほん</rt></ruby>ものトゲ（<ruby>針毛<rt>しんもう</rt></ruby>）を<ruby>持<rt>も</rt></ruby>つ、<ruby>北<rt>きた</rt></ruby>アメリカで2<ruby>番目<rt>ばんめ</rt></ruby>に<ruby>大<rt>おお</rt></ruby>きな<ruby>齧歯類<rt>げっしるい</rt></ruby>。トゲは<ruby>飛<rt>と</rt></ruby>ばすことはできず、<ruby>触<rt>ふ</rt></ruby>れた<ruby>相手<rt>あいて</rt></ruby>に<ruby>抜<rt>ぬ</rt></ruby>けて<ruby>刺<rt>さ</rt></ruby>さるしくみ。<ruby>木登<rt>きのぼ</rt></ruby>りが<ruby>得意<rt>とくい</rt></ruby>で、<ruby>木<rt>き</rt></ruby>の<ruby>皮<rt>かわ</rt></ruby>や<ruby>葉<rt>は</rt></ruby>を<ruby>食<rt>た</rt></ruby>べる。おしりを<ruby>向<rt>む</rt></ruby>けてトゲを<ruby>立<rt>た</rt></ruby>てるのは「<ruby>近<rt>ちか</rt></ruby>づかないで」の<ruby>合図<rt>あいず</rt></ruby>だよ。`},
 {name:'アメリカビーバー',char:'ビーバー',skill:'じゃぶじゃぶダムビルド！',
  img:photo('Castor_canadensis.jpg'),
  credit:'Laszlo Ilyes / CC BY 2.0',src:source('Castor_canadensis.jpg'),
  body:`<ruby>川<rt>かわ</rt></ruby>に<ruby>枝<rt>えだ</rt></ruby>や<ruby>泥<rt>どろ</rt></ruby>でダムを<ruby>作<rt>つく</rt></ruby>る「<ruby>森<rt>もり</rt></ruby>の<ruby>建築家<rt>けんちくか</rt></ruby>」。<ruby>平<rt>たい</rt></ruby>らなしっぽは<ruby>泳<rt>およ</rt></ruby>ぐときのかじで、<ruby>危険<rt>きけん</rt></ruby>を<ruby>知<rt>し</rt></ruby>らせるときは<ruby>水面<rt>すいめん</rt></ruby>をバシャンとたたく。ダムで<ruby>流<rt>なが</rt></ruby>れがゆるむと<ruby>湿地<rt>しっち</rt></ruby>ができて、<ruby>魚<rt>さかな</rt></ruby>や<ruby>鳥<rt>とり</rt></ruby>、カエルたちの<ruby>住<rt>す</rt></ruby>みかが<ruby>増<rt>ふ</rt></ruby>える。<ruby>前歯<rt>まえば</rt></ruby>は<ruby>鉄分<rt>てつぶん</rt></ruby>でオレンジ<ruby>色<rt>いろ</rt></ruby>に<ruby>見<rt>み</rt></ruby>えるよ。`},
 {name:'カロライナハコガメ',char:'ハコガメ',skill:'ぐるぐる甲羅アタック！',
  img:photo('Eastern_Box_Turtle-27527-1.jpg'),
  credit:'Ken Thomas / パブリックドメイン',src:source('Eastern_Box_Turtle-27527-1.jpg'),
  body:`<ruby>北<rt>きた</rt></ruby>アメリカ<ruby>東部<rt>とうぶ</rt></ruby>の<ruby>森<rt>もり</rt></ruby>にすむ<ruby>陸<rt>りく</rt></ruby>のカメ。<ruby>甲羅<rt>こうら</rt></ruby>の<ruby>下側<rt>したがわ</rt></ruby>にちょうつがいがあって、<ruby>頭<rt>あたま</rt></ruby>や<ruby>足<rt>あし</rt></ruby>を<ruby>引<rt>ひ</rt></ruby>っこめると、ふたを<ruby>閉<rt>し</rt></ruby>めるようにぴったり<ruby>閉<rt>と</rt></ruby>じる。これが「ハコガメ」の<ruby>名前<rt>なまえ</rt></ruby>の<ruby>由来<rt>ゆらい</rt></ruby>。<ruby>長生<rt>ながい</rt></ruby>きで、50<ruby>年<rt>ねん</rt></ruby><ruby>以上<rt>いじょう</rt></ruby><ruby>生<rt>い</rt></ruby>きることもある。きのこや<ruby>虫<rt>むし</rt></ruby>、<ruby>果物<rt>くだもの</rt></ruby>を<ruby>食<rt>た</rt></ruby>べるよ。`},
 {name:'オオクビワコウモリ',char:'コウモリ',skill:'ピピッとエコーソナー！',
  img:photo('Big_Brown_Bats_(Eptesicus_fuscus).jpg'),
  credit:'Connor Long / CC BY-SA 4.0',src:source('Big_Brown_Bats_(Eptesicus_fuscus).jpg'),
  body:`<ruby>北<rt>きた</rt></ruby>アメリカに<ruby>広<rt>ひろ</rt></ruby>くすむ、<ruby>茶色<rt>ちゃいろ</rt></ruby>い<ruby>大<rt>おお</rt></ruby>きめのコウモリ。<ruby>夜<rt>よる</rt></ruby>に<ruby>飛<rt>と</rt></ruby>びながら<ruby>高<rt>たか</rt></ruby>い<ruby>声<rt>こえ</rt></ruby>を<ruby>出<rt>だ</rt></ruby>し、はね<ruby>返<rt>かえ</rt></ruby>ってきた<ruby>音<rt>おと</rt></ruby>で<ruby>虫<rt>むし</rt></ruby>の<ruby>場所<rt>ばしょ</rt></ruby>や<ruby>距離<rt>きょり</rt></ruby>を<ruby>知<rt>し</rt></ruby>る（エコーロケーション）。<ruby>人<rt>ひと</rt></ruby>には<ruby>聞<rt>き</rt></ruby>こえないほど<ruby>高<rt>たか</rt></ruby>い<ruby>音<rt>おと</rt></ruby>だよ。カブトムシなどの<ruby>甲虫<rt>こうちゅう</rt></ruby>が<ruby>大好物<rt>だいこうぶつ</rt></ruby>で、<ruby>農作物<rt>のうさくもつ</rt></ruby>を<ruby>守<rt>まも</rt></ruby>る<ruby>助<rt>たす</rt></ruby>けにもなっている。`},
 {name:'アライグマ',char:'ボス',skill:'まえ足ぱたぱた',
  img:photo('Raccoon_in_Central_Park_(35264).jpg'),
  credit:'Rhododendrites / CC BY-SA 4.0',src:source('Raccoon_in_Central_Park_(35264).jpg'),
  body:`<ruby>黒<rt>くろ</rt></ruby>い<ruby>仮面<rt>かめん</rt></ruby>のようなもようと、しましまのしっぽが<ruby>目印<rt>めじるし</rt></ruby>。<ruby>前足<rt>まえあし</rt></ruby>の<ruby>指<rt>ゆび</rt></ruby>がとても<ruby>器用<rt>きよう</rt></ruby>で、<ruby>食<rt>た</rt></ruby>べ<ruby>物<rt>もの</rt></ruby>を<ruby>水<rt>みず</rt></ruby>で<ruby>転<rt>ころ</rt></ruby>がすようにさわることがある。<ruby>木登<rt>きのぼ</rt></ruby>りも<ruby>泳<rt>およ</rt></ruby>ぎも<ruby>得意<rt>とくい</rt></ruby>で、<ruby>森<rt>もり</rt></ruby>から<ruby>町<rt>まち</rt></ruby>までいろいろな<ruby>場所<rt>ばしょ</rt></ruby>で<ruby>暮<rt>く</rt></ruby>らせる。<ruby>夜<rt>よる</rt></ruby>に<ruby>活動<rt>かつどう</rt></ruby>することが<ruby>多<rt>おお</rt></ruby>いよ。`}
]
