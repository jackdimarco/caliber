import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferGeometry, Group, Mesh, Raycaster, Vector3, type Object3D } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { original, buckleStyle, type Design } from '../src/design.ts'
import { dimensions, fitGroup, isForm } from '../src/sizing.ts'
import { springBarY } from '../src/watch/bracelet.ts'
import { buildStrap } from '../src/watch/leather.ts'
import { caseMaterials } from '../src/watch/surface.ts'
import { sectionAt, strapFit, originY } from '../src/watch/strap-path.ts'

const families = [
  'manual',
  'compactManual',
  'compactAuto',
  'petiteAuto',
  'petiteManual',
  'formManual',
  'classicForm',
] as const

function isMesh(node?: Object3D): node is Mesh {
  return node instanceof Mesh && node.geometry instanceof BufferGeometry
}

function mesh(root: Object3D, name: string): Mesh {
  const node = root.getObjectByName(name)
  assert.ok(isMesh(node), name)
  return node
}

function centerline(strip: Mesh, bar: number, stop: number) {
  const position = strip.geometry.getAttribute('position')
  const pattern = strip.geometry.getAttribute('pattern')
  const uv = strip.geometry.getAttribute('uv')
  const edges = new Map<number, { point: Vector3; count: number }>()
  for (let i = 0; i < position.count; i++) {
    if (uv.getY(i) > 0.0001) continue
    const d = pattern.getY(i)
    if (d < 0 || d > stop + 0.0001) continue
    const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(strip.matrixWorld)
    const other = edges.get(d)
    if (!other) edges.set(d, { point: p, count: 1 })
    else {
      other.point.add(p)
      other.count++
    }
  }
  assert.ok(edges.size > 70)
  let length = -bar
  let previous: Vector3 | undefined
  for (const { point, count } of edges.values()) {
    point.divideScalar(count)
    if (previous) length += previous.distanceTo(point)
    previous = point
  }
  assert.ok(previous)
  return { length, last: previous }
}

void test('installed straps measure from the spring bars to the buckle pivot and rounded tip in millimeters', () => {
  const root = new Group()
  const straps = buildStrap(root, caseMaterials())
  for (const caliber of families) {
    const { pitch, depth, initial: size } = dimensions(caliber)
    root.scale.set(pitch, pitch, depth)
    for (const band of ['leather', 'wrap', 'reef'] as const) {
      const design = { ...original, caliber, size, band, shape: isForm(caliber) ? 'linea' : 'round' } as const
      const fit = strapFit(design)
      const bar = (springBarY - originY) * pitch
      straps.change(design)
      root.updateMatrixWorld(true)
      const expected =
        band === 'wrap'
          ? ([280, 75] as const)
          : ({ classic: [115, 70], compact: [110, 70], petite: [105, 65] } as const)[fitGroup(caliber)]
      const short = centerline(mesh(root, 'short strap'), bar, fit.buckle)
      const long = centerline(mesh(root, 'long strap'), bar, Infinity)
      assert.ok(short.last.distanceTo(straps.buckle.getWorldPosition(new Vector3())) < 0.001)
      assert.ok(
        Math.abs(short.length - expected[1]) < 0.04,
        caliber + ' ' + band + ' short ' + String(short.length),
      )
      assert.ok(
        Math.abs(long.length - expected[0]) < 0.04,
        caliber + ' ' + band + ' long ' + String(long.length),
      )
    }
  }
})

void test('all seven adjustment holes pass through the strap and have inner walls at 6 mm spacing', () => {
  const root = new Group()
  const straps = buildStrap(root, caseMaterials())
  const ray = new Raycaster()
  for (const caliber of ['manual', 'compactManual', 'formManual'] as const) {
    const { pitch, depth, initial: size } = dimensions(caliber)
    root.scale.set(pitch, pitch, depth)
    for (const band of ['leather', 'wrap', 'tide'] as const) {
      const design = { ...original, caliber, size, band }
      const fit = strapFit(design)
      straps.change(design)
      root.updateMatrixWorld(true)
      const long = mesh(root, 'long strap')
      const end = band === 'wrap' ? 280 : caliber === 'manual' ? 115 : caliber === 'compactManual' ? 110 : 105
      for (let i = 0; i < 7; i++) {
        const at = sectionAt(-1, end + (springBarY - originY) * pitch - 25 - i * 6, fit)
        const point = (x: number, h: number) => long.localToWorld(at(x, h))
        const through = point(0, -3).sub(point(0, 3)).normalize()
        ray.far = 8
        ray.set(point(0, 3), through)
        assert.equal(ray.intersectObject(long).length, 0, caliber + ' ' + band + ' ' + String(i))
        const center = point(0, 0)
        for (const side of [-1, 1]) {
          ray.set(center, point(side, 0).sub(center).normalize())
          const hit = ray.intersectObject(long)[0]
          assert.ok(hit && Math.abs(hit.distance - 0.96 * depth) < 0.02)
        }
      }
    }
  }
})

