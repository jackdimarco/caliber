import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Box3,
  type BufferGeometry,
  Group,
  Mesh,
  type Object3D,
  Vector3,
  Euler,
  Quaternion,
  Raycaster,
  TubeGeometry,
} from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { offsets } from '../../src/assembly.ts'
import {
  articulate,
  bracelet,
  braceletFit,
  braceletPair,
  endLinkTop,
  hinge,
  endLink,
} from '../../src/watch/bracelet.ts'
import { models } from '../../scripts/catalog.ts'
import { dimensions, frameWidth, isForm } from '../../src/sizing.ts'
import { isBracelet, options, original, type Design } from '../../src/design.ts'
import { buildLugs, radiusAt } from '../../src/watch/case.ts'
import { caseMaterials } from '../../src/watch/surface.ts'
import { buildStrap, moldedSeat, springTip } from '../../src/watch/leather.ts'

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
    'classicForm',
  ] as const) {
    const { pitch, depth, sizes } = dimensions(caliber)
    band.scale.z = depth / pitch
    for (const size of sizes) {
      strap.change({
        ...original,
        caliber,
        size,
        band: 'wrap',
        shape: isForm(caliber) ? 'linea' : 'pebble',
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

void test('Milanese coils clear their neighbors through the taper and bend', () => {
  const chain = bracelet(new Group(), caseMaterials(), 'milanese')
  const rows = chain.children
    .filter((row) => row.name !== 'clasp')
    .sort((a, b) => Number(a.userData.station) - Number(b.userData.station))
    .map((row) => {
      const wire = row.children[0]
      assert.ok(wire instanceof Mesh)
      const geometry = wire.geometry as BufferGeometry
      assert.ok(geometry instanceof TubeGeometry)
      geometry.boundsTree ??= new MeshBVH(geometry, { indirect: true })
      return { geometry, matrix: wire.matrixWorld }
    })
  assert.ok(rows.length > 2)
  for (const flex of [-0.062, 0, 0.3]) {
    articulate(chain, 'milanese', flex)
    chain.updateMatrixWorld(true)
    for (const [i, wire] of rows.entries()) {
      const tree = wire.geometry.boundsTree
      assert.ok(tree instanceof MeshBVH)
      for (const next of rows.slice(i + 1, i + 3)) {
        const relative = wire.matrix.clone().invert().multiply(next.matrix)
        assert.equal(tree.intersectsGeometry(next.geometry, relative), false, [i, flex].join(' '))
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

function lugBounds(link: Object3D) {
  const bounds = new Box3()
  const vertex = new Vector3()
  link.updateWorldMatrix(true, true)
  link.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return
    const p = (part.geometry as BufferGeometry).getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      vertex.fromBufferAttribute(p, i).applyMatrix4(part.matrixWorld)
      if (vertex.z > -6) bounds.expandByPoint(vertex)
    }
  })
  return bounds
}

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
        const index = style === 'terrace' || style === 'milanese' ? 0 : style === 'bangle' ? i % 2 : i
        const link = chain.children[index]
        assert.ok(link)
        const gap = lugBounds(link).min.y - edge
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
          if (v.z < -6) continue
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
const styles = (Object.keys(options.band) as Design['band'][]).filter(isBracelet)
const families = [
  'manual',
  'compactManual',
  'compactAuto',
  'petiteManual',
  'petiteAuto',
  'formManual',
  'classicForm',
] as const

void test('the closed bracelet length stays near 150 mm independently of the movement scale', () => {
  for (const style of styles) {
    if (style === 'bangle') continue
    for (const caliber of families) {
      const { length, count } = braceletFit(style, caliber)
      assert.ok(length >= 143 && length <= 157, [style, caliber, length].join(' '))
      assert.ok(Number.isInteger(count) && count >= 8)
    }
  }
  const band = new Group()
  const strap = buildStrap(band, caseMaterials())
  const stations: number[] = []
  for (const caliber of ['manual', 'petiteManual', 'manual'] as const) {
    strap.change({ ...original, band: 'trio', caliber, size: dimensions(caliber).initial })
    const station = Number(band.getObjectByName('clasp')?.userData.station)
    assert.equal(station, braceletFit('trio', caliber).station)
    stations.push(station)
  }
  assert.equal(stations[0], stations[2])
  assert.notEqual(stations[0], stations[1])
})

void test('opposing clasp halves share links but have distinct hardware clear of the last row', () => {
  const mat = caseMaterials()
  const vertex = new Vector3()
  for (const style of styles) {
    if (style === 'bangle') continue
    const { upper, lower } = braceletPair(new Group(), mat, style, 'manual')
    const clasps = []
    for (const half of [upper, lower]) {
      const clasp = half.getObjectByName('clasp')
      assert.ok(clasp)
      const station = Number(clasp.userData.station)
      const terminal = half.children.filter(
        (part) => part !== clasp && Number(part.userData.station) > station - 8,
      )
      assert.ok(terminal.length)
      for (const flex of [-0.062, 0, 0.3]) {
        articulate(half, style, flex)
        half.updateMatrixWorld(true)
        const inverse = clasp.matrixWorld.clone().invert()
        const extent = (part: typeof clasp) => {
          const box = new Box3()
          part.traverse((o) => {
            if (!(o instanceof Mesh)) return
            const matrix = inverse.clone().multiply(o.matrixWorld)
            const p = (o.geometry as BufferGeometry).getAttribute('position')
            for (let i = 0; i < p.count; i++)
              box.expandByPoint(vertex.fromBufferAttribute(p, i).applyMatrix4(matrix))
          })
          return box
        }
        const gap = extent(clasp).min.y - Math.max(...terminal.map((part) => extent(part).max.y))
        assert.ok(gap > 0.01 && gap < 0.25, [style, flex, gap].join(' '))
      }
      clasps.push(new Box3().setFromObject(clasp, true).getSize(new Vector3()))
    }
    assert.notDeepEqual(clasps[0], clasps[1])
    const first = upper.children[0]?.children[0]
    const second = lower.children[0]?.children[0]
    assert.ok(first instanceof Mesh && second instanceof Mesh)
    assert.equal(first.geometry, second.geometry)
  }
})

void test('curved Terrace faces span the full footprint without diagonals across the crown', () => {
  const chain = bracelet(new Group(), caseMaterials(), 'terrace')
  for (const row of chain.children.filter((row) => row.rotation.y === 0)) {
    const plate = row.children[0]
    assert.ok(plate instanceof Mesh)
    const geo = plate.geometry as BufferGeometry
    const caps = geo.groups[0]
    assert.ok(caps)
    const p = geo.getAttribute('position')
    let area = 0
    for (let i = 0; i < caps.count; i += 3) {
      const x = p.getX(i),
        y = p.getY(i)
      const dx = p.getX(i + 1) - x,
        dy = p.getY(i + 1) - y
      const ex = p.getX(i + 2) - x,
        ey = p.getY(i + 2) - y
      const cross = dx * ey - dy * ex
      if (i >= caps.count / 2) {
        assert.ok(cross > 0)
        assert.ok(Math.max(Math.abs(dx), Math.abs(ex), Math.abs(dx - ex)) < 7)
      }
      area += cross
    }
    assert.ok(Math.abs(area) < 0.0001)
  }
})

void test('Terrace connectors clear the receiving plate even at full deflection', () => {
  const chain = bracelet(new Group(), caseMaterials(), 'terrace')
  const plates = chain.children.filter((row) => row.rotation.y === 0)
  for (const flex of [-0.062, 0.3]) {
    articulate(chain, 'terrace', flex)
    chain.updateMatrixWorld(true)
    for (const [i, row] of plates.slice(0, -1).entries()) {
      const next = plates[i + 1]?.children[0]
      assert.ok(next instanceof Mesh)
      const receiving = next.geometry as BufferGeometry
      const tree = (receiving.boundsTree ??= new MeshBVH(receiving, { indirect: true }))
      assert.ok(tree instanceof MeshBVH)
      for (const join of row.children.slice(1)) {
        assert.ok(join instanceof Mesh)
        const matrix = next.matrixWorld.clone().invert().multiply(join.matrixWorld)
        assert.equal(tree.intersectsGeometry(join.geometry as BufferGeometry, matrix), false)
      }
    }
  }
})

void test('the cuff stays open and every bracelet clears the flipped display back', () => {
  const root = new Group()
  const strap = buildStrap(root, caseMaterials())
  const ray = new Raycaster()
  const rear = new Quaternion()
    .setFromEuler(new Euler(-0.21, -0.29, -0.38, 'ZXY'))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI))
  const eye = new Vector3(0, 0, 182).applyQuaternion(rear.invert())
  for (const caliber of families) {
    const { pitch, depth, sizes } = dimensions(caliber)
    root.scale.set(pitch, pitch, depth)
    for (const band of styles) {
      strap.change({
        ...original,
        band,
        caliber,
        size: sizes[0],
        shape: isForm(caliber) ? 'linea' : 'pebble',
      })
      strap.bend(0)
      root.updateMatrixWorld()
      const parts: Object3D[] = []
      root.traverseVisible((part) => {
        if (part instanceof Mesh) parts.push(part)
      })
      for (let i = 0; i <= 16; i++) {
        const a = (i * Math.PI) / 8,
          r = i ? 12 * pitch : 0
        ray.set(eye, new Vector3(r * Math.cos(a), r * Math.sin(a), -7 * depth).sub(eye).normalize())
        assert.equal(ray.intersectObjects(parts, false).length, 0, caliber + ' ' + band)
      }
      if (band === 'bangle') {
        assert.equal(root.getObjectByName('clasp'), undefined)
        for (const size of sizes) {
          strap.change({
            ...original,
            band,
            caliber,
            size,
            shape: isForm(caliber) ? 'linea' : 'round',
          })
          root.updateMatrixWorld()
          let opening = Infinity
          root.traverseVisible((o) => {
            if (!(o instanceof Mesh)) return
            const p = (o.geometry as BufferGeometry).getAttribute('position')
            const vertex = new Vector3()
            for (let i = 0; i < p.count; i++) {
              vertex.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)
              if (vertex.z < -32) opening = Math.min(opening, 2 * Math.abs(vertex.y))
            }
          })
          assert.ok(opening > 31 && opening < 38, [caliber, size, opening].join(' '))
        }
      }
    }
  }
})
