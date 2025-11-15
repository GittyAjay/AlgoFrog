import { useAtomValue, useSetAtom } from 'jotai'
import { useMutation } from '@tanstack/react-query'
import { runAlgorithm } from '../lib/api-client'
import {
  codeAtom,
  currentStepIndexAtom,
  initialInputAtom,
  runInputsAtom,
  traceAtom,
  executionModeAtom,
  normalRunResultAtom,
  liveOutputAtom,
} from '../state/atoms'
import type { ExecutionTrace, NormalRunResult } from '../types'

export function useTraceRunner() {
  const inputs = useAtomValue(runInputsAtom)
  const setTrace = useSetAtom(traceAtom)
  const setNormalRunResult = useSetAtom(normalRunResultAtom)
  const setLiveOutput = useSetAtom(liveOutputAtom)
  const setCurrentIndex = useSetAtom(currentStepIndexAtom)
  const currentCode = useAtomValue(codeAtom)
  const currentInput = useAtomValue(initialInputAtom)
  const executionMode = useAtomValue(executionModeAtom)

  const mutation = useMutation({
    mutationKey: ['run-algorithm', currentCode, currentInput, executionMode],
    mutationFn: async () => {
      if (executionMode === 'live') {
        // Reset live output
        setLiveOutput({ stdout: '', stderr: '', isRunning: true })
        
        // Handle live streaming
        await runAlgorithm(inputs, (type, data, metadata) => {
          setLiveOutput((prev) => {
            if (type === 'stdout') {
              return { ...prev, stdout: prev.stdout + data }
            } else if (type === 'stderr') {
              return { ...prev, stderr: prev.stderr + data }
            } else if (type === 'error') {
              return { ...prev, stderr: prev.stderr + data, isRunning: false }
            } else if (type === 'done') {
              return {
                ...prev,
                isRunning: false,
                exitCode: metadata?.exitCode,
                durationMs: metadata?.durationMs,
              }
            }
            return prev
          })
        })
        return null
      } else {
        return runAlgorithm(inputs)
      }
    },
    onSuccess: (data) => {
      if (executionMode === 'dry-run') {
        setTrace(data as ExecutionTrace)
        setCurrentIndex(0)
        setNormalRunResult(null)
        setLiveOutput({ stdout: '', stderr: '', isRunning: false })
      } else if (executionMode === 'normal-run') {
        setNormalRunResult(data as NormalRunResult)
        setTrace(null)
        setCurrentIndex(0)
        setLiveOutput({ stdout: '', stderr: '', isRunning: false })
      }
    },
    onError: () => {
      if (executionMode === 'live') {
        setLiveOutput((prev) => ({ ...prev, isRunning: false }))
      }
    },
  })

  return {
    run: mutation.mutateAsync,
    ...mutation,
  }
}


