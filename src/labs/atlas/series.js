import {
  add,
  seq,
  sum,
  avg,
  dot,
  sq,
  norm,
  arg,
  low,
  soft,
  rows,
  rng,
  sample,
  R,
  plot,
  signal,
  grid,
  net,
  steps,
  solve,
} from './math.js'

const books = ['로봇', '코딩', '우주', '별자리']
const library = [
  [5, 4, 0, 1],
  [3, 4, 1, 2],
  [1, 1, 5, 4],
  [2, 0, 4, 5],
]
add(
  50,
  '로봇 책을 빌리면 코딩 책도 빌릴까?',
  'lift(A → B) = P(B | A) / P(B)',
  '향상도',
  ['함께 대출', 0, 10, 6],
  ['코딩만 대출', 0, 10, 3],
  (n, m) =>
    R(
      ((n / 10) * 20) / (n + m || 1),
      { 지지도: n / 20, 신뢰도: n / 10, '코딩 대출률': (n + m) / 20 },
      '20명 중 10명이 로봇 책을 빌렸습니다. 두 책을 함께 빌린 비율이 지지도입니다. ' +
        (n + m
          ? '향상도 1은 전체와 같은 비율입니다.'
          : '코딩 대출이 없어 향상도는 정의되지 않습니다. 그래프에서는 0으로 표시합니다.'),
    ),
)
add(
  51,
  '나와 취향이 비슷한 독자는 누구일까?',
  'r̂ = Σ sim(u,v) rᵥ / Σ sim(u,v)',
  '별자리 예상 평점',
  ['로봇 평점', 1, 5, 4],
  ['우주 평점', 1, 5, 2],
  (x, y) => {
    let q = [x, y],
      w = library.map(([a, , b]) => dot(q, [a, b]) / norm(q) / norm([a, b]))
    return R(
      dot(w, [1, 2, 4, 5]) / sum(w),
      rows(w, '독자 '),
      '로봇과 우주 평점의 코사인 유사도로 별자리 평점 1, 2, 4, 5에 가중치를 줍니다.',
      plot('독자별 취향', [...library.map((a) => [a[0], a[2]]), [x, y, 3]], [], ['로봇', '우주']),
    )
  },
)
add(
  52,
  '빈 평점 칸을 어떻게 채울까?',
  'R̂ᵤᵢ = pᵤᵀ qᵢ',
  '첫 독자의 우주 평점',
  steps(40, 10),
  ['잠재 차원', 1, 4, 2],
  (n, k) => {
    let r = rng(),
      P = seq(4, () => seq(k, r)),
      Q = seq(4, () => seq(k, r))
    for (let t = 0; t < n; t++)
      library.forEach((a, i) =>
        a.forEach((v, j) => {
          if (!v) return
          let e = v - dot(P[i], Q[j])
          P[i].forEach((x, l) => {
            P[i][l] += 0.04 * e * Q[j][l]
            Q[j][l] += 0.04 * e * x
          })
        }),
      )
    let z = P.flatMap((p) => Q.map((q) => dot(p, q)))
    return R(
      z[2],
      Object.fromEntries(books.map((s, i) => [s, z[i]])),
      '0은 평점이 없는 칸입니다. 관측된 평점만 사용해 독자 벡터와 책 벡터를 함께 고칩니다.',
      grid('독자 × 도서', [library.flat().map((z) => z / 5), z.map((x) => x / 5)], 4, [
        '관측값',
        '예측값',
      ]),
    )
  },
)
const links = [
    [0, 1],
    [0, 2],
    [1, 2],
    [3, 4],
    [4, 5],
    [3, 5],
    [2, 3],
  ],
  adj = seq(6, (i) => links.filter((e) => e.includes(i)).map((e) => e[0] + e[1] - i))
const graph = (v, k = 0) =>
  net(
    '여섯 권의 책과 연결',
    [
      [12, 50],
      [33, 15],
      [33, 85],
      [67, 15],
      [67, 85],
      [88, 50],
    ].map((p, i) => [...p, String.fromCharCode(65 + i) + ' ' + +v[i].toFixed(2), i === k ? 1 : 0]),
    links,
  )
