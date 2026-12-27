import { architecture, fitGroup } from '../../src/sizing.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { models } from '../../scripts/catalog.ts'
import { stopwatch } from '../../src/functions.ts'
import { reference } from '../../src/design.ts'
import { beatsPerSecond, tau } from '../../src/mechanics.ts'
import { audit, moduleParts } from './clearance.ts'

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
