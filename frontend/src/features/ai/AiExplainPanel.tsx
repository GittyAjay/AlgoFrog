import { Loader2, MessageCircle, RefreshCcw, Maximize2, Minimize2 } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import type { FormEvent } from 'react'
import { useAtomValue, useAtom } from 'jotai'
import { Panel } from '../../components/Panel'
import { explainTrace, askAI } from '../../lib/api-client'
import { currentStepAtom, traceAtom, codeAtom, aiChatFullScreenAtom } from '../../state/atoms'
import { createPortal } from 'react-dom'

// Simple markdown-like formatter for AI responses
function formatMessage(text: string) {
  const lines = text.split('\n')
  const elements: JSX.Element[] = []
  let key = 0
  let inCodeBlock = false
  let codeBlockContent: string[] = []
  let currentList: JSX.Element[] = []
  let listType: 'ul' | 'ol' | null = null

  const flushList = () => {
    if (currentList.length > 0 && listType) {
      const ListTag = listType === 'ul' ? 'ul' : 'ol'
      elements.push(
        <ListTag key={key++} className="ml-4 mb-2 space-y-1 list-disc">
          {currentList}
        </ListTag>
      )
      currentList = []
      listType = null
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    
    // Handle code blocks
    if (line.startsWith('```')) {
      flushList()
      if (inCodeBlock) {
        // End code block
        elements.push(
          <pre key={key++} className="my-2 overflow-x-auto rounded-lg bg-black/40 p-3 text-xs">
            <code>{codeBlockContent.join('\n')}</code>
          </pre>
        )
        codeBlockContent = []
        inCodeBlock = false
      } else {
        // Start code block
        inCodeBlock = true
      }
      continue
    }

    if (inCodeBlock) {
      codeBlockContent.push(line)
      continue
    }

    // Handle bullet points
    if (line.trim().startsWith('- ') || line.trim().startsWith('• ')) {
      if (listType !== 'ul') {
        flushList()
        listType = 'ul'
      }
      const content = line.trim().replace(/^[-•]\s+/, '')
      const formattedContent = formatInlineMarkdown(content)
      currentList.push(
        <li key={currentList.length} className="ml-2">{formattedContent}</li>
      )
      continue
    }

    // Handle numbered lists
    if (/^\d+\.\s/.test(line.trim())) {
      if (listType !== 'ol') {
        flushList()
        listType = 'ol'
      }
      const content = line.trim().replace(/^\d+\.\s+/, '')
      const formattedContent = formatInlineMarkdown(content)
      currentList.push(
        <li key={currentList.length} className="ml-2">{formattedContent}</li>
      )
      continue
    }

    // Flush list if we hit a non-list line
    flushList()

    // Handle bold text (**text**)
    if (line.trim()) {
      elements.push(
        <p key={key++} className="mb-2">{formatInlineMarkdown(line)}</p>
      )
    } else {
      elements.push(<br key={key++} />)
    }
  }

  // Flush any remaining list
  flushList()

  // Close any open code block
  if (inCodeBlock && codeBlockContent.length > 0) {
    elements.push(
      <pre key={key++} className="my-2 overflow-x-auto rounded-lg bg-black/40 p-3 text-xs">
        <code>{codeBlockContent.join('\n')}</code>
      </pre>
    )
  }

  return elements
}

// Helper to format inline markdown (bold, code)
function formatInlineMarkdown(text: string): JSX.Element[] {
  const parts: JSX.Element[] = []
  let key = 0
  
  // Handle bold (**text**)
  const boldRegex = /\*\*(.*?)\*\*/g
  let lastIndex = 0
  let match
  
  while ((match = boldRegex.exec(text)) !== null) {
    // Add text before bold
    if (match.index > lastIndex) {
      parts.push(<span key={key++}>{text.slice(lastIndex, match.index)}</span>)
    }
    // Add bold text
    parts.push(<strong key={key++} className="font-semibold text-white">{match[1]}</strong>)
    lastIndex = match.index + match[0].length
  }
  
  // Add remaining text
  if (lastIndex < text.length) {
    parts.push(<span key={key++}>{text.slice(lastIndex)}</span>)
  }
  
  return parts.length > 0 ? parts : [<span key={0}>{text}</span>]
}

export function AiExplainPanel() {
  const trace = useAtomValue(traceAtom)
  const step = useAtomValue(currentStepAtom)
  const code = useAtomValue(codeAtom)
  const [isFullScreen, setIsFullScreen] = useAtom(aiChatFullScreenAtom)
  const [messages, setMessages] = useState<string[]>([])
  const [question, setQuestion] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const chatContainerRef = useRef<HTMLDivElement>(null)

  const toggleFullScreen = async () => {
    const container = chatContainerRef.current
    if (!container) {
      setIsFullScreen(!isFullScreen)
      return
    }

    try {
      if (isFullScreen) {
        // Exit fullscreen
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen()
        } else if ((document as any).mozCancelFullScreen) {
          await (document as any).mozCancelFullScreen()
        } else if ((document as any).msExitFullscreen) {
          await (document as any).msExitFullscreen()
        }
      } else {
        // Enter fullscreen
        if (container.requestFullscreen) {
          await container.requestFullscreen()
        } else if ((container as any).webkitRequestFullscreen) {
          await (container as any).webkitRequestFullscreen()
        } else if ((container as any).mozRequestFullScreen) {
          await (container as any).mozRequestFullScreen()
        } else if ((container as any).msRequestFullscreen) {
          await (container as any).msRequestFullscreen()
        }
      }
    } catch (error) {
      console.error('Error toggling fullscreen:', error)
      // Fallback to overlay mode if browser fullscreen fails
      setIsFullScreen(!isFullScreen)
    }
  }

  // Listen to fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = Boolean(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      )
      setIsFullScreen(isCurrentlyFullscreen)
    }

    const events = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange']
    events.forEach((event) => {
      document.addEventListener(event, handleFullscreenChange)
    })

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleFullscreenChange)
      })
    }
  }, [setIsFullScreen])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const questionText = question.trim()
    if (!questionText) return

    setIsLoading(true)

    try {
      let response: string

      if (trace) {
        // Use trace-based explanation if trace exists
        const explainResponse = await explainTrace({
          trace,
          focusStepIndex: step?.index,
          question: questionText || undefined,
        })
        response = explainResponse.reasoning
      } else {
        // Use general AI chat if no trace
        const context = code.trim()
          ? `Here's the current code:\n\`\`\`javascript\n${code}\n\`\`\`\n\nQuestion: ${questionText}`
          : questionText
        response = await askAI(context)
      }

      setMessages((prev) => [...prev, `You: ${questionText}`])
      setMessages((prev) => [...prev, `AlgoFrog AI: ${response}`])
      setQuestion('')
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        `AlgoFrog AI: Unable to reach AI service. ${String(error)}`,
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const chatContent = (
    <>
      <div className={`flex flex-col gap-3 overflow-y-auto pr-1 text-sm ${isFullScreen ? 'flex-1 min-h-0' : 'max-h-[260px]'}`}>
        {!messages.length ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-white/5 p-4 text-sm text-white/60">
            <p className="mb-2 font-medium text-white/70">Try asking:</p>
            <ul className="space-y-1 text-xs text-white/50">
              {trace ? (
                <>
                  <li>• Why did the loop terminate at this step?</li>
                  <li>• What is the complexity up to this point?</li>
                  <li>• Suggest an optimization for this algorithm.</li>
                </>
              ) : (
                <>
                  <li>• Explain how binary search works</li>
                  <li>• What's the difference between BFS and DFS?</li>
                  <li>• Help me understand time complexity</li>
                  <li>• Review my code and suggest improvements</li>
                </>
              )}
            </ul>
          </div>
        ) : (
          messages.map((message, index) => {
            const isUser = message.startsWith('You: ')
            const content = isUser ? message.slice(5) : message.startsWith('AlgoFrog AI: ') ? message.slice(13) : message
            const isAI = message.startsWith('AlgoFrog AI: ')
            
            return (
              <div 
                key={index} 
                className="rounded-xl border border-white/10 bg-white/5 p-3 text-white/80 space-y-1"
              >
                <div>
                  <span className="font-semibold text-white/90">{isUser ? 'You: ' : 'AlgoFrog AI: '}</span>
                  <div className="mt-1 space-y-1 text-sm">
                    {formatMessage(content)}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
        <MessageCircle className="size-5 text-accent" />
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={trace ? "Ask about the current step..." : "Ask anything about algorithms or your code..."}
          className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
        />
        <button
          type="submit"
          disabled={!question.trim() || isLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLoading ? <Loader2 className="size-4 animate-spin" /> : 'Ask'}
        </button>
      </form>
    </>
  )

  if (isFullScreen) {
    const fullScreenOverlay = (
      <div 
        ref={chatContainerRef}
        className="fixed inset-0 z-[2000] flex flex-col bg-background"
      >
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-3 bg-surface/60 flex-shrink-0">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white/80">AI Mentor</h2>
            <p className="text-xs text-white/60">
              {trace ? "Ask anything about the current execution. Responses powered by DeepSeek/GPT." : "Ask anything about algorithms, data structures, or your code. Responses powered by DeepSeek/GPT."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1 text-xs text-white/70 transition hover:border-white/30 hover:text-white"
            >
              <RefreshCcw className="size-4" />
              Clear
            </button>
            <button
              type="button"
              onClick={toggleFullScreen}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
              title="Exit full screen"
            >
              <Minimize2 className="size-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 flex flex-col overflow-hidden p-4">
          {chatContent}
        </div>
      </div>
    )

    if (typeof document !== 'undefined' && document.body) {
      return createPortal(fullScreenOverlay, document.body)
    }
    return fullScreenOverlay
  }

  return (
    <Panel
      title="AI Mentor"
      description={trace ? "Ask anything about the current execution. Responses powered by DeepSeek/GPT." : "Ask anything about algorithms, data structures, or your code. Responses powered by DeepSeek/GPT."}
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMessages([])}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1 text-xs text-white/70 transition hover:border-white/30 hover:text-white"
          >
            <RefreshCcw className="size-4" />
            Clear
          </button>
          <button
            type="button"
            onClick={toggleFullScreen}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
            title="Enter full screen"
          >
            <Maximize2 className="size-4" />
          </button>
        </div>
      }
    >
      {chatContent}
    </Panel>
  )
}


