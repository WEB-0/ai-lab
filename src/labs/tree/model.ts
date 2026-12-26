import {
  bounds,
  classify,
  decode as readParts,
  encode as writeParts,
  preset,
  type Experiment,
  type Part,
  type Position,
} from '../knn/model.ts'

export type Axis = keyof Position
export type Rule = { axis: Axis; cut: number }
export type Counts = { n: number; good: number; bad: number; impurity: number; prediction: boolean }
export type Candidate = Rule & { yes: Counts; no: Counts; after: number; gain: number }
export type Area = { left: number; right: number; top: number; bottom: number }
export type Node = {
  id: string
  points: Part[]
  stats: Counts
  area: Area
  options: Candidate[]
  order: number
  split?: Candidate
  yes?: Node
  no?: Node
}
export type State = Experiment & {
  depth: number
  rules: Record<string, Rule>
  focus: string
  stage: number | null
  fill: boolean
  neighbors: boolean
}
export const dimension = { x: '폭', y: '높이' }
export const verdict = (bad: boolean) => (bad ? '불량' : '정상')
export const threshold = (v: number) => (v / 10).toFixed(Number.isInteger(v) ? 1 : 2)
export const question = (r: Rule) => dimension[r.axis] + ' ≤ ' + threshold(r.cut)
export const digits = (x: number) => x.toFixed(4)
export const agrees = (a: Rule, b: Rule) => a.axis === b.axis && a.cut === b.cut
export const rootArea = { left: bounds.x[0], right: bounds.x[1], bottom: bounds.y[0], top: bounds.y[1] }
export function counts(pts: Part[]): Counts {
  const n = pts.length
  const bad = pts.filter((p) => p.bad).length,
    good = n - bad
  return { n, bad, good, impurity: n ? (2 * bad * good) / (n * n) : 0, prediction: bad >= good }
}
// Candidate thresholds are exact midpoints of adjacent *distinct* part measurements.
// The source coordinates are integer tenths of a millimetre, so .5 is exact as well.
export function candidates(pts: Part[]) {
  const before = counts(pts)
  const choices: Candidate[] = []
  if (before.impurity === 0) return choices
  for (const axis of ['x', 'y'] as const) {
    const values = [...new Set(pts.map((p) => p[axis]))].sort((a, b) => a - b)
    for (let i = 1; i < values.length; i++) {
      const cut = (values[i - 1] + values[i]) / 2
      const yes = counts(pts.filter((p) => p[axis] <= cut))
      const no = counts(pts.filter((p) => p[axis] > cut))
      const after = (yes.n * yes.impurity + no.n * no.impurity) / before.n
      choices.push({ axis, cut, yes, no, after, gain: Math.max(0, before.impurity - after) })
    }
  }
  // Stable order breaks ties by width first, then the lower threshold.
  return choices.sort((a, b) => (Math.abs(a.gain - b.gain) < 1e-12 ? 0 : b.gain - a.gain))
}
function node(id: string, points: Part[], area: Area): Node {
  return { id, points, area, stats: counts(points), options: [], order: 0 }
}
export function grow(s: State, limit = Infinity) {
  const root = node('r', s.points, rootArea)
  const nodes: Node[] = [root],
    questions: Node[] = []
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    if (n.id.length > s.depth || n.stats.impurity === 0) continue
    n.options = candidates(n.points)
    const custom = s.rules[n.id]
    const split = (custom && n.options.find((o) => agrees(o, custom))) || n.options[0]
    if (!split || questions.length >= limit) continue
    n.order = questions.push(n)
    n.split = split
    const { axis, cut } = split
    const alongX = axis === 'x'
    n.yes = node(
      n.id + '0',
      n.points.filter((p) => p[axis] <= cut),
      { ...n.area, [alongX ? 'right' : 'top']: cut },
    )
    n.no = node(
      n.id + '1',
      n.points.filter((p) => p[axis] > cut),
      { ...n.area, [alongX ? 'left' : 'bottom']: cut },
    )
    nodes.push(n.yes, n.no)
  }
  const leaves = nodes.filter((n) => !n.split)
  const correct = leaves.reduce((total, n) => total + Math.max(n.stats.good, n.stats.bad), 0)
  return { root, nodes, questions, leaves, correct }
}
export type Tree = ReturnType<typeof grow>
export function follow(tree: Tree, q: Position) {
  let n = tree.root
  const path: Node[] = [n]
  const answers: boolean[] = []
  while (n.split) {
    const yes: boolean = q[n.split.axis] <= n.split.cut
    answers.push(yes)
    n = yes ? n.yes! : n.no!
    path.push(n)
  }
  return { answers, path, leaf: n, prediction: n.stats.prediction }
}
export type Route = ReturnType<typeof follow>
export function changeRule(s: State, n: Node, r: Rule | null): State {
  // Old descendants refer to different subsets after a parent is changed.
  const rules = Object.fromEntries(Object.entries(s.rules).filter(([id]) => !id.startsWith(n.id)))
  if (r && n.options.some((o) => agrees(r, o)) && !agrees(n.options[0], r))
    rules[n.id] = { axis: r.axis, cut: r.cut }
  return { ...s, rules, focus: n.id, stage: null }
}
export function example(): State {
  return {
    ...preset('mixed'),
    query: { x: 197, y: 94 },
    depth: 2,
    stage: null,
    fill: true,
    neighbors: false,
    rules: {},
    focus: 'r',
  }
}
export function encode(s: State) {
  const p = new URLSearchParams(writeParts(s))
  p.set('depth', String(s.depth))
  if (!s.fill) p.set('fill', '0')
  if (s.neighbors) p.set('near', '1')
  if (s.stage !== null) p.set('stage', String(s.stage))
  if (s.focus !== 'r') p.set('focus', s.focus)
  for (const [id, r] of Object.entries(s.rules)) p.set(id, r.axis + String(r.cut * 2))
  return p.toString()
}
export function decode(raw: string): State {
  const p = new URLSearchParams(raw)
  if (!p.has('set')) p.set('set', 'mixed')
  if (p.get('set') === 'mixed') {
    if (!p.has('x')) p.set('x', '19.7')
    if (!p.has('y')) p.set('y', '9.4')
  }
  const s: State = { ...example(), ...readParts(p.toString()) }
  const depth = Number(p.get('depth'))
  if ([1, 2, 3].includes(depth)) s.depth = depth
  s.fill = p.get('fill') !== '0'
  s.neighbors = p.get('near') === '1'
  for (const [key, value] of p) {
    if (/^r[01]{0,2}$/.test(key) && /^[xy]\d{3}$/.test(value)) {
      s.rules[key] = { axis: value[0] as Axis, cut: Number(value.slice(1)) / 2 }
    }
  }
  const full = grow(s)
  for (const [id, r] of Object.entries(s.rules)) {
    const n = full.questions.find((v) => v.id === id)
    if (!n || !agrees(r, n.split!) || agrees(r, n.options[0])) delete s.rules[id]
  }
  const stage = Number(p.get('stage'))
  if (p.has('stage') && Number.isInteger(stage) && stage >= 0 && stage < full.questions.length)
    s.stage = stage
  const focus = p.get('focus')
  if (focus && (s.stage === null ? full : grow(s, s.stage)).nodes.some((v) => v.id === focus))
    s.focus = focus
  return s
}
// Find a nearby counterexample on the same 0.1 mm grid as the KNN controls.
export function disagreement(s: State, tree: Tree) {
  const grid: Position[] = []
  for (let x = bounds.x[0]; x <= bounds.x[1]; x++)
    for (let y = bounds.y[0]; y <= bounds.y[1]; y++) grid.push({ x, y })
  const distance = (p: Position) => (p.x - s.query.x) ** 2 + (p.y - s.query.y) ** 2
  grid.sort((a, b) => distance(a) - distance(b))
  let backup: Position | null = null
  for (const q of grid) {
    if (!distance(q)) continue
    const votes = classify(s.points, q, s.k)
    if (follow(tree, q).prediction !== votes.prediction) {
      if (votes.ranking[0].d2 >= 9 && !votes.tied) return q
      if (!backup) backup = q
    }
  }
  return backup
}
