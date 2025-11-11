import type { StoryboardProblem, StoryboardCategory } from '../types/story'
import { longestSubstringStoryboard } from './strings/longestSubstring'

export const storyboardProblems: StoryboardProblem[] = [longestSubstringStoryboard]

export const getStoryboardById = (id: string): StoryboardProblem | undefined =>
  storyboardProblems.find((problem) => problem.id === id)

export const getCategories = (): StoryboardCategory[] => {
  const categories = new Set<StoryboardCategory>()
  storyboardProblems.forEach((problem) => categories.add(problem.category))
  return Array.from(categories)
}
