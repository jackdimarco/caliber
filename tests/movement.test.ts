import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  driveState,
  turnCrown,
  windingAngles,
  rotateRotor,
  manualRatio,
  rotorRatio,
  reduction,
  ratchetLift,
} from '../src/drive.ts'
import { motion, tau, plateDepth } from '../src/mechanics.ts'
import { dailyIndex, elapsedAngles, gmtTransfer, lunation, moonAngle, stopwatch } from '../src/functions.ts'
import { plungerFit } from '../src/watch/pushers.ts'
import { Group, Mesh, Vector3, Raycaster } from 'three'
import { movement } from '../src/watch/caliber.ts'
import { caseMaterials } from '../src/watch/surface.ts'

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-7, JSON.stringify({ a, b }))
}

void test('the crown winds through the face wheel and takes up the clutch after a return stroke', () => {
  const d = driveState('manual')
  const drum = -tau
  turnCrown(d, tau, drum)
  const moved = windingAngles(d)
  near(moved.arbor, -tau * manualRatio)
  near(moved.pinion, tau)
  near(moved.stem, tau)
  near(moved.crown * 30, moved.stem * 8)
  turnCrown(d, -tau / 16, drum)
  near(windingAngles(d).arbor, moved.arbor)
  assert.ok(windingAngles(d).clutch > 0)
  turnCrown(d, tau / 32, drum)
  near(windingAngles(d).arbor, moved.arbor)
  turnCrown(d, (3 * tau) / 32, drum)
  near(windingAngles(d).arbor, (moved.arbor * 17) / 16)
  turnCrown(d, tau * 99, drum)
  const stop = windingAngles(d)
  near(stop.arbor, drum - tau)
  turnCrown(d, tau, drum)
  near(windingAngles(d).stem, stop.stem)
  near(windingAngles(d, 0).arbor, -tau)
  rotateRotor(d, 1)
  near(windingAngles(d).arbor, stop.arbor)
})

void test('micro-rotor freewheels on the return while the central pair rectifies both strokes', () => {
  const wheel = driveState('micro'),
    rotor = driveState('rotor')
  let travel = 0,
    forward = 0
  for (let i = 1; i <= 400; i++) {
    const angle = Math.sin(i * 47.181) * 4
    rotateRotor(wheel, angle)
    rotateRotor(rotor, angle)
    travel += Math.abs(angle)
    forward += Math.max(0, -angle)
    near(windingAngles(wheel).arbor, -forward * reduction)
    near(windingAngles(wheel).wheels, -forward)
    near(windingAngles(rotor).arbor, -travel * rotorRatio)
    const lift = ratchetLift(angle, 24)
    assert.ok(lift >= 0 && lift <= 1)
    near(lift, ratchetLift(angle + tau / 24, 24))
  }
  for (const state of [wheel, rotor]) {
    const rest = state.rotor
    turnCrown(state, tau, -1)
    near(state.rotor, rest)
  }
})

void test('calendar and lunar jumpers seat daily across short months and a leap year', () => {
  let skipped = 0
  const days = 3653
  for (let day = 1; day <= days; day++) {
    const noon = Date.UTC(2027, 0, day, 12)
    const before = dailyIndex(motion(new Date(2027, 0, day, 23, 59, 59, 400)))
    const middle = dailyIndex(motion(new Date(2027, 0, day, 23, 59, 59, 810)))
    const after = dailyIndex(motion(new Date(2027, 0, day + 1)))
    near(before.snap, 0)
    near(middle.snap, 0.5)
    near(middle.dateJumper, 1)
    near(after.dateJumper, 0)
    near(before.date - middle.date, tau / 62)
    near(after.date, (-tau * (new Date(2027, 0, day + 1).getDate() - 1)) / 31)
    const diff = after.lunar - before.lunar
    const step = Math.atan2(Math.sin(diff), Math.cos(diff))
    if (Math.abs(step) < 1e-6) skipped++
    else near(step, tau / 59)
    assert.ok(Math.abs(before.lunar - moonAngle(noon)) <= tau / 118 + 1e-6)
  }
  const expected = days * (1 - (29.5 * 86400000) / lunation)
  assert.ok(Math.abs(skipped - expected) < 1)
})

void test('the GMT reduction reverses twice and turns once per civil day', () => {
  for (let h = 0; h < 24; h++) {
    const time = motion(new Date(2026, 10, 4, h, 32, 41))
    const gear = gmtTransfer(time.hour)
    near(gear.intermediate * 40, -time.hour * 20)
    near(gear.output, time.hour24)
  }
})

