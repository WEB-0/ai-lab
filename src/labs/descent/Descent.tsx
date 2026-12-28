import { Learn } from '../../catalog/Concept'
import { useEffect, useState } from 'react'
import {
  ChartNoAxesCombined,
  ChevronRight,
  FunctionSquare,
  LineChart,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react'
import { Share } from '../../ui/Share'
import { labUrl, type LabProps } from '../registry'
import {
  format,
  initial,
  pack,
  loss,
  trajectory,
  gradient,
  updatePair,
  status,
  unpack,
  type State,
  type Pair,
} from './model.ts'
import { Surface } from './Surface'
import { Curve, LossChart } from './Curve'
import { Select } from '../../ui/Common'
import './descent.css'

function Range({
  title,
  symbol,
  value,
  min,
  max,
  step,
  set,
  digits,
}: {
  title: string
  symbol: string
  value: number
  min: number
  max: number
  step: number
  set: (n: number) => void
  digits: number
}) {
  const [draft, type] = useState<string | null>(null)
  function commit() {
    const v = Number(draft)
    if (draft?.trim() && Number.isFinite(v)) set(Math.min(max, Math.max(min, Number(v.toFixed(digits)))))
    type(null)
  }
  return (
    <div className="range-control">
      <div className="between">
        <label htmlFor={symbol}>
          {title} <em>{symbol}</em>
        </label>
        <input
          className="range-number"
          aria-label={title + ' 직접 입력'}
          inputMode="decimal"
          value={draft ?? value.toFixed(digits)}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => type(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') type(null)
          }}
        />
      </div>
      <input
        type="range"
        id={symbol}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(e.target.valueAsNumber)}
        style={{
          background:
            'linear-gradient(to right, var(--blue) ' +
            ((value - min) / (max - min)) * 100 +
            '%, #e2e7ef 0)',
        }}
      />
      <div className="between ends">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}
