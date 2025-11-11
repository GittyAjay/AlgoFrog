import { Sparkles } from 'lucide-react'
import { Panel } from '../../components/Panel'
import { useExamples } from '../../hooks/useExamples'

export function ExampleLibrary() {
  const { examples, selected, selectExample } = useExamples()

  return (
    <Panel
      title="Example Algorithms"
      description="Start with curated DSA walkthroughs."
      action={
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1 text-xs font-medium text-white/80 transition hover:bg-white/20"
        >
          <Sparkles className="size-4 text-yellow-300" />
          Auto Playlist
        </button>
      }
      className="max-h-[260px] overflow-hidden"
    >
      <div className="flex flex-col gap-3 overflow-y-auto pr-1 text-sm">
        {examples.map((example) => {
          const isActive = example.id === selected?.id
          return (
            <button
              key={example.id}
              type="button"
              onClick={() => selectExample(example.id)}
              className={`rounded-xl border px-4 py-3 text-left transition ${
                isActive
                  ? 'border-accent/80 bg-accent/15 text-white shadow-inner shadow-accent/30'
                  : 'border-white/5 bg-white/5 text-white/80 hover:border-white/20 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-xs uppercase tracking-wide text-white/60">
                <span>{example.difficulty}</span>
                <span>{example.categories.join(' · ')}</span>
              </div>
              <h3 className="mt-1 text-base font-semibold text-white">{example.title}</h3>
              <p className="mt-1 text-xs text-white/60">{example.description}</p>
            </button>
          )
        })}
      </div>
    </Panel>
  )
}


