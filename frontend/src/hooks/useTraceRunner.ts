import { useAtomValue, useSetAtom } from 'jotai'
import { useMutation } from '@tanstack/react-query'
import { runAlgorithm } from '../lib/api-client'
import {
  codeAtom,
  currentStepIndexAtom,
  initialInputAtom,
  runInputsAtom,
  traceAtom,
} from '../state/atoms'

export function useTraceRunner() {
  const inputs = useAtomValue(runInputsAtom)
  const setTrace = useSetAtom(traceAtom)
  const setCurrentIndex = useSetAtom(currentStepIndexAtom)
  const currentCode = useAtomValue(codeAtom)
  const currentInput = useAtomValue(initialInputAtom)

  const mutation = useMutation({
    mutationKey: ['run-algorithm', currentCode, currentInput],
    mutationFn: async () => runAlgorithm(inputs),
    onSuccess: (data) => {
      setTrace(data)
      setCurrentIndex(0)
    },
  })

  return {
    run: mutation.mutateAsync,
    ...mutation,
  }
}


