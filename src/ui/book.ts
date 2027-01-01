// The screen for gear, skills and abilities. Each player has their own half and can use it at the same time.
import { SUITS } from '../data/suits';
import { QUIPS } from '../data/quips';
import { gains, GROWTH, LOOT, PERKS, RARITY_COLOURS, SETS, SLOTS, STATS, UPGRADE, grown, raiseCost, salvageValue, upgradeCost } from '../data/gear';
import { ACTIVES, BRANCHES, MOVES, NODE_OF, SKILL, SKILLS, type SkillNode } from '../data/skills';
import { ARTS_OF, LORE, LORE_AT, MADE_OF, MASTERY, WAYS, type Art } from '../data/arts';
import { FORK_TEXT, FORKS, TALENTS } from '../data/talents';
import { MIXES } from '../sim/mix';
import { forkOf, isArt, keysOf, masteryOf, masteryShare } from '../sim/ways';
import { INFUSIONS, ULT, ULTS, type Infusion } from '../data/ults';
import { WEAPONS } from '../data/weapons';
import type { Device, Nav } from '../input/input';
import { fromFinger } from '../input/touch';
import { glyphUrl } from '../render/glyphs';
import { hero, itemIcon, lookKey, lookOf, weapon } from '../render/people';
import { keyName, skillIcon } from '../render/icons';
import { foodIcon, mountIcon, rankOf } from '../render/rides';
import { FOOD_IDS, FOODS, RAISE, STABLE } from '../data/stable';
import { mountLevel } from '../sim/mounts';
import { MOUNT_IDS, MOUNTS, SKIN_IDS, SKINS, TITLE_IDS, TITLES, type Goal, type MountId, type SkinId, type TitleId } from '../data/joy';
import { GEM_IDS, GEMS, KEEPSAKES, rerollCost } from '../data/spoils';
import { gemIcon } from '../render/spoils';
import { BEAST_IDS, PATRONS, type BeastId } from '../data/tales';
import { boss } from '../render/bosses';
import { canLearn, earned, GEAR_SLOTS, gemValue, itemAbout, itemName, itemStats, perksOf, raise, keptBy, rarityName, slotOf, socketsOf, weaponPower } from '../sim/gear';
import type { BossId, Item, Perk, Player, SetId, SkillId, Stat, WeaponKind } from '../sim/types';
import { beats, spareItems, type Give, type OrderArgs, type OrderName, type OrderResult } from '../sim/orders';
import { infusions } from '../sim/ults';
import { TWISTS, twistText } from '../data/twists';
import type { World } from '../sim/world';
import { button, el, picture } from './dom';
import { isTouch } from '../input/touch';
import { onSize, pinchSize, sizeButtons } from './size';
import { BOOK, keyLabels, menuKeys, MOUNT_FROM, TEXT } from './strings';
import { BOSSES } from '../data/bosses';

/** Cells across: the eight things worn on top, the bag below. */
const COLS = GEAR_SLOTS.length;
const ROWS = 7;
/** What can be scrolled on low screens. */
const SCROLLS = ['.page', '.stash', '.grid.bag', '.split', '.ultlist', '.wardrobe', '.school'];
const TABS = ['gear', 'craft', 'arts', 'skills', 'ults', 'look', 'self'] as const;
/** Everything that can be shown off, four in a row. */
const ACROSS = 4;
type Shown = { kind: 'mount'; id: MountId } | { kind: 'skin'; id: SkinId } | { kind: 'title'; id: TitleId | null } | { kind: 'patron'; id: BeastId | null };
const SHOWN: Shown[] = [...MOUNT_IDS.map((id) => ({ kind: 'mount', id }) as const), { kind: 'patron', id: null }, ...BEAST_IDS.map((id) => ({ kind: 'patron', id }) as const), ...SKIN_IDS.map((id) => ({ kind: 'skin', id }) as const), { kind: 'title', id: null }, ...TITLE_IDS.map((id) => ({ kind: 'title', id }) as const)];
const KINDS = Object.keys(ULTS) as WeaponKind[];
type Tab = (typeof TABS)[number];
/** What the bag shows. */
const SORTS = ['all', 'weapon', 'armor', 'charm'] as const;
type Sort = (typeof SORTS)[number];
const sortOf = (item: Item): Sort => { const slot = slotOf(item); return slot === 'weapon' ? 'weapon' : slot === 'head' || slot === 'body' || slot === 'feet' ? 'armor' : 'charm'; };
/** Everything a press or a pointer can choose. */
const state = (h: Half) => `${h.slot}.${h.at}${h.skill}/${h.ult}/${h.look}/${h.kind}${h.line}.${h.col}`;
/** What the page of the schools shows, line by line. */
type Line = { kind: 'arms' } | { kind: 'way' } | { kind: 'art'; list: Art[] } | { kind: 'lore' } | { kind: 'talent'; row: number };
const linesOf = (kind: WeaponKind): Line[] => {
  const all = ARTS_OF[kind];
  return [{ kind: 'arms' }, { kind: 'way' }, { kind: 'art', list: all.slice(0, 3) }, ...(all.length > 3 ? [{ kind: 'art' as const, list: all.slice(3) }] : []), { kind: 'lore' }, ...TALENTS.map((_, row) => ({ kind: 'talent' as const, row }))];
};
const WIDE: Record<Line['kind'], number> = { arms: 0, way: 2, art: 3, lore: 2, talent: 3 };
interface Half { tab: Tab; sort: Sort; at: number; skill: string; /** Two for every kind of weapon. */ ult: number; /** Which of the mounts, outfits and titles. */ look: number; /** What is worn and lies on the bench. */ slot: number; /** The weapon whose school is open, and the place on that page. */ kind: WeaponKind; line: number; col: number; done: boolean; sure: string; say: string }

export class Book {
  open = false;
  /** The player of this device, when the other one has their own. */
  only: 0 | 1 | null = null;
  private root = el('div', 'book');
  private halves: Half[] = [0, 1].map(() => ({ tab: 'gear', sort: 'all', at: COLS, skill: 'b1', ult: 0, look: 0, slot: 0, kind: 'sword', line: 1, col: 0, done: false, sure: '', say: '' }));
  private panes: HTMLElement[] = [];
  private targets = new WeakMap<Element, { pick(h: Half): void; act?: () => void }>();
  private portraits = new Map<string, string>();
  private bags = new Map<Half, { key: string; pile: Item[]; node: HTMLElement }>();

  constructor(parent: HTMLElement, private world: World, private slots: [Device | null, Device | null], private give: Give, private closed: () => void) {
    this.root.hidden = true;
    for (const id of [0, 1]) {
      const pane = el('section', `half p${id + 1}`);
      this.panes.push(pane);
      this.listen(id as 0 | 1, pane);
      this.root.append(pane);
    }
    parent.append(this.root);
    pinchSize(this.root);
    onSize(() => { if (this.open) this.draw(); });
  }

  show(first: 0 | 1) {
    this.open = true;
    this.root.hidden = false;
    this.halves.forEach((h, i) => {
      h.done = !this.shown(i as 0 | 1);
      h.sure = h.say = '';
      if (this.world.points(this.world.players[i]) > 0 && i === first) h.tab = 'skills';
    });
    this.draw();
  }

  private shown(id: 0 | 1) { return this.world.players[id].active && (this.only === null || this.only === id); }

  /** Gives an order and shows what came of it, now or once the other device has it too. */
  private order<K extends OrderName>(id: 0 | 1, name: K, args: OrderArgs<K>, say?: (r: OrderResult<K>) => string) {
    let later = false;
    this.give(id, name, args, (r) => {
      if (say) this.halves[id].say = say(r);
      if (later && this.open) this.draw();
    });
    later = true;
  }

  hide() {
    if (!this.open) return;
    this.open = false;
    this.root.hidden = true;
    this.closed();
  }

  /** Runs one frame of key presses for both halves. */
  step(navs: [Nav, Nav]) {
    let changed = false;
    navs.forEach((n, i) => {
      const id = i as 0 | 1;
      const h = this.halves[id];
      if (!this.shown(id)) {
        if (!h.done) { h.done = true; changed = true; }
        return;
      }
      if (!(n.dx || n.dy || n.ok || n.tab || n.salvage || n.upgrade || n.raise || n.raiseAll || n.close || n.skill)) return;
      changed = true;
      if (h.done) {
        // Any key brings a finished half back.
        h.done = false;
        return;
      }
      if (n.dx || n.dy) this.move(h, n.dx, n.dy);
      if (n.tab) this.turn(h, TABS[(TABS.indexOf(h.tab) + 1) % TABS.length]);
      if (n.ok) this.ok(id);
      if (n.salvage) this.salvage(id);
      if (n.upgrade) this.upgrade(id);
      if (n.raise) this.raise(id);
      if (n.raiseAll) this.raiseWorn(id);
      if (n.skill) this.special(id, (n.skill - 1) as 0 | 1 | 2);
      if (n.close) h.done = true;
    });
    if (!changed) return;
    if (this.halves.every((h) => h.done)) this.hide();
    else this.draw();
  }

