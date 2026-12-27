import { fitGroup } from '../../src/sizing.ts'
import { Vector3 } from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { models } from '../../scripts/catalog.ts'
import { rotorProperties } from '../../scripts/inertia.ts'
import { reference } from '../../src/design.ts'
import { dog, rotorDynamics, rotateRotor, windingAngles } from '../../src/drive.ts'
import { audit, moduleParts } from './clearance.ts'

for (const model of models)
  void test(
    reference[model] + ' winding and setting train clears throughout dog overrun and re-engagement',
    () => {
      const names = new Set([
        'stem',
        'sliding pinion',
        'winding pinion',
        'yoke',
        'setting lever',
        'lever pin',
        'face wheel',
        'transfer wheel',
        'crown wheel',
        'ratchet',
        'click',
        'click spring',
        'pilot bush',
        'entry bush',
      ])
      const { drive, sample } = audit(model, names)
      let peak = 0
      for (let i = 0; i <= 144; i++) {
        drive.manual = i * 0.06491
        drive.stem = drive.manual - (i * dog.pitch) / 144
        peak = Math.max(peak, windingAngles(drive).clutch)
        sample(i)
      }
      assert.ok(peak > 2 * dog.height - (dog.end - dog.start))
      assert.ok(windingAngles(drive).clutch < 1e-8)
    },
  )

for (const model of [
  'automatic',
  'micro',
  'compactAuto',
  'compactDate',
  'compactMoon',
  'petiteAuto',
  'petiteDate',
  'petiteMoon',
] as const) {
  void test(
    reference[model] + ' carries the ball train through winding and overrun in both directions',
    () => {
      const { sample, root, drive } = audit(
        model,
        moduleParts(
          model,
          model === 'micro' ? 'sweep' : fitGroup(model) === 'petite' ? 'petiteSeconds' : 'manual',
          ['ratchet', 'crown wheel', 'click', 'click spring', 'seconds bridge'],
        ),
      )
      const offset = model === 'micro'
      const measured = rotorProperties(root, model)
      const size = fitGroup(model)
      const expected = rotorDynamics[offset ? 'micro' : size === 'classic' ? 'rotor' : size]
      for (const field of ['mass', 'eccentricity', 'moment'] as const) {
        assert.ok(Math.abs(measured[field] / expected[field] - 1) < 0.001)
      }
      const cage = root.getObjectByName(offset ? 'offset cage' : 'rotor cage')
      const ball = root.getObjectByName(offset ? 'offset ball 1' : 'rotor ball 1')
      assert.ok(cage && ball)
      const [inner, outer] = offset ? ([0.667, 0.975] as const) : ([0.884, 1.284] as const)
      for (let i = 0; i <= 36; i++) {
        rotateRotor(drive, Math.sin(i * 0.45) * 0.982)
        sample(i)
        const angle = (drive.rotor * outer) / (inner + outer)
        assert.ok(Math.abs(angle - cage.rotation.z) < 1e-9)
        const scale = new Vector3().setFromMatrixScale(ball.matrixWorld)
        assert.ok(Math.max(Math.abs(scale.x - scale.y), Math.abs(scale.x - scale.z)) < 1e-8)
        const spin = (drive.rotor * outer) / (outer - inner)
        assert.ok(Math.abs(Math.sin(spin) * drive.pitch - ball.matrixWorld.elements[1]) < 1e-8)
        assert.ok(
          Math.abs(
            (Math.sin(angle) * (outer + inner) * drive.pitch) / 2 +
              cage.position.y -
              ball.matrixWorld.elements[13],
          ) < 1e-8,
        )
      }
    },
  )
}
