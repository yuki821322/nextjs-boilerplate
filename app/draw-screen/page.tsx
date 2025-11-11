// app/draw-screen/page.tsx
'use client'

import { useEffect, useRef, useState } from 'react'

type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O'
type DrawRecordRaw = { number: number | string }

// 景品型
type Prize = { id: string; name: string; total: number; awarded: number; sortOrder: number }

const ALL_COLS = [
  { key: 'B' as const, range: [1, 15] as const },
  { key: 'I' as const, range: [16, 30] as const },
  { key: 'N' as const, range: [31, 45] as const },
  { key: 'G' as const, range: [46, 60] as const },
  { key: 'O' as const, range: [61, 75] as const },
]

export default function DrawScreen() {
  // ===== Query =====
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const roomParam = params?.get('room') ?? params?.get('game') ?? 'default'

  // ===== States =====
  const [isLoading, setIsLoading] = useState(true)
  const [numbers, setNumbers] = useState<number[]>([])
  const [displayNumber, setDisplayNumber] = useState<number | null>(null)
  const [isRolling, setIsRolling] = useState(false)

  // 景品（追加）
  const [prizes, setPrizes] = useState<Prize[]>([])
  const [prizeTotal, setPrizeTotal] = useState<number | null>(null)
  const [prizeRemain, setPrizeRemain] = useState<number | null>(null)

  // 中央リップル用
  const [displayKey, setDisplayKey] = useState(0)

  // Audio
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const readyToPlay = useRef(false)
  const prevLenRef = useRef(0)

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
    audioRef.current = new Audio('/sounds/ding.mp3')
    const onUserGesture = () => { readyToPlay.current = true }
    window.addEventListener('click', onUserGesture, { once: true })
    return () => window.removeEventListener('click', onUserGesture)
  }, [])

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
        setNumbers(() => next)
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

  // ===== Fetch prizes（追加：リスト＋合計/残りを10秒ごとに反映） =====
  useEffect(() => {
    let timer: number | null = null
    const ctrl = new AbortController()
    const fetchPrizes = async () => {
      try {
        const res = await fetch(`/api/prizes?room=${encodeURIComponent(roomParam)}`, {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        // 未設定ならAPI側で204/404でもOK（ここでは無視）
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

  // ===== Rolling when new number arrives =====
  useEffect(() => {
    const prevLen = prevLenRef.current
    const currLen = numbers.length
    if (prevLen === 0 && currLen > 0) {
      setDisplayNumber(numbers[currLen - 1] ?? null)
      setDisplayKey(k => k + 1)
      prevLenRef.current = currLen
      return
    }
    if (currLen > prevLen && currLen > 0) {
      const finalNum = numbers[currLen - 1]!
      startRolling(finalNum)
    }
    prevLenRef.current = currLen
  }, [numbers])

  const startRolling = (finalNum: number) => {
    setIsRolling(true)
    const start = Date.now()
    const duration = 1200
    const tick = 60
    const drawnSet = new Set(numbers)
    const id = window.setInterval(() => {
      const elapsed = Date.now() - start
      if (elapsed >= duration) {
        window.clearInterval(id)
        setIsRolling(false)
        setDisplayNumber(finalNum)
        setDisplayKey(k => k + 1) // ← 確定時：中央水面リップル＋数字じわ出し
        if (readyToPlay.current) audioRef.current?.play().catch(() => {})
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
  const letterOf = (n: number): BingoLetter =>
    n <= 15 ? 'B' : n <= 30 ? 'I' : n <= 45 ? 'N' : n <= 60 ? 'G' : 'O'
  const isShownLatest = (n: number) => displayNumber != null && n === displayNumber

  // ===== UI =====
  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] text-white">
      {/* 斜めウォーターマーク */}
      <DiagonalWatermark />

      {/* ヘッダー（ブランドロックアップ） */}
      <header className="flex w-full items-center justify-between px-4 md:px-8 py-3 border-b border-white/40 bg-black/25 ring-1 ring-white/10 backdrop-blur">
        <BrandLockup />
        <div className="flex items-center gap-3">
          {/* <div className="text-xs md:text-sm text-white/80">
            ルーム: <span className="font-mono">{roomParam}</span>
          </div>
          <button
            onClick={enterFullscreen}
            className="hidden sm:inline-flex rounded-xl border border-white/40 ring-1 ring-white/10 bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10 active:scale-[0.98]"
          >
            全画面
          </button> */}
        </div>
      </header>

      {/* 3ペイン */}
      <section className="grid flex-1 min-h-0 grid-cols-1 gap-4 px-4 md:px-8 lg:grid-cols-3 lg:gap-6">
        {/* 最新番号（大） */}
        <div className="lg:col-span-2 min-h-0">
          <Panel className="relative flex h-full items-center justify-center">
            {/* 背景の薄い文字 */}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 select-none overflow-hidden opacity-[0.06]">
              <div className="absolute -bottom-2 left-4 text-[min(18vw,18vh)] font-black tracking-tight text-sky-200/20">LATEST</div>
              <div className="absolute bottom-2 right-4 text-[min(18vw,18vh)] font-black tracking-tight text-sky-200/20">NUMBER</div>
            </div>

            {isLoading ? (
              <span className="text-lg md:text-xl text-white/70">読み込み中…</span>
            ) : displayNumber ? (
              <NumberReveal triggerKey={displayKey}>
                <div className="text-center font-black relative">
                  <span className="mr-[1vw] align-middle text-[min(10vw,10vh)] opacity-90">
                    {letterOf(displayNumber)}
                  </span>
                  <span
                    key={displayKey}
                    className={[
                      'inline-block align-middle tabular-nums text-[min(22vw,22vh)]',
                      isRolling ? 'animate-bounce [animation-duration:600ms]' : 'kdg-number-reveal',
                    ].join(' ')}
                    style={{ textShadow: '0 0 22px rgba(56,189,248,.45)' }}
                  >
                    {displayNumber}
                  </span>
                </div>
              </NumberReveal>
            ) : (
              <div className="text-xl md:text-2xl text-white/70">まだ番号は出ていません</div>
            )}
          </Panel>
        </div>

        {/* 右：景品／履歴 */}
        <aside className="lg:col-span-1 flex min-h-0 flex-col gap-4 lg:gap-6">
          {/* === 追加済み：景品パネル === */}
          <Panel className="flex min-h-0 flex-1 flex-col">
              <PanelTitle>景品</PanelTitle>

              {/* リスト or 未設定 */}
              {Array.isArray(prizes) && prizes.length > 0 ? (
                <div className="flex-1 overflow-auto pr-1">
                  <ul className="space-y-2">
                    {prizes.map((p) => {
                      const done = p.awarded >= p.total
                      const pct = p.total > 0 ? Math.min(100, Math.max(0, (p.awarded / p.total) * 100)) : 0
                      return (
                        <li
                          key={p.id}
                          className={[
                            'rounded-lg border px-3 py-2 transition-shadow',
                            done
                              ? 'border-sky-400/70 bg-sky-500/10 shadow-[0_0_18px_rgba(56,189,248,.25)]'
                              : 'border-white/40 bg-white/10',
                          ].join(' ')}
                          title={`${p.name}（${p.awarded}/${p.total}）`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <span
                                className={[
                                  'text-base md:text-lg font-bold tracking-wide break-words',
                                  done ? 'line-through opacity-80' : '',
                                ].join(' ')}
                              >
                                {p.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {done && (
                                <span className="hidden md:inline-block rounded-md border border-sky-300/70 bg-sky-400/15 px-2 py-0.5 text-[11px] font-semibold text-sky-100">
                                  配布済
                                </span>
                              )}
                              <span className="text-sm md:text-base tabular-nums text-white/80">
                                {p.awarded} / {p.total}
                              </span>
                            </div>
                          </div>

                          {/* 行ゲージ */}
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${pct}%`, boxShadow: '0 0 14px rgba(16,185,129,.45)' }}
                              aria-hidden
                            />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ) : (
                <div className="grid flex-1 place-items-center text-white/70">未設定</div>
              )}

              {/* 合計/残り（既存互換表示） */}
              {prizeTotal != null && prizeRemain != null && (
                <div className="mt-3">
                  <div className="flex items-baseline justify-between text-xs md:text-sm text-white/80">
                    <span>残り / 全体: {prizeRemain} / {prizeTotal}</span>
                    <span className="tabular-nums">
                      進捗: {prizeTotal > 0 ? Math.round(((prizeTotal - prizeRemain) / prizeTotal) * 100) : 0}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <div
                      className="h-full bg-emerald-500"
                      style={{
                        width:
                          prizeTotal > 0
                            ? `${Math.max(0, Math.min(100, ((prizeTotal - prizeRemain) / prizeTotal) * 100))}%`
                            : '0%',
                        boxShadow: '0 0 18px rgba(16,185,129,.45)',
                      }}
                    />
                  </div>
                </div>
              )}
          </Panel>


          <Panel className="flex min-h-0 flex-1 flex-col">
            <PanelTitle>番号履歴</PanelTitle>
            <ul className="flex-1 space-y-2.5 overflow-auto pr-1">
              {[...numbers]
                .slice(-3) // 最新3件のみ
                .reverse()
                .map((n, i) => {
                  const active = isShownLatest(n)
                  const label = `${letterOf(n)}${n}` // ← 文字＋数字の一体表記
                  return (
                    <li
                      key={`${n}:${i}`}
                      className={[
                        'flex items-center justify-center rounded-lg border bg-white/10 px-4',
                        'h-[56px] md:h-[64px]',
                        'overflow-hidden select-none transition-all duration-300 ease-out',
                        active
                          ? 'border-sky-400/80 bg-sky-400/20 shadow-[0_0_20px_rgba(56,189,248,.35)] scale-[1.01]'
                          : 'border-white/40 opacity-85',
                      ].join(' ')}
                      title={label}
                    >
                      <span
                        className="tabular-nums font-extrabold text-white tracking-wide drop-shadow-sm"
                        style={{
                          fontSize: 'clamp(20px, 3.2vw, 40px)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          height: '100%',
                          letterSpacing: '0.05em',
                        }}
                      >
                        {label}
                      </span>
                    </li>
                  )
                })}
            </ul>
          </Panel>
        </aside>
      </section>

      {/* 下段：1..75 */}
      <section className="mt-4 min-h-0 px-4 pb-4 md:px-8 md:pb-6">
        <Panel className="p-3 md:p-5">
          <div className="grid grid-cols-5 gap-4 md:gap-6">
            {ALL_COLS.map(col => (
              <div key={col.key}>
                <div className="mb-2 text-center text-xl md:text-2xl font-extrabold tracking-[0.12em]">{col.key}</div>
                <div className="grid grid-cols-5 gap-2 md:gap-3">
                  {range(col.range[0], col.range[1]).map(n => {
                    const hit = numbers.includes(n)
                    const latestGlow = isShownLatest(n)
                    return (
                      <div
                        key={n}
                        title={`${letterOf(n)} ${n}`}
                        className={[
                          'aspect-square select-none rounded-xl border text-center font-extrabold tabular-nums',
                          'flex items-center justify-center text-[min(3.2vw,3.2vh)] md:text-[min(2.4vw,2.4vh)]',
                          hit
                            ? 'border-sky-400/80 bg-sky-900/25 text-sky-100 shadow-[inset_0_0_0_1px_rgba(125,211,252,.6)]'
                            : 'border-white/40 bg-white/10 text-white',
                          latestGlow
                            ? 'ring-4 md:ring-6 ring-sky-400/60 ring-offset-2 ring-offset-[#10131a] shadow-[0_0_22px_rgba(56,189,248,.45)]'
                            : '',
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
        </Panel>
      </section>

      <footer className="px-4 pb-4 text-center text-xs text-white/70 md:px-8">
        この画面は読み取り専用です。抽選の送出は管理画面から行ってください。
      </footer>

      <audio ref={audioRef} className="hidden" />

      {/* ===== keyframes（グローバル） ===== */}
      <style jsx global>{`
        /* 水の波紋（ゆっくり2.2s、終端で強くぼかす） */
        @keyframes kdg-ripple-water {
          0%   { transform: translate(-50%, -50%) scale(0.65); opacity: .36; filter: blur(0.2px); }
          12%  { opacity: .42; }
          55%  { opacity: .22; }
          100% { transform: translate(-50%, -50%) scale(5.6); opacity: 0; filter: blur(3px); }
        }
        /* 数字がじわっと浮かび上がる */
        @keyframes kdg-number-reveal-kf {
          0%   { opacity: 0; transform: translateY(4px) scale(0.94); filter: blur(10px); }
          60%  { opacity: 1; }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
        .kdg-number-reveal {
          animation: kdg-number-reveal-kf 700ms cubic-bezier(.2,.7,.2,1) forwards;
          will-change: transform, opacity, filter;
        }
      `}</style>
    </div>
  )
}

/* ========= Brand ========= */
function BrandLockup() {
  return (
    <div className="flex items-center gap-2 select-none">
      <img
        src="/kdg.svg" /* ← 白塗りにした kdg.svg を public 直下へ */
        alt="KDG"
        className="h-[26px] w-[26px] object-contain"
        draggable={false}
      />
      <div
        className="font-black tracking-[0.18em] bg-gradient-to-r from-white via-sky-200 to-white bg-clip-text text-transparent drop-shadow-[0_0_16px_rgba(56,189,248,.35)] text-[clamp(16px,2.6vw,22px)]"
        style={{ textShadow: '0 0 14px rgba(56,189,248,.4), 0 0 1px rgba(255,255,255,.8)' }}
      >
        BINGO
      </div>
    </div>
  )
}

/* ========= 背景：斜め “KDGBINGO” ========= */
function DiagonalWatermark() {
  return (
    <div
      className="pointer-events-none absolute left-[0vw] top-[38vh] -rotate-[11deg] select-none"
      aria-hidden
    >
      <div
        className="
          font-black
          text-[min(32vw,30vh)]
          bg-gradient-to-r from-violet-400 to-sky-300 bg-clip-text text-transparent
          opacity-10
        "
        style={{
          filter: 'drop-shadow(0 0 25px rgba(56, 191, 248, 0.15))',
          letterSpacing: '0.03em',
        }}
      >
        KDGBINGO
      </div>
    </div>
  )
}

/* ========= 中央：数字の位置から水面リップルを出す ========= */
function NumberReveal({ triggerKey, children }: { triggerKey: number; children: React.ReactNode }) {
  const [rings, setRings] = useState<number[]>([])
  const seqRef = useRef(0) // ユニークID連番（Date.now重複を避ける）

  useEffect(() => {
    if (!triggerKey) return
    // 3重リング（サイズ＆時間差で自然さ）
    const base = ++seqRef.current * 1000
    setRings(prev => [...prev, base + 0, base + 1, base + 2])

    const t1 = setTimeout(() => setRings(prev => prev.filter(k => k !== base + 0)), 2200)
    const t2 = setTimeout(() => setRings(prev => prev.filter(k => k !== base + 1)), 2350)
    const t3 = setTimeout(() => setRings(prev => prev.filter(k => k !== base + 2)), 2550)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [triggerKey])

  return (
    <div className="relative inline-block">
      {/* 波紋（数字の真下から広がる） */}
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
              background:
                'radial-gradient(circle at 50% 50%, rgba(125,211,252,.40), rgba(56,189,248,.16) 42%, rgba(56,189,248,.08) 64%, rgba(56,189,248,0) 74%)',
              boxShadow: '0 0 26px rgba(56,189,248,.38), inset 0 0 12px rgba(255,255,255,.14)',
              animation: `kdg-ripple-water ${2200 + i*150}ms cubic-bezier(.22,.66,.22,1) forwards`,
              willChange: 'transform, opacity, filter',
            }}
          />
        ))}
      </div>

      {/* 数字（子要素） */}
      <div className="relative z-[1]">{children}</div>
    </div>
  )
}

/* ========= Panel & Title ========= */
function Panel({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={[
        'relative rounded-[20px] border border-white/40 bg-white/10 p-4 shadow-[0_20px_60px_-10px_rgba(0,0,0,.6)] ring-1 ring-white/10',
        className,
      ].join(' ')}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-px rounded-[20px] opacity-25 blur-[3px]"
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

/* ========= utils ========= */
function range(a: number, b: number) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
