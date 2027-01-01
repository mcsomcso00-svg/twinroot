// Health bars, the current task and messages. Plain HTML over the canvas, so text stays sharp at any zoom.
import { bodyOf, BOSSES, MARKS, type MarkId } from '../data/bosses';
import { gains, GROWTH, RARITY_COLOURS } from '../data/gear';
import { CLOCK, EVENT, FEAST, FEATURES, HOLD, LANDS, RACE, RING, SITE_REST, STARFALL, TOTEM, WISH, smithPrice } from '../data/land';
import { ACTIVES, NODE_OF, pointsAt } from '../data/skills';
import { REST_TIME } from '../data/tuning';
import { INFUSIONS, ULT } from '../data/ults';
import type { Device } from '../input/input';
import { glyphUrl, type Glyph } from '../render/glyphs';
import { skillIcon } from '../render/icons';
import { hero, itemIcon, lookKey, lookOf } from '../render/people';
import { mountIcon } from '../render/rides';
import { groundOf } from '../render/stage';
import { MOUNTS, PARTY, SKINS, STALL, TITLES } from '../data/joy';
import { ACT } from '../data/secrets';
import { BOSS_GIFTS, GIFTS, HARSH, SEALS } from '../data/trials';
import { harshOf } from '../sim/harsh';
import { lamp } from '../sim/seals';
import { itemName } from '../sim/gear';
import { OpenWorld } from '../sim/openworld';
import { notches } from '../sim/quests';
import { infusions, ultName, ultOf } from '../sim/ults';
import type { GameEvent, Player, SkillId } from '../sim/types';
import type { World } from '../sim/world';
import { button, el, picture, put, source } from './dom';
import { tipOf } from './tip';
import { ending } from './ending';
import { lobby } from './lobby';
import { keyLabels, NET, REGIONS, REWARDS, TEXT, TIPS, WAYS } from './strings';

export type Slots = [Device | null, Device | null];

interface SkillBox { root: HTMLElement; icon: HTMLImageElement; veil: HTMLElement; left: HTMLElement; key: HTMLElement; shown: SkillId | null | undefined; ready: boolean }
interface Panel {
  root: HTMLElement; face: HTMLImageElement; look: string;
  hp: HTMLElement; lag: HTMLElement; shield: HTMLElement; hpText: HTMLElement; mana: HTMLElement; manaText: HTMLElement; stamina: HTMLElement; xp: HTMLElement;
  weapons: HTMLImageElement[]; swap: HTMLElement; mount: HTMLElement; mountIcon: HTMLImageElement; mountKey: HTMLElement; skills: SkillBox[]; potions: HTMLElement; potionKey: HTMLElement;
  ult: HTMLElement; ultIcon: HTMLImageElement; ultFill: HTMLElement; ultKey: HTMLElement; ultText: HTMLElement; full: boolean;
  buffs: HTMLElement; buffKey: string; news: HTMLElement; badge: HTMLElement; level: HTMLElement; note: HTMLElement; tired: number; dry: number; trail: number;
}

export interface HudActions { newCycle(): void; onward(): void; controls(): void; help(): void; online(): void; backup(): void; pick(n: number): void; start(): void; duel(id: 0 | 1, no: boolean): void }

/** Seconds before the first tip, and for each one. */
const TIP = { first: 7, each: 8 };

export class Hud {
  /** The player of this device, when the other one has their own. */
  only: 0 | 1 | null = null;
  /** Nothing has been heard from the other device for a moment. */
  waits = false;
  private panels: Panel[] = [];
  private quest = el('div', 'quest');
  private arrow = el('div', 'arrow');
  private title = el('b');
  private sub = el('small');
  private pips = el('div', 'pips');
  private meter = el('div', 'meter');
  private meterFill = el('i');
  private meterText = el('span');
  private bosses = el('div', 'bosses');
  private marks = el('div', 'marks');
  private marksKey = '';
  /** What a seal asks for, right under the bar of the boss. */
  private seal = el('div', 'sealed');
  private sealName = el('b');
  private sealText = el('span');
  private sealFill = el('i');
  private duel = el('div', 'duel');
  private duelKey = '';
  /** Bands above and below while everybody dances. */
  private party = el('div', 'party');
  private partyKey = '';
  /** What happened during the dance is told behind it. */
  private later: (() => void)[] = [];
  private groundSeen = '';
  /** The last named move of each boss, and until when it is written under its bar. */
  private casts = new Map<number, { name: string; until: number }>();
  private hint = el('div', 'hint');
  private asks = el('div', 'asks');
  private toasts = el('div', 'toasts');
  private centre = el('div', 'centre');
  private banner = el('div', 'banner');
  /** The banner of a new land should be read before the next one. */
  private quietUntil = 0;
  private landSeen = -1;
  private bannerUntil = 0;
  private tipFrom = -1;
  private open = false;
  private lastKey = '';
  private slots: Slots = [null, null];

  constructor(private root: HTMLElement, private actions: HudActions) {
    for (const id of [0, 1] as const) this.panels.push(this.buildPanel(id));
    const what = el('div', 'what');
    what.append(this.title, this.sub);
    this.quest.append(this.arrow, what, this.pips);
    this.meter.append(this.meterFill, this.meterText);
    this.asks.append(el('p', 'p1'), el('p', 'p2'));
    const top = el('div', 'top');
    const track = el('div', 'track');
    track.append(this.sealFill);
    this.seal.append(this.sealName, this.sealText, track);
    top.append(this.quest, this.meter, this.bosses, this.marks, this.duel);
    root.append(this.party, top, this.seal, this.toasts, this.hint, this.asks, this.banner, this.centre);
  }

