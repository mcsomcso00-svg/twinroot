// All text shown to players, in one place so another language can be added later.
import type { FeatId } from '../data/joy';
import type { Reward } from '../data/land';
import type { Device } from '../input/input';
import { boardOf, KEYS, type Act } from '../input/keys';
import type { Biome } from '../sim/map';

export const TEXT = {
  zoom: (n: number) => `視野 ${n}%`,
  title: '雙根',
  subtitle: '兩顆種子，十片大地',
  player: ['玩家一', '玩家二'],
  open: '等待加入',
  wave: (n: number, total: number) => `第 ${n} / ${total} 波`,
  rest: '這一波清完了！',
  restSub: (s: number) => `下一波 ${s} 秒後開始`,
  won: '挑戰完成！',
  lost: '兩顆種子都倒下了',
  lostSolo: '你倒下了',
  retry: '按 Enter 或手把 Start 再來一次',
  continueLast: '按 Enter 或手把 Start 回到上一座神龕',
  onward: '繼續旅程', begin: '開始旅程', tapToPlay: '點一下就開始', enterToPlay: 'Enter・手把 Start・或點這裡', ready: '準備好了',
  start: '按 Enter 或手把 Start 開始',
  startSaved: '按 Enter 或手把 Start 繼續旅程',
  startSub: '同一部電腦可以兩個人一起玩。不在一起的話，用「連線雙人」。',
  downed: '倒下了！',
  reviveHint: (key: string) => `隊友倒下了，靠近並按住 ${key} 救援`,
  paused: '暫停',
  resume: '繼續',
  restart: '重新開始',
  toCamp: '回到神龕',
  toArena: '挑戰房間',
  toLand: '回到大世界',
  newGame: '刪除這個角色，重新開始',
  hero: (n: number) => `角色${'一二三'[n]}`, heroNew: '新角色',
  newGameSure: '確定刪除？再按一次',
  steps: (way: string, steps: number) => (steps > 0 ? `${way} ${steps} 步` : '就在旁邊'),
  acts: {
    fight: (n: string) => `淨化${n}`, cut: () => '割開下一個繭', hold: () => '點亮並守住潮燈', touch: (n: string) => `觸碰${n}`, catch: (n: string) => (n === '流星' ? '站到金圈裡接流星' : '追上月影兔'),
    break: () => '打碎熔爐', take: (n: string) => (n.includes('羊') ? '找到下一隻走失的羊' : '找到下一朵餘光'), bring: (n: string) => (n === '羊圈' ? '把羊帶回羊圈' : '把餘光帶到火盆'), gate: (n: string) => `前往${n}`,
  },
  lastRoot: (name: string) => `${name}開了，去打倒守在那裡的東西`,
  toGate: '這片大地已經淨化',
  roughly: '就在這一帶',
  goalDone: '旅程完成', goalDoneSub: 'Esc 選單可以開始新遊戲+',
  holding: '守住潮燈', holdLost: '回到光圈裡！', holdHint: '點著以後別離開光圈',
  racing: (n: number, all: number) => `追光　${n} / ${all}`, frenzy: '狂潮', bellsHint: '快去敲另一個鈴鐺', carrying: '護送餘光', guest: '籠中靈同行',
  taskDone: (item: string, n: number, all: number) => `${item} ${n} / ${all}`, taskSub: '每人得到一件裝備', taskAll: '通往首領的路開了',
  stage: (name: string, now: number, all: number) => `${name}　第 ${now} / ${all} 階段`,
  swarm: '小怪潮來了！', swarmSub: (level: number) => `怪物等級 ${level}，比附近的都強，數量也多得多`,
  gameWon: (name: string, n: number) => `${name}贏了！${n ? `打中 ${n} 個，` : ''}獎品在地上`,
  gameLost: (name: string) => `${name}今次差一點，等一會再來`,
  raceWon: '追上了！', raceLost: '光熄掉了，再試一次',
  dry: '魔力不夠', noSkill: '這格還沒有技能',
  siteWave: (name: string, n: number, total: number) => `${name}　第 ${n} / ${total} 波`,
  bossLine: (level: number, name: string, now: number, all: number) => `Lv ${level}　${name}　第 ${now} / ${all} 階段`,
  hunterLine: (level: number, name: string) => `Lv ${level}　${name}`,
  hidden: '？？？', shellLeft: '外殼',
  ultReady: (key: string, name: string) => `${key}　${name}`,
  rematchStart: (n: number, level: number) => `第 ${n + 1} 次交手　等級 ${level}`,
  rematchWon: (name: string, n: number) => `${name}　第 ${n} 次打倒`,
  rematchWonSub: (level: number) => `下次等級 ${level}，會再多一種變化`,
  waitMate: '等隊友靠近，才能開始淨化',
  siteStart: '荊棘封住了出口！',
  siteRest: '古根在喘息……',
  cleansed: (name: string) => `${name}已淨化`,
  cleansedSub: '兩人生命上限 +15，傷害 +6%',
  lastOpen: (name: string) => `${name}已經可以進入`,
  gateOpen: (name: string) => `通往${name}的門打開了`,
  land: (element: string, name: string) => `${element}・${name}`,
  altarStart: (level: number) => `怪物等級 ${level}，比附近的都強，準備戰鬥！`,
  altarDone: (name: string) => `${name}已平息`,
  altarDoneSub: '每人得到一件傳說裝備',
  vault: '寶庫打開了',
  cycle: (n: number) => (n > 0 ? `　新遊戲+${n}` : ''),
  hard: '難度',
  again: (n: number) => `新遊戲+${n}`,
  againSure: '地圖重置，敵人高 32 級。再按一次',
  thing: {
    use: (key: string, name: string, about: string) => `按 ${key} ${name}${about ? `：${about}` : ''}`,
    gate: (key: string, name: string) => `按 ${key} 前往${name}`,
    gateLocked: '門還鎖著，先打倒這片大地的首領',
    altar: (key: string, name: string) => `按 ${key} 喚醒${name}（強敵，獎勵好）`,
    merchant: (key: string, need: number, have: number, left: number) => (left > 0 ? `按 ${key} 用 ${need} 精華換一件稀有裝備（現有 ${have}，還剩 ${left} 件，越買越貴）` : '你的份已經賣完。等商人搬到別處再來'),
    board: (where: string, stay: number, refill: number) => `流動商人現在在${where}，約 ${stay} 分鐘後搬走\n打開過的寶箱約 ${refill} 分鐘後補貨`,
    nook: (key: string, n: number) => `按 ${key} 放下 ${n} 精華`,
    root: (key: string, level: number, marks: string) => `按 ${key} 重打這裡的 Boss（等級 ${level}）${marks ? `\n這次會：${marks}` : ''}`,
    shrine: (key: string) => `按 ${key} 打開地圖，傳送到別的神龕`,
    wait: '等隊友靠近才能使用',
  },
  tradePoor: '精華或背包空間不夠', tradeOut: '這一輪已經賣完',
  mastery: (name: string, n: number) => `${name}熟練度 ${n}`, masteryWon: (name: string, what: string) => `${name}學會：${what}（選單「流派」）`,
  freeCasts: '技能不用魔力', grown: (name: string, n: number) => `${name}升到 ${n} 級`, learned: (name: string, what: string) => `${name}學會：${what}`, learnedMove: (name: string, what: string) => `${name}學會「${what}」：騎著時跳起來，在空中再按一次跳`,
  refill: '寶箱補貨了，全部可以再開一次',
  newMount: (name: string) => `得到坐騎：${name}`, mountSub: (about: string, gives: string, key: string) => `${about}\n選用牠就有：${gives}　按 ${key} 騎上去`,
  newTitle: (name: string) => `新稱號「${name}」`, titleSub: '在背包的「收藏」裡掛上',
  newSkin: (name: string) => `新造型「${name}」`, skinSub: '在背包的「收藏」裡換上',
  secretHint: '隱藏任務',
  lamp: { red: '紅燈，不要動！', amber: '準備停下…' },
  victory: '勝利！', dance: '跳舞時間', partySkip: (key: string) => `按 ${key} 繼續`,
  duel: {
    ask: '⚔ 決鬥', asks: (who: string) => `${who}想和你決鬥！`, yes: '接受', no: '不要', wait: '等對方答應…', cancel: '取消',
    start: '決鬥！', startSub: '不會真的倒下，也不會掉東西', won: (who: string) => `${who}獲勝！`, wonSub: '兩位辛苦了，生命會還給你們', off: '決鬥取消了',
  },
  ground: (name: string) => `${name}：發光的地會一直扣血`,
  shrineFound: '發現神龕',
  shrineHeal: '生命和藥水已補滿',
  chest: '找到寶箱', chestAgain: '寶箱又補滿了',
  mute: '關閉聲音',
  unmute: '開啟聲音',
  leave: (n: number) => `${n === 0 ? '玩家一' : '玩家二'}離開`,
  kills: '擊倒',
  damage: '傷害',
  revives: '救援',
  downs: '倒下',
  mapHint: 'Tab 或手把 Back 開地圖　Esc 暫停',
  level: (n: number) => `等級 ${n}`,
  levelUp: (n: number) => `升到等級 ${n}`,
  levelUpSub: (n: number, keys: string) => `兩人各得 ${n} 技能點，按 ${keys} 分配`,
  bagFull: '背包滿了，先分解一些',
  points: (n: number, key: string) => `${n} 技能點　按 ${key}`,
  stronger: '較強',
  saved: '不屈！留下兩成生命',
  pickFirst: (keys: string) => `按 ${keys} 選武器、裝備和技能`,
};

