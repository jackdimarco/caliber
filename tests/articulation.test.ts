import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, type BufferGeometry, Group, Mesh, Vector3, Euler, Quaternion, Raycaster } from 'three'
import { offsets } from '../src/assembly.ts'
import { articulate, bracelet, endLinkTop, hinge, endLink } from '../src/watch/bracelet.ts'
import { models } from '../scripts/catalog.ts'
import { dimensions, frameWidth } from '../src/sizing.ts'
import { isBracelet, options, original, type Design } from '../src/design.ts'
import { buildLugs, radiusAt } from '../src/watch/case.ts'
import { caseMaterials } from '../src/watch/surface.ts'
import { buildStrap, moldedSeat, springTip } from '../src/watch/leather.ts'

void test('the double tour leaves the rear crystal visible at the default flipped angle', () => {
  const band = new Group()
  const strap = buildStrap(band, caseMaterials())
  const rear = new Quaternion()
    .setFromEuler(new Euler(-0.21, -0.29, -0.38, 'ZXY'))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI))
  const eye = new Vector3(0, 0, 182).applyQuaternion(rear.invert())
  const ray = new Raycaster()
  for (const caliber of [
    'manual',
    'compactManual',
    'compactAuto',
    'petiteManual',
    'petiteAuto',
    'formManual',
  ] as const) {
    const { pitch, depth, sizes } = dimensions(caliber)
    band.scale.z = depth / pitch
    for (const size of sizes) {
      strap.change({
        ...original,
        caliber,
        size,
        band: 'wrap',
        shape: caliber === 'formManual' ? 'linea' : 'pebble',
      })
      band.updateMatrixWorld()
      for (let i = 0; i < 9; i++) {
        const r = i ? 12 : 0,
          a = (i * Math.PI) / 4
        ray.set(eye, new Vector3(r * Math.cos(a), r * Math.sin(a), -7 * band.scale.z).sub(eye).normalize())
        assert.equal(ray.intersectObject(band).length, 0, caliber + ' ' + size)
      }
    }
  }
})

void test('each bracelet pin stays on its hinge through the full range of bend', () => {
  for (const pitch of [3.75, 4.83, 5.59, 6.99]) {
    for (let i = 0; i <= 50; i++) {
      const flex = -0.062 + i * 0.007
      for (let j = 0; j < 24; j++) {
        const a = hinge(j * pitch, pitch, flex),
          b = hinge((j + 1) * pitch, pitch, flex),
          center = hinge((j + 0.5) * pitch, pitch, flex)
        assert.ok(Math.abs(Math.hypot(b.y - a.y, b.z - a.z) - pitch) < 1e-8)
        assert.ok(Math.abs(a.y + pitch * Math.cos(center.angle) - b.y) < 1e-8)
        assert.ok(Math.abs(a.z - pitch * Math.sin(center.angle) - b.z) < 1e-8)
        assert.ok(Math.abs(center.y - 0.5 * (a.y + b.y)) < 1e-8)
      }
    }
  }
})

void test('the strap installation seats the first half before advancing the second and ends flush', () => {
  let prev = offsets('strap', 0)
  assert.ok(prev.upper > 0 && prev.lower > 0)
  for (let i = 1; i <= 1000; i++) {
    const gap = offsets('strap', i / 1000)
    assert.ok(gap.upper <= prev.upper && gap.lower <= prev.lower)
    if (gap.lower < prev.lower) assert.equal(gap.upper, 0)
    prev = gap
  }
  assert.equal(prev.upper + prev.lower, 0)
})

void test('spring bars clear both inner lug walls until the tips enter the sockets', () => {
  for (let i = 0; i <= 1800; i++) {
    const gap = i / 100
    const tip = springTip(gap)
    if (gap >= 0.14 && gap <= 3.05) assert.ok(tip < 10.04)
    if (gap === 0 || gap >= 3.88) assert.ok(tip > 10.4)
    assert.ok(tip > 9.85 && tip < 10.5)
  }
})

void test('changing the compact round fitting resizes both strap halves and restores their width', () => {
  const root = new Group()
  const strap = buildStrap(root, caseMaterials())
  for (const band of ['taper', 'leather', 'reef'] as const) {
    for (const shape of ['round', 'pebble', 'round'] as const) {
      strap.change({ ...original, band, size: 'compact', shape })
      const gap = shape === 'pebble' ? 19 : 20
      for (const half of root.children) {
        assert.equal(half.scale.x * 20, gap)
        assert.ok(springTip(0) * half.scale.x > gap / 2 + 0.4)
        assert.ok(springTip(1) * half.scale.x < gap / 2)
      }
    }
  }
})

