import { motion } from 'framer-motion'
import clsx from 'classnames'
import { Panel } from '../../components/Panel'
import { longestSubstringStoryboard } from '../../storyboards/strings/longestSubstring'
import { useStoryboard } from '../../hooks/useStoryboard'
import type { StoryboardStep } from '../../types/story'

const defaultColors = {
  base: 'bg-[rgba(46,56,91,0.65)] text-[#e3ecff]',
  border: 'border-[rgba(255,255,255,0.08)]',
  changed: 'bg-[rgba(255,255,255,0.26)] text-[#04070f]'
}

const getCellClasses = (state: 'base' | 'changed') =>
  state === 'changed' ? `${defaultColors.changed} ${defaultColors.border}` : `${defaultColors.base} ${defaultColors.border}`

const Cell = ({ value, index, isChanged }: { value: unknown; index: number; isChanged: boolean }) => (
  <div
    className={clsx(
      'flex h-16 min-w-[72px] flex-col items-center justify-center rounded-xl border text-sm font-semibold transition-all',
      getCellClasses(isChanged ? 'changed' : 'base'),
    )}
  >
    <span className="font-mono text-lg">{String(value)}</span>
    <span className="text-[10px] uppercase tracking-[0.3em] text-white/50">#{index}</span>
  </div>
)

const PointerBadge = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.3em] text-white/60">
    {label}
  </span>
)

const StepHighlights = ({ entry, previous }: { entry: StoryboardStep; previous: StoryboardStep | null }) => {
  const arrayState = entry.data.array
  const mapState = entry.data.map
  const metricState = entry.data.metric

  return (
    <motion.div
      key={entry.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="rounded-2xl border border-white/8 bg-white/5 p-4 backdrop-blur"
    >
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.35em] text-white/40">{entry.title}</p>
            <h3 className="text-lg font-semibold text-white">{entry.explanation}</h3>
            <p className="mt-1 text-sm text-[#AFC2FF]">{entry.question}</p>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/70">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">What changed</p>
              <p className="mt-1 leading-relaxed">{entry.whatChanged}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/70">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">Why it matters</p>
              <p className="mt-1 leading-relaxed">{entry.whyItMatters}</p>
            </div>
          </div>
          {entry.hint ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-white/5 p-3 text-sm text-[#BFD4FF]">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/30">Think ahead</p>
              <p className="mt-1 leading-relaxed">{entry.hint}</p>
            </div>
          ) : null}
          {previous ? (
            <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs text-white/60">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/30">Previously</p>
              <p className="mt-1">{previous.whatChanged}</p>
            </div>
          ) : null}
        </div>
        <div className="space-y-3">
          {arrayState ? (
            <div className="rounded-xl border border-white/10 bg-black/25 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.3em] text-white/40">
                <span>{arrayState.label}</span>
                {arrayState.pointers ? (
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(arrayState.pointers).map(([name, value]) => (
                      <PointerBadge key={name} label={`${name} → ${value}`} />
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="mt-2 grid gap-2 md:grid-cols-[repeat(auto-fit,minmax(70px,1fr))]">
                {arrayState.values.map((value, arrayIndex) => (
                  <Cell
                    key={`${arrayState.id}-${arrayIndex}`}
                    value={value}
                    index={arrayIndex}
                    isChanged={arrayState.highlight?.includes(arrayIndex) ?? false}
                  />
                ))}
              </div>
            </div>
          ) : null}
          {mapState ? (
            <div className="rounded-xl border border-white/10 bg-black/25 p-3">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">{mapState.label}</p>
              <div className="mt-2 grid gap-2 md:grid-cols-[repeat(auto-fit,minmax(120px,1fr))] text-sm text-white/70">
                {mapState.entries.map((item) => (
                  <div
                    key={`${mapState.id}-${item.key}`}
                    className={clsx(
                      'flex items-center justify-between rounded-lg border px-3 py-2',
                      mapState.highlight?.includes(item.key)
                        ? 'border-[#7bdfff] bg-[#7bdfff]/20 text-white'
                        : 'border-white/10 bg-white/5',
                    )}
                  >
                    <span className="font-semibold">{item.key}</span>
                    <span className="font-mono">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {metricState ? (
            <div className="grid gap-2 md:grid-cols-2 text-sm text-white/70">
              {metricState.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">{item.label}</p>
                  <p className="mt-1 font-mono text-lg text-white">{item.value}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  )
}

const StepTrail = ({ entries, variant }: { entries: StoryboardStep[]; variant: 'past' | 'future' }) => {
  if (!entries.length) return null
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/2 p-4">
      <h4 className="text-xs uppercase tracking-[0.35em] text-white/40">
        {variant === 'past' ? 'What happened earlier' : 'Coming up next'}
      </h4>
      <ul className="space-y-2 text-sm text-white/70">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-lg bg-white/5 px-3 py-2">
            <div className="text-[11px] uppercase tracking-[0.3em] text-white/40">{entry.title}</div>
            <p className="mt-1 font-medium text-white/80">{entry.whatChanged}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TraceCanvas() {
  const { state, next, previous } = useStoryboard(longestSubstringStoryboard)

  const currentEntry = state.currentStep
  const previousEntry = state.previousSteps.at(-1) ?? null
  const previousTrail = state.previousSteps.slice(-3)
  const futureTrail = state.nextSteps.slice(0, 3)

  return (
    <Panel title={state.problem.title} description={state.problem.description}>
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0C1120] via-[#111b30] to-[#0C0F18]">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top,_rgba(92,108,255,0.25),_transparent_60%)]" />
        <div className="relative flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-white/70">
              <span className="rounded-full bg-white/10 px-3 py-1 font-mono uppercase tracking-[0.3em]">
                {state.progress}%
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 font-mono uppercase tracking-[0.3em]">
                Step {state.currentIndex + 1} / {state.totalSteps}
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <button
                type="button"
                onClick={previous}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/70 transition hover:border-white/30 hover:text-white"
              >
                ⏮ Back
              </button>
              <button
                type="button"
                onClick={next}
                className="rounded-xl border border-[#5C6CFF]/40 bg-[#5C6CFF]/20 px-4 py-2 text-[#AFC2FF] transition hover:border-[#5C6CFF] hover:text-white"
              >
                Next ⏭
              </button>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
            <StepHighlights entry={currentEntry} previous={previousEntry} />
            <div className="space-y-4">
              <StepTrail entries={[...previousTrail].reverse()} variant="past" />
              <StepTrail entries={futureTrail} variant="future" />
            </div>
          </div>
        </div>
      </div>
    </Panel>
  )
}


