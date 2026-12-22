import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Group, Raycaster, Vector3 } from 'three'
import { driveState, rotateRotor, windingAngles } from '../src/drive.ts'
import { motion, pivot, tau } from '../src/mechanics.ts'
import { barrel } from '../src/watch/barrel.ts'
import { movement } from '../src/watch/caliber.ts'
import { fastener, screwMotion } from '../src/watch/fastener.ts'
import { assembly } from '../src/watch/layers.ts'
import { caseMaterials } from '../src/watch/surface.ts'

void test('the mainspring stays anchored and clear of adjacent turns throughout the clock and winding range', () => {
  const { layers } = assembly(new Group())
  const { spring, drum, lid, arbor, tail, anchor, bridle, update } = barrel(layers)
  assert.equal(anchor.parent, drum)
  assert.equal(bridle.parent, tail)
  assert.equal(tail.parent, layers.spring)
  const positions = spring.geometry.getAttribute('position')
  const lengths: number[] = []
  const segments = positions.count / 8 - 1
  const edge = (i: number) => new Vector3().fromBufferAttribute(positions, i)
  const center = (i: number) => edge(i * 8).lerp(edge(i * 8 + 1), 0.5)
  for (let i = 0; i <= 48; i++) {
    const drumAngle = (-tau * 3 * i) / 48
    for (const wind of [0, -1.53 * tau, -8 * tau]) {
      const automatic = wind !== 0
      update(drumAngle, wind, automatic)
      assert.equal(lid.rotation.z, drum.rotation.z)
      assert.equal(arbor.rotation.z, wind)
      assert.equal(bridle.visible, automatic)
      assert.equal(anchor.visible, !automatic)
      const relative = tail.rotation.z - spring.rotation.z
      assert.ok(Math.abs(relative - Math.min(tau, drumAngle - wind)) < 1e-8)
      assert.ok(Math.abs(center(0).y) < 1e-7)
      assert.ok(center(segments).angleTo(new Vector3(Math.cos(relative), Math.sin(relative), 0)) < 1e-5)
      const radii: number[] = []
      let last = center(0)
      let length = 0
      const thickness = edge(0).distanceTo(edge(1))
      const step = Math.floor(segments / (18 + relative / tau))
      for (let j = 0; j <= segments; j++) {
        const here = center(j)
        const radius = here.length()
        const previous = radii[j - step]
        if (previous !== undefined) assert.ok(radius - previous > thickness + 0.035)
        radii.push(radius)
        length += last.distanceTo(here)
        last = here
      }
      lengths.push(length)
    }
  }
  assert.ok(Math.max(...lengths) / Math.min(...lengths) < 1.001)
})

void test('the spring fits between the drum floor and lid and the key clears the lid as it lifts', () => {
  const root = new Group()
  const { layers } = assembly(root)
  const { drum, lid, spring, arbor } = barrel(layers)
  root.updateMatrixWorld()
  const bounds = new Box3().setFromObject(spring, true)
  const [x, y] = pivot.barrel
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (let j = 0; j < 32; j++) {
    const angle = (tau * j) / 32
    const at = (r: number) => ray.ray.origin.set(x + r * Math.cos(angle), y + r * Math.sin(angle), 1)
    for (const radius of [1.1, 3, 5.9]) {
      at(radius)
      const base = ray.intersectObject(drum)[0]
      const cap = ray.intersectObject(lid).at(-1)
      assert.ok(base && base.point.z < bounds.min.z - 0.015)
      assert.ok(cap && cap.point.z > bounds.max.z + 0.03)
    }
    at(0.526)
    assert.equal(ray.intersectObject(lid).length, 0)
    at(0.658)
    assert.ok(ray.intersectObject(lid).length)
    at(0.302)
    const tap = ray.intersectObject(arbor)[0]
    assert.ok(tap && tap.point.z < -2.865)
  }
})

void test('the rotor drives the arbor and matching ratchet socket while the drum follows the going train', () => {
  const root = new Group()
  const { layers, arrange, animate } = movement(root, caseMaterials())
  const time = motion(new Date(2026, 2, 2, 10, 33, 21))
  const drive = driveState()
  const [x, y] = pivot.barrel
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, 1))
  for (const kind of ['automatic', 'micro'] as const) {
    arrange(kind, 0)
    for (const travel of [0.02, 2.17, -1.45, 4.78, -29.2]) {
      rotateRotor(drive, travel)
      const { arbor } = windingAngles(drive)
      animate(time, drive, false)
      root.updateMatrixWorld()
      assert.equal(layers.arbor.children[0]?.rotation.z, arbor)
      assert.equal(layers.drum.children[0]?.rotation.z, time.barrel)
      for (let j = 0; j < 4; j++) {
        const hit = (a: number) => {
          ray.ray.origin.set(x + 0.455 * Math.cos(a), y + 0.455 * Math.sin(a), -2)
          return ray.intersectObject(layers.winding)[0]?.point.z ?? 0
        }
        const angle = arbor + (j * tau) / 4
        assert.ok(hit(angle) < -0.97)
        assert.ok(hit(angle + tau / 8) > -0.8)
      }
    }
  }
})

void test('screws unwind at thread pitch before the bridges lift and re-seat without drift', () => {
  const root = new Group()
  const { layers, arrange } = assembly(root)
  const screw = fastener(layers.bridges, layers.screws, 0, 0, 0, 0.8)
  const turn = screwMotion(root)
  const body = screw.children[0]
  assert.ok(body)
  for (const progress of [0, 0.03, 0.07, 0.14, 0.3, 1, 0.1, 0]) {
    arrange('manual', progress)
    turn()
    const lift = layers.screws.position.z - layers.bridges.position.z
    if (progress <= 0.14) assert.equal(layers.bridges.position.z, 0)
    if (progress >= 0.3) assert.ok(lift > 1.933 * 0.8)
    assert.ok(Math.abs(body.rotation.z / tau - Math.min(10, lift / (0.145 * 0.8))) < 1e-7)
  }
  assert.equal(body.rotation.z, 0)
})
