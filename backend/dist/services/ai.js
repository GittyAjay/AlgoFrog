"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateExplanation = generateExplanation;
const axios_1 = __importDefault(require("axios"));
const crypto_1 = require("crypto");
const env_1 = require("../config/env");
const logger_1 = require("../utils/logger");
const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';
async function generateExplanation(request) {
    if (!env_1.env.DEEPSEEK_API_KEY) {
        logger_1.logger.warn('DEEPSEEK_API_KEY not configured. Falling back to stubbed explanation.');
        const step = request.trace.steps[request.focusStepIndex ?? 0];
        return {
            id: (0, crypto_1.randomUUID)(),
            reasoning: step?.description ??
                `Step ${step?.index ?? 0} executed action "${step?.action ?? 'unknown'}" on line ${step?.line ?? '?'}.`,
            highlights: step
                ? [
                    {
                        stepIndex: step.index,
                        summary: step.description ?? `Action ${step.action}`,
                    },
                ]
                : [],
            suggestedQuestions: [
                'How could we optimise this step?',
                'What alternative approach reduces complexity?',
                'Explain the invariants maintained so far.',
            ],
        };
    }
    const prompt = buildPrompt(request);
    const response = await axios_1.default.post(DEEPSEEK_ENDPOINT, {
        model: env_1.env.DEEPSEEK_MODEL,
        temperature: 0.2,
        messages: [
            {
                role: 'system',
                content: 'You are AlgoVision, an expert data structures and algorithms mentor. Provide concise but insightful walkthroughs.',
            },
            { role: 'user', content: prompt },
        ],
    }, {
        headers: {
            Authorization: `Bearer ${env_1.env.DEEPSEEK_API_KEY}`,
            'Content-Type': 'application/json',
        },
        timeout: 12_000,
    });
    const text = response.data?.choices?.[0]?.message?.content ?? 'Explanation unavailable.';
    return {
        id: (0, crypto_1.randomUUID)(),
        reasoning: text,
    };
}
function buildPrompt(request) {
    const focusStep = request.trace.steps[request.focusStepIndex ?? 0];
    const stepSummary = focusStep
        ? `Focus on step #${focusStep.index} (line ${focusStep.line}) with action "${focusStep.action}" and variables ${JSON.stringify(focusStep.variables)}.`
        : 'Focus on the overall execution trace.';
    const payload = JSON.stringify({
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
    }, null, 2);
    return `${stepSummary}\n\nTrace excerpt:\n${payload}\n\nRespond with a clear explanation and, if possible, an optimisation insight.`;
}
//# sourceMappingURL=ai.js.map