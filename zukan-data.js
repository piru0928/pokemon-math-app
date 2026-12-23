// ずかんと きろく（このブラウザに保存）
const Store = {
  memory: {},
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      if (v !== null) return JSON.parse(v);
    } catch {}
    return key in this.memory ? this.memory[key] : fallback;
  },
  set(key, value) {
    this.memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
};

const Zukan = {
  list() { return Store.get("zukan_v1", []); },
  add(num) {
    const list = this.list();
    if (list.includes(num)) return false;
    Store.set("zukan_v1", [...list, num].sort((a, b) => a - b));
    return true;
  }
};

// こたえ＝ずかん番号（0はミュウ）
const dexNumber = answer => answer === 0 ? 151 : Math.min(answer, 1025);
const spriteUrl = n => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${n}.png`;

async function pokemonName(num) {
  const names = Store.get("poke_names", {});
  if (names[num]) return names[num];
  try {
    const data = await (await fetch(`https://pokeapi.co/api/v2/pokemon-species/${num}`)).json();
    const name = data.names.find(n => n.language.name.toLowerCase() === "ja" || n.language.name === "ja-Hrkt")?.name;
    if (!name) return "ポケモン";
    Store.set("poke_names", { ...Store.get("poke_names", {}), [num]: name });
    return name;
  } catch { return "ポケモン"; }
}
