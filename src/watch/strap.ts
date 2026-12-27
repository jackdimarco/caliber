import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { tau } from '../mechanics.ts'
import { indexedNormals } from './geometry.ts'

import { original } from '../design.ts'
import { foldRadius, sectionAt, strapFit, type StrapFit } from './strap-path.ts'
export { curve } from './strap-path.ts'
const standard = strapFit(original)
export const stitchPitch = 2.72
export const stitchStart = 1.1
export const edgeInset = 1.52
const rounding = 24
const steps = 52
const seamRadius = 0.225

function widthAt(distance: number, fit: StrapFit) {
  const taper = Math.pow(Math.max(0, (distance - fit.tip + 11) / 11), 1.46)
  return 10 - Math.min(distance * 0.056, 1.7) - 7.03 * taper
}
function heightAt(distance: number, edge: number, face: number, width: number) {
  const scale = Math.sign(face) * Math.pow(Math.abs(face), 0.57)
  if (face <= 0) return scale * (1.22 + 0.1)
  const panel = 1 / (1 + Math.exp(3.64 * (2.52 - edge)))
  const center = 1 - edge / width
  const pad = (1.194 - 0.61 * center * center) * panel * Math.max(0, 1 - distance / 53)
  const lip = 0.062 * Math.exp(-(((edge - 0.71) / 0.27) ** 2))
  return scale * (1.22 + (pad + lip))
}

function grid(panels: number, rows: number, columns: number) {
  const count = panels * (rows + 1) * (columns + 1)
  const positions = new Float32Array(count * 3)
  const uv = new Float32Array(count * 2)
  const Index = count > 65535 ? Uint32Array : Uint16Array
  const indices = new Index(panels * rows * columns * 6)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uv, 2))
  geo.setIndex(new BufferAttribute(indices, 1))
  let offset = 0
  function quad(k: number, reverse = false) {
    const l = k + columns + 1
    indices[offset++] = k
    indices[offset++] = reverse ? l : k + 1
    indices[offset++] = reverse ? k + 1 : l
    indices[offset++] = l
    indices[offset++] = reverse ? l + 1 : k + 1
    indices[offset++] = reverse ? k + 1 : l + 1
  }
  return { geo, positions, uv, quad }
}

function panelRows(sign: 1 | -1, fit: StrapFit, slot: boolean) {
  const { tip, depth, buckle, scale, turn } = fit
  const length = sign === 1 ? buckle : tip
  const rows: { distance: number; cut: number; fold: number }[] = []
  const add = (distance: number, cut = 0, fold = 0) => rows.push({ distance, cut, fold })
  for (let i = rounding; i > 0; i--) add(0, 0, (-i * Math.PI) / (2 * rounding))
  add(0)
  let from = 0
  function fill(to: number, cut = 0) {
    const n = Math.ceil((to - from) / (turn && sign < 0 ? 0.54 : 0.86))
    for (let j = 1; j <= n; j++) add(from + ((to - from) * j) / n, cut)
    from = to
  }
  function notch(at: number, radius: number, half = false) {
    fill(at - radius)
    for (let i = 1; i <= (half ? 10 : 20); i++) {
      const angle = ((i - 10) * Math.PI) / 20
      add(at + radius * Math.sin(angle), i === 20 ? 0 : (radius * Math.cos(angle)) / scale)
    }
    from = half ? at : at + radius
  }
  if (sign === 1 && slot) {
    const gap = 1.1 * scale
    notch(length - 0.76 * depth, gap, true)
    fill(length, gap / scale)
  } else {
    if (sign < 0) for (let i = 6; i >= 0; i--) notch(length + foldRadius * depth - 25 - i * 6, 0.96 * depth)
    fill(length)
  }
  for (let i = 1; i <= rounding; i++)
    add(length, sign === 1 && slot ? 1.1 : 0, (i * Math.PI) / (2 * rounding))
  return rows.map(({ distance, cut, fold }) => {
    const travel = distance + foldRadius * depth * Math.sin(fold)
    return {
      distance,
      cut,
      travel,
      width: widthAt(distance, fit) * (sign < 0 && fold > 0 ? Math.pow(Math.cos(fold), 0.72) : 1),
      point: sectionAt(sign, travel, fit),
      round: Math.cos(fold),
      seatBlend: fold < 0 ? (-Math.sin(fold)) ** 0.46 : 0,
    }
  })
}

