import { frameWidth, dimensions, isForm } from '../../src/sizing.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, type Object3D, Raycaster, Vector3 } from 'three'
import {
  aperture,
  motion,
  pivot,
  train,
  backDepth,
  automaticDepth,
  secondsHeight,
  hourHeight,
  minuteHeight,
  springPoint,
  balanceAmplitude,
  escapeTeeth,
} from '../../src/mechanics.ts'
import { driveState } from '../../src/drive.ts'
import { models } from '../../scripts/catalog.ts'
import { strapFit } from '../../src/watch/strap-path.ts'
import { bandScale, options, winding, original } from '../../src/design.ts'
import {
  strapSection,
  saddleStitches,
  stitchStart,
  stitchPitch,
  edgeInset,
  curve,
} from '../../src/watch/strap.ts'
import { assembly } from '../../src/watch/layers.ts'
import { fastener } from '../../src/watch/fastener.ts'
import { extrude, lathe, polygon, springRibbon } from '../../src/watch/geometry.ts'
import { SolidExtrusion } from '../../src/watch/extrusion.ts'
import { moldedSeat } from '../../src/watch/leather.ts'
import { reach } from '../../src/watch/outline.ts'
import { dialBlank } from '../../src/watch/dial.ts'
import { buildCase, buildLugs, extension, radiusAt, shoulderY } from '../../src/watch/case.ts'
import { softRound } from '../../src/watch/soft-round.ts'
import { glazing } from '../../src/watch/glass.ts'
import { caseMaterials, dialMaterials, luminousFill } from '../../src/watch/surface.ts'
import { movement, balanceCock, posts, curbOffset, pinRadius, pinCenters } from '../../src/watch/caliber.ts'
import { balanceWheel, buildTrain } from '../../src/watch/train.ts'
import { bore } from '../../src/watch/transmission.ts'
import { gearOutline, escapeOutline } from '../../src/watch/gearing.ts'

void test('solid metal extrusions skip texture buffers without affecting mixed materials or machining', () => {
  const root = new Group()
  const { mirror, brushed } = caseMaterials()
  const profile = polygon([
    [0, 0],
    [1, 0],
    [1, 2],
    [0, 2],
  ])
  const solid = extrude(root, [mirror, brushed], profile, 0, 0.2).geometry
  const mixed = extrude(root, [mirror, luminousFill], profile, 0, 0.2).geometry
  assert.equal(solid.hasAttribute('uv'), false)
  assert.ok(mixed.getAttribute('uv').array.some((v) => v !== 0))
  for (const attribute of ['position', 'normal'])
    assert.deepEqual(solid.getAttribute(attribute).array, mixed.getAttribute(attribute).array)
})

void test('machined bevels match textured geometry through bores, sharp corners and inset teeth', () => {
  const root = new Group()
  const { mirror } = caseMaterials()
  const bridge = polygon([
    [-4, -2],
    [0, -2],
    [4, -2],
    [4, 1],
    [1, 2],
    [-4, 2],
  ])
  bridge.closePath()
  bore(bridge, [-2, 0], 0.6)
  bore(bridge, [2, 0], 0.28)
  const wheel = gearOutline(37, 4.8)
  bore(wheel, [0, 0], 1.1)
  for (const shape of [bridge, wheel]) {
    for (const [bevel, steps, offset] of [
      [0, 1, 0],
      [0.017, 1, -0.017],
      [0.027, 5, 0],
    ] as const) {
      const build = (material: typeof mirror) =>
        extrude(root, material, shape, 0, 0.3, bevel, 24, steps, offset).geometry
      const machined = build(mirror)
      const reference = build(luminousFill)
      reference.computeBoundingSphere()
      reference.computeBoundingBox()
      assert.deepEqual(machined.groups, reference.groups)
      assert.deepEqual(machined.boundingSphere, reference.boundingSphere)
      assert.deepEqual(machined.boundingBox, reference.boundingBox)
      assert.ok(machined instanceof SolidExtrusion)
      const positions = machined.getAttribute('position')
      const vertex = new Vector3()
      const key = (i: number) => vertex.fromBufferAttribute(positions, i).toArray().join(',')
      const profilePoints = new Set<string>()
      machined.visitProfile((i) => {
        profilePoints.add(key(i))
      })
      for (let i = 0; i < positions.count; i++) assert.ok(profilePoints.has(key(i)))
      for (const attribute of ['position', 'normal']) {
        const actual: BufferAttribute['array'] = machined.getAttribute(attribute).array
        const expected = reference.getAttribute(attribute).array
        assert.equal(actual.length, expected.length)
        assert.equal(
          actual.findIndex((v, i) => !Object.is(v, expected[i])),
          -1,
          attribute,
        )
      }
    }
  }
})

