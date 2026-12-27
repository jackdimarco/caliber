import { architecture, dimensions, isForm } from '../sizing.ts'
import { component, identify } from './component.ts'
import { MathUtils, Texture, Mesh, MeshBasicMaterial, Path, PlaneGeometry, Shape } from 'three'
import type { Group } from 'three'
import { pivot, tau, springOuter, plateDepth } from '../mechanics.ts'
import {
  disk,
  extrude,
  polishedEdge,
  group,
  lathe,
  polygon,
  artwork,
  place,
  ring,
  signature,
} from './geometry.ts'
import { bearing } from './bearing.ts'
import { fastener, screwMotion } from './fastener.ts'
import { assembly } from './layers.ts'
import type { Layers } from './layers.ts'
import { alloys, capRuby, metal, ruby, striped, surface } from './surface.ts'
import { buildTrain } from './train.ts'
import { gearOutline } from './gearing.ts'
import { squareSocket } from './barrel.ts'
import { clickAxis, clickShape, clickAngle } from './click.ts'
import { crownAxis, crownRadius, ratchetRadius, windingAngles } from '../drive.ts'
import type { Drive } from '../drive.ts'
import { bore } from './transmission.ts'
import { motionWork, keyless } from './motion-work.ts'
import { automatic } from './automatic.ts'
import type { CaseMaterials } from './surface.ts'
import { stopped } from '../functions.ts'
import type { Motion } from '../mechanics.ts'
import { microRotor } from './micro.ts'
import { displayModules } from './modules.ts'
import { diameters, hasRegister, original, reference, winding } from '../design.ts'
import type { Design } from '../design.ts'

const polished = metal().mat
const gold = metal(alloys.yellow).mat
const shadow = new MeshBasicMaterial({ color: 0x222024 })
const jewel = ruby
const blue = metal([0.125, 0.294, 0.58], 1).mat
const brushed = metal([0.83, 0.851, 0.881], 1).mat
const spiral = metal([0.837, 0.862, 0.894], 8).mat
const bridgeTop = -1.04

type Fixing = readonly [number, number, number]
const upperBolts = [
  [-14.11, 5.79, 0.664],
  [7.26, 9.74, 0.88],
  [-3.23, 14.136, 0.82],
] as const
const trainBolts = [
  [-12.6, -7.49, 0.88],
  [-4.78, -13.85, 0.89],
] as const
const escapeBolts = [[10.31, -9.048, 0.902]] as const
const palletBolts = [[12.485, -5.23, 0.669]] as const
const balanceBolts = [[14.954, 1.714, 0.86]] as const
const balanceTop = -0.786

function supports(bolts: readonly Fixing[], height: number) {
  return bolts.map(([x, y, scale]) => ({ x, y, scale, radius: 0.68 * scale, top: height - 0.439 }))
}
export const posts = [
  ...supports([...upperBolts, ...trainBolts, ...escapeBolts, ...palletBolts], bridgeTop),
  ...supports(balanceBolts, balanceTop),
]

function ratchet(
  layers: Layers,
  x: number,
  y: number,
  radius: number,
  count: number,
  phase: number,
  keyed: boolean,
) {
  const name = keyed ? 'ratchet' : 'crown wheel'
  const root = component(keyed ? layers.winding : layers.crownWheel, name)
  const ratchet = group(root, x, y, bridgeTop)
  const plate = gearOutline(count, radius)
  if (keyed) squareSocket(plate, -phase)
  else bore(plate, [0, 0], 0.47)
  extrude(ratchet, [brushed, polished], plate, 0.046, 0.171, 0.015, 12, 2, -0.015).rotation.z = phase
  ring(ratchet, keyed ? spiral : brushed, radius - 0.325, keyed ? 0.525 : 0.45, 0.209, 0.102, 0.055, 192)
  ring(ratchet, polished, radius - 0.59, radius - 0.69, 0.31, 0.032, 0.015)
  ring(ratchet, shadow, radius - 0.79, radius - 0.738, 0.312, 0.007, 0.001)
  lathe(
    ratchet,
    polished,
    [
      [1.486, 0.308],
      [1.418, 0.343],
      [1.366, 0.377],
      [1.295, 0.38],
      [1.256, 0.363],
      [1.225, 0.308],
    ],
    128,
    0.51,
  )
  if (!keyed) {
    ring(ratchet, polished, 0.47, 0.309, 0.04, 0.257, 0.019, 72)
    ring(ratchet, polished, 0.324, 0.244, -0.422, 0.47, 0.015, 56)
  }
  const screw = identify(
    fastener(root, layers.screws, x, y, bridgeTop + 0.343, keyed ? 1.1 : 0.774, true, keyed ? 1 : 0.31),
    name + ' screw',
  )
  return { ratchet, screw }
}

