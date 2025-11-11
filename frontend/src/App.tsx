import { AppHeader } from './components/AppHeader'
import { AiExplainPanel } from './features/ai/AiExplainPanel'
import { CodeEditor } from './features/editor/CodeEditor'
import { ExampleLibrary } from './features/examples/ExampleLibrary'
import { TimelineControls } from './features/timeline/TimelineControls'
import { TraceCanvas } from './features/visualizer/TraceCanvas'
import { VariableInspector } from './features/variables/VariableInspector'

export default function App() {
  return (
    <div className="min-h-screen bg-background pb-16 text-white">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-10">
        <AppHeader />
        <main className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(420px,0.9fr)_minmax(540px,1.1fr)]">
          <div className="flex flex-col gap-6">
            <CodeEditor />
            <ExampleLibrary />
          </div>
          <div className="flex flex-col gap-6">
            <TraceCanvas />
            <div className="grid gap-6 md:grid-cols-2">
              <TimelineControls />
              <VariableInspector />
            </div>
            <AiExplainPanel />
          </div>
        </main>
      </div>
      </div>
  )
}