const graphRows = (v) => Object.fromEntries(v.map((x, i) => [String.fromCharCode(65 + i), x]))
add(
  53,
  '다른 책에서 많이 연결되면 순위가 오를까?',
  'π′ᵢ = (1−d) / N + d Σ πⱼ / deg(j)',
  'C의 방문 확률',
  steps(24, 5),
  ['이동 확률 d', 0, 1, 0.85, 0.05],
  (n, d) => {
    let v = adj.map(() => 1 / 6)
    for (let t = 0; t < n; t++)
      v = adj.map((a) => (1 - d) / 6 + d * sum(a.map((i) => v[i] / adj[i].length)))
    return R(
      v[2],
      graphRows(v),
      '모든 연결을 양방향으로 보고 1−d의 확률로 아무 책으로 이동합니다. 확률을 모두 더하면 1입니다.',
      graph(v, 2),
    )
  },
)
add(
  54,
  '연결을 하나 더 만들면 무리가 달라질까?',
  'Q = Σ [ eᶜ / m − (dᶜ / 2m)² ]',
  '모듈성',
  ['옮겨 볼 횟수', 0, 18, 6],
  ['추가 연결', 0, 3, 1],
  (n, b) => {
    let E = links.concat(
        [
          [1, 4],
          [0, 5],
          [0, 3],
        ].slice(0, b),
      ),
      V = seq(6),
      Q = (p) =>
        sum(
          [...new Set(p)].map(
            (j) =>
              E.filter(([a, c]) => p[a] === j && p[c] === j).length / E.length -
              sq(E.flat().filter((i) => p[i] === j).length / 2 / E.length),
          ),
        )
    for (let i = 0; i < n; i++) {
      let z = i % 6,
        C = [
          V,
          ...E.filter((e) => e.includes(z)).map((e) =>
            V.map((v, j) => (j === z ? V[e[0] + e[1] - z] : v)),
          ),
        ]
      V = C[arg(C.map(Q))]
    }
    let G = graph(V.map((v) => v + 1))
    G.edges = E
    return R(
      Q(V),
      graphRows(V.map((v) => v + 1)),
      '루뱅의 첫 단계입니다. A부터 한 권씩 옮겨 모듈성이 커질 때만 무리 번호를 바꿉니다. 현재 ' +
        new Set(V).size +
        '개 무리입니다.',
      G,
    )
  },
)
add(
  55,
  '성공을 더 관측하면 추정은 어떻게 달라질까?',
  'E[p | x] = (α + x) / (α + β + n)',
  '사후 평균',
  ['성공 (10회 중)', 0, 10, 7],
  ['사전 강도 α = β', 1, 15, 2],
  (x, a) => {
    let f = (a, b) => {
      let y = seq(51, (i) => (i / 50) ** (a - 1) * (1 - i / 50) ** (b - 1))
      return y.map((v, i) => [i / 50, (v * 50) / sum(y)])
    }
    return R(
      (x + a) / (10 + 2 * a),
      { '사전 평균': 0.5, '관측 비율': x / 10, '사후 평균': (x + a) / (10 + 2 * a) },
      '청록은 관측 전, 주황은 관측 후의 베타 분포입니다. 사전 강도가 크면 새 관측에 덜 흔들립니다.',
      plot('성공 확률의 분포', [], [f(a, a), f(a + x, a + 10 - x)], ['확률', '밀도']),
    )
  },
)
add(
  56,
  '땅이 젖었다면 비가 왔을 확률은?',
  'P(R | W) = P(W | R) P(R) / P(W)',
  '비의 사후 확률',
  ['비 올 확률', 0.05, 0.95, 0.3, 0.05],
  ['비 없이 젖을 확률', 0, 1, 0.2, 0.05],
  (p, b) => {
    let x = 0.9 * p,
      y = b * (1 - p)
    return R(
      x / (x + y),
      { '비와 젖음': x, '비 없이 젖음': y, 젖음: x + y },
      '비가 오면 90%의 확률로 땅이 젖습니다. 젖은 경우만 모아 그중 비가 왔던 비율을 계산합니다.',
      net(
        '조건부 확률',
        [
          [18, 23, '비'],
          [18, 77, '맑음'],
          [80, 50, '젖음', 1],
        ],
        [
          [0, 2, '0.9'],
          [1, 2, b],
        ],
      ),
    )
  },
)
add(
  57,
  '오늘의 날씨가 며칠 뒤까지 영향을 줄까?',
  'p′ = 0.2(1−p) + qp',
  '비 올 확률',
  ['지난 날', 0, 20, 4],
  ['비가 이어질 확률 q', 0, 1, 0.75, 0.05],
  (n, q) => {
    let p = 1
    for (let i = 0; i < n; i++) p = 0.2 * (1 - p) + q * p
    return R(
      p,
      { 맑음: 1 - p, 비: p, '장기 비율': 0.2 / (1.2 - q) },
      '오늘은 비가 옵니다. 맑은 날 다음에 비가 올 확률은 20%입니다. 먼 미래의 값이 장기 비율에 가까워지는지 살펴보세요.',
    )
  },
)
add(
  58,
  '낮은 확률의 위치도 방문해야 할까?',
  'A = min(1, π(x′) / π(x))',
  '표본 평균',
  ['걸음 수', 10, 400, 150, 10],
  ['제안 폭', 0.2, 6, 2, 0.2],
  (n, w) => {
    let f = (x) => Math.exp(-sq(x - 2) / 2) + 0.6 * Math.exp(-sq(x + 2) / 2),
      r = rng(),
      x = -2,
      H = [],
      hits = 0
    for (let i = 0; i < n; i++) {
      let z = x + (2 * r() - 1) * w
      if (r() < f(z) / f(x)) {
        x = z
        hits++
      }
      H.push(x)
    }
    return R(
      avg(H),
      {
        수락률: hits / n,
        '왼쪽 비율': H.filter((x) => x < 0).length / n,
        '오른쪽 비율': H.filter((x) => x >= 0).length / n,
      },
      '−2와 2에 봉우리가 있는 분포를 탐색합니다. 제안을 거절해도 현재 위치를 다시 표본에 넣습니다.',
      signal('메트로폴리스 표본', H),
    )
  },
)
add(
  59,
  '센서 기록 뒤에 숨은 상태는?',
  'δₜ(j) = bⱼ(oₜ) maxᵢ δₜ₋₁(i) aᵢⱼ',
  '최적 경로 확률',
  ['관측 길이', 1, 10, 6],
  ['상태 유지 확률', 0.1, 0.95, 0.8, 0.05],
  (n, p) => {
    let o = [0, 0, 1, 0, 1, 1, 1, 0, 0, 1].slice(0, n),
      V = [0.5, 0.5],
      paths = [[], []]
    o.forEach((x, i) => {
      let from = [0, 1].map((j) => arg(V.map((v, k) => v * (i ? (k === j ? p : 1 - p) : 1))))
      V = from.map((k, j) => V[k] * (i ? (k === j ? p : 1 - p) : 1) * (x === j ? 0.8 : 0.2))
      paths = from.map((k, j) => [...paths[k], j])
    })
    let z = paths[arg(V)]
    return R(
      Math.max(...V),
      { '끝이 한산': V[0], '끝이 혼잡': V[1] },
      '센서가 맞을 확률은 80%입니다. 1은 혼잡입니다. 청록은 관측, 주황은 가장 가능성 높은 상태열입니다.',
      signal('관측과 비터비 경로', o, z),
    )
  },
)
for (let id of [60, 61])
  add(
    id,
    id === 60 ? '센서를 얼마나 믿어야 할까?' : '어떤 위치의 입자를 더 남길까?',
    id === 60 ? 'K = P / (P + R)   ·   x′ = x + K(z − x)' : 'wᵢ ∝ exp(−(z − xᵢ)² / 2R)',
    '추정 위치',
    ['관측 시점', 1, 15, 8],
    ['센서 분산 R', 0.1, 6, 2, 0.1],
    (n, b) => {
      let r = rng(),
        v = 0,
        p = 1,
        X = seq(100, () => 0),
        z = seq(n, (i) => i + 1 + Math.sin(7.7 * i + 1) * 2.3),
        h = z.map((y) => {
          v += 0.8
          p += 0.3
          let k = p / (p + b)
          v += k * (y - v)
          p *= 1 - k
          X = X.map((x) => x + 0.8 + 2 * r() - 1)
          let w = soft(X.map((x) => -sq(x - y) / 2 / b))
          X = X.map(() => X[sample(w, r)])
          return id === 60 ? v : avg(X)
        })
      return R(
        h.at(-1),
        { '실제 위치': n, 센서: z.at(-1), 추정: h.at(-1) },
        '매번 0.8만큼 전진한다고 가정합니다. 청록은 센서, 주황은 보정 위치, 보라는 실제 위치입니다. ' +
          (id === 61 ? '입자 100개를 복원 추출합니다.' : '관측 분산이 크면 측정값을 덜 반영합니다.'),
        signal(
          '센서와 추적 결과',
          z,
          h,
          seq(n, (i) => i + 1),
        ),
      )
    },
  )
