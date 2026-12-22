import assert from 'node:assert/strict'
import test from 'node:test'
import { Euler, Quaternion, Vector3 } from 'three'
import { alignUpright, turntable, twoFingerGesture } from '../src/orbit.ts'

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, String(actual) + ' vs ' + String(expected))
}

void test('closed drags preserve the chosen diagonal across the dial, edge and back', () => {
  for (const roll of [-Math.PI / 3, -0.38, 0, 0.97]) {
    for (let i = -16; i <= 16; i++) {
      const rotation = new Quaternion().setFromEuler(new Euler(-0.21, (Math.PI * i) / 8, roll, 'ZXY'))
      const start = rotation.clone()
      const orbit = turntable(rotation)
      for (let step = 0; step < 10; step++) {
        orbit.turn(0.81, 0)
        orbit.turn(0, 0.97)
        orbit.turn(-0.81, 0)
        orbit.turn(0, -0.97)
      }
      near(Math.abs(rotation.dot(start)), 1)
      near(orbit.roll(), roll)
    }
  }
})

void test('the watch stays upright at the tilt limits and the roll survives a flip', () => {
  const rotation = new Quaternion()
  const orbit = turntable(rotation)
  for (const direction of [-1, 1]) {
    orbit.turn(0, direction * Math.PI, direction * Math.PI)
    near(orbit.roll(), (direction * Math.PI) / 3)
    assert.ok(new Vector3(0, 1, 0).applyQuaternion(rotation).y > 0)
    rotation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI))
    orbit.turn(0.42, 0)
    near(orbit.roll(), (direction * Math.PI) / 3)
    near(alignUpright(direction * 0.03), 0)
    near(alignUpright(direction * 0.38), direction * 0.38)
  }
})

void test('a twist survives separate finger updates and the angle discontinuity at 180 degrees', () => {
  const pair = (angle: number) => {
    const x = 90 * Math.cos(angle)
    const y = 90 * Math.sin(angle)
    return [
      [-x, -y],
      [x, y],
    ] as const
  }
  for (const direction of [-1, 1]) {
    let positions = pair(3)
    const move = twoFingerGesture(...positions, 0)
    for (let i = 1; i <= 3; i++) {
      const [c, d] = pair(3 + direction * 0.32 * i)
      move(c, positions[1])
      const result = move(c, d)
      assert.equal(result?.kind, 'twist')
      near(result.roll, -direction * 0.32 * i)
      positions = [c, d]
    }
  }
})

void test('a quick pan or uneven pinch locks out unintended rotation until the next gesture', () => {
  const pan = twoFingerGesture([0, 0], [120, 0], 0)
  assert.equal(pan([0, 28], [120, 0]), undefined)
  assert.deepEqual(pan([0, 28], [120, 28]), { kind: 'move', x: 60, y: 0, dx: 0, dy: 28, zoom: 1 })
  const pinch = twoFingerGesture([0, 0], [120, 0], 0)
  assert.equal(pinch([2, 0], [119, 0]), undefined)
  const zoom = pinch([15, 1], [105, -1])
  assert.equal(zoom?.kind, 'move')
  near(zoom.zoom, Math.hypot(90, 2) / 120)
  assert.equal(pinch([25, 44], [88, -42])?.kind, 'move')
  assert.equal(twoFingerGesture([0, 0], [0, 0], 0)([0, 0], [0, 9])?.kind, 'move')
})
