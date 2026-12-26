import { useState } from 'react'
import { BookOpen, Lightbulb } from 'lucide-react'
import { Dialog } from '../ui/Common'
import { findLab, labUrl } from '../labs/registry'
import algorithms from './algorithms.json'

const lookup = (id: number) => algorithms.find((a) => a.id === id)!
export function Concept({ id }: { id: number }) {
  const a = lookup(id)
  return (
    <div className="concept">
      <p className="definition">{a.definition}</p>
      <div className="example">
        <h3>
          <Lightbulb size={18} />
          예시
        </h3>
        <p>{a.example}</p>
      </div>
      {id === 25 && (
        <div className="prose">
          <h3>어떻게 나눌까요?</h3>
          <p>
            처음에는 모든 부품을 한데 둡니다. 폭이나 높이로 두 무리를 나눴을 때 정상과 불량이 덜 섞이게
            하는 질문을 찾습니다. 그런 다음 각 무리 안에서 다시 질문을 고릅니다.
          </p>
          <h3>나무는 어떻게 읽을까요?</h3>
          <p>
            맨 위에서 시작해 조건에 맞으면 ‘예’, 맞지 않으면 ‘아니요’를 따라갑니다. 질문이 끝나는 곳을
            잎이라고 부릅니다. 잎에 적힌 6 / 8은 부품 8개 중 6개가 해당 상태라는 뜻입니다. 더 많은 쪽으로
            판정하며, 수가 같으면 이 실험에서는 재검사를 위해 불량으로 분류합니다.
          </p>
          <p>
            분포도에서 원과 삼각형은 이미 상태를 아는 부품입니다. 배경색은 그 자리에 새 부품이 왔을 때의
            예측입니다. 색이 서로 다르면 나무가 틀린 사례입니다.
          </p>
          <p>
            KNN은 위치가 가까운 이웃을 찾습니다. 나무에서는 멀리 떨어진 부품도 같은 질문에 똑같이 답하면
            같은 잎에 들어갑니다.
          </p>
        </div>
      )}
      {id === 15 && (
        <div className="prose">
          <h3>직선의 식 읽기</h3>
          <p>
            ŷ = ax + b에서 x는 부품 수, ŷ는 예측한 출력 시간입니다. 기울기 a는 부품 한 개를 더 만들 때
            늘어나는 시간입니다. 절편 b는 부품 수가 0일 때 직선이 가리키는 값입니다.
          </p>
          <p>
            절편을 1 올리면 모든 예측이 1분씩 늘어납니다. 기울기를 1 올리면 부품이 1개일 때는 1분, 4개일
            때는 4분 늘어납니다.
          </p>
          <h3>자동 학습은 어떻게 하나요?</h3>
          <p>
            곡면의 두 가로축은 기울기 a와 절편 b이고 높이는 평균제곱오차입니다. 경사하강법은 현재 위치에서
            오차가 작아지는 쪽으로 두 값을 함께 바꿉니다. 한 번에 얼마나 움직일지는 학습률이 정합니다.
          </p>
          <h3>어느 직선이 잘 맞을까요?</h3>
          <p>
            각 점의 실제 시간에서 예측 시간을 뺀 차이를 잔차라고 합니다. 이 실험에서는 잔차를 오차로
            표시합니다. 오차를 각각 제곱해 평균을 냈을 때 그 값이 가장 작은 직선이 최적선입니다.
          </p>
        </div>
      )}
      {id === 69 && (
        <div className="prose">
          <h3>그림을 읽는 법</h3>
          <p>
            손실은 예측이 얼마나 빗나갔는지 나타내는 값입니다. 그래프에서 낮은 곳일수록 손실이 작습니다.
            학습률은 매번 기울기를 얼마나 반영할지 정합니다.
          </p>
          <p>
            2D에서는 가중치 하나를, 3D에서는 두 개를 바꿉니다. 처음에는 학습률을 0.2로 놓고 파란 점이
            어디로 움직일지 예상해 보세요.
          </p>
        </div>
      )}
      {id === 19 && (
        <div className="prose">
          <h3>K가 하는 일</h3>
          <p>
            K는 판정에 참여하는 이웃 수입니다. 그래프에서 마름모를 고정하고 K만 바꿔 어떤 부품이 새로
            투표에 참여하는지 확인하세요.
          </p>
        </div>
      )}
      {a.reference && (
        <a className="reference" href={a.reference} rel="noreferrer" target="_blank">
          {a.reference.includes('arxiv') ? '원 논문' : '참고 자료'} · {new URL(a.reference).hostname}
        </a>
      )}
    </div>
  )
}
export function ConceptDialog({
  id,
  close,
  launch = false,
}: {
  id: number
  close: () => void
  launch?: boolean
}) {
  const a = lookup(id)
  return (
    <Dialog title={a.name} close={close}>
      <div className="eyebrow">
        {a.category} · {a.group}
      </div>
      <Concept id={id} />
      {launch && (
        <div className="concept-open">
          <a className="btn" href={'#/catalog/' + id}>
            관련 주제 보기
          </a>
          {findLab(id) && (
            <a className="btn primary" href={labUrl(id)}>
              실험 시작
            </a>
          )}
        </div>
      )}
    </Dialog>
  )
}
export function Learn({ id, pause }: { id: number; pause?: () => void }) {
  const [open, show] = useState(false)
  return (
    <>
      <p className="learn">
        {id === 25
          ? '의사결정나무는 ‘예’ 또는 ‘아니요’로 답하는 질문을 따라 부품의 상태를 예측합니다.'
          : id === 15
            ? '선형회귀는 데이터에 직선을 맞춰 값을 예측합니다. 경사하강법으로 오차를 줄여 보세요.'
            : id === 69
              ? '경사하강법은 손실이 작아지는 방향으로 가중치를 조금씩 조정하는 방법입니다.'
              : 'KNN은 가장 가까운 K개 사례의 다수결로 새 부품의 상태를 예측합니다.'}
        <button
          onClick={() => {
            pause?.()
            show(true)
          }}
          aria-haspopup="dialog"
        >
          <BookOpen size={16} />
          개념 설명
        </button>
      </p>
      {open && <ConceptDialog id={id} close={() => show(false)} />}
    </>
  )
}
