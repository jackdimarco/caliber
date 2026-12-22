import { Path } from 'three'
import type { Group, Material, Shape } from 'three'
import { tau } from '../mechanics.ts'
import { extrude, ring } from './geometry.ts'
import { alloys, brassTint, metal } from './surface.ts'
import { gearOutline, openwork } from './gearing.ts'

export const silver = metal().mat
export const satin = metal([0.924, 0.924, 0.914], 1).mat
export const brass = metal(brassTint, 1).mat
export const gilt = metal(alloys.yellow).mat
export const tempered = metal([0.084, 0.167, 0.329], 5).mat

export function bore(shape: Shape, [x, y]: readonly [number, number], radius: number) {
  const hole = new Path()
  hole.absarc(x, y, radius, 0, tau, true)
  shape.holes.push(hole)
}

export function gear(
  parent: Group,
  mat: Material,
  count: number,
  radius: number,
  z: number,
  depth: number,
  hole: number,
  spokes = 0,
) {
  const profile = gearOutline(count, radius)
  bore(profile, [0, 0], hole)
  if (spokes) openwork(profile, spokes, radius - 0.48, hole + 0.25, 0.114)
  const disk = extrude(parent, mat, profile, z, depth, 0.009, 12, 1, -0.009)
  if (spokes) ring(parent, gilt, radius - 0.305, radius - 0.349, z + depth + 0.012, 0.014, 0.006, 96)
  return disk
}
