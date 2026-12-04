// Zeg het, print het: een eenvoudige Nederlandse woordlezer (geen AI, geen internet).
// Eigen code. Het idee (woorden -> object + kenmerken -> parametrische vorm, en laten zien hoe
// de woorden gelezen zijn) komt van saymake (github.com/kinglet-dev/saymake, MIT).

// ---------- objecten ----------
// fam: vat (gedraaide vorm), bak (voetafdruk met wand en bodem), plat (snijvorm, SVG)
export const OBJECTS = {
  vaas:        { fam: 'vat', naam: 'Vaas', p: { H: 160, D: 80, foot: 0.75, bulge: 0.25, neck: 0.3, curve: 1, wall: 1.6, floor: 2 } },
  knopvaas:    { fam: 'vat', naam: 'Knopvaasje', p: { H: 110, D: 50, foot: 0.9, bulge: 0.45, neck: 0.55, curve: 1, wall: 1.6, floor: 2 } },
  fles:        { fam: 'vat', naam: 'Fles', p: { H: 180, D: 70, foot: 1, bulge: 0.1, neck: 0.65, curve: 1, wall: 1.6, floor: 2 } },
  beker:       { fam: 'vat', naam: 'Beker', p: { H: 100, D: 80, foot: 0.85, bulge: 0, neck: 0, curve: 1, wall: 2, floor: 2.4 } },
  mok:         { fam: 'vat', naam: 'Mok', p: { H: 95, D: 82, foot: 0.95, bulge: 0, neck: 0, curve: 1, wall: 2.4, floor: 2.4, handle: true } },
  kopje:       { fam: 'vat', naam: 'Kopje', p: { H: 65, D: 85, foot: 0.6, bulge: 0, neck: 0, curve: 0.7, wall: 2, floor: 2.4, handle: true } },
  kom:         { fam: 'vat', naam: 'Kom', p: { H: 70, D: 140, foot: 0.5, bulge: 0, neck: 0, curve: 0.6, wall: 2, floor: 2.4 } },
  schaal:      { fam: 'vat', naam: 'Schaal', p: { H: 50, D: 180, foot: 0.65, bulge: 0, neck: 0, curve: 0.8, wall: 2, floor: 2.4 } },
  schaaltje:   { fam: 'vat', naam: 'Schaaltje', p: { H: 35, D: 110, foot: 0.65, bulge: 0, neck: 0, curve: 0.75, wall: 1.8, floor: 2 } },
  plantenpot:  { fam: 'vat', naam: 'Plantenpot', p: { H: 100, D: 110, foot: 0.75, bulge: 0, neck: 0, curve: 1, wall: 2.4, floor: 3 } },
  potje:       { fam: 'vat', naam: 'Potje', p: { H: 70, D: 70, foot: 1, bulge: 0, neck: 0, curve: 1, wall: 2, floor: 2 } },
  pennenbak:   { fam: 'vat', naam: 'Pennenbak', p: { H: 100, D: 75, foot: 1, bulge: 0, neck: 0, curve: 1, wall: 2, floor: 2.4 } },
  waxine:      { fam: 'vat', naam: 'Waxinelichthouder', p: { H: 35, D: 70, foot: 1, bulge: 0, neck: 0.1, curve: 1, wall: 2, floor: 3, pocket: 'waxine' } },
  kandelaar:   { fam: 'vat', naam: 'Kandelaar', p: { H: 60, D: 60, foot: 1.2, bulge: 0, neck: 0.45, curve: 1, wall: 2, floor: 3, pocket: 'kaars' } },
  bakje:       { fam: 'bak', naam: 'Bakje', p: { W: 100, L: 70, H: 30, corner: 8, wall: 1.8, floor: 1.6, outline: 'rechthoek' } },
  dienblad:    { fam: 'bak', naam: 'Dienblad', p: { W: 240, L: 160, H: 25, corner: 14, wall: 2.4, floor: 2.4, outline: 'rechthoek' } },
  doosje:      { fam: 'bak', naam: 'Doosje', p: { W: 70, L: 70, H: 40, corner: 6, wall: 1.8, floor: 1.6, outline: 'rechthoek', lid: true } },
  onderzetter: { fam: 'plat', naam: 'Onderzetter', p: { W: 100, T: 3, outline: 'rond', hole: false, border: true } },
  label:       { fam: 'plat', naam: 'Label', p: { W: 80, L: 35, T: 2, corner: 6, outline: 'rechthoek', hole: true, border: true } },
  hanger:      { fam: 'plat', naam: 'Hanger', p: { W: 70, T: 3, outline: 'ster', points: 5, hole: true, border: true } },
  boekenlegger:{ fam: 'plat', naam: 'Boekenlegger', p: { W: 40, L: 150, T: 1.6, corner: 6, outline: 'rechthoek', hole: true, border: false } },
};

