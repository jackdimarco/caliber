import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  Sphere,
  Vector2,
  Vector3,
} from 'three'
import type { Material, Object3D } from 'three'
import { SolidExtrusion } from './extrusion.ts'
import { tau } from '../mechanics.ts'

export type Point = readonly [number, number]
export type Vertex = [number, number, number]

export function place<T extends Object3D>(parent: Object3D, part: T, x = 0, y = 0, z = 0) {
  parent.add(part)
  part.position.set(x, y, z)
  return part
}

export function group(parent: Object3D, x = 0, y = 0, z = 0) {
  return place(parent, new Group(), x, y, z)
}

export function indexedNormals(mesh: BufferGeometry) {
  const positions = mesh.getAttribute('position')
  const index = mesh.index
  if (!index || !(positions instanceof BufferAttribute) || positions.itemSize !== 3)
    throw new Error('Expected an indexed mesh with packed positions')
  if (!mesh.hasAttribute('normal'))
    mesh.setAttribute('normal', new BufferAttribute(new Float32Array(positions.array.length), 3))
  const normal = mesh.getAttribute('normal')
  const p = positions.array,
    n = normal.array,
    faces = index.array
  n.fill(0)
  const ab = new Vector3(),
    b = new Vector3(),
    cb = new Vector3()
  function add(i: number) {
    n[i] = (n[i] ?? 0) + cb.x
    n[i + 1] = (n[i + 1] ?? 0) + cb.y
    n[i + 2] = (n[i + 2] ?? 0) + cb.z
  }
  for (let i = 0; i < faces.length; i += 3) {
    const first = 3 * (faces[i] ?? 0),
      second = 3 * (faces[i + 1] ?? 0),
      third = 3 * (faces[i + 2] ?? 0)
    b.fromArray(p, second)
    ab.fromArray(p, first).sub(b)
    cb.fromArray(p, third).sub(b).cross(ab)
    add(first)
    add(second)
    add(third)
  }
  for (let i = 0; i < n.length; i += 3) b.fromArray(n, i).normalize().toArray(n, i)
  normal.needsUpdate = true
}

export function geometry(positions: number[], indices: number[], normals?: number[]) {
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(positions, 3))
  result.setIndex(indices)
  if (normals) result.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  else indexedNormals(result)
  return result
}

export function springRibbon(segments: number, thickness: number, height: number, clockwise: boolean) {
  const points = new BufferAttribute(new Float32Array((segments + 1) * 24), 3)
  const faces: number[] = []
  for (let i = 0; i < segments; i++) {
    for (let j = i * 8; j < i * 8 + 8; j += 2) faces.push(j, j + 1, j + 8, j + 8, j + 1, j + 9)
  }
  const end = segments * 8
  faces.push(0, 4, 2, 0, 6, 4, end, end + 2, end + 4, end, end + 4, end + 6)
  if (!clockwise) faces.reverse()
  const ribbon = new BufferGeometry().setAttribute('position', points).setIndex(faces)
  function set(i: number, radius: number, cos: number, sin: number, gauge = 1) {
    for (let j = 0; j < 8; j++) {
      const corner = Math.floor((j + 1) / 2) % 4
      const r = radius + (corner === 0 || corner === 3 ? -0.5 : 0.5) * thickness * gauge
      points.setXYZ(i * 8 + j, r * cos, r * sin, corner >= 2 ? height : 0)
    }
  }
  function update() {
    points.needsUpdate = true
    indexedNormals(ribbon)
  }
  return { ribbon, set, update }
}

const circles = new Map<number, Float64Array>()

function circle(segments: number) {
  let values = circles.get(segments)
  if (!values) {
    values = new Float64Array(2 * (segments + 1))
    for (let i = 0; i <= segments; i++) {
      const angle = (tau * i) / segments
      values[2 * i] = Math.cos(angle)
      values[2 * i + 1] = Math.sin(angle)
    }
    circles.set(segments, values)
  }
  return values
}

