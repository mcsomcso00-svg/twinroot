import { describe, expect, it } from 'vitest';
import { ACTS, Keys, type Board } from '../src/input/keys';

/** Every key that does something on either side of the keyboard, once for each thing it does. */
const used = (k: Keys) => (['kbm', 'kb2'] as Board[]).flatMap((b) => ACTS.flatMap((a) => k.binds[b][a])).filter(Boolean);
const everyActionHasOne = (k: Keys) => (['kbm', 'kb2'] as Board[]).every((b) => ACTS.every((a) => k.binds[b][a].some(Boolean)));

describe('choosing keys', () => {
  it('starts with a full set that the two sides do not share', () => {
    const k = new Keys();
    expect(everyActionHasOne(k)).toBe(true);
    expect(new Set(used(k)).size).toBe(used(k).length);
  });

  it('puts a free key on an action', () => {
    const k = new Keys();
    expect(k.set('kbm', 'jump', 0, 'Backslash')).toBe(null);
    expect(k.binds.kbm.jump[0]).toBe('Backslash');
    expect(k.name('kbm', 'jump').length).toBeGreaterThan(0);
  });

  it('swaps when the key was taken, also from the other player', () => {
    const k = new Keys();
    expect(k.set('kbm', 'jump', 0, 'KeyE')).toEqual({ board: 'kbm', act: 'interact' });
    expect(k.binds.kbm.interact[0]).toBe('KeyV');
    expect(k.set('kbm', 'potion', 0, 'KeyN')).toEqual({ board: 'kb2', act: 'potion' });
    expect(k.binds.kb2.potion[0]).toBe('KeyF');
    expect(new Set(used(k)).size).toBe(used(k).length);
    expect(everyActionHasOne(k)).toBe(true);
  });

  it('keeps the keys that run the menus, and the mouse, out of reach', () => {
    const k = new Keys();
    const before = JSON.stringify(k.binds);
    for (const code of ['Escape', 'Enter', 'Tab', '']) expect(k.allowed('kbm', code), code).toBe(false);
    k.set('kbm', 'attack', 0, 'Escape');
    k.set('kb2', 'attack', 0, 'Mouse0');
    k.set('pad0', 'attack', 0, 'KeyA');
    expect(JSON.stringify(k.binds)).toBe(before);
  });

  it('never clears the last key of an action', () => {
    const k = new Keys();
    k.clear('kbm', 'attack', 1);
    k.clear('kbm', 'attack', 0);
    expect(k.binds.kbm.attack.some(Boolean)).toBe(true);
  });

  it('goes back to the original keys, and stays free of doubles', () => {
    const k = new Keys();
    k.set('kbm', 'potion', 0, 'KeyN');
    k.set('kbm', 'jump', 0, 'KeyX');
    k.reset('kbm');
    expect(k.binds.kbm).toEqual(new Keys().binds.kbm);
    expect(new Set(used(k)).size).toBe(used(k).length);
    expect(everyActionHasOne(k)).toBe(true);
  });

  it('reads back what was stored, and ignores nonsense', () => {
    const k = new Keys();
    k.set('kb2', 'jump', 0, 'KeyU');
    k.mouseAim = false;
    const back = new Keys(JSON.parse(JSON.stringify({ binds: k.binds, mouseAim: k.mouseAim })));
    expect(back.binds).toEqual(k.binds);
    expect(back.mouseAim).toBe(false);
    for (const raw of [null, 7, 'x', { binds: 3 }, { binds: { kbm: { up: 'KeyW', attack: [1, 2] } } }]) expect(new Keys(raw).binds).toEqual(new Keys().binds);
  });
});
