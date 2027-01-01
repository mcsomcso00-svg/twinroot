// What happens when two elements meet on one enemy. Two players can do it together, each with one of them.
import { angleTo, dist } from './exact';
import { MADE_OF, WAY } from '../data/arts';
import type { Infusion } from '../data/ults';
import { POISON } from '../data/weapons';
import type { Enemy, Player } from './types';
import type { World } from './world';

/** Seconds somebody stays wet, and the shortest time between two meetings on the same enemy. */
export const WET = { time: 6, every: 1.1 };

/** All of them, for the book. */
export const MIXES: [Infusion, Infusion, string, string][] = [
  ['storm', 'water', '感電', '打濕的敵人被雷打中，電流傳給身邊四隻'],
  ['ice', 'water', '急凍', '打濕的敵人碰到冰，馬上凍住'],
  ['fire', 'water', '蒸發', '水火相遇，多痛一半，還會露出破綻'],
  ['fire', 'ice', '融化', '凍慢的敵人被火燒，多痛七成'],
  ['wind', 'fire', '火龍捲', '風把火吹到旁邊每一隻身上'],
  ['wind', 'water', '水龍捲', '風把水捲起來，旁邊的也濕透'],
  ['wind', 'ice', '風雪', '風把寒氣吹開，旁邊的都慢下來'],
  ['wind', 'venom', '毒霧', '風把毒吹給旁邊每一隻'],
  ['storm', 'fire', '爆雷', '著火的敵人被雷打中，炸開一圈'],
  ['storm', 'ice', '超導', '凍慢的敵人被雷打中，六秒內受傷更重'],
  ['fire', 'venom', '爆毒', '中毒的敵人碰到火，毒氣一次炸光'],
  ['spirit', 'none', '淨化', '靈光碰到任何帶屬性的敵人，替兩人補血'],
];
const COLOUR: Record<string, number> = { 感電: 0xffe860, 急凍: 0x9adcff, 蒸發: 0xffc0a0, 融化: 0xff9a5a, 火龍捲: 0xff8a3a, 水龍捲: 0x5ac8ff, 風雪: 0xc8f0ff, 毒霧: 0xb0e050, 爆雷: 0xffb040, 超導: 0xb0a0ff, 爆毒: 0xd0f050, 淨化: 0xa8f0c0 };

/** How much more a blow does because of what was already on the enemy. */
export function mix(w: World, e: Enemy, by: Player, el: Infusion | undefined, damage: number): number {
  if (!el || el === 'none' || e.stand !== undefined || e.hp <= 0) return 1;
  let share = 1;
  const gain = (by.build.way === 0 && MADE_OF[by.weapon] ? WAY.mix : 1) * (by.build.perks.has('resonance') ? 1.5 : 1);
  const near = (r: number, n = 9) => w.enemies.filter((o) => o !== e && !w.untouchable(o) && dist(o, e) < r + w.radius(o)).slice(0, n);
  const hurt = (o: Enemy, part: number) => w.strike(o, by, damage * part * gain, { school: 'none', dir: angleTo(e, o), element: el });
  const met = (name: string, more: number, r = 0) => {
    share = 1 + more * gain;
    e.mixed = WET.every;
    w.events.push({ type: 'mix', x: e.x, y: e.y, name, colour: COLOUR[name], r });
    w.feat(by, 'mix');
    if (by.build.perks.has('resonance')) by.mana = Math.min(w.maxMana(by), by.mana + 4);
  };
  if (e.mixed === 0) {
    const [wet, hot, cold, sick] = [e.wet > 0, e.burn > 0, e.chill > 0, e.poison > 0];
    if (el === 'storm' && wet) {
      met('感電', 0.4);
      for (const o of near(95, 4)) { w.events.push({ type: 'zap', points: [{ x: e.x, y: e.y - 6 }, { x: o.x, y: o.y - 6 }] }); hurt(o, 0.5); }
    } else if (el === 'ice' && wet) { met('急凍', 0.25); e.wet = 0; w.freeze(e, 1.1 * gain); }
    else if ((el === 'fire' && wet) || (el === 'water' && hot)) { met('蒸發', 0.5, 30); e.wet = e.burn = 0; e.marked = Math.max(e.marked, 3); }
    else if (el === 'fire' && cold) { met('融化', 0.7); e.chill = e.ice = 0; }
    else if (el === 'wind' && hot) { met('火龍捲', 0.25, 75); for (const o of near(85)) { w.ignite(o, by); hurt(o, 0.4); } }
    else if (el === 'wind' && wet) { met('水龍捲', 0.25, 75); for (const o of near(85)) { o.wet = WET.time; hurt(o, 0.3); } }
    else if (el === 'wind' && sick) { met('毒霧', 0.25, 75); for (const o of near(95)) { o.poison = POISON.time; o.poisonBy = by.id; } }
    else if (el === 'wind' && cold) { met('風雪', 0.25, 75); for (const o of near(85)) w.chill(o, 3); }
    else if (el === 'storm' && hot) { met('爆雷', 0.3, 60); for (const o of near(60)) hurt(o, 0.5); }
    else if (el === 'storm' && cold) { met('超導', 0.25); e.marked = Math.max(e.marked, 6); }
    else if ((el === 'fire' && sick) || (el === 'venom' && hot)) { met('爆毒', 0.6, 60); e.poison = 0; for (const o of near(60)) hurt(o, 0.5); }
    else if (el === 'spirit' && (wet || hot || cold || sick)) { met('淨化', 0.15); for (const q of w.players) if (q.active && !q.downed) w.heal(q, w.maxHp(q) * 0.012 * gain); }
  }
  if (el === 'water') e.wet = WET.time;
  return share;
}
