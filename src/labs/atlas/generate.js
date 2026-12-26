import {
  add,
  seq,
  sum,
  avg,
  dot,
  sq,
  arg,
  clamp,
  sig,
  rows,
  rng,
  R,
  plot,
  signal,
  steps,
} from './math.js'
import { cos, mat, base, B, blend, circ, box, blur, diff, pair, mse, at } from './vision.js'
const intensity = ['혼합 비율', 0, 1, 0.4, 0.05],
  seed = ['표본 번호', 1, 24, 3],
  noise = (n) => {
    let r = rng(413 * n)
    return mat(() => r() + r() + r() - 1.5)
  },
  basis = [base, B],
  decode = (z) => blend(base, B, clamp(z))
add(
  138,
  '보이는 칸과 숨은 칸을 번갈아 뽑으면?',
  'P(h=1 | v) = σ(Wᵀv + b)',
  '켜진 칸',
  ['깁스 반복', 1, 14, 4],
  ['연결 강도', 0, 5, 3, 0.25],
  (n, w) => {
    let v = base,
      r = rng(),
      h
    for (let i = 0; i < n; i++) {
      h = basis.map((x) => sig(0.08 * w * dot(x, v) - 3))
      let H = h.map((z) => +(r() < z))
      v = mat((x, y, i) => +(r() < sig(w * (H[0] * base[i] + H[1] * B[i]) - 2)))
    }
    return R(
      sum(v),
      rows(h, '은닉 확률 '),
      '원과 사각형에 반응하는 은닉 뉴런 둘을 둡니다. 가시층과 은닉층을 번갈아 표본 추출합니다.',
      pair(base, v, '표본'),
    )
  },
)
for (let id of [139, 140, 141])
  add(
    id,
    ...[
      ['작은 병목에 어떤 모양이 남을까?', 'z = E(x),    x̂ = D(z)', '복원 오차'],
      ['같은 평균에서 다른 그림이 나올까?', 'z = μ + σ ε', '잠재값 z'],
      ['가장 가까운 코드로 바꾸면?', 'k = arg min ‖z − eₖ‖²', '양자화 오차'],
    ][id - 139],
    id === 140 ? ['표준편차 σ', 0.05, 1, 0.4, 0.05] : intensity,
    id === 140 ? seed : id === 139 ? ['병목 한 변', 2, 12, 4] : ['코드 수', 2, 10, 4],
    (x, y) => {
      let A = decode(id === 140 ? 0.5 : x),
        F,
        z,
        V
      if (id === 139) {
        let key = (i, j) => Math.floor((i * y) / 16) + y * Math.floor((j * y) / 16),
          K = mat(key),
          Z = seq(y * y, (i) => avg(A.filter((_, j) => K[j] === i)))
        F = K.map((i) => Z[i])
        V = { '원본 차원': 256, '압축 차원': Z.length, '평균 오차': mse(A, F) }
      }
      if (id === 140) {
        let r = rng(y * 131),
          e = Math.sqrt(-2 * Math.log(r())) * Math.cos(6.283185 * r())
        z = 0.5 + x * e
        F = decode(z)
        V = { 평균: 0.5, '표준 잡음': e, 잠재값: z }
      }
      if (id === 141) {
        z = Math.round(x * (y - 1)) / (y - 1)
        F = decode(z)
        V = { '입력 코드': x, '선택 코드': z, '제곱 오차': sq(x - z) }
      }
      return R(
        id === 139 ? mse(A, F) : id === 140 ? z : sq(x - z),
        V,
        [
          '구역 평균으로 압축하고 다시 펼치는 고정 인코더와 디코더입니다.',
          '정규분포 표본을 뽑아 원과 사각형 비율로 해독합니다. 0~1 바깥은 끝 모양으로 고정합니다.',
          '사이 간격이 같은 코드북에서 가장 가까운 혼합 비율 하나로 표현합니다.',
        ][id - 139],
        pair(A, F, '해독 결과'),
      )
    },
  )