export type KeyLabels = Record<Exclude<Act, 'up' | 'down' | 'left' | 'right'> | 'move' | 'aim', string>;

/** What is printed on the keys a player uses, following whatever they have chosen. */
const TOUCH_KEYS: KeyLabels = {
  move: '左邊搖桿', aim: '拖著攻擊鍵', attack: '攻擊', dodge: '閃避', jump: '跳躍', swap: '武器圖示', skill1: '技能一', skill2: '技能二', skill3: '技能三',
  ult: '大招', lock: '鎖定', potion: '藥水', interact: '使用', menu: '背包', ride: '坐騎',
};

export function keyLabels(device: Device): KeyLabels {
  if (device === 'touch') return TOUCH_KEYS;
  const board = boardOf(device);
  const name = (act: Act) => KEYS.name(board, act);
  const move = (['up', 'left', 'down', 'right'] as const).map(name).join(' ');
  return {
    move: board.startsWith('pad') ? '左搖桿' : move === '↑ ← ↓ →' ? '方向鍵' : move,
    aim: board.startsWith('pad') ? '右搖桿或自動' : board === 'kbm' && KEYS.mouseAim ? '滑鼠' : '方向鍵＋鎖定',
    attack: name('attack'), dodge: name('dodge'), jump: name('jump'), swap: name('swap'), skill1: name('skill1'), skill2: name('skill2'), skill3: name('skill3'),
    ult: name('ult'), lock: name('lock'), potion: name('potion'), interact: name('interact'), menu: name('menu'), ride: name('ride'),
  };
}

/** Said one after another at the very start of a new journey. */
export const TIPS: ((keys: (what: keyof KeyLabels) => string) => string)[] = [
  (k) => `按 ${k('attack')} 攻擊，按 ${k('dodge')} 閃避，按 ${k('jump')} 跳躍`,
  (k) => `攻擊會打你按著的方向。按 ${k('lock')} 可以鎖定一隻，再按換下一隻`,
  (k) => `打中敵人會累積大招。能量滿了按 ${k('ult')} 放出來`,
  (k) => `背包裡有十二種武器，包括四種波板糖法杖。按 ${k('menu')} 打開來換`,
  (k) => `跳起來再按 ${k('attack')} 就是飛踢，拿什麼武器都可以`,
  () => `Boss 被封印保護時打不傷。照畫面下方寫的做法，解開後趁機猛打`,
  (k) => `寶箱裡可能有坐騎。按 ${k('ride')} 騎上去，走遠路快得多`,
  () => '畫面上方的箭頭會指出下一步要去哪裡',
  (k) => `營地裡很安全。按 ${k('interact')} 可以和商人說話、使用路上的東西`,
  () => '按 Esc 可以調整難度，也可以改成自己習慣的按鍵',
];

