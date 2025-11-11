import { parse } from '@babel/parser'
import traverse, { type NodePath, type TraverseOptions } from '@babel/traverse'
import generate from '@babel/generator'
import * as t from '@babel/types'
import { logger } from '../utils/logger'

type InstrumentationResult = {
  code: string
  traceHelper: string
}

type TraceablePath = NodePath<
  | t.ExpressionStatement
  | t.VariableDeclaration
  | t.IfStatement
  | t.ForStatement
  | t.WhileStatement
  | t.DoWhileStatement
  | t.ReturnStatement
  | t.ForInStatement
  | t.ForOfStatement
  | t.SwitchStatement
>

const ACTION_MAP: Partial<Record<string, string>> = {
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
}

function resolveAction(path: TraceablePath): string {
  if (path.isExpressionStatement()) {
    const expr = path.node.expression
    if (t.isAssignmentExpression(expr) || t.isUpdateExpression(expr)) {
      return 'assign'
    }
    if (t.isCallExpression(expr)) {
      return 'call'
    }
  }
  return ACTION_MAP[path.node.type] ?? 'log'
}

function collectIdentifiers(path: TraceablePath): string[] {
  const identifiers = new Set<string>()

  path.traverse({
    Identifier(innerPath: NodePath<t.Identifier>) {
      if (!innerPath.isReferencedIdentifier()) return
      const name = innerPath.node.name
      if (name.startsWith('__trace')) return
      if (innerPath.scope.hasGlobal(name) && !innerPath.scope.hasBinding(name, true)) return
      if (['console', 'Math', 'JSON', 'Array', 'Object'].includes(name)) return
      identifiers.add(name)
    },
    ThisExpression(innerPath: NodePath<t.ThisExpression>) {
      identifiers.add('this')
      innerPath.skip()
    },
  })

  return Array.from(identifiers)
}

function createSnapshotIife(identifierNames: string[]): t.Expression {
  const snapshotId = t.identifier('snapshot')
  const statements: t.Statement[] = [
    t.variableDeclaration('const', [
      t.variableDeclarator(
        snapshotId,
        t.objectExpression([
          t.objectProperty(t.identifier('variables'), t.arrayExpression([])),
          t.objectProperty(t.identifier('arrays'), t.arrayExpression([])),
        ]),
      ),
    ]),
  ]

  identifierNames.forEach((name) => {
    const valueId = t.identifier('value')

    const tryBlock = t.blockStatement([
      t.variableDeclaration('const', [t.variableDeclarator(valueId, t.identifier(name))]),
      t.ifStatement(
        t.callExpression(t.memberExpression(t.identifier('Array'), t.identifier('isArray')), [valueId]),
        t.blockStatement([
          t.expressionStatement(
            t.callExpression(
              t.memberExpression(t.memberExpression(snapshotId, t.identifier('arrays')), t.identifier('push')),
              [
                t.objectExpression([
                  t.objectProperty(t.identifier('name'), t.stringLiteral(name)),
                  t.objectProperty(
                    t.identifier('values'),
                    t.callExpression(t.memberExpression(t.identifier('Array'), t.identifier('from')), [valueId]),
                  ),
                ]),
              ],
            ),
          ),
        ]),
        t.blockStatement([
          t.expressionStatement(
            t.callExpression(
              t.memberExpression(t.memberExpression(snapshotId, t.identifier('variables')), t.identifier('push')),
              [
                t.objectExpression([
                  t.objectProperty(t.identifier('name'), t.stringLiteral(name)),
                  t.objectProperty(t.identifier('value'), valueId),
                ]),
              ],
            ),
          ),
        ]),
      ),
    ])

    statements.push(t.tryStatement(tryBlock, t.catchClause(t.identifier('error'), t.blockStatement([]))))
  })

  statements.push(t.returnStatement(snapshotId))

  return t.callExpression(t.arrowFunctionExpression([], t.blockStatement(statements)), [])
}

function createTraceStatement(path: TraceablePath): t.ExpressionStatement | null {
  const lineNumber = path.node.loc?.start.line
  if (!lineNumber) return null

  const identifiers = collectIdentifiers(path)
  const snapshotExpression = createSnapshotIife(identifiers)
  const action = resolveAction(path)

  const payload = t.objectExpression([
    t.objectProperty(t.identifier('line'), t.numericLiteral(lineNumber)),
    t.objectProperty(t.identifier('type'), t.stringLiteral(path.node.type)),
    t.objectProperty(t.identifier('action'), t.stringLiteral(action)),
    t.objectProperty(t.identifier('snapshot'), snapshotExpression),
  ])

  return t.expressionStatement(t.callExpression(t.identifier('__trace'), [payload]))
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
`

export function instrumentCode(source: string): InstrumentationResult {
  const ast = parse(source, {
    sourceType: 'unambiguous',
    plugins: ['optionalChaining', 'nullishCoalescingOperator'],
    allowReturnOutsideFunction: true,
  })

  const instrumentGeneric = (path: TraceablePath) => {
    if (path.node.loc == null) return
    const traceStatement = createTraceStatement(path)
    if (!traceStatement) return
    path.insertBefore(traceStatement)
  }

  const instrumentLoop = (path: NodePath<t.ForStatement | t.WhileStatement | t.DoWhileStatement | t.ForInStatement | t.ForOfStatement>) => {
    if (path.node.loc == null) return
    const traceStatement = createTraceStatement(path as unknown as TraceablePath)
    if (!traceStatement) return

    const bodyPath = path.get('body')
    if (bodyPath && !Array.isArray(bodyPath)) {
      if (bodyPath.isBlockStatement()) {
        bodyPath.node.body.unshift(traceStatement)
      } else {
        bodyPath.replaceWith(t.blockStatement([traceStatement, bodyPath.node]))
      }
    } else {
      path.insertBefore(traceStatement)
    }
  }

  const visitor: TraverseOptions = {
    ExpressionStatement(path) {
      if (t.isCallExpression(path.node.expression)) {
        const callee = path.node.expression.callee
        if (t.isIdentifier(callee) && callee.name === '__trace') {
          return
        }
      }
      instrumentGeneric(path as unknown as TraceablePath)
    },
    VariableDeclaration(path) {
      const parent = path.parentPath
      if (parent?.isForStatement() && parent.node.init === path.node) {
        return
      }
      if ((parent?.isForInStatement() || parent?.isForOfStatement()) && parent.node.left === path.node) {
        return
      }
      instrumentGeneric(path as unknown as TraceablePath)
    },
    IfStatement(path) {
      instrumentGeneric(path as unknown as TraceablePath)
    },
    ReturnStatement(path) {
      instrumentGeneric(path as unknown as TraceablePath)
    },
    SwitchStatement(path) {
      instrumentGeneric(path as unknown as TraceablePath)
    },
    ForStatement: instrumentLoop,
    WhileStatement: instrumentLoop,
    DoWhileStatement: instrumentLoop,
    ForInStatement: instrumentLoop,
    ForOfStatement: instrumentLoop,
  }

  traverse(ast, visitor)

  const { code } = generate(ast, { retainLines: true })
  logger.debug('Instrumentation complete')

  return {
    code,
    traceHelper: TRACE_HELPER,
  }
}


