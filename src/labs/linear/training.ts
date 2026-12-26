import { bounds, observed, type Line } from './model.ts'
import type { Camera } from '../descent/model.ts'

export const homeView: Camera = [-30, 34, 1]
export const rates = [0.02, 0.04, 0.06, 0.08, 0.1]
export const defaultRate = 0.04
export const tolerance = 0.0001

// Both partial derivatives are evaluated on the same four samples and line.
// The fifth printer run is reserved for checking a prediction.
export function partials(line: Line): Line {
  let a = 0,
    b = 0
  for (const [i, y] of observed.entries()) {
    const x = i + 1
    const error = line.a * x + line.b - y
    a += x * error
    b += error
  }
  return { a: (2 * a) / observed.length, b: (2 * b) / observed.length }
}
export function nextLine(line: Line, rate: number) {
  const gradient = partials(line)
  const raw = { a: line.a - rate * gradient.a, b: line.b - rate * gradient.b }
  const limit = (key: keyof Line) => Math.max(bounds[key][0], Math.min(bounds[key][1], raw[key]))
  const next = { a: limit('a'), b: limit('b') }
  return { gradient, raw, next, clipped: next.a !== raw.a || next.b !== raw.b }
}
export function converged(line: Line) {
  const g = partials(line)
  return Math.hypot(g.a, g.b) < tolerance
}
export type Run = { path: Line[]; times: number[] }
export function train(start: Line, rate: number): Run {
  const path: Line[] = [{ a: start.a, b: start.b }],
    times = [0]
  let p = path[0]
  for (let n = 0; n < 2500 && !converged(p); n++) {
    const { next } = nextLine(p, rate)
    path.push(next)
    // Playback spends more time on the first few updates and on large
    // movements. Time has no effect on the actual sequence of iterates.
    const travel = Math.hypot(next.a - p.a, next.b - p.b)
    const ms = Math.min(990, 5 + Math.min(430, travel * 1150) + 760 * Math.exp(-n / 2.5))
    times.push(times[n] + ms)
    p = next
  }
  return { path, times }
}
export function frameAt(run: Run, elapsed: number, reduce = false) {
  const { times, path } = run
  let lo = 0,
    hi = times.length
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1
    if (times[mid] <= elapsed) lo = mid
    else hi = mid
  }
  const start = path[lo],
    end = path[lo + 1]
  const t = end && !reduce ? (elapsed - times[lo]) / (times[lo + 1] - times[lo]) : 0
  // Only motion between steps is interpolated. Both graphs use this same line.
  const line = t > 0 ? { a: start.a + t * (end.a - start.a), b: start.b + t * (end.b - start.b) } : start
  return { index: lo, line }
}
export function readTraining(params: string) {
  const p = new URLSearchParams(params)
  const lr = Number(p.get('lr'))
  const [yaw, pitch, zoom] = (p.get('camera') || '').split(',').map(Number)
  const camera: Camera =
    Math.abs(yaw) <= 360 && pitch >= 10 && pitch <= 86 && zoom >= 0.65 && zoom <= 1.75
      ? [yaw, pitch, zoom]
      : homeView
  const step = Math.floor(Number(p.get('step')))
  return {
    rate: rates.includes(lr) ? lr : defaultRate,
    step: step > 0 && Number.isFinite(step) ? step : 0,
    camera,
  }
}
export function withTraining(base: string, rate: number, step: number, camera: Camera) {
  const p = new URLSearchParams(base)
  if (rate !== defaultRate) p.set('lr', String(rate))
  if (step) p.set('step', String(step))
  if (camera.some((v, i) => v !== homeView[i])) p.set('camera', camera.join(','))
  return p.toString()
}
