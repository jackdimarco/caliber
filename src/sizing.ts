import type { Design } from './design.ts'

type Caliber = Design['caliber']
type Size = Design['size']
export const diameters = {
  miniature: 20,
  smallFrame: 22,
  tiny: 24,
  small: 26,
  shortFrame: 27,
  petite: 28,
  tallFrame: 29,
  grace: 30,
  midsize: 32,
  medium: 34,
  compact: 36,
  slim: 38,
  classic: 39,
  broad: 41,
  large: 42,
} as const satisfies Record<Size, number>
export const fullPlate = 33.656
export function lugSpan(model: Caliber, size: Size, shape: Design['shape']) {
  const { family, initial } = dimensions(model)
  const width = diameters[sizeFits(model, size) ? size : initial]
  if (family === 'standard') return shape === 'pebble' && width === 36 ? 19 : 20
  if (family === 'form') return width === 20 ? 10 : 11
  if (family === 'classicForm') return width === 27 ? 16 : 17
  if (family === 'petite' || family === 'petiteRotor') return width === 24 ? 11 : 12
  return width <= 28 ? 14 : width === 30 ? 15 : 16
}
export function endScale(model: Caliber, size: Size, shape: Design['shape']) {
  return lugSpan(model, size, shape) / (20 * dimensions(model).pitch)
}
const standard = ['compact', 'slim', 'classic', 'broad', 'large'] as const
const compact = ['petite', 'grace', 'midsize', 'medium'] as const
const petite = ['tiny', 'small'] as const
const profiles = {
  standard: { width: fullPlate, depth: 1, sizes: standard, initial: 'classic' },
  hand: { width: 24, depth: 0.792, sizes: compact, initial: 'grace' },
  rotor: { width: 25, depth: 0.822, sizes: compact, initial: 'midsize' },
  petite: { width: 18, depth: 0.673, sizes: petite, initial: 'tiny' },
  petiteRotor: { width: 19.5, depth: 0.715, sizes: petite, initial: 'tiny' },
  form: { width: 16, length: 22, depth: 0.62, sizes: ['miniature', 'smallFrame'], initial: 'miniature' },
  classicForm: {
    width: 23,
    length: 30.5,
    depth: 0.76,
    sizes: ['shortFrame', 'tallFrame'],
    initial: 'shortFrame',
  },
} as const satisfies Record<
  string,
  { width: number; length?: number; depth: number; sizes: readonly Size[]; initial: Size }
>

type Architecture =
  'manual' | 'automatic' | 'sweep' | 'calendar' | 'lunar' | 'world' | 'chronograph' | 'micro' | 'twoHand'
const layout = {
  manual: ['standard', 'manual'],
  automatic: ['standard', 'automatic'],
  sweep: ['standard', 'sweep'],
  calendar: ['standard', 'calendar'],
  world: ['standard', 'world'],
  lunar: ['standard', 'lunar'],
  micro: ['standard', 'micro'],
  chronograph: ['standard', 'chronograph'],
  classicForm: ['classicForm', 'twoHand'],
  compactManual: ['hand', 'manual'],
  compactAuto: ['rotor', 'sweep'],
  compactDate: ['rotor', 'calendar'],
  petiteManual: ['petite', 'twoHand'],
  formManual: ['form', 'twoHand'],
  compactMoon: ['rotor', 'lunar'],
  petiteAuto: ['petiteRotor', 'sweep'],
  petiteDate: ['petiteRotor', 'calendar'],
  petiteMoon: ['petiteRotor', 'lunar'],
  petiteSeconds: ['petite', 'manual'],
} as const satisfies Record<Caliber, readonly [keyof typeof profiles, Architecture]>
export function architecture(model: Caliber) {
  return layout[model][1]
}
export function isForm(model: Caliber) {
  return 'length' in profiles[layout[model][0]]
}
export function centralRotorSize(pitch: number) {
  if (pitch === profiles.petiteRotor.width / fullPlate) return 'petite'
  return pitch === profiles.rotor.width / fullPlate ? 'compact' : 'rotor'
}
export const fits = {
  classic: { label: 'Classic', sizes: [...profiles.classicForm.sizes, ...standard], initial: 'manual' },
  compact: { label: 'Compact', sizes: compact, initial: 'compactAuto' },
  petite: {
    label: 'Petite',
    sizes: [...profiles.form.sizes, ...petite],
    initial: 'petiteManual',
  },
} as const satisfies Record<string, { label: string; sizes: readonly Size[]; initial: Caliber }>
export type Fit = keyof typeof fits
export function fitGroup(model: Caliber): Fit {
  const family = layout[model][0]
  if (family === 'standard' || family === 'classicForm') return 'classic'
  return family === 'hand' || family === 'rotor' ? 'compact' : 'petite'
}
export function widthRange(sizes: readonly [Size, ...Size[]]) {
  return String(diameters[sizes[0]]) + '–' + String(diameters[sizes.at(-1) ?? sizes[0]]) + ' mm'
}
export function matchingCaliber(model: Caliber, fit: Fit) {
  if (model === 'automatic' && fit === 'petite') return 'petiteAuto'
  const models = Object.keys(layout) as Caliber[]
  return (
    models.find(
      (key) =>
        fitGroup(key) === fit && architecture(key) === architecture(model) && isForm(key) === isForm(model),
    ) ?? fits[fit].initial
  )
}
export function dimensions(model: Caliber) {
  const [family, kind] = layout[model]
  const profile = profiles[family]
  const { width, depth, sizes, initial } = profile
  const pitch = width / fullPlate
  return {
    family,
    kind,
    width,
    depth,
    sizes,
    initial,
    pitch,
    length: 'length' in profile ? profile.length : width,
    inertia: pitch ** 4 * depth,
    strip: pitch ** (2 / 3),
  }
}
export function sizeFits(model: Caliber, size: Size) {
  return dimensions(model).sizes.some((key) => key === size)
}
export function frameWidth(model: Caliber, size: Size) {
  const { pitch, initial } = dimensions(model)
  return diameters[sizeFits(model, size) ? size : initial] / pitch
}
export function centerSweep(model: Caliber) {
  const kind = architecture(model)
  return kind !== 'manual' && kind !== 'automatic' && kind !== 'twoHand'
}
export function complication(model: Caliber) {
  const kind = architecture(model)
  return kind === 'calendar' || kind === 'world' || kind === 'lunar' || kind === 'chronograph'
}
export function caseLabel(model: Caliber, size: Size, rise: number, framed: boolean) {
  const width = diameters[size]
  const length = width + 2 * rise * dimensions(model).pitch
  return (framed ? String(width) + ' × ' + String(Math.round(length * 10) / 10) : String(width)) + ' mm'
}
