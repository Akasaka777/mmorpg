// Building styles per floor (v2.11). Each floor theme builds its towns its own way: the walls, roofs and trims outside,
// and the linings, floors, lamps, rugs and odd ornaments inside. Floors that share a theme rotate the palettes, so no two
// neighbouring towns of the same kind look alike. Used by the town houses (buildings.js) and the walk-in halls (interiors.js).
import * as T from '../render/textures.js';
import { lightOf, mixHex, hueShift } from '../core/util.js';

const same = (c) => c;
export const STYLES = {
  meadow: {
    key: 'timber', label: '木組みの漆喰',
    walls: ['#fbf2de', '#f2e8dc', '#fcead0'], beam: '#8a5c3e', roofs: ['#e06a4a', '#4a86cc', '#eda244', '#6fa956'], roofK: 1, trim: '#8a6242', winGlow: 0x2a1a00,
    wallTex: (c, s) => T.plasterTimber(c, s.beam), roofTex: (c) => T.roofTiles(c), hallRoof: same, extras: ['flowers'], shut: ['#5a9e70', '#4c7cba', '#c4684c', '#a08058'], shutKind: 'slat',
    in: { wallTex: (s) => T.plasterTimber(lightOf(s.walls[0], 0.03), s.beam), wain: '#a06e48', floor: () => T.woodPlanks('#c49464'), ceil: '#b48458', beams: '#7e563c', light: 0xffc890, flame: [0xffe7a8, 0xffc860], lamp: 'iron', rugs: null, wood: same, decor: 'plant' },
    chronicle: (town) => `${town}の家々は、白い漆喰の壁に焦げ茶の木組みを見せた造りだ。屋根は赤や青の瓦で葺かれ、窓辺には花が飾られる。草原を渡る風が強いので、どの家も石の土台を深く据えている。`,
  },
  ranch: { // (v0.15) floor 2
    key: 'ranch', label: '赤い板張りの牧舎',
    walls: ['#b8573f', '#f2e6cc', '#c56a48'], beam: '#f4ead4', roofs: ['#7c5a4c', '#66748c', '#8a6a50'], roofK: 1.1, trim: '#f4ead4', winGlow: 0x2a1a00,
    wallTex: (c) => T.boardTex(c), roofTex: (c) => T.shingleTex(c), hallRoof: same, extras: ['flowers'], shut: ['#f2e6cc', '#5f8a5c', '#6a86ac'], shutKind: 'plank',
    in: { wallTex: (s) => T.boardTex(lightOf(mixHex(s.walls[1], '#e2c497', 0.45), 0.02)), wain: '#a4563e', floor: () => T.woodPlanks('#c89c68'), ceil: '#c09462', beams: '#8a5c3c', light: 0xffc888, flame: [0xffe7a8, 0xffbe58], lamp: 'tin', rugs: [0xa8483a, 0xe8d8b4, 0x5f8a5c, 0x6a86ac], wood: same, decor: 'hay' },
    chronicle: (town) => `${town}の家は、牛小屋と同じ造りをしている。赤く塗った板を縦に張り、窓と角だけを白く縁取る。赤い塗料は、錆びた鉄と牛の乳を混ぜて作ったものだ。乾くと石のように固くなり、にわか雨を何度浴びても色が落ちない。`,
  },
  grove: { // (v0.18) floor 3
    key: 'grove', label: '根組みの木の家',
    walls: ['#ead9b2', '#d8b888', '#f0e4c6'], beam: '#6e4e36', roofs: ['#7a9c54', '#8d7a4c', '#64885a'], roofK: 1.25, trim: '#6e4e36', winGlow: 0x2a2000,
    wallTex: (c) => T.logTex(c), roofTex: (c) => T.shingleTex(c), hallRoof: same, extras: ['flowers', 'vigas'], shut: ['#7a9c54', '#c08a4a', '#8a6a9c'], shutKind: 'plank',
    in: { wallTex: (s) => T.boardTex(lightOf(mixHex(s.walls[0], '#d8b684', 0.35), 0.03)), wain: '#8a6442', floor: () => T.woodPlanks('#c8a06a'), ceil: '#b48e5e', beams: '#6e4e36', light: 0xffd898, flame: [0xffeeb0, 0xffcc60], lamp: 'wreath', rugs: [0x6f9450, 0xe0cf9a, 0xa86a3c, 0x7a6aa4], wood: (c) => mixHex(c, '#9a6e42', 0.2), decor: 'stump' },
    chronicle: (town) => `${town}の家は、倒れた大樹の幹を割って組み、生きた根を柱に借りて建てられている。柿板の屋根には苔が生え、夏は涼しく冬は温かい。木こりたちは、森の木を一本切るたびに苗を二本植える。森の王がそれを数えている、と信じているからだ。`,
  },
  canyon: {
    key: 'adobe', label: '日干し煉瓦',
    walls: ['#eecb9c', '#f4d8b0', '#e4b888'], beam: '#8a6040', roofs: ['#d8744c', '#e48c54', '#c8643e'], roofK: 0.55, trim: '#986846', winGlow: 0x3a2000,
    wallTex: (c) => T.adobeTex(c), roofTex: (c) => T.roofTiles(c), hallRoof: (c) => mixHex(c, '#b8603a', 0.7), extras: ['vigas'], shut: ['#4aaaa6', '#cc8044', '#88aa6e'], shutKind: 'plank',
    in: { wallTex: (s) => T.adobeTex(lightOf(s.walls[0], 0.06)), wain: '#c8744c', wainTex: (c) => T.adobeTex(c), floor: () => T.tileFloor('#da9266'), ceil: '#ba865c', beams: '#8a6040', light: 0xffc078, flame: [0xffe2a0, 0xffb050], lamp: 'tin', rugs: [0xb8502e, 0x3a8a8a, 0xd8a040, 0x8a3a2a], wood: (c) => mixHex(c, '#b07a4a', 0.25), decor: 'pot' },
    chronicle: (town) => `${town}の建物は、峡谷の赤土をこねて干した煉瓦を積み、上から土を塗って仕上げる。分厚い壁は昼の熱を防ぎ、夜には蓄えた温もりを返す。壁から突き出た丸太は、平たい屋根を支える梁の頭だ。`,
  },
  mistwood: {
    key: 'boards', label: '黒い板張り',
    walls: ['#686678', '#5c5a70', '#747282'], beam: '#463f58', roofs: ['#5c78ac', '#78649e', '#4c8482'], roofK: 1.35, trim: '#463f58', winGlow: 0x18243a,
    wallTex: (c) => T.boardTex(c), roofTex: (c) => T.shingleTex(c), hallRoof: (c) => mixHex(c, '#3a3a4a', 0.55), extras: ['lanterns'], shut: ['#4e74a4', '#785a9e', '#4c8684'], shutKind: 'slat',
    in: { wallTex: (s) => T.boardTex(mixHex(s.walls[0], '#6a5a50', 0.55)), wain: '#5c4c5a', floor: () => T.stoneBlocks('#9692a6', 'mistFloor'), ceil: '#665a6a', beams: '#463f58', light: 0xdcd8ff, flame: [0xeef4ff, 0x9ab8ff], lamp: 'candle', rugs: [0x6a54a0, 0x3f8080, 0x9a5470], wood: (c) => mixHex(c, '#36323a', 0.5), decor: 'candelabra' },
    chronicle: (town) => `霧の深い${town}では、家の壁を黒く焼いた板で張る。焼いた板は湿気に強く、何十年も腐らない。急な屋根は、森に降り積もる落ち葉と夜露を流すためのものだ。軒先の青い灯は、霧の中で迷った者を家へ導く。`,
  },
  snow: {
    key: 'log', label: '丸太組み',
    walls: ['#aa724a', '#ba8054', '#9a6246'], beam: '#74503a', roofs: ['#f4f8fc'], roofK: 1.2, trim: '#7a5038', winGlow: 0x3a2000,
    wallTex: (c) => T.logTex(c), roofTex: () => T.snowRoofTex(), hallRoof: () => '#f4f8fc', extras: ['icicles'], shut: ['#bc4a46', '#40846a', '#4876ac'], shutKind: 'plank',
    in: { wallTex: (s) => T.logTex(lightOf(s.walls[0], 0.08)), wain: 0, floor: () => T.woodPlanks('#caa276'), ceil: '#aa724a', beams: '#74503a', light: 0xffb070, flame: [0xffe0a0, 0xffa040], lamp: 'antler', rugs: [0xe8e4dc, 0xb8b0a4, 0x8a3a3a], wood: same, decor: 'firewood' },
    chronicle: (town) => `${town}の家は、太い丸太を井桁に組んで建てる。丸太のすき間には苔と粘土を詰めて、冬の寒さを締め出す。屋根の雪は下ろさない。降り積もった雪そのものが、家を包む毛布になるからだ。`,
  },
  sakura: {
    key: 'lacquer', label: '白壁と朱塗り',
    walls: ['#f6f0e6', '#f8ece4', '#f2ebe0'], beam: '#d0483c', roofs: ['#5e6c88', '#525e7c', '#6c7694'], roofK: 0.85, trim: '#c44238', winGlow: 0x3a1a10,
    wallTex: (c, s) => T.panelTex(c, s.beam), roofTex: (c) => T.roofTiles(c), hallRoof: (c) => mixHex(c, '#4a5262', 0.75), extras: ['posts', 'paper'], shut: ['#ac3a32'], shutKind: 'lattice',
    in: { wallTex: (s) => T.panelTex(lightOf(s.walls[0], 0.2), s.trim), wain: '#deb686', floor: () => T.woodPlanks('#eacc9e'), ceil: '#deb686', beams: '#ac4038', light: 0xffdcc8, flame: [0xfff4ea, 0xffb8a8], lamp: 'paper', rugs: [0xd86a8a, 0x6a8ac8, 0xe8c070], wood: (c) => lightOf(c, 0.12), decor: 'blossom' },
    chronicle: (town) => `花の都${town}の建物は、白い漆喰の壁を朱塗りの柱と梁で区切って建てる。朱は魔を退ける色とされ、門や欄干にも好んで塗られる。屋根は灰青の瓦で、春には花びらが瓦の上に降り積もる。`,
  },
  volcano: {
    key: 'basalt', label: '黒い溶岩石',
    walls: ['#665a66', '#5a525c', '#705e62'], beam: '#483e46', roofs: ['#924c44', '#784c54', '#80584c'], roofK: 0.8, trim: '#463c44', winGlow: 0x6a2000,
    wallTex: (c) => T.basaltTex(c), roofTex: (c) => T.shingleTex(c), hallRoof: (c) => mixHex(c, '#5a3632', 0.75), extras: ['iron', 'braziers'], shut: ['#665862', '#80504a'], shutKind: 'iron',
    in: { wallTex: (s) => T.basaltTex(lightOf(s.walls[0], 0.06)), wain: 0, floor: () => T.stoneBlocks('#7c6660', 'lavaFloor'), ceil: '#68524c', beams: '#463c44', light: 0xffa068, flame: [0xffc890, 0xff6a2a], lamp: 'brazier', rugs: [0x8a2a2a, 0x5a2a3a, 0xb8602a], wood: (c) => mixHex(c, '#3a2e2a', 0.42), decor: 'brazier' },
    chronicle: (town) => `火の山のふもとの${town}では、冷えて固まった溶岩を切り出して家を建てる。黒い石は火に強く、壁の継ぎ目には今もかすかな熱が残っている。鉄の帯で四隅を締めるのは、ときおり大地が揺れるからだ。`,
  },
};

