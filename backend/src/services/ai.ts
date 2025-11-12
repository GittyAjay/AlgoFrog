import axios from 'axios'
import { randomUUID } from 'crypto'
import type { ExplainRequest, ExplainResponse } from '../types'
import { env } from '../config/env'
import { logger } from '../utils/logger'

const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions'

const splitFollowUpQuestion = (request: ExplainRequest) => {
  const originalQuestion = request.question ?? ''
  const marker = 'Learner follow-up question:'
  const markerIndex = originalQuestion.indexOf(marker)
  if (markerIndex === -1) {
    return {
      prompt: originalQuestion,
      followUp: null,
    }
  }

  const prompt = originalQuestion.slice(0, markerIndex).trim()
  const followUp = originalQuestion.slice(markerIndex + marker.length).trim()

  return {
    prompt,
    followUp: followUp.length ? followUp : null,
  }
}

export async function generateExplanation(request: ExplainRequest): Promise<ExplainResponse> {
  if (!env.DEEPSEEK_API_KEY) {
    logger.warn('DEEPSEEK_API_KEY not configured. Falling back to stubbed explanation.')
    return buildFallbackReasoning(
      request,
      'AI explanations are unavailable because DEEPSEEK_API_KEY is not configured on the server.',
    )
  }

  const { prompt: baseQuestion, followUp } = splitFollowUpQuestion(request)
  const prompt = buildPrompt({
    ...request,
    question: baseQuestion,
  })

  try {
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
          ...(followUp
            ? [
                {
                  role: 'user',
                  content: `The learner asks a follow-up question specifically about this step: "${followUp}". Respond in 3-4 sentences and address ONLY this question.`,
                },
              ]
            : []),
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
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status
      const body = error.response?.data
      logger.error(
        {
          status,
          body,
          message: error.message,
        },
        'DeepSeek explain request failed',
      )

      const hint =
        status === 401 || status === 403
          ? 'DeepSeek rejected the request. Verify the DEEPSEEK_API_KEY and account permissions.'
          : 'DeepSeek could not process the request. Try again shortly or review the backend logs for details.'

      const fallback = buildFallbackReasoning(request, hint)
      return fallback
    }

    logger.error({ err: error }, 'Unexpected DeepSeek error')
    return buildFallbackReasoning(request, 'Unable to reach DeepSeek service.')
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

function buildFallbackReasoning(request: ExplainRequest, reason: string): ExplainResponse {
  const step = request.trace.steps[request.focusStepIndex ?? 0]
  return {
    id: randomUUID(),
    reasoning:
      step?.description ??
      `Step ${step?.index ?? 0} executed action "${step?.action ?? 'unknown'}" on line ${step?.line ?? '?'}.\n\n${reason}`,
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
      'What invariant does this condition enforce?',
      'Could we simplify this step?',
      'What happens if this branch is removed?',
    ],
  }
}