function bridge(root: Group, screws: Group, shape: Shape, fixings: readonly Fixing[], top = bridgeTop) {
  for (const [i, [x, y, s]] of fixings.entries()) {
    bore(shape, [x, y], 0.44 * s)
    const sink = group(root, x, y, top)
    sink.scale.setScalar(s)
    lathe(
      sink,
      polished,
      [
        [0.927, -0.008],
        [0.894, 0.023],
        [0.836, 0.026],
        [0.786, 0.005],
      ],
      64,
      0.39,
    )
    identify(fastener(root, screws, x, y, top, s), root.name + ' screw ' + String(i + 1))
  }
  function machine(profile: Shape) {
    const body = group(root)
    polishedEdge(extrude(body, polished, profile, top - 0.34, 0.224, 0.106, 48, 5))
    extrude(body, striped.mat, profile, top - 0.018, 0.009, 0.008, 32)
    return body
  }
  const solid = machine(shape)
  if (root.name !== 'barrel bridge') return
  const open = shape.clone()
  for (const [start, end, r] of [
    [1.202, 1.666, 11.6],
    [2.1, 2.425, 12.47],
  ] as const) {
    const window = new Path()
    window.absarc(0, 0, 14.56, start, end, false)
    window.absarc(0, 0, r, end, start, true)
    window.closePath()
    open.holes.push(window)
  }
  const pierced = machine(open)
  return (compact: boolean) => {
    pierced.visible = compact
    solid.visible = !compact
  }
}

function journal(layers: Layers, station: Exclude<keyof typeof pivot, 'barrel'>, scale = 1) {
  const surface = station === 'balance' ? balanceTop : bridgeTop
  const hole = (station === 'lever' ? 0.126 : 0.145) / scale
  bearing(
    component(layers.bearings, station + ' upper setting'),
    pivot[station],
    surface,
    scale,
    hole,
    component(layers.upperJewels, station + ' upper jewel'),
  )
}

function upper(layers: Layers) {
  const root = identify(layers.bridges, 'barrel bridge')
  const plate = new Shape()
  plate.moveTo(5.6, 7)
  plate.bezierCurveTo(2.7, 6.51, 3.02, 1.56, 1.03, -0.62)
  plate.quadraticCurveTo(0.2, -1.78, -1.62, -1.12)
  plate.bezierCurveTo(-6.6, 0.81, -8.82, 1.56, -12.69, -3.15)
  plate.lineTo(-14.9, -4.21)
  plate.absarc(0, 0, 16.03, -2.87, -5.34, true)
  plate.quadraticCurveTo(8.84, 7.25, 5.6, 7)
  bore(plate, pivot.barrel, 0.761)
  bore(plate, pivot.center, 0.8)
  bore(plate, crownAxis, 0.449)
  bore(plate, [1.02, 4.53], 0.181)
  bore(plate, [-1.063, 1.301], 0.145)
  const finishBridge = bridge(root, layers.deckScrews, plate, upperBolts)
  journal(layers, 'center')
  identify(ring(layers.bearings, gold, 0.656, 0.526, -1.48, 0.432, 0.021), 'barrel bush').position.set(
    ...pivot.barrel,
    0,
  )
  identify(
    ring(layers.bearings, polished, 0.758, 0.642, -1.048, 0.014, 0.006, 84),
    'barrel bush',
  ).position.set(...pivot.barrel, 0)
  const phase = Math.atan2(crownAxis[1] - pivot.barrel[1], crownAxis[0] - pivot.barrel[0])
  const barrel = ratchet(layers, ...pivot.barrel, ratchetRadius, 68, phase, true)
  const crown = ratchet(layers, ...crownAxis, crownRadius, 32, phase + Math.PI / 32, false)
  const click = group(identify(layers.click, 'click'), ...clickAxis, bridgeTop + 0.066)
  const pawl = clickShape()
  bore(pawl, [0, 0], 0.252)
  extrude(click, brushed, pawl, 0, 0.193, 0.012, 32, 3, -0.012)
  identify(
    fastener(layers.click, layers.screws, 1.02, 4.53, bridgeTop + 0.28, 0.58, true, 0.66),
    'click screw',
  )
  const blade = new Shape()
  blade.moveTo(-1.17, 1.19)
  blade.bezierCurveTo(0.656, 1.53, 1.784, 2.124, 1.479, 3.628)
  blade.lineTo(1.279, 3.628)
  blade.bezierCurveTo(1.492, 2.294, 0.315, 1.872, -1.19, 1.446)
  blade.closePath()
  identify(layers.clickSpring, 'click spring')
  const leaf = extrude(layers.clickSpring, blue, blade, bridgeTop + 0.093, 0.151, 0.009, 36, 2, -0.009)
  leaf.frustumCulled = false
  const attr = leaf.geometry.getAttribute('position')
  const rest = attr.clone()
  ring(layers.clickSpring, blue, 0.203, 0.137, bridgeTop + 0.085, 0.159, 0.019, 44).position.set(
    -1.063,
    1.301,
    0,
  )
  identify(
    fastener(layers.clickSpring, layers.screws, -1.063, 1.301, bridgeTop + 0.263, 0.473, true, 0.71),
    'click spring screw',
  )
  let last = NaN
  return (angles: ReturnType<typeof windingAngles>, compact: boolean) => {
    finishBridge?.(compact)
    barrel.ratchet.rotation.z = angles.arbor
    barrel.screw.rotation.z = angles.arbor + 0.28
    crown.ratchet.rotation.z = angles.crown
    crown.screw.rotation.z = angles.crown - 0.38
    if (angles.arbor === last) return
    last = angles.arbor
    const t = clickAngle(angles.arbor + phase)
    click.rotation.z = t
    const dx = 0.248 * (Math.cos(t) - 1) + 0.908 * Math.sin(t)
    const dy = 0.248 * Math.sin(t) - 0.908 * (Math.cos(t) - 1)
    for (let i = 0; i < attr.count; i++) {
      const s = Math.max(0, (rest.getY(i) - 1.54) / 2.088)
      attr.setXY(i, rest.getX(i) + s * s * dx, rest.getY(i) + s * s * dy)
    }
    attr.needsUpdate = true
    leaf.geometry.computeVertexNormals()
  }
}

