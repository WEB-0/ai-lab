import { useState } from 'react'
import { Calculator, Play, Scale, Table2 } from 'lucide-react'
import { Dialog, Select } from '../../ui/Common'
import { classify, evaluate, mm, oddKs, type Experiment, type Classification } from './model.ts'
import { Mark, Plot } from './Plot'

export function VoteBar({ result: r }: { result: Classification }) {
  const k = r.good + r.bad
  return (
    <div className="votes">
      <div className="bar" aria-hidden="true">
        <div style={{ width: (100 * r.good) / k + '%' }} />
      </div>
      <div className="between">
        <span>
          <Mark kind="good" />
          정상 <strong>{r.good}표</strong>
        </span>
        <span>
          <Mark kind="bad" />
          불량 <strong>{r.bad}표</strong>
        </span>
      </div>
    </div>
  )
}
function Distance({ exp, point: p }: { exp: Experiment; point: Classification['ranking'][number] }) {
  return (
    <div className="distance">
      <h3>두 부품 사이의 거리</h3>
      <div className="math eq">
        d = <span className="root">√</span>
        <span className="radical">
          (x − x<sub>i</sub>)² + (y − y<sub>i</sub>)²
        </span>
      </div>
      <div className="math eq numbers">
        = <span className="root">√</span>
        <span className="radical">
          ({mm(exp.query.x)} − {mm(p.x)})² + ({mm(exp.query.y)} − {mm(p.y)})²
        </span>
      </div>
      <div className="answer">
        ≈ <strong>{(Math.sqrt(p.d2) / 10).toFixed(3)} mm</strong>
      </div>
      <p className="muted">
        폭 차이와 높이 차이를 각각 제곱해 더하고, 그 값의 제곱근을 구합니다. 이웃 표에서 다른 부품의
        계산도 확인해 보세요.
      </p>
    </div>
  )
}
function Evaluation() {
  const [a, setA] = useState(1),
    [b, setB] = useState(3)
  const [reveal, show] = useState(false),
    [diff, only] = useState(false)
  const left = evaluate(a),
    right = evaluate(b)
  const text = (bad: boolean) => (bad ? '재검사' : '통과')
  function change(set: (k: number) => void, v: string) {
    set(Number(v))
    show(false)
  }
  return (
    <div className="assessment">
      <h3>두 검사기의 정확도가 같다면 어느 쪽을 선택할까요?</h3>
      <p className="muted">
        여기서는 위 그래프와 독립된 ‘수업용 데이터’ 5개로 새 부품 20개를 검사합니다. 불량품을 통과시킨
        경우와 정상품을 재검사한 경우를 비교해 보세요.
      </p>
      <div className="two">
        {[left, right].map((model, i) => (
          <div className="test-result" key={i}>
            <div className="between">
              <strong>검사기 {i ? 'B' : 'A'}</strong>
              <Select
                value={String(model.k)}
                label={'검사기 ' + (i ? 'B' : 'A') + ' 이웃 수'}
                options={{ 1: 'K = 1', 3: 'K = 3', 5: 'K = 5' }}
                change={(v) => change(i ? setB : setA, v)}
              />
            </div>
            <div className="between">
              정확도 <b className="blue">{model.accuracy}%</b>
            </div>
            {reveal && (
              <>
                <div className="between">
                  놓친 불량품 <strong>{model.missed}개</strong>
                </div>
                <div className="between">
                  재검사한 정상품 <strong>{model.extra}개</strong>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="between">
        <button className="btn primary" onClick={() => show(!reveal)}>
          {reveal ? '정답 숨기기' : '정답 공개'}
        </button>
        <label className="check">
          <input type="checkbox" checked={diff} onChange={(e) => only(e.target.checked)} />
          판정이 다른 부품만
        </label>
      </div>
      {reveal && (
        <p className="muted conclusion">
          실제 불량품은 1개뿐입니다.{' '}
          {left.missed === right.missed
            ? '두 설정의 실수가 같습니다. 다른 K도 비교해 보세요.'
            : '어떤 실수가 더 큰 문제인지 생각해 보세요.'}{' '}
          더 많은 불량품에서도 같은 결과가 나올까요?
        </p>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>부품</th>
              <th>폭 × 높이 (mm)</th>
              <th>검사기 A</th>
              <th>검사기 B</th>
              <th>실제 상태</th>
            </tr>
          </thead>
          <tbody>
            {left.rows.map(
              (p, i) =>
                (!diff || p.prediction !== right.rows[i].prediction) && (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>
                      {mm(p.x)} × {mm(p.y)}
                    </td>
                    {[p.prediction, right.rows[i].prediction].map((v, j) => (
                      <td key={j} className={reveal && v !== p.bad ? 'wrong' : ''}>
                        {text(v)}
                        {reveal && v !== p.bad ? ' ✕' : ''}
                      </td>
                    ))}
                    <td>{reveal ? (p.bad ? '불량' : '정상') : '—'}</td>
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
      {diff && left.rows.every((p, i) => p.prediction === right.rows[i].prediction) && (
        <p className="empty">두 검사기의 판정이 모두 같습니다.</p>
      )}
    </div>
  )
}
function Steps({ exp, result, close }: { exp: Experiment; result: Classification; close: () => void }) {
  const [stage, go] = useState(1)
  const p = result.ranking[0]
  return (
    <Dialog wide title="KNN의 판정 과정" close={close}>
      <div className="step-tabs">
        {['거리 계산', '이웃 선택', '다수결'].map((t, i) => (
          <button key={i} aria-pressed={i + 1 === stage} onClick={() => go(i + 1)}>
            {i + 1}. {t}
          </button>
        ))}
      </div>
      <div className="step-plot">
        <Plot exp={{ ...exp, region: false }} result={result} stage={stage} />
      </div>
      <div className="step-body">
        {stage === 1 ? (
          <p>
            검사 부품에서 모든 예시까지의 직선 거리를 구합니다. 가장 가까운 {p.id}번 부품까지의 거리는 약{' '}
            <b>{(Math.sqrt(p.d2) / 10).toFixed(3)} mm</b>입니다.
          </p>
        ) : stage === 2 ? (
          <p>
            가까운 순서대로 <b>{exp.k}개</b>를 고릅니다. 점선은 마지막 이웃까지의 거리입니다. 거리가
            같으면 부품 번호가 작은 순서로 선택합니다.
          </p>
        ) : (
          <p>
            각 이웃이 한 표씩 투표합니다. 정상 {result.good}표, 불량 {result.bad}표로{' '}
            <b>{result.prediction ? '불량으로 예측해 재검사합니다.' : '정상으로 예측해 통과시킵니다.'}</b>
          </p>
        )}
      </div>
      <div className="between">
        <button className="btn" disabled={stage === 1} onClick={() => go(stage - 1)}>
          이전 단계
        </button>
        <button className="btn primary" onClick={() => (stage === 3 ? close() : go(stage + 1))}>
          {stage === 3 ? '완료' : '다음 단계'}
        </button>
      </div>
    </Dialog>
  )
}
export function Analysis({
  exp,
  result,
  highlight,
  choose,
  setK,
}: {
  exp: Experiment
  result: Classification
  highlight?: number
  choose: (id: number) => void
  setK: (k: number) => void
}) {
  const [tab, setTab] = useState(0)
  const [step, setStep] = useState(false)
  const [all, toggle] = useState(false)
  const selected = result.ranking.find((p) => p.id === highlight) ?? result.ranking[0]
  const options = [
    ['거리 계산', Calculator],
    ['K값 비교', Scale],
    ['검사기 평가', Table2],
  ] as const
  const expanded = all || !result.voters.some((v) => v.id === selected.id)
  return (
    <section className="card analysis">
      <div className="between analysis-nav">
        <div>
          {options.map(([text, I], i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => setTab(i)}>
              <I />
              {text}
            </button>
          ))}
        </div>
        <button className="silent" onClick={() => setStep(true)}>
          <Play size={15} />
          단계별 보기
        </button>
      </div>
      {tab === 0 ? (
        <div className="calc">
          <Distance exp={exp} point={selected} />
          <div className="rankings">
            <div className="between">
              <h3>가까운 이웃</h3>
              <button
                className="small-action"
                onClick={() => {
                  toggle(!expanded)
                  if (expanded) choose(result.voters[0].id)
                }}
              >
                {expanded ? '이웃만 보기' : '전체 ' + exp.points.length + '개 보기'}
              </button>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>순위</th>
                    <th>부품</th>
                    <th>상태</th>
                    <th>거리 (mm)</th>
                    <th>투표</th>
                  </tr>
                </thead>
                <tbody>
                  {(expanded ? result.ranking : result.voters).map((p, i) => (
                    <tr
                      key={p.id}
                      className={'clickable ' + (selected.id === p.id ? 'chosen' : '')}
                      onClick={() => choose(p.id)}
                    >
                      <td>{i + 1}</td>
                      <td>
                        <button
                          aria-pressed={selected.id === p.id}
                          aria-label={p.id + '번 부품 거리 계산'}
                        >
                          {p.id}번
                        </button>
                      </td>
                      <td>
                        <span className="part-type">
                          <Mark kind={p.bad ? 'bad' : 'good'} />
                          {p.bad ? '불량' : '정상'}
                        </span>
                      </td>
                      <td>{(Math.sqrt(p.d2) / 10).toFixed(3)}</td>
                      <td>{i < exp.k ? '참여' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="table-note">거리가 같으면 부품 번호가 작은 순서로 고릅니다.</p>
          </div>
        </div>
      ) : tab === 1 ? (
        <div className="comparison">
          <h3>같은 부품, 다른 이웃 수</h3>
          <p className="muted">
            위치와 예시는 그대로 두고 K만 바꾼 결과입니다. 행을 선택하면 위 그래프에도 적용됩니다.
          </p>
          {oddKs(exp.points.length).map((k) => {
            const r = classify(exp.points, exp.query, k)
            return (
              <button key={k} aria-pressed={exp.k === k} onClick={() => setK(k)}>
                <b>K = {k}</b>
                <VoteBar result={r} />
                <strong className={r.prediction ? 'orange' : 'blue'}>
                  {r.prediction ? '불량' : '정상'}
                </strong>
              </button>
            )
          })}
        </div>
      ) : (
        <Evaluation />
      )}
      {step && <Steps exp={exp} result={result} close={() => setStep(false)} />}
    </section>
  )
}
