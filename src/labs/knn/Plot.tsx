import { useEffect, useRef, useState } from 'react'
import {
  bounds,
  clamp,
  distance2,
  mm,
  type Position,
  type Experiment,
  type Classification,
  type Part,
} from './model.ts'

export const palette = { good: '#3176ed', bad: '#f48236' }
export function Mark({ kind }: { kind: 'good' | 'bad' | 'query' }) {
  return (
    <svg className="mark" viewBox="0 0 16 16" width={15} height={15} aria-hidden="true">
      {kind === 'good' ? (
        <circle cx={8} cy={8} r={6} fill={palette.good} />
      ) : kind === 'bad' ? (
        <path
          d="M8 1.7 15 14H1Z"
          stroke={palette.bad}
          strokeWidth={1.1}
          strokeLinejoin="round"
          fill={palette.bad}
        />
      ) : (
        <path d="M8 0 16 8 8 16 0 8Z" fill="#1b2a42" />
      )}
    </svg>
  )
}
type PlotProps = {
  exp: Experiment
  result: Classification
  highlight?: number
  move?: (q: Position) => void
  select?: (p: Part) => void
  stage?: number
}
// Sample only the visible decision map. Exact votes use classify() at the query itself.
function Region({ points, k }: { points: Part[]; k: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const w = 300,
      h = 180,
      pic = ctx.createImageData(w, h)
    const best = Array(k),
      labels = Array(k)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const q = { x: 175 + ((i + 0.5) * 50) / w, y: 115 - ((j + 0.5) * 30) / h }
        best.fill(Infinity)
        for (const p of points) {
          const d = distance2(q, p)
          if (d >= best[k - 1]) continue
          let t = k - 1
          while (t > 0 && best[t - 1] > d) {
            best[t] = best[t - 1]
            labels[t] = labels[t - 1]
            t--
          }
          best[t] = d
          labels[t] = p.bad
        }
        let votes = 0
        for (let t = 0; t < k; t++) votes += Number(labels[t])
        pic.data.set(votes > k / 2 ? [255, 239, 225, 255] : [229, 240, 255, 255], 4 * (j * w + i))
      }
    ctx.putImageData(pic, 0, 0)
  }, [points, k])
  return <canvas ref={ref} width={300} height={180} aria-hidden="true" />
}
export function Plot({ exp, result, highlight, move, select, stage = 3 }: PlotProps) {
  const ref = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(680)
  const [hover, setHover] = useState<Part>()
  const dragging = useRef<number | null>(null)
  const { points, query: q } = exp
  const mobile = width < 500
  const l = mobile ? 51 : 53,
    r = mobile ? 17 : 23,
    t = 16,
    b = mobile ? 47 : 51
  const w = width - l - r,
    h = Math.max(160, w * 0.6),
    height = h + t + b
  const x = (v: number) => l + (w * (v - 175)) / 50,
    y = (v: number) => t + (h * (115 - v)) / 30
  const cx = x(q.x),
    cy = y(q.y)
  const voters = stage >= 2 ? result.voters : []
  const nearest = result.ranking.find((p) => p.id === highlight) ?? result.ranking[0]
  const radius = Math.sqrt(voters.at(-1)?.d2 ?? 0)
  const dot = mobile ? 4.6 : 6.8
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const value = entry.contentRect.width
      if (value > 140) setWidth(Math.round(value))
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  function place(e: React.PointerEvent) {
    if (!move) return
    const rect = ref.current!.getBoundingClientRect()
    move({
      x: clamp(175 + ((((e.clientX - rect.left) * width) / rect.width - l) * 50) / w, ...bounds.x),
      y: clamp(115 - ((((e.clientY - rect.top) * height) / rect.height - t) * 30) / h, ...bounds.y),
    })
  }
  const lines = stage === 1 ? [nearest] : voters
  const tip = hover && points.find((p) => p.id === hover.id)
  const ticksY = [85, 90, 95, 100, 105, 110, 115]
  const ticksX = Array.from({ length: 11 }, (_, i) => 175 + i * 5)
  const clipId = 'plot' + (move ? 'main' : 'step')
  return (
    <div className="plot">
      <svg
        ref={ref}
        viewBox={'0 0 ' + width + ' ' + height}
        width="100%"
        height={height}
        className={move ? 'interactive' : ''}
        tabIndex={move ? 0 : undefined}
        role={move ? 'application' : 'img'}
        aria-label={
          '부품 폭과 높이 분포. 검사 부품의 폭 ' +
          mm(q.x) +
          'mm, 높이 ' +
          mm(q.y) +
          'mm.' +
          (move ? ' 방향키로 좌표 조절.' : '')
        }
        onKeyDown={(e) => {
          if (!move) return
          const d = (
            { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<
              string,
              number[]
            >
          )[e.key]
          if (d) {
            e.preventDefault()
            move({ x: clamp(q.x + d[0], ...bounds.x), y: clamp(q.y + d[1], ...bounds.y) })
          }
        }}
        onPointerDown={(e) => {
          if (!move || e.button !== 0) return
          const rect = ref.current!.getBoundingClientRect()
          const a = e.clientX - rect.left,
            c = e.clientY - rect.top
          if (a < l - 6 || a > l + w + 6 || c < t - 6 || c > t + h + 6) return
          dragging.current = e.pointerId
          setHover(undefined)
          e.currentTarget.setPointerCapture(e.pointerId)
          place(e)
        }}
        onPointerMove={(e) => {
          if (dragging.current === e.pointerId) place(e)
        }}
        onLostPointerCapture={() => {
          dragging.current = null
        }}
        onPointerLeave={() => setHover(undefined)}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={l} y={t} width={w} height={h} />
          </clipPath>
        </defs>
        {exp.region && (
          <foreignObject x={l} y={t} width={w} height={h}>
            <Region points={points} k={exp.k} />
          </foreignObject>
        )}
        <g className="grid">
          {ticksX.map((v, i) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={t} y2={t + h} />
              {(!mobile || i % 2 === 0) && (
                <text x={x(v)} y={t + h + 22} textAnchor="middle">
                  {mm(v)}
                </text>
              )}
            </g>
          ))}
          {ticksY.map((v) => (
            <g key={v}>
              <line x1={l} x2={l + w} y1={y(v)} y2={y(v)} />
              <text x={l - 10} y={y(v) + 4} textAnchor="end">
                {mm(v)}
              </text>
            </g>
          ))}
          <path d={'M' + l + ' ' + t + 'v' + h + 'h' + w} fill="none" stroke="#b5c0d1" />
          <text className="axis-title" x={l + w / 2} y={height - 4} textAnchor="middle">
            폭 (mm)
          </text>
          <text
            className="axis-title"
            transform={'translate(' + (mobile ? 9 : 10) + ' ' + (t + h / 2) + ') rotate(-90)'}
            textAnchor="middle"
          >
            높이 (mm)
          </text>
        </g>
        <g clipPath={'url(#' + clipId + ')'}>
          {radius > 0 && (
            <ellipse
              cx={cx}
              cy={cy}
              rx={(w * radius) / 50}
              ry={(h * radius) / 30}
              stroke="#7b8eaa"
              strokeWidth="1.45"
              strokeDasharray="5 5"
              fill="#789bd9"
              fillOpacity={0.065}
            />
          )}
          {lines.map((p) => (
            <line
              key={p.id}
              x1={cx}
              y1={cy}
              x2={x(p.x)}
              y2={y(p.y)}
              stroke={p.bad ? '#ec8644' : '#5085e4'}
              opacity={p.id === highlight ? 1 : 0.8}
              strokeWidth={p.id === highlight || stage === 1 ? 2.5 : 1.6}
              strokeDasharray={stage === 1 ? '' : '4 3'}
            />
          ))}
          {stage === 1 && (
            <path
              d={'M' + cx + ' ' + cy + 'H' + x(nearest.x) + 'V' + y(nearest.y)}
              fill="none"
              stroke="#526279"
              strokeDasharray="3 3"
              strokeWidth={1.5}
            />
          )}
        </g>
        {points.map((p) => {
          const i = voters.findIndex((a) => a.id === p.id)
          const active = i >= 0 || (stage === 1 && p.id === nearest.id)
          const color = p.bad ? palette.bad : palette.good
          const emphasis = highlight === p.id || tip?.id === p.id
          const d = dot + (active ? 1.1 : 0)
          return (
            <g
              key={p.id}
              transform={'translate(' + x(p.x) + ' ' + y(p.y) + ')'}
              opacity={stage === 1 && !active ? 0.35 : 1}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse' && dragging.current === null) setHover(p)
              }}
              onPointerLeave={() => setHover(undefined)}
              onPointerDown={(e) => {
                if (select && e.button === 0) {
                  e.stopPropagation()
                  select(p)
                }
              }}
              className={select ? 'point' : ''}
            >
              {emphasis && <circle r={d + 8} fill={color} opacity={0.15} />}
              {(active || emphasis) && (
                <circle r={d + 4} fill="#fff" stroke={color} strokeWidth={emphasis ? 2.3 : 1.55} />
              )}
              {p.bad ? (
                <path
                  d={'M0 ' + (-d - 1) + ' L' + (d + 1) + ' ' + d * 0.82 + 'H' + (-d - 1) + 'Z'}
                  fill={color}
                  stroke={color}
                  strokeLinejoin="round"
                  strokeWidth={1.15}
                />
              ) : (
                <circle r={d} fill={color} />
              )}
              {i >= 0 && !mobile && (
                <text
                  className="rank"
                  textAnchor="middle"
                  x={x(p.x) > cx ? 17 : -17}
                  y={y(p.y) > cy ? 15 : -11}
                >
                  {i + 1}
                </text>
              )}
              <circle r={dot + 5} fill="transparent" />
            </g>
          )
        })}
        <g transform={'translate(' + cx + ' ' + cy + ')'} className={move ? 'query-point' : ''}>
          <circle r={16} fill="white" opacity=".67" />
          <path
            d="M0-14 14 0 0 14-14 0Z"
            fill="#172740"
            stroke="white"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <text y={4.6} textAnchor="middle" fontSize="13" fill="#fff" fontWeight="750">
            ?
          </text>
          <circle r={14} fill="transparent" />
        </g>
        {tip && (
          <g
            pointerEvents="none"
            transform={
              'translate(' +
              clamp(x(tip.x) - 78, 3, width - 164) +
              ' ' +
              (y(tip.y) < 65 ? y(tip.y) + 19 : y(tip.y) - 60) +
              ')'
            }
          >
            <rect width="160" height="42" rx="7" fill="#182641" />
            <text x={80} y={17} textAnchor="middle" fontSize={12} fill="white">
              {tip.id}번 · {tip.bad ? '불량' : '정상'} · ({mm(tip.x)}, {mm(tip.y)})
            </text>
            <text x={80} y={32} textAnchor="middle" fontSize={12} fill="#deeaff">
              거리 {(Math.sqrt(distance2(q, tip)) / 10).toFixed(3)} mm
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
