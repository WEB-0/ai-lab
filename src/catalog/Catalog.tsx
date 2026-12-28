import { Concept, ConceptDialog } from './Concept'
import { useState } from 'react'
import {
  Search,
  X,
  SlidersHorizontal,
  LibraryBig,
  Blocks,
  ChartScatter,
  GitFork,
  Network,
  Brain,
  ScanLine,
  MessageSquare,
  Bot,
  Shapes,
  BookOpen,
  Timer,
  ListChecks,
  Box,
} from 'lucide-react'
import { labUrl, findLab } from '../labs/registry'
import { Select, num } from '../ui/Common'
import units from './units.json'
import algorithms from './algorithms.json'

const names = [
  '분류와 규칙',
  '모델 평가',
  '수치 예측',
  '군집과 차원 축소',
  '탐색과 최적화',
  '추천과 연결망',
  '신경망과 학습',
  '이미지와 음성',
  '문맥과 언어',
  '강화학습',
  '그림·소리·3D 생성',
  '언어 모델과 활용',
]
const icons = [
  Blocks,
  ListChecks,
  Timer,
  ChartScatter,
  GitFork,
  Network,
  Brain,
  ScanLine,
  MessageSquare,
  Bot,
  Box,
  Shapes,
]
const mapping = new Map(
  units.flatMap((u, i) => u.topics.flatMap((t) => t.ids.map((id) => [id, { i, t }] as const))),
)
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s·()._\-]/g, '')
const index = new Map(
  algorithms.map((a) => [
    a.id,
    [a.name, a.category, a.group, mapping.get(a.id)?.t.title, a.definition, a.example]
      .map((text) => norm(text || ''))
      .join(' '),
  ]),
)

// Both entry points accept the number printed in class materials or a phrase from an example.
export function experimentFilter(search: string) {
  const input = search.normalize('NFKC').trim()
  const number = /^#?\s*(\d+)$/.exec(input)
  if (number) return (id: number) => id === Number(number[1])
  const query = norm(input)
  return (id: number) => !query || !!index.get(id)?.includes(query)
}

const options = (all: string, strings: string[]) =>
  Object.fromEntries([['', all], ...Array.from(new Set(strings)).map((s) => [s, s])])
const categories = options(
  '모든 분야',
  algorithms.map((a) => a.category),
)

