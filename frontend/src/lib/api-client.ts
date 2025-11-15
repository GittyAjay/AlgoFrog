import type { ExplainRequest, ExplainResponse, ExecutionTrace, RunInputs, NormalRunResult } from '../types'
import { runTraceLocally } from './mockTraceRunner'

const API_BASE = import.meta.env.VITE_ALGOFROG_API ?? '/api'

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

export async function runAlgorithm(
  inputs: RunInputs,
  onLiveOutput?: (type: 'stdout' | 'stderr' | 'error' | 'done', data: string, metadata?: { exitCode?: number; durationMs?: number }) => void,
): Promise<ExecutionTrace | NormalRunResult | void> {
  try {
    if (inputs.mode === 'dry-run') {
      return await request<ExecutionTrace>('/run', {
        method: 'POST',
        body: JSON.stringify(inputs),
      })
    } else if (inputs.mode === 'live' && onLiveOutput) {
      // Handle live mode with SSE
      console.log('[AlgoFrog] Starting live execution...', inputs)
      const controller = new AbortController()
      const response = await fetch(`${API_BASE}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(inputs),
        signal: controller.signal,
        // Keep the connection alive
        keepalive: false,
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('[AlgoFrog] Live execution failed:', response.status, errorText)
        throw new Error(`Request failed: ${response.status} - ${errorText}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        console.error('[AlgoFrog] No response body reader available')
        throw new Error('No response body')
      }

      let buffer = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            console.log('[AlgoFrog] Stream ended, processing remaining buffer')
            break
          }

          const chunk = decoder.decode(value, { stream: true })
          console.log('[AlgoFrog] Received chunk:', chunk.replace(/\n/g, '\\n').substring(0, 200), 'Length:', chunk.length)
          buffer += chunk
          
          // Process complete SSE messages (data: ... followed by \n\n)
          // Split by double newline to get complete messages
          let lastIndex = 0
          while (true) {
            const messageEnd = buffer.indexOf('\n\n', lastIndex)
            if (messageEnd === -1) break
            
            const message = buffer.substring(lastIndex, messageEnd)
            lastIndex = messageEnd + 2
            
            // Skip comments (lines starting with :)
            if (message.trim().startsWith(':')) {
              continue
            }
            
            // Process each line in the message
            const lines = message.split('\n').filter(line => line.trim())
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const jsonStr = line.slice(6).trim()
                  if (!jsonStr) continue
                  
                  const payload = JSON.parse(jsonStr)
                  console.log('[AlgoFrog] Parsed SSE event:', payload.type, 'Data preview:', payload.data?.substring(0, 50), 'Full payload:', payload)
                  
                  // Ensure we call the callback with the correct parameters
                  if (payload.type && typeof onLiveOutput === 'function') {
                    onLiveOutput(
                      payload.type as 'stdout' | 'stderr' | 'error' | 'done',
                      payload.data || '',
                      {
                        exitCode: payload.exitCode,
                        durationMs: payload.durationMs,
                      }
                    )
                  }
                } catch (e) {
                  console.warn('[AlgoFrog] Failed to parse SSE data:', e, 'Line:', line)
                }
              }
            }
          }
          
          // Keep the remaining incomplete message in buffer
          buffer = buffer.substring(lastIndex)
        }

        // Process remaining buffer
        if (buffer.trim()) {
          const lines = buffer.split('\n').filter(line => line.trim())
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const jsonStr = line.slice(6).trim()
                if (!jsonStr) continue
                
                const payload = JSON.parse(jsonStr)
                console.log('[AlgoFrog] Received final SSE event:', payload.type, 'Full payload:', payload)
                
                if (payload.type && typeof onLiveOutput === 'function') {
                  onLiveOutput(
                    payload.type as 'stdout' | 'stderr' | 'error' | 'done',
                    payload.data || '',
                    {
                      exitCode: payload.exitCode,
                      durationMs: payload.durationMs,
                    }
                  )
                }
              } catch (e) {
                console.warn('[AlgoFrog] Failed to parse final SSE data:', e, 'Line:', line)
              }
            }
          }
        }
      } catch (error) {
        console.error('[AlgoFrog] Error reading stream:', error)
        onLiveOutput('error', (error as Error).message || 'Stream read failed')
        throw error
      }
    } else {
      return await request<NormalRunResult>('/run', {
        method: 'POST',
        body: JSON.stringify(inputs),
      })
    }
  } catch (error) {
    if (inputs.mode === 'dry-run') {
      console.warn('[AlgoFrog] Falling back to local trace generator:', error)
      return runTraceLocally(inputs)
    }
    throw error
  }
}

export async function explainTrace(payload: ExplainRequest): Promise<ExplainResponse> {
  try {
    return await request<ExplainResponse>('/explain', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  } catch (error) {
    console.warn('[AlgoFrog] Explain fallback:', error)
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

export async function askAI(question: string): Promise<string> {
  try {
    const response = await request<{ reasoning: string }>('/explain/chat', {
      method: 'POST',
      body: JSON.stringify({ question }),
    })
    return response.reasoning
  } catch (error) {
    console.warn('[AlgoFrog] AI chat fallback:', error)
    return 'AI chat is not available in offline mode. Connect the backend DeepSeek integration to use the AI Mentor feature.'
  }
}


