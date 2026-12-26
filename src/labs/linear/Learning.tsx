import { useState, useMemo, useEffect, useRef } from 'react'
import {
  Play,
  Pause,
  StepForward,
  StepBack,
  RotateCcw,
  Box,
  Move3D,
  ChartNoAxesCombined,
  ArrowRight,
} from 'lucide-react'
import { Select } from '../../ui/Common'
import { analyze, mseAt, score, short, encode, decode, type State, type Line } from './model.ts'
import {
  homeView,
  rates,
  readTraining,
  train,
  defaultRate,
  frameAt,
  withTraining,
  nextLine,
  converged,
} from './training.ts'
import { LossSurface } from './LossSurface'
import { labUrl } from '../registry'
import './learning.css'

export function useTraining(params: string) {
  const initial = useMemo(() => readTraining(params), [params])
  const [base, update] = useState(() => decode(params))
  const [rate, setRate] = useState(initial.rate)
  const [camera, orbit] = useState(initial.camera)
  const [speed, pace] = useState('1')
  const [playing, play] = useState(false)
  const run = useMemo(() => train(base, rate), [base.a, base.b, rate])
  const last = run.path.length - 1
  const duration = run.times[last]
  const [clock, seek] = useState(() => run.times[Math.min(last, initial.step)])
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const { line, index } = frameAt(run, clock, reduced.current)
  const finished = index === last
  const running = playing && !finished
  const state = { ...base, ...line }
  function jump(i: number) {
    play(false)
    seek(run.times[Math.max(0, Math.min(i, last))])
  }
  function pause() {
    if (running) jump(index + (clock > run.times[index] ? 1 : 0))
  }
  function toggle() {
    if (running) return pause()
    if (finished) seek(0)
    play(true)
  }
  useEffect(() => {
    if (!playing) return
    if (finished) {
      play(false)
      return
    }
    let frame = 0,
      elapsed = clock,
      before = performance.now()
    function advance(t: number) {
      if (t - before >= 1000 / 45) {
        elapsed = Math.min(duration, elapsed + Math.min(100, t - before) * Number(speed))
        before = t
        seek(elapsed)
      }
      if (elapsed < duration) frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [playing, finished, duration, speed])
  function patch(changes: Partial<State>) {
    if (changes.a !== undefined || changes.b !== undefined) {
      play(false)
      seek(0)
      update({ ...base, a: Number(line.a.toFixed(3)), b: Number(line.b.toFixed(3)), ...changes })
    } else update((prev) => ({ ...prev, ...changes }))
  }
  function reset() {
    play(false)
    seek(0)
    update(decode(''))
    setRate(defaultRate)
    orbit(homeView)
    pace('1')
  }
  function chooseRate(value: string) {
    play(false)
    seek(0)
    setRate(Number(value))
  }
  const encoded = withTraining(
    encode(base),
    rate,
    index + (running && clock > run.times[index] ? 1 : 0),
    camera,
  )
  return {
    base,
    rate,
    speed,
    pace,
    state,
    index,
    last,
    finished,
    running,
    toggle,
    jump,
    patch,
    reset,
    chooseRate,
    clock,
    duration,
    camera,
    orbit,
    run,
    encoded,
    pause,
  }
}

type Session = ReturnType<typeof useTraining>

export function Playback({ fit }: { fit: Session }) {
  const { running, index, finished, jump, last, state, rate, speed } = fit
  const bar = useRef<HTMLDivElement>(null)
  const buttonText = running
    ? '일시 정지'
    : finished && last > 0
      ? '다시 학습'
      : index > 0
        ? '이어서 학습'
        : '자동 학습'
  function toggle() {
    if (!running && bar.current) {
      const top = bar.current.getBoundingClientRect().top
      const bottom =
        bar.current.nextElementSibling?.querySelector('canvas')?.getBoundingClientRect().bottom ?? 0
      if (top < 0 || bottom > window.innerHeight - 15) bar.current.scrollIntoView({ block: 'start' })
    }
    fit.toggle()
  }
  return (
    <div className="card fit-strip" ref={bar}>
      <div className="fit-buttons">
        <button className="btn primary fit-toggle" disabled={!last} onClick={toggle}>
          {running ? (
            <Pause fill="currentColor" />
          ) : finished && last ? (
            <RotateCcw />
          ) : (
            <Play fill="currentColor" />
          )}
          {buttonText}
        </button>
        <button
          className="btn fit-back"
          title="이전 단계"
          aria-label="이전 단계"
          disabled={!index}
          onClick={() => jump(index - 1)}
        >
          <StepBack />
        </button>
        <button className="btn" disabled={finished} onClick={() => jump(index + 1)}>
          <StepForward />한 단계
        </button>
      </div>
      <div className="fit-pickers">
        <span>
          학습률{' '}
          <Select
            label="학습률"
            value={String(rate)}
            options={Object.fromEntries(rates.map((v) => [String(v), v.toFixed(2)]))}
            change={fit.chooseRate}
          />
        </span>
        <span>
          속도{' '}
          <Select
            label="재생 속도"
            value={speed}
            options={{ '0.5': '0.5배', 1: '1배', 2: '2배', 4: '4배' }}
            change={fit.pace}
          />
        </span>
      </div>
      <dl className="fit-numbers">
        <div>
          <dt>학습 단계</dt>
          <dd className="step-count">{index}</dd>
        </div>
        <div>
          <dt>
            기울기 <em>a</em>
          </dt>
          <dd>{state.a.toFixed(3)}</dd>
        </div>
        <div>
          <dt>
            절편 <em>b</em>
          </dt>
          <dd>{state.b.toFixed(3)}</dd>
        </div>
        <div>
          <dt>평균제곱오차</dt>
          <dd className="blue">
            {score(mseAt(state))}
            <small> 분²</small>
          </dd>
        </div>
      </dl>
      <input
        className="fit-seek"
        type="range"
        aria-label="학습 과정 탐색"
        min="0"
        max={fit.duration || 1}
        step="any"
        aria-valuetext={index + '단계, 총 ' + last + '단계'}
        disabled={!last}
        value={fit.clock}
        style={{
          background:
            'linear-gradient(to right, var(--blue) ' +
            (last ? (100 * fit.clock) / fit.duration : 100) +
            '%, #e2e9f5 0)',
        }}
        onChange={(e) => {
          const time = e.currentTarget.valueAsNumber
          const k = frameAt(fit.run, time).index
          jump(k < last && time > (fit.run.times[k] + fit.run.times[k + 1]) / 2 ? k + 1 : k)
        }}
        onKeyDown={(e) => {
          const delta = (
            {
              ArrowLeft: -1,
              ArrowRight: 1,
              ArrowDown: -1,
              ArrowUp: 1,
              Home: -index,
              End: last - index,
              PageUp: 10,
              PageDown: -10,
            } as Record<string, number>
          )[e.key]
          if (delta !== undefined) {
            e.preventDefault()
            jump(index + delta)
          }
        }}
      />
    </div>
  )
}

export function FittingSurface({ fit }: { fit: Session }) {
  const { run, camera, orbit, state, index, running, finished, base } = fit
  return (
    <section className="card fit-3d">
      <div className="panel-head between">
        <h2>
          <Box />
          3D 손실 곡면
        </h2>
      </div>
      <LossSurface camera={camera} setCamera={orbit} path={run.path} index={index} current={state} />
      <div className="legend reg-legend">
        <span>
          <i className="fit-now" />
          현재 위치
        </span>
        <span>
          <i className="fit-path" />
          이동 경로
        </span>
        <span>
          <i className="fit-goal" />
          최솟값
        </span>
      </div>
      <div className="reg-focus">
        <b>
          <span className={'fit-status' + (running ? ' moving' : finished ? ' done' : '')} role="status">
            {finished
              ? converged(state)
                ? '수렴'
                : '학습 종료'
              : running
                ? '학습 중'
                : index === 0
                  ? '학습 전'
                  : '일시 정지'}
          </span>
        </b>{' '}
        <div>
          MSE {score(mseAt(base))} <ArrowRight />{' '}
          <strong className="blue">{score(mseAt(state))} 분²</strong>
        </div>
      </div>
      <div className="plot-foot">
        <Move3D />
        곡면을 끌어 회전하세요. 점의 높이가 직선의 평균제곱오차입니다.
      </div>
    </section>
  )
}

export function UpdateRule({ fit }: { fit: Session }) {
  const { index, run, rate, finished, last } = fit
  const at = finished ? Math.max(index - 1, 0) : index
  const p = run.path[at]
  const { gradient, next, raw, clipped } = nextLine(p, rate)
  if (last === 0)
    return (
      <section className="card fit-rule">
        <h2>
          <ChartNoAxesCombined />
          경사하강법
        </h2>
        <p>
          현재 직선에서 두 방향의 기울기가 모두 0에 가깝습니다. 직선을 움직이면 다른 위치에서 자동 학습을
          시작할 수 있습니다.
        </p>
      </section>
    )
  const value = (n: number) => (n < 0 ? '(' + short(n) + ')' : short(n))
  return (
    <section className="card fit-rule">
      <div className="between">
        <h2>
          <ChartNoAxesCombined />
          경사하강법 한 단계
        </h2>
        <a className="small-action" href={labUrl(69)}>
          경사하강법 실험 <ArrowRight />
        </a>
      </div>
      <p>
        손실 <em>L</em>은 네 점의 평균제곱오차입니다. 같은 직선에서 두 방향의 기울기를 구하고, 각각에
        학습률을 곱한 만큼 빼서 <em>a</em>와 <em>b</em>를 함께 바꿉니다.
      </p>
      <div className="rule-title">
        <b>
          {at}단계 → {at + 1}단계
        </b>
        <span>학습률 α = {rate.toFixed(2)}</span>
      </div>
      <div className="rule-pair">
        {(['a', 'b'] as const).map((key) => (
          <div key={key}>
            <h3>
              {key === 'a' ? '기울기' : '절편'} <em>{key}</em>
            </h3>
            <div className="rule-partial">
              ∂L/∂{key} = (2/4) ∑ (ŷᵢ − yᵢ){key === 'a' ? ' xᵢ' : ''} ≈ <b>{short(gradient[key])}</b>
            </div>
            <div className="rule-math">
              <i>{key}</i>
              <sub>다음</sub> = {short(p[key])} − {rate.toFixed(2)} × {value(gradient[key])} ≈{' '}
              <strong>{short(raw[key])}</strong>
            </div>
          </div>
        ))}
      </div>
      <p className="rule-outcome">
        {clipped && '조절 범위를 넘어간 값은 범위의 끝에 맞춥니다. '}다음 직선은{' '}
        <b>
          ŷ = {short(next.a)}x + {short(next.b)}
        </b>
        이고 평균제곱오차는 <b>{score(analyze(next).mse)}분²</b>입니다.{' '}
        {finished && fit.last > 0 ? '마지막 갱신을 표시합니다.' : ''}
      </p>
      <small>
        재생 막대를 끌면 두 그래프를 함께 되돌릴 수 있습니다. 계산은 반올림 전의 값으로 합니다. 자동
        학습에서는 처음 몇 단계를 천천히 보여 주고 이후 여러 단계를 빠르게 재생합니다. 학습률을 바꾸면
        같은 출발점으로 돌아갑니다.
      </small>
    </section>
  )
}
