import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decode, encode, preset, classify, evaluate, pilot } from '../src/labs/knn/model.ts'
import { advance, initial, trace, pack, unpack, stop, fn } from '../src/labs/descent/model.ts'
const catalogue = (file) =>
  JSON.parse(readFileSync(new URL('../src/catalog/' + file + '.json', import.meta.url)))
test('Each algorithm has one primary topic', () => {
  const a = catalogue('algorithms'),
    units = catalogue('units')
  assert.equal(units.length, 12)
  assert.equal(units.flatMap((u) => u.topics).length, 48)
  const ids = Array.from({ length: 175 }, (_, i) => i + 1)
  assert.deepEqual(
    a.map((i) => i.id),
    ids,
  )
  assert.deepEqual(
    units.flatMap((u) => u.topics.flatMap((t) => t.ids)).sort((a, b) => a - b),
    ids,
  )
  assert.equal(new Set(a.map((i) => i.category)).size, 7)
})
test('Gradient update, convergence, oscillation and divergence', () => {
  assert.equal(advance(-4, 0.2), -2.4)
  assert.equal(fn(advance(-4, 0.2)), 5.76)
  assert.equal(advance(-4, 0.5), 0)
  assert.equal(advance(-4, 1), 4)
  let a = -4,
    b = -4
  for (let i = 0; i < 20; i++) {
    a = advance(a, 0.2)
    b = advance(b, 1.1)
  }
  assert.equal(stop(a, 20), '수렴')
  assert.equal(stop(b, 20), '발산')
  assert.equal(stop(1, 100), '100단계 완료')
})
test('Shared trajectory preserves changes of learning rate', () => {
  const s = { ...initial, rates: [0.2, 0.7, 0.95, 0.5], rate: 0.21 }
  assert.deepEqual(unpack(pack(s)), s)
  assert.equal(trace(s).at(-1), 0)
  assert.deepEqual(unpack('w=foo&lr=76&steps=1999'), initial)
})
test('Pilot distances and changing votes', () => {
  const r = (k) => classify(pilot, { x: 200, y: 100 }, k)
  assert.deepEqual(
    r(3).ranking.map((p) => p.d2),
    [4, 16, 36, 64, 100],
  )
  assert.deepEqual(
    [1, 3, 5].map((k) => r(k).prediction),
    [false, true, false],
  )
  const tie = classify(
    [
      { id: 2, x: 201, y: 100, bad: true },
      { id: 1, x: 199, y: 100, bad: false },
    ],
    { x: 200, y: 100 },
    1,
  )
  assert.ok(tie.tied)
  assert.equal(tie.prediction, false)
})
test('Two classifiers agree in accuracy but disagree on two parts', () => {
  const a = evaluate(1),
    b = evaluate(3)
  assert.deepEqual([a.accuracy, b.accuracy, a.missed, b.missed, a.extra, b.extra], [95, 95, 1, 0, 0, 1])
  assert.equal(a.rows.filter((p, i) => p.prediction !== b.rows[i].prediction).length, 2)
})
test('Edited data, shared state and malformed input', () => {
  for (const data of ['parts', 'mixed', 'pilot']) {
    const s = { ...preset(data), query: { x: 215, y: 95 }, region: true }
    assert.deepEqual(decode(encode(s)), s)
    s.points = s.points.slice(0, 4)
    s.k = 3
    assert.deepEqual(decode(encode(s)), s)
  }
  assert.equal(decode('pts=175.85.1-175.85.0-201.113.1&set=pilot&k=2').points.length, 5)
  assert.equal(decode('k=7&x=-2&y=inf&set=pilot').k, 3)
})
import { trajectory, loss, gradient, status } from '../src/labs/descent/model.ts'
test('175 distinct concepts and examples', () => {
  const a = catalogue('algorithms')
  for (const key of ['definition', 'example']) {
    assert.equal(new Set(a.map((item) => item[key])).size, 175)
    assert.ok(a.every((item) => item[key].length > 18))
  }
})
test('3D trace agrees with both partial derivatives and saved camera', () => {
  const s = { ...initial, surface: true, rates: [0.2], camera: [-15, 49, 0.85] }
  assert.deepEqual(unpack(pack(s)), s)
  const path = trajectory(s)
  assert.deepEqual(gradient(path[0]), [-8, 3])
  assert.deepEqual(path[1], [-2.4, 2.4])
  assert.equal(loss(path[1]), 8.64)
  assert.equal(status([0, 1], 1), '')
  assert.equal(status([0.0001, 0], 70), '수렴')
  const section = { ...s, other: 0, rates: [0.2, 0.3, 0.7, 0.1] }
  assert.deepEqual(trajectory(section).map(loss), trace({ ...section, surface: false }).map(fn))
  const oneAxis = { ...s, rates: [0.5, 0.5, 0.5] }
  assert.deepEqual(trajectory(oneAxis).at(-1), [0, 0.375])
  assert.deepEqual(unpack(pack({ ...oneAxis, surface: false })).rates, oneAxis.rates)
})

