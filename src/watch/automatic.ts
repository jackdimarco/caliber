import { castShadows } from './occlusion.ts'
import { component, identify } from './component.ts'
import { Shape } from 'three'
import { pivot, tau } from '../mechanics.ts'
import { centralRotorSize } from '../sizing.ts'
import type { Drive } from '../drive.ts'
import { windingAngles, ratchetLift, reverserTeeth } from '../drive.ts'
import { appliedMark, disk, group, extrude, polishedEdge, lathe, polygon, ring } from './geometry.ts'
import { brass, gilt, silver, satin, tempered, bore, gear } from './transmission.ts'
import { fastener } from './fastener.ts'
import type { Layers } from './layers.ts'
import { bearing, separator, ballTrain } from './bearing.ts'
import { striped, rotorMetal, rotorEdge } from './surface.ts'

const x = Math.sqrt(3.375 ** 2 - 2.75 ** 2)
const drive = [x, 2.75] as const
const returnWheel = [x, -2.75] as const
const idle = [-1.91, 4.58] as const
const reductionPhase = Math.atan2(idle[1] - drive[1], idle[0] - drive[0])
const barrelPhase = Math.atan2(pivot.barrel[1] - idle[1], pivot.barrel[0] - idle[0])
const mounts = [
  [-5.63, 10.78],
  [5.56, 3.83],
  [3.21, -6.09],
] as const

function distance([a, b]: readonly [number, number], [c, d]: readonly [number, number]) {
  return Math.hypot(a - c, b - d)
}