// the style of a floor's town: the theme's way of building. When the theme comes round again higher up the tower, the same way
// of building comes in other colours: palettes rotated, roofs and rugs shifted by the floor's own hue, walls tinted a little,
// and on every other round darker timbers and trims.
const hexN = (c) => '#' + c.toString(16).padStart(6, '0');
export function styleOf(floor) {
  const base = STYLES[floor.theme] || STYLES.meadow, k = Math.floor(((floor.id || 1) - 1) / 6);
  const rot = (a) => a.map((_, i) => a[(i + k) % a.length]);
  const s = { ...base, walls: rot(base.walls), roofs: rot(base.roofs), cycle: k };
  if (k > 0) {
    const h = floor.variantHue || k * 0.17, dark = k % 2 === 1;
    s.roofs = s.roofs.map((c) => hueShift(c, h * 0.7));
    s.hallRoof = (c) => hueShift(base.hallRoof(c), h * 0.7);
    s.walls = s.walls.map((c) => hueShift(c, h * 0.12, 0, dark ? -0.05 : 0.03));
    if (dark) { s.beam = mixHex(base.beam, '#241c1c', 0.35); s.trim = mixHex(base.trim, '#241c1c', 0.3); }
    s.in = { ...base.in, rugs: (base.in.rugs || [0x3d5a9a, 0x8a3a3a, 0x5a7a3a, 0xc8a040, 0x7a2f3a]).map((c) => parseInt(hueShift(hexN(c), h).slice(1), 16)) };
  }
  return s;
}
