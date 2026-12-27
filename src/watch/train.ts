import { spiral } from '../power.ts'
import { component, identify } from './component.ts'
import { Mesh, MeshBasicMaterial, Path, Shape } from 'three'
import type { Group, Material, Object3D } from 'three'
import {
  escapement,
  pivot,
  tau,
  train,
  plateDepth,
  fourthTip,
  springPoint,
  springInner,
} from '../mechanics.ts'
import type { Motion } from '../mechanics.ts'
import { disk, extrude, group, lathe, ring, springRibbon, place, polygon } from './geometry.ts'
import { alloys, brassTint, metal, palletRuby } from './surface.ts'
import type { Layers } from './layers.ts'
import { bore } from './transmission.ts'
import { barrel, barrelTeeth } from './barrel.ts'
import { bank, lockLine, rollerRadius } from '../escapement.ts'
import { escapeOutline, gearOutline, openwork } from './gearing.ts'

const arborSeat = -plateDepth + 0.04
const wheelSpacing = 0.31

const brass = metal(brassTint, 1).mat
const gold = metal(alloys.yellow).mat
const steel = metal([0.85, 0.888, 0.945], 1).mat
const mirror = metal().mat
const recess = new MeshBasicMaterial({ color: 0x242124 })

function wheel(axis: Group, teeth: number, radius: number, z: number) {
  const shape = gearOutline(teeth, radius)
  const bore = new Path()
  bore.absarc(0, 0, 0.459, 0, tau, true)
  shape.holes.push(bore)
  openwork(shape, 5, radius - 0.88, 1.15, 0.213)
  extrude(axis, [brass, gold], shape, z, 0.14, 0.011, 12, 2, -0.011)
  ring(axis, gold, radius - 0.48, radius - 0.55, z + 0.144, 0.024, 0.014)
  ring(axis, gold, 1.055, 0.94, z + 0.144, 0.032, 0.019, 48)
}

function escapeWheel(axis: Group) {
  const gear = escapeOutline()
  bore(gear, [0, 0], 0.304)
  openwork(gear, 5, 1.94, 0.79, 0.128)
  const z = barrelTeeth + wheelSpacing * train.length
  extrude(axis, [steel, mirror], gear, z, 0.145, 0.008, 12, 2, -0.008).rotation.z = palletAxis + lockLine
  ring(axis, mirror, 0.56, 0.304, z + 0.145, 0.148, 0.034, 48)
}

const dx = pivot.balance[0] - pivot.lever[0],
  dy = pivot.balance[1] - pivot.lever[1]
const forkAxis = -Math.atan2(dx, dy)
const palletAxis = -Math.atan2(pivot.lever[0] - pivot.escape[0], pivot.lever[1] - pivot.escape[1])
export function forkHorns() {
  const horns = new Shape()
  horns.moveTo(-0.222, 0)
  horns.quadraticCurveTo(-0.145, 1.12, -0.146, 3.68)
  horns.bezierCurveTo(-0.149, 3.95, -0.474, 3.989, -0.461, 4.31)
  horns.lineTo(-0.153, 4.378)
  horns.lineTo(-0.153, 4.124)
  horns.quadraticCurveTo(0, 3.986, 0.153, 4.124)
  horns.lineTo(0.153, 4.378)
  horns.lineTo(0.461, 4.31)
  horns.bezierCurveTo(0.474, 3.989, 0.149, 3.95, 0.146, 3.68)
  horns.quadraticCurveTo(0.145, 1.12, 0.222, 0)
  horns.closePath()
  return horns
}

function pallets(root: Group, plate: Group) {
  const arm = component(root, 'pallet fork', ...pivot.lever)
  const holder = group(arm)
  holder.rotation.z = palletAxis
  for (const side of [-1, 1] as const) {
    const jewel = polygon(escapement.stone(side))
    identify(
      extrude(holder, palletRuby, jewel, -2.15, 0.354, 0.012, 12, 3, -0.012),
      side === 1 ? 'entry pallet' : 'exit pallet',
    )
    const branch = new Shape()
    branch.moveTo(-0.16, 0.17)
    branch.bezierCurveTo(0.55, 0.24, 1.25, -0.33, 2.014, -0.594)
    branch.lineTo(2.44, -0.768)
    branch.lineTo(2.403, -0.95)
    branch.lineTo(1.95, -0.886)
    branch.bezierCurveTo(1.27, -0.647, 0.58, -0.157, -0.16, -0.184)
    branch.closePath()
    const seat = group(holder)
    seat.scale.x = side
    extrude(seat, [steel, mirror], branch, -2.256, 0.112, 0.014, 24, 3)
    disk(seat, gold, 0.137, -2.138, 0.106, 0.017, 32).position.set(2.013, -0.859, 0)
  }
  const neck = group(arm)
  neck.rotation.z = forkAxis
  extrude(neck, [steel, mirror], forkHorns(), -2.771, 0.218, 0.013, 22, 3, -0.013)
  ring(arm, steel, 0.222, 0.115, -2.809, 0.89, 0.035, 48)
  const dart = component(neck, 'guard dart')
  disk(dart, steel, 0.117, -3.033, 0.316, 0.019, 40).position.y = 3.614
  extrude(
    dart,
    mirror,
    polygon([
      [-0.112, 3.562],
      [0.112, 3.562],
      [0.045, 4.75],
      [0, 4.825],
      [-0.045, 4.75],
    ]),
    -3.015,
    0.08,
    0.009,
  )
  ring(arm, gold, 0.253, 0.116, -2.015, 0.125, 0.024, 48)
  identify(disk(arm, mirror, 0.116, arborSeat, -0.987 - arborSeat, 0.027, 48), 'fork staff')
  const banking = group(plate)
  banking.position.set(...pivot.lever, 0)
  banking.rotation.z = forkAxis
  for (const side of [-1, 1]) {
    const x = side * (1.58 * Math.tan(bank) + 0.317 / Math.cos(bank))
    const post = component(banking, side === 1 ? 'right bank' : 'left bank', x, 1.58)
    ring(post, gold, 0.223, 0.115, -3.82, 0.14, 0.029, 40)
    disk(post, mirror, 0.135, -3.735, 1.234, 0.022, 40)
  }
  return arm
}

