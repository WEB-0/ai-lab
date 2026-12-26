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
  low,
  clamp,
  soft,
  fmt,
  rows,
  rng,
  R,
  plot,
  signal,
  grid,
  steps,
} from './math.js'

const P = seq(36, (i) => {
    let u = ((i % 18) * Math.PI) / 17
    return i < 18 ? [Math.cos(u), Math.sin(u)] : [1 - Math.cos(u), 0.46 - Math.sin(u)]
  }),
  I = seq(P.length),
  D = P.map((x) => P.map((y) => dist(x, y)))
function cluster(labels, note, v, metric = '무리 수', points = []) {
  const S = [...new Set(labels)].filter((z) => z >= 0)
  return R(
    v ?? S.length,
    {
      ...rows(
        S.slice(0, 5).map((k) => labels.filter((z) => z === k).length),
        '무리 ',
      ),
      미배정: labels.filter((x) => x < 0).length,
    },
    note,
    plot(
      '초승달 데이터 · ' + metric,
      [...P.map((x, i) => [...x, labels[i] === -1 ? -1 : S.indexOf(labels[i])]), ...points],
      [],
      ['가로', '세로'],
    ),
  )
}
add(
  36,
  '두 무리의 거리를 어떻게 정할까?',
  'd(A,B) = min, mean, max {dᵢⱼ}',
  '무리 수',
  ['남길 무리', 2, 8, 3],
  ['연결 0 최소 · 1 평균 · 2 최대', 0, 2, 1],
  (n, b) => {
    let g = I.map((i) => [i]),
      h
    while (g.length > n) {
      let a, z
      h = Infinity
      for (let i = 1; i < g.length; i++)
        for (let j = 0; j < i; j++) {
          const d = g[i].flatMap((k) => g[j].map((l) => D[k][l])),
            s = b === 0 ? Math.min(...d) : b === 1 ? avg(d) : Math.max(...d)
          if (s < h) {
            a = i
            z = j
            h = s
          }
        }
      g[z].push(...g.splice(a, 1)[0])
    }
    return cluster(
      I.map((i) => g.findIndex((a) => a.includes(i))),
      '가장 가까운 두 묶음을 합칩니다. 마지막으로 합친 거리는 ' + fmt(h) + '입니다.',
    )
  },
)
add(
  37,
  '띄엄띄엄 놓인 점은 어떻게 될까?',
  'Nε = { q | d(p,q) ≤ ε }',
  '잡음 점 수',
  ['반경 ε', 0.1, 0.8, 0.25, 0.025],
  ['최소 점 수', 2, 8, 3],
  (e, m) => {
    const ns = D.map((row) => I.filter((j) => row[j] <= e)),
      L = I.map(() => -1)
    let c = 0
    for (let i of I)
      if (L[i] < 0 && ns[i].length >= m) {
        let q = [i]
        while (q.length) {
          let j = q.pop()
          if (L[j] !== -1) continue
          L[j] = c
          if (ns[j].length >= m) q.push(...ns[j])
        }
        c++
      }
    return cluster(
      L,
      '자신을 포함한 이웃이 충분하면 주변으로 무리를 늘립니다. 현재 ' +
        c +
        '개 무리가 생겼습니다. 회색은 잡음입니다.',
      L.filter((x) => x < 0).length,
      '밀도 연결',
    )
  },
)
add(
  38,
  '점들이 어느 봉우리로 모일까?',
  'x′ = Σ K(d) xᵢ / Σ K(d)',
  '평균 이동량',
  steps(18, 6),
  ['대역폭', 0.1, 1, 0.4, 0.05],
  (n, b) => {
    let Z = P
    for (let i = 0; i < n; i++)
      Z = Z.map((x) => {
        let w = P.map((y) => Math.exp(-sq(dist(x, y) / b) / 2))
        return [0, 1].map(
          (j) =>
            dot(
              w,
              P.map((p) => p[j]),
            ) / sum(w),
        )
      })
    return R(
      avg(Z.map((z, i) => dist(z, P[i]))),
      rows(
        Z.slice(0, 6).map((z, i) => dist(z, P[i])),
        '점 ',
      ),
      '주변 점의 가중평균으로 이동합니다. 대역폭이 커질수록 멀리 있는 점의 영향도 커집니다.',
      plot(
        '시작점에서 이동한 위치',
        Z.map((z) => [...z, 1]),
        Z.map((z, i) => [P[i], z]),
      ),
    )
  },
)
add(
  39,
  '어느 무리에도 조금씩 속할 수 있을까?',
  'rᵢₖ ∝ πₖ exp(−dᵢₖ² / 2σ²)',
  '첫 점의 1번 소속 확률',
  steps(12, 3),
  ['공통 표준편차', 0.2, 1.5, 0.6, 0.1],
  (n, s) => {
    let M = [P[4], P[22]],
      p = [0.5, 0.5],
      r
    for (let k = 0; k <= n; k++) {
      r = P.map((x) => soft(M.map((m, i) => Math.log(p[i]) - sq(dist(m, x) / s) / 2))[0])
      if (k === n) break
      p = [avg(r), 1 - avg(r)]
      M = M.map((_, i) =>
        [0, 1].map((j) => sum(P.map((z, l) => z[j] * (i ? 1 - r[l] : r[l]))) / 36 / p[i]),
      )
    }
    return R(
      r[0],
      { '혼합 비율 1': p[0], '혼합 비율 2': p[1], '첫 점 소속 1': r[0], '첫 점 소속 2': 1 - r[0] },
      '표준편차를 고정하고 확률과 중심을 번갈아 계산합니다. 마름모가 중심입니다.',
      plot('두 정규분포의 소속', [...P.map((z, i) => [...z, +(r[i] < 0.5)]), ...M.map((z) => [...z, 3])]),
    )
  },
)
add(
  40,
  '거리 대신 연결을 이용하면 휘어진 무리도 나뉠까?',
  'L = D − W   ·   Lv₂ = λ₂ v₂',
  '라플라시안 에너지',
  ['연결 폭', 0.08, 0.8, 0.18, 0.02],
  ['반복 횟수', 1, 80, 60],
  (s, t) => {
    let W = D.map((a) => a.map((d) => Math.exp(-sq(d / s) / 2))),
      d = W.map(sum),
      v = P.map((z) => z[1] - 0.2),
      rate = 0.9 / Math.max(...d)
    for (let i = 0; i < t; i++) {
      let u = v.map((x, j) => x - rate * (d[j] * x - dot(W[j], v)))
      v = u.map((x) => x - avg(u))
      v = v.map((x) => x / (norm(v) || 1))
    }
    return cluster(
      v.map((z) => +(z < 0)),
      '그래프 라플라시안의 두 번째 고유벡터를 반복법으로 근사하고 부호로 나눕니다.',
      sum(v.map((x, i) => x * (d[i] * x - dot(W[i], v)))),
      '부호 분할',
    )
  },
)
add(
  41,
  '이웃 뉴런도 움직이면 줄이 어떻게 휘어질까?',
  'w′ = w + η h (x − w)',
  '평균 최근접 거리',
  steps(50, 20),
  ['이웃 범위', 0.2, 4, 1.2, 0.2],
  (n, s) => {
    let W = seq(9, (i) => [i * 0.35 - 0.9, 0.2])
    for (let i = 0; i < n; i++) {
      let x = P[(13 * i) % 36],
        j = low(W.map((z) => dist(x, z)))
      W = W.map((z, l) => z.map((v, k) => v + 0.5 * Math.exp(-sq((j - l) / s) / 2) * (x[k] - v)))
    }
    return R(
      avg(P.map((z) => Math.min(...W.map((x) => dist(z, x))))),
      rows(
        W.map((x) => P.filter((z) => W[low(W.map((w) => dist(w, z)))] === x).length),
        '뉴런 ',
      ),
      '가장 가까운 뉴런과 그 양옆을 함께 당깁니다. 선은 아홉 뉴런의 순서입니다.',
      plot('1차원 지도와 원자료', [...P, ...W.map((z) => [...z, 1])], [W]),
    )
  },
)
add(
  42,
  '어느 방향에서 가장 넓게 퍼질까?',
  'Var(Xu) = uᵀΣu',
  '투영 분산',
  ['축 각도 (°)', -90, 90, 30, 5],
  ['세로 잡음', 0, 2, 0.6, 0.1],
  (a, b) => {
    let Q = seq(17, (i) => [(i - 8) / 3, (i - 8) / 5 + b * Math.sin((i - 8) * 4)]),
      u = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)],
      V = Q.map((p) => u.map((x) => dot(p, u) * x)),
      v = avg(Q.map((p) => sq(dot(p, u))))
    return R(
      v,
      { '남긴 분산': v, '잃은 분산': avg(Q.map((z, i) => sq(dist(z, V[i])))) },
      '현재 축에 수직으로 내린 점을 봅니다. 투영 분산이 가장 큰 방향이 첫 주성분입니다.',
      plot(
        '자료와 축 위의 그림자',
        [...Q, ...V.map((z) => [...z, 1])],
        [[u.map((v) => -3 * v), u.map((v) => 3 * v)], ...Q.map((p, i) => [p, V[i]])],
      ),
    )
  },
)
for (let id of [43, 44])
  add(
    id,
    id === 43 ? '특잇값을 몇 개 남겨야 할까?' : '양수 조각만 더해 그림을 복원할까?',
    id === 43 ? 'Aₖ = Σ σᵢ uᵢ vᵢᵀ' : 'A ≈ WH,    W ≥ 0, H ≥ 0',
    '평균제곱오차',
    ['성분 수', 1, 6, 2],
    id === 43 ? ['대각선 세기', 0, 1, 0.4, 0.1] : ['반복 횟수', 1, 40, 12],
    (k, b) => {
      let n = 10,
        J = seq(n),
        A = J.map((i) =>
          J.map((j) =>
            clamp(
              (i === j ? (id === 43 ? b : 0.4) : 0) +
                0.65 * +(i > 1 && i < 8 && j > 1 && j < 8) +
                0.35 * +(j < 4 && i > 4),
            ),
          ),
        ),
        F = A.map((r) => r.map(() => 0)),
        r = rng(),
        stats = []
      if (id === 43) {
        for (let l = 0; l < k; l++) {
          let v = J.map(r),
            B = A.map((a, i) => a.map((x, j) => x - F[i][j]))
          for (let t = 0; t < 36; t++) {
            let u = B.map((a) => dot(a, v)),
              z = J.map((j) =>
                dot(
                  u,
                  B.map((a) => a[j]),
                ),
              )
            v = z.map((x) => x / (norm(z) || 1))
          }
          let u = B.map((a) => dot(a, v))
          stats.push(norm(u))
          F = F.map((a, i) => a.map((x, j) => x + u[i] * v[j]))
        }
      } else {
        let W = J.map(() => seq(k, r)),
          H = J.map(() => seq(k, r)),
          fit = () => W.map((w) => H.map((h) => dot(w, h)))
        for (let t = 0; t < b; t++) {
          F = fit()
          W = W.map((w, i) =>
            w.map(
              (x, l) =>
                (x *
                  dot(
                    A[i],
                    H.map((h) => h[l]),
                  )) /
                (dot(
                  F[i],
                  H.map((h) => h[l]),
                ) +
                  1e-9),
            ),
          )
          F = fit()
          H = H.map((h, j) =>
            h.map(
              (x, l) =>
                (x * sum(J.map((i) => A[i][j] * W[i][l]))) /
                (sum(J.map((i) => F[i][j] * W[i][l])) + 1e-9),
            ),
          )
        }
        F = fit()
        stats = seq(k, (l) => sum(W.map((w) => w[l])) * sum(H.map((h) => h[l])))
      }
      return R(
        sq(dist(A.flat(), F.flat())) / 100,
        rows(stats, id === 43 ? '특잇값 ' : '기여량 '),
        id === 43
          ? '큰 특잇값부터 누적합니다. 반복법으로 각 방향을 근사합니다.'
          : '두 행렬을 곱셈 갱신으로 번갈아 고칩니다. 성분마다 더한 총 밝기를 비교하세요.',
        grid('10 × 10 복원', [A.flat(), F.flat()], 10, ['입력', '복원']),
      )
    },
  )
