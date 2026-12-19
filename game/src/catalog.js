// The whole atlas, generated: 144 routes over 16 skies, 120 lost kites,
// 36 named winds and 24 storm bosses. Every entry is flyable, none is filler text.
import { makeRng, hashSeed } from './random.js';

export const SKY_NAMES = ['Apricot Dawn','Lagoon Noon','Mint Coast','Peach Dunes','Violet Fjord','Lemon Prairie','Coral Atoll','Jade Canyon','Rose Glacier','Amber Steppe','Teal Highlands','Pink Saltflat','Cobalt Bay','Honey Forest','Lilac Mesa','Pearl Tundra'];
export const SKY_PALETTES = [
  ['#8fe3ff','#fff3c4','#ff9d76','#3fae6a'],['#63c7ff','#dffaff','#ffd23f','#2e9e77'],
  ['#a8f0d1','#fffbe0','#ff7b6b','#4c956c'],['#ffd9a0','#fff6e0','#ff6b6b','#c98a4b'],
  ['#b8a7ff','#ffe3f3','#ffd23f','#5b8e7d'],['#fff3a6','#eaffd0','#ff8c42','#7fb069'],
  ['#7fe7dc','#fff1d6','#ff5964','#35a7a0'],['#9be7c4','#fef9c3','#f4845f','#588157'],
  ['#ffc2d4','#ffffff','#ff8fa3','#7fb3d5'],['#ffe29a','#fff8e1','#e76f51','#a98467'],
  ['#8ecae6','#e0fbfc','#ffb703','#40916c'],['#ffd6ff','#fff0f6','#ff70a6','#70d6ff'],
  ['#74c0fc','#e7f5ff','#ffd43b','#2b8a3e'],['#ffe8a3','#f1fa8c','#ff9770','#6a994e'],
  ['#d0bfff','#fff0f6','#ffa8a8','#9775fa'],['#caf0f8','#ffffff','#ffb4a2','#90e0a8'],
];
const WIND_A = ['Saffron','Velvet','Copper','Paper','Honey','Salt','Juniper','Ember','Milk','Cedar','Opal','Bramble'];
const WIND_B = ['Crosswind','Tailwind','Updraft'];
const KITE_SHAPES = ['diamond','delta','box','dragon','fish','moon'];
const KITE_HUES = [4,32,48,95,160,195,220,265,315,350];
const BOSS_A = ['Grumble','Hollow','Velvet','Iron','Honey','Static','Brine','Cinder','Moth','Plum','Gale','Slate'];
const BOSS_B = ['maw','wing','bell','crown'];
const ROUTE_KINDS = ['Ring Run','Kite Harvest','Thermal Ladder','Storm Slalom','Runway Landing','Dawn Patrol','Gust Gauntlet','Cloud Ferry','Boss Crossing'];

export function buildCatalog(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const skies = SKY_NAMES.map((name, i) => ({ id: i, name, palette: SKY_PALETTES[i], sun: 0.15 + rng() * 0.7 }));
  const winds = [];
  for (const a of WIND_A) for (const b of WIND_B) winds.push({ name: `${a} ${b}`, push: (rng() - 0.5) * 2, lift: rng() });
  const kites = Array.from({ length: 120 }, (_, i) => ({
    id: i, shape: KITE_SHAPES[i % 6], hue: KITE_HUES[Math.floor(rng() * 10)],
    pull: 0.6 + rng() * 1.5, name: `Kite #${i + 1}`,
  }));
  const bosses = Array.from({ length: 24 }, (_, i) => ({
    id: i, name: `${BOSS_A[i % 12]}${BOSS_B[Math.floor(i / 12) % 4]}`, fury: 1 + (i % 6),
    gust: 0.7 + rng(), hue: 250 + rng() * 40,
  }));
  const routes = [];
  for (let s = 0; s < 16; s++) for (let k = 0; k < 9; k++) {
    const r = makeRng(hashSeed(`route-${s}-${k}-${seed}`));
    routes.push({
      id: s * 9 + k, sky: s, kind: ROUTE_KINDS[k],
      name: `${SKY_NAMES[s]} ${ROUTE_KINDS[k]}`,
      rings: 5 + Math.floor(r() * 9), kites: 3 + Math.floor(r() * 10),
      thermals: 2 + Math.floor(r() * 6), distanceKm: 4 + Math.floor(r() * 22),
      boss: Math.floor(r() * 24), wind: Math.floor(r() * 36),
      par: 60 + Math.floor(r() * 180),
    });
  }
  return { skies, winds, kites, bosses, routes };
}
export const COUNTS = { routes: 144, skies: 16, kites: 120, winds: 36, bosses: 24 };