// woord -> object (ook verkleinwoorden en meervoud)
const OBJ_WORDS = {
  vaas: ['vaas', 'vazen', 'bloemenvaas', 'vaasje', 'vaasjes'],
  knopvaas: ['knopvaas', 'knopvaasje', 'solifleur', 'budvaas'],
  fles: ['fles', 'flesje', 'karaf'],
  beker: ['beker', 'bekertje', 'drinkbeker', 'glas', 'tandenborstelbeker'],
  mok: ['mok', 'mokje', 'koffiemok', 'theemok'],
  kopje: ['kopje', 'kop', 'theekop', 'theekopje', 'koffiekopje'],
  kom: ['kom', 'kommetje', 'soepkom', 'muslikom', 'mueslikom'],
  schaal: ['schaal', 'fruitschaal', 'saladeschaal', 'serveerschaal'],
  schaaltje: ['schaaltje', 'schaaltjes', 'sieradenschaaltje', 'snoepschaaltje', 'ringschaaltje'],
  plantenpot: ['plantenpot', 'bloempot', 'pot', 'cactuspot', 'cactuspotje', 'plantenpotje', 'bloempotje', 'orchideepot', 'vetplantpotje', 'kruidenpot'],
  potje: ['potje', 'pot met deksel', 'voorraadpot', 'snoeppot', 'koekjespot', 'blik'],
  pennenbak: ['pennenbak', 'pennenhouder', 'pennenpot', 'kwastenpot', 'penhouder'],
  waxine: ['waxinelichthouder', 'waxinelichtjeshouder', 'theelichthouder', 'waxinehouder', 'waxinelichtje', 'theelichtje', 'kaarsenhouder', 'kaarshouder', 'lichthouder', 'windlicht'],
  kandelaar: ['kandelaar', 'kandelaartje', 'dinerkaarshouder', 'kaarsenstandaard'],
  bakje: ['bakje', 'bak', 'bakjes', 'cadeaubakje', 'sieradenbakje', 'sleutelbakje', 'opbergbakje', 'organizer', 'tray', 'vakjesbak'],
  dienblad: ['dienblad', 'blad', 'serveerblad'],
  doosje: ['doosje', 'doos', 'cadeaudoosje', 'cadeaudoos', 'giftbox', 'sieradendoosje', 'kistje'],
  onderzetter: ['onderzetter', 'onderzetters', 'onderzettertje', 'coaster', 'tegel', 'tegeltje', 'pannenlap'],
  label: ['label', 'labeltje', 'naamlabel', 'cadeaulabel', 'kaartje', 'naambordje', 'bordje', 'tag', 'sleutellabel'],
  hanger: ['hanger', 'hangertje', 'kersthanger', 'boomhanger', 'ornament', 'kerstbal', 'sleutelhanger'],
  boekenlegger: ['boekenlegger', 'bladwijzer'],
};
// woorden die een object kiezen én meteen een kenmerk zetten
const OBJ_EXTRA = {
  cadeaubakje: { lid: true, H: 35 }, cadeaudoosje: { lid: true }, cadeaudoos: { lid: true }, giftbox: { lid: true }, sieradendoosje: { lid: true },
  potje: {}, 'pot met deksel': { lid: true }, voorraadpot: { lid: true }, snoeppot: { lid: true }, koekjespot: { lid: true }, blik: { lid: true },
  kersthanger: { outline: 'ster', points: 5 }, kerstbal: { outline: 'rond' }, sleutelhanger: { outline: 'rond', W: 45 },
  cactuspotje: { H: 60, D: 65, drain: true }, vetplantpotje: { H: 55, D: 60, drain: true }, orchideepot: { drain: true, footring: true },
  sieradenbakje: { W: 90, L: 90, H: 22 }, sleutelbakje: { W: 140, L: 90, H: 22 }, vakjesbak: { div: 3 },
  knopvaasje: { H: 90 }, mokje: { H: 80, D: 72 }, tegeltje: { outline: 'vierkant' }, tegel: { outline: 'vierkant' },
  windlicht: { H: 80, D: 85 },
};

