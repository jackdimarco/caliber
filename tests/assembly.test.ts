import { centerSweep } from '../src/sizing.ts'
import { hasRegister } from '../src/design.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { duration, offsets, separation, handSeatTimes } from '../src/assembly.ts'
import type { Installation } from '../src/assembly.ts'
import { restore, original, sequence, fitted, migrate, options } from '../src/design.ts'
import type { Design, Part } from '../src/design.ts'
import { buildHash, fromHash } from '../src/collection.ts'
import { readLight, lighting, surfaces } from '../src/environment.ts'

void test('hands and dial are installed before casing and strapping', () => {
  assert.deepEqual(sequence, ['caliber', 'dial', 'hands', 'metal', 'strap', 'complete'])
  for (const [i, stage] of sequence.entries())
    for (const [j, step] of sequence.entries()) {
      if (step !== 'complete') assert.equal(fitted(stage, step), j <= i)
    }
  const hands = offsets('hands', 0.5)
  assert.equal(hands.hour, 0)
  assert.ok(hands.minute > 0 && hands.seconds > hands.minute)
  const casing = offsets('metal', 0.64)
  assert.equal(casing.shell, 0)
  assert.ok(casing.stem > 0 && casing.cover < 0)
  for (const part of Object.keys(duration) as Installation[]) {
    for (const n of Object.values(offsets(part, 1))) assert.ok(n === 0)
  }
  for (let frame = 0; frame <= 1000; frame++) {
    const hands = offsets('hands', frame / 1000)
    if (hands.minute < 11) assert.equal(hands.hour, 0)
    if (hands.seconds < 14) assert.equal(hands.minute, 0)
    const { cover, stem, shell } = offsets('metal', frame / 1000)
    if (shell > 0) assert.equal(stem, 12)
    if (cover + shell > -10.99) assert.equal(stem, 0)
  }
})
void test('case-first progress reopens at the dial and keeps the case choice', () => {
  const saved = { ...original, stage: 'metal', shape: 'lyre', metal: 'rose', strap: 'pine' }
  assert.deepEqual(migrate(JSON.stringify(saved)), { ...saved, stage: 'dial' })
  const done = { ...saved, stage: 'complete' }
  assert.deepEqual(migrate(JSON.stringify(done)), done)
})

void test('registers and GMT hands seat below the hour hand, with the center sweep last', () => {
  for (const model of Object.keys(options.caliber) as Design['caliber'][]) {
    const lower = hasRegister(model) || model === 'world'
    const sweep = centerSweep(model)
    const order = (['sub', 'hour', 'minute', 'seconds'] as const).filter(
      (k) => (k !== 'sub' || lower) && (k !== 'seconds' || sweep),
    )
    const times = handSeatTimes(model)
    assert.equal(times.length, order.length)
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000
      const gap = offsets('hands', t, model)
      const open = separation('hands', t, model)
      let below = 0
      for (const [index, key] of order.entries()) {
        assert.equal(gap[key] === 0, t >= (times[index] ?? 1), model + ' ' + key)
        assert.ok(gap[key] >= below)
        below = gap[key]
      }
      assert.ok(
        open.dial <= open.sub &&
          open.sub <= open.hour &&
          open.hour <= open.minute &&
          open.minute <= open.seconds,
      )
    }
  }
})
void test('watch links round-trip the parts and a signed dial without browser settings', () => {
  for (const part of Object.keys(options) as Part[]) {
    for (const choice of Object.keys(options[part])) {
      const design = { ...original, stage: 'complete' as const, [part]: choice, signature: 'A&B + #23' }
      assert.deepEqual(fromHash(buildHash(design)), restore(JSON.stringify(design)))
    }
  }
  for (const stage of sequence) {
    const design = { ...original, stage, dial: 'onyx' as const }
    assert.deepEqual(fromHash(buildHash(design)), design)
  }
  for (const raw of [
    '#',
    '#watch=1&stage=toString',
    '&watch=2',
    '#watch=1&caliber=bad',
    '#watch=1&dial=constructor',
    '#watch=1&signature=1234567890123456789',
  ]) {
    assert.equal(fromHash(raw), undefined)
  }
})
void test('a link with the retired orange stitching keeps the rest of its watch', () => {
  const design = { ...original, stage: 'complete' as const, strap: 'saddle' as const, seam: 'cream' as const }
  const link = buildHash(design).replace('seam=cream', 'seam=rust')
  assert.match(link, /seam=rust/)
  assert.deepEqual(fromHash(link), { ...design, seam: 'tone' })
})
void test('lighting restores a valid direction and retired backgrounds fall back to dark', () => {
  assert.deepEqual(surfaces, ['eclipse', 'linen', 'night'])
  for (const surface of surfaces) {
    const setting = { surface, angle: -75 }
    const profile = lighting(readLight(JSON.stringify(setting)))
    assert.equal(profile.radians, (-75 * Math.PI) / 180)
    assert.ok(profile.fill > 0 && profile.light > 0)
    assert.equal(profile.bounce.length, 3)
    assert.ok(profile.bounce.every((channel) => channel > 0 && Number.isFinite(channel)))
  }
  for (const raw of [
    null,
    '{',
    '{"surface":"toString","angle":30}',
    '{"surface":"linen","angle":-211}',
    '{"surface":"felt","angle":10}',
    '{"surface":"walnut","angle":0}',
  ])
    assert.deepEqual(readLight(raw), { surface: 'eclipse', angle: 0 })
})

void test('cumulative separation clears the stem first and maintains layer order at every slider position', () => {
  for (const step of sequence) {
    const seated = separation(step, 0)
    for (const v of Object.values(seated)) assert.ok(v === 0)
    let previous = seated
    for (let i = 1; i <= 1000; i++) {
      const gap = separation(step, i / 1000)
      assert.ok(Object.values(gap).every(Number.isFinite))
      assert.ok(gap.dial >= previous.dial)
      if (fitted(step, 'hands')) {
        assert.ok(gap.hour >= gap.dial)
        assert.ok(gap.minute >= gap.hour)
        assert.ok(gap.seconds >= gap.minute)
      }
      if (gap.shell > 0) {
        assert.equal(gap.stem, 12)
        assert.ok(gap.shell > gap.seconds)
        assert.ok(gap.cover + gap.shell < 0)
        if (fitted(step, 'strap')) assert.ok(gap.upper > 10)
      }
      assert.equal(gap.upper, gap.lower)
      assert.ok(gap.upper >= previous.upper)
      assert.ok(gap.shell >= previous.shell)
      previous = gap
    }
    assert.equal(previous.dial > 0, fitted(step, 'dial'))
    assert.equal(previous.hour > previous.dial, fitted(step, 'hands'))
    assert.equal(previous.shell > 0, fitted(step, 'metal'))
    assert.equal(previous.upper > 0, fitted(step, 'strap'))
  }
})