void test('dial blanks retain every face and bore without an unused texture channel', () => {
  const { main } = dialMaterials()
  for (const model of ['manual', 'sweep', 'calendar', 'chronograph', 'lunar'] as const) {
    const blank = dialBlank(new Group(), main, main, model).geometry
    const reference = dialBlank(new Group(), luminousFill, luminousFill, model).geometry
    assert.equal(blank.hasAttribute('uv'), false)
    for (const key of ['position', 'normal']) {
      const a = blank.getAttribute(key).array,
        b = reference.getAttribute(key).array
      assert.equal(a.length, b.length)
      assert.equal(
        a.findIndex((v, i) => !Object.is(v, b[i])),
        -1,
        model + ' ' + key,
      )
    }
  }
})

void test('spring normals match the indexed reference after repeated winding in both directions', () => {
  for (const clockwise of [true, false]) {
    const { ribbon, set, update } = springRibbon(720, 0.014, 0.145, clockwise)
    for (const angle of [0, 3.1, -4.7, 0]) {
      for (let i = 0; i <= 720; i++) {
        const { radius, cos, sin } = springPoint(i / 720, angle)
        set(i, radius, cos, sin)
      }
      update()
      const expected = ribbon.clone()
      expected.computeVertexNormals()
      const normals = expected.getAttribute('normal').array
      assert.equal(
        ribbon.getAttribute('normal').array.findIndex((v, i) => !Object.is(v, normals[i])),
        -1,
      )
    }
  }
})

void test('turned profiles close the seam without wrapping large vertex indices', () => {
  const { mirror } = caseMaterials()
  for (const n of [7, 96, 32767]) {
    const { geometry } = lathe(
      new Group(),
      mirror,
      [
        [1, 0],
        [1, 1],
      ],
      n,
    )
    const vertices = geometry.getAttribute('position')
    assert.equal(vertices.count, (n + 1) * 2)
    assert.ok(geometry.boundingSphere)
    const vertex = new Vector3()
    for (let i = 0; i < vertices.count; i++)
      assert.ok(geometry.boundingSphere.containsPoint(vertex.fromBufferAttribute(vertices, i)))
    assert.ok(vertices instanceof BufferAttribute)
    if (n % 4 === 0) assert.deepEqual(geometry.boundingBox, new Box3().setFromBufferAttribute(vertices))
    const faces = geometry.index
    assert.ok(faces)
    assert.equal(faces.count, n * 6)
    assert.deepEqual([...faces.array.slice(-6)], [2 * n - 2, 2 * n, 2 * n - 1, 2 * n - 1, 2 * n, 2 * n + 1])
    assert.ok(Math.abs(vertices.getY(2 * n)) < 1e-10)
    assert.equal(vertices.getX(2 * n), vertices.getX(0))
  }
})

void test('scrubbing in either direction keeps drive axes and restores every layer', () => {
  const root = new Group()
  const { layers, arrange } = assembly(root)
  const groups = Object.values(layers)
  const offsets = () => groups.filter((g) => g.visible).map((g) => g.position.toArray())
  const count = {
    manual: 56,
    automatic: 73,
    sweep: 77,
    world: 78,
    calendar: 78,
    lunar: 78,
    micro: 67,
    chronograph: 61,
    compactManual: 56,
    compactAuto: 77,
    compactDate: 78,
    compactMoon: 78,
    petiteManual: 56,
    formManual: 56,
    classicForm: 56,
    petiteAuto: 77,
    petiteDate: 78,
    petiteMoon: 78,
    petiteSeconds: 56,
  }
  for (const model of models) {
    for (let n = 0; n <= 100; n++) {
      arrange(model, n / 100)
      const sample = offsets()
      assert.ok(
        !layers.dial.visible &&
          !layers.minutesHand.visible &&
          !layers.hoursHand.visible &&
          !layers.secondsHand.visible,
      )
      assert.ok(layers.stem.visible)
      assert.equal(layers.rotor.visible, winding(model) === 'rotor')
      assert.equal(layers.microMass.visible, winding(model) === 'micro')
      assert.equal(sample.length, count[model])
      for (const [i, [x, y, z]] of sample.entries()) {
        assert.equal(x, 0)
        assert.equal(y, 0)
        if (i > 0) assert.ok(z >= (sample[i - 1]?.[2] ?? 0))
      }
      arrange(model, 1)
      arrange(model, n / 100)
      assert.deepEqual(offsets(), sample)
    }
    arrange(model, 0)
    assert.ok(root.position.length() === 0 && groups.every((layer) => layer.position.length() === 0))
  }
})

