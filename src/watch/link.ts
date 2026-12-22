import { geometry } from './geometry.ts'
import { tau } from '../mechanics.ts'

type Rim = { x: number; y: number; nx: number; ny: number }

const axialGap = 0.09
const bottomDepth = 1.345
const brushedHeight = 1.384
const polishedHeight = 1.547

function roundedPerimeter(x: number, y: number, r: number, across: number) {
  const outline: Rim[] = []
  for (let corner = 0; corner < 4; corner++) {
    const sx = corner === 0 || corner === 3 ? 1 : -1,
      sy = corner < 2 ? 1 : -1
    const u = sx * (x - r),
      v = sy * (y - r)
    for (let j = 0; j <= 6; j++) {
      const a = ((corner + j / 6) * tau) / 4
      outline.push({ x: u, y: v, nx: Math.cos(a), ny: Math.sin(a) })
    }
    const side = corner % 2 === 0
    const divisions = side ? across : 6
    for (let j = 1; j < divisions; j++) {
      const t = 1 - (2 * j) / divisions
      outline.push(side ? { x: u * t, y: v, nx: 0, ny: sy } : { x: u, y: v * t, nx: sx, ny: 0 })
    }
  }
  return outline
}

export function linkGeometry(
  width: number,
  length: number,
  polish: boolean,
  bead: boolean,
  fit: 'standard' | 'end' = 'standard',
) {
  const x = width / 2 - 0.065,
    y = length / 2 - axialGap
  const corner = Math.min(fit === 'end' ? (bead ? 0.38 : 0.26) : bead ? 0.82 : 0.576, x * 0.87, y * 0.87)
  const bevel = Math.min(bead ? 0.31 : 0.204, corner * 0.59)
  const slope = bead ? 0.294 : polish ? 0.123 : 0.086
  const crown = polish ? polishedHeight : brushedHeight
  const points = roundedPerimeter(x, y, corner, fit === 'end' ? 24 : 6)
  const count = points.length
  const vertices: number[] = [0, 0, crown],
    normals: number[] = [0, 0, 1],
    indices: number[] = []
  function ring(inset: number, down: number, angle: number, scale = 1, bottom = false) {
    const start = vertices.length / 3
    for (const [i, point] of points.entries()) {
      const { nx, ny } = point
      const u = (point.x + (corner - inset) * nx) * scale,
        v = (point.y + (corner - inset) * ny) * scale
      const gradeX = (slope * u) / x,
        gradeY = (slope * v) / y
      const top = crown - 0.5 * (u * gradeX + v * gradeY)
      const z = bottom ? -bottomDepth + down : top - down
      vertices.push(u, v, z)
      const axial = (bottom ? -1 : 1) * Math.cos(angle)
      const a = Math.sin(angle) * nx + (bottom ? 0 : gradeX * axial)
      const b = Math.sin(angle) * ny + (bottom ? 0 : gradeY * axial)
      const norm = Math.hypot(a, b, axial)
      normals.push(a / norm, b / norm, axial / norm)
      const j = start + i,
        k = start + ((i + 1) % count)
      if (start === 1) indices.push(0, j, k)
      else indices.push(j - count, j, k, k, k - count, j - count)
    }
  }
  for (const t of [0.25, 0.5, 0.75, 1]) ring(bevel, 0, 0, t)
  const face = indices.length
  for (const [u, v, theta] of [
    [0.89, 0.015, 0.29],
    [0.74, 0.091, 0.575],
    [0.12, 0.684, 0.882],
    [0.035, 0.825, 1.14],
    [0, 1, Math.PI / 2],
  ] as const) {
    ring(bevel * u, bevel * v, theta)
  }
  ring(0, bevel, Math.PI / 2, 1, true)
  ring(0.106 * bevel, 0.55 * bevel, 1.11, 1, true)
  ring(0.55 * bevel, 0.106 * bevel, 0.46, 1, true)
  ring(bevel, 0, 0, 1, true)
  const base = vertices.length / 3
  vertices.push(0, 0, -bottomDepth)
  normals.push(0, 0, -1)
  for (let i = 0; i < count; i++) indices.push(base, base - count + ((i + 1) % count), base - count + i)
  const mesh = geometry(vertices, indices, normals)
  mesh.addGroup(0, face, 0)
  mesh.addGroup(face, indices.length - face, 1)
  return mesh
}

export function fittedLinkGeometry(
  width: number,
  mid: number,
  end: number,
  seat: (x: number) => number,
  finish: 'brushed' | 'satin' | 'polished',
  bead: boolean,
) {
  const span = end - seat(mid)
  const polished = finish === 'polished'
  const body = linkGeometry(width, span + 2 * axialGap, polished, bead, 'end')
  const pos = body.getAttribute('position')
  const normals = body.getAttribute('normal')
  const height = (polished ? polishedHeight : brushedHeight) + bottomDepth
  const fall = finish === 'satin' ? 1.02 : polished ? 0.79 : 0.86
  const profile = new Map<number, { start: number; slope: number }>()
  for (let j = 0; j < pos.count; j++) {
    const x = mid + pos.getX(j)
    const section = profile.get(x) ?? { start: seat(x), slope: (seat(x + 0.01) - seat(x - 0.01)) / 0.02 }
    profile.set(x, section)
    const { start, slope } = section
    const t = Math.min(1, Math.max(0, pos.getY(j) / span + 0.5))
    const rise = 0.195 + fall * (1 - t ** 1.5)
    const depth = (pos.getZ(j) + bottomDepth) / height
    const dy = slope * (1 - t)
    const dz = -1.5 * fall * Math.sqrt(t) * depth
    const nz = normals.getZ(j) / (1 + rise / height)
    const ny = (normals.getY(j) * span - nz * dz) / (end - start)
    normals.setXYZ(j, normals.getX(j) - dy * ny, ny, nz)
    pos.setXYZ(j, x, start + (end - start) * t, pos.getZ(j) + rise * depth)
  }
  body.normalizeNormals()
  return body
}
