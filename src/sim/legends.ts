// What the weapons from hidden quests do every few hits.
import { atan2, cos, hypot, sin } from './exact';
import { LEGENDS } from '../data/secrets';
import { addSpell } from './spells';
import type { Enemy, Player } from './types';
import type { World } from './world';

const TAU = Math.PI * 2;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => hypot(a.x - b.x, a.y - b.y);

export function legendGift(w: World, e: Enemy, by: Player, dir: number) {
  const id = w.held(by).legend;
  if (!id) return;
  const l = LEGENDS[id];
  if (++by.count < l.every) return;
  by.count = 0;
  const colour = parseInt(l.colour.slice(1), 16);
  w.events.push({ type: 'legend', x: e.x, y: e.y - 18, name: l.giftName, colour });
  const power = (n: number) => w.scaled(by, n);
  const around = (at: { x: number; y: number }, r: number, damage: number, then?: (o: Enemy) => void) => {
    for (const o of [...w.enemies]) {
      if (w.untouchable(o) || dist(o, at) > r + w.radius(o)) continue;
      w.strike(o, by, damage, { school: 'none', heavy: true, dir: atan2(o.y - at.y, o.x - at.x), skill: true });
      if (o.hp > 0) then?.(o);
    }
  };
  switch (l.gift) {
    case 'slap':
      w.events.push({ type: 'slam', x: e.x, y: e.y, r: 74 });
      around(e, 74, power(30), (o) => w.daze(o, 0.8));
      break;
    case 'coins':
      w.events.push({ type: 'slam', x: e.x, y: e.y, r: 62 });
      around(e, 62, power(34));
      if (w.random() < 0.35) w.addPickup('essence', e.x, e.y);
      break;
    case 'sure':
      by.sure = 3;
      by.stamina = Math.min(w.maxStamina(by), by.stamina + 30);
      break;
    case 'wave':
      w.addShot(by.id, by.x, by.y, dir, 330, power(26), 99, { kind: 'wave', r: 17, life: 0.75, school: 'none', skill: true });
      break;
    case 'rain':
      for (let i = 0; i < 6; i++) w.addShot(by.id, e.x, e.y, (i / 6) * TAU + dir, 330, power(8), 1, { kind: 'arrow', life: 0.55, home: 3, school: 'none', hits: [e.id], skill: true });
      break;
    case 'meteor': addSpell(w, by, 'meteor', e.x, e.y, 44, 0.5, power(34)); break;
    case 'nova':
      w.events.push({ type: 'ice', x: e.x, y: e.y, r: 78 });
      around(e, 78, power(20), (o) => w.chill(o, 3));
      break;
    case 'bolt': {
      const near = w.enemies.filter((o) => !w.untouchable(o) && dist(o, e) < 170).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, 3);
      for (const o of near) {
        w.events.push({ type: 'zap', points: [{ x: o.x + sin(o.id) * 10, y: o.y - 110 }, { x: o.x + cos(o.id) * 6, y: o.y - 50 }, { x: o.x, y: o.y }] });
        w.strike(o, by, power(24), { school: 'none', heavy: true, dir, skill: true });
      }
      break;
    }
    case 'heal':
      for (const p of w.players) if (p.active && !p.downed && dist(p, by) < 260) w.heal(p, w.maxHp(p) * 0.045);
      break;
  }
}
