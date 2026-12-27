import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3, DoubleSide } from 'three'
import { barMarker, cutIndex, roundMarker, triangleMarker } from '../src/watch/markers.ts'
import { moonRelief } from '../src/watch/moon.ts'
import { centralHands, fittedHand, hand, handLengths } from '../src/watch/hands.ts'
import { hourHeight, minuteHeight, dialHeight } from '../src/mechanics.ts'
import { fastener } from '../src/watch/fastener.ts'
import { appliedMark } from '../src/watch/geometry.ts'
import { linkGeometry } from '../src/watch/link.ts'
import { alloys, brassTint, caseMaterials, rotorMetal, screwMetal, striped } from '../src/watch/surface.ts'
import { options, original, type Design } from '../src/design.ts'
import { reflectedFinish } from '../src/watch/occlusion.ts'
import { fillet } from '../src/watch/edge.ts'
import { chapterEdge } from '../src/watch/chapter.ts'
import { offset } from '../src/watch/outline.ts'

void test('the raised minute dots and turned lip follow the dial when changing shapes and tracks', () => {
  const root = new Group()
  const fit = chapterEdge(root, new MeshBasicMaterial({ side: DoubleSide }))
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  const visible = () => root.children.filter((part) => part.visible)
  for (const form of ['circle', 'plaza', 'portico', 'gallery', 'circle'] as const) {
    fit(form, 'beads')
    root.updateMatrixWorld()
    const pieces = visible()
    for (let minute = 0; minute < 60; minute++) {
      const a = (Math.PI * minute) / 30
      const heightAt = (radius: number) => {
        const r = radius + offset(form, a)
        ray.ray.origin.set(Math.sin(a) * r, Math.cos(a) * r, 1)
        return ray.intersectObjects(pieces)[0]?.point.z ?? 0
      }
      const height = heightAt(15.68)
      assert.ok(minute % 5 === 0 ? height > 0.15 && height < 0.18 : height > 0.07 && height < 0.1)
      assert.equal(heightAt(16.1), 0)
      assert.ok(heightAt(16.54) > 0.12)
    }
    fit(form, 'fine')
    assert.equal(visible().length, 1)
    fit(form, 'clear')
    assert.equal(visible().length, 0)
  }
})

void test('the dial, crown and clasp share a flat sawtooth star with an open diamond', () => {
  const metal = new MeshBasicMaterial({ side: DoubleSide })
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const [radius, height] of [
    [1.066, 0.157],
    [0.976, 0.135],
    [1.87, 0.163],
  ] as const) {
    const star = appliedMark(new Group(), metal, radius, height)
    for (const signX of [-1, 1]) {
      for (const signY of [-1, 1]) {
        const exposed = (x: number, y: number) => {
          ray.ray.origin.set(radius * x * signX, radius * y * signY, 1)
          return ray.intersectObject(star).length > 0
        }
        assert.ok(exposed(0.38, 0.92) && exposed(0.92, 0.38))
        assert.ok(!exposed(0.41, 0.92) && !exposed(0.92, 0.41))
        assert.ok(!exposed(0.22, 0.84) && !exposed(0.84, 0.22) && !exposed(0.54, 0.54))
        assert.ok(!exposed(0.19, 0.19) && !exposed(0.38, 0.01) && !exposed(0.01, 0.38))
        assert.ok(exposed(0.21, 0.21) && exposed(0.05, 0.41) && exposed(0.41, 0.05))
      }
    }
    const positions = star.geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      const z = positions.getZ(i)
      assert.ok(Math.abs(z) < 1e-6 || Math.abs(z - height) < 1e-6)
    }
    star.geometry.computeBoundingBox()
    assert.ok(Math.abs((star.geometry.boundingBox?.max.z ?? 0) - height) < 1e-6)
  }
})