  private turn(h: Half, tab: Tab) {
    if (tab === 'ults' && h.tab !== 'ults') {
      const p = this.world.players[this.halves.indexOf(h)];
      h.ult = KINDS.indexOf(p.weapon) * 3 + (p.hero.ults[p.weapon] ?? 0);
    }
    if (tab === 'arts' && h.tab !== 'arts') { h.kind = this.world.players[this.halves.indexOf(h)].weapon; h.line = 2; h.col = 0; }
    if (tab === 'craft' && h.tab !== 'craft') { h.line = h.col = 0; if (h.at < COLS) h.slot = h.at; }
    h.tab = tab;
    h.sure = h.say = '';
  }

  private move(h: Half, dx: number, dy: number) {
    h.sure = h.say = '';
    if (h.tab === 'self') return;
    if (h.tab === 'arts') {
      const lines = linesOf(h.kind);
      if (dy) { h.line = (h.line + dy + lines.length) % lines.length; h.col = Math.min(h.col, Math.max(0, WIDE[lines[h.line].kind] - 1)); }
      else if (lines[h.line].kind === 'arms') h.kind = KINDS[(KINDS.indexOf(h.kind) + dx + KINDS.length) % KINDS.length];
      else { const n = WIDE[lines[h.line].kind]; h.col = (h.col + dx + n) % n; }
      this.follow = true;
      return;
    }
    if (h.tab === 'craft') {
      const p = this.world.players[this.halves.indexOf(h)];
      const wide = this.bench(p, h);
      if (dy) { h.line = (h.line + dy + wide.length) % wide.length; h.col = Math.min(h.col, wide[h.line] - 1); if (!h.line) h.col = h.slot; }
      else h.col = (h.col + dx + wide[h.line]) % wide[h.line];
      if (!h.line) h.slot = h.col;
      this.follow = true;
      return;
    }
    if (h.tab === 'look') {
      h.look = Math.max(0, Math.min(SHOWN.length - 1, h.look + dx + dy * ACROSS));
      this.follow = true;
      return;
    }
    if (h.tab === 'ults') {
      const all = KINDS.length * 3;
      h.ult = dy ? (h.ult + dy * 3 + all) % all : h.ult - (h.ult % 3) + ((h.ult % 3) + dx + 3) % 3;
      return;
    }
    if (h.tab === 'gear') {
      const rows = 1 + this.room(h) / COLS;
      const x = (h.at % COLS + dx + COLS) % COLS;
      const y = (Math.floor(h.at / COLS) + dy + rows) % rows;
      h.at = y * COLS + x;
      this.follow = true;
      return;
    }
    const from = SKILL[h.skill];
    let best = Infinity;
    for (const s of SKILLS) {
      if (s.branch !== from.branch) continue;
      const along = (s.col - from.col) * dx + (s.row - from.row) * dy;
      if (along <= 0) continue;
      const across = Math.abs((s.col - from.col) * dy) + Math.abs((s.row - from.row) * dx);
      // Sideways only counts when it stays roughly level, so the edge leads to the next branch.
      if (dx && across > 1) continue;
      const cost = along + across * (dy ? 0.6 : 2);
      if (cost < best) { best = cost; h.skill = s.id; }
    }
    if (best < Infinity || !dx) return;
    const branch = (from.branch + dx + BRANCHES.length) % BRANCHES.length;
    const next = SKILLS.filter((s) => s.branch === branch).sort((a, b) => Math.abs(a.row - from.row) - Math.abs(b.row - from.row) || (a.col - b.col) * dx);
    h.skill = next[0].id;
  }

  /** True when the chosen cell has moved by key and may be out of sight. */
  private follow = false;

  /** What lies in the bag, or only one kind of it. */
  private pile(h: Half): Item[] {
    const { bag } = this.world.players[this.halves.indexOf(h)].hero;
    return h.sort === 'all' ? bag : bag.filter((i) => sortOf(i) === h.sort);
  }

  /** Cells to show: what is there, and a little room below it. */
  private room(h: Half) { return Math.min(LOOT.bag, Math.max(4, Math.ceil(this.pile(h).length / COLS) + 1) * COLS); }

  private picked(id: 0 | 1): Item | null {
    const { hero: owner } = this.world.players[id];
    const { at } = this.halves[id];
    return at < COLS ? owner.gear[GEAR_SLOTS[at]] : this.pile(this.halves[id])[at - COLS] ?? null;
  }

  private ok(id: 0 | 1) {
    const h = this.halves[id];
    h.sure = h.say = '';
    if (h.tab === 'craft') { this.craft(id); return; }
    if (h.tab === 'arts') { this.choose(id); return; }
    if (h.tab === 'skills') {
      const { skill } = h;
      const { active, ranks } = SKILL[skill];
      const owner = this.world.players[id].hero;
      // Finished ones go one way or the other.
      if (active && (owner.skills[skill] ?? 0) >= ranks) {
        const n = (1 - (owner.forks[active] ?? 0)) as 0 | 1;
        this.order(id, 'fork', [active, n], (ok) => (ok ? BOOK.arts.chosen(FORKS[active][n].name) : ''));
        return;
      }
      this.order(id, 'learn', [skill], (ok) => (ok ? '' : this.whyNot(this.world.players[id], skill)));
      return;
    }
    if (h.tab === 'ults') {
      const [kind, n] = [KINDS[Math.floor(h.ult / 3)], (h.ult % 3) as 0 | 1 | 2];
      this.order(id, 'ult', [kind, n], (ok) => (ok ? BOOK.ultPicked(ULTS[kind][n].name) : BOOK.ultLocked(ULT.from[n])));
      return;
    }
    if (h.tab === 'look') { this.wearLook(id); return; }
    const item = this.picked(id);
    if (h.tab !== 'gear' || !item) return;
    if (h.at < 2) this.order(id, 'hand', [h.at as 0 | 1]);
    else if (h.at >= COLS) this.order(id, 'equip', [item.id], () => BOOK.wearing(itemName(item)));
  }

  private salvage(id: 0 | 1) {
    const h = this.halves[id];
    const item = this.picked(id);
    if (h.tab !== 'gear' || !item) return;
    if (h.at < COLS) { h.say = BOOK.worn; return; }
    // Anything better than plain asks twice.
    const key = `salvage${item.id}`;
    if (item.rarity > 0 && h.sure !== key) { h.sure = key; h.say = BOOK.sureSalvage; return; }
    h.sure = '';
    this.order(id, 'salvage', [item.id], () => BOOK.salvaged(salvageValue(item.rarity, item.level, item.plus)));
  }

  private upgrade(id: 0 | 1) {
    const h = this.halves[id];
    const p = this.world.players[id];
    if (h.tab === 'arts') { this.order(id, 'hand', [p.hand ? 0 : 1]); h.kind = p.hero.gear[p.hand ? 'main' : 'off'].kind!; h.line = Math.min(h.line, linesOf(h.kind).length - 1); return; }
    if (h.tab === 'self' || h.tab === 'ults' || h.tab === 'look' || h.tab === 'craft') return;
    if (h.tab === 'skills') {
      if (!Object.keys(p.hero.skills).length) return;
      if (h.sure !== 'respec') { h.sure = 'respec'; h.say = BOOK.sureRespec; return; }
      h.sure = '';
      this.order(id, 'respec', [], () => BOOK.respecDone);
      return;
    }
    const item = this.picked(id);
    if (!item) return;
    if (item.plus >= UPGRADE.max) h.say = BOOK.maxed;
    else this.order(id, 'upgrade', [item.id], (ok) => (ok ? BOOK.upgraded : BOOK.poor(upgradeCost(item.rarity, item.level, item.plus), p.hero.essence)));
  }

  /** Brings the chosen thing up to the level of its owner. */
  private raise(id: 0 | 1) {
    const h = this.halves[id];
    const p = this.world.players[id];
    if (h.tab === 'look') {
      const s = SHOWN[h.look];
      if (s.kind !== 'mount' || !p.hero.mounts.includes(s.id)) return;
      const grown = mountLevel(p.hero, s.id) >= RAISE.max;
      this.order(id, 'feed', [s.id], (n) => (n ? BOOK.look.fed(MOUNTS[s.id].name, n) : grown ? BOOK.look.fullGrown : BOOK.look.noFood));
      return;
    }
    const item = this.picked(id);
    if (h.tab !== 'gear' || !item) return;
    h.sure = '';
    const cost = raiseCost(item.level, p.level);
    if (!cost) h.say = BOOK.noRaise;
    else this.order(id, 'raise', [item.id], (ok) => (ok ? BOOK.raised(itemName(item), item.level) : BOOK.poor(cost, p.hero.essence)));
  }

  private raiseWorn(id: 0 | 1) {
    const h = this.halves[id];
    const p = this.world.players[id];
    if (h.tab !== 'gear') return;
    h.sure = '';
    const { items, cost } = this.world.behind(p);
    if (!items.length) h.say = BOOK.noRaiseWorn;
    else this.order(id, 'raiseWorn', [], (n) => (n ? BOOK.raisedWorn(n, items.length - n) : BOOK.poor(cost, p.hero.essence)));
  }

