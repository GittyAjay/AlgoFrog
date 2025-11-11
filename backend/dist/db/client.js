"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPrismaClient = getPrismaClient;
exports.prismaAvailable = prismaAvailable;
const client_1 = require("@prisma/client");
const env_1 = require("../config/env");
const logger_1 = require("../utils/logger");
let client = null;
function getPrismaClient() {
    if (!env_1.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is not configured. Set it to enable persistence.');
    }
    if (!client) {
        client = new client_1.PrismaClient();
        logger_1.logger.info('Prisma client initialised');
    }
    return client;
}
function prismaAvailable() {
    return Boolean(env_1.env.DATABASE_URL);
}
//# sourceMappingURL=client.js.map