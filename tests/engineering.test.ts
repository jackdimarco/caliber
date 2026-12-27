import { architecture, dimensions, fitGroup } from '../src/sizing.ts'
import { SolidExtrusion } from '../src/watch/extrusion.ts'
import { regulation } from '../src/power.ts'
import { readFile } from 'node:fs/promises'
import { type BufferGeometry, Matrix4, ExtrudeGeometry, Box3, Mesh, Vector3 } from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { models, catalog, type Caliber } from '../scripts/catalog.ts'
import { stopwatch } from '../src/functions.ts'
import { gauge, fixture, fittedJoint } from '../scripts/fit.ts'
import { inertia, rotorProperties } from '../scripts/inertia.ts'
import { paths, register } from '../scripts/register.ts'
import { reference } from '../src/design.ts'
import { dog, driveState, rotorDynamics, rotateRotor, turnCrown, windingAngles } from '../src/drive.ts'
import { beatsPerSecond, tau, train } from '../src/mechanics.ts'
import { balanceInertia, load, loss, running, spiral, step } from '../src/power.ts'

const specification: Record<Caliber, [number, number]> = {
  manual: [165, 244],
  automatic: [237, 378],
  sweep: [248, 394],
  calendar: [255, 402],
  world: [246, 390],
  lunar: [257, 404],
  micro: [213, 332],
  chronograph: [229, 346],
  compactManual: [169, 250],
  compactAuto: [252, 400],
  compactDate: [259, 408],
  compactMoon: [261, 410],
  petiteManual: [169, 250],
  formManual: [175, 260],
  classicForm: [175, 260],
  petiteAuto: [252, 400],
  petiteDate: [259, 408],
  petiteMoon: [261, 410],
  petiteSeconds: [169, 250],
}
const key = ({ a, b }: { a: string; b: string }) => [a, b].sort().join(' / ')
const cache = new Map<string, number>()
function audit(model: Caliber, names?: Set<string>) {
  const { pose, drive } = fixture(model)
  const { parts, connections } = catalog(model)
  const allowed = new Set(connections.filter(({ kind }) => fittedJoint(kind)).map(key))
  const root = pose()
  const check = gauge(root, names, allowed)
  if (!names) {
    const plates = new Set([
      'barrel bridge',
      'train bridge',
      'escape bridge',
      'fork bridge',
      'automatic bridge',
      'rotor arm',
      'rotor rim',
      'offset bridge',
      'offset mass',
      'operating lever',
    ])
    for (const { id, meshes } of check.records) {
      if (!plates.has(id)) continue
      for (const { geometry } of meshes) {
        if (!(geometry instanceof ExtrudeGeometry || geometry instanceof SolidExtrusion)) continue
        const normals = geometry.getAttribute('normal')
        for (const group of geometry.groups) {
          if (group.materialIndex !== 0) continue
          for (let i = group.start; i < group.start + group.count; i++) {
            assert.ok(Math.abs(normals.getZ(i)) === 1, id + ' must reflect evenly across flat faces')
          }
        }
      }
    }
  }
  assert.deepEqual(new Set(check.records.map(({ id }) => id)), names ?? new Set(parts.keys()))
  function sample(...args: Parameters<typeof pose>) {
    pose(...args)
    const conflicts = check.refresh()
    assert.deepEqual(conflicts, [], JSON.stringify({ model, args, conflicts }))
  }
  const byId = new Map(check.records.map((r) => [r.id, r]))
  function gap(a: string, b: string) {
    const left = byId.get(a),
      right = byId.get(b)
    assert.ok(left && right)
    const point = left.tree.closestPointToGeometry(right.geometry, new Matrix4())
    assert.ok(point)
    return point.distance
  }
  return { sample, root, drive, gap }
}
for (const model of models) {
  void test(
    reference[model] + ' binds every solid to a connected part and meets every nominal gap',
    async () => {
      const { parts, connections } = catalog(model)
      assert.deepEqual([parts.size, connections.length], specification[model])
      assert.equal(new Set(connections.map(key)).size, connections.length)
      const seen = new Set(['mainplate'])
      for (const name of seen) {
        for (const { a, b } of connections) {
          assert.notEqual(a, b)
          if (a === name) seen.add(b)
          if (b === name) seen.add(a)
        }
      }
      assert.deepEqual(seen, new Set(parts.keys()))
      const { inventory, interfaces } = register(model, cache)
      const { inventoryPath, interfacesPath } = paths(model)
      assert.equal((await readFile(inventoryPath, 'utf8')).replaceAll('\r', ''), inventory)
      assert.equal((await readFile(interfacesPath, 'utf8')).replaceAll('\r', ''), interfaces)
    },
  )
  void test(
    reference[model] + ' clears through both impulses, winding, stem withdrawal and reassembly',
    () => {
      const { sample, drive, root } = audit(model)
      const spec = regulation(model)
      const measured = inertia(root, model)
      assert.ok(Math.abs(measured / spec.inertia - 1) < 0.001)
      assert.ok(Math.abs(Math.sqrt(spec.spiral.stiffness / measured) / Math.PI - beatsPerSecond) < 0.003)
      const fit = dimensions(model)
      const plate = root.getObjectByName('mainplate')
      assert.ok(plate)
      const box = new Box3()
      const vertex = new Vector3()
      plate.traverseVisible((node) => {
        if (!(node instanceof Mesh)) return
        const pos = (node.geometry as BufferGeometry).getAttribute('position')
        for (let i = 0; i < pos.count; i++)
          box.expandByPoint(vertex.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld))
      })
      assert.ok(Math.abs(box.max.x - box.min.x - fit.width) < 0.001)
      assert.ok(Math.abs(box.max.y - box.min.y - fit.length) < 0.001)
      assert.ok(Math.abs(spec.spring.stiffness / regulation('manual').spring.stiffness - fit.inertia) < 1e-8)
      const initial: number[][] = []
      root.traverseVisible((node) => initial.push(node.matrixWorld.toArray()))
      for (const ms of [0, 75, 149, 154, 158, 160, 162, 164, 166, 249, 319, 324, 327, 330, 332, 333]) {
        drive.manual = ms * 0.0216
        drive.stem = drive.manual - ((ms % 13) * dog.pitch) / 13
        rotateRotor(drive, Math.sin(ms) * 1.28)
        sample(ms)
      }
      Object.assign(drive, driveState(drive.mode, drive.pitch))
      for (const spread of [
        0.06, 0.14, 0.18, 0.2, 0.24, 0.27, 0.31, 0.34, 0.39, 0.45, 0.52, 0.65, 0.82, 1, 0.58, 0.29, 0,
      ])
        sample(0, spread)
      let i = 0
      root.traverseVisible((node) => {
        assert.deepEqual(node.matrixWorld.toArray(), initial[i++])
      })
      assert.equal(i, initial.length)
    },
  )
}

