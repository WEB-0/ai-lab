import {
  add,
  seq,
  sum,
  avg,
  dot,
  sq,
  dist,
  norm,
  arg,
  clamp,
  sig,
  soft,
  rows,
  rng,
  R,
  plot,
  grid,
  steps,
  solve,
} from './math.js'

const N = 16,
  area = N * N,
  mat = (f) => seq(area, (i) => f(i % N, i >> 4, i)),
  at = (a, x, y) => a[clamp(Math.round(y), 0, 15) * 16 + clamp(Math.round(x), 0, 15)]
const circ = (x, y, r = 4) => mat((u, v) => +(Math.hypot(u - x, v - y) <= r)),
  box = (x, y, r = 3) => mat((u, v) => +(Math.abs(u - x) <= r && Math.abs(v - y) <= r))
const base = circ(7, 7),
  B = box(10, 8),
  blend = (a, b, t) => a.map((x, i) => x * (1 - t) + t * b[i])
const blur = (a) => mat((x, y) => avg(seq(9, (i) => at(a, x + (i % 3) - 1, y + Math.floor(i / 3) - 1))))
const diff = (a, j = 0) => mat((x, y) => at(a, x + 1 - j, y + j) - at(a, x - 1 + j, y - j))
const pair = (a, b, label = '출력', name = '입력', extra = {}) =>
  grid(name + '과 ' + label, [a, b], 16, [name, label], extra)
const mse = (x, y) => sq(dist(x, y)) / x.length,
  cos = (x, y) => dot(x, y) / (norm(x) * norm(y) || 1)
const pos = ['가로 위치', 2, 13, 8],
  amp = ['강도', 0, 1, 0.6, 0.05]
for (let id of [104, 105, 106, 107])
  add(
    id,
    ...[
      ['필터가 경계를 언제 만날까?', 'g = I(x+1) − I(x−1)', '필터 응답'],
      ['음수를 지우고 최댓값을 뽑으면?', 'y = MaxPool₂(ReLU(K ∗ X))', '활성화 합'],
      ['입력을 그대로 더하면 무엇이 남을까?', 'H(x) = x + α F(x)', '입력과 평균제곱차'],
      ['채널마다 따로 계산하면 얼마나 줄까?', '비용 비 = (9C + CM) / 9CM', '연산량 비율'],
    ][id - 104],
    id === 104 ? ['필터 열', 2, 15, 4] : id === 107 ? ['출력 채널 M', 1, 16, 8] : amp,
    id === 104 ? ['필터 행', 2, 15, 8] : ['방향 0 가로 · 1 세로', 0, 1, 0],
    (x, y) => {
      let A = blur(base),
        G = diff(A, id === 104 ? 0 : y),
        F =
          id === 104
            ? G
            : id === 105
              ? mat((u, v) =>
                  Math.max(
                    0,
                    ...seq(4, (i) => G[(v - (v % 2) + (i >> 1)) * 16 + u - (u % 2) + (i % 2)] - x),
                  ),
                )
              : id === 106
                ? A.map((z, i) => z + x * G[i])
                : blend(G, diff(B, y), 1 / x)
      return R(
        [at(G, x - 1, y - 1), sum(F), mse(A, F), (9 + x) / 9 / x][id - 104],
        id === 104
          ? { 왼쪽: at(A, x - 2, y - 1), 오른쪽: at(A, x, y - 1), 차이: at(G, x - 1, y - 1) }
          : id === 107
            ? { '일반 합성곱': 9 * 2 * x, '분리 합성곱': 18 + 2 * x }
            : { '입력 합': sum(A), '출력 합': sum(F), '음수 칸': F.filter((v) => v < 0).length },
        [
          '선택한 칸의 왼쪽과 오른쪽을 뺍니다. 양수는 청록, 음수는 주황입니다.',
          '필터 응답에서 강도를 빼고 양수만 남깁니다. 2 × 2 영역에 최댓값을 표시합니다.',
          '가로 또는 세로 차분을 원래 값에 더합니다. 표시 범위를 넘은 밝기는 잘라 그립니다.',
          '두 채널에서 3 × 3 필터를 각각 적용한 뒤 1 × 1로 섞습니다. 예시 출력은 원과 사각형의 응답을 1/M 비율로 혼합합니다.',
        ][id - 104],
        pair(A, F, '특징 지도', '입력', id === 104 ? { mark: (y - 1) * 16 + x - 1 } : {}),
      )
    },
  )
