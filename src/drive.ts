import { pivot, tau } from './mechanics.ts'
import { centralRotorSize } from './sizing.ts'

export const reduction = (10 / 74) * (10 / 72)
export const rotorRatio = (14 / 40) * reduction
export const manualRatio = (8 / 30) * (32 / 68)
export const reverserTeeth = 24
export const dog = { pitch: tau / 8, ramp: 0.752, height: 0.135, start: 11.569, end: 11.721 }
function clutchStroke(angle: number) {
  const phase = angle - dog.pitch * Math.floor(angle / dog.pitch)
  const rise = phase <= dog.ramp ? phase / dog.ramp : (dog.pitch - phase) / (dog.pitch - dog.ramp)
  return Math.max(0, dog.height * (1 + rise) - (dog.end - dog.start) + 0.003)
}
export function ratchetLift(angle: number, count: number) {
  const phase = (angle * count) / tau
  const t = phase - Math.floor(phase)
  const u = t < 0.86 ? t / 0.86 : (1 - t) / 0.14
  return u * u * (3 - 2 * u)
}
export const ratchetRadius = 5.421
export const crownRadius = (ratchetRadius * 32) / 68
export const crownAxis = [
  pivot.barrel[0] - Math.sqrt((ratchetRadius + crownRadius) ** 2 - (pivot.barrel[1] - 2.47) ** 2),
  2.47,
] as const

export function driveState(mode: 'manual' | 'micro' | 'rotor' = 'rotor', pitch = 1) {
  return { mode, pitch, rotor: 0, velocity: 0, travel: 0, stem: 0, manual: 0 }
}
export type Drive = ReturnType<typeof driveState>

export function rotateRotor(d: Drive, angle: number) {
  d.rotor += angle
  d.travel += d.mode === 'micro' ? Math.max(0, -angle) : d.mode === 'rotor' ? Math.abs(angle) : 0
}

export function turnCrown(d: Drive, turn: number, drum: number) {
  const limit = d.mode === 'manual' ? Math.max(0, (tau - drum) / manualRatio - d.manual) : Infinity
  const gap = (windingAngles(d).pinion - d.stem) / (tau / 8)
  const takeup = ((gap - Math.floor(gap + 1e-10)) * tau) / 8
  const delta = Math.min(turn, limit + takeup)
  d.stem += delta
  d.manual += Math.min(limit, Math.max(0, delta - Math.max(0, takeup)))
}

export const rotorDynamics = {
  petite: { mass: 4.64347e-4, moment: 2.07841e-8, eccentricity: 4.19546e-3 },
  compact: { mass: 8.91246e-4, moment: 6.48531e-8, eccentricity: 5.34218e-3 },
  rotor: { mass: 1.93629e-3, moment: 2.58059e-7, eccentricity: 7.2437e-3 },
  micro: { mass: 5.96373e-4, moment: 9.29786e-9, eccentricity: 1.87412e-3 },
} as const

export function oscillate(d: Drive, dt: number, downX: number, downY: number) {
  if (d.mode === 'manual' || dt <= 0) return
  const { mass, moment, eccentricity } =
    rotorDynamics[d.mode === 'micro' ? 'micro' : centralRotorSize(d.pitch)]
  const gravity = (9.80665 * mass * eccentricity) / moment
  const damping = 0.78 * Math.sqrt(gravity)
  const steps = Math.ceil(Math.min(0.1, dt) * 240)
  for (let i = 0; i < steps; i++) {
    const step = Math.min(dt, 0.1) / steps
    const torque = downX * Math.cos(d.rotor) + downY * Math.sin(d.rotor)
    d.velocity += (gravity * torque - damping * d.velocity) * step
    if (Math.abs(d.velocity) < 0.0005 && Math.abs(torque) < 0.0001) d.velocity = 0
    rotateRotor(d, d.velocity * step)
  }
}

export function windingAngles(d: Drive, drum = -Infinity) {
  const manual = d.manual * manualRatio
  const arbor =
    -d.travel * (d.mode === 'micro' ? reduction : rotorRatio) -
    (d.mode === 'manual' ? Math.min(tau - drum, manual) : manual)
  const intermediate = (-arbor * 72) / 10
  const wheels = (-intermediate * 74) / 10
  const crown = (-arbor * 68) / 32
  const pinion = (crown * 30) / 8
  return {
    arbor,
    stem: d.stem,
    pinion,
    clutch: clutchStroke(pinion - d.stem),
    intermediate,
    wheels,
    input: (-d.rotor * 14) / 40,
    crown,
  }
}
