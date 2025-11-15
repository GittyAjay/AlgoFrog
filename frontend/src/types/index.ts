export type LanguageId = 'javascript' | 'cpp' | 'c' | 'java' | 'python' | 'typescript'

export type LanguageOption = {
  id: LanguageId
  label: string
  monaco: string
}

export type TraceAction =
  | 'compare'
  | 'swap'
  | 'assign'
  | 'loop'
  | 'call'
  | 'return'
  | 'log'
  | 'pointer'

export type PointerMap = Record<string, number>

export type ArrayState = {
  id: string
  label: string
  values: number[]
  highlightIndices?: number[]
  pointerMap?: PointerMap
}

export type VariableState = {
  name: string
  value: unknown
  highlight?: boolean
}

export type TraceStep = {
  id: string
  index: number
  line: number
  action: TraceAction
  codeFrame?: string
  description?: string
  variables: VariableState[]
  arrays: ArrayState[]
  timestamp: number
}

export type ExecutionTrace = {
  algorithmName: string
  language: LanguageId
  steps: TraceStep[]
  durationMs: number
  metadata?: Record<string, unknown>
}

export type PlayerState = {
  isPlaying: boolean
  speed: number
  lastUpdated: number
}

export type ExecutionMode = 'dry-run' | 'normal-run' | 'live'

export type RunInputs = {
  code: string
  language: LanguageId
  input: string
  mode?: ExecutionMode
}

export type NormalRunResult = {
  output: string
  error?: string
  exitCode: number
  durationMs: number
}

export type AlgorithmExample = {
  id: string
  title: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  description: string
  categories: string[]
  code: string
  input: string
  algorithmName: string
}

export type ExplainRequest = {
  trace: ExecutionTrace
  focusStepIndex?: number
  question?: string
}

export type ExplainResponse = {
  reasoning: string
  highlights?: {
    stepIndex: number
    summary: string
  }[]
  suggestedQuestions?: string[]
}