add(
  108,
  '닮은 쌍을 얼마나 더 가깝게 해야 할까?',
  'L = max(0, d⁺ − d⁻ + m)',
  '삼중항 손실',
  pos,
  ['여유 m', 0, 1, 0.2, 0.05],
  (x, m) => {
    let p = circ(x, 7),
      u = 1 - cos(base, p),
      v = 1 - cos(base, B)
    return R(
      Math.max(0, u - v + m),
      { '같은 종류 거리': u, '다른 종류 거리': v, 여유: m },
      '같은 변환으로 얻은 픽셀 벡터의 코사인 거리를 씁니다. 다른 종류는 고정된 사각형입니다.',
      pair(base, p, '비슷한 예', '기준'),
    )
  },
)
add(
  109,
  '한 조각은 어떤 조각을 참고할까?',
  'αᵢⱼ = softmaxⱼ(qᵢ kⱼ / T)',
  '최대 주의 가중치',
  ['기준 패치', 1, 16, 6],
  ['온도 T', 0.05, 1, 0.2, 0.05],
  (j, t) => {
    let p = mat((x, y) => (x >> 2) + 4 * (y >> 2)),
      V = seq(16, (i) => avg(base.filter((_, k) => p[k] === i))),
      w = soft(V.map((v) => (v * V[j - 1]) / t))
    return R(
      Math.max(...w),
      rows(w.slice(0, 8), '패치 '),
      '4 × 4 픽셀의 평균을 토큰으로 씁니다. 오른쪽은 선택한 패치가 각 조각에 주는 가중치입니다.',
      pair(
        base,
        p.map((i) => w[i] / Math.max(...w)),
        '상대 가중치',
        '원본',
        { mark: ((j - 1) >> 2) * 64 + ((j - 1) % 4) * 4 + 17 },
      ),
    )
  },
)
for (let id of [110, 165])
  add(
    id,
    id === 110 ? '그림과 가까운 설명은?' : '그림 단서가 답을 바꿀까?',
    id === 110 ? 'p = softmax(cos(v,t) / T)' : 'p = softmax(λv + (1−λ)q)',
    '원 후보 확률',
    ['사각형 혼합', 0, 1, 0.4, 0.05],
    id === 110 ? ['온도', 0.05, 1, 0.2, 0.05] : ['시각 비중 λ', 0, 1, 0.7, 0.05],
    (x, t) => {
      let a = blend(base, B, x),
        v = [cos(a, base), cos(a, B)],
        p = soft(v.map((z, i) => (id === 110 ? z / t : 5 * (t * z + (1 - t) * i))))
      return R(
        p[0],
        { 원: p[0], 사각형: p[1] },
        '두 도형의 픽셀을 예시 임베딩으로 씁니다. ' +
          (id === 165
            ? '질문에 담긴 사각형 선호와 시각 점수를 섞습니다.'
            : '설명과 그림 벡터를 정규화해 내적을 구합니다.'),
        pair(a, arg(p) ? B : base, '고른 후보', '혼합 그림'),
      )
    },
  )
