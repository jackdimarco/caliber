import {
  architecture,
  dimensions,
  diameters,
  frameWidth,
  fitGroup,
  isForm,
  matchingCaliber,
  sizeFits,
  type Fit,
} from './sizing.ts'
export { diameters }
const bracelets = {
  riviere: 'Rivière',
  mosaic: 'Marquise',
  milanese: 'Milanese',
  bangle: 'Open cuff',
  trio: 'Three-link',
  taper: 'Satin taper',
  wing: 'Wing',
  five: 'Five-link',
  rice: 'Beads',
  slope: 'Chevron',
  ladder: 'Ladder',
  seven: 'Seven-link',
  terrace: 'Terrace',
  brick: 'Brickwork',
  facet: 'Keystone',
} as const
export type Bracelet = keyof typeof bracelets

export const options = {
  caliber: {
    manual: 'Hand-wound',
    automatic: 'Automatic',
    sweep: 'Center seconds',
    calendar: 'Date',
    world: 'GMT',
    lunar: 'Moonphase',
    micro: 'Micro-rotor',
    chronograph: 'Chronograph',
    classicForm: 'Rectangular',
    compactManual: 'Hand-wound',
    compactAuto: 'Automatic',
    compactDate: 'Date',
    compactMoon: 'Moonphase',
    petiteManual: 'Two-hand',
    petiteSeconds: 'Small seconds',
    formManual: 'Rectangular',
    petiteAuto: 'Automatic',
    petiteDate: 'Date',
    petiteMoon: 'Moonphase',
  },
  size: {
    miniature: '20 mm',
    smallFrame: '22 mm',
    tiny: '24 mm',
    small: '26 mm',
    shortFrame: '27 mm',
    petite: '28 mm',
    tallFrame: '29 mm',
    grace: '30 mm',
    midsize: '32 mm',
    medium: '34 mm',
    compact: '36 mm',
    slim: '38 mm',
    classic: '39 mm',
    broad: '41 mm',
    large: '42 mm',
  },
  dateAt: { dateThree: '3 · Ivory', dateSix: '6 · Ivory', tonalThree: '3 · Tonal', tonalSix: '6 · Tonal' },
  crown: {
    fittedCrown: 'Match case',
    fineGrip: 'Reeded',
    coinGrip: 'Slim',
    deepGrip: 'Deep grip',
    cutGrip: 'Faceted',
    cabochon: 'Cabochon',
  },
  typeface: { modern: 'Modern', classicType: 'Serif', spaced: 'Wide caps', script: 'Italic' },
  emblem: {
    house: 'Caliber',
    bare: 'None',
    north: 'Compass',
    crest: 'Crest',
    twin: 'Twin peaks',
    monogram: 'Monogram',
  },
  insert: {
    jet: 'Obsidian',
    oceanBlue: 'Atlantic',
    evergreen: 'Evergreen',
    oxRed: 'Oxblood',
    slateGrey: 'Slate',
    petrol: 'Petrol',
    cacao: 'Cacao',
    alabaster: 'Alabaster',
    blackBlue: 'Black / Cobalt',
    navyGarnet: 'Navy / Garnet',
    blackSmoke: 'Black / Smoke',
    coffeeCopper: 'Espresso / Copper',
    navyOrange: 'Navy / Orange',
    blackRuby: 'Black / Ruby',
    graphiteJade: 'Graphite / Jade',
    blueLagoon: 'Atlantic / Aqua',
  },
  bridge: { rhodium: 'Rhodium', gilt: 'Gilt', copper: 'Rose gold', ruthenium: 'Ruthenium' },
  machining: { stripes: 'Stripes', pearl: 'Perlage', rays: 'Sunray', frost: 'Frosted' },
  screw: { blueHead: 'Heat blue', brightHead: 'Bright steel', blackHead: 'Black polish', giltHead: 'Gold' },
  rotor: { goldRotor: 'Gold', whiteRotor: 'Rhodium', roseRotor: 'Rose gold', slateRotor: 'Anthracite' },
  shape: {
    round: 'Round',
    pebble: 'Soft round',
    oval: 'Oval',
    silkSquare: 'Soft square',
    gallery: 'Gallery',
    tonneau: 'Tonneau',
    lyre: 'Twisted lugs',
    pelagic: 'Deep water',
    cushion: 'Cushion',
    octagon: 'Octagon',
    plaza: 'Square',
    portico: 'Rectangle',
    shield: 'Shield',
    shoal: 'Shoal',
    delta: 'Delta',
    atelier: 'Terraced',
    arcade: 'Arcade',
    linea: 'Long rectangle',
  },
  gem: { diamond: 'Diamond', ruby: 'Ruby', sapphire: 'Sapphire', emerald: 'Emerald' },
  bezel: {
    smooth: 'Smooth',
    stepped: 'Stepped',
    fluted: 'Fluted',
    satin: 'Satin',
    coin: 'Coin edge',
    prism: 'Faceted',
    scallop: 'Scalloped',
    twelve: 'Twelve facets',
    ceramic: 'Ceramic',
    inlet: 'Scalloped ceramic',
    bays: 'Six recesses',
    bolted: 'Bolted',
    pave: 'Pavé',
    channel: 'Channel set',
  },
  glass: { low: 'Flat', dome: 'Domed', box: 'Box' },
  indices: {
    batons: 'Batons',
    arabic: 'Arabic',
    dots: 'Lume',
    roman: 'Roman',
    sector: 'Sector',
    field: 'Field',
    summit: 'Summit',
    wedges: 'Wedges',
    marine: 'Marine',
    sticks: 'Sticks',
    applied: 'Applied',
    classicRoman: 'Relief IV',
    diver: 'Diver',
    pilot: 'Aviator',
    modernist: 'Modernist',
    chisel: 'Double cut',
    instrument: 'Instrument',
    summitLume: 'Alpine',
    twinBars: 'Twin diver',
    beacon: 'Lume bars',
    navigator: 'Navigator',
    pinDot: 'Pearls',
    brilliant: 'Brilliants',
    baguette: 'Baguettes',
  },
  track: {
    fine: 'Fine',
    precision: 'Precision',
    railway: 'Railway',
    blocks: 'Block rail',
    beads: 'Dots',
    clear: 'Clean',
  },
  handMetal: {
    silver: 'Polished steel',
    gold: 'Gold',
    blued: 'Blued steel',
    pink: 'Rose gold',
    ink: 'Black lacquer',
  },
  accent: {
    matching: 'Match case',
    sun: 'Gold',
    blush: 'Rose gold',
    carbon: 'Black',
    white: 'Polished steel',
  },
  band: {
    leather: 'Leather',
    textile: 'Canvas',
    rubber: 'Rubber',
    sail: 'Sailcloth',
    tide: 'Tread',
    reef: 'Tropic',
    silk: 'Silk satin',
    wrap: 'Double tour',
    ...bracelets,
  },
  buckle: {
    fittedBuckle: 'Matched',
    dress: 'Dress',
    heritage: 'Heritage',
    sport: 'Sport',
    deployant: 'Deployant',
  },
  seam: { tone: 'Tonal', cream: 'Ivory' },
  pointer: { needle: 'Needle', pip: 'Lollipop', spark: 'Angled', compassTip: 'Compass' },
  accentHand: {
    plainTip: 'Match hands',
    iceTip: 'Blue',
    orangeTip: 'Orange',
    redTip: 'Crimson',
    lemonTip: 'Yellow',
  },
  hands: {
    dauphine: 'Dauphine',
    baton: 'Baton',
    leaf: 'Leaf',
    feuille: 'Fine leaf',
    sword: 'Sword',
    pomme: 'Pomme',
    alpha: 'Alpha',
    arrow: 'Arrow',
    pencil: 'Pencil',
    openwork: 'Openwork',
    lantern: 'Lantern',
  },
  minutes: {
    pair: 'Match hour',
    minuteDauphine: 'Dauphine',
    minuteBaton: 'Baton',
    minuteLeaf: 'Leaf',
    minuteFeuille: 'Fine leaf',
    minuteSword: 'Sword',
    minutePomme: 'Pomme',
    minuteAlpha: 'Alpha',
    minuteArrow: 'Arrow',
    minutePencil: 'Pencil',
    minuteOpenwork: 'Openwork',
    minuteLantern: 'Lantern',
  },
  dial: {
    midnight: 'Midnight sunburst',
    argent: 'Silver guilloché',
    forest: 'Forest sunburst',
    champagne: 'Champagne satin',
    onyx: 'Black enamel',
    wine: 'Burgundy fumé',
    ivory: 'Ivory enamel',
    salmon: 'Salmon guilloché',
    glacier: 'Glacier grooves',
    lagoon: 'Petrol fumé',
    drift: 'Snow white',
    blueIce: 'Ice blue frost',
    dusk: 'Aubergine pleats',
    azure: 'Azure pleats',
    mint: 'Pistachio pleats',
    ripple: 'Ocean waves',
    sand: 'Silver linen',
    slate: 'Slate linen',
    army: 'Olive matte',
    abyss: 'Matte black',
    fjord: 'Fjord tile',
    celadon: 'Celadon tile',
    basalt: 'Graphite tile',
    porcelain: 'Porcelain tile',
    pewter: 'Silver chapter',
    coffee: 'Mocha chapter',
    denim: 'Indigo chapter',
    ochre: 'Sandstone matte',
    ember: 'Copper fumé',
    blossom: 'Cherry frost',
    pacific: 'Pacific relief',
    mangrove: 'Cypress relief',
    anthracite: 'Carbon relief',
    indigo: 'Navy tile',
    lapis: 'Lapis sunburst',
    guilloche: 'Silver panel',
    birch: 'White birch',
    shale: 'Blue shale',
    opal: 'Opaline silver',
    mulberry: 'Plum sunburst',
    enamelBlue: 'Cobalt rosette',
    verdant: 'Jade rosette',
    nacre: 'Pearl rosette',
    smoke: 'Smoke rosette',
    motherPearl: 'Mother-of-pearl',
    pearlCloud: 'Black pearl',
    malachite: 'Malachite',
    ultramarine: 'Lapis lazuli',
    aventurine: 'Aventurine',
    petals: 'Floral guilloché',
    pinkSun: 'Rose satin',
    lilac: 'Lilac sunburst',
    milk: 'White porcelain',
    garnet: 'Garnet enamel',
  },
  metal: {
    steel: 'Stainless steel',
    yellow: 'Yellow gold',
    rose: 'Rose gold',
    titanium: 'Titanium',
    graphite: 'Black PVD steel',
    bronze: 'Bronze',
  },
  register: { tonal: 'Tonal', contrast: 'Contrast' },
  hide: { calf: 'Calf', croc: 'Alligator', suede: 'Suede' },
  strap: {
    espresso: 'Espresso',
    black: 'Onyx',
    saddle: 'Cognac',
    ocean: 'Navy',
    pine: 'Pine',
    stone: 'Taupe',
    oxblood: 'Oxblood',
    sienna: 'Burnt orange',
    chalk: 'Chalk',
    ash: 'Charcoal',
    orchid: 'Orchid',
    powder: 'Powder blue',
    shellPink: 'Blush',
    aubergine: 'Aubergine',
  },
} as const

