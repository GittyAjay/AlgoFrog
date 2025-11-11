import { useMemo, useState } from 'react'
import type { StoryboardProblem, StoryboardStep } from '../types/story'

export type StoryboardState = {
  problem: StoryboardProblem
  currentStep: StoryboardStep
  currentIndex: number
  previousSteps: StoryboardStep[]
  nextSteps: StoryboardStep[]
  progress: number
  totalSteps: number
}

export function useStoryboard(problem: StoryboardProblem) {
  const [index, setIndex] = useState(0)

  const state: StoryboardState = useMemo(() => {
    const currentIndex = Math.min(Math.max(index, 0), problem.steps.length - 1)
    const currentStep = problem.steps[currentIndex]

    return {
      problem,
      currentStep,
      currentIndex,
      previousSteps: problem.steps.slice(0, currentIndex),
      nextSteps: problem.steps.slice(currentIndex + 1),
      progress: Math.round(((currentIndex + 1) / problem.steps.length) * 100),
      totalSteps: problem.steps.length,
    }
  }, [index, problem])

  const next = () => setIndex((prev) => Math.min(prev + 1, problem.steps.length - 1))
  const previous = () => setIndex((prev) => Math.max(prev - 1, 0))
  const goTo = (step: number) => setIndex(Math.min(Math.max(step, 0), problem.steps.length - 1))
  const reset = () => setIndex(0)

  return {
    state,
    next,
    previous,
    goTo,
    reset,
  }
}
