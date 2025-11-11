import { Github, Share2, Volume2 } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { hasTraceAtom, traceAtom } from '../state/atoms'

export function AppHeader() {
  const trace = useAtomValue(traceAtom)
  const hasTrace = useAtomValue(hasTraceAtom)

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-surface/70 px-6 py-4 backdrop-blur-2xl">
      <div>
        <div className="flex items-center gap-2 text-sm uppercase tracking-[0.35em] text-white/50">
          <span className="inline-flex h-2 w-2 animate-pulse-glow rounded-full bg-accent shadow-[0_0_12px_rgba(92,108,255,.75)]" />
          AlgoVision
        </div>
        <h1 className="mt-1 text-2xl font-semibold text-white">AI-Powered DSA Visualizer & Dry-run Studio</h1>
        <p className="text-sm text-white/60">
          Instrument, simulate, and interrogate algorithms step-by-step with animated execution and an AI mentor.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/70 transition hover:border-white/30 hover:text-white"
        >
          <Github className="size-4" />
          GitHub
        </button>

        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/70 transition hover:border-white/30 hover:text-white"
        >
          <Volume2 className="size-4 text-accent" />
          Voice Narration
        </button>

        <button
          type="button"
          disabled={!hasTrace}
          className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-accent/30 transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Share2 className="size-4" />
          Share Simulation
        </button>

        <div className="rounded-full border border-accent/40 bg-accent/10 px-4 py-2 text-xs uppercase tracking-wide text-accent">
          {trace?.algorithmName ?? 'No trace yet'}
        </div>
      </div>
    </header>
  )
}