export const DEVICE_NAMES = { kbm: '鍵盤左側＋滑鼠', kb2: '鍵盤右側', pad: '手把', touch: '觸控' };

export const ACTIONS: [keyof KeyLabels, string][] = [
  ['move', '移動'], ['aim', '瞄準'], ['attack', '攻擊'], ['dodge', '閃避'], ['jump', '跳躍'], ['swap', '換武器'],
  ['skill1', '技能一'], ['skill2', '技能二'], ['skill3', '技能三'], ['ult', '大招'], ['lock', '鎖定目標'], ['potion', '藥水'], ['interact', '救援・使用'], ['menu', '裝備・技能'], ['ride', '上下坐騎'],
];
export const ACT_NAMES: Record<Act, string> = {
  up: '往上', down: '往下', left: '往左', right: '往右', attack: '攻擊', dodge: '閃避', jump: '跳躍', swap: '換武器',
  skill1: '技能一', skill2: '技能二', skill3: '技能三', ult: '大招', lock: '鎖定目標', potion: '喝藥水', interact: '救援・使用', menu: '裝備・技能', ride: '上下坐騎',
};

/** How each device joins, shown while a slot is free. */
export const joinWays = (): [Device, string][] => {
  const way = (d: Device) => { const k = keyLabels(d); return `按 ${k.dodge} 或 ${k.attack}`; };
  return [['kbm', way('kbm')], ['kb2', way('kb2')], ['pad0', way('pad0')]];
};

export const REGIONS: Record<Biome, [string, string]> = {
  meadow: ['暖光草原', '風吹過，草會讓路'],
  amber: ['琥珀林', '落葉底下有眼睛'],
  marsh: ['月苔沼', '小心腳邊的水'],
  slate: ['灰岩丘', '石頭比敵人還多'],
  heart: ['心木谷', '一切從這裡開始枯萎'],
  timber: ['年輪廳', '牆壁還在慢慢長大'],
  tide: ['退潮灘', '貝殼裡有人在說話'],
  coral: ['珊瑚叢', '顏色越漂亮，越要小心'],
  dune: ['流沙丘', '腳印一下子就不見'],
  oasis: ['月牙綠洲', '真的有水，不是幻覺'],
  ruin: ['沉沙遺跡', '石像剛剛是不是動了'],
  lunar: ['銀砂原', '每一步都比平常輕'],
  gloam: ['夢遊林', '別跟著光走'],
  ash: ['灰岸', '風裡都是燒過的味道'],
  frost: ['霜原', '火到不了的地方'],
  ember: ['鎔脈', '地面會發紅，別停下來'],
  dark: ['無光地', '有東西一直睜著眼'],
  blight: ['枯痂林', '這裡的花是餓的'],
  clock: ['黃銅齒輪區', '永遠是四點五十九分'],
  rust: ['生鏽區', '有東西還在滴答滴答'],
  neon: ['霓虹街', '每一塊招牌都在看你'],
  cotton: ['棉花夢', '踩下去是軟的'],
  comet: ['彗星路', '腳印會發光一陣子'],
  abyss: ['無聲星海', '這裡連回音都沒有'],
};

export const REWARDS: Record<Reward, string> = {
  hp: '兩人生命上限 +5',
  stamina: '兩人體力上限 +4',
  power: '兩人傷害 +2%',
  potion: '兩人藥水上限 +1',
};

/** Eight directions, starting from east and turning clockwise on screen. */
export const WAYS = ['東方', '東南方', '南方', '西南方', '西方', '西北方', '北方', '東北方'];

/** Keys inside the gear and skill screen. */
export function menuKeys(device: Device) {
  if (device.startsWith('pad')) return { ok: 'A', tab: 'Back', salvage: 'X', upgrade: 'Y', raise: 'LT', raiseAll: '按下左搖桿', close: 'B', skills: ['RB', 'LB', 'RT'], move: '左搖桿' };
  const k = keyLabels(device);
  return { ok: k.attack, tab: k.swap, salvage: k.potion, upgrade: k.interact, raise: k.jump, raiseAll: k.ult, close: k.dodge, skills: [k.skill1, k.skill2, k.skill3], move: k.move };
}

/** For trying out the voice. */
export const TRY_LINE = '喂，聽唔聽到？聽到就唔好扮聽唔到！';

