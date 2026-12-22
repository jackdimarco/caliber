import { component, identify } from './component.ts'
import { Shape } from 'three'
import { pivot, tau } from '../mechanics.ts'
import type { Drive } from '../drive.ts'
import { windingAngles, ratchetLift } from '../drive.ts'
import { disk, extrude, group, ring, polishedEdge } from './geometry.ts'
import type { Layers } from './layers.ts'
import { silver, satin, gilt, brass, gear, bore, tempered } from './transmission.ts'
import { striped, rotorEdge, rotorMetal } from './surface.ts'
import { separator, ballTrain } from './bearing.ts'
import { fastener } from './fastener.ts'

export const microCenter = [4.67, 8.36] as const
export function microRotor(layers: Layers) {
  const train = layers.microTrain
  const bridge = identify(layers.microBridge, 'offset bridge')
  const wheel = component(layers.microMass, 'offset mass', ...microCenter)
  const bolts = layers.microClamps
  const [x, y] = microCenter
  const [bx, by] = pivot.barrel
  const distance = Math.hypot(x - bx, y - by)
  const angle = Math.atan2(y - by, x - bx)
  const step = distance / (72 + 10 + 74 + 10)
  const p = [bx + 82 * step * Math.cos(angle), by + 82 * step * Math.sin(angle)] as const
  const barrel = component(train, 'offset output', bx, by)
  const middle = component(train, 'offset wheel', ...p)
  const intermediate = component(middle, 'offset pinion')
  const pinion = component(train, 'offset driver', ...microCenter)
  gear(barrel, brass, 72, 72 * step, -0.113, 0.114, 0.49, 6).rotation.z = angle + Math.PI / 72
  gear(intermediate, satin, 10, 10 * step, -0.109, 0.127, 0.21).rotation.z = angle
  gear(middle, brass, 74, 74 * step, 0.074, 0.105, 0.232, 6).rotation.z = angle + Math.PI / 74
  gear(pinion, satin, 10, 10 * step, 0.067, 0.135, 0.187).rotation.z = angle
  ring(pinion, silver, 0.304, 0.175, 0.188, 0.314, 0.015, 48)
  const ratchet = component(layers.microDogs, 'offset ratchet', x, y)
  ring(ratchet, gilt, 0.608, 0.193, 0.507, 0.071, 0.016, 72)
  ring(barrel, silver, 0.549, 0.186, -0.47, 0.525, 0.032, 64)
  ring(middle, gilt, 0.398, 0.179, 0.021, 0.067, 0.015, 48)
  ring(intermediate, silver, 0.243, 0.179, -0.114, 0.137, 0.011, 48)
  const cap = new Shape()
  cap.moveTo(-7.12, 5.6)
  cap.bezierCurveTo(-6, 3.25, -3.8, 6.52, -0.32, 5.8)
  cap.lineTo(5.11, 7.39)
  cap.bezierCurveTo(7.2, 8.54, 5.36, 10.32, 3.88, 9.54)
  cap.lineTo(-5.99, 7.79)
  cap.quadraticCurveTo(-7.83, 7.49, -7.12, 5.6)
  for (const [name, point] of [
    ['barrel', pivot.barrel],
    ['idler', p],
    ['mass', microCenter],
  ] as const) {
    bore(cap, point, point === microCenter ? 0.378 : 0.33)
    const post = component(bridge, 'offset ' + name + ' post', ...point)
    disk(
      post,
      silver,
      0.167,
      point === microCenter ? -1.032 : -0.32,
      point === microCenter ? 1.982 : 0.782,
      0.021,
      32,
    )
    if (point !== microCenter) ring(post, gilt, 0.527, 0.224, 0.441, 0.023, 0.008, 56)
    if (point !== microCenter) {
      ring(post, silver, 0.319, 0.165, 0.243, 0.207, 0.016, 44)
      identify(
        fastener(post, group(bolts, ...point), 0, 0, 0.449, 0.58, true, 0.68),
        'offset ' + name + ' screw',
      )
    }
  }
  polishedEdge(extrude(bridge, silver, cap, 0.287, 0.117, 0.033, 32, 5))
  extrude(bridge, striped.mat, cap, 0.437, 0.011, 0.005, 32)
  for (const [i, [fx, fy]] of (
    [
      [5.94, 8.36],
      [4.82, 6.968],
    ] as const
  ).entries()) {
    const foot = component(bridge, 'offset foot ' + String(i + 1), fx, fy)
    ring(foot, satin, 0.359, 0.154, -1.031, 1.305, 0.015, 48)
    ring(bridge, silver, 0.43, 0.166, 0.262, 0.179, 0.024, 52).position.set(fx, fy, 0)
    identify(fastener(bridge, bolts, fx, fy, 0.389, 0.452, true, 1.87), 'offset clamp ' + String(i + 1))
  }
  const rim = group(bridge, x, y)
  ring(rim, satin, 6.27, 6.02, 0.221, 0.194, 0.071, 160)
  ring(rim, gilt, 6.16, 6.054, 0.395, 0.052, 0.02, 160)
  const mass = new Shape()
  mass.absarc(0, 0, 5.86, -0.081, -Math.PI + 0.081, true)
  mass.bezierCurveTo(-5.88, 1.8, -2.85, 0.44, -0.86, 1.3)
  mass.quadraticCurveTo(0, 1.79, 0.86, 1.3)
  mass.bezierCurveTo(2.85, 0.44, 5.88, 1.8, 5.86, -0.47)
  bore(mass, [0, 0], 1.224)
  polishedEdge(extrude(wheel, rotorEdge.mat, mass, 0.695, 0.242, 0.092, 56, 5))
  extrude(wheel, rotorMetal.mat, mass, 1.028, 0.021, 0.009, 64)
  for (const r of [5.61, 5.48, 4.3]) {
    const arc = new Shape()
    arc.absarc(0, 0, r, -0.14, -Math.PI + 0.14, true)
    arc.absarc(0, 0, r - 0.062, -Math.PI + 0.14, -0.14, false)
    extrude(wheel, rotorEdge.mat, arc, 1.054, 0.029, 0.009, 48)
  }
  for (let i = -5; i <= 5; i++) {
    const ray = group(wheel)
    ray.rotation.z = (tau * i) / 26
    disk(
      ray,
      i % 5 === 0 ? tempered : silver,
      i % 5 === 0 ? 0.16 : 0.08,
      1.058,
      0.047,
      0.016,
      24,
    ).position.y = -4.9
  }
  const outer = component(wheel, 'offset outer race')
  ring(outer, silver, 1.22, 0.975, 0.741, 0.351, 0.039, 80)
  const inner = component(layers.microBalls, 'offset inner race', x, y)
  ring(inner, gilt, 0.667, 0.186, 0.781, 0.34, 0.052, 80)
  const lock = group(layers.microDogs, x, y)
  const shelf = component(lock, 'offset carrier')
  ring(shelf, silver, 1.04, 0.962, 0.536, 0.199, 0.022, 72)
  ring(shelf, silver, 1.002, 0.789, 0.686, 0.052, 0.012, 72)
  const click = new Shape()
  click.moveTo(0.76, -0.038)
  click.quadraticCurveTo(0.854, 0.812, 0.009, 0.773)
  click.lineTo(0.027, 0.891)
  click.quadraticCurveTo(0.897, 0.837, 0.813, -0.087)
  click.closePath()
  const clicks = [0, Math.PI].map((a, i) => {
    const mount = group(lock)
    mount.rotation.z = a
    const dog = component(mount, 'offset pawl ' + String(i + 1), 0, 0.836)
    identify(
      disk(mount, tempered, 0.076, 0.558, 0.18, 0.016, 24),
      'offset pivot ' + String(i + 1),
    ).position.y = 0.836
    const spring = extrude(dog, tempered, click, 0.595, 0.057, 0.009)
    spring.position.y = -0.836
    return dog
  })
  for (let i = 0; i < 18; i++) {
    const tooth = group(ratchet)
    tooth.rotation.z = (i * tau) / 18
    const ramp = new Shape()
    ramp.moveTo(0.53, -0.133)
    ramp.lineTo(0.741, -0.105)
    ramp.lineTo(0.58, 0.076)
    ramp.lineTo(0.53, 0.073)
    ramp.closePath()
    extrude(tooth, satin, ramp, 0.548, 0.114, 0.006)
  }
  const cage = component(layers.microBalls, 'offset cage', x, y)
  separator(cage, 12, 0.821, 0.111, 0.827)
  const rollBalls = ballTrain(cage, group(layers.microBalls, x, y), true)
  identify(
    fastener(inner, group(layers.microBolts, x, y), 0, 0, 1.1, 0.77, true, 0.263),
    'offset bearing screw',
  )
  return (state: Drive) => {
    const angles = windingAngles(state)
    lock.rotation.z = wheel.rotation.z = state.rotor
    rollBalls(state.rotor)
    for (const click of clicks) click.rotation.z = 0.057 * ratchetLift(state.rotor - angles.wheels, 18)
    barrel.rotation.z = angles.arbor
    middle.rotation.z = angles.intermediate
    ratchet.rotation.z = pinion.rotation.z = angles.wheels
  }
}
