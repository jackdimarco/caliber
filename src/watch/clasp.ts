import { type Group, Mesh, type Material, Path } from 'three'
import { appliedMark, disk, extrude, group, polygon, polishedEdge, roundedFrame } from './geometry.ts'
import { linkGeometry, type Profile } from './link.ts'
import type { CaseMaterials } from './surface.ts'

export const claspSpans = {
  folding: [25, 4],
  butterfly: [6, 6],
  mesh: [14, 6],
} as const
export type Clasp = keyof typeof claspSpans

export function plate(
  root: Group,
  material: Material | Material[],
  width: number,
  start: number,
  end: number,
  z: number,
  thickness: number,
  corner: number,
  bevel = 0.09,
) {
  const shape = polygon(roundedFrame(width / 2 - bevel, start + bevel, end - bevel, corner))
  return polishedEdge(extrude(root, material, shape, z + bevel, thickness - 2 * bevel, bevel, 8, 3))
}

export function pin(root: Group, mat: CaseMaterials, width: number, y: number, z: number, radius: number) {
  const axle = group(root, 0, y, z)
  axle.rotation.y = Math.PI / 2
  disk(axle, mat.polishedLink, radius, -width / 2, width, 0.076, 32)
  for (const sign of [-1, 1]) {
    const end = group(axle, 0, 0, (sign * width) / 2)
    if (sign < 0) end.rotation.y = Math.PI
    disk(end, mat.brushed, radius * 0.69, -0.08, 0.119, 0.035, 24)
  }
}

function panel(root: Group, mat: CaseMaterials, width: number, length: number, profile: Profile) {
  const mesh = new Mesh(linkGeometry(width, length, profile), [mat.satinLink, mat.polishedLink])
  mesh.position.y = length / 2
  root.add(mesh)
  return mesh
}

export function pushers(root: Group, mat: CaseMaterials, y: number, width: number) {
  for (const side of [-1, 1]) {
    const edge = group(root, (side * width) / 2, y, -0.38)
    edge.rotation.y = (side * Math.PI) / 2
    plate(edge, mat.polishedLink, 1.68, -2.31, 2.31, -0.25, 0.86, 0.49, 0.14)
    plate(edge, mat.satinLink, 1.19, -2.04, 2.04, 0.53, 0.19, 0.35, 0.064)
  }
}

function blade(root: Group, mat: CaseMaterials, pivot: number, length: number, width: number, fork: boolean) {
  const arm = group(root, 0, pivot, -1.56)
  arm.rotation.x = fork ? -0.42 : -0.28
  const leaf = polygon(roundedFrame(width / 2, -0.28, length, 1.12))
  leaf.holes.push(polygon(roundedFrame(width / 2 - 1.76, 1.84, length - 2.82, 0.95).reverse()))
  if (fork) {
    leaf.holes.push(polygon(roundedFrame(1.79, length - 2.13, length - 0.61, 0.53).reverse()))
  } else {
    const stud = group(arm, 0, length - 1.37)
    disk(stud, mat.polishedLink, 0.51, 0.39, 0.88, 0.055, 28)
    disk(stud, mat.polishedLink, 0.72, 1.21, 0.38, 0.095, 32)
  }
  polishedEdge(extrude(arm, [mat.satinLink, mat.polishedLink], leaf, -0.38, 0.76, 0.132, 12, 4))
  pin(root, mat, width + 3.38, pivot, -1.56, 0.76)
  for (const sign of [-1, 1]) {
    const knuckle = group(root, sign * (width / 2 + 0.86), pivot, -1.56)
    knuckle.rotation.y = Math.PI / 2
    disk(knuckle, mat.satinLink, 0.958, -0.65, 1.3, 0.093, 32)
  }
}

