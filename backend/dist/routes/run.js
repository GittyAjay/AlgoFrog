"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const executor_1 = require("../services/executor");
const client_1 = require("../db/client");
const logger_1 = require("../utils/logger");
const client_2 = require("@prisma/client");
const runSchema = zod_1.z.object({
    code: zod_1.z.string().min(1, 'Code is required'),
    language: zod_1.z.literal('javascript').default('javascript'),
    input: zod_1.z.string().default(''),
    sessionId: zod_1.z.string().uuid().optional(),
    title: zod_1.z.string().optional(),
});
exports.runRouter = (0, express_1.Router)();
const safeParseInput = (raw) => {
    try {
        return raw ? JSON.parse(raw) : null;
    }
    catch {
        return raw;
    }
};
exports.runRouter.post('/', async (req, res) => {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    const { sessionId, title, ...rest } = parsed.data;
    const algorithmName = title ?? 'Custom Algorithm';
    try {
        const result = await (0, executor_1.executeDryRun)({ ...rest, algorithmName });
        let resolvedSessionId = sessionId ?? null;
        if ((0, client_1.prismaAvailable)()) {
            const prisma = (0, client_1.getPrismaClient)();
            const existingSession = resolvedSessionId
                ? await prisma.userSession.findUnique({
                    where: { id: resolvedSessionId },
                })
                : null;
            const ensuredSession = existingSession ??
                (await prisma.userSession.create({
                    data: {
                        label: 'Interactive Session',
                    },
                }));
            resolvedSessionId = ensuredSession.id;
            const parsedInput = safeParseInput(rest.input);
            const tracePayload = JSON.parse(JSON.stringify(result.trace));
            const summaryPayload = {
                console: result.console,
                title: algorithmName,
            };
            await prisma.algorithmRun.create({
                data: {
                    language: rest.language,
                    code: rest.code,
                    inputPayload: parsedInput === null ? client_2.Prisma.JsonNull : parsedInput,
                    trace: tracePayload,
                    sessionId: ensuredSession.id,
                    summary: summaryPayload,
                },
            });
        }
        const response = {
            ...result.trace,
            sessionId: resolvedSessionId,
            console: result.console,
        };
        res.json(response);
    }
    catch (error) {
        logger_1.logger.error({ err: error }, 'Dry run failed');
        res.status(500).json({
            error: error.message,
        });
    }
});
//# sourceMappingURL=run.js.map