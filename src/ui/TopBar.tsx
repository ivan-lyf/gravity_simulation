import { useStore } from '../state/store'
import { PauseGlyph, PlayGlyph, StepGlyph } from './controls/Glyphs'
import { TickSlider } from './controls/TickSlider'

const cell: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  borderRight: '1px solid var(--rule)',
}

/** Time scale runs 0.1×–10× on a log mapping, so 1× sits mid-rule. */
const toScale = (ratio: number) => 10 ** (ratio * 2 - 1)
const fromScale = (scale: number) => (Math.log10(scale) + 1) / 2

export function TopBar() {
  const running = useStore((state) => state.running)
  const tool = useStore((state) => state.tool)
  const timeScale = useStore((state) => state.timeScale)
  const trailsVisible = useStore((state) => state.sim.params.trailsVisible)
  const selectedId = useStore((state) => state.selectedId)

  const {
    armAddTool,
    cancelAdd,
    toggleRunning,
    stepOnce,
    resetScene,
    deleteSelected,
    setTimeScale,
    setParam,
    clearTrails,
    saveScene,
    loadScene,
    shareScene,
  } = useStore.getState()

  const adding = tool === 'add'

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        height: 46,
        flex: 'none',
        borderBottom: '1px solid var(--rule)',
      }}
    >
      <div style={{ ...cell, padding: '0 16px', fontSize: 11, fontWeight: 700, letterSpacing: '0.15em' }}>
        GRAVITYSANDBOX&nbsp;3D
      </div>

      <button
        className={`hit ${adding ? 'accent-cell' : 'inverted'}`}
        style={{ ...cell, padding: '0 16px', fontSize: 12, fontWeight: 700, letterSpacing: '0.06em' }}
        onClick={() => (adding ? cancelAdd() : armAddTool())}
      >
        ADD BODY
      </button>

      <div style={{ ...cell, gap: 14, padding: '0 14px' }}>
        <button className="hit" style={{ display: 'flex', padding: '0 2px' }} onClick={toggleRunning} aria-label={running ? 'Pause' : 'Play'}>
          {running ? <PauseGlyph /> : <PlayGlyph />}
        </button>
        <button className="hit" style={{ display: 'flex', padding: '0 2px' }} onClick={stepOnce} aria-label="Step">
          <StepGlyph />
        </button>
        <button className="hit" style={{ fontSize: 12, padding: '4px 2px' }} onClick={resetScene}>
          Reset
        </button>
        <button
          className="hit"
          style={{ fontSize: 12, padding: '4px 2px', color: selectedId === null ? 'var(--line-soft)' : undefined }}
          onClick={deleteSelected}
          disabled={selectedId === null}
        >
          Delete
        </button>
      </div>

      <div style={{ ...cell, gap: 10, padding: '0 14px' }}>
        <span style={{ fontSize: 10, letterSpacing: '0.12em', color: 'var(--ink-label)' }}>TIME</span>
        <TickSlider
          width={132}
          height={22}
          value={fromScale(timeScale)}
          onChange={(ratio) => setTimeScale(Number(toScale(ratio).toFixed(2)))}
          ariaLabel="Time scale"
        />
        <span style={{ fontSize: 12, minWidth: 42 }}>{timeScale.toFixed(2)}×</span>
      </div>

      <div style={{ ...cell, gap: 14, padding: '0 14px' }}>
        <button
          className="hit"
          style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, padding: '4px 2px' }}
          onClick={() => setParam('trailsVisible', !trailsVisible)}
        >
          <span className={trailsVisible ? 'checkbox-on' : 'checkbox-off'} />
          Trails
        </button>
        <button className="hit" style={{ fontSize: 12, color: 'var(--ink-label)', padding: '4px 2px' }} onClick={clearTrails}>
          Clear
        </button>
      </div>

      <div className="spacer" />

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 16px', borderLeft: '1px solid var(--rule)', fontSize: 12 }}>
        <button className="hit" style={{ padding: '4px 2px' }} onClick={saveScene}>
          Save
        </button>
        <button className="hit" style={{ padding: '4px 2px' }} onClick={loadScene}>
          Load
        </button>
        <button className="hit" style={{ padding: '4px 2px', fontWeight: 700 }} onClick={shareScene}>
          Share
        </button>
      </div>
    </div>
  )
}
