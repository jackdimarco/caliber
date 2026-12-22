import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Group, Mesh, Raycaster, Vector3 } from 'three'
import { motion, secondsY, tau, backDepth, beatsPerSecond } from '../src/mechanics.ts'
import {
  calendarAngle,
  centralTransfer,
  elapsedAngles,
  lunation,
  moonAngle,
  stopwatch,
  sweepAngles,
} from '../src/functions.ts'
import { architecture, centerSweep, complication, dimensions } from '../src/sizing.ts'
import { diameters, options, original, winding, hasRegister } from '../src/design.ts'
import type { Design } from '../src/design.ts'
import { driveState } from '../src/drive.ts'
import { buildCase } from '../src/watch/case.ts'
import { caseMaterials } from '../src/watch/surface.ts'
import { movement } from '../src/watch/caliber.ts'
import { counterX, dateX } from '../src/watch/modules.ts'
import { reach, reshape } from '../src/watch/outline.ts'
import { dialBlank } from '../src/watch/dial.ts'
import { buildHash, fromHash } from '../src/collection.ts'

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-6, String(actual) + ' should equal ' + String(expected))
}
void test('the sweep transfer spans the fourth and central arbors and preserves every beat', () => {
  const { driver, idler, output, pitch } = centralTransfer
  close((driver + idler * 2 + output) * pitch, -secondsY)
  for (let tick = 0; tick < 60 * beatsPerSecond; tick++) {
    const input = (-tau * tick) / (60 * beatsPerSecond)
    const angles = sweepAngles(input)
    close(angles.output, input)
    close(angles.driver * driver + angles.idler * idler, 0)
    close(angles.output * output + angles.idler * idler, 0)
  }
})

void test('the 24-hour hand and date roll over together at local midnight', () => {
  const before = new Date(2028, 1, 29, 23, 59, 59, 999)
  const lastBeat = motion(before)
  const midnight = motion(new Date(before.getTime() + 1))
  close(calendarAngle(lastBeat.day), (-tau * 28) / 31)
  close(lastBeat.hour24, -tau + tau / (86400 * beatsPerSecond))
  close(calendarAngle(midnight.day), 0)
  close(midnight.hour24, 0)
  for (let h = 0; h < 24; h++) {
    const time = motion(new Date(2028, 2, 1, h, 45, 30, 500))
    close(time.hour24, (-tau * (h * 3600 + 45 * 60 + 30.5)) / 86400)
    close(time.hour24 * 2, time.hour)
  }
})
void test('both moons cross the same aperture in successive synodic months', () => {
  const epoch = Date.UTC(2000, 0, 6, 18, 14)
  close(moonAngle(epoch), -Math.PI / 2)
  close(moonAngle(epoch + lunation * 0.5), 0)
  close(moonAngle(epoch + lunation * 1.5), Math.PI)
})

void test('chronograph keeps elapsed time independent of wall time, resumes and resets only when stopped', () => {
  const timer = stopwatch()
  timer.toggle(10)
  close(timer.seconds(110), 0)
  close(timer.seconds(180), 1 / 6)
  timer.reset()
  timer.toggle(30010)
  close(timer.seconds(100000), 30)
  timer.toggle(100000)
  timer.toggle(1870000)
  const elapsed = timer.seconds(2000000)
  close(elapsed, 1800)
  close(elapsedAngles(elapsed).minutes, -tau)
  close(elapsedAngles(elapsed).hours, -tau / 24)
  timer.reset()
  close(timer.seconds(2000000), 0)
})

void test('movement layers follow the chosen caliber in both directions without leaving a second rotor', () => {
  const root = new Group()
  const { arrange, layers, animate } = movement(root, caseMaterials())
  const models = Object.keys(options.caliber) as Design['caliber'][]
  for (const model of [...models, ...models.toReversed()]) {
    for (const spread of [0, 0.34, 1, 0.34, 0]) {
      arrange(model, spread)
      animate(
        motion(new Date(2026, 0, 12, 10, 20, 26)),
        driveState(winding(model), dimensions(model).pitch),
        false,
      )
      assert.equal(layers.microMass.visible, model === 'micro')
      assert.equal(layers.rotor.visible, winding(model) === 'rotor')
      assert.equal(layers.sweep.visible, centerSweep(model))
      assert.equal(layers.indication.visible, complication(model))
      if (layers.indication.visible) assert.ok(layers.indication.position.z <= layers.sweep.position.z)
    }
    close(root.position.z, 0)
    if (architecture(model) === 'calendar') {
      const { depth } = dimensions(model)
      root.updateMatrixWorld()
      const top = new Box3().setFromObject(layers.coverBolts, true).min.z
      const seat = new Box3().setFromObject(layers.cover, true).min.z
      const ring = new Box3()
      root.updateMatrixWorld()
      layers.indication.traverseVisible((o) => {
        if (o instanceof Mesh) ring.expandByObject(o, true)
      })
      assert.ok(Math.min(top, seat) > ring.max.z + 0.02 * depth)
      assert.ok(ring.min.z > (-backDepth + 0.33) * depth)
    }
  }
})