function hairspring(root: Group) {
  const segments = 720
  const { ribbon, set, update } = springRibbon(segments, spiral.thickness, spiral.height, true)
  const spring = place(root, new Mesh(ribbon, steel), ...pivot.balance, -1.69)
  identify(spring, 'hairspring')
  spring.frustumCulled = false
  function wind(angle: number, gauge = 1) {
    for (let i = 0; i <= segments; i++) {
      const { radius, cos, sin } = springPoint(i / segments, angle)
      set(i, radius, cos, sin, gauge)
    }
    update()
  }
  wind(0)
  return { spring, wind }
}

export function balanceWheel(root: Group, springRoot = root, rollerRoot = root, weightRoot = root) {
  const axis = component(root, 'balance rim', ...pivot.balance)
  const weights = group(weightRoot, ...pivot.balance)
  lathe(axis, gold, [
    [5.21, -2.4],
    [5.21, -1.9],
    [5.12, -1.81],
    [4.75, -1.81],
    [4.67, -1.89],
    [4.67, -2.4],
    [5.21, -2.4],
  ])
  ring(axis, brass, 5.08, 4.8, -1.848, 0.043, 0.008)
  const weight = new Shape()
  const gap = Math.asin(0.037 / 0.205)
  weight.absarc(0, 0, 0.205, gap, Math.PI - gap, false)
  weight.closePath()
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    const stud = component(weights, 'poise ' + String(i + 1), 4.91 * Math.cos(a), 4.91 * Math.sin(a), -1.81)
    stud.rotation.z = a + Math.sin(i * 1.7) * 0.82
    disk(stud, steel, 0.098, -0.365, 0.39, 0.012, 28)
    ring(stud, brass, 0.242, 0.182, -0.02, 0.057, 0.019, 40)
    disk(stud, recess, 0.212, 0.02, 0.052, 0.015, 40)
    for (const angle of [0, Math.PI]) {
      extrude(stud, [brass, gold], weight, 0.078, 0.065, 0.014, 14).rotation.z = angle
    }
  }
  const spider = new Shape()
  spider.absarc(0, 0, 4.76, 0, tau, false)
  openwork(spider, 3, 4.72, 0.97, 0.22)
  bore(spider, [0, 0], 0.35)
  extrude(axis, brass, spider, -2.27, 0.21, 0.042)
  const staff = component(axis, 'balance staff')
  lathe(
    staff,
    mirror,
    [
      [0, -4.159],
      [0.09, -4.159],
      [0.122, -4.132],
      [0.122, -3.763],
      [0.19, -3.724],
      [0.23, -3.621],
      [0.23, -2.312],
      [0.307, -2.303],
      [0.307, -2.046],
      [0.42, -2.03],
      [0.453, -1.94],
      [0.453, -1.474],
      [0.225, -1.43],
      [0.168, -1.371],
      [0.136, -1.35],
      [0.136, -0.617],
      [0.099, -0.572],
      [0, -0.572],
    ],
    64,
    0.39,
  )
  ring(staff, steel, 0.646, 0.405, -2.037, 0.11, 0.025, 64)
  const roller = component(rollerRoot, 'impulse table', ...pivot.balance)
  const table = new Shape()
  table.absarc(0, 0, 1.385, 0, tau, false)
  bore(table, [0, 0], 0.232)
  bore(table, [0, -rollerRadius], 0.154)
  extrude(roller, [steel, mirror], table, -2.45, 0.122, 0.012, 36, 3, -0.012)
  ring(roller, gold, 0.204, 0.151, -2.491, 0.042, 0.012, 48).position.y = -rollerRadius
  identify(disk(roller, palletRuby, 0.151, -2.82, 0.486, 0.022, 48), 'impulse jewel').position.y =
    -rollerRadius
  const safety = new Shape()
  const opening = 0.529
  safety.absarc(0, 0, 0.818, -Math.PI / 2 + opening, Math.PI * 1.5 - opening, false)
  safety.bezierCurveTo(-0.346, -0.379, 0.346, -0.379, 0.818 * Math.sin(opening), -0.818 * Math.cos(opening))
  bore(safety, [0, 0], 0.233)
  const guard = component(roller, 'safety table')
  extrude(guard, [steel, mirror], safety, -3.064, 0.186, 0.017, 40, 3, -0.017)
  ring(guard, gold, 0.441, 0.232, -2.884, 0.424, 0.014, 52)
  identify(ring(axis, gold, springInner, 0.453, -1.699, 0.167, 0.021, 64), 'collet')
  const { spring, wind } = hairspring(springRoot)
  return {
    spring,
    swing(angle: number, gauge = 1) {
      axis.rotation.z = weights.rotation.z = angle
      roller.rotation.z = angle + forkAxis
      for (let part: Object3D | null = springRoot; part; part = part.parent) if (!part.visible) return
      wind(angle, gauge)
    },
  }
}

