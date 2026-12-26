import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classify,
  preset,
  decode as decodeKnn,
  encode as encodeKnn,
  toPart,
} from '../src/labs/knn/model.ts'
import {
  counts,
  candidates,
  example,
  grow,
  follow,
  threshold,
  changeRule,
  decode,
  encode,
  disagreement,
} from '../src/labs/tree/model.ts'

test('The two classifiers use identical parts and disagree for the opening test part', () => {
  const s = example(),
    t = grow(s),
    r = follow(t, s.query)
  assert.equal(s.points, preset('mixed').points)
  assert.equal(s.points.length, 30)
  assert.equal(t.correct, 21)
  assert.deepEqual(
    t.questions.map((n) => [n.order, n.split.axis, threshold(n.split.cut)]),
    [
      [1, 'x', '18.5'],
      [2, 'y', '10.8'],
      [3, 'y', '9.65'],
    ],
  )
  assert.deepEqual(r.answers, [false, true])
  assert.equal(r.leaf.stats.n, 8)
  assert.equal(r.leaf.stats.bad, 6)
  assert.equal(r.prediction, true)
  const knn = classify(s.points, s.query, s.k)
  assert.equal(knn.good, 3)
  assert.equal(knn.prediction, false)
  assert.deepEqual(
    knn.voters.map((p) => p.id),
    [4, 3, 18, 17, 1],
  )
  assert.equal(t.root.options.length, 46)
  assert.equal(t.root.split.gain.toFixed(4), '0.0450')
  assert.equal(t.root.split.after.toFixed(4), '0.4528')
})
test('Every split is local, nonempty and maximises weighted Gini reduction at that node', () => {
  for (const set of ['mixed', 'pilot', 'parts']) {
    for (const depth of [1, 2, 3]) {
      const s = { ...example(), ...preset(set), depth }
      const tree = grow(s)
      for (const n of tree.questions) {
        assert.ok(n.yes.stats.n > 0 && n.no.stats.n > 0)
        assert.ok(n.id.length <= depth)
        assert.equal(n.stats.n, n.yes.stats.n + n.no.stats.n)
        for (const q of n.options) {
          const g = (p) => 1 - (p.good / p.n) ** 2 - (p.bad / p.n) ** 2
          const gain = g(n.stats) - (g(q.yes) * q.yes.n + g(q.no) * q.no.n) / n.stats.n
          assert.ok(Math.abs(q.gain - gain) < 1e-12)
          assert.ok(q.gain <= n.split.gain + 1e-12)
        }
      }
      for (let step = 0; step <= tree.questions.length; step++) {
        const partial = grow(s, step)
        assert.equal(partial.questions.length, step)
        assert.equal(partial.leaves.length, step + 1)
        assert.deepEqual(
          partial.questions.map((n) => n.id),
          tree.questions.slice(0, step).map((n) => n.id),
        )
        const assigned = partial.leaves.flatMap((n) => n.points)
        assert.equal(assigned.length, s.points.length)
        assert.equal(new Set(assigned).size, s.points.length)
        assert.equal(
          s.points.filter((p) => follow(partial, p).prediction === p.bad).length,
          partial.correct,
        )
      }
      for (let x = 175; x <= 225; x++)
        for (let y = 85; y <= 115; y++) {
          const areas = tree.leaves.filter(
            ({ area: a }) =>
              (a.left === 175 || x > a.left) &&
              x <= a.right &&
              (a.bottom === 85 || y > a.bottom) &&
              y <= a.top,
          )
          assert.equal(areas.length, 1)
          assert.equal(areas[0], follow(tree, { x, y }).leaf)
        }
    }
  }
})
test('Pure leaves, ties, midpoint equality, duplicate measurements, and the limits of the comparison grid', () => {
  const t = grow({ ...example(), ...preset('parts') })
  assert.equal(t.questions.length, 1)
  assert.equal(t.correct, 30)
  assert.equal(follow(t, { x: 200, y: 90 }).prediction, false)
  assert.equal(follow(t, { x: 201, y: 90 }).prediction, true)
  assert.equal(candidates(preset('pilot').points)[0].axis, 'x')
  const points = [
    [180, 85, 0],
    [180, 90, 1],
    [180, 92, 1],
    [180, 95, 0],
  ].map(toPart)
  assert.equal(counts(points).prediction, true)
  assert.deepEqual(
    candidates(points).map((o) => o.axis),
    ['y', 'y', 'y'],
  )
  const s = { ...example(), points: points.map((p) => ({ ...p, bad: false })), k: 3 }
  assert.equal(grow(s).questions.length, 0)
  assert.equal(disagreement(s, grow(s)), null)
  assert.equal(counts([]).impurity, 0)
  const raw = decode('set=pilot&pts=190.100.0-190.100.1-203.88.1&r=x001&depth=7&focus=r1111&stage=bad')
  assert.equal(raw.points, preset('pilot').points)
  assert.equal(raw.depth, 2)
  assert.deepEqual(raw.rules, {})
  assert.equal(raw.stage, null)
  assert.equal(raw.focus, 'r')
})
test('Manual changes rebuild only descendants and links preserve custom parts, depth and progress', () => {
  let s = example()
  const full = grow(s)
  s = changeRule(s, full.root.yes, full.root.yes.options[1])
  s = changeRule(s, full.root.no, full.root.no.options[1])
  assert.deepEqual(Object.keys(s.rules), ['r0', 'r1'])
  s = changeRule(s, full.root, full.root.options[1])
  assert.deepEqual(Object.keys(s.rules), ['r'])
  assert.equal(grow(s).root.split.axis, 'y')
  const other = {
    ...example(),
    ...preset('pilot'),
    depth: 3,
    fill: false,
    neighbors: true,
    focus: 'r0',
    stage: 1,
  }
  other.points = [...other.points, { x: 190, y: 98, bad: false, id: 6 }]
  for (const current of [s, other]) {
    assert.deepEqual(decode(encode(current)), current)
    assert.deepEqual(decodeKnn(encode(current)).points, current.points)
    assert.deepEqual(decode(encodeKnn(current)).points, current.points)
  }
  const q = disagreement(s, grow(s))
  assert.ok(q)
  assert.notEqual(follow(grow(s), q).prediction, classify(s.points, q, s.k).prediction)
})