function folding(root: Group, mat: CaseMaterials, length: number, cover: boolean) {
  if (!cover) {
    panel(root, mat, 17.2, length, 'barrel')
    pin(root, mat, 17.22, 1.06, 0, 0.46)
    blade(root, mat, 2.88, 21.6, 11.24, false)
    return
  }
  const cap = panel(root, mat, 18.32, length, 'cover')
  const p = cap.geometry.getAttribute('position')
  const n = cap.geometry.getAttribute('normal')
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + length / 2
    p.setZ(i, p.getZ(i) - 0.0044 * y * y)
    n.setY(i, n.getY(i) + 0.0088 * y * n.getZ(i))
  }
  cap.geometry.normalizeNormals()
  pin(root, mat, 18.36, 1.32, 0, 0.5)
  pushers(root, mat, 7.4, 18.08)
  for (const sign of [-1, 1]) {
    const side = group(root, sign * 8.71, 12, -1.39)
    side.rotation.set(-0.157, (sign * Math.PI) / 2, 0, 'XYZ')
    const rail = polygon(roundedFrame(1.1, -1.46, 12.26, 0.47))
    for (let i = 0; i < 5; i++)
      rail.holes.push(new Path().absarc(0, 0.26 + i * 2.59, 0.383, 0, 2 * Math.PI, true))
    polishedEdge(extrude(side, [mat.satinLink, mat.polishedLink], rail, -0.36, 0.72, 0.062, 12, 3))
  }
  const lock = group(root, 0, 19.93, -1.75)
  lock.rotation.x = -0.175
  plate(lock, [mat.satinLink, mat.polishedLink], 14.46, -3.98, 4.84, 1.09, 0.83, 0.92, 0.2)
  pin(lock, mat, 18.35, -3.04, 0.45, 0.425)
  appliedMark(lock, mat.polishedLink, 2.09, 0.15).position.z = 1.92
  blade(root, mat, 3.61, 18.66, 11.8, true)
}

function butterfly(root: Group, mat: CaseMaterials, length: number, socket: boolean) {
  panel(root, mat, 17.2, length, 'satin')
  pin(root, mat, 17.27, 1.16, -0.09, 0.45)
  if (socket) {
    pushers(root, mat, 3.07, 17.05)
    appliedMark(root, mat.polishedLink, 1.62, 0.137).position.set(0, length / 2, 1.29)
  } else {
    plate(root, mat.polishedLink, 4.48, length - 0.49, length + 1.34, -0.45, 0.9, 0.47)
  }
  blade(root, mat, length - 1.35, 13.41, socket ? 11.2 : 9.18, socket)
}

function meshClasp(root: Group, mat: CaseMaterials, length: number, lever: boolean) {
  const steel = [mat.satinLink, mat.polishedLink]
  plate(root, steel, 17.36, 0.04, 2.97, -1.17, 2.34, 0.36, 0.17)
  if (lever) {
    plate(root, steel, 17.23, 3.06, length, 0.21, 1.23, 0.72, 0.22)
    appliedMark(root, mat.polishedLink, 1.81, 0.15).position.set(0, 8.51, 1.44)
    pin(root, mat, 17.5, 3.45, 0.16, 0.65)
    const hook = group(root, -5.94, length - 2.05, -0.5)
    hook.rotation.y = Math.PI / 2
    const section = polygon([
      [-1.06, -5.9],
      [-1.06, 0.65],
      [-0.6, 1.26],
      [0.85, 1.26],
      [1.41, 0.67],
      [1.41, -0.37],
      [0.93, -0.37],
      [0.93, 0.49],
      [0.53, 0.77],
      [-0.43, 0.77],
      [-0.43, -5.9],
    ])
    polishedEdge(extrude(hook, mat.polishedLink, section, 0, 11.88, 0.09, 8, 3))
  } else {
    for (const sign of [-1, 1]) plate(group(root, sign * 7.41), steel, 2.41, 2.56, length, -1, 2, 0.55, 0.12)
    pin(root, mat, 17.35, length - 0.83, -0.13, 0.66)
  }
}

export function clasp(root: Group, mat: CaseMaterials, kind: Clasp, upper: boolean) {
  root.name = 'clasp'
  const length = claspSpans[kind][upper ? 0 : 1]
  if (kind === 'folding') folding(root, mat, length, upper)
  else if (kind === 'butterfly') butterfly(root, mat, length, upper)
  else meshClasp(root, mat, length, upper)
}
