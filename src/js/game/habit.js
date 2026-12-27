// Familiarity (慣れ, v0.12): guardians and area bosses get used to the way they are fought. The more of its life a boss has lost
// to one kind of weapon, the less that weapon hurts it and the more of its blows it slips. Another weapon brings it down:
// - what is learnt is kept twice, for the kind of weapon and for the very weapon in hand, and counts half and half. So another
//   weapon of the same kind starts from half of it, another kind (or 体術, the martial arts) from nothing;
// - every blow of another style makes the boss forget a little of all the others;
// - going on with the very same move (the slashes, the thrust, one skill) teaches it faster than a change of moves;
// - it is learnt fastest by a boss that has only one foe to watch: the more fight beside the player, the slower (and the
//   blows of the others make it forget). Today those are the companions; other players online are to count the same way.
import { clamp } from '../core/util.js';
import { WT_LABEL } from '../data/skills.js';

export const HABIT = {
  full: 0.42, // share of its life taken with one weapon, alone, that makes a boss wholly used to it
  dmg: 0.55, // damage taken off at the most
  evade: 0.28, from: 0.3, // chance to slip a blow at the most, and the familiarity it starts at
  mates: 0.8, // each fighter beside the player: learning is divided by 1 + mates x n
  forget: 1, forgetArt: 2.6, // a blow of another style makes it forget as much as it would teach; a kick (体術) much more
  ally: 1.5, // the blows of the others
  same: 0.5, sameFrom: 5, // the same move again and again: up to 50 % faster, from the 5th on
};
export const habitOf = (b) => b.habit || (b.habit = { v: {}, move: '', streak: 0, swing: -1, told: {} });
// the style of a blow: { t: the kind, u: the very weapon }
export function styleOfBlow(S, art) {
  if (art) return { t: art, u: art };
  const uid = S.weapon ? S.weapon.uid : 'none'; return { t: S.wtype, u: 'g:' + uid + (S.weapon2 ? '+' + S.weapon2.uid : '') };
}
export const levelOf = (b, st) => { const v = b.habit ? b.habit.v : {}; return ((v[st.t] || 0) + (v[st.u] || 0)) / 2; };
export const dmgMul = (f) => 1 - HABIT.dmg * clamp((f - 0.08) / 0.92, 0, 1);
export const evadeP = (f) => HABIT.evade * clamp((f - HABIT.from) / (1 - HABIT.from), 0, 1);
export const learnRate = (mates) => 1 / (1 + HABIT.mates * Math.max(0, mates));
const drop = (H, keep, d) => { for (const k in H.v) if (!keep.includes(k)) { H.v[k] -= d; if (H.v[k] <= 0) delete H.v[k]; } };
// a blow of the player lands: raw = its damage before the familiarity. o: { mates, art, move, swing, calm (skill: learnt slower), shake (skill: forgets more) }
export function learnBlow(b, st, raw, o = {}) {
  const H = habitOf(b), share = raw / b.maxHp;
  if (o.swing !== H.swing) { H.swing = o.swing; H.streak = o.move === H.move ? H.streak + 1 : 1; H.move = o.move; } // (a move of many blows counts once)
  const mono = 1 + HABIT.same * clamp((H.streak - HABIT.sameFrom + 1) / 8, 0, 1);
  const g = (share / HABIT.full) * learnRate(o.mates || 0) * mono * (1 - (o.calm || 0));
  for (const k of new Set([st.t, st.u])) H.v[k] = Math.min(1, (H.v[k] || 0) + g);
  drop(H, [st.t, st.u], (share / HABIT.full) * (o.art ? HABIT.forgetArt : HABIT.forget) * (1 + (o.shake || 0)));
}
// a companion's blow: the boss has to watch it too
export function allyBlow(b, raw) { if (b.habit) drop(b.habit, [], (raw / b.maxHp / HABIT.full) * HABIT.ally); }
export const styleLabel = (st) => WT_LABEL[st.t] || '武器';