add(
  62,
  '다음 측정은 어디서 할까?',
  'UCB(x) = μ(x) + β σ(x)',
  '다음 위치',
  ['탐색 보너스 β', 0, 4, 1, 0.1],
  ['커널 길이', 0.3, 3, 1, 0.1],
  (b, h) => {
    let X = [1, 4, 8],
      y = [0.4, 1.1, 0.8],
      K = (a, b) => Math.exp(-sq((a - b) / h) / 2),
      M = X.map((x) => X.map((z) => K(x, z))),
      S = seq(51, (i) => {
        let k = X.map((z) => K(i / 5, z)),
          w = solve(M, k),
          m = dot(y, w),
          s = Math.sqrt(Math.max(0, 1 - dot(w, k)))
        return [i / 5, m, s, m + b * s]
      }),
      z = S[arg(S.map((p) => (X.includes(p[0]) ? -Infinity : p[3])))]
    return R(
      z[0],
      { '예측 평균': z[1], 표준편차: z[2], 상한: z[3] },
      '세 측정점으로 가우시안 과정의 평균을 계산합니다. 주황색 상한이 가장 높은 미측정 후보를 선택합니다.',
      plot(
        '예측 평균과 신뢰 상한',
        [...X.map((x, i) => [x, y[i]]), [z[0], z[3], 3]],
        [1, 3].map((j) => S.map((p) => [p[0], p[j]])),
      ),
    )
  },
)
for (let id of [63, 64, 65])
  add(
    id,
    ...[
      ['최근 판매량을 얼마나 반영할까?', 'ŷ = ℓ + h b + s'],
      ['전날의 증가량이 이어진다면?', 'Δyₜ = φ Δyₜ₋₁ + εₜ'],
      ['행사가 있는 날은 얼마나 더 팔릴까?', 'y = g(t) + s(t) + h(t)'],
    ][id - 63],
    '예측 판매량',
    ['예측 일수', 1, 10, 4],
    id === 63
      ? ['평활 계수 α', 0.1, 1, 0.4, 0.1]
      : id === 64
        ? ['자기회귀 φ', -0.9, 0.9, 0.5, 0.1]
        : ['행사 효과', 0, 20, 8],
    (n, a) => {
      let season = [-4, 1, 3, 0],
        y = seq(16, (i) => 22 + i + season[i % 4] + Math.round(2 * Math.sin(2 * i))),
        l = 22,
        b = 1,
        s = season.slice()
      for (let i = 0; i < 16; i++) {
        let old = l
        l = a * (y[i] - s[i % 4]) + (1 - a) * (l + b)
        b = 0.2 * (l - old) + 0.8 * b
        s[i % 4] = 0.3 * (y[i] - l) + 0.7 * s[i % 4]
      }
      let h = seq(n, (i) =>
        id === 63
          ? l + b * (i + 1) + s[i % 4]
          : id === 64
            ? y[15] + (y[15] - y[14]) * sum(seq(i + 1, (j) => a ** (j + 1)))
            : 38 + i + season[i % 4] + (i === 3 ? a : 0),
      )
      return R(
        h.at(-1),
        rows(h.slice(-6), '예측 +', Math.max(1, n - 5)),
        [
          '4일 주기 가법 홀트–윈터스입니다. 추세와 계절의 계수는 0.2, 0.3으로 고정합니다.',
          'ARIMA(1,1,0) 예시입니다. 마지막 차분에 φ를 반복해서 곱합니다.',
          'Prophet의 가법 구조를 실험합니다. 고정 추세와 4일 주기에 나흘 뒤 행사 효과를 더합니다.',
        ][id - 63],
        plot(
          '매점 판매 기록과 예측',
          [],
          [y.map((v, i) => [i + 1, v]), [y[15], ...h].map((v, i) => [16 + i, v])],
          ['날짜', '개수'],
        ),
      )
    },
  )
