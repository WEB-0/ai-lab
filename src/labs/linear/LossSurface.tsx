import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  OrbitCanvas,
  useCanvasSize,
  clamp,
  radians,
  line,
  dot,
  label,
  type Pixel,
} from '../../ui/OrbitCanvas'
import type { Camera } from '../descent/model.ts'
import { mseAt, optimum, short, type Line } from './model.ts'
import { homeView, partials } from './training.ts'

// Orthographic view. The two horizontal axes are a and b. Height always
// uses the original MSE scale, including between the sampled grid lines.
function buildScene(width: number, height: number, camera: Camera) {
  const [az, el, zoom] = camera
  const ca = Math.cos(az * radians),
    sa = Math.sin(az * radians),
    cb = Math.cos(el * radians),
    sb = Math.sin(el * radians)
  const sideA = sa > 0 ? 0 : 8,
    sideB = ca > 0 ? 0 : 12
  const leftA = ca > 0 ? 0 : 8,
    leftB = sa > 0 ? 12 : 0
  const scaleZ = 1.45 / mseAt({ a: 0, b: 0 })
  const raw = (a: number, b: number, h = 0): Pixel => {
    const x = a / 4 - 1,
      y = b / 6 - 1
    return [ca * x - sa * y, -sb * (sa * x + ca * y) - cb * h * scaleZ]
  }
  const n = 40
  const grid = Array.from({ length: n + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const a = 8 * (sideA ? i / n : 1 - i / n),
        b = 12 * (sideB ? j / n : 1 - j / n)
      return { a, b, z: mseAt({ a, b }) }
    }),
  )
  const points = grid.flat().map(({ a, b, z }) => raw(a, b, z)[1])
  points.push(raw(sideA, sideB)[1], raw(leftA, leftB, 300)[1])
  const min = Math.min(...points),
    max = Math.max(...points)
  const small = width < 420
  const unit =
    zoom *
    Math.min(
      (width - (small ? 64 : 98)) / (2 * (Math.abs(ca) + Math.abs(sa))),
      (height - (small ? 56 : 76)) / (max - min),
    )
  const view = (a: number, b: number, h = 0): Pixel => {
    const [x, y] = raw(a, b, h)
    return [width / 2 + (small ? 7 : 12) + unit * x, height / 2 - 5 + unit * (y - (max + min) / 2)]
  }
  const on = (p: Line) => view(p.a, p.b, mseAt(p))
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const g = canvas.getContext('2d')!
  g.scale(dpr, dpr)
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (let i = 0; i <= 8; i++) {
    line(g, [view(i, 0), view(i, 12)], '#e1e9f4')
    line(g, [view(0, 1.5 * i), view(8, 1.5 * i)], '#e1e9f4')
  }
  const mesh = grid.map((row) => row.map(({ a, b, z }) => view(a, b, z)))
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const p = mesh[i][j],
        q = mesh[i + 1][j],
        r = mesh[i + 1][j + 1],
        s = mesh[i][j + 1]
      const a = (grid[i][j].a + grid[i + 1][j].a) / 2,
        b = (grid[i][j].b + grid[i][j + 1].b) / 2
      const grad = partials({ a, b })
      const normal = sb + cb * scaleZ * (4 * grad.a * sa + 6 * grad.b * ca)
      const mix = clamp(Math.sqrt(mseAt({ a, b }) / 315.5) * 0.96 + 0.065 * (1 - normal), 0, 1)
      const color =
        'rgb(' + [202 - 163 * mix, 240 - 131 * mix, 249 - 40 * mix].map(Math.round).join(',') + ')'
      g.beginPath()
      g.moveTo(...p)
      g.lineTo(...q)
      g.lineTo(...r)
      g.lineTo(...s)
      g.closePath()
      g.fillStyle = g.strokeStyle = color
      g.lineWidth = 1
      g.globalAlpha = normal < 0 ? 0.34 : 1
      g.fill()
      g.stroke()
      g.globalAlpha = 1
      const wire = normal < 0 ? '#387cc447' : '#2964aa80'
      if (i % 2 === 0) line(g, [p, s], wire, 0.82)
      if (j % 2 === 0) line(g, [p, q], wire, 0.82)
      if (i === n - 1) line(g, [q, r], wire, 1)
      if (j === n - 1) line(g, [s, r], wire, 1)
    }
  const font = small ? 10.5 : 12
  if (el < 78) {
    line(g, [view(leftA, leftB), view(leftA, leftB, 300)], '#93a8c5', 1.15)
    for (const t of [0, 100, 200, 300]) {
      const [x, y] = view(leftA, leftB, t)
      line(
        g,
        [
          [x - 4, y],
          [x + 2, y],
        ],
        '#91a4be',
      )
      label(g, String(t), [x - 17, y], font)
    }
    const [x, y] = view(leftA, leftB, 300)
    label(g, 'MSE', [x, y - 15], font + 1, '#294469')
  }
  for (const axis of [0, 1]) {
    const base = (f: number) => (axis === 0 ? view(f * 8, sideB) : view(sideA, f * 12))
    const [x, y] = base(0),
      [x2, y2] = base(1)
    const dx = x2 - x,
      dy = y2 - y,
      d = Math.hypot(dx, dy)
    const offset = (f: number, length: number): Pixel => {
      const p = base(f),
        dir = Math.sign(dx) || 1
      return [p[0] - ((dir * dy) / d) * length, p[1] + ((dir * dx) / d) * length]
    }
    line(g, [base(0), base(1)], '#88a3c4', 1.2)
    if (d < 38) continue
    for (const i of [1, 2, 3]) {
      if (d < 95 && i !== 2) continue
      line(g, [base(i / 4), offset(i / 4, 4)], '#92aaca')
      label(g, String(i * (axis ? 3 : 2)), offset(i / 4, small ? 11 : 13), font)
    }
    label(g, axis ? '절편 b' : '기울기 a', offset(0.5, small ? 24 : 30), font + 1, '#294469')
  }
  return { canvas, on, dpr }
}

