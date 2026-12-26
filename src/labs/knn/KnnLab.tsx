import { Learn } from '../../catalog/Concept'
import { useEffect, useState } from 'react'
import {
  Network,
  ChartScatter,
  ChevronRight,
  MousePointer2,
  PencilLine,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import type { LabProps } from '../registry'
import { labUrl } from '../registry'
import { Share } from '../../ui/Share'
import { Select } from '../../ui/Common'
import { classify, decode, encode, oddKs, preset, sets, type DataSet, type Experiment } from './model.ts'
import { Mark, Plot } from './Plot'
import { Analysis, VoteBar } from './Analysis'
import './knn.css'

import { Coord, Editor } from './PartControls'
export default function KnnLab({ params, onChange, notify }: LabProps) {
  const [s, update] = useState(() => decode(params))
  const [highlight, choose] = useState<number>()
  const [editor, edit] = useState(false)
  const { points, k, query } = s
  const result = classify(points, query, k)
  const ks = oddKs(points.length)
  const predicted = result.prediction ? '불량' : '정상'
  useEffect(() => {
    onChange(encode(s))
  }, [s])
  function change(p: Partial<Experiment>) {
    choose(undefined)
    update({ ...s, ...p })
  }
  const address = labUrl(19, encode(s))
  return (
    <div className="lab knn">
      <div className="lab-heading">
        <div>
          <div className="crumbs">
            <a href="#/catalog?cat=머신러닝">머신러닝</a>
            <ChevronRight />
            <a href="#/catalog?group=분류">분류</a>
          </div>
          <h1>
            K-최근접 이웃 <span>K-Nearest Neighbors · KNN</span>
          </h1>
          <Learn id={19} />
        </div>
        <div className="actions">
          <a className="btn" href={labUrl(25, encode(s))}>
            <Network />
            의사결정나무
          </a>
          <button
            className="btn"
            onClick={() => {
              change(preset())
              notify('초기 조건으로 돌아왔습니다.')
            }}
          >
            <RotateCcw />
            초기화
          </button>
          <Share address={address} />
        </div>
      </div>
      <div className="workspace">
        <section className="card main-plot">
          <div className="between panel-head">
            <h2>
              <ChartScatter />
              부품 분포도
            </h2>
            <button
              className="switch"
              role="switch"
              aria-checked={s.region}
              onClick={() => update({ ...s, region: !s.region })}
            >
              결정 영역
              <i />
            </button>
          </div>
          <Plot
            exp={s}
            result={result}
            highlight={highlight}
            select={(p) => choose(p.id)}
            move={(query) => change({ query })}
          />
          <div className="legend knn-legend">
            <span>
              <Mark kind="good" />
              정상
            </span>
            <span>
              <Mark kind="bad" />
              불량
            </span>
            <span>
              <Mark kind="query" />
              검사 부품
            </span>
            <span>
              <i />
              이웃 범위
            </span>
          </div>
          <div className="plot-foot">
            <MousePointer2 />빈 곳을 누르거나 마름모를 끌어 검사할 부품을 옮겨 보세요.
          </div>
        </section>
        <section className="card settings">
          <h2>
            <SlidersHorizontal />
            실험 설정
          </h2>
          <div className="setting-line between">
            <Select
              label="예시 데이터"
              value={s.data}
              change={(v) => change(preset(v as DataSet))}
              options={sets}
            />
            <button className="silent" onClick={() => edit(true)}>
              <PencilLine size={16} />
              편집 ({points.length})
            </button>
          </div>
          <div className="k-picker">
            <h3>
              이웃 수 <em>K</em>
            </h3>
            <div className="k-buttons">
              {ks.map((v) => (
                <button
                  key={v}
                  aria-label={'K = ' + v}
                  aria-pressed={v === k}
                  onClick={() => change({ k: v })}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="two query-fields">
            {(['x', 'y'] as const).map((a) => (
              <Coord
                key={a}
                name={a}
                value={query[a]}
                set={(v) => change({ query: { ...query, [a]: v } })}
              />
            ))}
          </div>
          <div className="prediction" aria-live="polite">
            <div className="between">
              <h3>예측 결과</h3>
              <strong className={result.prediction ? 'orange' : 'blue'}>
                <Mark kind={result.prediction ? 'bad' : 'good'} />
                {predicted}
              </strong>
            </div>
            <VoteBar result={result} />
            <p>
              가까운 부품 {k}개 중{' '}
              <b>
                {Math.max(result.good, result.bad)}개가 {predicted}
              </b>
              이므로 {result.prediction ? '재검사합니다.' : '통과시킵니다.'}
            </p>
            {result.tied && <small>같은 거리에서는 부품 번호가 작은 쪽이 먼저 투표합니다.</small>}
          </div>
        </section>
      </div>
      <Analysis
        exp={s}
        result={result}
        highlight={highlight}
        choose={choose}
        setK={(k) => change({ k })}
      />
      <details className="card explanation">
        <summary>실험 원리와 데이터 안내</summary>
        <div className="prose">
          <h3>K개의 이웃 찾기</h3>
          <p>
            가상의 3D 프린터 부품을 검사합니다. 색과 모양은 실제 조립 결과를 알고 있는 부품의 상태를
            나타냅니다. 마름모는 새 부품입니다. 두 축 모두 mm로 표시하며 숫자는 가까운 순서입니다.
          </p>
          <p>
            새 부품에 가장 가까운 K개를 고른 뒤, 한 부품에 한 표씩 주어 다수결로 분류합니다. 동점을 피하기
            위해 홀수만 사용합니다. 결정 영역의 배경색은 위치별 판정을 근사해서 표시합니다. 투표와 거리는
            실제 좌표로 계산합니다.
          </p>
          <h3>정확도 95%의 비밀</h3>
          <p>
            ‘수업용 데이터’를 선택하고 K를 1, 3, 5로 바꿔 보세요. 아래 ‘검사기 평가’에서는 같은 원본 예시
            5개를 사용해 서로 다른 부품 20개를 검사합니다. 이 실험에서 편집한 데이터는 평가에 영향을 주지
            않습니다.
          </p>
        </div>
      </details>
      {editor && (
        <Editor
          s={s}
          close={() => edit(false)}
          apply={(pts) => {
            change({ points: pts, k: Math.min(s.k, oddKs(pts.length).at(-1)!) })
            edit(false)
          }}
        />
      )}
    </div>
  )
}
