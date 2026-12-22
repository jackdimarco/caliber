import type { Design } from './design.ts'

type Finish = {
  base: string
  darkScale?: boolean
  accent?: { color: string; arc: 'half' | 'quarter' }
}

const black = '#141922'
const navy = '#112b50'
const atlantic = '#14498e'

export const inserts: Record<Design['insert'], Finish> = {
  jet: { base: black },
  oceanBlue: { base: atlantic },
  evergreen: { base: '#105942' },
  oxRed: { base: '#891e29' },
  slateGrey: { base: '#515e6c' },
  petrol: { base: '#08646b' },
  cacao: { base: '#5f382a' },
  alabaster: { base: '#eae5db', darkScale: true },
  blackBlue: { base: black, accent: { color: '#1255a8', arc: 'half' } },
  navyGarnet: { base: navy, accent: { color: '#a52233', arc: 'half' } },
  blackSmoke: { base: black, accent: { color: '#646a70', arc: 'half' } },
  coffeeCopper: { base: '#321d18', accent: { color: '#a65432', arc: 'half' } },
  navyOrange: { base: navy, accent: { color: '#d45717', arc: 'quarter' } },
  blackRuby: { base: black, accent: { color: '#c12430', arc: 'quarter' } },
  graphiteJade: { base: '#272a2d', accent: { color: '#008364', arc: 'quarter' } },
  blueLagoon: { base: atlantic, accent: { color: '#058f9a', arc: 'quarter' } },
}

export function insertSample(key: Design['insert']) {
  const { base, accent } = inserts[key]
  if (!accent) return base
  return accent.arc === 'half'
    ? `linear-gradient(${base} 50%, ${accent.color} 50%)`
    : `conic-gradient(${accent.color} 90deg, ${base} 90deg)`
}
