import { motion } from 'framer-motion'
import clsx from 'classnames'
import { useMemo } from 'react'
import { useAtom, useAtomValue } from 'jotai'
import { Panel } from '../../components/Panel'
import { currentStepAtom, currentStepIndexAtom, traceAtom } from '../../state/atoms'
import {
  buildTimeline,
  formatActionLabel,
  formatVariableChange,
  type TimelineEntry,
} from '../../utils/buildTimeline'

const defaultColors = {
  base: 'bg-[rgba(46,56,91,0.65)] text-[#e3ecff]',
  border: 'border-[rgba(255,255,255,0.08)]',
  changed: 'bg-[rgba(255,255,255,0.26)] text-[#04070f]',
  changedBorder: 'border-[#ffffff] shadow-[0_0_16px_rgba(255,255,255,0.45)]',
  touched: 'bg-[rgba(255,255,255,0.14)] text-[#f2f5ff]',
  touchedBorder: 'border-[rgba(255,255,255,0.35)]',
}

const getCellClasses = (state: 'base' | 'changed' | 'touched') => {
  if (state === 'changed') return `${defaultColors.changed} ${defaultColors.changedBorder}`
  if (state === 'touched') return `${defaultColors.touched} ${defaultColors.touchedBorder}`
  return `${defaultColors.base} ${defaultColors.border}`
}

const describeAction = (entry: TimelineEntry) => {
  switch (entry.step.action) {
    case 'assign':
      return 'Value updated in place.'
    case 'compare':
      return 'Comparison guides the next decision.'
    case 'loop':
      return 'Loop iteration progressing through the data.'
    case 'return':
      return 'Algorithm produced a result.'
    case 'call':
      return 'Function call triggered helper logic.'
    case 'swap':
      return 'Swapped values to reorder the data set.'
    case 'pointer':
      return "Pointer moved to track the algorithm's position."
    case 'log':
      return 'Captured log output for debugging context.'
    default:
      return 'Tracking the algorithm state.'
  }
}

const formatChangedSummary = (entry: TimelineEntry) => {
  const pieces: string[] = []
  entry.changed.forEach((indices, arrayId) => {
    if (!indices.size) return
    const preview = Array.from(indices)
      .slice(0, 3)
      .map((idx) => `#${idx}`)
      .join(', ')
    pieces.push(preview ? `${arrayId} (${preview})` : arrayId)
  })
  if (entry.variableChanges.length) {
    const variablePieces = entry.variableChanges.slice(0, 2).map((change) => formatVariableChange(change))
    const extra = entry.variableChanges.length - variablePieces.length
    const variablesSummary = `Variables: ${variablePieces.join('; ')}${extra > 0 ? `, +${extra} more` : ''}`
    pieces.push(variablesSummary)
  }
  return pieces.length ? pieces.join(' • ') : 'No state mutations this step.'
}

const Cell = ({
  value,
  index,
  isChanged,
  isTouched,
}: {
  value: unknown
  index: number
  isChanged: boolean
  isTouched: boolean
}) => {
  const state: 'base' | 'changed' | 'touched' = isChanged ? 'changed' : isTouched ? 'touched' : 'base'
  const classes = getCellClasses(state)

  return (
    <div
      className={clsx(
        'flex h-16 min-w-[72px] flex-col items-center justify-center rounded-xl border text-sm font-semibold transition-all',
        classes,
      )}
    >
      <span className="font-mono text-lg">{String(value)}</span>
      <span className="text-[10px] uppercase tracking-[0.3em] text-white/50">#{index}</span>
    </div>
  )
}

const PointerBadge = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.3em] text-white/60">
    {label}
  </span>
)

