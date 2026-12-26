export const fn = (w: number) => w * w
export const slope = (w: number) => 2 * w
export const advance = (w: number, rate: number) => w - rate * slope(w)
export const format = (n: number, d = 2) => {
  const v = Number(n.toFixed(d))
  return (v === 0 ? 0 : v).toFixed(d).replace('-', '−')
}
export type Pair = [number, number]
export type Camera = [number, number, number]
export const home: Camera = [24, 35, 1]
export type State = {
  start: number
  other: number
  rate: number
  rates: number[]
  tangent: boolean
  surface: boolean
  camera: Camera
}
export const initial: State = {
  start: -4,
  other: 3,
  rate: 0.2,
  rates: [],
  tangent: true,
  surface: false,
  camera: home,
}
export const loss = ([x, y]: Pair) => fn(x) + fn(y) / 2
export const gradient = ([x, y]: Pair): Pair => [slope(x), y]
export function updatePair([x, y]: Pair, rate: number): Pair {
  return [advance(x, rate), y - rate * y]
}
// The 2D graph is the w2 = 0 section. Replaying the same rates preserves w1.
export function trajectory(s: State) {
  const path: Pair[] = [[s.start, s.surface ? s.other : 0]]
  for (const rate of s.rates) path.push(updatePair(path.at(-1)!, rate))
  return path
}
export function trace(state: State) {
  return trajectory(state).map((p) => p[0])
}
export function stop(w: number, step: number) {
  if (Math.abs(w) < 0.001) return '수렴'
  if (Math.abs(w) > 50) return '발산'
  if (step >= 100) return '100단계 완료'
  return ''
}
export const status = ([x, y]: Pair, n: number) => stop(Math.max(Math.abs(x), Math.abs(y)), n)
export function pack(s: State) {
  const p = new URLSearchParams({ w: String(s.start), lr: String(s.rate), t: s.tangent ? '1' : '0' })
  if (s.surface) p.set('view', '3d')
  if (s.surface || s.other !== initial.other) p.set('v', String(s.other))
  if (s.camera.some((v, i) => v !== home[i])) p.set('camera', s.camera.join(','))
  if (s.rates.length) p.set('steps', s.rates.map((r) => Math.round(r * 100)).join('.'))
  return p.toString()
}
export function unpack(raw: string): State {
  const p = new URLSearchParams(raw)
  const lr = Number(p.get('lr'))
  function coord(key: string, fallback: number) {
    const x = Number(p.get(key))
    return p.get(key) && x >= -5 && x <= 5 ? Math.round(x * 10) / 10 : fallback
  }
  const [yaw, pitch, zoom] = (p.get('camera') || '').split(',').map(Number)
  const s: State = {
    start: coord('w', initial.start),
    other: coord('v', initial.other),
    surface: p.get('view') === '3d',
    camera:
      Math.abs(yaw) <= 360 && pitch >= 10 && pitch <= 86 && zoom >= 0.65 && zoom <= 1.75
        ? [yaw, pitch, zoom]
        : home,
    rate: lr >= 0.01 && lr <= 1.2 ? Math.round(lr * 100) / 100 : initial.rate,
    tangent: p.get('t') !== '0',
    rates: [],
  }
  // A stored trajectory may have continued in 3D after w1 reached zero.
  let q: Pair = [s.start, s.other]
  for (const a of (p.get('steps') || '').split('.').slice(0, 100)) {
    const r = Number(a) / 100
    if (!Number.isInteger(Number(a)) || r < 0.01 || r > 1.2 || status(q, s.rates.length)) break
    s.rates.push(r)
    q = updatePair(q, r)
  }
  return s
}
