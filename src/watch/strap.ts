import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { tau } from '../mechanics.ts'
import { indexedNormals } from './geometry.ts'

export const curve = 47
export const buckleAt = 67
export const stitchPitch = 2.09
export const stitchStart = 0.87
export const edgeInset = 1.36
const rounding = 24
const steps = 52
const tip = 91
const seamRadius = 0.122

export const extraTurn = tau * 54
function widthAt(distance: number, wrap = 0) {
  if (wrap) distance = Math.max(Math.min(distance, 42), distance - extraTurn)
  const taper = Math.pow(Math.max(0, (distance - 80) / 11), 1.46)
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

function bend(distance: number, wrap: number) {
  const t = (distance - 32) / 54
  const turn = wrap && t > 0
  const angle = turn ? t + 32 / curve : distance / curve
  const ease = (v: number) => {
    const u = Math.min(1, Math.max(0, v))
    return u * u * (3 - 2 * u)
  }
  const shift = turn ? ease(t / 2.25) * (1 - ease((t - 5.66) / 1.56)) : 0
  const blend = turn ? ease(t / 0.96) : 0
  return {
    offset: wrap * shift,
    flat: 20.68 * (1 - blend),
    reach: curve + 20.68 * blend,
    drop: curve - 3.5 * blend,
    sin: Math.sin(angle),
    cos: Math.cos(angle),
  }
}

function point(sign: number, arc: ReturnType<typeof bend>, x: number, height: number) {
  return new Vector3(
    x + arc.offset,
    sign * (arc.flat + (arc.reach + height) * arc.sin),
    -2.64 - curve + (arc.drop + height) * arc.cos,
  )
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

export function strapSection(sign: 1 | -1, seat?: (x: number) => number, wrap = 0) {
  const span = wrap ? 576 : 128,
    rows = span + 2 * rounding
  const { geo, positions, uv, quad } = grid(2, steps, rows)
  let k = 0
  const length = sign === 1 ? buckleAt : tip + (wrap ? extraTurn : 0)
  const sections = Array.from({ length: rows + 1 }, (_, j) => {
    const fold = ((Math.max(0, j - span - rounding) - Math.max(0, rounding - j)) * Math.PI) / (2 * rounding)
    const distance = length * Math.min(1, Math.max(0, j - rounding) / span)
    const travel = distance + 1.16 * Math.sin(fold)
    return {
      j,
      distance,
      travel,
      width: widthAt(distance, wrap),
      arc: bend(travel, wrap),
      round: Math.cos(fold),
      seatBlend: fold < 0 ? (-Math.sin(fold)) ** 0.46 : 0,
    }
  })
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps; i++) {
      const a = (Math.PI * i) / steps
      const c = Math.cos(a),
        s = i === steps ? 0 : Math.sin(a)
      const fraction = Math.sign(c) * Math.pow(Math.abs(c), 0.367)
      const start = seat?.(fraction * widthAt(0))
      let arc = 0
      let last: Vector3 | undefined
      for (const section of sections) {
        const { j, distance, width, travel, round, seatBlend } = section
        const x = width * fraction,
          edge = width - Math.abs(x)
        let height
        if (start === undefined) height = heightAt(distance, edge, s * side, width) * round
        else {
          const curb = Math.exp(-(((edge - 0.76) / 0.33) ** 2))
          const molded =
            side * Math.pow(s, 0.448) * (side > 0 ? 1.854 - 0.321 * fraction ** 2 + 0.106 * curb : 1.31)
          height = molded * round ** 0.45
        }
        const v = point(sign, section.arc, x, height)
        if (start !== undefined && seatBlend) v.y = sign * (20.68 + (start - 20.68) * seatBlend)
        if (last) arc += Math.hypot(v.y - last.y, v.z - last.z)
        last = v
        positions[3 * k] = v.x
        positions[3 * k + 1] = v.y
        positions[3 * k + 2] = v.z
        const along = wrap ? arc + (distance - arc) * Math.min(1, distance / 20) : arc
        uv[k * 2] = side * (start === undefined ? along : travel)
        uv[k * 2 + 1] = edge
        if (i < steps && j < rows) quad(k, sign * side < 0)
        k++
      }
    }
  }
  indexedNormals(geo)
  const normal = geo.getAttribute('normal')
  const half = normal.count / 2
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= rows; j++) {
      if (i !== 0 && i !== steps && j !== 0 && j !== rows) continue
      const k = i * (rows + 1) + j
      const n = new Vector3()
        .fromBufferAttribute(normal, k)
        .add(new Vector3().fromBufferAttribute(normal, k + half))
        .normalize()
      normal.setXYZ(k, n.x, n.y, n.z)
      normal.setXYZ(k + half, n.x, n.y, n.z)
    }
  }
  return geo
}

export function stitchEnd(sign: 1 | -1) {
  const limit = sign === 1 ? buckleAt - 1.3 : tip - 1.89
  return stitchStart + Math.floor((limit - stitchStart) / stitchPitch) * stitchPitch
}

export function saddleStitches(sign: 1 | -1, wrap = 0) {
  const length = stitchEnd(sign) + (wrap ? extraTurn : 0)
  const sides = 9,
    samples = 12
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
        const width = widthAt(d, wrap),
          edge = edgeInset + 0.157 * (t - 0.5)
        const x = width - edge
        const s = face * Math.sqrt(1 - Math.pow(x / width, 2 / 0.367))
        const rise = 0.051 - 0.232 * Math.pow(2 * t - 1, 8)
        return point(sign, bend(d, wrap), x * side, heightAt(d, edge, s, width) + face * rise)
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
