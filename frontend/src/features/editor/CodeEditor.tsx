import Editor from '@monaco-editor/react'
import { Play, RotateCcw } from 'lucide-react'
import { useAtom } from 'jotai'
import { useMemo } from 'react'
import type { ChangeEvent } from 'react'
import { codeAtom, activeLanguageAtom, initialInputAtom } from '../../state/atoms'
import { useTraceRunner } from '../../hooks/useTraceRunner'
import { Panel } from '../../components/Panel'

const playgroundOptions = {
  fontSize: 14,
  minimap: { enabled: false },
  lineNumbers: 'on' as const,
  scrollBeyondLastLine: false,
  automaticLayout: true,
  smoothScrolling: true,
  tabSize: 2,
}

export function CodeEditor() {
  const [code, setCode] = useAtom(codeAtom)
  const [language] = useAtom(activeLanguageAtom)
  const [input, setInput] = useAtom(initialInputAtom)
  const { run, isPending } = useTraceRunner()

  const languageLabel = useMemo(() => language.label ?? 'JavaScript', [language])

  const onRun = async () => {
    await run()
  }

  return (
    <Panel
      title="Algorithm Editor"
      description="Write or paste your algorithm. Instrumentation occurs automatically before execution."
      action={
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
            onClick={onRun}
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-accent/40 transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Play className="size-4 fill-white/30" />
            {isPending ? 'Dry Running...' : 'Run Dry Run'}
          </button>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-surfaceMuted/60 px-3 py-1 text-xs uppercase tracking-wider text-white/70">
          <span className="size-2 rounded-full bg-lime-400" />
          <span>{languageLabel}</span>
        </div>

        <label className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-surfaceMuted/60 px-3 py-2 text-xs text-white/70">
          <span className="uppercase tracking-widest text-[10px] text-white/40">Input Array</span>
          <input
            type="text"
            value={input}
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
            placeholder="[5, 1, 4, 2, 8]"
            onChange={(event: ChangeEvent<HTMLInputElement>) => setInput(event.target.value)}
          />
        </label>
      </div>

      <div className="h-[420px] overflow-hidden rounded-xl border border-white/5 bg-black/40">
        <Editor
          value={code}
          onChange={(value) => setCode(value ?? '')}
          defaultLanguage={language.monaco}
          height="100%"
          theme="vs-dark"
          options={playgroundOptions}
        />
      </div>
    </Panel>
  )
}


