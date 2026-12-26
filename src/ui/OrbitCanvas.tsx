import { useRef, useState, useLayoutEffect, type RefObject } from 'react'
import { Focus, Minus, Plus } from 'lucide-react'
import type { Camera } from '../labs/descent/model.ts'
import './orbit.css'

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export type Pixel = [number, number]
export type Draw = CanvasRenderingContext2D
export const radians = Math.PI / 180
export function line(g: Draw, pts: Pixel[], color: string, width = 1, dash: number[] = []) {
  g.beginPath()
  pts.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v)))
  g.lineWidth = width
  g.strokeStyle = color
  g.setLineDash(dash)
  g.stroke()
  g.setLineDash([])
}
export function dot(g: Draw, [x, y]: Pixel, r: number, fill: string, stroke: string, border: number) {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fillStyle = fill
  g.fill()
  if (border) {
    g.strokeStyle = stroke
    g.lineWidth = border
    g.stroke()
  }
}
export function label(g: Draw, text: string, [x, y]: Pixel, size = 13, color = '#4c607c', back = true) {
  g.font = '550 ' + size + 'px Pretendard, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (back) {
    g.strokeStyle = '#ffffffed'
    g.lineWidth = 3.8
    g.strokeText(text, x, y)
  }
  g.fillStyle = color
  g.fillText(text, x, y)
}

export function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>) {
  const [size, resize] = useState([0, 0])
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      resize([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]),
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])

  return size
}

export function OrbitCanvas({
  canvasRef: ref,
  description,
  home,
  camera,
  setCamera,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>
  description: string
  home: Camera
  camera: Camera
  setCamera: (angles: Camera) => void
}) {
  const drag = useRef<{ x: number; y: number; initial: Camera } | undefined>(undefined)
  const turn = (yaw: number, pitch: number, zoom: number) =>
    setCamera([
      (Math.round(yaw * 10) / 10) % 360,
      clamp(Math.round(pitch * 10) / 10, 10, 86),
      clamp(Math.round(zoom * 100) / 100, 0.65, 1.75),
    ])
  const magnify = (delta: number) => turn(camera[0], camera[1], camera[2] + delta)
  return (
    <div className="surface-stage">
      <canvas
        ref={ref}
        tabIndex={0}
        role="application"
        aria-label={description}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, initial: camera }
          }
        }}
        onPointerMove={(e) => {
          const p = drag.current
          if (p) {
            turn(
              p.initial[0] + (e.clientX - p.x) * 0.5,
              p.initial[1] + (e.clientY - p.y) * 0.32,
              p.initial[2],
            )
          }
        }}
        onLostPointerCapture={() => {
          drag.current = undefined
        }}
        onDoubleClick={() => setCamera(home)}
        onKeyDown={(e) => {
          const [a, b, z] = camera
          switch (e.key) {
            case 'ArrowLeft':
              turn(a - 8, b, z)
              break
            case 'ArrowRight':
              turn(a + 8, b, z)
              break
            case 'ArrowUp':
              turn(a, b + 5, z)
              break
            case 'ArrowDown':
              turn(a, b - 5, z)
              break
            case '=':
            case '+':
              magnify(0.1)
              break
            case '-':
              magnify(-0.1)
              break
            case 'Home':
              setCamera(home)
              break
            default:
              return
          }
          e.preventDefault()
        }}
      />
      <div className="orbit-controls">
        <button
          aria-label="그래프 확대"
          title="확대"
          disabled={camera[2] >= 1.75}
          onClick={() => magnify(0.15)}
        >
          <Plus />
        </button>
        <button
          aria-label="그래프 축소"
          title="축소"
          disabled={camera[2] <= 0.65}
          onClick={() => magnify(-0.15)}
        >
          <Minus />
        </button>
        <button aria-label="시점 초기화" title="시점 초기화" onClick={() => setCamera(home)}>
          <Focus />
        </button>
      </div>
    </div>
  )
}
