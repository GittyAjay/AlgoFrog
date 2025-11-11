"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.instrumentCode = instrumentCode;
const parser_1 = require("@babel/parser");
const traverse_1 = __importDefault(require("@babel/traverse"));
const generator_1 = __importDefault(require("@babel/generator"));
const t = __importStar(require("@babel/types"));
const logger_1 = require("../utils/logger");
const ACTION_MAP = {
    VariableDeclaration: 'assign',
    ExpressionStatement: 'log',
    IfStatement: 'compare',
    ForStatement: 'loop',
    ForInStatement: 'loop',
    ForOfStatement: 'loop',
    WhileStatement: 'loop',
    DoWhileStatement: 'loop',
    ReturnStatement: 'return',
    SwitchStatement: 'loop',
};
function resolveAction(path) {
    if (path.isExpressionStatement()) {
        const expr = path.node.expression;
        if (t.isAssignmentExpression(expr) || t.isUpdateExpression(expr)) {
            return 'assign';
        }
        if (t.isCallExpression(expr)) {
            return 'call';
        }
    }
    return ACTION_MAP[path.node.type] ?? 'log';
}
function collectIdentifiers(path) {
    const identifiers = new Set();
    path.traverse({
        Identifier(innerPath) {
            if (!innerPath.isReferencedIdentifier())
                return;
            const name = innerPath.node.name;
            if (name.startsWith('__trace'))
                return;
            if (innerPath.scope.hasGlobal(name) && !innerPath.scope.hasBinding(name, true))
                return;
            if (['console', 'Math', 'JSON', 'Array', 'Object'].includes(name))
                return;
            identifiers.add(name);
        },
        ThisExpression(innerPath) {
            identifiers.add('this');
            innerPath.skip();
        },
    });
    return Array.from(identifiers);
}
function createSnapshotIife(identifierNames) {
    const snapshotId = t.identifier('snapshot');
    const statements = [
        t.variableDeclaration('const', [
            t.variableDeclarator(snapshotId, t.objectExpression([
                t.objectProperty(t.identifier('variables'), t.arrayExpression([])),
                t.objectProperty(t.identifier('arrays'), t.arrayExpression([])),
            ])),
        ]),
    ];
    identifierNames.forEach((name) => {
        const valueId = t.identifier('value');
        const tryBlock = t.blockStatement([
            t.variableDeclaration('const', [t.variableDeclarator(valueId, t.identifier(name))]),
            t.ifStatement(t.callExpression(t.memberExpression(t.identifier('Array'), t.identifier('isArray')), [valueId]), t.blockStatement([
                t.expressionStatement(t.callExpression(t.memberExpression(t.memberExpression(snapshotId, t.identifier('arrays')), t.identifier('push')), [
                    t.objectExpression([
                        t.objectProperty(t.identifier('name'), t.stringLiteral(name)),
                        t.objectProperty(t.identifier('values'), t.callExpression(t.memberExpression(t.identifier('Array'), t.identifier('from')), [valueId])),
                    ]),
                ])),
            ]), t.blockStatement([
                t.expressionStatement(t.callExpression(t.memberExpression(t.memberExpression(snapshotId, t.identifier('variables')), t.identifier('push')), [
                    t.objectExpression([
                        t.objectProperty(t.identifier('name'), t.stringLiteral(name)),
                        t.objectProperty(t.identifier('value'), valueId),
                    ]),
                ])),
            ])),
        ]);
        statements.push(t.tryStatement(tryBlock, t.catchClause(t.identifier('error'), t.blockStatement([]))));
    });
    statements.push(t.returnStatement(snapshotId));
    return t.callExpression(t.arrowFunctionExpression([], t.blockStatement(statements)), []);
}
function createTraceStatement(path) {
    const lineNumber = path.node.loc?.start.line;
    if (!lineNumber)
        return null;
    const identifiers = collectIdentifiers(path);
    const snapshotExpression = createSnapshotIife(identifiers);
    const action = resolveAction(path);
    const payload = t.objectExpression([
        t.objectProperty(t.identifier('line'), t.numericLiteral(lineNumber)),
        t.objectProperty(t.identifier('type'), t.stringLiteral(path.node.type)),
        t.objectProperty(t.identifier('action'), t.stringLiteral(action)),
        t.objectProperty(t.identifier('snapshot'), snapshotExpression),
    ]);
    return t.expressionStatement(t.callExpression(t.identifier('__trace'), [payload]));
}
const TRACE_HELPER = `
const __traceStart = Date.now()
const __traceSink = []
const __trace = (payload) => {
  const time = Date.now() - __traceStart
  __traceSink.push({
    id: \`step-\${__traceSink.length}\`,
    timestamp: time,
    ...payload,
  })
}
const __flushTrace = () => JSON.parse(JSON.stringify(__traceSink))
`;
function instrumentCode(source) {
    const ast = (0, parser_1.parse)(source, {
        sourceType: 'unambiguous',
        plugins: ['optionalChaining', 'nullishCoalescingOperator'],
        allowReturnOutsideFunction: true,
    });
    const instrumentGeneric = (path) => {
        if (path.node.loc == null)
            return;
        const traceStatement = createTraceStatement(path);
        if (!traceStatement)
            return;
        path.insertBefore(traceStatement);
    };
    const instrumentLoop = (path) => {
        if (path.node.loc == null)
            return;
        const traceStatement = createTraceStatement(path);
        if (!traceStatement)
            return;
        const bodyPath = path.get('body');
        if (bodyPath && !Array.isArray(bodyPath)) {
            if (bodyPath.isBlockStatement()) {
                bodyPath.node.body.unshift(traceStatement);
            }
            else {
                bodyPath.replaceWith(t.blockStatement([traceStatement, bodyPath.node]));
            }
        }
        else {
            path.insertBefore(traceStatement);
        }
    };
    const visitor = {
        ExpressionStatement(path) {
            if (t.isCallExpression(path.node.expression)) {
                const callee = path.node.expression.callee;
                if (t.isIdentifier(callee) && callee.name === '__trace') {
                    return;
                }
            }
            instrumentGeneric(path);
        },
        VariableDeclaration(path) {
            const parent = path.parentPath;
            if (parent?.isForStatement() && parent.node.init === path.node) {
                return;
            }
            if ((parent?.isForInStatement() || parent?.isForOfStatement()) && parent.node.left === path.node) {
                return;
            }
            instrumentGeneric(path);
        },
        IfStatement(path) {
            instrumentGeneric(path);
        },
        ReturnStatement(path) {
            instrumentGeneric(path);
        },
        SwitchStatement(path) {
            instrumentGeneric(path);
        },
        ForStatement: instrumentLoop,
        WhileStatement: instrumentLoop,
        DoWhileStatement: instrumentLoop,
        ForInStatement: instrumentLoop,
        ForOfStatement: instrumentLoop,
    };
    (0, traverse_1.default)(ast, visitor);
    const { code } = (0, generator_1.default)(ast, { retainLines: true });
    logger_1.logger.debug('Instrumentation complete');
    return {
        code,
        traceHelper: TRACE_HELPER,
    };
}
//# sourceMappingURL=instrumenter.js.map