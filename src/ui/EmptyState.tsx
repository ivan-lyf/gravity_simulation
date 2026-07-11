import { PRESETS } from '../physics/presets'
import { useStore } from '../state/store'
import { PresetThumbnail } from './controls/Glyphs'

const SHORTCUTS: Array<[string, string]> = [
  ['Space', 'pause'],
  ['A', 'add body'],
  ['F', 'follow'],
  ['Del', 'delete'],
]

/** Left-aligned on the reference plane, like a textbook figure introduction. */
export function EmptyState() {
  const loadPreset = useStore((state) => state.loadPreset)

  return (
    <div
      style={{
        position: 'absolute',
        left: 72,
        top: 96,
        width: 520,
        maxWidth: 'calc(100% - 96px)',
        background: 'var(--paper)',
        padding: '20px 24px 22px',
        margin: '-20px -24px -22px',
      }}
    >
      <div
        style={{
          paddingBottom: 8,
          borderBottom: '1px solid var(--ink)',
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.16em',
          color: 'var(--ink-label)',
        }}
      >
        NO BODIES IN SCENE
      </div>

      <h1 style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.01em', margin: '18px 0 6px' }}>
        Click Add Body, or load one of the four reference scenarios below.
      </h1>
      <p style={{ margin: 0, fontSize: 12, lineHeight: 1.55, color: 'var(--ink-muted)', maxWidth: 400 }}>
        Every body obeys the same law. Mass, position and velocity are the only inputs; the rest is
        integration.
      </p>

      <div style={{ marginTop: 28, borderTop: '1px solid var(--ink)' }}>
        {PRESETS.map((preset, index) => (
          <button
            key={preset.key}
            className="hit"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              width: '100%',
              padding: '11px 0',
              borderBottom: `1px solid ${index === PRESETS.length - 1 ? 'var(--ink)' : 'var(--rule)'}`,
            }}
            onClick={() => loadPreset(preset.key)}
          >
            <span style={{ width: 22, fontSize: 11, color: 'var(--ink-label)' }}>{preset.index}</span>
            <PresetThumbnail preset={preset.key} width={60} height={28} />
            <span style={{ flex: 1, fontSize: 13, fontWeight: 700, textAlign: 'left' }}>{preset.name}</span>
            <span style={{ width: 80, fontSize: 11, color: 'var(--ink-label)' }}>{preset.count} bodies</span>
            <span style={{ fontSize: 11, fontWeight: 700 }}>Load</span>
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 28, marginTop: 22, fontSize: 11, color: 'var(--ink-muted)' }}>
        {SHORTCUTS.map(([key, action]) => (
          <span key={key}>
            <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{key}</span>&nbsp;{action}
          </span>
        ))}
      </div>
    </div>
  )
}
