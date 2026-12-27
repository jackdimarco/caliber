import { basename } from 'node:path'
import { dimensions } from '../../src/sizing.ts'
import { regulation } from '../../src/power.ts'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { models, catalog, type Caliber } from '../../scripts/catalog.ts'
import { fixture } from '../../scripts/fit.ts'
import { inertia } from '../../scripts/inertia.ts'
import { paths, register } from '../../scripts/register.ts'
import { reference } from '../../src/design.ts'
import { driveState, turnCrown } from '../../src/drive.ts'
import { beatsPerSecond, tau, train } from '../../src/mechanics.ts'
import { balanceInertia, load, loss, running, spiral, step } from '../../src/power.ts'
import { pairKey } from './clearance.ts'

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
void test('the movement atlas links every caliber to its measured registers', async () => {
  const atlas = await readFile(new URL('../../docs/movement-atlas.md', import.meta.url), 'utf8')
  const rows = atlas.split('\n').filter((line) => line.includes('-parts.csv)'))
  assert.equal(rows.length, models.length)
  for (const model of models) {
    const row = rows.find((line) => line.split('|')[1]?.trim() === reference[model])
    assert.ok(row, reference[model])
    const { inventoryPath, interfacesPath } = paths(model)
    const [parts, connections] = specification[model]
    assert.ok(row.includes('[' + String(parts) + '](' + basename(inventoryPath.pathname) + ')'))
    assert.ok(row.includes('[' + String(connections) + '](' + basename(interfacesPath.pathname) + ')'))
  }
})
const cache = new Map<string, number>()
for (const model of models) {
  void test(
    reference[model] + ' binds every solid to a connected part and meets every nominal gap',
    async () => {
      const { parts, connections } = catalog(model)
      assert.deepEqual([parts.size, connections.length], specification[model])
      assert.equal(new Set(connections.map(pairKey)).size, connections.length)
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