void test('each curved end piece clears its own moving link throughout the bracelet bend', () => {
  const mat = caseMaterials()
  for (const style of Object.keys(options.band) as Design['band'][]) {
    if (!isBracelet(style)) continue
    const end = endLink(new Group(), mat, moldedSeat('pebble', -1.5), style)
    const chain = bracelet(new Group(), mat, style)
    const ends = end.children.map((part) => new Box3().setFromObject(part, true).max.y)
    assert.ok(ends.length >= 3)
    if (style === 'taper') assert.ok((ends[1] ?? 0) > (ends[0] ?? 0) + 1.5)
    for (const flex of [-0.062, 0, 0.062, 0.3]) {
      articulate(chain, style, flex)
      for (const [i, edge] of ends.entries()) {
        const link = chain.children[style === 'terrace' || style === 'milanese' ? 0 : i]
        assert.ok(link)
        const gap = new Box3().setFromObject(link, true).min.y - edge
        assert.ok(gap > 0.025 && gap < 0.2, style + ' joint clearance ' + String(gap))
      }
    }
  }
})

void test('fitted bracelet edges clear angular case corners between vertices at every size', () => {
  const mat = caseMaterials()
  for (const shape of ['octagon', 'delta'] as const) {
    for (const width of new Set(models.flatMap((m) => dimensions(m).sizes.map((s) => frameWidth(m, s))))) {
      const seat = moldedSeat(shape, (width - 39) / 2)
      const joint = endLink(new Group(), mat, seat, 'taper')
      let closest = Infinity
      for (const part of joint.children) {
        assert.ok(part instanceof Mesh)
        const mesh = part.geometry as BufferGeometry
        const positions = mesh.getAttribute('position')
        const indices = mesh.getIndex()
        assert.ok(indices)
        for (let i = 0; i < indices.count; i++) {
          const a = indices.getX(i)
          const b = indices.getX(i % 3 === 2 ? i - 2 : i + 1)
          const x = (positions.getX(a) + positions.getX(b)) / 2
          const y = (positions.getY(a) + positions.getY(b)) / 2
          closest = Math.min(closest, y - seat(x) + 0.162)
        }
      }
      assert.ok(closest > 0.075 && closest < 0.17, [shape, width, closest].join(' '))
    }
  }
})

void test('only the selected bracelet is attached and both halves reuse their geometry', () => {
  const root = new Group()
  const strap = buildStrap(root, caseMaterials())
  const clasps = () => {
    const found: typeof root.children = []
    root.traverse((o) => {
      if (o.name === 'clasp') found.push(o)
    })
    return found
  }
  assert.deepEqual(clasps(), [])
  strap.change({ ...original, band: 'facet' })
  const first = clasps()
  assert.equal(first.length, 2)
  for (const group of first)
    group.traverse((o) => {
      if (o instanceof Mesh) assert.ok(o.layers.isEnabled(1))
    })
  strap.change({ ...original, band: 'rice', size: 'broad', shape: 'plaza' })
  assert.equal(clasps().length, 2)
  assert.notEqual(first[0], clasps()[0])
  strap.change(original)
  assert.deepEqual(clasps(), [])
  strap.change({ ...original, band: 'facet' })
  assert.equal(first[0], clasps()[0])
  assert.equal(first[1], clasps()[1])
})

void test('the root of each Delta lug stays inside the case shoulder at every width', () => {
  const root = new Group()
  buildLugs(root, caseMaterials(), 'delta')
  const v = new Vector3()
  for (const delta of [-0.5, 0, 1]) {
    for (const lug of root.children) lug.position.y = delta * lug.scale.y
    root.updateMatrixWorld()
    let count = 0
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const geo = object.geometry as BufferGeometry
      const p = geo.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(object.matrixWorld)
        if (Math.abs(v.y) > 13.621 + delta) continue
        count++
        assert.ok(Math.hypot(v.x, v.y) < radiusAt('delta', Math.atan2(v.y, v.x)) + delta)
      }
    })
    assert.ok(count > 10)
  }
})

void test('each chain clears the end link bevel and fits through the lug opening when bent', () => {
  const v = new Vector3()
  const mat = caseMaterials()
  for (const style of Object.keys(options.band) as Design['band'][]) {
    if (!isBracelet(style)) continue
    const chain = bracelet(new Group(), mat, style)
    for (const flex of [-0.062, 0, 0.062]) {
      articulate(chain, style, flex)
      chain.updateMatrixWorld()
      let first = Infinity,
        edge = 0
      chain.traverseVisible((o) => {
        if (!(o instanceof Mesh)) return
        const vertices = (o.geometry as BufferGeometry).getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          v.fromBufferAttribute(vertices, i).applyMatrix4(o.matrixWorld)
          first = Math.min(first, v.y)
          if (v.y < 23.21) edge = Math.max(edge, Math.abs(v.x))
        }
      })
      const gap = first - endLinkTop - 0.121
      assert.ok(gap > 0 && gap < 0.18, style + ' clearance ' + String(gap))
      assert.ok(edge < 10.04 && edge > 9.7, style)
    }
  }
})
