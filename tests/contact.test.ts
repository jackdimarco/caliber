import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2 } from 'three'
import { balanceAmplitude, escapement, train, pivot, tau, motion, transmitted } from '../src/mechanics.ts'
import { bank, lockLine, rollerRadius, toothStep } from '../src/escapement.ts'
import { forkHorns } from '../src/watch/train.ts'
import { escapeOutline, gearOutline } from '../src/watch/gearing.ts'

function gapToEdge(p: Vector2, a: Vector2, b: Vector2) {
  const x = b.x - a.x,
    y = b.y - a.y
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)))
  return Math.hypot(p.x - a.x - u * x, p.y - a.y - u * y)
}

function orientation(a: Vector2, b: Vector2, c: Vector2) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

function gap(a: Vector2[], b: Vector2[], bound: number) {
  let dist = bound
  for (const [j, v] of a.entries()) {
    const u = a[j - 1]
    if (!u) continue
    for (let k = 1; k < b.length; k++) {
      const w = b[k - 1],
        z = b[k]
      if (
        !w ||
        !z ||
        Math.max(u.y, v.y) + dist < Math.min(w.y, z.y) ||
        Math.min(u.y, v.y) - dist > Math.max(w.y, z.y) ||
        Math.max(u.x, v.x) + dist < Math.min(w.x, z.x) ||
        Math.min(u.x, v.x) - dist > Math.max(w.x, z.x)
      )
        continue
      if (orientation(u, v, w) * orientation(u, v, z) < 0 && orientation(w, z, u) * orientation(w, z, v) < 0)
        return -1
      dist = Math.min(dist, gapToEdge(u, w, z), gapToEdge(v, w, z), gapToEdge(w, u, v), gapToEdge(z, u, v))
    }
  }
  return dist
}

const origin = new Vector2()
void test('the roller jewel enters the slot, clears both horns and exits on both swings', () => {
  const points = forkHorns().getPoints(40)
  const span = Math.hypot(pivot.balance[0] - pivot.lever[0], pivot.balance[1] - pivot.lever[1])
  const close = [false, false]
  for (let i = 0; i < 4000; i++) {
    const { lever, balance, phase, side } = escapement.at(i / 2000)
    const center = new Vector2(
      rollerRadius * Math.sin(balance),
      span - rollerRadius * Math.cos(balance),
    ).rotateAround(origin, -lever)
    let clearance = Infinity
    for (const [j, v] of points.entries()) {
      const u = points[j - 1]
      if (u) clearance = Math.min(clearance, gapToEdge(center, u, v) - 0.151)
    }
    assert.ok(clearance > 0.0019)
    if (phase === 'impulse' && clearance < 0.0021) close[side === 1 ? 0 : 1] = true
  }
  assert.deepEqual(close, [true, true])
})
void test('both pallet faces unlock, transmit impulse and release with clearance to adjacent teeth', () => {
  const [x, y] = pivot.lever
  const d = Math.hypot(x - pivot.escape[0], y - pivot.escape[1])
  const span = Math.hypot(x - pivot.balance[0], y - pivot.balance[1])
  const teeth = escapeOutline().getPoints()
  const arc = Math.asin(escapement.lift / balanceAmplitude) / Math.PI
  for (const side of [1, -1] as const) {
    const stone = escapement.stone(side).map(([x, y]) => new Vector2(x, y))
    const first = stone[0]
    assert.ok(first)
    stone.push(first)
    const reached = new Set<string>()
    for (let step = 0; step < 2; step++) {
      let previous = 0
      for (let n = 0; n <= 200; n++) {
        const frame = escapement.at(step + 1 - arc * 2.15 * (1 - n / 201))
        const wheel = teeth.map((p) =>
          p
            .clone()
            .rotateAround(origin, lockLine - step * toothStep - frame.advance)
            .sub(new Vector2(0, d))
            .rotateAround(origin, -frame.lever),
        )
        const distance = gap(stone, wheel, 0.1)
        assert.ok(distance > 0, JSON.stringify({ side, step, n, distance, phase: frame.phase }))
        if (frame.side !== side) continue
        reached.add(frame.phase)
        assert.ok(Math.abs(frame.lever) <= bank + 1e-8)
        if (frame.phase !== 'drop') assert.ok(distance < 0.0006, JSON.stringify({ side, step, n, distance }))
        if (frame.phase === 'unlock') assert.ok(frame.advance < previous)
        if (frame.phase === 'impulse' || frame.phase === 'drop') assert.ok(frame.advance > previous)
        previous = frame.advance
        if (frame.phase !== 'lock') {
          const jewel = new Vector2(
            rollerRadius * Math.sin(frame.balance),
            span - rollerRadius * Math.cos(frame.balance),
          ).rotateAround(origin, -frame.lever)
          assert.ok(Math.abs(jewel.x) < 1e-8)
        }
      }
    }
    assert.deepEqual([...reached], ['lock', 'unlock', 'impulse', 'drop'])
  }
})

void test('the driven flanks clear each other by under three microns throughout a tooth cycle', () => {
  for (const m of train) {
    const mod = (2 * m.wheelRadius) / m.wheel
    const gear = gearOutline(m.wheel, m.wheelRadius).getPoints()
    const pinion = gearOutline(m.pinion, m.pinionRadius).getPoints()
    const separation = m.wheelRadius + m.pinionRadius
    const border = m.wheelRadius - 1.32 * mod
    for (let sample = 0; sample <= 96; sample++) {
      const drive = (tau * sample) / 96
      const driver = gear.map((p) => p.clone().rotateAround(origin, drive / m.wheel))
      const axle = pinion.map((p) =>
        p
          .clone()
          .rotateAround(origin, Math.PI + (Math.PI - drive) / m.pinion + m.loadOffset)
          .add(new Vector2(separation, 0)),
      )
      let min = 0.1
      for (let i = 1; i < driver.length; i++) {
        const a = driver[i - 1],
          b = driver[i]
        if (a && b && Math.max(a.x, b.x) > border) min = gap([a, b], axle, min)
      }
      assert.ok(min > 0.0001 && min < 0.003, JSON.stringify({ wheel: m.wheel, sample, min }))
    }
  }
})

void test('the actual beat carries recoil through the train then locks without time drift', () => {
  const date = new Date(2026, 0, 1)
  for (let n = 0; n < 1000; n++) {
    date.setMilliseconds(n)
    const clock = motion(date)
    const t = transmitted(clock)
    assert.ok(Math.abs(t.escape - (clock.escape - clock.impulse)) < 1e-8)
    assert.ok(Math.abs(t.hour * 12 - t.minute) < 1e-8)
    assert.ok(Math.abs(t.second + t.fourth) < 1e-8)
    for (const mesh of train)
      assert.ok(Math.abs(t[mesh.driver] * mesh.wheel + t[mesh.driven] * mesh.pinion) < 1e-8)
  }
})
