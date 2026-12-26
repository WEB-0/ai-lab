import { useEffect, useState } from 'react'
import { fmt, clamp, seq } from './math.js'
const C = ['#19695f', '#db582f', '#8168a0', '#c33922', '#b58b27', '#3c7f9d', '#9d4a63', '#55782b']
const color = (i) => (i < 0 ? '#959995' : C[(i || 0) % 8])
export function Graph({ vis, active, onPick, compact = false }) {
  const { points = [], lines = [], axes, bounds, field } = vis
  const data = points.concat(...lines),
    xs = data.map((p) => p[0]),
    ys = data.map((p) => p[1])
  let [l, r, b, t] = bounds || [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  if (r === l) {
    l--
    r++
  }
  if (t === b) {
    b -= 0.5
    t += 0.5
  }
  const h = compact ? 121 : 222,
    X = (x) => 77 + ((x - l) / (r - l)) * 429,
    Y = (y) => h + 22 - ((y - b) / (t - b)) * h,
    short = (x) => (Math.abs(x) >= 1e5 ? x.toExponential(1) : fmt(+x.toPrecision(3)))
  return (
    <svg
      viewBox={`0 0 546 ${h + 84}`}
      role="img"
      aria-label={vis.title}
      className="at-graph"
      style={{ cursor: onPick ? 'crosshair' : undefined }}
      onClick={(e) => {
        if (!onPick) return
        const s = e.currentTarget,
          pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse())
        onPick(clamp((pt.x - 77) / 429))
      }}
    >
      {field?.map((v, i) => (
        <rect
          key={i}
          x={77 + ((i % 40) * 429) / 40}
          y={22 + (Math.floor(i / 40) * h) / 26}
          width={429 / 40 + 0.4}
          height={h / 26 + 0.4}
          opacity=".12"
          fill={color(v)}
        />
      ))}
      {seq(compact ? 3 : 5, (i) => {
        const v = b + ((t - b) * i) / (compact ? 2 : 4)
        return (
          <g key={i}>
            <path d={`M77 ${Y(v)}h429`} stroke="#dadbd7" />
            <text x="68" y={Y(v) + 5} textAnchor="end">
              {short(v)}
            </text>
          </g>
        )
      })}
      {seq(5, (i) => {
        const v = l + ((r - l) * i) / 4
        return (
          <g key={i}>
            <path d={`M${X(v)} 22v${h}`} stroke="#777" opacity=".13" />
            <text x={X(v)} y={h + 45} textAnchor="middle">
              {short(v)}
            </text>
          </g>
        )
      })}
      <text x="77" y="13">
        {axes[1]}
      </text>
      <text x="290" y={h + 74} textAnchor="middle">
        {axes[0]}
      </text>
      {lines.map((a, i) => (
        <polyline
          key={i}
          points={a.map(([x, y]) => [X(x), Y(y)].join(',')).join(' ')}
          fill="none"
          stroke={color(i > 2 ? 2 : i)}
          strokeWidth={lines.length > 5 ? 1.4 : i ? 2.6 : 2.9}
          strokeOpacity={lines.length > 5 && i > 1 ? 0.45 : 1}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
      {points.map(([x, y, j], i) =>
        j === 3 ? (
          <rect
            key={i}
            x={X(x) - 7}
            y={Y(y) - 7}
            width="14"
            height="14"
            fill="#232624"
            stroke="white"
            strokeWidth="2"
            transform={`rotate(45 ${X(x)} ${Y(y)})`}
          />
        ) : (
          <circle
            key={i}
            cx={X(x)}
            cy={Y(y)}
            r={j === 1 ? 6.6 : 5.8}
            fill={color(j)}
            stroke="white"
            strokeWidth="1.4"
          >
            <title>
              {fmt(x)} · {fmt(y)}
            </title>
          </circle>
        ),
      )}
      {active && (
        <>
          <path d={`M${X(active[0])} 22v${h}`} stroke="#da492b" strokeDasharray="5 4" />
          <circle
            cx={X(active[0])}
            cy={Y(active[1])}
            r="7.5"
            fill="#d63c1c"
            stroke="#fff"
            strokeWidth="2.5"
          />
        </>
      )}
    </svg>
  )
}
function Maze({ vis }) {
  const [cursor, set] = useState(vis.seen.length)
  const [running, run] = useState(false)
  const total = vis.seen.length
  useEffect(() => {
    if (!running) return
    if (cursor >= total) {
      run(false)
      return
    }
    const timer = setTimeout(() => set(cursor + 1), 85)
    return () => clearTimeout(timer)
  }, [cursor, running])
  const path = cursor === total ? vis.path : []
  const shown = vis.seen.slice(0, cursor)
  const cells = vis.arrays[0].map((x, i) =>
    x === -1 ? -1 : path.includes(i) ? 2 : shown.includes(i) ? 1 : 0,
  )
  return (
    <div className="at-maze">
      <Visual
        vis={{
          ...vis,
          arrays: [cells],
          maze: false,
          route: true,
          path,
          mark: cursor === total ? undefined : shown.at(-1),
        }}
      />
      <div>
        <button
          className="btn"
          onClick={() => {
            if (cursor >= total) set(0)
            run(!running)
          }}
        >
          {running ? '일시 정지' : '방문 순서 재생'}
        </button>
        <input
          aria-label="방문 순서"
          type="range"
          min={0}
          max={total}
          value={cursor}
          onChange={(e) => {
            run(false)
            set(+e.target.value)
          }}
        />
        <span>
          {cursor} / {total}
        </span>
      </div>
    </div>
  )
}
export function Visual({ vis }) {
  if (vis.maze) return <Maze vis={vis} />
  if (vis.type === 'plot') return <Graph vis={vis} />
  if (vis.type === 'texts')
    return (
      <ol className="at-texts">
        {vis.items.map((x, i) => (
          <li key={i} className={vis.selected.includes(i) ? 'is' : ''}>
            {x}
          </li>
        ))}
      </ol>
    )
  if (vis.type === 'grid')
    return (
      <div className="at-grid">
        {vis.arrays.map((a, i) => (
          <div key={i}>
            <svg viewBox={`0 0 ${vis.w} ${a.length / vis.w}`} role="img" aria-label={vis.labels[i]}>
              {a.map((v, k) => (
                <rect
                  key={k}
                  x={k % vis.w}
                  y={Math.floor(k / vis.w)}
                  width=".985"
                  height=".985"
                  fill={
                    vis.route
                      ? { '-1': '#323536', 0: '#f1efea', 1: '#9cc6bb', 2: '#ef653f', 3: '#ffc85a' }[v]
                      : v < 0
                        ? C[1]
                        : C[0]
                  }
                  opacity={vis.route ? 1 : 0.05 + 0.95 * clamp(Math.abs(v))}
                >
                  <title>
                    {(k % vis.w) + 1}, {Math.floor(k / vis.w) + 1} · {fmt(v)}
                  </title>
                </rect>
              ))}
              {vis.stairs?.map((k) => (
                <g key={'step' + k} transform={'translate(' + k + ' 0)'}>
                  <rect x=".05" y=".05" width=".9" height=".9" rx=".08" fill="#f5c051" />
                  <path d="M.11 .79H.38V.53H.62V.27H.86" fill="none" stroke="#5b4317" strokeWidth=".09" />
                </g>
              ))}
              {vis.mark != null && (
                <rect
                  x={vis.mark % vis.w}
                  y={Math.floor(vis.mark / vis.w)}
                  width="1"
                  height="1"
                  stroke="#ff3e19"
                  fill="none"
                  strokeWidth=".23"
                />
              )}
              {vis.path?.length > 0 && (
                <polyline
                  points={vis.path
                    .map((k) => [(k % vis.w) + 0.5, Math.floor(k / vis.w) + 0.5].join(','))
                    .join(' ')}
                  stroke="white"
                  strokeWidth=".1"
                  fill="none"
                />
              )}
            </svg>
            <span>{vis.labels[i]}</span>
          </div>
        ))}
      </div>
    )
  let { nodes, edges } = vis
  const x = (i) => nodes[i][0] * 5.6,
    y = (i) => nodes[i][1] * 2.9
  return (
    <svg className="at-net" viewBox="0 0 560 290" role="img" aria-label={vis.title}>
      {edges.map(([i, j, l, h], k) => (
        <g key={k}>
          <line
            x1={x(i)}
            x2={x(j)}
            y1={y(i)}
            y2={y(j)}
            stroke={h === 1 ? C[1] : '#878d89'}
            strokeDasharray={h === -1 ? '5 4' : ''}
            strokeWidth={h === 1 ? 3 : 1.6}
          />
          {l != null && (
            <text
              x={x(i) * 0.36 + x(j) * 0.64}
              y={y(i) * 0.36 + y(j) * 0.64 + 4}
              stroke="white"
              strokeWidth="7"
              paintOrder="stroke"
            >
              {l}
            </text>
          )}
        </g>
      ))}
      {nodes.map(([, , l, h], i) => (
        <g key={i}>
          <rect
            x={x(i) - 46}
            y={y(i) - 21}
            rx="5"
            width="92"
            height="42"
            stroke={h ? '#cf4427' : '#a8b3af'}
            fill={h ? '#fff1ea' : '#fff'}
          />
          <text
            x={x(i)}
            y={y(i) + 6}
            fill={h ? '#be3618' : '#1d2926'}
            style={{ fontSize: String(l).length >= 8 ? 13 : undefined }}
          >
            {l}
          </text>
          {vis.second && i > 0 && (
            <text x={x(i)} y={y(i) + 47}>
              {Math.round(vis.second[i - 1] * 100)}%
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}
export function Bars({ table }) {
  const m = Math.max(...Object.values(table).map(Math.abs)) || 1
  return (
    <div className="at-bars">
      {Object.entries(table).map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <i>
            <b style={{ width: (Math.abs(v) / m) * 100 + '%', background: v < 0 ? C[1] : C[0] }} />
          </i>
          <strong>{fmt(v)}</strong>
        </div>
      ))}
    </div>
  )
}
