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

  const runtime = `
'use strict';
${traceHelper}
const __algo_input_raw = globalThis.__algo_input ?? '';
let algoInput;
try {
  algoInput = JSON.parse(__algo_input_raw);
} catch (error) {
  algoInput = __algo_input_raw;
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
    },
    require: {
      external: false,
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


