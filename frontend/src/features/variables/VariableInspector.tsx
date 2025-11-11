import { useAtomValue } from 'jotai'
import { Panel } from '../../components/Panel'
import { currentStepAtom } from '../../state/atoms'

export function VariableInspector() {
  const step = useAtomValue(currentStepAtom)

  return (
    <Panel title="Variable Watcher" description="Live state for the current execution frame.">
      {!step ? (
        <p className="text-sm text-white/50">Run an algorithm to populate the variable table.</p>
      ) : (
        <div className="space-y-3 text-sm">
          {step.variables.map((variable) => (
            <div
              key={variable.name}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                variable.highlight
                  ? 'border-accent/60 bg-accent/20 text-white'
                  : 'border-white/10 bg-white/5 text-white/80'
              }`}
            >
              <span className="font-medium uppercase tracking-wider text-[11px] text-white/60">{variable.name}</span>
              <span className="font-mono text-sm text-white">{JSON.stringify(variable.value)}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}