void test('link faces meet polished shoulders on a closed mesh with rounded crowns', () => {
  const metal = new MeshBasicMaterial({ side: DoubleSide })
  for (const [width, pitch, profile] of [
    [8.48, 5.92, 'barrel'],
    [1.324, 4.83, 'rail'],
    [2.26, 3.75, 'bead'],
    [2.357, 2.552, 'cushion'],
    [17.3, 14, 'cover'],
  ] as const) {
    const geo = linkGeometry(width, pitch, profile)
    const normals = geo.getAttribute('normal')
    const vertices = geo.getAttribute('position')
    assert.equal(vertices.count, normals.count)
    for (let i = 0; i < vertices.count; i++) {
      assert.ok(Math.abs(new Vector3().fromBufferAttribute(normals, i).length() - 1) < 1e-6)
      assert.ok(Math.abs(vertices.getX(i)) < width / 2 && Math.abs(vertices.getY(i)) < pitch / 2)
    }
    const indices = geo.getIndex()
    assert.ok(indices)
    const edges = new Map<number, number>()
    for (let i = 0; i < indices.count; i++) {
      const a = indices.getX(i),
        b = indices.getX(i % 3 === 2 ? i - 2 : i + 1)
      const edge = Math.min(a, b) * vertices.count + Math.max(a, b)
      edges.set(edge, (edges.get(edge) ?? 0) + 1)
    }
    for (const count of edges.values()) assert.equal(count, 2)
    assert.equal(geo.groups.length, 2)
    assert.equal(
      geo.groups.reduce((n, g) => n + g.count, 0),
      indices.count,
    )
    const link = new Mesh(geo, [metal, metal])
    const height = (x: number) =>
      new Raycaster(new Vector3(x, 0.03, 4), new Vector3(0, 0, -1)).intersectObject(link)[0]?.point.z ??
      -Infinity
    assert.ok(height(0) > height(width * 0.19) && height(width * 0.19) > height(width * 0.33))
    geo.dispose()
  }
})

void test('finishing rounds just the corner and retains the adjoining flats', () => {
  const { section, faces } = fillet(
    [
      [0, 0],
      [1, 0],
      [1, 1],
    ],
    0.08,
  )
  assert.deepEqual(section[0], [0, 0])
  assert.deepEqual(section.at(-1), [1, 1])
  assert.deepEqual(faces.slice(0, -1), [0, -1, -1, -1, 1])
  for (const [x, z] of section.slice(1, -1)) {
    assert.ok(x >= 0.92 && x <= 1 && z >= 0 && z <= 0.08)
    assert.ok(x < 1 || z > 0)
  }
})

void test('the reflection pass uses each face group and the current alloy', () => {
  const finishes = caseMaterials()
  const link = new Mesh(linkGeometry(5.76, 5.92, 'shoulder'), [finishes.linear, finishes.accent])
  const [face, edge] = link.geometry.groups
  finishes.change({ ...original, metal: 'steel', accent: 'sun' })
  const base = reflectedFinish(link, face),
    shoulder = reflectedFinish(link, edge)
  assert.ok(base && shoulder)
  assert.ok(base.z > base.x)
  assert.deepEqual(shoulder.toArray(), alloys.yellow)
  finishes.change({ ...original, metal: 'steel', accent: 'matching' })
  assert.ok(base.equals(shoulder))
  assert.equal(reflectedFinish(link, { materialIndex: 3 }), undefined)
  const one = new Mesh(link.geometry, finishes.linear)
  assert.equal(reflectedFinish(one, null), base)
  link.geometry.dispose()
})

