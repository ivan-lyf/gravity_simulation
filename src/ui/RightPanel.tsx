import { PRESETS } from '../physics/presets'
import { useStore } from '../state/store'
import { Inspector } from './Inspector'
import { PresetThumbnail } from './controls/Glyphs'
import { NumericField } from './controls/NumericField'
import { TickSlider } from './controls/TickSlider'

const TRAIL_MIN = 50
const TRAIL_MAX = 2000

function PhysicsPanel({ compact }: { compact: boolean }) {
  const version = useStore((state) => state.version)
  const setParam = useStore((state) => state.setParam)
  const loadPreset = useStore((state) => state.loadPreset)
  const sim = useStore.getState().sim
  void version

  const { G, softening, substeps, dt, integrator, maxTrailLength } = sim.params

  return (
    <>
      <div className="section-header">PHYSICS</div>
      <NumericField
        label="G"
        display={G.toFixed(3)}
        unit="au³/M☉yr²"
        raw={G}
        unitWidth={62}
        onCommit={(value) => setParam('G', value)}
      />
      <NumericField
        label="Softening ε"
        display={softening.toFixed(3)}
        unit="au"
        raw={softening}
        onCommit={(value) => setParam('softening', Math.max(1e-4, value))}
        className={compact ? 'row-end' : ''}
      />
      {!compact && (
        <>
          <NumericField
            label="Substeps"
            display={String(substeps)}
            unit="per frame"
            raw={substeps}
            onCommit={(value) => setParam('substeps', Math.round(Math.min(32, Math.max(1, value))))}
          />
          <NumericField
            label="Timestep Δt"
            display={dt.toFixed(3)}
            unit="yr"
            raw={dt}
            onCommit={(value) => setParam('dt', Math.max(1e-4, value))}
            className="row-end"
          />

          <div className="section-header">INTEGRATOR</div>
          {(
            [
              ['euler', 'Euler (1st order)'],
              ['leapfrog', 'Leapfrog (2nd order)'],
            ] as const
          ).map(([key, label], index) => (
            <button
              key={key}
              className={`control-row hit${integrator === key ? ' on' : ''}`}
              style={
                index === 1
                  ? { paddingBottom: 12, borderBottom: '1px solid var(--rule)' }
                  : undefined
              }
              onClick={() => setParam('integrator', key)}
            >
              <span className={integrator === key ? 'square-on' : 'square-off'} />
              {label}
            </button>
          ))}

          <div className="row" style={{ padding: '9px 14px 6px' }}>
            <span className="row-label">Max trail length</span>
            <span>{maxTrailLength} pts</span>
          </div>
          <div style={{ padding: '0 14px 12px', borderBottom: '1px solid var(--rule)' }}>
            <TickSlider
              width={271}
              height={18}
              value={(maxTrailLength - TRAIL_MIN) / (TRAIL_MAX - TRAIL_MIN)}
              onChange={(ratio) =>
                setParam('maxTrailLength', Math.round(TRAIL_MIN + ratio * (TRAIL_MAX - TRAIL_MIN)))
              }
              ariaLabel="Max trail length"
            />
          </div>

          <div className="section-header">PRESETS</div>
          {PRESETS.map((preset, index) => (
            <button
              key={preset.key}
              className="hit"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                width: '100%',
                padding: '8px 14px',
                borderBottom: `1px solid ${index === PRESETS.length - 1 ? 'var(--rule)' : 'var(--rule-faint)'}`,
              }}
              onClick={() => loadPreset(preset.key)}
            >
              <PresetThumbnail preset={preset.key} />
              <span style={{ flex: 1, fontSize: 12, textAlign: 'left' }}>{preset.name}</span>
              <span style={{ fontSize: 11, color: 'var(--ink-label)' }}>{preset.count}</span>
            </button>
          ))}
        </>
      )}
    </>
  )
}

export function RightPanel() {
  const selectedId = useStore((state) => state.selectedId)
  const tool = useStore((state) => state.tool)

  return (
    <div className="panel">
      {selectedId !== null && tool !== 'add' ? (
        <Inspector />
      ) : (
        <PhysicsPanel compact={tool === 'add'} />
      )}
    </div>
  )
}
