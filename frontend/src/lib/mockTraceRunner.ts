import { defaultExamples, exampleTraceMap, findTraceBySignature } from '../examples/examples'
import type { ExecutionTrace, RunInputs } from '../types'

export async function runTraceLocally(inputs: RunInputs): Promise<ExecutionTrace> {
  const normalized = inputs.code.trim()
  const signatureMatch = findTraceBySignature(normalized)

  if (signatureMatch) {
    return signatureMatch
  }

  const exactExample = defaultExamples.find((example) => example.code.trim() === normalized)
  if (exactExample) {
    return JSON.parse(JSON.stringify(exampleTraceMap[exactExample.id])) as ExecutionTrace
  }

  const now = Date.now()
  return {
    algorithmName: 'Custom Algorithm',
    language: inputs.language,
    durationMs: 0,
    steps: [
      {
        id: 'fallback-step',
        index: 0,
        line: 1,
        action: 'log',
        description: 'Instrumentation pipeline not yet connected. Switch to Bubble Sort example to see the visualization.',
        variables: [
          { name: 'codeLength', value: inputs.code.length },
          { name: 'input', value: inputs.input },
        ],
        arrays: [],
        timestamp: now,
      },
    ],
    metadata: {
      note: 'Execution is stubbed in the frontend. Connect to the backend /run endpoint to enable full instrumentation.',
    },
  }
}


