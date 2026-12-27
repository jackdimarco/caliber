import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Matrix4, Mesh, Vector3, Raycaster } from 'three'
import { models } from '../scripts/catalog.ts'
import { fixture, gauge } from '../scripts/fit.ts'
import { buildHash, fromHash } from '../src/collection.ts'
import {
  choose,
  movementSelection,
  compatible,
  options,
  original,
  restore,
  winding,
  openingScale,
  outline,
  type Design,
} from '../src/design.ts'
import { driveState } from '../src/drive.ts'
import {
  backDepth,
  dialHeight,
  minuteHeight,
  hourHeight,
  motion,
  stemHeight,
  secondsY,
  fourthTip,
  tau,
} from '../src/mechanics.ts'
import {
  diameters,
  dimensions,
  endScale,
  lugSpan,
  frameWidth,
  sizeFits,
  isForm,
  fitGroup,
  fits,
  widthRange,
  matchingCaliber,
  type Fit,
} from '../src/sizing.ts'
import { movement } from '../src/watch/caliber.ts'
import { buildCase } from '../src/watch/case.ts'
import { settingPath } from '../src/watch/gems.ts'
import { reach } from '../src/watch/outline.ts'
import { caseMaterials } from '../src/watch/surface.ts'

const sizes = Object.keys(diameters) as Design['size'][]
const shapes = Object.keys(options.shape) as Design['shape'][]
const compact = models.filter((model) => dimensions(model).pitch < 1)

void test('case ranges partition the available widths and match each movement profile', () => {
  const groups = Object.keys(fits) as Fit[]
  assert.deepEqual(
    groups.map((fit) => widthRange(dimensions(fits[fit].initial).sizes)),
    ['36–42 mm', '28–34 mm', '24–26 mm'],
  )
  assert.deepEqual(groups.flatMap((fit) => [...fits[fit].sizes]).sort(), [...sizes].sort())
  for (const fit of groups) {
    const choices = models.filter((model) => fitGroup(model) === fit)
    assert.deepEqual(
      new Set(choices.flatMap((model) => [...dimensions(model).sizes])),
      new Set(fits[fit].sizes),
    )
    for (const model of models) assert.equal(fitGroup(matchingCaliber(model, fit)), fit)
  }
  for (const [classic, compact, petite] of [
    ['manual', 'compactManual', 'petiteSeconds'],
    ['sweep', 'compactAuto', 'petiteAuto'],
    ['calendar', 'compactDate', 'petiteDate'],
    ['lunar', 'compactMoon', 'petiteMoon'],
  ] as const) {
    for (const model of [classic, compact, petite]) {
      assert.equal(matchingCaliber(model, 'compact'), compact)
      assert.equal(matchingCaliber(model, 'classic'), classic)
      assert.equal(matchingCaliber(model, 'petite'), petite)
    }
  }
})

void test('each new petite display pairs in both directions and remembers its own fitted widths', () => {
  const design = { ...original }
  const selection = movementSelection(design)
  selection.switchTo('petite')
  choose(design, 'size', 'small')
  choose(design, 'shape', 'oval')
  for (const [petite, classic, compact] of [
    ['petiteAuto', 'sweep', 'compactAuto'],
    ['petiteDate', 'calendar', 'compactDate'],
    ['petiteMoon', 'lunar', 'compactMoon'],
    ['petiteSeconds', 'manual', 'compactManual'],
  ] as const) {
    selection.pick(petite)
    assert.deepEqual(dimensions(petite).sizes, ['tiny', 'small'])
    selection.switchTo('compact')
    assert.equal(design.caliber, compact)
    selection.switchTo('classic')
    assert.equal(design.caliber, classic)
    selection.switchTo('petite')
    assert.equal(design.caliber, petite)
    assert.equal(design.size, 'small')
    assert.equal(design.shape, 'oval')
    assert.deepEqual(fromHash(buildHash({ ...design, stage: 'complete' })), { ...design, stage: 'complete' })
  }
})

void test('the petite small seconds arbor reaches the dial and turns once per minute without a central transfer', () => {
  const { pose } = fixture('petiteSeconds')
  const { pitch, depth } = dimensions('petiteSeconds')
  const root = pose()
  const arbor = root.getObjectByName('fourth arbor')
  assert.ok(arbor?.parent)
  const start = arbor.parent.rotation.z
  const bounds = new Box3().setFromObject(arbor, true)
  assert.ok(Math.abs(bounds.min.z - fourthTip * depth) < 1e-6)
  const axis = arbor.getWorldPosition(new Vector3())
  assert.ok(Math.abs(axis.y - secondsY * pitch) < 1e-6)
  assert.equal(axis.x, 0)
  root.traverseVisible((part) => {
    assert.notEqual(part.name, 'sweep shaft')
  })
  for (const seconds of [1, 15, 30, 45, 60]) {
    pose(seconds * 1000)
    assert.ok(Math.abs(arbor.parent.rotation.z - start - (tau * seconds) / 60) < 1e-8)
  }
})