  private buildPanel(id: 0 | 1): Panel {
    const root = el('section', `panel p${id + 1}`);
    const bust = el('div', 'bust');
    const face = picture('', '');
    const level = el('span', 'lv');
    const frame = el('div', 'face');
    frame.append(face);
    bust.append(frame, level);

    const bar = (kind: string) => { const b = el('div', `bar ${kind}`); return b; };
    const hpBar = bar('hp');
    const [lag, hp, shield, hpText] = [el('i', 'lag'), el('i', 'fill'), el('i', 'shield'), el('b')];
    hpBar.append(lag, hp, shield, hpText);
    const manaBar = bar('mana');
    const [mana, manaText] = [el('i'), el('b')];
    manaBar.append(mana, manaText);
    const breath = bar('stamina');
    const stamina = el('i');
    breath.append(stamina);
    const thin = bar('xp');
    const xp = el('i');
    thin.append(xp);
    const vitals = el('div', 'vitals');
    vitals.append(hpBar, manaBar, breath, thin);
    const head = el('div', 'head');
    head.append(bust, vitals);

    const kit = el('div', 'kit');
    const weapons = [0, 1].map(() => { const box = el('span', 'slot weapon'); const img = picture('', ''); box.append(img); kit.append(box); return img; });
    const swap = el('kbd', 'under');
    weapons[1].parentElement!.append(swap);
    const skills = [0, 1, 2].map((): SkillBox => {
      const box = el('span', 'slot skill');
      const icon = picture('', '');
      const [veil, left, key] = [el('i'), el('em'), el('kbd', 'under')];
      box.append(icon, veil, left, key);
      kit.append(box);
      return { root: box, icon, veil, left, key, shown: undefined, ready: true };
    });
    const drink = el('span', 'slot potion');
    const potions = el('em', 'count');
    const potionKey = el('kbd', 'under');
    drink.append(picture(glyphUrl('potion'), ''), potions, potionKey);
    kit.append(drink);
    const mount = el('span', 'slot mount');
    const [mountIcon, mountKey] = [picture('', ''), el('kbd', 'under')];
    mount.append(mountIcon, mountKey);
    kit.append(mount);

    const ult = el('div', 'ult');
    const [ultFill, ultKey, ultText, ultIcon] = [el('i'), el('kbd'), el('b'), picture('', '')];
    ult.append(ultFill, ultIcon, ultText, ultKey);

    const buffs = el('div', 'buffs');
    const badge = el('div', 'badge');
    const note = el('div', 'note');
    const news = el('div', 'news');
    const below = el('div', 'below');
    below.append(buffs, badge, news);
    root.append(head, kit, ult, note, below);
    this.root.append(root);
    return { root, face, look: '', hp, lag, shield, hpText, mana, manaText, stamina, xp, weapons, swap, mount, mountIcon, mountKey, skills, potions, potionKey, ult, ultIcon, ultFill, ultKey, ultText, full: false, buffs, buffKey: '', news, badge, level, note, tired: 0, dry: 0, trail: 1 };
  }

  // ---- things that just happened ----

