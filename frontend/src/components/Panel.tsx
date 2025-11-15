import type { ReactNode } from 'react'
import { cn } from '../utils/cn'

type PanelProps = {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  allowOverflow?: boolean
}

export function Panel({ title, description, action, children, className, allowOverflow = false }: PanelProps) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-white/5 bg-surface/60 backdrop-blur-xl shadow-panel',
        allowOverflow ? 'overflow-visible' : 'overflow-hidden',
        className,
      )}
    >
      {(title || description || action) && (
        <header className="flex items-center justify-between border-b border-white/5 px-5 py-3">
          <div>
            {title && <h2 className="text-sm font-semibold uppercase tracking-wide text-white/80">{title}</h2>}
            {description && <p className="text-xs text-white/60">{description}</p>}
          </div>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </header>
      )}

      <div className={className?.includes('flex') ? 'flex-1 flex flex-col min-h-0 p-4' : 'p-4'}>{children}</div>
    </section>
  )
}