void test('fourth arbor reaches the seconds hand through the dial bore', () => {
  const back = new Group()
  back.rotation.y = Math.PI
  back.position.z = -backDepth
  const { layers } = assembly(back)
  buildTrain(layers)
  back.updateMatrixWorld()
  const ray = new Raycaster(new Vector3(0, pivot.fourth[1], 1), new Vector3(0, 0, -1))
  const tip = ray.intersectObject(layers.fourth)[0]
  assert.ok(tip)
  assert.ok(Math.abs(tip.point.z - secondsHeight) < 1e-6)
  const blank = dialBlank(new Group(), caseMaterials().mirror)
  blank.updateMatrixWorld()
  for (const offset of [-0.134, 0, 0.134]) {
    ray.ray.origin.x = offset
    assert.equal(ray.intersectObject(blank).length, 0)
  }
  const height = (x: number) => {
    const origin = new Vector3(x, pivot.fourth[1], 1)
    const hit = new Raycaster(origin, new Vector3(0, 0, -1)).intersectObject(blank)[0]
    assert.ok(hit)
    return hit.point.z
  }
  const floor = height(0.5)
  assert.ok(floor < -0.1 && floor > -0.2)
  assert.ok(Math.abs(height(4.32) - floor) < 1e-6)
  assert.ok(Math.abs(height(4.63)) < 1e-6)
  blank.position.x = 0.5
  blank.updateMatrixWorld()
  assert.ok(ray.intersectObject(blank).length > 0)
})

void test('driver slot is a recess with metal on either side', () => {
  const screw = fastener(new Group(), new Group(), 0, 0, 0)
  screw.updateMatrixWorld()
  const depth = (y: number) =>
    new Raycaster(new Vector3(0.14, y, 1), new Vector3(0, 0, -1)).intersectObject(screw)[0]?.distance
  const bottom = depth(0)
  assert.ok(bottom)
  for (const y of [-0.25, 0.25]) {
    const top = depth(y)
    assert.ok(top && bottom - top > 0.1)
  }
})

void test('hairspring stays inside the balance rim and under its support for a full cycle', () => {
  const wheel = new Group()
  const cock = new Group()
  const balance = balanceWheel(wheel)
  const { stud, support } = balanceCock(cock, new Group())
  const underside = new Box3().setFromObject(support, true).min.z
  const anchor = new Box3().setFromObject(stud, true)
  for (let ms = 0; ms < 340; ms += 8) {
    balance.swing(motion(new Date(2026, 0, 1, 0, 0, 0, ms)).balance)
    wheel.updateMatrixWorld()
    const bounds = new Box3().setFromObject(balance.spring, true)
    assert.ok(anchor.intersectsBox(bounds))
    assert.ok(bounds.max.z < underside)
    assert.ok(bounds.min.z > -1.81)
    assert.ok(bounds.max.x - pivot.balance[0] < 4.67)
    assert.ok(bounds.min.x - pivot.balance[0] > -4.67)
  }
})

void test('the outer spring stud stays put while the inner end follows the balance', () => {
  const lengths: number[] = []
  for (let i = -12; i <= 12; i++) {
    const angle = (balanceAmplitude * i) / 12
    const inner = springPoint(0, angle)
    const outer = springPoint(1, angle)
    assert.ok(Math.hypot(inner.cos - Math.cos(angle), inner.sin - Math.sin(angle)) < 1e-10)
    assert.ok(Math.hypot(outer.cos * outer.radius - 3.97, outer.sin * outer.radius) < 1e-10)
    let x = inner.radius * inner.cos,
      y = inner.radius * inner.sin,
      length = 0
    for (let j = 1; j <= 720; j++) {
      const point = springPoint(j / 720, angle)
      const nextX = point.radius * point.cos,
        nextY = point.radius * point.sin
      length += Math.hypot(nextX - x, nextY - y)
      x = nextX
      y = nextY
    }
    lengths.push(length)
  }
  assert.ok(Math.max(...lengths) / Math.min(...lengths) < 1.001)
})

void test('all bridge posts clear the sweeping radii of the train, escape wheel and balance', () => {
  const envelope = (count: number, radius: number, escape = false) =>
    Math.max(...(escape ? escapeOutline() : gearOutline(count, radius)).getPoints().map((p) => p.length())) +
    0.035
  const wheels = [
    ...train.map((mesh) => ({ center: pivot[mesh.driver], radius: envelope(mesh.wheel, mesh.wheelRadius) })),
    { center: pivot.balance, radius: 5.21 },
    { center: pivot.escape, radius: envelope(escapeTeeth, 2.75, true) },
  ]
  for (const post of posts) {
    for (const {
      center: [x, y],
      radius,
    } of wheels) {
      const margin = Math.hypot(x - post.x, y - post.y) - radius - post.radius
      assert.ok(margin > 0.1, JSON.stringify({ post, x, y, radius, margin }))
    }
  }
})

void test('tooth tips span the pitch circle and clear the mating root', () => {
  for (const pair of train) {
    const [x, y] = pivot[pair.driver]
    const [u, v] = pivot[pair.driven]
    const distance = Math.hypot(x - u, y - v)
    const gear = gearOutline(pair.wheel, pair.wheelRadius)
      .getPoints()
      .map((p) => p.length())
    const pin = gearOutline(pair.pinion, pair.pinionRadius)
      .getPoints()
      .map((p) => p.length())
    assert.ok(Math.max(...gear) + Math.max(...pin) > distance)
    assert.ok(Math.max(...gear) + Math.min(...pin) < distance)
    assert.ok(Math.min(...gear) + Math.max(...pin) < distance)
  }
})

