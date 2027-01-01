// Holding a finger, or the mouse, on a picture of a skill brings up what it does.
import { ACTIVES, BRANCHES, SKILL } from '../data/skills';
import { ART, type ArtId } from '../data/arts';
import { ULTS } from '../data/ults';
import { WEAPONS } from '../data/weapons';
import type { WeaponKind } from '../sim/types';
import { skillIcon } from '../render/icons';
import { el, picture } from './dom';
import { BOOK } from './strings';

/** Milliseconds until a press counts as a question. */
const HOLD = 380;
/** A finger that wanders this far is scrolling or steering. */
const SLIP = 14;

/** What a tip is about: a skill of the tree, or `u-` and the name of an ultimate. */
function words(key: string): HTMLElement[] | null {
  if (key.startsWith('u-')) {
    const [kind, all] = (Object.entries(ULTS) as [WeaponKind, (typeof ULTS)[WeaponKind]][]).find(([, list]) => list.some((u) => `u-${u.id}` === key)) ?? [];
    const u = all?.find((o) => `u-${o.id}` === key);
    if (!u || !kind) return null;
    return [el('h3', '', u.name), el('p', '', u.text)];
  }
  if (key.startsWith('a-')) {
    const a = ART[key.slice(2) as ArtId];
    if (!a) return null;
    const title = el('h3', '', a.name);
    title.append(el('small', '', `${WEAPONS[a.kind].name}${a.grand ? BOOK.arts.grand : ''}`));
    return [title, el('p', '', a.about), el('p', 'perk', BOOK.cost(a.mana, a.cool))];
  }
  const s = SKILL[key];
  if (!s) return null;
  const title = el('h3', '', s.name);
  title.style.color = BRANCHES[s.branch].colour;
  title.append(el('small', '', s.active ? BOOK.activeSkill : BOOK.passive));
  const out = [title, el('p', '', s.about)];
  if (s.active) out.push(el('p', 'perk', BOOK.cost(ACTIVES[s.active].mana, ACTIVES[s.active].cool)));
  return out;
}

/** Marks an element as something a long press explains. */
export function tipOf(node: HTMLElement, key: string) {
  if ((node.dataset.tip ?? '') === key) return;
  if (key) node.dataset.tip = key; else delete node.dataset.tip;
}

export class Tip {
  private root = el('div', 'tip');
  private wait = 0;
  private finger = -1;
  private from = { x: 0, y: 0 };
  /** The made-up mouse press that ends a long touch must not also learn or use something. */
  private swallow = false;

  constructor(parent: HTMLElement) {
    this.root.hidden = true;
    this.root.setAttribute('role', 'tooltip');
    parent.append(this.root);
    addEventListener('pointerdown', (e) => {
      this.hide();
      this.swallow = false;
      const at = (e.target as Element | null)?.closest?.<HTMLElement>('[data-tip]');
      // With a mouse the book already explains whatever is pointed at, and a press uses it at once.
      if (!at || e.button > 0 || (e.pointerType === 'mouse' && at.closest('.book'))) return;
      this.finger = e.pointerId;
      this.from = { x: e.clientX, y: e.clientY };
      const { left, top, width, height } = at.getBoundingClientRect();
      const key = at.dataset.tip!;
      this.wait = window.setTimeout(() => this.show(key, left + width / 2, top, top + height), HOLD);
    }, { capture: true });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.finger && Math.hypot(e.clientX - this.from.x, e.clientY - this.from.y) > SLIP) this.stop();
    }, { capture: true, passive: true });
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, (e) => { if (e.pointerId === this.finger) this.stop(); }, { capture: true });
    for (const type of ['mousedown', 'mouseup', 'click'] as const) addEventListener(type, (e) => {
      if (!this.swallow) return;
      if (type === 'click') this.swallow = false;
      e.preventDefault();
      e.stopPropagation();
    }, { capture: true });
    addEventListener('contextmenu', (e) => { if (!this.root.hidden || (e.target as Element | null)?.closest?.('[data-tip]')) e.preventDefault(); });
    addEventListener('keydown', () => this.hide());
  }

  private stop() { clearTimeout(this.wait); this.finger = -1; }

  /** It stays until the next touch, so a finger does not have to cover it. */
  hide() { this.stop(); this.root.hidden = true; }

  private show(key: string, x: number, top: number, bottom: number) {
    const list = words(key);
    if (!list) return;
    this.swallow = true;
    const text = el('div');
    text.append(...list);
    this.root.replaceChildren(picture(skillIcon(key), 'icon'), text);
    this.root.hidden = false;
    const { offsetWidth: w, offsetHeight: h } = this.root;
    // Above the finger where there is room, otherwise below it.
    const y = top - h - 16 > 6 ? top - h - 16 : Math.min(innerHeight - h - 6, bottom + 16);
    this.root.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, x - w / 2))}px`;
    this.root.style.top = `${y}px`;
    navigator.vibrate?.(12);
  }
}
