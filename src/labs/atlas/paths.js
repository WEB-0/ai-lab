import { add, seq, sum, arg, clamp, rows, rng, sample, R, plot, grid, net, steps } from './math.js'

// Orthogonal grid. Path cost is paid when entering a cell.
for (const id of [1, 2, 3])
  add(
    id,
    ...{
      1: [
        '같은 미로에서 어느 길을 먼저 살필까?',
        'BFS → FIFO     ·     DFS → LIFO',
        '확인한 칸',
        ['탐색 방식', 0, 1, 0],
      ],
      2: [
        '계단이 느리면 돌아가는 편이 빠를까?',
        'd(v) ← min { d(v), d(u) + w }',
        '도착 비용',
        ['계단 비용', 1, 10, 4],
      ],
      3: [
        '목표까지 남은 거리가 탐색량을 줄일까?',
        'f = g + λ ( |Δx| + |Δy| )',
        '확인한 칸',
        ['거리 가중치 λ', 0, 2, 1, 0.1],
      ],
    }[id],
    ['벽 위치', 1, 5, 3],
    (a, b) => {
      const W = 11,
        N = 77,
        walls = [12, 13, 16, 27, 38, 49, 71, 8, 30, 41, 52, 63, 74, 35, 36, 46, 54 + b],
        stairs = [5, 6, 7],
        seen = [],
        q = [0],
        ds = seq(N, () => Infinity),
        prev = []
      ds[0] = 0
      const f = (i) => ds[i] + (id === 3 ? a : 0) * (10 - (i % W) + 6 - Math.floor(i / W))
      while (q.length) {
        if (id !== 1) q.sort((i, j) => f(j) - f(i) || i - j)
        const i = id === 1 && !a ? q.shift() : q.pop()
        if (seen.includes(i)) continue
        seen.push(i)
        if (i === 76) break
        for (let j of [i + 1, i + W, i - 1, i - W]) {
          if (j < 0 || j >= N || Math.abs((i % W) - (j % W)) > 1 || walls.includes(j) || seen.includes(j))
            continue
          let d = ds[i] + (id !== 1 && stairs.includes(j) ? (id === 2 ? a : 4) : 1)
          if (d < ds[j] && (id !== 1 || !isFinite(ds[j]))) {
            prev[j] = i
            ds[j] = d
            q.push(j)
          }
        }
      }
      const path = []
      for (let j = 76; j != null; j = prev[j]) path.push(j)
      return R(
        id === 2 ? ds[76] : seen.length,
        { '방문한 칸': seen.length, '걸음 수': path.length - 1, 총비용: ds[76] },
        (id === 1
          ? a
            ? '깊이 우선은 한 갈래를 따라갑니다.'
            : '너비 우선은 같은 거리부터 봅니다.'
          : id === 3
            ? '계단 한 칸의 비용은 4입니다. λ가 1을 넘으면 남은 비용을 과대평가할 수 있습니다.'
            : '흰 선이 계단을 지날 때마다 설정한 비용을 냅니다.') +
          ' 왼쪽 위에서 오른쪽 아래까지 주황색 길을 따라가 보세요.',
        grid(
          '길 찾기',
          [
            seq(N, (i) =>
              walls.includes(i)
                ? -1
                : path.includes(i)
                  ? 2
                  : id !== 1 && stairs.includes(i)
                    ? 3
                    : seen.includes(i)
                      ? 1
                      : 0,
            ),
          ],
          W,
          ['검정은 벽, 청록은 탐색한 칸'],
          { maze: true, path, seen, stairs: id === 1 ? [] : stairs },
        ),
      )
    },
  )
