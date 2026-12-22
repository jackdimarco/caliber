import { MeshBasicMaterial, Shape, SphereGeometry, Mesh } from 'three'
import type { Group } from 'three'
import { group, lathe, ring, extrude, place } from './geometry.ts'
import { tau } from '../mechanics.ts'
import { identify } from './component.ts'
import { bore, silver } from './transmission.ts'
import { alloys, metal, ruby } from './surface.ts'

const shadow = new MeshBasicMaterial({ color: 0x222024 })
const gold = metal(alloys.yellow, 1).mat
const polished = metal().mat

export function ballTrain(cage: Group, row: Group, offset: boolean) {
  const [inner, outer, count, radius, z] = offset
    ? ([0.667, 0.975, 12, 0.149, 0.963] as const)
    : ([0.884, 1.284, 13, 0.198, 1.448] as const)
  const pitch = (inner + outer) / 2
  const shape = new SphereGeometry(radius, 28, 20)
  const balls = Array.from({ length: count }, (_, i) => {
    const theta = (i * tau) / count
    return identify(
      place(row, new Mesh(shape, silver), pitch * Math.cos(theta), pitch * Math.sin(theta), z),
      (offset ? 'offset' : 'rotor') + ' ball ' + String(i + 1),
    )
  })
  return (angle: number, axial = 1) => {
    const orbit = (angle * outer) / (outer + inner)
    cage.rotation.z = row.rotation.z = orbit
    for (const ball of balls) {
      ball.rotation.z = (angle * outer) / (outer - inner) - orbit
      ball.scale.z = axial
    }
  }
}

export function separator(root: Group, count: number, radius: number, hole: number, z: number) {
  const cage = new Shape()
  cage.absarc(0, 0, radius + hole * 1.23, 0, tau, false)
  bore(cage, [0, 0], radius - hole * 1.23)
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count
    bore(cage, [radius * Math.cos(a), radius * Math.sin(a)], hole)
  }
  extrude(root, gold, cage, z, 0.018, 0.004, 32)
}

export function bearing(
  root: Group,
  coords: readonly [number, number],
  z: number,
  radius = 1,
  bore = 0.166,
  jewels?: Group,
) {
  const seat = group(root, ...coords, z)
  seat.scale.setScalar(radius)
  ring(seat, shadow, 1.067, 0.55, -0.022, 0.045, 0.01, 72)
  lathe(
    seat,
    polished,
    [
      [1.121, 0.001],
      [1.097, 0.034],
      [1.038, 0.046],
      [0.963, 0.023],
      [0.942, -0.006],
    ],
    96,
  )
  lathe(
    seat,
    gold,
    [
      [0.928, 0.006],
      [0.928, 0.068],
      [0.886, 0.118],
      [0.818, 0.132],
      [0.804, 0.118],
      [0.782, 0.118],
      [0.763, 0.136],
      [0.699, 0.135],
      [0.638, 0.092],
      [0.61, 0.063],
      [0.61, -0.028],
    ],
    96,
  )
  ring(seat, polished, 0.908, 0.893, 0.12, 0.01, 0.004, 96)
  ring(seat, gold, 0.685, 0.61, -0.13, 0.099, 0.015, 80)
  ring(seat, shadow, 0.8, 0.783, 0.118, 0.003, 0.001, 96)
  const stone = jewels ? group(jewels, ...coords, z) : seat
  stone.scale.setScalar(radius)
  lathe(
    stone,
    ruby,
    [
      [0.608, -0.12],
      [0.608, 0.13],
      [0.604, 0.151],
      [0.591, 0.171],
      [0.551, 0.183],
      [0.481, 0.19],
      [0.428, 0.188],
      [0.374, 0.178],
      [0.324, 0.163],
      [0.281 + (bore - 0.166) * 0.45, 0.139],
      [0.251 + (bore - 0.166) * 0.6, 0.112],
      [0.226 + (bore - 0.166) * 0.76, 0.079],
      [0.205 + (bore - 0.166) * 0.87, 0.05],
      [bore, 0.027],
      [bore, -0.12],
      [0.608, -0.12],
    ],
    112,
    0.67,
  )
}
