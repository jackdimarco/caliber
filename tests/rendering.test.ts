import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pixelBudget } from '../src/rendering.ts'

void test('buffer resolution follows sustained frame pressure and recovers without oscillating', () => {
  const budget = pixelBudget()
  const scale = () => budget.scale(390, 844, 3, true)
  const native = scale()
  assert.ok(Math.floor(390 * native) * Math.floor(844 * native) <= 1500000)
  for (const ms of [90, 8, 10, 1400, 11, 18, 30, 12]) assert.equal(budget.sample(ms), false)
  for (let i = 0; i < 9; i++) assert.equal(budget.sample(35), false)
  assert.ok(budget.sample(35))
  const low = scale()
  assert.ok(low < native)
  assert.equal(budget.scale(390, 844, 3, true, true), native)
  for (let i = 0; i < 179; i++) assert.equal(budget.sample(16.7), false)
  assert.equal(scale(), low)
  assert.ok(budget.sample(16.7))
  assert.equal(scale(), native)
  for (let i = 0; i < 100; i++) budget.sample(34)
  assert.ok(scale() >= 1)
  assert.ok(budget.scale(8000, 4000, 2, false) * 8000 <= 2900)
})
