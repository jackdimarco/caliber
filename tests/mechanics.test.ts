import { test } from 'node:test'
import assert from 'node:assert/strict'
import { motion, beatsPerSecond, escapeTeeth, pivot, secondsY, tau, train } from '../src/mechanics.ts'
import { compatible, options, original, restore } from '../src/design.ts'
import type { Part } from '../src/design.ts'

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${String(actual)} vs ${String(expected)}`)
}

function sample(hours: number, minutes = 0, seconds = 0, ms = 0) {
  return motion(new Date(2026, 0, 15, hours, minutes, seconds, ms))
}

void test('local civil time, noon and rollover', () => {
  const at = sample(3, 15, 30)
  close(at.hour, (-tau * (3 + 15.5 / 60)) / 12)
  close(at.minute, -tau * (3 + 15.5 / 60))
  close(at.second, (-tau * (3 * 3600 + 15 * 60 + 30)) / 60)
  close(sample(12).hour, -tau)
  close(sample(0).hour, 0)
  close(sample(23, 59, 59, 999).second - tau / (beatsPerSecond * 60), -1440 * tau)
})

void test('train turns in alternating directions with a half tooth per beat', () => {
  const hour = sample(1)
  close(hour.barrel, -tau / 8)
  close(hour.center, tau)
  close(hour.third, -tau * 8)
  close(hour.fourth, tau * 60)
  close(hour.escape, (-tau * 3600 * beatsPerSecond) / (2 * escapeTeeth))
  close(sample(0, 0, 0, 166).escape, 0)
  close(sample(0, 0, 0, 167).escape, -Math.PI / escapeTeeth)
  close(sample(0, 0, 0, 250).balance, -sample(0, 0, 0, 750).balance)
})

void test('pitch circles meet and tooth phases stay interlocked across a day', () => {
  for (const mesh of train) {
    const [x, y] = pivot[mesh.driver]
    const [u, v] = pivot[mesh.driven]
    const line = Math.atan2(v - y, u - x)
    close(Math.hypot(x - u, y - v), mesh.wheelRadius + mesh.pinionRadius)
    close(mesh.wheelRadius / mesh.wheel, mesh.pinionRadius / mesh.pinion)
    for (let h = 0; h < 24; h++) {
      const t = sample(h, 37, 16, 570)
      const a = mesh.wheel * (mesh.wheelPhase + t[mesh.driver] - line)
      const b = mesh.pinion * (mesh.pinionPhase + t[mesh.driven] - line - Math.PI)
      close(a + b, Math.PI)
    }
  }
  assert.deepEqual(pivot.fourth, [0, secondsY])
})

void test('a retired option resets alone and leaves a build whose parts still suit each other', () => {
  const build = {
    ...original,
    stage: 'complete' as const,
    caliber: 'automatic' as const,
    dial: 'salmon' as const,
    metal: 'rose' as const,
    handMetal: 'ink' as const,
  }
  for (const part of Object.keys(options) as Part[]) {
    const restored = restore(JSON.stringify({ ...build, [part]: 'retired' }))
    assert.equal(restored[part], original[part])
    for (const other of Object.keys(options) as Part[]) {
      assert.ok(compatible(restored, other, restored[other]), part + ' left ' + other)
      if (other !== part && !(part === 'dial' && other === 'handMetal'))
        assert.equal(restored[other], build[other])
    }
  }
})

void test('storage rejects malformed, unknown and inherited choices', () => {
  for (const invalid of [null, '{', 'false', '{"dial":"other"}']) {
    assert.deepEqual(restore(invalid), original)
  }
  const design = { ...original, metal: 'rose', strap: 'saddle' }
  assert.deepEqual(restore(JSON.stringify(design)), design)
  assert.deepEqual(restore(JSON.stringify({ ...design, dial: 'toString' })), design)
})