export default function Descent({ params, onChange }: LabProps) {
  const [s, update] = useState<State>(() => unpack(params))
  const [running, run] = useState(false)
  const [speed, setSpeed] = useState('800')
  const points = trajectory(s),
    path = points.map((p) => p[0]),
    current = points.at(-1)!,
    w = current[0],
    n = s.rates.length,
    done = status(current, n)
  const target = updatePair(current, s.rate),
    next = target[0],
    gradients = gradient(current),
    grad = gradients[0]
  const three = s.surface
  const pair = (v: Pair, d = 2) => '(' + format(v[0], d) + ', ' + format(v[1], d) + ')'
  const pairName = (v: Pair) => (three ? pair(v, 3) : format(v[0], 3))
  const chooseView = (surface: boolean) => {
    if (surface !== three) {
      run(false)
      update({ ...s, surface })
    }
  }
  useEffect(() => {
    onChange(pack(s))
  }, [s])
  function step() {
    if (!done) update({ ...s, rates: [...s.rates, s.rate] })
  }
  useEffect(() => {
    if (done) {
      run(false)
      return
    }
    if (!running) return
    const id = window.setTimeout(
      () => update((prev) => ({ ...prev, rates: [...prev.rates, prev.rate] })),
      Number(speed),
    )
    return () => clearTimeout(id)
  }, [running, s.rates, s.rate, speed, done])
  function startAt(start: number) {
    run(false)
    update({ ...s, start, rates: [] })
  }
  function reset() {
    run(false)
    update({ ...initial, surface: three })
    setSpeed('800')
  }
  const reason =
    done === '수렴'
      ? three
        ? '두 가중치의 절댓값이 모두 0.001 미만이 되어 멈췄습니다.'
        : '가중치의 절댓값이 0.001 미만이 되어 멈췄습니다.'
      : done === '발산'
        ? '가중치의 절댓값이 50을 넘어 멈췄습니다. 학습률을 줄여 다시 시도해 보세요.'
        : done
          ? '100단계에 도달했습니다. 학습률을 바꿔 다시 실행해 보세요.'
          : three
            ? loss(target) > loss(current)
              ? '다음 단계에서 손실이 커집니다. 학습률을 낮춰 보세요.'
              : loss(target) === loss(current)
                ? '다음 단계의 손실이 같습니다. 학습률을 낮춰 보세요.'
                : '각 기울기에 학습률을 곱한 만큼 빼면 손실이 ' +
                  format(loss(current), 3) +
                  '에서 ' +
                  format(loss(target), 3) +
                  '으로 줄어듭니다.'
            : s.rate === 1
              ? '위치의 부호만 바뀌고 손실은 줄어들지 않습니다.'
              : s.rate > 1
                ? '이 함수에서는 학습률이 1을 넘으면 최솟값에서 점점 멀어집니다.'
                : s.rate === 0.5
                  ? '이 함수에서는 학습률 0.5로 한 단계 만에 최솟값에 도달합니다.'
                  : s.rate > 0.5
                    ? '최솟값을 지나 반대편으로 이동하지만 손실은 줄어듭니다.'
                    : '기울기가 ' +
                      (grad < 0 ? '음수이므로 오른쪽' : '양수이므로 왼쪽') +
                      '으로 ' +
                      format(Math.abs(w - next), 3) +
                      '만큼 이동합니다.'
  return (
    <div className="lab descent">
      <div className="lab-heading">
        <div>
          <div className="crumbs">
            <a href="#/catalog?cat=딥러닝">딥러닝</a>
            <ChevronRight />
            <a href="#/catalog?group=신경망 기초">신경망 기초</a>
          </div>
          <h1>
            경사하강법 <span>Gradient Descent</span>
          </h1>
          <Learn id={69} pause={() => run(false)} />
        </div>
        <div className="actions">
          <a className="btn" href={labUrl(15)}>
            <ChartNoAxesCombined />
            선형회귀 자동 학습
          </a>
          <button className="btn" onClick={reset}>
            <RotateCcw />
            초기화
          </button>
          <Share address={labUrl(69, pack(s))} />
        </div>
      </div>
      <div className="workspace">
        <section className="card main-plot">
          <div className="between panel-head view-heading">
            <h2>
              <LineChart />
              손실 함수{' '}
              <span className="inline-math">
                {three ? (
                  <>
                    L(w<sub>1</sub>, w<sub>2</sub>) = w<sub>1</sub>² + ½w<sub>2</sub>²
                  </>
                ) : (
                  'L(w) = w²'
                )}
              </span>
            </h2>
            <div className="view-tools">
              {!three && (
                <button
                  className="switch"
                  role="switch"
                  aria-checked={s.tangent}
                  onClick={() => update({ ...s, tangent: !s.tangent })}
                >
                  접선 표시
                  <i />
                </button>
              )}
              <div className="views" role="group" aria-label="그래프 차원">
                <button aria-pressed={!three} onClick={() => chooseView(false)}>
                  2D
                </button>
                <button aria-pressed={three} onClick={() => chooseView(true)}>
                  3D
                </button>
              </div>
            </div>
          </div>
          {three ? (
            <Surface
              path={points}
              next={target}
              done={done}
              camera={s.camera}
              setCamera={(camera) => update((old) => ({ ...old, camera }))}
              speed={Number(speed)}
            />
          ) : (
            <div className="curve-wrap">
              <Curve path={path} rate={s.rate} tangent={s.tangent} place={startAt} />
            </div>
          )}
          <div className="legend gd-legend">
            <span>
              <i className="solid-dot" />
              현재 위치
            </span>
            <span>
              <i className={three ? 'hollow-dot future' : 'hollow-dot'} />
              다음 위치
            </span>
            {three ? (
              <span>
                <i className="trail" />
                이동 경로
              </span>
            ) : (
              s.tangent && (
                <span>
                  <i className="dash-orange" />
                  접선
                </span>
              )
            )}
            <span>
              <i className="minimum" />
              최솟값
            </span>
          </div>
          <div className="plot-foot">
            <MousePointer2 />
            {three
              ? '드래그하거나 방향키로 곡면을 돌려 보세요. 두 번 누르면 처음 시점으로 돌아옵니다.'
              : '그래프를 클릭하거나 점을 드래그해 시작 위치를 바꿀 수 있어요.'}
          </div>
        </section>
        <section className={three ? 'card settings spatial' : 'card settings'}>
          <h2>
            <SlidersHorizontal />
            실험 설정
          </h2>
          <Range
            title="학습률"
            symbol="α"
            min={0.01}
            max={1.2}
            step={0.01}
            value={s.rate}
            set={(rate) => update({ ...s, rate })}
            digits={2}
          />
          <Range
            title={three ? '첫 번째 시작값' : '시작 위치'}
            symbol={three ? 'w₁' : 'w₀'}
            min={-5}
            max={5}
            step={0.1}
            value={s.start}
            set={startAt}
            digits={1}
          />
          {three && (
            <Range
              title="두 번째 시작값"
              symbol="w₂"
              min={-5}
              max={5}
              step={0.1}
              value={s.other}
              set={(other) => {
                run(false)
                update({ ...s, other, rates: [] })
              }}
              digits={1}
            />
          )}
          <div className="between speed">
            <label>실행 속도</label>
            <Select
              label="실행 속도"
              value={speed}
              options={{ '1600': '0.5배속', '800': '1배속', '400': '2배속', '200': '4배속' }}
              change={setSpeed}
            />
          </div>
          <div className="play-buttons">
            <button
              className="btn primary"
              onClick={() => {
                if (done) {
                  startAt(s.start)
                  run(true)
                } else run(!running)
              }}
              disabled={s.start === 0 && (!three || s.other === 0)}
            >
              {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
              {running ? '일시 정지' : done ? '다시 실행' : '자동 실행'}
            </button>
            <button
              className="btn rewind"
              aria-label="이전 단계"
              title="이전 단계로 돌아가서 현재 학습률로 다시 시도"
              disabled={!n}
              onClick={() => {
                run(false)
                update((prev) => ({ ...prev, rates: prev.rates.slice(0, -1) }))
              }}
            >
              <SkipBack />
            </button>
            <button
              className="btn"
              disabled={!!done}
              onClick={() => {
                run(false)
                step()
              }}
            >
              <SkipForward />한 단계
            </button>
          </div>
          <div className="status-block">
            <div className="between">
              <h3>현재 상태</h3>
              <small className={'live ' + (running ? 'on' : '')}>
                {running ? '실행 중' : done || (!n ? '대기 중' : '일시 정지')}
              </small>
            </div>
            <dl className="status-metrics">
              <div>
                <dt>반복 단계</dt>
                <dd>{n}</dd>
              </div>
              <div>
                <dt>
                  가중치{' '}
                  <em>
                    {three ? (
                      <>
                        (w<sub>1</sub>, w<sub>2</sub>)
                      </>
                    ) : (
                      'w'
                    )}
                  </em>
                </dt>
                <dd className="blue">{pairName(current)}</dd>
              </div>
              <div>
                <dt>
                  손실 <em>L(w)</em>
                </dt>
                <dd>{format(loss(current), 3)}</dd>
              </div>
              <div>
                <dt>
                  기울기 <em>{three ? '∇L' : 'L′(w)'}</em>
                </dt>
                <dd className="orange">{pairName(gradients)}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
      <div className="detail-grid">
        <section className="card formula-panel">
          <div className="between">
            <h2>
              <FunctionSquare />
              가중치 업데이트
            </h2>
            <span className="deriv math">
              {three ? (
                <>
                  ∇L = (2w<sub>1</sub>, w<sub>2</sub>)
                </>
              ) : (
                'L′(w) = 2w'
              )}
            </span>
          </div>
          {three ? (
            <div className="vector-math">
              <div className="math formula">
                w<sub>t+1</sub> = w<sub>t</sub> − <span className="blue">α</span> ·{' '}
                <span className="orange">
                  ∇L(w<sub>t</sub>)
                </span>
              </div>
              {current.map((v, i) => (
                <div className="math sub-formula" key={i}>
                  다음 w<sub>{i + 1}</sub> = {format(v, 3)} −{' '}
                  <span className="blue">{format(s.rate)}</span> ×{' '}
                  <span className="orange">({format(gradients[i], 3)})</span> ≈{' '}
                  <strong>{format(target[i], 3)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="math formula">
                w<sub>t+1</sub> = w<sub>t</sub> − <span className="blue">α</span> ·{' '}
                <span className="orange">
                  L′(w<sub>t</sub>)
                </span>
              </div>
              <div className="math sub-formula">
                {format(w, 3)} − <span className="blue">{format(s.rate)}</span> ×{' '}
                <span className="orange">({format(grad, 3)})</span> ≈ <strong>{format(next, 3)}</strong>
              </div>
            </>
          )}
          <p aria-live="polite">{reason}</p>
        </section>
        <section className="card loss-panel">
          <div className="between">
            <h2>
              <ChartNoAxesCombined />
              단계별 손실
            </h2>
            <span className="forecast">점선은 예상 경로</span>
          </div>
          <LossChart path={points} rate={s.rate} />
        </section>
      </div>
      <section className="card compare-rate">
        <div>
          <h2>학습률 비교</h2>
          <p>
            {three
              ? '두 가중치가 바뀔 때 처음 세 단계의 손실을 비교하세요.'
              : '같은 출발점에서 처음 세 단계의 가중치를 비교하세요.'}{' '}
            행을 누르면 해당 학습률로 다시 시작합니다.
          </p>
        </div>
        <div className="rate-table">
          <div className="rate-head">
            <span>학습률 α</span>
            <span>출발</span>
            <span>1단계</span>
            <span>2단계</span>
            <span>3단계</span>
            <span>관찰 결과</span>
          </div>
          {[0.2, 0.5, 0.8, 1, 1.1].map((rate) => {
            const ws = trajectory({ ...s, rate, rates: [rate, rate, rate] }).map((p) =>
              three ? loss(p) : p[0],
            )
            return (
              <button
                key={rate}
                aria-pressed={rate === s.rate}
                onClick={() => {
                  run(false)
                  update({ ...s, rate, rates: [] })
                  window.scrollTo({ top: 0, behavior: 'instant' })
                }}
              >
                <b>{format(rate)}</b>
                {ws.map((v, i) => (
                  <span key={i}>{format(v)}</span>
                ))}
                <span>
                  {three
                    ? s.start === 0 && s.other === 0
                      ? '최솟값 유지'
                      : s.start === 0
                        ? rate === 1
                          ? '한 번에 도달'
                          : '두 번째 축에서 접근'
                        : rate === 1
                          ? s.other === 0
                            ? '같은 손실로 반복'
                            : '첫 축에서 반복'
                          : rate > 1
                            ? '첫 축에서 발산'
                            : rate === 0.5
                              ? s.other === 0
                                ? '한 번에 도달'
                                : '첫 축부터 0에 도달'
                              : rate > 0.5
                                ? '첫 축에서 교차'
                                : '두 축에서 접근'
                    : s.start === 0
                      ? '최솟값 유지'
                      : rate === 0.5
                        ? '한 번에 도달'
                        : rate < 0.5
                          ? '한쪽에서 접근'
                          : rate < 1
                            ? '양쪽을 오가며 접근'
                            : rate === 1
                              ? '같은 손실로 반복'
                              : '최솟값에서 멀어짐'}
                </span>
              </button>
            )
          })}
        </div>
      </section>
      <details className="card explanation">
        <summary>계산 원리와 실험 방법</summary>
        <div className="prose">
          <h3>2D와 3D의 관계</h3>
          <p>
            2D는 가중치 하나에 따른 손실을 보여 줍니다. 3D에서는 바닥의 두 축이 가중치 w₁과 w₂이고 높이가
            손실입니다. 두 번째 값을 0으로 놓고 자른 단면이 2D 곡선입니다. 시점을 돌려도 계산은 달라지지
            않습니다.
          </p>
          <p>
            화면을 바꾸면 잠시 멈추고, 같은 출발점과 단계별 학습률로 경로를 다시 계산합니다. 3D에서 두
            축의 기울기는 각각 2w₁과 w₂입니다. 두 값을 동시에 갱신하므로 학습률이 0.5일 때 첫 번째 값은
            즉시 0이 되고 두 번째 값은 절반씩 줄어듭니다.
          </p>
          <h3>2D에서 왜 반대 방향으로 움직일까요?</h3>
          <p>
            가중치 w를 바꾸면 손실 L(w) = w²이 변합니다. 이 곡선에서 접선의 기울기는 L′(w) = 2w입니다.
            기울기가 양수일 때는 w를 줄이고, 음수일 때는 늘리면 작은 보폭에서 손실이 줄어듭니다.
          </p>
          <h3>학습률과 이동 거리</h3>
          <p>
            다음 위치는 w − α × 2w = (1 − 2α)w입니다. 학습률 α를 0.2, 0.5, 0.8, 1.0, 1.1로 바꿔 보세요.
            어떤 값에서 한 번에 바닥에 도달할까요? 이 경계값은 여기서 사용한 함수에만 해당합니다.
          </p>
          <p>
            학습률은 다음 단계부터 적용됩니다. 이전 단계로 돌아가도 선택한 학습률은 유지됩니다. 시작 위치를 바꾸면 새 실험이 시작됩니다. 세로축은 손실,
            단계별 손실 그래프의 가로축은 반복 횟수입니다. 화면은 반올림한 값을 표시하지만 계산에는 원래
            값을 사용합니다.
          </p>
        </div>
      </details>
    </div>
  )
}