export const BOOK = {
  putOn: (name: string) => `放到${name}`,
  tabs: { gear: '裝備', craft: '工坊', arts: '流派', skills: '技能樹', ults: '大招', look: '收藏', self: '能力' },
  look: {
    kinds: { mount: '坐騎', patron: '守護神獸', skin: '造型', title: '稱號' },
    noPatron: '不帶神獸', along: (name: string) => `${name}跟著你了`, alone: '神獸先去休息', whenUlt: '每次放大招時', patronAbout: '打贏傳說最後一章，那隻神獸就會肯跟你走。一次帶一隻。Esc 選單的「傳說」頁會告訴你下一步去哪裡。',
    use: '使用', none: '不掛稱號', plain: '稱號收起來了', earned: '已得到', how: '怎麼得到', gives: '掛著的時候',
    fromChest: '只有寶箱裡才找得到。寶庫的機會更大', fromLast: '打贏最後一片大地的終極 Boss，牠就會跟你走', riding: '騎著時', always: '選用時一直有效，不騎也算', notYet: '還沒有達成條件',
    rides: (name: string) => `選了${name}`, called: (name: string) => `從現在起叫你「${name}」`,
    feed: '餵牠', fed: (name: string, n: number) => `${name}吃了 ${n} 口`, noFood: '沒有吃的。打怪會掉，每片大地的食物都不同', fullGrown: '已經長大了', level: (n: number) => `等級 ${n}`, need: (have: number, need: number) => `${have} / ${need}`,
    larder: '糧倉', loves: '最愛，一口抵兩口半', grow: '長大學到的', atLevel: (n: number) => `${n} 級`, grandMove: (name: string, was: string) => `絕招變成「${name}」，比「${was}」更大更痛更快`,
    moveHow: (key: string) => `騎著時跳起來，在空中再按一次 ${key}`, saddle: '騎著打架', saddleAbout: '攻擊、技能、大招、跳躍全部照用。跑一會再出手，第一下多痛六成。閃避變成衝撞。受傷少一成二，但牠只忍得住幾下，就會把你摔下來。打架時跑不快。',
    speed: (n: number) => `比走路快 ${n}%`, howTo: (key: string) => `按 ${key} 上去或下來。`,
    onlyLook: '換了造型，說話的聲線也會跟著變。', suit: '穿著的時候', trick: '造型絕技', says: '掛著它，你會不時說', saysLocked: '達成條件之後，會多五句只有你會說的爛笑話', above: '會顯示在頭上，隊友也看得到。',
    goals: {
      kill: (n) => `擊倒 ${n} 隻怪`, boss: (n) => `打贏 ${n} 個 Boss`, chest: (n) => `打開 ${n} 個寶箱`, mount: (n) => `得到 ${n} 隻坐騎`, fall: (n) => `掉下去 ${n} 次`, down: (n) => `倒下 ${n} 次`,
      joke: (n) => `聽 ${n} 個冷笑話`, duel: (n) => `決鬥贏 ${n} 次`, lost: (n) => `決鬥輸 ${n} 次`, dig: (n) => `挖開 ${n} 處閃光的土`, secret: (n) => `完成 ${n} 個隱藏任務`, help: (n) => `救起隊友 ${n} 次`,
      dance: (n) => `贏完跳舞 ${n} 次`, buy: (n) => `在商人那裡買 ${n} 次`, seal: (n) => `解開 ${n} 次 Boss 封印`, clean: (n) => `不受傷打贏 ${n} 個 Boss`, level: (n) => `等級 ${n}`, ride: (n) => `騎行 ${n} 秒`, jump: (n) => `跳 ${n} 次`, land: (n) => `走過 ${n} 片大地`,
      mix: (n) => `引發屬性反應 ${n} 次`, dodge: (n) => `完美閃避 ${n} 次`, ult: (n) => `放大招 ${n} 次`, feed: (n) => `餵坐騎 ${n} 次`, gem: (n) => `撿到 ${n} 顆寶石`, keep: (n) => `得到 ${n} 件 Boss 專屬裝備`, craft: (n) => `重鑄、強化或重洗裝備 ${n} 次`,
      named: (n) => `打倒 ${n} 隻有名字的怪`, part: (n) => `打爛 ${n} 個 Boss 部位`, charge: (n) => `騎著坐騎打倒 ${n} 隻怪`, duo: (n) => `兩個人合體放大招 ${n} 次`, wild: (n) => `用地形（高草、雷、潮水、流沙……）傷到怪 ${n} 次`, play: (n) => `玩贏攤位遊戲 ${n} 次`,
      tale: (n) => `完成 ${n} 章傳說`, beast: (n) => `打贏 ${n} 隻不同的神獸`, azure: () => '打贏傳說「蒸籠裡的青龍」的最後一章', tiger: () => '打贏傳說「收舖的白虎」的最後一章', scarlet: () => '打贏傳說「等人的朱雀」的最後一章', deep: () => '打贏傳說「背著井的玄武」的最後一章', qilin: () => '打贏傳說「踏星的麒麟」的最後一章', rover: (n) => `打贏走鬼大王 ${n} 次`,
    } as Record<FeatId, (n: number) => string>,
  },
  arts: {
    about: '手上拿甚麼，就用甚麼流派。用它打怪就會熟練，熟練了自動學會新招。',
    step: (n: number, max: number) => `熟練度 ${n} / ${max}`, to: (have: number, need: number) => `${have} / ${need}`, top: '已經登峰造極',
    ways: '流派（二選一，隨時可換）', list: '招式', lore: '心得（自動生效）', talents: '天賦（每十級三選一，不用技能點）', mixes: '屬性反應',
    mixAbout: '先後用兩種屬性打中同一隻，就會起反應。兩支法杖交替用、兩個人合作都可以。',
    grand: '　奧義', from: (n: number) => `熟練度 ${n} 學會`, level: (n: number) => `等級 ${n}`, locked: (n: number) => `等級 ${n} 才能選`,
    notHeld: '先把這種武器拿在手上', notYet: (n: number) => `熟練度到 ${n} 就會`, put: (name: string, key: string) => `${name}放到 ${key}`, chosen: (name: string) => `選了${name}`,
    busy: '打 Boss 的時候不能改天賦', swap: '換手', use: '選這個', putOn: '放上技能格', look: '看這種武器', own: '本命屬性',
  },
  fork: '學滿之後，選一條路', forkSwap: '換另一條路', forkSoon: (n: number) => `學滿 ${n} 級，可以選一條路：`,
  ultsAbout: '打中敵人、挨打、完美閃避都會累積能量，滿了就能放。每種武器有三個大招，選一個帶著。',
  ultNow: '使用中', ultHand: '手上', ultLocked: (n: number) => `等級 ${n} 解鎖`, ultPick: '選這個', ultPicked: (name: string) => `改用${name}`,
  ultMix: '屬性加成', ultPlain: '無屬性', ultMixAbout: '同一招，每種屬性的附加效果都不一樣。法杖自帶屬性，裝備的特殊效果也算，最多同時兩種，第二種六成力。',
  ultDuo: '雙根共鳴：兩個人在兩秒內先後放大招，會再炸出一次合體攻擊。',
  slots: { main: '武器一', off: '武器二', head: '頭', body: '身體', feet: '鞋', charm: '飾品', ring: '戒指', relic: '遺物' },
  level: (n: number) => `等級 ${n}`,
  bag: (n: number, max: number) => `背包 ${n} / ${max}`,
  sorts: { all: '全部', weapon: '武器', armor: '防具', charm: '飾品' },
  emptySort: '這一類還沒有東西',
  essence: (n: number) => `精華 ${n}`,
  damage: '傷害倍率', weaponDamage: '最重一擊',
  kind: (rarity: string, slot: string, level: number) => `${rarity}${slot}　等級 ${level}`,
  compare: (name: string) => `箭頭是和「${name}」相比`,
  craft: {
    worn: '身上的裝備', gems: '寶石袋', bonuses: '屬性', noSlot: '這裡沒有裝備', none: '精良以上的裝備才有鑲孔，這件鑲不了',
    sockets: (n: number, of: number) => `鑲孔 ${n} / ${of}`, empty: '空孔', set: '鑲上去', roll: '重洗', setDone: (gem: string, item: string) => `${gem}鑲進${item}了`, swapped: (gem: string, item: string) => `${gem}鑲進${item}了，舊的那顆退回寶石袋`,
    noGem: '這種寶石你還沒有。小頭目、寶箱和 Boss 會掉', adds: (stat: string, value: string) => `鑲在這件上：${stat} +${value}`, rollFor: (n: number) => `重洗這一條（${n} 精華）`,
    rolled: (now: string) => `變成了${now}`, rollAbout: '把這一條換成另一種，新的不會太差。同一件洗得越多越貴。', plain: '這件沒有額外屬性可以洗', about: '選一件身上的裝備，再往下選寶石或屬性。分解裝備會退回寶石。',

  },
  emptySlot: '這裡還沒有裝備', emptyBag: '空格',
  wearing: (name: string) => `換上${name}`,
  worn: '穿在身上的不能分解',
  sureSalvage: '確定分解？再按一次',
  salvaged: (n: number) => `得到 ${n} 精華`,
  maxed: '已經強化到頂', upgraded: '強化成功',
  poor: (need: number, have: number) => `需要 ${need} 精華，目前 ${have}`,
  wear: '換上', hold: '拿在手上', learn: '學習', salvage: '分解', upgrade: '強化', upgradeFor: (n: number) => `強化（${n} 精華）`,
  raise: (to: number, cost: number) => `重鑄到等級 ${to}（${cost} 精華）`, raised: (name: string, to: number) => `${name}重鑄到等級 ${to}`,
  raiseWorn: (n: number, cost: number) => `身上 ${n} 件全部重鑄（${cost} 精華）`,
  raisedWorn: (n: number, left: number) => (left ? `重鑄了 ${n} 件，還有 ${left} 件精華不夠` : `身上 ${n} 件都跟上你的等級了`),
  noRaise: '這件已經是你的等級', noRaiseWorn: '身上的裝備都跟得上你的等級',
  raiseTo: (to: number) => `重鑄到等級 ${to} 之後：`, raiseLine: (name: string, a: string, b: string) => `${name} ${a} → ${b}`,
  bonusSoon: (n: number) => `強化到 +${n} 會多一項屬性`,
  best: '換上較好的', bestDone: (n: number) => (n ? `換了 ${n} 件` : '身上的已經是最好的'),
  clear: '分解較差的', sureClear: (n: number) => (n ? `要分解 ${n} 件普通和精良裝備，再按一次` : '沒有可以分解的'), cleared: (n: number, got: number) => `分解 ${n} 件，得到 ${got} 精華`,
  sort: '整理', sorted: '整理好了',
  respec: '全部重置', sureRespec: '確定重置所有技能？再按一次', respecDone: '技能點已全部退回',
  close: '完成', back: '✕ 返回', raiseShort: (level: number, cost: number) => `重鑄 ${level} 級（${cost}）`, raiseWornShort: (n: number, cost: number) => `全身 ${n} 件重鑄（${cost}）`, upgradeShort: (cost: number) => `強化（${cost}）`, waiting: '已完成，等待隊友',
  points: (n: number) => `可用技能點 ${n}`, perLevel: '每升一級 1 點，每兩級再多 1 點；星露每四顆 1 點',
  noPoints: '技能點不夠', full: '已經學滿', or: '或',
  needs: (names: string) => `要先學${names}`,
  rank: (n: number, max: number) => (max > 99 ? `第 ${n} 級，沒有上限` : `${n} / ${max} 級`),
  activeSkill: '主動技能', passive: '被動',
  cost: (mana: number, cool: number) => `魔力 ${mana}　冷卻 ${cool} 秒`,
  rankUp: '每多一級，威力 +25%',
  put: '放進技能格', putDone: (name: string, key: string) => `${name}放到 ${key}`,
  learnFirst: '先學會才能放進技能格', emptyKey: '空',
  useWith: (keys: string[]) => `選著它按 ${keys.join('、')}，放進對應的技能格`,
  spent: (n: number) => `已用 ${n}`,
  effects: '特殊效果', noEffects: '還沒有。傳說裝備、遺物和技能樹會帶來特殊效果。',
  sets: '套裝', noSets: '稀有以上的防具有機會屬於一種套裝，穿兩件和四件各有加成。',
  setLine: (name: string, n: number) => `${name}　${n} 件`, two: '兩件', four: '四件',
  visiting: (level: number, might: number) => `你是 ${level} 級，在朋友的世界裡用約 ${might} 級的實力作戰。回到自己的世界就恢復。`,
  growth: (level: number, soft: number) => (level < soft ? `沒有等級上限。${soft} 級以前每級完整成長，之後每級成長四成。` : `已過 ${soft} 級，之後每級成長四成，永遠不會停。`),
};