add(
  4,
  '거꾸로 돌아가는 순간은 언제일까?',
  '|rᵢ − rⱼ| ≠ |cᵢ − cⱼ|',
  '놓인 퀸',
  ['탐색 단계', 0, 230, 10],
  ['체스판 한 변', 4, 8, 6],
  (t, n) => {
    const trace = [[]],
      board = []
    function visit() {
      if (board.length === n || trace.length > t) return true
      for (let x = 0; x < n; x++) {
        if (board.some((v, j) => x === v || Math.abs(x - v) === board.length - j)) continue
        board.push(x)
        trace.push(board.slice())
        if (visit()) return true
        board.pop()
        trace.push(board.slice())
      }
      return false
    }
    visit()
    const p = trace.at(-1),
      back = trace.filter((v, i) => i && trace[i - 1].length > v.length).length
    return R(
      p.length,
      { 놓기: trace.length - 1 - back, 되돌리기: back, '남은 행': n - p.length },
      p.length === n
        ? '모든 퀸을 서로 공격할 수 없게 놓았습니다.'
        : '위에서부터 한 행씩 열과 대각선을 피합니다. 다 막히면 직전 퀸을 꺼냅니다.',
      grid(
        '퀸 배치',
        [
          seq(n * n, (i) =>
            p[Math.floor(i / n)] === i % n ? 1 : ((Math.floor(i / n) + (i % n)) % 2) * 0.16,
          ),
        ],
        n,
        ['진한 칸이 퀸입니다.'],
      ),
    )
  },
)
add(
  5,
  '상대가 작은 점수를 고르면 무엇을 생략할까?',
  'V = maxᵢ minⱼ sᵢⱼ',
  '살펴본 끝점',
  ['오른쪽 첫 점수', 0, 10, 3],
  ['왼쪽 최저점', 1, 7, 4],
  (x, y) => {
    let skip = x <= y,
      b = Math.min(x, 6),
      v = Math.max(y, b)
    return R(
      skip ? 3 : 4,
      { '왼쪽 보장': y, '오른쪽 상한': skip ? x : b, '최선의 점수': v },
      skip
        ? '오른쪽은 이미 왼쪽보다 좋을 수 없습니다. 마지막 점수를 보지 않고 멈춥니다.'
        : '오른쪽의 첫 점수만으로 판단할 수 없어 다음 수도 확인합니다.',
      net(
        '최대 → 최소 → 점수',
        [
          [50, 12, '최대 ' + v, 1],
          [25, 48, '최소 ' + y],
          [75, 48, skip ? '≤ ' + x : '최소 ' + b],
          ...[y, 8, x, skip ? '?' : 6].map((z, i) => [13 + i * 25, 86, z]),
        ],
        [
          [0, 1],
          [0, 2],
          [1, 3],
          [1, 4],
          [2, 5],
          [2, 6, skip ? '생략' : '', skip ? -1 : 0],
        ],
      ),
    )
  },
)
add(
  6,
  '자주 이긴 수와 덜 가 본 수 중 무엇을 고를까?',
  'UCT = W / n + c √(ln N / n)',
  '최다 방문 수',
  ['모의 대국', 3, 60, 18],
  ['탐색 계수 c', 0, 3, 1.4, 0.1],
  (n, c) => {
    const r = rng(73),
      w = [0, 0, 0],
      p = [0, 0, 0]
    for (let i = 0; i < n; i++) {
      let j = i < 3 ? i : arg(p.map((v, j) => w[j] / v + c * Math.sqrt(Math.log(i) / v)))
      p[j]++
      w[j] += +(r() < [0.4, 0.75, 0.58][j])
    }
    return R(
      Math.max(...p),
      rows(p, '수 '),
      '첫 수 세 개만 펼칩니다. 모의 승률을 40%, 75%, 58%로 놓고 대국 결과를 부모로 올립니다. 가장 많이 선택한 수는 ' +
        (arg(p) + 1) +
        '번입니다.',
      net(
        '대국 수와 승리 수',
        [[50, 21, n + '회'], ...p.map((x, i) => [17 + 33 * i, 74, w[i] + '승', i === arg(p) ? 1 : 0])],
        p.map((x, i) => [0, i + 1, x + '회']),
      ),
    )
  },
)
const hill = (x) => 4 + 2 * Math.sin(x * 1.5) + 1.15 * Math.cos(2.5 * x) + 0.23 * x
const landscape = seq(121, (i) => [i / 10, hill(i / 10)])
for (let id = 7; id <= 10; id++)
  add(
    id,
    ...{
      7: ['가까운 봉우리에 멈추는 이유는?', 'x′ = arg max f(x ± Δ, x)'],
      8: ['언제 내리막길을 허용할까?', 'P = min(1, exp(Δf / T))'],
      9: ['두 부모의 특징을 합치면 더 좋아질까?', '자식 = (x₁ + x₂) / 2 + ε'],
      10: ['무리가 같은 봉우리로 모이는 까닭은?', 'v′ = 0.6v + r₁(p − x) + cr₂(g − x)'],
    }[id],
    '현재 최고 높이',
    steps(32, 6),
    {
      7: ['시작 위치', 0, 12, 7, 0.5],
      8: ['초기 온도', 0.1, 8, 2, 0.1],
      9: ['돌연변이 폭', 0, 5, 1.8, 0.2],
      10: ['공유 계수 c', 0, 2, 1.2, 0.1],
    }[id],
    (n, b) => {
      const r = rng(6),
        best = (a) => a[arg(a.map(hill))],
        V = seq(8, () => 0),
        bound = (x) => clamp(x, 0, 12)
      let X = id < 9 ? [id === 7 ? b : 2] : seq(8, () => r() * 12),
        P = X.slice(),
        path = []
      for (let i = 0; i <= n; i++) {
        let x = best(X)
        path.push([x, hill(x)])
        if (i === n) break
        if (id === 7) X = [best([x, bound(x - 0.2), bound(x + 0.2)])]
        if (id === 8) {
          let u = bound(x + (r() - 0.5) * 3)
          if (r() < Math.exp((hill(u) - hill(x)) / (b * 0.9 ** i))) X = [u]
        }
        if (id === 9) {
          X.sort((a, b) => hill(b) - hill(a))
          X = [
            x,
            ...seq(7, () =>
              bound((X[Math.floor(r() * 4)] + X[Math.floor(r() * 4)]) / 2 + (2 * r() - 1) * b),
            ),
          ]
        }
        if (id === 10) {
          let g = best(P)
          X = X.map((z, j) => {
            V[j] = 0.6 * V[j] + r() * (P[j] - z) + b * r() * (g - z)
            let m = bound(z + V[j])
            P[j] = best([m, P[j]])
            return m
          })
        }
      }
      let x = best(X)
      return R(
        hill(x),
        { '현재 위치': x, '현재 높이': hill(x), '지금까지 최고': Math.max(...path.map((p) => p[1])) },
        [
          '양쪽으로 0.2만큼 비교합니다. 시작 위치를 바꿔 봉우리를 비교하세요.',
          '온도는 매번 10%씩 낮아집니다. 높이가 잠시 낮아지는 단계도 찾아보세요.',
          '상위 네 후보에서 부모를 고르고 가장 좋은 후보는 그대로 남깁니다.',
          '여덟 입자가 자기 최고 위치와 무리의 최고 위치에 끌립니다.',
        ][id - 7],
        plot(
          '후보 위치와 탐색 경로',
          X.map((z) => [z, hill(z), 1]),
          [landscape, path],
          ['위치', '높이'],
        ),
      )
    },
  )
