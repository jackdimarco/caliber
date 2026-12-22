import { Mesh } from 'three'
import type { Material } from 'three'
import { geometry } from './geometry.ts'
import type { Point, Vertex } from './geometry.ts'

function inset([x, y]: Point, [u, v]: Point, radius: number): Point {
  const a = Math.min(0.28, radius / Math.hypot(u - x, v - y))
  return [x + (u - x) * a, y + (v - y) * a]
}

export function fillet(points: readonly Point[], radius: number, closed = false) {
  const section: Point[] = []
  const faces: number[] = []
  for (const [i, p] of points.entries()) {
    const a = points[i - 1] ?? (closed ? points.at(-1) : undefined)
    const b = points[i + 1] ?? (closed ? points[0] : undefined)
    if (a && b) {
      const u = inset(p, a, radius),
        v = inset(p, b, radius)
      for (const t of [0, 1 / 3, 2 / 3, 1]) {
        const k = 1 - t
        section.push([
          k * k * u[0] + 2 * k * t * p[0] + t * t * v[0],
          k * k * u[1] + 2 * k * t * p[1] + t * t * v[1],
        ])
        faces.push(t === 1 ? i : -1)
      }
    } else {
      section.push(p)
      faces.push(i)
    }
  }
  return { section, faces }
}

export function formedMetal(
  sections: readonly ReturnType<typeof fillet>[],
  lift: (i: number, p: Point) => Vertex,
  finishes: readonly Material[],
  polish: Material,
  loop: boolean,
) {
  const xyz: number[] = []
  const batches = new Map<Material, number[]>()
  const stride = sections[0]?.section.length ?? 0
  for (const [i, { section, faces }] of sections.entries()) {
    if (section.length !== stride) throw new RangeError('Inconsistent section')
    let preceding = -1
    for (const [j, p] of section.entries()) {
      xyz.push(...lift(i, p))
      if ((!loop && i === sections.length - 1) || (loop && j === stride - 1)) continue
      const finish = faces[j]
      if (finish === undefined) throw new RangeError('Missing face')
      if (finish >= 0) preceding = finish
      const face = finishes.at(preceding)
      const material = finish === -1 && face !== finishes[preceding + 1] ? polish : face
      if (!material) throw new RangeError('Missing edge finish')
      const triangles = batches.get(material) ?? []
      const next = ((i + 1) % sections.length) * stride,
        side = (j + 1) % stride
      const a = i * stride + j,
        b = next + j,
        c = next + side,
        d = i * stride + side
      if (loop) triangles.push(a, b, d, d, b, c)
      else triangles.push(a, d, b, b, d, c)
      batches.set(material, triangles)
    }
  }
  const mesh = geometry(xyz, [...batches.values()].flat())
  let start = 0
  for (const [i, indices] of [...batches.values()].entries()) {
    mesh.addGroup(start, indices.length, i)
    start += indices.length
  }
  const part = new Mesh(mesh, [...batches.keys()])
  part.layers.enable(1)
  return part
}
