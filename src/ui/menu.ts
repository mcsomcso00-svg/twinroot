// The pause menu, with pages for the keys and for how to play.
import { bodyOf, MARKS } from '../data/bosses';
import { PASSIVES, SIGN, STYLES } from '../data/ordeals';
import { HARD, LANDS } from '../data/land';
import type { Device, Input } from '../input/input';
import { ACTS, boardOf, BOARDS, FIXED, keyName, type Act, type Board, type Keys } from '../input/keys';
import { boss } from '../render/bosses';
import { foe } from '../render/foes';
import type { Biome } from '../sim/map';
import { begun, OpenWorld } from '../sim/openworld';
import { isOut, roverAt, roverWins } from '../sim/tales';
import { BEAST_IDS, CHAPTER_HOW, PATRONS, ROVER, TALES } from '../data/tales';
import { KEEPSAKES } from '../data/spoils';
import { backup, canUndo, readBackup, restore, undoRestore, type Backup } from '../save';
import type { World } from '../sim/world';
import { button, el, picture } from './dom';
import { pinchSize, sizeButtons, sizeText } from './size';
import { characters, controlCards } from './lobby';
import { isTouch } from '../input/touch';
import { cleanCode, type Room } from '../net/room';
import type { OrderArgs, OrderName } from '../sim/orders';
import { ACT_NAMES, BACKUP, HELP, MENU, NET, TALE_TEXT, TEXT, WAYS } from './strings';
import { clampZoom, keepSettings, settings, ZOOM } from './settings';

export interface MenuActions { resume(): void; restart(): void; leave(slot: 0 | 1): void; switchMode(): void; newGame(): void; newCycle(): void; volume(): void; speak(): boolean; keysChanged(): void; visit(land: number, site: number): void; room: Room | null; openRoom(): void; joinRoom(code: string, back?: boolean): void; keep(): void; reload(): void; leaveRoom(): void; pick(n: number): void; give<K extends OrderName>(name: K, args: OrderArgs<K>): void }
type Page = 'main' | 'tales' | 'controls' | 'help' | 'lands' | 'online' | 'backup';

export class Menu {
  open = false;
  private root = el('div', 'pause');
  private page: Page = 'main';
  private say = '';
  private helpAt = 0;
  private landAt = 0;
  private faces = new Map<string, string>();
  private pads = false;
  /** The place that waits for a new key. */
  private asking = '';

  constructor(parent: HTMLElement, private world: World, private input: Input, private keys: Keys, private actions: MenuActions) {
    this.root.hidden = true;
    parent.append(this.root);
    pinchSize(this.root);
  }

  show(page: Page = 'main') {
    this.open = true;
    this.page = page;
    this.say = this.asking = '';
    this.pads = this.input.slots.some((d) => d?.startsWith('pad')) && !this.input.slots.some((d) => d && !d.startsWith('pad'));
    this.root.hidden = false;
    this.draw();
    (this.root.querySelector('button') as HTMLElement | null)?.focus();
  }

  hide() {
    this.open = false;
    this.root.hidden = true;
  }

  /** Escape goes back one page at a time. Returns false when it should close. */
  back(): boolean {
    if (this.page === 'main' || !this.input.slots.some(Boolean) || this.world.phase === 'lobby') return false;
    this.page = 'main';
    this.draw();
    return true;
  }

  /** Draws a page again if it is the one on show. */
  refresh(page: Page) { if (this.open && this.page === page) this.draw(); }

  private go(page: Page) {
    this.page = page;
    this.say = this.asking = '';
    if (page === 'lands' && this.world instanceof OpenWorld) this.landAt = this.world.landIndex;
    this.draw();
  }

  private leavePage() {
    if (!this.back()) this.actions.resume();
  }

  private draw() {
    this.root.className = `pause ${this.page}`;
    this.root.replaceChildren(...(this.page === 'main' ? this.main() : this.page === 'controls' ? this.controls() : this.page === 'lands' ? this.lands() : this.page === 'tales' ? this.tales() : this.page === 'online' ? this.online() : this.page === 'backup' ? this.backup() : this.help()));
  }

