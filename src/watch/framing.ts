import { Box3, Mesh, Vector3, type BufferGeometry, type Group } from 'three'
import { SolidExtrusion } from './extrusion.ts'

const cache = new WeakMap<BufferGeometry, Box3[]>()
const point = new Vector3()

function sections(geometry: BufferGeometry) {
  const existing = cache.get(geometry)
  if (existing) return existing
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const bounds = geometry.boundingBox
  if (!bounds) return []
  let boxes = [bounds]
  if (bounds.getSize(point).length() > 18) {
    const columns = Math.floor(bounds.max.x / 4) - Math.floor(bounds.min.x / 4) + 1
    const rows = Math.floor(bounds.max.y / 4) - Math.floor(bounds.min.y / 4) + 1
    const slices = new Map<number, Box3>()
    const vertices = geometry.getAttribute('position')
    const include = (i: number) => {
      point.fromBufferAttribute(vertices, i)
      const key =
        (Math.floor(point.z / 4) * rows + Math.floor(point.y / 4)) * columns + Math.floor(point.x / 4)
      let box = slices.get(key)
      if (!box) {
        box = new Box3()
        slices.set(key, box)
      }
      box.expandByPoint(point)
    }
    if (geometry instanceof SolidExtrusion) geometry.visitProfile(include)
    else for (let i = 0; i < vertices.count; i++) include(i)
    boxes = [...slices.values()]
  }
  cache.set(geometry, boxes)
  return boxes
}

export function projectedSpan(
  root: Group,
  origin: Vector3,
  distance: number,
  aspect: number,
  offset: number,
) {
  root.updateWorldMatrix(true, false)
  let field = 0
  root.traverseVisible((part) => {
    if (part !== root) part.updateWorldMatrix(false, false)
    if (!(part instanceof Mesh)) return
    for (const { min, max } of sections(part.geometry as BufferGeometry)) {
      for (let corner = 0; corner < 8; corner++) {
        point.set(corner & 1 ? min.x : max.x, corner & 2 ? min.y : max.y, corner & 4 ? min.z : max.z)
        point.applyMatrix4(part.matrixWorld).sub(origin)
        const edge = 0.473 * (1 - point.z / distance)
        field = Math.max(
          field,
          Math.abs(point.x) / (edge * aspect),
          Math.abs(point.y) / (edge - Math.sign(point.y) * offset),
        )
      }
    }
  })
  return field
}