void test('each lug meets the case and clears the dial aperture and the 20 mm strap', () => {
  for (const shape of Object.keys(options.shape) as (keyof typeof options.shape)[]) {
    const lugs = new Group()
    if (shape === 'pebble') lugs.add(softRound(caseMaterials(), 19.5))
    else buildLugs(lugs, caseMaterials(), shape)
    lugs.updateMatrixWorld()
    assert.equal(lugs.children.length, shape === 'pebble' ? 1 : 4)
    for (const lug of lugs.children) {
      let closest = Infinity
      const point = new Vector3()
      lug.traverse((object) => {
        if (!(object instanceof Mesh)) return
        const geo: unknown = object.geometry
        assert.ok(geo instanceof BufferGeometry)
        const positions: unknown = geo.getAttribute('position')
        assert.ok(positions instanceof BufferAttribute)
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld)
          if (shape !== 'pebble' || Math.abs(point.y) > 19.5) assert.ok(Math.abs(point.x) >= 10)
          closest = Math.min(closest, Math.hypot(point.x, point.y))
        }
      })
      assert.ok(closest > aperture && closest < (shape === 'linea' ? 19.5 + extension(shape) : 19.5))
    }
    const end = 19.5 + extension(shape)
    for (let n = 0; n < 1024; n++) {
      const angle = (n * Math.PI) / 512,
        radius = radiusAt(shape, angle)
      assert.ok(radius >= 19.5 - 1e-8)
      assert.ok(Math.abs(radius * Math.cos(angle)) <= 19.5 + 1e-7)
      assert.ok(Math.abs(radius * Math.sin(angle)) <= end + 1e-7)
    }
    assert.ok(new Box3().setFromObject(lugs, true).max.y > end + 2)
  }
})

void test('the continuous rounded case has a full width waist and unfolded brushed shoulders at every size', () => {
  const mat = caseMaterials()
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (const width of new Set(models.flatMap((m) => dimensions(m).sizes.map((s) => frameWidth(m, s))))) {
    const body = softRound(mat, width / 2)
    const box = new Box3().setFromObject(body, true)
    assert.ok(Math.abs(box.max.x - box.min.x - width) < 0.001)
    assert.ok(Math.abs(box.max.y - box.min.y - width - 7.22) < 0.001)
    const surface = (from: number, y: number) => {
      const ray = new Raycaster(new Vector3(from, y, -2.64), new Vector3(from ? -1 : 1, 0, 0))
      const hit = ray.intersectObject(body)[0]
      assert.ok(hit)
      return hit.point.x
    }
    const inner = surface(0, width / 2 + 1.55)
    const tip = surface(24, box.max.y - 0.85)
    const base = surface(24, box.max.y - 5)
    assert.ok(Math.abs(inner - (width === 36 ? 9.54 : 10.04)) < 0.025)
    assert.ok(tip - inner > 2.2 && tip - inner < 3)
    assert.ok(base - tip > 0.85 && base - tip < 2)
    const mesh = body.geometry
    const indices = mesh.getIndex()
    const positions = mesh.getAttribute('position')
    const shoulders = mesh.groups.find((g) => body.material[g.materialIndex ?? 0] === mat.linear)
    assert.ok(indices && shoulders && shoulders.count > 0)
    for (let i = shoulders.start; i < shoulders.start + shoulders.count; i += 3) {
      a.fromBufferAttribute(positions, indices.getX(i))
      b.fromBufferAttribute(positions, indices.getX(i + 1))
      c.fromBufferAttribute(positions, indices.getX(i + 2))
      assert.ok(b.sub(a).cross(c.sub(a)).z > 0, 'inverted shoulder at width ' + String(width))
    }
  }
})

function visibleMeshes(root: Object3D) {
  root.updateWorldMatrix(true, true)
  const visible: Object3D[] = []
  root.traverseVisible((part) => {
    if (part instanceof Mesh) visible.push(part)
  })
  return visible
}

void test('Gallery lug tips curve away on both sides and roll down around the spring bar', () => {
  const lugs = new Group()
  buildLugs(lugs, caseMaterials(), 'gallery')
  const visible = visibleMeshes(lugs)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const length = (x: number, z: number) => {
    ray.ray.origin.set(x, 32, z)
    const hit = ray.intersectObjects(visible, false)[0]
    assert.ok(hit)
    return hit.point.y - extension('gallery')
  }
  const tip = length(11.35, -2.64)
  assert.ok(tip > 22 && tip < 23)
  for (const x of [10.35, 12.4]) assert.ok(length(x, -2.64) < tip - 0.25)
  for (const z of [-1.54, -3.84]) assert.ok(length(11.35, z) < tip - 0.2)
  ray.ray.origin.set(0, 21.05 + extension('gallery'), -2.64)
  ray.ray.direction.set(1, 0, 0)
  const socket = ray.intersectObjects(visible, false)[0]
  assert.ok(socket && Math.abs(socket.point.x - 10.04) < 0.01)
})

