import { motion } from 'framer-motion'
import clsx from 'classnames'
import { Panel } from '../../components/Panel'
import { longestSubstringStoryboard } from '../../storyboards/strings/longestSubstring'
import { useStoryboard } from '../../hooks/useStoryboard'
import type { StoryboardStep } from '../../types/story'

const defaultColors = {
  base: 'bg-[rgba(46,56,91,0.65)] text-[#e3ecff]',
  border: 'border-[rgba(255,255,255,0.08)]',
  changed: 'bg-[rgba(255,255,255,0.26)] text-[#04070f]',
  changedBorder: 'border-[#ffffff] shadow-[0_0_18px_rgba(255,255,255,0.5)]',
  touched: 'bg-[rgba(255,255,255,0.14)] text-[#f2f5ff]',
  touchedBorder: 'border-[rgba(255,255,255,0.35)]',
}

const getCellClasses = (state: 'base' | 'changed' | 'touched') => {
  if (state === 'changed') return `${defaultColors.changed} ${defaultColors.changedBorder}`
  if (state === 'touched') return `${defaultColors.touched} ${defaultColors.touchedBorder}`
  return `${defaultColors.base} ${defaultColors.border}`
}

const Cell = ({
  value,
  index,
  isChanged,
  isTouched,
  isHighlighted,
}: {
  value: unknown
  index: number
  isChanged: boolean
  isTouched: boolean
  isHighlighted: boolean
}) => {
  const state: 'base' | 'changed' | 'touched' = isChanged ? 'changed' : isTouched ? 'touched' : 'base'
  const classes = getCellClasses(state)

  return (
    <div
      className={clsx(
        'group relative flex h-20 min-w-[72px] flex-col items-center justify-center rounded-2xl border transition-all duration-150',
        classes,
        isHighlighted && !isChanged && 'ring-2 ring-offset-2 ring-offset-[#0A1020] ring-white/40',
      )}
    >
      <span className="font-mono text-lg font-semibold">{String(value)}</span>
      <span className="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/50">#{index}</span>
    </div>
  )
}

const PointerBadge = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-[#ffc860]/60 bg-[#ffc860]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#ffc860]">
    {label}
  </span>
)

const StepHighlights = ({ entry, previous }: { entry: StoryboardStep; previous: StoryboardStep | null }) => {
  return (
    <motion.div
      key={entry.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="space-y-5 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-white/50">{entry.title}</p>
          <h3 className="mt-2 text-xl font-semibold text-white">{entry.explanation}</h3>
          <p className="mt-3 text-sm text-[#AFC2FF]">{entry.question}</p>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/10 p-4 text-sm text-white/80">
        <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">What changed?</p>
        <p className="mt-1 leading-relaxed">{entry.whatChanged}</p>
        <p className="mt-3 text-[11px] uppercase tracking-[0.3em] text-white/40">Why it matters</p>
        <p className="mt-1 leading-relaxed">{entry.whyItMatters}</p>
      </div>

      {entry.data.array ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex flex-wrap items-center justify_between gap-3">
            <h4 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/70">
              {entry.data.array.label}
            </h4>
            {entry.data.array.pointers ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#ffc860]">
                {Object.entries(entry.data.array.pointers).map(([name, value]) => (
                  <PointerBadge key={name} label={`${name} → ${value}`} />
                ))}
              </div>
            ) : null}
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(86px,1fr))]">
            {entry.data.array.values.map((value, arrayIndex) => (
              <Cell
                key={`${entry.data.array?.id ?? 'array'}-${arrayIndex}`}
                value={value}
                index={arrayIndex}
                isChanged={entry.data.array?.highlight?.includes(arrayIndex) ?? false}
                isTouched={false}
                isHighlighted={entry.data.array?.highlight?.includes(arrayIndex) ?? false}
              />
            ))}
          </div>
        </div>
      ) : null}

      {entry.data.map ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <h4 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/70">
            {entry.data.map.label}
          </h4>
          <div className="mt-3 grid gap-2 md:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
            {entry.data.map.entries.map((item) => (
              <div
                key={`${entry.data.map?.id}-${item.key}`}
                className={clsx(
                  'flex items-center justify_between rounded-lg border px-3 py-2 text-sm transition',
                  entry.data.map?.highlight?.includes(item.key)
                    ? 'border-[#7bdfff] bg-[#7bdfff]/20 text-white'
                    : 'border-white/10 bg-white/5 text-white/70',
                )}
              >
                <span className="font-semibold">{item.key}</span>
                <span className="font-mono text-sm">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {entry.data.metric ? (
        <div className="grid gap-2 md:grid-cols-3">
          {entry.data.metric.map((item) => (
            <div key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/70">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">{item.label}</p>
              <p className="mt-1 font-mono text-lg text-white">{item.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {previous ? (
        <div className="rounded-xl border border-white/5 bg-black/20 p-4 text-sm text-white/70">
          <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">Previously</p>
          <p className="mt-1 font-medium text-white/80">{previous.whatChanged}</p>
        </div>
      ) : null}

      {entry.hint ? (
        <div className="rounded-xl border border-dashed border-white/20 bg-white/5 p-4 text-sm text-white/60">
          <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">Hint for prediction</p>
          <p className="mt-1 leading-relaxed">{entry.hint}</p>
        </div>
      ) : null}
    </motion.div>
  )
}

const StepTrail = ({ entries, variant }: { entries: StoryboardStep[]; variant: 'past' | 'future' }) => {
  if (!entries.length) return null
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/2 p-4">
      <h4 className="text-xs uppercase tracking-[0.35em] text-white/40">
        {variant === 'past' ? 'What happened earlier' : 'Coming up soon'}
      </h4>
      <ul className="space-y-2 text-sm text-white/70">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-lg bg-white/5 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.3em] text-white/40">
              <span>{entry.title}</span>
            </div>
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
    <Panel
      title={state.problem.title}
      description={state.problem.description}
      action={
        <div className="flex items-center gap-3 text-xs text-white/70">
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono uppercase tracking-[0.3em]">
            {state.progress}% logic completed
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono uppercase tracking-[0.3em]">
            Step {state.currentIndex + 1} / {state.totalSteps}
          </span>
        </div>
      }
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0C1120] via-[#111b30] to-[#0C0F18]">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top,_rgba(92,108,255,0.25),_transparent_60%)]" />
        <div className="relative flex flex-col gap-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-white/70">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={previous}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 transition hover:border-white/30 hover:text-white"
              >
                ⏮ Back
              </button>
              <button
                type="button"
                onClick={next}
                className="rounded-xl border border-white/10 bg-[#5C6CFF]/20 px-4 py-2 text-[#AFC2FF] transition hover:border-[#5C6CFF] hover:text-white"
              >
                Next ⏭
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-white/70">
                <p className="text-xs uppercase tracking-[0.35em] text-white/40">Mental Model</p>
                <ul className="mt-2 space-y-2 text-sm leading-relaxed">
                  <li>- Focus on the highlighted move happening now.</li>
                  <li>- Colored tiles show which values changed or were touched earlier.</li>
                  <li>- Earlier and next cards keep the bigger strategy visible.</li>
                </ul>
              </div>
              <StepHighlights entry={currentEntry} previous={previousEntry} />
            </div>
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


