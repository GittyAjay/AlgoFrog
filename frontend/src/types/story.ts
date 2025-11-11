export type StoryboardCategory =
  | 'Arrays'
  | 'Strings'
  | 'Dynamic Programming'
  | 'Graphs'
  | 'Recursion'
  | 'Searching'
  | 'Sorting'

export type StoryboardDataState = {
  array?: {
    id: string
    label: string
    values: Array<string | number>
    pointers?: Record<string, number>
    highlight?: number[]
  }
  map?: {
    id: string
    label: string
    entries: Array<{ key: string; value: number }>
    highlight?: string[]
  }
  metric?: Array<{ id: string; label: string; value: string | number }>
}

export type StoryboardStep = {
  id: string
  title: string
  question: string
  explanation: string
  whatChanged: string
  whyItMatters: string
  hint?: string
  data: StoryboardDataState
  variables?: Array<{ name: string; value: unknown }>
}

export type StoryboardProblem = {
  id: string
  title: string
  category: StoryboardCategory
  description: string
  steps: StoryboardStep[]
}