add(
  11,
  '짧은 길에 흔적이 더 많이 남을까?',
  'τ′ = (1 − ρ)τ + n / L',
  '짧은 길 선택률',
  steps(24, 6),
  ['증발률 ρ', 0, 1, 0.3, 0.05],
  (n, e) => {
    let t = [1, 1, 1],
      L = [4, 6, 9],
      r = rng()
    let weights = () => t.map((x, i) => x / L[i])
    for (let i = 0; i < n; i++) {
      let a = [0, 0, 0]
      for (let j = 0; j < 12; j++) a[sample(weights(), r)]++
      t = t.map((z, j) => z * (1 - e) + a[j] / L[j])
    }
    return R(
      weights()[0] / sum(weights()),
      rows(t, '경로 '),
      '길이가 4, 6, 9인 세 길입니다. 열두 마리가 흔적을 길이로 나눈 값에 비례해 길을 고릅니다. 막대는 남은 흔적입니다.',
      net(
        '경로별 선택 확률',
        [
          [10, 50, '출발'],
          [50, 12, '길 1'],
          [50, 50, '길 2'],
          [50, 88, '길 3'],
          [90, 50, '도착'],
        ],
        t.flatMap((v, i) => [
          [
            0,
            i + 1,
            Math.round((weights()[i] / sum(weights())) * 100) + '%',
            i === arg(weights()) ? 1 : 0,
          ],
          [i + 1, 4],
        ]),
      ),
    )
  },
)
for (const id of [12, 13, 14])
  add(
    id,
    ...[
      ['두 조건을 모두 충족할까?', '통과 = 폭 정상 ∧ 높이 정상', '통과 여부'],
      ['어떤 규칙이 먼저 작동할까?', '폭 초과 → 절삭, 높이 초과 → 연마', '필요한 공정 수'],
      ['기준 근처의 부품은 얼마나 적합할까?', 'μ = min (μ폭, μ높이)', '적합도'],
    ][id - 12],
    ['폭 (mm)', 17, 23, 21.3, 0.1],
    ['높이 (mm)', 8, 12, 10.4, 0.1],
    (x, y) => {
      let a = Math.abs(x - 20),
        b = Math.abs(y - 10),
        ok = a <= 1 && b <= 0.5,
        px = clamp(1 - a / 2),
        py = clamp(1 - b)
      let jobs = [
        a > 1 ? (x > 20 ? '절삭' : '폭 부족') : '',
        b > 0.5 ? (y > 10 ? '연마' : '높이 부족') : '',
      ].filter(Boolean)
      let v = id === 12 ? +ok : id === 13 ? jobs.length : Math.min(px, py)
      return R(
        v,
        id === 14
          ? { '폭 적합도': px, '높이 적합도': py, 종합: v }
          : { '폭 통과': +(a <= 1), '높이 통과': +(b <= 0.5), '동시 통과': +ok },
        id === 14
          ? '폭 20, 높이 10에서 멀어질수록 0까지 낮춥니다. 둘 중 작은 값으로 판단합니다.'
          : '허용 범위는 폭 19~21, 높이 9.5~10.5입니다. ' +
              (ok
                ? '통과했습니다.'
                : id === 13
                  ? jobs.join(' → ') + ' 순서로 확인합니다. 부족한 치수는 재제작합니다.'
                  : '둘 중 하나라도 범위를 벗어나면 통과할 수 없습니다.'),
        plot(
          '검사 위치와 허용 범위',
          [[x, y, 1]],
          [
            [
              [19, 9.5],
              [21, 9.5],
              [21, 10.5],
              [19, 10.5],
              [19, 9.5],
            ],
          ],
          ['폭', '높이'],
          { bounds: [17, 23, 8, 12] },
        ),
      )
    },
  )