  /** What an item would gain from it, the most important first. */
  private raiseGains(item: Item, level: number): string {
    const later: Item = { ...item, affixes: item.affixes.map((a) => ({ ...a })) };
    raise(later, level);
    const [now, then] = [itemStats(item), itemStats(later)];
    const list = (Object.keys(STATS) as Stat[]).filter((s) => now[s] !== then[s]).map((s) => BOOK.raiseLine(STATS[s].name, String(now[s]), `${then[s]}${STATS[s].percent ? '%' : ''}`));
    if (item.kind) {
      const w = WEAPONS[item.kind];
      const hit = (i: Item) => String(Math.round(w.damage[w.damage.length - 1] * weaponPower(i)));
      list.unshift(BOOK.raiseLine(BOOK.weaponDamage, hit(item), hit(later)));
    }
    return list.join('、');
  }

  /** The three skill keys: put a skill on a key, or tidy the bag. */
  private special(id: 0 | 1, n: 0 | 1 | 2) {
    const h = this.halves[id];
    const p = this.world.players[id];
    if (h.tab === 'arts') {
      const line = linesOf(h.kind)[h.line];
      if (line.kind === 'art') this.putArt(id, line.list[h.col], n);
      return;
    }
    if (h.tab === 'skills') {
      const { active, name } = SKILL[h.skill];
      if (active) this.order(id, 'assign', [n, active], (ok) => (ok ? BOOK.putDone(name, menuKeys(this.slots[id]!).skills[n]) : BOOK.learnFirst));
      return;
    }
    if (h.tab !== 'gear') return;
    if (n === 0) this.order(id, 'best', [], (many) => BOOK.bestDone(many));
    else if (n === 1) {
      const list = spareItems(p);
      if (h.sure !== 'clear' || !list.length) { h.sure = 'clear'; h.say = BOOK.sureClear(list.length); return; }
      this.order(id, 'clear', [], ([many, essence]) => BOOK.cleared(many, essence));
    } else this.order(id, 'tidy', [], () => BOOK.sorted);
    h.sure = '';
  }

  /** Puts an art of the weapon in hand on a key. */
  private putArt(id: 0 | 1, art: Art | undefined, n: 0 | 1 | 2) {
    const h = this.halves[id];
    const p = this.world.players[id];
    if (!art) return;
    if (h.kind !== p.weapon) { h.say = BOOK.arts.notHeld; return; }
    const device = this.slots[id];
    this.order(id, 'assign', [n, art.id], (ok) => (ok ? BOOK.arts.put(art.name, device ? menuKeys(device).skills[n] : String(n + 1)) : BOOK.arts.notYet(art.from)));
  }

  /** What a press does on the page of the schools. */
  private choose(id: 0 | 1) {
    const h = this.halves[id];
    const p = this.world.players[id];
    const line = linesOf(h.kind)[h.line];
    if (line.kind === 'arms') {
      const { main, off } = p.hero.gear;
      const hand = main.kind === h.kind ? 0 : off.kind === h.kind ? 1 : null;
      if (hand === null) h.say = BOOK.arts.notHeld;
      else this.order(id, 'hand', [hand]);
    } else if (line.kind === 'way') {
      const n = h.col as 0 | 1;
      this.order(id, 'way', [h.kind, n], (ok) => (ok ? BOOK.arts.chosen(WAYS[h.kind][n].name) : ''));
    } else if (line.kind === 'talent') {
      const [row, n] = [line.row, h.col as 0 | 1 | 2];
      this.order(id, 'talent', [row, n], (ok) => (ok ? BOOK.arts.chosen(TALENTS[row].of[n].name) : p.level < TALENTS[row].level ? BOOK.arts.locked(TALENTS[row].level) : BOOK.arts.busy));
    } else if (line.kind === 'art') {
      // The next key that has no art of this weapon yet.
      const keys = keysOf(p);
      const art = line.list[h.col];
      if (!art || keys.includes(art.id)) return;
      const free = keys.findIndex((k) => !k || !isArt(k));
      this.putArt(id, art, (free < 0 ? 0 : free) as 0 | 1 | 2);
    }
  }

  private whyNot(p: Player, id: string): string {
    const node = SKILL[id];
    if ((p.hero.skills[id] ?? 0) >= node.ranks) return BOOK.full;
    if (!canLearn(p.hero, id)) return BOOK.needs(node.needs.map((n) => SKILL[n].name).join(BOOK.or));
    return BOOK.noPoints;
  }

  // ---- drawing ----

  private draw() {
    const both = this.shown(0) && this.shown(1);
    this.root.classList.toggle('solo', !both);
    const { follow } = this;
    this.follow = false;
    this.world.players.forEach((p, i) => {
      const pane = this.panes[i];
      pane.hidden = !this.shown(p.id);
      if (pane.hidden) return;
      const h = this.halves[i];
      pane.classList.toggle('done', h.done);
      const body = h.tab === 'gear' ? this.gear(p, h) : h.tab === 'craft' ? this.workshop(p, h) : h.tab === 'arts' ? this.schools(p, h) : h.tab === 'skills' ? this.skills(p, h) : h.tab === 'ults' ? this.ults(p, h) : h.tab === 'look' ? this.look(p, h) : this.self(p);
      const page = el('div', `page ${h.tab}`);
      page.append(...body);
      // Whoever has scrolled down in a list wants to stay there.
      const kept = pane.querySelector(`.page.${h.tab}`) ? SCROLLS.map((s) => pane.querySelector(s)?.scrollTop ?? 0) : [];
      pane.replaceChildren(this.header(p, h), page, this.footer(p, h));
      kept.forEach((top, n) => { const node = top && pane.querySelector(SCROLLS[n]); if (node) node.scrollTop = top; });
      if (follow) pane.querySelector('.cell.at, .piece.at, .school .at')?.scrollIntoView({ block: 'nearest' });
      if (h.done) pane.append(el('div', 'wait', BOOK.waiting));
    });
  }

  /** Marks something the mouse can point at or press. */
  private mouse(node: HTMLElement, pick: (h: Half) => void, act?: () => void) {
    this.targets.set(node, { pick, act });
  }

  /**
   * Listens on the pane itself, because everything inside it is replaced on every change.
   * Mouse input only works on the half that belongs to the mouse.
   */
  private listen(id: 0 | 1, pane: HTMLElement) {
    const under = (e: MouseEvent) => {
      if (this.slots[id] !== 'kbm' && this.slots[id] !== 'touch') return null;
      let node = document.elementFromPoint(e.clientX, e.clientY);
      while (node && node !== pane) {
        const target = this.targets.get(node);
        if (target) return target;
        node = node.parentElement;
      }
      return null;
    };
    const point = (e: MouseEvent) => {
      const h = this.halves[id];
      const before = state(h);
      const target = under(e);
      target?.pick(h);
      if (state(h) !== before) { h.sure = h.say = ''; this.draw(); }
      return target;
    };
    pane.addEventListener('mousemove', (e) => { if (!fromFinger()) point(e); });
    pane.addEventListener('mousedown', (e) => {
      const h = this.halves[id];
      if (e.button !== 0) return;
      if (h.done) h.done = false;
      else {
        const at = state(h);
        const target = point(e);
        // Fingers cannot point without touching, so the first tap only chooses.
        if (fromFinger() && state(h) !== at) return;
        if (!target?.act) return;
        target.act();
      }
      if (this.open) this.draw();
    });
  }

  private header(p: Player, h: Half): HTMLElement {
    const head = el('header');
    const tabs = el('nav');
    for (const tab of TABS) {
      const t = el('span', h.tab === tab ? 'tab on' : 'tab', BOOK.tabs[tab]);
      if (tab === 'skills' && this.world.points(p) > 0) t.append(el('em', '', String(this.world.points(p))));
      this.mouse(t, () => {}, () => this.turn(h, tab));
      tabs.append(t);
    }
    const level = el('div', 'level');
    const bar = el('div', 'bar');
    const fill = el('i');
    fill.style.width = `${Math.min(1, p.xp / GROWTH.xp(p.level)) * 100}%`;
    bar.append(fill);
    level.append(el('span', '', BOOK.level(p.level)), bar);
    head.append(el('strong', '', TEXT.player[p.id]), level);
    // With fingers the way back is always in sight. Otherwise it is the last of the keys below.
    if (isTouch()) head.append(sizeButtons(), button(BOOK.back, () => this.leave(h), 'leave'));
    head.append(tabs);
    return head;
  }

  // ---- gear ----

  private gear(p: Player, h: Half): HTMLElement[] {
    const { hero: owner } = p;
    const slots = el('div', 'grid worn');
    GEAR_SLOTS.forEach((slot, i) => {
      const cell = this.cell(p, h, i, owner.gear[slot]);
      cell.append(el('small', '', BOOK.slots[slot]));
      if (i < 2 && p.hand === i) cell.classList.add('held');
      slots.append(cell);
    });
    const bag = this.bag(p, h);
    const line = el('div', 'line');
    const rich = el('span', 'essence', BOOK.essence(owner.essence));
    rich.prepend(picture(glyphUrl('essence'), ''));
    const sorts = el('span', 'sorts');
    for (const sort of SORTS) {
      const chip = el('span', h.sort === sort ? 'chip on' : 'chip', BOOK.sorts[sort]);
      this.mouse(chip, () => {}, () => { h.sort = sort; h.at = COLS; h.sure = h.say = ''; });
      sorts.append(chip);
    }
    line.append(el('span', '', BOOK.bag(owner.bag.length, LOOT.bag)), sorts, rich);
    const low = el('div', 'low');
    const doll = el('div', 'doll');
    doll.append(picture(this.portrait(p), 'portrait'), this.totals(p));
    low.append(doll, this.detail(p, h));
    const stash = el('div', 'stash');
    stash.append(slots, line, bag);
    return [stash, low];
  }

