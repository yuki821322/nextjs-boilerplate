/// app/draw-screen/page.tsx
'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'

type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O'
type DrawRecordRaw = { number: number | string }

const ALL_COLS = [
  { key: 'B' as const, range: [1, 15] as const },
  { key: 'I' as const, range: [16, 30] as const },
  { key: 'N' as const, range: [31, 45] as const },
  { key: 'G' as const, range: [46, 60] as const },
  { key: 'O' as const, range: [61, 75] as const },
]

// ★ 効果音の長さに合わせた演出時間
const ROLL_DURATION_MS = 800
const ROLL_TICK_MS = 60

export default function DrawScreen() {
  // ===== Query =====
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const roomParam = params?.get('room') ?? params?.get('game') ?? 'default'

  // ===== States =====
  const [isLoading, setIsLoading] = useState(true)

  const [serverNumbers, setServerNumbers] = useState<number[]>([])
  const [confirmedNumbers, setConfirmedNumbers] = useState<number[]>([])

  const [displayNumber, setDisplayNumber] = useState<number | null>(null)
  const [isRolling, setIsRolling] = useState(false)

  const [displayKey, setDisplayKey] = useState(0)

  // 確定演出（ビーム・フラッシュ・パーティクル）のトリガー
  const [burstKey, setBurstKey] = useState(0)
  const [logs, setLogs] = useState<string[]>([
    '[SYS] Boot sequence ready',
    '[NET] Secure channel established',
    '[KDG] Awaiting draw command...',
  ])
  const pushLog = (msg: string) => setLogs(prev => [`[KDG] ${msg}`, ...prev].slice(0, 3))

  // 効果音（演出用）
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const readyToPlay = useRef(false)

  // BGM
  const bgmRef = useRef<HTMLAudioElement | null>(null)
  const [isBgmOn, setIsBgmOn] = useState(true)
  const bgmReady = useRef(false)

  // ロール同期
  const queueRef = useRef<number[]>([])
  const rollingRef = useRef(false)
  const initializedRef = useRef(false)

  // （念のため）1 演出中に複数回 play されないためのフラグ
  const effectPlayedRef = useRef(false)

  // 背景の円を番号表示の中心に合わせる
  const sceneRef = useRef<HTMLDivElement | null>(null)
  const stageBoxRef = useRef<HTMLDivElement | null>(null)
  const [orbPos, setOrbPos] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const scene = sceneRef.current
    const stage = stageBoxRef.current
    if (!scene || !stage) return
    const update = () => {
      const s = scene.getBoundingClientRect()
      const r = stage.getBoundingClientRect()
      setOrbPos({ x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(scene)
    ro.observe(stage)
    window.addEventListener('resize', update)
    return () => { ro.disconnect(); window.removeEventListener('resize', update) }
  }, [])

  // ===== Fullscreen =====
  const enterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const el: any = document.documentElement
        await (el.requestFullscreen?.() || el.webkitRequestFullscreen?.())
      }
    } catch {}
  }

  // ===== Audio setup =====
  useEffect(() => {
    // 抽選演出の効果音
    audioRef.current = new Audio('/sounds/sound.mp3')
    audioRef.current.preload = 'auto'
    audioRef.current.volume = 1.0

    // bgm
    bgmRef.current = new Audio('/sounds/sound-effects.mp3')
    bgmRef.current.loop = true
    bgmRef.current.preload = 'auto'
    bgmRef.current.volume = 0

    const onUserGesture = () => {
      readyToPlay.current = true
      bgmReady.current = true
      if (isBgmOn) safePlayBgm()
    }
    window.addEventListener('click', onUserGesture, { once: true })
    return () => {
      window.removeEventListener('click', onUserGesture)
      try { bgmRef.current?.pause() } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ===== BGM helpers =====
  function fadeTo(target: number, ms = 800) {
    let raf: number | null = null
    const startAt = performance.now()
    const startVol = bgmRef.current?.volume ?? 0
    const diff = target - startVol
    function step(now: number) {
      const el = bgmRef.current
      if (!el) { if (raf) cancelAnimationFrame(raf); return }
      const t = Math.min(1, (now - startAt) / ms)
      el.volume = startVol + diff * t
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  }

  async function safePlayBgm(targetVol = 0.18) {
    const el = bgmRef.current
    if (!el || !bgmReady.current) return
    try {
      await el.play()
      fadeTo(targetVol, 1000)
    } catch {}
  }

  function toggleBgm() {
    const el = bgmRef.current
    if (!el) return
    if (isBgmOn) {
      fadeTo(0, 600)
      setTimeout(() => { bgmRef.current?.pause() }, 620)
      setIsBgmOn(false)
    } else {
      setIsBgmOn(true)
      if (bgmReady.current) {
        el.currentTime = 0
        el.volume = 0
        safePlayBgm()
      }
    }
  }

  // ===== Fetch draw history =====
  useEffect(() => {
    let mounted = true
    let timer: number | null = null
    const ctrl = new AbortController()

    const fetchOnce = async () => {
      try {
        const res = await fetch(`/api/draw-number?room=${encodeURIComponent(roomParam)}`, {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = await res.json()
        const next: number[] = ((json?.history ?? []) as DrawRecordRaw[])
          .map(r => Number(r.number))
          .filter(n => Number.isFinite(n) && n >= 1 && n <= 75)
          .reverse()
        setServerNumbers(() => next)
      } catch (e: any) {
        if (e?.name !== 'AbortError') console.error('[fetch draw history]', e)
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    fetchOnce()
    timer = window.setInterval(fetchOnce, 5000)
    return () => { mounted = false; if (timer) window.clearInterval(timer); ctrl.abort() }
  }, [roomParam])

  // ===== サーバ履歴 → 確定履歴 同期 =====
  useEffect(() => {
    const curr = serverNumbers
    if (!initializedRef.current) {
      if (curr.length > 0) {
        setConfirmedNumbers(curr)
        setDisplayNumber(curr[curr.length - 1]!)
        setDisplayKey(k => k + 1)
      }
      initializedRef.current = true
      return
    }
    const delta = curr.slice(confirmedNumbers.length)
    if (delta.length > 0) {
      queueRef.current.push(...delta)
      processQueue()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverNumbers])

  function processQueue() {
    if (rollingRef.current) return
    const next = queueRef.current.shift()
    if (next == null) return
    rollingRef.current = true
    startRolling(next, () => {
      setDisplayNumber(next)
      setDisplayKey(k => k + 1)
      setBurstKey(k => k + 1)
      pushLog(`Number ${letterOf(next)}${next} locked and verified.`)
      setTimeout(() => {
        setConfirmedNumbers(prev => [...prev, next])
        rollingRef.current = false
        if (queueRef.current.length > 0) processQueue()
      }, 1000)
    })
  }

  // ===== Rolling（演出） =====
  // ===== Rolling（演出） =====
    const startRolling = (finalNum: number, onComplete?: () => void) => {
      setIsRolling(true)
      pushLog('Randomizer initiated...')

      // ★ 抽選演出の「開始タイミング」で 1 回だけ sound.mp3 を再生
      if (!effectPlayedRef.current && readyToPlay.current) {
        const el = audioRef.current
        if (el) {
          el.currentTime = 0
          el.play().catch(() => {})
        }
        effectPlayedRef.current = true
      }

      const start = Date.now()
      const duration = 3000  // ★ ここを 1200 → 800
      const tick = 60
      const drawnSet = new Set(serverNumbers)

      const id = window.setInterval(() => {
        const elapsed = Date.now() - start
        if (elapsed >= duration) {
          window.clearInterval(id)
          setIsRolling(false)

          // 次の抽選でまた 1 回だけ鳴るようにリセット
          effectPlayedRef.current = false

          onComplete?.()
          return
        }

        let r = randInt(1, 75)
        if (Math.random() < 0.6) {
          for (let i = 0; i < 10; i++) {
            const c = randInt(1, 75)
            if (!drawnSet.has(c)) { r = c; break }
          }
        }
        setDisplayNumber(r)
      }, tick)
    }


  // ===== Utils =====
  const letterOf = (n: number): BingoLetter => (n <= 15 ? 'B' : n <= 30 ? 'I' : n <= 45 ? 'N' : n <= 60 ? 'G' : 'O')
  const isShownLatest = (n: number) => displayNumber != null && n === displayNumber

  // ===== UI =====
  const statusText = isLoading
    ? 'INITIALIZING BINGO SYSTEM...'
    : isRolling
      ? 'KDG SYSTEM // GENERATING SECURE DRAW'
      : displayNumber
        ? 'DRAW COMPLETE // RESULT VERIFIED'
        : 'AWAITING DRAW COMMAND...'

  return (
    <div
      ref={sceneRef}
      className="kdg-scene fixed inset-0 z-[100] flex flex-col overflow-hidden"
      style={orbPos ? ({ '--kdg-cx': `${orbPos.x}px`, '--kdg-cy': `${orbPos.y}px` } as React.CSSProperties) : undefined}
    >
      <div className="kdg-grid" aria-hidden />
      <div className="kdg-orb" style={orbPos ? { left: orbPos.x, top: orbPos.y } : undefined} aria-hidden />
      <div className="kdg-scan" aria-hidden />

      <header className="relative z-10 flex w-full items-center justify-between gap-4 border-b border-[#ff8a1f33] bg-[#050505]/60 px-4 py-3 backdrop-blur md:px-8">
        <BrandLockup />
        <div className="kdg-status hidden md:block">{statusText}</div>
        <div className="flex items-center gap-2">
          <button onClick={enterFullscreen} className="kdg-btn" title="フルスクリーン">
            全画面
          </button>
          <button
            onClick={toggleBgm}
            className={['kdg-btn', isBgmOn ? 'kdg-btn-on' : 'opacity-75'].join(' ')}
            aria-pressed={isBgmOn}
            aria-label="BGM toggle"
            title={isBgmOn ? 'BGM: ON' : 'BGM: OFF'}
          >
            {isBgmOn ? 'BGM: ON' : 'BGM: OFF'}
          </button>
        </div>
      </header>

      <section className="relative z-10 grid flex-1 min-h-0 grid-cols-1 gap-4 px-4 pt-4 md:px-8">
        {/* ===== メイン：番号表示 ===== */}
        <div className="min-h-0">
          <div ref={stageBoxRef} className="relative h-full min-h-[300px] overflow-hidden">
            <div className="kdg-stage">
              <div className="kdg-ring kdg-r3" aria-hidden />
              <div className="kdg-ring kdg-r2" aria-hidden />
              <div className="kdg-ring" aria-hidden />
              {burstKey > 0 && <div key={`beam-${burstKey}`} className="kdg-beam" aria-hidden />}

              {isLoading ? (
                <span className="kdg-label-inline">LOADING...</span>
              ) : displayNumber ? (
                <div className="relative flex items-center justify-center">
                  <span className="kdg-letter">{letterOf(displayNumber)}</span>
                  <span
                    key={displayKey}
                    className={['kdg-number', isRolling ? 'is-rolling' : 'is-locked'].join(' ')}
                  >
                    {String(displayNumber).padStart(2, '0')}
                  </span>
                </div>
              ) : (
                <span className="kdg-number opacity-60">--</span>
              )}
            </div>

            <div className="kdg-logs hidden md:block">
              {logs.map((l, i) => (
                <div key={`${l}:${i}`}>{l}</div>
              ))}
            </div>

            <Particles burstKey={burstKey} />
            {burstKey > 0 && <div key={`flash-${burstKey}`} className="kdg-flashscreen" aria-hidden />}
          </div>
        </div>
      </section>

      {/* ===== 出目ボード ===== */}
      <section className="relative z-10 mt-4 min-h-0 px-4 pb-4 md:px-8 md:pb-6">
        <NeonPanel className="p-3 md:p-5">
          <div className="grid grid-cols-5 gap-4 md:gap-6">
            {ALL_COLS.map(col => (
              <div key={col.key}>
                <div className="kdg-col-head mb-2 text-center text-xl md:text-2xl font-extrabold tracking-[0.12em]">{col.key}</div>
                <div className="grid grid-cols-5 gap-2 md:gap-3">
                  {range(col.range[0], col.range[1]).map(n => {
                    const hit = confirmedNumbers.includes(n)
                    const latestGlow = isShownLatest(n)
                    return (
                      <div
                        key={n}
                        title={`${letterOf(n)} ${n}`}
                        className={[
                          'kdg-cell aspect-square select-none text-center font-extrabold tabular-nums',
                          'flex items-center justify-center text-[min(3.2vw,3.2vh)] md:text-[min(2.4vw,2.4vh)]',
                          hit ? 'is-hit' : '',
                          latestGlow ? 'is-latest' : '',
                        ].join(' ')}
                      >
                        {n}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </NeonPanel>
      </section>


      {/* audio elements */}
      <audio ref={audioRef} className="hidden" />

      <style jsx global>{`
        .kdg-scene {
          --kdg-orange: #ff8a1f;
          --kdg-deep: #ff5a00;
          --kdg-amber: #ffc233;
          isolation: isolate;
          color: #fff6ec;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          /* 中心は番号表示の位置（--kdg-cx / --kdg-cy）に合わせる */
          background: radial-gradient(ellipse at var(--kdg-cx, 50%) var(--kdg-cy, 45%), #2a1405 0%, #0e0905 35%, #050505 72%);
        }
        /* 走査線 */
        .kdg-scene::before {
          content: '';
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(0deg, transparent 0 3px, #ff8a1f0a 4px 5px);
          pointer-events: none;
          z-index: 50;
        }
        .kdg-grid {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background-image: linear-gradient(#ff5a0014 1px, transparent 1px), linear-gradient(90deg, #ff5a0014 1px, transparent 1px);
          background-size: 42px 42px;
          transform: perspective(420px) rotateX(55deg) scale(1.8);
          transform-origin: bottom;
          -webkit-mask-image: linear-gradient(transparent, #000 45%, #000);
          mask-image: linear-gradient(transparent, #000 45%, #000);
        }
        .kdg-orb {
          --size: min(70vw, 70vh);
          position: absolute;
          left: 50%;
          top: 50%;
          width: var(--size);
          height: var(--size);
          margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
          border: 1px solid #ff8a1f40;
          border-radius: 50%;
          box-shadow: 0 0 35px #ff5a0020, inset 0 0 35px #ff5a0020;
          animation: kdg-orbit 18s linear infinite;
          pointer-events: none;
        }
        .kdg-orb::before,
        .kdg-orb::after {
          content: '';
          position: absolute;
          inset: 8%;
          border: 1px dashed #ff8a1f70;
          border-radius: 50%;
          transform: rotateX(68deg) rotate(20deg);
        }
        .kdg-orb::after {
          inset: 20%;
          transform: rotateY(68deg) rotate(-25deg);
          border-color: #ffc23380;
        }
        .kdg-scan {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(transparent 45%, #ff8a1f12 50%, transparent 55%);
          background-size: 100% 200%;
          animation: kdg-scan 5s linear infinite;
        }

        .kdg-status {
          font-size: clamp(10px, 1vw, 13px);
          letter-spacing: 0.2em;
          color: #ffb066;
          text-shadow: 0 0 8px #ff5a0080;
        }
        .kdg-btn {
          font: 700 12px inherit;
          font-family: inherit;
          letter-spacing: 0.12em;
          border: 1px solid #ff8a1f88;
          color: #fff6ec;
          background: #140b04cc;
          padding: 8px 14px;
          cursor: pointer;
          box-shadow: 0 0 18px #ff5a0018;
          transition: 0.2s;
        }
        .kdg-btn:hover {
          background: #3a1a05;
          box-shadow: 0 0 24px #ff5a0070;
        }
        .kdg-btn-on {
          border-color: #ff8a1f;
          background: linear-gradient(100deg, #8a3300, #3a1500);
          box-shadow: 0 0 24px #ff5a0045;
        }

        /* パネル */
        .kdg-panel {
          position: relative;
          padding: 16px;
          border: 1px solid #ff8a1f40;
          background: linear-gradient(160deg, #1a0f0566, #05050599 60%, #1f0d0055);
          box-shadow: 0 0 30px #ff5a001a, inset 0 0 30px #ff5a0012;
          backdrop-filter: blur(4px);
        }
        .kdg-panel::before {
          content: '';
          position: absolute;
          top: -1px;
          left: -1px;
          width: 28px;
          height: 28px;
          border-top: 2px solid var(--kdg-orange);
          border-left: 2px solid var(--kdg-orange);
          pointer-events: none;
        }
        .kdg-panel::after {
          content: '';
          position: absolute;
          right: -1px;
          bottom: -1px;
          width: 28px;
          height: 28px;
          border-right: 2px solid var(--kdg-amber);
          border-bottom: 2px solid var(--kdg-amber);
          pointer-events: none;
        }

        /* ステージ */
        .kdg-stage {
          position: absolute;
          inset: 0;
          display: grid;
          grid-template: 100% / 100%;
          place-items: center;
        }
        .kdg-stage > * {
          grid-area: 1 / 1;
        }
        .kdg-ring {
          height: 62%;
          aspect-ratio: 1;
          border: 2px solid #ff8a1f55;
          border-radius: 50%;
          box-shadow: 0 0 22px #ff5a0055, inset 0 0 30px #ff5a0022;
          animation: kdg-pulse 2s ease-in-out infinite;
          pointer-events: none;
        }
        .kdg-ring.kdg-r2 {
          height: 74%;
          border-style: dashed;
          border-color: #ffc23355;
          animation: kdg-orbit 14s linear infinite;
        }
        .kdg-ring.kdg-r3 {
          height: 88%;
          border-color: #ff8a1f25;
          animation: kdg-pulse 3s ease-in-out infinite reverse;
        }
        .kdg-number {
          position: relative;
          z-index: 2;
          font-size: clamp(90px, min(20vw, 26vh), 260px);
          font-weight: 900;
          line-height: 1;
          letter-spacing: -0.07em;
          color: #fff6ec;
          text-shadow: 0 0 10px #ff8a1f80, 0 0 32px #ff5a0055;
          font-variant-numeric: tabular-nums;
        }
        .kdg-number.is-rolling {
          filter: blur(1px);
          color: #ffb066;
          transform: scaleY(1.07);
          opacity: 0.92;
        }
        .kdg-number.is-locked {
          animation: kdg-slam 0.65s cubic-bezier(0.15, 0.8, 0.2, 1) both;
        }
        /* 数字を中心に置くため、英字は数字の左外側に配置 */
        .kdg-letter {
          position: absolute;
          right: 100%;
          top: 50%;
          transform: translateY(-50%);
          white-space: nowrap;
          z-index: 2;
          margin-right: 0.15em;
          font-size: clamp(40px, min(8vw, 10vh), 110px);
          font-weight: 900;
          color: var(--kdg-orange);
          text-shadow: 0 0 8px #ff8a1f80, 0 0 24px #ff5a0055;
        }
        .kdg-label-inline {
          letter-spacing: 0.35em;
          color: #ffb066;
          font-size: clamp(10px, 1.3vw, 16px);
          text-shadow: 0 0 12px #ff5a00;
        }
        .kdg-logs {
          position: absolute;
          left: 16px;
          bottom: 14px;
          z-index: 2;
          font-size: clamp(9px, 0.8vw, 12px);
          color: #ffb0669c;
          line-height: 1.8;
        }
        .kdg-beam {
          width: 130%;
          height: 2px;
          z-index: 3;
          background: linear-gradient(90deg, transparent, #ff8a1f, white, #ffc233, transparent);
          box-shadow: 0 0 20px #ff8a1f;
          opacity: 0;
          animation: kdg-beam 0.65s ease-out;
          pointer-events: none;
        }
        .kdg-flashscreen {
          position: absolute;
          inset: 0;
          z-index: 4;
          background: #ffe0b8;
          opacity: 0;
          pointer-events: none;
          animation: kdg-flash 0.55s ease-out;
        }
        .kdg-particles {
          position: absolute;
          inset: 0;
          z-index: 3;
          pointer-events: none;
        }
        .kdg-particle {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #ffb066;
          box-shadow: 0 0 9px #ff8a1f;
          opacity: 0;
          animation: kdg-burst 1.2s ease-out forwards;
        }

        /* 出目ボード */
        .kdg-col-head {
          color: var(--kdg-orange);
          text-shadow: 0 0 6px #ff8a1f80, 0 0 18px #ff5a0055;
        }
        .kdg-cell {
          border: 1px solid #ff8a1f30;
          background: #140b0480;
          color: #8a6a50;
          transition: all 0.3s;
        }
        .kdg-cell.is-hit {
          border-color: #ff8a1faa;
          background: #4a1f0099;
          color: #fff6ec;
          text-shadow: 0 0 8px var(--kdg-orange);
          box-shadow: inset 0 0 12px #ff8a1f33;
        }
        .kdg-cell.is-latest {
          border-color: #fff;
          background: linear-gradient(135deg, #8a3300, #3a1500);
          box-shadow: 0 0 22px #ff8a1faa, inset 0 0 12px #ffffff33;
          animation: kdg-pulse-cell 1.6s ease-in-out infinite;
        }

        @keyframes kdg-orbit { to { transform: rotate(360deg); } }
        @keyframes kdg-pulse {
          50% { transform: scale(1.06); box-shadow: 0 0 55px #ff5a008a, inset 0 0 35px #ff5a0050; }
        }
        @keyframes kdg-pulse-cell {
          50% { box-shadow: 0 0 36px #ff8a1fdd, inset 0 0 14px #ffffff55; }
        }
        @keyframes kdg-slam {
          0%   { transform: scale(1.8); opacity: 0; filter: blur(15px); }
          65%  { transform: scale(0.88); opacity: 1; filter: blur(0); }
          100% { transform: scale(1); }
        }
        @keyframes kdg-beam {
          0%   { opacity: 0; transform: scaleX(0.1); }
          30%  { opacity: 1; }
          100% { opacity: 0; transform: scaleX(1.2); }
        }
        @keyframes kdg-flash {
          0%   { opacity: 0; }
          15%  { opacity: 0.6; }
          100% { opacity: 0; }
        }
        @keyframes kdg-burst {
          from { transform: translate(0, 0) scale(0.3); opacity: 1; }
          to   { transform: translate(var(--x), var(--y)) scale(0); opacity: 0; }
        }
        @keyframes kdg-scan { to { background-position: 0 200%; } }

        @media (prefers-reduced-motion: reduce) {
          .kdg-orb, .kdg-scan, .kdg-ring, .kdg-cell.is-latest { animation: none; }
        }
      `}</style>
    </div>
  )
}

function BrandLockup() {
  return (
    <div className="flex items-center gap-2 select-none">
      <img src="/kdg.svg" alt="KDG" className="h-[26px] w-[26px] object-contain" draggable={false} />
      <div
        className="font-black tracking-[0.4em] text-white text-[clamp(16px,2.4vw,24px)]"
        style={{ textShadow: '0 0 12px #ff8a1f, 0 0 34px #ff5a00' }}
      >
        BINGO
      </div>
    </div>
  )
}

/* ========= 確定時のパーティクル ========= */
function Particles({ burstKey }: { burstKey: number }) {
  const particles = useMemo(() => {
    if (!burstKey) return []
    const reach = typeof window !== 'undefined' ? Math.min(window.innerWidth * 0.45, 360) : 360
    return Array.from({ length: 90 }, (_, i) => {
      const a = Math.random() * Math.PI * 2
      const d = 80 + Math.random() * reach
      return { id: `${burstKey}:${i}`, x: Math.cos(a) * d, y: Math.sin(a) * d, delay: Math.random() * 0.16 }
    })
  }, [burstKey])

  return (
    <div className="kdg-particles" aria-hidden>
      {particles.map(p => (
        <i
          key={p.id}
          className="kdg-particle"
          style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, animationDelay: `${p.delay}s` } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

function NeonPanel({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <div className={['kdg-panel', className].join(' ')}>{children}</div>
}

function range(a: number, b: number) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
