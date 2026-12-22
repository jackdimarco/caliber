import { Group, Mesh, MeshBasicMaterial, Shape, Vector3 } from 'three'
import type { Object3D } from 'three'
import { tau } from '../mechanics.ts'
import { disk, extrude, geometry, group, lathe, place, polishedEdge, ring } from './geometry.ts'
import { metal, screwMetal } from './surface.ts'

const silver = metal().mat
const slot = metal([0.176, 0.186, 0.231], 2).mat
const cut = new MeshBasicMaterial({ color: 0x141521 })
const pitch = 0.145
const turns = 10
const releases = new WeakMap<Object3D, () => void>()

export function screwMotion(root: Group) {
  const movements: (() => void)[] = []
  root.traverse((node) => {
    const release = releases.get(node)
    if (release) movements.push(release)
  })
  return () => {
    for (const release of movements) release()
  }
}

function threadGeometry() {
  const vertices: number[] = []
  const faces: number[] = []
  for (let i = 0; i <= turns * 32; i++) {
    const angle = -(tau * i) / 32
    const z = -0.39 - (pitch * i) / 32
    const first = vertices.length / 3
    for (const [r, h] of [
      [0.21, 0.068],
      [0.273, 0.008],
      [0.273, -0.008],
      [0.21, -0.068],
    ] as const) {
      vertices.push(r * Math.cos(angle), r * Math.sin(angle), z + h)
    }
    if (i === turns * 32) break
    for (let j = first; j < first + 3; j++) faces.push(j, j + 4, j + 1, j + 1, j + 4, j + 5)
  }
  return geometry(vertices, faces)
}

function socketTemplate() {
  const socket = new Group()
  lathe(
    socket,
    silver,
    [
      [0.856, -0.002],
      [0.821, 0.028],
      [0.786, 0.041],
      [0.761, 0.04],
      [0.709, 0.018],
      [0.678, 0.001],
      [0.658, -0.008],
    ],
    96,
    0.55,
  )
  ring(socket, cut, 0.706, 0.29, -0.025, 0.037, 0.005, 80)
  return socket
}

function screwTemplate() {
  const screw = new Group()
  const shaft = group(screw)
  disk(shaft, silver, 0.218, -1.933, 1.954, 0.015, 32)
  place(shaft, new Mesh(threadGeometry(), silver))
  const floor = disk(screw, slot, 0.583, 0.02, 0.049, 0.008, 80)
  const half = new Shape()
  const angle = Math.asin(0.094 / 0.56)
  half.absarc(0, 0, 0.56, angle, Math.PI - angle, false)
  half.closePath()

  const halfHead = polishedEdge(extrude(screw, silver, half, 0.086, 0.082, 0.029, 44, 5))
  return { shaft, floor, halfHead }
}
const socket = socketTemplate()
const { shaft, floor, halfHead } = screwTemplate()

export function fastener(
  seat: Group,
  bolts: Group,
  x: number,
  y: number,
  z: number,
  scale = 1,
  dark = true,
  shaftScale = 1,
) {
  const mount = place(seat, socket.clone(), x, y, z)
  mount.scale.setScalar(scale)
  const screw = group(bolts, x, y, z)
  screw.scale.setScalar(scale)
  screw.rotation.z = Math.sin(x + y) * 4
  const spindle = shaft.clone()
  spindle.scale.z = shaftScale
  const body = seat === bolts ? screw : group(screw)
  if (body !== screw) {
    const a = new Vector3(),
      b = new Vector3()
    releases.set(screw, () => {
      const lifted = screw.getWorldPosition(a).distanceTo(mount.getWorldPosition(b))
      const revolutions = Math.min(turns, lifted / (pitch * scale * shaftScale))
      body.rotation.z = tau * revolutions
    })
  }
  body.add(spindle, floor.clone())
  for (const angle of [0, Math.PI]) {
    const head = halfHead.clone()
    head.material = dark ? screwMetal.mat : silver
    head.rotation.z = angle
    body.add(head)
  }
  return screw
}