function frame(layers: Layers) {
  const deck = component(layers.autoPlate, 'automatic plate')
  const bridge = component(layers.carrier, 'automatic bridge')
  const carrier = new Shape()
  carrier.moveTo(-8.66, 8.82)
  carrier.bezierCurveTo(-9.96, 6.11, -7.31, 3.07, -4.84, 2.76)
  carrier.quadraticCurveTo(-1.97, 1.93, -1.72, -1.2)
  carrier.bezierCurveTo(-1.1, -7.2, 3.33, -8.77, 5.41, -5.86)
  carrier.bezierCurveTo(7.01, -3.49, 4.04, -1.43, 6.76, 1.56)
  carrier.bezierCurveTo(9.27, 4.4, 5.92, 6.69, 2.17, 6.32)
  carrier.bezierCurveTo(-1.24, 6.08, -3.32, 15.34, -8.66, 8.82)
  const base = carrier.clone()
  bore(base, pivot.barrel, 1.03)
  bore(carrier, [0, 0], 1.25)
  for (const [label, point] of [
    ['forward', drive],
    ['reverse', returnWheel],
    ['reduction', idle],
    ['output', pivot.barrel],
  ] as const) {
    const [px, py] = point
    bore(carrier, point, 0.463)
    if (point !== pivot.barrel) bore(base, point, 0.275)
    const socket = component(layers.carrier, label + ' chaton')
    const jewel = component(layers.autoJewels, label + ' ruby')
    bearing(socket, point, 0.996, 0.663, 0.239, jewel)
    const journal = component(layers.autoPosts, label + ' axle', px, py)
    disk(journal, silver, 0.148, -0.295, 1.407, 0.02, 48)
    if (point !== pivot.barrel) {
      ring(deck, gilt, 0.304, 0.151, -0.267, 0.156, 0.016, 48).position.set(px, py, 0)
    }
  }
  for (const [i, [px, py]] of mounts.entries()) {
    bore(base, [px, py], 0.37)
    bore(carrier, [px, py], 0.367)
    const pillar = component(layers.autoPosts, 'automatic pillar ' + String(i + 1), px, py)
    ring(pillar, silver, 0.52, 0.241, -0.28, 1.076, 0.032, 48)
    identify(
      fastener(bridge, layers.carrierBolts, px, py, 0.996, 0.87, true, 0.61),
      'carrier screw ' + String(i + 1),
    )
  }
  const centre = component(layers.autoPosts, 'rotor stud')
  bore(base, [0, 0], 0.36)
  ring(centre, silver, 0.364, 0.217, -0.26, 1.271, 0.028, 64)
  ring(centre, gilt, 0.539, 0.218, -0.28, 0.173, 0.018, 64)
  ring(component(layers.rotorCap, 'rotor cap'), silver, 0.432, 0.349, 1.242, 0.386, 0.015, 64)
  for (const [i, [x, y, x2, y2]] of (
    [
      [3.03, 5.83, 2.82, 5.02],
      [-6.3, 12.65, -6.98, 9.21],
      [-6.96, -3.38, 0.93, -3.2],
    ] as const
  ).entries()) {
    const support = group(deck, x, y)
    const length = Math.hypot(x2 - x, y2 - y)
    support.rotation.z = Math.atan2(y2 - y, x2 - x)
    const ear = new Shape()
    ear.absarc(0, 0, 0.664, Math.PI / 2, 1.5 * Math.PI, false)
    ear.absarc(length, 0, 0.585, -Math.PI / 2, Math.PI / 2, false)
    ear.closePath()
    bore(ear, [0, 0], 0.213)
    extrude(support, [satin, silver], ear, -0.241, 0.096, 0.021, 28)
    const foot = component(layers.autoPlate, 'automatic foot ' + String(i + 1), x, y)
    ring(foot, silver, 0.462, 0.194, -1.034, 0.77, 0.026, 56)
    identify(fastener(deck, layers.autoPosts, x, y, -0.119, 0.59, true, 1.02), 'plate screw ' + String(i + 1))
  }
  const cut = new Shape()
  cut.moveTo(-7.36, 8.65)
  cut.bezierCurveTo(-5.8, 7.34, -3.88, 8.83, -3.11, 6.02)
  cut.bezierCurveTo(-2.34, 5.17, -0.22, 5.65, -1.16, 6.62)
  cut.bezierCurveTo(-2.59, 8.41, -4.51, 10.06, -7.04, 9.57)
  cut.quadraticCurveTo(-8.09, 9.36, -7.36, 8.65)
  carrier.holes.push(cut)
  const slit = new Shape()
  slit.moveTo(3.54, 3.72)
  slit.bezierCurveTo(4.12, 1.81, 2.11, -0.12, 3.21, -3.49)
  slit.bezierCurveTo(3.8, -5.79, 5.07, -4.83, 4.48, -3.14)
  slit.bezierCurveTo(3.11, 0.5, 6.29, 3.98, 3.54, 3.72)
  carrier.holes.push(slit)
  extrude(deck, satin, base, -0.245, 0.1, 0.025, 28)
  polishedEdge(extrude(bridge, silver, carrier, 0.839, 0.105, 0.039, 28, 5))
  extrude(bridge, striped.mat, carrier, 0.978, 0.018, 0.006, 28)
}

