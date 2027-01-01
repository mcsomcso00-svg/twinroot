// Lines, voices, outfits and titles: nobody repeats anybody.
import { beforeEach, describe, expect, it } from 'vitest';
import { BOSS_TONES, kindTone, phrases, playerTone, type Tone } from '../src/audio/voice';
import * as JOKEBOOK from '../src/data/jokes';
import { SKIN_IDS, SKINS, TITLE_IDS, TITLES } from '../src/data/joy';
import { QUIPS } from '../src/data/quips';
import * as TALEBOOK from '../src/data/tales';
import { SUITS } from '../src/data/suits';
import { ENEMIES } from '../src/data/tuning';
import { buildOf, newHero, readHero } from '../src/sim/gear';
import { suitUp } from '../src/sim/suits';
import { idleCommand, type EnemyKind, type GameEvent } from '../src/sim/types';
import { OpenWorld } from '../src/sim/openworld';

const signs = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
const flat = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(flat) : []);
const lines = () => [...flat({ ...JOKEBOOK }), ...flat(QUIPS), ...flat([TALEBOOK.GRUDGES, TALEBOOK.FINGER, TALEBOOK.WRONG, TALEBOOK.RIDDLES.map((r) => r[0])])];
const step = (w: OpenWorld, n: number) => { const seen: GameEvent[] = []; for (let i = 0; i < n; i++) { w.step([idleCommand(), idleCommand()]); seen.push(...w.events); w.events.length = 0; } return seen; };
function open(): OpenWorld { const w = new OpenWorld(7); w.join(0); w.step([{ ...idleCommand(), confirm: true }, idleCommand()]); step(w, 5); w.enemies.length = 0; return w; }

describe('lines', () => {
  it('are never told twice in the whole game', () => {
    const all = lines();
    expect(all.length).toBeGreaterThan(950);
    const seen = new Set<string>();
    const again = all.filter((s) => { const k = signs(s); if (!k || !seen.has(k)) { seen.add(k); return false; } return true; });
    expect(again).toEqual([]);
  });
  it('belong to every title, four or five each', () => {
    expect(TITLE_IDS.length).toBeGreaterThanOrEqual(49);
    for (const id of TITLE_IDS) { expect(QUIPS[id].length, id).toBeGreaterThanOrEqual(4); for (const q of QUIPS[id]) expect(q.length, q).toBeLessThan(36); }
    expect(new Set(TITLE_IDS.map((id) => TITLES[id].name)).size).toBe(TITLE_IDS.length);
  });
});

describe('voices', () => {
  const key = (t: Tone) => `${t.male}/${t.pitch.toFixed(3)}/${t.rate.toFixed(3)}`;
  it('are all different', () => {
    const all = [...Object.values(BOSS_TONES), ...SKIN_IDS.flatMap((s) => [playerTone(0, s), playerTone(1, s)]), ...(Object.keys(ENEMIES) as EnemyKind[]).map(kindTone)];
    expect(new Set(all.map(key)).size).toBe(all.length);
    for (const t of all) { expect(t.pitch).toBeGreaterThan(0); expect(t.pitch).toBeLessThanOrEqual(2); expect(t.rate).toBeGreaterThan(0.5); }
  });
  it('go up and down within a line and hold back the point', () => {
    const list = phrases('你有冇預約？冇就排隊，今日爆滿！', playerTone(0, 'plain'));
    expect(list.map((p) => signs(p.text))).toEqual(['你有冇預約', '冇就排隊', '今日爆滿']);
    expect(new Set(list.map((p) => p.pitch)).size).toBe(3);
    expect(list[2].pause).toBeGreaterThan(list[1].pause);
    expect(phrases('……', playerTone(0, 'plain'))).toEqual([]);
    expect(phrases('Boss 嚟喇', playerTone(0, 'plain'))[0].text).toContain('波士');
  });
});

describe('outfits', () => {
  let w: OpenWorld;
  beforeEach(() => { w = open(); });
  it('each say how to get them and do something of their own', () => {
    expect(new Set(SKIN_IDS.map((s) => SUITS[s].move)).size).toBe(SKIN_IDS.length);
    for (const s of SKIN_IDS) { const hero = { ...newHero(), skin: s }; const [a, b] = [buildOf(hero, 0), buildOf(newHero(), 0)]; if (s !== 'plain') expect(JSON.stringify(a), s).not.toBe(JSON.stringify(b)); }
  });
  it.each(SKIN_IDS)('%s does its trick', (skin) => {
    const p = w.players[0];
    Object.assign(p.hero.feats, Object.fromEntries(Object.values(SKINS).flatMap((s) => (s.need ? [[s.need.feat, 99999]] : []))));
    expect(w.wearSkin(0, skin)).toBe(true);
    const foe = w.addEnemy('moss', p.x + 40, p.y)!;
    Object.assign(foe, { hp: 1e6, maxHp: 1e6, awake: true, state: 'move', stun: 99 });
    p.facing = 0;
    p.hp = w.maxHp(p) / 2;
    p.stamina = 1;
    const was = { hp: p.hp, shield: p.shield };
    for (let i = 0; i < SUITS[skin].n; i++) { expect(w.events.some((e) => e.type === 'suit')).toBe(false); suitUp(w, p, SUITS[skin].on, skin === 'egg' || skin === 'cake' ? undefined : foe); }
    expect(w.events.some((e) => e.type === 'suit' && e.skin === skin)).toBe(true);
    let shield = 0;
    for (let i = 0; i < 260; i++) { foe.stun = 99; if (skin === 'egg' || skin === 'cake') { foe.x = p.x + (skin === 'cake' ? 72 : 30); foe.y = p.y; } p.invuln = 1; step(w, 1); shield = Math.max(shield, p.shield); }
    if (skin === 'plain') expect(p.hp).toBeGreaterThan(was.hp);
    else if (skin === 'shrimp') expect(shield).toBeGreaterThan(was.shield);
    else expect(foe.hp, skin).toBeLessThan(1e6);
  });
});

describe('titles', () => {
  it('make whoever wears them talk, and only with their own lines', () => {
    const w = open();
    const p = w.players[0];
    p.hero.feats.kill = 400;
    expect(w.wearTitle(0, 'sweeper')).toBe(true);
    const first = w.events.filter((e) => e.type === 'say');
    expect(first).toHaveLength(1);
    w.events.length = 0;
    const said = step(w, 60 * 150).filter((e) => e.type === 'say' && e.who === -10).map((e) => (e as { text: string }).text);
    expect(said.length).toBeGreaterThan(1);
    for (const s of said) expect(QUIPS.sweeper).toContain(s);
    for (let i = 1; i < said.length; i++) expect(said[i]).not.toBe(said[i - 1]);
  });
  it('come from new things as well, and stay after a save', () => {
    const w = open();
    const p = w.players[0];
    for (let i = 0; i < 40; i++) w.feat(p, 'dodge');
    expect(w.events.some((e) => e.type === 'title' && e.title === 'eel')).toBe(true);
    w.wearTitle(0, 'eel');
    expect(readHero(JSON.parse(JSON.stringify(p.hero))).title).toBe('eel');
  });
});
