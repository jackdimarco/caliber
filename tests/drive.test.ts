import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  crownAxis,
  crownRadius,
  driveState,
  oscillate,
  ratchetRadius,
  rotateRotor,
  rotorRatio,
  windingAngles,
} from '../src/drive.ts'
import { motion, tau, pivot } from '../src/mechanics.ts'
import { restore, original } from '../src/design.ts'
import { dimensions } from '../src/sizing.ts'

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-8)
}

void test('rotor reversals alternate the engaged wheel and preserve arbor direction', () => {
  const d = driveState()
  for (const movement of [tau / 4, -tau / 2, tau / 4]) {
    const previous = windingAngles(d)
    rotateRotor(d, movement)
    const next = windingAngles(d)
    near(next.input - previous.input, Math.sign(movement) * (next.wheels - previous.wheels))
    assert.ok(next.arbor < previous.arbor)
  }
  near(d.rotor, 0)
  near(d.travel, tau)
  const gears = windingAngles(d)
  near(gears.arbor, -tau * rotorRatio)
  near(gears.arbor * 72, -gears.intermediate * 10)
  near(gears.intermediate * 74, -gears.wheels * 10)
  near(gears.arbor * 68, -gears.crown * 32)
  near(
    Math.hypot(crownAxis[0] - pivot.barrel[0], crownAxis[1] - pivot.barrel[1]),
    crownRadius + ratchetRadius,
  )
})

void test('tilt settles under damping independent of display cadence', () => {
  for (const [mode, model] of [
    ['rotor', 'sweep'],
    ['micro', 'micro'],
    ['rotor', 'compactAuto'],
    ['rotor', 'petiteAuto'],
  ] as const) {
    const { pitch } = dimensions(model)
    const d = driveState(mode, pitch)
    const other = driveState(mode, pitch)
    for (let n = 0; n < 480; n++) {
      oscillate(d, 1 / 60, 1, 0)
      oscillate(other, 1 / 120, 1, 0)
      oscillate(other, 1 / 120, 1, 0)
    }
    near(d.rotor, other.rotor)
    near(d.travel, other.travel)
    assert.ok(Math.abs(d.rotor - tau / 4) < 0.001)
    near(d.velocity, 0)
  }
})

void test('motion works reduce minute rotation twelvefold', () => {
  for (let h = 0; h < 24; h++) {
    const moved = motion(new Date(2026, 0, 1, h, 58, 12))
    near(moved.minute * 12, -moved.minuteWheel * 36)
    near(moved.minuteWheel * 36, -moved.settingWheel * 20)
    near(moved.hour * 40, -moved.minuteWheel * 10)
    near(moved.hour * 12, moved.minute)
  }
})

void test('existing three-finish builds open assembled and invalid extensions fall back to their defaults', () => {
  const legacy = { dial: 'forest', metal: 'rose', strap: 'pine' }
  assert.deepEqual(restore(JSON.stringify(legacy)), { ...original, ...legacy, stage: 'complete' })
  for (const invalid of [
    { hands: 'toString' },
    { caliber: ['automatic'] },
    { stage: 0 },
    { shape: 'square' },
    { indices: 'constructor' },
    { bezel: ['fluted'] },
    { bridge: null },
    { band: 'unknown' },
    { signature: 'x'.repeat(19) },
  ]) {
    assert.deepEqual(restore(JSON.stringify({ ...legacy, ...invalid })), {
      ...original,
      ...legacy,
      stage: 'complete',
    })
  }
})
