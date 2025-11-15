import { Router } from 'express'
import { z } from 'zod'
import { generateExplanation, generateGeneralChat } from '../services/ai'
import type { ExplainRequest } from '../types'

const traceActionEnum = z.enum(['compare', 'swap', 'assign', 'loop', 'call', 'return', 'log', 'pointer'])

const explainSchema = z.object({
  trace: z.object({
    id: z.string(),
    algorithmName: z.string(),
    language: z.literal('javascript'),
    durationMs: z.number(),
    steps: z.array(
      z.object({
        id: z.string(),
        index: z.number(),
        line: z.number(),
        action: traceActionEnum,
        description: z.string().optional(),
        variables: z.array(
          z.object({
            name: z.string(),
            value: z.unknown().optional(),
            highlight: z.boolean().optional(),
          }),
        ),
        arrays: z.array(
          z.object({
            id: z.string(),
            label: z.string(),
            values: z.array(z.unknown()),
            highlightIndices: z.array(z.number()).optional(),
            pointerMap: z.record(z.string(), z.number()).optional(),
          }),
        ),
        timestamp: z.number(),
      }),
    ),
    metadata: z.record(z.string(), z.unknown()).optional(),
  }),
  focusStepIndex: z.number().optional(),
  question: z.string().optional(),
})

export const explainRouter = Router()

explainRouter.post('/', async (req, res) => {
  const parsed = explainSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const explanation = await generateExplanation(parsed.data as ExplainRequest)
    res.json(explanation)
  } catch (error) {
    res.status(500).json({
      error: (error as Error).message,
    })
  }
})

// General AI chat endpoint that doesn't require a trace
const chatSchema = z.object({
  question: z.string().min(1, 'Question is required'),
})

explainRouter.post('/chat', async (req, res) => {
  const parsed = chatSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  try {
    const response = await generateGeneralChat(parsed.data.question)
    res.json({ reasoning: response })
  } catch (error) {
    res.status(500).json({
      error: (error as Error).message,
    })
  }
})