/** The big map. */
export const ATLAS = {
  refill: (n: number) => `寶箱約 ${n} 分鐘後全部補貨`,
  title: (element: string, name: string) => `${element}・${name}`,
  quest: '目標', progress: '探索', legend: '圖例',
  counts: { sites: '古根', shrines: '神龕', chests: '寶箱', altars: '祭壇', hunts: '有名字的怪', sparks: '星露' },
  marks: { you: '你們', shrine: '神龕（可傳送）', site: '古根', gate: '大門', chest: '寶箱', altar: '祭壇', merchant: '商人', task: '目標', feature: '可以互動', folk: '村民・鐵匠', tale: '傳說・走鬼大王' },
  go: (name: string) => `傳送到${name}`, here: '你們在這裡', far: '站到神龕旁邊才能傳送',
  apart: '兩人都要站在神龕旁邊', me: '我在哪',
  pick: '選神龕', close: '關閉', back: '✕ 返回', explored: (n: number) => `已看過 ${n}%`,
};

/** On the buttons of a touch screen. */
export const TOUCH = {
  attack: '攻擊', dodge: '閃避', jump: '跳', ult: '大招', skill1: '技能一', skill2: '技能二', skill3: '技能三', potion: '藥水', swap: '換武器', lock: '鎖定', interact: '使用', help: '救援', ride: '坐騎', duel: '決鬥',
  bag: '背包', map: '地圖', menu: '選單', turn: '手機橫過來玩，看得更遠',
};

