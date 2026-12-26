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
  sig,
  soft,
  fmt,
  rows,
  rng,
  R,
  plot,
  solve,
} from './math.js'
import { preset, classify, evaluation, pilot } from '../knn/model.ts'
add(
  16,
  '곡선을 더 구부리면 얼마나 잘 맞을까?',
  'ŷ = b₀ + b₁x + … + bₖxᵏ',
  '훈련 평균제곱오차',
  ['차수 k', 1, 5, 2],
  ['마지막 시간 (분)', 28, 52, 42],
  (k, y) => {
    const data = [10, 15, 19, 24, 29, y],
      F = (x) => seq(k + 1, (j) => ((x - 3.5) / 3) ** j),
      X = data.map((_, i) => F(i + 1)),
      M = seq(k + 1, (i) => seq(k + 1, (j) => sum(X.map((r) => r[i] * r[j])))),
      b = solve(
        M,
        seq(k + 1, (i) => sum(X.map((r, j) => r[i] * data[j]))),
      ),
      pred = (x) => dot(b, F(x)),
      err = avg(data.map((v, i) => sq(v - pred(i + 1))))
    return R(
      err,
      { '실제 6개': y, '예측 6개': pred(6), '예측 7개': pred(7) },
      '출력 기록 여섯 건으로 최소제곱 곡선을 맞춥니다. 훈련 오차가 줄어도 범위 밖의 7개 예측은 크게 흔들릴 수 있습니다.',
      plot(
        '부품 수와 출력 시간',
        data.map((z, i) => [i + 1, z]),
        [seq(61, (i) => [1 + i / 10, pred(1 + i / 10)])],
        ['수량', '분'],
      ),
    )
  },
)
add(
  17,
  '어느 계수가 먼저 0이 될까?',
  'L₂   z / (1 + λ)    ·    L₁   sgn(z) max(0, |z| − λ)',
  '계수 절댓값 합',
  ['규제 λ', 0, 5, 1.5, 0.1],
  ['방법  0 릿지 · 1 라쏘', 0, 1, 1],
  (x, y) => {
    let z = [5, 2, -1, 0.4],
      b = z.map((v) => (y ? Math.sign(v) * Math.max(0, Math.abs(v) - x) : v / (1 + x)))
    return R(
      sum(b.map(Math.abs)),
      rows(b, '계수 '),
      '서로 직교하는 단위 특성의 원래 계수는 5, 2, −1, 0.4입니다. ' +
        (y ? '라쏘는 작은 계수를 없앨 수 있습니다.' : '릿지는 모든 계수를 같은 비율로 줄입니다.'),
    )
  },
)
add(
  18,
  '평균 주문 건수가 바뀌면 어떤 횟수가 흔할까?',
  'λ = exp(0.5 + βx)    ·    P(k) = e⁻λ λᵏ / k!',
  '기대 건수',
  ['홍보 횟수 x', 0, 8, 4],
  ['효과 β', -0.2, 0.3, 0.15, 0.05],
  (x, b) => {
    let l = Math.exp(0.5 + b * x),
      p = [Math.exp(-l)]
    while (p.length < 35) p.push((p.at(-1) * l) / p.length)
    return R(
      l,
      { '0건 확률': p[0], '1~4건': sum(p.slice(1, 5)), '5건 이상': 1 - sum(p.slice(0, 5)) },
      '횟수는 0 이상입니다. 홍보가 한 번 늘 때마다 평균 건수는 ' + fmt(Math.exp(b)) + '배가 됩니다.',
      plot(
        '횟수별 확률',
        p.map((v, i) => [i, v]),
        [p.map((v, i) => [i, v])],
        ['건수', '확률'],
      ),
    )
  },
)
const parts = preset('mixed').points,
  X = parts.map((p) => [(p.x - 200) / 10, (p.y - 100) / 10]),
  Y = parts.map((p) => +p.bad),
  A = ['폭 (mm)', 17.5, 22.5, 19.7, 0.1],
  B = ['높이 (mm)', 8.5, 11.5, 9.4, 0.1]
const XY = (q, fn, title = '정상 · 불량과 검사 위치') =>
  plot(
    title,
    [...X.map(([x, y], i) => [20 + x, 10 + y, Y[i]]), [q[0] + 20, q[1] + 10, 3]],
    [],
    ['폭', '높이'],
    {
      bounds: [17.5, 22.5, 8.5, 11.5],
      field: seq(40 * 26, (i) => fn([(i % 40) / 8 - 2.44, 1.5 - ((Math.floor(i / 40) + 0.5) * 3) / 26])),
    },
  )