void test('the field bezel has one polished slope while the generic smooth bezel rolls over', () => {
  const root = new Group()
  const shell = buildCase(root, caseMaterials())
  const slope = (shape: 'pebble' | 'round') => {
    shell.fit(true, shape, 'smooth', 'low', 'compact', 'sweep')
    const visible = visibleMeshes(root)
    return [15.8, 16.4, 17].map((x) => {
      const hit = new Raycaster(new Vector3(x, 0, 4), new Vector3(0, 0, -1)).intersectObjects(
        visible,
        false,
      )[0]
      assert.ok(hit)
      return hit.point.z
    })
  }
  function curvature(shape: 'pebble' | 'round') {
    const [inner, mid, outer] = slope(shape)
    assert.ok(inner !== undefined && mid !== undefined && outer !== undefined)
    assert.ok(inner > mid && mid > outer)
    return Math.abs(inner + outer - 2 * mid)
  }
  assert.ok(curvature('pebble') < 0.003)
  assert.ok(curvature('round') > 0.045)
  assert.ok(curvature('pebble') < 0.003)
})

void test('42 mm dive bezels carry a wide insert and clear the lower date', () => {
  const shell = buildCase(new Group(), caseMaterials())
  for (const bezel of ['inlet', 'ceramic', 'inlet'] as const) {
    shell.fit(true, 'pelagic', bezel, 'dome', 'large', 'calendar', 'oceanBlue', 'tonalSix')
    const visible = visibleMeshes(shell.bezel)
    const angle = Math.PI / 60
    const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
    let width = 0
    for (let i = 1400; i < 2200; i += 5) {
      ray.ray.origin.set(i * 0.01 * Math.cos(angle), i * 0.01 * Math.sin(angle), 4)
      const hit = ray.intersectObjects(visible, false)[0]
      if (hit && hit.point.z > 1.981) width += 0.05
      if (i < 1500) assert.equal(hit, undefined)
    }
    if (bezel === 'inlet') assert.ok(width > 3.75 && width < 4.15, String(width))
    else assert.ok(width > 3.3 && width < 3.9, String(width))
  }
})

void test('the diver rim has twelve shallow scallops aligned with the rotating scale', () => {
  const shell = buildCase(new Group(), caseMaterials())
  shell.fit(true, 'pelagic', 'inlet', 'dome', 'large', 'calendar', 'oceanBlue', 'tonalSix')
  const ray = new Raycaster()
  for (const turn of [0, 2]) {
    shell.turn(turn)
    const rim = visibleMeshes(shell.bezel)
    function radius(minute: number) {
      const a = ((minute - turn) * Math.PI) / 30
      ray.ray.direction.set(-Math.cos(a), -Math.sin(a), 0)
      ray.ray.origin.copy(ray.ray.direction).multiplyScalar(-24).setZ(1)
      const hit = ray.intersectObjects(rim, false)[0]
      assert.ok(hit)
      return 24 - hit.distance
    }
    for (let i = 0; i < 60; i += 5) {
      const peak = radius(i)
      const pocket = radius(i + 2.5)
      assert.ok(peak > 21 && peak < 21.25)
      assert.ok(peak - pocket > 0.4 && peak - pocket < 0.62)
      assert.ok(Math.abs(radius(i + 1.25) - radius(i - 1.25)) < 0.001)
    }
  }
})

function visibleBounds(root: Group) {
  root.updateMatrixWorld()
  const bounds = new Box3()
  root.traverseVisible((object) => {
    if (object instanceof Mesh) bounds.expandByObject(object)
  })
  return bounds
}

void test('turned profiles keep sharp shoulders and continuous highlights over rounded surfaces', () => {
  const sample = lathe(
    new Group(),
    caseMaterials().mirror,
    [
      [2, 0],
      [2, 1],
      [1.9, 1.5],
      [1, 1.5],
    ],
    16,
    0.48,
  )
  const normals = sample.geometry.getAttribute('normal')
  const direction = (k: number) => new Vector3().fromBufferAttribute(normals, k)
  const count = 2 * 17
  for (let i = 0; i < count; i += 2) {
    assert.ok(direction(i + 1).distanceTo(direction(i + count)) < 1e-6)
    assert.ok(direction(i + count + 1).dot(direction(i + count * 2)) < 0.25)
    assert.ok(Math.abs(direction(i + 1).length() - 1) < 1e-6)
  }
})

void test('the domed crystal curves continuously from the center to the rounded shoulder', () => {
  const front = new Group()
  const glass = glazing(front, new Group())
  const height = (r: number) => {
    const ray = new Raycaster(new Vector3(r, 0, 5), new Vector3(0, 0, -1))
    const hit = ray.intersectObjects(front.children.filter((part) => part.visible))[0]
    assert.ok(hit)
    return hit.point.z
  }
  glass.fit('dome')
  const apex = height(0.01)
  assert.ok(apex - height(16.7) > 1.1)
  let fall = 0
  for (let r = 1; r <= 16; r++) {
    const drop = height(r - 0.99) - height(r + 0.01)
    assert.ok(drop > fall)
    fall = drop
  }
  glass.fit('low')
  assert.ok(Math.abs(height(0.01) - height(16.7)) < 1e-6)
})