void test('the measured oscillator and spring sustain the six-beat train across the full winding range', () => {
  const { pose } = fixture()
  const measured = inertia(pose())
  assert.ok(Math.abs(measured / balanceInertia - 1) < 0.001)
  assert.ok(Math.abs(Math.sqrt(spiral.stiffness / measured) / Math.PI - beatsPerSecond) < 0.003)
  assert.ok(Math.abs(step * beatsPerSecond * 3600 * 8 - tau) < 1e-12)
  for (const model of models) {
    const specification = regulation(model)
    const previous = load(-3 * tau, 0, specification)
    let torque = previous.torque
    for (let i = 1; i <= 256; i++) {
      const angle = (-3 + i / 64) * tau
      const state = load(angle, 0, specification)
      const next = load(angle - step, 0, specification)
      const base = load(angle, 0)
      assert.ok(Math.abs(state.stored / base.stored - dimensions(model).inertia) < 1e-12)
      assert.ok(Math.abs(state.amplitude - base.amplitude) < 1e-12)
      assert.ok(state.torque > torque)
      assert.ok(state.amplitude > previous.amplitude && state.amplitude < tau * 0.76)
      assert.ok(Math.abs(state.stored - next.stored - state.work) < 1e-15)
      assert.ok(state.delivered < state.work)
      assert.ok(
        Math.abs(0.5 * specification.spiral.stiffness * state.amplitude ** 2 * loss - state.delivered) <
          1e-18,
      )
      torque = state.torque
    }
    assert.equal(load(-9 * tau, 0, specification).delivered, 0)
    assert.deepEqual(load(0, -10 * tau, specification), load(0, -tau, specification))
  }
})

