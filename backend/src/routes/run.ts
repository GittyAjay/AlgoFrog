import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { executeDryRun } from '../services/executor'
import { executeNormalRun } from '../services/normalExecutor'
import { executeLiveRun } from '../services/streamExecutor'
import type { RunResponse, NormalRunResult } from '../types'
import { prismaAvailable, getPrismaClient } from '../db/client'
import { logger } from '../utils/logger'
import { Prisma } from '@prisma/client'

const runSchema = z.object({
  code: z.string().min(1, 'Code is required'),
  language: z.enum(['javascript', 'cpp', 'c', 'java', 'python', 'typescript']).default('javascript'),
  input: z.string().default(''),
  sessionId: z.string().uuid().optional(),
  title: z.string().optional(),
  mode: z.enum(['dry-run', 'normal-run', 'live']).default('dry-run'),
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

  const { sessionId, title, mode, ...rest } = parsed.data
  const algorithmName = title ?? 'Custom Algorithm'
  const executionMode = mode ?? 'dry-run'

  try {
    // Handle dry-run mode (existing functionality)
    if (executionMode === 'dry-run') {
      // Only support dry-run for JavaScript currently
      if (rest.language !== 'javascript') {
        res.status(400).json({
          error: 'Dry run is currently only supported for JavaScript. Use normal-run mode for other languages.',
        })
        return
      }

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
    } else if (executionMode === 'live') {
      // Handle live mode with SSE streaming
      // Disable compression for this response
      res.removeHeader('Content-Encoding')
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache, no-transform')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no') // Disable nginx buffering
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*')
      res.setHeader('Access-Control-Allow-Credentials', 'true')

      // Send initial connection message
      res.write(': connected\n\n')
      if (typeof (res as any).flushHeaders === 'function') {
        (res as any).flushHeaders()
      } else {
        // Ensure headers are sent
        res.status(200)
      }

      const sendSSE = (type: string, data: string, metadata?: Record<string, unknown>) => {
        try {
          const payload = JSON.stringify({ type, data, ...metadata })
          const message = `data: ${payload}\n\n`
          logger.debug({ type, dataLength: data.length, dataPreview: data.substring(0, 50) }, 'Sending SSE message')
          
          // Check if response is still writable
          if (res.writableEnded || res.destroyed) {
            logger.warn('Response already ended, cannot send SSE message')
            return
          }
          
          const written = res.write(message)
          if (!written) {
            // If write buffer is full, wait for drain
            res.once('drain', () => {
              logger.debug('Write buffer drained')
            })
          }
          
          // Force flush if available
          if (typeof (res as any).flush === 'function') {
            (res as any).flush()
          }
        } catch (err) {
          logger.error({ err, type, dataLength: data.length }, 'Failed to send SSE message')
        }
      }
      
      // Send a test message to verify connection
      sendSSE('stdout', 'Starting execution...\n')

      // Handle client disconnect
      // Don't mark as disconnected immediately - the 'close' event can fire prematurely
      // Only mark as disconnected if the response is actually ended or destroyed
      let clientDisconnected = false
      let isFinished = false
      
      // Check if request is actually aborted, not just closed
      req.on('aborted', () => {
        logger.warn('Request aborted by client')
        clientDisconnected = true
      })
      
      // Only mark as disconnected if response is actually closed
      res.on('close', () => {
        if (!isFinished) {
          logger.warn('Response closed before execution finished')
        }
        clientDisconnected = true
      })
      
      // Check if response was destroyed
      res.on('finish', () => {
        logger.debug('Response finished')
        isFinished = true
      })

      try {
        const callbackWrapper = (type: string, data: string, metadata?: { exitCode?: number; durationMs?: number }) => {
          // Check if response is still writable before deciding to skip
          const isWritable = !res.writableEnded && !res.destroyed && !clientDisconnected
          logger.debug({ 
            type, 
            dataLength: data.length, 
            dataPreview: data.substring(0, 50), 
            clientDisconnected,
            writableEnded: res.writableEnded,
            destroyed: res.destroyed,
            isWritable
          }, 'executeLiveRun callback invoked')
          
          if (isWritable) {
            logger.debug('Calling sendSSE from callback')
            try {
              sendSSE(type, data, metadata)
              logger.debug('sendSSE call completed')
            } catch (err) {
              logger.error({ err }, 'Error in sendSSE')
            }
          } else {
            logger.warn('Skipping SSE message - response not writable', { 
              clientDisconnected, 
              writableEnded: res.writableEnded, 
              destroyed: res.destroyed 
            })
          }
        }
        
        logger.debug('Starting executeLiveRun')
        await executeLiveRun(
          { ...rest, algorithmName, mode: executionMode },
          callbackWrapper,
        )
        logger.debug('executeLiveRun completed')
      } catch (error) {
        logger.error({ err: error }, 'executeLiveRun threw error')
        if (!clientDisconnected) {
          sendSSE('error', (error as Error).message || 'Execution failed')
        }
      } finally {
        isFinished = true
        // Give a small delay to ensure all SSE messages are sent before closing
        await new Promise(resolve => setTimeout(resolve, 300))
        if (!clientDisconnected && !res.writableEnded) {
          logger.debug('Closing SSE connection')
          res.end()
        } else {
          logger.debug('Connection already closed or ended')
        }
      }
    } else {
      // Handle normal-run mode
      const result = await executeNormalRun({ ...rest, algorithmName, mode: executionMode })
      res.json({
        ...result,
        mode: executionMode,
        language: rest.language,
      })
    }
  } catch (error) {
    logger.error({ err: error }, `${executionMode} failed`)
    res.status(500).json({
      error: (error as Error).message,
    })
  }
})


