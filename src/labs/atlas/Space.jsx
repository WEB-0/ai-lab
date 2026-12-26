import { useLayoutEffect, useRef, useState } from 'react'
import { image, rgb, W, H } from './color'
import { clamp } from './math'
import { RotateCcw } from 'lucide-react'
const turn = [-0.61, 0.38]
function render(canvas, angle, s, p, mode) {
  const c = canvas.getContext('2d'),
    [a, t] = angle,
    ca = Math.cos(a),
    sa = Math.sin(a),
    ct = Math.cos(t),
    st = Math.sin(t)
  const project = ([r, g, b]) => {
    let x = r - 127.5,
      y = g - 127.5,
      z = b - 127.5,
      u = x * ca + z * sa,
      v = z * ca - x * sa
    if (mode) return [300 + x * 1.28, 198 - y * 1.28, z]
    return [300 + u, 201 - y * ct + v * st, y * st + v * ct]
  }
  c.setTransform(2, 0, 0, 2, 0, 0)
  c.clearRect(0, 0, 600, 410)
  function line(a, b, color, w = 1) {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    c.moveTo(a[0], a[1])
    c.lineTo(b[0], b[1])
    c.stroke()
  }
  function text(str, x, y, color = '#333', size = 15) {
    c.font = '600 ' + size + 'px Pretendard, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.lineWidth = 4
    c.strokeStyle = '#fafbf9'
    c.strokeText(str, x, y)
    c.fillText(str, x, y)
  }
  function circle([x, y], r, bg, border, width = 1) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = bg
    c.fill()
    if (border) {
      c.lineWidth = width
      c.strokeStyle = border
      c.stroke()
    }
  }
  for (let i = 0; i <= 10; i++) {
    let v = i * 25.5
    line(
      project([0, mode ? v : 0, mode ? 0 : v]),
      project([255, mode ? v : 0, mode ? 0 : v]),
      '#dce1dc',
      0.8,
    )
    line(project([v, 0, 0]), project([v, mode ? 255 : 0, mode ? 0 : 255]), '#dce1dc', 0.8)
  }
  for (let d = 0; d < (mode ? 2 : 3); d++) {
    for (let m = 0; m < (mode ? 4 : 8); m++)
      if (!(m & (1 << d))) {
        let q = [0, 1, 2].map((k) => (m & (1 << k) ? 255 : 0)),
          z = q.slice()
        z[d] = 255
        line(project(q), project(z), m ? '#a5afa7' : '#606a64', m ? 0.85 : 1.3)
      }
  }
  if (!mode) {
    c.fillStyle = '#353d3810'
    for (let i = 0; i < image.length; i += 3) {
      const [r, , b] = image[i],
        q = project([r, 0, b])
      c.fillRect(q[0] - 1, q[1] - 1, 2.5, 2.5)
    }
  }
  const pts = []
  for (let i = 0; i < image.length; i++) pts.push([...project(image[i]), image[i]])
  pts.sort((a, b) => a[2] - b[2])
  for (let z of pts) circle(z, 2.25, rgb(z[3]), '#10181060', 0.6)
  const o = project([0, 0, 0])
  text('0', o[0] - 12, o[1] + 12)
  for (let i = 0; i < (mode ? 2 : 3); i++) {
    const [x, y] = project([0, 1, 2].map((j) => (i === j ? 255 : 0)))
    text(
      ['빨강 R', '초록 G', '파랑 B'][i],
      clamp(x + (x < 300 ? -29 : 29), 38, 562),
      clamp(y + (y < 200 ? -13 : 14), 13, 397),
      '#464c47',
      16,
    )
  }
  const point = project(image[p]),
    j = s.L[p],
    cent = project(s.C[j])
  line(point, cent, 'white', 6)
  line(point, cent, '#d93316', 3)
  const used = []
  for (let i of [...s.C.keys()].sort((a, b) => +(a === j) - +(b === j))) {
    const z = s.C[i],
      [x, y] = project(z),
      active = i === j,
      r = active ? 12.5 : 10
    const gradient = c.createRadialGradient(x - r * 0.38, y - r * 0.38, 0, x, y, r)
    gradient.addColorStop(0, 'white')
    gradient.addColorStop(0.4, rgb(z))
    gradient.addColorStop(1, rgb(z.map((x) => 0.7 * x)))
    circle([x, y], r + 2.5, 'white', active ? '#dd3319' : '#353832', active ? 2.5 : 1.4)
    circle([x, y], r, gradient)
    let lx = x + (x < 300 ? -20 : 20),
      ly = y - 12
    for (let k = 0; k < 15 && used.some(([u, v]) => Math.hypot(lx - u, ly - v) < 18); k++) ly += 19
    if (ly < 400) {
      text(i + 1, lx, ly, active ? '#d63818' : '#282d29', 17)
      used.push([lx, ly])
    }
  }
  circle(point, 5.6, '#df3216', 'white', 2)
}
export function Space({ s, p }) {
  const ref = useRef(),
    anchor = useRef(),
    [angle, setAngle] = useState(turn),
    [mode, set] = useState(0)
  useLayoutEffect(() => {
    render(ref.current, angle, s, p, mode)
  }, [angle, s, p, mode])
  function rotate(a, b) {
    setAngle([a, clamp(b, -1.4, 1.4)])
  }
  return (
    <div className="km-space">
      <div className="km-head">
        <h2>픽셀이 모인 색 공간</h2>
        <div className="km-switch">
          {['3D', '2D'].map((m, i) => (
            <button key={m} aria-pressed={mode === i} onClick={() => set(i)}>
              {m}
            </button>
          ))}
          <button
            onClick={() => {
              setAngle(turn)
              set(0)
            }}
            aria-label="시점 초기화"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>
      <canvas
        aria-label="픽셀 RGB 색 공간. 드래그하거나 방향키로 회전"
        tabIndex={0}
        width="1200"
        height="820"
        ref={ref}
        style={{ touchAction: mode ? 'auto' : 'none', cursor: mode ? 'default' : 'grab' }}
        onPointerDown={(e) => {
          if (!mode) {
            e.currentTarget.setPointerCapture(e.pointerId)
            anchor.current = [e.clientX, e.clientY, ...angle]
          }
        }}
        onLostPointerCapture={() => (anchor.current = null)}
        onPointerMove={(e) => {
          if (!anchor.current || mode) return
          let [x, y, a, b] = anchor.current
          rotate(a + (e.clientX - x) * 0.009, b + (e.clientY - y) * 0.008)
        }}
        onKeyDown={(e) => {
          if (!mode && e.key.startsWith('Arrow')) {
            e.preventDefault()
            rotate(
              angle[0] + (e.key === 'ArrowRight' ? 0.12 : e.key === 'ArrowLeft' ? -0.12 : 0),
              angle[1] + (e.key === 'ArrowUp' ? -0.1 : e.key === 'ArrowDown' ? 0.1 : 0),
            )
          }
        }}
      />
      <div className="km-hint">
        <span>
          <i /> 선택한 픽셀
        </span>
        <span>◉ &nbsp;무리 중심</span>
        <span>{mode ? '파랑 축을 접은 모습' : '드래그로 회전'}</span>
      </div>
    </div>
  )
}
export function Picture({ s, p, select, title }) {
  const ref = useRef()
  useLayoutEffect(() => {
    let c = ref.current.getContext('2d'),
      pixels = c.createImageData(W, H)
    for (let i = 0; i < image.length; i++) {
      let a = s ? s.C[s.L[i]] : image[i]
      pixels.data[4 * i] = Math.round(a[0])
      pixels.data[4 * i + 1] = Math.round(a[1])
      pixels.data[4 * i + 2] = Math.round(a[2])
      pixels.data[4 * i + 3] = 255
    }
    c.putImageData(pixels, 0, 0)
  }, [s])
  function pick(e) {
    if (!select) return
    const r = e.currentTarget.getBoundingClientRect()
    select(
      Math.floor(clamp(((e.clientX - r.left) * W) / r.width, 0, W - 1)) +
        W * Math.floor(clamp(((e.clientY - r.top) * H) / r.height, 0, H - 1)),
    )
  }
  return (
    <div className="km-image">
      <canvas
        ref={ref}
        width={W}
        height={H}
        aria-label={title}
        tabIndex={select ? 0 : undefined}
        role={select ? 'button' : 'img'}
        onPointerDown={(e) => {
          if (select) {
            pick(e)
            e.currentTarget.setPointerCapture(e.pointerId)
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e)
        }}
        onKeyDown={(e) => {
          if (select && e.key.startsWith('Arrow')) {
            e.preventDefault()
            select(
              clamp(
                p + { ArrowUp: -W, ArrowDown: W, ArrowLeft: -1, ArrowRight: 1 }[e.key],
                0,
                image.length - 1,
              ),
            )
          }
        }}
      />
      {p != null && (
        <i
          style={{
            left: (((p % W) + 0.5) / W) * 100 + '%',
            top: ((((p / W) | 0) + 0.5) / H) * 100 + '%',
          }}
        />
      )}
    </div>
  )
}
