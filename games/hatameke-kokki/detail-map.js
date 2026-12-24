// くわしい地図：地球儀を拡大しきると、町や県境まで見える地図に切りかわる
// 地図データ: OpenFreeMap (© OpenStreetMap) / 国の色分け: Natural Earth (world-atlas)
window.DetailMap = (() => {
  const LIBS = [
    "https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.js",
    "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js",
  ];
  const CSS = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/maplibre-gl.css";
  const ATLAS = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-10m.json";
  const STYLE = "https://tiles.openfreemap.org/styles/liberty";
  const COLORS = ["#ffb3a7", "#ffe08a", "#b5e48c", "#a8d8ff", "#d7baff", "#ffc48c", "#9ee6d8"];
  const EXIT_ZOOM = 2.2;

  let box, map, loading, onExit, onFlag;

  const add = (tag, attrs) => new Promise((ok, ng) => {
    const el = Object.assign(document.createElement(tag), attrs);
    el.onload = ok;
    el.onerror = () => { el.remove(); ng(new Error("load failed")); };
    document.head.append(el);
  });

  function loadLibs() {
    loading = loading || Promise.all([add("link", { rel: "stylesheet", href: CSS }), ...LIBS.map(src => add("script", { src }))])
      .catch(e => { loading = null; throw e; });
    return loading;
  }

  function build() {
    box = document.createElement("div");
    box.id = "detailMap";
    box.innerHTML = `<style>
      #detailMap { position: fixed; inset: 0; z-index: 60; background: #cfe9fb; }
      #dmCanvas { width: 100%; height: 100%; }
      #dmBack { position: absolute; left: 10px; top: calc(10px + env(safe-area-inset-top)); z-index: 2; border: 0; border-radius: 999px; background: #fff; padding: 10px 16px; font-weight: 900; box-shadow: 0 3px 8px #0004; }
      #dmMsg { position: absolute; left: 10px; right: 10px; top: 45%; text-align: center; font-weight: 900; color: #174d72; pointer-events: none; }
      .dmFlag { font-size: 26px; cursor: pointer; }
    </style><div id="dmCanvas"></div><button id="dmBack">🌍 ちきゅうぎ</button><div id="dmMsg"></div>`;
    document.body.append(box);
    box.querySelector("#dmBack").onclick = close;
  }

  const message = text => box.querySelector("#dmMsg").textContent = text;

  // となり合う国が同じ色にならないように色をきめる
  function colored(topo) {
    const geoms = topo.objects.countries.geometries;
    const near = topojson.neighbors(geoms);
    const color = [];
    geoms.forEach((g, i) => {
      const used = new Set(near[i].map(j => color[j]));
      let c = i % COLORS.length;
      for (let k = 0; k < COLORS.length && used.has(c); k++) c = (c + 1) % COLORS.length;
      color[i] = c;
    });
    const geo = topojson.feature(topo, topo.objects.countries);
    geo.features.forEach((f, i) => f.properties = { color: COLORS[color[i]] });
    return geo;
  }

  async function decorate() {
    const layers = map.getStyle().layers;
    // 地名は日本語を優先（番地や道路番号の表示はそのまま）
    for (const l of layers) {
      if (l.type === "symbol" && JSON.stringify(l.layout?.["text-field"] || "").includes("name")) {
        map.setLayoutProperty(l.id, "text-field", ["coalesce", ["get", "name:ja"], ["get", "name"]]);
      }
    }
    const beforeWater = layers.find(l => l["source-layer"] === "water")?.id;
    const firstLabel = layers.find(l => l.type === "symbol")?.id;
    // 県境（admin 4）と 市町村の境（admin 6〜8）
    const border = (id, levels, minzoom, color, width, dash) => map.addLayer({
      id, type: "line", source: "openmaptiles", "source-layer": "boundary", minzoom,
      filter: ["all", ["in", ["get", "admin_level"], ["literal", levels]], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": color, "line-width": width, "line-dasharray": dash },
    }, firstLabel);
    border("dm-pref", [3, 4], 4, "#7a4fb0", ["interpolate", ["linear"], ["zoom"], 4, 0.8, 12, 2.5], [3, 1]);
    border("dm-city", [6, 7, 8], 8, "#a0715a", ["interpolate", ["linear"], ["zoom"], 8, 0.6, 14, 1.8], [2, 2]);
    border("dm-country", [2], 0, "#d32f2f", ["interpolate", ["linear"], ["zoom"], 2, 1, 12, 3.5], [1, 0]);
    try {
      const res = await fetch(ATLAS);
      if (!res.ok) throw new Error(res.status);
      map.addSource("dm-countries", { type: "geojson", data: colored(await res.json()) });
      // 海の下にしくので、海岸線からはみ出した色はかくれる。拡大するほど うすくする
      map.addLayer({ id: "dm-fill", type: "fill", source: "dm-countries",
        paint: { "fill-color": ["get", "color"], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 3, 0.8, 8, 0.45, 13, 0.2] } }, beforeWater);
    } catch {
      message("国の色分けを よみこめませんでした");
    }
  }

  async function open(lon, lat, flags, handlers) {
    onExit = handlers.exit; onFlag = handlers.flag;
    if (!box) build();
    box.style.display = "block";
    if (map) { map.resize(); map.jumpTo({ center: [lon, lat], zoom: 3.2 }); return; }
    message("地図を よみこみ中…");
    try {
      await loadLibs();
      map = new maplibregl.Map({ container: "dmCanvas", style: STYLE, center: [lon, lat], zoom: 3.2, maxZoom: 18, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true } });
    } catch {
      message("地図を ひらけませんでした。インターネットを かくにんしてね");
      return;
    }
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.on("load", async () => { message(""); await decorate(); });
    map.on("zoomend", () => { if (box.style.display !== "none" && map.getZoom() < EXIT_ZOOM) close(); });
    // 国旗は 世界が見わたせる大きさの時だけ
    const marks = flags.map(f => {
      const el = document.createElement("div");
      el.className = "dmFlag";
      el.textContent = f.icon;
      el.onclick = () => { hide(); onFlag(f.id); };
      new maplibregl.Marker({ element: el }).setLngLat([f.lon, f.lat]).addTo(map);
      return el;
    });
    const showFlags = () => marks.forEach(el => el.style.visibility = map.getZoom() < 5.5 ? "visible" : "hidden");
    map.on("zoom", showFlags);
    showFlags();
  }

  const hide = () => { if (box) box.style.display = "none"; };

  function close() {
    hide();
    const c = map?.getCenter().wrap();
    onExit(c?.lng, c?.lat);
  }

  return { open, hide };
})();