import {
  analyze,
  decode as decodeLine,
  encode as encodeLine,
  initial as initialLine,
  lossSlice,
  minMSE,
  optimum,
  score,
  term,
} from '../src/labs/linear/model.ts'
test('Linear regression: printer example, residual signs, and a separate fifth observation', () => {
  const original = analyze({ a: 4, b: 6 })
  assert.deepEqual(
    original.rows.map((r) => r.predicted),
    [10, 14, 18, 22],
  )
  assert.deepEqual(
    original.rows.map((r) => r.residual),
    [0, 1, 1, 2],
  )
  assert.equal(original.sum, 6)
  assert.equal(original.mse, 1.5)
  assert.equal(original.test.predicted, 26)
  assert.equal(original.test.residual, 1)
  const shifted = analyze({ a: 4, b: 7 })
  assert.deepEqual(
    shifted.rows.map((r) => r.residual),
    [-1, 0, 0, 1],
  )
  assert.equal(shifted.mse, 0.5)
  assert.equal(shifted.test.predicted, 27)
  assert.equal(shifted.test.residual, 0)
  assert.equal(term(-1), '(−1)²')
  assert.deepEqual(
    [score(1.5), score(0.05), score(1.125), score(1.0075)],
    ['1.50', '0.05', '1.125', '1.0075'],
  )
})
test('Linear regression: both interactive curves agree with the direct formula for all 6161 lines', () => {
  assert.deepEqual(optimum, { a: 4.6, b: 5.5 })
  assert.equal(minMSE, 0.05)
  assert.equal(analyze(optimum).test.residual, -1.5)
  const acrossA = Array.from({ length: 101 }, (_, j) => lossSlice({ a: 0, b: j / 10 }, 'a'))
  let minima = 0
  for (let i = 0; i <= 60; i++) {
    const a = i / 10,
      acrossB = lossSlice({ a, b: 0 }, 'b')
    for (let j = 0; j <= 100; j++) {
      const b = j / 10
      const expected =
        ((10 - a - b) ** 2 + (15 - 2 * a - b) ** 2 + (19 - 3 * a - b) ** 2 + (24 - 4 * a - b) ** 2) / 4
      const { mse } = analyze({ a, b })
      assert.ok(Math.abs(expected - mse) < 1e-10)
      assert.ok(mse >= minMSE)
      if (mse === minMSE) minima++
      assert.equal(acrossA[j].samples[i].mse, mse)
      assert.equal(acrossB.samples[j].mse, mse)
      assert.ok(mse <= 4 * acrossA[j].stride && mse <= 4 * acrossB.stride)
    }
  }
  assert.equal(minima, 1)
})
test('Linear regression: parameters, selected record and both comparison modes round-trip', () => {
  for (const optimal of [false, true]) {
    const state = {
      a: 4.3,
      b: 7.4,
      selected: 1,
      errors: false,
      revealed: true,
      reference: optimal ? optimum : { a: 0, b: 10 },
      optimal,
    }
    assert.deepEqual(decodeLine(encodeLine(state)), state)
  }
  assert.deepEqual(decodeLine('a=Infinity&b=nan&x=0&ref=gibberish'), initialLine)
  assert.deepEqual(decodeLine('a=-1&b=55&x=1.1'), { ...initialLine, a: 0, b: 10 })
})

import {
  partials,
  nextLine,
  converged,
  train,
  frameAt,
  rates,
  readTraining,
  homeView,
  withTraining,
} from '../src/labs/linear/training.ts'
import { mseAt } from '../src/labs/linear/model.ts'
test('Both regression coefficients move from the same gradient, without slider rounding', () => {
  assert.deepEqual(partials(initialLine), { a: -56.5, b: -20 })
  assert.equal(mseAt(initialLine), 108.5)
  const first = nextLine(initialLine, 0.04)
  assert.deepEqual(first.next, { a: 4.26, b: 2.8 })
  assert.equal(analyze(first.next).mse, 12.797)
  assert.equal(first.clipped, false)
  assert.equal(nextLine(initialLine, 0.1).clipped, true)
  assert.deepEqual(train(optimum, 0.04).path, [optimum])
  for (const p of [
    { a: 2, b: 2 },
    { a: 4.538, b: 5.512 },
    { a: 5.2847, b: 7.55555 },
  ]) {
    for (const k of ['a', 'b']) {
      const slope = (mseAt({ ...p, [k]: p[k] + 1e-5 }) - mseAt({ ...p, [k]: p[k] - 1e-5 })) / 2e-5
      assert.ok(Math.abs(partials(p)[k] - slope) < 1e-7)
    }
  }
})
test('Every selectable learning rate descends to the printer optimum, including boundary starts', () => {
  for (const rate of rates) {
    for (const start of [
      initialLine,
      { a: 0, b: 0 },
      { a: 0, b: 10 },
      { a: 6, b: 10 },
      { a: 6, b: 0 },
      { a: 4, b: 6 },
      { a: 4, b: 7 },
    ]) {
      const run = train(start, rate)
      assert.ok(converged(run.path.at(-1)))
      assert.ok(Math.abs(mseAt(run.path.at(-1)) - 0.05) < 1e-7)
      for (const [i, p] of run.path.entries()) {
        assert.ok(p.a >= 0 && p.a <= 6 && p.b >= 0 && p.b <= 10)
        if (i) {
          assert.ok(mseAt(p) < mseAt(run.path[i - 1]))
          assert.ok(run.times[i] > run.times[i - 1])
        }
        assert.equal(frameAt(run, run.times[i]).line, p)
      }
    }
  }
})
test('Frame interpolation, reduced motion and deep links retain the correct iterate', () => {
  const run = train(initialLine, 0.04)
  assert.equal(frameAt(run, run.times[1] / 2).line.a, 3.13)
  assert.equal(frameAt(run, run.times[1] / 2, true).line.a, 2)
  const camera = [-41, 42, 1.15]
  const link = withTraining(encodeLine(initialLine), 0.08, 25, camera)
  assert.deepEqual(readTraining(link), { rate: 0.08, step: 25, camera })
  assert.deepEqual(readTraining('lr=4&step=-3&camera=11,-10,7'), {
    rate: 0.04,
    step: 0,
    camera: homeView,
  })
})