  private main(): HTMLElement[] {
    const w = this.world;
    const open = w instanceof OpenWorld;
    /** The other player sits somewhere else. */
    const { room } = this.actions;
    const far = !!room?.step || (room?.me === 1 && room.state !== 'off');
    const sheet = el('div', 'sheet');
    const list = el('div', 'list');
    list.append(
      button(TEXT.resume, () => this.actions.resume(), 'first'),
      ...(open ? [button(MENU.lands, () => this.go('lands')), button(TALE_TEXT.page, () => this.go('tales')), button(MENU.online, () => this.go('online'))] : []),
      button(MENU.controls, () => this.go('controls')),
      button(MENU.help, () => this.go('help')),
      ...(open ? [button(MENU.backup, () => this.go('backup'))] : []),
      button(open ? TEXT.toCamp : TEXT.restart, () => this.actions.restart()),
      ...(far ? [] : [button(open ? TEXT.toArena : TEXT.toLand, () => this.actions.switchMode())]),
    );
    if (!far) this.input.slots.forEach((d, i) => { if (d) list.append(button(TEXT.leave(i), () => this.actions.leave(i as 0 | 1))); });
    const twice = (label: string, sure: string, act: () => void, cls = '') => {
      let ready = false;
      return button(label, (b) => { if (ready) act(); ready = true; b.textContent = sure; }, cls);
    };
    if (open && w.finished) list.append(twice(TEXT.again(w.cycle + 1), TEXT.againSure, () => this.actions.newCycle()));
    if (open && !far) list.append(twice(TEXT.newGame, TEXT.newGameSure, () => this.actions.newGame(), 'danger'));

    const side = el('div', 'options');
    const row = (name: string, ...what: HTMLElement[]) => { const r = el('div', 'option'); r.append(el('span', '', name), ...what); side.append(r); };
    const group = el('div', 'choice');
    HARD.forEach((h, i) => group.append(button(h.name, (b) => { this.actions.give('hard', [i]); for (const o of group.children) o.classList.toggle('on', o === b); }, w.hard === i ? 'on' : '')));
    row(TEXT.hard, group);
    for (const [key, name] of [['volume', MENU.sound], ['music', MENU.music], ['voice', MENU.voice]] as const) {
      const slider = document.createElement('input');
      Object.assign(slider, { type: 'range', min: '0', max: '100', value: String(Math.round(settings[key] * 100)) });
      slider.setAttribute('aria-label', name);
      slider.addEventListener('input', () => { settings[key] = Number(slider.value) / 100; keepSettings(); this.actions.volume(); });
      row(name, slider, ...(key === 'voice' ? [button(MENU.tryVoice, (b) => { b.textContent = this.actions.speak() ? MENU.trying : MENU.noVoice; }, 'small')] : []));
    }
    const view = document.createElement('input');
    const size = el('b', 'much', `${Math.round(settings.zoom * 100)}%`);
    Object.assign(view, { type: 'range', min: String(ZOOM.least * 100), max: String(ZOOM.most * 100), value: String(Math.round(settings.zoom * 100)) });
    view.setAttribute('aria-label', MENU.zoom);
    view.addEventListener('input', () => { settings.zoom = clampZoom(Number(view.value) / 100); size.textContent = `${Math.round(settings.zoom * 100)}%`; keepSettings(); });
    row(MENU.zoom, view, size);
    const words = el('b', 'much', sizeText());
    const sizes = sizeButtons();
    sizes.addEventListener('click', () => { words.textContent = sizeText(); });
    row(MENU.size, sizes, words);
    for (const key of ['shake', 'numbers'] as const) {
      const b = button(settings[key] ? MENU.on : MENU.off, () => { settings[key] = !settings[key]; keepSettings(); b.textContent = settings[key] ? MENU.on : MENU.off; b.classList.toggle('on', settings[key]); }, settings[key] ? 'on' : '');
      row(MENU[key], b);
    }
    sheet.append(el('h2', '', TEXT.paused), list, side);
    return [sheet, controlCards(this.input.slots), el('p', 'fixed', MENU.fixed)];
  }

  // ---- playing on two devices ----

