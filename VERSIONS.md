# バージョン運用メモ

更新のたびに、対象ゲームのバージョンを上げ、タイトル画面の更新内容（details.ver-notes / release-notes）とトップページ（index.html）のカード表示、ここを合わせて更新する。

| ゲーム | バージョン | 場所 |
|---|---|---|
| そよかぜポポ | Ver.59 | games/cloud-hoppers/archipelago/ |
| それゆけ、スカンプーのぼうけん | β1.4.0 | games/skunkpoo/ |
| とびだせ しんじゅのうみ | β1.9 | games/pearl-sea-sim/ |
| はためけ！世界のこっき | β1.21 | games/hatameke-kokki/ |
| めぐれ！にほんの都道府県 | β1.5 | games/megure-nippon/ |
| でんき設計ラボ | β1.0 | simulator/ |
| かんじチェック | β1.7 | kanji-check/ |
| ひらがなチェック | β1.7 | hiragana-check/ |
| カタカナチェック | β1.3 | katakana-check/ |
| はばたけ！しゅうきゅーぶ | β2.1 | games/habatake-shukyubu/ |
| あつまれ！クラフトの森 | β0.1.29 | games/craft/preview/29/ |
| つめろ！わくわく将棋 | β1.0 | games/tsumero-shogi/ |
| ぶんしょうだい（1年生） | β1.0 | bunshodai.html, bunshodai-g1.js |
| たたけ！ドラム | β1.5 | drum-test.html |
| つのれ！ドキドキ将棋 | β1.3 | games/tsunore-shogi/ |
| 盤面＆駒レンダリング確認用 | 確認用 | games/boardgame-render-check/ |
| よびだせ！日本の歴史 | β1.0 | games/yobidase-nihon-shi/ |
| さかのぼれ！世界の歴史 | β1.0 | games/sakanobore-sekai-shi/ |
| とびだせ！えいごのぼうけん | β1.0 | games/tobidase-english/ |
| あつまれ！ことばのたからもの | β1.0 | games/atsumare-kotoba/ |
| すすめ！けいさんのぼうけん | β1.0 | games/susume-keisan/ |
| つめろ！詰め将棋道場 | β1.0 | games/tsume-shogi-dojo/ |
| ひこう！ピアノのぼうけん | β1.0 | games/hikou-piano/ |
| サイト全体 | Ver 3.11.0 | index.html |

表示ルール：トップの各カードに小さくバージョン、タイトル画面に「バージョン · 日付 更新」と数行の更新内容を小さく出す（そよぽぽの release-notes 方式）。

- 2026-12-28 盤面＆駒レンダリング確認用を確定仕様に更新：自陣横9×縦4マス、中央は一辺9マス分の正三角形＋小正三角形81マス（上45・下36）。自陣の接し方は仮置き[TODO: 要確認]。確認用・トップカードなし。
- 2026-12-28 つのれ！ドキドキ将棋β1.3／サイトVer 3.10.2：イメージ画像の盤に変更。3人戦は自陣9×4＋中央正三角形81マス、4人戦は十字盤（中央9×9＋自陣9×5）。人数選択で盤イメージ画像を表示。

- 2026-12-28 サイトVer 3.11.0：しゃかいの「しゅと」「とけい」削除、日本史「よびだせ！日本の歴史」・世界史「さかのぼれ！世界の歴史」β1.0追加。英語・国語（単文/ことわざ）・算数（四則演算）をゲーム形式に作り替え、スペシャルのふつうの将棋を詰め将棋道場に、ピアノを単元学習+テスト+リズムゲームに作り替え。