function LinkRow({ id }: { id: number }) {
  const alg = algorithms.find((a) => a.id === id)!
  return (
    <a className="topic-item" href={labUrl(id)}>
      <span>{num(id)}</span>
      {alg.name}
      {findLab(id) ? <b className="ready">{findLab(id)?.mode}</b> : <small>개념 보기</small>}
    </a>
  )
}
export function Topics() {
  const [active, setActive] = useState(0)
  const unit = units[active]
  return (
    <section className="browse">
      <h1>주제별 실험</h1>
      <p>12개 단원에서 궁금한 질문을 골라 보세요. 각 단원은 네 가지 탐구 활동으로 구성됩니다.</p>
      <div className="topic-grid">
        <div className="card unit-nav">
          {units.map((u, i) => {
            const Icon = icons[i]
            return (
              <button key={u.question} aria-pressed={i === active} onClick={() => setActive(i)}>
                <Icon size={18} />
                {names[i]}
              </button>
            )
          })}
        </div>
        <article className="card unit-content">
          <div className="eyebrow">
            {String(active + 1).padStart(2, '0')}단원 · {names[active]}
          </div>
          <h2>{unit.question}</h2>
          {unit.topics.map((t) => (
            <section key={t.title}>
              <h3>{t.title}</h3>
              <p>{t.summary}</p>
              {t.ids.map((id) => (
                <LinkRow id={id} key={id} />
              ))}
            </section>
          ))}
        </article>
      </div>
    </section>
  )
}
export function Catalog({ params, id }: { params: string; id: number }) {
  const p = new URLSearchParams(params)
  const [search, setSearch] = useState(p.get('q') || '')
  const [cat, setCat] = useState(p.get('cat') || '')
  const [group, setGroup] = useState(p.get('group') || '')
  const [read, explain] = useState<number>()
  const [ready, setReady] = useState(false)
  const current = algorithms.find((a) => a.id === id)
  if (current) {
    const { i, t } = mapping.get(current.id)!
    return (
      <section className="browse">
        <a className="eyebrow inline-icon" href="#/catalog">
          <LibraryBig size={17} /> 전체 알고리즘
        </a>
        <article className="card unit-content detail">
          <div className="eyebrow">
            {num(current.id)} · {current.category} / {current.group}
          </div>
          <h1>{current.name}</h1>
          <Concept id={id} />
          {findLab(id) && (
            <a className="btn primary" href={labUrl(id)}>
              실험 시작
            </a>
          )}
          <section>
            <div className="eyebrow">
              {names[i]} · {t.title}
            </div>
            <h3>{units[i].question}</h3>
            <p>{t.summary}</p>
            {t.ids
              .filter((v) => v !== id)
              .map((v) => (
                <LinkRow key={v} id={v} />
              ))}
          </section>
        </article>
      </section>
    )
  }
  const subset = algorithms.filter((a) => !cat || a.category === cat)
  const groups = options(
    '모든 주제',
    subset.map((a) => a.group),
  )
  const matches = experimentFilter(search)
  const rows = subset.filter(
    (a) =>
      (!group || group === a.group) &&
      (!ready || findLab(a.id)?.mode === '직접 계산') &&
      matches(a.id),
  )
  return (
    <section className="browse">
      <h1>전체 알고리즘</h1>
      <p>
        항목을 누르면 개념과 예시가 열립니다. 직접 계산은 작은 자료로 계산하고, 원리 모형은 핵심 동작을
        단순화해 보여 줍니다.
      </p>
      <div className="card list-card">
        <div className="filters">
          <label className="search">
            <Search size={19} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="알고리즘 검색"
              placeholder="예: KNN, 최근접 이웃, 019"
            />
            {search && (
              <button className="icon" aria-label="검색 지우기" onClick={() => setSearch('')}>
                <X size={17} />
              </button>
            )}
          </label>
          <Select
            label="대분류"
            value={cat}
            change={(v) => {
              setCat(v)
              setGroup('')
            }}
            options={categories}
          />
          <Select label="중분류" value={group} change={setGroup} options={groups} />
          <label className="check">
            <input type="checkbox" checked={ready} onChange={(e) => setReady(e.target.checked)} />
            직접 계산만
          </label>
        </div>
        <div className="count">
          <SlidersHorizontal size={16} /> {rows.length}개 / 전체 {algorithms.length}개
        </div>
        <div className="row list-head">
          <span>번호</span>
          <span>알고리즘·모형</span>
          <span>대분류</span>
          <span>중분류</span>
          <span>학습 자료</span>
        </div>
        {rows.map((a) => (
          <a
            className="row item"
            key={a.id}
            href={'#/catalog/' + a.id}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault()
                explain(a.id)
              }
            }}
          >
            <span>{num(a.id)}</span>
            <div className="row-title">
              <strong>{a.name}</strong>
              <p>{a.definition}</p>
            </div>
            <span>{a.category}</span>
            <span>{a.group}</span>
            {findLab(a.id) ? <b className="ready">{findLab(a.id)?.mode}</b> : <span>개념 보기</span>}
          </a>
        ))}
        {read && <ConceptDialog id={read} close={() => explain(undefined)} launch />}
        {!rows.length && (
          <div className="empty">
            <BookOpen />
            <p>일치하는 항목이 없습니다.</p>
            <button
              className="btn"
              onClick={() => {
                setCat('')
                setGroup('')
                setSearch('')
                setReady(false)
              }}
            >
              검색 초기화
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