function reversingWheel(layers: Layers, side: 1 | -1) {
  const pos = side === 1 ? drive : returnWheel
  const id = side === 1 ? 'forward' : 'reverse'
  const upper = component(layers.reverserCaps, id + ' input', ...pos)
  const output = component(layers.reversers, id + ' reverser', ...pos)
  const pawls = group(layers.pawls, ...pos)
  const line = Math.atan2(pos[1], pos[0])
  gear(upper, satin, 40, 2.5, 0.609, 0.097, 0.28, 5).rotation.z =
    line + Math.PI + Math.PI / 40 + (line * 14) / 40
  ring(upper, gilt, 0.77, 0.26, 0.714, 0.049, 0.012, 48)
  gear(output, brass, 44, 2.75, 0.313, 0.095, 0.22).rotation.z = side === 1 ? 0 : Math.PI / 44
  ring(upper, silver, 1.164, 0.27, 0.598, 0.026, 0.006, 72)
  ring(upper, gilt, 0.348, 0.159, 0.593, 0.152, 0.012, 56)
  ring(output, silver, 0.279, 0.157, 0.28, 0.252, 0.018, 56)
  if (side === 1) {
    const pinion = component(output, 'reverser pinion')
    gear(pinion, satin, 10, (distance(idle, drive) * 10) / 84, 0.098, 0.17, 0.2).rotation.z = reductionPhase
    ring(pinion, silver, 0.223, 0.157, 0.103, 0.173, 0.012, 48)
  }
  ring(output, gilt, 2.372, 2.068, 0.426, 0.115, 0.014)
  for (let i = 0; i < reverserTeeth; i++) {
    const tooth = group(output)
    tooth.rotation.z = (tau * i) / reverserTeeth
    extrude(
      tooth,
      silver,
      polygon([
        [1.836, -side * 0.131],
        [2.086, -side * 0.157],
        [2.086, side * 0.287],
        [1.884, -side * 0.082],
      ]),
      0.437,
      0.095,
      0.009,
    )
  }
  const dogs = [0, Math.PI].map((angle, i) => {
    const name = id + ' ' + String(i + 1)
    const mount = group(pawls)
    mount.rotation.z = angle
    const leaf = new Shape()
    leaf.moveTo(0.516, side * 0.017)
    leaf.quadraticCurveTo(0.228, side * 0.871, 1.403, side * 0.632)
    leaf.lineTo(1.604, side * 0.385)
    leaf.quadraticCurveTo(0.299, side * 0.835, 0.588, side * 0.027)
    leaf.closePath()
    identify(extrude(mount, tempered, leaf, 0.555, 0.033, 0.005), name + ' spring')
    const dog = component(mount, name + ' pawl', 0.97, 0)
    identify(disk(mount, tempered, 0.128, 0.438, 0.159, 0.021, 28), name + ' rivet').position.x = 0.97
    ring(upper, silver, 0.192, 0.113, 0.704, 0.034, 0.009, 36).position.x = 0.97 * Math.cos(angle)
    const outline = polygon([
      [-0.32, side * 0.049],
      [0.008, side * 0.259],
      [0.846, side * 0.283],
      [0.839, side * 0.085],
      [0.185, side * -0.197],
      [-0.254, side * -0.159],
    ])
    bore(outline, [0, 0], 0.144)
    extrude(dog, satin, outline, 0.457, 0.094, 0.01, 32, 2, -0.01)
    return dog
  })
  return (input: number, angle: number) => {
    upper.rotation.z = pawls.rotation.z = input
    output.rotation.z = angle * side
    for (const dog of dogs)
      dog.rotation.z = side * (0.11 + 0.28 * ratchetLift(side * input - angle, reverserTeeth))
  }
}