for (let id of [111, 112, 113, 114, 115, 116])
  add(
    id,
    ...[
      ['점수가 낮은 상자를 숨기면?', 'score = P(obj) × P(class | obj)', '남은 상자 수'],
      ['제안 상자는 물체와 얼마나 겹칠까?', 'IoU = |A ∩ B| / |A ∪ B|', '상자 IoU'],
      ['얕은 층의 윤곽을 더하면?', 'p = (1−λ) Upsample(F) + λ S', '영역 IoU'],
      ['서로 닿은 두 물체를 어떻게 구별할까?', 'maskᵢ = ROIᵢ ∩ { pᵢ ≥ t }', '두 번째 물체 칸'],
      ['클릭 위치가 어떤 영역을 선택할까?', 'M = arg maxᵢ maskᵢ(x,y)', '선택 영역 넓이'],
      ['가장 밝은 위치가 관절이라면?', '(x̂,ŷ) = arg max H(x,y)', '추정 가로 좌표'],
    ][id - 111],
    id === 111 || id === 113 || id === 114 ? ['문턱', 0.1, 1, 0.55, 0.05] : pos,
    id === 113
      ? ['건너뛰기 비율', 0, 1, 0.5, 0.05]
      : id === 115 || id === 116
        ? ['세로 위치', 1, 14, 8]
        : ['두 번째 중심', 7, 13, 11],
    (x, y) => {
      let p = circ(5, 7, 3),
        q = circ(y, 9, 3),
        a = p.map((z, i) => Math.max(z, q[i] * 0.65)),
        u = a.map((z) => +(z > 0)),
        boxes = [box(5, 7), box(y, 9)],
        s = [0.9 * 0.95, 0.8 * 0.7],
        v,
        F,
        tab
      let iou = (a, b) => dot(a, b) / (sum(a) + sum(b) - dot(a, b))
      if (id === 111) {
        v = s.filter((z) => z >= x).length
        F = mat((i, j, k) =>
          Math.max(
            a[k] * 0.35,
            ...boxes.map((z, l) => +(z[k] && !box(l ? y : 5, l ? 9 : 7, 2)[k] && s[l] >= x)),
          ),
        )
        tab = { '후보 1': s[0], '후보 2': s[1] }
      }
      if (id === 112) {
        let z = box(x, 9)
        v = iou(z, boxes[1])
        F = blend(z, boxes[1], 0.5)
        tab = { 겹침: dot(z, boxes[1]), 합집합: sum(z) + sum(boxes[1]) - dot(z, boxes[1]) }
      }
      if (id === 113) {
        let h = blur(blur(u)),
          g = mat((i, j) => at(h, i - (i % 4) + 1, j - (j % 4) + 1))
        F = blend(g, u, y).map((z) => +(z >= x))
        v = iou(u, F)
        tab = { '정답 칸': sum(u), '예측 칸': sum(F), 겹침: dot(u, F) }
      }
      if (id === 114) {
        F = mat((i, j, k) => (q[k] * 0.8 >= x ? -1 : p[k] * 0.95 >= x ? 1 : 0))
        v = F.filter((z) => z < 0).length
        tab = { '개체 1': F.filter((z) => z > 0).length, '개체 2': v }
      }
      if (id === 115) {
        a = blend(base, B, 0.5)
        F = at(base, x, y) ? base : at(B, x, y) ? B : mat(() => 0)
        v = sum(F)
        tab = { 선택: v, 나머지: area - v }
      }
      if (id === 116) {
        a = mat(
          (i, j) =>
            +(
              Math.min(dist([i, j], [8, 9]), dist([i, j], [x, y])) < 1.6 ||
              dist([i, j], [8, 9]) + dist([i, j], [x, y]) < dist([8, 9], [x, y]) + 0.2
            ),
        )
        F = mat((i, j) => Math.exp(-(sq(i - x) + sq(j - y)) / 6))
        v = arg(F) % 16
        tab = { 가로: v, 세로: arg(F) >> 4 }
      }
      return R(
        v,
        tab,
        [
          '고정된 물체 확률과 분류 점수로 두 상자를 거릅니다.',
          '후보 상자와 두 번째 물체의 기준 상자를 겹칩니다. 가장 진한 부분이 교집합입니다.',
          '축소한 지도와 원본의 윤곽을 섞어 문턱을 적용합니다.',
          '두 영역의 예시 신뢰도는 0.95와 0.8입니다. 겹친 곳은 두 번째에 우선 배정합니다.',
          '원과 사각형이 겹치면 원을 먼저 고르는 두 후보 모형입니다.',
          '한 관절의 히트맵을 가우스 함수로 만들어 최대 위치를 읽습니다.',
        ][id - 111],
        pair(a, F, '판독 결과', '입력', id >= 115 ? { mark: 16 * y + x } : {}),
      )
    },
  )