export type Part = keyof typeof options
export type Design = { [K in Part]: keyof (typeof options)[K] }
export const sequence = ['caliber', 'dial', 'hands', 'metal', 'strap', 'complete'] as const
export type Stage = (typeof sequence)[number]
export type Step = Exclude<Stage, 'complete'>
export type Build = Design & { stage: Stage; signature: string; logo: string; bezelMinute: number }
export const original: Build = {
  caliber: 'manual',
  minutes: 'pair',
  size: 'classic',
  crown: 'fittedCrown',
  gem: 'diamond',
  dateAt: 'dateThree',
  insert: 'jet',
  typeface: 'classicType',
  emblem: 'house',
  machining: 'stripes',
  screw: 'blueHead',
  rotor: 'goldRotor',
  shape: 'round',
  glass: 'dome',
  track: 'clear',
  pointer: 'needle',
  accentHand: 'plainTip',
  seam: 'tone',
  buckle: 'fittedBuckle',
  bridge: 'rhodium',
  bezel: 'smooth',
  indices: 'sticks',
  handMetal: 'silver',
  band: 'leather',
  accent: 'matching',
  dial: 'midnight',
  metal: 'steel',
  hands: 'dauphine',
  strap: 'black',
  hide: 'calf',
  register: 'tonal',
  stage: 'caliber',
  signature: '',
  logo: '',
  bezelMinute: 0,
}
export const wordmark = 'Caliber'
export function inscription({ signature, emblem, logo }: Pick<Build, 'signature' | 'emblem' | 'logo'>) {
  return signature.trim() || (!logo && emblem === 'house' ? wordmark : '')
}
export const reference = {
  manual: 'CB–01',
  automatic: 'CB–01A',
  sweep: 'CB–02',
  calendar: 'CB–02D',
  world: 'CB–03',
  lunar: 'CB–04',
  micro: 'CB–05',
  chronograph: 'CB–06',
  classicForm: 'CB–13',
  compactManual: 'CB–07',
  compactAuto: 'CB–08',
  compactDate: 'CB–08D',
  petiteManual: 'CB–09',
  formManual: 'CB–10',
  compactMoon: 'CB–11',
  petiteAuto: 'CB–12',
  petiteDate: 'CB–12D',
  petiteMoon: 'CB–12L',
  petiteSeconds: 'CB–09S',
} as const satisfies Record<Design['caliber'], string>