const mean = (f, c) => avg(X.filter((_, i) => Y[i] === c).map(f))
const mus = [0, 1].map((c) => [0, 1].map((j) => mean((z) => z[j], c)))
const vars = mus.map((m, c) => m.map((u, j) => mean((z) => sq(z[j] - u), c)))
const cov = seq(2, (i) =>
  seq(2, (j) => avg(X.map((z, k) => (z[i] - mus[Y[k]][i]) * (z[j] - mus[Y[k]][j])))),
)
const lda = mus.map((m) => solve(cov, m))
let w = [0, 0, 0]
for (let t = 1; t <= 160; t++)
  X.forEach((z, i) => {
    const q = [...z, 1],
      y = Y[i] * 2 - 1,
      miss = y * dot(q, w) < 1
    w = w.map((v, j) => v + (0.03 / Math.sqrt(t)) * ((miss ? y * q[j] : 0) - (j === 2 ? 0 : 0.08 * v)))
  })
for (let id = 20; id <= 24; id++)
  add(
    id,
    ...[
      ['불량 확률은 어디에서 절반을 넘을까?', 'p = 1 / (1 + e⁻ᶻ)', '불량 확률'],
      ['세 등급의 확률을 어떻게 나눌까?', 'pᵢ = exp(zᵢ) / Σ exp(zⱼ)', '재검 확률'],
      ['두 측정값을 독립으로 가정하면?', 'P(c | x) ∝ P(c) p(폭 | c) p(높이 | c)', '불량 확률'],
      ['두 무리가 같은 모양이라면 어디서 나뉠까?', 'δ = xᵀΣ⁻¹μ − μᵀΣ⁻¹μ / 2 + ln π', '불량 판별점수 차'],
      ['경계까지 얼마나 떨어져 있을까?', 'd = (wᵀx + b) / ‖w‖', '부호 있는 거리'],
    ][id - 20],
    A,
    B,
    (a, b) => {
      let q = [a - 20, b - 10]
      function scores(z) {
        const s = 1.4 * z[0] - 0.8 * z[1] + 0.2
        if (id === 20) return [0, s]
        if (id === 21) return [-s, s, 0.8]
        if (id === 24) return [0, dot(w, [...z, 1]) / norm(w.slice(0, 2))]
        return mus.map(
          (m, c) =>
            Math.log((c ? 14 : 16) / 30) +
            (id === 22
              ? -0.5 * sum(z.map((v, j) => Math.log(vars[c][j]) + sq(v - m[j]) / vars[c][j]))
              : dot(lda[c], z) - dot(lda[c], m) / 2),
        )
      }
      const S = scores(q),
        p = soft(S),
        j = arg(S)
      return R(
        id === 21 ? p[2] : id <= 22 ? p[1] : S[1] - S[0],
        id >= 23
          ? { '정상 기준': S[0], '불량 기준': S[1] }
          : { 정상: p[0], 불량: p[1], ...(id === 21 ? { 재검: p[2] } : {}) },
        '마름모의 판정은 ' +
          ['정상', '불량', '재검'][j] +
          '입니다. ' +
          (id <= 21
            ? '예시 점수 z = 1.4(폭−20) − 0.8(높이−10) + 0.2 = ' +
              fmt(1.4 * q[0] - 0.8 * q[1] + 0.2) +
              (id === 21 ? '이며 세 점수는 −z, z, 0.8입니다.' : '입니다.')
            : [
                '각 등급에서 폭과 높이의 정규분포를 따로 맞춥니다.',
                '부품 30개의 등급별 평균과 공통 공분산을 사용합니다.',
                '선형 힌지 손실로 학습했습니다. 양수일 때 불량 쪽입니다.',
              ][id - 22]),
        XY(
          q,
          (z) => arg(scores(z)),
          id === 21 ? '청록 정상 · 주황 불량 · 보라 재검' : '청록 정상 · 주황 불량',
        ),
      )
    },
  )
const split = (idx, y, weights, features = [0, 1]) => {
  let min = Infinity,
    F
  for (let j of features)
    for (let z of X) {
      const groups = [idx.filter((i) => X[i][j] <= z[j]), idx.filter((i) => X[i][j] > z[j])]
      if (groups.some((a) => !a.length)) continue
      const u = groups.map((a) => sum(a.map((i) => weights[i] * y[i])) / sum(a.map((i) => weights[i])))
      const err = sum(groups.map((g, k) => sum(g.map((i) => weights[i] * sq(y[i] - u[k])))))
      if (err < min) {
        min = err
        F = (x) => u[+(x[j] > z[j])]
      }
    }
  return F || (() => avg(idx.map((i) => y[i])))
}
const ids = seq(30),
  ones = ids.map(() => 1)
