import test from 'node:test'
import assert from 'node:assert/strict'
import { labs } from '../src/labs/atlas/math.js'
import { image, train, delta } from '../src/labs/atlas/color.js'
import '../src/labs/atlas/paths.js'
import '../src/labs/atlas/classify.js'
import '../src/labs/atlas/groups.js'
import '../src/labs/atlas/series.js'
import '../src/labs/atlas/neural.js'
import '../src/labs/atlas/text.js'
import '../src/labs/atlas/vision.js'
import '../src/labs/atlas/policy.js'
import '../src/labs/atlas/generate.js'
import '../src/labs/atlas/language.js'
test('Full coverage, two adjustable parameters and finite results', () => {
  const ids = Object.keys(labs)
    .map(Number)
    .concat([15, 19, 25, 35, 69])
    .sort((a, b) => a - b)
  assert.deepEqual(
    ids,
    Array.from({ length: 175 }, (_, i) => i + 1),
  )
  let cases = 0
  for (const { id, compute, x, y } of Object.values(labs)) {
    assert.ok(x.values.includes(x.start) && y.values.includes(y.start), String(id))
    const values = new Set(),
      second = new Set()
    for (const a of x.values)
      for (const b of process.env.SWEEP ? y.values : [y.start]) {
        const out = compute(a, b)
        assert.ok(
          Number.isFinite(out.v) && Object.values(out.table).every(Number.isFinite),
          [id, a, b].join('/'),
        )
        if (b === y.start) values.add(out.v.toFixed(6))
        if (process.env.SWEEP && out.vis)
          assert.ok(!JSON.stringify(out.vis).includes('null'), [id, a, b].join('/'))
        cases++
      }
    assert.ok(values.size > 1, 'first axis ' + id)
    for (const a of [x.start, x.max])
      for (const b of [y.min, y.max]) {
        const out = compute(a, b)
        second.add(JSON.stringify(out))
      }
    assert.ok(second.size > 1, 'controls ' + id)
  }
  console.log(cases + ' cases checked')
})
test('K-means assigns the nearest centre and converges without increasing the loss', () => {
  for (let k = 2; k <= 16; k++) {
    const steps = train(image, k, 1)
    assert.equal(steps.at(-1).changed, 0)
    for (const [n, s] of steps.entries()) {
      if (n) assert.ok(s.J <= steps[n - 1].J + 1e-8)
      assert.equal(
        s.counts.reduce((a, b) => a + b),
        image.length,
      )
      for (let i = 0; i < image.length; i += 113)
        assert.equal(delta(image[i], s.C[s.L[i]]), Math.min(...s.C.map((c) => delta(image[i], c))))
    }
  }
})
test('An admissible A* heuristic and Dijkstra choose equal costs', () => {
  for (let b = 1; b <= 5; b++)
    for (const w of [0, 0.5, 1])
      assert.equal(labs[3].compute(w, b).table['총비용'], labs[2].compute(4, b).v)
  assert.equal(labs[2].compute(9, 3).v, 24)
  assert.equal(labs[2].compute(1, 3).v, 16)
})
test('Confusion matrix distinguishes two 95 percent results', () => {
  const a = labs[32].compute(0.5, 1),
    b = labs[32].compute(0.5, 3)
  assert.equal(a.v, 95)
  assert.equal(b.v, 95)
  assert.deepEqual(Object.values(a.table), [0, 1, 0, 19])
  assert.deepEqual(Object.values(b.table), [1, 0, 1, 18])
})
test('Reference calculations across the curriculum', () => {
  assert.equal(labs[16].compute(5, 39).v < 1e-14, true)
  assert.equal(labs[37].compute(0.25, 3).v, 0)
  assert.equal(labs[55].compute(7, 2).v, 9 / 14)
  assert.equal(labs[68].compute(1, 0.5).v, 4)
  assert.equal(labs[84].compute(100, 3).v, 0)
  assert.equal(labs[102].compute(4, 0).v, 2)
  assert.equal(labs[102].compute(4, 1).v, 1)
  assert.equal(labs[118].compute(0.6, 4).v, 0.6)
  assert.equal(labs[132].compute(0.9, 1).v, 1.2)
  assert.equal(labs[145].compute(20, 2).v, 0)
  assert.equal(labs[159].compute(1, 1).table['쌓인다'], 0)
  assert.equal(labs[174].compute(1, 8).v, 0)
  assert.equal(labs[175].compute(6, 1).v, 7)
})
