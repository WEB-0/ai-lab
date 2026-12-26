// All coordinates are stored in tenths of a millimetre. This makes distance ties exact.
export type Position = { x: number; y: number }
export type Part = Position & { id: number; bad: boolean }
export type DataSet = 'parts' | 'pilot' | 'mixed'
export type Experiment = {
  query: Position
  k: number
  data: DataSet
  points: Part[]
  region: boolean
}
export const bounds = { x: [175, 225], y: [85, 115] } as const
export const sets = { parts: '기본 데이터', mixed: '섞인 데이터', pilot: '수업용 데이터' }
export const mm = (value: number) => (value / 10).toFixed(1)
export const clamp = (v: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, v)))
export const toPart = ([x, y, bad]: number[], i: number): Part => ({ id: i + 1, x, y, bad: !!bad })
export const pilot = [
  [202, 100, 0],
  [200, 104, 1],
  [194, 100, 1],
  [200, 92, 0],
  [206, 92, 0],
].map(toPart)
export const evaluation = [
  [200, 100, 1],
  [201, 100, 0],
  ...Array.from({ length: 18 }, (_, i) => [204 + Math.floor(i / 3), 93 + (i % 3), 0]),
].map(toPart)
const base = [
  [197, 103, 0],
  [204, 102, 1],
  [202, 95, 1],
  [194, 97, 0],
  [198, 108, 0],
  [179, 104, 0],
  [181, 110, 0],
  [184, 106, 0],
  [186, 112, 0],
  [190, 109, 0],
  [192, 105, 0],
  [188, 102, 0],
  [182, 99, 0],
  [186, 96, 0],
  [179, 93, 0],
  [184, 89, 0],
  [191, 91, 0],
  [196, 88, 0],
  [207, 111, 1],
  [212, 107, 1],
  [209, 103, 1],
  [215, 112, 1],
  [216, 102, 1],
  [221, 108, 1],
  [222, 99, 1],
  [211, 98, 1],
  [206, 92, 1],
  [215, 94, 1],
  [220, 89, 1],
  [210, 88, 1],
].map(toPart)
const mixed = base.map((p, i) =>
  [1, 4, 6, 8, 10, 13, 16, 18, 20, 23, 25, 27].includes(i) ? { ...p, bad: !p.bad } : p,
)
export function preset(data: DataSet = 'parts'): Experiment {
  const points = data === 'pilot' ? pilot : data === 'parts' ? base : mixed
  return { data, points, query: { x: 200, y: 100 }, k: data === 'pilot' ? 3 : 5, region: false }
}
export const oddKs = (n: number) => [1, 3, 5, 7, 9].filter((k) => k <= n)
export const distance2 = (a: Position, b: Position) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export function classify(pts: Part[], q: Position, k: number) {
  const ranking = pts
    .map((p) => ({ ...p, d2: distance2(q, p) }))
    .sort((a, b) => a.d2 - b.d2 || a.id - b.id)
  const voters = ranking.slice(0, k)
  const bad = voters.filter((p) => p.bad).length
  return {
    ranking,
    voters,
    bad,
    good: k - bad,
    prediction: bad > k / 2,
    tied: k < ranking.length && ranking[k - 1].d2 === ranking[k].d2,
  }
}
export type Classification = ReturnType<typeof classify>
export function evaluate(k: number) {
  const rows = evaluation.map((p) => ({ ...p, prediction: classify(pilot, p, k).prediction }))
  const missed = rows.filter((p) => p.bad && !p.prediction).length
  const extra = rows.filter((p) => !p.bad && p.prediction).length
  return { k, rows, missed, extra, accuracy: (100 * (rows.length - missed - extra)) / rows.length }
}
export function encode(s: Experiment) {
  const p = new URLSearchParams({ set: s.data, k: String(s.k), x: mm(s.query.x), y: mm(s.query.y) })
  if (s.region) p.set('area', '1')
  if (s.points !== preset(s.data).points)
    p.set('pts', s.points.map((t) => [t.x, t.y, Number(t.bad)].join('.')).join('-'))
  return p.toString()
}
export function decode(raw: string): Experiment {
  const p = new URLSearchParams(raw)
  const s = preset(p.get('set') === 'pilot' ? 'pilot' : p.get('set') === 'mixed' ? 'mixed' : 'parts')
  const rows = (p.get('pts') ?? '').split('-')
  if (rows.length >= 3 && rows.length <= 60 && rows.every((r) => /^\d{3}\.\d{2,3}\.[01]$/.test(r))) {
    const pts = rows.map((r, i) => toPart(r.split('.').map(Number), i))
    if (
      pts.every((t) => t.x >= 175 && t.x <= 225 && t.y >= 85 && t.y <= 115) &&
      new Set(pts.map((t) => t.x + '-' + t.y)).size === pts.length
    )
      s.points = pts
  }
  for (const key of ['x', 'y'] as const) {
    const v = p.get(key)
    if (v && Number.isFinite(Number(v)))
      s.query[key] = clamp(Number(v) * 10, bounds[key][0], bounds[key][1])
  }
  s.k = oddKs(s.points.length).includes(Number(p.get('k')))
    ? Number(p.get('k'))
    : Math.min(s.k, oddKs(s.points.length).at(-1)!)
  s.region = p.get('area') === '1'
  return s
}
