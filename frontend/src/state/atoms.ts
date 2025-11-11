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
]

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
}))

export const hasTraceAtom = atom((get) => Boolean(get(traceAtom)?.steps?.length))
export const currentStepAtom = atom((get) => {
  const trace = get(traceAtom)
  const index = get(currentStepIndexAtom)
  return trace?.steps?.[index] ?? null
})


