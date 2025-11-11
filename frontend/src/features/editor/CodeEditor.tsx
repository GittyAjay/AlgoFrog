import Editor, { useMonaco } from '@monaco-editor/react'
import { Play, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { ChangeEvent } from 'react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { codeAtom, activeLanguageAtom, initialInputAtom, traceAtom, currentStepAtom, currentStepIndexAtom } from '../../state/atoms'
import { useTraceRunner } from '../../hooks/useTraceRunner'
import { Panel } from '../../components/Panel'
import { buildTimeline, type TimelineEntry } from '../../utils/buildTimeline'
import clsx from 'classnames'
import { createRoot, type Root } from 'react-dom/client'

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
  return segments.length ? segments.join(' · ') : 'No data mutations in this step.'
}

const describeAction = (entry: TimelineEntry) => {
  switch (entry.step.action) {
    case 'assign':
      return 'Assignment updates the working data.'
    case 'compare':
      return 'Comparison decides how the algorithm branches.'
    case 'loop':
      return 'Loop iteration keeps progressing through the input.'
    case 'return':
      return 'Final value returned here.'
    case 'call':
      return 'Helper function invoked to continue the logic.'
    default:
      return 'Tracking the current operation.'
  }
}

const InlineDryRunCard = ({
  entry,
  previous,
  totalSteps,
}: {
  entry: TimelineEntry
  previous: TimelineEntry | null
  totalSteps: number
}) => {
  return (
    <div className="dryrun-widget shadow-xl shadow-black/40">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/40">
            {entry.step.action} · Line {entry.step.line}
          </p>
          <h3 className="mt-1 text-base font-semibold text-white">{entry.summary}</h3>
        </div>
        <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.3em] text-white/70">
          Step {entry.step.index + 1}/{totalSteps}
        </span>
      </header>

      <section className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-white/70">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/40">What changed</p>
          <p className="mt-1 leading-relaxed">{formatChangedSummary(entry)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-white/70">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/40">Why it matters</p>
          <p className="mt-1 leading-relaxed">{describeAction(entry)}</p>
        </div>
      </section>

      {entry.step.variables.length ? (
        <section className="mt-3 grid gap-2 lg:grid-cols-3">
          {entry.step.variables.map((variable) => (
            <div key={variable.name} className="rounded-lg border border-white/10 bg-white/5 p-2 text-xs text-white/80">
              <p className="text-[10px] uppercase tracking-[0.3em] text-white/40">{variable.name}</p>
              <p className="mt-1 font-mono text-sm text-white">
                {variable.value === undefined ? '—' : JSON.stringify(variable.value)}
              </p>
            </div>
          ))}
        </section>
      ) : null}

      {previous ? (
        <footer className="mt-3 rounded-lg border border-white/10 bg-black/20 p-2 text-xs text-white/60">
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/30">Previously</p>
          <p className="mt-1 leading-relaxed">{previous.summary}</p>
        </footer>
      ) : null}
    </div>
  )
}

export function CodeEditor() {
  const [code, setCode] = useAtom(codeAtom)
  const [language] = useAtom(activeLanguageAtom)
  const [input, setInput] = useAtom(initialInputAtom)
  const trace = useAtomValue(traceAtom)
  const currentStep = useAtomValue(currentStepAtom)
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

    if (!currentEntry) {
      decorationIdsRef.current = editorInstance.deltaDecorations(decorationIdsRef.current, [])
      if (contentWidgetRef.current) {
        editorInstance.removeContentWidget(contentWidgetRef.current)
        contentWidgetRef.current = null
      }
      widgetRootRef.current?.unmount()
      widgetRootRef.current = null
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
      widgetRootRef.current = createRoot(widgetElementRef.current)
      contentWidgetRef.current = {
        getId: () => widgetIdRef.current,
        getDomNode: () => widgetElementRef.current as HTMLDivElement,
        getPosition: () => ({
          position: { lineNumber: widgetLineRef.current, column: Number.MAX_SAFE_INTEGER },
          preference: [
            monaco.editor.ContentWidgetPositionPreference.EXACT,
            monaco.editor.ContentWidgetPositionPreference.BELOW,
          ],
        }),
      }

      editorInstance.addContentWidget(contentWidgetRef.current)
    }

    widgetRootRef.current?.render(
      <InlineDryRunCard entry={currentEntry} previous={previousEntry} totalSteps={totalSteps} />,
    )

    if (contentWidgetRef.current) {
      editorInstance.layoutContentWidget(contentWidgetRef.current)
    }
  }, [currentEntry, previousEntry, totalSteps, monacoInstance])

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

      <div className="relative h-[520px] overflow-hidden rounded-xl border border-white/5 bg-black/40">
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