void test('column wheel indexes forward on each toggle and hammers home all three counters together', () => {
  const t = stopwatch()
  for (let n = 0; n < 4; n++) {
    const start = n * 500000
    t.toggle(start)
    assert.ok(t.actuating(start))
    near(t.mechanism(start).stroke, 0)
    near(t.mechanism(start + 116).stroke, 1)
    near(t.mechanism(start + 116, true).stroke, 0)
    assert.ok(!t.actuating(start + 232))
    near(t.mechanism(start + 110).selector, ((2 * n + 1) * tau) / 12)
    t.reset(start + 200)
    assert.ok(t.running())
    t.toggle(start + 185200)
    const held = t.mechanism(start + 185401)
    near(held.selector, ((n + 1) * tau) / 6)
    const angle = elapsedAngles(t.seconds(start + 185401))
    for (const hand of ['seconds', 'minutes', 'hours'] as const) near(held[hand], angle[hand])
    const reset = start + 185600
    t.reset(reset)
    assert.ok(t.actuating(reset))
    near(t.mechanism(reset + 138).hammer, 1)
    near(t.mechanism(reset + 138).stroke, 0)
    assert.ok(!t.actuating(reset + 230))
    const mid = t.mechanism(reset + 77)
    assert.ok(mid.hammer > 0 && mid.hammer < 1)
    for (const hand of ['seconds', 'minutes', 'hours'] as const) {
      assert.ok(Math.abs(mid[hand]) > 0)
      near(t.mechanism(reset + 150)[hand], 0)
      near(t.mechanism(reset, true)[hand], 0)
    }
    near(t.mechanism(reset + 240).hammer, 0)
  }
})

void test('the center seconds shaft clears the hollow arbor and the spacer supports the dial', () => {
  const root = new Group()
  const { arrange, layers, animate, knob } = movement(root, caseMaterials())
  const d = driveState('rotor')
  const time = motion(new Date(2026, 0, 12, 10, 9, 38))
  turnCrown(d, 0.833, time.barrel)
  arrange('calendar', 0)
  animate(time, d, false)
  root.updateMatrixWorld()
  near(knob.rotation.z, 0.833)
  const ray = new Raycaster(new Vector3(0.081, 0, -9), new Vector3(0, 0, 1))
  assert.equal(ray.intersectObject(layers.center).length, 0)
  assert.equal(ray.intersectObject(layers.cannon).length, 0)
  assert.ok(ray.intersectObject(layers.sweepClutch).length)
  ray.ray.origin.x = 0.122
  assert.ok(ray.intersectObject(layers.center).length)
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36
    ray.ray.origin.set(16.6 * Math.cos(a), 16.6 * Math.sin(a), -9)
    const hit = ray.intersectObject(layers.spacer)[0]
    assert.ok(hit)
    near(hit.point.z, -4.12 - 1.867)
  }
})

void test('optional mechanisms are built once and only the selected deck stays visible', () => {
  const { layers, arrange } = movement(new Group(), caseMaterials())
  const deck = layers.mechanism
  assert.equal(deck.children.length, 0)
  assert.equal(layers.microMass.children.length, 0)
  arrange('calendar', 0.7)
  const date = deck.children[0]
  assert.ok(date?.visible)
  arrange('chronograph', 0.7)
  const chrono = deck.children[1]
  assert.ok(chrono?.visible)
  assert.equal(date.visible, false)
  arrange('micro', 0)
  const mass = layers.microMass.children[0]
  assert.ok(mass)
  assert.equal(chrono.visible, false)
  for (const kind of ['compactDate', 'petiteDate', 'calendar'] as const) {
    arrange(kind, 0.4)
    assert.equal(deck.children.length, 2)
    assert.deepEqual(
      deck.children.filter((part) => part.visible),
      [date],
    )
  }
  arrange('micro', 0.3)
  assert.equal(layers.microMass.children[0], mass)
  assert.ok(deck.children.every((part) => !part.visible))
})

void test('both pusher stems clear the dial seat only when the chronograph is fitted', () => {
  const root = new Group()
  const { arrange, layers } = movement(root, caseMaterials())
  const ray = new Raycaster(new Vector3(), new Vector3(1, 0, 0), 0, 20 - plungerFit.x + plungerFit.travel)
  for (const kind of ['calendar', 'chronograph', 'manual', 'chronograph'] as const) {
    arrange(kind, 0)
    root.updateMatrixWorld()
    for (const sign of [1, -1])
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12
        ray.ray.origin.set(
          -20,
          sign * plungerFit.y + Math.sin(a) * plungerFit.radius,
          -plateDepth - plungerFit.height + Math.cos(a) * plungerFit.radius,
        )
        let hits = 0
        layers.spacer.traverseVisible((part) => {
          if (part instanceof Mesh) hits += ray.intersectObject(part, false).length
        })
        assert.equal(hits === 0, kind === 'chronograph', JSON.stringify({ kind, sign, i, hits }))
      }
  }
})