  private online(): HTMLElement[] {
    const room = this.actions.room!;
    const { state, problem } = room;
    const sheet = el('div', 'sheet');
    const head = el('div', 'headline');
    head.append(el('h2', '', NET.title), button(MENU.back, () => this.leavePage()));
    sheet.append(head);
    const trouble = problem && el('p', 'warn', state === 'joining' && problem === 'missing' ? NET.retry : NET.problems[problem]);
    if (state === 'off') {
      const ways = el('div', 'ways');
      const mine = el('section');
      mine.append(el('h3', '', NET.open), el('p', 'sub', NET.openAbout), button(NET.open, () => this.actions.openRoom(), 'first'));
      const theirs = el('section');
      const field = document.createElement('input');
      Object.assign(field, { type: 'text', maxLength: 5, placeholder: 'ABC23', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, className: 'code', value: room.code });
      field.setAttribute('aria-label', NET.code);
      const enter = (back = false) => { if (cleanCode(field.value).length === 5) this.actions.joinRoom(field.value, back); else field.focus(); };
      field.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') enter(); });
      const line = el('div', 'enter');
      line.append(field, button(NET.join, () => enter(), 'first'));
      theirs.append(el('h3', '', NET.join), el('p', 'sub', NET.joinAbout), line);
      // Only an empty place can take the old hero in, so nothing is ever written over.
      if (begun((this.world as OpenWorld).save())) theirs.append(el('p', 'sub dim', NET.backWhere));
      else theirs.append(button(NET.back, () => enter(true)), el('p', 'sub dim', NET.backAbout));
      ways.append(mine, theirs);
      sheet.append(el('p', 'sub', NET.about), el('h3', '', NET.who), characters(this.world as OpenWorld, (n) => this.actions.pick(n)), ways, ...(trouble ? [trouble] : []), el('p', 'sub dim', NET.privacy));
      return [sheet];
    }
    const host = room.me === 0;
    sheet.append(el('p', 'sub', NET.code), el('p', 'roomcode', room.code));
    const now = state === 'playing' ? NET.playing(Math.round(room.step?.trip ?? 0)) : NET[state];
    sheet.append(el('p', 'status', now), ...(trouble ? [trouble] : []));
    const row = el('div', 'row');
    if (host && state !== 'opening') {
      const share = isTouch() && !!navigator.share;
      row.append(button(share ? NET.share : NET.copy, (b) => {
        if (share) { void navigator.share({ title: TEXT.title, url: room.link }).catch(() => { /* Changed their mind. */ }); return; }
        void navigator.clipboard.writeText(room.link).then(() => { b.textContent = NET.copied; }, () => { b.textContent = room.link; });
      }, 'first'));
    }
    row.append(button(host || !room.step ? (state === 'joining' ? NET.cancel : NET.leave) : NET.guestLeave, () => this.actions.leaveRoom()));
    sheet.append(row);
    return [sheet];
  }

  // ---- a copy of everything ----

  private backup(): HTMLElement[] {
    const sheet = el('div', 'sheet');
    const head = el('div', 'headline');
    head.append(el('h2', '', BACKUP.title), button(MENU.back, () => this.leavePage()));
    this.actions.keep();
    const { room } = this.actions;
    const away = !!room && room.state !== 'off';
    const list = (b: Backup) => {
      const ul = el('ul', 'copies');
      b.saves.forEach((s, i) => ul.append(el('li', begun(s) ? '' : 'dim', begun(s) ? BACKUP.line(i, s.level, LANDS[s.land].name, s.cycle) : BACKUP.none(i))));
      return ul;
    };
    const now = backup();
    const some = now.saves.some(begun);
    const note = el('p', 'status');
    const ways = el('div', 'ways');
    const out = el('section');
    const get = button(BACKUP.get, () => { void this.hand(now).then((how) => { if (how) note.textContent = BACKUP.done; }); }, 'first');
    get.disabled = !some;
    out.append(el('h3', '', BACKUP.get), el('p', 'sub', BACKUP.getAbout), list(now), get);
    const back = el('section');
    const file = document.createElement('input');
    Object.assign(file, { type: 'file', accept: '.json,application/json', hidden: true });
    const found = el('div');
    file.addEventListener('change', () => {
      const [f] = file.files ?? [];
      file.value = '';
      if (!f) return;
      void f.text().then((text) => {
        const b = readBackup(text);
        if (!b) { found.replaceChildren(el('p', 'warn', BACKUP.bad)); return; }
        const day = new Date(b.at);
        found.replaceChildren(el('p', 'sub', BACKUP.from(Number.isNaN(day.getTime()) ? '' : day.toLocaleString('zh-Hant'))), list(b), el('p', 'sub', BACKUP.sure),
          button(BACKUP.put, () => { if (restore(b)) this.actions.reload(); else found.replaceChildren(el('p', 'warn', BACKUP.full)); }, 'danger'));
      });
    });
    const choose = button(BACKUP.choose, () => file.click());
    choose.disabled = away;
    back.append(el('h3', '', BACKUP.put), el('p', 'sub', away ? BACKUP.away : BACKUP.putAbout), choose, file, found);
    if (!away && canUndo()) back.append(button(BACKUP.undo, () => { if (undoRestore()) this.actions.reload(); }));
    ways.append(out, back);
    sheet.append(head, el('p', 'sub', BACKUP.about), ways, note);
    return [sheet];
  }