  /** Hundreds of cells, so they are only made again when something in them has changed. */
  private bag(p: Player, h: Half): HTMLElement {
    const { hero: owner } = p;
    const pile = this.pile(h);
    const key = JSON.stringify([h.sort, this.room(h), p.hand, p.level, Object.values(owner.gear).map((i) => i && [i.id, i.plus, i.level]), pile.map((i) => [i.id, i.plus, i.level])]);
    const kept = this.bags.get(h);
    if (kept?.key === key && kept.pile.every((i, n) => i === pile[n])) {
      kept.node.querySelector('.at')?.classList.remove('at');
      kept.node.children[h.at - COLS]?.classList.add('at');
      return kept.node;
    }
    const node = el('div', 'grid bag');
    for (let i = 0; i < this.room(h); i++) {
      const item = pile[i] ?? null;
      const cell = this.cell(p, h, COLS + i, item);
      if (item && beats(p, item)) cell.classList.add('better');
      node.append(cell);
    }
    this.bags.set(h, { key, pile: [...pile], node });
    return node;
  }

  private cell(p: Player, h: Half, at: number, item: Item | null): HTMLElement {
    const cell = el('div', 'cell');
    if (h.at === at) cell.classList.add('at');
    if (item) {
      cell.style.setProperty('--rare', RARITY_COLOURS[item.rarity]);
      cell.classList.add('has', `r${item.rarity}`);
      cell.append(picture(itemIcon(item), item.kind ? `icon ${item.kind}` : 'icon'), el('b', item.level < p.level ? 'behind' : '', String(item.level)));
      if (item.set) { const dot = el('u'); dot.style.background = SETS[item.set].colour; cell.append(dot); }
      if (item.plus) cell.append(el('em', '', `+${item.plus}`));
    }
    this.mouse(cell, (half) => { half.at = at; }, () => this.ok(p.id));
    return cell;
  }

  private portrait(p: Player): string {
    const look = lookOf(p.hero);
    const key = `${p.id}${lookKey(look)}`;
    let url = this.portraits.get(key);
    if (!url) this.portraits.set(key, (url = hero(p.id, look, false, -1).canvas().toDataURL()));
    return url;
  }

  /** How much more damage everything does, without the weapon's own numbers. */
  private power(p: Player) {
    return this.world.edge(p) * (1 + this.world.bonus.power + p.build.power / 100 + GROWTH.power * grown(this.world.might(p)));
  }

  private totals(p: Player): HTMLElement {
    const list = el('dl', 'totals');
    const add = (name: string, value: string) => { const d = el('div'); d.append(el('dt', '', name), el('dd', '', value)); list.append(d); };
    add(STATS.hp.name, String(Math.round(this.world.maxHp(p))));
    add(STATS.mana.name, String(Math.round(this.world.maxMana(p))));
    add(BOOK.damage, `×${this.power(p).toFixed(2)}`);
    add(STATS.armor.name, `${p.build.armor}%`);
    add(STATS.crit.name, `${p.build.crit + WEAPONS[p.weapon].crit}%`);
    return list;
  }

  private detail(p: Player, h: Half): HTMLElement {
    const box = el('div', 'detail');
    const item = this.picked(p.id);
    if (!item) {
      box.append(el('p', 'about', h.at < COLS ? BOOK.emptySlot : h.sort === 'all' ? BOOK.emptyBag : BOOK.emptySort));
      return box;
    }
    const slot = slotOf(item);
    const worn = h.at < COLS ? null : slot === 'weapon' ? this.world.held(p) : p.hero.gear[slot];
    const title = el('h3', '', itemName(item));
    title.style.color = RARITY_COLOURS[item.rarity];
    title.append(el('small', '', BOOK.kind(rarityName(item), item.kind ? WEAPONS[item.kind].name : SLOTS[slot], item.level)));
    box.append(title, el('p', 'about', item.kind && !item.from ? WEAPONS[item.kind].about : itemAbout(item)));
    const list = el('ul');
    const line = (name: string, value: number, before: number | null, percent: boolean) => {
      const row = el('li');
      row.append(el('span', '', name), el('b', '', `${value > 0 ? '+' : ''}${value}${percent ? '%' : ''}`));
      const change = before === null ? 0 : value - before;
      // An empty place keeps the numbers in one column.
      if (worn) row.append(el('i', change > 0 ? 'up' : 'down', change ? `${change > 0 ? '▲' : '▼'}${Math.abs(change)}` : ''));
      list.append(row);
    };
    if (item.kind) {
      const w = WEAPONS[item.kind];
      const base = w.damage[w.damage.length - 1];
      line(BOOK.weaponDamage, Math.round(base * weaponPower(item)), worn?.kind === item.kind ? Math.round(base * weaponPower(worn)) : null, false);
      if (w.type === 'shoot' && w.magic) line(STATS.magic.name, w.magic + (itemStats(item).magic ?? 0), null, true);
    }
    const now = itemStats(item);
    const then = worn ? itemStats(worn) : {};
    for (const stat of Object.keys(STATS) as Stat[]) {
      if (stat === 'magic' && item.kind && WEAPONS[item.kind].type === 'shoot' && (WEAPONS[item.kind] as { magic: number }).magic) continue;
      if (now[stat] || (worn && then[stat])) line(STATS[stat].name, now[stat] ?? 0, h.at < COLS ? null : then[stat] ?? 0, STATS[stat].percent);
    }
    box.append(list);
    if (item.level < p.level) {
      const gain = el('p', 'raise', BOOK.raiseTo(p.level));
      gain.append(el('b', '', this.raiseGains(item, p.level)));
      box.append(gain);
    }
    const kept = keptBy(item);
    if (kept) box.append(this.spoil(kept));
    for (const g of item.gems ?? []) { const row = el('p', 'perk gemmed'); row.append(picture(gemIcon(g), ''), el('b', '', GEMS[g].name), document.createTextNode(gains({ [GEMS[g].stat]: gemValue(g, item.level) })[0])); box.append(row); }
    for (const perk of perksOf(item)) box.append(this.perk(perk));
    if (item.set) box.append(this.set(item.set, p.build.sets[item.set] ?? 0));
    const foot = [worn && list.querySelector('i:not(:empty)') ? BOOK.compare(itemName(worn)) : '', item.plus < UPGRADE.max ? BOOK.bonusSoon(item.plus < UPGRADE.bonusEvery ? UPGRADE.bonusEvery : UPGRADE.max) : ''].filter(Boolean).join('　');
    if (foot) box.append(el('p', 'about', foot));
    return box;
  }

  private spoil(id: BossId): HTMLElement {
    const line = el('p', 'perk spoil');
    line.append(el('b', '', KEEPSAKES[id].move), document.createTextNode(KEEPSAKES[id].text));
    return line;
  }

  // ---- workshop ----

  /** How many things lie in each line of the bench: what is worn, the gems, and the bonuses of the chosen thing. */
  private bench(p: Player, h: Half): number[] {
    const n = p.hero.gear[GEAR_SLOTS[h.slot]]?.affixes.length ?? 0;
    return [COLS, 5, 5, ...Array.from({ length: Math.ceil(n / 2) }, (_, i) => Math.min(2, n - i * 2))];
  }

  private craft(id: 0 | 1) {
    const h = this.halves[id];
    const { hero } = this.world.players[id];
    const slot = GEAR_SLOTS[h.slot];
    const item = hero.gear[slot];
    if (!h.line) return;
    if (!item) { h.say = BOOK.craft.noSlot; return; }
    if (h.line < 3) {
      const gem = GEM_IDS[(h.line - 1) * 5 + h.col];
      if (!socketsOf(item)) h.say = BOOK.craft.none;
      else if (!hero.gems[gem]) h.say = BOOK.craft.noGem;
      else { const full = (item.gems?.length ?? 0) >= socketsOf(item); this.order(id, 'gem', [slot, gem], (ok) => (ok ? (full ? BOOK.craft.swapped : BOOK.craft.setDone)(GEMS[gem].name, itemName(item)) : '')); }
      return;
    }
    const at = (h.line - 3) * 2 + h.col;
    const cost = rerollCost(item.rarity, item.level, item.rolls ?? 0);
    this.order(id, 'reroll', [slot, at], (ok) => (ok ? BOOK.craft.rolled(gains({ [item.affixes[at].stat]: Math.round(item.affixes[at].value) })[0]) : BOOK.poor(cost, hero.essence)));
  }