// kenmerken (woord -> wat het doet). Vormen van de doorsnede:
// rond | veelhoek | ster | groeven | bloem | hart | rechthoek | vierkant
const FEAT = [
  { w: ['gegroefd', 'gegroefde', 'groeven', 'groefjes', 'geribbeld', 'geribbelde', 'ribbels', 'ribbel', 'geplooid', 'geplooide', 'plooien', 'gecanneleerd', 'gecanneleerde', 'cannelures', 'streepjes'], set: { shape: 'groeven' }, l: 'gegroefd' },
  { w: ['golvend', 'golvende', 'golf', 'golven', 'bloem', 'bloemvorm', 'bloemvormig', 'bloemvormige', 'bloemetje', 'bloemblad', 'bloemblaadjes', 'geschulpt', 'geschulpte', 'schelpvorm'], set: { shape: 'bloem' }, l: 'bloemvorm' },
  { w: ['ster', 'sterren', 'stervormig', 'stervormige', 'sterretje', 'sterretjes', 'kerstster', 'stervaas', 'stervaasje'], set: { shape: 'ster' }, l: 'stervorm' },
  { w: ['hart', 'hartje', 'hartvorm', 'hartvormig', 'hartvormige', 'harten', 'hartjes', 'valentijn'], set: { shape: 'hart' }, l: 'hartvorm' },
  { w: ['veelhoek', 'veelhoekig', 'veelhoekige', 'hoekig', 'hoekige', 'facet', 'facetten', 'gefacetteerd', 'gefacetteerde', 'kanten', 'zijden', 'hoeken', 'zijkanten'], set: { shape: 'veelhoek' }, l: 'veelhoekig' },
  { w: ['rond', 'ronde', 'cirkel', 'cirkelvormig', 'cirkelvormige'], set: { shape: 'rond' }, l: 'rond' },
  { w: ['rechthoek', 'rechthoekig', 'rechthoekige', 'langwerpig', 'langwerpige'], set: { shape: 'rechthoek' }, l: 'rechthoekig' },
  { w: ['vierkant', 'vierkante', 'kubus'], set: { shape: 'vierkant' }, l: 'vierkant' },
  { w: ['gedraaid', 'gedraaide', 'spiraal', 'spiraalvormig', 'gedraaid', 'twist', 'getwist', 'getwiste', 'wervel', 'draaiend', 'draaiende'], set: { twist: 60 }, l: 'gedraaid' },
  { w: ['schuin', 'schuine', 'schuinerand', 'afgeschuind', 'schuingesneden', 'scheefgesneden'], set: { slant: 20 }, l: 'schuine rand' },
  { w: ['scheef', 'scheve', 'leunend', 'leunende', 'hellend', 'hellende', 'pisa'], set: { lean: 8 }, l: 'scheef (leunend)' },
  { w: ['afvoer', 'afvoergat', 'afvoergaten', 'afvoergaatje', 'drainage', 'waterafvoer', 'gat', 'gaatje', 'gaatjes'], set: { drain: true }, l: 'met afvoer', only: ['vat'] },
  { w: ['ophanggat', 'ophanggaatje', 'ophangen', 'lusje', 'oogje', 'touwtje', 'lint', 'gat', 'gaatje'], set: { hole: true }, l: 'met ophanggat', only: ['plat'] },
  { w: ['voetje', 'voet', 'voetring', 'standring', 'standvoet', 'opstaande', 'verhoogd', 'verhoogde', 'pootjes'], set: { footring: true }, l: 'met voetring', only: ['vat'] },
  { w: ['oor', 'oortje', 'handvat', 'handvatten', 'hengsel', 'hengseltje', 'handgreep', 'greep', 'oren'], set: { handle: true }, l: 'met oor', only: ['vat'] },
  { w: ['zonder oor', 'zonderoor'], set: { handle: false }, l: 'zonder oor', only: ['vat'] },
  { w: ['deksel', 'dekseltje', 'deksels', 'klepje', 'dicht', 'afsluitbaar'], set: { lid: true }, l: 'met deksel', only: ['vat', 'bak'] },
  { w: ['vakken', 'vakjes', 'vak', 'vakje', 'compartimenten', 'verdeling', 'verdeeld', 'verdeelde', 'tussenschotten', 'schotjes'], set: { div: 2 }, l: 'met vakken', only: ['bak'] },
  { w: ['buik', 'buikig', 'buikige', 'bol', 'bolle', 'bolvormig', 'rondbuikig', 'bauchig'], set: { bulge: 0.45 }, l: 'bol' },
  { w: ['hals', 'flessenhals', 'smallehals', 'nauwe', 'nauw'], set: { neck: 0.5 }, l: 'met hals' },
  { w: ['recht', 'rechte', 'cilinder', 'cilindervormig', 'cilindrisch', 'cilindrische', 'buis'], set: { bulge: 0, neck: 0, foot: 1, curve: 1 }, l: 'recht' },
  { w: ['taps', 'tapse', 'tapstoelopend', 'tapsetoelopend', 'kegel', 'kegelvormig', 'kegelvormige', 'conisch', 'conische', 'trechter'], set: { foot: 0.6, bulge: 0, neck: 0 }, l: 'taps' },
  { w: ['kerstboom', 'kerstboompje', 'dennenboom', 'boompje', 'piramide'], set: { foot: 2.6, D: 45, bulge: 0, neck: 0, shape: 'ster', points: 8, starDepth: 0.72, twist: 40 }, l: 'kerstboomvorm', only: ['vat'] },
  { w: ['dikke', 'dik', 'stevig', 'stevige', 'sterk', 'sterke'], set: { thick: 1.6 }, l: 'dikke wand' },
  { w: ['dunne', 'dun', 'fijn', 'fijne', 'licht', 'lichte'], set: { thick: 0.7 }, l: 'dunne wand' },
  { w: ['rand', 'randje', 'kader', 'omlijsting'], set: { border: true }, l: 'met rand', only: ['plat'] },
  { w: ['afgerond', 'afgeronde', 'ronde hoeken', 'zacht', 'zachte'], set: { corner: 12 }, l: 'afgeronde hoeken', only: ['bak', 'plat'] },
  { w: ['scherp', 'scherpe', 'strak', 'strakke'], set: { corner: 1 }, l: 'scherpe hoeken', only: ['bak', 'plat'] },
];
const SIZE_WORDS = [
  { w: ['hoog', 'hoge', 'lang', 'lange', 'groot hoog', 'rijzig', 'slank hoog'], k: { H: 1.4 }, l: 'hoog' },
  { w: ['laag', 'lage', 'plat', 'platte', 'ondiep', 'ondiepe'], k: { H: 0.6 }, l: 'laag' },
  { w: ['breed', 'brede', 'wijd', 'wijde', 'dik', 'dikke'], k: { D: 1.3 }, l: 'breed', notIf: 'thick' },
  { w: ['smal', 'smalle', 'slank', 'slanke', 'dun'], k: { D: 0.75 }, l: 'smal', notIf: 'thick' },
  { w: ['klein', 'kleine', 'mini', 'minie', 'piepklein', 'piepkleine', 'kleintje'], k: { H: 0.7, D: 0.7 }, l: 'klein' },
  { w: ['groot', 'grote', 'xl', 'flink', 'flinke', 'reuze', 'enorme'], k: { H: 1.35, D: 1.35 }, l: 'groot' },
];
// woorden die wel herkend worden maar (nog) niet kunnen
const NOT_YET = {
  'tekst/letters': ['tekst', 'naam', 'letters', 'letter', 'woord', 'opschrift', 'graveren', 'gegraveerd', 'initialen'],
  'kleur/materiaal': ['rood', 'rode', 'groen', 'groene', 'blauw', 'blauwe', 'geel', 'gele', 'wit', 'witte', 'zwart', 'zwarte', 'goud', 'gouden', 'zilver', 'zilveren', 'roze', 'paars', 'paarse', 'oranje', 'hout', 'houten', 'glazen', 'keramiek', 'pla', 'petg', 'tpu', 'kleur', 'kleuren', 'kleurtje', 'transparant'],
  'schroefdraad/scharnier': ['schroefdraad', 'draad', 'scharnier', 'scharnieren', 'klik', 'klikdeksel', 'magneet', 'magneten'],
  'tuit/steel/pootjes': ['tuit', 'schenktuit', 'steel', 'steeltje', 'poten'],
  'patroon/textuur': ['textuur', 'patroon', 'stippen', 'gestippeld', 'ruitjes', 'geruit', 'voronoi', 'gaatjespatroon', 'honingraat', 'reliëf', 'relief'],
};
const STOP = new Set(['een', 'de', 'het', 'met', 'van', 'en', 'voor', 'in', 'op', 'die', 'dat', 'heel', 'erg', 'mooi', 'mooie', 'leuk', 'leuke', 'leuks', 'gezellig', 'gezellige', 'kerst', 'kerstmis', 'kerstcadeau', 'cadeau', 'cadeautje', 'als', 'om', 'te', 'ik', 'wil', 'graag', 'maak', 'maken', 'print', 'printen', 'mij', 'me', 'er', 'aan', 'bij', 'zo', 'iets', 'wat', 'of', 'ongeveer', 'circa', 'zon', 'bijna', 'echt', 'nieuwe', 'nieuw', 'simpel', 'simpele', 'eenvoudig', 'eenvoudige', 'kerstige', 'kerstig', 'feestelijk', 'feestelijke', 'tafel', 'thuis', 'oma', 'opa', 'mama', 'papa', 'vriend', 'vriendin', 'juf', 'meester', 'per', 'stuks', 'stuk', 'x', 'bij', 'tot', 'tussen', 'ook', 'nog', 'plus', 'extra', 'precies', 'formaat', 'maat', 'diameter', 'doorsnede', 'hoogte', 'breedte', 'lengte', 'diepte', 'bladen', 'blaadjes', 'graden', 'mm', 'cm', 'millimeter', 'centimeter', 'inch']);
const NUMWORD = { een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, twintig: 20, dertig: 30, veertig: 40, vijftig: 50, half: 0.5 };
const HOEKIG = { drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, twaalf: 12 };

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? d[i - 2][j - 2] + 1 : 99);
  return d[a.length][b.length];
}
// alle bekende woorden (voor tikfouten)
const VOCAB = new Map();
for (const [k, ws] of Object.entries(OBJ_WORDS)) for (const w of ws) if (!w.includes(' ')) VOCAB.set(w, 'obj');
for (const f of FEAT) for (const w of f.w) if (!w.includes(' ')) VOCAB.set(w, 'feat');
for (const s of SIZE_WORDS) for (const w of s.w) if (!w.includes(' ')) VOCAB.set(w, 'size');
for (const ws of Object.values(NOT_YET)) for (const w of ws) VOCAB.set(w, 'notyet');
function fuzzy(w) {
  if (VOCAB.has(w)) return { w, typo: false };
  if (w.length < 5) return null;
  const max = w.length >= 8 ? 2 : 1; let best = null, bd = 9, tie = false;
  for (const v of VOCAB.keys()) { if (Math.abs(v.length - w.length) > max) continue; const d = lev(w, v); if (d < bd) { bd = d; best = v; tie = false; } else if (d === bd && v !== best) tie = true; }
  if (bd <= max && !tie) return { w: best, typo: true };
  if (bd <= max && tie) return { ambiguous: true };
  return null;
}
// samengestelde woorden: 'sterrenvaasje' -> ster + vaas
function compound(w) {
  const objs = []; for (const [k, ws] of Object.entries(OBJ_WORDS)) for (const x of ws) if (x.length >= 3 && !x.includes(' ') && w.endsWith(x) && w.length > x.length + 2) objs.push([k, x]);
  if (!objs.length) return null; objs.sort((a, b) => b[1].length - a[1].length); const [k, x] = objs[0]; const raw = w.slice(0, w.length - x.length);
  const cands = [raw, raw.replace(/en$/, ''), raw.replace(/s$/, ''), raw.replace(/e$/, ''), raw.replace(/jes$/, 'je'), raw.replace(/rren$/, 'r')];
  const head = cands.find((c) => VOCAB.has(c)) || raw;
  return { obj: k, objWord: x, head };
}