  event(e: GameEvent, w: World) {
    if (e.type === 'loot') {
      const better = w instanceof OpenWorld && w.better(w.players[e.player], e.item);
      this.news(e.player, itemName(e.item), RARITY_COLOURS[e.item.rarity], itemIcon(e.item), better);
    } else if (e.type === 'full') this.news(e.player, TEXT.bagFull, '#ff9aa8');
    else if (e.type === 'saved') this.news(e.player, TEXT.saved, '#ffe08a');
    else if (e.type === 'level' && (e.player === null || this.only === null || e.player === this.only)) this.announce(TEXT.levelUp(e.level), TEXT.levelUpSub(pointsAt(e.level) - pointsAt(e.level - 1), this.menuKeys()));
    else if (e.type === 'tired') this.panels[e.player].tired = performance.now() + 300;
    else if (e.type === 'dry') this.panels[e.player].dry = performance.now() + 450;
    else if (e.type === 'cast' && e.boss) this.casts.set(e.enemy, { name: e.name, until: performance.now() + 1900 });
    else if (e.type === 'twist') { if (e.name) this.announce(e.name, e.text, 3); else this.toast(e.text, 'altar'); }
    if (!(w instanceof OpenWorld)) return;
    const { plan } = w;
    const { shrines } = w.land;
    // The party is announced by itself, a moment after the boss has fallen.
    if (e.type === 'party') this.partyKey ||= 'soon';
    switch (e.type) {
      case 'region': if (performance.now() > this.quietUntil) this.announce(...REGIONS[e.biome]); break;
      case 'phase': if (e.phase === 'explore' && this.landSeen < 0) this.arrive(w); break;
      case 'travel': if (e.to !== this.landSeen || w.time < 60) this.arrive(w); else this.announce(shrines[w.respawn].name, TEXT.shrineHeal); break;
      case 'altar': if (e.done) this.announce(TEXT.altarDone(plan.altars[e.index].name), TEXT.altarDoneSub, 4); else this.announce(plan.altars[e.index].name, TEXT.altarStart(w.keenLevel(plan.altars[e.index].level) + EVENT.levels)); break;
      case 'vault': this.announce(TEXT.vault, ''); break;
      case 'trade': if (!e.ok) this.news(e.player, e.out ? TEXT.tradeOut : TEXT.tradePoor, '#ff9aa8'); break;
      case 'refill': this.toast(TEXT.refill, 'chest', 5); break;
      case 'mount': {
        const device = this.slots[e.player];
        if (device) this.announce(TEXT.newMount(MOUNTS[e.mount].name), TEXT.mountSub(MOUNTS[e.mount].power, gains(MOUNTS[e.mount].gives).join('、'), keyLabels(device).ride), 5.5);
        else this.news(e.player, TEXT.newMount(MOUNTS[e.mount].name), MOUNTS[e.mount].colour, mountIcon(e.mount));
        break;
      }
      case 'title': this.news(e.player, TEXT.newTitle(TITLES[e.title].name), TITLES[e.title].colour, glyphUrl('star')); if (this.only === null || this.only === e.player) this.toast(`${TEXT.newTitle(TITLES[e.title].name)}，${TEXT.titleSub}`, 'star', 5); break;
      case 'skin': this.news(e.player, TEXT.newSkin(SKINS[e.skin].name), SKINS[e.skin].colours[0], glyphUrl('star')); if (this.only === null || this.only === e.player) this.toast(`${TEXT.newSkin(SKINS[e.skin].name)}，${TEXT.skinSub}`, 'star', 5); break;
      case 'secret': this.announce(e.name, e.text, 6); break;
      case 'seal': if (e.state === 'done' || e.state === 'late') this.announce(e.name, e.text, 2.2); break;
      case 'duel':
        if (e.state === 'start') this.announce(TEXT.duel.start, TEXT.duel.startSub, 2.6);
        else if (e.state === 'over' && e.winner != null) this.announce(TEXT.duel.won(TEXT.player[e.winner]), TEXT.duel.wonSub, 3.2);
        else if (e.state === 'off') this.toast(TEXT.duel.off, 'duel', 2.5);
        break;
      case 'roar': { const b = bodyOf(e.boss, e.stage); if (!e.stage || e.changed) this.announce(b.name, b.title, e.changed ? 3.4 : 2.4); break; }
      case 'shrine': this.announce(e.found ? `${TEXT.shrineFound}：${shrines[e.index].name}` : shrines[e.index].name, TEXT.shrineHeal); break;
      case 'chest': this.toast(e.reward ? `${TEXT.chest}：${REWARDS[e.reward]}` : TEXT.chest, 'chest'); break;
      case 'site': {
        const { wins, level } = w.rival(w.landIndex, e.index);
        this.announce(plan.sites[e.index].name, w.rematch ? TEXT.rematchStart(wins, level) : TEXT.siteStart);
        break;
      }
      case 'rematch': this.announce(TEXT.rematchWon(plan.sites[e.site].name, e.wins), TEXT.rematchWonSub(w.rival(w.landIndex, e.site).level), 4.5); break;
      case 'task': this.announce(e.done ? TEXT.taskAll : TEXT.taskDone(plan.quest.item, w.tasks.filter(Boolean).length, w.tasks.length), e.done ? TEXT.lastRoot(plan.sites[plan.sites.length - 1].name) : TEXT.taskSub, 4); break;
      case 'swarm': this.announce(TEXT.swarm, TEXT.swarmSub(e.level), 2.6); break;
      case 'race': if (e.state === 'won') this.toast(TEXT.raceWon, 'star'); else if (e.state === 'lost') this.toast(TEXT.raceLost, 'star'); break;
      case 'feature': if (e.text) this.toast(e.text, e.kind === 'fire' ? 'flame' : e.kind === 'folk' ? 'folk' : e.kind === 'smith' ? 'smith' : e.kind === 'spark' ? 'star' : e.kind === 'well' ? 'drop' : 'spot', e.kind === 'folk' ? 7 : 4); break;
      case 'cleanse': {
        // The party has its own words.
        if (w.party) break;
        const next = e.index === w.sites.length - 1 ? (LANDS[w.landIndex + 1] ? TEXT.gateOpen(LANDS[w.landIndex + 1].name) : '') : w.ready ? TEXT.lastOpen(plan.sites[plan.sites.length - 1].name) : '';
        this.announce(TEXT.cleansed(plan.sites[e.index].name), next ? `${TEXT.cleansedSub}。${next}` : TEXT.cleansedSub, 5);
        break;
      }
      default:
    }
  }

  private arrive(w: OpenWorld) {
    this.landSeen = w.landIndex;
    this.quietUntil = performance.now() + 6500;
    this.announce(TEXT.land(w.plan.element, w.plan.name) + TEXT.cycle(w.cycle), `${w.plan.about}\n${w.plan.quest.title}：${w.plan.quest.about}`, 6.5);
  }

  private menuKeys() {
    return this.slots.filter((d): d is Device => !!d).map((d) => keyLabels(d).menu).join(' 或 ');
  }

  /** A short line under a player's bars that fades by itself. */
  private news(id: 0 | 1, label: string, colour: string, icon = '', better = false) {
    if (this.partyKey) { this.later.push(() => this.news(id, label, colour, icon, better)); return; }
    const line = el('p');
    line.style.color = colour;
    if (icon) line.append(picture(icon, ''));
    line.append(el('span', '', label));
    if (better) line.append(el('b', '', `▲${TEXT.stronger}`));
    line.addEventListener('animationend', () => line.remove());
    const { news } = this.panels[id];
    news.append(line);
    while (news.children.length > 3) news.firstChild!.remove();
  }

