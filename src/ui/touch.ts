// A stick and buttons on the glass. The buttons show what they do right now: skill pictures, waiting times, potions left.
import { mountIcon, rankOf } from '../render/rides';
import { mountLevel, moveCool } from '../sim/mounts';
import { MOVES } from '../data/skills';
import { keysOf } from '../sim/ways';
import { RARITY_COLOURS } from '../data/gear';
import { INFUSIONS, ULT } from '../data/ults';
import { FINGERS } from '../input/touch';
import type { Act } from '../input/keys';
import { glyphUrl } from '../render/glyphs';
import { keyName, skillIcon } from '../render/icons';
import { itemIcon } from '../render/people';
import { OpenWorld } from '../sim/openworld';
import { infusions, ultOf } from '../sim/ults';
import type { World } from '../sim/world';
import { el, picture, put, source } from './dom';
import { TOUCH } from './strings';
import { tipOf } from './tip';

const REACH = 46;
interface Key { root: HTMLElement; icon: HTMLImageElement; veil: HTMLElement; text: HTMLElement }

export class Touch {
  private root = el('div', 'touch');
  private base = el('div', 'base');
  private knob = el('i');
  private keys = {} as Record<Act, Key>;
  private stick = -1;
  private from = { x: 0, y: 0 };

  constructor(parent: HTMLElement, tops: [string, () => void][]) {
    const zone = el('div', 'zone');
    this.base.append(this.knob);
    zone.append(this.base);
    this.root.append(zone);
    this.root.hidden = true;
    zone.addEventListener('pointerdown', (e) => {
      if (this.stick >= 0) return;
      e.preventDefault();
      this.stick = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      this.from = { x: e.clientX, y: e.clientY };
      this.base.classList.add('on');
      this.base.style.left = `${e.clientX}px`;
      this.base.style.top = `${e.clientY}px`;
      this.lean(0, 0);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stick) return;
      let [x, y] = [e.clientX - this.from.x, e.clientY - this.from.y];
      const far = Math.hypot(x, y);
      // The stick follows a finger that wanders off.
      if (far > REACH * 1.5) {
        const k = 1 - (REACH * 1.5) / far;
        this.from.x += x * k;
        this.from.y += y * k;
        this.base.style.left = `${this.from.x}px`;
        this.base.style.top = `${this.from.y}px`;
        x -= x * k;
        y -= y * k;
      }
      this.lean(x, y);
    });
    const drop = (e: PointerEvent) => { if (e.pointerId === this.stick) this.letGo(); };
    zone.addEventListener('pointerup', drop);
    zone.addEventListener('pointercancel', drop);