void test('reselecting a hidden bezel after resizing fits it exactly like a fresh case', () => {
  function boundsAfterEdits(edit: boolean) {
    const root = new Group()
    const shell = buildCase(root, caseMaterials())
    if (edit) {
      shell.fit(false, 'round', 'satin', 'dome', 'compact')
      shell.fit(true, 'gallery', 'stepped', 'box', 'slim', 'automatic')
      shell.fit(true, 'lyre', 'fluted', 'low', 'large', 'automatic')
    }
    shell.fit(false, 'round', 'satin', 'dome', 'large')
    return visibleMeshes(root).map((part) => new Box3().setFromObject(part, true))
  }
  assert.deepEqual(boundsAfterEdits(true), boundsAfterEdits(false))
})

void test('case profiles seat the chosen crystal and keep the caseback screws recessed', () => {
  const root = new Group()
  const shell = buildCase(root, caseMaterials())
  const thickness = { low: 8.45, dome: 10.01, box: 10.88 }
  for (const automatic of [false, true, false]) {
    for (const shape of Object.keys(options.shape) as (keyof typeof options.shape)[]) {
      for (const bezel of Object.keys(options.bezel) as (keyof typeof options.bezel)[]) {
        for (const profile of Object.keys(thickness) as (keyof typeof thickness)[]) {
          shell.fit(automatic, shape, bezel, profile)
          const { min, max } = visibleBounds(root)
          assert.ok(Math.abs(min.z - shell.back.position.z) < 1e-6)
          assert.ok(Math.abs(max.z - min.z - thickness[profile] - (automatic ? 2.2 : 0)) < 1e-6)
          assert.ok(max.z - (minuteHeight + 0.369) > 0.69)
        }
      }
    }
  }
})

void test('the assembled train reaches the hands and clears the dial and rear crystal', () => {
  const mat = caseMaterials()
  const mount = new Group()
  mount.rotation.y = Math.PI
  mount.position.z = -backDepth
  const root = new Group()
  mount.add(root)
  const { layers, arrange, animate } = movement(root, mat)
  const housing = new Group()
  const shell = buildCase(housing, mat)
  const underside = new Box3().setFromObject(dialBlank(new Group(), mat.brushed)).min.z
  const bounds = (part: Group) => new Box3().setFromObject(part, true)
  for (const caliber of ['manual', 'automatic'] as const) {
    const automatic = caliber === 'automatic'
    shell.fit(automatic)
    shell.face(-1)
    housing.updateMatrixWorld()
    const ray = new Raycaster(new Vector3(0.1, 0.1, -12), new Vector3(0, 0, 1))
    const glass = ray.intersectObject(shell.back)[0]
    assert.ok(glass)
    arrange(caliber, 0)
    animate(motion(new Date(2026, 0, 12, 10, 8, 37)), driveState(), true)
    const movementBounds = visibleBounds(mount)
    assert.ok(movementBounds.min.z - glass.point.z > 0.15)
    assert.ok(Math.abs(shell.back.position.z + backDepth + (automatic ? automaticDepth : 0)) < 1e-6)
    assert.ok(bounds(layers.coverBolts).max.z < underside - 0.03)
    assert.ok(bounds(layers.cover).max.z < underside)
    assert.ok(Math.abs(bounds(layers.cannon).max.z - (minuteHeight - 0.13)) < 1e-6)
    assert.ok(Math.abs(bounds(layers.hourWheel).max.z - (hourHeight - 0.095)) < 1e-6)
    assert.ok(Math.abs(bounds(layers.fourth).max.z - secondsHeight) < 1e-6)
    if (automatic) {
      assert.ok(bounds(layers.reverserCaps).min.z - bounds(layers.carrier).max.z > 0.03)
      assert.ok(bounds(layers.carrier).min.z - bounds(layers.bearing).max.z > 0.04)
    }
  }
})

void test('bracelet end links follow each case shoulder across the full lug opening', () => {
  for (const shape of Object.keys(options.shape) as (keyof typeof options.shape)[]) {
    for (let i = -32; i <= 32; i++) {
      const x = (9.836 * i) / 32
      const y = shoulderY(shape, x)
      assert.ok(Math.abs(Math.hypot(x, y) - radiusAt(shape, Math.atan2(y, x))) < 0.00001)
    }
  }
})

