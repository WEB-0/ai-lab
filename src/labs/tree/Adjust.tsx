import { ChevronLeft, ChevronRight, RotateCcw, Calculator, SlidersHorizontal, Check } from 'lucide-react'
import { Select } from '../../ui/Common'
import { Mark } from '../knn/Plot'
import {
  agrees,
  dimension,
  question,
  threshold,
  digits,
  verdict,
  type Node,
  type Rule,
  type Counts,
  type Candidate,
} from './model.ts'
type Props = { n: Node; set: (r: Rule | null) => void; full: boolean }
export function Adjustment({ n, set, full }: Props) {
  const split = n.split
  const options = n.options
  if (!split) {
    const msg =
      n.stats.impurity === 0
        ? '한 종류만 남아 더 나눌 필요가 없습니다.'
        : !full
          ? '다음 분할을 진행하면 질문이 추가됩니다.'
          : '최대 깊이에 도달해 여기서 판정합니다.'
    return (
      <div className="card dt-adjust end">
        <strong>선택한 잎</strong>
        <span>
          정상 {n.stats.good}개 · 불량 {n.stats.bad}개
        </span>
        <strong className={n.stats.prediction ? 'orange' : 'blue'}>{verdict(n.stats.prediction)}</strong>
        <span>{msg}</span>
      </div>
    )
  }
  const axis = split.axis
  const choices = options.filter((r) => r.axis === axis).sort((a, b) => a.cut - b.cut)
  const i = choices.indexOf(split)
  const axes = Object.fromEntries(
    (['x', 'y'] as const)
      .filter((key) => options.some((r) => r.axis === key))
      .map((key) => [key, dimension[key]]),
  )
  return (
    <div className="card dt-adjust">
      <h2>
        <SlidersHorizontal />
        {n.order}번 질문
      </h2>
      <div className="dt-edit-axis">
        <Select
          label="분할 특성"
          value={axis}
          options={axes}
          change={(v) => set(options.find((o) => o.axis === v)!)}
        />
        <b>≤</b>
        <div className="dt-stepper">
          <button aria-label="기준값 줄이기" onClick={() => set(choices[i - 1])} disabled={i === 0}>
            <ChevronLeft />
          </button>
          <b>
            {threshold(split.cut)} <small>mm</small>
          </b>
          <button
            aria-label="기준값 늘리기"
            onClick={() => set(choices[i + 1])}
            disabled={i === choices.length - 1}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="dt-track">
        <input
          type="range"
          aria-label="분할 기준값"
          aria-valuetext={threshold(split.cut) + ' mm'}
          min={0}
          max={choices.length - 1}
          value={i}
          step="1"
          disabled={choices.length === 1}
          style={{
            background:
              'linear-gradient(to right, var(--blue) ' +
              (100 * i) / Math.max(1, choices.length - 1) +
              '%,#dfe6f2 0)',
          }}
          onChange={(e) => set(choices[e.currentTarget.valueAsNumber])}
        />
        <div className="between">
          <span>{threshold(choices[0].cut)}</span>
          <span>{threshold(choices.at(-1)!.cut)}</span>
        </div>
      </div>
      <div className="dt-gain">
        지니 불순도 감소 <b>{digits(split.gain)}</b>
      </div>
      <button className="btn" disabled={agrees(options[0], split)} onClick={() => set(null)}>
        {agrees(options[0], split) ? <Check /> : <RotateCcw />}
        {agrees(options[0], split) ? '자동 기준 적용 중' : '자동 기준 복원'}
      </button>
    </div>
  )
}
function Count({ title, c }: { title: string; c: Counts }) {
  return (
    <div className="dt-stat">
      <strong>
        {title} · {c.n}개
      </strong>
      <div>
        <span>
          <Mark kind="good" />
          정상 {c.good}
        </span>
        <span>
          <Mark kind="bad" />
          불량 {c.bad}
        </span>
      </div>
      <span className="dt-ratio">
        <i style={{ width: (c.good / c.n) * 100 + '%' }} />
      </span>
      <span>
        지니 불순도 <b>{digits(c.impurity)}</b>
      </span>
    </div>
  )
}
export function Maths({ n, set }: Props) {
  const q = n.split
  if (!q)
    return (
      <section className="card dt-math">
        <h2>
          <Calculator />
          잎에서의 판정
        </h2>
        <p>
          이 잎에는 정상 {n.stats.good}개와 불량 {n.stats.bad}개가 있습니다.{' '}
          {n.stats.good === n.stats.bad
            ? '수가 같아서 재검사를 위해 불량으로 분류합니다.'
            : '더 많이 들어 있는 쪽인 ' + verdict(n.stats.prediction) + '으로 분류합니다.'}
        </p>
        <p>나무의 번호가 붙은 질문을 선택하면 그 질문의 분할 계산을 볼 수 있습니다.</p>
      </section>
    )
  const choices = n.options.slice(0, 4)
  if (!choices.includes(q)) choices.push(q)
  const description = (r: Candidate) => question(r) + ' mm'
  return (
    <section className="card dt-math">
      <h2>
        <Calculator />
        {n.order}번 질문은 어떻게 고를까요?
      </h2>
      <p>
        이곳에 도착한 부품 {n.stats.n}개만 살펴봅니다. 폭과 높이에서 서로 이웃한 측정값의 중간을 후보로
        삼고, 나눈 뒤 두 종류가 가장 덜 섞이는 기준을 찾습니다.
      </p>
      <div className="dt-calcs">
        <div>
          <h3>{description(q)}</h3>
          <div className="dt-groups">
            <Count title="나누기 전" c={n.stats} />
            <Count title="예" c={q.yes} />
            <Count title="아니요" c={q.no} />
          </div>
          <div className="dt-equations">
            <span>
              지니 불순도 <i>G</i> = 1 − (정상 비율)² − (불량 비율)²
            </span>
            <span>
              나누기 전{' '}
              <b>
                1 − ({n.stats.good}/{n.stats.n})² − ({n.stats.bad}/{n.stats.n})² ≈{' '}
                {digits(n.stats.impurity)}
              </b>
            </span>
            <span>
              나눈 뒤{' '}
              <b>
                ({q.yes.n}/{n.stats.n}) × {digits(q.yes.impurity)} + ({q.no.n}/{n.stats.n}) ×{' '}
                {digits(q.no.impurity)} ≈ {digits(q.after)}
              </b>
            </span>
            <span>
              감소량{' '}
              <b className="blue">
                {digits(n.stats.impurity)} − {digits(q.after)} ≈ {digits(q.gain)}
              </b>
            </span>
          </div>
        </div>
        <div>
          <h3>
            분할 후보 비교 <small>전체 {n.options.length}개 중</small>
          </h3>
          <div className="dt-option-head">
            <span>질문</span>
            <span>감소량</span>
          </div>
          {choices.map((r, i) => (
            <button
              className="dt-option"
              key={description(r)}
              aria-pressed={r === q}
              onClick={() => set(r)}
            >
              <span>
                {description(r)} {i === 0 && <small>자동</small>}
              </span>
              <span className="dt-bars">
                <i style={{ width: (100 * r.gain) / (n.options[0].gain || 1) + '%' }} />
              </span>
              <b>{digits(r.gain)}</b>
            </button>
          ))}
          <p>
            후보를 누르면 그 질문으로 다시 나눕니다. 감소량이 같다면 폭을 먼저, 같은 특성에서는 작은
            기준값을 먼저 고릅니다.
          </p>
        </div>
      </div>
      <p className="dt-note">
        한 종류만 있으면 지니 불순도는 0이고 두 종류가 반반이면 0.5입니다. 나눈 뒤에는 각 무리의 크기를
        반영해 평균을 냅니다. 표시는 소수 넷째 자리까지 반올림합니다.
      </p>
    </section>
  )
}
