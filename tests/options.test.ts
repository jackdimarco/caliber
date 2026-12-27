import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildHash, fromHash } from '../src/collection.ts'
import { insertSample } from '../src/inserts.ts'
import {
  choose,
  crownStyle,
  openingScale,
  compatible,
  inscription,
  hasStitching,
  original,
  options,
  restore,
  reachable,
  sequence,
} from '../src/design.ts'
import type { Part } from '../src/design.ts'

function keys<T extends Part>(part: T) {
  return Object.keys(options[part]) as (keyof (typeof options)[T])[]
}

void test('a new build only advances one stage at a time, with earlier steps available to edit', () => {
  for (const [n, stage] of sequence.entries()) {
    for (const [j, other] of sequence.entries()) {
      assert.equal(reachable(stage, other), j <= n + 1)
    }
  }
})

void test('every part selection round trips and old builds acquire the new defaults', () => {
  const legacy = { dial: 'midnight', strap: 'espresso', metal: 'steel', stage: 'caliber' }
  assert.deepEqual(restore(JSON.stringify(legacy)), { ...original, strap: 'espresso' })
  for (const part of Object.keys(options) as Part[]) {
    for (const choice of keys(part)) {
      const build = { ...original }
      if (choice === 'linea' || choice === 'miniature' || choice === 'smallFrame')
        choose(build, 'caliber', 'formManual')
      if (choice === 'shortFrame' || choice === 'tallFrame') choose(build, 'caliber', 'classicForm')
      if (choice === 'small' || choice === 'tiny') choose(build, 'caliber', 'petiteManual')
      if (['petite', 'grace', 'midsize', 'medium'].includes(String(choice)))
        choose(build, 'caliber', 'compactManual')
      if (choice === 'white') choose(build, 'metal', 'rose')
      if (part === 'handMetal') choose(build, 'dial', 'ivory')
      choose(build, part, choice)
      assert.equal(build[part], choice)
      assert.deepEqual(restore(JSON.stringify(build)), build)
    }
  }
})

void test('the matched crown follows the case while an explicit grip stays put', () => {
  const build = { ...original }
  for (const [shape, grip] of [
    ['pebble', 'fineGrip'],
    ['pelagic', 'deepGrip'],
    ['octagon', 'cutGrip'],
    ['gallery', 'coinGrip'],
  ] as const) {
    choose(build, 'shape', shape)
    assert.equal(crownStyle(build), grip)
  }
  choose(build, 'crown', 'cutGrip')
  for (const profile of keys('shape')) {
    choose(build, 'shape', profile)
    assert.equal(crownStyle(build), 'cutGrip')
  }
  assert.ok(openingScale('pebble', 'compact', 'sweep') < 0.91)
  assert.ok(openingScale('pebble', 'compact', 'calendar') * 15.09 > 12.66 + 1.762)
})

void test('dive bezels leave a realistic dial opening that still clears the date and small seconds', () => {
  for (const bezel of ['ceramic', 'inlet'] as const)
    for (const [size, width] of [
      ['classic', 39],
      ['broad', 41],
      ['large', 42],
    ] as const) {
      for (const caliber of ['sweep', 'manual', 'chronograph'] as const) {
        const share = (2 * 16.64 * openingScale('pelagic', size, caliber, bezel)) / width
        assert.ok(share > 0.71 && share < 0.76, [bezel, size, caliber, share].join(' '))
      }
      assert.ok(16.35 * openingScale('pelagic', size, 'calendar', bezel) > 12.66 + 1.762)
    }
})

void test('old GMT builds and links keep the watch and drop the city selection', () => {
  const watch = { ...original, stage: 'complete', caliber: 'world', dial: 'ivory', handMetal: 'blued' }
  const saved = restore(JSON.stringify({ ...watch, zone: 'tokyo' }))
  assert.deepEqual(saved, watch)
  assert.deepEqual(fromHash('#watch=1&caliber=world&dial=ivory&handMetal=blued&zone=london'), watch)
  assert.doesNotMatch(buildHash(saved), /zone=/)
})

void test('changing a case, dial or metal keeps every compatible selection and resolves conflicts', () => {
  for (const [part, dependent] of [
    ['shape', 'bezel'],
    ['metal', 'accent'],
    ['dial', 'handMetal'],
  ] as const) {
    for (const selected of keys(dependent)) {
      for (const next of keys(part)) {
        const watch = { ...original, [dependent]: selected }
        if (!compatible(watch, part, next)) continue
        const expected = compatible({ ...watch, [part]: next }, dependent, selected)
        choose(watch, part, next)
        assert.equal(watch[part], next)
        assert.equal(watch[dependent] === selected, expected)
        assert.ok(compatible(watch, dependent, watch[dependent]))
        assert.ok(keys(dependent).filter((k) => compatible(watch, dependent, k)).length >= 2)
      }
    }
  }
})

