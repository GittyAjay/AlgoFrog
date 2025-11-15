import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import compression from 'compression'
import { env } from './config/env'
import { logger } from './utils/logger'
import { runRouter } from './routes/run'
import { explainRouter } from './routes/explain'
import { examplesRouter } from './routes/examples'

export function createServer() {
  const app = express()

  const corsOptions =
    env.CORS_ORIGIN === '*'
      ? {
          origin: (_origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) =>
            callback(null, true),
        }
      : { origin: env.CORS_ORIGIN }

  app.use(cors({ ...corsOptions, credentials: true }))
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true }))
  app.use(helmet())
  
  // Compression middleware - skip for /run route to avoid interfering with SSE
  app.use((req, res, next) => {
    if (req.path.startsWith('/run')) {
      return next()
    }
    return compression()(req, res, next)
  })

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
  })

  app.use('/run', runRouter)
  app.use('/explain', explainRouter)
  app.use('/examples', examplesRouter)

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    logger.error({ err }, 'Unhandled error')
    res.status(500).json({ error: err.message })
  })

  return app
}

if (require.main === module) {
  const app = createServer()
  const server = app.listen(env.PORT, () => {
    logger.info(`AlgoFrog backend listening on port ${env.PORT}`)
  })

  const shutdown = () => {
    logger.info('Shutting down gracefully...')
    server.close(() => {
      logger.info('Server closed')
      process.exit(0)
    })
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}