function hub(root: Group, material: Material, size: number, bottom: number, z: number, hollow: boolean) {
  const shoulder = z + 0.21
  const core = hollow ? 0.098 : 0
  ring(root, steel, 0.194, 0.135, z - 0.034, 0.26, 0.008, 40)
  ring(root, steel, size, 0.135, shoulder, -1.63 - shoulder, 0.036, 48)
  if (size > 0.4) {
    ring(root, mirror, 0.638, 0.429, z + 0.23, 0.068, 0.019, 56)
    ring(root, mirror, 0.46, 0.43, z + 0.291, 0.2, 0.009, 48)
    ring(root, material, 0.578, 0.433, z + 0.466, 0.057, 0.018, 56)
  }
  const spindle = lathe(
    root,
    mirror,
    [
      [core, bottom],
      [0.134, bottom],
      [0.134, -1.024],
      [0.131, -1.009],
      [0.124, -0.997],
      [0.113, -0.99],
      [0.109, -0.985],
      [0.103, -0.981],
      [core, -0.98],
      [core, bottom],
    ],
    48,
    0.67,
  )
  ring(root, material, size * 0.78, 0.135, -1.63, 0.142, 0.026, 48)
  return spindle
}

export function buildTrain(layers: Layers) {
  const springBarrel = barrel(layers)
  const axes = {
    center: group(layers.center, ...pivot.center),
    third: group(layers.third, ...pivot.third),
    fourth: group(layers.fourth, ...pivot.fourth),
    escape: group(layers.escape, ...pivot.escape),
  }
  let fourth: ReturnType<typeof disk> | undefined
  for (const [i, mesh] of train.entries()) {
    const z = barrelTeeth + i * wheelSpacing
    if (mesh.driver !== 'barrel') {
      const carrier = component(axes[mesh.driver], mesh.driver + ' wheel')
      carrier.rotation.z = mesh.wheelPhase
      wheel(carrier, mesh.wheel, mesh.wheelRadius, z)
    }
    const pin = component(axes[mesh.driven], mesh.driven + ' pinion')
    pin.rotation.z = mesh.pinionPhase + mesh.loadOffset
    const leaves = gearOutline(mesh.pinion, mesh.pinionRadius)
    bore(leaves, [0, 0], 0.194)
    extrude(pin, steel, leaves, z - 0.031, 0.226, 0.008, 12, 2, -0.008)
    const shaft = hub(
      component(axes[mesh.driven], mesh.driven + ' arbor'),
      mirror,
      mesh.driven === 'escape' ? 0.303 : 0.435,
      mesh.driven === 'fourth' ? fourthTip : mesh.driven === 'center' ? fourthTip - 0.69 : arborSeat,
      z,
      mesh.driven === 'center',
    )
    if (mesh.driven === 'fourth') fourth = shaft
  }
  escapeWheel(component(axes.escape, 'escape wheel'))
  const balance = balanceWheel(layers.balance, layers.hairspring, layers.roller, layers.weights)
  const fork = pallets(layers.lever, layers.pillars)
  return (time: Motion, small = true, windingAngle = 0, automatic = false, gauge = 1) => {
    if (fourth) {
      const bottom = small ? fourthTip : arborSeat
      const top = layers.sweep.visible ? -0.338 : -0.98
      fourth.scale.z = (top - bottom) / (-0.98 - fourthTip)
      fourth.position.z = bottom - fourthTip * fourth.scale.z
    }
    axes.center.rotation.z = time.center
    axes.third.rotation.z = time.third
    axes.fourth.rotation.z = time.fourth
    axes.escape.rotation.z = time.escape
    springBarrel.update(time.barrel, windingAngle, automatic, gauge)
    balance.swing(time.balance, gauge)
    fork.rotation.z = time.fork
  }
}