void test('changing size ranges and returning preserves every original caliber and case width', () => {
  for (const caliber of models)
    for (const size of dimensions(caliber).sizes) {
      const design = { ...original }
      choose(design, 'caliber', caliber)
      choose(design, 'size', size)
      const before = { ...design }
      const selection = movementSelection(design)
      for (const fit of ['petite', 'compact', 'classic', fitGroup(caliber)] as const) {
        selection.switchTo(fit)
        assert.equal(fitGroup(design.caliber), fit)
        assert.deepEqual(restore(JSON.stringify(design)), design)
      }
      assert.deepEqual(design, before)
    }
})

void test('trying a form movement preserves the previous case and an explicit caliber pick changes the pairing', () => {
  const design = { ...original }
  choose(design, 'caliber', 'lunar')
  choose(design, 'shape', 'lyre')
  choose(design, 'bezel', 'ceramic')
  design.bezelMinute = 19
  const selection = movementSelection(design)
  selection.switchTo('petite')
  selection.pick('formManual')
  assert.equal(design.shape, 'linea')
  assert.equal(design.bezel, 'satin')
  selection.switchTo('compact')
  assert.equal(design.caliber, 'compactMoon')
  assert.equal(design.shape, 'lyre')
  assert.equal(design.bezel, 'ceramic')
  assert.equal(design.bezelMinute, 19)
  selection.pick('compactDate')
  selection.switchTo('classic')
  assert.equal(design.caliber, 'calendar')
  selection.switchTo('petite')
  assert.equal(design.caliber, 'formManual')
  choose(design, 'bezel', 'pave')
  selection.switchTo('classic')
  assert.equal(design.bezel, 'pave')
})

void test('switching between form calibers keeps both widths and restores the prior round build', () => {
  const design = { ...original }
  choose(design, 'shape', 'pebble')
  choose(design, 'size', 'compact')
  choose(design, 'bezel', 'ceramic')
  design.bezelMinute = 17
  const before = { ...design }
  const selection = movementSelection(design)
  selection.pick('classicForm')
  assert.equal(selection.preview('petite'), 'formManual')
  assert.equal(design.shape, 'linea')
  assert.equal(design.size, 'shortFrame')
  assert.equal(design.bezel, 'satin')
  choose(design, 'size', 'tallFrame')
  selection.switchTo('petite')
  choose(design, 'size', 'smallFrame')
  selection.switchTo('classic')
  assert.equal(design.caliber, 'classicForm')
  assert.equal(design.size, 'tallFrame')
  selection.switchTo('petite')
  assert.equal(design.size, 'smallFrame')
  selection.switchTo('classic')
  selection.pick('manual')
  assert.deepEqual(design, before)
})

void test('size selection preserves a compatible case and repairs stale sizes across movement changes', () => {
  const watch = { ...original, stage: 'complete' as const }
  const seen = new Set<string>()
  for (const a of models)
    for (const s of dimensions(a).sizes)
      for (const b of models) {
        choose(watch, 'caliber', a)
        choose(watch, 'size', s)
        choose(watch, 'shape', isForm(a) ? 'linea' : 'oval')
        choose(watch, 'bezel', 'pave')
        choose(watch, 'caliber', b)
        assert.equal(watch.size, sizeFits(b, s) ? s : dimensions(b).initial)
        assert.equal(watch.shape, isForm(b) ? 'linea' : isForm(a) ? 'gallery' : 'oval')
        assert.equal(watch.bezel, 'pave')
        assert.deepEqual(restore(JSON.stringify(watch)), watch)
        assert.deepEqual(fromHash(buildHash(watch)), watch)
        for (const size of sizes) {
          const prev = watch.size
          choose(watch, 'size', size)
          assert.equal(watch.size, sizeFits(b, size) ? size : prev)
          seen.add(watch.size)
        }
      }
  assert.deepEqual(seen, new Set(sizes))
})

