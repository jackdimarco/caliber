import { geometry } from './geometry.ts'
import { tau } from '../mechanics.ts'

type Rim = { x: number; y: number; nx: number; ny: number }

const axialGap = 0.09
const bottomDepth = 1.345
const profiles = {
  shoulder: { height: 1.36, across: 0.1, along: 0.22, corner: 0.55, bevel: 0.23, bank: 0.105 },
  barrel: { height: 1.62, across: 0.128, along: 0.212, corner: 0.64, bevel: 0.22, bank: 0 },
  satin: { height: 1.42, across: 0.065, along: 0.255, corner: 0.42, bevel: 0.156, bank: 0 },
  flank: { height: 1.18, across: 0.174, along: 0.245, corner: 0.47, bevel: 0.31, bank: 0.141 },
  bead: { height: 1.87, across: 1.17, along: 0.47, corner: 1.14, bevel: 0.39, bank: 0 },
  pearl: { height: 1.48, across: 0.66, along: 0.47, corner: 1.16, bevel: 0.34, bank: 0 },
  rail: { height: 1.61, across: 0.77, along: 0.082, corner: 0.43, bevel: 0.206, bank: 0 },
  cushion: { height: 1.72, across: 0.31, along: 0.49, corner: 0.93, bevel: 0.34, bank: 0 },
  step: { height: 1.09, across: 0.057, along: 0.14, corner: 0.32, bevel: 0.17, bank: 0 },
  tile: { height: 1.37, across: 0.045, along: 0.071, corner: 0.28, bevel: 0.19, bank: 0 },
  ridge: { height: 1.69, across: 0.34, along: 0.065, corner: 0.56, bevel: 0.33, bank: 0 },
  facet: { height: 1.57, across: 0.05, along: 0.09, corner: 0.68, bevel: 0.39, bank: 0 },
  wing: { height: 1.28, across: 0.042, along: 0.064, corner: 0.59, bevel: 0.324, bank: 0.178 },
  rung: { height: 1.46, across: 0.045, along: 0.69, corner: 0.69, bevel: 0.32, bank: 0 },
  cover: { height: 1.51, across: 0.062, along: 0.024, corner: 0.89, bevel: 0.37, bank: 0 },
}
export type Profile = keyof typeof profiles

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
  profile: Profile,
  side = 0,
  fit: 'standard' | 'end' = 'standard',
) {
  const x = width / 2 - 0.065,
    y = length / 2 - axialGap
  const form = profiles[profile]
  const corner = Math.min(fit === 'end' ? 0.29 : form.corner, x * 0.89, y * 0.89)
  const bevel = Math.min(form.bevel, corner * 0.79)
  const crown = form.height
  const bank = form.bank * side
  const along = fit === 'end' ? Math.min(form.along, 0.13) : form.along
  const roll = Math.min(0.14, along * 0.57)
  const round = Math.min(0.19, form.across * 0.54)
  const points = roundedPerimeter(x, y, corner, fit === 'end' ? 24 : 6)
  const count = points.length
  const vertices: number[] = [0, 0, crown],
    normals: number[] = [bank / Math.hypot(bank, 1), 0, 1 / Math.hypot(bank, 1)],
    indices: number[] = []
  function ring(inset: number, down: number, angle: number, scale = 1, bottom = false) {
    const start = vertices.length / 3
    for (const [i, point] of points.entries()) {
      const { nx, ny } = point
      const u = (point.x + (corner - inset) * nx) * scale,
        v = (point.y + (corner - inset) * ny) * scale
      const gradeX = (form.across * u) / x + bank,
        gradeY = (along * v) / y
      const top = crown - 0.5 * (u * (gradeX + bank) + v * gradeY)
      const backX = (round * u) / x,
        backY = (roll * v) / y
      const z = bottom ? -bottomDepth + down + 0.5 * (backX * u + backY * v) : top - down
      vertices.push(u, v, z)
      const axial = (bottom ? -1 : 1) * Math.cos(angle)
      const a = Math.sin(angle) * nx + (bottom ? -backX : gradeX) * axial
      const b = Math.sin(angle) * ny + (bottom ? -backY : gradeY) * axial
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
  ring(bevel, 0, 0, 0.5, true)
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
  profile: Profile,
) {
  const span = end - seat(mid)
  const body = linkGeometry(width, span + 2 * axialGap, profile, Math.sign(mid), 'end')
  const pos = body.getAttribute('position')
  const normals = body.getAttribute('normal')
  const height = profiles[profile].height + bottomDepth
  const fall = 2.37 - profiles[profile].height
  const sections = new Map<number, { start: number; slope: number }>()
  for (let j = 0; j < pos.count; j++) {
    const x = mid + pos.getX(j)
    const section = sections.get(x) ?? { start: seat(x), slope: (seat(x + 0.01) - seat(x - 0.01)) / 0.02 }
    sections.set(x, section)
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