export function bandScale(shape: Design['shape'], diameter: number) {
  return shape === 'pebble' && diameter === diameters.compact ? 19 / 20 : 1
}

export function hasInsert(bezel: Design['bezel']) {
  return bezel === 'ceramic' || bezel === 'inlet'
}

export function dateAtSix(position: Design['dateAt']) {
  return position === 'dateSix' || position === 'tonalSix'
}

export function crownStyle({ crown, shape }: Pick<Design, 'crown' | 'shape'>) {
  if (crown !== 'fittedCrown') return crown
  if (outline(shape) !== 'circle' || shape === 'atelier') return 'coinGrip'
  if (shape === 'octagon' || shape === 'delta') return 'cutGrip'
  if (shape === 'shoal' || shape === 'lyre' || shape === 'pelagic') return 'deepGrip'
  return 'fineGrip'
}
export function winding(model: Design['caliber']) {
  const kind = architecture(model)
  if (kind === 'micro') return 'micro'
  return kind === 'manual' || kind === 'twoHand' || kind === 'chronograph' ? 'manual' : 'rotor'
}
export function hasRegister(model: Design['caliber']) {
  const kind = architecture(model)
  return kind === 'manual' || kind === 'automatic' || kind === 'chronograph'
}
export function minuteShape(design: Pick<Design, 'minutes' | 'hands'>) {
  if (design.minutes === 'pair') return design.hands
  const label = options.minutes[design.minutes]
  const key = (Object.keys(options.hands) as Design['hands'][]).find((k) => options.hands[k] === label)
  if (!key) throw new Error('Invalid minute hand')
  return key
}