export const NET = {
  title: '連線雙人', about: '兩個人各用自己的電腦或手機，打開同一個網址就能一起玩。', who: '先選要用的角色',
  open: '開房間', openAbout: '在這個角色的世界裡玩。把房間號或連結傳給朋友。',
  join: '加入房間', joinAbout: '帶這個角色去朋友的世界。得到的經驗和裝備會存回你這裡，地圖進度留在朋友那邊。',
  back: '接回之前一起玩的角色', backAbout: '以前連線時，你的角色存在房主那邊。按這個會把等級、裝備和技能拿回來，之後就存在你這裡。',
  backWhere: '想接回以前一起玩的角色？先在上面選一個空的角色位。',
  code: '房間號', opening: '正在開房間…', waiting: '等朋友加入。等的時候可以先自己玩。',
  joining: '正在連線…', retry: '還沒找到房間，繼續嘗試中。請確認房間號，並請房主把遊戲留在畫面上。',
  playing: (ms: number) => `連線中，延遲約 ${ms} 毫秒`, broken: '連線斷了，正在重新連線…',
  copy: '複製連結', share: '分享連結', copied: '已複製', leave: '離開房間', cancel: '取消', first: '開始', guestLeave: '離開房間，帶著收穫回自己的世界',
  problems: { missing: '找不到這個房間，請檢查房間號', full: '這個房間已經有兩個人了', version: '兩邊的遊戲版本不同，請兩邊都重新整理網頁', network: '連不上配對服務，請檢查網路後再試', blocked: '找到對方了，但兩邊的網路不讓你們直接連線。請兩部裝置連同一個 Wi-Fi，或其中一部開熱點給另一部用，再試一次。' },
  came: '兩個人到齊了', cameAbout: '從最近的神龕一起出發', near: (level: number, might: number) => `實力調到約 ${might} 級（你是 ${level} 級）`, nearAbout: '經驗和裝備照你自己的等級拿，會存回你的角色', gone: '朋友離線了', goneAbout: '你可以繼續玩，朋友用同一個房間號就能回來', wait: '等待朋友的訊號…', mate: '朋友',
  privacy: '配對使用公共的 PeerJS 服務。連線時，對方的裝置會看到你的網路位址，請只和認識的人玩。',
};

export const BACKUP = {
  title: '進度備份', about: '進度存在這個瀏覽器裡。換裝置、清除瀏覽資料以前，先存一份檔案。遊戲更新後，進度會自動接著用，不需要還原。',
  get: '下載備份', getAbout: '三個角色、裝備和世界進度都在一個檔案裡。連線玩過的朋友，請各自在自己的裝置下載。', done: '備份檔已經準備好，請收在找得到的地方。',
  put: '還原備份', putAbout: '選一個之前下載的檔案。舊版遊戲的檔案也可以用。', choose: '選檔案…', away: '連線時不能還原，請先離開房間。',
  from: (when: string) => (when ? `這份備份存於 ${when}` : '這份備份裡有'), sure: '還原後會換掉這裡同一個位置的角色。',
  bad: '這不是雙根的備份檔，或是檔案壞了。目前的進度沒有改變。', full: '瀏覽器的空間不夠，沒有還原。目前的進度沒有改變。', undo: '反悔：回到還原以前',
  line: (n: number, level: number, land: string, cycle: number) => `角色${'一二三'[n]}　等級 ${level}　${land}${cycle ? `　新遊戲+${cycle}` : ''}`, none: (n: number) => `角色${'一二三'[n]}　空的`,
};

export const TALE_TEXT = {
  page: '傳說・聖獸', sub: '每個傳說有三章，分佈在不同的大地。舊的大地隨時可以飛回去。打贏最後一章，會得到坐騎、造型、專屬裝備，還有一隻肯跟你走的神獸。',
  heard: (name: string) => `聽到一個傳說：${name}`, follow: '在地圖上追蹤', following: '正在追蹤', go: (land: string) => `前往「${land}」`, here: '就在這片大地', again: '再挑戰一次',
  sealed: (land: string) => `到過「${land}」之後，會有人提起牠`, sealedLast: '先認識另外四隻神獸，再到「夢」之後的大地',
  chapter: (n: number) => `第${'一二三'[n]}章`, over: '牠已經是你的朋友', wins: (n: number) => `打贏 ${n} 次`, next: (n: number) => `下次等級 ${n}`, next2: '下一步', how: '怎麼做', gifts: '可以得到',
  step: '傳說又多了一章', begin: '開始', wake: '叫醒牠', feed: (have: number) => `餵它（你有 ${have} 份）`, wait: '你們要站在一起', busy: '先打退附近的怪物',
  line: (name: string, where: string) => `${name}　${where}`, away: (land: string) => `要去「${land}」，Esc 選單可以直接飛過去`,
  rover: '走鬼大王・阿走', roverAbout: '推著車到處走，大約每八分鐘換一個地方，有時不在這片大地。他記得誰打贏過他，每輸一次就更強，掉的東西也更好。', roverHere: (way: string) => `他現在就在這片大地：${way}`, roverGone: '他現在不在這片大地，過一陣子再看', roverAsk: '向他挑戰', roverNo: '到過第二片大地之後，路上會遇到他',
};
export const MOUNT_FROM: Record<string, string> = {
  loong: '打贏傳說「蒸籠裡的青龍」，牠就會跟你走', tabby: '打贏傳說「收舖的白虎」，牠就會跟你走', robin: '打贏傳說「等人的朱雀」，牠就會跟你走', mill: '打贏傳說「背著井的玄武」，牠就會跟你走', unicorn: '打贏傳說「踏星的麒麟」，牠就會跟你走', cart: '打贏走鬼大王三次，他會把舊車送你',
};