add(
  117,
  '미리 배운 특징은 시작점에 어떤 차이를 줄까?',
  'w′ = w − η(w − w*)',
  '목표 오차',
  steps(15, 4),
  ['사전 가중치', -2, 3, 1.5, 0.1],
  (n, b) => {
    let y = 2 + (b - 2) * 0.8 ** n
    return R(
      sq(y - 2),
      { '사전 학습 후': sq(y - 2), '0에서 시작': 4 * 0.64 ** n },
      '목표 가중치 2, 학습률 0.2의 한 특성 모형입니다. 출발점이 목표에서 멀면 전이가 불리할 수 있습니다.',
    )
  },
)
add(
  118,
  '이미지를 섞을 때 정답도 섞어야 할까?',
  'x′ = λx₁ + (1−λ)x₂',
  '원 정답 비율',
  ['원 비중 λ', 0, 1, 0.6, 0.05],
  pos,
  (x, y) =>
    R(
      x,
      { 원: x, 사각형: 1 - x },
      '모든 픽셀과 정답 벡터에 같은 비율을 적용합니다. 두 모양이 겹치는 칸도 확인하세요.',
      pair(base, blend(box(y, 8), base, x), '혼합', '원'),
    ),
)
add(
  119,
  '같은 사진의 두 변형을 알아볼까?',
  'L = −ln softmax(sim / τ)₊',
  '대조 손실',
  pos,
  ['온도 τ', 0.1, 2, 0.5, 0.1],
  (x, t) => {
    let z = circ(x, 7),
      p = soft([z, B, box(2, 2)].map((q) => cos(base, q) / t))
    return R(
      -Math.log(p[0]),
      { '같은 원': p[0], '다른 모양 1': p[1], '다른 모양 2': p[2] },
      '픽셀 벡터에서 원을 이동한 예와 사각형 두 개를 비교합니다. 같은 원의 확률이 낮으면 손실이 큽니다.',
      pair(base, z, '이동 후', '원본'),
    )
  },
)
add(
  120,
  '가린 곳을 이웃만 보고 채울 수 있을까?',
  'L = meanₘ (x̂ − x)²',
  '가린 칸의 오차',
  ['가림 비율', 0.1, 0.9, 0.5, 0.05],
  ['배치 번호', 1, 20, 4],
  (a, b) => {
    let r = rng(77 * b),
      M = base.map(() => r() < a),
      A = base.map((v, i) => (M[i] ? 0.3 : v)),
      F = A
    for (let i = 0; i < 5; i++) {
      let z = blur(F)
      F = F.map((x, j) => (M[j] ? z[j] : x))
    }
    return R(
      avg(F.flatMap((v, i) => (M[i] ? [sq(v - base[i])] : []))),
      { '가린 칸': M.filter(Boolean).length, '보이는 칸': M.filter((v) => !v).length },
      '학습된 디코더 대신 이웃 평균을 다섯 번 사용합니다. 가렸던 칸에서만 원래 값과 비교합니다.',
      pair(A, F, '복원', '가림'),
    )
  },
)
add(
  121,
  '어떤 예시부터 정답을 물어볼까?',
  'H = −p ln p − (1−p) ln(1−p)',
  '최대 불확실성',
  ['경계 위치', 1, 9, 4.5, 0.1],
  ['기울기', 0.2, 3, 1, 0.2],
  (x, b) => {
    let p = seq(9, (i) => sig((i + 1 - x) * b)),
      h = p.map((z) => -z * Math.log(z) - (1 - z) * Math.log(1 - z))
    return R(
      Math.max(...h),
      rows(h, '표본 '),
      '예측이 0.5에 가장 가까운 ' + (arg(h) + 1) + '번의 정답을 먼저 요청합니다.',
      plot(
        '예측 확률과 질문할 표본',
        p.map((z, i) => [i + 1, z, i === arg(h) ? 3 : 0]),
        [p.map((z, i) => [i + 1, z])],
        ['표본', '확률'],
      ),
    )
  },
)
for (let id of [122, 123, 124])
  add(
    id,
    ...[
      ['어느 특징 지도가 점수를 높일까?', 'M = ReLU(Σ αₖ Aₖ)', '평균 활성'],
      ['그림 일부를 가리면 예측이 얼마나 달라질까?', 'β = (ZᵀWZ + λI)⁻¹ ZᵀWy', '가장 큰 계수'],
      ['작은 밝기 변화가 점수를 바꿀까?', 'x′ = clip(x + ε sign(∇L))', '변경 점수'],
    ][id - 122],
    id === 122
      ? ['특징 가중치', -1, 1, 0.5, 0.1]
      : id === 123
        ? ['국소 범위', 0.2, 2, 0.8, 0.1]
        : ['밝기 변화 ε', 0, 0.5, 0.1, 0.025],
    pos,
    (x, y) => {
      let q = box(y, 8),
        a = blend(base, q, 0.5),
        F,
        v,
        tab
      if (id === 122) {
        F = base.map((z, i) => Math.max(0, x * z + (0.5 - x) * q[i]))
        v = avg(F)
        tab = { '원 기울기 평균': x, '사각형 기울기 평균': 0.5 - x }
      }
      if (id === 123) {
        let j = mat((u, v) => +(u >= 8) + 2 * +(v >= 8)),
          Z = seq(16, (i) => [1, ...seq(4, (k) => +!!(i & (1 << k)))]),
          W = Z.map((s) => Math.exp(-(5 - sum(s)) / sq(x))),
          Y = Z.map((s) => sig(12 * avg(a.map((v, i) => v * s[1 + j[i]])) - 1)),
          A = seq(5, (l) => seq(5, (k) => sum(Z.map((s, i) => s[l] * W[i] * s[k])) + 0.001 * +(l === k))),
          B = solve(
            A,
            seq(5, (l) => sum(Z.map((s, i) => s[l] * W[i] * Y[i]))),
          ).slice(1)
        v = Math.max(...B)
        F = j.map((k) => B[k] / (v || 1))
        tab = rows(B, '영역 ')
      }
      if (id === 124) {
        let W = base.map((v, i) => v - 0.6 * q[i]),
          f = (z) => dot(z, W) / sum(base)
        F = a.map((v, i) => clamp(v - x * Math.sign(W[i])))
        v = f(F)
        tab = { '원래 점수': f(a), '변경 후': v }
      }
      return R(
        v,
        tab,
        [
          '두 특징 지도의 기울기 평균으로 가중합한 뒤 양수만 남깁니다.',
          '네 구역의 16가지 가림 조합에 국소 회귀를 맞춥니다. 지도는 최대 계수로 나눴습니다.',
          '가상의 16칸 너비 선형 채점기입니다. 손실을 점수의 음수로 두고 밝기 변화 전후를 비교합니다.',
        ][id - 122],
        pair(a, F),
      )
    },
  )
export { cos, mat, base, B, blend, circ, box, blur, diff, pair, mse, at }
