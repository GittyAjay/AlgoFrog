import type { ArrayState, ExecutionTrace, TraceStep } from '../types'
import { cloneArrayState, computeChangedIndices } from './changes'

export type TimelineEntry = {
  step: TraceStep
  changed: Map<string, Set<number>>
  cumulative: Map<string, Set<number>>
  summary: string
}

const summarizeStep = (
  step: TraceStep,
  changedMap: Map<string, Set<number>>,
  cumulative: Map<string, Set<number>>,
) => {
  const changedPieces: string[] = []
  changedMap.forEach((indices, arrayId) => {
    if (indices.size > 0) {
      const snippet = Array.from(indices)
        .slice(0, 3)
        .map((value) => `#${value}`)
        .join(', ')
      changedPieces.push(snippet ? `${arrayId} (${snippet})` : arrayId)
    }
  })

  if (changedPieces.length) {
    return `Updated ${changedPieces.join(' · ')}`
  }

  if (step.description) {
    return step.description
  }

  if (step.action === 'compare') return 'Comparison check'
  if (step.action === 'loop') return 'Loop iteration'
  if (step.action === 'call') return 'Function call'
  if (step.action === 'return') return 'Return result'

  const totalTouched = Array.from(cumulative.values()).reduce((acc, set) => acc + set.size, 0)
  if (totalTouched) return `${totalTouched} positions affected so far`

  return `Step ${step.index + 1}`
}

export const buildTimeline = (trace: ExecutionTrace | null): TimelineEntry[] => {
  if (!trace?.steps?.length) return []

  const entries: TimelineEntry[] = []
  let previousArrays: Map<string, ArrayState> = new Map()
  const cumulativeTracker: Map<string, Set<number>> = new Map()

  trace.steps.forEach((timelineStep) => {
    const changedMap: Map<string, Set<number>> = new Map()

    timelineStep.arrays.forEach((array) => {
      const prev = previousArrays.get(array.id)
      const changed = computeChangedIndices(prev, array)
      changedMap.set(array.id, changed)

      const cumulativeSet = cumulativeTracker.get(array.id) ?? new Set<number>()
      changed.forEach((idx) => cumulativeSet.add(idx))
      cumulativeTracker.set(array.id, cumulativeSet)
    })

    entries.push({
      step: timelineStep,
      changed: changedMap,
      cumulative: new Map(
        Array.from(cumulativeTracker.entries()).map(([key, value]) => [key, new Set(value)]),
      ),
      summary: summarizeStep(timelineStep, changedMap, cumulativeTracker),
    })

    const nextPrev: Map<string, ArrayState> = new Map()
    timelineStep.arrays.forEach((array) => {
      nextPrev.set(array.id, cloneArrayState(array))
    })
    previousArrays = nextPrev
  })

  return entries
}
