import { useEffect, useState } from 'react'
import {
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  StepForward,
  StepBack,
  ChevronRight,
} from 'lucide-react'
import { labUrl, findLab } from '../registry'
import { Share } from '../../ui/Share'
import { ConceptDialog } from '../../catalog/Concept'
import algorithms from '../../catalog/algorithms.json'
import units from '../../catalog/units.json'
import './page.css'
export const read = (p, key, defaultValue, lo, hi) => {
  const v = Number(new URLSearchParams(p).get(key) ?? defaultValue)
  return Number.isInteger(v) && v >= lo && v <= hi ? v : defaultValue
}
export function usePlay(index, max, go, ms = 500) {
  const [playing, set] = useState(false)
  useEffect(() => {
    if (!playing) return
    if (index >= max) {
      set(false)
      return
    }
    const t = setTimeout(() => go(index + 1), ms)
    return () => clearTimeout(t)
  }, [playing, index, max])
  function move(i) {
    set(false)
    go(Math.min(max, Math.max(0, i)))
  }
  return [
    () => set(false),
    <div className="at-play">
      <button
        className="btn"
        aria-label="한 단계 뒤로"
        onClick={() => move(index - 1)}
        disabled={index === 0}
      >
        <StepBack />
      </button>
      <button
        className="btn at-primary"
        onClick={() => {
          if (index === max) go(0)
          set(!playing)
        }}
      >
        {playing ? <Pause /> : <Play />}
        {playing ? '멈추기' : '자동 실행'}
      </button>
      <button
        className="btn"
        aria-label="한 단계 앞으로"
        onClick={() => move(index + 1)}
        disabled={index === max}
      >
        <StepForward />
      </button>
    </div>,
  ]
}
export function Frame({ id, params, onChange, reset, stop, children, summary }) {
  const [open, show] = useState(false),
    a = algorithms[id - 1],
    mode = findLab(id).mode
  const topic = units.flatMap((u) => u.topics).find((t) => t.ids.includes(id)),
    related = topic.ids.filter((j) => j !== id)
  useEffect(() => onChange(params), [params])
  let [name, eng] = a.name.split(' (')
  return (
    <article className="atlas" data-experiment={id}>
      <header>
        <div>
          <div className="at-trail">
            <a href={'#/catalog?cat=' + encodeURIComponent(a.category)}>{a.category}</a>
            <ChevronRight size={14} />
            {a.group}
            <span>№ {String(id).padStart(3, '0')}</span>
          </div>
          <h1>
            {name}
            {eng && <span>{eng.slice(0, -1)}</span>}
          </h1>
        </div>
        <div className="at-tools">
          <small>{mode}</small>
          <button
            className="btn"
            onClick={() => {
              stop()
              reset()
            }}
          >
            <RotateCcw />
            초기화
          </button>
          <span onClickCapture={stop}>
            <Share address={labUrl(id, params)} />
          </span>
        </div>
      </header>
      <p className="at-desc">
        {summary || a.definition}{' '}
        <button
          onClick={() => {
            stop()
            show(true)
          }}
        >
          자세히 읽기
        </button>
      </p>
      {open && <ConceptDialog id={id} close={() => show(false)} />}
      {children}
      <footer>
        <h2>어디에 쓰일까요?</h2>
        <p>{a.example}</p>
        <div className="at-related">
          {related.map((j) => (
            <a key={j} href={labUrl(j)}>
              {algorithms[j - 1].name} <ArrowRight size={15} />
            </a>
          ))}
        </div>
        <div className="at-next">
          {id > 1 && (
            <a href={labUrl(id - 1)}>
              <ArrowLeft size={16} />
              {algorithms[id - 2].name}
            </a>
          )}
          {id < 175 && (
            <a href={labUrl(id + 1)}>
              {algorithms[id].name}
              <ArrowRight size={16} />
            </a>
          )}
        </div>
      </footer>
    </article>
  )
}