export function LossSurface({
  camera,
  setCamera,
  path,
  index,
  current,
}: {
  camera: Camera
  setCamera: (value: Camera) => void
  path: Line[]
  index: number
  current: Line
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [width, height] = useCanvasSize(ref)
  const scene = useMemo(
    () => (width && height ? buildScene(width, height, camera) : null),
    [width, height, camera],
  )
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !scene) return
    const { canvas, on, dpr } = scene
    if (el.width !== canvas.width || el.height !== canvas.height) {
      el.width = canvas.width
      el.height = canvas.height
    }
    const g = el.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, width, height)
    g.drawImage(canvas, 0, 0, width, height)
    g.lineJoin = 'round'
    g.lineCap = 'round'
    const start = on(path[0]),
      end = on(current),
      goal = on(optimum)
    const route = [start],
      milestones: Pixel[] = []
    for (let i = 0; i <= index; i++) {
      const from = path[i],
        to = i === index ? current : path[i + 1]
      const count = Math.max(1, Math.ceil(Math.hypot(to.a - from.a, to.b - from.b) * 8))
      for (let k = 1; k <= count; k++) {
        const point = on({
          a: from.a + ((to.a - from.a) * k) / count,
          b: from.b + ((to.b - from.b) * k) / count,
        })
        const prev = route.at(-1)!
        if (Math.hypot(point[0] - prev[0], point[1] - prev[1]) > 0.8) route.push(point)
      }
      if (i < index && (i < 4 || i % 20 === 0)) milestones.push(on(to))
    }
    route.push(end)
    line(g, route, '#fffffff0', 6)
    line(g, route, '#d76612', 3)
    for (const p of milestones) dot(g, p, 2.6, '#d76612', '#fff', 1)
    if (index > 0 || route.length > 2) dot(g, start, 4.8, 'white', '#d76612', 2)
    const gap = Math.hypot(end[0] - goal[0], end[1] - goal[1])
    dot(g, goal, gap < 13 ? 11 : 6.8, '#0b9375', '#fff', 2.2)
    if (gap > 58)
      label(g, '최솟값', [goal[0] + (end[0] > goal[0] ? -29 : 29), goal[1] + 15], 12, '#00654f')
    dot(g, end, 14, '#205ce039', '#ffffff80', 1)
    dot(g, end, 7.5, '#1c51db', '#fff', 2.5)
    const txt = '(' + short(current.a) + ', ' + short(current.b) + ')'
    g.font = '550 13px Pretendard, sans-serif'
    const w = g.measureText(txt).width + 21
    // Keep the moving label clear of the green minimum while crossing the valley.
    const nearGoal = Math.abs(end[0] - goal[0]) < w / 2 + 14 && Math.abs(end[1] - 33 - goal[1]) < 26
    const x = clamp(end[0] + (nearGoal ? 29 : 0), w / 2 + 2, width - w / 2 - 2)
    const y = clamp(
      nearGoal ? Math.min(end[1], goal[1]) - 35 : end[1] < 41 ? end[1] + 33 : end[1] - 33,
      15,
      height - 15,
    )
    if (nearGoal && y < end[1] - 47) {
      line(
        g,
        [
          [x, y + 13],
          [end[0] + 16, end[1] - 12],
          [end[0] + 9, end[1] - 7],
        ],
        '#25426d',
        1.25,
        [3, 3],
      )
    }
    g.beginPath()
    g.roundRect(x - w / 2, y - 13, w, 26, 6)
    g.fillStyle = '#192e4a'
    g.fill()
    label(g, txt, [x, y], 13, 'white', false)
  }, [scene, path, index, current, width, height])
  return (
    <OrbitCanvas
      canvasRef={ref}
      camera={camera}
      setCamera={setCamera}
      home={homeView}
      description={
        '선형회귀 3D 손실 곡면. 드래그 또는 방향키로 회전. 기울기 ' +
        short(current.a) +
        ', 절편 ' +
        short(current.b) +
        ', 평균제곱오차 ' +
        mseAt(current).toFixed(4)
      }
    />
  )
}
