import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChartScatter,
  ChevronRight,
  Network,
  RotateCcw,
  PencilLine,
  Play,
  Pause,
  StepBack,
  StepForward,
  MousePointer2,
  Waypoints,
  Split,
  ArrowRight,
  UsersRound,
  LocateFixed,
} from 'lucide-react'
import { Learn } from '../../catalog/Concept'
import { Share } from '../../ui/Share'
import { Select } from '../../ui/Common'
import { labUrl, type LabProps } from '../registry'
import { Coord, Editor } from '../knn/PartControls'
import { Mark } from '../knn/Plot'
import {
  classify,
  preset,
  sets,
  oddKs,
  encode as shareParts,
  mm,
  type Position,
  type DataSet,
} from '../knn/model.ts'
import {
  grow,
  encode,
  decode,
  agrees,
  example,
  changeRule,
  follow,
  verdict,
  question,
  disagreement,
  dimension,
  threshold,
  type State,
  type Node,
  type Rule,
  type Route,
} from './model.ts'
import { Diagram } from './Diagram'
import { PartMap } from './PartMap'
import { Adjustment, Maths } from './Adjust'
import './tree.css'

function Result({ bad }: { bad: boolean }) {
  return (
    <strong className={'dt-result ' + (bad ? 'orange' : 'blue')}>
      <Mark kind={bad ? 'bad' : 'good'} />
      {verdict(bad)}
    </strong>
  )
}

function RouteLabel({ route, select }: { route: Route; select: (id: string) => void }) {
  return (
    <div className="dt-path" aria-live="polite">
      <span>검사 경로</span>
      {route.answers.length ? (
        route.answers.map((yes, i) => {
          const n = route.path[i]
          return (
            <span key={n.id}>
              <button title={question(n.split!) + ' mm'} onClick={() => select(n.id)}>
                <b>{n.order}</b>
                {yes ? '예' : '아니요'}
              </button>
              <ChevronRight />
            </span>
          )
        })
      ) : (
        <span>
          분할 전 <ChevronRight />
        </span>
      )}
      <Result bad={route.prediction} />
    </div>
  )
}

