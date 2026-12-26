import { useMemo, useState, useEffect } from 'react'
import { Shuffle } from 'lucide-react'
import { image, W, H, delta, rgb, train } from './color'
import { Frame, read, usePlay } from './Page'
import { Space, Picture } from './Space'
import { Graph } from './Charts'
import { plot } from './math'
import './kmeans.css'
const keys = [2, 3, 4, 5, 6, 8, 12, 16],
  start = 47 * W + 25
const num = (v, d = 1) => v.toLocaleString('en-US', { maximumFractionDigits: d })
function Compare({ seed, k, choose }) {
  const [sets, update] = useState([])
  useEffect(() => {
    let timer,
      j = 0,
      done = false
    function next() {
      if (done || j === keys.length) return
      let count = keys[j++],
        s = train(image, count, seed).at(-1)
      update((a) => [...a, s])
      timer = setTimeout(next, 35)
    }
    timer = setTimeout(next, 80)
    return () => {
      done = true
      clearTimeout(timer)
    }
  }, [seed])
  return (
    <section className="km-compare">
      <h2>색을 몇 가지 남길까요?</h2>
      <p>
        같은 그림의 색 수를 바꿔 마지막 결과를 비교합니다. 숫자는 픽셀 하나당 평균 제곱 거리입니다. 그림을
        누르면 해당 조건에서 다시 시작합니다.
      </p>
      <div>
        {sets.map((s, i) => (
          <button key={i} aria-pressed={k === keys[i]} onClick={() => choose(keys[i])}>
            <Picture s={s} title={keys[i] + '색 결과'} />
            <span>
              <b>{keys[i]}색</b>
              {num(s.J)}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
function Group({ s, p, i, choose }) {
  const samples = useMemo(() => {
    let values = image.filter((_, j) => s.L[j] === i)
    values.sort((a, b) => a[1] - b[1])
    return Array.from({ length: Math.min(64, values.length) }, (_, j) =>
      rgb(values[Math.floor((j / Math.min(64, values.length)) * values.length)]),
    )
  }, [s, i])
  return (
    <button
      className="km-group"
      disabled={!s.counts[i]}
      aria-pressed={i === s.L[p]}
      onClick={() => choose(s.L.indexOf(i))}
    >
      <b>{i + 1}</b>
      <i style={{ background: rgb(s.C[i]) }} />
      <span>
        <i
          style={{
            width: (100 * s.counts[i]) / Math.max(...s.counts) + '%',
            background:
              samples.length > 1 ? 'linear-gradient(to right,' + samples.join(',') + ')' : samples[0],
          }}
        />
      </span>
      <strong>{num(s.counts[i])}</strong>
    </button>
  )
}
export default function KMeans({ params, onChange }) {
  const [k, setK] = useState(read(params, 'k', 5, 2, 16)),
    [seed, setSeed] = useState(read(params, 'seed', 1, 1, 99)),
    [p, pick] = useState(read(params, 'p', start, 0, image.length - 1))
  const steps = useMemo(() => train(image, k, seed), [k, seed]),
    last = steps.length - 1
  const [i, setI] = useState(read(params, 'i', 0, 0, last)),
    s = steps[i],
    group = s.L[p],
    z = image[p],
    c = s.C[group],
    d = delta(z, c)
  const [stop, play] = usePlay(i, last, setI, Math.max(210, Math.min(850, 10500 / last)))
  const choose = (n) => {
    stop()
    setK(n)
    setI(0)
  }
  function move(j) {
    stop()
    setI(j)
  }
  const txt = (z) => z.map((x) => num(x, 1)).join(', '),
    rec = (s) => s.C.map((a, j) => [j, delta(z, a)]).sort((a, b) => a[1] - b[1]),
    distances = rec(s)
  return (
    <Frame
      id={35}
      stop={stop}
      onChange={onChange}
      params={new URLSearchParams({ k, seed, p, i }).toString()}
      reset={() => {
        choose(5)
        setSeed(1)
        pick(start)
      }}
      summary={
        <>
          비슷한 색을 <b>K개의 무리</b>로 묶습니다. 각 픽셀을 가장 가까운 중심에 배정하고, 중심을 무리의
          평균색으로 옮깁니다.
        </>
      }
    >
      <div className="km-strip">
        <div className="km-controls">
          <label>
            색 수 <em>K</em>
            <select aria-label="색 수 K" value={k} onChange={(e) => choose(+e.target.value)}>
              {Array.from({ length: 15 }, (_, i) => (
                <option key={i}>{i + 2}</option>
              ))}
            </select>
          </label>
          <button
            className="btn"
            onClick={() => {
              stop()
              setSeed((seed % 99) + 1)
              setI(0)
            }}
          >
            <Shuffle />
            시작점 변경
          </button>
        </div>
        <label className="km-seek">
          <span>
            반복 <b>{i}</b> / {last}
          </span>
          <input
            type="range"
            aria-label="반복 단계"
            min={0}
            max={last}
            value={i}
            onChange={(e) => move(+e.target.value)}
          />
        </label>
        {play}
      </div>
      <div className="km-stage">
        <Space s={s} p={p} />
        <div className="km-panel">
          <h2>
            그림에서 한 픽셀 고르기{' '}
            <small>
              {W} × {H} 픽셀
            </small>
          </h2>
          <div className="km-pair">
            {['원래 그림', k + '색으로 줄인 그림'].map((v, l) => (
              <div key={v}>
                <Picture s={l ? s : null} p={p} select={pick} title={v} />
                <span>{v}</span>
              </div>
            ))}
          </div>
          <div className="km-rgb">
            <span>
              <i style={{ background: rgb(z) }} /> {txt(z)}
            </span>
            <span>
              <i style={{ background: rgb(c) }} />
              {txt(c)}
            </span>
          </div>
          <h2>
            무리마다 모인 픽셀 <small>전체 {num(image.length)}개</small>
          </h2>
          <div className="km-bars">
            {s.C.map((_, j) => (
              <Group key={j} i={j} s={s} p={p} choose={pick} />
            ))}
          </div>
        </div>
      </div>
      <div className="km-current">
        <div>
          <em>d = √{num(d)}</em> <strong>= {num(Math.sqrt(d))}</strong>
          <span>{group + 1}번 중심까지 거리</span>
        </div>
        <div>
          <em>μ′ = </em>
          <strong>({txt(s.means[group])})</strong>
          <span>{group + 1}번 무리의 평균색</span>
        </div>
        <div>
          <em>J = Σ d² / N </em>
          <strong>= {num(s.J)}</strong>
          <span>전체 픽셀의 평균 제곱 거리</span>
        </div>
      </div>
      <p className="km-status">
        {i === 0
          ? '처음 중심은 서로 떨어진 색을 뽑기 쉬운 K-평균++ 방식으로 골랐습니다. 자동 실행을 누르면 중심이 각 무리의 평균색으로 이동합니다.'
          : s.changed === 0
            ? '소속이 바뀐 픽셀이 없어 멈췄습니다. 시작점을 바꾸면 다른 결과에 도달할 수도 있습니다.'
            : '이번에 ' +
              num(s.changed) +
              '개 픽셀의 소속이 바뀌었습니다. 평균 제곱 거리는 ' +
              num(steps[i - 1].J - s.J, 3) +
              '만큼 줄었습니다.'}
      </p>
      <section className="at-split km-explain">
        <div>
          <h2>
            한 픽셀의 거리 계산{' '}
            <small>
              가로 {(p % W) + 1} · 세로 {1 + ((p / W) | 0)}
            </small>
          </h2>
          <div className="km-eq">d² = (R − r)² + (G − g)² + (B − b)²</div>
          <table>
            <tbody>
              {['빨강 R', '초록 G', '파랑 B'].map((t, j) => (
                <tr key={j}>
                  <td>{t}</td>
                  <td>
                    ({z[j]} − {num(c[j], 3)})²
                  </td>
                  <td>{num((z[j] - c[j]) ** 2, 2)}</td>
                </tr>
              ))}
              <tr>
                <td>제곱 거리</td>
                <td>세 채널의 합</td>
                <td>
                  <b>{num(d, 2)}</b>
                </td>
              </tr>
            </tbody>
          </table>
          <p>
            가장 가까운 중심은 {group + 1}번입니다. 두 번째로 가까운 {distances[1][0] + 1}번 중심보다
            거리가 {num(Math.sqrt(distances[1][1]) - Math.sqrt(d), 2)}만큼 짧습니다. 표시된 숫자는
            반올림했습니다.
          </p>
        </div>
        <div>
          <h2>
            중심별 거리 비교 <small>가까운 순서</small>
          </h2>
          <div className="at-table">
            <table>
              <thead>
                <tr>
                  <th>중심</th>
                  <th>빨강</th>
                  <th>초록</th>
                  <th>파랑</th>
                  <th>거리</th>
                </tr>
              </thead>
              <tbody>
                {distances.map(([j, v]) => (
                  <tr key={j} aria-current={j === group ? 'true' : undefined}>
                    <td>
                      <i className="km-chip" style={{ background: rgb(s.C[j]) }} />
                      {j + 1}
                    </td>
                    {s.C[j].map((z, l) => (
                      <td key={l}>{num(z)}</td>
                    ))}
                    <td>{num(Math.sqrt(v), 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <section className="at-analysis">
        <div>
          <h2>반복할수록 줄어드는 오차</h2>
          <Graph
            vis={plot(
              '전체 평균 제곱 거리',
              [],
              [steps.map((s, i) => [i, s.J])],
              ['반복', '평균 제곱 거리'],
            )}
            active={[i, s.J]}
            onPick={(r) => move(Math.round(r * last))}
          />
        </div>
        <div>
          <h2>중심은 왜 평균으로 옮길까요?</h2>
          <p>
            한 무리 안의 색을 하나로 대표할 때, 각 픽셀까지의 제곱 거리 합을 가장 작게 만드는 값이
            평균입니다. {group + 1}번 무리에서 빨강 값의 합은 {num(s.bins[group][0])}입니다.
          </p>
          <div className="km-eq">
            μ′<sub>R</sub> = {num(s.bins[group][0])} / {num(s.counts[group])} ={' '}
            {num(s.means[group][0], 2)}
          </div>
          <p>
            초록과 파랑도 같은 방식으로 구합니다. 그림에서 가까운 두 점도 색이 다르면 서로 다른 무리로 갈
            수 있습니다. 이 실험에서는 위치를 거리 계산에 쓰지 않습니다.
          </p>
        </div>
      </section>
      <Compare key={seed} seed={seed} k={k} choose={choose} />
    </Frame>
  )
}
