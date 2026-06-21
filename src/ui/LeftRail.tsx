import { signed } from '../physics/format'
import { useStore, type CameraMode } from '../state/store'

const CAMERA_MODES: Array<{ key: CameraMode | 'reset'; label: string }> = [
  { key: 'orbit', label: 'Orbit' },
  { key: 'follow', label: 'Follow selected' },
  { key: 'top', label: 'Top-down 2D' },
  { key: 'reset', label: 'Reset view' },
]

function Row({ label, value, end }: { label: string; value: string; end?: boolean }) {
  return (
    <div className={`row${end ? ' row-end' : ''}`}>
      <span className="row-label">{label}</span>
      <span>{value}</span>
    </div>
  )
}

export function LeftRail() {
  const version = useStore((state) => state.version)
  const fps = useStore((state) => state.fps)
  const running = useStore((state) => state.running)
  const tool = useStore((state) => state.tool)
  const cameraMode = useStore((state) => state.cameraMode)
  const selectedId = useStore((state) => state.selectedId)
  const setCameraMode = useStore((state) => state.setCameraMode)
  const resetView = useStore((state) => state.resetView)

  const sim = useStore.getState().sim
  void version // readouts refresh on the version bump

  const count = sim.bodies.length
  const status = count === 0 ? 'IDLE' : running ? 'RUNNING' : 'PAUSED'
  const placing = tool === 'add'

  return (
    <div className="rail">
      <div className="section-header">TELEMETRY</div>
      <Row label="Bodies" value={String(count)} />
      <Row label="Frame rate" value={`${fps.toFixed(1)} s⁻¹`} />
      {!placing && <Row label="Timestep" value={`${sim.params.dt.toFixed(3)} yr`} />}
      {!placing && <Row label="Substeps" value={String(sim.params.substeps)} />}
      <Row label="Energy drift" value={`${signed(sim.energyDriftPercent())} %`} end />

      <div className="status-row">
        <span className={status === 'RUNNING' ? 'square-on' : 'square-outline-ink'} />
        {status}
      </div>

      {placing && (
        <>
          <div className="section-header" style={{ color: 'var(--accent)' }}>
            PLACING BODY
          </div>
          <p style={{ margin: 0, padding: '9px 14px', fontSize: 11, lineHeight: 1.55, color: 'var(--ink-label)' }}>
            Click the reference plane to set position, then drag outward to set the launch velocity
            vector.
          </p>
        </>
      )}

      <div className="spacer" />

      <div className="section-header" style={{ borderTop: '1px solid var(--rule)' }}>
        CAMERA
      </div>
      {CAMERA_MODES.map((mode, index) => {
        const active = mode.key === cameraMode
        const disabled = mode.key === 'follow' && selectedId === null
        return (
          <button
            key={mode.key}
            className={`control-row hit${active ? ' on' : ''}`}
            style={{
              paddingBottom: index === CAMERA_MODES.length - 1 ? 12 : undefined,
              color: disabled ? 'var(--line-soft)' : undefined,
            }}
            disabled={disabled}
            onClick={() => (mode.key === 'reset' ? resetView() : setCameraMode(mode.key as CameraMode))}
          >
            <span className={active ? 'square-on' : 'square-off'} />
            {mode.label}
          </button>
        )
      })}
    </div>
  )
}
