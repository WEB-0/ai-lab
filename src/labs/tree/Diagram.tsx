import { useLayoutEffect, useRef, useState } from 'react'
import { Mark } from '../knn/Plot'
import { question, verdict, type Node, type Tree, type Route } from './model.ts'

type Props = { tree: Tree; route: Route; focus: Node; select: (id: string) => void }
type Placed = { node: Node; left: number; level: number; parent?: Placed; yes?: boolean }

// Allocate a slot to each visible leaf. Each question is centred over the
// range of its descendants even when one branch finishes early.
function placeNodes(tree: Tree) {
  const arranged: Placed[] = []
  let next = 0
  function visit(n: Node, level: number, parent?: Placed, yes?: boolean) {
    const start = next,
      p: Placed = { node: n, level, left: 0, parent, yes }
    if (n.yes && n.no) {
      visit(n.yes, level + 1, p, true)
      visit(n.no, level + 1, p, false)
    } else next++
    p.left = (start + next) / 2 / tree.leaves.length
    arranged.push(p)
  }
  visit(tree.root, 0)
  return arranged.sort((p, q) => p.level - q.level || p.left - q.left)
}
export function Diagram({ tree, route, focus, select }: Props) {
  const outer = useRef<HTMLDivElement>(null)
  const [available, resize] = useState(520)
  useLayoutEffect(() => {
    const ob = new ResizeObserver(([e]) => resize(Math.floor(e.contentRect.width)))
    ob.observe(outer.current!)
    return () => ob.disconnect()
  }, [])
  const layout = placeNodes(tree)
  const levels = layout.at(-1)!.level
  const small = available < 456
  const width = Math.max(available, tree.leaves.length * (small ? 60 : 74))
  const slot = width / tree.leaves.length
  const compact = slot < 102
  const gap = small ? 100 : levels === 3 ? 105 : 126
  const bh = small ? 55 : 66
  const height = Math.max(small ? 259 : 332, gap * levels + bh + 12)
  const top = Math.max(6, (height - (gap * levels + bh)) / 2)
  const y = (p: Placed) => top + gap * p.level
  const X = (p: Placed) => width * p.left
  const active = (n: Node) => route.path.includes(n)
  const target = layout.find((p) => p.node === route.leaf)!
  const selected = layout.find((p) => p.node === focus)!
  useLayoutEffect(() => {
    const el = outer.current!
    if (el.scrollWidth <= el.clientWidth) return
    const pos = (focus.id === 'r' ? target : selected).left * width
    el.scrollLeft = pos - available / 2
  }, [width, available, focus.id, target.left, selected.left])
  return (
    <div className="dt-diagram">
      <div className="dt-scroll" ref={outer}>
        <div className={'dt-layout' + (small ? ' small' : '')} style={{ width, height }}>
          <svg width={width} height={height} aria-hidden="true">
            {layout.map((p) => {
              if (!p.parent) return null
              const ax = X(p.parent),
                ay = y(p.parent) + bh - 1,
                bx = X(p),
                by = y(p) + 1
              const bend = ay + (by - ay) * 0.35,
                dir = p.yes ? -1 : 1
              const r = Math.min(Math.abs(ax - bx) / 3, 7)
              const cy = (by + bend) / 2
              const on = active(p.node)
              return (
                <g key={p.node.id} data-edge={p.node.id} className={on ? 'dt-traced' : ''}>
                  <path
                    d={
                      'M' +
                      ax +
                      ' ' +
                      ay +
                      ' V' +
                      (bend - r) +
                      ' Q' +
                      ax +
                      ' ' +
                      bend +
                      ' ' +
                      (ax + dir * r) +
                      ' ' +
                      bend +
                      ' H' +
                      (bx - dir * r) +
                      ' Q' +
                      bx +
                      ' ' +
                      bend +
                      ' ' +
                      bx +
                      ' ' +
                      (bend + r) +
                      ' V' +
                      by
                    }
                    fill="none"
                    stroke={on ? '#2962e7' : '#b7c4d7'}
                    strokeWidth={on ? 2.7 : 1.65}
                  />
                  <rect
                    x={bx - (p.yes ? 12 : 23)}
                    y={cy - 10}
                    width={p.yes ? 24 : 46}
                    height={20}
                    rx={5}
                    fill={on ? '#eef4ff' : 'white'}
                  />
                  <text
                    x={bx}
                    y={cy + 4.2}
                    fontSize={small ? 11.3 : 12.6}
                    fontWeight={on ? 680 : 530}
                    fill={on ? '#205adb' : '#63738e'}
                    textAnchor="middle"
                  >
                    {p.yes ? '예' : '아니요'}
                  </text>
                </g>
              )
            })}
          </svg>
          {layout.map((p) => {
            const n = p.node,
              c = n.stats,
              leaf = !n.split
            const title = n.split
              ? n.order + '번 질문. ' + question(n.split) + ' mm'
              : verdict(c.prediction) + ' 판정'
            const nodeWidth = Math.min(leaf ? 116 : 164, slot * (leaf ? 1 : 2) - (small ? 5 : 10))
            const total = c.prediction ? c.bad : c.good
            return (
              <button
                key={n.id}
                className={
                  'dt-node ' +
                  (leaf ? (c.prediction ? 'dt-leaf bad' : 'dt-leaf good') : 'dt-question') +
                  (active(n) ? ' dt-on' : '') +
                  (focus === n ? ' dt-focus' : '') +
                  (compact ? ' compact' : '')
                }
                data-node={n.id}
                aria-pressed={focus === n}
                aria-label={
                  title +
                  '. 정상 ' +
                  c.good +
                  '개, 불량 ' +
                  c.bad +
                  '개' +
                  (active(n) ? '. 검사 경로' : '')
                }
                title={title + ' · 정상 ' + c.good + '개, 불량 ' + c.bad + '개'}
                style={{ left: X(p), top: y(p), width: nodeWidth, height: bh }}
                onClick={() => select(n.id)}
              >
                {n.split ? (
                  <>
                    <strong>
                      <span>{n.order}</span>
                      {question(n.split)}
                    </strong>
                    <span className="dt-counts">
                      <Mark kind="good" />
                      {c.good}
                      <Mark kind="bad" />
                      {c.bad}
                    </span>
                    <span className="dt-proportion">
                      <i style={{ width: (c.good / c.n) * 100 + '%' }} />
                    </span>
                  </>
                ) : (
                  <>
                    <strong>
                      <Mark kind={c.prediction ? 'bad' : 'good'} />
                      {verdict(c.prediction)}
                    </strong>
                    <span>
                      {total} / {c.n}
                      {compact ? '' : '개'}
                    </span>
                  </>
                )}
              </button>
            )
          })}
        </div>
      </div>
      {width > available + 1 && <small>좌우로 밀어 나머지 가지를 확인하세요.</small>}
    </div>
  )
}