add(
  66,
  '다른 속도의 신호를 어떻게 맞출까?',
  'Dᵢⱼ = |xᵢ − yⱼ| + min(D↖, D↑, D←)',
  '누적 거리',
  ['두 번째 길이', 5, 20, 13],
  ['시간 이동', -3, 3, 1],
  (n, b) => {
    let x = seq(10, (i) => Math.sin(0.7 * i)),
      y = seq(n, (i) => Math.sin((7 * (i - b)) / n)),
      M = [seq(n + 1, (j) => (j ? Infinity : 0))]
    x.forEach((v, i) => {
      let a = [Infinity]
      y.forEach((z, j) => a.push(Math.abs(v - z) + Math.min(a[j], M[i][j], M[i][j + 1])))
      M.push(a)
    })
    let i = 10,
      j = n,
      L = []
    while (i && j) {
      L.push([
        [i, x[i - 1]],
        [j, y[j - 1] + 3],
      ])
      let k = low([M[i - 1][j - 1], M[i - 1][j], M[i][j - 1]])
      if (k !== 2) i--
      if (k !== 1) j--
    }
    return R(
      M[10][n],
      { '대응 쌍': L.length, '평균 거리': M[10][n] / L.length },
      '최소 누적 거리의 경로를 거꾸로 따라 선으로 연결합니다. 보기 쉽게 위 신호만 3만큼 올려 그렸습니다.',
      plot(
        '두 파형 사이의 대응',
        [],
        [x.map((v, i) => [i + 1, v]), y.map((v, i) => [i + 1, v + 3]), ...L],
      ),
    )
  },
)
for (let id of [80, 81, 82, 83])
  add(
    id,
    ...[
      ['직전 책으로 돌아갈 확률을 바꾸면?', 'P(v | t,u) ∝ α(t,v)', 'C 방문 비율'],
      ['옆 책의 점수가 몇 단계까지 퍼질까?', 'H′ = D⁻¹ᐟ² (A + I) D⁻¹ᐟ² H', 'F 특징'],
      ['비슷한 이웃의 정보를 더 반영할까?', 'α = softmax(LeakyReLU(hⱼ − hᵢ))', 'C 특징'],
      ['연결 강도가 메시지를 얼마나 바꿀까?', 'h′ = tanh(h + Σ w m)', 'D 특징'],
    ][id - 80],
    id === 80 ? ['이동 횟수', 1, 60, 18] : steps(10, 3),
    id === 80
      ? ['복귀 계수 p', 0.1, 4, 1, 0.1]
      : id === 83
        ? ['다리 가중치', 0, 2, 0.5, 0.1]
        : ['A의 특징', 0, 8, 4, 0.5],
    (n, a) => {
      let H = [a, 1, 0, 0, 0, 0],
        k = [2, 5, 2, 3][id - 80]
      if (id === 80) {
        let r = rng(),
          i = 0,
          prev = -1
        H = adj.map(() => 0)
        for (let t = 0; t < n; t++) {
          let z =
            adj[i][
              sample(
                adj[i].map((j) => (j === prev ? 1 / a : 1)),
                r,
              )
            ]
          prev = i
          i = z
          H[i] += 1 / n
        }
      } else
        for (let t = 0; t < n; t++)
          H = adj.map((z, i) => {
            let N = z.concat(i),
              v = N.map((j) => H[j])
            if (id === 81) return sum(N.map((j) => H[j] / Math.sqrt(N.length * (adj[j].length + 1))))
            if (id === 82) return dot(v, soft(v.map((x) => Math.max(x - H[i], 0.2 * (x - H[i])))))
            return Math.tanh(H[i] + sum(z.map((j) => H[j] * (i + j === 5 ? a : 0.4))))
          })
      return R(
        H[k],
        graphRows(H),
        [
          'A에서 출발한 편향 산책입니다. q는 1로 고정해 p = 1이면 균등 산책입니다. 임베딩 학습 전의 방문 빈도를 봅니다.',
          '자기 연결을 넣고 차수로 정규화합니다. 가중 행렬은 1입니다.',
          '자기 자신과 이웃의 특징 차이에 따라 주의 가중치를 정합니다.',
          'C와 D 사이만 가중치를 조절하고 다른 연결은 0.4로 둡니다.',
        ][id - 80],
        graph(H, k),
      )
    },
  )
