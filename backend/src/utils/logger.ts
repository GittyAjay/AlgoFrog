import pino, { type LoggerOptions } from 'pino'
import { env } from '../config/env'

const level = env.NODE_ENV === 'development' ? 'debug' : 'info'

const options: LoggerOptions = {
  level,
}

if (env.NODE_ENV === 'development') {
  options.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      singleLine: true,
      translateTime: 'SYS:standard',
    },
  }
}

export const logger = pino(options)


