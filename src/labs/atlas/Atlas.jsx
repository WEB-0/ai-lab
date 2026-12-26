import { useMemo, useState, useRef, useLayoutEffect } from 'react'
import { Frame, usePlay } from './Page'
import { Graph, Visual, Bars } from './Charts'
import { labs, fmt, plot } from './math.js'
import './paths'
import './classify'
import './groups'
import './series'
import './neural'
import './text'
import './vision'
import './policy'
import './generate'
import './language'
const options = {
  1: ['방문 규칙', '너비 우선', '깊이 우선'],
  17: ['규제 방식', '릿지', '라쏘'],
  30: ['모델 결합', '다수결', '스태킹'],
  36: ['묶음 사이 거리', '최소', '평균', '최대'],
  46: ['이웃 유지 방법', 't-SNE', 'UMAP'],
  75: ['표준화 방향', '배치', '층'],
  88: ['비교 낱말', '눈사람', '눈꽃', '사람', '여름날'],
  102: ['세 번째 칸', '공백', '나'],
  105: ['필터 방향', '가로', '세로'],
  106: ['필터 방향', '가로', '세로'],
  107: ['필터 방향', '가로', '세로'],
  125: ['선택 규칙', 'UCB', '톰슨'],
  159: ['후보 제한', '없음', 'Top-2', 'Top-p 0.8'],
}
function Slider({ axis: a, i, change, choices }) {
  if (choices)
    return (
      <div className="at-toggle" role="group" aria-label={choices[0]}>
        <span>{choices[0]}</span>
        <div>
          {choices.slice(1).map((s, k) => (
            <button key={s} aria-pressed={k === i} onClick={() => change(k)}>
              {s}
            </button>
          ))}
        </div>
      </div>
    )
  return (
    <label className="at-slider">
      <span>
        {a.label}
        <output>{fmt(a.values[i])}</output>
      </span>
      <input
        type="range"
        aria-label={a.label}
        aria-valuetext={fmt(a.values[i])}
        min={0}
        max={a.values.length - 1}
        value={i}
        onChange={(e) => change(+e.target.value)}
      />
      <small>
        {a.min}
        <span>{a.max}</span>
      </small>
    </label>
  )
}
export default function Atlas({ algorithmId: id, params, onChange }) {
  let lab = labs[id],
    { question, formula, metric, x, y, compute } = lab
  const p = new URLSearchParams(params)
  const initial = (a, key) => {
    const v = Number(p.get(key) ?? a.start)
    return a.values.indexOf(a.values.includes(v) ? v : a.start)
  }
  const [i, setI] = useState(initial(x, 'x')),
    [j, setJ] = useState(initial(y, 'y'))
  const [stop, controls] = usePlay(
    i,
    x.values.length - 1,
    setI,
    Math.min(940, Math.max(155, 9500 / x.values.length)),
  )
  const data = useMemo(() => x.values.map((v) => compute(v, y.values[j])), [lab, j])
  const { v, table, note, vis } = data[i],
    series = data.map((z, k) => [x.values[k], z.v]),
    select = (k) => {
      stop()
      setI(k)
    }
  const xDisplay = (a) => (id === 1 ? options[1][a + 1] : fmt(a))
  const yDisplay = (a) => (id !== 1 && options[id] ? options[id][y.values.indexOf(a) + 1] : fmt(a))
  const curve = plot(metric, [], [series], [x.label, metric])
  const [compare, setCompare] = useState(false)
  const tab = useRef()
  useLayoutEffect(() => {
    const el = tab.current,
      row = el.querySelector('tr[aria-current]')
    if (!row) return
    const pos = row.getBoundingClientRect().top - el.getBoundingClientRect().top
    if (pos < 40 || pos + row.offsetHeight > el.clientHeight) el.scrollTop += pos - el.clientHeight * 0.48
  }, [i])
  return (
    <Frame
      id={id}
      onChange={onChange}
      params={`x=${x.values[i]}&y=${y.values[j]}`}
      reset={() => {
        setI(x.values.indexOf(x.start))
        setJ(y.values.indexOf(y.start))
        setCompare(false)
      }}
      stop={stop}
    >
      <section className="at-strip">
        <Slider choices={id === 1 ? options[id] : null} axis={x} i={i} change={select} />
        <Slider
          choices={id === 1 ? null : options[id]}
          axis={y}
          i={j}
          change={(k) => {
            stop()
            setJ(k)
          }}
        />
        {controls}
      </section>
      <div className="at-split">
        <div className="at-main">
          <h2>{vis?.title || question}</h2>
          <div className="at-figure">
            {vis ? (
              <Visual key={i + '-' + j} vis={vis} />
            ) : (
              <Graph
                vis={curve}
                active={series[i]}
                onPick={(r) => select(Math.round(r * (data.length - 1)))}
              />
            )}
          </div>
          <p className="at-note">{note}</p>
        </div>
        <div className="at-work">
          <h2>{vis ? question : '계산 과정'}</h2>
          <div className="at-math">{formula}</div>
          <div className="at-answer">
            <span>{metric}</span>
            <strong>{fmt(v)}</strong>
          </div>
          {id === 32 ? (
            <table className="at-matrix">
              <thead>
                <tr>
                  <th>혼동 행렬</th>
                  <th>불량 판정</th>
                  <th>정상 판정</th>
                </tr>
              </thead>
              <tbody>
                {['실제 불량', '실제 정상'].map((n, j) => (
                  <tr key={n}>
                    <td>{n}</td>
                    {Object.entries(table)
                      .slice(2 * j, 2 * j + 2)
                      .map(([label, t], i) => (
                        <td key={label} className={i !== j ? 'miss' : ''}>
                          {t}
                          <small>{label}</small>
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Bars table={table} />
          )}
          <button
            className="at-link"
            onClick={() => {
              stop()
              setCompare(!compare)
            }}
          >
            {compare ? '비교 접기' : '시작 조건과 비교하기'}
          </button>
          {compare && (
            <p className="at-compare">
              {x.label} {xDisplay(x.start)}, {options[id] && id !== 1 ? options[id][0] : y.label}{' '}
              {yDisplay(y.start)}일 때 {fmt(compute(x.start, y.start).v)} → 현재 {fmt(v)}
            </p>
          )}
        </div>
      </div>
      <section className="at-analysis">
        <div>
          <h2>{x.label}에 따른 변화</h2>
          {vis ? (
            <Graph
              vis={curve}
              active={series[i]}
              onPick={(r) => select(Math.round(r * (data.length - 1)))}
            />
          ) : (
            <p>
              두 번째 조건은 {yDisplay(y.values[j])}입니다. 표에서 조건을 선택하면 위 그래프의 강조점이
              움직입니다.
            </p>
          )}
        </div>
        <div className="at-table" ref={tab}>
          <table>
            <thead>
              <tr>
                <th>{x.label}</th>
                <th>{metric}</th>
                <th>이전 값과 차이</th>
              </tr>
            </thead>
            <tbody>
              {series.map(([a, b], k) => (
                <tr key={k} aria-current={k === i ? 'true' : undefined} onClick={() => select(k)}>
                  <td>
                    <button onClick={() => select(k)}>{xDisplay(a)}</button>
                  </td>
                  <td>{fmt(b)}</td>
                  <td>{k ? fmt(b - series[k - 1][1]) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Frame>
  )
}
