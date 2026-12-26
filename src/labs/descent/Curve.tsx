import { useRef, useState } from 'react'
import { advance, fn, slope, format, stop, type Pair, loss, status, updatePair } from './model.ts'

const steps = (n: number) => Array.from({ length: n }, (_, i) => i)
const nice = (v: number) => Math.max(5, Math.ceil(v / 5) * 5)
export function Curve({
  path,
  rate,
  tangent,
  place,
}: {
  path: number[]
  rate: number
  tangent: boolean
  place: (w: number) => void
}) {
  const w = path.at(-1)!,
    next = advance(w, rate)
  const finished = stop(w, path.length - 1)
  const limit = nice(Math.max(...path.map(Math.abs), finished ? 0 : Math.abs(next)))
  const x = (v: number) => 368 + (v / limit) * 300
  const y = (v: number) => 326 - (v / (limit * limit)) * 292
  const xx = x(w),
    yy = y(fn(w)),
    nx = x(next),
    ny = y(fn(next))
  const points = steps(201)
    .map((i) => {
      const a = ((i - 100) * limit) / 100
      return [x(a), y(fn(a))].join(',')
    })
    .join(' ')
  const ref = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState(false)
  function select(e: React.PointerEvent) {
    const s = ref.current!
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM()!.inverse())
    const v = Math.max(-5, Math.min(5, Math.round(((pt.x - 368) * limit) / 30) / 10))
    place(v)
  }
  const away = Math.abs(nx - xx) > 26
  const jump =
    'M' +
    xx +
    ' ' +
    yy +
    (Math.abs(ny - yy) < 22
      ? 'L' + (nx - Math.sign(nx - xx) * 12) + ' ' + ny
      : 'H' + nx + 'V' + (ny + (ny > yy ? -12 : 12)))
  const prev = path.at(-2)
  const animate = prev !== undefined && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const showLabel = Math.abs(w) > 0.16
  const long = fn(w) >= 100
  const labelWidth = long ? 162 : 120
  const tx = xx + (w <= 0 ? 16 : -(labelWidth + 16))
  const ty = yy > 260 ? yy - 62 : Math.max(6, yy - 44)
  return (
    <svg
      className="curve"
      ref={ref}
      viewBox="0 0 710 388"
      role="application"
      tabIndex={0}
      aria-label={
        '손실 함수 그래프. 현재 가중치 ' +
        format(w) +
        ' 손실 ' +
        format(fn(w)) +
        '. 좌우 방향키로 시작 위치를 조정합니다.'
      }
      onPointerDown={(e) => {
        if (e.button === 0) {
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrag(true)
          select(e)
        }
      }}
      onPointerMove={(e) => {
        if (drag) select(e)
      }}
      onLostPointerCapture={() => setDrag(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          place(Math.max(-5, Math.min(5, Math.round(w * 10 + (e.key === 'ArrowRight' ? 1 : -1)) / 10)))
        }
      }}
    >
      <defs>
        <clipPath id="box">
          <rect x="68" y="14" width="600" height="312" />
        </clipPath>
        <marker
          id="next-tip"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0 0 10 5 0 10Z" fill="#6b80a3" />
        </marker>
      </defs>
      <g className="grid">
        {steps(11).map((i) => (
          <g key={i}>
            <line x1={68 + 60 * i} y1="14" x2={68 + 60 * i} y2="326" />
            <text x={68 + 60 * i} y="350" textAnchor="middle">
              {((i - 5) * limit) / 5}
            </text>
          </g>
        ))}
        {steps(6).map((i) => (
          <g key={i}>
            <line x1={68} y1={326 - i * 58.4} x2={668} y2={326 - i * 58.4} />
            <text
              x="54"
              y={331 - i * 58.4}
              style={limit > 10 ? { fontSize: 16 } : undefined}
              textAnchor="end"
            >
              {(i * limit * limit) / 5}
            </text>
          </g>
        ))}
        <path d="M68 14V326H668" stroke="#adb9cb" strokeWidth="1.3" fill="none" />
        <line x1="368" y1="14" x2="368" y2="326" style={{ stroke: '#b9c5d6' }} />
        <text className="axis-title" transform="translate(15 170) rotate(-90)" textAnchor="middle">
          손실 L(w)
        </text>
        <text className="axis-title" x="368" y="381" textAnchor="middle">
          가중치 w
        </text>
      </g>
      <g clipPath="url(#box)">
        {showLabel && (
          <path
            d={'M68 ' + yy + 'H' + xx + 'V326'}
            fill="none"
            stroke="#8394ae"
            strokeWidth="1.4"
            strokeDasharray="4 5"
          />
        )}
        {tangent && (
          <line
            x1={xx - 350}
            y1={y(fn(w) - ((350 * limit) / 300) * slope(w))}
            x2={xx + 350}
            y2={y(fn(w) + ((350 * limit) / 300) * slope(w))}
            stroke="#ef8438"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeDasharray="7 6"
          />
        )}
        <polyline points={points} stroke="#3267ed" strokeWidth="3.6" strokeLinejoin="round" fill="none" />
        {path.slice(0, -1).map((p, i) => (
          <circle key={i} cx={x(p)} cy={y(fn(p))} fill="#90afff" stroke="#fff" strokeWidth="1.5" r="5" />
        ))}
        {away && !stop(w, path.length - 1) && (
          <path
            d={jump}
            fill="none"
            stroke="#6b80a3"
            strokeDasharray="5 4"
            strokeWidth="1.8"
            markerEnd="url(#next-tip)"
          />
        )}
      </g>
      <circle cx={368} cy={326} r="6" fill="#fff" stroke="#1ba582" strokeWidth="3" />
      {Math.abs(w) > 0.7 && Math.abs(next) > 0.7 && (
        <text
          className="min-label"
          x={w < 0 ? 382 : 354}
          y="307"
          fontWeight="600"
          fill="#137d67"
          fontSize="14"
          textAnchor={w < 0 ? 'start' : 'end'}
        >
          최솟값
        </text>
      )}
      {away && !stop(w, path.length - 1) && (
        <circle cx={nx} cy={ny} r="6.7" fill="white" stroke="#3569ee" strokeWidth="2.6" />
      )}
      <g key={path.length}>
        {animate && (
          <animateMotion
            dur=".16s"
            begin="0s"
            fill="freeze"
            path={
              'M' +
              (x(prev) - xx) +
              ' ' +
              (y(fn(prev)) - yy) +
              ' Q' +
              (x(prev) - xx) / 2 +
              ' ' +
              (y(w * prev) - yy) +
              ' 0 0'
            }
          />
        )}
        <circle cx={xx} cy={yy} r="16" fill="#3569ee" opacity=".15" />
        <circle cx={xx} cy={yy} r="8.5" fill="#285eed" stroke="#fff" strokeWidth="2.6" />
      </g>
      <g transform={'translate(' + tx + ' ' + ty + ')'}>
        <rect className="coord-box" width={labelWidth} height="32" fill="#20304c" rx="7" />
        <text
          className="coordinates"
          x={labelWidth / 2}
          y="21.5"
          textAnchor="middle"
          fontSize="14.5"
          fontWeight="560"
          fill="white"
        >
          ({format(w)}, {format(fn(w))})
        </text>
      </g>
    </svg>
  )
}
export function LossChart({ path, rate }: { path: Pair[]; rate: number }) {
  const h = 125,
    n = path.length - 1
  const all = [...path]
  const end = Math.max(10, Math.ceil((n + 3) / 5) * 5)
  while (all.length <= end && !status(all.at(-1)!, all.length - 1))
    all.push(updatePair(all.at(-1)!, rate))
  const highest = Math.max(0.01, ...all.map(loss))
  const order = 10 ** Math.floor(Math.log10(highest / 4))
  const top = 4 * order * Math.ceil(highest / (4 * order))
  const x = (i: number) => 54 + (428 * i) / end
  const y = (v: Pair) => h - ((h - 15) * loss(v)) / top
  const d = all.map((v, i) => x(i) + ',' + y(v))
  return (
    <svg
      viewBox="0 0 515 168"
      className="loss-chart"
      role="img"
      aria-label={
        '손실이 ' +
        format(loss(path[0])) +
        '에서 ' +
        format(loss(path[n])) +
        '로 변함. 가로축은 단계, 세로축은 손실.'
      }
    >
      <g className="grid">
        {steps(5).map((i) => (
          <g key={i}>
            <line x1="54" y1={h - i * 27.5} x2="482" y2={h - i * 27.5} />
            <text textAnchor="end" x="43" y={h - i * 27.5 + 5}>
              {Number(((i * top) / 4).toPrecision(5))}
            </text>
          </g>
        ))}
        {steps(6).map((i) => (
          <g key={i}>
            <line x1={x((end * i) / 5)} x2={x((end * i) / 5)} y1="15" y2={h} />
            <text x={x((end * i) / 5)} y={h + 21} textAnchor="middle">
              {(end * i) / 5}
            </text>
          </g>
        ))}
      </g>
      <polyline
        points={d.slice(n).join(' ')}
        fill="none"
        stroke="#789bea"
        strokeWidth="2.3"
        strokeDasharray="5 4"
      />
      <polyline points={d.slice(0, n + 1).join(' ')} fill="none" stroke="#2f65ed" strokeWidth="2.7" />
      {path.map((p, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(p)}
          r={i === n ? 5.5 : 3}
          fill="#2f65ed"
          stroke="#fff"
          strokeWidth="1.4"
        />
      ))}
      <text className="axis" x="268" y="166" textAnchor="middle" fill="#65718a" fontSize="13">
        단계
      </text>
    </svg>
  )
}
