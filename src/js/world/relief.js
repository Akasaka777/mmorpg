// Large-scale relief of a floor's island (v2.8): broad hills, ridges and valleys, and on some themes terraces with
// steep steps between them. Random per floor (from its seed). Meadow (草原) floors have none, except where a floor asks for
// the gentle `hills` of 牙鳴りの草原 (floor 1, v0.11): the wild only, the country stays level.
import { Noise2D, RNG, smoothstep } from '../core/util.js';

// amp: metres at the extremes; freq: base frequency (1 / m); terrace: height of one terrace step (0 = none);
// ridge / valley: weight of sharp ridges and of carved valleys
const PROFILES = {
  canyon: { amp: 28, freq: 0.0028, terrace: 8, ridge: 0.25, valley: 0.55 },
  snow: { amp: 36, freq: 0.0024, terrace: 0, ridge: 0.6, valley: 0.2 },
  volcano: { amp: 30, freq: 0.0029, terrace: 0, ridge: 0.75, valley: 0.3 },
  mistwood: { amp: 22, freq: 0.0034, terrace: 0, ridge: 0.2, valley: 0.65 },
  hills: { amp: 9.5, freq: 0.0034, terrace: 0, ridge: 0, valley: 0, flatCity: true },
  sakura: { amp: 18, freq: 0.0030, terrace: 4.5, ridge: 0.15, valley: 0.25 },
};

export function makeRelief(theme, seed) {
  const pf = PROFILES[theme]; if (!pf) return null;
  const rng = new RNG(seed * 7 + 13);
  const n1 = new Noise2D(seed + 501), n2 = new Noise2D(seed + 733), n3 = new Noise2D(seed + 919);
  const amp = pf.amp * rng.range(0.85, 1.2), f = pf.freq * rng.range(0.85, 1.15);
  const ox = rng.range(-400, 400), oz = rng.range(-400, 400);
  const terrace = pf.terrace ? pf.terrace * rng.range(0.85, 1.2) : 0;
  // the country gets its own share of the relief (none at all on about a quarter of the floors)
  const cityAmp = pf.flatCity ? 0 : rng.chance(0.25) ? 0 : rng.range(0.7, 1.25);
  // smooth relief in metres (about -amp..amp at the extremes)
  const smooth = (x, z) => {
    const u = (x + ox) * f, v = (z + oz) * f;
    let h = n1.fbm(u, v, 3) * 2.8; // broad hills
    const r = Math.max(0, 1 - Math.abs(n2.noise(u * 1.6 + 7, v * 1.6 - 3)) / 0.3); h += pf.ridge * r * r * r; // ridges
    const w = Math.max(0, 1 - Math.abs(n3.noise(u * 1.3 - 5, v * 1.3 + 11)) / 0.22); h -= pf.valley * w * w; // valleys
    return h * amp;
  };
  // terraces: flat steps joined by steep (but still walkable) slopes
  const terr = (h) => { if (!terrace) return h; const t = h / terrace, fl = Math.floor(t); return (fl + smoothstep(0.22, 0.78, t - fl)) * terrace; };
  return { smooth, terr, at: (x, z) => terr(smooth(x, z)), amp, terrace, cityAmp };
}
