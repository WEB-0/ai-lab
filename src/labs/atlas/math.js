// Small deterministic numerical primitives. Every screen can be replayed from its two controls.
export const labs = {}
export function add(id, question, formula, metric, x, y, compute) {
  const axis = ([label, min, max, start, step = 1]) => ({
    label,
    min,
    max,
    start,
    step,
    values: seq(Math.round((max - min) / step) + 1, (i) => +(min + i * step).toFixed(6)),
  })
  if (labs[id]) throw Error('Duplicate ' + id)
  labs[id] = { id, question, formula, metric, x: axis(x), y: axis(y), compute }
}
export const seq = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i))
export const sum = (a) => a.reduce((s, v) => s + v, 0),
  avg = (a) => sum(a) / a.length,
  dot = (a, b) => sum(a.map((v, i) => v * b[i])),
  sq = (x) => x * x
export const dist = (a, b) => Math.sqrt(sum(a.map((x, i) => sq(x - b[i])))),
  norm = (a) => Math.sqrt(dot(a, a))
export const arg = (a) => a.indexOf(Math.max(...a)),
  low = (a) => a.indexOf(Math.min(...a))
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
  sig = (x) => 1 / (1 + Math.exp(-x))
export const soft = (a) => {
  const m = Math.max(...a),
    e = a.map((x) => Math.exp(x - m))
  return e.map((x) => x / sum(e))
}
export const fmt = (x) =>
  Math.abs(x) > 0 && Math.abs(x) < 0.0001
    ? x.toExponential(2)
    : (+x.toFixed(4)).toLocaleString('en-US', { maximumFractionDigits: 4 })
export const list = (a) => a.map(fmt).join(' · '),
  rows = (a, prefix = '', zero = 1) => Object.fromEntries(a.map((v, i) => [prefix + (i + zero), v]))
export const rng =
  (s = 31) =>
  () =>
    (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
export function sample(p, r) {
  let v = r() * sum(p)
  for (let i = 0; i < p.length; i++) if ((v -= p[i]) < 0) return i
  return p.length - 1
}
export const R = (v, table, note, vis) => ({ v, table, note, vis })
export const plot = (title, points = [], lines = [], axes = ['x', 'y'], extra = {}) => ({
  type: 'plot',
  title,
  points,
  lines,
  axes,
  ...extra,
})
export const signal = (title, ...lines) =>
  plot(
    title,
    [],
    lines.map((a) => a.map((y, x) => [x + 1, y])),
    ['순서', '값'],
  )
export const grid = (title, arrays, w, labels, extra = {}) => ({
  type: 'grid',
  title,
  arrays,
  w,
  labels,
  ...extra,
})
export const net = (title, nodes, edges, extra = {}) => ({ type: 'net', title, nodes, edges, ...extra })
export const steps = (n = 12, k = 4) => ['반복 횟수', 0, n, k]
export function solve(M, y) {
  let a = M.map((r, i) => [...r, y[i]])
  for (let i = 0; i < a.length; i++) {
    let k = i
    for (let j = i + 1; j < a.length; j++) if (Math.abs(a[j][i]) > Math.abs(a[k][i])) k = j
    ;[a[i], a[k]] = [a[k], a[i]]
    let pivot = a[i][i] || 1e-10
    a[i] = a[i].map((v) => v / pivot)
    for (let j = 0; j < a.length; j++) if (i !== j) a[j] = a[j].map((v, l) => v - a[i][l] * a[j][i])
  }
  return a.map((row) => row.at(-1))
}
