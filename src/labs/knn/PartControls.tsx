import { useRef, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Dialog, Select } from '../../ui/Common'
import { bounds, clamp, mm, type Part, type Experiment, type Position } from './model.ts'
import './parts.css'
export function Coord({
  name,
  value,
  set,
}: {
  name: 'x' | 'y'
  value: number
  set: (v: number) => void
}) {
  const [min, max] = bounds[name],
    title = name === 'x' ? '폭' : '높이'
  const [draft, type] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  function commit() {
    if (draft?.trim() && Number.isFinite(Number(draft))) set(clamp(Number(draft) * 10, min, max))
    type(null)
  }
  return (
    <div className="coord">
      <span>
        {title} <small>(mm)</small>
      </span>
      <div>
        <button aria-label={title + ' 줄이기'} disabled={value <= min} onClick={() => set(value - 1)}>
          <Minus />
        </button>
        <input
          aria-label={title + ' (mm)'}
          ref={ref}
          inputMode="decimal"
          value={draft ?? mm(value)}
          onChange={(e) => type(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') ref.current?.blur()
            if (e.key === 'Escape') type(null)
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              type(null)
              set(clamp(value + (e.key === 'ArrowUp' ? 1 : -1), min, max))
            }
          }}
        />
        <button aria-label={title + ' 늘리기'} disabled={value >= max} onClick={() => set(value + 1)}>
          <Plus />
        </button>
      </div>
    </div>
  )
}
export function Editor({
  s,
  apply,
  close,
}: {
  s: Experiment
  apply: (points: Part[]) => void
  close: () => void
}) {
  const [pts, edit] = useState(s.points)
  const [id, pick] = useState(0)
  const [draft, set] = useState<Position>(s.query)
  const [bad, mark] = useState(false)
  function choose(i: number) {
    pick(i)
    const p = pts.find((p) => p.id === i)
    set(p ? { x: p.x, y: p.y } : s.query)
    mark(p?.bad ?? false)
  }
  const exists = pts.some((p) => p.id !== id && p.x === draft.x && p.y === draft.y)
  function write() {
    edit(
      id
        ? pts.map((p) => (p.id === id ? { id, ...draft, bad } : p))
        : [...pts, { id: pts.length + 1, ...draft, bad }],
    )
    choose(0)
  }
  return (
    <Dialog title="예시 데이터 편집" close={close}>
      <p className="muted">
        부품을 고쳐 반영하거나 새로 추가한 뒤 ‘실험에 적용’을 누르세요. 부품은 3~60개까지 사용할 수
        있습니다.
      </p>
      <div className="edit-section">
        <Select
          label="편집할 부품"
          value={String(id)}
          change={(v) => choose(Number(v))}
          options={Object.fromEntries([
            ['0', '새 부품 추가'],
            ...pts.map((p) => [
              String(p.id),
              p.id + '번 · ' + (p.bad ? '불량' : '정상') + ' (' + mm(p.x) + ', ' + mm(p.y) + ')',
            ]),
          ])}
        />
        <div className="two">
          {(['x', 'y'] as const).map((key) => (
            <Coord name={key} value={draft[key]} set={(n) => set({ ...draft, [key]: n })} key={key} />
          ))}
        </div>
        <div className="between">
          <Select
            label="부품 상태"
            value={bad ? 'bad' : 'good'}
            change={(v) => mark(v === 'bad')}
            options={{ good: '정상', bad: '불량' }}
          />
          <div className="edit-row">
            {id > 0 && (
              <button
                className="icon"
                title="선택 부품 삭제"
                aria-label="선택 부품 삭제"
                disabled={pts.length <= 3}
                onClick={() => {
                  edit(pts.filter((p) => p.id !== id).map((p, i) => ({ ...p, id: i + 1 })))
                  choose(0)
                }}
              >
                <Trash2 size={18} />
              </button>
            )}
            <button className="btn" disabled={exists || (!id && pts.length >= 60)} onClick={write}>
              {id ? '수정 반영' : '추가'}
            </button>
          </div>
        </div>
        {exists && <small>같은 위치에 이미 부품이 있습니다.</small>}
      </div>
      <div className="between">
        <span>예시 {pts.length}개</span>
        <button className="btn primary" disabled={s.points === pts} onClick={() => apply(pts)}>
          실험에 적용
        </button>
      </div>
    </Dialog>
  )
}
