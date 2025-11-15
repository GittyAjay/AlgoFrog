import { atom } from 'jotai'
import type {
  AlgorithmExample,
  ExecutionTrace,
  LanguageOption,
  PlayerState,
  RunInputs,
} from '../types'

export const languageOptions: LanguageOption[] = [
  { id: 'javascript', label: 'JavaScript', monaco: 'javascript' },
  { id: 'typescript', label: 'TypeScript', monaco: 'typescript' },
  { id: 'python', label: 'Python', monaco: 'python' },
  { id: 'cpp', label: 'C++', monaco: 'cpp' },
  { id: 'c', label: 'C', monaco: 'c' },
  { id: 'java', label: 'Java', monaco: 'java' },
]

export type ExecutionMode = 'dry-run' | 'normal-run' | 'live'
export const executionModeAtom = atom<ExecutionMode>('dry-run')
export const normalRunResultAtom = atom<{ output: string; error?: string; exitCode: number; durationMs: number } | null>(null)
export const liveOutputAtom = atom<{ stdout: string; stderr: string; exitCode?: number; durationMs?: number; isRunning: boolean }>({
  stdout: '',
  stderr: '',
  isRunning: false,
})

export const codeAtom = atom<string>('')
export const initialInputAtom = atom<string>('[]')
export const activeLanguageAtom = atom<LanguageOption>(languageOptions[0])

export const traceAtom = atom<ExecutionTrace | null>(null)
export const currentStepIndexAtom = atom<number>(0)

export const playerAtom = atom<PlayerState>({
  isPlaying: false,
  speed: 1,
  lastUpdated: Date.now(),
})

export const examplesAtom = atom<AlgorithmExample[]>([])
export const selectedExampleAtom = atom<AlgorithmExample | null>(null)

export const runInputsAtom = atom<RunInputs>((get) => ({
  code: get(codeAtom),
  language: get(activeLanguageAtom).id,
  input: get(initialInputAtom),
  mode: get(executionModeAtom),
}))

export const hasTraceAtom = atom((get) => Boolean(get(traceAtom)?.steps?.length))
export const currentStepAtom = atom((get) => {
  const trace = get(traceAtom)
  const index = get(currentStepIndexAtom)
  return trace?.steps?.[index] ?? null
})

export const editorFullScreenAtom = atom<boolean>(false)
export const aiChatFullScreenAtom = atom<boolean>(false)

export type LayoutMode = 'stacked' | 'side-by-side' | 'output-only'
export const layoutModeAtom = atom<LayoutMode>('stacked')


