import { SolidExtrusion } from '../../src/watch/extrusion.ts'
import { Matrix4, ExtrudeGeometry } from 'three'
import assert from 'node:assert/strict'
import { catalog, type Caliber } from '../../scripts/catalog.ts'
import { gauge, fixture, fittedJoint } from '../../scripts/fit.ts'

export const pairKey = ({ a, b }: { a: string; b: string }) => [a, b].sort().join(' / ')
export function audit(model: Caliber, names?: Set<string>) {
  const { pose, drive } = fixture(model)
  const { parts, connections } = catalog(model)
  const allowed = new Set(connections.filter(({ kind }) => fittedJoint(kind)).map(pairKey))
  const root = pose()
  const check = gauge(root, names, allowed)
  if (!names) {
    const plates = new Set([
      'barrel bridge',
      'train bridge',
      'escape bridge',
      'fork bridge',
      'automatic bridge',
      'rotor arm',
      'rotor rim',
      'offset bridge',
      'offset mass',
      'operating lever',
    ])
    for (const { id, meshes } of check.records) {
      if (!plates.has(id)) continue
      for (const { geometry } of meshes) {
        if (!(geometry instanceof ExtrudeGeometry || geometry instanceof SolidExtrusion)) continue
        const normals = geometry.getAttribute('normal')
        for (const group of geometry.groups) {
          if (group.materialIndex !== 0) continue
          for (let i = group.start; i < group.start + group.count; i++) {
            assert.ok(Math.abs(normals.getZ(i)) === 1, id + ' must reflect evenly across flat faces')
          }
        }
      }
    }
  }
  assert.deepEqual(new Set(check.records.map(({ id }) => id)), names ?? new Set(parts.keys()))
  function sample(...args: Parameters<typeof pose>) {
    pose(...args)
    const conflicts = check.refresh()
    assert.deepEqual(conflicts, [], JSON.stringify({ model, args, conflicts }))
  }
  const byId = new Map(check.records.map((r) => [r.id, r]))
  function gap(a: string, b: string) {
    const left = byId.get(a),
      right = byId.get(b)
    assert.ok(left && right)
    const point = left.tree.closestPointToGeometry(right.geometry, new Matrix4())
    assert.ok(point)
    return point.distance
  }
  return { sample, root, drive, gap }
}
export function moduleParts(model: Caliber, parent: Caliber, include: string[]) {
  const base = catalog(parent).parts
  return new Set([...catalog(model).parts.keys()].filter((id) => !base.has(id) || include.includes(id)))
}
