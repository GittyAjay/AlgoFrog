"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = require("dotenv");
const zod_1 = require("zod");
(0, dotenv_1.config)();
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
    PORT: zod_1.z.coerce.number().default(4000),
    DATABASE_URL: zod_1.z.string().min(1, 'DATABASE_URL is required').optional(),
    CORS_ORIGIN: zod_1.z.string().default('*'),
    DEEPSEEK_API_KEY: zod_1.z.string().optional(),
    DEEPSEEK_MODEL: zod_1.z.string().default('deepseek-coder-v2'),
});
exports.env = envSchema.parse(process.env);
//# sourceMappingURL=env.js.map