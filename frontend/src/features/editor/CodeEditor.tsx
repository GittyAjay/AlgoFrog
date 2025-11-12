import Editor, { useMonaco } from '@monaco-editor/react'
import { Play, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { codeAtom, activeLanguageAtom, initialInputAtom, traceAtom, currentStepIndexAtom } from '../../state/atoms'
import { useTraceRunner } from '../../hooks/useTraceRunner'
import { Panel } from '../../components/Panel'
import {
  buildTimeline,
  formatActionLabel,
  formatVariableChange,
  type TimelineEntry,
} from '../../utils/buildTimeline'
import clsx from 'classnames'
import { createRoot, type Root } from 'react-dom/client'
import { explainTrace } from '../../lib/api-client'
import type { ExecutionTrace } from '../../types'

const playgroundOptions = {
  fontSize: 14,
  minimap: { enabled: false },
  lineNumbers: 'on' as const,
  scrollBeyondLastLine: false,
  automaticLayout: true,
  smoothScrolling: true,
  tabSize: 2,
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

const InlineDryRunCard = ({
  entry,
  previous,
  totalSteps,
  trace,
}: {
  entry: TimelineEntry
  previous: TimelineEntry | null
  totalSteps: number
  trace: ExecutionTrace | null
}) => {
  const [aiSummary, setAiSummary] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const explanationCacheRef = useRef<Map<string, string>>(new Map())
  const cacheKey = trace ? `${trace.algorithmName}-${entry.step.index}` : null

  useEffect(() => {
    if (!cacheKey) {
      setAiSummary(null)
      setAiError(null)
      setIsLoading(false)
      return
    }
    const cached = explanationCacheRef.current.get(cacheKey) ?? null
    setAiSummary(cached)
    setAiError(null)
    setIsLoading(false)
  }, [cacheKey])

  const handleExplain = async () => {
    if (!trace || !cacheKey || isLoading) return
    const cached = explanationCacheRef.current.get(cacheKey)
    if (cached) {
      setAiSummary(cached)
      setAiError(null)
      return
    }
    setIsLoading(true)
    setAiError(null)
    try {
      const response = await explainTrace({
        trace,
        focusStepIndex: entry.step.index,
        question:
          entry.step.description ??
          `Explain why this condition/step (action "${entry.step.action}" on line ${entry.step.line}) is required.`,
      })
      const summary = response.reasoning.trim()
      explanationCacheRef.current.set(cacheKey, summary)
      setAiSummary(summary)
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : 'Unable to fetch AI insight. Please try again in a moment.',
      )
    } finally {
      setIsLoading(false)
    }
  }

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
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/80">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/55">What changed</p>
          <p className="mt-2 text-sm leading-relaxed text-white/90">{formatChangedSummary(entry)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/80">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/55">Why it matters</p>
          <p className="mt-2 text-sm leading-relaxed text-white/90">{describeAction(entry)}</p>
          <div className="mt-3 border-t border-white/10 pt-3">
            {aiSummary ? (
              <p className="text-xs leading-relaxed text-white/80 whitespace-pre-wrap">{aiSummary}</p>
            ) : (
              <button
                type="button"
                onClick={handleExplain}
                disabled={!trace || isLoading}
                className={clsx(
                  'inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] transition',
                  !trace || isLoading
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:border-white/35 hover:text-white',
                )}
              >
                {isLoading ? 'Summarising…' : 'AI Explain'}
              </button>
            )}
            {aiError ? <p className="mt-2 text-xs text-rose-300">{aiError}</p> : null}
          </div>
        </div>
        {previous ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/75">
            <p className="text-[10px] uppercase tracking-[0.3em] text-white/55">Previously</p>
            <p className="mt-2 text-sm leading-relaxed text-white/90">{previous.summary}</p>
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

    </div>
  )
}

export function CodeEditor() {
  const [code, setCode] = useAtom(codeAtom)
  const [language] = useAtom(activeLanguageAtom)
  const [input, setInput] = useAtom(initialInputAtom)
  const trace = useAtomValue(traceAtom)
  const [currentIndex, setCurrentIndex] = useAtom(currentStepIndexAtom)
  const { run, isPending } = useTraceRunner()
  const monacoInstance = useMonaco()

  const timeline = useMemo(() => buildTimeline(trace), [trace])
  const totalSteps = timeline.length
  const safeIndex = totalSteps ? Math.min(Math.max(currentIndex, 0), totalSteps - 1) : 0
  const currentEntry = timeline[safeIndex] ?? null
  const previousEntry = safeIndex > 0 ? timeline[safeIndex - 1] ?? null : null
  const progress = totalSteps ? Math.round(((safeIndex + 1) / totalSteps) * 100) : 0

  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const widgetRootRef = useRef<Root | null>(null)
  const widgetElementRef = useRef<HTMLDivElement | null>(null)
  const contentWidgetRef = useRef<MonacoEditor.IContentWidget | null>(null)
  const widgetLineRef = useRef<number>(1)
  const widgetIdRef = useRef<string>('algovision-dryrun-widget')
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
      <InlineDryRunCard entry={currentEntry} previous={previousEntry} totalSteps={totalSteps} trace={trace} />,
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
  }, [currentEntry, previousEntry, totalSteps, monacoInstance, trace])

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

  return (
    <Panel
      title="Algorithm Editor"
      description="Write or paste your algorithm. Run a dry run to see inline explanations next to the relevant lines."
      allowOverflow
      action={
        <div className="flex flex-wrap items-center gap-3">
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
              {isPending ? 'Dry Running…' : 'Run Dry Run'}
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
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-4">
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

      <div className="relative h-[calc(100vh-280px)] min-h-[520px] overflow-visible rounded-xl border border-white/5 bg-black/40">
        <Editor
          value={code}
          onChange={(value) => setCode(value ?? '')}
          defaultLanguage={language.monaco}
          height="100%"
          theme="vs-dark"
          options={playgroundOptions}
          onMount={onEditorMount}
        />
      </div>
    </Panel>
  )
}


