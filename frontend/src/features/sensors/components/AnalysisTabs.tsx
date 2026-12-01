import { useRef, type KeyboardEvent } from 'react'

export type AnalysisView = 'evolution' | 'statistics'

interface AnalysisTabsProps {
  id: string
  selected: AnalysisView
  onSelect: (view: AnalysisView) => void
}

const tabs = [
  { view: 'evolution', label: 'Evolución' },
  { view: 'statistics', label: 'Estadísticas' },
] as const

export default function AnalysisTabs({ id, selected, onSelect }: AnalysisTabsProps) {
  const buttons = useRef<Partial<Record<AnalysisView, HTMLButtonElement>>>({})

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % tabs.length
        break
      case 'ArrowLeft':
        nextIndex = (index - 1 + tabs.length) % tabs.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = tabs.length - 1
        break
      default:
        return
    }

    const nextTab = tabs[nextIndex]
    if (nextTab) {
      event.preventDefault()
      onSelect(nextTab.view)
      buttons.current[nextTab.view]?.focus()
    }
  }

  return (
    <div className="analysis-tabs" role="tablist" aria-label="Vistas de análisis">
      {tabs.map(({ view, label }, index) => (
        <button
          key={view}
          ref={(button) => {
            if (button) buttons.current[view] = button
            else delete buttons.current[view]
          }}
          className="analysis-tabs__tab"
          type="button"
          role="tab"
          id={`${id}-tab-${view}`}
          aria-controls={`${id}-panel-${view}`}
          aria-selected={selected === view}
          tabIndex={selected === view ? 0 : -1}
          onClick={() => onSelect(view)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