add(
  142,
  '생성자와 판별자가 번갈아 배우면?',
  'D(x) = σ(wx)    ·    Lɢ = −ln D(G)',
  '생성자 손실',
  steps(40, 10),
  ['학습률', 0.05, 1, 0.3, 0.05],
  (n, a) => {
    let w = 0,
      g = -1,
      h = [],
      k = []
    for (let t = 0; t <= n; t++) {
      h.push(sig(w))
      k.push(sig(w * g))
      if (t === n) break
      w += a * (1 - sig(w) - g * sig(w * g))
      g += a * w * (1 - sig(w * g))
    }
    return R(
      -Math.log(k.at(-1)),
      { '가짜 위치': g, '실제 판정': sig(w), '가짜 판정': sig(w * g) },
      '실제 표본 1개가 위치 1에 있습니다. 판별 점수를 높이려는 생성자와 두 점을 구별하려는 판별자를 번갈아 갱신합니다.',
      signal('진짜와 가짜에 준 확률', h, k),
    )
  },
)
add(
  143,
  '전체 모양과 세부 질감을 따로 바꾸면?',
  'y = s · (x − μ) / σ + b',
  '출력 밝기 편차',
  ['형태 코드', 0, 1, 0.3, 0.05],
  ['질감 크기', 0, 0.4, 0.16, 0.02],
  (x, b) => {
    let A = decode(x),
      z = noise(5),
      mu = avg(z),
      std = Math.sqrt(avg(z.map((t) => sq(t - mu)))),
      F = A.map((v, i) => clamp(0.15 + v * 0.7 + (b * (z[i] - mu)) / std))
    return R(
      Math.sqrt(avg(F.map((v) => sq(v - avg(F))))),
      { 평균: avg(F), '질감 크기': b },
      '초기 스타일 주입을 단순화했습니다. 낮은 해상도의 형태를 먼저 정하고 정규화한 질감에 크기를 곱합니다.',
      pair(A, F, '질감 추가'),
    )
  },
)
add(
  144,
  '점 사이를 늘리면 확률밀도는?',
  'y = ax + b   ·   p(y) = p(x) / |a|',
  '변환 후 최고 밀도',
  ['배율 a', 0.2, 3, 1.6, 0.1],
  ['이동 b', -3, 3, 1, 0.2],
  (a, b) => {
    let L = seq(81, (i) => [(i - 40) / 10, Math.exp(-sq((i - 40) / 10) / 2) / Math.sqrt(2 * Math.PI)])
    return R(
      L[40][1] / a,
      { '원래 높이': L[40][1], '변환 높이': L[40][1] / a, '역변환 기울기': 1 / a },
      '가역 아핀 변환 한 층입니다. 가로 폭이 늘어나는 만큼 높이가 낮아져 전체 확률이 보존됩니다.',
      plot('변환 전후의 밀도', [], [L, L.map(([x, p]) => [a * x + b, p / a])], ['좌표', '밀도']),
    )
  },
)
for (let id of [145, 146, 147])
  add(
    id,
    ...[
      ['잡음에서 윤곽을 언제 볼 수 있을까?', 'xₜ = √α x₀ + √(1−α) ε'],
      ['일정한 속도장으로 옮기면?', 'x(t) = x(0) + t [ x(1) − x(0) ]'],
      ['작은 공간에서 잡음을 빼면?', 'x̂ = D(√α z + √(1−α) ε)'],
    ][id - 145],
    '목표와 평균제곱차',
    ['복원 단계', 0, 20, 11],
    seed,
    (n, b) => {
      let t = n / 20,
        e = noise(b),
        A = id === 147 ? blur(base) : base
      let F = mat((x, y, i) => {
        let k = id === 147 ? x - (x % 2) + (y - (y % 2)) * 16 : i
        return id === 146 ? e[k] * (1 - t) + t * A[k] : A[k] * Math.sqrt(t) + Math.sqrt(1 - t) * e[k]
      })
      return R(
        mse(base, F),
        { '계산 차원': id === 147 ? 64 : 256, '단계 비율': t, 평균제곱차: mse(base, F) },
        '목표 원과 잡음을 미리 아는 경로 실험입니다. ' +
          (id === 146
            ? '직선 경로의 일정한 속도를 적분합니다.'
            : id === 147
              ? '8 × 8 잠재 격자를 2배로 펼칩니다.'
              : '같은 잡음을 유지하며 정방향 확산 표본을 역순으로 봅니다.') +
          ' 학습한 생성기의 출력은 아닙니다.',
        pair(e, F, '현재 단계', '시작 잡음'),
      )
    },
  )
