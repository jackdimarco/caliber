import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  Vector3,
  type Object3D,
} from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { dimensions } from '../src/sizing.ts'
import { running } from '../src/power.ts'
import { driveState } from '../src/drive.ts'
import { caseMaterials } from '../src/watch/surface.ts'
import { movement } from '../src/watch/caliber.ts'
import type { Joint } from './cb-01.ts'
import { winding, type Design } from '../src/design.ts'
import { stopped } from '../src/functions.ts'
import { catalog, type Caliber } from './catalog.ts'
import { createHash } from 'node:crypto'

export function fixture(model: Caliber = 'manual') {
  const root = new Group()
  const mechanism = movement(root, caseMaterials())
  const drive = driveState(winding(model), dimensions(model).pitch)
  function pose(ms = 0, spread = 0, indicators = stopped, design?: Design) {
    const t = running(new Date(2026, 0, 12, 10, 8, 36, ms), drive, model)
    mechanism.arrange(model, spread)
    mechanism.animate(t, drive, false, 0, 0, indicators, design)
    root.updateMatrixWorld(true)
    return root
  }
  return { pose, drive, mechanism }
}

function project(meshes: Mesh[], geometry: BufferGeometry) {
  const positions = geometry.getAttribute('position')
  const vertex = new Vector3()
  let j = 0
  for (const mesh of meshes) {
    const attr = mesh.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i++) {
      vertex.fromBufferAttribute(attr, i).applyMatrix4(mesh.matrixWorld)
      positions.setXYZ(j++, vertex.x, vertex.y, vertex.z)
    }
  }
  if (j !== positions.count) throw new Error('Mesh topology changed')
  geometry.computeBoundingBox()
}

function solid(meshes: Mesh[]) {
  const indices: number[] = []
  let offset = 0
  for (const mesh of meshes) {
    const count = mesh.geometry.getAttribute('position').count
    const index = mesh.geometry.index
    if (index) for (let i = 0; i < index.count; i++) indices.push(offset + index.getX(i))
    else for (let i = 0; i < count; i++) indices.push(offset + i)
    offset += count
  }
  const model = new BufferGeometry()
  model.setAttribute('position', new Float32BufferAttribute(offset * 3, 3))
  model.setIndex(indices)
  project(meshes, model)
  return model
}
function isMesh(node: Object3D): node is Mesh {
  return node instanceof Mesh
}
export function collect(root: Group) {
  const owners = new Map<string, Mesh[]>()
  root.traverseVisible((o) => {
    if (!isMesh(o)) return
    let parent: Object3D | null = o
    while (parent && !parent.name) parent = parent.parent
    if (!parent)
      throw new Error('Unidentified solid at ' + o.getWorldPosition(new Vector3()).toArray().join(','))
    const batch = owners.get(parent.name) ?? []
    batch.push(o)
    owners.set(parent.name, batch)
  })
  return owners
}
export function fittedJoint(kind: Joint) {
  return kind === 'seat' || kind === 'flexure' || kind === 'thread'
}
const identity = new Matrix4()
export function gauge(root: Group, selection?: ReadonlySet<string>, fitted?: ReadonlySet<string>) {
  const records = [...collect(root)]
    .filter(([id]) => !selection || selection.has(id))
    .map(([id, meshes]) => {
      const geometry = solid(meshes)
      const tree = new MeshBVH(geometry)
      geometry.boundsTree = tree
      return { id, meshes, geometry, tree, bounds: tree.getBoundingBox(new Box3()) }
    })
  function contacts() {
    const hits: string[] = []
    for (const [i, a] of records.entries()) {
      for (const b of records.slice(i + 1)) {
        if (!a.bounds.intersectsBox(b.bounds)) continue
        const key = [a.id, b.id].sort().join(' / ')
        if (!fitted?.has(key) && a.tree.intersectsGeometry(b.geometry, identity)) hits.push(key)
      }
    }
    return hits.sort()
  }
  function refresh() {
    for (const record of records) {
      project(record.meshes, record.geometry)
      record.tree.refit()
      record.tree.getBoundingBox(record.bounds)
    }
    return contacts()
  }
  return { records, contacts, refresh }
}

export function scan(root: Group) {
  const { records, contacts } = gauge(root)
  return { records, hits: contacts() }
}

function fingerprint(geometry: BufferGeometry) {
  const hash = createHash('sha256')
  const index = geometry.getIndex()
  if (index) hash.update(index.array)
  return hash.update(geometry.getAttribute('position').array).digest('base64')
}

export function inspect(root: Group, model: Caliber = 'manual', cache = new Map<string, number>()) {
  const { parts, connections } = catalog(model)
  const result = scan(root)
  const faults: string[] = []
  const { records, hits } = result
  const byID = new Map(records.map((item) => [item.id, item]))
  for (const id of byID.keys()) if (!parts.has(id)) faults.push('Unexpected ' + id)
  for (const id of parts.keys()) if (!byID.has(id)) faults.push('Missing ' + id)
  const pairs = new Set(hits)
  const keys = new Map(records.map((item) => [item.id, fingerprint(item.geometry)]))
  const measured = connections.map(({ a, b, kind, limit }) => {
    const first = byID.get(a),
      second = byID.get(b)
    if (!first || !second) throw new Error('Unknown interface ' + a + ' / ' + b)
    const key = [a, b].sort().join(' / ')
    const overlap = pairs.delete(key)
    if (overlap && !fittedJoint(kind)) faults.push('Clash ' + key)
    const signature = [keys.get(a), keys.get(b)].join('.')
    let distance = overlap ? 0 : cache.get(signature)
    if (distance === undefined) {
      distance =
        first.tree.closestPointToGeometry(second.geometry, identity, undefined, undefined, 1e-6)?.distance ??
        Infinity
      cache.set(signature, distance)
    }
    if (distance > limit) faults.push('Gap ' + key + ' ' + distance.toFixed(5))
    return { a, b, kind, limit, distance, overlap }
  })
  for (const extra of pairs) faults.push('Unspecified contact ' + extra)
  return { ...result, measured, faults }
}
