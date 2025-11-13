/// app/draw-screen/page.tsx
'use client'

import React, { useEffect, useRef, useState } from 'react'

type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O'
type DrawRecordRaw = { number: number | string }

type Prize = { id: string; name: string; total: number; awarded: number; sortOrder: number }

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

  const [prizes, setPrizes] = useState<Prize[]>([])
  const [prizeTotal, setPrizeTotal] = useState<number | null>(null)
  const [prizeRemain, setPrizeRemain] = useState<number | null>(null)

  const [displayKey, setDisplayKey] = useState(0)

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

  // ===== Fetch prizes =====
  useEffect(() => {
    let timer: number | null = null
    const ctrl = new AbortController()
    const fetchPrizes = async () => {
      try {
        const res = await fetch(`/api/prizes?room=${encodeURIComponent(roomParam)}`, {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (!res.ok) return
        const data = await res.json()
        if (Array.isArray(data?.prizes)) setPrizes(data.prizes as Prize[])
        if (typeof data?.total === 'number' || data?.total === null) setPrizeTotal(data.total)
        if (typeof data?.remaining === 'number' || data?.remaining === null) setPrizeRemain(data.remaining)
      } catch {}
    }
    fetchPrizes()
    timer = window.setInterval(fetchPrizes, 10000)
    return () => { if (timer) window.clearInterval(timer); ctrl.abort() }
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
  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-black text-white">

      <DiagonalWatermark />

      {/* 背景フレーム（色合い強化・装飾） */}
      <BackgroundFrame />

      <header className="flex w-full items-center justify-between px-4 md:px-8 py-3 border-b border-white/40 bg-black/25 ring-1 ring-white/10 backdrop-blur">
        <BrandLockup />
        <div className="flex items-center gap-3">
          <button
            onClick={enterFullscreen}
            className="rounded-md border border-white/40 bg-white/10 px-3 py-1.5 text-xs md:text-sm font-semibold hover:bg-white/15"
            title="フルスクリーン"
          >
            全画面
          </button>
          <button
            onClick={toggleBgm}
            className={[
              'rounded-md border px-3 py-1.5 text-xs md:text-sm font-semibold transition',
              isBgmOn ? 'border-emerald-300/60 bg-emerald-400/15 hover:bg-emerald-400/25' : 'border-white/40 bg-white/10 hover:bg-white/15 opacity-85',
            ].join(' ')}
            aria-pressed={isBgmOn}
            aria-label="BGM toggle"
            title={isBgmOn ? 'BGM: ON' : 'BGM: OFF'}
          >
            {isBgmOn ? 'BGM: ON' : 'BGM: OFF'}
          </button>
        </div>
      </header>

      <section className="grid flex-1 min-h-0 grid-cols-1 gap-4 px-4 md:px-8 lg:grid-cols-3 lg:gap-6">
        <div className="lg:col-span-2 min-h-0">
          <Panel className="relative flex h-full items-center justify-center">
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 select-none overflow-hidden opacity-[0.06]">
              <div className="absolute -bottom-2 left-4 text-[min(18vw,18vh)] font-black tracking-tight text-sky-200/20">LATEST</div>
              <div className="absolute bottom-2 right-4 text-[min(18vw,18vh)] font-black tracking-tight text-sky-200/20">NUMBER</div>
            </div>

            {isLoading ? (
              <span className="text-lg md:text-xl text-white/70">読み込み中…</span>
            ) : displayNumber ? (
              <NumberReveal triggerKey={displayKey}>
                <div className="text-center font-black relative">
                  <span className="mr-[1vw] align-middle text-[min(10vw,10vh)] opacity-90">{letterOf(displayNumber)}</span>
                  <span
                    key={displayKey}
                    className={['inline-block align-middle tabular-nums text-[min(22vw,22vh)]', isRolling ? 'animate-bounce [animation-duration:600ms]' : 'kdg-number-reveal'].join(' ')}
                    style={{ textShadow: '0 0 22px rgba(56,189,248,.45)' }}
                  >
                    {displayNumber}
                  </span>
                </div>
              </NumberReveal>
            ) : (
              <div className="text-xl md:text-2xl text白/70">まだ番号は出ていません</div>
            )}
          </Panel>
        </div>

        <aside className="lg:col-span-1 flex min-h-0 flex-col gap-4 lg:gap-6">
          <Panel className="flex min-h-0 flex-1 flex-col">
            <PanelTitle>景品</PanelTitle>
            {Array.isArray(prizes) && prizes.length > 0 ? (
              <div className="flex-1 overflow-auto pr-1">
                <ul className="space-y-2">
                  {prizes.map((p) => {
                    const done = p.awarded >= p.total
                    const pct = p.total > 0 ? Math.min(100, Math.max(0, (p.awarded / p.total) * 100)) : 0
                    return (
                      <li
                        key={p.id}
                        className={['rounded-lg border px-3 py-2 transition-shadow', done ? 'border-sky-400/70 bg-sky-500/10 shadow-[0_0_18px_rgba(56,189,248,.25)]' : 'border-white/40 bg-white/10'].join(' ')}
                        title={`${p.name}（${p.awarded}/${p.total}）`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className={['text-base md:text-lg font-bold tracking-wide break-words', done ? 'line-through opacity-80' : ''].join(' ')}>{p.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {done && (
                              <span className="hidden md:inline-block rounded-md border border-sky-300/70 bg-sky-400/15 px-2 py-0.5 text-[11px] font-semibold text-sky-100">配布済</span>
                            )}
                            <span className="text-sm md:text-base tabular-nums text-white/80">{p.awarded} / {p.total}</span>
                          </div>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg白/10">
                          <div className="h-full bg-emerald-500" style={{ width: `${pct}%`, boxShadow: '0 0 14px rgba(16,185,129,.45)' }} aria-hidden />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : (
              <div className="grid flex-1 place-items-center text-white/70">未設定</div>
            )}
            {prizeTotal != null && prizeRemain != null && (
              <div className="mt-3">
                <div className="flex items-baseline justify-between text-xs md:text-sm text-white/80">
                  <span>残り / 全体: {prizeRemain} / {prizeTotal}</span>
                  <span className="tabular-nums">進捗: {prizeTotal > 0 ? Math.round(((prizeTotal - prizeRemain) / prizeTotal) * 100) : 0}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <div className="h-full bg-emerald-500" style={{ width: prizeTotal > 0 ? `${Math.max(0, Math.min(100, ((prizeTotal - prizeRemain) / prizeTotal) * 100))}%` : '0%', boxShadow: '0 0 18px rgba(16,185,129,.45)' }} />
                </div>
              </div>
            )}
          </Panel>

          <Panel className="flex min-h-0 flex-1 flex-col">
            <PanelTitle>番号履歴</PanelTitle>
            <ul className="flex-1 space-y-2.5 overflow-auto pr-1">
              {[...confirmedNumbers].slice(-3).reverse().map((n, i) => {
                const active = isShownLatest(n)
                const label = `${letterOf(n)}${n}`
                return (
                  <li
                    key={`${n}:${i}`}
                    className={['flex items-center justify-center rounded-lg border bg-white/10 px-4', 'h-[56px] md:h-[64px]', 'overflow-hidden select-none transition-all duration-300 ease-out', active ? 'border-sky-400/80 bg-sky-400/20 shadow-[0_0_20px_rgba(56,189,248,.35)] scale-[1.01]' : 'border白/40 opacity-85'].join(' ')}
                    title={label}
                  >
                    <span className="tabular-nums font-extrabold text-white tracking-wide drop-shadow-sm" style={{ fontSize: 'clamp(20px, 3.2vw, 40px)', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', letterSpacing: '0.05em' }}>{label}</span>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </aside>
      </section>

      <section className="mt-4 min-h-0 px-4 pb-4 md:px-8 md:pb-6">
        <Panel className="p-3 md:p-5">
          <div className="grid grid-cols-5 gap-4 md:gap-6">
            {ALL_COLS.map(col => (
              <div key={col.key}>
                <div className="mb-2 text-center text-xl md:text-2xl font-extrabold tracking-[0.12em]">{col.key}</div>
                <div className="grid grid-cols-5 gap-2 md:gap-3">
                  {range(col.range[0], col.range[1]).map(n => {
                    const hit = confirmedNumbers.includes(n)
                    const latestGlow = isShownLatest(n)
                    return (
                      <div
                        key={n}
                        title={`${letterOf(n)} ${n}`}
                        className={['aspect-square select-none rounded-xl border text-center font-extrabold tabular-nums', 'flex items-center justify-center text-[min(3.2vw,3.2vh)] md:text-[min(2.4vw,2.4vh)]', hit ? 'border-sky-400/80 bg-sky-900/25 text-sky-100 shadow-[inset_0_0_0_1px_rgba(125,211,252,.6)]' : 'border-white/40 bg-white/10 text-white', latestGlow ? 'ring-4 md:ring-6 ring-sky-400/60 ring-offset-2 ring-offset-[#10131a] shadow-[0_0_22px_rgba(56,189,248,.45)]' : ''].join(' ')}
                      >
                        {n}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </section>

      <footer className="px-4 pb-4 text-center text-xs text-white/70 md:px-8">この画面は読み取り専用です。抽選の送出は管理画面から行ってください。</footer>

      {/* audio elements */}
      <audio ref={audioRef} className="hidden" />

      <style jsx global>{`
        @keyframes kdg-ripple-water {
          0%   { transform: translate(-50%, -50%) scale(0.65); opacity: .36; filter: blur(0.2px); }
          12%  { opacity: .42; }
          55%  { opacity: .22; }
          100% { transform: translate(-50%, -50%) scale(5.6); opacity: 0; filter: blur(3px); }
        }

        /* ★ 前半ゆっくり → 後半で一気に収束 */
        @keyframes kdg-number-reveal-kf {
          0%   { opacity: 0; transform: translateY(4px) scale(0.94); filter: blur(10px); }

          /* ★ 前半を長めに → 溜めの時間を増やす */
          40%  { opacity: 0.5; transform: translateY(2px) scale(0.97); filter: blur(6px); }

          /* ★ 中盤で一気に明瞭に */
          80%  { opacity: 1; transform: translateY(0) scale(1); filter: blur(1px); }

          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }

        .kdg-number-reveal {
          animation: kdg-number-reveal-kf 800ms cubic-bezier(.2,.7,.2,1) forwards;
          will-change: transform, opacity, filter;
        }
      `}</style>


    </div>
  )
}

function BrandLockup() {
  return (
    <div className="flex items-center gap-2 select-none">
      <img src="/kdg.svg" alt="KDG" className="h-[26px] w-[26px] object-contain" draggable={false} />
      <div className="font-black tracking-[0.18em] bg-gradient-to-r from白 via-sky-200 to-white bg-clip-text text-transparent drop-shadow-[0_0_16px_rgba(56,189,248,.35)] text-[clamp(16px,2.6vw,22px)]" style={{ textShadow: '0 0 14px rgba(56,189,248,.4), 0 0 1px rgba(255,255,255,.8)' }}>BINGO</div>
    </div>
  )
}

function DiagonalWatermark() {
  return (
    <div className="pointer-events-none absolute left-[0vw] top-[38vh] -rotate-[11deg] select-none" aria-hidden>
      <div className="font-black text-[min(32vw,30vh)] bg-gradient-to-r from-violet-400 to-sky-300 bg-clip-text text-transparent opacity-10" style={{ filter: 'drop-shadow(0 0 25px rgba(56, 191, 248, 0.15))', letterSpacing: '0.03em' }}>KDGBINGO</div>
    </div>
  )
}

/* ========= 背景フレーム ========= */
function BackgroundFrame() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-[1]" aria-hidden>
      {/* 内側に少し余白を取ったフレームとリング */}
      <div className="absolute inset-3 rounded-[28px] border border-white/30 ring-1 ring-white/20" />
      {/* 色味のグラデーションヴェール（軽く） */}
      <div
        className="absolute inset-0 opacity-50"
        style={{
          background:
            'radial-gradient(60% 40% at 50% 0%, rgba(56,189,248,.09), transparent 60%),\
             radial-gradient(40% 60% at 0% 100%, rgba(168,85,247,.08), transparent 60%),\
             radial-gradient(40% 60% at 100% 100%, rgba(59,130,246,.08), transparent 60%)',
        }}
      />
    </div>
  )
}

function NumberReveal({ triggerKey, children }: { triggerKey: number; children: React.ReactNode }) {
  const [rings, setRings] = useState<number[]>([])
  const seqRef = useRef(0)

  useEffect(() => {
    if (!triggerKey) return
    const base = ++seqRef.current * 1000
    setRings(prev => [...prev, base + 0, base + 1, base + 2])
    const t1 = setTimeout(() => setRings(prev => prev.filter(k => k !== base + 0)), 2200)
    const t2 = setTimeout(() => setRings(prev => prev.filter(k => k !== base + 1)), 2350)
    const t3 = setTimeout(() => setRings(prev => prev.filter(k => k !== base + 2)), 2550)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [triggerKey])

  return (
    <div className="relative inline-block">
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[0]" aria-hidden>
        {rings.map((k, i) => (
          <span
            key={k}
            className="absolute block rounded-full"
            style={{
              left: '0%', top: '0%',
              width:  i === 0 ? '9rem' : i === 1 ? '11rem' : '13rem',
              height: i === 0 ? '9rem' : i === 1 ? '11rem' : '13rem',
              transform: 'translate(-50%, -50%)',
              background: 'radial-gradient(circle at 50% 50%, rgba(125,211,252,.40), rgba(56,189,248,.16) 42%, rgba(56,189,248,.08) 64%, rgba(56,189,248,0) 74%)',
              boxShadow: '0 0 26px rgba(56,189,248,.38), inset 0 0 12px rgba(255,255,255,.14)',
              animation: `kdg-ripple-water ${2200 + i * 150}ms cubic-bezier(.22,.66,.22,1) forwards`,
              willChange: 'transform, opacity, filter',
            }}
          />
        ))}
      </div>
      <div className="relative z-[1]">{children}</div>
    </div>
  )
}

function Panel({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={[
        'relative rounded-[20px] border border-white/30 bg-white/5 p-4 shadow-[0_20px_60px_-10px_rgba(0,0,0,.6)] ring-1 ring-white/10 backdrop-blur-[4px]',
        className,
      ].join(' ')}
    >
      {/* 透明感を強調したプレート装飾 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-3 rounded-[18px] border border-white/20 ring-1 ring-white/10 opacity-60"
      />
      {/* 淡いヴェール（極薄） */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[20px] opacity-25"
        style={{
          background:
            'radial-gradient(60% 40% at 50% 0%, rgba(56,189,248,.05), transparent 60%),\
             radial-gradient(40% 60% at 0% 100%, rgba(168,85,247,.04), transparent 60%),\
             radial-gradient(40% 60% at 100% 100%, rgba(59,130,246,.04), transparent 60%)',
        }}
      />
      {/* 光彩エッジ（既存） */}
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-px rounded-[20px] opacity-20 blur-[4px]"
        style={{
          background:
            'conic-gradient(from 0deg at 50% 50%, #60a5fa, transparent 35%, #a78bfa 60%, transparent 80%, #60a5fa)',
        }}
      />
      <div className="relative">{children}</div>
    </div>
  )
}

function PanelTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className="inline-block h-3 w-1 rounded bg-sky-400" />
      <h3 className="text-sm md:text-base font-semibold tracking-widest text-white">{children}</h3>
    </div>
  )
}

function range(a: number, b: number) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
