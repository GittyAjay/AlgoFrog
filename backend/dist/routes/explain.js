"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.explainRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const ai_1 = require("../services/ai");
const traceActionEnum = zod_1.z.enum(['compare', 'swap', 'assign', 'loop', 'call', 'return', 'log', 'pointer']);
const explainSchema = zod_1.z.object({
    trace: zod_1.z.object({
        id: zod_1.z.string(),
        algorithmName: zod_1.z.string(),
        language: zod_1.z.literal('javascript'),
        durationMs: zod_1.z.number(),
        steps: zod_1.z.array(zod_1.z.object({
            id: zod_1.z.string(),
            index: zod_1.z.number(),
            line: zod_1.z.number(),
            action: traceActionEnum,
            description: zod_1.z.string().optional(),
            variables: zod_1.z.array(zod_1.z.object({
                name: zod_1.z.string(),
                value: zod_1.z.unknown().optional(),
                highlight: zod_1.z.boolean().optional(),
            })),
            arrays: zod_1.z.array(zod_1.z.object({
                id: zod_1.z.string(),
                label: zod_1.z.string(),
                values: zod_1.z.array(zod_1.z.unknown()),
                highlightIndices: zod_1.z.array(zod_1.z.number()).optional(),
                pointerMap: zod_1.z.record(zod_1.z.string(), zod_1.z.number()).optional(),
            })),
            timestamp: zod_1.z.number(),
        })),
        metadata: zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()).optional(),
    }),
    focusStepIndex: zod_1.z.number().optional(),
    question: zod_1.z.string().optional(),
});
exports.explainRouter = (0, express_1.Router)();
exports.explainRouter.post('/', async (req, res) => {
    const parsed = explainSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    try {
        const explanation = await (0, ai_1.generateExplanation)(parsed.data);
        res.json(explanation);
    }
    catch (error) {
        res.status(500).json({
            error: error.message,
        });
    }
});
//# sourceMappingURL=explain.js.map