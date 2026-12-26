import { useEffect, useState } from 'react'
import {
  Calculator,
  ChartLine,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  Minus,
  MoveVertical,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Table2,
} from 'lucide-react'
import { labUrl, type LabProps } from '../registry'
import { Learn } from '../../catalog/Concept'
import { Share } from '../../ui/Share'
import { LossSlices } from './LossSlices'
import { RegressionPlot } from './Plot'
import {
  analyze,
  bounds,
  equation,
  initial,
  minMSE,
  optimum,
  parameter,
  score,
  short,
  signed,
  term,
  type Line,
  type State,
} from './model.ts'
import './linear.css'
import { FittingSurface, Playback, UpdateRule, useTraining } from './Learning'

type Values = ReturnType<typeof analyze>
type Patch = (changes: Partial<State>) => void
function Adjustment({
  name,
  value,
  change,
}: {
  name: keyof Line
  value: number
  change: (n: number) => void
}) {
  const [lo, hi] = bounds[name]
  const label = name === 'a' ? '기울기' : '절편'
  const [draft, setDraft] = useState<string | null>(null)
  const percent = ((value - lo) * 100) / (hi - lo)
  const nudge = (d: number) => {
    setDraft(null)
    change(parameter(name, value + d))
  }
  function commit() {
    const entered = Number(draft)
    if (draft?.trim() && Number.isFinite(entered)) change(parameter(name, entered))
    setDraft(null)
  }
  return (
    <div className="reg-control">
      <div className="between">
        <label htmlFor={'reg-' + name}>
          {label} <em>{name}</em>
        </label>
        <div className="nudge">
          <button aria-label={label + ' 줄이기'} disabled={value <= lo} onClick={() => nudge(-0.1)}>
            <Minus />
          </button>
          <input
            aria-label={label + ' 직접 입력'}
            inputMode="decimal"
            value={draft ?? (Number.isInteger(value * 10) ? value.toFixed(1) : value.toFixed(3))}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') setDraft(null)
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault()
                nudge(e.key === 'ArrowUp' ? 0.1 : -0.1)
              }
            }}
          />
          <button aria-label={label + ' 늘리기'} disabled={value >= hi} onClick={() => nudge(0.1)}>
            <Plus />
          </button>
        </div>
      </div>
      <input
        id={'reg-' + name}
        type="range"
        min={lo}
        max={hi}
        step={0.1}
        value={value}
        aria-label={label}
        style={{
          background: 'linear-gradient(90deg,var(--blue) ' + percent + '%,#e2e7ef ' + percent + '%)',
        }}
        onChange={(e) => change(e.currentTarget.valueAsNumber)}
      />
      <div className="between reg-ends">
        <span>{lo}</span>
        <span>{name === 'a' ? '부품 한 개당 추가 시간' : '부품 수가 0일 때의 예측값'}</span>
        <span>{hi}</span>
      </div>
    </div>
  )
}
function Mse({ values, s, patch }: { values: Values; s: State; patch: Patch }) {
  const baseline = s.reference ? analyze(s.reference).mse : null
  const delta = baseline === null ? 0 : Math.round((values.mse - baseline) * 10000) / 10000
  const pinned = !!s.reference && !s.optimal
  return (
    <div className="reg-mse">
      <div className="between">
        <h3>
          평균제곱오차 <span>(MSE)</span>
        </h3>
        <output className="mse-score" aria-live="off">
          {score(values.mse)}
          <small> 분²</small>
        </output>
      </div>
      <div className="reg-numeric" aria-label="각 오차의 제곱을 더한 뒤 4로 나눈 값">
        <span className="reg-fraction">
          <span>
            {values.rows.map((p, i) => (
              <span key={p.x}>
                {i !== 0 ? ' + ' : ''}
                <b className={p.x === s.selected ? 'orange' : ''}>{term(p.residual)}</b>
              </span>
            ))}
          </span>
          <span>{values.rows.length}</span>
        </span>
      </div>
      <div className="reg-readout">
        {baseline !== null && s.reference ? (
          <>
            <div className="between">
              <span>
                {s.optimal ? '최적선' : '비교선'} <em>{equation(s.reference)}</em>
              </span>
              <b>{score(baseline)} 분²</b>
            </div>
            <p className={delta < 0 ? 'improved' : delta > 0 ? 'orange' : ''}>
              {delta === 0
                ? '두 직선의 평균제곱오차가 같습니다.'
                : '평균제곱오차가 ' +
                  score(Math.abs(delta)) +
                  '분² 더 ' +
                  (delta < 0 ? '작습니다.' : '큽니다.')}
            </p>
          </>
        ) : values.mse === minMSE ? (
          <p className="improved">네 점의 평균제곱오차를 가장 작게 만드는 직선을 찾았습니다.</p>
        ) : (
          <p>네 점의 오차를 각각 제곱해 평균을 낸 값입니다. 작을수록 직선이 네 점에 더 잘 맞습니다.</p>
        )}
      </div>
      <div className="lin-actions">
        <button
          className="btn"
          aria-pressed={pinned}
          onClick={() =>
            patch({
              optimal: false,
              reference: pinned ? null : { a: Number(s.a.toFixed(3)), b: Number(s.b.toFixed(3)) },
            })
          }
        >
          {pinned ? <PinOff /> : <Pin />}
          {pinned ? '고정 해제' : '비교선 고정'}
        </button>
        <button
          className="btn"
          aria-pressed={s.optimal}
          onClick={() => patch({ optimal: !s.optimal, reference: s.optimal ? null : optimum })}
        >
          <Scale />
          {s.optimal ? '최적선 숨기기' : '최적선 비교'}
        </button>
      </div>
    </div>
  )
}
function Calculation({ s, values, select }: { s: State; values: Values; select: (x: number) => void }) {
  const equals = Number.isInteger(s.a * 10) && Number.isInteger(s.b * 10) ? '=' : '≈'
  const r = values.rows[s.selected - 1]
  const max = Math.max(2, ...values.rows.map((p) => Math.abs(p.residual)))
  const reference = s.reference ? analyze(s.reference).rows : null
  return (
    <section className="card calculation">
      <h2>
        <Table2 />
        부품 수별 오차
      </h2>
      {reference && (
        <p className="reg-compare-note">
          오차는 <b>{s.optimal ? '최적선' : '비교선'}</b> → <strong>현재 직선</strong> 순서로 표시합니다.
        </p>
      )}
      <div className="reg-table">
        <table>
          <thead>
            <tr>
              <th>
                부품 수 <i>x</i>
              </th>
              <th>
                실제 <i>y</i>
              </th>
              <th>
                예측 <i>ŷ</i>
              </th>
              <th>
                오차 <i>y − ŷ</i>
              </th>
              <th>제곱오차</th>
            </tr>
          </thead>
          <tbody>
            {values.rows.map((p) => (
              <tr key={p.x} onClick={() => select(p.x)} className={s.selected === p.x ? 'picked' : ''}>
                <th scope="row">
                  <button aria-label={p.x + '개 계산 보기'} aria-pressed={s.selected === p.x}>
                    {p.x}개
                  </button>
                </th>
                <td>{short(p.y)}</td>
                <td className="blue">{short(p.predicted)}</td>
                <td>
                  <div className="reg-error-value">
                    {reference ? (
                      <>
                        <span className="reg-old">{signed(reference[p.x - 1].residual)}</span>
                        <span>→</span>
                      </>
                    ) : (
                      <span className="reg-error-rail" aria-hidden="true">
                        <span
                          style={{
                            width: (Math.abs(p.residual) / max) * 50 + '%',
                            ...(p.residual >= 0 ? { left: '50%' } : { right: '50%' }),
                          }}
                        />
                      </span>
                    )}
                    <span>{signed(p.residual)}</span>
                  </div>
                </td>
                <td>{score(p.squared)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4}>제곱오차의 합</th>
              <td>{score(values.sum)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="reg-detail">
        <strong>{r.x}개일 때</strong>
        <span>
          예측 시간{' '}
          <b className="blue">
            {short(s.a)} × {r.x} + {short(s.b)} {equals} {short(r.predicted)}분
          </b>
        </span>
        <span>
          제곱오차{' '}
          <b>
            ({short(r.y)} − {short(r.predicted)})² {equals} {score(r.squared)}분²
          </b>
        </span>
      </div>
    </section>
  )
}
function Prediction({ s, values, patch }: { s: State; values: Values; patch: Patch }) {
  const test = values.test
  return (
    <section className="card holdout">
      <h2>
        <ClipboardCheck />
        부품 5개를 출력한다면?
      </h2>
      <p>네 점에 맞춘 직선으로 출력 시간을 예측하고, 따로 남겨 둔 다섯 번째 기록과 비교해 보세요.</p>
      <div className="reg-preview">
        <span className="math">
          ŷ = {short(s.a)} × 5 + {short(s.b)}
        </span>
        <div>
          <strong>{short(test.predicted)}</strong> 분
        </div>
      </div>
      {s.revealed && (
        <div className="reg-truth" aria-live="polite">
          <div className="between">
            <span>
              실제 시간 <b>{test.y}분</b>
            </span>
            <span>
              오차 <b className="orange">{signed(test.residual)}분</b>
            </span>
          </div>
          <p>
            {test.residual === 0
              ? '이번 기록을 정확히 맞혔습니다.'
              : '예측보다 ' +
                short(Math.abs(test.residual)) +
                '분 ' +
                (test.residual > 0 ? '더 걸렸습니다.' : '덜 걸렸습니다.')}{' '}
            이 기록은 위 평균제곱오차에 포함하지 않습니다.
          </p>
        </div>
      )}
      <button
        className={'btn' + (s.revealed ? '' : ' primary')}
        onClick={() => patch({ revealed: !s.revealed })}
      >
        {s.revealed ? <EyeOff /> : <Eye />}
        {s.revealed ? '실제 시간 숨기기' : '실제 시간 확인'}
      </button>
    </section>
  )
}
export default function Linear({ params, onChange, notify }: LabProps) {
  const fit = useTraining(params)
  const { state: s, patch, encoded } = fit
  const values = analyze(s)
  const relation = Number.isInteger(s.a * 10) && Number.isInteger(s.b * 10) ? '=' : '≈'
  const set = (key: keyof Line, value: number) => patch({ [key]: value })
  const select = (selected: number) => patch({ selected })
  useEffect(() => {
    onChange(encoded)
  }, [encoded, onChange])
  return (
    <div className="lab linear">
      <div className="lab-heading">
        <div>
          <div className="crumbs">
            <a href="#/catalog?cat=머신러닝">머신러닝</a>
            <ChevronRight />
            <a href="#/catalog?group=회귀">회귀</a>
          </div>
          <h1>
            선형회귀 <span>Linear Regression</span>
          </h1>
          <Learn id={15} pause={fit.pause} />
        </div>
        <div className="actions" onClickCapture={fit.pause}>
          <button
            className="btn"
            onClick={() => {
              fit.reset()
              notify('처음 직선으로 돌아왔습니다.')
            }}
          >
            <RotateCcw />
            초기화
          </button>
          <Share address={labUrl(15, encoded)} />
        </div>
      </div>
      <Playback fit={fit} />
      <div className="fit-pair">
        <section className="card main-plot">
          <div className="between panel-head">
            <h2>
              <ChartLine />
              3D 프린터 출력 시간
            </h2>
            <button
              className="switch"
              role="switch"
              aria-checked={s.errors}
              onClick={() => patch({ errors: !s.errors })}
            >
              오차 표시
              <i />
            </button>
          </div>
          <RegressionPlot s={s} values={values} set={set} select={select} />
          <div className="plot-foot">
            <MoveVertical />
            왼쪽은 절편, 오른쪽은 기울기입니다. 위아래로 끌어 보세요.
          </div>
        </section>
        <FittingSurface fit={fit} />
      </div>
      <div className="fit-pair fit-details">
        <section className="card settings" onFocus={fit.pause}>
          <h2>
            <SlidersHorizontal />
            직선 조절
          </h2>
          <div className="line-equation">
            <span className="math">ŷ = ax + b</span>
            <span className="math dynamic-equation">{equation(s)}</span>
          </div>
          {(['a', 'b'] as const).map((key) => (
            <Adjustment name={key} value={s[key]} change={(v) => set(key, v)} key={key} />
          ))}
        </section>
        <section className="card fit-mse">
          <Mse values={values} s={s} patch={patch} />
        </section>
      </div>
      <UpdateRule fit={fit} />
      <div className="workspace linear-more">
        <Calculation s={s} values={values} select={select} />
        <Prediction s={s} values={values} patch={patch} />
      </div>
      <section className="card reg-method">
        <h2>
          <Calculator />
          평균제곱오차 계산
        </h2>
        <div className="mse-expression">
          <span>
            <i>MSE</i> ={' '}
            <span className="reg-fraction">
              <span>
                ∑<sub>i=1</sub>
                <sup>n</sup> (y<sub>i</sub> − ŷ<sub>i</sub>)²
              </span>
              <span>n</span>
            </span>
          </span>
          <span>
            {relation}{' '}
            <span className="reg-fraction">
              <span>{values.rows.map((p) => score(p.squared)).join(' + ')}</span>
              <span>4</span>
            </span>
          </span>
          <span>
            {relation}{' '}
            <span className="reg-fraction">
              <span>{score(values.sum)}</span>
              <span>4</span>
            </span>{' '}
            {relation} <b className="blue">{score(values.mse)}</b>
          </span>
        </div>
        <div className="reg-notes">
          <div>
            <h3>왜 세로로 잴까요?</h3>
            <p>
              부품 수 <em>x</em>를 고정하고 실제 시간 <em>y</em>에서 예측 시간 <em>ŷ</em>를 뺍니다. 점이
              직선보다 위에 있으면 양수, 아래에 있으면 음수입니다.
            </p>
          </div>
          <div>
            <h3>왜 제곱할까요?</h3>
            <p>
              +1분과 −1분을 그냥 더하면 0이 되지만 둘 다 틀린 예측입니다. 제곱하면 두 값 모두 1이 되고 큰
              오차에는 더 큰 무게가 실립니다.
            </p>
          </div>
        </div>
        <div className="reg-question">
          <p>
            <b>절편만 1분 올리면?</b> 첫 번째 점에서 오차의 크기가 커져도 전체 평균제곱오차는 줄어들 수
            있을까요?
          </p>
          <button
            className="btn"
            onClick={() => {
              patch({ ...initial, a: 4, b: 7, selected: 1, reference: { a: 4, b: 6 } })
              window.scrollTo({ top: 0, behavior: 'instant' })
            }}
          >
            두 직선 비교하기
          </button>
        </div>
      </section>
      <LossSlices line={s} set={set} />
      <p className="linear-credit">
        수업용 가상 기록입니다. 입력과 예측 시간의 단위는 각각 개와 분이며, 제곱오차의 단위는 분²입니다.
      </p>
    </div>
  )
}
