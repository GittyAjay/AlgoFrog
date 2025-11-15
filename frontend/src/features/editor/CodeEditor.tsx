import Editor, { useMonaco } from '@monaco-editor/react'
import { Play, RotateCcw, ChevronLeft, ChevronRight, Maximize2, Minimize2, LayoutGrid, Columns, Monitor } from 'lucide-react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { codeAtom, activeLanguageAtom, initialInputAtom, traceAtom, currentStepIndexAtom, editorFullScreenAtom, executionModeAtom, normalRunResultAtom, liveOutputAtom, languageOptions, layoutModeAtom } from '../../state/atoms'
import { useTraceRunner } from '../../hooks/useTraceRunner'
import { Panel } from '../../components/Panel'
import {
  buildTimeline,
  formatActionLabel,
  formatVariableChange,
  type TimelineEntry,
} from '../../utils/buildTimeline'
import clsx from 'classnames'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { explainTrace } from '../../lib/api-client'
import type { ExecutionTrace } from '../../types'
import type { FormEvent } from 'react'

const playgroundOptions = {
  fontSize: 14,
  minimap: { enabled: false },
  lineNumbers: 'on' as const,
  scrollBeyondLastLine: false,
  automaticLayout: true,
  smoothScrolling: true,
  tabSize: 2,
  readOnly: false,
  contextmenu: true, // Enable context menu (right-click) which includes copy/paste
  quickSuggestions: true,
  wordWrap: 'on' as const,
}

const formatChangedSummary = (entry: TimelineEntry) => {
  const segments: string[] = []
  entry.changed.forEach((indices, arrayId) => {
    if (!indices.size) return
    const preview = Array.from(indices)
      .slice(0, 3)
      .map((value) => `#${value}`)
      .join(', ')
    segments.push(preview ? `${arrayId} (${preview})` : arrayId)
  })
  if (entry.variableChanges.length) {
    const changes = entry.variableChanges.slice(0, 2).map((change) => formatVariableChange(change))
    const extra = entry.variableChanges.length - changes.length
    const variablesSummary = `Variables: ${changes.join('; ')}${extra > 0 ? `, +${extra} more` : ''}`
    segments.push(variablesSummary)
  }
  return segments.length ? segments.join(' · ') : 'No state changes recorded in this step.'
}

const describeAction = (entry: TimelineEntry) => {
  switch (entry.step.action) {
    case 'assign':
      return 'Value updated.'
    case 'compare':
      return 'Check controls flow.'
    case 'loop':
      return 'Loop continues.'
    case 'return':
      return 'Return result.'
    case 'call':
      return 'Function called.'
    case 'swap':
      return 'Swapped entries.'
    case 'pointer':
      return 'Pointer moved.'
    case 'log':
      return 'Logged output.'
    default:
      return 'Operation recorded.'
  }
}

const extractCodeSnippet = (source: string, lineNumber: number, radius = 4) => {
  if (!source) return ''
  const lines = source.split(/\r?\n/)
  const targetIndex = Math.max(0, Math.min(lines.length - 1, lineNumber - 1))
  const start = Math.max(0, targetIndex - radius)
  const end = Math.min(lines.length, targetIndex + radius + 1)
  return lines.slice(start, end).join('\n')
}

const truncateSource = (source: string, maxLines = 220) => {
  const lines = source.split(/\r?\n/)
  if (lines.length <= maxLines) return source
  const headCount = Math.floor(maxLines / 2)
  const tailCount = maxLines - headCount
  const head = lines.slice(0, headCount)
  const tail = lines.slice(-tailCount)
  return `${head.join('\n')}\n// … trimmed for brevity …\n${tail.join('\n')}`
}

const summariseVariables = (variables: TimelineEntry['step']['variables']) => {
  if (!variables.length) return 'No variables captured for this step.'
  const previews = variables.slice(0, 6).map((variable) => {
    const valuePreview =
      variable.value === undefined ? 'undefined' : JSON.stringify(variable.value, null, 0)
    return `${variable.name}=${valuePreview}`
  })
  const suffix = variables.length > previews.length ? ' …' : ''
  return previews.join(', ') + suffix
}

const summariseArrays = (arrays: TimelineEntry['step']['arrays']) => {
  if (!arrays.length) return 'No arrays captured for this step.'
  const previews = arrays.slice(0, 3).map((array) => {
    const head = array.values.slice(0, 6).map((value) => JSON.stringify(value)).join(', ')
    const ellipsis = array.values.length > 6 ? ', …' : ''
    return `${array.label}: [${head}${ellipsis}]`
  })
  const suffix = arrays.length > previews.length ? ' …' : ''
  return previews.join(' | ') + suffix
}

const buildExplainPrompt = ({
  algorithmName,
  entry,
  snippet,
  fullSource,
  changedSummary,
  actionSummary,
  previousSummary,
}: {
  algorithmName: string
  entry: TimelineEntry
  snippet: string
  fullSource: string
  changedSummary: string
  actionSummary: string
  previousSummary: string | null
}) => {
  const variableInfo = summariseVariables(entry.step.variables)
  const arrayInfo = summariseArrays(entry.step.arrays)
  const trimmedSource = truncateSource(fullSource)
  const previousBlock = previousSummary ? `Previous step summary: ${previousSummary}\n` : ''

  return `You are explaining a line of code to a beginner.
Algorithm: ${algorithmName}
Step summary: ${entry.summary}
Action: ${actionSummary}
Line: ${entry.step.line}
What changed: ${changedSummary}
${previousBlock}Key variables: ${variableInfo}
Key arrays: ${arrayInfo}

Important code snippet:
\`\`\`javascript
${snippet || '// snippet unavailable'}
\`\`\`

Trimmed source for extra context:
\`\`\`javascript
${trimmedSource}
\`\`\`

Write a short explanation using plain language. Structure it like this:
• What this line does (1 sentence).
• Mini-example using the current values (left=${entry.step.variables.find((v) => v.name === 'left')?.value ?? '?'} etc.) to show how the condition works.
• What goes wrong if removed or changed (1–2 sentences).

Prefer bullets or short sentences over long paragraphs. Avoid generic phrases such as "loop iterates"; be specific about the condition and values shown above.`
}

