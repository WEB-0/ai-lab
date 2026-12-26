import { seq, rng, clamp } from './math.js'
export const W = 120,
  H = 80
export const rgb = (z) => 'rgb(' + z.map(Math.round).join(',') + ')'
export const delta = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
// The scene is a numerical RGB data set. No images or fonts need to be downloaded.
export function scene() {
  const r = rng(188)
  const tint = (A, f) => A.map((v) => v * f),
    mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t)
  const g = (x, y, a, b) => Math.exp(-((x / a) ** 2 + (y / b) ** 2))
  return seq(W * H, (i) => {
    let x = i % W,
      y = (i / W) | 0,
      grain = (r() + r() - 1) * 5
    let c =
      y < 52
        ? tint([213, 203, 182], 1.07 - x * 0.0016 + y * 0.0002 + 0.1 * g(x - 12, y - 12, 36, 32))
        : tint([156, 101, 62], 1 + 0.09 * Math.sin(0.7 * y) + 0.022 * Math.cos(x * 0.22 + y * 1.8))
    if (y >= 52) {
      if (x > 20 - (y - 54) * 0.9 && x < 96 + (y - 52) * 0.7 && y > 54 + Math.sin(0.07 * x) * 2)
        c = tint(
          [44, 64, 83],
          0.89 + 0.22 * Math.sin(0.3 * x + y * 0.35) + 0.09 * Math.sin(x * 0.9 + 0.1 * y),
        )
      c = tint(c, 1 - 0.66 * g(x - 74, y - 61, 39, 5) - 0.22 * g(x - 101, y - 58, 16, 3))
    }
    // Celadon bottle, layered with a small branch and two pieces of fruit.
    let u = x - 78
    if (y >= 9 && y < 61) {
      let w =
        y < 17
          ? 8.5
          : y < 31
            ? 8.5 + (9 * (1 - Math.cos(((y - 17) / 14) * Math.PI))) / 2
            : 17.5 - (y - 31) * 0.23
      if (y > 56) w *= Math.sqrt(1 - ((y - 56) / 5) ** 2)
      if (Math.abs(u) < w) {
        let a = u / w,
          light =
            0.94 -
            0.31 * a -
            0.4 * a * a +
            0.13 * Math.sin(Math.min(1, (31 - y) / 12) * Math.PI) -
            0.15 * g(y - 53, u, 9, 15)
        c = mix(
          tint([99, 144, 137], light),
          [239, 238, 215],
          0.66 * g(u + 8, y - 26, 4, 4) + 0.34 * g(a + 0.5, y - 36, 0.13, 13),
        )
        if (y === 10) c = tint(c, 0.79)
      }
    }
    if ((u / 8.7) ** 2 + ((y - 9) / 2.25) ** 2 <= 1)
      c = (u / 7.3) ** 2 + ((y - 9) / 1.4) ** 2 < 1 ? [53, 78, 73] : [134, 165, 145]
    for (let [X, Y, A, B] of [
      [32, 52, 15, 13],
      [53, 59, 14, 13],
      [39, 64, 11, 9],
    ]) {
      let a = (x - X) / A,
        b = (y - Y) / B,
        d = a * a + b * b
      if (d <= 1) {
        let q = Math.sqrt(1 - d),
          f = clamp(0.7 * q - 0.38 * a - 0.51 * b)
        c = mix([127, 39, 8], [255, 160, 23], f)
        c = mix(c, [255, 227, 159], 0.56 * g(a + 0.44, b + 0.49, 0.22, 0.14))
        c = tint(c, 1 - 0.28 * g(a + 0.1, b + 0.84, 0.26, 0.15))
        grain *= 1.75
      }
    }
    for (let [X, Y, theta, len, rad] of [
      [25, 38, 0.45, 11, 3.7],
      [36, 37, -0.72, 8, 3],
      [57, 44, -0.38, 10, 3.3],
      [48, 46, 0.6, 6, 2.1],
      [37, 54, 0.6, 5, 1.7],
    ]) {
      let a = (x - X) * Math.cos(theta) + (y - Y) * Math.sin(theta),
        b = -(x - X) * Math.sin(theta) + (y - Y) * Math.cos(theta)
      if (Math.abs(b) < rad * (1 - (a / len) ** 2))
        c = tint([67, 93, 41], 0.94 - 0.11 * b + 0.12 * Math.sin(a * 0.9))
    }
    return c.map((v) => clamp(Math.round(v + grain), 0, 255))
  })
}
export const image = scene()
export function train(P, k, seed) {
  const r = rng(seed * 79213),
    n = P.length
  let C = [P[Math.floor(n * r())]],
    nearest = P.map(() => Infinity)
  while (C.length < k) {
    let total = 0
    for (let i = 0; i < n; i++) {
      nearest[i] = Math.min(nearest[i], delta(P[i], C.at(-1)))
      total += nearest[i]
    }
    let q = r() * total,
      j = 0
    while (j < n - 1 && (q -= nearest[j]) > 0) j++
    C.push(P[j])
  }
  let steps = []
  for (let s = 0; s < 300; s++) {
    let bins = seq(k, () => [0, 0, 0]),
      counts = seq(k, () => 0),
      L = new Uint8Array(n),
      J = 0,
      changed = 0
    for (let i = 0; i < n; i++) {
      let d = Infinity,
        a = 0,
        z = P[i]
      for (let j = 0; j < k; j++) {
        let f = delta(z, C[j])
        if (f < d) {
          d = f
          a = j
        }
      }
      L[i] = a
      J += d
      counts[a]++
      for (let j = 0; j < 3; j++) bins[a][j] += z[j]
      if (s && a !== steps[s - 1].L[i]) changed++
    }
    let means = bins.map((a, j) => a.map((z, l) => (counts[j] ? z / counts[j] : C[j][l])))
    steps.push({ C, L, J: J / n, counts, changed, means, bins })
    if (s && !changed) break
    C = means
  }
  return steps
}