export function fitted(stage: Stage, part: Step) {
  return sequence.indexOf(stage) >= sequence.indexOf(part)
}
export const legacyKey = 'caliber.meridian.v1'
export const storageKey = 'caliber.meridian.v2'

export function migrate(json: string | null) {
  const design = restore(json)
  if (design.stage === 'metal') design.stage = 'dial'
  return design
}

export function lightDial(dial: Design['dial']) {
  return (
    dial === 'nacre' ||
    dial === 'argent' ||
    dial === 'guilloche' ||
    dial === 'champagne' ||
    dial === 'ivory' ||
    dial === 'salmon' ||
    dial === 'glacier' ||
    dial === 'drift' ||
    dial === 'blueIce' ||
    dial === 'motherPearl' ||
    dial === 'petals' ||
    dial === 'pinkSun' ||
    dial === 'lilac' ||
    dial === 'milk' ||
    dial === 'mint' ||
    dial === 'celadon' ||
    dial === 'porcelain' ||
    dial === 'pewter' ||
    dial === 'ochre' ||
    dial === 'blossom' ||
    dial === 'birch' ||
    dial === 'opal' ||
    dial === 'sand'
  )
}

const pairings: Record<Design['metal'], readonly Design['accent'][]> = {
  steel: ['sun', 'blush', 'carbon'],
  yellow: ['white'],
  rose: ['white'],
  titanium: ['white', 'carbon'],
  graphite: ['white', 'blush'],
  bronze: ['carbon', 'white'],
}

