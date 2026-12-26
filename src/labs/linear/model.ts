// Manual sliders use tenths. Learning keeps floating-point parameters throughout.
export const observed = [10, 15, 19, 24] as const
export const testSample = { x: 5, y: 27 } as const
export const bounds = { a: [0, 6], b: [0, 10] } as const
export type Line = { a: number; b: number }
export type Entry = ReturnType<typeof measurement>
export type State = Line & {
  selected: number
  errors: boolean
  revealed: boolean
  reference: Line | null
  optimal: boolean
}

export const initial: State = {
  a: 2,
  b: 2,
  selected: 4,
  errors: true,
  revealed: false,
  reference: null,
  optimal: false,
}
export function parameter(key: keyof Line, n: number) {
  const [lo, hi] = bounds[key]
  return Math.round(Math.min(hi, Math.max(lo, n)) * 10) / 10
}
// Remove floating-point noise only for display and for the calculation table.
const clean = (v: number) => Math.round(v * 1e12) / 1e12
export function predict({ a, b }: Line, x: number) {
  return a * x + b
}
function measurement(line: Line, x: number, y: number) {
  const predicted = clean(predict(line, x))
  const residual = clean(y - predicted)
  return { x, y, predicted, residual, squared: clean(residual * residual) }
}
export function mseAt(line: Line) {
  let sum = 0
  for (let i = 0; i < observed.length; i++) sum += (predict(line, i + 1) - observed[i]) ** 2
  return sum / observed.length
}
export function analyze(line: Line) {
  const rows = observed.map((y, i) => measurement(line, i + 1, y))
  const mse = clean(mseAt(line))
  return { rows, sum: clean(mse * rows.length), mse, test: measurement(line, testSample.x, testSample.y) }
}
function leastSquares(): Line {
  const meanX = (observed.length + 1) / 2
  const meanY = observed.reduce<number>((sum, y) => sum + y, 0) / observed.length
  const cov = observed.reduce<number>((sum, y, i) => sum + (i + 1 - meanX) * (y - meanY), 0)
  const variance = observed.reduce<number>((sum, _, i) => sum + (i + 1 - meanX) ** 2, 0)
  const a = cov / variance
  return { a, b: meanY - a * meanX }
}
// This particular data set has an exact minimizer on the sliders' 0.1 grid.
export const optimum = leastSquares()
export const minMSE = analyze(optimum).mse
export const short = (v: number) => String(Number(v.toFixed(3))).replace('-', '−')
export const signed = (v: number) => (v >= 0.0005 ? '+' + short(v) : short(v))
export const score = (v: number) =>
  v
    .toFixed(4)
    .replace(/(\.\d{2}\d*?)0+$/, '$1')
    .replace('-', '−')
export const term = (v: number) => (v < 0 ? '(' + short(v) + ')²' : short(v) + '²')
export const equation = ({ a, b }: Line) => 'ŷ = ' + short(a) + 'x + ' + short(b)

export function encode(s: State) {
  const p = new URLSearchParams({ a: String(s.a), b: String(s.b), x: String(s.selected) })
  if (!s.errors) p.set('errors', '0')
  if (s.revealed) p.set('test', '1')
  if (s.optimal) p.set('ref', 'best')
  else if (s.reference) p.set('ref', [s.reference.a, s.reference.b].join(','))
  return p.toString()
}
export function decode(params: string): State {
  const p = new URLSearchParams(params)
  const s = { ...initial }
  for (const key of ['a', 'b'] as const) {
    const raw = p.get(key)
    if (raw?.trim() && Number.isFinite(Number(raw)))
      s[key] = Math.min(bounds[key][1], Math.max(0, Number(Number(raw).toFixed(3))))
  }
  const x = Number(p.get('x'))
  if (Number.isInteger(x) && x >= 1 && x <= observed.length) s.selected = x
  s.errors = p.get('errors') !== '0'
  s.revealed = p.get('test') === '1'
  const ref = p.get('ref')
  if (ref === 'best') {
    s.optimal = true
    s.reference = optimum
  } else if (ref && /^\d+(\.\d+)?,\d+(\.\d+)?$/.test(ref)) {
    const [a, b] = ref.split(',').map(Number)
    if ([a, b].every(Number.isFinite)) s.reference = { a: Math.min(a, 6), b: Math.min(b, 10) }
  }
  return s
}

// One-dimensional cut through the loss surface. Evaluate only the allowed
// slider values so the dots, readout and table use the same 0.1 precision.
export function lossSlice(line: Line, key: keyof Line) {
  const [lo, hi] = bounds[key]
  const samples = Array.from({ length: (hi - lo) * 10 + 1 }, (_, i) => {
    const value = lo + i / 10
    return { value, mse: clean(mseAt({ ...line, [key]: value })) }
  })
  const peak = Math.max(...samples.map((point) => point.mse))
  const stride = [1, 2, 5, 10, 20, 25, 40, 50, 75, 100].find((step) => step * 4 >= peak) ?? 100
  return { samples, stride }
}
