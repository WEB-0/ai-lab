import { useEffect, useRef } from 'react'
import {
  OrbitCanvas,
  useCanvasSize,
  clamp,
  dot,
  line,
  label,
  radians,
  type Pixel,
  type Draw,
} from '../../ui/OrbitCanvas'
import { type Pair, type Camera, home, loss, format } from './model.ts'

function scene(width: number, height: number, camera: Camera, limit: number) {
  const [az, el, zoom] = camera
  const a = az * radians,
    b = el * radians,
    ca = Math.cos(a),
    sa = Math.sin(a),
    sb = Math.sin(b),
    cb = Math.cos(b)
  // World coordinates are w1, w2, loss. The vertical unit is rescaled for readability.
  const span = Math.abs(ca) + Math.abs(sa),
    top = loss([limit, limit])
  const zScale = 1.16
  const unit = zoom * Math.min((width - 82) / (2 * span), (height - 74) / (2 * span * sb + zScale * cb))
  const baseY = height / 2 + (unit * zScale * cb) / 2 - 3
  function project(x: number, y: number, z = 0): Pixel {
    return [
      width / 2 + (unit * (ca * x - sa * y)) / limit,
      baseY - unit * (((sa * x + ca * y) * sb) / limit + (zScale * z * cb) / top),
    ]
  }
  const on = ([x, y]: Pair) => project(x, y, loss([x, y]))
  function background(g: Draw) {
    g.lineJoin = 'round'
    g.lineCap = 'round'
    const sideX = sa >= 0 ? -1 : 1,
      sideY = ca >= 0 ? -1 : 1
    const corner: Pair = [ca >= 0 ? -limit : limit, sa >= 0 ? limit : -limit]
    const edge = project(...corner)
    for (let i = 0; i <= 10; i++) {
      const v = ((i - 5) * limit) / 5
      line(g, [project(v, -limit), project(v, limit)], i === 5 ? '#a7b8d0' : '#e2e9f3')
      line(g, [project(-limit, v), project(limit, v)], i === 5 ? '#a7b8d0' : '#e2e9f3')
    }
    line(g, [edge, project(...corner, top)], '#9aacc6', 1.2)
    if (el < 77) {
      for (const f of [0, 0.5, 1]) {
        const [x, y] = project(...corner, top * f)
        line(
          g,
          [
            [x - 4, y],
            [x + 3, y],
          ],
          '#8ea1be',
        )
        label(g, String(Number((top * f).toFixed(2))), [x - 22, y], 12)
      }
      label(g, '손실 L', [edge[0], project(...corner, top)[1] - 15], 13)
    }
    // Far-to-near ordering of an orthographically projected height field.
    // Project each patch individually, shading by height and surface orientation.
    const N = 36
    const xy = (i: number, s: number) => limit * s * ((2 * i) / N - 1)
    const mesh = Array.from({ length: N + 1 }, (_, i) =>
      Array.from({ length: N + 1 }, (_, j) => on([xy(i, sideX), xy(j, sideY)])),
    )
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const x = xy(i + 0.5, sideX),
          y = xy(j + 0.5, sideY)
        const h = loss([x, y]) / top
        const normal = sb + (cb * zScale * (2 * x * sa + y * ca) * limit) / top
        const blend = Math.min(1, Math.pow(h, 0.78) * 0.93 + 0.08 * (1 - normal))
        const color =
          'rgb(' +
          [211 - 167 * blend, 237 - 124 * blend, 255 - 32 * blend].map(Math.round).join(',') +
          ')'
        const p = mesh[i][j],
          q = mesh[i + 1][j],
          r = mesh[i + 1][j + 1],
          s = mesh[i][j + 1]
        g.beginPath()
        g.moveTo(...p)
        g.lineTo(...q)
        g.lineTo(...r)
        g.lineTo(...s)
        g.closePath()
        g.globalAlpha = normal < 0 ? 0.31 : 1
        g.fillStyle = color
        g.fill()
        g.strokeStyle = color
        g.lineWidth = 1
        g.stroke()
        g.globalAlpha = 1
        const wire = normal < 0 ? '#5f94db64' : '#3e7bc499'
        if (i % 2 === 0) line(g, [p, s], i === 18 ? '#346bbcb8' : wire, i === 18 ? 1.45 : 0.78)
        if (j % 2 === 0) line(g, [p, q], j === 18 ? '#346bbcb8' : wire, j === 18 ? 1.45 : 0.78)
        if (i === N - 1) line(g, [q, r], wire, 1)
        if (j === N - 1) line(g, [s, r], wire, 1)
      }
    for (const axis of [0, 1]) {
      const base = (v: number, f = 1) =>
        axis === 0 ? project(v, sideY * limit * f) : project(sideX * limit * f, v)
      line(g, [base(-limit), base(limit)], '#89a2c4', 1.3)
      const mid = base(0)
      const end = base(limit)
      const dx = end[0] - mid[0],
        dy = end[1] - mid[1]
      const dir = Math.sign(dx) || 1
      const d = Math.max(1, Math.hypot(dx, dy))
      const offset = (v: number, l: number): Pixel => {
        const pt = base(v)
        return [pt[0] - ((dir * dy) / d) * l, pt[1] + ((dir * dx) / d) * l]
      }
      if (d > 50) {
        for (const i of [-4, -2, 0, 2, 4]) {
          if (width < 500 && Math.abs(i) === 2) continue
          const v = (i * limit) / 5
          line(g, [base(v), offset(v, 4)], '#97a9c3')
          label(g, String(v), offset(v, 14), 12)
        }
        label(g, axis === 0 ? 'w₁' : 'w₂', offset(0, 30), 16, '#243d64')
      }
    }
  }
  return { background, on }
}
function mix(p: Pair, q: Pair, f: number): Pair {
  return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
}
function segment(p: Pair, q: Pair, project: (q: Pair) => Pixel) {
  return Array.from({ length: 23 }, (_, j) => project(mix(p, q, j / 22)))
}
type Props = {
  path: Pair[]
  next: Pair
  done: string
  camera: Camera
  setCamera: (angles: Camera) => void
  speed: number
}
export function Surface({ path, next, done, camera, setCamera, speed }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const last = useRef(path.length)
  const size = useCanvasSize(ref)
  const q = path.at(-1)!
  useEffect(() => {
    const [width, height] = size,
      el = ref.current
    if (!el || !width || !height) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const bg = document.createElement('canvas')
    el.width = bg.width = Math.round(width * dpr)
    el.height = bg.height = Math.round(height * dpr)
    const g = el.getContext('2d')!,
      b = bg.getContext('2d')!
    g.scale(dpr, dpr)
    b.scale(dpr, dpr)
    const extent = Math.max(5, ...(done ? path : [...path, next]).flat().map(Math.abs))
    const { on, background } = scene(width, height, camera, Math.ceil(extent / 5) * 5)
    background(b)
    const animate =
      path.length === last.current + 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    last.current = path.length
    const start = performance.now(),
      elapsed = Math.min(390, 0.72 * speed)
    let frame = 0
    function render(now: number) {
      const f = animate ? clamp((now - start) / elapsed, 0, 1) : 1
      const current = f === 1 ? q : mix(path[path.length - 2], q, f * (2 - f))
      g.clearRect(0, 0, width, height)
      g.drawImage(bg, 0, 0, width, height)
      const origin = on([0, 0]),
        pos = on(current),
        future = on(next)
      const near = Math.hypot(pos[0] - origin[0], pos[1] - origin[1])
      const gap = Math.hypot(pos[0] - future[0], pos[1] - future[1])
      g.lineJoin = 'round'
      g.lineCap = 'round'
      for (let i = 1; i < path.length; i++) {
        const pts = segment(path[i - 1], i === path.length - 1 ? current : path[i], on)
        line(g, pts, '#ffffffed', 5.7)
        line(g, pts, '#2246ab', 2.8)
      }
      path.slice(0, -1).forEach((p) => dot(g, on(p), 3.8, '#2649a5', '#fff', 1.5))
      if (!done && gap > 19) {
        const pts = segment(current, next, on)
        line(g, pts, '#ffffffd9', 4.5)
        line(g, pts, '#d6671c', 2.6, [5, 5])
        dot(g, future, 6, '#fff', '#db681b', 2.3)
      }
      dot(g, origin, near < 10 ? 12 : 7, '#16a17a', '#fff', 2.8)
      if (near > 25 && (!done || near > 42)) {
        const sign = pos[0] > origin[0] ? -1 : 1
        label(g, '최솟값', [origin[0] + sign * 34, origin[1] + 14], 13, '#00755d')
      }
      dot(g, pos, 15, '#2055dd44', '#ffffff87', 1)
      dot(g, pos, 8.7, '#1547ce', '#fff', 2.8)
      const txt = '(' + format(current[0]) + ', ' + format(current[1]) + ')'
      const tw = txt.length * 7 + 18
      const first = on(path[0])
      const offset = path.length > 1 ? Math.sign(pos[0] - first[0]) * (tw / 2 + 6) : 0
      const lx = clamp(pos[0] + offset, tw / 2 + 4, width - tw / 2 - 4)
      const ly = clamp(pos[1] - (pos[1] < 50 ? -40 : 39), 18, height - 17)
      g.fillStyle = '#172942f5'
      g.beginPath()
      g.roundRect(lx - tw / 2, ly - 14, tw, 28, 7)
      g.fill()
      label(g, txt, [lx, ly], 13, 'white', false)
      if (f < 1) frame = requestAnimationFrame(render)
    }
    render(start)
    return () => cancelAnimationFrame(frame)
  }, [path.length, path[0][0], path[0][1], q[0], q[1], next[0], next[1], camera, size, done, speed])
  return (
    <OrbitCanvas
      canvasRef={ref}
      camera={camera}
      home={home}
      setCamera={setCamera}
      description={
        '3D 손실 곡면. 방향키로 회전, 더하기와 빼기 키로 확대 축소, Home으로 시점 초기화. 가중치 ' +
        format(q[0]) +
        ', ' +
        format(q[1]) +
        ' 손실 ' +
        format(loss(q))
      }
    />
  )
}