void test('winding changes the swing and the impulse window without changing the indicated time at lock', () => {
  const d = driveState('manual')
  const date = new Date(2026, 0, 12, 23, 59, 59, 75)
  const before = running(date, d)
  turnCrown(d, 1000, before.barrel)
  const after = running(date, d)
  assert.ok(Math.abs(after.balance) > Math.abs(before.balance) + 1)
  for (const field of ['hour', 'minute', 'second', 'escape'] as const)
    assert.equal(before[field], after[field])
  date.setMilliseconds(156)
  assert.notEqual(running(date, d).impulse, running(date, driveState('manual')).impulse)
  for (let i = 0; i <= 1000; i++) {
    date.setMilliseconds(i)
    const time = running(date, d)
    for (const pair of train) assert.ok(Math.abs(time[pair.driven] - time[pair.driver] * pair.ratio) < 1e-8)
  }
})

for (const model of models)
  void test(
    reference[model] + ' winding and setting train clears throughout dog overrun and re-engagement',
    () => {
      const names = new Set([
        'stem',
        'sliding pinion',
        'winding pinion',
        'yoke',
        'setting lever',
        'lever pin',
        'face wheel',
        'transfer wheel',
        'crown wheel',
        'ratchet',
        'click',
        'click spring',
        'pilot bush',
        'entry bush',
      ])
      const { drive, sample } = audit(model, names)
      let peak = 0
      for (let i = 0; i <= 144; i++) {
        drive.manual = i * 0.06491
        drive.stem = drive.manual - (i * dog.pitch) / 144
        peak = Math.max(peak, windingAngles(drive).clutch)
        sample(i)
      }
      assert.ok(peak > 2 * dog.height - (dog.end - dog.start))
      assert.ok(windingAngles(drive).clutch < 1e-8)
    },
  )

function moduleParts(model: Caliber, parent: Caliber, include: string[]) {
  const base = catalog(parent).parts
  return new Set([...catalog(model).parts.keys()].filter((id) => !base.has(id) || include.includes(id)))
}

const baseSweep = { classic: 'sweep', compact: 'compactAuto', petite: 'petiteAuto' } as const
for (const model of models.filter((key) => ['calendar', 'lunar', 'world'].includes(architecture(key)))) {
  void test(reference[model] + ' clears across the day, preload and midnight transition', () => {
    const { sample, root } = audit(
      model,
      moduleParts(model, baseSweep[fitGroup(model)], [
        'hour wheel',
        'setting bridge',
        'fourth lower jewel',
        'minute wheel',
        'setting post',
      ]),
    )
    const output = root.getObjectByName(
      model === 'world' ? 'day wheel' : architecture(model) === 'lunar' ? 'moon wheel' : 'date ring',
    )
    assert.ok(output)
    const midnight = 49884000
    for (let i = 0; i < 24; i++) sample(i * 3600000 + 136419 * i)
    for (let i = 0; i <= 16; i++) sample(midnight - 3600000 + 224900 * i)
    const initial = output.rotation.z
    for (let i = 0; i <= 40; i++) sample(midnight - 390 + 10 * i)
    const angle = output.rotation.z - initial
    if (model === 'world')
      assert.ok(Math.abs(angle - tau + (1.6 * tau) / 86400) < tau / 86400 / beatsPerSecond)
    else assert.ok(Math.abs(angle - (architecture(model) === 'lunar' ? tau / 59 : -tau / 31)) < 1e-8)
  })
}

