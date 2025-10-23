
// app/draw-screen/layout.tsx
export const dynamic = 'force-dynamic' // 任意（SSR固定）

export default function DrawScreenLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen w-screen max-w-none overflow-hidden bg-gray-50">
      {children}
    </main>
  )
}