void test('warm alloys retain blue reflectance and share one finish across components', () => {
  const materials = caseMaterials()
  const { yellow, rose, bronze } = alloys
  for (const tint of [...Object.values(alloys), brassTint]) {
    assert.ok(tint.every((c) => c > 0 && c <= 1))
  }
  assert.ok(yellow[2] > 0.57 && yellow[1] > rose[1] && rose[2] > yellow[2])
  assert.ok(bronze[2] < brassTint[2] && brassTint[2] < yellow[2])
  materials.change({ ...original, metal: 'yellow', screw: 'giltHead', rotor: 'goldRotor', bridge: 'gilt' })
  for (const part of [rotorMetal, screwMetal, striped])
    assert.deepEqual(part.uniforms.tint.value.toArray(), yellow)
  materials.change({ ...original, metal: 'rose', rotor: 'roseRotor', bridge: 'copper' })
  for (const part of [rotorMetal, striped]) assert.deepEqual(part.uniforms.tint.value.toArray(), rose)
  materials.change(original)
})

void test('fasteners share geometry while retaining individual screw finishes and placement', () => {
  const parts = (dark: boolean) => {
    const screw = fastener(new Group(), new Group(), 0, 0, 0, 1, dark)
    const isMesh = (part: unknown): part is Mesh => part instanceof Mesh
    const meshes: Mesh[] = []
    screw.traverse((node) => {
      if (isMesh(node)) meshes.push(node)
    })
    return meshes
  }
  const dark = parts(true),
    light = parts(false)
  assert.equal(dark.length, light.length)
  let alternate = 0
  for (const [index, first] of dark.entries()) {
    const second = light[index]
    assert.ok(second)
    assert.notEqual(first, second)
    assert.equal(first.geometry, second.geometry)
    if (first.material !== second.material) alternate++
  }
  assert.equal(alternate, 2)
})

void test('applied settings recess the lume and leave room under the hands', () => {
  const metal = new MeshBasicMaterial({ side: DoubleSide }),
    lume = new MeshBasicMaterial({ side: DoubleSide })
  const root = new Group()
  const round = roundMarker(root, metal, lume, 0.861, 0.186)
  const bar = barMarker(root, metal, lume, 11.901, 14.8, 0.741, 0.209)
  const upper = triangleMarker(root, metal, lume, 12.047, 14.928, 1.204)
  const lower = triangleMarker(root, metal, lume, 14.805, 11.806, 1.514)
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const [{ body, fill }, y] of [
    [round, 0],
    [bar, 13.42],
    [upper, 12.937],
    [lower, 13.875],
  ] as const) {
    ray.ray.origin.set(0.012, y, 1)
    const seat = ray.intersectObject(body)[0]
    const paint = ray.intersectObject(fill)
    const top = paint[0],
      base = paint.at(-1)
    assert.ok(top && base && seat)
    assert.ok(Math.abs(base.point.z - seat.point.z) < 1e-5)
    assert.ok(top.point.z > 0.331 && top.point.z < 0.35)
    for (const part of [body, fill]) {
      const positions = part.geometry.getAttribute('position')
      const normal = part.geometry.getAttribute('normal')
      for (let i = 0; i < positions.count; i++) {
        assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal, i).length() - 1) < 1e-5)
      }
    }
  }
  ray.ray.origin.set(0.728, 0, 1)
  assert.equal(ray.intersectObject(round.fill).length, 0)
  const lip = ray.intersectObject(round.body)[0]
  assert.ok(lip && lip.point.z > 0.31 && lip.point.z < 0.34)
  cutIndex(root, metal, 0, 11.68, 0.49)
  cutIndex(root, metal, 0, 10.814, 0.596, 0.065)
  const highest = new Box3().setFromObject(root, true).max.z
  for (const key of Object.keys(options.hands) as Design['hands'][]) {
    const hour = hand(new Group(), metal, lume, 10.16, 0.769, hourHeight, key)
    const minute = hand(new Group(), metal, lume, 15.46, 0.548, minuteHeight, key)
    const hours = new Box3().setFromObject(hour, true)
    const minutes = new Box3().setFromObject(minute, true)
    assert.ok(hours.min.z > highest + 0.1 && minutes.min.z > highest + 0.1, key)
    assert.ok(minutes.min.z > hours.max.z, key)
  }
})

