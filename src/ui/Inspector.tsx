import { group, period, scientific } from '../physics/format'
import { orbitalElements } from '../physics/orbital'
import type { Ink } from '../physics/types'
import { auPerYrToMs, auToKm, kgToMsun, kmToAu, msunToKg } from '../physics/units'
import { selectedBody, useStore } from '../state/store'
import { INK_HEX } from '../scene/scale'
import { NumericField } from './controls/NumericField'
import { TickSlider } from './controls/TickSlider'

const INKS: Ink[] = ['ink', 'muted', 'soft', 'hollow', 'accent']

// Mass slider spans 10²⁰–10³¹ kg on a log rule, as in the design.
const MASS_MIN = 20
const MASS_MAX = 31
const massRatio = (kg: number) => (Math.log10(kg) - MASS_MIN) / (MASS_MAX - MASS_MIN)
const ratioToMass = (ratio: number) => 10 ** (MASS_MIN + ratio * (MASS_MAX - MASS_MIN))

export function InkSwatches({
  value,
  onChange,
  padding = '8px 14px',
}: {
  value: Ink
  onChange: (ink: Ink) => void
  padding?: string
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding,
        borderBottom: '1px solid var(--rule)',
        fontSize: 12,
      }}
    >
      <span className="row-label">Ink</span>
      <span style={{ display: 'flex', gap: 6 }}>
        {INKS.map((ink) => (
          <button
            key={ink}
            className={`swatch${value === ink ? ' selected' : ''}`}
            style={{
              background: INK_HEX[ink],
              border: ink === 'hollow' ? '1px solid var(--ink)' : undefined,
            }}
            aria-label={ink}
            onClick={() => onChange(ink)}
          />
        ))}
      </span>
    </div>
  )
}

export function VectorReadout({
  position,
  velocity,
  padding = '8px 14px',
}: {
  position: { x: number; y: number; z: number }
  velocity: { x: number; y: number; z: number }
  padding?: string
}) {
  const au = (value: number) => (value < 0 ? '−' : ' ') + Math.abs(value).toFixed(3)
  const ms = (value: number) => (value < 0 ? '−' : ' ') + group(Math.abs(auPerYrToMs(value)))

  return (
    <div className="readout">
      <div className="readout-col" style={{ padding }}>
        <div className="readout-head">POSITION / au</div>
        <div className="readout-values">
          {`x ${au(position.x)}\ny ${au(position.y)}\nz ${au(position.z)}`}
        </div>
      </div>
      <div className="readout-col" style={{ padding }}>
        <div className="readout-head">VELOCITY / m·s⁻¹</div>
        <div className="readout-values">
          {`vx ${ms(velocity.x)}\nvy ${ms(velocity.y)}\nvz ${ms(velocity.z)}`}
        </div>
      </div>
    </div>
  )
}

