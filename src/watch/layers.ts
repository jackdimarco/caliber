import { centerSweep, complication } from '../sizing.ts'
import { winding } from '../design.ts'
import type { Design } from '../design.ts'
import { MathUtils, type Group } from 'three'
import { group } from './geometry.ts'

const travel = {
  lowerHands: null,
  minutesHand: null,
  hoursHand: null,
  secondsHand: null,
  dial: null,
  casingScrews: -33.2,
  spacer: -31.1,
  moduleBolts: -30.19,
  indication: -28.8,
  controls: -27.37,
  mechanism: -25.8,
  modulePosts: -24.2,
  motionScrews: -22.64,
  washer: -20.34,
  coverBolts: -18.768,
  cover: -16.32,
  motionBridge: -15.41,
  jumper: -14.144,
  yokeSpring: -13.53,
  hourWheel: -12.92,
  setter: -11.152,
  yoke: -9.248,
  stem: -8.024,
  sliding: -7.65,
  pinion: -7.18,
  settingGear: -6.664,
  intermediate: -4.896,
  cannon: -2.992,
  motionPillars: -2.645,
  settingPosts: -2.218,
  lowerSpring: -1.92,
  lowerCap: -1.32,
  lowerJewels: -0.896,
  lowerSettings: -0.45,
  plate: 0,
  pillars: 1.32,
  drum: 2.2,
  spring: 4.35,
  arbor: 6.2,
  barrelCover: 8.4,
  center: 10.65,
  third: 12.6,
  fourth: 14.6,
  escape: 17,
  lever: 18.8,
  roller: 19.94,
  balance: 21.4,
  weights: 22.53,
  hairspring: 23.6,
  bridges: 26,
  trainBridge: 26.85,
  escapeBridge: 27.36,
  forkBridge: 27.95,
  cock: 28.5,
  bearings: 30.4,
  upperJewels: 31.32,
  capFrame: 31.68,
  regulator: 32,
  endstone: 33.6,
  retainer: 35.2,
  winding: 37.1,
  crownWheel: 37.94,
  click: 39.3,
  clickSpring: 39.97,
  sweep: 40.25,
  sweepClutch: 40.84,
  sweepBridge: 41.33,
  sweepBearings: 41.79,
  deckScrews: 42.18,
  screws: 43.5,
  microTrain: 44.6,
  microBridge: 47.6,
  microClamps: 48.37,
  microDogs: 49.72,
  microBalls: 50.46,
  microMass: 52.82,
  microBolts: 55.4,
  autoPlate: 45.3,
  autoPosts: 46.82,
  reduction: 48.3,
  reversers: 51.3,
  pawls: 53.5,
  reverserCaps: 55.5,
  carrier: 58.3,
  autoJewels: 58.96,
  carrierBolts: 59.8,
  rotorDrive: 60.2,
  bearing: 61,
  balls: 61.92,
  cage: 62.95,
  rotor: 64.3,
  rotorRim: 65.5,
  rimBolts: 66.6,
  rotorCap: 67.5,
} as const

export type Layers = Record<keyof typeof travel, Group>

export function behindPlate(root: Group, layers: Layers) {
  const enclosed = group(root)
  for (const key of Object.keys(travel) as (keyof Layers)[]) {
    if ((travel[key] ?? 0) <= 0) continue
    // These shafts pass through the plate and remain visible through the dial bores.
    if (key === 'center' || key === 'fourth' || key === 'sweepClutch') continue
    enclosed.add(layers[key])
  }
  return enclosed
}

export function assembly(root: Group) {
  const layers = {} as Layers
  const keys = Object.keys(travel) as (keyof Layers)[]
  for (const key of keys) layers[key] = group(root)
  function arrange(caliber: Design['caliber'], amount: number) {
    const progress = Math.min(1, Math.max(0, amount))
    const mode = winding(caliber)
    const limit = mode === 'rotor' ? travel.rotorCap : mode === 'micro' ? travel.microBolts : travel.screws
    const transfer = centerSweep(caliber)
    const module = complication(caliber)
    const release = MathUtils.smoothstep(progress, 0, 0.28)
    const lift = MathUtils.smoothstep(progress, 0.16, 0.78)
    const latch = MathUtils.smoothstep(progress, 0.08, 0.18)
    const disengage = MathUtils.smoothstep(progress, 0.255, 0.34)
    const separate = MathUtils.smoothstep(progress, 0.34, 1)
    const offset = (z: number) => {
      if (!progress || !z) return 0
      let distance = z * 0.79 * separate
      if (!module && z <= travel.spacer) distance += 1.32 * separate
      if (z === travel.casingScrews) distance -= 1.057 * (release - separate)
      if (z <= travel.coverBolts) distance -= 1.62 * (release - separate)
      if (z >= travel.deckScrews) distance += 2.25 * (release - separate)
      if (module && z <= travel.moduleBolts) distance -= 1.28 * (release - separate)
      if (z >= travel.rotorCap) distance += 1.62 * (release - separate)
      if (z > travel.screws) distance += 1.52 * (release - separate)
      if (z >= travel.bridges) distance += 1.84 * (lift - separate)
      if (z >= travel.winding) distance += 1.45 * (lift - separate)
      if (transfer && z >= travel.sweep) distance += 4.3 * lift
      if (transfer && z >= travel.sweepBridge) distance += 1.23 * separate
      if (transfer && z >= travel.sweepClutch) distance += 1.41 * separate
      if (z >= travel.rotor) distance += 1.21 * separate
      if (z >= travel.rimBolts) distance += 1.15 * separate
      if (z < 0) distance -= (Math.min(-z, 2.1) * 0.89 + Math.min(-z, 8.024) * 0.51) * separate
      if (z <= travel.stem) distance -= 1.27 * separate
      if (z <= travel.setter) distance -= 0.56 * (latch - separate)
      if (z <= travel.yoke) distance -= 0.46 * (disengage - separate)
      if (z <= travel.motionBridge) distance -= 1.01 * (lift - separate)
      if (z >= travel.bridges) distance += (Math.min(z, travel.cock) - travel.bridges) * 0.93 * separate
      if (z >= travel.roller) distance += 1.36 * separate
      if (z >= travel.upperJewels) distance += 1.69 * separate
      if (z >= travel.capFrame) distance += 0.91 * separate
      if (z >= travel.weights) distance += 1.46 * separate
      if (z >= travel.spring) distance += 2.2 * separate
      if (z >= travel.arbor) distance += 1.23 * separate
      if (z >= travel.barrelCover) distance += 3.44 * separate
      return distance
    }
    for (const key of keys) {
      const layer = layers[key]
      const z = travel[key]
      const micro = key.startsWith('micro')
      layer.visible =
        z !== null &&
        (transfer || !key.startsWith('sweep')) &&
        (module || z > travel.modulePosts || z < travel.moduleBolts) &&
        (!module || !['motionPillars', 'motionScrews', 'washer', 'motionBridge'].includes(key)) &&
        z <= limit &&
        (z <= travel.screws || (micro ? mode === 'micro' : mode === 'rotor'))
      layer.position.z = layer.visible && z !== null ? offset(z) : 0
    }
    const bottom = offset(travel.casingScrews),
      top = offset(limit)
    root.position.z = -(bottom + top) / 2
  }
  return { layers, arrange }
}