  private workshop(p: Player, h: Half): HTMLElement[] {
    const words = BOOK.craft;
    const { hero } = p;
    const item = hero.gear[GEAR_SLOTS[h.slot]];
    const list = el('div', 'school craft');
    const cell = (line: number, col: number, cls: string, icon: string | null, name: string, note: string) => {
      const box = el('div', `choice2${cls}${h.line === line && h.col === col ? ' at' : ''}`);
      if (icon) box.append(picture(icon, ''));
      const text = el('span', '', name);
      if (note) text.append(el('small', '', note));
      box.append(text);
      this.mouse(box, (half) => { half.line = line; half.col = col; if (!line) half.slot = col; }, () => this.ok(p.id));
      return box;
    };
    const worn = el('div', 'row worn');
    GEAR_SLOTS.forEach((s, c) => {
      const i = hero.gear[s];
      const box = cell(0, c, c === h.slot ? ' on' : '', i ? itemIcon(i) : null, '', '');
      if (i) box.style.setProperty('--line', RARITY_COLOURS[i.rarity]);
      const holes = el('em');
      if (i) for (let n = 0; n < socketsOf(i); n++) { const dot = el('i'); const g = i.gems?.[n]; if (g) dot.style.background = GEMS[g].colour; holes.append(dot); }
      box.append(holes);
      worn.append(box);
    });
    const essence = el('p', 'essence', BOOK.essence(hero.essence));
    essence.prepend(picture(glyphUrl('essence'), ''));
    list.append(el('h4', '', words.worn), worn, el('h4', '', words.gems));
    for (const line of [1, 2]) {
      const row = el('div', 'row gems');
      GEM_IDS.slice((line - 1) * 5, line * 5).forEach((g, c) => row.append(cell(line, c, hero.gems[g] ? '' : ' shut', gemIcon(g), GEMS[g].name, `${STATS[GEMS[g].stat].name}　×${hero.gems[g] ?? 0}`)));
      list.append(row);
    }
    list.append(el('h4', '', words.bonuses));
    if (!item?.affixes.length) list.append(el('p', 'about', item ? words.plain : words.noSlot));
    else for (let line = 3; line < this.bench(p, h).length; line++) {
      const row = el('div', 'row way');
      item.affixes.slice((line - 3) * 2, (line - 2) * 2).forEach((a, c) => row.append(cell(line, c, '', null, gains({ [a.stat]: Math.round(a.value * (1 + UPGRADE.stat * item.plus) + 1e-7) })[0], '')));
      list.append(row);
    }

    const box = el('div', 'detail');
    if (item) {
      const title = el('h3', '', itemName(item));
      title.style.color = RARITY_COLOURS[item.rarity];
      title.append(el('small', '', words.sockets(item.gems?.length ?? 0, socketsOf(item))));
      const top = el('div', 'ulttop');
      top.append(picture(itemIcon(item), item.kind ? 'big long' : 'big'), title);
      box.append(top);
      const holes = el('div', 'holes');
      for (let n = 0; n < socketsOf(item); n++) { const g = item.gems?.[n]; const hole = el('span'); if (g) hole.append(picture(gemIcon(g), ''), document.createTextNode(gains({ [GEMS[g].stat]: gemValue(g, item.level) })[0])); else hole.textContent = words.empty; holes.append(hole); }
      box.append(holes);
      if (h.line === 1 || h.line === 2) {
        const g = GEM_IDS[(h.line - 1) * 5 + h.col];
        const s = STATS[GEMS[g].stat];
        box.append(el('h4', '', GEMS[g].name), el('p', 'perk', words.adds(s.name, `${gemValue(g, item.level)}${s.percent ? '%' : ''}`)));
        if (!socketsOf(item)) box.append(el('p', 'warn', words.none));
        else if (!hero.gems[g]) box.append(el('p', 'warn', words.noGem));
      } else if (h.line > 2) box.append(el('h4', '', words.rollFor(rerollCost(item.rarity, item.level, item.rolls ?? 0))), el('p', 'about', words.rollAbout));
      const kept = keptBy(item);
      if (kept) box.append(this.spoil(kept));
    }
    box.append(el('p', 'about', words.about));
    const side = el('div', 'side');
    side.append(essence, box);
    const split = el('div', 'split');
    split.append(list, side);
    return [split];
  }

  private perk(perk: Perk): HTMLElement {
    const line = el('p', 'perk');
    line.append(el('b', '', PERKS[perk].name), document.createTextNode(PERKS[perk].about));
    return line;
  }

  private set(id: SetId, n: number): HTMLElement {
    const s = SETS[id];
    const box = el('div', 'set');
    box.style.setProperty('--set', s.colour);
    box.append(el('b', '', BOOK.setLine(s.name, n)));
    for (const [need, label, about] of [[2, BOOK.two, s.twoAbout], [4, BOOK.four, s.fourAbout]] as [number, string, string][]) box.append(el('p', n >= need ? 'on' : '', `${label}　${about}`));
    return box;
  }

  // ---- schools ----

  private schools(p: Player, h: Half): HTMLElement[] {
    const words = BOOK.arts;
    const { kind } = h;
    const step = masteryOf(p.hero, kind, p.level);
    const held = p.weapon === kind;
    const lines = linesOf(kind);
    const list = el('div', 'school');
    const arms = el('div', 'arms');
    KINDS.forEach((k) => {
      const on = p.hero.gear.main.kind === k || p.hero.gear.off.kind === k;
      const box = el('div', `${k === kind ? 'on' : ''}${on ? ' held' : ''}${h.line === 0 && k === kind ? ' at' : ''}`);
      box.append(picture(this.arm(k), k), el('small', '', WEAPONS[k].name));
      this.mouse(box, () => {}, () => { h.kind = k; h.line = 2; h.col = 0; h.say = ''; });
      arms.append(box);
    });
    list.append(arms);
    const share = masteryShare(p.hero, kind, p.level);
    const bar = el('div', 'practice');
    const fill = el('i');
    fill.style.width = `${step >= MASTERY.max ? 100 : Math.min(100, (share.have / share.need) * 100)}%`;
    bar.append(fill, el('b', '', `${WEAPONS[kind].name}　${words.step(step, MASTERY.max)}`), el('small', '', step >= MASTERY.max ? words.top : words.to(Math.floor(share.have), share.need)));
    list.append(bar);

    const cell = (line: number, col: number, cls: string, name: string, icon: string | null, note: string, tip = '') => {
      const box = el('div', `choice2${cls}${h.line === line && h.col === col ? ' at' : ''}`);
      if (tip) box.dataset.tip = tip;
      if (icon) box.append(picture(icon, ''));
      const text = el('span', '', name);
      if (note) text.append(el('small', '', note));
      box.append(text);
      this.mouse(box, (half) => { half.line = line; half.col = col; }, () => this.ok(p.id));
      return box;
    };
    let before = '';
    const keys: (SkillId | null)[] = held ? keysOf(p) : [];
    lines.forEach((line, n) => {
      if (line.kind === 'arms') return;
      if (line.kind !== before) { before = line.kind; list.append(el('h4', '', { way: words.ways, art: words.list, lore: words.lore, talent: words.talents }[line.kind])); }
      const row = el('div', `row ${line.kind}`);
      if (line.kind === 'way') WAYS[kind].forEach((w, c) => row.append(cell(n, c, (p.hero.ways[kind] ?? 0) === c ? ' on' : '', w.name, null, w.about)));
      else if (line.kind === 'art') line.list.forEach((a, c) => {
        const key = keys.indexOf(a.id);
        const box = cell(n, c, `${step >= a.from ? '' : ' shut'}${key >= 0 ? ' on' : ''}${a.grand ? ' grand' : ''}`, a.name, skillIcon(`a-${a.id}`), step >= a.from ? '' : words.from(a.from), `a-${a.id}`);
        if (key >= 0) box.append(el('kbd', '', String(key + 1)));
        row.append(box);
      });
      else if (line.kind === 'lore') LORE[kind].forEach((l, c) => row.append(cell(n, c, step >= LORE_AT[c] ? ' on' : ' shut', l.name, null, step >= LORE_AT[c] ? l.about : words.from(LORE_AT[c]))));
      else {
        const t = TALENTS[line.row];
        row.append(el('b', p.level >= t.level ? 'open' : '', String(t.level)));
        t.of.forEach((o, c) => row.append(cell(n, c, `${p.level < t.level ? ' shut' : ''}${p.hero.talents[line.row] === c ? ' on' : ''}`, o.name, null, '')));
      }
      list.append(row);
    });

    const box = el('div', 'detail');
    const line = lines[h.line];
    const head = (name: string, small: string, icon?: string) => {
      const title = el('h3', '', name);
      title.append(el('small', '', small));
      if (!icon) { box.append(title); return; }
      const top = el('div', 'ulttop');
      top.append(picture(icon, 'big'), title);
      box.append(top);
    };
    if (line.kind === 'way') { const w = WAYS[kind][h.col]; head(w.name, WEAPONS[kind].name); box.append(el('p', '', w.about)); }
    else if (line.kind === 'art') {
      const a = line.list[h.col] ?? line.list[0];
      head(a.name, `${WEAPONS[kind].name}${a.grand ? words.grand : ''}`, skillIcon(`a-${a.id}`));
      box.append(el('p', '', a.about), el('p', 'perk', BOOK.cost(a.mana, a.cool)));
      if (step < a.from) box.append(el('p', 'warn', words.notYet(a.from)));
      else if (!held) box.append(el('p', 'warn', words.notHeld));
      else if (this.slots[p.id] && this.slots[p.id] !== 'touch') box.append(el('p', 'about', BOOK.useWith(menuKeys(this.slots[p.id]!).skills)));
    } else if (line.kind === 'lore') { const l = LORE[kind][h.col]; head(l.name, BOOK.passive); box.append(el('p', '', l.about)); if (step < LORE_AT[h.col]) box.append(el('p', 'warn', words.notYet(LORE_AT[h.col]))); }
    else if (line.kind === 'talent') {
      const t = TALENTS[line.row];
      head(t.of[h.col].name, words.level(t.level));
      box.append(el('p', '', t.of[h.col].about));
      if (p.level < t.level) box.append(el('p', 'warn', words.locked(t.level)));
      t.of.forEach((o, c) => { if (c !== h.col) box.append(el('p', 'about', `${o.name}：${o.about}`)); });
    } else { head(WEAPONS[kind].name, words.step(step, MASTERY.max)); box.append(el('p', '', words.about)); }
    const own = MADE_OF[kind];
    box.append(el('h4', '', words.mixes), el('p', 'about', words.mixAbout));
    for (const [a, b, name, about] of [...MIXES].sort((x, y) => Number(y[0] === own || y[1] === own) - Number(x[0] === own || x[1] === own))) {
      const mine = own && (a === own || b === own);
      const row = el('p', mine ? 'mix on' : 'mix');
      row.style.setProperty('--mix', `#${INFUSIONS[a].colour.toString(16).padStart(6, '0')}`);
      row.append(el('i', '', `${INFUSIONS[a].name}${b === 'none' ? '' : `＋${INFUSIONS[b].name}`}`), el('b', '', name), document.createTextNode(about));
      box.append(row);
    }
    const side = el('div', 'side');
    side.append(this.bar(p, h), box);
    const split = el('div', 'split');
    split.append(list, side);
    return [split];
  }