export function Inspector() {
  const version = useStore((state) => state.version)
  const cameraMode = useStore((state) => state.cameraMode)
  const body = useStore(selectedBody)
  const { sim, updateSelected, deleteSelected, setCameraMode } = useStore.getState()
  void version

  if (!body) return null

  const primary = sim.dominantBody()
  const elements = primary && primary.id !== body.id ? orbitalElements(body, primary, sim.params.G) : null
  const speed = Math.hypot(body.vel.x, body.vel.y, body.vel.z)
  const massKg = msunToKg(body.mass)
  const orbitPeriod = period(elements?.period ?? null)
  const index = sim.bodies.findIndex((candidate) => candidate.id === body.id) + 1
  const following = cameraMode === 'follow'

  return (
    <>
      <div className="panel-title inverted">
        <span className="panel-title-name">BODY INSPECTOR</span>
        <span className="panel-title-fig">FIG. {index}</span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 9,
          padding: '10px 14px',
          borderBottom: '1px solid var(--rule)',
        }}
      >
        <span style={{ width: 11, height: 11, borderRadius: '50%', background: 'var(--accent)' }} />
        <span style={{ fontSize: 14, fontWeight: 700 }}>{body.name}</span>
        <span
          style={{
            marginLeft: 'auto',
            fontSize: 10,
            letterSpacing: '0.12em',
            color: 'var(--ink-label)',
          }}
        >
          {body.type.toUpperCase()} · #{String(index).padStart(2, '0')}
        </span>
      </div>

      <NumericField
        label="Mass"
        display={scientific(massKg)}
        unit="kg"
        raw={massKg}
        onCommit={(value) => updateSelected({ mass: kgToMsun(Math.max(1e18, value)) })}
        minWidth={82}
        unitWidth={20}
        className=""
      />
      <div style={{ padding: '0 14px 9px', borderBottom: '1px solid var(--rule)' }}>
        <TickSlider
          width={271}
          height={18}
          value={Math.min(1, Math.max(0, massRatio(massKg)))}
          onChange={(ratio) => updateSelected({ mass: kgToMsun(ratioToMass(ratio)) })}
          ariaLabel="Mass"
        />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 14px',
          borderBottom: '1px solid var(--rule)',
          fontSize: 12,
        }}
      >
        <span className="row-label">Radius</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <svg width={20} height={20} viewBox="0 0 20 20" style={{ flex: 'none' }}>
            <circle cx={10} cy={10} r={6} fill="var(--accent)" />
          </svg>
          <input
            className="field-box"
            style={{ minWidth: 64 }}
            defaultValue={Math.round(auToKm(body.radius))}
            key={`${body.id}-radius`}
            onBlur={(event) => {
              const value = Number(event.target.value.replace(/[\s ]/g, ''))
              if (Number.isFinite(value) && value > 0) updateSelected({ radius: kmToAu(value) })
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
          <span className="field-unit" style={{ width: 20 }}>
            km
          </span>
        </span>
      </div>

      <InkSwatches value={body.ink} onChange={(ink) => updateSelected({ ink })} />
      <VectorReadout position={body.pos} velocity={body.vel} />

      <div className="row" style={{ borderBottom: '1px solid var(--rule)' }}>
        <span className="row-label">Speed |v|</span>
        <span>{group(auPerYrToMs(speed))} m·s⁻¹</span>
      </div>
      <div className="row" style={{ borderBottom: '1px solid var(--rule)' }}>
        <span className="row-label">Orbital period T</span>
        <span style={{ fontWeight: 700 }}>
          {orbitPeriod.value} {orbitPeriod.unit}
        </span>
      </div>
      <div className="row" style={{ borderBottom: '1px solid var(--rule)' }}>
        <span className="row-label">Semi-major axis a</span>
        <span>{elements?.bound ? `${elements.a.toFixed(3)} au` : '—'}</span>
      </div>
      <div className="row row-end">
        <span className="row-label">Eccentricity e</span>
        <span>{elements ? elements.e.toFixed(3) : '—'}</span>
      </div>

      <div style={{ display: 'flex', borderBottom: '1px solid var(--rule)' }}>
        <button
          className={`hit${following ? ' inverted' : ''}`}
          style={{
            flex: 1,
            padding: '10px 14px',
            borderRight: '1px solid var(--rule)',
            textAlign: 'center',
            fontSize: 12,
            fontWeight: following ? 700 : 400,
          }}
          onClick={() => setCameraMode(following ? 'orbit' : 'follow')}
        >
          Follow
        </button>
        <button
          className={`hit${body.pinned ? ' inverted' : ''}`}
          style={{ flex: 1, padding: '10px 14px', textAlign: 'center', fontSize: 12 }}
          onClick={() => updateSelected({ pinned: !body.pinned })}
        >
          Pin in place
        </button>
      </div>
      <button
        className="hit"
        style={{
          width: '100%',
          padding: '10px 14px',
          textAlign: 'center',
          fontSize: 12,
          fontWeight: 700,
          color: 'var(--accent)',
          borderBottom: '1px solid var(--rule)',
        }}
        onClick={deleteSelected}
      >
        Delete body
      </button>
    </>
  )
}
