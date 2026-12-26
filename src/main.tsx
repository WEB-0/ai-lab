import { createRoot } from 'react-dom/client'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, CircleHelp, X } from 'lucide-react'
import { labs, labUrl } from './labs/registry'
import { Dialog } from './ui/Common'
import { Catalog, Topics } from './catalog/Catalog'
import algorithms from './catalog/algorithms.json'
import './style.css'
import notices from '../THIRD_PARTY.txt?raw'

function Logo() {
  return (
    <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true" fill="none">
      <path
        d="M3 11 18 3l15 8-15 8z"
        fill="#295fee"
        stroke="#295fee"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="m3 18 15 8 15-8M3 25l15 8 15-8"
        stroke="#295fee"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function App() {
  const [route, setRoute] = useState(location.hash || '#/lab/kmeans')
  const [modal, show] = useState<'guide' | 'labs' | null>(null)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const timer = useRef(0)
  const lastVisit = useRef<Record<number, string>>({})
  const [path, params = ''] = route.split('?')
  const [, page, slug, entry] = path.split('/')
  const lab = labs.find((l) => l.slug === slug)
  const current = lab?.ids.includes(Number(entry)) ? Number(entry) : (lab?.ids[0] ?? 19)
  const isLab = page === 'lab' && lab

  useEffect(() => {
    const navigate = () => {
      const next = location.hash || '#/lab/kmeans'
      setRoute(next)
      show(null)

      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useEffect(() => {
    const t = isLab
      ? algorithms.find((a) => a.id === current)?.name
      : page === 'topics'
        ? '주제별 실험'
        : '전체 알고리즘'
    document.title = t + ' · AI Lab'
  }, [path, current])
  function notify(s: string) {
    clearTimeout(timer.current)
    setNotice(s)
    timer.current = window.setTimeout(() => setNotice(''), 2800)
  }
  const change = (p: string) => {
    lastVisit.current[current] = labUrl(current, p)
  }
  function destination(id: number) {
    if (isLab && current === id) return route
    // Switching between classifiers keeps exactly the same examples and test part.
    if (isLab && ((current === 19 && id === 25) || (current === 25 && id === 19))) {
      const from = new URLSearchParams(lastVisit.current[current]?.split('?')[1] ?? params)
      const shared = new URLSearchParams()
      for (const key of ['set', 'k', 'x', 'y', 'area', 'pts']) {
        const v = from.get(key)
        if (v !== null) shared.set(key, v)
      }
      return labUrl(id, shared.toString())
    }
    return lastVisit.current[id] || labUrl(id)
  }
  const Lab = lab?.component
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('content')?.focus()
        }}
      >
        본문으로 이동
      </a>
      <header className="site-header">
        <div className="wrap topbar">
          <a href="#/lab/kmeans" className="brand" aria-label="AI Lab 첫 화면">
            <Logo />
            AI Lab
          </a>
          <nav aria-label="주 메뉴">
            <button
              onClick={() => {
                setQuery('')
                show('labs')
              }}
              aria-haspopup="dialog"
              aria-current={isLab ? 'page' : undefined}
            >
              시뮬레이터
              <ChevronDown size={15} />
            </button>
            <a href="#/topics" aria-current={page === 'topics' ? 'page' : undefined}>
              주제별 실험
            </a>
            <a href="#/catalog" aria-current={!isLab && page !== 'topics' ? 'page' : undefined}>
              전체 알고리즘
            </a>
          </nav>
          <div className="utilities">
            <button
              aria-label="사용 가이드"
              title="사용 가이드"
              className="icon"
              onClick={() => show('guide')}
            >
              <CircleHelp size={21} />
            </button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="wrap">
        {isLab && Lab ? (
          <Suspense fallback={<p className="empty">실험을 불러오는 중입니다.</p>}>
            <Lab key={route} algorithmId={current} params={params} onChange={change} notify={notify} />
          </Suspense>
        ) : page === 'topics' ? (
          <Topics />
        ) : (
          <Catalog key={route} id={Number(slug)} params={params} />
        )}
      </main>
      {modal === 'labs' && (
        <Dialog title="시뮬레이터 선택" close={() => show(null)}>
          <label className="search atlas-search">
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="175개 실험에서 이름 또는 번호 검색"
              aria-label="실험 검색"
            />
          </label>
          <div className="chooser">
            {labs.flatMap((l) =>
              l.ids.map((id) => {
                const alg = algorithms.find((a) => a.id === id)!
                const norm = (v: string) => v.toLowerCase().replace(/[.·_()\s-]/g, '')
                if (
                  query &&
                  (/^\d+$/.test(query)
                    ? +query !== id
                    : !norm(alg.name + alg.category + alg.group).includes(norm(query)))
                )
                  return null
                return (
                  <a key={id} onClick={() => show(null)} href={destination(id)}>
                    <div>
                      <small>
                        {String(id).padStart(3, '0')} · {alg.category} · {alg.group}
                      </small>
                      <h3>{alg.name}</h3>
                    </div>
                    <span className="ready">{isLab && current === id ? '실험 중' : l.mode}</span>
                  </a>
                )
              }),
            )}
          </div>
          <a className="small-action" href="#/catalog" onClick={() => show(null)}>
            전체 알고리즘 보기
          </a>
        </Dialog>
      )}
      {modal === 'guide' && (
        <Dialog title="AI Lab 사용 가이드" close={() => show(null)}>
          <div className="prose">
            <h3>실험 찾기</h3>
            <p>
              ‘시뮬레이터’에서 이름이나 번호를 검색하세요. ‘주제별 실험’은 12개 단원, ‘전체 알고리즘’은
              175개 항목을 담고 있습니다. 직접 계산에서는 작은 데이터로 알고리즘을 실행하고, 원리
              모형에서는 큰 모델의 일부 연산이나 구조를 실험합니다.
            </p>
            <h3>K-평균</h3>
            <p>
              그림 속 한 점을 고르고 색 공간을 드래그해 보세요. ‘자동 실행’을 누르면 각 무리의 평균으로
              중심이 이동합니다. 아래에서 사용할 색 수에 따라 그림과 오차가 어떻게 달라지는지 비교하세요.
            </p>
            <h3>값을 바꾸며 비교하기</h3>
            <p>
              두 조절기가 있는 실험에서는 첫 번째 값을 자동으로 움직일 수 있습니다. 두 번째 조건은 그대로
              두고 그래프와 표의 변화를 살펴보세요. 표의 한 행을 누르면 해당 값으로 돌아갑니다. 표본을
              사용하는 실험은 같은 조건에서 재현할 수 있습니다.
            </p>
            <h3>의사결정나무</h3>
            <p>
              ‘분할 재생’을 누르면 질문이 생기는 순서대로 점들이 나뉩니다. 분포도의 번호와 나무의 질문
              번호가 서로 대응합니다. 질문을 선택한 뒤 분할선을 끌거나 아래에서 기준값을 바꿔 보세요.
            </p>
            <p>
              마름모를 옮기면 새 부품의 판정 경로가 바뀝니다. ‘KNN 이웃 표시’를 켜면 같은 부품에 투표하는
              이웃도 보입니다. 두 실험 화면의 전환 버튼은 데이터와 검사 부품의 좌표, 이웃 수를 그대로
              가져갑니다.
            </p>
            <h3>선형회귀</h3>
            <p>
              직선의 왼쪽 끝을 위아래로 끌어 절편을 바꾸고 오른쪽 끝으로 기울기를 바꿔 보세요. 숫자를 직접
              입력하고 Enter를 눌러도 됩니다. 점이나 표의 행을 선택하면 해당 기록의 계산을 볼 수 있습니다.
            </p>
            <p>
              아래의 ‘두 직선 비교하기’를 누르면 절편을 6에서 7로 올린 결과가 나타납니다. 첫 번째 점의
              오차와 네 점을 모두 사용한 평균제곱오차가 어떻게 바뀌는지 살펴보세요.
            </p>
            <h3>선형회귀 자동 학습</h3>
            <p>
              ‘자동 학습’을 누르면 경사하강법으로 기울기와 절편을 함께 조정합니다. 왼쪽 직선 하나가 오른쪽
              곡면의 점 하나에 대응합니다. 곡면을 끌어 돌리고, ‘한 단계’로 다음 계산을 확인해 보세요. 재생
              막대를 끌면 원하는 단계로 이동합니다.
            </p>
            <p>
              직선을 직접 움직이면 그 위치에서 새 학습을 시작할 수 있습니다. 학습률을 바꾸면 같은
              출발점에서 다시 비교할 수 있습니다. 재생 속도는 계산 결과에 영향을 주지 않습니다.
            </p>
            <h3>경사하강법</h3>
            <p>
              학습률과 시작 위치를 정하고 ‘한 단계’를 누르세요. 주황색 접선의 기울기에 따라 다음 위치가
              결정됩니다. 그래프를 누르면 그곳에서 다시 시작합니다. 학습률을 0.2, 0.5, 1.0으로 바꿔 이동
              경로를 비교해 보세요.
            </p>
            <p>
              3D를 누르면 두 가중치의 손실 곡면이 열립니다. 드래그하거나 방향키로 시점을 바꾸고 자동
              실행으로 경로를 살펴보세요. 화면 전환 시 잠시 멈추며 단계와 학습률을 유지합니다.
            </p>
            <h3>KNN 부품 검사</h3>
            <p>
              검은 마름모는 검사할 부품입니다. 그래프를 누르거나 마름모를 끌어 폭과 높이를 바꿔 보세요.
              그래프에 초점을 두고 방향키를 눌러도 됩니다.
            </p>
            <p>
              이웃 수 K를 바꾸면 투표에 참여하는 점과 판정이 달라집니다. ‘결정 영역’을 켜면 각 위치에서
              예상되는 판정을 색으로 볼 수 있습니다.
            </p>
            <h3>계산 확인과 비교</h3>
            <p>
              이웃 목록에서 한 줄을 누르면 해당 부품까지의 거리가 식에 대입됩니다. ‘K값 비교’에서는 여러
              K의 결과를, ‘검사기 평가’에서는 별도 부품 20개의 오류를 비교합니다.
            </p>
            <h3>실험 링크</h3>
            <p>링크 아이콘을 누르면 같은 실험 조건을 재현할 수 있는 주소를 복사합니다.</p>
            <details className="licenses">
              <summary>오픈소스 라이선스</summary>
              <pre>{notices}</pre>
            </details>
          </div>
        </Dialog>
      )}
      <div role="status" className={'toast' + (notice ? ' visible' : '')}>
        {notice && (
          <>
            <Check size={18} />
            {notice}
            <button aria-label="알림 닫기" onClick={() => setNotice('')}>
              <X size={15} />
            </button>
          </>
        )}
      </div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