void test('strap grain follows surface distance over both faces of each spring-bar fold', () => {
  for (const sign of [-1, 1] as const) {
    const section = strapSection(sign)
    const vertices = section.getAttribute('position')
    const uv = section.getAttribute('uv')
    const indices = section.getIndex()
    assert.ok(indices)
    const sampled = [0, 0]
    for (let i = 0; i < indices.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = indices.getX(i + j)
        const b = indices.getX(i + ((j + 1) % 3))
        if (Math.max(Math.abs(vertices.getY(a)), Math.abs(vertices.getY(b))) > 20.68001) continue
        if (vertices.getX(a) !== vertices.getX(b) || uv.getY(a) < 0.45) continue
        const distance = Math.hypot(vertices.getY(a) - vertices.getY(b), vertices.getZ(a) - vertices.getZ(b))
        const travel = Math.abs(uv.getX(b) - uv.getX(a))
        assert.ok(distance > 0 && Math.abs(distance - travel) < 0.00001)
        const side = uv.getX(a) + uv.getX(b) > 0 ? 0 : 1
        sampled[side] = (sampled[side] ?? 0) + 1
      }
    }
    assert.ok(sampled.every((count) => count > 800))
  }
})

void test('double-wrap leather and stitching keep every vertex across the full extra turn', () => {
  const fit = strapFit({ ...original, band: 'wrap' })
  for (const geometry of [strapSection(-1, undefined, fit), saddleStitches(-1, fit)]) {
    const count = geometry.getAttribute('position').count
    assert.ok(count > 65535)
    assert.equal(geometry.getAttribute('uv').count, count)
    assert.equal(geometry.getAttribute('normal').count, count)
    const faces = geometry.getIndex()
    assert.ok(faces)
    const referenced = new Set(faces.array)
    assert.equal(referenced.size, count)
    assert.ok(referenced.has(count - 1))
  }
})

void test('thread enters the leather at the punctures and stands proud between them', () => {
  const mat = caseMaterials().mirror
  for (const sign of [-1, 1] as const) {
    const leather = new Mesh(strapSection(sign), mat)
    const stitches = new Mesh(saddleStitches(sign), mat)
    const height = (d: number) => {
      const t = d / curve
      const direction = new Vector3(0, -sign * Math.sin(t), -Math.cos(t))
      const ray = new Raycaster(
        new Vector3(10 - 0.056 * d - edgeInset, 20.68 * sign, -2.64 - curve).addScaledVector(
          direction,
          -curve - 4,
        ),
        direction,
      )
      const hide = ray.intersectObject(leather)[0],
        thread = ray.intersectObject(stitches)[0]
      assert.ok(hide && thread)
      return hide.distance - thread.distance
    }
    const relief = height(stitchStart + stitchPitch * 0.5)
    assert.ok(relief > 0.2 && relief < 0.34)
    assert.ok(height(stitchStart + 0.025) < 0.05)
  }
})

void test('the regulator points to the middle graduation and leaves the cap jewel exposed', () => {
  const cock = new Group()
  const { cap, seat, clip, marks, pointer } = balanceCock(cock, new Group())
  cock.updateMatrixWorld()
  const ray = new Raycaster(new Vector3(...pivot.balance, 1), new Vector3(0, 0, -1))
  assert.ok(ray.intersectObject(cap).length > 0)
  assert.equal(ray.intersectObjects([seat, clip, pointer]).length, 0)
  const tip = pointer.localToWorld(new Vector3(4.225, 0, 0))
  const mid = marks.children[4]
  assert.ok(mid)
  const local = mid.worldToLocal(tip)
  assert.ok(Math.abs(local.y) < 0.0001 && local.x > 4 && local.x < 4.3)
  for (const tick of marks.children.slice(0, 9)) {
    const point = tick.localToWorld(new Vector3(4.6, 0, 0))
    ray.ray.origin.set(point.x, point.y, 1)
    const hits = ray.intersectObject(cock)
    assert.ok(hits.some((h) => h.object.parent === tick))
    assert.ok(hits.some((h) => h.object.parent !== tick && h.point.z < point.z && h.point.z > point.z - 0.05))
  }
})

void test('curb pins straddle only the outer turn through the full balance swing', () => {
  const root = new Group()
  const { index, pins, arm } = balanceCock(root, new Group())
  const radial = new Vector3()
  root.updateMatrixWorld()
  const azimuth = index.rotation.z + curbOffset
  assert.equal(pins.length, 2)
  for (const [i, pin] of pins.entries()) {
    pin.getWorldPosition(radial)
    const x = radial.x - pivot.balance[0],
      y = radial.y - pivot.balance[1]
    assert.ok(Math.abs(Math.atan2(y, x) - azimuth) < 1e-6)
    assert.ok(Math.abs(Math.hypot(x, y) - (pinCenters[i] ?? 0)) < 1e-6)
    const bounds = new Box3().setFromObject(pin, true)
    assert.ok(bounds.min.z > -1.81 && bounds.min.z < -1.69 && bounds.max.z > -1.545)
  }
  assert.equal(arm.rotation.z, curbOffset)
  for (let i = -40; i <= 40; i++) {
    const angle = (balanceAmplitude * i) / 40
    const sweep = 9 * 2 * Math.PI + angle
    const outer = springPoint(1 - azimuth / sweep, angle)
    const next = springPoint(1 - (azimuth + 2 * Math.PI) / sweep, angle)
    const clearance = pinRadius + 0.031
    assert.ok(outer.radius > pinCenters[0] + clearance && outer.radius < pinCenters[1] - clearance)
    assert.ok(next.radius < pinCenters[0] - clearance)
  }
})