for (let id of [148, 149, 150, 151, 152])
  add(
    id,
    ...[
      ['참조 질감을 얼마나 남길까?', 'L = (1−λ)L내용 + λL스타일'],
      ['확대 뒤 윤곽을 얼마나 복원할까?', 'y = U(x) + λ K ∗ U(x)'],
      ['입력과 짝이 맞는 결과를 만들까?', 'L = −ln D(x,G(x)) + λ ‖y−G(x)‖₁'],
      ['다시 원래 그림으로 돌아올까?', 'L = mean |F(G(x)) − x|'],
      ['조건 윤곽을 얼마나 강하게 따를까?', 'h′ = h + λ C(edge)'],
    ][id - 148],
    id === 150 ? '결합 손실' : id === 151 ? '순환 오차' : '원본과 평균제곱차',
    intensity,
    ['기준 위치', 4, 12, 7],
    (a, x) => {
      let Q = circ(x, 7),
        A = Q,
        F,
        L,
        desc
      if (id === 148) {
        let z = mat((i, j) => +(i % 3 === j % 3))
        F = blend(Q, z, a)
        L = { '내용 차이': mse(F, Q), '스타일 차이': sq(avg(F.map(sq)) - avg(z.map(sq))) }
        desc =
          '줄무늬 참조와 픽셀을 섞은 후보입니다. 한 특성의 그람 통계인 제곱 평균으로 스타일 차이를 잽니다.'
      }
      if (id === 149) {
        let lowRes = blur(Q)
        A = mat((i, j) => at(lowRes, i - (i % 2), j - (j % 2)))
        let g = blur(A)
        F = A.map((v, i) => clamp(v + a * (v - g[i])))
        L = { '확대 오차': mse(Q, A), '보정 오차': mse(Q, F) }
        desc = '저해상도 표본을 확대하고 고정된 선명화 필터로 잔차를 보정합니다.'
      }
      if (id === 150) {
        A = diff(Q).map(Math.abs)
        F = blend(B, Q, a)
        let d = sig(3 * cos(A, diff(F).map(Math.abs)) - 1.5)
        L = { '판별 손실': -Math.log(d), '짝 오차': avg(F.map((v, i) => Math.abs(v - Q[i]))) }
        desc = '입력 윤곽과 후보의 윤곽이 닮을수록 높은 예시 판별 점수를 줍니다. λ는 1입니다.'
      }
      if (id === 151) {
        A = Q.map((z) => 1 - z)
        F = blend(A, Q, a)
        L = { '순환 차이': avg(F.map((v, i) => Math.abs(v - Q[i]))) }
        desc = '첫 변환은 명암 반전입니다. 두 번째 변환으로 얼마나 복구되는지 원본과 비교합니다.'
      }
      if (id === 152) {
        A = diff(Q).map(Math.abs)
        F = blend(blur(B), A, a)
        L = { '조건 일치도': cos(A, F), '기본 모양 일치도': cos(B, F) }
        desc = '고정한 기본 특징에 윤곽 조건을 섞습니다. 기본 특징은 혼합 비율이 커질수록 줄어듭니다.'
      }
      return R(
        id === 150 ? sum(Object.values(L)) : id === 151 ? Object.values(L)[0] : mse(Q, F),
        L,
        desc,
        pair(A, F, '결과', id === 151 ? '반전된 그림' : '입력'),
      )
    },
  )
for (let id of [153, 154])
  add(
    id,
    id === 153 ? '지난 표본이 다음 파형에 어떤 영향을 줄까?' : '지속 시간을 늘리면 파형은 어떻게 될까?',
    id === 153 ? 'yₜ = tanh(xₜ + w yₜ₋₁ − 0.4 yₜ₋₄)' : 'T = Σ dᵢ',
    '출력 제곱 평균',
    id === 153 ? ['피드백 w', 0, 2, 0.8, 0.1] : ['첫 음소 길이', 8, 60, 28, 2],
    ['진동 주기', 4, 16, 9],
    (a, b) => {
      let H = [],
        X = seq(80, (i) => Math.sin((2 * Math.PI * i) / b))
      X.forEach((v, i) =>
        H.push(
          id === 153
            ? Math.tanh(v + a * (H[i - 1] || 0) - 0.4 * (H[i - 4] || 0))
            : i < a
              ? v * 0.6
              : Math.sin((3 * Math.PI * (i - a)) / b),
        ),
      )
      return R(
        avg(H.map(sq)),
        { 최솟값: Math.min(...H), 최댓값: Math.max(...H), '표본 수': H.length },
        id === 153
          ? '과거 1칸과 4칸을 참조하는 인과적 필터를 단순화했습니다.'
          : '두 가상 음소의 길이를 조절하는 정렬 예입니다. 파형을 그리는 실험이며 음성을 합성하지 않습니다.',
        signal('가상 음향 신호', H),
      )
    },
  )
for (let id of [155, 156])
  add(
    id,
    id === 155 ? '앞 물체가 뒤의 빛을 얼마나 가릴까?' : '작은 타원들이 어떻게 합쳐질까?',
    id === 155 ? 'C = Σ Tᵢ (1−exp(−σᵢδᵢ)) cᵢ' : 'α = exp(−½ dᵀΣ⁻¹d)',
    '중앙 픽셀 밝기',
    ['시점 이동', -5, 5, 1, 0.25],
    id === 155 ? ['밀도', 0, 4, 1.2, 0.1] : ['가로 폭', 0.5, 5, 2, 0.25],
    (x, b) => {
      let render = (t) =>
        mat((i, j) => {
          let T = 1,
            C = 0
          for (let k = 0; k < 3; k++) {
            let u = i - 6 - 2 * k + t / (k + 1),
              v = j - 7 + (k % 2) * 3,
              alpha =
                id === 155
                  ? 1 - Math.exp(-b * +(u * u + v * v < 13))
                  : Math.exp(-0.5 * (sq(u / b) + sq(v / 2.4)))
            C += T * alpha * [0.5, 1, 0.7][k]
            T *= 1 - alpha
          }
          return C
        })
      let F = render(x)
      return R(
        F[136],
        { '기준 밝기': render(0)[136], '현재 밝기': F[136], '화면 평균': avg(F) },
        '세 깊이의 ' +
          (id === 155 ? '밀도 표본' : '가우시안 타원') +
          '을 앞에서부터 합성합니다. 가까운 물체가 시점 이동에 더 크게 움직입니다.',
        pair(render(0), F, '새 시점', '기준 시점', { mark: 136 }),
      )
    },
  )