function solids(object: Object3D) {
  const meshes: Mesh[] = []
  object.traverseVisible((part) => {
    if (isMesh(part)) meshes.push(part)
  })
  assert.ok(meshes.length > 0)
  return meshes
}
function intersects(a: Mesh, b: Mesh) {
  const tree = (a.geometry.boundsTree ??= new MeshBVH(a.geometry, { indirect: true }))
  b.geometry.boundsTree ??= new MeshBVH(b.geometry, { indirect: true })
  const relative = a.matrixWorld.clone().invert().multiply(b.matrixWorld)
  assert.ok(tree instanceof MeshBVH)
  return tree.intersectsGeometry(b.geometry, relative)
}
void test('tangs pivot clear of the frame and strap, and the two keepers seat without clipping', () => {
  const root = new Group()
  const straps = buildStrap(root, caseMaterials())
  for (const caliber of ['manual', 'compactAuto', 'formManual'] as const) {
    const { pitch, depth, initial: size } = dimensions(caliber)
    root.scale.set(pitch, pitch, depth)
    for (const band of ['leather', 'reef', 'silk', 'textile', 'wrap'] as const) {
      for (const buckle of ['dress', 'heritage', 'sport', 'deployant'] as const) {
        straps.change({ ...original, caliber, size, band, buckle })
        root.updateMatrixWorld(true)
        const label = [caliber, band, buckle].join(' ')
        const short = mesh(root, 'short strap')
        const tongue = root.getObjectByName('tongue')
        const frame = root.getObjectByName('buckle frame')
        if (buckle === 'deployant') {
          assert.equal(tongue, undefined)
        } else {
          assert.ok(tongue && frame)
          for (const part of solids(tongue)) {
            assert.equal(intersects(short, part), false, label + ' tongue')
            for (const face of solids(frame)) assert.equal(intersects(face, part), false, label + ' frame')
          }
        }
        const loops = root.getObjectsByProperty('name', 'keeper')
        assert.equal(loops.length, 2)
        for (const loop of loops) {
          const [sleeve, ...ribs] = solids(loop)
          assert.ok(sleeve)
          assert.equal(intersects(short, sleeve), false, label + ' loop')
          for (const rib of ribs) assert.ok(intersects(sleeve, rib), label + ' detached rib')
        }
      }
    }
  }
})

void test('a matched buckle follows the material until the builder picks an override', () => {
  const defaults: [Design['band'], Design['hide'], Design['buckle']][] = [
    ['leather', 'calf', 'dress'],
    ['leather', 'suede', 'heritage'],
    ['leather', 'croc', 'deployant'],
    ['wrap', 'calf', 'dress'],
    ['silk', 'calf', 'dress'],
    ['sail', 'calf', 'heritage'],
    ['textile', 'calf', 'heritage'],
    ['rubber', 'calf', 'sport'],
    ['tide', 'calf', 'sport'],
    ['reef', 'calf', 'sport'],
  ]
  for (const [band, hide, expected] of defaults) {
    assert.equal(buckleStyle({ ...original, band, hide }), expected)
    assert.equal(buckleStyle({ buckle: 'deployant', band, hide }), 'deployant')
  }
})
void test('the deployant unfolds with the strap and returns to the same mounted pose', () => {
  const root = new Group()
  const straps = buildStrap(root, caseMaterials())
  straps.change({ ...original, band: 'rubber', buckle: 'deployant' })
  function reach(gap: number) {
    straps.separate(gap, gap)
    root.updateMatrixWorld(true)
    const buckle = straps.buckle
    const tip = solids(buckle).map((part) => buckle.worldToLocal(part.getWorldPosition(new Vector3())).y)
    return Math.max(...tip)
  }
  const start = reach(0)
  const mid = reach(6)
  const end = reach(12)
  assert.ok(start > mid && mid > end && start - end > 2)
  assert.ok(Math.abs(start - reach(0)) < 0.001)
})