  /** One line in the lower middle, for things found on the way. */
  private toast(label: string, icon: Glyph, seconds = 4) {
    if (this.partyKey) { this.later.push(() => this.toast(label, icon, seconds)); return; }
    // Two players on one screen often earn the same thing at the same time.
    if (this.toasts.lastElementChild?.textContent === label) return;
    const line = el('p');
    line.append(picture(glyphUrl(icon), ''), el('span', '', label));
    line.style.animationDuration = `${seconds}s`;
    line.addEventListener('animationend', () => line.remove());
    this.toasts.append(line);
    while (this.toasts.children.length > 2) this.toasts.firstChild!.remove();
  }

  /** Something the game itself has to say. */
  say(title: string, sub: string) { this.announce(title, sub, 3.5); }

  private announce(title: string, sub: string, seconds = 3) {
    this.banner.replaceChildren(el('h2', '', title), ...sub.split('\n').map((s) => el('p', '', s)));
    this.banner.classList.remove('show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
    this.bannerUntil = performance.now() + seconds * 1000;
  }

  // ---- every frame ----

  update(w: World, slots: Slots) {
    this.open = w instanceof OpenWorld;
    this.slots = slots;
    if (this.bannerUntil && performance.now() > this.bannerUntil) { this.banner.classList.remove('show'); this.bannerUntil = 0; }
    this.root.classList.toggle('waiting', w.phase === 'lobby');
    w.players.forEach((p) => this.showPlayer(w, p, slots[p.id]));
    this.showQuest(w);
    this.showMeter(w);
    this.showBosses(w);
    this.showSeal(w);
    this.showDuel(w);
    this.showParty(w, slots);
    this.showAsks(w, slots);
    const helper = w.players.find((p) => p.active && !p.downed && (this.only === null || p.id === this.only));
    const fallen = w.players.some((p) => p.active && p.downed);
    const device = helper && slots[helper.id];
    put(this.hint, this.waits && this.only !== null ? NET.wait : fallen && device ? TEXT.reviveHint(keyLabels(device).interact) : this.waiting(w) ? TEXT.waitMate : this.tip(w, slots));
    this.hint.classList.toggle('calm', !this.waits && !fallen && !this.waiting(w));
    this.showCentre(w, slots);
  }

  /** A few words for people who have just started, one at a time, with their own keys in them. */
  private tip(w: World, slots: Slots): string {
    if (!(w instanceof OpenWorld) || w.phase !== 'explore' || w.level > 1 || w.cycle || w.landIndex) return '';
    if (this.tipFrom < 0) this.tipFrom = w.time;
    const at = (w.time - this.tipFrom - TIP.first) / TIP.each;
    if (at < 0 || at >= TIPS.length || at % 1 > 0.92) return '';
    const devices = slots.filter((d): d is Device => !!d);
    return TIPS[Math.floor(at)]((what) => [...new Set(devices.map((d) => keyLabels(d)[what]))].join(' 或 '));
  }

  private showPlayer(w: World, p: Player, device: Device | null) {
    const v = this.panels[p.id];
    const now = performance.now();
    const share = p.hp / w.maxHp(p);
    const c = v.root.classList;
    c.toggle('empty', !p.active);
    c.toggle('downed', p.active && p.downed);
    c.toggle('low', p.active && !p.downed && share <= 0.3);
    c.toggle('tired', v.tired > now);
    c.toggle('dry', v.dry > now);
    put(v.note, !p.active ? `${TEXT.player[p.id]}　${TEXT.open}` : p.downed ? TEXT.downed : '');
    const mate = this.only !== null && p.id !== this.only;
    c.toggle('mate', mate);
    if (!p.active || (!device && !mate)) return;
    const keys = keyLabels(device ?? 'kbm');
    const look = lookKey(lookOf(p.hero));
    if (look !== v.look) { v.look = look; source(v.face, hero(p.id, lookOf(p.hero), false, -1).canvas().toDataURL()); }
    v.mount.hidden = !p.hero.mount;
    if (p.hero.mount) { source(v.mountIcon, mountIcon(p.hero.mount)); put(v.mountKey, keys.ride); v.mount.classList.toggle('on', p.riding); v.mount.classList.toggle('none', !w.canRide(p) || p.shaken > 0); }
    // The pale bar behind shows how much was just lost.
    v.trail = share > v.trail ? share : Math.max(share, v.trail - 0.006);
    v.hp.style.width = `${share * 100}%`;
    v.lag.style.width = `${v.trail * 100}%`;
    v.shield.style.width = `${Math.min(1, p.shield / w.maxHp(p)) * 100}%`;
    put(v.hpText, `${Math.ceil(p.hp)}${p.shield > 0 ? ` +${Math.ceil(p.shield)}` : ''} / ${Math.round(w.maxHp(p))}`);
    v.mana.style.width = `${(p.mana / w.maxMana(p)) * 100}%`;
    put(v.manaText, `${Math.floor(p.mana)} / ${Math.round(w.maxMana(p))}`);
    v.stamina.style.width = `${(p.stamina / w.maxStamina(p)) * 100}%`;
    v.xp.style.width = `${Math.min(1, p.xp / GROWTH.xp(p.level)) * 100}%`;
    put(v.level, String(p.level));
    [p.hero.gear.main, p.hero.gear.off].forEach((item, n) => {
      const img = v.weapons[n];
      source(img, itemIcon(item));
      img.classList.toggle('long', item.kind !== 'bow');
      img.parentElement!.classList.toggle('on', p.hand === n);
      img.parentElement!.style.setProperty('--rare', RARITY_COLOURS[item.rarity]);
    });
    put(v.swap, keys.swap);
    v.skills.forEach((box, n) => {
      const id = p.hero.actives[n];
      if (id !== box.shown) {
        box.shown = id;
        box.root.classList.toggle('none', !id);
        if (id) source(box.icon, skillIcon(NODE_OF[id].id));
        tipOf(box.root, id ? NODE_OF[id].id : '');
        box.icon.hidden = !id;
      }
      put(box.key, [keys.skill1, keys.skill2, keys.skill3][n]);
      const wait = id ? p.cools[id] ?? 0 : 0;
      const full = id ? ACTIVES[id].cool * (1 - p.build.cool / 100) : 1;
      box.veil.style.height = `${Math.min(1, wait / full) * 100}%`;
      put(box.left, wait > 0 ? (wait < 1 ? wait.toFixed(1) : String(Math.ceil(wait))) : '');
      const ready = !!id && wait <= 0;
      if (ready && !box.ready) { box.root.classList.remove('flash'); void box.root.offsetWidth; box.root.classList.add('flash'); }
      box.ready = ready;
      box.root.classList.toggle('ready', ready);
      box.root.classList.toggle('poor', !!id && p.mana < ACTIVES[id].mana);
    });
    const full = p.rage >= ULT.full;
    v.ultFill.style.width = `${(p.rage / ULT.full) * 100}%`;
    if (full && !v.full) { v.ult.classList.remove('flash'); void v.ult.offsetWidth; v.ult.classList.add('flash'); }
    v.full = full;
    v.ult.classList.toggle('ready', full);
    v.ult.style.setProperty('--glow', `#${INFUSIONS[infusions(p)[0]].colour.toString(16).padStart(6, '0')}`);
    source(v.ultIcon, skillIcon(`u-${ultOf(p.hero, p.weapon).id}`));
    put(v.ultText, ultName(p, true));
    put(v.ultKey, keys.ult);
    put(v.potions, String(p.potions));
    v.potions.parentElement!.classList.toggle('none', p.potions === 0);
    put(v.potionKey, keys.potion);
    const points = w.points(p);
    put(v.badge, points > 0 ? TEXT.points(points, keys.menu) : '');
    this.showBuffs(w, p, v);
  }

  private showBuffs(w: World, p: Player, v: Panel) {
    const on: [string, string, number][] = [];
    const skill = (id: SkillId, t: number) => { if (t > 0) on.push([skillIcon(NODE_OF[id].id), ACTIVES[id].name, t]); };
    skill('cry', p.fury);
    skill('stone', p.stone);
    skill('wind', p.wind);
    skill('shield', p.shield > 0 ? p.shieldT : 0);
    if (w instanceof OpenWorld) {
      if (w.feast) on.push([glyphUrl('bowl'), FEAST.find((f) => f.id === w.feast!.id)!.about, w.feast.left]);
      if (w.guest > 0) on.push([glyphUrl('spot'), TEXT.guest, w.guest]);
    }
    if (p.spree > 0 && p.build.perks.has('spree')) on.push([skillIcon('b14'), `×${p.spree}`, p.spreeT]);
    const key = on.map(([, n, t]) => `${n}${Math.ceil(t)}`).join('|');
    if (key === v.buffKey) return;
    v.buffKey = key;
    v.buffs.replaceChildren(...on.map(([icon, name, t]) => {
      const b = el('span', 'buff');
      b.append(picture(icon, ''), el('em', '', name.startsWith('×') ? name : String(Math.ceil(t))));
      b.title = name;
      return b;
    }));
  }

  // ---- the task ----

  private showQuest(w: World) {
    const playing = w.phase !== 'lobby' && w.phase !== 'won' && w.phase !== 'lost';
    // While a boss is up its bar says enough.
    this.quest.hidden = !playing || w.lords.length > 0;
    if (this.quest.hidden) return;
    this.arrow.hidden = true;
    let [done, all] = [0, 0];
    if (!(w instanceof OpenWorld)) {
      put(this.title, TEXT.wave(w.wave, w.waveTotal));
      put(this.sub, '');
    } else if (w.trial) {
      put(this.title, w.trial.name);
      put(this.sub, w.waveTotal > 1 ? TEXT.wave(w.wave, w.waveTotal) : '');
      [done, all] = w.waveTotal > 1 ? [w.wave, w.waveTotal] : [0, 0];
    } else {
      const { goal } = w;
      const from = w.players.find((p) => p.active && (this.only === null || p.id === this.only));
      if (!goal || !from) {
        put(this.title, TEXT.goalDone);
        put(this.sub, w.finished ? TEXT.goalDoneSub : '');
      } else {
        const turn = Math.atan2(goal.y - from.y, goal.x - from.x);
        const rough = goal.rough && goal.away < goal.rough;
        const way = WAYS[Math.round((turn / (Math.PI * 2)) * 8 + 8) % 8];
        const { quest } = w.plan;
        const last = goal.act === 'fight' && goal.index === w.sites.length - 1;
        put(this.title, goal.act === 'fight' && !last ? TEXT.acts.fight(goal.name) : last ? TEXT.acts.fight(goal.name) : goal.act === 'touch' && goal.hint ? quest.title : TEXT.acts[goal.act](goal.name));
        const where = rough ? TEXT.roughly : TEXT.steps(way, Math.round(goal.away / 100) * 10);
        put(this.sub, goal.hint ? `${goal.hint}　${where}` : where);
        this.arrow.hidden = false;
        this.arrow.classList.toggle('there', !!rough || goal.away < 60);
        this.arrow.style.setProperty('--turn', `${turn}rad`);
        if (quest.kind === 'roots') [done, all] = [w.sites.slice(0, -1).filter(Boolean).length, w.sites.length - 1];
        else [done, all] = [w.tasks.filter(Boolean).length, w.tasks.length];
        if (quest.kind === 'dial' && !w.ready) done = w.quest.turned;
        if (w.ready) [done, all] = [0, 0];
      }
    }
    while (this.pips.children.length > all) this.pips.lastChild!.remove();
    while (this.pips.children.length < all) this.pips.append(el('i'));
    for (let i = 0; i < all; i++) this.pips.children[i].classList.toggle('on', i < done);
    this.pips.hidden = !all;
  }

  /** Anything with a clock: the beacon, the race, the crowd. */
  private showMeter(w: World) {
    let [label, share, warn] = ['', 0, false];
    if (w instanceof OpenWorld && w.phase === 'explore') {
      const { race, frenzy } = w.around;
      const lit = w.quest.hold.findIndex((t, i) => t > 0 && !w.tasks[i]);
      const bells = Object.values(w.around.bells).find((b) => b.some((t) => t > 0));
      if (lit >= 0) {
        const at = w.land.tasks[lit];
        const near = w.players.some((p) => p.active && !p.downed && Math.hypot(p.x - at.x, p.y - at.y) < HOLD.r);
        [label, share, warn] = [near ? TEXT.holding : TEXT.holdLost, w.quest.hold[lit] / HOLD.time, !near];
      } else if (race) [label, share, warn] = [TEXT.racing(race.next, RACE.lights), race.t / (RACE.first + 3), race.t < 2];
      else if (frenzy) [label, share] = [TEXT.frenzy, 1 - frenzy.t / TOTEM.time];
      else if (bells && !bells.every((t) => t > 0)) [label, share, warn] = [TEXT.bellsHint, Math.max(...bells) / (w.crew > 1 ? 1.6 : 5.5), true];
      else if (w.quest.carry) label = TEXT.carrying;
    }
    this.meter.hidden = !label;
    if (!label) return;
    put(this.meterText, label);
    this.meter.classList.toggle('warn', warn);
    this.meterFill.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`;
  }

  private showBosses(w: World) {
    // Copies are never listed, or everybody would know which one is real. Twins are, a little smaller.
    const named = w.enemies.filter((e) => (e.name || e.boss) && e.role !== 'clone' && e.kind !== 'totem' && e.awake && e.hp > 0).sort((a, b) => Number(!!b.boss && !b.role) - Number(!!a.boss && !a.role));
    const now = performance.now();
    while (this.bosses.children.length > named.length) this.bosses.lastChild!.remove();
    while (this.bosses.children.length < named.length) {
      const row = el('div', 'boss');
      const bar = el('div', 'bar');
      bar.append(el('i', 'lag'), el('i', 'fill'), el('s'), el('b'), el('i', 'shell'));
      row.append(el('span'), bar, el('em'));
      this.bosses.append(row);
    }
    this.bosses.classList.toggle('many', w.lords.length > 2);
    named.forEach((e, i) => {
      const row = this.bosses.children[i] as HTMLElement;
      const [title, bar, cast] = [...row.children] as HTMLElement[];
      const plan = e.boss && !e.role ? BOSSES[e.boss] : null;
      const name = e.boss ? bodyOf(e.boss, e.stage).name : e.name;
      put(title, plan ? TEXT.bossLine(e.level, name, e.stage + 1, plan.stages.length) : TEXT.hunterLine(e.level, name));
      row.classList.toggle('great', !!plan);
      // A boss that has made its bar longer shows it.
      row.style.setProperty('--long', String(plan ? Math.min(1.3, e.maxHp / e.baseHp) : 1));
      const said = this.casts.get(e.id);
      const saying = !!said && said.until > now;
      if (saying) put(cast, said.name);
      cast.classList.toggle('on', saying);
      row.classList.toggle('guard', e.guard > 0);
      row.classList.toggle('fallen', e.down > 0);
      // Notches show where the next stage begins, and broad ones where the body changes.
      const marks = plan ? plan.stages.map((s, i) => ({ at: s.at * 100, big: (s.form ?? 0) !== (plan.stages[i - 1]?.form ?? 0) })).filter((s, i) => i && s.at).map(({ at, big }) => `linear-gradient(90deg, transparent calc(${at}% - ${big ? 2 : 1}px), ${big ? '#ff5c74' : '#fff3d6'} calc(${at}% - ${big ? 2 : 1}px) calc(${at}% + ${big ? 2 : 1}px), transparent calc(${at}% + ${big ? 2 : 1}px))`).join() : 'none';
      const [lag, fill, line, points, shell] = [...bar.children] as HTMLElement[];
      put(points, `${Math.max(0, Math.ceil(e.hp)).toLocaleString('en-US')} / ${Math.ceil(e.maxHp).toLocaleString('en-US')}`);
      shell.style.width = `${e.shellMax ? (Math.max(0, e.shell) / e.shellMax) * 100 : 0}%`;
      if (line.dataset.marks !== marks) { line.dataset.marks = marks; line.style.background = marks; }
      const share = Math.max(0, e.hp) / e.maxHp;
      const old = lag.dataset.id === String(e.id) ? Number(lag.dataset.share) : share;
      const trail = Math.max(share, old - 0.004);
      lag.dataset.id = String(e.id);
      lag.dataset.share = String(trail);
      lag.style.width = `${trail * 100}%`;
      fill.style.width = `${share * 100}%`;
    });
    // What makes this fight different from the last one.
    const marks = named.some((e) => e.boss) ? ([...w.marks] as MarkId[]) : [];
    const lord = w.lords.find((e) => e.awake);
    const gifts = lord ? BOSS_GIFTS[lord.boss!] : [];
    const ground = harshOf(w) && lord ? HARSH[lord.boss!].name : '';
    const key = [...marks, ...gifts, ground].join();
    if (key === this.marksKey) return;
    this.marksKey = key;
    this.marks.replaceChildren(...gifts.map((g) => { const s = el('span', 'gift', GIFTS[g].name); s.append(el('small', '', GIFTS[g].text)); return s; }), ...(ground ? [el('span', 'ground', ground)] : []), ...marks.map((m) => el('span', '', MARKS[m].name)));
  }

  private showSeal(w: World) {
    const s = w.seal && w.seal.t > 0 ? w.seal : null;
    this.seal.hidden = !s;
    // Said once, when the ground of this fight wakes up.
    const h = harshOf(w);
    const ground = h && w.lords[0]?.awake ? groundOf(w) : '';
    if (ground !== this.groundSeen) { this.groundSeen = ground; if (ground) this.toast(TEXT.ground(ground), 'flame', 5); }
    if (!s) return;
    const { name, text } = SEALS[s.kind];
    put(this.sealName, name);
    const light = s.kind === 'freeze' ? lamp(s) : '';
    put(this.sealText, light === 'red' ? TEXT.lamp.red : light === 'amber' ? TEXT.lamp.amber : text);
    this.seal.dataset.lamp = light;
    this.sealFill.style.width = `${Math.min(1, s.done) * 100}%`;
  }

  /** Two buttons for a duel. They are only there while both stand close together in a quiet place. */
  private showDuel(w: World) {
    const o = w instanceof OpenWorld ? w : null;
    const d = o?.duel ?? null;
    const me = this.only;
    const key = !o || this.waits ? '' : d?.state === 'ask' ? (me === null ? '' : d.by === me ? 'wait' : 'asked') : !d && o.canDuel ? 'free' : '';
    if (key === this.duelKey) return;
    this.duelKey = key;
    const act = (label: string, no: boolean, cls = '') => button(label, (b) => { b.blur(); this.actions.duel(me ?? 0, no); }, cls);
    const say = TEXT.duel;
    this.duel.className = `duel ${key}`;
    this.duel.replaceChildren(...(key === 'free' ? [act(say.ask, false)]
      : key === 'wait' ? [el('span', '', say.wait), act(say.cancel, true)]
        : key === 'asked' ? [el('span', '', say.asks(TEXT.player[me ? 0 : 1])), act(say.yes, false, 'first'), act(say.no, true)] : []));
  }

  private showParty(w: World, slots: Slots) {
    const o = w instanceof OpenWorld ? w.party : null;
    const key = !o ? '' : o.t < PARTY.dance ? 'dance' : 'win';
    if (key === this.partyKey) return;
    this.partyKey = key;
    this.root.classList.toggle('partying', !!key);
    this.party.className = `party ${key}`;
    if (!o) { this.party.replaceChildren(); this.later.splice(0).forEach((say) => say()); return; }
    const device = slots.find((d) => d);
    this.party.replaceChildren(el('i'), el('i'), ...(key === 'win'
      ? [el('h2', '', TEXT.victory), el('p', '', TEXT.cleansed(o.name)), el('small', '', device ? TEXT.partySkip(keyLabels(device).attack) : '')]
      : [el('p', 'floor', TEXT.dance)]));
  }

  /** What the interact key would do here, one line for each player who stands at something. */
  private showAsks(w: World, slots: Slots) {
    const lines = w instanceof OpenWorld ? w.players.map((p) => (p.active ? this.ask(w, p.id, slots[p.id]) : '')) : ['', ''];
    if (lines[0] === lines[1]) lines[1] = '';
    lines.forEach((l, i) => put(this.asks.children[i] as HTMLElement, l));
  }

  private ask(w: OpenWorld, id: 0 | 1, device: Device | null): string {
    const p = w.players[id];
    const thing = w.thing(p);
    if (!thing || !device) return '';
    const key = keyLabels(device).interact;
    const { plan } = w;
    const say = TEXT.thing;
    switch (thing.kind) {
      case 'stone': return `「${plan.stones[thing.index].text}」`;
      case 'merchant': return say.merchant(key, w.price(p), p.hero.essence, STALL.stock - w.stall.sold[id]);
      case 'board': {
        const { shop } = w;
        const turn = Math.atan2(shop.y - p.y, shop.x - p.x);
        const away = Math.hypot(shop.x - p.x, shop.y - p.y);
        return say.board(away < 260 ? '你旁邊' : TEXT.steps(WAYS[Math.round((turn / (Math.PI * 2)) * 8 + 8) % 8], Math.round(away / 100) * 10), Math.ceil(w.stays / 60), Math.ceil(w.refill / 60));
      }
      case 'nook': return say.nook(key, ACT.offer);
      case 'task':
        if (plan.quest.kind === 'dial') return say.use(key, '觸碰石柱', `上面有${'一二三四'[notches(w)[thing.index] - 1]}道刻痕，已經碰對 ${w.quest.turned} 根`);
        if (plan.quest.kind === 'beacons') return say.use(key, '點燃潮燈', TEXT.holdHint);
        if (plan.quest.kind === 'trail') return say.use(key, '割開繭', '裡面的東西會跑出來');
        if (plan.quest.kind === 'clocks') return say.use(key, '停住指針', `等指針轉到金色缺口再按，已經對準 ${w.quest.count[thing.index]} / ${CLOCK.hits}`);
        if (plan.quest.kind === 'stars') return say.use(key, '啟動觀星台', `接住 ${STARFALL.need} 顆金色流星，避開紅色隕石`);
        return say.use(key, '拿起餘光', '帶到最後的神龕前的火盆');
      case 'feature': {
        const f = w.land.features[thing.index];
        const { name, about } = FEATURES[f.kind];
        if (f.kind === 'folk') return say.use(key, `和${f.name}說話`, '');
        if (f.kind === 'smith') return say.use(key, `找${name}重鑄`, `手上的武器升到等級 ${p.level}，要 ${smithPrice(p.level)} 精華（現有 ${p.hero.essence}）`);
        if (f.kind === 'well') return say.use(key, '許願', `${WISH} 精華（現有 ${p.hero.essence}）`);
        return say.use(key, { fire: '煮東西', cage: '打開籠子', totem: '敲響圖騰', race: '碰追光石', bells: '敲鈴', dig: '挖開', tower: '爬上瞭望塔' }[f.kind as 'fire'] ?? name, about);
      }
      default:
    }
    if (thing.kind === 'gate' && !w.gateOpen(thing.index)) return say.gateLocked;
    if (!w.together(thing)) return say.wait;
    if (thing.kind === 'root') { const { level, marks } = w.rival(w.landIndex, thing.index); return say.root(key, level, marks.map((m) => MARKS[m].name).join('、')); }
    if (thing.kind === 'gate') { const to = LANDS[plan.gates[thing.index].to]; return say.gate(key, TEXT.land(to.element, to.name)); }
    if (thing.kind === 'altar') return say.altar(key, plan.altars[thing.index].name);
    return say.shrine(key);
  }

  /** One player stands at a root while the other is still too far away. */
  private waiting(w: World): boolean {
    if (!(w instanceof OpenWorld) || w.phase !== 'explore') return false;
    const here = w.players.filter((p) => p.active && !p.downed);
    const { goal } = w;
    if (here.length < 2 || !goal || goal.act !== 'fight') return false;
    const gaps = here.map((p) => Math.hypot(p.x - goal.x, p.y - goal.y));
    return Math.min(...gaps) < 115 && Math.max(...gaps) > RING.site - 25;
  }

  // ---- the middle of the screen ----

  /** Forces the middle to be drawn again, after keys have changed. */
  refresh() { this.lastKey = ''; }

  /** Another journey: its land is introduced again. */
  restart() { this.landSeen = -1; this.refresh(); }

  /** Rebuilt only when what it shows changes. */
  private showCentre(w: World, slots: Slots) {
    const left = Math.max(1, Math.ceil((this.open ? SITE_REST : REST_TIME) - w.phaseT));
    const key = [w.phase, slots.join(), w.phase === 'rest' ? left : ''].join('|');
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.centre.className = `centre ${w.phase}`;
    this.centre.replaceChildren();
    if (w.phase === 'lobby') this.centre.append(lobby(w, slots, this.actions));
    else if (w.phase === 'rest') this.centre.append(el('h2', '', this.open ? TEXT.siteRest : TEXT.rest), el('p', 'sub', TEXT.restSub(left)));
    else if (w.phase === 'won' && w instanceof OpenWorld) this.centre.append(ending(w, () => this.actions.newCycle(), () => this.actions.onward()));
    else if (w.phase === 'won' || w.phase === 'lost') {
      const alone = w.players.filter((p) => p.active).length < 2;
      this.centre.append(el('h2', '', w.phase === 'won' ? TEXT.won : alone ? TEXT.lostSolo : TEXT.lost), this.results(w), slots.includes('touch') ? button(TEXT.resume, () => this.actions.start(), 'first big') : el('p', 'go', this.open ? TEXT.continueLast : TEXT.retry));
    }
  }

  private results(w: World): HTMLElement {
    const table = el('table');
    const active = w.players.filter((p) => p.active);
    const line = (name: string, values: (string | number)[], tag = 'td') => {
      const tr = el('tr');
      tr.append(el('th', '', name), ...values.map((v, i) => el(tag, `p${active[i].id + 1}`, String(v))));
      table.append(tr);
    };
    line('', active.map((p) => TEXT.player[p.id]), 'th');
    line(TEXT.kills, active.map((p) => p.stats.kills));
    line(TEXT.damage, active.map((p) => Math.round(p.stats.damage).toLocaleString('en-US')));
    line(TEXT.revives, active.map((p) => p.stats.revives));
    line(TEXT.downs, active.map((p) => p.stats.downs));
    return table;
  }
}