function rotor(layers: Layers) {
  const weight = identify(layers.rotor, 'rotor arm')
  const arm = new Shape()
  arm.moveTo(-13.56, -1.46)
  arm.quadraticCurveTo(-13.68, -0.69, -12.9, -0.68)
  arm.bezierCurveTo(-5.52, -0.6, -3.03, 2.15, 0, 2.15)
  arm.bezierCurveTo(3.03, 2.15, 5.52, -0.6, 12.9, -0.68)
  arm.quadraticCurveTo(13.68, -0.69, 13.56, -1.46)
  arm.absarc(0, 0, 13.64, -0.107, -Math.PI + 0.107, true)
  arm.closePath()
  bore(arm, [0, 0], 1.482)
  const fan = arm.clone()
  const petals = arm.clone()
  for (const side of [-1, 1]) {
    const shoulder = new Shape()
    shoulder.moveTo(side * 3.2, -1.24)
    shoulder.bezierCurveTo(side * 4.94, -0.84, side * 10.98, -1.64, side * 10.51, -3.03)
    shoulder.bezierCurveTo(side * 10.16, -4.18, side * 9.37, -5.49, side * 8.58, -5.92)
    shoulder.bezierCurveTo(side * 6.88, -6.81, side * 1.75, -1.73, side * 3.2, -1.24)
    const leaf = new Shape()
    leaf.moveTo(side * 2.07, -3.01)
    leaf.bezierCurveTo(side * 3.09, -2.63, side * 7.89, -7.02, side * 6.72, -8.36)
    leaf.bezierCurveTo(side * 5.81, -9.33, side * 3.12, -10.63, side * 2.23, -10.28)
    leaf.bezierCurveTo(side * 1.31, -9.92, side * 1.04, -3.37, side * 2.07, -3.01)
    petals.holes.push(shoulder, leaf)
  }
  for (const sign of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const a = 0.211 + i * 0.381
      const cut = new Shape()
      const point = (r: number, b: number) => [sign * r * Math.cos(b), -r * Math.sin(b)] as const
      cut.moveTo(...point(4.03, a + 0.059))
      cut.quadraticCurveTo(...point(3.21, a + 0.185), ...point(4.03, a + 0.257))
      cut.lineTo(...point(10.33, a + 0.327))
      cut.quadraticCurveTo(...point(11.18, a + 0.17), ...point(10.33, a + 0.031))
      cut.closePath()
      fan.holes.push(cut)
    }
  for (const sign of [-1, 1]) {
    const hole = new Shape()
    hole.moveTo(sign * 2.52, -1.64)
    hole.bezierCurveTo(sign * 5.8, -1.64, sign * 11.04, -1.72, sign * 10.23, -3.39)
    hole.bezierCurveTo(sign * 9.22, -6.13, sign * 6.96, -8.66, sign * 3.54, -9.47)
    hole.bezierCurveTo(sign * 1.72, -9.94, sign * 1.1, -1.64, sign * 2.52, -1.64)
    arm.holes.push(hole)
  }
  function carrier(profile: Shape) {
    const frame = group(weight)
    polishedEdge(extrude(frame, silver, profile, 1.287, 0.213, 0.07, 44, 5))
    extrude(frame, satin, profile, 1.567, 0.018, 0.009, 32)
    return frame
  }
  const profiles = { rotor: arm, compact: fan, petite: petals }
  const frames = new Map<keyof typeof profiles, ReturnType<typeof carrier>>()
  let active: ReturnType<typeof carrier> | undefined
  appliedMark(weight, rotorEdge.mat, 0.956, 0.082).position.set(0, -6.84, 1.59)
  const mass = component(layers.rotorRim, 'rotor rim')
  const bolts = group(layers.rimBolts)
  const flange = new Shape()
  flange.absarc(0, 0, 14.344, -0.072, -Math.PI + 0.072, true)
  flange.absarc(0, 0, 11.338, -Math.PI + 0.092, -0.092, false)
  flange.closePath()
  polishedEdge(extrude(mass, rotorEdge.mat, flange, 1.27, 0.311, 0.069, 44, 5))
  const face = new Shape()
  face.absarc(0, 0, 14.19, -0.084, -Math.PI + 0.084, true)
  face.absarc(0, 0, 11.487, -Math.PI + 0.103, -0.103, false)
  face.closePath()
  extrude(mass, rotorMetal.mat, face, 1.652, 0.022, 0.012, 44)
  for (const radius of [11.613, 13.889, 14.018]) {
    const band = new Shape()
    const angle = Math.asin(1.41 / radius)
    band.absarc(0, 0, radius, -angle, -Math.PI + angle, true)
    band.absarc(0, 0, radius - 0.068, -Math.PI + angle, -angle, false)
    band.closePath()
    extrude(mass, rotorEdge.mat, band, 1.683, 0.017, 0.011, 64, 2)
  }
  for (const sign of [-1, 1]) {
    for (const angle of [0.218, 0.762]) {
      const px = 12.78 * Math.cos(angle) * sign,
        py = -12.78 * Math.sin(angle)
      identify(
        fastener(mass, bolts, px, py, 1.686, 0.566, true, 0.346),
        'rim screw ' + String(bolts.children.length),
      ).rotation.z = -angle * sign
    }
  }
  const race = layers.bearing
  const outer = component(race, 'rotor outer race')
  const cage = component(layers.cage, 'rotor cage')
  const row = group(layers.balls)
  ring(outer, gilt, 1.469, 1.284, 1.224, 0.432, 0.061, 96)
  ring(component(race, 'rotor inner race'), silver, 0.884, 0.445, 1.224, 0.433, 0.058, 80)
  const rollBalls = ballTrain(cage, row, false)
  for (let i = 0; i < 13; i++) {
    const angle = (tau * i) / 13
    const separator = group(cage)
    separator.rotation.z = angle + Math.PI / 13
    disk(separator, satin, 0.053, 1.32, 0.281, 0.021, 28).position.x = 1.084
  }
  const cap = component(layers.rotorCap, 'rotor cap')
  lathe(cap, silver, [
    [0.351, 1.029],
    [0.351, 1.66],
    [0.838, 1.66],
    [0.872, 1.685],
    [0.809, 1.717],
    [0.22, 1.717],
    [0.22, 1.029],
  ])
  identify(fastener(cap, layers.rotorCap, 0, 0, 1.694, 0.796), 'rotor screw')
  const pinion = identify(layers.rotorDrive, 'rotor pinion')
  gear(pinion, silver, 14, 0.875, 0.588, 0.143, 0.42)
  ring(pinion, satin, 0.686, 0.43, 0.728, 0.481, 0.034, 56)
  ring(pinion, silver, 1.474, 0.449, 1.105, 0.099, 0.021)
  ring(pinion, silver, 1.451, 1.312, 1.202, 0.019, 0.006, 96)
  separator(cage, 13, 1.084, 0.148, 1.596)
  return (angle: number, pitch: number, axial: number) => {
    const size = centralRotorSize(pitch)
    let frame = frames.get(size)
    if (!frame) {
      frame = carrier(profiles[size])
      castShadows(frame)
      frames.set(size, frame)
    }
    if (active !== frame) {
      if (active) active.visible = false
      frame.visible = true
      active = frame
    }
    mass.rotation.z = bolts.rotation.z = pinion.rotation.z = outer.rotation.z = angle
    rollBalls(angle, axial)
  }
}