void test('CB–06 clears start, stop, clutch travel and return from unequal counter angles', () => {
  const { root, sample, gap } = audit(
    'chronograph',
    moduleParts('chronograph', 'manual', [
      'fourth arbor',
      'hour wheel',
      'setting post',
      'minute post',
      'setting bridge',
      'setting bridge screw 1',
      'setting bridge screw 3',
      'setting lever',
      'lever spring',
      'setting wheel',
      'minute wheel',
      'cannon',
    ]),
  )
  const hammer = root.getObjectByName('reset hammer')
  assert.ok(hammer)
  const time = stopwatch()
  const clutches = [
    ['elapsed pickup', 'elapsed clutch'],
    ['seconds clutch', 'seconds wheel'],
    ['hour clutch', 'hour counter'],
  ] as const
  let now = 0
  for (const elapsed of [1271000, 485762, 21458043]) {
    time.toggle(now)
    for (const n of [0, 29, 57, 92, 111, 150, 204, 233, 54321]) sample(n, 0, time.mechanism(now + n))
    assert.ok(gap('brake', 'seconds heart') > 0.08)
    for (const [a, b] of clutches) assert.ok(gap(a, b) < 0.013)
    now += elapsed
    time.toggle(now)
    for (const n of [30, 61, 117, 181, 234]) sample(n, 0, time.mechanism(now + n))
    assert.ok(gap('brake', 'seconds heart') < 0.018)
    for (const [a, b] of clutches) assert.ok(gap(a, b) > 0.06)
    const rest: number = hammer.position.y
    now += 300
    time.reset(now)
    let peak = rest
    for (let n = 0; n <= 230; n += 10) {
      sample(n, 0, time.mechanism(now + n))
      peak = Math.max(peak, hammer.position.y)
      if (n === 140)
        for (const unit of ['seconds', 'minutes', 'hours'])
          assert.ok(gap(unit + ' pad', unit + ' heart') < 0.019)
    }
    assert.ok(peak - rest > 0.41)
    assert.equal(hammer.position.y, rest)
    now += 1000
  }
})

for (const model of [
  'automatic',
  'micro',
  'compactAuto',
  'compactDate',
  'compactMoon',
  'petiteAuto',
  'petiteDate',
  'petiteMoon',
] as const) {
  void test(
    reference[model] + ' carries the ball train through winding and overrun in both directions',
    () => {
      const { sample, root, drive } = audit(
        model,
        moduleParts(
          model,
          model === 'micro' ? 'sweep' : fitGroup(model) === 'petite' ? 'petiteSeconds' : 'manual',
          ['ratchet', 'crown wheel', 'click', 'click spring', 'seconds bridge'],
        ),
      )
      const offset = model === 'micro'
      const measured = rotorProperties(root, model)
      const size = fitGroup(model)
      const expected = rotorDynamics[offset ? 'micro' : size === 'classic' ? 'rotor' : size]
      for (const field of ['mass', 'eccentricity', 'moment'] as const) {
        assert.ok(Math.abs(measured[field] / expected[field] - 1) < 0.001)
      }
      const cage = root.getObjectByName(offset ? 'offset cage' : 'rotor cage')
      const ball = root.getObjectByName(offset ? 'offset ball 1' : 'rotor ball 1')
      assert.ok(cage && ball)
      const [inner, outer] = offset ? ([0.667, 0.975] as const) : ([0.884, 1.284] as const)
      for (let i = 0; i <= 36; i++) {
        rotateRotor(drive, Math.sin(i * 0.45) * 0.982)
        sample(i)
        const angle = (drive.rotor * outer) / (inner + outer)
        assert.ok(Math.abs(angle - cage.rotation.z) < 1e-9)
        const scale = new Vector3().setFromMatrixScale(ball.matrixWorld)
        assert.ok(Math.max(Math.abs(scale.x - scale.y), Math.abs(scale.x - scale.z)) < 1e-8)
        const spin = (drive.rotor * outer) / (outer - inner)
        assert.ok(Math.abs(Math.sin(spin) * drive.pitch - ball.matrixWorld.elements[1]) < 1e-8)
        assert.ok(
          Math.abs(
            (Math.sin(angle) * (outer + inner) * drive.pitch) / 2 +
              cage.position.y -
              ball.matrixWorld.elements[13],
          ) < 1e-8,
        )
      }
    },
  )
}
