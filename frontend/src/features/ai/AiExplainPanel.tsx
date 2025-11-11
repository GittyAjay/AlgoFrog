import { Loader2, MessageCircle, RefreshCcw } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAtomValue } from 'jotai'
import { Panel } from '../../components/Panel'
import { explainTrace } from '../../lib/api-client'
import { currentStepAtom, traceAtom } from '../../state/atoms'

export function AiExplainPanel() {
  const trace = useAtomValue(traceAtom)
  const step = useAtomValue(currentStepAtom)
  const [messages, setMessages] = useState<string[]>([])
  const [question, setQuestion] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!trace) return

    setIsLoading(true)

    try {
      const response = await explainTrace({
        trace,
        focusStepIndex: step?.index,
        question: question.trim() || undefined,
      })

      if (question.trim()) {
        setMessages((prev) => [...prev, `You: ${question.trim()}`])
      }

      setMessages((prev) => [...prev, `AlgoVision AI: ${response.reasoning}`])
      setQuestion('')
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        `AlgoVision AI: Unable to reach DeepSeek service. ${String(error)}`,
      ])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Panel
      title="AI Mentor"
      description="Ask anything about the current execution. Responses powered by DeepSeek/GPT."
      action={
        <button
          type="button"
          onClick={() => setMessages([])}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1 text-xs text-white/70 transition hover:border-white/30 hover:text-white"
        >
          <RefreshCcw className="size-4" />
          Clear
        </button>
      }
    >
      <div className="flex max-h-[260px] flex-col gap-3 overflow-y-auto pr-1 text-sm">
        {!messages.length ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-white/5 p-4 text-sm text-white/60">
            <p className="mb-2 font-medium text-white/70">Try asking:</p>
            <ul className="space-y-1 text-xs text-white/50">
              <li>• Why did the loop terminate at this step?</li>
              <li>• What is the complexity up to this point?</li>
              <li>• Suggest an optimization for this algorithm.</li>
            </ul>
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={index} className="rounded-xl border border-white/10 bg-white/5 p-3 text-white/80">
              {message}
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
        <MessageCircle className="size-5 text-accent" />
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about the current step..."
          className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
        />
        <button
          type="submit"
          disabled={!trace || isLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLoading ? <Loader2 className="size-4 animate-spin" /> : 'Explain'}
        </button>
      </form>
    </Panel>
  )
}


