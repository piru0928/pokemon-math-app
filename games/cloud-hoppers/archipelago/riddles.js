// Each order stores option indices, independent of the labels shown to the player.
export const riddles={
  mill:{title:'かざぐるまの かず',prompt:'はねが 4まいの かざぐるまが 2つ。はねは ぜんぶで なんまい？',options:['6まい','8まい','10まい'],answer:[1],hint:'4まいと 4まいを たしてみよう。',theme:'wind'},
  canopy:{title:'きの いっしょう',prompt:'きが おおきく なる じゅんに、3つ おそう。',options:['おおきな き','たね','め'],answer:[1,2,0],hint:'ちいさな たねから はじまるよ。',theme:'tree'},
  valley:{title:'つきの うつりかわり',prompt:'ひかる ところが ちいさい つきから、おおきい つきへ ならべよう。',options:['🌕 まんげつ','🌒 みかづき','🌓 はんぶんの つき'],answer:[1,2,0],hint:'いちばん ほそいのは どの つき？',theme:'moon'},
  bells:{title:'こだまの おと',prompt:'ひくい おとから たかい おとへ。おとを きいて べるを ならそう。',options:['🔔 ド','🔔 ソ','🔔 ミ'],answer:[0,2,1],sounds:[65,72,69],hint:'ドが いちばん ひくくて、ソが いちばん たかいよ。',theme:'crystal'},
  terrace:{title:'おもさを そろえよう',prompt:'いし 1こは 2。いし 3こと おなじ おもさの はこは どれ？',options:['4の はこ','5の はこ','6の はこ'],answer:[2],hint:'2を 3かい たすと いくつ？',theme:'rock'},
  quarry:{title:'はこの いろ',prompt:'あかは あおの ひだり。きいろは あおの みぎ。ひだりから ならべよう。',options:['🟡 きいろ','🔴 あか','🔵 あお'],answer:[1,2,0],hint:'まんなかの いろから かんがえてみよう。',theme:'rock'},
  tower:{title:'あらしの あいず',prompt:'【⚡ 🌧 ⚡ 🌧】つぎに くる しるしは どれ？',options:['🌤 はれ','⚡ かみなり','🌧 あめ'],answer:[1],hint:'かみなり、あめ、かみなり、あめ…。',theme:'storm'},
  beacon:{title:'ひかりの あんごう',prompt:'ひかりは【みじかい・ながい・みじかい】の じゅん。おなじ あいずを おくろう。',options:['● みじかい','━ ながい'],answer:[0,1,0],hint:'ながい ひかりは まんなかに 1かい。',theme:'light'}
}
export const solves=(riddle,choices)=>choices.length===riddle.answer.length&&riddle.answer.every((choice,i)=>choice===choices[i])