    for (const act of ['attack', 'dodge', 'jump', 'ult', 'skill1', 'skill2', 'skill3', 'potion', 'swap', 'lock', 'interact', 'ride'] as const) this.key(act);
    const bar = el('div', 'tops');
    for (const [name, act] of tops) {
      const b = el('button', '', name);
      b.addEventListener('click', act);
      bar.append(b);
    }
    this.root.append(bar);
    parent.append(this.root);
    addEventListener('blur', () => this.letGo());
  }

  private lean(x: number, y: number) {
    const far = Math.hypot(x, y);
    const k = far > REACH ? REACH / far : 1;
    this.knob.style.transform = `translate(${x * k}px, ${y * k}px)`;
    // A small push already counts as a full step, so nobody crawls by accident.
    const push = far < 9 ? 0 : Math.min(1, 0.45 + far / REACH * 0.6);
    FINGERS.mx = far ? (x / far) * push : 0;
    FINGERS.my = far ? (y / far) * push : 0;
  }

  /** Also when two fingers turn out to want something else. */
  letGo() {
    this.stick = -1;
    this.base.classList.remove('on');
    this.base.style.left = this.base.style.top = '';
    this.lean(0, 0);
  }

  private key(act: Act) {
    const root = el('div', `tk ${act}`);
    const [icon, veil, text] = [picture('', ''), el('i'), el('b')];
    root.append(icon, veil, text);
    root.setAttribute('role', 'button');
    root.setAttribute('aria-label', TOUCH[act as keyof typeof TOUCH]);
    put(text, TOUCH[act as keyof typeof TOUCH]);
    icon.hidden = true;
    let finger = -1;
    let at = { x: 0, y: 0 };
    root.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      finger = e.pointerId;
      root.setPointerCapture(finger);
      at = { x: e.clientX, y: e.clientY };
      root.classList.add('down');
      FINGERS.held.add(act);
      FINGERS.taps.add(act);
    });
    if (act === 'attack') root.addEventListener('pointermove', (e) => {
      if (e.pointerId !== finger) return;
      const [x, y] = [e.clientX - at.x, e.clientY - at.y];
      FINGERS.aim = Math.hypot(x, y) > 18 ? Math.atan2(y, x) : null;
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== finger) return;
      finger = -1;
      root.classList.remove('down');
      FINGERS.held.delete(act);
      if (act === 'attack') FINGERS.aim = null;
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    this.keys[act] = { root, icon, veil, text };
    this.root.append(root);
  }

  /** Call every frame with the player who uses this screen, or null when nobody does. */
  update(w: World, me: 0 | 1 | null, busy: boolean) {
    const shown = me !== null && !busy && w.players[me].active && !['lobby', 'won', 'lost'].includes(w.phase);
    if (this.root.hidden === shown) {
      this.root.hidden = !shown;
      if (!shown) { this.letGo(); FINGERS.clear(); for (const k of Object.values(this.keys)) k.root.classList.remove('down'); }
    }
    if (!shown) return;
    const p = w.players[me];
    const show = (key: Key, src: string) => { key.icon.hidden = !src; if (src) source(key.icon, src); };
    keysOf(p).forEach((id, n) => {
      const key = this.keys[(['skill1', 'skill2', 'skill3'] as const)[n]];
      key.root.classList.toggle('none', !id);
      show(key, id ? skillIcon(keyName(id)) : '');
      tipOf(key.root, id ? keyName(id) : '');
      const wait = id ? p.cools[id] ?? 0 : 0;
      key.veil.style.height = id ? `${Math.min(1, wait / (MOVES[id].cool * (1 - p.build.cool / 100))) * 100}%` : '0';
      put(key.text, wait > 0 ? String(Math.ceil(wait)) : '');
      key.root.classList.toggle('poor', !!id && p.mana < MOVES[id].mana);
    });
    const { ult, potion, swap, interact, lock, ride } = this.keys;
    ride.root.hidden = !p.hero.mount;
    if (p.hero.mount) {
      show(ride, mountIcon(p.hero.mount, rankOf(mountLevel(p.hero))));
      ride.root.classList.toggle('on', p.riding);
      ride.veil.style.height = `${p.trick > 0 ? Math.min(1, p.trick / moveCool(p.hero)) * 100 : 0}%`;
      ride.root.classList.toggle('none', !w.canRide(p) || p.shaken > 0);
    }
    show(ult, skillIcon(`u-${ultOf(p.hero, p.weapon).id}`));
    tipOf(ult.root, `u-${ultOf(p.hero, p.weapon).id}`);
    ult.veil.style.height = `${(1 - Math.min(1, p.rage / ULT.full)) * 100}%`;
    ult.root.classList.toggle('ready', p.rage >= ULT.full);
    ult.root.style.setProperty('--glow', `#${INFUSIONS[infusions(p)[0]].colour.toString(16).padStart(6, '0')}`);
    show(potion, glyphUrl('potion'));
    put(potion.text, String(p.potions));
    potion.root.classList.toggle('none', !p.potions);
    const other = p.hand ? p.hero.gear.main : p.hero.gear.off;
    show(swap, itemIcon(other));
    swap.icon.classList.toggle('long', other.kind !== 'bow');
    swap.root.style.setProperty('--line', RARITY_COLOURS[other.rarity]);
    lock.root.classList.toggle('on', p.lock >= 0);
    const mate = w.players[me ? 0 : 1];
    const help = mate.active && mate.downed;
    const thing = w instanceof OpenWorld ? w.thing(p) : null;
    interact.root.hidden = !help && (!thing || thing.kind === 'stone' || thing.kind === 'board');
    put(interact.text, help ? TOUCH.help : TOUCH.interact);
  }
}