function lower(layers: Layers) {
  const screws = layers.deckScrews
  const train = new Shape()
  train.moveTo(-15.2, -4.9)
  train.bezierCurveTo(-11.89, -5.85, -9.66, -4.04, -7.24, -2.58)
  train.bezierCurveTo(-5.17, -1.22, -3.11, -4.85, -5.38, -5.82)
  train.bezierCurveTo(-9.83, -6.52, -9.98, -10.17, -4.88, -10.7)
  train.bezierCurveTo(-2.34, -10.91, -2.12, -8.02, -0.51, -7.57)
  train.bezierCurveTo(1.37, -7.04, 2.06, -9.11, 1.31, -10.22)
  train.quadraticCurveTo(0.63, -11.63, 2.05, -12.51)
  train.lineTo(4.07, -15.21)
  train.absarc(0, 0, 15.7, -1.308, -2.837, true)
  bore(train, pivot.third, 0.757)
  bore(train, pivot.fourth, 0.8)
  bridge(identify(layers.trainBridge, 'train bridge'), screws, train, trainBolts)
  journal(layers, 'third', 0.94)
  journal(layers, 'fourth')
  const fork = new Shape()
  fork.moveTo(13.821, -5.89)
  fork.bezierCurveTo(11.977, -7.522, 9.42, -7.93, 7.44, -6.763)
  fork.bezierCurveTo(5.92, -5.82, 4.35, -7.81, 5.94, -8.934)
  fork.quadraticCurveTo(9.21, -11.42, 7.54, -13.63)
  fork.absarc(0, 0, 15.58, -1.065, -0.379, false)
  bore(fork, pivot.escape, 0.7)
  bridge(identify(layers.escapeBridge, 'escape bridge'), screws, fork, escapeBolts)
  journal(layers, 'escape', 0.85)
  const pallet = new Shape()
  pallet.moveTo(7.492, -5.206)
  pallet.bezierCurveTo(6.29, -5.313, 6.047, -3.104, 7.596, -3.349)
  pallet.bezierCurveTo(10.6, -3.56, 11.301, -4.02, 12.554, -4.192)
  pallet.bezierCurveTo(13.897, -4.381, 13.771, -6.375, 12.374, -6.184)
  pallet.quadraticCurveTo(9.37, -4.882, 7.492, -5.206)
  bore(pallet, pivot.lever, 0.64)
  bridge(identify(layers.forkBridge, 'fork bridge'), screws, pallet, palletBolts)
  journal(layers, 'lever', 0.766)
}

const scaleCenter = 0.187