export const MENU = {
  backup: '進度備份',
  lands: '選地圖・重打 Boss', landsSub: '去過的大地隨時可以回去。打倒過的 Boss 可以直接再挑戰，每贏一次就更強、多一種變化，掉的裝備也更好。',
  landNow: '你們在這裡', landLocked: '還沒去過', landGo: '前往這片大地', landWait: '戰鬥中或有人倒下時不能離開',
  notYet: '還沒打倒', fight: '挑戰', wins: (n: number) => `打倒 ${n} 次`, next: (n: number) => `下次等級 ${n}`, marks: '這次會有', beaten: (n: number, all: number) => `Boss ${n} / ${all}`,
  online: '連線雙人', controls: '操作設定', help: '玩法說明', back: '返回', sound: '音效', music: '音樂', voice: '說話', tryVoice: '試聽', trying: '粵語聲線', noVoice: '裝置沒有粵語聲線，改用咿呀聲', zoom: '視野遠近', size: '選單字體大小', smaller: '縮小字體', larger: '放大字體', shake: '畫面震動', numbers: '傷害數字', on: '開', off: '關',
  keysTitle: '操作設定', keysSub: '點一個按鍵，再按下想用的新按鍵。Esc 取消。每個動作可以有兩個按鍵。',
  press: '按下新按鍵…', pressPad: '按下手把按鈕…', reset: '恢復預設', stick: '搖桿',
  swapped: (key: string, who: string, act: string) => `${key} 原本是${who}的「${act}」，兩個按鍵已經互換`,
  set: (act: string, key: string) => `「${act}」改成 ${key}`,
  mouseAim: '用滑鼠瞄準', autoAim: '自動瞄準',
  boards: { kbm: '玩家一側：鍵盤左邊與滑鼠', kb2: '玩家二側：鍵盤右邊', pad0: '第一支手把', pad1: '第二支手把' },
  boardNote: { kbm: '誰先用這一側的攻擊或閃避鍵，誰就用它加入', kb2: '整組都在右半邊，兩人不會打架', pad0: '移動固定用左搖桿', pad1: '移動固定用左搖桿' },
  fixed: '固定按鍵：Enter 確認、Esc 暫停、Tab 地圖',
};