void test('gold moon craters are cut into the relief and the disc clears the dial', () => {
  const moon = new Mesh(moonRelief(), new MeshBasicMaterial({ side: DoubleSide }))
  const bounds = new Box3().setFromObject(moon, true)
  assert.ok(Math.abs(bounds.min.z - 1.711) < 1e-5)
  assert.ok(bounds.max.z < dialHeight - 0.33)
  const height = (x: number, y: number) =>
    new Raycaster(new Vector3(x, y, 2), new Vector3(0, 0, -1)).intersectObject(moon)[0]?.point.z ?? 0
  const floor = height(0.76, 0.29)
  assert.ok(floor > bounds.min.z + 0.02 && height(0.76 + 0.283, 0.29) > floor + 0.029)
  moon.geometry.dispose()
})

void test('changing reach keeps round hand details concentric and stems seated', () => {
  const metal = new MeshBasicMaterial({ side: DoubleSide })
  const lume = new MeshBasicMaterial({ side: DoubleSide })
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const [width, lengths] of [
    [0.769, [9.91, 10.49, 10.65, 11.37]],
    [0.548, [15.04, 15.61, 15.79]],
  ] as const) {
    const blade = fittedHand(new Group(), metal, lume, width, 0)
    const height = (x: number, y: number) => {
      ray.ray.origin.set(x, y, 1)
      return ray.intersectObject(blade.axis)[0]?.point.z ?? -1
    }
    for (const length of lengths) {
      for (const style of ['lantern', 'pomme'] as const) {
        blade.fit(style, length)
        blade.axis.updateMatrixWorld()
        assert.equal(blade.axis.children.length, 1)
        const radius = width * (style === 'lantern' ? 1.947 : 1.24)
        const center = length - radius * (style === 'lantern' ? 2.06 : 3.6)
        for (let i = 0; i < 64; i++) {
          const angle = ((i + 0.25) * Math.PI) / 32
          assert.ok(
            height(0.89 * radius * Math.cos(angle), center + 0.89 * radius * Math.sin(angle)) > 0.083,
            style,
          )
        }
        for (const sign of [-1, 1]) {
          for (let i = -10; i <= 10; i++)
            assert.ok(height(0.013, center + sign * radius * (1 + i * 0.017)) > 0)
        }
        if (style === 'pomme') assert.equal(height(0, center), -1)
      }
    }
  }
})

void test('hand reach follows the hour scale and outer track without crossing the rehaut', () => {
  const mat = new MeshBasicMaterial()
  const { hub } = centralHands(new Group(), mat, mat, mat)
  const sweep = new Box3().setFromObject(hub, true)
  assert.ok(sweep.min.z > minuteHeight + 0.311)
  assert.ok(sweep.max.z < 1.79)
  function bladeExtents(width: number, height: number) {
    const blade = fittedHand(new Group(), mat, mat, width, height)
    const lengths = new Map<number, number[]>()
    return (length: number) => {
      const measured = lengths.get(length)
      if (measured) return measured
      const tips = (Object.keys(options.hands) as Design['hands'][]).map((style) => {
        blade.fit(style, length)
        const box = new Box3().setFromObject(blade.axis, true)
        assert.ok(box.max.z < sweep.min.z)
        return box.max.y
      })
      lengths.set(length, tips)
      return tips
    }
  }
  const hourTips = bladeExtents(0.769, hourHeight)
  const minuteTips = bladeExtents(0.548, minuteHeight)
  for (const caliber of Object.keys(options.caliber) as Design['caliber'][])
    for (const indices of Object.keys(options.indices) as Design['indices'][])
      for (const track of Object.keys(options.track) as Design['track'][]) {
        const { hour, minute } = handLengths({ indices, track, caliber })
        for (const tip of hourTips(hour))
          assert.ok(tip < (caliber === 'world' || indices === 'field' ? 10.1 : 11.6))
        for (const pointer of minuteTips(minute))
          assert.ok(pointer >= (track === 'clear' ? 14.99 : 15.49) && pointer < 16.18)
      }
})
