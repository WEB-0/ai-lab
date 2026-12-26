import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointer } from 'react'
import {
  analyze,
  bounds,
  parameter,
  predict,
  short,
  signed,
  equation,
  type Entry,
  type Line,
  type State,
} from './model.ts'

type Props = {
  s: State
  values: ReturnType<typeof analyze>
  set: (key: keyof Line, value: number) => void
  select: (x: number) => void
}
type Drag = { pointer: number; key: keyof Line; top: number; value: number }
const blue = '#2d65e9',
  orange = '#e27422',
  ink = '#203452'
const ticks = [0, 1, 2, 3, 4, 5]
const times = [0, 5, 10, 15, 20, 25, 30, 35, 40]

// Use measured pixel dimensions so labels and grip targets stay legible on tablets.
export function RegressionPlot({ s, values, set, select }: Props) {
  const root = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const [width, resize] = useState(710)
  const [held, hold] = useState<keyof Line | null>(null)
  const clip = useId()
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => {
      if (e.contentRect.width > 140) resize(Math.floor(e.contentRect.width))
    })
    const svg = root.current!
    observer.observe(svg)
    // Some touch browsers only respect touch-action on the outer SVG.
    // Reserve vertical drags on the line and grips, leaving the grid scrollable.
    function reserveDrag(event: TouchEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest('.line-grip,.grab-line') &&
        event.cancelable
      )
        event.preventDefault()
    }
    svg.addEventListener('touchstart', reserveDrag, { passive: false })
    return () => {
      observer.disconnect()
      svg.removeEventListener('touchstart', reserveDrag)
    }
  }, [])
  const phone = width < 485,
    small = width < 365
  const left = small ? 44 : 55,
    right = phone ? 25 : 35,
    top = phone ? 15 : 18,
    bottom = 46
  const w = width - left - right,
    h = phone ? 190 : 257
  const height = h + top + bottom
  const x = (i: number) => left + (w * i) / 5
  const y = (t: number) => top + h * (1 - t / 40)
  const current = values.rows[s.selected - 1]
  const forecast = values.test.predicted
  const line = (l: Line) => 'M' + x(0) + ' ' + y(l.b) + 'L' + x(5) + ' ' + y(predict(l, 5))
  const tipWidth = phone ? 92 : 125
  const high = forecast >= 35
  const tipX = x(5) - tipWidth + (high ? -20 : 12)
  // Leave enough clearance above the fourth record on narrow screens.
  const tipAnchor = Math.max(forecast, s.revealed ? values.test.y : 0, 28)
  const tipY = high ? y(forecast) - 14 : y(tipAnchor) - (phone ? 41 : 46)
  function begin(e: ReactPointer<SVGElement>, key: keyof Line) {
    if (e.button !== 0 || drag.current) return
    const svg = root.current!
    const pos = e.currentTarget
    pos.setPointerCapture(e.pointerId)
    drag.current = { pointer: e.pointerId, key, top: e.clientY, value: s[key] }
    hold(key)
    svg.classList.add('is-dragging')
  }
  function move(e: ReactPointer<SVGSVGElement>) {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    const delta =
      ((((d.top - e.clientY) * height) / e.currentTarget.getBoundingClientRect().height) * 40) / h
    set(d.key, parameter(d.key, d.value + delta / (d.key === 'a' ? 5 : 1)))
  }
  function end() {
    drag.current = null
    hold(null)
    root.current?.classList.remove('is-dragging')
  }
  function handle(key: keyof Line, v: number, py: number) {
    const px = x(v)
    const name = key === 'b' ? '절편' : '기울기'
    const [lo, hi] = bounds[key]
    return (
      <g
        key={key}
        className="line-grip"
        transform={'translate(' + px + ' ' + py + ')'}
        role="slider"
        tabIndex={0}
        aria-label={'그래프에서 ' + name + ' 조절'}
        aria-orientation="vertical"
        aria-valuemin={lo}
        aria-valuemax={hi}
        aria-valuenow={s[key]}
        onPointerDown={(e) => begin(e, key)}
        onKeyDown={(e) => {
          const d = (
            {
              ArrowDown: -0.1,
              ArrowUp: 0.1,
              ArrowLeft: -0.1,
              ArrowRight: 0.1,
              PageUp: 1,
              PageDown: -1,
              Home: lo - s[key],
              End: hi - s[key],
            } as Record<string, number>
          )[e.key]
          if (typeof d === 'number') {
            e.preventDefault()
            set(key, parameter(key, s[key] + d))
          }
        }}
      >
        <title>{name} 조절</title>
        <circle r="20" fill="transparent" />
        <circle className="grip-focus" r="15" fill={held === key ? '#2f6af135' : '#2f6af117'} />
        <circle r="9" fill="white" stroke={blue} strokeWidth="2.5" />
        <path
          d="M-3 -1.5 0 -4.3 3 -1.5M-3 1.5 0 4.3 3 1.5"
          stroke={blue}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </g>
    )
  }
  function residual(r: Entry) {
    const px = x(r.x),
      py = y(r.y),
      yp = y(r.predicted),
      active = s.selected === r.x
    const distance = Math.abs(yp - py)
    // Put each signed label on the outer side of the line to keep it readable.
    const dir = r.residual >= 0 ? -1 : 1
    const outside = phone || distance < 26
    const labelX = outside ? px : px + dir * 26
    const labelY = outside ? py + dir * (active ? 23 : 19) : (py + yp) / 2
    const side = px + dir * (active ? 14 : 11)
    return (
      <g
        key={r.x}
        className={'sample' + (active ? ' active' : '')}
        data-observation={r.x}
        role="button"
        tabIndex={0}
        aria-label={
          r.x +
          '개 기록 선택. 실제 ' +
          short(r.y) +
          '분, 예측 ' +
          short(r.predicted) +
          '분, 오차 ' +
          signed(r.residual) +
          '분'
        }
        aria-pressed={active}
        onClick={() => select(r.x)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            select(r.x)
          }
        }}
      >
        <rect
          x={px - Math.min(w / 12, 28)}
          y={Math.min(py, yp) - 13}
          width={Math.min(w / 6, 56)}
          height={distance + 26}
          fill="transparent"
        />
        {s.errors && (
          <>
            <line
              className="residual-line"
              x1={px}
              x2={px}
              y1={py}
              y2={yp}
              stroke={orange}
              strokeWidth={active ? 4 : 3}
              strokeLinecap="round"
            />
            {distance > 0 && distance < 24 && (
              <path
                d={
                  'M' +
                  (side - dir * 3) +
                  ' ' +
                  py +
                  'h' +
                  dir * 6 +
                  ' M' +
                  side +
                  ' ' +
                  py +
                  'V' +
                  yp +
                  ' M' +
                  (side - dir * 3) +
                  ' ' +
                  yp +
                  'h' +
                  dir * 6
                }
                stroke={orange}
                fill="none"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            )}
            <text
              x={labelX}
              y={labelY + 4}
              className="residual-label"
              textAnchor="middle"
              fill={r.residual === 0 ? '#67778d' : '#b14b08'}
            >
              {signed(Number(r.residual.toFixed(2)))}
            </text>
          </>
        )}
        {active && <circle r="13" cx={px} cy={py} fill="#244e8c18" />}
        {distance > 1 && (
          <circle
            cx={px}
            cy={yp}
            r={distance > 9 ? 4.6 : 3.5}
            fill="white"
            stroke={blue}
            strokeWidth="2.15"
          />
        )}
        <circle
          cx={px}
          cy={py}
          r={distance < 9 && distance > 0 ? 4.5 : 6.3}
          fill={ink}
          stroke={distance === 0 ? blue : 'white'}
          strokeWidth={distance === 0 ? 3 : 1.7}
        />
        <circle
          className="sample-focus"
          cx={px}
          cy={py}
          r="11.3"
          stroke={ink}
          strokeWidth="1.2"
          fill="none"
          opacity={active ? 1 : 0}
        />
      </g>
    )
  }
  return (
    <div className="reg-plot">
      <svg
        ref={root}
        width="100%"
        height={height}
        viewBox={'0 0 ' + width + ' ' + height}
        aria-label="부품 수와 출력 시간. 직선 양쪽의 손잡이를 위아래로 끌어 보세요."
        role="group"
        onPointerMove={move}
        onLostPointerCapture={end}
        onPointerCancel={end}
      >
        <defs>
          <clipPath id={clip}>
            <rect x={left} y={top} width={w} height={h} />
          </clipPath>
        </defs>
        <g className="grid">
          <rect x={x(4.5)} width={w * 0.1} y={top} height={h} fill="#f1f6ff" />
          {ticks.map((i) => (
            <g key={i}>
              <line x1={x(i)} x2={x(i)} y1={top} y2={y(0)} />
              <text
                x={x(i)}
                y={y(0) + 24}
                textAnchor="middle"
                style={i === 5 ? { fill: blue, fontWeight: 700 } : undefined}
              >
                {i}
              </text>
            </g>
          ))}
          {times
            .filter((v) => !phone || v % 10 === 0)
            .map((v) => (
              <g key={v}>
                <line x1={left} x2={x(5)} y1={y(v)} y2={y(v)} />
                <text x={left - 14} y={y(v) + 4.5} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
          <path
            d={'M' + left + ' ' + top + 'V' + y(0) + 'H' + x(5)}
            fill="none"
            stroke="#a7b6cd"
            strokeWidth="1.15"
          />
          <text
            className="axis-title"
            textAnchor="middle"
            transform={'translate(' + (small ? 9 : 11) + ' ' + y(20) + ') rotate(-90)'}
          >
            출력 시간 (분)
          </text>
          <text className="axis-title" textAnchor="middle" x={left + w / 2} y={height - 4}>
            부품 수 (개)
          </text>
        </g>
        <g clipPath={'url(#' + clip + ')'}>
          {s.reference && (
            <path
              d={line(s.reference)}
              stroke="#15866c"
              fill="none"
              strokeWidth="2.6"
              strokeDasharray="7 5"
            />
          )}
          <path className="fit-line" d={line(s)} stroke={blue} fill="none" strokeWidth="3.2" />
          <path
            className="grab-line"
            d={line(s)}
            stroke="transparent"
            strokeWidth="19"
            fill="none"
            onPointerDown={(e) => begin(e, 'b')}
          />
        </g>
        {s.revealed && (
          <g>
            {s.errors && (
              <line
                x1={x(5)}
                x2={x(5)}
                y1={y(forecast)}
                y2={y(values.test.y)}
                stroke={orange}
                strokeWidth="3"
              />
            )}
            <path d={'M' + x(5) + ' ' + y(values.test.y) + 'h17'} stroke={ink} strokeWidth="1.5" />
            <rect
              x={x(5) + 11}
              y={y(values.test.y) - 6}
              width="12"
              height="12"
              fill={ink}
              stroke="white"
              strokeWidth="1.6"
              rx="2"
            />
          </g>
        )}
        <text className="plot-equation" x={x(0) + (phone ? 5 : 13)} y={y(40) + (phone ? 19 : 26)}>
          {equation(s)}
        </text>
        {values.rows.map(residual)}
        <g pointerEvents="none">
          <path
            d={'M' + x(5) + ' ' + y(tipAnchor) + (high ? 'h-25' : 'V' + (tipY + 24))}
            stroke="#7594d7"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          {!high && tipAnchor > forecast && !s.revealed && (
            <path
              d={'M' + x(5) + ' ' + y(forecast) + 'V' + y(tipAnchor)}
              stroke="#7594d7"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          )}
          <rect x={tipX} y={tipY} width={tipWidth} height={phone ? 25 : 28} fill={blue} rx="6" />
          <text
            x={tipX + tipWidth / 2}
            y={tipY + (phone ? 16.7 : 18.5)}
            fill="#fff"
            fontSize={phone ? 12.5 : 14}
            fontWeight="640"
            textAnchor="middle"
          >
            {phone ? '예측 ' : '5개 예측 '}
            {short(Number(forecast.toFixed(2)))}분
          </text>
        </g>
        {handle('b', 0, y(s.b))}
        {handle('a', 5, y(forecast))}
      </svg>
      <div className="legend reg-legend">
        <span>
          <i className="actual-icon" />
          실제 시간
        </span>
        <span>
          <i className="prediction-icon" />
          예측 직선
        </span>
        {s.errors && (
          <span>
            <i className="err-icon" />
            오차
          </span>
        )}
        {s.revealed && (
          <span>
            <i className="test-icon" />
            5개 실제 {values.test.y}분
          </span>
        )}
        {s.reference && (
          <span>
            <i className="ref-icon" />
            {s.optimal ? '최적선' : '비교선'}
          </span>
        )}
      </div>
      <div className="reg-focus">
        <b>{current.x}개</b>
        <div>
          실제 <strong>{short(current.y)}</strong> − 예측{' '}
          <strong className="blue">{short(current.predicted)}</strong> = 오차{' '}
          <strong className="orange">{signed(current.residual)}분</strong>
        </div>
      </div>
    </div>
  )
}