void test('grooved rectangular bezels retain both grooves inside the case shoulder at every size', () => {
  const root = new Group()
  const shell = buildCase(root, caseMaterials())
  const point = new Vector3()
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1), 0, 4)
  shell.adjustRim(10, 20)
  for (const model of [
    'manual',
    'compactAuto',
    'compactManual',
    'petiteManual',
    'petiteAuto',
    'classicForm',
    'formManual',
  ] as const)
    for (const size of dimensions(model).sizes) {
      const shape = isForm(model) ? 'linea' : 'gallery'
      const delta = (frameWidth(model, size) - 39) / 2
      for (const bezel of ['smooth', 'satin', 'stepped'] as const) {
        if (shape === 'linea' && bezel !== 'stepped') continue
        shell.fit(winding(model) === 'rotor', shape, bezel, 'low', size, model)
        let inset = Infinity
        const visible = visibleMeshes(root)
        for (const part of visible) {
          if (!(part instanceof Mesh)) continue
          const pos = (part.geometry as BufferGeometry).getAttribute('position')
          for (let i = 0; i < pos.count; i++) {
            point.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld)
            if (point.z < 9 || point.z > 13) continue
            const { x, y } = point
            const contour = radiusAt(shape, Math.atan2(y, x)) + delta
            inset = Math.min(inset, contour - Math.hypot(x, y))
          }
        }
        assert.ok(inset > 0.05 && inset < 0.2, [size, bezel, inset].join(' '))
        for (const sign of [1, -1]) {
          const height = (fraction: number) => {
            const opening = reach(shape, Math.PI / 2)
            const shoulder = radiusAt(shape, Math.PI / 2) + delta
            ray.ray.origin.set(0.01, sign * (opening + fraction * (shoulder - opening)), 13)
            const hit = ray.intersectObjects(visible, false)[0]
            assert.ok(hit)
            return hit.point.z
          }
          const middle = height(0.47)
          assert.ok(height(0.33) < Math.min(height(0.19), middle) - 0.05)
          assert.ok(height(0.62) < Math.min(height(0.8), middle) - 0.05)
        }
      }
    }
})

void test('framed crystals cover the markers without exposing a lug or bezel through the dial', () => {
  const root = new Group()
  const shell = buildCase(root, caseMaterials())
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1), 0, 3.999)
  for (const shape of ['plaza', 'portico', 'gallery'] as const) {
    for (const size of ['compact', 'slim', 'broad', 'classic', 'large'] as const) {
      for (const bezel of ['smooth', 'satin', 'stepped'] as const) {
        shell.fit(false, shape, bezel, 'dome', size)
        root.updateMatrixWorld()
        const visible: typeof root.children = []
        root.traverseVisible((obj) => {
          if (obj instanceof Mesh) visible.push(obj)
        })
        for (let i = 0; i < 32; i++) {
          const a = (Math.PI * (i + 0.5)) / 16
          for (const d of [-0.76, -2.7, -5.92]) {
            const r = reach(shape, a) + d
            ray.ray.origin.set(r * Math.cos(a), r * Math.sin(a), 4)
            const hits = ray.intersectObjects(visible, false)
            assert.ok(hits.length > 0)
            for (const hit of hits)
              assert.ok(hit.point.z > 1.94, shape + ' ' + bezel + ' ' + size + ' ' + String(i))
          }
        }
      }
    }
  }
})

void test('molded ends follow both case shoulders through every width without entering the case', () => {
  for (const shape of Object.keys(options.shape) as (keyof typeof options.shape)[]) {
    for (const width of new Set(models.flatMap((m) => dimensions(m).sizes.map((s) => frameWidth(m, s))))) {
      const delta = (width - 39) / 2
      const seat = moldedSeat(shape, delta)
      for (const sign of [1, -1] as const) {
        const section = strapSection(sign, seat)
        const positions = section.getAttribute('position')
        const first = new Map<number, number>()
        for (let i = 0; i < positions.count; i++) {
          const y = sign * positions.getY(i),
            x = positions.getX(i)
          if (y > 20.681) continue
          first.set(x, Math.min(y, first.get(x) ?? Infinity))
        }
        assert.ok(first.size > 45)
        for (const [x, y] of first) {
          const fitted = y + 0.15 + extension(shape) + delta
          const clearance = fitted - shoulderY(shape, x * bandScale(shape, width), delta)
          assert.ok(Math.abs(clearance - 0.162) < 0.001)
        }
        section.dispose()
      }
    }
  }
})
