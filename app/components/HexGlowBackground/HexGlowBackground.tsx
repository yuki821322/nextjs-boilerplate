'use client'

import { useEffect, useRef } from 'react'

type Config = {
  baseAlpha?: number
  hoverSigma?: number
  hoverPeak?: number
  follow?: number
  rippleSpeed?: number
  rippleWidth?: number
  ripplePeak?: number
  segments?: number
  background?: string
  hexSize?: number
  /** 指定すると、この要素(CSSセレクタ)を押した時だけ光が広がる。未指定なら画面のどこを押しても広がる */
  rippleSelector?: string
}

type Props = {
  config?: Config
  fullscreen?: boolean
  className?: string
  style?: React.CSSProperties
}

type Seg = { ax: number; ay: number; bx: number; by: number; mx: number; my: number }
type Ripple = { x: number; y: number; r: number }

const DEFAULTS = {
  baseAlpha: 0.14,
  hoverSigma: 1.6,
  hoverPeak: 1,
  follow: 0.14,
  rippleSpeed: 1100,
  rippleWidth: 26,
  ripplePeak: 1.4,
  segments: 6,
  background: '#0b0b0b',
}
const LEVELS = 48
const VMAX = 1.8

function colorFor(v: number) {
  const t = Math.min(v / 1.6, 1)
  const r = Math.round(120 + 135 * Math.min(t * 1.6, 1))
  const g = Math.round(45 + 120 * t + (60 * Math.max(t - 0.6, 0)) / 0.4)
  const b = Math.round(20 + 40 * t + (110 * Math.max(t - 0.75, 0)) / 0.25)
  return `rgb(${r},${g},${b})`
}
const PALETTE = Array.from({ length: LEVELS }, (_, i) => colorFor(((i + 1) / LEVELS) * VMAX))

export default function HexGlowBackground({ config, fullscreen = true, className, style }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cfgRef = useRef({ ...DEFAULTS, ...config })
  cfgRef.current = { ...DEFAULTS, ...config }
  const hexSize = config?.hexSize
  const segments = config?.segments ?? DEFAULTS.segments

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let W = 0, H = 0, R = 60
    let segs: Seg[] = []
    const ripples: Ripple[] = []
    const mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false }
    let raf = 0
    let last = performance.now()

    const build = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = rect.width
      H = rect.height
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      R = hexSize ?? Math.max(38, Math.min(90, Math.min(W, H * 1.6) / 14))
      const h = Math.sqrt(3) * R
      const seen = new Set<string>()
      segs = []
      const cols = Math.ceil(W / (1.5 * R)) + 2
      const rows = Math.ceil(H / h) + 2
      for (let c = -1; c < cols; c++) {
        for (let r = -1; r < rows; r++) {
          const cx = c * 1.5 * R
          const cy = r * h + (c & 1 ? h / 2 : 0)
          for (let k = 0; k < 6; k++) {
            const a1 = (Math.PI / 3) * k, a2 = (Math.PI / 3) * (k + 1)
            const x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1)
            const x2 = cx + R * Math.cos(a2), y2 = cy + R * Math.sin(a2)
            const key = `${Math.round((x1 + x2) * 2)},${Math.round((y1 + y2) * 2)}`
            if (seen.has(key)) continue
            seen.add(key)
            for (let i = 0; i < segments; i++) {
              const t1 = i / segments, t2 = (i + 1) / segments
              const ax = x1 + (x2 - x1) * t1, ay = y1 + (y2 - y1) * t1
              const bx = x1 + (x2 - x1) * t2, by = y1 + (y2 - y1) * t2
              segs.push({ ax, ay, bx, by, mx: (ax + bx) / 2, my: (ay + by) / 2 })
            }
          }
        }
      }
      if (!mouse.active) {
        mouse.x = mouse.sx = W / 2
        mouse.y = mouse.sy = H / 2
      }
    }

    const frame = (now: number) => {
      const cfg = cfgRef.current
      const dt = Math.max(0, Math.min((now - last) / 1e3, 0.05))
      last = now
      const k = 1 - Math.pow(1 - cfg.follow, dt * 60)
      mouse.sx += (mouse.x - mouse.sx) * k
      mouse.sy += (mouse.y - mouse.sy) * k
      const maxR = Math.hypot(W, H)
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].r += cfg.rippleSpeed * dt
        if (ripples[i].r - cfg.rippleWidth * 3 > maxR) ripples.splice(i, 1)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.fillStyle = cfg.background
      ctx.fillRect(0, 0, W, H)
      const buckets: (Path2D | undefined)[] = new Array(LEVELS)
      const sig2 = 2 * Math.pow(cfg.hoverSigma * R, 2)
      const rw = cfg.rippleWidth, rw2 = rw * rw
      for (const s of segs) {
        const dx = s.mx - mouse.sx, dy = s.my - mouse.sy
        let v = cfg.baseAlpha + cfg.hoverPeak * Math.exp(-(dx * dx + dy * dy) / sig2)
        for (const rp of ripples) {
          const d = Math.hypot(s.mx - rp.x, s.my - rp.y) - rp.r
          if (d > -rw * 3 && d < rw * 3) {
            const fade = Math.max(0, 1 - rp.r / maxR)
            v += cfg.ripplePeak * fade * Math.exp(-(d * d) / rw2)
          }
        }
        const idx = Math.min(LEVELS - 1, Math.floor((v / VMAX) * LEVELS))
        if (idx < 0) continue
        const p = buckets[idx] ?? (buckets[idx] = new Path2D())
        p.moveTo(s.ax, s.ay)
        p.lineTo(s.bx, s.by)
      }
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'butt'
      for (let i = 0; i < LEVELS; i++) {
        const p = buckets[i]
        if (!p) continue
        const v = ((i + 1) / LEVELS) * VMAX
        ctx.strokeStyle = PALETTE[i]
        if (v > 0.25) {
          ctx.globalAlpha = Math.min(0.12 * v, 0.22)
          ctx.lineWidth = 9
          ctx.stroke(p)
          ctx.globalAlpha = Math.min(0.25 * v, 0.4)
          ctx.lineWidth = 4
          ctx.stroke(p)
        }
        ctx.globalAlpha = Math.min(0.35 + 0.65 * v, 1) * (v < 0.25 ? v / 0.25 : 1)
        ctx.lineWidth = 1.3
        ctx.stroke(p)
      }
      raf = requestAnimationFrame(frame)
    }

    const toLocal = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    const inside = (p: { x: number; y: number }) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H
    const onMove = (e: PointerEvent) => {
      const p = toLocal(e)
      mouse.x = p.x
      mouse.y = p.y
      mouse.active = true
    }
    const onDown = (e: PointerEvent) => {
      const p = toLocal(e)
      if (!inside(p)) return
      mouse.x = p.x
      mouse.y = p.y
      mouse.active = true
      const sel = cfgRef.current.rippleSelector
      if (sel && !(e.target instanceof Element && e.target.closest(sel))) return
      ripples.push({ x: p.x, y: p.y, r: 0 })
    }

    const ro = new ResizeObserver(build)
    ro.observe(canvas)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    build()
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [hexSize, segments])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        display: 'block',
        pointerEvents: 'none',
        ...(fullscreen
          ? { position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: -1 }
          : { width: '100%', height: '100%' }),
        ...style,
      }}
    />
  )
}