const StepHighlights = ({ entry, previous }: { entry: TimelineEntry; previous: TimelineEntry | null }) => {
  return (
    <motion.div
      key={entry.step.id ?? `step-${entry.step.index}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="rounded-2xl border border-white/8 bg-white/5 p-4 backdrop-blur"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.35em] text-white/40">
            {formatActionLabel(entry.step.action)} · Line {entry.step.line}
          </p>
          <h3 className="mt-1 text-xl font-semibold text-white">{entry.summary}</h3>
          <p className="mt-2 text-sm text-[#B9C7FF]">{describeAction(entry)}</p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-white/70">
          Step {entry.step.index + 1}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/70">
          <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">What changed</p>
          <p className="mt-1 leading-relaxed">{formatChangedSummary(entry)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white/70">
          <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">Why it matters</p>
          <p className="mt-1 leading-relaxed">{describeAction(entry)}</p>
        </div>
      </div>

      {entry.step.variables.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {entry.step.variables.map((variable) => (
            <div key={variable.name} className="rounded-xl border border-white/10 bg-white/8 p-3 text-sm text-white/80">
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/50">{variable.name}</p>
              <p className="mt-1 font-mono text-base text-white">
                {variable.value === undefined ? '—' : JSON.stringify(variable.value)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {entry.step.arrays.length ? (
        <div className="mt-4 space-y-3">
          {entry.step.arrays.map((array) => {
            const changedSet = entry.changed.get(array.id) ?? new Set<number>()
            const cumulativeSet = entry.cumulative.get(array.id) ?? new Set<number>()
            const touchedSet = new Set<number>()
            cumulativeSet.forEach((value) => {
              if (!changedSet.has(value)) touchedSet.add(value)
            })
            const pointers = Object.entries(array.pointerMap ?? {})

            return (
              <div key={`${entry.step.id ?? entry.step.index}-${array.id}`} className="rounded-xl border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-center justify_between gap-3 text-[11px] uppercase tracking-[0.3em] text-white/50">
                  <span>{array.label}</span>
                  {pointers.length ? (
                    <div className="flex flex-wrap gap-2">
                      {pointers.map(([name, idx]) => (
                        <PointerBadge key={name} label={`${name} → ${idx}`} />
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="mt-3 grid gap-2 md:grid-cols-[repeat(auto-fit,minmax(70px,1fr))]">
                  {array.values.map((value, arrayIndex) => (
                    <Cell
                      key={`${array.id}-${arrayIndex}`}
                      value={value}
                      index={arrayIndex}
                      isChanged={changedSet.has(arrayIndex)}
                      isTouched={touchedSet.has(arrayIndex)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      {previous ? (
        <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-white/70">
          <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">Previously</p>
          <p className="mt-1">{previous.summary}</p>
        </div>
      ) : null}
    </motion.div>
  )
}

const StepTrail = ({ entries, variant }: { entries: TimelineEntry[]; variant: 'past' | 'future' }) => {
  if (!entries.length) return null
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/2 p-4">
      <h4 className="text-xs uppercase tracking-[0.35em] text-white/40">
        {variant === 'past' ? 'What happened earlier' : 'Coming up next'}
      </h4>
      <ul className="space-y-2 text-sm text-white/70">
        {entries.map((entry) => (
          <li key={entry.step.id ?? `trail-${entry.step.index}`} className="rounded-lg bg-white/5 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.3em] text-white/40">
              <span>Step {entry.step.index + 1}</span>
              <span>{formatActionLabel(entry.step.action)}</span>
            </div>
            <p className="mt-1 font-medium text-white/80">{entry.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TraceCanvas() {
  const trace = useAtomValue(traceAtom)
  const [currentIndex, setCurrentIndex] = useAtom(currentStepIndexAtom)
  const currentStep = useAtomValue(currentStepAtom)

  const timeline = useMemo(() => buildTimeline(trace), [trace])
  const totalSteps = timeline.length

  const safeIndex = Math.min(Math.max(currentIndex, 0), Math.max(totalSteps - 1, 0))
  const currentEntry = timeline[safeIndex] ?? null
  const previousEntry = safeIndex > 0 ? timeline[safeIndex - 1] ?? null : null
  const previousTrail = timeline.slice(Math.max(0, safeIndex - 3), safeIndex)
  const futureTrail = timeline.slice(safeIndex + 1, safeIndex + 4)
  const progress = totalSteps ? Math.round(((safeIndex + 1) / totalSteps) * 100) : 0

  const goTo = (nextIndex: number) => {
    if (!totalSteps) return
    setCurrentIndex(Math.min(Math.max(nextIndex, 0), totalSteps - 1))
  }

  const goPrevious = () => goTo(safeIndex - 1)
  const goNext = () => goTo(safeIndex + 1)

  return (
    <Panel
      title={trace?.algorithmName ?? 'Execution Visualizer'}
      description={trace?.steps?.length ? 'Step-by-step reasoning generated from your latest dry run.' : 'Run a dry run to generate a trace-driven story.'}
      action={
        <div className="flex items-center gap-3 text-xs text-white/70">
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono uppercase tracking-[0.3em]">
            {totalSteps ? `${progress}% complete` : 'Awaiting trace'}
          </span>
          {currentStep ? (
            <span className="rounded-full bg-white/10 px-3 py-1 font-mono uppercase tracking-[0.3em]">
              Step {safeIndex + 1} / {totalSteps}
            </span>
          ) : null}
        </div>
      }
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0C1120] via-[#111b30] to-[#0C0F18]">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top,_rgba(92,108,255,0.25),_transparent_60%)]" />
        <div className="relative flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <button
                type="button"
                onClick={goPrevious}
                disabled={safeIndex <= 0}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/70 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                ⏮ Back
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={safeIndex >= totalSteps - 1}
                className="rounded-xl border border-[#5C6CFF]/40 bg-[#5C6CFF]/20 px-4 py-2 text-[#AFC2FF] transition hover:border-[#5C6CFF] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next ⏭
              </button>
            </div>
            {currentStep ? (
              <div className="flex items-center gap-2 text-xs text-white/60">
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono uppercase tracking-[0.3em]">
                  Line {currentStep.line}
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono uppercase tracking-[0.3em]">
                  {formatActionLabel(currentStep.action)}
                </span>
              </div>
            ) : null}
          </div>

          {!currentEntry ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center text-white/60">
              <p className="text-sm">Trigger a dry run from the editor to populate this view.</p>
              <p className="text-xs uppercase tracking-[0.35em] text-white/40">Visual explanations appear instantly once a trace is available.</p>
            </div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
              <StepHighlights entry={currentEntry} previous={previousEntry} />
              <div className="space-y-4">
                <StepTrail entries={[...previousTrail].reverse()} variant="past" />
                <StepTrail entries={futureTrail} variant="future" />
              </div>
            </div>
          )}
        </div>
      </div>
    </Panel>
  )
}


