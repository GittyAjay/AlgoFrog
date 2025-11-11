import { Router } from 'express'
import { z } from 'zod'
import { executeDryRun } from '../services/executor'
import type { RunResponse } from '../types'
import { prismaAvailable, getPrismaClient } from '../db/client'
import { logger } from '../utils/logger'
import { Prisma } from '@prisma/client'

const runSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  language: z.literal('javascript').default('javascript'),
  input: z.string().default(''),
  sessionId: z.string().uuid().optional(),
  title: z.string().optional(),
})

export const runRouter = Router()

const safeParseInput = (raw: string) => {
  try {
    return raw ? JSON.parse(raw) : null
  } catch {
    return raw
  }
}

runRouter.post('/', async (req, res) => {
  const parsed = runSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { sessionId, title, ...rest } = parsed.data
  const algorithmName = title ?? 'Custom Algorithm'

  try {
    const result = await executeDryRun({ ...rest, algorithmName })
    let resolvedSessionId: string | null = sessionId ?? null

    if (prismaAvailable()) {
      const prisma = getPrismaClient()
      const existingSession = resolvedSessionId
        ? await prisma.userSession.findUnique({
            where: { id: resolvedSessionId },
          })
        : null

      const ensuredSession =
        existingSession ??
        (await prisma.userSession.create({
        data: {
            label: 'Interactive Session',
          },
        }))

      resolvedSessionId = ensuredSession.id

      const parsedInput = safeParseInput(rest.input)
      const tracePayload = JSON.parse(JSON.stringify(result.trace)) as Prisma.JsonObject
      const summaryPayload = {
        console: result.console,
        title: algorithmName,
      }

      await prisma.algorithmRun.create({
        data: {
          language: rest.language,
          code: rest.code,
          inputPayload: parsedInput === null ? Prisma.JsonNull : (parsedInput as Prisma.InputJsonValue),
          trace: tracePayload as Prisma.InputJsonValue,
          sessionId: ensuredSession.id,
          summary: summaryPayload as Prisma.InputJsonValue,
        },
      })
    }

    const response: RunResponse = {
      ...result.trace,
      sessionId: resolvedSessionId,
      console: result.console,
    }

    res.json(response)
  } catch (error) {
    logger.error({ err: error }, 'Dry run failed')
    res.status(500).json({
      error: (error as Error).message,
    })
  }
})