export const HELP: { name: string; lines: string[] }[] = [
  { name: '連線・手機', lines: [
    '連線雙人：一人「開房間」，把連結或房間號傳給朋友，朋友打開就能加入。',
    '每人有三個角色，各有自己的等級、裝備和世界。開房間或加入前可以選要用哪一個。',
    '地圖和 Boss 進度跟房主的世界。朋友帶自己的角色來，經驗和裝備會存回自己的裝置。',
    '以前連線玩過的朋友：選一個空的角色位，輸入房間號後按「接回之前一起玩的角色」，就能拿回等級和裝備。',
    '「進度備份」可以把三個角色存成一個檔案，換裝置時再還原。',
    '等級差很多也能一起玩：朋友的實力會調到接近房主，掉的裝備仍照自己的等級。',
    '連線時，打開背包、地圖和選單不會暫停，先找安全的地方。',
    '斷線了不用擔心：房主可以繼續玩，朋友會自動重新連上。',
    '手機：左半邊是搖桿，手指放哪裡就在哪裡。按住攻擊會一直打，往旁邊拖可以瞄準。',
    '手機的背包和地圖：點一下選取，再點一下或按下面的按鈕才會執行。',
    '縮放：手機用兩指在畫面上張開或合攏，電腦用滑鼠滾輪。大地圖也一樣，放大後拖動就能看別的地方。',
  ] },
  { name: '戰鬥', lines: [
    '攻擊鍵按一下打一下，按住會一直打。弓和法杖按下就射，會自己追向附近的敵人。',
    '紅色地面：在它填滿以前離開，或翻滾穿過去。',
    '藍色的波：每一圈都有三個缺口，走進缺口就沒事；來不及就翻滾或跳過去。',
    '飛踢：跳起來再按攻擊。每跳一次踢一下，拿弓和法杖也可以。',
    '雙刀打得快；三刀流的第三把用腳踢出去；四刀流有兩把綁在腳上，靠旋踢掃開一圈。',
    '重擊能打斷敵人。武器的最後一下、巨錘、震地都算重擊。',
    '小怪偶爾會掉愛心和魔力，靠近就會自己吸過來。',
    '綠色斜線的地方是安全區。整個場地變紅時，躲進綠色區域或障礙物後面。',
    '兩人都用鍵盤也能瞄準：攻擊會打你按著的方向；按鎖定鍵鎖住一隻，再按換下一隻。',
    '怪物頭上的數字是等級和血量，旁邊的小方塊是牠會的特技。',
    '小怪潮、圖騰、籠子這類事件的怪物比附近高 4 級，數量也多得多。',
    '隊友倒下時，靠近並按住使用鍵救援。',
  ] },
  { name: 'Boss', lines: [
    '血條上的紅線是變身。變身時打不傷牠，趁機喝藥水、拉開距離。',
    '每隻 Boss 會的招式都不同，出招時會寫出名字，越後面的階段越難。',
    '封印：發光時打不傷牠。畫面下方會寫要做什麼，例如踩機關、依序踩數字、紅燈停下。解開後牠會倒地幾秒，傷害 +50%。',
    '場地：發亮的格子會一直扣血，跳起來就不會。先看好哪裡沒有發亮，再站過去。',
    '打贏後會自動跳舞慶祝幾秒，跳完才能再行動。跳完舞按確認可以提早結束。',
    '分身：有影子的才是真的。分身血很少，過一陣子會自己消失。',
    '白色外殼要先打破才傷得到牠，破殼後牠會呆住幾秒，是最好的機會。',
    '障礙物可以擋子彈和衝撞。有裂痕的打得壞，發亮鑲邊的打不壞。讓 Boss 撞上去，牠會暈一下。',
    '血見底不一定結束：有的會裝死、補血，或是把血條變長。',
    '打倒過的 Boss 可以重打：走到古根旁按使用鍵，或從 Esc 的「選地圖」直接挑戰。每贏一次，等級更高、變化更多。',
  ] },
  { name: '大招', lines: [
    '左上角的長條是大招能量，滿了會發亮，按大招鍵放出來。',
    '十二種武器各有三個大招，第二個在等級 8、第三個在等級 20 解鎖，在裝備畫面的「大招」頁選。',
    '每招在每種屬性下都有自己的附加效果，沒有屬性也有一種。裝備上有烈焰、寒霜、雷光、劇毒、靈息的特殊效果，大招就會帶那種屬性，最多兩種。',
    '兩個人在兩秒內先後放大招，會觸發「雙根共鳴」。',
  ] },
  { name: '魔法與技能', lines: [
    '藍條是魔力。它會慢慢回復，打中敵人回得更快，撿藍色光點回一大口。',
    '三個技能格可以放任何學會的主動技能，在技能樹裡按技能鍵指定。',
    '四種波板糖法杖：火杖會炸開，冰杖讓敵人變慢再凍住，雷杖會跳到旁邊的敵人，靈杖的光會自己找敵人。',
    '五條分支可以混著學。最下面的「精通」沒有上限。',
  ] },
  { name: '裝備', lines: [
    '八個位置，五種稀有度。綠色箭頭代表比身上的好。',
    '傳說和遠古裝備帶有特殊效果；遺物的效果是固定的。打倒 Boss 有機會掉出牠私藏的遠古寶藏，多一條加成；這次沒掉，下次機會更高。',
    '同一種套裝穿兩件、四件各有加成。',
    '背包可以放 320 件。造型、稱號和坐騎在「收藏」頁換，稱號會加能力。',
    '強化到 +5 和 +10 時會多一項屬性。舊裝備可以花精華重鑄到你現在的等級，附帶的加成會一起變強；在鐵匠那裡便宜三成，身上的一次做完。',
  ] },
  { name: '大地', lines: [
    '每片大地找首領的方法都不同，看畫面上方的目標。',
    '森林淨化三條根；巨木跟著蛛絲；海宮守住潮燈；古城依刻痕碰石柱；天島追月影兔；火山打碎熔爐；無光之根護送餘光；鐘樓、夢街、星海各有更古怪的規矩。',
    '第十片大地的最後，有三隻 Boss 一起等著你。三隻要差不多同時打倒，之後牠們會合體。',
    '去過的大地可以從 Esc 選單的「選地圖」隨時回去。',
    '海宮的水流會推著人走，古城的流沙會把人往中間吸。順著走省力，被吸住就翻滾出來。',
    '地圖可以放大縮小：打開地圖後用滾輪、+ / - 鍵或兩隻手指。在畫面上用滾輪或兩指，可以拉遠拉近鏡頭。',
    '寶箱每 15 分鐘重新裝滿一次，裡面可能有坐騎。',
    '每隻坐騎有一項騎著時的本領，還有一項加成。加成只要選用牠就有，走路和打 Boss 時也算。',
    '商人每 10 分鐘換一個地方，每人每次只能買兩件，第二件更貴。',
    '同一片大地的兩個人可以按「決鬥」切磋，對方答應才開始。輸了不會損失東西。',
    '有些人說的話聽起來怪怪的，不妨照做看看。',
    '神龕補滿生命，也能互相傳送。村莊裡有鐵匠和知道線索的人。',
    '路邊還有溫泉、營火、許願井、籠中靈、狂潮圖騰、追光石、雙鈴、瞭望塔、會發光的土和星露。',
  ] },
];

export const ENDING = {
  title: '天亮了',
  lines: ['最後一條壞掉的根鬆開了手。', '沙子開始往下沉，潮水記起了回家的路，月亮回到天上。', '兩顆種子在原來的地方躺下來。這一次，不是因為累。', '後來有人說，那裡長出了一棵樹，有兩條根。'],
  titles: { unbroken: '從沒倒下', helper: '最可靠的手', strongest: '最重的一擊', reaper: '除草冠軍', stubborn: '倒了又站起來', steady: '走到最後的人', root: '另一條根' },
  sums: (t: { minutes: number; level: number; cycle: number; sites: number; sitesAll: number; altars: number; altarsAll: number; chests: number; chestsAll: number; hunts: number; huntsAll: number }): [string, string][] => [
    ['遊玩時間', t.minutes >= 60 ? `${Math.floor(t.minutes / 60)} 小時 ${t.minutes % 60} 分` : `${t.minutes} 分鐘`],
    ['等級', String(t.level)], ['古根', `${t.sites} / ${t.sitesAll}`], ['祭壇', `${t.altars} / ${t.altarsAll}`],
    ['寶箱', `${t.chests} / ${t.chestsAll}`], ['有名字的怪', `${t.hunts} / ${t.huntsAll}`], ...(t.cycle ? [['周目', `新遊戲+${t.cycle}`] as [string, string]] : []),
  ],
  onward: '繼續探索（Enter）',
  again: (n: number) => `開始新遊戲+${n}`,
  note: '新遊戲+ 保留等級、裝備和技能，敵人接著你的等級往上長，掉落更好。第二輪打完大約 100 級。之後也能從 Esc 選單開始。',
};