for (let id = 26; id <= 30; id++)
  add(
    id,
    ...[
      ['무작위로 뽑은 나무들의 다수 의견은?', 'p = Σ vote / B', '불량 득표율'],
      ['틀린 부품에 가중치를 더 주면?', 'α = ½ ln((1−ε)/ε)    ·    w′ ∝ w exp(−αyh)', '오분류율'],
      ['남은 오차를 다음 나무가 어떻게 줄일까?', 'F′ = F + η h(y − F)', '평균제곱오차'],
      ['잎의 가중치 규제가 예측을 얼마나 줄일까?', 'w = −Σg / (Σh + λ)', '잎의 출력'],
      ['다수결과 학습한 가중치는 항상 같을까?', 'p = Σ wᵢ pᵢ', '불량 점수'],
    ][id - 26],
    id >= 29 ? A : ['나무 수', 1, 15, 5],
    id === 26
      ? A
      : id === 27
        ? ['강도 배율', 0.1, 1, 0.9, 0.1]
        : id === 28
          ? ['학습률 η', 0.1, 1, 0.4, 0.1]
          : id === 29
            ? ['규제 λ', 0, 10, 2]
            : ['방식 0 투표 · 1 결합', 0, 1, 1],
    (a, b) => {
      let r = rng(),
        q = [(id === 26 ? b : id >= 29 ? a : 19.7) - 20, -0.6],
        V = [],
        weights = ones.map(() => 1 / 30),
        f = () => (id === 28 ? avg(Y) : 0)
      if (id === 29) {
        const group = ids.filter((i) => X[i][0] <= 0 === q[0] <= 0),
          g = sum(group.map((i) => 0.5 - Y[i])),
          h = group.length
        return R(
          -g / (h + b),
          { '기울기 합': g, '곡률 합': h, 규제: b },
          '부스팅의 공통 원리인 한 잎의 출력을 계산합니다. 폭 20을 기준으로 나누고 제곱 손실의 시작값은 0.5입니다. 두 라이브러리 전체 구현은 생략합니다.',
          XY(q, (x) => +(x[0] > 0)),
        )
      }
      if (id === 30) {
        let models = [
            (x) => sig(1.4 * x[0] - 0.8 * x[1] + 0.2),
            (x) => +(x[0] > 0.1),
            (x) => +(x[1] < -0.4),
          ],
          g = (x) =>
            b
              ? sig(
                  dot(
                    models.map((m) => m(x)),
                    [3, 0.8, 0.5],
                  ) - 2,
                )
              : avg(models.map((m) => +(m(x) >= 0.5)))
        return R(
          g(q),
          rows(
            models.map((m) => m(q)),
            '모델 ',
          ),
          '높이 9.4에서 비교합니다. 결합 모형의 예시 가중치는 3, 0.8, 0.5이며 절편은 −2입니다.',
          XY(q, (x) => +(g(x) >= 0.5)),
        )
      }
      for (let t = 0; t < a; t++) {
        const old = f
        if (id === 26) {
          let stump = split(
            ids.map(() => Math.floor(r() * 30)),
            Y,
            ones,
            [+(r() > 0.5)],
          )
          f = (x) => old(x) + +(stump(x) >= 0.5) / a
          V.push(+(stump(q) >= 0.5))
        }
        if (id === 27) {
          let h = split(ids, Y, weights),
            pred = (x) => (h(x) >= 0.5 ? 1 : -1),
            err = sum(ids.map((i) => weights[i] * +(pred(X[i]) !== 2 * Y[i] - 1))),
            alpha = b * 0.5 * Math.log((1 - err) / Math.max(err, 1e-8))
          let W = weights.map((v, i) => v * Math.exp(-alpha * (2 * Y[i] - 1) * pred(X[i])))
          weights = W.map((v) => v / sum(W))
          f = (x) => old(x) + alpha * pred(x)
          V.push(err)
        }
        if (id === 28) {
          let h = split(
            ids,
            Y.map((y, i) => y - old(X[i])),
            ones,
          )
          f = (x) => old(x) + b * h(x)
          V.push(avg(X.map((z, i) => sq(f(z) - Y[i]))))
        }
      }
      let g = (z) => +(f(z) >= (id === 27 ? 0 : 0.5)),
        err = avg(X.map((z, i) => +(g(z) !== Y[i])))
      return R(
        id === 26 ? f(q) : id === 27 ? err : V.at(-1),
        rows(V.slice(-6), '나무 ', Math.max(1, a - 5)),
        [
          '높이 9.4에서 부품과 특성을 다시 뽑은 한 단계 나무들의 표를 셉니다. 1은 불량입니다.',
          '각 막대는 해당 나무의 가중 오류율입니다. 틀린 점에 더 큰 가중치를 부여합니다.',
          '막대는 나무를 더한 뒤 남은 평균제곱오차입니다.',
        ][id - 26],
        XY(q, g),
      )
    },
  )
