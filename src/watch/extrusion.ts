import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  ShapeUtils,
  Sphere,
  Vector2,
  Vector3,
  type Shape,
} from 'three'

function mergeCoincidentPoints(loop: Vector2[]) {
  let last = loop[0]
  if (!last) throw new RangeError('Empty extrusion contour')
  let count = 1
  for (let i = 1; i <= loop.length; i++) {
    const p = loop[i % loop.length]
    if (!p) throw new RangeError('Incomplete extrusion contour')
    const scale = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(last.x), Math.abs(last.y))
    if (last.distanceToSquared(p) <= 1e-20 * scale * scale) {
      if (i === loop.length) {
        loop.copyWithin(0, 1, count)
        count--
      }
    } else if (i !== loop.length) {
      loop[count++] = p
      last = p
    }
  }
  loop.length = count
}

function miter(p: Vector2, i: number, loop: Vector2[]) {
  const a = loop[(i + loop.length - 1) % loop.length]
  const b = loop[(i + 1) % loop.length]
  if (!a || !b) throw new RangeError('Incomplete bevel')
  const dx = p.x - a.x,
    dy = p.y - a.y
  const ex = b.x - p.x,
    ey = b.y - p.y
  const cross = dx * ey - dy * ex
  const length = Math.sqrt(dx * dx + dy * dy)
  if (Math.abs(cross) <= Number.EPSILON) {
    if (dx * ex + dy * ey > 0) return new Vector2(-dy / length, dx / length)
    const scale = Math.sqrt((dx * dx + dy * dy) / 2)
    return new Vector2(dx / scale, dy / scale)
  }
  const other = Math.sqrt(ex * ex + ey * ey)
  const x = a.x - dy / length,
    y = a.y + dx / length
  const t = ((b.x - ey / other - x) * ey - (b.y + ex / other - y) * ex) / cross
  const offset = new Vector2(x + dx * t - p.x, y + dy * t - p.y)
  const divisor = Math.sqrt(offset.lengthSq() / 2)
  if (divisor > 1) offset.set(offset.x / divisor, offset.y / divisor)
  return offset
}

export class SolidExtrusion extends BufferGeometry {
  readonly bevelSegments: number

  constructor(shape: Shape, depth: number, bevel: number, curves: number, segments: number, inset: number) {
    super()
    const steps = bevel > 0 ? segments : 0
    this.bevelSegments = steps
    const { shape: outer, holes } = shape.extractPoints(curves)
    if (!ShapeUtils.isClockWise(outer)) {
      outer.reverse()
      for (const hole of holes) if (ShapeUtils.isClockWise(hole)) hole.reverse()
    }
    const loops = [outer, ...holes]
    for (const loop of loops) mergeCoincidentPoints(loop)
    const stride = loops.reduce((sum, loop) => sum + loop.length, 0)
    const last = steps * 2 + 1
    const profile = new Float32Array((last + 1) * stride * 3)
    let start = 0
    for (const loop of loops) {
      const offsets = steps ? loop.map(miter) : []
      for (let layer = 0; layer <= steps; layer++) {
        const angle = steps ? ((layer / steps) * Math.PI) / 2 : 0
        const delta = layer === steps ? 0 : bevel * Math.cos(angle)
        const radius = layer === steps ? bevel + inset : bevel * Math.sin(angle) + inset
        let k = start
        for (const [i, p] of loop.entries()) {
          const shift = offsets[i]
          const x = shift ? p.x + shift.x * radius : p.x
          const y = shift ? p.y + shift.y * radius : p.y
          const lower = 3 * (stride * layer + k)
          const upper = 3 * (stride * (last - layer) + k)
          profile[lower] = profile[upper] = x
          profile[lower + 1] = profile[upper + 1] = y
          profile[lower + 2] = layer === steps ? 0 : -delta
          profile[upper + 2] = depth + delta
          k++
        }
      }
      if (steps && inset) {
        for (const [i, shift] of offsets.entries()) loop[i]?.addScaledVector(shift, inset)
      }
      start += loop.length
    }
    const faces = ShapeUtils.triangulateShape(outer, holes)
    const caps = faces.length * 6
    const sides = stride * last * 6
    const positions = new Float32Array((caps + sides) * 3)
    const normals = new Float32Array(positions.length)
    const triangle = (i: number, a: number, b: number, c: number) => {
      const j = 3 * i
      const ax = (positions[j] = profile[3 * a] ?? 0)
      const ay = (positions[j + 1] = profile[3 * a + 1] ?? 0)
      const az = (positions[j + 2] = profile[3 * a + 2] ?? 0)
      const bx = (positions[j + 3] = profile[3 * b] ?? 0)
      const by = (positions[j + 4] = profile[3 * b + 1] ?? 0)
      const bz = (positions[j + 5] = profile[3 * b + 2] ?? 0)
      const cx = (positions[j + 6] = profile[3 * c] ?? 0)
      const cy = (positions[j + 7] = profile[3 * c + 1] ?? 0)
      const cz = (positions[j + 8] = profile[3 * c + 2] ?? 0)
      const x = Math.fround((cy - by) * (az - bz) - (cz - bz) * (ay - by))
      const y = Math.fround((cz - bz) * (ax - bx) - (cx - bx) * (az - bz))
      const z = Math.fround((cx - bx) * (ay - by) - (cy - by) * (ax - bx))
      const inverse = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
      normals[j] = normals[j + 3] = normals[j + 6] = x * inverse
      normals[j + 1] = normals[j + 4] = normals[j + 7] = y * inverse
      normals[j + 2] = normals[j + 5] = normals[j + 8] = z * inverse
    }
    let cursor = 0
    const top = last * stride
    for (const [a, b, c] of faces) {
      if (a === undefined || b === undefined || c === undefined)
        throw new RangeError('Incomplete cap triangle')
      triangle(cursor, c, b, a)
      triangle(cursor + caps / 2, a + top, b + top, c + top)
      cursor += 3
    }
    start = 0
    cursor = caps
    for (const loop of loops) {
      for (let j = loop.length - 1; j >= 0; j--) {
        let a = start + j
        let b = j === 0 ? start + loop.length - 1 : a - 1
        for (let layer = 0; layer < last; layer++) {
          triangle(cursor, a, b, a + stride)
          triangle(cursor + 3, b, b + stride, a + stride)
          cursor += 6
          a += stride
          b += stride
        }
      }
      start += loop.length
    }
    this.addGroup(0, caps, 0)
    this.addGroup(caps, sides, 1)
    const point = new Vector3()
    this.boundingBox = new Box3().setFromArray(profile)
    const center = this.boundingBox.getCenter(new Vector3())
    let radiusSq = 0
    for (let i = 0; i < profile.length; i += 3)
      radiusSq = Math.max(radiusSq, point.fromArray(profile, i).distanceToSquared(center))
    this.boundingSphere = new Sphere(center, Math.sqrt(radiusSq))
    this.setAttribute('position', new BufferAttribute(positions, 3))
    this.setAttribute('normal', new BufferAttribute(normals, 3))
  }

  visitProfile(visit: (index: number) => void) {
    const side = this.groups[1]
    if (!side) throw new Error('Missing extrusion sides')
    const step = (2 * this.bevelSegments + 1) * 6
    // Each side quad starts on its lower contour. Its third vertex reaches the next contour.
    for (let start = side.start; start < side.start + side.count; start += step) {
      for (let i = start; i < start + step; i += 6) visit(i)
      visit(start + step - 4)
    }
  }
}