void test('physical case widths, strap seats and gemstone settings fit each compatible outline', () => {
  const examined = new Set<string>()
  for (const caliber of models)
    for (const size of dimensions(caliber).sizes)
      for (const shape of shapes) {
        const watch = { ...original, caliber, size, shape }
        if (!compatible(watch, 'shape', shape)) continue
        const width = frameWidth(caliber, size)
        const { pitch } = dimensions(caliber)
        assert.ok(Math.abs(pitch * width - diameters[size]) < 1e-9)
        assert.ok(
          Math.abs(20 * pitch * endScale(caliber, size, shape) - lugSpan(caliber, size, shape)) < 1e-9,
        )
        const form = outline(shape)
        const zoom = openingScale(shape, size, caliber, 'pave')
        const delta = (width / zoom - 39) / 2
        const key = [form, delta].join('-')
        if (examined.has(key)) continue
        examined.add(key)
        for (const channel of [false, true]) {
          const row = settingPath(form, delta, channel)
          assert.ok(row.length >= 32)
          for (const [i, p] of row.entries()) {
            const q = row[(i + 1) % row.length]
            assert.ok(q)
            const a = Math.atan2(p.y, p.x)
            const r = Math.hypot(p.x, p.y)
            assert.ok(r - reach(form, a) > p.ry)
            assert.ok(reach(form, a, 19.5) + delta - r > p.ry)
            assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.rx + q.rx)
          }
        }
      }
})

void test('both rectangular cases clear the movement inside the band and caseback', () => {
  const housing = new Group()
  housing.name = 'case'
  const shell = buildCase(housing, caseMaterials())
  const identity = new Matrix4()
  for (const model of models.filter(isForm)) {
    const { depth, pitch, sizes } = dimensions(model)
    const mount = new Group()
    mount.rotation.y = Math.PI
    mount.position.z = -backDepth * depth
    const movement = fixture(model).pose()
    mount.add(movement)
    mount.updateMatrixWorld(true)
    const internal = gauge(movement).records.filter(({ id }) => id !== 'stem' && id !== 'crown')
    housing.scale.set(pitch, pitch, depth)
    for (const size of sizes) {
      shell.fit(false, 'linea', 'stepped', 'dome', size, model)
      housing.updateMatrixWorld(true)
      for (const part of gauge(housing).records) {
        for (const item of internal) {
          if (!part.bounds.intersectsBox(item.bounds)) continue
          assert.ok(
            !part.tree.intersectsGeometry(item.geometry, identity),
            [model, size, part.id, item.id].join(' '),
          )
        }
      }
    }
  }
})

void test('compact movements keep their hand heights, rear clearance and winding axis as the case grows', () => {
  const mat = caseMaterials()
  const mount = new Group(),
    root = new Group(),
    housing = new Group()
  mount.rotation.y = Math.PI
  mount.add(root)
  const mechanism = movement(root, mat)
  const shell = buildCase(housing, mat)
  const time = motion(new Date(2026, 0, 12, 10, 8, 37))
  for (const caliber of compact) {
    const { depth, pitch, sizes } = dimensions(caliber)
    mount.position.z = -backDepth * depth
    housing.scale.set(pitch, pitch, depth)
    const shape = isForm(caliber) ? 'linea' : 'round'
    const automatic = winding(caliber) !== 'manual'
    const drive = driveState(winding(caliber), pitch)
    mechanism.arrange(caliber, 0)
    for (const size of sizes) {
      const delta = (frameWidth(caliber, size) - 39) / 2
      const design = { ...original, caliber, size, shape } as const
      shell.fit(automatic, shape, 'smooth', 'dome', size, caliber)
      shell.face(-1)
      mechanism.animate(time, drive, true, 0, delta, undefined, design)
      mount.updateMatrixWorld()
      housing.updateMatrixWorld()
      const ray = new Raycaster(new Vector3(0.1, 0.1, -12), new Vector3(0, 0, 1))
      const glass = ray.intersectObject(shell.back)[0]
      assert.ok(glass)
      const parts = new Box3()
      mount.traverseVisible((o) => {
        if (o instanceof Mesh) parts.expandByObject(o)
      })
      assert.ok(parts.min.z - glass.point.z > 0.15 * depth, caliber)
      const hub = mechanism.knob.getWorldPosition(new Vector3())
      assert.ok(Math.abs(hub.x - diameters[size] / 2 + 0.16 * pitch) < 1e-6)
      assert.ok(Math.abs(hub.z + (dialHeight - stemHeight) * depth) < 1e-6)
      for (const [layer, height] of [
        [mechanism.layers.cannon, minuteHeight - 0.13],
        [mechanism.layers.hourWheel, hourHeight - 0.095],
      ] as const) {
        assert.ok(Math.abs(new Box3().setFromObject(layer, true).max.z - depth * height) < 1e-6)
      }
    }
  }
})