export function lathe(parent: Object3D, mat: Material, profile: readonly Point[], n = 192, smoothAngle = 0) {
  const limit = Math.cos(smoothAngle)
  const profileNormals = profile.slice(1).map(([r, z], i) => {
    const previous = profile[i]
    if (!previous) throw new RangeError('Incomplete lathe profile')
    return new Vector2(z - previous[1], previous[0] - r).normalize()
  })
  const vertices = (n + 1) * 2 * profileNormals.length
  const directions = circle(n)
  const positions = new Float32Array(vertices * 3)
  const normals = new Float32Array(vertices * 3)
  const Index = vertices > 65535 ? Uint32Array : Uint16Array
  const triangles = new Index(n * 6 * profileNormals.length)
  let vertex = 0
  let index = 0
  for (let j = 1; j < profile.length; j++) {
    const a = profile[j - 1]
    const b = profile[j]
    if (!a || !b) continue
    const normal = profileNormals[j - 1]
    if (!normal) throw new RangeError('Incomplete lathe normal')
    const blend = (neighbor?: Vector2) =>
      smoothAngle && neighbor && neighbor.dot(normal) > limit
        ? normal.clone().add(neighbor).normalize()
        : normal
    const startNormal = blend(profileNormals[j - 2])
    const endNormal = blend(profileNormals[j])
    for (let i = 0; i <= n; i++) {
      const c = directions[2 * i] ?? 0,
        s = directions[2 * i + 1] ?? 0
      const k = vertex * 3
      positions[k] = a[0] * c
      positions[k + 1] = a[0] * s
      positions[k + 2] = a[1]
      positions[k + 3] = b[0] * c
      positions[k + 4] = b[0] * s
      positions[k + 5] = b[1]
      normals[k] = c * startNormal.x
      normals[k + 1] = s * startNormal.x
      normals[k + 2] = startNormal.y
      normals[k + 3] = c * endNormal.x
      normals[k + 4] = s * endNormal.x
      normals[k + 5] = endNormal.y
      if (i < n) {
        triangles[index++] = vertex
        triangles[index++] = vertex + 2
        triangles[index++] = vertex + 1
        triangles[index++] = vertex + 1
        triangles[index++] = vertex + 2
        triangles[index++] = vertex + 3
      }
      vertex += 2
    }
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new BufferAttribute(positions, 3))
  mesh.setAttribute('normal', new BufferAttribute(normals, 3))
  mesh.setIndex(new BufferAttribute(triangles, 1))
  let low = Infinity,
    high = -Infinity,
    outer = 0
  for (const [r, z] of profile) {
    outer = Math.max(outer, Math.abs(r))
    low = Math.min(low, z)
    high = Math.max(high, z)
  }
  if (n % 4 === 0) {
    const extent = Math.fround(outer)
    mesh.boundingBox = new Box3(
      new Vector3(-extent, -extent, Math.fround(low)),
      new Vector3(extent, extent, Math.fround(high)),
    )
  }
  const middle = (low + high) * 0.5
  let radius = 0
  for (const [r, z] of profile) radius = Math.max(radius, Math.hypot(r, z - middle))
  const float32Margin = (radius + Math.abs(middle)) * 2 ** -23
  mesh.boundingSphere = new Sphere(new Vector3(0, 0, middle), radius + float32Margin)
  return place(parent, new Mesh(mesh, mat))
}

export function ring(
  parent: Object3D,
  mat: Material,
  radius: number,
  inner: number,
  z: number,
  height: number,
  bevel = 0.04,
  n = 96,
) {
  const top = z + height
  return lathe(
    parent,
    mat,
    [
      [radius, z],
      [radius, top - bevel],
      [radius - bevel, top],
      [inner + bevel, top],
      [inner, top - bevel],
      [inner, z],
      [radius, z],
    ],
    n,
  )
}

export function disk(
  parent: Object3D,
  mat: Material,
  radius: number,
  z: number,
  height: number,
  bevel = 0.04,
  n = 96,
) {
  return lathe(
    parent,
    mat,
    [
      [0, z],
      [radius, z],
      [radius, z + height - bevel],
      [radius - bevel, z + height],
      [0, z + height],
    ],
    n,
  )
}

export function roundedFrame(half: number, low: number, high: number, radius: number) {
  const points: [number, number][] = []
  for (let i = 0; i < 28; i++) {
    const angle = ((i - Math.floor(i / 7)) * Math.PI) / 12
    const x = Math.floor(i / 7) % 3 ? radius - half : half - radius
    const y = i < 14 ? high - radius : low + radius
    points.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)])
  }
  return points
}

export function polygon(points: readonly Point[]) {
  return new Shape(points.map(([x, y]) => new Vector2(x, y)))
}

export const solidMaterials = new WeakSet<Material>()

export function extrude(
  parent: Object3D,
  mat: Material | Material[],
  shape: Shape,
  z: number,
  depth: number,
  bevel = 0.03,
  curveSegments = 12,
  bevelSegments = 1,
  bevelOffset = 0,
) {
  const solid = Array.isArray(mat) ? mat.every((m) => solidMaterials.has(m)) : solidMaterials.has(mat)
  const geo = solid
    ? new SolidExtrusion(shape, depth, bevel, curveSegments, bevelSegments, bevelOffset)
    : new ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelSegments,
        bevelSize: bevel,
        bevelOffset,
        bevelThickness: bevel,
        curveSegments,
      })
  return place(parent, new Mesh(geo, mat), 0, 0, z)
}

