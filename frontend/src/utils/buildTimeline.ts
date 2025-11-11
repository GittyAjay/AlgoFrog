import type { ArrayState, ExecutionTrace, TraceAction, TraceStep } from '../types'
import { cloneArrayState, computeChangedIndices } from './changes'

export type TimelineEntry = {
  step: TraceStep
  changed: Map<string, Set<number>>
  cumulative: Map<string, Set<number>>
  summary: string
  variableChanges: VariableChange[]
}

export type VariableChange = {
  name: string
  kind: 'initialized' | 'updated' | 'cleared'
  previous?: unknown
  current?: unknown
}

const ACTION_LABELS: Record<TraceAction, string> = {
  assign: 'Assignment',
  compare: 'Comparison',
  loop: 'Loop',
  return: 'Return',
  call: 'Function Call',
  swap: 'Swap',
  pointer: 'Pointer',
  log: 'Log',
}

const DESCRIPTION_LABELS: Record<string, string> = {
  VariableDeclaration: 'Declare a new variable',
  ExpressionStatement: 'Evaluate an expression',
  IfStatement: 'Check a conditional branch',
  ForStatement: 'Prepare loop iteration',
  WhileStatement: 'Evaluate loop condition',
  DoWhileStatement: 'Execute do-while iteration',
  ForInStatement: 'Iterate over object keys',
  ForOfStatement: 'Iterate over iterable values',
  ReturnStatement: 'Return from the current function',
  SwitchStatement: 'Evaluate a switch statement',
}

const toValuePreview = (value: unknown) => {
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (typeof value === 'string') {
    const trimmed = value.length > 24 ? `${value.slice(0, 21)}…` : value
    return `"${trimmed}"`
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  try {
    const json = JSON.stringify(value)
    if (!json) return 'value'
    return json.length > 32 ? `${json.slice(0, 29)}…` : json
  } catch {
    return 'value'
  }
}

function valuesEqual(left: unknown, right: unknown) {
  if (left === right) return true
  if (typeof left !== typeof right) return false
  if (left === null || right === null) return left === right
  if (typeof left !== 'object' || typeof right !== 'object') return false
  try {
    return JSON.stringify(left) === JSON.stringify(right)
  } catch {
    return false
  }
}

const humanizeDescription = (description: string | undefined, action: TraceAction) => {
  if (!description) return undefined
  const mapped = DESCRIPTION_LABELS[description]
  if (mapped) return mapped
  const spaced = description.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim()
  if (!spaced.length) return formatActionLabel(action)
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase()
}

export const formatActionLabel = (action: TraceAction) => {
  return ACTION_LABELS[action] ?? action.charAt(0).toUpperCase() + action.slice(1)
}

export const formatVariableChange = (change: VariableChange) => {
  if (change.kind === 'initialized') {
    return `Initialized ${change.name} = ${toValuePreview(change.current)}`
  }
  if (change.kind === 'cleared') {
    const previous = change.previous !== undefined ? ` (was ${toValuePreview(change.previous)})` : ''
    return `Cleared ${change.name}${previous}`
  }
  const previous = change.previous !== undefined ? toValuePreview(change.previous) : '—'
  return `Updated ${change.name}: ${previous} → ${toValuePreview(change.current)}`
}

const summarizeStep = (
  step: TraceStep,
  changedMap: Map<string, Set<number>>,
  cumulative: Map<string, Set<number>>,
  variableChanges: VariableChange[],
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

  if (variableChanges.length) {
    const formatted = variableChanges.slice(0, 3).map((change) => formatVariableChange(change))
    const extra = variableChanges.length - formatted.length
    return extra > 0 ? `${formatted.join('; ')}; +${extra} more change${extra > 1 ? 's' : ''}` : formatted.join('; ')
  }

  if (step.description) {
    const friendly = humanizeDescription(step.description, step.action)
    if (friendly) return friendly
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
  let previousVariables: Map<string, unknown> = new Map()
  const cumulativeTracker: Map<string, Set<number>> = new Map()

  trace.steps.forEach((timelineStep) => {
    const changedMap: Map<string, Set<number>> = new Map()
    const variableChanges: VariableChange[] = []
    const currentVariables: Map<string, unknown> = new Map()

    timelineStep.arrays.forEach((array) => {
      const prev = previousArrays.get(array.id)
      const changed = computeChangedIndices(prev, array)
      changedMap.set(array.id, changed)

      const cumulativeSet = cumulativeTracker.get(array.id) ?? new Set<number>()
      changed.forEach((idx) => cumulativeSet.add(idx))
      cumulativeTracker.set(array.id, cumulativeSet)
    })

    timelineStep.variables.forEach((variable) => {
      currentVariables.set(variable.name, variable.value)
      if (!previousVariables.has(variable.name)) {
        variableChanges.push({
          name: variable.name,
          kind: 'initialized',
          current: variable.value,
        })
        return
      }
      const previousValue = previousVariables.get(variable.name)
      if (!valuesEqual(previousValue, variable.value)) {
        variableChanges.push({
          name: variable.name,
          kind: 'updated',
          previous: previousValue,
          current: variable.value,
        })
      }
    })

    previousVariables.forEach((value, name) => {
      if (!currentVariables.has(name)) {
        variableChanges.push({
          name,
          kind: 'cleared',
          previous: value,
        })
      }
    })

    entries.push({
      step: timelineStep,
      changed: changedMap,
      cumulative: new Map(
        Array.from(cumulativeTracker.entries()).map(([key, value]) => [key, new Set(value)]),
      ),
      summary: summarizeStep(timelineStep, changedMap, cumulativeTracker, variableChanges),
      variableChanges,
    })

    const nextPrev: Map<string, ArrayState> = new Map()
    timelineStep.arrays.forEach((array) => {
      nextPrev.set(array.id, cloneArrayState(array))
    })
    previousArrays = nextPrev
    previousVariables = currentVariables
  })

  return entries
}