// ---------- lezen ----------
// geeft: { obj, set: {...parameters}, read: [{t, l, kind}], unknown: [], unused: [], notyet: [], typos: [] }
export function parse(text) {
  const R = { obj: null, set: {}, read: [], unknown: [], unused: [], notyet: [], typos: [], scale: {} };
  let s = ' ' + norm(text).replace(/[,;!?()]/g, ' ').replace(/ø\s*/g, ' diameter ').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\s*(cm|mm|centimeter|millimeter|inch|in|")\b/g, '$1 $2').replace(/(\d)\s*x\s*(\d)/g, '$1 x $2').replace(/-/g, ' ') + ' ';
  s = s.replace(/\bzonder oor\b/g, ' zonderoor ').replace(/\bpot met deksel\b/g, ' potje deksel ').replace(/\bronde hoeken\b/g, ' afgeronde ').replace(/\bschuine rand\b/g, ' schuin ');
  // n-hoekig / zeshoekig / 8 hoekig
  s = s.replace(/\b(\d+)\s*hoekig(e)?\b/g, ' $1 kanten ').replace(/\b(drie|vier|vijf|zes|zeven|acht|negen|tien|twaalf)hoekig(e)?\b/g, (m, n) => ` ${HOEKIG[n]} kanten `)
       .replace(/\b(\d+)\s*puntig(e)?\b/g, ' $1 punten ').replace(/\b(vijf|zes|zeven|acht)puntig(e)?\b/g, (m, n) => ` ${HOEKIG[n]} punten `)
       .replace(/\b(\d+)\s*kantig(e)?\b/g, ' $1 kanten ').replace(/\b(zes|acht)kantig(e)?\b/g, (m, n) => ` ${HOEKIG[n]} kanten `)
       .replace(/\bzeshoek\b/g, ' 6 kanten ').replace(/\bachthoek\b/g, ' 8 kanten ').replace(/\bvijfhoek\b/g, ' 5 kanten ').replace(/\bdriehoek(ig|ige)?\b/g, ' 3 kanten ');
  let toks = s.trim().split(/\s+/).filter(Boolean);
  toks = toks.map((t) => (NUMWORD[t] !== undefined && t !== 'een' ? String(NUMWORD[t]) : t));
  const used = new Array(toks.length).fill(false);
  const isNum = (t) => /^\d+(\.\d+)?$/.test(t);
  const say = (t, l, kind) => R.read.push({ t, l, kind });

  // 1. object (eerste herkende objectwoord wint; 'potje met deksel' etc.)
  const objAt = [];
  toks.forEach((t, i) => {
    for (const [k, ws] of Object.entries(OBJ_WORDS)) if (ws.includes(t)) objAt.push({ i, k, t });
  });
  if (!objAt.length) toks.forEach((t, i) => { const c = compound(t); if (c) objAt.push({ i, k: c.obj, t, head: c.head }); });
  if (!objAt.length) toks.forEach((t, i) => { if (isNum(t) || STOP.has(t)) return; const f = fuzzy(t); if (f && !f.ambiguous && VOCAB.get(f.w) === 'obj') { for (const [k, ws] of Object.entries(OBJ_WORDS)) if (ws.includes(f.w)) { objAt.push({ i, k, t: f.w }); R.typos.push([t, f.w]); } } });
  // voorrang: een 'echt' object boven een algemeen woord (pot, bak, blad, kop, glas)
  const weak = new Set(['pot', 'bak', 'blad', 'kop', 'glas', 'tegel', 'doos', 'kaartje']);
  objAt.sort((a, b) => (weak.has(a.t) - weak.has(b.t)) || a.i - b.i);
  // 'pot met deksel' -> potje
  if (objAt.length) {
    const o = objAt[0]; R.obj = o.k; used[o.i] = true;
    for (const x of objAt) if (x.k === o.k) used[x.i] = true;
    say(toks[o.i], OBJECTS[o.k].naam, 'obj');
    if (OBJ_EXTRA[o.t]) Object.assign(R.set, OBJ_EXTRA[o.t]);
    if (o.head) { // sterrenvaasje -> 'ster' als kenmerk
      toks.push(o.head); used.push(false);
    }
    for (const x of objAt.slice(1)) if (x.k !== o.k && !used[x.i]) { R.unused.push(x.t + ' (ik maak één ding tegelijk)'); used[x.i] = true; }
  } else { R.obj = 'vaas'; R.guessed = true; }
  const fam = OBJECTS[R.obj].fam;

  // 2. getallen met eenheid en maatwoorden
  const unitMM = (u) => (u === 'cm' || u === 'centimeter' ? 10 : u === 'inch' || u === 'in' || u === '"' ? 25.4 : u === 'mm' || u === 'millimeter' ? 1 : null);
  const DIMW = { H: ['hoog', 'hoge', 'hoogte', 'lang', 'lange', 'groot'], D: ['breed', 'brede', 'breedte', 'doorsnede', 'diameter', 'wijd', 'wijde', 'rond', 'dik'], L: ['diep', 'diepte', 'lengte'], wall: ['wand', 'wanden', 'wanddikte'], T: ['dik', 'dikte'] };
  const dimOf = (i) => { // kijk naar woorden vlak voor of na het getal
    for (const j of [i + 2, i + 1, i - 1, i - 2, i + 3, i - 3]) { const t = toks[j]; if (!t) continue; for (const [d, ws] of Object.entries(DIMW)) if (ws.includes(t)) return { d, j }; }
    return null;
  };
  const sizes = [];
  for (let i = 0; i < toks.length; i++) {
    if (!isNum(toks[i]) || used[i]) continue;
    const v = parseFloat(toks[i]); const nx = toks[i + 1];
    // tellingen
    const countW = { kanten: 'sides', zijden: 'sides', hoeken: 'sides', zijkanten: 'sides', facetten: 'sides', punten: 'points', groeven: 'flutes', ribbels: 'flutes', plooien: 'flutes', groefjes: 'flutes', bladen: 'petals', blaadjes: 'petals', bloembladen: 'petals', golven: 'petals', vakken: 'div', vakjes: 'div', graden: 'deg' };
    if (countW[nx]) {
      const c = countW[nx]; used[i] = used[i + 1] = true;
      if (c === 'deg') { // '20 graden gedraaid' / '15 graden schuin' / 'scheef 10 graden'
        const near = toks.slice(Math.max(0, i - 2), i + 4).join(' ');
        if (/gedraaid|spiraal|twist|draai/.test(near)) { R.set.twist = v; R.set.twistSet = true; say(`${v} graden`, `draaiing ${v}°`, 'num'); }
        else if (/scheef|leun|hell/.test(near)) { R.set.lean = v; say(`${v} graden`, `scheef ${v}°`, 'num'); }
        else if (/schuin/.test(near)) { R.set.slant = v; say(`${v} graden`, `schuine rand ${v}°`, 'num'); }
        else R.unused.push(`${v} graden (waarvan?)`);
        continue;
      }
      const n = Math.round(v);
      if (c === 'sides') { R.set.sides = n; if (!R.set.shape || R.set.shape === 'rond') R.set.shape = n === 4 && fam !== 'vat' ? 'vierkant' : 'veelhoek'; say(`${toks[i]} ${nx}`, `${n} kanten`, 'num'); }
      if (c === 'points') { R.set.points = n; R.set.shape = 'ster'; say(`${toks[i]} ${nx}`, `${n} punten`, 'num'); }
      if (c === 'flutes') { R.set.flutes = n; R.set.shape = 'groeven'; say(`${toks[i]} ${nx}`, `${n} groeven`, 'num'); }
      if (c === 'petals') { R.set.petals = n; R.set.shape = 'bloem'; say(`${toks[i]} ${nx}`, `${n} bloembladen`, 'num'); }
      if (c === 'div') { if (fam === 'bak') { R.set.div = n; say(`${toks[i]} ${nx}`, `${n} vakken`, 'num'); } else R.unused.push(`${toks[i]} ${nx} (alleen bij bakjes)`); }
      continue;
    }
    // A x B (x C) cm
    if (toks[i + 1] === 'x' && isNum(toks[i + 2])) {
      const vals = [v, parseFloat(toks[i + 2])]; let k = i + 3; used[i] = used[i + 1] = used[i + 2] = true;
      if (toks[k] === 'x' && isNum(toks[k + 1])) { vals.push(parseFloat(toks[k + 1])); used[k] = used[k + 1] = true; k += 2; }
      const u = unitMM(toks[k]) || 10; if (unitMM(toks[k])) used[k] = true; // zonder eenheid: cm
      sizes.push({ multi: vals.map((x) => x * u), txt: toks.slice(i, k + 1).join(' ') });
      continue;
    }
    let u = unitMM(nx); let span = 2;
    if (!u) { // getal zonder eenheid: '20 hoog' -> cm als het klein is
      const dd = dimOf(i); if (!dd) { R.unused.push(toks[i] + ' (waarvan?)'); used[i] = true; continue; }
      u = v <= 40 ? 10 : 1; span = 1;
    }
    used[i] = true; if (span === 2) used[i + 1] = true;
    const dd = dimOf(i); if (dd) used[dd.j] = true;
    sizes.push({ v: v * u, d: dd ? dd.d : null, txt: toks.slice(i, i + span).join(' ') + (dd ? ' ' + toks[dd.j] : '') });
  }
  const mainDim = fam === 'plat' ? 'W' : fam === 'bak' ? 'W' : (['schaal', 'schaaltje', 'kom'].includes(R.obj) ? 'D' : 'H');
  let firstFree = true;
  for (const z of sizes) {
    if (z.multi) {
      const [a, b, c] = z.multi;
      if (fam === 'vat') { R.set.D = a; R.set.H = b; say(z.txt, `doorsnede ${fmt(a)} mm, hoogte ${fmt(b)} mm`, 'num'); }
      else { R.set.W = a; R.set.L = b; if (c) R.set[fam === 'plat' ? 'T' : 'H'] = c; say(z.txt, `${fmt(a)} × ${fmt(b)}${c ? ' × ' + fmt(c) : ''} mm`, 'num'); if (fam === 'plat' && !R.set.shape) R.set.shape = 'rechthoek'; }
      continue;
    }
    let d = z.d;
    if (d === 'wall') { R.set.wall = z.v; say(z.txt, `wand ${fmt(z.v)} mm`, 'num'); continue; }
    if (fam === 'plat') { if (d === 'T' || (d === 'H' && z.v < 10)) { R.set.T = z.v; say(z.txt, `dikte ${fmt(z.v)} mm`, 'num'); continue; } if (d === 'H' || d === 'L') { R.set.L = z.v; say(z.txt, `hoogte ${fmt(z.v)} mm`, 'num'); continue; } R.set.W = z.v; say(z.txt, `breedte ${fmt(z.v)} mm`, 'num'); continue; }
    if (fam === 'bak') { if (d === 'H' && toks.includes('hoog')) { R.set.H = z.v; say(z.txt, `hoogte ${fmt(z.v)} mm`, 'num'); continue; } if (d === 'L') { R.set.H = z.v; say(z.txt, `diepte ${fmt(z.v)} mm`, 'num'); continue; } if (d === 'H') { R.set.L = z.v; say(z.txt, `lengte ${fmt(z.v)} mm`, 'num'); continue; } }
    if (d === 'T') d = 'D';
    if (!d) d = firstFree ? mainDim : (mainDim === 'H' ? 'D' : 'H');
    firstFree = false;
    if (fam === 'bak' && d === 'D') d = 'W';
    if (d === 'L' && fam === 'vat') d = 'H';
    R.set[d] = z.v; say(z.txt, `${{ H: 'hoogte', D: 'doorsnede', W: 'breedte', L: 'lengte' }[d]} ${fmt(z.v)} mm`, 'num');
  }

  // 3. kenmerken en maatwoorden
  const has = (t) => R.set[t] !== undefined;
  for (let i = 0; i < toks.length; i++) {
    if (used[i]) continue; let t = toks[i];
    if (isNum(t)) { R.unused.push(t + ' (waarvan?)'); used[i] = true; continue; }
    if (STOP.has(t) || t.length < 2) { used[i] = true; continue; }
    let hit = false;
    const tryWord = (w) => {
      for (const f of FEAT) if (f.w.includes(w)) {
        if (f.only && !f.only.includes(fam)) { if (!(f.w.includes(w) && FEAT.some((g) => g !== f && g.w.includes(w) && (!g.only || g.only.includes(fam))))) R.unused.push(`${t} (niet bij een ${OBJECTS[R.obj].naam.toLowerCase()})`); continue; }
        for (const [k, v] of Object.entries(f.set)) if (k === 'shape' && R.set.shape && R.set.shape !== 'rond' && v !== R.set.shape && ['veelhoek'].includes(v)) { /* '8 kanten' bij ster */ } else if (!(k in R.set) || k === 'shape' || typeof v === 'boolean') R.set[k] = v;
        say(t, f.l, 'feat'); return true;
      }
      for (const z of SIZE_WORDS) if (z.w.includes(w)) {
        if (z.notIf && R.read.some((r) => r.l === 'dikke wand' || r.l === 'dunne wand')) { return true; }
        for (const [k, f] of Object.entries(z.k)) R.scale[k] = (R.scale[k] || 1) * f; say(t, z.l, 'size'); return true;
      }
      for (const [cat, ws] of Object.entries(NOT_YET)) if (ws.includes(w)) { R.notyet.push(`${t} (${cat})`); return true; }
      return false;
    };
    hit = tryWord(t);
    if (!hit) { const f = fuzzy(t); if (f && f.ambiguous) { R.unknown.push(t + ' (tikfout? meerdere woorden mogelijk)'); used[i] = true; continue; } if (f) { hit = tryWord(f.w); if (hit) R.typos.push([t, f.w]); } }
    if (!hit) R.unknown.push(t);
    used[i] = true;
  }
  // 'dik'/'dun' bij een plat ding = dikte
  if (R.set.thick && fam === 'plat') { R.set.T = (OBJECTS[R.obj].p.T || 3) * R.set.thick; delete R.set.thick; }
  return R;
}
const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString('nl-NL');

// parameters voor de vorm: object-standaard + gelezen woorden + maatwoorden
export function paramsFrom(R) {
  const O = OBJECTS[R.obj]; const p = { obj: R.obj, fam: O.fam, ...defaultsFor(O.fam), ...O.p };
  const set = { ...R.set };
  if (set.thick) { p.wall = Math.max(0.8, p.wall * set.thick); if (p.floor) p.floor = Math.max(1, p.floor * set.thick); delete set.thick; }
  for (const [k, f] of Object.entries(R.scale)) {
    if (set[k] !== undefined) continue; // een getal wint van 'hoog'
    if (O.fam === 'vat') { if (k === 'H') p.H *= f; if (k === 'D') p.D *= f; }
    else if (O.fam === 'bak') { if (k === 'H') p.H *= f; if (k === 'D') { p.W *= f; p.L *= f; } }
    else { if (k === 'D' || k === 'H') { p.W *= Math.sqrt(f); if (p.L) p.L *= Math.sqrt(f); } }
  }
  if (O.fam === 'vat' && set.D === undefined && R.scale.H && !R.scale.D && set.H === undefined) p.D *= 1 / Math.sqrt(R.scale.H) ** 0.5; // hoge vaas wordt iets slanker
  Object.assign(p, set);
  if (O.fam !== 'vat' && p.D && !set.W) { if (set.D !== undefined) { p.W = set.D; if (p.outline !== 'rechthoek' || p.fam === 'plat') p.L = set.D; } }
  if (p.shape) { if (O.fam === 'vat') p.section = p.shape; else p.outline = p.shape; }
  delete p.shape;
  if (O.fam === 'vat' && ['hart', 'rechthoek'].includes(p.section)) p.section = 'rond';
  if (O.fam === 'vat' && p.section === 'vierkant') { p.section = 'veelhoek'; p.sides = 4; }
  if (p.pocket && p.section === undefined) p.section = 'rond';
  if (O.fam === 'bak' && p.outline === 'vierkant') { p.L = p.W; }
  if (O.fam === 'bak' && p.outline === 'rechthoek' && set.W && !set.L && !R.read.some((r) => /×/.test(r.l))) p.L = Math.round(p.W * 0.7);
  if (O.fam === 'plat' && (p.outline === 'rond' || p.outline === 'ster' || p.outline === 'bloem' || p.outline === 'hart' || p.outline === 'veelhoek' || p.outline === 'vierkant')) p.L = p.W;
  // waxine-/kaarsgat: maak de vorm breed genoeg (tenzij je zelf een maat gaf)
  if (p.pocket && set.D === undefined) { const r = p.pocket === 'waxine' ? 20.4 : 11.4; const f = minSection(p) * (1 - (p.neck || 0) * 0.5); const need = 2 * (r + 3.2) / f; if (p.D < need) p.D = Math.ceil(need / 2) * 2; }
  // 'gedraaid' zonder getal: niet zo ver dat de punten gaan overhangen
  if (O.fam === 'vat' && p.twist && !p.twistSet) { const max = 0.75 * p.H / (p.D / 2 * Math.max(1, p.foot)) * 180 / Math.PI; p.twist = Math.round(Math.min(p.twist, max) / 5) * 5; }
  delete p.twistSet;
  if (p.slant && p.lid) { p.lid = false; R.unused.push('deksel (gaat niet samen met een schuine rand)'); }
  // grote bak of doos (bijv. 35 x 35 cm): logische hoogte als je die niet noemt, en een stevigere wand en bodem
  if (O.fam === 'bak') { const big = Math.max(p.W, p.outline === 'rechthoek' ? p.L : p.W), small = Math.min(p.W, p.outline === 'rechthoek' ? p.L : p.W);
    if (set.H === undefined && !R.scale.H && big > 150) { if (p.lid || R.obj === 'doosje') p.H = Math.min(250, Math.max(p.H, Math.round(small * 0.43 / 10) * 10)); else if (R.obj === 'bakje') p.H = Math.max(p.H, Math.round(small * 0.15 / 5) * 5); }
    if (big > 200 && set.wall === undefined && !R.set.thick) { p.wall = Math.max(p.wall, 3); p.floor = Math.max(p.floor, 3); } }
  if (O.fam === 'vat' && p.H > 270 && set.D === undefined && !R.scale.D) p.D = Math.max(p.D, Math.round(p.H * 0.33 / 5) * 5); // heel hoog: niet te smal
  if (O.fam === 'vat' && Math.max(p.H, p.D) > 260 && set.wall === undefined) { p.wall = Math.max(p.wall, 2.4); p.floor = Math.max(p.floor, 3); }
  return clampParams(p);
}
export function defaultsFor(fam) {
  if (fam === 'vat') return { split: true, joint: 'puzzel', clr: 0.2, glue: true, section: 'rond', sides: 6, points: 5, starDepth: 0.62, flutes: 12, fluteDepth: 0.07, petals: 6, petalDepth: 0.16, twist: 0, slant: 0, lean: 0, drain: false, drainD: 6, footring: false, handle: false, lid: false, pocket: '', curve: 1, coaster: 12 };
  if (fam === 'bak') return { split: true, joint: 'puzzel', clr: 0.2, glue: true, outline: 'rechthoek', sides: 6, points: 5, starDepth: 0.55, petals: 6, petalDepth: 0.2, div: 1, lid: false, corner: 6, coaster: 12 };
  return { split: true, joint: 'puzzel', clr: 0.2, glue: true, outline: 'rond', sides: 6, points: 5, starDepth: 0.5, petals: 6, petalDepth: 0.2, L: 0, corner: 6, hole: false, holeD: 5, border: true };
}
export function clampParams(p) {
  const c = (k, lo, hi) => { if (p[k] !== undefined) p[k] = Math.min(hi, Math.max(lo, +p[k])); };
  c('H', 5, 600); c('D', 15, 400); c('W', 10, 800); c('L', 10, 800); c('clr', 0.1, 0.4); c('wall', 0.4, 10); c('floor', 0.6, 10); c('T', 0.8, 10);
  c('sides', 3, 24); c('points', 3, 16); c('flutes', 3, 48); c('petals', 3, 16); c('twist', -360, 360); c('slant', 0, 45); c('lean', 0, 30); c('div', 1, 6);
  return p;
}

export function minSection(p) {
  const S = p.section;
  if (S === 'veelhoek') return Math.cos(Math.PI / p.sides);
  if (S === 'ster') return p.starDepth * Math.cos(Math.PI / p.points);
  if (S === 'groeven') return 1 - p.fluteDepth;
  if (S === 'bloem') return 1 - p.petalDepth;
  return 1;
}