export function polishedEdge(mesh: ReturnType<typeof extrude>) {
  const geo = mesh.geometry
  const positions = geo.getAttribute('position').array
  const faces = geo.getAttribute('normal').array
  const normals = new Float32Array(positions.length)
  const segments =
    geo instanceof SolidExtrusion ? geo.bevelSegments : (geo.parameters.options.bevelSegments ?? 1)
  const caps = geo.groups.find((group) => group.materialIndex === 0)
  const bottom = caps && segments >= 2 ? positions[caps.start * 3 + 2] : undefined
  const top = caps && segments >= 2 ? positions[(caps.start + caps.count) * 3 - 1] : undefined
  const count = positions.length / 3
  const heads = new Int32Array(2 ** Math.ceil(Math.log2(count))).fill(-1)
  const mask = heads.length - 1
  const next = new Int32Array(count)
  const crease = Math.cos(Math.PI / 8)
  function bucket(i: number) {
    const x = Math.imul((positions[i] ?? 0) * 4096, 73856093)
    const y = Math.imul((positions[i + 1] ?? 0) * 4096, 19349663)
    const z = Math.imul((positions[i + 2] ?? 0) * 4096, 83492791)
    return (x ^ y ^ z) & mask
  }
  for (let i = 0; i < positions.length; i += 3) {
    const z = positions[i + 2]
    if (z === bottom || z === top) {
      normals[i + 2] = z === bottom ? -1 : 1
      continue
    }
    const hash = bucket(i)
    next[i / 3] = heads[hash] ?? -1
    heads[hash] = i
  }
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i + 2] === bottom || positions[i + 2] === top) continue
    const fx = faces[i] ?? 0,
      fy = faces[i + 1] ?? 0,
      fz = faces[i + 2] ?? 0
    let x = 0,
      y = 0,
      z = 0
    for (let j = heads[bucket(i)] ?? -1; j >= 0; j = next[j / 3] ?? -1) {
      if (
        positions[i] !== positions[j] ||
        positions[i + 1] !== positions[j + 1] ||
        positions[i + 2] !== positions[j + 2]
      )
        continue
      const nx = faces[j] ?? 0,
        ny = faces[j + 1] ?? 0,
        nz = faces[j + 2] ?? 0
      if (nx * fx + ny * fy + nz * fz <= crease) continue
      x += nx
      y += ny
      z += nz
    }
    const length = Math.sqrt(x * x + y * y + z * z) || 1
    normals[i] = x / length
    normals[i + 1] = y / length
    normals[i + 2] = z / length
  }
  geo.setAttribute('normal', new BufferAttribute(normals, 3))
  return mesh
}

export function facets(parent: Object3D, mat: Material, faces: Vertex[][]) {
  const xyz: number[] = []
  const indices: number[] = []
  for (const face of faces) {
    const first = xyz.length / 3
    for (const point of face) xyz.push(...point)
    for (let i = 2; i < face.length; i++) indices.push(first, first + i - 1, first + i)
  }
  return place(parent, new Mesh(geometry(xyz, indices), mat))
}

export function artwork(size: number, width: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = size
  const ctx = surface.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.translate(size / 2, size / 2)
  ctx.scale(size / width, size / width)
  ctx.fillStyle = ctx.strokeStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  draw(ctx)
  const texture = new CanvasTexture(surface)
  texture.anisotropy = 8
  return texture
}

export function print(
  parent: Object3D,
  width: number,
  z: number,
  size: number,
  color: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const texture = artwork(size, width, draw)
  const material = new MeshBasicMaterial({
    color,
    map: texture,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  return place(parent, new Mesh(new PlaneGeometry(width, width), material), 0, 0, z)
}

export function signature(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  size: number,
  spacing: number,
) {
  ctx.font = '500 ' + String(size) + 'px Inter, sans-serif'
  const width = ctx.measureText(text).width + (text.length - 1) * spacing
  let x = -width / 2
  for (const char of text) {
    const advance = ctx.measureText(char).width
    ctx.fillText(char, x + advance / 2, y)
    x += advance + spacing
  }
}
export function pivotHead(parent: Group, metal: Material, radius: number, start: number, rise: number) {
  const outline: Point[] = [
    [0, 0],
    [1, 0],
    [1, 0.42],
    [0.965, 0.61],
    [0.84, 0.772],
    [0.67, 0.876],
    [0.48, 0.948],
    [0.25, 0.989],
    [0, 1],
  ]
  return lathe(
    parent,
    metal,
    outline.map(([r, z]) => [r * radius, start + z * rise]),
    80,
    0.83,
  )
}

export function starShape(radius: number) {
  const base = (8 * radius) / 20
  const shape = polygon([
    [-base, radius],
    [0, base],
    [base, radius],
    [base, base],
    [radius, base],
    [base, 0],
    [radius, -base],
    [base, -base],
    [base, -radius],
    [0, -base],
    [-base, -radius],
    [-base, -base],
    [-radius, -base],
    [-base, 0],
    [-radius, base],
    [-base, base],
  ])
  shape.holes.push(
    polygon([
      [0, base],
      [-base, 0],
      [0, -base],
      [base, 0],
    ]),
  )
  return shape
}

export function appliedMark(parent: Group, material: Material, radius: number, height: number) {
  return extrude(parent, material, starShape(radius), 0, height, 0)
}
