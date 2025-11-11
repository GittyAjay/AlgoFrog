"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const pino_1 = __importDefault(require("pino"));
const env_1 = require("../config/env");
const level = env_1.env.NODE_ENV === 'development' ? 'debug' : 'info';
const options = {
    level,
};
if (env_1.env.NODE_ENV === 'development') {
    options.transport = {
        target: 'pino-pretty',
        options: {
            colorize: true,
            singleLine: true,
            translateTime: 'SYS:standard',
        },
    };
}
exports.logger = (0, pino_1.default)(options);
//# sourceMappingURL=logger.js.map