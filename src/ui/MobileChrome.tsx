import { useStore } from '../state/store'
import { NumericField } from './controls/NumericField'
import { PauseGlyph, PlayGlyph } from './controls/Glyphs'
import { TickSlider } from './controls/TickSlider'

const toScale = (ratio: number) => 10 ** (ratio * 2 - 1)
const fromScale = (scale: number) => (Math.log10(scale) + 1) / 2

export function MobileAppBar() {
  const version = useStore((state) => state.version)
  const fps = useStore((state) => state.fps)
  const timeScale = useStore((state) => state.timeScale)
  const count = useStore.getState().sim.bodies.length
  void version

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        height: 40,
        flex: 'none',
        borderTop: '1px solid var(--ink)',
        borderBottom: '1px solid var(--ink)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          borderRight: '1px solid var(--rule)',
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.13em',
        }}
      >
        GS·3D
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 12px',
          fontSize: 11,
          color: 'var(--ink-label)',
        }}
      >
        <span style={{ width: 8, height: 8, background: 'var(--ink)' }} />
        {count} bodies · {fps.toFixed(1)} s⁻¹ · {timeScale.toFixed(2)}×
      </div>
    </div>
  )
}

export function MobileSheet() {
  const version = useStore((state) => state.version)
  const timeScale = useStore((state) => state.timeScale)
  const setParam = useStore((state) => state.setParam)
  const setTimeScale = useStore((state) => state.setTimeScale)
  const sim = useStore.getState().sim
  void version

  return (
    <div style={{ flex: 'none', borderTop: '1px solid var(--ink)' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '7px 14px',
          borderBottom: '1px solid var(--rule)',
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', color: 'var(--ink-label)' }}>
          PHYSICS
        </span>
        <span style={{ fontSize: 10.5, color: 'var(--ink-label)' }}>
          {sim.params.integrator === 'leapfrog' ? 'Leapfrog' : 'Euler'} · {sim.params.substeps} substeps
        </span>
      </div>

      <NumericField
        label="G"
        display={sim.params.G.toFixed(3)}
        unit="au³/M☉·yr²"
        raw={sim.params.G}
        onCommit={(value) => setParam('G', value)}
        unitWidth={54}
      />
      <NumericField
        label="Softening ε"
        display={sim.params.softening.toFixed(3)}
        unit="au"
        raw={sim.params.softening}
        onCommit={(value) => setParam('softening', Math.max(1e-4, value))}
        unitWidth={54}
        className="row-end"
      />

      <div className="row" style={{ padding: '8px 14px 4px' }}>
        <span className="row-label">Time scale</span>
        <span>{timeScale.toFixed(2)}×</span>
      </div>
      <div style={{ padding: '0 14px 10px', borderBottom: '1px solid var(--ink)' }}>
        <TickSlider
          width={Math.min(362, window.innerWidth - 28)}
          height={18}
          value={fromScale(timeScale)}
          onChange={(ratio) => setTimeScale(Number(toScale(ratio).toFixed(2)))}
          ariaLabel="Time scale"
        />
      </div>
    </div>
  )
}

export function MobileActionBar({ onPresets }: { onPresets: () => void }) {
  const running = useStore((state) => state.running)
  const tool = useStore((state) => state.tool)
  const { armAddTool, cancelAdd, toggleRunning, resetView } = useStore.getState()

  const cell: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderLeft: '1px solid var(--rule)',
    fontSize: 11,
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        height: 56,
        flex: 'none',
        borderTop: '1px solid var(--ink)',
      }}
    >
      <button
        className={`hit ${tool === 'add' ? 'accent-cell' : 'inverted'}`}
        style={{
          flex: 1.4,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: '0.06em',
        }}
        onClick={() => (tool === 'add' ? cancelAdd() : armAddTool())}
      >
        ADD BODY
      </button>
      <button className="hit" style={{ ...cell, flex: 1 }} onClick={toggleRunning} aria-label={running ? 'Pause' : 'Play'}>
        {running ? <PauseGlyph height={12} /> : <PlayGlyph />}
      </button>
      <button className="hit" style={{ ...cell, flex: 1 }} onClick={onPresets}>
        Presets
      </button>
      <button className="hit" style={{ ...cell, flex: 1 }} onClick={resetView}>
        Reset view
      </button>
    </div>
  )
}
