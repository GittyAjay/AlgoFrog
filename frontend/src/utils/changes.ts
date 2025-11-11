import type { ArrayState } from '../types'

export const cloneArrayState = (array: ArrayState): ArrayState => ({
  ...array,
  values: Array.isArray(array.values) ? [...array.values] : array.values,
  highlightIndices: array.highlightIndices ? [...array.highlightIndices] : undefined,
  pointerMap: array.pointerMap ? { ...array.pointerMap } : undefined,
})

export const computeChangedIndices = (prev?: ArrayState, next?: ArrayState): Set<number> => {
  const changed = new Set<number>()
  if (!prev || !next) return changed
  const length = Math.max(prev.values.length, next.values.length)
  for (let i = 0; i < length; i += 1) {
    if (prev.values[i] !== next.values[i]) {
      changed.add(i)
    }
  }
  return changed
}