  // ---- skills ----

  private skills(p: Player, h: Half): HTMLElement[] {
    const node = SKILL[h.skill];
    const tabs = el('div', 'branches');
    BRANCHES.forEach((b, i) => {
      const spent = SKILLS.filter((s) => s.branch === i).reduce((n, s) => n + (p.hero.skills[s.id] ?? 0), 0);
      const t = el('div', i === node.branch ? 'on' : '');
      t.style.setProperty('--branch', b.colour);
      t.append(el('b', '', b.name), el('small', '', spent ? BOOK.spent(spent) : b.about));
      this.mouse(t, () => {}, () => { h.skill = SKILLS.find((s) => s.branch === i)!.id; h.sure = h.say = ''; });
      tabs.append(t);
    });

    const branch = BRANCHES[node.branch];
    const area = el('div', 'nodes');
    area.style.setProperty('--branch', branch.colour);
    const nodes = SKILLS.filter((s) => s.branch === node.branch);
    const spot = (s: { row: number; col: number }) => ({ x: 50 + s.col * 20.5, y: ((s.row + 0.5) / ROWS) * 100 });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    for (const s of nodes) for (const need of s.needs) {
      const [a, c] = [spot(SKILL[need]), spot(s)];
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M${a.x} ${a.y} C${a.x} ${(a.y + c.y) / 2} ${c.x} ${(a.y + c.y) / 2} ${c.x} ${c.y}`);
      if (p.hero.skills[need]) path.setAttribute('class', p.hero.skills[s.id] ? 'on' : 'near');
      svg.append(path);
    }
    area.append(svg);
    for (const s of nodes) {
      const rank = p.hero.skills[s.id] ?? 0;
      const box = el('div', 'node');
      const { x, y } = spot(s);
      box.style.left = `${x}%`;
      box.style.top = `${y}%`;
      if (rank) box.classList.add('has');
      else if (canLearn(p.hero, s.id)) box.classList.add('near');
      if (s.active) box.classList.add('active');
      box.dataset.tip = s.id;
      if (s.ranks > 99) box.classList.add('endless');
      if (h.skill === s.id) box.classList.add('at');
      const key = s.active ? keysOf(p).indexOf(s.active) : -1;
      box.append(picture(skillIcon(s.id)), el('b', '', s.ranks > 99 ? String(rank) : `${rank}/${s.ranks}`));
      if (key >= 0) box.append(el('kbd', '', String(key + 1)));
      this.mouse(box, (half) => { half.skill = s.id; }, () => this.ok(p.id));
      area.append(box);
    }

    const line = el('div', 'line');
    const points = el('span', this.world.points(p) > 0 ? 'points some' : 'points', BOOK.points(this.world.points(p)));
    line.append(points, el('span', '', BOOK.perLevel));
    const side = el('div', 'side');
    side.append(this.bar(p, h), this.about(p, node));
    const split = el('div', 'split');
    split.append(area, side);
    return [tabs, line, split];
  }

  /** What is on the three skill keys. */
  private bar(p: Player, h: Half): HTMLElement {
    const box = el('div', 'loadout');
    const keys = this.slots[p.id] ? menuKeys(this.slots[p.id]!).skills : ['1', '2', '3'];
    keysOf(p).forEach((id, n) => {
      const slot = el('div', id ? 'slot skill ready' : 'slot skill none');
      if (id) slot.append(picture(skillIcon(keyName(id)), ''));
      const cell = el('div', 'load');
      if (id) cell.dataset.tip = keyName(id);
      cell.append(slot, el('kbd', '', keys[n]), el('small', '', id ? MOVES[id].name : BOOK.emptyKey));
      this.mouse(cell, () => {}, () => {
        // Pressing a key's place puts the chosen skill there, or shows what is on it.
        if (h.tab === 'arts') this.special(p.id, n as 0 | 1 | 2);
        else if (id && isArt(id)) { this.turn(h, 'arts'); linesOf(h.kind).forEach((l, i) => { if (l.kind !== 'art') return; const c = l.list.findIndex((a) => a.id === id); if (c >= 0) { h.line = i; h.col = c; } }); }
        else if (SKILL[h.skill].active && p.hero.skills[h.skill] && keysOf(p)[n] !== SKILL[h.skill].active) this.special(p.id, n as 0 | 1 | 2);
        else if (id && !isArt(id)) h.skill = NODE_OF[id].id;
      });
      box.append(cell);
    });
    return box;
  }

  private about(p: Player, s: SkillNode): HTMLElement {
    const box = el('div', 'detail');
    const rank = p.hero.skills[s.id] ?? 0;
    const title = el('h3', '', s.name);
    title.style.color = BRANCHES[s.branch].colour;
    title.append(el('small', '', `${s.active ? BOOK.activeSkill : BOOK.passive}　${BOOK.rank(rank, s.ranks)}`));
    box.append(title, el('p', '', s.about));
    if (s.active) {
      box.append(el('p', 'perk', BOOK.cost(ACTIVES[s.active].mana, ACTIVES[s.active].cool)), el('p', 'about', BOOK.rankUp));
      box.append(el('h4', '', rank >= s.ranks ? BOOK.fork : BOOK.forkSoon(s.ranks)));
      const now = forkOf(p.hero, s.active);
      for (const f of FORKS[s.active]) box.append(el('p', now === f.do ? 'fork on' : 'fork', `${f.name}　${FORK_TEXT[f.do]}`));
      if (this.slots[p.id]) box.append(el('p', 'about', BOOK.useWith(menuKeys(this.slots[p.id]!).skills)));
    } else if (s.stats && s.ranks > 1) {
      const sum = (n: number) => Object.entries(s.stats!).map(([k, v]) => `${KNACK[k] ?? STATS[k as Stat].name} ${v! * n > 0 ? '+' : ''}${v! * n}`).join('、');
      if (rank) box.append(el('p', 'perk', `目前合計：${sum(rank)}`));
      if (rank < s.ranks && s.ranks < 99) box.append(el('p', 'about', `學滿 ${s.ranks} 級：${sum(s.ranks)}`));
    }
    const after = SKILLS.filter((n) => n.needs.includes(s.id));
    if (after.length) box.append(el('p', 'about', `往下通往：${after.map((n) => n.name).join('、')}`));
    if (!rank && !canLearn(p.hero, s.id)) box.append(el('p', 'warn', BOOK.needs(s.needs.map((n) => SKILL[n].name).join(BOOK.or))));
    return box;
  }

  // ---- ultimates ----

  private ults(p: Player, h: Half): HTMLElement[] {
    const list = el('div', 'ultlist');
    KINDS.forEach((kind, row) => {
      const held = p.hero.gear.main.kind === kind || p.hero.gear.off.kind === kind;
      const line = el('div', held ? 'ultrow held' : 'ultrow');
      const name = el('div', 'arm');
      name.append(picture(this.arm(kind), kind), el('span', '', WEAPONS[kind].name));
      if (held) name.append(el('small', '', BOOK.ultHand));
      line.append(name);
      ULTS[kind].forEach((u, n) => {
        const at = row * 3 + n;
        const shut = p.level < ULT.from[n];
        const box = el('div', 'choice2');
        box.dataset.tip = `u-${u.id}`;
        if ((p.hero.ults[kind] ?? 0) === n) box.classList.add('on');
        if (shut) box.classList.add('shut');
        if (h.ult === at) box.classList.add('at');
        box.append(picture(skillIcon(`u-${u.id}`), ''), el('span', '', u.name));
        this.mouse(box, (half) => { half.ult = at; }, () => this.ok(p.id));
        line.append(box);
      });
      list.append(line);
    });

    const [kind, n] = [KINDS[Math.floor(h.ult / 3)], h.ult % 3];
    const u = ULTS[kind][n];
    const box = el('div', 'detail');
    const title = el('h3', '', u.name);
    const on = (p.hero.ults[kind] ?? 0) === n;
    title.append(el('small', '', `${WEAPONS[kind].name}　${on ? BOOK.ultNow : p.level < ULT.from[n] ? BOOK.ultLocked(ULT.from[n]) : ''}`));
    const top = el('div', 'ulttop');
    const words = el('div');
    words.append(title, el('p', '', u.text));
    top.append(picture(skillIcon(`u-${u.id}`), 'big'), words);
    box.append(top, el('h4', '', BOOK.ultMix), el('p', 'about', BOOK.ultMixAbout));
    const mine = p.weapon === kind ? infusions(p) : [];
    for (const [id, i] of Object.entries(INFUSIONS) as [Infusion, (typeof INFUSIONS)[Infusion]][]) {
      const more = TWISTS[u.id][id];
      if (!more) continue;
      const line = el('p', mine.includes(id) ? 'mix on' : 'mix');
      line.style.setProperty('--mix', `#${i.colour.toString(16).padStart(6, '0')}`);
      line.append(el('i', '', i.name || BOOK.ultPlain), el('b', '', more.name), document.createTextNode(`${twistText(more, id)}。${i.text}`));
      box.append(line);
    }
    box.append(el('p', 'about', BOOK.ultDuo));
    const split = el('div', 'split');
    split.append(list, box);
    return [el('p', 'about', BOOK.ultsAbout), split];
  }

