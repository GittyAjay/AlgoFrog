import { PrismaClient } from '@prisma/client'
import { env } from '../config/env'
import { logger } from '../utils/logger'

let client: PrismaClient | null = null

export function getPrismaClient(): PrismaClient {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured. Set it to enable persistence.')
  }

  if (!client) {
    client = new PrismaClient()
    logger.info('Prisma client initialised')
  }

  return client
}

export function prismaAvailable(): boolean {
  return Boolean(env.DATABASE_URL)
}


