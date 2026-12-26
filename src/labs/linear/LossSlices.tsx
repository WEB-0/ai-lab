import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointer } from 'react'
import { ChartSpline } from 'lucide-react'
import { analyze, bounds, lossSlice, parameter, score, short, type Line } from './model.ts'

type Props = { line: Line; set: (name: keyof Line, n: number) => void }
function Slice({ line, set, name }: { name: keyof Line } & Props) {
  const root = useRef<SVGSVGElement>(null)
  const [width, resize] = useState(480)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => {
      if (e.contentRect.width > 130) resize(Math.floor(e.contentRect.width))
    })
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [])
  const [lo, hi] = bounds[name]
  const variable = name === 'a' ? '기울기' : '절편'
  const fixed = name === 'a' ? '절편 b = ' + short(line.b) : '기울기 a = ' + short(line.a)
  const { samples, stride } = lossSlice(line, name)
  const mse = analyze(line).mse
  const left = 37,
    right = 14,
    top = 37,
    h = 144
  const w = width - left - right,
    height = top + h + 33
  const x = (value: number) => left + (w * (value - lo)) / (hi - lo)
  const y = (loss: number) => top + h * (1 - loss / (4 * stride))
  const cx = x(line[name]),
    cy = y(mse)
  const curve = samples
    .map(({ value, mse }, i) => (i === 0 ? 'M' : 'L') + x(value) + ' ' + y(mse))
    .join('')
  function move(e: ReactPointer<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const value = lo + ((((e.clientX - box.left) * width) / box.width - left) * (hi - lo)) / w
    set(name, parameter(name, value))
  }
  const xticks = name === 'a' ? [0, 1, 2, 3, 4, 5, 6] : [0, 2, 4, 6, 8, 10]
  return (
    <div className="reg-slice">
      <div className="between">
        <h3>
          {variable} <em>{name}</em>만 바꿀 때
        </h3>
        <span>{fixed} 고정</span>
      </div>
      <svg
        ref={root}
        viewBox={'0 0 ' + width + ' ' + height}
        width="100%"
        height={height}
        role="slider"
        tabIndex={0}
        aria-label={variable + '에 따른 평균제곱오차'}
        aria-valuemin={lo}
        aria-valuemax={hi}
        aria-valuenow={line[name]}
        aria-valuetext={short(line[name]) + ', 평균제곱오차 ' + score(mse) + '분²'}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
        }}
        onKeyDown={(e) => {
          const delta = (
            {
              ArrowRight: 0.1,
              ArrowLeft: -0.1,
              ArrowUp: 0.1,
              ArrowDown: -0.1,
              Home: lo - line[name],
              End: hi - line[name],
            } as Record<string, number>
          )[e.key]
          if (delta !== undefined) {
            e.preventDefault()
            set(name, parameter(name, line[name] + delta))
          }
        }}
      >
        <g className="grid">
          <text x={left} y={16} className="axis-title">
            MSE (분²)
          </text>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line x1={left} x2={x(hi)} y1={y(stride * i)} y2={y(stride * i)} />
              <text textAnchor="end" x={left - 9} y={y(stride * i) + 4}>
                {i * stride}
              </text>
            </g>
          ))}
          {xticks.map((value) => (
            <g key={value}>
              <line x1={x(value)} x2={x(value)} y1={y(0)} y2={top} />
              <text textAnchor="middle" x={x(value)} y={y(0) + 22}>
                {value}
              </text>
            </g>
          ))}
        </g>
        <path
          d={'M' + left + ' ' + top + 'V' + y(0) + 'H' + x(hi)}
          fill="none"
          stroke="#a7b6cd"
          strokeWidth="1.15"
        />
        <path d={curve} fill="none" stroke="#3166df" strokeWidth="2.65" />
        <path
          d={'M' + left + ' ' + cy + 'H' + cx + 'V' + y(0)}
          fill="none"
          stroke="#d96b19"
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />
        <circle cx={cx} cy={cy} r={10} fill="#eb812632" />
        <circle cx={cx} cy={cy} r={6} fill="#da6412" stroke="white" strokeWidth="1.8" />
      </svg>
      <div className="slice-output">
        <span>
          {variable} <em>{name}</em> = <b>{short(line[name])}</b>
        </span>
        <span>
          MSE <b>{score(mse)} 분²</b>
        </span>
      </div>
    </div>
  )
}
export function LossSlices(props: Props) {
  return (
    <section className="card reg-curves">
      <h2>
        <ChartSpline />
        기울기와 절편에 따른 오차
      </h2>
      <p>
        곡선을 누르거나 주황색 점을 좌우로 끌어 보세요. 다른 값은 고정한 채 한 값만 바꿉니다. 점이
        낮을수록 평균제곱오차가 작습니다. 두 그래프의 세로축 눈금은 다를 수 있습니다.
      </p>
      <div className="reg-pair">
        <Slice name="a" {...props} />
        <Slice name="b" {...props} />
      </div>
    </section>
  )
}
