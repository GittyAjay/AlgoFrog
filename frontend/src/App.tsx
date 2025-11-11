import { useState } from 'react'
import { AppHeader } from './components/AppHeader'
import { AiExplainPanel } from './features/ai/AiExplainPanel'
import { CodeEditor } from './features/editor/CodeEditor'
import { ExampleLibrary } from './features/examples/ExampleLibrary'
import { TraceCanvas } from './features/visualizer/TraceCanvas'

export default function App() {
  const [showEditor, setShowEditor] = useState(true)

  const gridClasses = showEditor
    ? 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(420px,0.9fr)_minmax(540px,1.1fr)]'
    : 'grid grid-cols-1 gap-6'

  return (
    <div className="min-h-screen bg-background pb-16 text-white">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-10">
        <AppHeader />

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70 transition hover:border-white/30 hover:text-white"
          >
            {showEditor ? 'Hide Code Panel' : 'Show Code Panel'}
          </button>
        </div>

        <main className={gridClasses}>
          {showEditor ? (
            <div className="flex flex-col gap-6">
              <CodeEditor />
              <ExampleLibrary />
            </div>
          ) : null}

          <div className="flex flex-col gap-6">
            <TraceCanvas />
            <AiExplainPanel />
            {!showEditor ? <ExampleLibrary /> : null}
          </div>
        </main>
      </div>
    </div>
  )
}