export function buckleStyle({ band, buckle, hide }: Pick<Design, 'band' | 'buckle' | 'hide'>) {
  if (buckle !== 'fittedBuckle') return buckle
  if (band === 'textile' || band === 'sail' || (band === 'leather' && hide === 'suede')) return 'heritage'
  if (band === 'tide' || band === 'reef' || band === 'rubber') return 'sport'
  if (band === 'leather' && hide === 'croc') return 'deployant'
  return 'dress'
}
export function hasStitching(band: Design['band']) {
  return band === 'leather' || band === 'textile' || band === 'sail' || band === 'wrap'
}
export function isBracelet(band: Design['band']): band is Bracelet {
  return Object.hasOwn(bracelets, band)
}

export function reachable(stage: Stage, target: Stage) {
  return sequence.indexOf(target) <= sequence.indexOf(stage) + 1
}

export function outline(shape: Design['shape']) {
  if (shape === 'oval' || shape === 'silkSquare' || shape === 'linea') return shape
  if (shape === 'arcade') return 'portico'
  if (shape === 'gallery') return 'gallery'
  return shape === 'plaza' || shape === 'portico' ? shape : 'circle'
}
export type Outline = ReturnType<typeof outline>

export function openingScale(
  shape: Design['shape'],
  size: Design['size'],
  caliber: Design['caliber'],
  bezel: Design['bezel'] = 'smooth',
  dateAt: Design['dateAt'] = 'dateThree',
) {
  if (outline(shape) !== 'circle') return 1
  const calendar = architecture(caliber) === 'calendar' || architecture(caliber) === 'lunar'
  const room = hasRegister(caliber) ? 0.985 : calendar ? 0.966 : 0.89
  const width = frameWidth(caliber, size)
  const compact = 1 + (width - 39) * 0.037
  if (hasInsert(bezel) || bezel === 'fluted' || bezel === 'bolted') {
    // Real dive bezels leave a dial opening of about 74% of the case width.
    const share = hasInsert(bezel) ? 0.0222 : 0.0234
    const floor =
      architecture(caliber) === 'calendar' && !dateAtSix(dateAt) ? 0.885 : hasRegister(caliber) ? 0.85 : 0.8
    return Math.max(floor, width * share)
  }
  if (dimensions(caliber).pitch < 1 && width > 39) return 1 + (width - 39) * 0.019
  return Math.max(room, Math.min(1, compact))
}

export function compatible<T extends Part>(design: Design, part: T, key: Design[T]) {
  if (part === 'size') return sizeFits(design.caliber, key as Design['size'])
  if (part === 'shape') return isForm(design.caliber) === (key === 'linea')
  if (part === 'accent') return key === 'matching' || pairings[design.metal].some((accent) => accent === key)
  if (part === 'handMetal') return lightDial(design.dial) || (key !== 'ink' && key !== 'blued')
  if (part === 'bezel' && outline(design.shape) !== 'circle')
    return key === 'pave' || key === 'channel' || key === 'smooth' || key === 'stepped' || key === 'satin'
  if (part === 'bezel' && key === 'fluted')
    return (
      design.shape === 'round' ||
      design.shape === 'pebble' ||
      design.shape === 'cushion' ||
      design.shape === 'lyre'
    )
  return true
}

export function choose<T extends Part>(design: Design, part: T, key: Design[T]) {
  if (!compatible(design, part, key)) return
  design[part] = key
  if (part === 'caliber') fitSize(design)
  if (part === 'bezel' && 'bezelMinute' in design) design.bezelMinute = 0
  if (part === 'dial' && !compatible(design, 'handMetal', design.handMetal))
    design.handMetal = design.metal === 'rose' ? 'pink' : design.metal === 'yellow' ? 'gold' : 'silver'
  if (part === 'metal' && !compatible(design, 'accent', design.accent)) design.accent = 'matching'
  if (part === 'shape' && !compatible(design, 'bezel', design.bezel)) choose(design, 'bezel', 'satin')
}

