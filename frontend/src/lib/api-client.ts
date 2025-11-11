import type { ExplainRequest, ExplainResponse, ExecutionTrace, RunInputs } from '../types'
import { runTraceLocally } from './mockTraceRunner'

const API_BASE = import.meta.env.VITE_ALGOVISION_API ?? '/api'

async function request<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(errorText || `Request failed: ${response.status}`)
  }

  return response.json() as Promise<T>
}

export async function runAlgorithm(inputs: RunInputs): Promise<ExecutionTrace> {
  try {
    return await request<ExecutionTrace>('/run', {
      method: 'POST',
      body: JSON.stringify(inputs),
    })
  } catch (error) {
    console.warn('[AlgoVision] Falling back to local trace generator:', error)
    return runTraceLocally(inputs)
  }
}

export async function explainTrace(payload: ExplainRequest): Promise<ExplainResponse> {
  try {
    return await request<ExplainResponse>('/explain', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  } catch (error) {
    console.warn('[AlgoVision] Explain fallback:', error)
    return {
      reasoning:
        'AI explanations are not available in offline mode. Connect the backend DeepSeek integration to enable step-by-step reasoning.',
      highlights: payload.trace.steps.slice(0, 3).map((step) => ({
        stepIndex: step.index,
        summary: step.description ?? `Step ${step.index}`,
      })),
      suggestedQuestions: [
        'What is the time complexity of this approach?',
        'Could this algorithm be optimized further?',
        'Which condition terminates the loop?',
      ],
    }
  }
}