export function automatic(layers: Layers) {
  frame(layers)
  const roll = rotor(layers)
  const left = reversingWheel(layers, 1)
  const right = reversingWheel(layers, -1)
  const output = component(layers.reduction, 'output wheel', ...pivot.barrel)
  const middle = component(layers.reduction, 'reduction wheel', ...idle)
  const intermediate = component(middle, 'reduction pinion')
  const m = distance(idle, pivot.barrel) / 82
  gear(output, brass, 72, 72 * m, -0.078, 0.1, 0.367, 6).rotation.z = barrelPhase + Math.PI / 72
  ring(intermediate, silver, 0.221, 0.157, -0.076, 0.182, 0.012, 48)
  ring(middle, gilt, 0.41, 0.157, 0.106, 0.127, 0.016, 48)
  gear(intermediate, satin, 10, 10 * m, -0.08, 0.157, 0.191).rotation.z = barrelPhase
  gear(middle, brass, 74, (74 * distance(idle, drive)) / 84, 0.116, 0.103, 0.2, 5).rotation.z =
    reductionPhase + Math.PI / 74
  ring(output, silver, 0.657, 0.162, -0.469, 0.561, 0.036)
  return (state: Drive, pitch: number, depth: number) => {
    const angles = windingAngles(state)
    layers.rotor.rotation.z = state.rotor
    roll(state.rotor, pitch, pitch / depth)
    left(angles.input, angles.wheels)
    right(angles.input, angles.wheels)
    output.rotation.z = angles.arbor
    middle.rotation.z = angles.intermediate
  }
}