void test('dial apertures expose the calendar, moon, running seconds and both counter arbors only where needed', () => {
  const metal = caseMaterials().mirror
  for (const model of Object.keys(options.caliber) as Design['caliber'][]) {
    const dial = dialBlank(new Group(), metal, metal, model)
    dial.updateMatrixWorld()
    function open(x: number, y: number) {
      return !new Raycaster(new Vector3(x, y, 1), new Vector3(0, 0, -1)).intersectObject(dial).length
    }
    const adjust = reshape(dial.geometry, 16.65)
    const initial = dial.geometry.getAttribute('position').array.slice()
    for (const form of ['plaza', 'portico', 'gallery', 'oval', 'silkSquare', 'circle'] as const) {
      adjust(form)
      for (let i = 0; i < 32; i++) {
        const a = ((i + 0.5) * tau) / 32
        const edge = reach(form, a)
        for (const delta of [-0.36, 0.26]) {
          const r = edge + delta
          assert.equal(open(Math.cos(a) * r, Math.sin(a) * r), delta > 0)
        }
      }
      assert.equal(open(dateX, 0), architecture(model) === 'calendar')
      assert.equal(open(0, -6), architecture(model) === 'lunar')
      assert.equal(open(0, secondsY), hasRegister(model))
      for (const sign of [-1, 1]) assert.equal(open(counterX * sign, 0), model === 'chronograph')
    }
    assert.deepEqual(dial.geometry.getAttribute('position').array, initial)
  }
})

void test('a six o’clock date opens only the lower aperture across dial shapes', () => {
  const mat = caseMaterials().mirror
  for (const model of ['calendar', 'compactDate', 'petiteDate'] as const) {
    const dial = dialBlank(new Group(), mat, mat, model, true)
    dial.updateMatrixWorld()
    const adjust = reshape(dial.geometry, 16.65)
    for (const form of ['portico', 'gallery', 'plaza', 'oval', 'silkSquare', 'circle'] as const) {
      adjust(form)
      for (const [x, y, open] of [
        [dateX, 0, false],
        [0, -dateX, true],
        [1.16, -dateX, true],
        [0, -dateX - 1.32, false],
      ] as const) {
        const hits = new Raycaster(new Vector3(x, y, 1), new Vector3(0, 0, -1)).intersectObject(dial)
        assert.equal(hits.length === 0, open)
      }
    }
  }
})

void test('diameter changes fit all five outer case widths and return exactly to the original size', () => {
  const housing = new Group()
  const shell = buildCase(housing, caseMaterials())
  for (const size of ['classic', 'compact', 'slim', 'broad', 'large', 'slim', 'classic'] as const) {
    shell.fit(false, 'round', 'smooth', 'low', size)
    housing.updateMatrixWorld()
    const ray = new Raycaster(new Vector3(25, 0, -2), new Vector3(-1, 0, 0))
    const points = ray
      .intersectObjects(housing.children.filter((o) => o.visible))
      .filter((p) => p.object.parent?.visible)
    close(points[0]?.point.x ?? 0, diameters[size] / 2)
    close(shell.back.position.z, -backDepth)
  }
})

void test('custom marks are bounded, validated and retained in build links', () => {
  const saved = { ...original, stage: 'complete' as const, logo: 'af42'.repeat(256) }
  assert.deepEqual(fromHash(buildHash(saved)), saved)
  for (const value of ['0', 'f'.repeat(1025), 'G'.repeat(1024)])
    assert.equal(fromHash('#watch=1&logo=' + value), undefined)
})