  /** A plain picture of each kind of weapon. */
  private arm(kind: WeaponKind): string {
    let url = this.portraits.get(kind);
    if (!url) this.portraits.set(kind, (url = weapon(kind, 1).canvas().toDataURL()));
    return url;
  }

  // ---- mounts, outfits and titles ----

  private has(p: Player, s: Shown): boolean {
    if (s.kind === 'mount') return p.hero.mounts.includes(s.id);
    if (s.kind === 'patron') return !s.id || (p.hero.feats[s.id] ?? 0) > 0;
    return s.kind === 'skin' ? earned(p.hero, SKINS[s.id].need) : !s.id || earned(p.hero, TITLES[s.id].need);
  }

  private wearLook(id: 0 | 1) {
    const h = this.halves[id];
    const s = SHOWN[h.look];
    const p = this.world.players[id];
    if (!this.has(p, s)) { h.say = s.kind === 'mount' ? (MOUNTS[s.id].weight ? BOOK.look.fromChest : MOUNT_FROM[s.id] ?? BOOK.look.fromLast) : BOOK.look.notYet; return; }
    if (s.kind === 'patron') { this.order(id, 'patron', [s.id], (ok) => (ok ? (s.id ? BOOK.look.along(BOSSES[s.id].name) : BOOK.look.alone) : '')); return; }
    if (s.kind === 'mount') this.order(id, 'mount', [s.id], (ok) => (ok ? BOOK.look.rides(MOUNTS[s.id].name) : ''));
    else if (s.kind === 'skin') this.order(id, 'skin', [s.id], (ok) => (ok ? BOOK.wearing(SKINS[s.id].name) : ''));
    else this.order(id, 'title', [s.id], (ok) => (ok ? (s.id ? BOOK.look.called(TITLES[s.id].name) : BOOK.look.plain) : ''));
  }

  private outfit(id: 0 | 1, skin: SkinId, p: Player): string {
    const look = { ...lookOf(p.hero), skin };
    const key = `${id}${lookKey(look)}`;
    let url = this.portraits.get(key);
    if (!url) this.portraits.set(key, (url = hero(id, look, false, -1).canvas().toDataURL()));
    return url;
  }

  private beast(id: BeastId): string {
    let url = this.portraits.get(id);
    if (!url) this.portraits.set(id, (url = boss(id, 'move', 0, 0).canvas().toDataURL()));
    return url;
  }

  private look(p: Player, h: Half): HTMLElement[] {
    const list = el('div', 'wardrobe');
    const { hero: owner } = p;
    let part: HTMLElement | null = null;
    let last = '';
    SHOWN.forEach((s, at) => {
      if (s.kind !== last) {
        last = s.kind;
        const have = SHOWN.filter((o) => o.kind === s.kind && o.id && this.has(p, o)).length;
        const all = SHOWN.filter((o) => o.kind === s.kind && o.id).length;
        list.append(el('h4', '', `${BOOK.look.kinds[s.kind]}　${have} / ${all}`));
        part = el('div', `pieces ${s.kind}s`);
        list.append(part);
      }
      const has = this.has(p, s);
      const on = s.kind === 'mount' ? owner.mount === s.id : s.kind === 'skin' ? owner.skin === s.id : s.kind === 'patron' ? owner.patron === s.id : owner.title === s.id;
      const box = el('div', `piece${has ? '' : ' shut'}${on ? ' on' : ''}${h.look === at ? ' at' : ''}`);
      if (s.kind === 'mount') {
        const grown = mountLevel(owner, s.id);
        box.append(picture(mountIcon(s.id, has ? rankOf(grown) : 0), ''), el('span', '', has ? MOUNTS[s.id].name : '？？？'));
        if (has) box.append(el('em', '', String(grown)));
      }
      else if (s.kind === 'patron') { if (s.id) box.append(picture(this.beast(s.id), '')); box.append(el('span', '', s.id ? (has ? BOSSES[s.id].name.split('・')[0] : '？？？') : BOOK.look.noPatron)); }
      else if (s.kind === 'skin') box.append(picture(this.outfit(p.id, s.id, p), ''), el('span', '', SKINS[s.id].name));
      else {
        const word = el('span', '', s.id ? TITLES[s.id].name : BOOK.look.none);
        if (s.id && has) word.style.color = TITLES[s.id].colour;
        box.append(word);
      }
      this.mouse(box, (half) => { half.look = at; }, () => this.ok(p.id));
      part!.append(box);
    });

    const s = SHOWN[h.look];
    const has = this.has(p, s);
    const box = el('div', 'detail');
    const goal = (g: Goal) => {
      const n = Math.min(g.n, Math.floor(owner.feats[g.feat] ?? 0));
      const line = el('div', 'goal');
      const fill = el('i');
      fill.style.width = `${(n / g.n) * 100}%`;
      line.append(fill, el('b', '', `${n} / ${g.n}`));
      return line;
    };
    const top = el('div', 'ulttop');
    const words = el('div');
    top.append(words);
    if (s.kind === 'mount') {
      const m = MOUNTS[s.id];
      const grown = mountLevel(owner, s.id);
      const plan = STABLE[s.id];
      top.prepend(picture(mountIcon(s.id, has ? rankOf(grown) : 0), has ? 'big' : 'big shadow'));
      words.append(el('h3', '', has ? m.name : '？？？'), el('p', 'about', has ? m.about : m.weight ? BOOK.look.fromChest : MOUNT_FROM[s.id] ?? BOOK.look.fromLast));
      box.append(top);
      if (has) {
        const xp = owner.stable[s.id] ?? 0;
        const bar = el('div', 'practice');
        const fill = el('i');
        const [low, high] = [RAISE.steps[grown - 1], RAISE.steps[grown] ?? RAISE.steps[RAISE.max - 1]];
        fill.style.width = `${grown >= RAISE.max ? 100 : ((xp - low) / (high - low)) * 100}%`;
        bar.append(fill, el('b', '', BOOK.look.level(grown)), el('small', '', grown >= RAISE.max ? BOOK.look.fullGrown : BOOK.look.need(Math.floor(xp), high)));
        const larder = el('div', 'larder');
        for (const f of FOOD_IDS) {
          const bite = el('span', f === plan.loves ? 'loves' : '');
          bite.title = f === plan.loves ? `${FOODS[f].about}。${BOOK.look.loves}` : FOODS[f].about;
          bite.append(picture(foodIcon(f), ''), el('b', '', String(owner.food[f] ?? 0)), el('small', '', FOODS[f].name));
          larder.append(bite);
        }
        const now = Object.fromEntries(Object.entries(m.gives).map(([k, v]) => [k, Math.round(v * (1 + RAISE.gives * (grown - 1)))]));
        box.append(bar, el('h4', '', BOOK.look.larder), larder, el('p', 'about', `${FOODS[plan.loves].name}：${BOOK.look.loves}。${FOODS[plan.loves].about}`), el('h4', '', BOOK.look.riding), el('p', 'perk', m.power), el('p', '', BOOK.look.speed(Math.round((m.speed + RAISE.speed * (grown - 1)) * 100 - 100))));
        box.append(el('h4', '', BOOK.look.always), ...gains(now).map((g) => el('p', 'perk', g)), el('h4', '', BOOK.look.grow));
        const jump = this.slots[p.id] ? keyLabels(this.slots[p.id]!).jump : '跳';
        for (const [n, text] of [[RAISE.perk, `${PERKS[plan.perk].name}：${PERKS[plan.perk].about}`], [RAISE.move, `${plan.move.name}：${plan.move.about}（${BOOK.look.moveHow(jump)}）`], [RAISE.late, gains(plan.late).join('、')], [RAISE.grand, BOOK.look.grandMove(plan.grand, plan.move.name)]] as [number, string][]) box.append(el('p', grown >= n ? 'fork on' : 'fork', `${BOOK.look.atLevel(n)}　${text}`));
        box.append(el('h4', '', BOOK.look.saddle), el('p', 'about', BOOK.look.saddleAbout));
      }
      const device = this.slots[p.id];
      if (device) box.append(el('p', 'about', BOOK.look.howTo(keyLabels(device).ride)));
    } else if (s.kind === 'patron') {
      const o = s.id && PATRONS[s.id];
      if (s.id) top.prepend(picture(this.beast(s.id), has ? 'big' : 'big shadow'));
      words.append(el('h3', '', s.id ? (has ? BOSSES[s.id].name : '？？？') : BOOK.look.noPatron), el('p', 'about', BOOK.look.patronAbout));
      box.append(top);
      if (o) box.append(el('h4', '', BOOK.look.whenUlt), el('p', 'perk gemmed', `「${o.name}」：${o.text}`), el('h4', '', BOOK.look.always), ...gains(o.gives).map((g) => el('p', 'perk', g)));
    } else if (s.kind === 'skin') {
      const o = SKINS[s.id];
      top.prepend(picture(this.outfit(p.id, s.id, p), 'big tall'));
      words.append(el('h3', '', o.name), el('p', 'about', o.about));
      const suit = SUITS[s.id];
      box.append(top, el('h4', '', BOOK.look.suit), ...gains(suit.gives).map((g) => el('p', 'perk', g)), el('p', 'perk gemmed', `${BOOK.look.trick}「${suit.move}」：${suit.text}`));
      if (o.need) box.append(el('h4', '', has ? BOOK.look.earned : BOOK.look.how), el('p', '', BOOK.look.goals[o.need.feat](o.need.n)), goal(o.need));
      box.append(el('p', 'about', BOOK.look.onlyLook));
    } else if (s.id) {
      const t = TITLES[s.id];
      const name = el('h3', '', t.name);
      name.style.color = t.colour;
      words.append(name, el('p', 'about', BOOK.look.above));
      box.append(top, el('h4', '', BOOK.look.gives));
      for (const g of gains(t.gives)) box.append(el('p', 'perk', g));
      box.append(el('h4', '', has ? BOOK.look.earned : BOOK.look.how), el('p', '', t.about), goal(t.need));
      box.append(el('h4', '', BOOK.look.says), ...(has ? QUIPS[s.id].map((q) => el('p', 'quip', q)) : [el('p', 'about', BOOK.look.saysLocked)]));
    } else box.append(el('h3', '', BOOK.look.none), el('p', 'about', BOOK.look.above));
    const split = el('div', 'split');
    split.append(list, box);
    return [split];
  }