add(
  31,
  '시험할 묶음을 바꾸면 점수가 같을까?',
  'CV = Σ accuracyᵢ / K',
  '평균 정확도 (%)',
  ['묶음 수 K', 2, 10, 5],
  ['이웃 수', 1, 9, 3, 2],
  (k, b) => {
    let a = seq(
      k,
      (j) =>
        avg(
          parts
            .filter((_, i) => i % k === j)
            .map(
              (p) =>
                +(
                  classify(
                    parts.filter((_, i) => i % k !== j),
                    p,
                    b,
                  ).prediction === p.bad
                ),
            ),
        ) * 100,
    )
    return R(
      avg(a),
      rows(a, '시험 묶음 '),
      '부품 30개를 순서대로 각 묶음에 번갈아 넣습니다. 한 묶음을 빼고 이웃을 찾은 뒤 그 묶음에서 채점합니다.',
    )
  },
)
add(
  32,
  '정확도가 95%인데 불량을 놓칠 수 있을까?',
  'TPR = TP / (TP + FN)     ·     FPR = FP / (FP + TN)',
  '정확도 (%)',
  ['불량 판정 문턱', 0, 1, 0.5, 0.05],
  ['이웃 수 K', 1, 5, 1, 2],
  (x, k) => {
    let s = evaluation.map((p) => classify(pilot, p, k).bad / k),
      rates = (t) => [s.slice(1).filter((p) => p >= t).length / 19, +(s[0] >= t)],
      [f, tp] = rates(x),
      fp = Math.round(f * 19)
    return R(
      (tp + 19 - fp) * 5,
      { '불량 검출 TP': tp, '놓친 불량 FN': 1 - tp, '잘못 거른 정상 FP': fp, '정상 통과 TN': 19 - fp },
      '문턱을 0.5로 두고 K를 1과 3으로 바꿔 보세요. 정상 19개와 불량 1개입니다. KNN 이웃 중 불량 비율이 문턱 이상이면 거릅니다. 불량 검출률은 ' +
        tp * 100 +
        '%, 정상 오경보율은 ' +
        fmt(f * 100) +
        '%입니다.',
      plot(
        'ROC 곡선과 현재 문턱',
        [[f, tp, 1]],
        [
          [[0, 0], ...seq(k + 1, (i) => rates((k - i) / k))],
          [
            [0, 0],
            [1, 1],
          ],
        ],
        ['오경보율', '검출률'],
      ),
    )
  },
)
add(
  33,
  '두 불량 부품 사이에 새 예시를 만들면?',
  'x′ = x + λ (xₙ − x)',
  '합성 부품의 폭',
  ['보간 λ', 0, 1, 0.4, 0.05],
  ['가까운 이웃 순위', 1, 4, 2],
  (a, b) => {
    const P = parts.filter((p) => p.bad).map((p) => [p.x / 10, p.y / 10]),
      p = P[0],
      q = P.slice(1).sort((x, y) => dist(p, x) - dist(p, y))[b - 1],
      z = q.map((v, i) => v * a + p[i] * (1 - a))
    return R(
      z[0],
      { 폭: z[0], 높이: z[1] },
      '훈련 자료에서 불량 부품 두 개를 골라 그 사이에 마름모를 만듭니다. 시험 자료에는 합성점을 넣지 않습니다.',
      plot('불량 표본과 합성 위치', [...P, [...z, 3]], [[p, q]], ['폭', '높이']),
    )
  },
)
add(
  34,
  '폭과 높이가 점수를 얼마나 바꿨을까?',
  'φ₁ = ½ [f(x,0) − f(0,0) + f(x,y) − f(0,y)]',
  '불량 점수',
  A,
  B,
  (a, b) => {
    let x = a - 20,
      y = b - 10,
      u = 2 * x + 0.5 * x * y,
      v = -y + 0.5 * x * y
    return R(
      5 + u + v,
      { 기준값: 5, '폭의 기여': u, '높이의 기여': v },
      '기준 부품은 20 × 10입니다. 편차를 x, y라 두면 f = 5 + 2x − y + xy입니다. 두 순서를 평균해 상호작용 xy를 반씩 배분합니다.',
    )
  },
)
