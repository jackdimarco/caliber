import { dimensions } from '../../src/sizing.ts'
import { regulation } from '../../src/power.ts'
import { type BufferGeometry, Box3, Mesh, Vector3 } from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { models } from '../../scripts/catalog.ts'
import { inertia } from '../../scripts/inertia.ts'
import { reference } from '../../src/design.ts'
import { dog, driveState, rotateRotor } from '../../src/drive.ts'
import { beatsPerSecond } from '../../src/mechanics.ts'
import { audit } from './clearance.ts'

for (const model of models) {
  void test(
    reference[model] + ' clears through both impulses, winding, stem withdrawal and reassembly',
    () => {
      const { sample, drive, root } = audit(model)
      const spec = regulation(model)
      const measured = inertia(root, model)
      assert.ok(Math.abs(measured / spec.inertia - 1) < 0.001)
      assert.ok(Math.abs(Math.sqrt(spec.spiral.stiffness / measured) / Math.PI - beatsPerSecond) < 0.003)
      const fit = dimensions(model)
      const plate = root.getObjectByName('mainplate')
      assert.ok(plate)
      const box = new Box3()
      const vertex = new Vector3()
      plate.traverseVisible((node) => {
        if (!(node instanceof Mesh)) return
        const pos = (node.geometry as BufferGeometry).getAttribute('position')
        for (let i = 0; i < pos.count; i++)
          box.expandByPoint(vertex.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld))
      })
      assert.ok(Math.abs(box.max.x - box.min.x - fit.width) < 0.001)
      assert.ok(Math.abs(box.max.y - box.min.y - fit.length) < 0.001)
      assert.ok(Math.abs(spec.spring.stiffness / regulation('manual').spring.stiffness - fit.inertia) < 1e-8)
      const initial: number[][] = []
      root.traverseVisible((node) => initial.push(node.matrixWorld.toArray()))
      for (const ms of [0, 75, 149, 154, 158, 160, 162, 164, 166, 249, 319, 324, 327, 330, 332, 333]) {
        drive.manual = ms * 0.0216
        drive.stem = drive.manual - ((ms % 13) * dog.pitch) / 13
        rotateRotor(drive, Math.sin(ms) * 1.28)
        sample(ms)
      }
      Object.assign(drive, driveState(drive.mode, drive.pitch))
      for (const spread of [
        0.06, 0.14, 0.18, 0.2, 0.24, 0.27, 0.31, 0.34, 0.39, 0.45, 0.52, 0.65, 0.82, 1, 0.58, 0.29, 0,
      ])
        sample(0, spread)
      let i = 0
      root.traverseVisible((node) => {
        assert.deepEqual(node.matrixWorld.toArray(), initial[i++])
      })
      assert.equal(i, initial.length)
    },
  )
}
