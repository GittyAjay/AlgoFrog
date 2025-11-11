import { AppHeader } from './components/AppHeader'
import { AiExplainPanel } from './features/ai/AiExplainPanel'
import { CodeEditor } from './features/editor/CodeEditor'

export default function App() {
  return (
    <div className="min-h-screen bg-background pb-16 text-white">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-10">
        <AppHeader />
        <main className="flex flex-col gap-6">
          <CodeEditor />
          <AiExplainPanel />
        </main>
      </div>
      </div>
  )
}
