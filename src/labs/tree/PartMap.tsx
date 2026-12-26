import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { bounds, clamp, mm, type Classification, type Position, type Part } from '../knn/model.ts'
import { palette } from '../knn/Plot'
import {
  question,
  threshold,
  verdict,
  type State,
  type Tree,
  type Node,
  type Rule,
  type Area,
} from './model.ts'

type Props = {
  s: State
  tree: Tree
  focus: Node
  votes: Classification
  select: (id: string) => void
  adjust: (node: Node, rule: Rule) => void
  move: (q: Position) => void
}
type Drag = { pointer: number; node?: Node; last?: number; offset: number }
const within = (n: number, l: number, r: number) => Math.min(r, Math.max(l, n))

export function PartMap({ s, tree, focus, votes, select, adjust, move }: Props) {
  const ref = useRef<SVGSVGElement>(null)
  const [width, resize] = useState(520)
  const [tip, hover] = useState<Part>()
  const drag = useRef<Drag | null>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const ob = new ResizeObserver(([e]) => {
      if (e.contentRect.width > 150) resize(Math.floor(e.contentRect.width))
    })
    ob.observe(el)
    return () => ob.disconnect()
  }, [])
  const compact = width < 445,
    tiny = width < 340
  const l = tiny ? 49 : compact ? 51 : 55,
    r = compact ? 13 : 17,
    t = compact ? 17 : 20,
    b = compact ? 43 : 48
  const w = width - l - r,
    h = Math.max(compact ? 177 : 256, Math.min(w * 0.6, 312))
  const height = t + h + b
  const x = (v: number) => l + (w * (v - 175)) / 50
  const y = (v: number) => t + (h * (115 - v)) / 30
  const frame = (a: Area) => ({
    x: x(a.left),
    y: y(a.top),
    width: x(a.right) - x(a.left),
    height: y(a.bottom) - y(a.top),
  })
  const cx = x(s.query.x),
    cy = y(s.query.y)
  const dot = compact ? 4.6 : 6.2
  const Xcut = focus.split?.axis === 'x' ? x(focus.split.cut) : null
  const Ycut = focus.split?.axis === 'y' ? y(focus.split.cut) : null
  function coord(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return {
      x: 175 + ((((e.clientX - box.left) * width) / box.width - l) * 50) / w,
      y: 115 - ((((e.clientY - box.top) * height) / box.height - t) * 30) / h,
    }
  }
  function place(e: PointerEvent<SVGSVGElement>, d: Drag) {
    const p = coord(e)
    const n = d.node
    if (n?.split) {
      const axis = n.split.axis
      const match = n.options
        .filter((o) => o.axis === axis)
        .reduce((a, b) =>
          Math.abs(a.cut - p[axis] + d.offset) < Math.abs(b.cut - p[axis] + d.offset) ? a : b,
        )
      if (d.last !== match.cut) {
        d.last = match.cut
        adjust(n, match)
      }
    } else move({ x: clamp(p.x, ...bounds.x), y: clamp(p.y, ...bounds.y) })
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || drag.current) return
    const target = (e.target as Element).closest('[data-split]')
    const node = tree.questions.find((n) => n.id === target?.getAttribute('data-split'))
    const q = coord(e)
    if (!node && (q.x < 173 || q.x > 227 || q.y < 83 || q.y > 117)) return
    hover(undefined)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      pointer: e.pointerId,
      node,
      last: node?.split?.cut,
      offset: node?.split ? q[node.split.axis] - node.split.cut : 0,
    }
    if (node) select(node.id)
    else place(e, drag.current)
  }
  // Prefer a free spot on each partition, away from samples and other badges.
  const occupied = [...s.points.map((p) => [x(p.x), y(p.y)]), [cx, cy]]
  for (const n of tree.questions) {
    if (n.split!.axis === 'x')
      occupied.push([x(n.split!.cut), y(n.area.top)], [x(n.split!.cut), y(n.area.bottom)])
    else occupied.push([x(n.area.left), y(n.split!.cut)], [x(n.area.right), y(n.split!.cut)])
  }
  const markers = tree.questions.map((n) => {
    const { cut, axis } = n.split!,
      a = n.area
    const vertical = axis === 'x'
    const x1 = x(vertical ? cut : a.left),
      x2 = x(vertical ? cut : a.right)
    const y1 = y(vertical ? a.top : cut),
      y2 = y(vertical ? a.bottom : cut)
    const length = Math.hypot(x1 - x2, y1 - y2)
    const inset = Math.min(length / 2, compact ? 12 : 16)
    let mx = x1,
      my = y1,
      score = -Infinity
    for (let i = 0; i <= 25; i++) {
      const f = (inset + ((length - 2 * inset) * i) / 25) / length
      const X = x1 + (x2 - x1) * f,
        Y = y1 + (y2 - y1) * f
      const value = Math.min(28, ...occupied.map(([u, v]) => Math.hypot(X - u, Y - v))) - i * 0.16
      if (value > score) {
        score = value
        mx = X
        my = Y
      }
    }
    occupied.push([mx, my])
    return { n, x1, x2, y1, y2, mx, my, vertical }
  })
  return (
    <svg
      ref={ref}
      className="dt-map"
      width="100%"
      height={height}
      viewBox={'0 0 ' + width + ' ' + height}
      tabIndex={0}
      role="application"
      aria-label={
        '부품 분포와 분할선. 검사 부품 폭 ' +
        mm(s.query.x) +
        'mm, 높이 ' +
        mm(s.query.y) +
        'mm. 방향키로 이동하세요.'
      }
      onPointerDown={start}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.pointer === e.pointerId) place(e, d)
      }}
      onPointerLeave={() => hover(undefined)}
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onPointerCancel={() => {
        drag.current = null
      }}
      onKeyDown={(e) => {
        const delta = (
          { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<
            string,
            number[]
          >
        )[e.key]
        if (delta) {
          e.preventDefault()
          move({
            x: clamp(s.query.x + delta[0], ...bounds.x),
            y: clamp(s.query.y + delta[1], ...bounds.y),
          })
        }
      }}
    >
      {tree.leaves.map((n) => (
        <rect
          key={n.id}
          data-area={n.id}
          {...frame(n.area)}
          fill={s.fill ? (n.stats.prediction ? '#fff0e3' : '#e9f2ff') : '#fafcff'}
        />
      ))}
      <g className="grid">
        {Array.from({ length: 11 }, (_, i) => 175 + 5 * i).map((value, i) => (
          <g key={value}>
            <line x1={x(value)} y1={t} x2={x(value)} y2={t + h} />
            {((width > 510 && !tiny) || i % 2 === 0) &&
              (Xcut === null || Math.abs(Xcut - x(value)) > 37) && (
                <text textAnchor="middle" x={x(value)} y={t + h + 19}>
                  {mm(value)}
                </text>
              )}
          </g>
        ))}
        {[85, 90, 95, 100, 105, 110, 115].map((value) => (
          <g key={value}>
            <line x1={l} y1={y(value)} x2={l + w} y2={y(value)} />
            {(Ycut === null || Math.abs(Ycut - y(value)) > 16) && (
              <text x={l - 7} y={y(value) + 4} textAnchor="end">
                {mm(value)}
              </text>
            )}
          </g>
        ))}
        <path d={'M' + l + ' ' + t + 'v' + h + 'h' + w} stroke="#a5b3c9" fill="none" />
        <text x={l + w / 2} y={height - 3} className="axis-title" textAnchor="middle">
          폭 (mm)
        </text>
        <text
          transform={'translate(' + (tiny ? 7 : 10) + ' ' + (t + h / 2) + ') rotate(-90)'}
          className="axis-title"
          textAnchor="middle"
        >
          높이 (mm)
        </text>
      </g>
      {focus.split && (
        <g
          className="dt-axis-value"
          pointerEvents="none"
          transform={
            Xcut !== null
              ? 'translate(' + Math.min(width - 21, Xcut) + ' ' + (t + h + 15) + ')'
              : 'translate(' + (l - 18) + ' ' + Ycut + ')'
          }
        >
          <rect
            x={Xcut !== null ? -20 : -17}
            y={-10}
            width={Xcut !== null ? 40 : 34}
            height={20}
            fill="#225eea"
            rx="5"
          />
          <text textAnchor="middle" y={4} fontSize={compact ? 10.5 : 11.5} fontWeight={650} fill="white">
            {threshold(focus.split.cut)}
          </text>
        </g>
      )}
      {focus.id !== 'r' && (
        <rect
          {...frame(focus.area)}
          fill="none"
          stroke="#2c60c8"
          strokeDasharray="4 4"
          strokeWidth="1.6"
        />
      )}
      {markers.map(({ n, x1, x2, y1, y2, vertical }) => (
        <g key={n.id} data-split={n.id} className={vertical ? 'dt-vertical' : 'dt-horizontal'}>
          <title>
            {n.order}번 질문 · {question(n.split!)} mm
          </title>
          <line x1={x1} x2={x2} y1={y1} y2={y2} stroke="transparent" strokeWidth={compact ? 12 : 16} />
          <line
            className="dt-cut"
            x1={x1}
            x2={x2}
            y1={y1}
            y2={y2}
            stroke={focus.id === n.id ? '#225eea' : '#525f78'}
            strokeWidth={focus === n ? 2.8 : 1.8}
          />
        </g>
      ))}
      {s.neighbors &&
        votes.voters.map((p) => (
          <line
            key={p.id}
            className="dt-vote-link"
            x1={x(p.x)}
            y1={y(p.y)}
            x2={cx}
            y2={cy}
            stroke={p.bad ? '#d6712a' : '#3474d8'}
            strokeDasharray="4 3"
            strokeWidth="1.6"
            pointerEvents="none"
          />
        ))}
      {s.points.map((p) => {
        const voter = s.neighbors && votes.voters.some((v) => p.id === v.id)
        const color = p.bad ? palette.bad : palette.good
        const active = tip === p || voter
        return (
          <g
            key={p.id}
            transform={'translate(' + x(p.x) + ' ' + y(p.y) + ')'}
            data-part={p.id}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse' && !drag.current) hover(p)
            }}
            onPointerLeave={() => hover(undefined)}
            opacity={focus.points.includes(p) || active ? 1 : 0.35}
          >
            {active && <circle r={dot + 3.8} fill="white" stroke={color} strokeWidth="1.7" />}
            {p.bad ? (
              <path
                d={'M0 ' + (-dot - 1.5) + ' L' + (dot + 1.4) + ' ' + dot + ' H' + (-dot - 1.4) + 'Z'}
                fill={color}
                stroke="white"
                strokeWidth=".85"
                strokeLinejoin="round"
              />
            ) : (
              <circle r={dot} fill={color} stroke="white" strokeWidth="1.1" />
            )}
          </g>
        )
      })}
      {markers.map(({ n, mx, my, vertical }) => (
        <g
          key={n.id}
          data-split={n.id}
          className={vertical ? 'dt-vertical' : 'dt-horizontal'}
          transform={'translate(' + mx + ' ' + my + ')'}
        >
          <title>
            {n.order}번 · {question(n.split!)} mm · 끌어서 변경
          </title>
          <circle
            r={compact ? 11 : 13}
            fill={focus === n ? '#225eea' : '#425370'}
            stroke="white"
            strokeWidth="2"
          />
          <text y={4.5} textAnchor="middle" fontSize={compact ? 12 : 13} fill="white" fontWeight="680">
            {n.order}
          </text>
        </g>
      ))}
      <g
        className="dt-query"
        transform={'translate(' + cx + ' ' + cy + ') scale(' + (compact ? 0.87 : 1) + ')'}
      >
        <circle r="16" fill="#ffffffad" />
        <path
          d="M0 -14 14 0 0 14 -14 0Z"
          fill="#182a45"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text x="0" y="4.5" textAnchor="middle" fontSize="13" fill="white" fontWeight="700">
          ?
        </text>
      </g>
      {tip && (
        <g
          pointerEvents="none"
          transform={
            'translate(' +
            within(x(tip.x) - 83, 1, width - 168) +
            ' ' +
            (y(tip.y) < 55 ? y(tip.y) + 15 : y(tip.y) - 44) +
            ')'
          }
        >
          <rect width={166} height={29} rx="6" fill="#1a2d4b" />
          <text textAnchor="middle" x={83} y={19} fontSize={12} fill="white">
            {tip.id}번 · {verdict(tip.bad)} · ({mm(tip.x)}, {mm(tip.y)})
          </text>
        </g>
      )}
    </svg>
  )
}
