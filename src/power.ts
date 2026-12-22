import { windingAngles, type Drive } from './drive.ts'
import { toothStep } from './escapement.ts'
import { beatsPerSecond, motion, springInner, springOuter, tau, train, transmitted } from './mechanics.ts'

import { dimensions } from './sizing.ts'
import type { Design } from './design.ts'
const modulus = 200e9
const efficiency = 0.6
const quality = 300
const preload = 7.75 * tau
export const balanceInertia = 1.374e-9
export const step = toothStep / train.reduce((ratio, pair) => ratio * pair.ratio, 1)
export const loss = -Math.expm1(-Math.PI / quality)

function strip(height: number, thickness: number, length: number) {
  const stiffness = (modulus * (height * 1e-3) * (thickness * 1e-3) ** 3) / (12 * length * 1e-3)
  return { height, thickness, length, stiffness }
}

const turns = 18
const inside = 1.09
const outside = train[0].wheelRadius - 0.77
const mean = (inside + outside) / 2
export const spring = {
  ...strip(0.369, 0.147, (turns - 1) * tau * mean),
  inside,
  outside,
  turns,
  mean,
}
const length = (9 * tau * (springOuter + springInner)) / 2
const height = 0.145
const target = balanceInertia * (beatsPerSecond * Math.PI) ** 2
export const spiral = strip(height, 1000 * Math.cbrt((12 * target * length) / (modulus * height)), length)

export function regulation(model: Design['caliber']) {
  const { pitch, depth, inertia, strip: factor } = dimensions(model)
  const scaled = (s: typeof spiral) => strip(s.height * depth, s.thickness * pitch * factor, s.length * pitch)
  return { inertia: balanceInertia * inertia, spiral: scaled(spiral), spring: scaled(spring) }
}
export function load(drum: number, arbor: number, assembly = regulation('manual')) {
  const { spring, spiral } = assembly
  const deflection = Math.max(0, preload + Math.min(tau, drum - arbor))
  const release = Math.min(step, deflection)
  const torque = deflection * spring.stiffness
  const stored = 0.5 * torque * deflection
  const work = (torque - (spring.stiffness * release) / 2) * release
  const delivered = work * efficiency
  const amplitude = Math.sqrt((2 * delivered) / (loss * spiral.stiffness))
  return { torque, stored, work, delivered, amplitude }
}

export function running(time: Date, drive: Drive, model: Design['caliber'] = 'manual') {
  const assembly = regulation(model)
  return transmitted(motion(time, (drum) => load(drum, windingAngles(drive, drum).arbor, assembly).amplitude))
}