  /** Hands the file over: phones offer where to put it, computers save it. */
  private async hand(b: Backup): Promise<boolean> {
    const name = `twinroot-${b.at.slice(0, 10)}.json`;
    const file = new File([JSON.stringify(b)], name, { type: 'application/json' });
    if (isTouch() && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return true;
  }

  // ---- going back ----

  /** Every land, and every boss in it with how strong it would be this time. */
  private lands(): HTMLElement[] {
    const w = this.world as OpenWorld;
    const sheet = el('div', 'sheet wide');
    const head = el('div', 'headline');
    head.append(el('h2', '', MENU.lands), button(MENU.back, () => this.leavePage()));
    const list = el('div', 'landlist');
    LANDS.forEach((land, i) => {
      const known = i <= w.known;
      const b = button('', () => { this.landAt = i; this.draw(); }, i === this.landAt ? 'on' : '');
      b.disabled = !known;
      b.append(el('i', '', land.element), el('span', '', known ? land.name : TEXT.hidden), el('small', '', !known ? MENU.landLocked : i === w.landIndex ? MENU.landNow : MENU.beaten(land.sites.filter((_, s) => w.winsAt(i, s) > 0).length, land.sites.length)));
      list.append(b);
    });

    const land = LANDS[this.landAt];
    const here = this.landAt === w.landIndex;
    const side = el('div', 'landside');
    const top = el('div', 'headline');
    const words = el('div');
    words.append(el('h3', '', TEXT.land(land.element, land.name)), el('p', 'sub', land.about));
    const go = button(here ? MENU.landNow : MENU.landGo, () => this.actions.visit(this.landAt, -1), here ? '' : 'first');
    go.disabled = here || !w.canLeave;
    top.append(words, go);
    side.append(top);
    land.sites.forEach((site, s) => {
      const { wins, level, marks, style, passives } = w.rival(this.landAt, s);
      const row = el('div', wins ? 'rival' : 'rival shut');
      const last = site.waves[site.waves.length - 1];
      const faces = el('div', 'faces');
      const names: string[] = [];
      for (const id of last.bosses ?? []) { faces.append(picture(this.face(id, () => boss(id, 'move', 0, 0).canvas()), '')); names.push(bodyOf(id, 0).name); }
      for (const e of last.elites ?? []) { faces.append(picture(this.face(`${e.kind}${this.landAt}`, () => foe(e.kind, Object.keys(land.biomes)[0] as Biome, 'move', 0).canvas()), '')); names.push(e.name); }
      const about = el('div', 'words');
      about.append(el('b', '', wins ? names.join('、') : TEXT.hidden), el('small', '', wins ? `${site.name}　${MENU.wins(wins)}` : site.name));
      if (wins) {
        const chips = el('div', 'chips');
        chips.append(el('span', 'lv', MENU.next(level)));
        if (style && last.bosses) { const c = el('span', 'style', STYLES[style].name); c.title = STYLES[style].text; chips.append(c); }
        if (last.bosses) for (const m of passives) { const c = el('span', 'gift', PASSIVES[m].name); c.title = PASSIVES[m].text; chips.append(c); }
        for (const m of marks) { const c = el('span', '', MARKS[m].name); c.title = MARKS[m].text; chips.append(c); }
        about.append(chips);
        const notes = [...(style && last.bosses ? [STYLES[style].text] : []), ...(last.bosses ? passives.map((m) => PASSIVES[m].text) : []), ...marks.map((m) => MARKS[m].text)];
        if (notes.length) about.append(el('p', 'note', notes.join('；')));
        if (last.bosses) about.append(el('p', 'note', last.bosses.map((id) => `絕技「${SIGN[id].name}」：${SIGN[id].text}`).join('　')));
      }
      const fight = button(wins ? MENU.fight : MENU.notYet, () => this.actions.visit(this.landAt, s), wins ? 'danger' : '');
      fight.disabled = !wins || !w.canLeave;
      row.append(faces, about, fight);
      side.append(row);
    });
    const body = el('div', 'landbody');
    body.append(list, side);
    sheet.append(head, el('p', 'sub', w.canLeave ? MENU.landsSub : MENU.landWait), body);
    return [sheet];
  }

  // ---- the old stories ----

  private tales(): HTMLElement[] {
    const w = this.world as OpenWorld;
    const sheet = el('div', 'sheet wide');
    const head = el('div', 'headline');
    head.append(el('h2', '', TALE_TEXT.page), button(MENU.back, () => this.leavePage()));
    const list = el('div', 'talelist');
    const fly = (land: number) => {
      const b = button(land === w.landIndex ? TALE_TEXT.here : TALE_TEXT.go(LANDS[land].name), () => this.actions.visit(land, -1), land === w.landIndex ? '' : 'first');
      b.disabled = land === w.landIndex || !w.canLeave;
      return b;
    };
    for (const id of BEAST_IDS) {
      const tale = TALES[id];
      const known = isOut(w, id);
      const done = w.tales[id] ?? 0;
      const card = el('div', `tale${known ? '' : ' shut'}${done > 2 ? ' won' : ''}${w.track === id ? ' on' : ''}`);
      const pic = picture(this.face(id, () => boss(id, 'move', 0, 0).canvas()), done > 2 ? '' : 'shade');
      const words = el('div', 'words');
      words.append(el('h3', '', known ? tale.name : TEXT.hidden), el('p', 'note', known ? `「${tale.rumour}」` : tale.last ? TALE_TEXT.sealedLast : TALE_TEXT.sealed(LANDS[tale.from].name)));
      if (known) {
        const steps = el('ol');
        tale.chapters.forEach((c, n) => {
          const li = el('li', n < done ? 'done' : n === done ? 'now' : '');
          li.append(el('b', '', n <= done ? c.name : TEXT.hidden), el('small', '', n <= done ? LANDS[c.land].name : ''));
          steps.append(li);
        });
        words.append(steps);
        if (done < 3) { const c = tale.chapters[done]; words.append(el('p', '', c.hint), el('p', 'note', `${TALE_TEXT.how}：${CHAPTER_HOW[c.kind]}`)); }
        else { const q = w.quarry(id); words.append(el('p', '', TALE_TEXT.over), el('p', 'note', `${TALE_TEXT.wins(q.wins)}　${TALE_TEXT.next(q.level)}${q.style ? `　${STYLES[q.style].name}` : ''}`)); }
        words.append(el('p', 'note gift', `${TALE_TEXT.gifts}：${KEEPSAKES[id].name}、${done > 2 ? '更好的裝備' : `坐騎、造型、守護神獸「${PATRONS[id].name}」`}`));
      }
      const acts = el('div', 'acts');
      if (known) {
        if (done < 3) acts.append(button(w.track === id ? TALE_TEXT.following : TALE_TEXT.follow, () => { this.actions.give('track', [w.track === id ? null : id]); setTimeout(() => this.refresh('tales'), 120); }, w.track === id ? 'on' : ''));
        acts.append(fly(tale.chapters[Math.min(2, done)].land));
      }
      card.append(pic, words, acts);
      list.append(card);
    }
    const wins = roverWins(w);
    const card = el('div', `tale rover${wins ? ' won' : ''}`);
    const words = el('div', 'words');
    const at = roverAt(w);
    const from = w.players.find((p) => p.active);
    words.append(el('h3', '', TALE_TEXT.rover), el('p', '', TALE_TEXT.roverAbout));
    if (at && from) {
      const turn = Math.atan2(at.y - from.y, at.x - from.x);
      words.append(el('p', 'note gift', TALE_TEXT.roverHere(TEXT.steps(WAYS[Math.round((turn / (Math.PI * 2)) * 8 + 8) % 8], Math.round(Math.hypot(at.x - from.x, at.y - from.y) / 100) * 10))));
    } else words.append(el('p', 'note', w.known < ROVER.from ? TALE_TEXT.roverNo : TALE_TEXT.roverGone));
    if (wins) words.append(el('p', 'note', `${TALE_TEXT.wins(wins)}　${TALE_TEXT.next(w.quarry('rover').level)}`));
    card.append(picture(this.face('rover', () => boss('rover', 'move', 0, 0).canvas()), wins ? '' : 'shade'), words, el('div', 'acts'));
    list.append(card);
    sheet.append(head, el('p', 'sub', w.canLeave ? TALE_TEXT.sub : MENU.landWait), list);
    return [sheet];
  }

  private face(key: string, draw: () => HTMLCanvasElement): string {
    let url = this.faces.get(key);
    if (!url) this.faces.set(key, (url = draw().toDataURL()));
    return url;
  }

  // ---- choosing keys ----

  private controls(): HTMLElement[] {
    const sheet = el('div', 'sheet wide');
    const head = el('div', 'headline');
    head.append(el('h2', '', MENU.keysTitle), button(MENU.back, () => this.leavePage()));
    const tabs = el('div', 'choice');
    tabs.append(button('鍵盤與滑鼠', () => { this.pads = false; this.say = ''; this.draw(); }, this.pads ? '' : 'on'), button('手把', () => { this.pads = true; this.say = ''; this.draw(); }, this.pads ? 'on' : ''));
    const boards = el('div', 'boards');
    for (const b of BOARDS) if (b.startsWith('pad') === this.pads) boards.append(this.board(b));
    sheet.append(head, el('p', 'sub', MENU.keysSub), tabs, boards, el('p', 'say', this.say || '\u00a0'), el('p', 'fixed', MENU.fixed));
    return [sheet];
  }

  /** Which player a set of keys belongs to right now, for its colour. */
  private seat(board: Board): 0 | 1 {
    const at = this.input.slots.findIndex((d) => d && boardOf(d as Device) === board);
    return at >= 0 ? (at as 0 | 1) : board === 'kbm' || board === 'pad0' ? 0 : 1;
  }

  private board(board: Board): HTMLElement {
    const box = el('section', `board p${this.seat(board) + 1}`);
    const top = el('div', 'who');
    top.append(el('strong', '', MENU.boards[board]), button(MENU.reset, () => { this.keys.reset(board); this.changed(''); }, 'small'));
    box.append(top, el('p', 'sub', MENU.boardNote[board]));
    const list = el('div', 'binds');
    for (const act of ACTS) {
      if (FIXED.includes(act) && this.pads) continue;
      const line = el('div', 'bind');
      line.append(el('span', '', ACT_NAMES[act]), this.cap(board, act, 0), this.cap(board, act, 1));
      list.append(line);
    }
    box.append(list);
    if (board === 'kbm') {
      const aim = el('div', 'option');
      const b = button(this.keys.mouseAim ? MENU.mouseAim : MENU.autoAim, () => { this.keys.mouseAim = !this.keys.mouseAim; this.changed(''); }, 'small');
      aim.append(el('span', '', '瞄準方式'), b);
      box.append(aim);
    }
    return box;
  }

  private cap(board: Board, act: Act, place: 0 | 1): HTMLElement {
    const id = `${board}${act}${place}`;
    const code = this.keys.binds[board][act][place];
    const waits = this.asking === id;
    const b = button(waits ? (this.pads ? MENU.pressPad : MENU.press) : code ? keyName(code) : '＋', () => {
      if (this.input.capturing) return;
      this.asking = id;
      this.say = '';
      this.draw();
      this.input.capture(board, (next) => {
        this.asking = '';
        if (!next) { this.draw(); return; }
        const moved = this.keys.set(board, act, place, next);
        this.changed(moved ? MENU.swapped(keyName(next), TEXT.player[this.seat(moved.board)], ACT_NAMES[moved.act]) : MENU.set(ACT_NAMES[act], keyName(next)));
      });
    }, `cap${waits ? ' waits' : ''}${code ? '' : ' none'}`);
    b.title = `${ACT_NAMES[act]} ${place + 1}`;
    if (code) b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!this.input.capturing) { this.keys.clear(board, act, place); this.changed(''); } });
    return b;
  }

  private changed(say: string) {
    this.keys.store();
    this.say = say;
    this.actions.keysChanged();
    this.draw();
  }

  // ---- how to play ----

  private help(): HTMLElement[] {
    const sheet = el('div', 'sheet wide');
    const head = el('div', 'headline');
    head.append(el('h2', '', MENU.help), button(MENU.back, () => this.leavePage()));
    const tabs = el('div', 'choice');
    HELP.forEach((h, i) => tabs.append(button(h.name, () => { this.helpAt = i; this.draw(); }, i === this.helpAt ? 'on' : '')));
    const list = el('ul', 'lines');
    for (const line of HELP[this.helpAt].lines) list.append(el('li', '', line));
    sheet.append(head, tabs, list);
    return [sheet];
  }
}