const truncateText = (text: string, limit = 140) => {
  if (text.length <= limit) return text
  return `${text.slice(0, limit).trimEnd()}…`
}

const LiveOutputPanel = ({ liveOutput, className = '' }: { liveOutput: { stdout: string; stderr: string; exitCode?: number; durationMs?: number; isRunning: boolean }; className?: string }) => {
  const stdoutRef = useRef<HTMLPreElement>(null)
  const stderrRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    // Auto-scroll to bottom when new output arrives
    if (stdoutRef.current) {
      stdoutRef.current.scrollTop = stdoutRef.current.scrollHeight
    }
    if (stderrRef.current) {
      stderrRef.current.scrollTop = stderrRef.current.scrollHeight
    }
  }, [liveOutput.stdout, liveOutput.stderr])

  return (
    <div className={`rounded-xl border border-white/10 bg-black/40 p-4 flex flex-col ${className}`}>
      <div className="mb-2 flex items-center justify-between flex-shrink-0">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-white/80">
          Live Output {liveOutput.isRunning && <span className="ml-2 text-xs text-white/50">(Running...)</span>}
        </h3>
        {liveOutput.exitCode !== undefined && (
          <div className="flex items-center gap-2 text-xs text-white/60">
            <span>Exit Code: {liveOutput.exitCode}</span>
            {liveOutput.durationMs && (
              <>
                <span>•</span>
                <span>{liveOutput.durationMs}ms</span>
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto min-h-0">
        {liveOutput.stderr ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 mb-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-400">Error/Stderr</p>
            <pre
              ref={stderrRef}
              className="mt-2 whitespace-pre-wrap break-words text-sm text-red-300 font-mono"
            >
              {liveOutput.stderr}
            </pre>
          </div>
        ) : null}
        {liveOutput.stdout ? (
          <div className={`rounded-lg border border-white/10 bg-white/5 p-3 ${liveOutput.isRunning ? 'animate-pulse' : ''}`}>
            <pre
              ref={stdoutRef}
              className="whitespace-pre-wrap break-words text-sm text-white/90 font-mono"
            >
              {liveOutput.stdout}
              {liveOutput.isRunning && <span className="inline-block w-2 h-4 bg-white/50 ml-1 animate-blink">|</span>}
            </pre>
          </div>
        ) : liveOutput.isRunning ? (
          <p className="text-sm text-white/60 italic">Waiting for output...</p>
        ) : null}
      </div>
    </div>
  )
}

const NormalRunOutputPanel = ({ result, className = '' }: { result: { output: string; error?: string; exitCode: number; durationMs: number }; className?: string }) => {
  return (
    <div className={`rounded-xl border border-white/10 bg-black/40 p-4 flex flex-col ${className}`}>
      <div className="mb-2 flex items-center justify-between flex-shrink-0">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-white/80">Output</h3>
        <div className="flex items-center gap-2 text-xs text-white/60">
          <span>Exit Code: {result.exitCode}</span>
          <span>•</span>
          <span>{result.durationMs}ms</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0">
        {result.error ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 mb-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-400">Error</p>
            <pre className="mt-2 whitespace-pre-wrap break-words text-sm text-red-300 font-mono">
              {result.error}
            </pre>
          </div>
        ) : null}
        {result.output ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <pre className="whitespace-pre-wrap break-words text-sm text-white/90 font-mono">
              {result.output}
            </pre>
          </div>
        ) : !result.error ? (
          <p className="text-sm text-white/60 italic">No output</p>
        ) : null}
      </div>
    </div>
  )
}