export function strapSection(sign: 1 | -1, seat?: (x: number) => number, fit = standard, slot = true) {
  const sections = panelRows(sign, fit, slot)
  const rows = sections.length
  const mid = steps / 2
  const half = (steps + 2) * rows
  const positions: number[] = [],
    uv: number[] = [],
    pattern: number[] = [],
    indices: number[] = []
  const end = stitchEnd(sign, fit)
  const smooth: [number, number][] = []
  function quad(a: number, b: number, c: number, d: number, reverse: boolean) {
    if (reverse) indices.push(a, c, b, b, c, d)
    else indices.push(a, b, c, b, d, c)
  }
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps + 1; i++) {
      const lane = i <= mid ? i : i - 1
      const c = lane === mid ? 0 : Math.cos((Math.PI * lane) / steps)
      const fraction =
        Math.abs(c) < 0.24 ? c * Math.pow(0.24, -0.633) : Math.sign(c) * Math.pow(Math.abs(c), 0.367)
      const start = seat?.(fraction * 10)
      let arc = 0
      let last: Vector3 | undefined
      for (const [j, section] of sections.entries()) {
        const { width, distance, cut, travel, round, seatBlend } = section
        const x = width * fraction + (i <= mid ? 1 : -1) * cut * (1 - Math.abs(fraction)) ** 3
        const edge = width - Math.abs(x)
        const s = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / width, 2 / 0.367)))
        let height
        if (start === undefined) height = heightAt(distance, edge, s * side, width) * round
        else {
          const curb = Math.exp(-(((edge - 0.76) / 0.33) ** 2))
          height =
            side *
            Math.pow(s, 0.448) *
            (side > 0 ? 1.854 - 0.321 * (x / width) ** 2 + 0.106 * curb : 1.31) *
            round ** 0.45
        }
        const v = section.point(x, height)
        if (start !== undefined && seatBlend) v.y = sign * (20.68 + (start - 20.68) * seatBlend)
        if (last) arc += Math.hypot((v.y - last.y) * fit.pitch, (v.z - last.z) * fit.depth)
        last = v
        const k = positions.length / 3
        positions.push(v.x, v.y, v.z)
        const blend = Math.min(1, distance / 16)
        const along = arc * (1 - blend) + (travel + foldRadius * fit.depth) * blend
        uv.push(side * (start === undefined ? along : travel), edge)
        pattern.push(x, travel, sign * end, cut && (i === mid || i === mid + 1) ? 0.27 : 0)
        if (i !== mid && i <= steps && j + 1 < rows) quad(k, k + 1, k + rows, k + rows + 1, sign * side < 0)
        if (side === 1 && (i === 0 || i === steps + 1 || !j || j === rows - 1)) smooth.push([k, k + half])
        if (i === mid && !cut) smooth.push([k, k + rows])
      }
    }
  }
  function wall(k: number) {
    const v = new Vector3().fromArray(positions, k * 3)
    positions.push(v.x, v.y, v.z)
    uv.push(...uv.slice(2 * k, 2 * k + 2))
    pattern.push(...pattern.slice(4 * k, 4 * k + 2), sign * end, 1)
  }
  for (const i of [mid, mid + 1]) {
    for (const [j, { cut }] of sections.entries()) {
      const prev = sections[j - 1]?.cut
      const next = sections[j + 1]?.cut
      if (!cut && !prev && !next) continue
      const k = positions.length / 3
      wall(i * rows + j)
      wall(i * rows + j + half)
      if (j && (prev || cut)) quad(k - 2, k, k - 1, k + 1, (i === mid) !== sign > 0)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geo.setAttribute('pattern', new BufferAttribute(new Float32Array(pattern), 4))
  geo.setIndex(indices)
  indexedNormals(geo)
  const normal = geo.getAttribute('normal')
  const n = new Vector3(),
    other = new Vector3()
  for (const [a, b] of smooth) {
    n.fromBufferAttribute(normal, a).add(other.fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, n.x, n.y, n.z)
    normal.setXYZ(b, n.x, n.y, n.z)
  }
  return geo
}

export function stitchEnd(sign: 1 | -1, fit = standard) {
  const limit = sign === 1 ? fit.buckle - 1.3 : fit.tip - 1.89
  return stitchStart + Math.floor((limit - stitchStart) / stitchPitch) * stitchPitch
}

export function saddleStitches(sign: 1 | -1, fit = standard) {
  const length = stitchEnd(sign, fit)
  const sides = 9,
    samples = fit.turn && sign < 0 ? 16 : 12
  const stitches = Math.ceil((length - stitchStart - 0.001) / stitchPitch)
  const { geo, positions, uv, quad } = grid(stitches * 4, samples, sides)
  const normals = new Float32Array(positions.length)
  geo.setAttribute('normal', new BufferAttribute(normals, 3))
  const circle = Array.from({ length: sides + 1 }, (_, i) => {
    const angle = (tau * i) / sides
    return { cos: Math.cos(angle), sin: Math.sin(angle), u: i / sides }
  })
  const axis = new Vector3(),
    across = new Vector3(),
    normal = new Vector3(),
    v = new Vector3()
  let k = 0
  for (const side of [-1, 1])
    for (const face of [-1, 1]) {
      const center = (y: number, t: number) => {
        const d = y + t * stitchPitch
        const width = widthAt(d, fit),
          edge = edgeInset + 0.23 * (t - 0.5)
        const x = width - edge
        const s = face * Math.sqrt(1 - Math.pow(x / width, 2 / 0.367))
        const rise = 0.082 - 0.37 * Math.pow(2 * t - 1, 8)
        return sectionAt(sign, d, fit)(x * side, heightAt(d, edge, s, width) + face * rise)
      }
      for (let stitch = 0, y = stitchStart; stitch < stitches; stitch++, y += stitchPitch) {
        for (let j = 0; j <= samples; j++) {
          const t = j / samples,
            position = center(y, t)
          const tangent = center(y, t + 0.001)
            .sub(center(y, t - 0.001))
            .normalize()
          axis.set(1, 0, 0).cross(tangent).normalize()
          across.copy(tangent).cross(axis)
          for (const { cos, sin, u } of circle) {
            normal.copy(axis).multiplyScalar(cos).addScaledVector(across, sin)
            v.copy(position).addScaledVector(normal, seamRadius)
            positions[3 * k] = v.x
            positions[3 * k + 1] = v.y
            positions[3 * k + 2] = v.z
            normals[3 * k] = normal.x
            normals[3 * k + 1] = normal.y
            normals[3 * k + 2] = normal.z
            uv[2 * k] = t
            uv[2 * k + 1] = u
            if (u < 1 && j < samples) quad(k)
            k++
          }
        }
      }
    }
  return geo
}
