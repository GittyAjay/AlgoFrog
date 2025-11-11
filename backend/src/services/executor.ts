import { NodeVM } from 'vm2'
import { randomUUID } from 'crypto'
import { instrumentCode } from './instrumenter'
import type { ExecutionTrace, TraceStep, RunRequest } from '../types'
import { logger } from '../utils/logger'

export type DryRunResult = {
  trace: ExecutionTrace
  console: string[]
}

type RawTraceEntry = {
  id: string
  line: number
  action: string
  type: string
  timestamp: number
  snapshot?: {
    variables?: Array<{ name: string; value: unknown }>
    arrays?: Array<{ name: string; values: unknown[] }>
  }
}

function parseInput(raw: string | undefined): unknown {
  if (raw == null) return null
  const trimmed = raw.trim()
  if (!trimmed.length) return null
  try {
    return JSON.parse(trimmed)
  } catch {
    return raw
  }
}

function normaliseToLines(input: unknown): string[] {
  if (input == null) return []
  if (Array.isArray(input)) {
    return input.map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
  }
  if (typeof input === 'string') {
    return input.split(/\r?\n/).filter((line) => line.length > 0)
  }
  if (typeof input === 'object') {
    return [JSON.stringify(input)]
  }
  return [String(input)]
}

function createReadlineModule(input: unknown) {
  const baseLines = normaliseToLines(input)

  const createInterface = () => {
    const lines = [...baseLines]
    const listeners: Record<string, Set<(value?: string) => void>> = {
      line: new Set(),
      close: new Set(),
    }
    let closed = false

    const takeNext = (): string | undefined => {
      if (!lines.length) return undefined
      const value = lines.shift()
      return value === undefined ? undefined : String(value)
    }

    const emit = (event: 'line' | 'close', value?: string) => {
      if (!listeners[event]) return
      listeners[event].forEach((handler) => {
        try {
          handler(value)
        } catch (error) {
          logger.warn({ err: error }, '[AlgoVision] Readline handler threw error')
        }
      })
    }

    const iface: {
      question: (query: string, callback?: (answer: string) => void) => Promise<string> | void
      on: (event: 'line' | 'close', handler: (answer?: string) => void) => typeof iface
      once: (event: 'line' | 'close', handler: (answer?: string) => void) => typeof iface
      close: () => void
      prompt: () => typeof iface
      setPrompt: () => typeof iface
      pause: () => typeof iface
      resume: () => typeof iface
      [Symbol.asyncIterator]: () => AsyncGenerator<string, void, unknown>
    } = {
      question(query: string, callback?: (answer: string) => void) {
        const answer = takeNext()
        const payload = answer ?? ''
        if (callback) {
          setTimeout(() => callback(payload), 0)
          return
        }
        return Promise.resolve(payload)
      },
      on(event, handler) {
        listeners[event]?.add(handler)
        return iface
      },
      once(event, handler) {
        const wrapper = (value?: string) => {
          listeners[event]?.delete(wrapper)
          handler(value)
        }
        listeners[event]?.add(wrapper)
        return iface
      },
      close() {
        if (closed) return
        closed = true
        emit('close')
      },
      prompt() {
        const answer = takeNext()
        if (answer !== undefined) {
          emit('line', answer)
        } else {
          emit('close')
        }
        return iface
      },
      setPrompt() {
        return iface
      },
      pause() {
        return iface
      },
      resume() {
        return iface
      },
      async *[Symbol.asyncIterator]() {
        let answer = takeNext()
        while (answer !== undefined) {
          yield answer
          answer = takeNext()
        }
      },
    }

    return iface
  }

  const moduleExports = {
    createInterface,
  }

  const promisesExports = {
    createInterface: () => {
      const iface = createInterface()
      return {
        question(prompt: string) {
          return iface.question(prompt) as Promise<string>
        },
        close: () => iface.close(),
        [Symbol.asyncIterator]: iface[Symbol.asyncIterator].bind(iface),
      }
    },
  }

  return {
    moduleExports: {
      ...moduleExports,
      promises: promisesExports,
    },
    promisesExports,
  }
}

function normaliseTrace(entries: RawTraceEntry[], algorithmName: string, language: RunRequest['language']): ExecutionTrace {
  const steps: TraceStep[] = entries.map((entry, index) => ({
    id: entry.id ?? `step-${index}`,
    index,
    line: entry.line ?? 0,
    action: (entry.action ?? 'log') as TraceStep['action'],
    description: entry.type,
    variables: (entry.snapshot?.variables ?? []).map((variable) => ({
      name: variable.name,
      value: variable.value,
    })),
    arrays: (entry.snapshot?.arrays ?? []).map((array, arrayIndex) => ({
      id: `${array.name}-${arrayIndex}`,
      label: array.name,
      values: array.values ?? [],
    })),
    timestamp: entry.timestamp ?? 0,
  }))

  return {
    id: randomUUID(),
    algorithmName,
    language,
    steps,
    durationMs: steps.at(-1)?.timestamp ?? 0,
  }
}

export async function executeDryRun(payload: RunRequest & { algorithmName: string }): Promise<DryRunResult> {
  const { code, input, algorithmName, language } = payload
  const started = Date.now()
  const { code: instrumentedCode, traceHelper } = instrumentCode(code)
  const parsedInput = parseInput(input)
  const readlineMock = createReadlineModule(parsedInput)

  const runtime = `
'use strict';
${traceHelper}
const __algo_input_raw = globalThis.__algo_input ?? '';
const __algo_input_preparsed = globalThis.__algo_input_preparsed ?? null;
let algoInput = __algo_input_preparsed;
if (algoInput === null) {
  try {
    algoInput = JSON.parse(__algo_input_raw);
  } catch (error) {
    algoInput = __algo_input_raw;
  }
}
globalThis.getAlgoInput = () => algoInput;
globalThis.__emitTrace = () => __flushTrace();

${instrumentedCode}

module.exports = async function run() {
  return {
    trace: __flushTrace(),
  };
};
`

  const vm = new NodeVM({
    console: 'redirect',
    sandbox: {
      __algo_input: input ?? '',
      __algo_input_preparsed: parsedInput ?? null,
    },
    require: {
      external: false,
      mock: {
        readline: readlineMock.moduleExports,
        'readline/promises': readlineMock.promisesExports,
      },
    },
    timeout: 2000,
    eval: false,
    wasm: false,
  })

  const logs: string[] = []
  vm.on('console.log', (...args: unknown[]) => {
    logs.push(args.map((item) => String(item)).join(' '))
  })

  try {
    const runner = vm.run(runtime, 'algovision.js') as () => Promise<{ trace: RawTraceEntry[] }>
    const { trace } = await runner()
    const executionTrace = normaliseTrace(trace ?? [], algorithmName, language)
    executionTrace.durationMs = Date.now() - started
    logger.debug({ steps: executionTrace.steps.length }, 'Execution completed')
    return {
      trace: executionTrace,
      console: logs,
    }
  } catch (error) {
    logger.error({ err: error }, 'Execution failed')
    throw error
  }
}


