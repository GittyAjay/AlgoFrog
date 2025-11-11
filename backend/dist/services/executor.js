"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeDryRun = executeDryRun;
const vm2_1 = require("vm2");
const crypto_1 = require("crypto");
const instrumenter_1 = require("./instrumenter");
const logger_1 = require("../utils/logger");
function normaliseTrace(entries, algorithmName, language) {
    const steps = entries.map((entry, index) => ({
        id: entry.id ?? `step-${index}`,
        index,
        line: entry.line ?? 0,
        action: (entry.action ?? 'log'),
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
    }));
    return {
        id: (0, crypto_1.randomUUID)(),
        algorithmName,
        language,
        steps,
        durationMs: steps.at(-1)?.timestamp ?? 0,
    };
}
async function executeDryRun(payload) {
    const { code, input, algorithmName, language } = payload;
    const started = Date.now();
    const { code: instrumentedCode, traceHelper } = (0, instrumenter_1.instrumentCode)(code);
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
`;
    const vm = new vm2_1.NodeVM({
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
    });
    const logs = [];
    vm.on('console.log', (...args) => {
        logs.push(args.map((item) => String(item)).join(' '));
    });
    try {
        const runner = vm.run(runtime, 'algovision.js');
        const { trace } = await runner();
        const executionTrace = normaliseTrace(trace ?? [], algorithmName, language);
        executionTrace.durationMs = Date.now() - started;
        logger_1.logger.debug({ steps: executionTrace.steps.length }, 'Execution completed');
        return {
            trace: executionTrace,
            console: logs,
        };
    }
    catch (error) {
        logger_1.logger.error({ err: error }, 'Execution failed');
        throw error;
    }
}
//# sourceMappingURL=executor.js.map