function capSetting(index: Group, endstone: Group, retainer: Group) {
  const profile = [
    [0, 0.212],
    [0.53, 0.212],
    [0.549, 0.226],
    [0.549, 0.271],
  ] as [number, number][]
  for (let i = 24; i >= 0; i--) {
    const r = i / 24
    profile.push([0.548 * r, 0.349 - 0.046 * r * r - 0.028 * r ** 8])
  }
  identify(retainer, 'upper lyre')
  const cap = identify(lathe(endstone, capRuby, profile, 96), 'upper cap')
  cap.position.z = 0.011
  const bezel = component(index, 'upper cap setting')
  ring(bezel, gold, 0.872, 0.712, 0.136, 0.083, 0.02, 72)
  const seat = lathe(
    bezel,
    gold,
    [
      [0.735, 0.126],
      [0.735, 0.254],
      [0.704, 0.284],
      [0.644, 0.291],
      [0.594, 0.279],
      [0.55, 0.253],
      [0.55, 0.222],
      [0.697, 0.222],
      [0.697, 0.126],
    ],
    96,
  )
  const spring = new Shape()
  for (let side = 0; side < 2; side++) {
    const path = side ? new Path() : spring
    for (let j = 0; j < 192; j++) {
      const a = tau * (side ? 1 - j / 192 : j / 192)
      const c = 0.5 + 0.5 * Math.cos(3 * a)
      const radius = 0.773 - 0.303 * c ** 3 + 0.204 * (1 - c) ** 10 + (side ? -0.05 : 0.05)
      const x = radius * Math.cos(a),
        y = radius * Math.sin(a)
      if (j === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
    }
    path.closePath()
    if (side) spring.holes.push(path)
  }
  const clip = polishedEdge(extrude(retainer, gold, spring, 0.326, 0.047, 0.013))
  for (let i = 0; i < 3; i++) {
    const lug = component(index, 'lyre stud ' + String(i + 1))
    lug.rotation.z = (tau * (i + 0.5)) / 3
    disk(lug, polished, 0.122, 0.034, 0.29, 0.014, 40).position.x = 0.967
    const head = group(retainer)
    head.rotation.z = lug.rotation.z
    disk(head, blue, 0.091, 0.374, 0.036, 0.016, 40).position.x = 0.967
  }
  return { cap, seat, clip }
}

export const curbOffset = 1.78
export const pinRadius = 0.0425
export const pinCenters = [3.716, 4.002] as const
function curb(index: Group) {
  const arm = group(index)
  arm.rotation.z = curbOffset
  const blade = new Shape()
  blade.moveTo(1.301, -0.22)
  blade.bezierCurveTo(2.2, -0.11, 3.03, 0.16, 3.64, -0.164)
  blade.lineTo(4.08, -0.164)
  blade.absarc(4.08, 0, 0.164, -Math.PI / 2, Math.PI / 2, false)
  blade.lineTo(3.701, 0.164)
  blade.bezierCurveTo(2.94, 0.436, 2.32, 0.131, 1.301, 0.22)
  blade.closePath()
  polishedEdge(extrude(arm, polished, blade, 0.09, 0.095, 0.03, 32))
  extrude(arm, brushed, blade, 0.216, 0.008, 0.005, 32)
  const pins = pinCenters.map((x) => {
    ring(arm, gold, 0.117, 0.052, 0.216, 0.038, 0.014, 40).position.x = x
    return identify(
      disk(arm, polished, pinRadius, -0.964, 1.236, 0.01, 32),
      'curb ' + (x === pinCenters[0] ? 'inner' : 'outer'),
    ).translateX(x)
  })
  return { arm, pins }
}

type RegulatorLayers = Pick<Layers, 'regulator' | 'retainer' | 'endstone' | 'capFrame'>

function regulator(cock: Group, layers?: RegulatorLayers) {
  const mount = (parent: Group = cock) => group(parent, ...pivot.balance, balanceTop)
  const base = mount()
  const setting = capSetting(mount(layers?.capFrame), mount(layers?.endstone), mount(layers?.retainer))
  const index = identify(mount(layers?.regulator), 'regulator')
  index.rotation.z = scaleCenter
  const collar = component(cock, 'regulator seat', ...pivot.balance, balanceTop)
  lathe(
    collar,
    gold,
    [
      [1.166, 0.002],
      [1.348, 0.002],
      [1.348, 0.044],
      [1.233, 0.044],
      [1.233, 0.263],
      [1.162, 0.263],
      [1.162, 0.002],
    ],
    88,
  )
  ring(index, polished, 1.428, 1.246, 0.082, 0.176, 0.035, 128)
  ring(index, brushed, 1.364, 1.292, 0.253, 0.008, 0.003, 128)
  const arm = polygon([
    [1.283, -0.246],
    [1.769, -0.148],
    [3.079, -0.135],
    [4.225, 0],
    [3.079, 0.135],
    [1.769, 0.148],
    [1.283, 0.246],
  ])
  const pointer = extrude(index, polished, arm, 0.142, 0.119, 0.034)
  extrude(
    index,
    blue,
    polygon([
      [1.461, -0.115],
      [2.956, -0.078],
      [4.114, 0],
      [2.956, 0.078],
      [1.461, 0.115],
    ]),
    0.294,
    0.012,
    0.009,
  )
  const marks = group(base)
  for (let i = -4; i <= 4; i++) {
    const tick = group(marks)
    tick.rotation.z = scaleCenter + 0.055 * i
    const length = i % 2 === 0 ? 0.432 : 0.26
    const edge = i === 0 ? 0.039 : 0.023
    extrude(
      tick,
      shadow,
      polygon([
        [4.735 - length, -edge],
        [4.735, -edge],
        [4.735, edge],
        [4.735 - length, edge],
      ]),
      -0.002,
      0.011,
      0.004,
    )
  }
  for (const sign of [-1, 1]) {
    const angle = scaleCenter + 0.299 * sign
    const symbol = group(marks, 4.551 * Math.cos(angle), 4.551 * Math.sin(angle))
    for (let i = 0; i < (sign === 1 ? 2 : 1); i++) {
      extrude(
        symbol,
        shadow,
        polygon([
          [-0.176, -0.028],
          [0.176, -0.028],
          [0.176, 0.028],
          [-0.176, 0.028],
        ]),
        -0.001,
        0.013,
        0.004,
      ).rotation.z = (i * Math.PI) / 2
    }
  }
  return { pointer, marks, index, ...setting, ...curb(index) }
}

export function balanceCock(root: Group, screws: Group, layers?: RegulatorLayers) {
  const support = component(identify(root, 'balance cock'), 'balance cock')
  const cock = new Shape()
  cock.moveTo(8.471, 2.42)
  cock.bezierCurveTo(6.52, 1.62, 7.58, -0.99, 9.33, -0.49)
  cock.bezierCurveTo(13.68, 0.77, 13.71, -1.93, 15.68, -3)
  cock.absarc(0, 0, 15.85, -0.189, 0.4, false)
  cock.quadraticCurveTo(12.89, 3.14, 8.471, 2.42)
  bore(cock, pivot.balance, 0.89)
  bore(cock, [pivot.balance[0] + springOuter, pivot.balance[1]], 0.225)
  bridge(support, screws, cock, balanceBolts, balanceTop)
  if (!layers) bearing(support, pivot.balance, balanceTop, 1.136)
  const stud = component(root, 'spring stud', pivot.balance[0] + springOuter, pivot.balance[1])
  disk(stud, polished, 0.116, -1.704, 0.945, 0.022, 32)
  const mount = group(support, pivot.balance[0] + springOuter, pivot.balance[1], balanceTop)
  ring(mount, polished, 0.251, 0.146, 0, 0.061, 0.026, 48)
  identify(disk(mount, blue, 0.137, 0.008, 0.078, 0.021, 48), 'stud clamp')
  return { stud, support, ...regulator(root, layers) }
}

function lettering(ctx: CanvasRenderingContext2D, model: Design['caliber'], size: Design['size']) {
  function label(text: string, angle: number, spacing: number) {
    ctx.save()
    ctx.rotate(angle - ((text.length - 1) * spacing) / 2)
    ctx.font = '.842px Inter'
    for (const c of text) {
      ctx.fillText(c, 0, -16.231)
      ctx.rotate(spacing)
    }
    ctx.restore()
  }
  label(
    model === 'chronograph'
      ? 'CHRONOGRAPH'
      : hasRegister(model)
        ? 'SMALL SECONDS'
        : architecture(model) === 'twoHand'
          ? 'TWO HAND'
          : 'CENTER SECONDS',
    0,
    0.0528,
  )
  label('3 HZ', Math.PI, 0.057)
  label('MECHANICAL', Math.PI / 2, 0.054)
  label(String(diameters[size]) + ' MM', -Math.PI / 2, 0.054)
}

function lowerShock(layers: Layers) {
  const mount = (layer: Group, name: string) => {
    const base = component(layer, name, ...pivot.balance, -plateDepth)
    base.rotation.y = Math.PI
    return base
  }
  const setting = mount(layers.lowerSettings, 'lower cap setting')
  ring(setting, gold, 0.797, 0.559, -0.019, 0.209, 0.031, 80)
  ring(setting, polished, 0.624, 0.389, -0.009, 0.054, 0.011, 72)
  const stone = mount(layers.lowerCap, 'lower cap')
  lathe(
    stone,
    capRuby,
    [
      [0, 0.049],
      [0.523, 0.049],
      [0.551, 0.076],
      [0.551, 0.147],
      [0.49, 0.19],
      [0.32, 0.217],
      [0, 0.227],
    ],
    72,
    0.43,
  )
  const spring = mount(layers.lowerSpring, 'lower lyre')
  const bow = new Shape()
  for (const sign of [1, -1]) {
    const edge = sign === 1 ? bow : new Path()
    for (let i = 0; i < 144; i++) {
      const a = (sign * tau * i) / 144
      const radius = 0.624 + 0.222 * Math.cos(3 * a) + sign * 0.045
      if (i === 0) edge.moveTo(radius, 0)
      else edge.lineTo(radius * Math.cos(a), radius * Math.sin(a))
    }
    edge.closePath()
    if (sign === -1) bow.holes.push(edge)
  }
  extrude(spring, gold, bow, 0.215, 0.053, 0.009)
  for (let i = 0; i < 3; i++) {
    const lug = group(setting)
    lug.rotation.z = (tau * i) / 3
    disk(lug, polished, 0.147, -0.062, 0.269, 0.016, 40).position.x = 0.852
    disk(lug, blue, 0.115, 0.273, 0.052, 0.015, 40).position.x = 0.852
  }
}
const locatingRadius = 16.105
function longPlate(model: Design['caliber']) {
  const edge = new Shape()
  const { length, pitch } = dimensions(model)
  const power = model === 'classicForm' ? 5.8 : 9
  const end = length / (2 * pitch) - 0.022
  for (let i = 0; i < 192; i++) {
    const a = (i * tau) / 192
    const r = (Math.abs(Math.cos(a) / 16.8) ** power + Math.abs(Math.sin(a) / end) ** power) ** (-1 / power)
    const x = r * Math.cos(a),
      y = r * Math.sin(a)
    if (i) edge.lineTo(x, y)
    else edge.moveTo(x, y)
  }
  edge.closePath()
  for (const sign of [-1, 1]) {
    for (const x of [-12.5, 12.5]) bore(edge, [x, sign * 18.8], 0.182)
    const cut = new Path()
    cut.absarc(-7.55, sign * 19.17, 1.31, Math.PI / 2, 1.5 * Math.PI, false)
    cut.absarc(7.55, sign * 19.17, 1.31, -Math.PI / 2, Math.PI / 2, false)
    cut.closePath()
    edge.holes.push(cut)
  }
  return edge
}
function retainingBars(layers: Layers) {
  const bars = group(layers.bridges),
    bolts = group(layers.deckScrews)
  const top = -plateDepth + 0.771
  for (const sign of [-1, 1]) {
    const name = (sign === 1 ? 'north' : 'south') + ' brace'
    const rail = component(bars, name)
    const frame = new Shape()
    const y = sign * 18.8
    frame.absarc(-12.5, y, 1.24, Math.PI / 2, 1.5 * Math.PI, false)
    frame.bezierCurveTo(-7, y - 1.21, -6, y - 0.62, 0, y - 0.62)
    frame.bezierCurveTo(6, y - 0.62, 7, y - 1.21, 12.5, y - 1.24)
    frame.absarc(12.5, y, 1.24, -Math.PI / 2, Math.PI / 2, false)
    frame.bezierCurveTo(7, y + 1.21, 6, y + 0.62, 0, y + 0.62)
    frame.bezierCurveTo(-6, y + 0.62, -7, y + 1.21, -12.5, y + 1.24)
    frame.closePath()
    for (const x of [-12.5, 12.5]) {
      bore(frame, [x, y], 0.326)
      identify(
        fastener(rail, bolts, x, y, top, 0.672, true, 0.527),
        name + (x > 0 ? ' east' : ' west') + ' screw',
      )
    }
    polishedEdge(extrude(rail, polished, frame, top - 0.384, 0.302, 0.078, 32, 4))
    extrude(rail, striped.mat, frame, top - 0.011, 0.006, 0.004, 32)
  }
  return (visible: boolean) => {
    bars.visible = bolts.visible = visible
  }
}

function mainplate(layers: Layers) {
  const braces = retainingBars(layers)
  lowerShock(layers)
  const root = identify(layers.plate, 'mainplate')
  const seat = -plateDepth + 0.31
  const plate = new Shape()
  plate.absarc(0, 0, 16.8, 0, tau, false)
  for (const [i, { x, y, scale: s, radius, top }] of posts.entries()) {
    bore(plate, [x, y], 0.33 * s)
    const post = component(layers.pillars, 'pillar ' + String(i + 1), x, y)
    const socket = group(post, 0, 0, -plateDepth + 0.061)
    socket.rotation.y = Math.PI
    ring(socket, brushed, 0.452 * s, 0.334 * s, 0, 0.051, 0.019, 48)
    ring(socket, polished, 0.355 * s, 0.268 * s, -0.052, 0.109, 0.017, 40)
    disk(socket, shadow, 0.273 * s, -0.104, 0.023, 0.008, 32)
    ring(post, polished, radius, 0.304 * s, seat, top - seat, 0.036, 48)
    ring(post, gold, 0.84 * s, 0.67 * s, seat, 0.12, 0.04, 48)
  }
  bore(plate, crownAxis, 0.317)
  identify(
    ring(layers.lowerSettings, gold, 0.294, 0.254, -plateDepth + 0.02, 0.32, 0.008, 56),
    'transfer bush',
  ).position.set(...crownAxis, 0)
  for (const a of seatAngles) bore(plate, [-16.091 * Math.cos(a), 16.091 * Math.sin(a)], 0.178)
  for (const [name, coords] of Object.entries(pivot)) {
    bore(plate, coords, 0.408)
    const socket = component(layers.lowerSettings, name + ' lower setting', ...coords)
    if (name === 'barrel') {
      socket.scale.z = 0.89
      socket.position.z = -plateDepth * 0.11
    }
    ring(socket, polished, 0.659, 0.377, -plateDepth, 0.334, 0.052, 48)
    const boreRadius = coords === pivot.lever ? 0.128 : coords === pivot.balance ? 0.135 : 0.145
    lathe(
      component(layers.lowerJewels, name + ' lower jewel', ...coords),
      jewel,
      [
        [0.376, 0.018],
        [0.376, 0.262],
        [0.326, 0.293],
        [0.266, 0.303],
        [0.211, 0.296],
        [boreRadius, 0.239],
        [boreRadius, 0.085],
        [0.25, 0.02],
        [0.376, 0.018],
      ],
      64,
      0.68,
    ).position.z = -plateDepth
    ring(socket, gold, 0.473, 0.376, -plateDepth + 0.321, 0.029, 0.009, 56)
    ring(socket, polished, 0.568, 0.54, -plateDepth + 0.333, 0.008, 0.003, 64)
  }
  const finish = metal([0.82, 0.808, 0.768], 4).mat
  const aligned = plate.clone()
  for (const side of [-1, 1]) bore(aligned, [0, side * locatingRadius], 0.164)
  const round = extrude(root, finish, plate, -plateDepth + 0.05, 0.238, 0.022, 100)
  let small: Mesh | undefined
  const rectangles = new Map<Design['caliber'], Mesh>()
  const dowels = [-1, 1].map((sign) =>
    identify(
      disk(layers.plate, polished, 0.143, -plateDepth - 0.724, 0.912, 0.018, 32),
      (sign > 0 ? 'north' : 'south') + ' locator',
    ),
  )
  dowels[0]?.position.set(0, -locatingRadius, 0)
  dowels[1]?.position.set(0, locatingRadius, 0)
  ring(root, polished, 16.828, 16.49, -plateDepth + 0.02, 0.342, 0.061, 192)
  return (kind: Design['caliber']) => {
    const compact = dimensions(kind).pitch < 1
    const long = isForm(kind)
    if (long && !rectangles.has(kind)) {
      const rectangle = longPlate(kind)
      rectangle.holes.push(...aligned.holes)
      rectangles.set(kind, extrude(root, finish, rectangle, -plateDepth + 0.05, 0.238, 0.022, 48))
    }
    if (compact && !long && !small)
      small = extrude(root, finish, aligned, -plateDepth + 0.05, 0.238, 0.022, 100)
    for (const [model, mesh] of rectangles) mesh.visible = model === kind
    if (small) small.visible = compact && !long
    round.visible = !compact && !long
    braces(long)
    for (const pin of dowels) pin.visible = compact
  }
}

const seatAngles = [0.684, 2.295, 3.81, 5.401]
function dialSeat(layers: Layers) {
  const seating = component(layers.spacer, 'dial seat', 0, 0, -plateDepth)
  const screws = group(layers.casingScrews, 0, 0, -plateDepth)
  seating.rotation.y = screws.rotation.y = Math.PI
  const rim = new Shape()
  const slot = 0.109
  rim.absarc(0, 0, 16.724, slot, tau - slot, false)
  rim.absarc(0, 0, 15.467, tau - slot, slot, true)
  rim.closePath()
  const rebate = rim.clone()
  for (const [i, a] of seatAngles.entries()) {
    const x = 16.091 * Math.cos(a),
      y = 16.091 * Math.sin(a)
    bore(rim, [x, y], 0.239)
    bore(rebate, [x, y], 0.448)
    ring(seating, polished, 0.448, 0.239, 1.715, 0.039, 0.015, 48).position.set(x, y, 0)
    identify(fastener(seating, screws, x, y, 1.752, 0.536, true, 1.86), 'seat screw ' + String(i + 1))
  }
  const standard = extrude(seating, polished, rim, 0.047, 1.632, 0.034, 128, 3)
  const aligned = rim.clone()
  const bushes = [-1, 1].map((sign) => {
    bore(aligned, [0, sign * locatingRadius], 0.29)
    const bearing = component(seating, (sign > 0 ? 'north' : 'south') + ' socket', 0, sign * locatingRadius)
    ring(bearing, gold, 0.291, 0.162, 0.04, 1.629, 0.023, 44)
    return bearing
  })
  const compact = extrude(seating, polished, aligned, 0.047, 1.632, 0.034, 128, 3)
  const split = group(seating)
  for (const [start, end] of [
    [slot, 0.416],
    [0.521, tau - 0.521],
    [tau - 0.416, tau - slot],
  ] as const) {
    const section = new Shape()
    section.absarc(0, 0, 16.724, start, end, false)
    section.absarc(0, 0, 15.467, end, start, true)
    section.closePath()
    if (start === 0.521) section.holes.push(...rim.holes)
    extrude(
      split,
      polished,
      section,
      0.047,
      1.632,
      0.034,
      Math.max(12, Math.ceil((128 * (end - start)) / tau)),
      3,
    )
  }
  extrude(seating, brushed, rebate, 1.733, 0.099, 0.024, 128, 3)
  ring(seating, polished, 16.73, 16.496, 1.838, 0.029, 0.011, 192)
  ring(seating, polished, 15.604, 15.464, 1.836, 0.03, 0.011, 192)
  ring(seating, gold, 15.72, 15.677, 1.851, 0.009, 0.004, 192)
  return (model: Design['caliber']) => {
    const withPushers = model === 'chronograph'
    compact.visible = dimensions(model).pitch < 1
    for (const bush of bushes) bush.visible = compact.visible
    standard.visible = !withPushers && !compact.visible
    split.visible = withPushers
  }
}
export function movement(root: Group, materials: CaseMaterials) {
  const { layers, arrange: spread } = assembly(root)
  let model: Design['caliber'] = 'manual'
  const defaults = { ...original }
  const plate = mainplate(layers)
  const spacer = dialSeat(layers)
  const train = buildTrain(layers)
  const wind = upper(layers)
  const display = motionWork(layers)
  const set = keyless(layers, materials)
  const selfWind = automatic(layers)
  let micro: ReturnType<typeof microRotor> | undefined
  const modules = displayModules(layers)
  lower(layers)
  balanceCock(layers.cock, layers.deckScrews, layers)
  journal(layers, 'balance', 1.136)
  let unscrew = screwMotion(root)
  let extraction = 0
  function arrange(kind: Design['caliber'], amount: number) {
    if (model !== kind) {
      let added = modules.mount(kind)
      if (winding(kind) === 'micro' && !micro) {
        micro = microRotor(layers)
        added = true
      }
      if (added) unscrew = screwMotion(root)
    }
    model = defaults.caliber = kind
    const { pitch, depth } = dimensions(kind)
    root.scale.set(pitch, pitch, depth)
    plate(kind)
    spacer(kind)
    extraction = 7.58 * MathUtils.smoothstep(amount, 0.18, 0.34)
    spread(kind, amount)
    root.position.z *= depth
    unscrew()
  }
  const animate = (
    time: Motion,
    drive: Drive,
    cased: boolean,
    withdrawal = 0,
    extra = 0,
    indicators = stopped,
    design: Design = defaults,
  ) => {
    const angles = windingAngles(drive, time.barrel)
    train(time, hasRegister(model), angles.arbor, winding(model) !== 'manual', dimensions(model).strip)
    modules.animate(model, time, indicators, design)
    wind(angles, dimensions(model).pitch < 1)
    display(time)
    set.update(
      angles,
      cased,
      withdrawal + extraction,
      extra,
      architecture(model) === 'calendar' || model === 'chronograph',
      design,
    )
    if (winding(model) === 'micro') micro?.(drive)
    else if (winding(model) === 'rotor') {
      const { pitch, depth } = dimensions(model)
      selfWind(drive, pitch, depth)
    }
  }
  return { animate, arrange, layers, knob: set.hub, optionalFinishes: modules.finishes }
}

const engraving = `
uniform float width;
uniform sampler2D letters;
void main(){
  float depth=texture2D(letters,st).a;
  vec3 key=keyRay(normalize(vec3(-.64,.77,.5)));
  vec2 direction=vec2(dot(key,normalize(right)),dot(key,normalize(up)));
  vec2 delta=direction*.026/width;
  float bevel=texture2D(letters,st+delta).a-texture2D(letters,st-delta).a;
  if(depth<.003)discard;
  float bright=max(0.,-bevel);
  float burnish=max(.0,dot(normalize(eye+key*length(eye)),normalize(n)));
  float hair=noiseAt(vec2((p.x+p.y)*.24,p.x*.009));
  vec3 metal=mix(tint,vec3(.96,.9,.79),.91*pow(bright,1.51));
  metal+=depth*(.025*hair+.058*pow(burnish,16.));
  gl_FragColor=vec4(metal*(1.-.58*max(.0,bevel)),depth*.916);
}
`

function engrave(
  parent: Group,
  width: number,
  z: number,
  size: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const { mat } = surface(engraving, [0.146, 0.115, 0.083])
  mat.uniforms.width = { value: width }
  mat.transparent = true
  mat.depthWrite = false
  mat.forceSinglePass = true
  mat.uniforms.letters = { value: artwork(size, width, draw) }
  return place(parent, new Mesh(new PlaneGeometry(width, width), mat), 0, 0, z)
}

export function movementMarkings(layers: Layers, casing: Group) {
  const plate = group(layers.trainBridge, -6.28, -11.632, bridgeTop)
  plate.rotation.z = -0.48
  const stamp = (key: Design['caliber']) =>
    engrave(plate, 6.36, 0.006, 512, (ctx) => {
      signature(ctx, reference[key], 0, reference[key].length > 5 ? 0.914 : 1.01, 0.154)
    })
  const stamps = new Map<Design['caliber'], ReturnType<typeof stamp>>()
  let imprint: ReturnType<typeof stamp> | undefined
  engrave(layers.rotor, 28, 1.691, 2048, (ctx) => {
    const text = 'S E L F   W I N D I N G'
    ctx.font = '.79px Inter'
    ctx.rotate(0.433)
    for (const c of text) {
      ctx.fillText(c, 0, 12.836)
      ctx.rotate(-0.0394)
    }
  })
  let current: Design['caliber'] = 'manual',
    diameter: Design['size'] = 'classic'
  const draw = (ctx: CanvasRenderingContext2D) => {
    lettering(ctx, current, diameter)
  }
  const back = engrave(casing, 34, 0.002, 2048, draw)
  return (key: Design['caliber'], size: Design['size'] = 'classic') => {
    if (!imprint || current !== key) {
      if (imprint) imprint.visible = false
      imprint = stamps.get(key) ?? stamp(key)
      stamps.set(key, imprint)
      imprint.visible = true
    }
    if (current === key && diameter === size) return
    current = key
    diameter = size
    const letters = back.material.uniforms.letters
    if (letters) {
      const old: unknown = letters.value
      if (old instanceof Texture) old.dispose()
      letters.value = artwork(2048, 34, draw)
    }
  }
}
