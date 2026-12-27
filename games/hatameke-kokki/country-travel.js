const TRAVEL = {
  kr: {
    relation: "1965年に日本と韓国の国交が正常化したよ。今は、食べものや音楽など、身近な文化でも交流があるよ。",
    place: "昌徳宮（チャンドックン）",
    visit: "ソウルにある朝鮮王朝の宮殿。庭と建物のつながりを見てみよう。",
    food: "キムチ",
    flight: "羽田 → ソウル（金浦） 約2時間35分（JAL便の例）",
    budget: "ウォン。市場とレストランで同じ料理の値段を比べてみよう。",
    caution: "人が多い場所では荷物を手元に。出発前に現地の安全情報を確認しよう。",
    sources: [
      ["日韓の交流", "https://www.mofa.go.jp/mofaj/area/korea/japankorea_60/"],
      ["昌徳宮（ユネスコ）", "https://whc.unesco.org/en/list/816/"],
      ["キムジャン（ユネスコ）", "https://ich.unesco.org/en/RL/00881"],
      ["JALの運航計画", "https://www.jal.co.jp/jp/en/info/2026/inter/east-asia/second/"]
    ]
  },
  fr: {
    relation: "日本とフランスは自動車や航空機づくりなどで協力しているよ。フランスで車をつくる日本の会社もあるよ。",
    place: "エッフェル塔",
    visit: "パリの街を見渡せる塔。絵や彫刻が好きならルーヴル美術館も見てみよう。",
    food: "バゲット",
    flight: "羽田 → パリ 約15時間35分（冬ダイヤのJAL便の例）",
    budget: "ユーロ。2026年のパリ周辺では地下鉄・鉄道の大人用きっぷが1回2.55ユーロ（空港駅を除く）。",
    caution: "駅や観光地ではバッグに気をつけよう。営業時間と予約の要否も確認しよう。",
    sources: [
      ["日仏の関係", "https://www.mofa.go.jp/mofaj/area/france/data.html"],
      ["パリ観光局", "https://parisjetaime.com/eng/article/the-essentials-a264"],
      ["バゲット（ユネスコ）", "https://ich.unesco.org/en/RL/01883"],
      ["パリ周辺の交通費", "https://www.iledefrance-mobilites.fr/tarifs-titre-de-transport-en-commun-2026"],
      ["JALの時刻表例", "https://www.jal.co.jp/id/ja/offers/A350-1000/"]
    ]
  },
  au: {
    relation: "1976年、日本とオーストラリアは友好協力基本条約に署名したよ。経済や文化など、いろいろな分野で交流しているよ。",
    place: "シドニー・オペラハウス",
    visit: "港に建つ、白い帆のような屋根が目印の建物。フェリーから港の景色も楽しめるよ。",
    food: "マカダミアナッツ",
    flight: "羽田 → シドニー 約9時間35分（豪州夏時間のJAL便の例）",
    budget: "豪ドル。2026年12月確認時、シドニーのOpal対象交通は大人の月〜木の1日上限が19.30豪ドル（空港駅追加料金を除く）。",
    caution: "食品を持って行くときは、オーストラリア政府の持ち込み・申告ルールを確認しよう。",
    sources: [
      ["日豪の条約", "https://www.mofa.go.jp/mofaj/a_o/ocn/au/pagew_000001_02546.html"],
      ["シドニー公式観光ガイド", "https://www.sydney.com/destinations"],
      ["マカダミア（豪政府観光局）", "https://www.australia.com/en/things-to-do/food-and-drinks/native-australian-ingredients.html"],
      ["シドニーの交通費", "https://transportnsw.info/tickets-fares/fares/adult-opal-fares"],
      ["JALの運航計画", "https://www.jal.co.jp/jp/ja/info/2026/inter/oceania/second/"]
    ]
  }
};

function renderTravel() {
  const panel = document.querySelector("#panel-travel");
  const guide = TRAVEL[cur[0]];
  const sections = guide ? [
    ["日本とのつながり", guide.relation],
    ["行ってみたい場所", guide.place + "。 " + guide.visit],
    ["名産・食べもの", guide.food],
    ["日本からの飛行時間", guide.flight + "。所要時間や便は時期で変わります。"],
    ["物価・旅の予算", guide.budget],
    ["旅行の注意点", guide.caution]
  ] : [
    ["日本とのつながり", "外務省の国・地域ページで、日本との交流や貿易を調べよう。"],
    ["旅の下調べ", "この国の個別ガイドは準備中。首都は「" + cur[2] + "」。行きたい街を決めて、観光局の情報、乗り継ぎ、宿や食事の料金を調べてみよう。"]
  ];
  const sources = [...(guide?.sources ?? [["外務省 国・地域別情報", "https://www.mofa.go.jp/mofaj/area/index.html"]]),
    ["最新の渡航・安全情報", "https://www.anzen.mofa.go.jp/"],
    ["物価を比べる（OECD）", "https://data-explorer.oecd.org/vis?df%5Bid%5D=DSD_PPP_M%40DF_PP_CPL_M&df%5Bag%5D=OECD.SDD.TPS"]
  ];
  const fragment = document.createDocumentFragment();
  for (const [title, text] of sections) {
    const heading = document.createElement("h4");
    const paragraph = document.createElement("p");
    heading.innerHTML = rubyfy(title);
    paragraph.innerHTML = rubyfy(text);
    fragment.append(heading, paragraph);
  }
  const list = document.createElement("ul");
  for (const [label, url] of sources) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    item.append(link);
    list.append(item);
  }
  panel.replaceChildren(fragment, list);
  panel.scrollTop = 0;
}