const InlineDryRunCard = ({
  entry,
  previous,
  totalSteps,
  trace,
  sourceCode,
}: {
  entry: TimelineEntry
  previous: TimelineEntry | null
  totalSteps: number
  trace: ExecutionTrace | null
  sourceCode: string
}) => {
  const [aiSummary, setAiSummary] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [chatHistory, setChatHistory] = useState<{ id: string; role: 'user' | 'assistant'; content: string }[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const explanationCacheRef = useRef<Map<string, string>>(new Map())
  const cacheKey = trace ? `${trace.algorithmName}-${entry.step.index}` : null
  const [expandedCard, setExpandedCard] = useState<'changed' | 'why' | 'previous' | null>(null)

  useEffect(() => {
    if (!cacheKey) {
      setAiSummary(null)
      setAiError(null)
      setAiLoading(false)
      setChatHistory([])
      setChatInput('')
      setChatLoading(false)
      return
    }
    const cached = explanationCacheRef.current.get(cacheKey) ?? null
    setAiSummary(cached)
    setAiError(null)
    setAiLoading(false)
  }, [cacheKey])

  const handleExplain = async () => {
    if (!trace || !cacheKey || aiLoading) return
    const cached = explanationCacheRef.current.get(cacheKey)
    if (cached) {
      setAiSummary(cached)
      setAiError(null)
      return
    }
    setAiLoading(true)
    setAiError(null)
    try {
      const snippet = extractCodeSnippet(sourceCode, entry.step.line)
      const question = buildExplainPrompt({
        algorithmName: trace?.algorithmName ?? 'Custom Algorithm',
        entry,
        snippet,
        fullSource: sourceCode,
        changedSummary: formatChangedSummary(entry),
        actionSummary: describeAction(entry),
        previousSummary: previous?.summary ?? null,
      })

      const response = await explainTrace({
        trace,
        focusStepIndex: entry.step.index,
        question,
      })
      const summary = response.reasoning.trim()
      explanationCacheRef.current.set(cacheKey, summary)
      setAiSummary(summary)
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : 'Unable to fetch AI insight. Please try again in a moment.',
      )
    } finally {
      setAiLoading(false)
    }
  }

  const handleChatSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!trace || !cacheKey || !chatInput.trim() || chatLoading) return
    const userMessage = chatInput.trim()
    setChatHistory((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', content: userMessage },
    ])
    setChatInput('')
    setChatLoading(true)
    try {
      const snippet = extractCodeSnippet(sourceCode, entry.step.line)
      const question = buildExplainPrompt({
        algorithmName: trace.algorithmName,
        entry,
        snippet,
        fullSource: sourceCode,
        changedSummary: formatChangedSummary(entry),
        actionSummary: describeAction(entry),
        previousSummary: previous?.summary ?? null,
      })
      const response = await explainTrace({
        trace,
        focusStepIndex: entry.step.index,
        question: `${question}\n\nLearner follow-up question: ${userMessage}`,
      })
      const summary = response.reasoning.trim()
      setChatHistory((prev) => [
        ...prev,
        { id: `assistant-${Date.now()}`, role: 'assistant', content: summary },
      ])
    } catch (error) {
      setChatHistory((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content:
            error instanceof Error
              ? `⚠️ ${error.message}`
              : '⚠️ Unable to fetch an answer right now. Please try again shortly.',
        },
      ])
    } finally {
      setChatLoading(false)
    }
  }

  const handleExpand = (card: 'changed' | 'why' | 'previous') => {
    setExpandedCard(card)
  }

  const closeExpanded = () => setExpandedCard(null)

  const renderExpandedOverlay = () => {
    if (!expandedCard) return null

    let title = ''
    let content: JSX.Element | string = ''

    if (expandedCard === 'changed') {
      title = 'What changed'
      content = (
        <div className="space-y-4 text-sm text-white/80">
          <p>{formatChangedSummary(entry)}</p>
          {entry.variableChanges.length ? (
            <div>
              <h4 className="text-xs uppercase tracking-[0.35em] text-white/50">Variable Changes</h4>
              <ul className="mt-2 space-y-1">
                {entry.variableChanges.map((change, index) => (
                  <li key={`${change.name}-${index}`}>{formatVariableChange(change)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {entry.step.arrays.length ? (
            <div>
              <h4 className="text-xs uppercase tracking-[0.35em] text-white/50">Array Snapshots</h4>
              <div className="mt-2 space-y-2">
                {entry.step.arrays.map((array) => (
                  <div key={`${entry.step.id ?? entry.step.index}-${array.id}`} className="rounded-lg border border-white/10 bg-white/5 p-3">
                    <p className="font-semibold text-white">{array.label}</p>
                    <p className="mt-1 font-mono text-xs text-white/80">[{array.values.map((value) => JSON.stringify(value)).join(', ')}]</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )
    } else if (expandedCard === 'why') {
      title = 'Why it matters'
      content = (
        <div className="space-y-4 text-sm text-white/80">
          <p>{describeAction(entry)}</p>
          {aiSummary ? (
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <h4 className="text-xs uppercase tracking-[0.35em] text-white/50">AI Explanation</h4>
              <p className="mt-2 whitespace-pre-wrap text-white/80">{aiSummary}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              handleExplain()
            }}
            disabled={!trace || aiLoading}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] transition',
              !trace || aiLoading ? 'cursor-not-allowed opacity-50' : 'hover:border-white/35 hover:text-white',
            )}
          >
            {aiLoading ? 'Summarising…' : 'Refresh AI Explain'}
          </button>
          {aiError ? <p className="text-xs text-rose-300">{aiError}</p> : null}
          {expandedCard === 'why' ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-white/10 bg-black/30 p-3 max-h-48 overflow-y-auto">
                {chatHistory.length === 0 ? (
                  <p className="text-xs text-white/60">
                    Ask a follow-up question to explore this condition further.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs text-white/80">
                    {chatHistory.map((message) => (
                      <li
                        key={message.id}
                        className={clsx(
                          'rounded-md border border-white/10 bg-white/5 p-2',
                          message.role === 'user' ? 'text-white' : 'text-white/80',
                        )}
                      >
                        <p className="uppercase tracking-[0.25em] text-[10px] text-white/40">
                          {message.role === 'user' ? 'You' : 'AI'}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Ask a follow-up question..."
                  className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none placeholder:text-white/40 focus:border-white/40"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className={clsx(
                    'rounded-lg border border-white/15 px-3 py-2 text-xs uppercase tracking-[0.25em] text-white transition',
                    chatLoading || !chatInput.trim()
                      ? 'cursor-not-allowed opacity-50'
                      : 'hover:border-white/35 hover:text-white',
                  )}
                >
                  {chatLoading ? '…Sending' : 'Ask'}
                </button>
              </form>
            </div>
          ) : null}
        </div>
      )
    } else if (expandedCard === 'previous') {
      title = 'Previously'
      content = (
        <div className="space-y-4 text-sm text-white/80">
          <p>{previous?.summary ?? 'No earlier context available.'}</p>
        </div>
      )
    }

    const overlay = (
      <div
        className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/80 p-6"
        onClick={closeExpanded}
        role="presentation"
      >
        <div
          className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0D1323] p-6 text-white shadow-[0_30px_60px_rgba(3,7,18,0.65)]"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={closeExpanded}
            className="absolute right-4 top-4 rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-white/70 transition hover:border-white/50 hover:text-white"
          >
            Close
          </button>
          <h3 className="text-lg font-semibold uppercase tracking-[0.35em] text-white/70">{title}</h3>
          <div className="mt-4">{content}</div>
        </div>
      </div>
    )

    if (typeof document !== 'undefined' && document.body) {
      return createPortal(overlay, document.body)
    }

    return overlay
  }

  const changedSummary = formatChangedSummary(entry)

  return (
    <div className="dryrun-widget">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/50">
            {formatActionLabel(entry.step.action)} · Line {entry.step.line}
          </p>
          <h3 className="text-xl font-semibold text-white leading-tight">{entry.summary}</h3>
        </div>
        <span className="rounded-full border border-white/10 bg-white/10 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/85">
          Step {entry.step.index + 1}/{totalSteps}
        </span>
      </header>

      <section className="mt-4 grid gap-4 lg:grid-cols-[repeat(3,minmax(0,1fr))]">
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleExpand('changed')}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') handleExpand('changed')
          }}
          className="cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 text-left text-xs text-white/80 transition hover:border-white/20 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/55">What changed</p>
          <p className="mt-2 text-sm leading-relaxed text-white/90">{truncateText(changedSummary, 160)}</p>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleExpand('why')}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') handleExpand('why')
          }}
          className="cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 text-left text-xs text-white/80 transition hover:border-white/20 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/55">Why it matters</p>
          <p className="mt-2 text-sm leading-relaxed text-white/90">{describeAction(entry)}</p>
          <div className="mt-3 border-t border-white/10 pt-3">
            {aiSummary ? (
              <p className="text-xs leading-relaxed text-white/80 whitespace-pre-wrap">{truncateText(aiSummary, 200)}</p>
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  handleExplain()
                }}
                disabled={!trace || aiLoading}
                className={clsx(
                  'inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] transition',
                  !trace || aiLoading
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:border-white/35 hover:text-white',
                )}
              >
                {aiLoading ? 'Summarising…' : 'AI Explain'}
              </button>
            )}
            {aiError ? <p className="mt-2 text-xs text-rose-300">{aiError}</p> : null}
            {expandedCard === 'why' ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-white/10 bg-black/30 p-3 max-h-48 overflow-y-auto">
                  {chatHistory.length === 0 ? (
                    <p className="text-xs text-white/60">
                      Ask a follow-up question to explore this condition further.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-xs text-white/80">
                      {chatHistory.map((message) => (
                        <li
                          key={message.id}
                          className={clsx(
                            'rounded-md border border-white/10 bg-white/5 p-2',
                            message.role === 'user' ? 'text-white' : 'text-white/80',
                          )}
                        >
                          <p className="uppercase tracking-[0.25em] text-[10px] text-white/40">
                            {message.role === 'user' ? 'You' : 'AI'}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    placeholder="Ask a follow-up question..."
                    className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none placeholder:text-white/40 focus:border-white/40"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !chatInput.trim()}
                    className={clsx(
                      'rounded-lg border border-white/15 px-3 py-2 text-xs uppercase tracking-[0.25em] text-white transition',
                      chatLoading || !chatInput.trim()
                        ? 'cursor-not-allowed opacity-50'
                        : 'hover:border-white/35 hover:text-white',
                    )}
                  >
                    {chatLoading ? '…Sending' : 'Ask'}
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        </div>
        {previous ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleExpand('previous')}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') handleExpand('previous')
            }}
            className="cursor-pointer rounded-2xl border border-white/10 bg-white/5 p-4 text-left text-xs text-white/75 transition hover:border-white/20 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <p className="text-[10px] uppercase tracking-[0.3em] text-white/55">Previously</p>
            <p className="mt-2 text-sm leading-relaxed text-white/90">{truncateText(previous.summary ?? '', 160)}</p>
          </div>
        ) : null}
      </section>

      {entry.step.variables.length ? (
        <section className="mt-3 space-y-2">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/50">Variables</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {entry.step.variables.map((variable) => (
              <div key={variable.name} className="rounded-lg border border-white/10 bg-white/8 p-2 text-xs text-white/80">
                <p className="text-[10px] uppercase tracking-[0.3em] text-white/50">{variable.name}</p>
                <p className="mt-1 font-mono text-sm text-white">
                  {variable.value === undefined ? '—' : JSON.stringify(variable.value)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {entry.step.arrays.length ? (
        <section className="mt-4 space-y-3">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/50">Arrays</p>
          {entry.step.arrays.map((array) => {
            const changedSet = entry.changed.get(array.id) ?? new Set<number>()
            const cumulativeSet = entry.cumulative.get(array.id) ?? new Set<number>()
            const touchedSet = new Set<number>()
            cumulativeSet.forEach((value) => {
              if (!changedSet.has(value)) touchedSet.add(value)
            })
            const pointers = Object.entries(array.pointerMap ?? {})

            return (
              <div key={`${entry.step.id ?? entry.step.index}-${array.id}`} className="rounded-2xl border border-white/10 bg-white/8 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.3em] text-white/55">
                  <span>{array.label}</span>
                  {pointers.length ? (
                    <div className="flex flex-wrap gap-2">
                      {pointers.map(([name, idx]) => (
                        <span
                          key={name}
                          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/10 px-2 py-1 text-[10px] tracking-[0.25em] text-white/75"
                        >
                          {name} → {idx}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap items-start gap-2">
                  {array.values.map((value, arrayIndex) => (
                    <div
                      key={`${array.id}-${arrayIndex}`}
                      className={clsx(
                        'flex min-w-[70px] flex-1 flex-col items-center justify-center rounded-lg border px-3 py-2 text-sm font-semibold transition-all',
                        changedSet.has(arrayIndex)
                          ? 'border-[#7C8CFF] bg-[#7C8CFF]/25 text-white shadow-[0_0_12px_rgba(124,140,255,0.45)]'
                          : touchedSet.has(arrayIndex)
                            ? 'border-white/20 bg-white/10 text-white/90'
                            : 'border-white/10 bg-white/5 text-white/80',
                      )}
                    >
                      <span className="font-mono text-base">{String(value)}</span>
                      <span className="text-[10px] uppercase tracking-[0.3em] text-white/50">#{arrayIndex}</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </section>
      ) : null}

      {renderExpandedOverlay()}
    </div>
  )
}

export function CodeEditor() {
  const [code, setCode] = useAtom(codeAtom)
  const [language, setLanguage] = useAtom(activeLanguageAtom)
  const [input, setInput] = useAtom(initialInputAtom)
  const [executionMode, setExecutionMode] = useAtom(executionModeAtom)
  const [layoutMode, setLayoutMode] = useAtom(layoutModeAtom)
  const normalRunResult = useAtomValue(normalRunResultAtom)
  const liveOutput = useAtomValue(liveOutputAtom)
  const setLiveOutput = useSetAtom(liveOutputAtom)
  const trace = useAtomValue(traceAtom)
  const [currentIndex, setCurrentIndex] = useAtom(currentStepIndexAtom)
  const [isFullScreen, setIsFullScreen] = useAtom(editorFullScreenAtom)
  const { run, isPending } = useTraceRunner()
  const monacoInstance = useMonaco()
  const autoRunTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isRunningRef = useRef(false)

  // Track previous values to detect actual changes
  const prevCodeRef = useRef(code)
  const prevInputRef = useRef(input)
  const prevLanguageRef = useRef(language.id)
  const prevModeRef = useRef(executionMode)
  const runRef = useRef(run)

  // Keep refs updated
  useEffect(() => {
    runRef.current = run
    isRunningRef.current = isPending
  }, [run, isPending])

  // Auto-switch to stacked layout when entering dry-run mode
  useEffect(() => {
    if (executionMode === 'dry-run' && layoutMode !== 'stacked') {
      setLayoutMode('stacked')
    }
  }, [executionMode, layoutMode, setLayoutMode])

  // Auto-run in live mode when code, input, or language changes
  useEffect(() => {
    const codeChanged = prevCodeRef.current !== code
    const inputChanged = prevInputRef.current !== input
    const languageChanged = prevLanguageRef.current !== language.id
    const modeChanged = prevModeRef.current !== executionMode

    // Update refs
    prevCodeRef.current = code
    prevInputRef.current = input
    prevLanguageRef.current = language.id
    prevModeRef.current = executionMode

    if (executionMode === 'live' && code.trim()) {
      // Only auto-run if something actually changed and we're not already running
      if ((codeChanged || inputChanged || languageChanged || modeChanged) && !isRunningRef.current) {
        // Clear previous output
        setLiveOutput({ stdout: '', stderr: '', isRunning: false })
        
        // Clear any existing timeout
        if (autoRunTimeoutRef.current) {
          clearTimeout(autoRunTimeoutRef.current)
        }
        
        // Auto-run after a short delay (debounce)
        autoRunTimeoutRef.current = setTimeout(() => {
          // Check if still not running before executing
          if (!isRunningRef.current) {
            isRunningRef.current = true
            runRef.current()
              .catch((err) => {
                console.error('[AlgoFrog] Auto-run failed:', err)
                isRunningRef.current = false
              })
              .finally(() => {
                // Reset after a short delay to allow state to update
                setTimeout(() => {
                  isRunningRef.current = false
                }, 100)
              })
          }
        }, 500) // 500ms debounce
      }
      
      return () => {
        if (autoRunTimeoutRef.current) {
          clearTimeout(autoRunTimeoutRef.current)
        }
      }
    } else if (executionMode !== 'live') {
      // Clear live output when switching away from live mode
      if (modeChanged) {
        setLiveOutput({ stdout: '', stderr: '', isRunning: false })
      }
    }
  }, [code, input, language.id, executionMode, setLiveOutput])

  const timeline = useMemo(() => buildTimeline(trace), [trace])
  const totalSteps = timeline.length
  const safeIndex = totalSteps ? Math.min(Math.max(currentIndex, 0), totalSteps - 1) : 0
  const currentEntry = timeline[safeIndex] ?? null
  const previousEntry = safeIndex > 0 ? timeline[safeIndex - 1] ?? null : null
  const progress = totalSteps ? Math.round(((safeIndex + 1) / totalSteps) * 100) : 0

  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const editorContainerRef = useRef<HTMLDivElement | null>(null)
  const panelContainerRef = useRef<HTMLDivElement | null>(null)
  const widgetRootRef = useRef<Root | null>(null)
  const widgetElementRef = useRef<HTMLDivElement | null>(null)
  const contentWidgetRef = useRef<MonacoEditor.IContentWidget | null>(null)
  const widgetLineRef = useRef<number>(1)
  const widgetIdRef = useRef<string>('algofrog-dryrun-widget')
  const decorationIdsRef = useRef<string[]>([])

  const handleRun = async () => {
    await run()
  }

  const goTo = useCallback(
    (next: number) => {
      if (!totalSteps) return
      const bounded = Math.min(Math.max(next, 0), totalSteps - 1)
      setCurrentIndex(bounded)
    },
    [setCurrentIndex, totalSteps],
  )

  const goPrevious = useCallback(() => goTo(currentIndex - 1), [goTo, currentIndex])
  const goNext = useCallback(() => goTo(currentIndex + 1), [goTo, currentIndex])
  const resetSteps = useCallback(() => goTo(0), [goTo])

  const onEditorMount = useCallback(
    (editorInstance: MonacoEditor.IStandaloneCodeEditor) => {
      editorRef.current = editorInstance
    },
    [],
  )

  useEffect(() => {
    const editorInstance = editorRef.current
    const monaco = monacoInstance
    if (!editorInstance || !monaco) return

    const adjustWidgetPosition = () => {
      const widgetNode = widgetElementRef.current
      const editorNode = editorInstance.getDomNode()
      if (!widgetNode || !editorNode) return
      const editorRect = editorNode.getBoundingClientRect()
      const padding = 20
      const availableHeight = Math.max(240, editorRect.height - padding * 2)

      widgetNode.style.maxHeight = `${Math.floor(availableHeight)}px`

      const widgetRect = widgetNode.getBoundingClientRect()
      let offsetY = 0

      const bottomOverflow = widgetRect.bottom - (editorRect.bottom - padding)
      if (bottomOverflow > 0) {
        offsetY -= bottomOverflow
      }

      const topOverflow = editorRect.top + padding - (widgetRect.top + offsetY)
      if (topOverflow > 0) {
        offsetY += topOverflow
      }

      widgetNode.style.setProperty('--dryrun-offset-y', `${offsetY - 12}px`)
    }

    if (!currentEntry) {
      decorationIdsRef.current = editorInstance.deltaDecorations(decorationIdsRef.current, [])
      if (contentWidgetRef.current) {
        editorInstance.removeContentWidget(contentWidgetRef.current)
        contentWidgetRef.current = null
      }
      widgetRootRef.current?.unmount()
      widgetRootRef.current = null
      if (widgetElementRef.current) {
        widgetElementRef.current.style.removeProperty('--dryrun-offset-y')
      }
      widgetElementRef.current = null
      return
    }

    const lineNumber = Math.max(currentEntry.step.line, 1)
    widgetLineRef.current = lineNumber

    decorationIdsRef.current = editorInstance.deltaDecorations(decorationIdsRef.current, [
      {
        range: new monaco.Range(lineNumber, 1, lineNumber, 1),
        options: {
          isWholeLine: true,
          className: 'dryrun-line-highlight',
          marginClassName: 'dryrun-gutter-highlight',
        },
      },
    ])

    editorInstance.revealLineInCenterIfOutsideViewport(lineNumber)

    if (!widgetElementRef.current) {
      widgetElementRef.current = document.createElement('div')
      widgetElementRef.current.className = 'dryrun-widget-container'
      widgetElementRef.current.style.setProperty('--dryrun-offset-y', '0px')
      widgetRootRef.current = createRoot(widgetElementRef.current)
      contentWidgetRef.current = {
        getId: () => widgetIdRef.current,
        getDomNode: () => widgetElementRef.current as HTMLDivElement,
        getPosition: () => ({
          position: { lineNumber: widgetLineRef.current, column: Number.MAX_SAFE_INTEGER },
          preference: [
            monaco.editor.ContentWidgetPositionPreference.ABOVE,
            monaco.editor.ContentWidgetPositionPreference.EXACT,
            monaco.editor.ContentWidgetPositionPreference.BELOW,
          ],
        }),
      }

      editorInstance.addContentWidget(contentWidgetRef.current)
    }

    widgetRootRef.current?.render(
      <InlineDryRunCard
        entry={currentEntry}
        previous={previousEntry}
        totalSteps={totalSteps}
        trace={trace}
        sourceCode={code}
      />,
    )

    if (contentWidgetRef.current) {
      editorInstance.layoutContentWidget(contentWidgetRef.current)
    }

    const rafId = requestAnimationFrame(adjustWidgetPosition)
    const disposables = [
      editorInstance.onDidScrollChange(adjustWidgetPosition),
      editorInstance.onDidLayoutChange(adjustWidgetPosition),
      editorInstance.onDidContentSizeChange(adjustWidgetPosition),
    ]
    window.addEventListener('resize', adjustWidgetPosition)

    return () => {
      cancelAnimationFrame(rafId)
      disposables.forEach((disposable) => disposable?.dispose())
      window.removeEventListener('resize', adjustWidgetPosition)
    }
  }, [currentEntry, previousEntry, totalSteps, monacoInstance, trace, code])

  useEffect(() => {
    return () => {
      const editorInstance = editorRef.current
      if (editorInstance && contentWidgetRef.current) {
        editorInstance.removeContentWidget(contentWidgetRef.current)
        contentWidgetRef.current = null
      }
      widgetRootRef.current?.unmount()
      widgetRootRef.current = null
      widgetElementRef.current = null
    }
  }, [])

  // Helper functions for cross-browser fullscreen API
  const getFullscreenElement = () => {
    return (
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement
    )
  }

  const requestFullscreen = (element: HTMLElement) => {
    if (element.requestFullscreen) {
      return element.requestFullscreen()
    } else if ((element as any).webkitRequestFullscreen) {
      return (element as any).webkitRequestFullscreen()
    } else if ((element as any).mozRequestFullScreen) {
      return (element as any).mozRequestFullScreen()
    } else if ((element as any).msRequestFullscreen) {
      return (element as any).msRequestFullscreen()
    }
    return Promise.reject(new Error('Fullscreen API not supported'))
  }

  const exitFullscreen = () => {
    if (document.exitFullscreen) {
      return document.exitFullscreen()
    } else if ((document as any).webkitExitFullscreen) {
      return (document as any).webkitExitFullscreen()
    } else if ((document as any).mozCancelFullScreen) {
      return (document as any).mozCancelFullScreen()
    } else if ((document as any).msExitFullscreen) {
      return (document as any).msExitFullscreen()
    }
    return Promise.reject(new Error('Fullscreen API not supported'))
  }

  const toggleFullScreen = async () => {
    const container = panelContainerRef.current || editorContainerRef.current
    if (!container) return

    try {
      if (getFullscreenElement()) {
        // Unlock keyboard when exiting fullscreen
        if ('keyboard' in navigator && 'unlock' in navigator.keyboard) {
          try {
            const unlockPromise = (navigator.keyboard as any).unlock()
            if (unlockPromise && typeof unlockPromise.then === 'function') {
              await unlockPromise
            }
          } catch (unlockError) {
            // Ignore unlock errors
            console.warn('Could not unlock keyboard:', unlockError)
          }
        }
        await exitFullscreen()
      } else {
        await requestFullscreen(container)
        // Lock keyboard to capture Ctrl+C and Ctrl+V in fullscreen
        if ('keyboard' in navigator && 'lock' in navigator.keyboard) {
          try {
            await (navigator.keyboard as any).lock(['ControlLeft', 'ControlRight', 'KeyC', 'KeyV'])
          } catch (keyboardError) {
            // Keyboard lock might require user gesture or permission
            console.warn('Could not lock keyboard:', keyboardError)
          }
        }
      }
    } catch (error) {
      console.error('Error toggling fullscreen:', error)
    }
  }

  // Listen to fullscreen changes to sync state
  useEffect(() => {
    const handleFullscreenChange = async () => {
      const isCurrentlyFullscreen = Boolean(getFullscreenElement())
      setIsFullScreen(isCurrentlyFullscreen)

      // Lock/unlock keyboard based on fullscreen state
      if ('keyboard' in navigator) {
        try {
          if (isCurrentlyFullscreen && 'lock' in navigator.keyboard) {
            // Lock keyboard to capture Ctrl+C and Ctrl+V in fullscreen
            const lockPromise = (navigator.keyboard as any).lock(['ControlLeft', 'ControlRight', 'KeyC', 'KeyV'])
            if (lockPromise && typeof lockPromise.then === 'function') {
              await lockPromise
            }
          } else if (!isCurrentlyFullscreen && 'unlock' in navigator.keyboard) {
            // Unlock keyboard when exiting fullscreen
            const unlockPromise = (navigator.keyboard as any).unlock()
            if (unlockPromise && typeof unlockPromise.then === 'function') {
              await unlockPromise
            }
          }
        } catch (keyboardError) {
          // Keyboard lock might require user gesture or permission
          console.warn('Could not manage keyboard lock:', keyboardError)
        }
      }
    }

    const events = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange']
    events.forEach((event) => {
      document.addEventListener(event, handleFullscreenChange)
    })

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleFullscreenChange)
      })
      // Cleanup: unlock keyboard on unmount
      if ('keyboard' in navigator && 'unlock' in navigator.keyboard) {
        const unlockPromise = (navigator.keyboard as any).unlock()
        if (unlockPromise && typeof unlockPromise.catch === 'function') {
          unlockPromise.catch(() => {
            // Ignore errors during cleanup
          })
        }
      }
    }
  }, [setIsFullScreen])

  const editorContent = (
    <>
      <div className={`flex flex-wrap items-center gap-4 ${isFullScreen ? 'mb-3 flex-shrink-0' : 'mb-3'}`}>
        <div className="flex items-center gap-2">
          <label className="text-[10px] uppercase tracking-widest text-white/40">Language</label>
          <select
            value={language.id}
            onChange={(e) => {
              const selected = languageOptions.find(l => l.id === e.target.value)
              if (selected) setLanguage(selected)
            }}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white outline-none focus:border-white/30"
          >
            {languageOptions.map((lang) => (
              <option key={lang.id} value={lang.id} className="bg-[#0D1323]">
                {lang.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[10px] uppercase tracking-widest text-white/40">Mode</label>
          <select
            value={executionMode}
            onChange={(e) => setExecutionMode(e.target.value as 'dry-run' | 'normal-run' | 'live')}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white outline-none focus:border-white/30"
          >
            <option value="dry-run" className="bg-[#0D1323]">Dry Run</option>
            <option value="normal-run" className="bg-[#0D1323]">Normal Run</option>
            <option value="live" className="bg-[#0D1323]">Live</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[10px] uppercase tracking-widest text-white/40">Layout</label>
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => setLayoutMode('stacked')}
              className={`p-1.5 rounded transition ${layoutMode === 'stacked' ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white'}`}
              title="Stacked (Code above, Output below)"
            >
              <LayoutGrid className="size-3.5" />
            </button>
            {executionMode !== 'dry-run' && (
              <button
                type="button"
                onClick={() => setLayoutMode('side-by-side')}
                className={`p-1.5 rounded transition ${layoutMode === 'side-by-side' ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white'}`}
                title="Side by Side (Code left, Output right)"
              >
                <Columns className="size-3.5" />
              </button>
            )}
            {executionMode !== 'dry-run' && (
              <button
                type="button"
                onClick={() => setLayoutMode('output-only')}
                className={`p-1.5 rounded transition ${layoutMode === 'output-only' ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white'}`}
                title="Output Only"
              >
                <Monitor className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-surfaceMuted/60 px-3 py-2 text-xs text-white/70">
          <span className="uppercase tracking-widest text-[10px] text-white/40">Input</span>
          <input
            type="text"
            value={input}
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
            placeholder='[5, 1, 4, 2, 8]'
            onChange={(event: ChangeEvent<HTMLInputElement>) => setInput(event.target.value)}
          />
        </label>
      </div>

      {layoutMode === 'side-by-side' ? (
        <div className="flex gap-4 h-[calc(100vh-280px)] min-h-[520px]">
          <div 
            ref={editorContainerRef}
            className={`relative rounded-xl border border-white/5 bg-black/40 flex-1 min-h-0 overflow-visible`}
          >
            <Editor
              key={`editor-side-${language.id}`}
              value={code}
              onChange={(value) => setCode(value ?? '')}
              language={language.monaco}
              height="100%"
              theme="vs-dark"
              options={playgroundOptions}
              onMount={onEditorMount}
            />
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            {executionMode === 'live' && (
              <LiveOutputPanel liveOutput={liveOutput} className="flex-1 flex flex-col overflow-hidden" />
            )}
            {executionMode === 'normal-run' && normalRunResult && (
              <NormalRunOutputPanel result={normalRunResult} className="flex-1 flex flex-col overflow-hidden" />
            )}
            {executionMode === 'dry-run' && (
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 flex-1 flex items-center justify-center">
                <p className="text-sm text-white/60 italic">Dry run mode - use stacked layout to see trace</p>
              </div>
            )}
            {executionMode !== 'dry-run' && executionMode !== 'live' && !normalRunResult && (
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 flex-1 flex items-center justify-center">
                <p className="text-sm text-white/60 italic">No output yet. Click Run to execute.</p>
              </div>
            )}
          </div>
        </div>
      ) : layoutMode === 'output-only' ? (
        <div className="h-[calc(100vh-280px)] min-h-[520px] overflow-y-auto">
          {executionMode === 'live' && (
            <LiveOutputPanel liveOutput={liveOutput} />
          )}
          {executionMode === 'normal-run' && normalRunResult && (
            <NormalRunOutputPanel result={normalRunResult} />
          )}
          {executionMode === 'dry-run' && (
            <div className="rounded-xl border border-white/10 bg-black/40 p-4">
              <p className="text-sm text-white/60 italic">Dry run mode - use stacked layout to see trace</p>
            </div>
          )}
          {executionMode !== 'dry-run' && executionMode !== 'live' && !normalRunResult && (
            <div className="rounded-xl border border-white/10 bg-black/40 p-4">
              <p className="text-sm text-white/60 italic">No output yet. Click Run to execute.</p>
            </div>
          )}
        </div>
      ) : (
        <>
          <div 
            ref={editorContainerRef}
            className={`relative rounded-xl border border-white/5 bg-black/40 ${isFullScreen ? 'flex-1 min-h-0 overflow-hidden' : 'h-[calc(100vh-280px)] min-h-[520px] overflow-visible'}`}
          >
            <Editor
              key={`editor-stacked-${language.id}`}
              value={code}
              onChange={(value) => setCode(value ?? '')}
              language={language.monaco}
              height="100%"
              theme="vs-dark"
              options={playgroundOptions}
              onMount={onEditorMount}
            />
          </div>
          {executionMode === 'live' && (
            <LiveOutputPanel liveOutput={liveOutput} className="mt-4" />
          )}
          {executionMode === 'normal-run' && normalRunResult && (
            <NormalRunOutputPanel result={normalRunResult} className="mt-4" />
          )}
        </>
      )}
    </>
  )

  const panelContent = (
    <div 
      ref={panelContainerRef}
      className={isFullScreen ? 'fixed inset-0 z-[2000] flex flex-col bg-background' : undefined}
    >
      {isFullScreen && (
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-3 bg-surface/60 flex-shrink-0">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white/80">Algorithm Editor</h2>
            <p className="text-xs text-white/60">Write or paste your algorithm. Run a dry run to see inline explanations next to the relevant lines.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleFullScreen}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
              title="Exit full screen"
            >
              <Minimize2 className="size-4" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCode('')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
              >
                <RotateCcw className="size-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleRun}
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-accent/40 transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Play className="size-4 fill-white/30" />
                {isPending 
                  ? executionMode === 'dry-run' 
                    ? 'Dry Running…' 
                    : executionMode === 'live'
                    ? 'Running Live…'
                    : 'Running…'
                  : executionMode === 'dry-run'
                  ? 'Run Dry Run'
                  : executionMode === 'live'
                  ? 'Run Live'
                  : 'Run'}
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
              <button
                type="button"
                onClick={resetSteps}
                disabled={!totalSteps || safeIndex === 0}
                className={clsx(
                  'inline-flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 transition',
                  safeIndex === 0 || !totalSteps
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:border-white/30 hover:text-white',
                )}
                title="Reset to first step"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={goPrevious}
                disabled={!totalSteps || safeIndex <= 0}
                className={clsx(
                  'inline-flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 transition',
                  safeIndex <= 0 || !totalSteps
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:border-white/30 hover:text-white',
                )}
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="font-mono text-xs uppercase tracking-[0.3em] text-white/60">
                {totalSteps ? `Step ${safeIndex + 1} of ${totalSteps}` : 'No trace yet'}
              </span>
              <button
                type="button"
                onClick={goNext}
                disabled={!totalSteps || safeIndex >= totalSteps - 1}
                className={clsx(
                  'inline-flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 transition',
                  safeIndex >= totalSteps - 1 || !totalSteps
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:border-white/30 hover:text-white',
                )}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-wider text-white/70">
              <span className="size-2 rounded-full bg-lime-400" />
              <span>{language.label ?? 'JavaScript'}</span>
            </div>

            {totalSteps ? (
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60">
                {progress}% complete
              </span>
            ) : null}
          </div>
        </div>
      )}
      <Panel
        title={isFullScreen ? undefined : "Algorithm Editor"}
        description={isFullScreen ? undefined : "Write or paste your algorithm. Run a dry run to see inline explanations next to the relevant lines."}
        allowOverflow
        className={isFullScreen ? 'flex-1 flex flex-col overflow-hidden rounded-none border-0 m-0 h-full' : ''}
        action={
          !isFullScreen ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={toggleFullScreen}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
                title="Enter full screen"
              >
                <Maximize2 className="size-4" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCode('')}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
                >
                  <RotateCcw className="size-4" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleRun}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-accent/40 transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Play className="size-4 fill-white/30" />
                  {isPending 
                    ? executionMode === 'dry-run' 
                      ? 'Dry Running…' 
                      : executionMode === 'live'
                      ? 'Running Live…'
                      : 'Running…'
                    : executionMode === 'dry-run'
                    ? 'Run Dry Run'
                    : executionMode === 'live'
                    ? 'Run Live'
                    : 'Run'}
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
                <button
                  type="button"
                  onClick={resetSteps}
                  disabled={!totalSteps || safeIndex === 0}
                  className={clsx(
                    'inline-flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 transition',
                    safeIndex === 0 || !totalSteps
                      ? 'cursor-not-allowed opacity-50'
                      : 'hover:border-white/30 hover:text-white',
                  )}
                  title="Reset to first step"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={goPrevious}
                  disabled={!totalSteps || safeIndex <= 0}
                  className={clsx(
                    'inline-flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 transition',
                    safeIndex <= 0 || !totalSteps
                      ? 'cursor-not-allowed opacity-50'
                      : 'hover:border-white/30 hover:text-white',
                  )}
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="font-mono text-xs uppercase tracking-[0.3em] text-white/60">
                  {totalSteps ? `Step ${safeIndex + 1} of ${totalSteps}` : 'No trace yet'}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={!totalSteps || safeIndex >= totalSteps - 1}
                  className={clsx(
                    'inline-flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 transition',
                    safeIndex >= totalSteps - 1 || !totalSteps
                      ? 'cursor-not-allowed opacity-50'
                      : 'hover:border-white/30 hover:text-white',
                  )}
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-wider text-white/70">
                <span className="size-2 rounded-full bg-lime-400" />
                <span>{language.label ?? 'JavaScript'}</span>
              </div>

              {totalSteps ? (
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60">
                  {progress}% complete
                </span>
              ) : null}
            </div>
          ) : null
        }
      >
        {isFullScreen ? (
          <div className="flex-1 flex flex-col overflow-hidden min-h-0 h-full">
            {editorContent}
          </div>
        ) : (
          editorContent
        )}
      </Panel>
    </div>
  )

  return panelContent
}


