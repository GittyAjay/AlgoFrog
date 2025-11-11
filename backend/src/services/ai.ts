import axios from 'axios'
import { randomUUID } from 'crypto'
import type { ExplainRequest, ExplainResponse } from '../types'
import { env } from '../config/env'
import { logger } from '../utils/logger'

const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions'

export async function generateExplanation(request: ExplainRequest): Promise<ExplainResponse> {
  if (!env.DEEPSEEK_API_KEY) {
    logger.warn('DEEPSEEK_API_KEY not configured. Falling back to stubbed explanation.')
    const step = request.trace.steps[request.focusStepIndex ?? 0]
    return {
      id: randomUUID(),
      reasoning:
        step?.description ??
        `Step ${step?.index ?? 0} executed action "${step?.action ?? 'unknown'}" on line ${step?.line ?? '?'}.`,
      highlights:
        step
          ? [
              {
                stepIndex: step.index,
                summary: step.description ?? `Action ${step.action}`,
              },
            ]
          : [],
      suggestedQuestions: [
        'How could we optimise this step?',
        'What alternative approach reduces complexity?',
        'Explain the invariants maintained so far.',
      ],
    }
  }

  const prompt = buildPrompt(request)

  const response = await axios.post(
    DEEPSEEK_ENDPOINT,
    {
      model: env.DEEPSEEK_MODEL,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'You are AlgoVision, an expert data structures and algorithms mentor. Provide concise but insightful walkthroughs.',
        },
        { role: 'user', content: prompt },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 12_000,
    },
  )

  const text = response.data?.choices?.[0]?.message?.content ?? 'Explanation unavailable.'

  return {
    id: randomUUID(),
    reasoning: text,
  }
}

function buildPrompt(request: ExplainRequest) {
  const focusStep = request.trace.steps[request.focusStepIndex ?? 0]
  const stepSummary = focusStep
    ? `Focus on step #${focusStep.index} (line ${focusStep.line}) with action "${focusStep.action}" and variables ${JSON.stringify(focusStep.variables)}.`
    : 'Focus on the overall execution trace.'

  const payload = JSON.stringify(
    {
      algorithm: request.trace.algorithmName,
      steps: request.trace.steps.slice(0, 25).map((step) => ({
        index: step.index,
        line: step.line,
        action: step.action,
        description: step.description,
        variables: step.variables,
        arrays: step.arrays,
      })),
      question: request.question,
    },
    null,
    2,
  )

  return `${stepSummary}\n\nTrace excerpt:\n${payload}\n\nRespond with a clear explanation and, if possible, an optimisation insight.`
}