add(
  45,
  '어떤 회전에서 독립 신호가 나타날까?',
  'κ = E[z⁴] / E[z²]² − 3',
  '절대 초과첨도',
  ['분리 각도 (°)', 0, 90, 20, 2],
  ['혼합 각도 (°)', 0, 90, 42, 2],
  (a, b) => {
    let x = seq(80, (i) => Math.SQRT2 * Math.sin((i * Math.PI) / 10)),
      y = seq(80, (i) => (i % 4 < 2 ? 1 : -1)),
      mix = (d) =>
        x.map((z, i) => z * Math.cos((d * Math.PI) / 180) + y[i] * Math.sin((d * Math.PI) / 180)),
      u = mix(b - a),
      k = avg(u.map((z) => z ** 4)) / sq(avg(u.map(sq))) - 3
    return R(
      Math.abs(k),
      { 초과첨도: k, '원 신호와 내적 평균': dot(x, u) / 80 },
      '분산 1인 두 신호를 회전해 섞었습니다. 비정규성의 한 지표를 비교합니다. 청록은 혼합, 주황은 복원입니다.',
      signal('혼합 신호와 역회전', mix(b), u),
    )
  },
)
add(
  46,
  '가까운 이웃을 유지하려면 점을 어디로 옮길까?',
  'qᵢⱼ ∝ 1 / (1 + dᵢⱼ²)',
  '이웃 보존율',
  steps(40, 16),
  ['힘 0 t-SNE · 1 UMAP', 0, 1, 0],
  (n, b) => {
    let r = rng(),
      Z = P.map(() => [r(), r()]),
      w = D.map((a, i) => a.map((d, j) => (i === j ? 0 : Math.exp(-sq(d / 0.34))))),
      s = sum(w.flat())
    for (let t = 0; t < n; t++) {
      let q = Z.map((z, i) => Z.map((p, j) => (i === j ? 0 : 1 / (1 + sq(dist(z, p)))))),
        m = sum(q.flat())
      Z = Z.map((z, i) =>
        z.map(
          (x, k) =>
            x -
            sum(
              I.map(
                (j) =>
                  (x - Z[j][k]) *
                  (b
                    ? (0.12 * (w[i][j] - q[i][j])) / (1.01 - q[i][j])
                    : 38 * (w[i][j] / s - q[i][j] / m) * q[i][j]),
              ),
            ),
        ),
      )
    }
    let near = (X, i) =>
        I.filter((j) => j !== i)
          .sort((a, b) => dist(X[i], X[a]) - dist(X[i], X[b]))
          .slice(0, 3),
      v = I.map((i) => near(P, i).filter((j) => near(Z, i).includes(j)).length)
    return R(
      avg(v) / 3,
      rows(v.slice(0, 6), '점 '),
      '두 방법의 힘을 비교하는 축소 실험입니다. 공통 가우스 유사도에서 정규화된 확률 또는 점 쌍별 교차엔트로피를 씁니다. 원래 이웃 세 개가 얼마나 남았는지 셉니다.',
      plot(
        '재배치한 이웃',
        Z.map((z, i) => [...z, +(i >= 18)]),
      ),
    )
  },
)
for (let id of [47, 48, 49])
  add(
    id,
    ...[
      ['몇 번 자르면 혼자 남을까?', 's = 2^(−E[h] / c(n))', '이상 점수'],
      ['주변보다 얼마나 드문 위치일까?', 'LOF = mean (lrdⱼ / lrdᵢ)', '국소 이상치 요인'],
      ['경계 밖으로 나가는 순간은?', 'f = Σ αᵢ K(xᵢ, x) − ρ', '경계 점수'],
    ][id - 47],
    ['검사 위치', -2, 3, 2, 0.1],
    id === 47 ? ['나무 수', 1, 40, 12] : id === 48 ? ['이웃 수', 2, 9, 5] : ['커널 폭', 0.2, 2, 0.6, 0.1],
    (x, b) => {
      let q = [x, 0.4],
        Q = [...P, q],
        tab,
        v
      if (id === 47) {
        let r = rng(),
          H = seq(b, () => {
            let a = Q,
              n = 0
            while (a.length > 1 && n < 60) {
              let j = +(r() > 0.5),
                s = a.map((p) => p[j]),
                z = Math.min(...s) + (Math.max(...s) - Math.min(...s)) * r()
              if (Math.max(...s) === Math.min(...s)) continue
              a = a.filter((p) => p[j] <= z === q[j] <= z)
              n++
            }
            return n
          })
        v = 2 ** (-avg(H) / (2 * sum(seq(36, (i) => 1 / (i + 1))) - 72 / 37))
        tab = rows(H.slice(0, 6), '깊이 ')
      }
      if (id === 48) {
        let N = Q.map((p) =>
            Q.filter((z) => z !== p)
              .sort((a, c) => dist(p, a) - dist(p, c))
              .slice(0, b),
          ),
          L = Q.map(
            (p, i) => 1 / avg(N[i].map((z) => Math.max(dist(z, N[Q.indexOf(z)].at(-1)), dist(p, z)))),
          ),
          M = N.at(-1).map((z) => L[Q.indexOf(z)])
        v = avg(M) / L.at(-1)
        tab = { '검사점 밀도': L.at(-1), '이웃 평균 밀도': avg(M) }
      }
      if (id === 49) {
        let K = D.map((a) => a.map((d) => Math.exp(-sq(d / b) / 2))),
          u = I.map(() => 1 / 36),
          C = 1 / 7.2
        for (let t = 0; t < 180; t++) {
          const g = K.map((a) => dot(a, u)),
            i = arg(g.map((v, i) => (u[i] > 1e-6 ? v : -1))),
            j = low(g.map((v, i) => (u[i] < C ? v : 2))),
            s = clamp((g[i] - g[j]) / (2 - 2 * K[i][j] + 1e-9), 0, Math.min(u[i], C - u[j]))
          u[i] -= s
          u[j] += s
        }
        let rho = avg(K.map((a) => dot(a, u)).filter((_, i) => u[i] > 1e-5 && u[i] < C - 1e-5)),
          d = dot(
            u,
            P.map((z) => Math.exp(-sq(dist(q, z) / b) / 2)),
          )
        v = d - rho
        tab = { '유사도 합': d, '경계 ρ': rho }
      }
      return R(
        v,
        tab,
        [
          '무작위 축에서 잘라 빨리 고립될수록 점수가 커집니다.',
          '1보다 훨씬 크면 주변보다 드문 점입니다.',
          'ν = 0.2로 이중 문제를 근사합니다. 0 아래가 경계 밖입니다.',
        ][id - 47],
        plot('검사할 마름모와 비교 집단', [...P, [...q, 3]]),
      )
    },
  )