function fitSize(design: Design) {
  if (!sizeFits(design.caliber, design.size)) design.size = dimensions(design.caliber).initial
  if (!compatible(design, 'shape', design.shape)) design.shape = isForm(design.caliber) ? 'linea' : 'gallery'
  if (outline(design.shape) !== 'circle' && !compatible(design, 'bezel', design.bezel))
    choose(design, 'bezel', 'satin')
}
export function movementSelection(design: Build) {
  const choices = new Map<Fit, Design['caliber']>()
  const widths = new Map<Fit | Design['caliber'], Design['size']>()
  let profile: Design['shape'] | undefined
  let replaced: Pick<Build, 'bezel' | 'bezelMinute'> | undefined
  let source = design.caliber

  function widthKey(model: Design['caliber']) {
    return isForm(model) ? model : fitGroup(model)
  }
  function preview(fit: Fit) {
    if (fit === fitGroup(design.caliber)) return design.caliber
    const match = isForm(design.caliber) && fit !== 'compact' ? design.caliber : source
    return choices.get(fit) ?? matchingCaliber(match, fit)
  }
  function install(model: Design['caliber']) {
    const { caliber, size, shape, bezel, bezelMinute } = design
    if (caliber === model) return
    widths.set(widthKey(caliber), size)
    choose(design, 'caliber', model)
    if (isForm(model) && !isForm(caliber)) {
      profile = shape
      replaced = bezel !== design.bezel ? { bezel, bezelMinute } : undefined
    } else if (!isForm(model) && isForm(caliber) && profile) {
      choose(design, 'shape', profile)
      if (replaced && bezel === 'satin') {
        choose(design, 'bezel', replaced.bezel)
        design.bezelMinute = replaced.bezelMinute
      }
    }
    const width = widths.get(widthKey(model))
    if (width) choose(design, 'size', width)
  }
  return {
    preview,
    pick(model: Design['caliber']) {
      if (architecture(model) !== 'twoHand') {
        source = model
        for (const [fit, choice] of choices) if (architecture(choice) !== 'twoHand') choices.delete(fit)
      }
      install(model)
    },
    switchTo(fit: Fit) {
      const current = fitGroup(design.caliber)
      if (fit === current) return
      choices.set(current, design.caliber)
      install(preview(fit))
    },
  }
}
export function restore(json: string | null): Build {
  if (!json) return { ...original }
  try {
    const data: unknown = JSON.parse(json)
    if (!data || typeof data !== 'object' || !('dial' in data && 'metal' in data && 'strap' in data))
      return { ...original }
    const saved = { ...original, stage: 'complete', ...data } as Build
    if (typeof saved.signature !== 'string' || saved.signature.length > 18) saved.signature = ''
    if (!sequence.includes(saved.stage)) saved.stage = 'complete'
    if (typeof saved.logo !== 'string' || (saved.logo !== '' && !/^[a-f0-9]{1024}$/.test(saved.logo)))
      saved.logo = ''
    if (!Number.isInteger(saved.bezelMinute) || saved.bezelMinute < 0 || saved.bezelMinute > 59)
      saved.bezelMinute = 0
    if (!('emblem' in data) || data.emblem === 'unsigned') {
      saved.emblem = saved.signature || saved.logo ? 'bare' : 'house'
      if (saved.emblem === 'house' && saved.typeface === 'modern') saved.typeface = original.typeface
      if (saved.emblem === 'bare' && !('typeface' in data)) saved.typeface = 'modern'
    }
    const result = {
      ...original,
      stage: saved.stage,
      signature: saved.signature,
      logo: saved.logo,
      bezelMinute: saved.bezelMinute,
    }
    const unknown: Part[] = []
    for (const part of Object.keys(options) as Part[]) {
      const key = saved[part]
      if (typeof key === 'string' && Object.hasOwn(options[part], key)) Object.assign(result, { [part]: key })
      else unknown.push(part)
    }
    // Choosing the default also corrects parts that no longer suit it, such as dark hands on a dark dial.
    for (const part of unknown) choose(result, part, original[part])
    fitSize(result)
    if (outline(result.shape) !== 'circle') {
      if (!compatible(result, 'bezel', result.bezel)) result.bezel = 'satin'
      result.bezelMinute = 0
    }
    return result
  } catch {
    return { ...original }
  }
}