void test('legacy mixed finishes survive reload until their base is changed', () => {
  const legacy = {
    ...original,
    stage: 'complete',
    dial: 'onyx',
    handMetal: 'blued',
    metal: 'yellow',
    accent: 'sun',
    shape: 'octagon',
    bezel: 'fluted',
  }
  const watch = restore(JSON.stringify(legacy))
  assert.deepEqual(watch, legacy)
  choose(watch, 'shape', 'tonneau')
  choose(watch, 'dial', 'wine')
  choose(watch, 'metal', 'rose')
  assert.equal(watch.bezel, 'satin')
  assert.equal(watch.accent, 'matching')
  assert.equal(watch.handMetal, 'gold')
})

void test('restoring an older build keeps the watch and discards its timing adjustment', () => {
  for (const caliber of ['manual', 'automatic']) {
    const watch = { ...original, caliber, stage: 'complete', signature: 'JD', metal: 'rose', dial: 'drift' }
    for (const rate of [-20, 0, 20]) {
      const regulation = { rate, epoch: 1768000000000, offset: 36.5 }
      assert.deepEqual(restore(JSON.stringify({ ...watch, regulation })), watch)
    }
  }
})

void test('every finish carries Caliber by default and custom identities survive old and new links', () => {
  for (const dial of keys('dial')) {
    const watch = { ...original, dial, stage: 'complete' as const }
    assert.equal(inscription(watch), 'Caliber')
    for (const emblem of keys('emblem')) {
      for (const signature of ['', 'J. DiMarco']) {
        const build = { ...watch, emblem, signature }
        assert.equal(inscription(build), signature || (emblem === 'house' ? 'Caliber' : ''))
        assert.deepEqual(fromHash(buildHash(build)), build)
      }
    }
  }
  const legacy = { ...original, emblem: 'unsigned', typeface: 'modern' }
  assert.deepEqual(restore(JSON.stringify(legacy)), original)
  const signed = restore(JSON.stringify({ ...legacy, signature: 'Jane' }))
  assert.equal(signed.emblem, 'bare')
  assert.equal(signed.typeface, 'modern')
  assert.deepEqual(fromHash('#watch=1&signature=Jane'), { ...signed, stage: 'complete' })
  assert.equal(fromHash('#watch=1&emblem=unsigned')?.emblem, 'house')
  assert.equal(restore(JSON.stringify({ ...legacy, logo: 'a'.repeat(1024) })).emblem, 'bare')
})

void test('framed dials release the timing ring and stitched bands alone expose thread choices', () => {
  for (const shape of ['plaza', 'portico'] as const) {
    const watch = { ...original, bezel: 'ceramic' as const, bezelMinute: 38 }
    choose(watch, 'shape', shape)
    assert.equal(watch.bezel, 'satin')
    assert.equal(watch.bezelMinute, 0)
    assert.deepEqual(
      keys('bezel').filter((key) => compatible(watch, 'bezel', key)),
      ['smooth', 'stepped', 'satin', 'pave', 'channel'],
    )
    assert.deepEqual(fromHash('#watch=1&bezel=ceramic&minute=38&shape=' + shape), {
      ...watch,
      stage: 'complete',
    })
  }
  assert.deepEqual(keys('band').filter(hasStitching), ['leather', 'textile', 'sail', 'wrap'])
})

void test('ceramic inserts have distinct samples and preserve bezel rotation in saves and links', () => {
  const choices = keys('insert')
  assert.equal(new Set(choices.map(insertSample)).size, choices.length)
  const watch = { ...original, stage: 'complete' as const, bezel: 'ceramic' as const, bezelMinute: 53 }
  for (const insert of choices) {
    choose(watch, 'insert', insert)
    assert.equal(watch.insert, insert)
    assert.equal(watch.bezelMinute, 53)
    assert.deepEqual(restore(JSON.stringify(watch)), watch)
    assert.deepEqual(fromHash(buildHash(watch)), watch)
  }
})

void test('part buttons have distinct keys for selection and swatch styling', () => {
  const buttons = Object.values(options).flatMap((choices) => Object.keys(choices))
  assert.deepEqual([...new Set(buttons)], buttons)
})
