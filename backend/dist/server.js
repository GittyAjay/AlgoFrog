"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createServer = createServer;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const env_1 = require("./config/env");
const logger_1 = require("./utils/logger");
const run_1 = require("./routes/run");
const explain_1 = require("./routes/explain");
const examples_1 = require("./routes/examples");
function createServer() {
    const app = (0, express_1.default)();
    const corsOptions = env_1.env.CORS_ORIGIN === '*'
        ? {
            origin: (_origin, callback) => callback(null, true),
        }
        : { origin: env_1.env.CORS_ORIGIN };
    app.use((0, cors_1.default)({ ...corsOptions, credentials: true }));
    app.use(express_1.default.json({ limit: '1mb' }));
    app.use(express_1.default.urlencoded({ extended: true }));
    app.use((0, helmet_1.default)());
    app.use((0, compression_1.default)());
    app.get('/health', (_req, res) => {
        res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });
    app.use('/run', run_1.runRouter);
    app.use('/explain', explain_1.explainRouter);
    app.use('/examples', examples_1.examplesRouter);
    app.use((err, _req, res, _next) => {
        void _next;
        logger_1.logger.error({ err }, 'Unhandled error');
        res.status(500).json({ error: err.message });
    });
    return app;
}
if (require.main === module) {
    const app = createServer();
    const server = app.listen(env_1.env.PORT, () => {
        logger_1.logger.info(`AlgoVision backend listening on port ${env_1.env.PORT}`);
    });
    const shutdown = () => {
        logger_1.logger.info('Shutting down gracefully...');
        server.close(() => {
            logger_1.logger.info('Server closed');
            process.exit(0);
        });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}
//# sourceMappingURL=server.js.map