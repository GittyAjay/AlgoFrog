import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useAtomValue, useSetAtom } from 'jotai'
import { Panel } from '../../components/Panel'
import { usePlayerControls } from '../../hooks/usePlayerControls'
import { traceAtom, currentStepIndexAtom } from '../../state/atoms'

const SPEED_OPTIONS = [
  { label: '0.5x', value: 0.5 },
  { label: '1x', value: 1 },
  { label: '1.5x', value: 1.5 },
  { label: '2x', value: 2 },
]

export function TimelineControls() {
  const trace = useAtomValue(traceAtom)
  const setCurrentStep = useSetAtom(currentStepIndexAtom)
  const { playerState, play, pause, stepBackward, stepForward, setSpeed, hasTrace, totalSteps, currentStep } =
    usePlayerControls()

  const onScrub = (value: number) => {
    pause()
    setCurrentStep(value)
  }

  const checkpoints = trace?.steps
    ?.filter((step) => step.action === 'swap' || step.action === 'return')
    .map((step) => step.index)
    .slice(0, 12)

  return (
    <Panel title="Trace Timeline" description="Scrub through the execution timeline and inspect key events.">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!hasTrace || currentStep === 0}
            onClick={stepBackward}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/70 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipBack className="size-5" />
          </button>
          <button
            type="button"
            onClick={playerState.isPlaying ? pause : play}
            disabled={!hasTrace}
            className="rounded-xl border border-accent/40 bg-accent px-3 py-2 text-white shadow-lg shadow-accent/30 transition hover:bg-accentMuted disabled:cursor-not-allowed disabled:opacity-40"
          >
            {playerState.isPlaying ? <Pause className="size-5" /> : <Play className="size-5" />}
          </button>
          <button
            type="button"
            disabled={!hasTrace || (totalSteps > 0 && currentStep === totalSteps - 1)}
            onClick={stepForward}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/70 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipForward className="size-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {SPEED_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setSpeed(option.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                playerState.speed === option.value
                  ? 'bg-white/20 text-white shadow-inner shadow-white/20'
                  : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <input
          type="range"
          min={0}
          max={Math.max(totalSteps - 1, 0)}
          value={currentStep}
          onChange={(event) => onScrub(Number(event.target.value))}
          className="range accent-accent w-full"
        />
        <div className="relative mt-2 h-2">
          {checkpoints?.map((index) => (
            <span
              key={index}
              style={{
                left: `${((index + 1) / Math.max(totalSteps, 1)) * 100}%`,
              }}
              className="absolute top-0 h-2 w-1 -translate-x-1/2 rounded-full bg-accent"
            />
          ))}
        </div>
        <div className="mt-3 flex justify-between text-xs text-white/50">
          <span>Step {currentStep + 1}</span>
          <span>Total {totalSteps} steps</span>
        </div>
      </div>
    </Panel>
  )
}