  // ---- abilities ----

  private self(p: Player): HTMLElement[] {
    const { build } = p;
    const stats = el('div', 'stats');
    const add = (name: string, value: string) => { const d = el('div'); d.append(el('span', '', name), el('b', '', value)); stats.append(d); };
    const w = this.world;
    add(STATS.hp.name, String(Math.round(w.maxHp(p))));
    add(STATS.stamina.name, String(Math.round(w.maxStamina(p))));
    add(STATS.mana.name, String(Math.round(w.maxMana(p))));
    add(BOOK.damage, `×${this.power(p).toFixed(2)}`);
    add('近戰傷害', `+${build.melee}%`);
    add('弓箭傷害', `+${build.ranged}%`);
    for (const stat of ['magic', 'armor', 'crit', 'critdmg', 'haste', 'speed', 'regen', 'cool', 'area', 'heal', 'luck', 'leech'] as Stat[]) {
      const v = stat === 'crit' ? build.crit + WEAPONS[p.weapon].crit : build[stat];
      add(STATS[stat].name, `${v > 0 ? '+' : ''}${v}${STATS[stat].percent ? '%' : ''}`);
    }
    const perks = el('div', 'perks');
    if (build.perks.size) for (const perk of build.perks) perks.append(this.perk(perk));
    else perks.append(el('p', 'about', BOOK.noEffects));
    const sets = el('div', 'sets');
    const mine = Object.entries(build.sets) as [SetId, number][];
    if (mine.length) for (const [id, n] of mine) sets.append(this.set(id, n));
    else sets.append(el('p', 'about', BOOK.noSets));
    return [stats, el('p', 'about', w.might(p) === p.level ? BOOK.growth(p.level, GROWTH.soft) : BOOK.visiting(p.level, w.might(p))), el('h4', '', BOOK.effects), perks, el('h4', '', BOOK.sets), sets];
  }

  private leave(h: Half) {
    h.done = true;
    if (this.halves.every((x) => x.done)) this.hide();
    else this.draw();
  }

  private footer(p: Player, h: Half): HTMLElement {
    const foot = el('footer');
    foot.append(el('p', h.say ? 'say' : 'say none', h.say || '\u00a0'));
    const device = this.slots[p.id];
    if (!device) return foot;
    const k = menuKeys(device);
    const row = el('div', 'keys');
    const key = (label: string, name: string, act?: () => void) => {
      const b = el('span', act ? 'key can' : 'key');
      if (device !== 'touch') b.append(el('kbd', '', label));
      b.append(document.createTextNode(name));
      if (act) this.mouse(b, () => {}, act);
      row.append(b);
    };
    if (h.tab === 'gear') {
      const item = this.picked(p.id);
      key(k.ok, h.at < 2 ? BOOK.hold : BOOK.wear, () => this.ok(p.id));
      key(k.salvage, BOOK.salvage, () => this.salvage(p.id));
      key(k.upgrade, item && item.plus < UPGRADE.max ? (device === 'touch' ? BOOK.upgradeShort : BOOK.upgradeFor)(upgradeCost(item.rarity, item.level, item.plus)) : BOOK.upgrade, () => this.upgrade(p.id));
      if (item && item.level < p.level) key(k.raise, (device === 'touch' ? BOOK.raiseShort : BOOK.raise)(p.level, raiseCost(item.level, p.level)), () => this.raise(p.id));
      const { items, cost } = this.world.behind(p);
      if (items.length) key(k.raiseAll, (device === 'touch' ? BOOK.raiseWornShort : BOOK.raiseWorn)(items.length, cost), () => this.raiseWorn(p.id));
      [BOOK.best, BOOK.clear, BOOK.sort].forEach((name, n) => key(k.skills[n], name, () => this.special(p.id, n as 0 | 1 | 2)));
    } else if (h.tab === 'craft') {
      if (h.line) key(k.ok, h.line < 3 ? BOOK.craft.set : BOOK.craft.roll, () => this.ok(p.id));
    } else if (h.tab === 'arts') {
      const line = linesOf(h.kind)[h.line];
      if (line.kind !== 'lore') key(k.ok, line.kind === 'art' ? BOOK.arts.putOn : line.kind === 'arms' ? BOOK.hold : BOOK.arts.use, () => this.ok(p.id));
      if (line.kind === 'art' && device === 'touch') k.skills.forEach((name, n) => key('', BOOK.putOn(name), () => this.special(p.id, n as 0 | 1 | 2)));
      else if (line.kind === 'art') key(k.skills.join(' '), BOOK.put);
      key(k.upgrade, BOOK.arts.swap, () => this.upgrade(p.id));
    } else if (h.tab === 'ults') key(k.ok, BOOK.ultPick, () => this.ok(p.id));
    else if (h.tab === 'look') {
      key(k.ok, BOOK.look.use, () => this.ok(p.id));
      const s = SHOWN[h.look];
      if (s.kind === 'mount' && p.hero.mounts.includes(s.id)) key(k.raise, BOOK.look.feed, () => this.raise(p.id));
    }
    else if (h.tab === 'skills') {
      const { active, ranks } = SKILL[h.skill];
      key(k.ok, active && (p.hero.skills[h.skill] ?? 0) >= ranks ? BOOK.forkSwap : BOOK.learn, () => this.ok(p.id));
      if (SKILL[h.skill].active && device === 'touch') k.skills.forEach((name, n) => key('', BOOK.putOn(name), () => this.special(p.id, n as 0 | 1 | 2)));
      else if (SKILL[h.skill].active) key(k.skills.join(' '), BOOK.put);
      key(k.upgrade, BOOK.respec, () => this.upgrade(p.id));
    }
    const next = TABS[(TABS.indexOf(h.tab) + 1) % TABS.length];
    if (device !== 'touch') key(k.tab, BOOK.tabs[next], () => this.turn(h, next));
    if (!isTouch()) key(k.close, BOOK.close, () => this.leave(h));
    foot.append(row);
    return foot;
  }
}

/** Names of the bonuses that only the tree gives. */
const KNACK: Record<string, string> = { melee: '近戰傷害 %', ranged: '弓箭傷害 %', shot: '發射速度 %', dodge: '閃避省下的體力', heavy: '重擊傷害 %', grace: '無敵時間（百分之一秒）' };
