// Very small pictures for the interface and the map, written out pixel by pixel.
const INK: Record<string, string> = {
  k: '#1b1626', w: '#fff3d6', r: '#ff5c74', d: '#b02a48', p: '#ffb3bd', b: '#5aa8ff', n: '#2a5fc0', c: '#bfe4ff', g: '#8fdc6c', e: '#3f8a4a',
  y: '#ffe08a', o: '#ffb04a', m: '#a8622a', u: '#c77af0', v: '#7a3fb0', t: '#4fd6c4', s: '#8a84a0', h: '#c9c2d8',
};

const DRAWN = {
  potion: ['....kkkk....', '....kmmk....', '...kkhhkk...', '....khhk....', '...kkwhkk...', '..krrrrrrk..', '.krwrrrrrrk.', '.krwrrrrrdk.', '.krrrrrrddk.', '.kdrrrrdddk.', '..kddddddk..', '...kkkkkk...'],
  heart: ['............', '..kkk..kkk..', '.krrrkkrrrk.', 'krpwrrrrrrdk', 'krwrrrrrrrdk', 'krrrrrrrrrdk', '.krrrrrrrdk.', '..krrrrrdk..', '...krrrdk...', '....krdk....', '.....kk.....', '............'],
  drop: ['.....kk.....', '.....kbk....', '....kbbk....', '...kbbbbk...', '...kbcbbk...', '..kbcbbbnk..', '..kbcbbbnk..', '.kbbbbbbnnk.', '.kbbbbbnnnk.', '..kbbbnnnk..', '...kkkkkk...', '............'],
  essence: ['.....kk.....', '....kuuk....', '....kuuk....', '...kuwuvk...', '..kuuwuvvk..', '.kuuwwuuvvk.', '.kuuuwuuvvk.', '..kuuuuvvk..', '...kuuvvk...', '....kuvk....', '....kvvk....', '.....kk.....'],
  shrine: ['.....kk.....', '....ktwk....', '....kttk....', '...kkkkkk...', '..khhhhssk..', '.kkkkkkkkkk.', '..khktt.sk..', '..khktttsk..', '..khktttsk..', '.khhkkkkssk.', '.khhhhsssssk', '.kkkkkkkkkkk'],
  chest: ['............', '.kkkkkkkkkk.', 'kmoooooooomk', 'kmoooooooomk', 'kkkkkyykkkkk', 'kmmmkyykmmmk', 'kommmkkmmmmk', 'kommmmmmmmmk', 'kommmmmmmmmk', 'kkkkkkkkkkkk', '............', '............'],
  altar: ['....k..k....', '...krk.krk..', '..krrkkrrk..', '..krddddrk..', '...kdyydk...', '...kdyydk...', '....kddk....', '..kkkkkkkk..', '..khhhhssk..', '...khhssk...', '..khhhhsssk.', '..kkkkkkkkk.'],
  root: ['.....kk.....', '....kuuk....', '...kuwuuk...', '...kuuuvk...', '....kuvk....', '..kkkvvkkk..', '.kvkkuvkkvk.', 'kvk.kuvk.kvk', 'kk.kuuvvk.kk', '..kuvkkvvk..', '.kvvk..kvvk.', '.kkk....kkk.'],
  gate: ['...kkkkkk...', '..khhhhssk..', '.khkkkkkksk.', '.khkuuuvksk.', 'khkuuwuuvksk', 'khkuwwwuvksk', 'khkuuwuuvksk', 'khkuuuuvvksk', 'khkuuuuvvksk', 'khkuuuvvvksk', 'khkuuuvvvksk', 'kkkkkkkkkkkk'],
  mount: ['............', '........k.k.', '.......kmkmk', '.......kmmmk', 'k..kkkkkmkmk', 'kkkmrrrmmmmk', 'k.kmrrrmmkk.', '..kmmmmmmk..', '..kmkkkkmk..', '..kmk..kmk..', '..kkk..kkk..', '............'],
  duel: ['kk........kk', 'kwk......kwk', 'khwk....kwhk', '.khwk..kwhk.', '..khwkkwhk..', '...khwwhk...', '....kwwk....', '.k.kwhhwk.k.', '.kkmhkkhmkk.', '..kmk..kmk..', '.kmkkkkkkmk.', '.kk......kk.'],
  lock: ['....kkkk....', '...kyyyyk...', '..kyk..kyk..', '..kyk..kyk..', '.kkkkkkkkkk.', '.kyyyyyyyok.', '.kyyykkyyok.', '.kyyykkyyok.', '.kyyyykyyok.', '.kyyyyyyyok.', '.kooooooook.', '.kkkkkkkkkk.'],
  merchant: ['....kkkk....', '...kuuuvk...', '..kuuuuvvk..', '..kuwkwkvk..', '...kppppk...', '..kkmmmmkk..', '.kmmkyykmmk.', '.kmmkyykmmk.', '.kommmmmmmk.', '.kommmmmmmk.', '..kkkkkkkk..', '............'],
  beast: ['..kk....kk..', '.kgk....kgk.', '.kggkkkkggk.', '.kgggggggek.', 'kggkggggkgek', 'kggkwggkwgek', 'kgggggggggek', 'kpgggrrgggpk', '.kggyyyygek.', '..kgyrryek..', '...kkyykk...', '.....kk.....'],
  cart: ['...kkkkkk...', '..krrwwrrk..', '.krrwwwwrrk.', '.kkkkkkkkkk.', '.....kk..k..', '.kkkkkkkkkkk', '.koooooooomk', '.kmyymyymmmk', '.kmmmmmmmmk.', '.kkkkkkkkkk.', '..khk..khk..', '...k....k...'],
  star: ['.....kk.....', '.....kyk....', '....kyyk....', 'kkkkkywykkkk', 'kyyyywwyyook', '.kyywwwyook.', '..kyywyyok..', '..kyyyyook..', '.kyyokkyook.', '.kyok..kook.', '.kkk....kkk.', '............'],
  folk: ['....kkkk....', '...kmmmmk...', '..kmppppmk..', '..kpkppkpk..', '..kppppppk..', '...kkkkkk...', '..kggggeek..', '.kgggggeeek.', '.kpggggeepk.', '..kggggeek..', '...kmkkmk...', '...kkkkkk...'],
  smith: ['............', '.kkkkkkkkk..', 'khhwhhhsssk.', 'kkkhhhhsskkk', '..khhhhssssk', '...kkhhsskk.', '....khsk....', '....khsk....', '..kkhhsskk..', '..khhhhsssk.', '..kkkkkkkkk.', '............'],
  spot: ['............', '....kkkk....', '...kttttk...', '..ktwwttek..', '..ktwtttek..', '..kttttttk..', '..kttttteek.', '...ktttek...', '....kkkk....', '............', '............', '............'],
  sword: ['.........kkk', '........khwk', '.......khwhk', '......khwhk.', '.....khwhk..', '..k.khwhk...', '.kykhwhk....', '..kyyhk.....', '..kkyyk.....', '.kmkkkyk....', 'kmk...k.....', 'kk..........'],
  shield: ['.kkkkkkkkkk.', '.kbbcckbbnk.', '.kbccckbnnk.', '.kbccckbnnk.', '.kbcccknnnk.', '.kkkkkkkkkk.', '.knnnnkbbbk.', '..knnnkbbk..', '..knnnkbbk..', '...knnkbk...', '....kkkk....', '............'],
  boot: ['...kkkkk....', '...kommk....', '...kommk....', '...kommk....', '...kommk....', '..kkommkk...', '..kooommmkk.', '.kooommmmmmk', '.koommmmmmmk', '.kkkkkkkkkkk', '.khhkkkkhhsk', '.kkk....kkkk'],
  flame: ['......k.....', '.....krk....', '....krrk....', '...krrrk.k..', '..krrorkkrk.', '..krooorrrk.', '.krrooyorrk.', '.krooyyoork.', '.krooywyork.', '..krooyork..', '...krrrrk...', '....kkkk....'],
  bolt: ['......kkkk..', '.....kyyyk..', '....kywyk...', '...kywyk....', '..kywykkkk..', '.kywwyyyok..', '.kkkkywyok..', '....kywok...', '...kywok....', '...kyok.....', '..kyok......', '..kkk.......'],
  game: ['............', '...kkkkkk...', '..krrwwrrk..', '.krrwwwwrrk.', 'krrrwwwwrrrk', 'kwwwkkkkwwwk', '.kkkppppkkk.', '..kpkppkpk..', '..kppkkppk..', '..kkppppkk..', '...kkkkkk...', '............'],
  bowl: ['...w..w.....', '....w..w....', '...w..w.....', '............', 'kkkkkkkkkkkk', 'kooyoooyoook', 'kkkkkkkkkkkk', 'kmmmmmmmmmmk', '.kmmmmmmmmk.', '..kmmmmmmk..', '...kkkkkk...', '............'],
} as const;
export type Glyph = keyof typeof DRAWN;

const made = new Map<Glyph, HTMLCanvasElement>();
export function glyph(name: Glyph): HTMLCanvasElement {
  let c = made.get(name);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 12;
  const g = c.getContext('2d')!;
  DRAWN[name].forEach((row, y) => [...row].forEach((ch, x) => { if (INK[ch]) { g.fillStyle = INK[ch]; g.fillRect(x, y, 1, 1); } }));
  made.set(name, c);
  return c;
}
const urls = new Map<Glyph, string>();
export function glyphUrl(name: Glyph): string {
  let u = urls.get(name);
  if (!u) urls.set(name, (u = glyph(name).toDataURL()));
  return u;
}