export default function TreeLab({ params, onChange, notify }: LabProps) {
  const [s, update] = useState(() => decode(params))
  const [editing, edit] = useState(false)
  const [playing, play] = useState(false)
  const board = useRef<HTMLDivElement>(null)
  const full = useMemo(() => grow(s), [s.points, s.rules, s.depth])
  const total = full.questions.length
  const step = s.stage ?? total
  const tree = useMemo(() => (step === total ? full : grow(s, step)), [full, step, total])
  const route = follow(tree, s.query)
  const focus = tree.nodes.find((n) => n.id === s.focus) ?? tree.root
  const votes = classify(s.points, s.query, s.k)
  const equal = route.prediction === votes.prediction
  const encoded = encode(s)
  const knn = labUrl(19, shareParts(s))
  const leaf = route.leaf.stats
  const nodeProps = { n: focus, set: (r: Rule | null) => adjust(focus, r), full: step === total }
  useEffect(() => {
    onChange(encoded)
  }, [encoded, onChange])
  function change(p: Partial<State>) {
    update((prev) => ({ ...prev, ...p }))
  }
  function advance(index: number) {
    const stage = Math.max(0, Math.min(total, index))
    change({ stage: stage === total ? null : stage, focus: full.questions[stage - 1]?.id ?? 'r' })
  }
  function replay() {
    if (playing) {
      play(false)
      return
    }
    if (step === total) advance(0)
    play(true)
    const el = board.current
    if (el && (window.innerWidth <= 730 || window.innerHeight - el.getBoundingClientRect().top < 620))
      el.scrollIntoView({ block: 'start' })
  }
  useEffect(() => {
    if (!playing) return
    if (step >= total) {
      play(false)
      return
    }
    const timer = window.setTimeout(() => advance(step + 1), step === 0 ? 1150 : 1700)
    return () => clearTimeout(timer)
  }, [playing, step, total, full])
  function select(id: string) {
    play(false)
    change({ focus: id })
  }
  function adjust(n: Node, r: Rule | null) {
    play(false)
    const existing = tree.questions.find((item) => item.id === n.id)?.split
    if (r && existing && agrees(r, existing)) {
      change({ focus: n.id })
      return
    }
    update((prev) => changeRule(prev, n, r))
  }
  function move(query: Position) {
    play(false)
    change({ query, focus: 'r' })
  }
  function reset() {
    play(false)
    update(example())
    notify('처음 부품과 분할 기준으로 돌아왔습니다.')
  }
  function selectData(data: DataSet) {
    play(false)
    const exp = data === 'mixed' ? example() : preset(data)
    update({
      ...s,
      ...exp,
      depth: s.depth,
      rules: {},
      stage: null,
      focus: 'r',
      neighbors: s.neighbors,
      fill: s.fill,
    })
  }
  function findDifferent() {
    play(false)
    const query = disagreement(s, tree)
    if (!query) {
      notify('0.1mm 간격으로 확인한 모든 위치에서 두 예측이 같습니다.')
      return
    }
    change({ query, neighbors: true, focus: 'r' })
    board.current?.scrollIntoView({ block: 'start' })
  }
  return (
    <div className="lab dt">
      <div className="lab-heading">
        <div>
          <div className="crumbs">
            <a href="#/catalog?cat=머신러닝">머신러닝</a>
            <ChevronRight />
            <a href="#/catalog?group=분류">분류</a>
          </div>
          <h1>
            의사결정나무 <span>Decision Tree</span>
          </h1>
          <Learn id={25} pause={() => play(false)} />
        </div>
        <div className="actions" onClickCapture={() => play(false)}>
          <a className="btn" href={knn}>
            <ChartScatter />
            KNN으로 보기
          </a>
          <button className="btn" onClick={reset}>
            <RotateCcw />
            초기화
          </button>
          <Share address={labUrl(25, encoded)} />
        </div>
      </div>
      <div className="card dt-controls" ref={board}>
        <div className="dt-source">
          <Select
            label="예시 데이터"
            value={s.data}
            options={sets}
            change={(v) => selectData(v as DataSet)}
          />
          <button
            className="silent"
            onClick={() => {
              play(false)
              edit(true)
            }}
          >
            <PencilLine size={16} />
            편집 ({s.points.length})
          </button>
        </div>
        <div className="dt-depth">
          <span>최대 깊이</span>
          <div>
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                aria-label={'최대 깊이 ' + n}
                aria-pressed={s.depth === n}
                onClick={() => {
                  play(false)
                  change({
                    depth: n,
                    stage: null,
                    focus: 'r',
                    rules: Object.fromEntries(Object.entries(s.rules).filter(([id]) => id.length <= n)),
                  })
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="dt-play">
          <span>
            분할 <b>{step}</b> / {total}
          </span>
          <button
            className="btn"
            title="이전 분할"
            aria-label="이전 분할"
            disabled={step === 0}
            onClick={() => {
              play(false)
              advance(step - 1)
            }}
          >
            <StepBack />
          </button>
          <button className="btn primary" onClick={replay} disabled={total === 0}>
            {playing ? <Pause /> : <Play />}
            {playing ? '일시 정지' : step === total || !step ? '분할 재생' : '계속 재생'}
          </button>
          <button
            className="btn"
            title="다음 분할"
            aria-label="다음 분할"
            disabled={step === total}
            onClick={() => {
              play(false)
              advance(step + 1)
            }}
          >
            <StepForward />
          </button>
        </div>
      </div>
      <div className="dt-pair">
        <section className="card dt-scatter">
          <div className="panel-head between">
            <h2>
              <ChartScatter />
              부품 분포도
            </h2>
            <button
              className="switch"
              role="switch"
              aria-checked={s.fill}
              onClick={() => change({ fill: !s.fill })}
            >
              결정 영역
              <i />
            </button>
          </div>
          <div className="dt-mapbox">
            <PartMap
              s={s}
              tree={tree}
              focus={focus}
              votes={votes}
              select={select}
              adjust={adjust}
              move={move}
            />
          </div>
          <div className="legend">
            <span>
              <Mark kind="good" />
              정상 {tree.root.stats.good}
            </span>
            <span>
              <Mark kind="bad" />
              불량 {tree.root.stats.bad}
            </span>
            <span>
              <Mark kind="query" />
              검사 부품
            </span>
          </div>
          <div className="dt-coords">
            {(['x', 'y'] as const).map((a) => (
              <Coord key={a} name={a} value={s.query[a]} set={(v) => move({ ...s.query, [a]: v })} />
            ))}
          </div>
          <div className="plot-foot">
            <MousePointer2 />
            마름모를 옮겨 판정해 보세요. 번호가 붙은 선을 끌면 기준이 바뀝니다.
          </div>
        </section>
        <section className="card dt-branches">
          <div className="panel-head between">
            <h2>
              <Network />
              질문 나무
            </h2>
            <span className="dt-accuracy" title="나무를 만들 때 쓴 예시 중 바르게 분류한 개수">
              학습 자료 정답{' '}
              <b>
                {tree.correct} / {s.points.length}
              </b>
            </span>
          </div>
          <Diagram tree={tree} route={route} focus={focus} select={select} />
          <div className="legend">
            <span>
              <i className="dt-blue-edge" />
              검사 경로
            </span>
            <span>
              <i className="dt-muted-edge" />
              다른 가지
            </span>
          </div>
          <RouteLabel route={route} select={select} />
          <div className="plot-foot">
            <Split />
            질문을 누르면 같은 번호의 선이 강조됩니다. 기준값과 같으면 ‘예’입니다.
          </div>
        </section>
      </div>
      <p className="dt-mobile-help">
        번호가 같은 선과 질문이 한 쌍입니다. 선을 끌어 기준을 바꾸거나 마름모를 움직여 보세요.
      </p>
      <Adjustment {...nodeProps} />
      <section className="card dt-compare">
        <div className="between">
          <h2>
            <Waypoints />
            같은 부품, 두 가지 판정
          </h2>
          <button className="btn" onClick={findDifferent}>
            <LocateFixed />
            판정이 다른 위치 찾기
          </button>
        </div>
        <p>
          폭 <b>{mm(s.query.x)}mm</b>, 높이 <b>{mm(s.query.y)}mm</b>인 부품에 대해 두 방법의 판정이{' '}
          <strong>{equal ? '같습니다.' : '다릅니다.'}</strong>
        </p>
        <div className="dt-reasons">
          <div>
            <div className="between">
              <h3>
                <Network />
                의사결정나무
              </h3>
              <Result bad={route.prediction} />
            </div>
            <ol>
              {route.answers.map((yes, i) => {
                const n = route.path[i],
                  r = n.split!
                return (
                  <li key={n.id}>
                    <button
                      onClick={() => {
                        select(n.id)
                        board.current?.scrollIntoView({ block: 'start' })
                      }}
                    >
                      <b>{n.order}</b> {dimension[r.axis]} {mm(s.query[r.axis])} ≤ {threshold(r.cut)} mm?{' '}
                      <ArrowRight />
                      {yes ? '예' : '아니요'}
                    </button>
                  </li>
                )
              })}
            </ol>
            <p>
              도착한 잎의 부품 {leaf.n}개 중 정상 {leaf.good}개, 불량 {leaf.bad}개입니다.{' '}
              {leaf.bad === leaf.good
                ? '동수일 때는 재검사를 위해 불량으로 판정합니다.'
                : '더 많은 쪽으로 판정합니다.'}
            </p>
          </div>
          <div>
            <div className="between">
              <h3>
                <UsersRound />
                KNN{' '}
                <Select
                  label="비교할 이웃 수"
                  options={Object.fromEntries(oddKs(s.points.length).map((n) => [n, 'K = ' + n]))}
                  value={String(s.k)}
                  change={(v) => change({ k: Number(v) })}
                />
              </h3>
              <Result bad={votes.prediction} />
            </div>
            <div className="dt-voters">
              {votes.voters.map((p) => (
                <span key={p.id} title={p.id + '번 · 거리 ' + (Math.sqrt(p.d2) / 10).toFixed(3) + 'mm'}>
                  <Mark kind={p.bad ? 'bad' : 'good'} />
                  {p.id}번
                </span>
              ))}
            </div>
            <p>
              가까운 이웃 {s.k}개의 투표 결과는 정상 {votes.good}표, 불량 {votes.bad}표입니다.{' '}
              {votes.tied ? '거리가 같으면 부품 번호가 작은 쪽을 먼저 선택합니다.' : ''}
            </p>
            <button
              className="switch"
              role="switch"
              aria-checked={s.neighbors}
              onClick={() => {
                change({ neighbors: !s.neighbors })
                if (!s.neighbors) board.current?.scrollIntoView({ block: 'start' })
              }}
            >
              KNN 이웃 표시
              <i />
            </button>
          </div>
        </div>
      </section>
      <Maths {...nodeProps} />
      <p className="dt-note">
        KNN과 같은 수업용 가상 부품 자료입니다. 점의 모양은 실제 상태를, 배경색은 나무의 예측을
        나타냅니다. 학습 자료 정답 수는 나무를 만든 예시에서 센 값입니다. 새 부품의 정답률은 별도 자료로
        평가해야 합니다.
      </p>
      {editing && (
        <Editor
          s={s}
          close={() => edit(false)}
          apply={(points) => {
            change({
              points,
              k: Math.min(s.k, oddKs(points.length).at(-1)!),
              rules: {},
              focus: 'r',
              stage: null,
            })
            edit(false)
          }}
        />
      )}
    </div>
  )
}
