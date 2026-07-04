import { group, scientific } from '../physics/format'
import { auPerYrToMs, kgToMsun, msunToKg } from '../physics/units'
import { projection } from '../scene/projection'
import { useStore } from '../state/store'
import { InkSwatches, VectorReadout } from './Inspector'
import { NumericField } from './controls/NumericField'
import { TickSlider } from './controls/TickSlider'

const MASS_MIN = 20
const MASS_MAX = 31
const massRatio = (kg: number) => (Math.log10(kg) - MASS_MIN) / (MASS_MAX - MASS_MIN)
const ratioToMass = (ratio: number) => 10 ** (MASS_MIN + ratio * (MASS_MAX - MASS_MIN))

const PANEL_WIDTH = 320

/** Anchored to the ghost body by a leader line — never floating arbitrarily. */
export function AddBodyPanel() {
  const draft = useStore((state) => state.draft)
  const { setDraft, commitDraft, cancelAdd } = useStore.getState()
  const ghost = projection.ghost

  if (!draft) return null

  const anchorX = ghost?.x ?? 240
  const anchorY = ghost?.y ?? 400
  const toRight = anchorX < projection.width - (PANEL_WIDTH + 90)
  const left = toRight ? anchorX + 62 : Math.max(12, anchorX - PANEL_WIDTH - 62)
  const top = Math.min(Math.max(24, anchorY - 260), Math.max(24, projection.height - 470))
  const massKg = msunToKg(draft.mass)
  const speed = Math.hypot(draft.vel.x, draft.vel.y, draft.vel.z)

  return (
    <>
      <svg className="overlay" width={projection.width} height={projection.height}>
        <path
          d={`M${anchorX},${anchorY - 13} L${anchorX},${top + 320} L${toRight ? left : left + PANEL_WIDTH},${top + 320}`}
          fill="none"
          stroke="#d6301c"
          strokeWidth={0.8}
        />
      </svg>

      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: PANEL_WIDTH,
          background: 'var(--paper)',
          border: '1px solid var(--ink)',
        }}
      >
        <div className="panel-title inverted" style={{ padding: '7px 12px' }}>
          <span className="panel-title-name">NEW BODY</span>
          <span className="panel-title-fig">FIG. {projection.marks.length + 1}</span>
        </div>

        <VectorReadout position={draft.pos} velocity={draft.vel} padding="8px 12px" />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '7px 12px',
            borderBottom: '1px solid var(--rule)',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <span>|v|</span>
          <span>{group(auPerYrToMs(speed))} m·s⁻¹</span>
        </div>

        <NumericField
          label="Mass"
          display={scientific(massKg)}
          unit="kg"
          raw={massKg}
          onCommit={(value) => setDraft({ mass: kgToMsun(Math.max(1e18, value)) })}
          minWidth={82}
          unitWidth={20}
        />
        <div style={{ padding: '0 12px 8px', borderBottom: '1px solid var(--rule)' }}>
          <TickSlider
            width={296}
            height={20}
            value={Math.min(1, Math.max(0, massRatio(massKg)))}
            onChange={(ratio) => setDraft({ mass: kgToMsun(ratioToMass(ratio)) })}
            ticks={8}
            labels={['10²⁰', '10³¹']}
            ariaLabel="Mass"
          />
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 12px',
            borderBottom: '1px solid var(--rule)',
            fontSize: 12,
          }}
        >
          <span className="row-label">Radius</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width={22} height={22} viewBox="0 0 22 22" style={{ flex: 'none' }}>
              {/* Preview scales with the entered value. */}
              <circle
                cx={11}
                cy={11}
                r={Math.min(10, Math.max(2, 3 + Math.log10(Math.max(draft.radiusKm, 10)) * 1.6))}
                fill="var(--ink)"
              />
            </svg>
            <input
              className="field-box"
              style={{ minWidth: 64 }}
              value={draft.radiusKm}
              onChange={(event) => {
                const value = Number(event.target.value.replace(/[^\d.]/g, ''))
                if (Number.isFinite(value)) setDraft({ radiusKm: value })
              }}
            />
            <span className="field-unit" style={{ width: 20 }}>
              km
            </span>
          </span>
        </div>

        <InkSwatches value={draft.ink} onChange={(ink) => setDraft({ ink })} padding="8px 12px" />

        <div style={{ display: 'flex', borderBottom: '1px solid var(--rule)' }}>
          {(
            [
              ['planet', 'Planet'],
              ['star', 'Star · emits light'],
            ] as const
          ).map(([type, label], index) => (
            <button
              key={type}
              className={`hit${draft.type === type ? ' on' : ''}`}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                fontSize: 12,
                fontWeight: draft.type === type ? 700 : 400,
                borderRight: index === 0 ? '1px solid var(--rule)' : undefined,
              }}
              onClick={() => setDraft({ type })}
            >
              <span className={draft.type === type ? 'square-on' : 'square-off'} />
              {label}
            </button>
          ))}
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 12px',
            borderBottom: '1px solid var(--rule)',
            fontSize: 12,
          }}
        >
          <span className="row-label">Name</span>
          <input
            value={draft.name}
            onChange={(event) => setDraft({ name: event.target.value })}
            style={{
              flex: 1,
              border: 0,
              borderBottom: '1px solid var(--ink)',
              background: 'none',
              paddingBottom: 2,
              outline: 'none',
            }}
          />
        </label>

        <div style={{ display: 'flex' }}>
          <button
            className="hit"
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRight: '1px solid var(--rule)',
              textAlign: 'center',
              fontSize: 12,
            }}
            onClick={cancelAdd}
          >
            Cancel
          </button>
          <button
            className="hit inverted"
            style={{ flex: 1, padding: '10px 12px', textAlign: 'center', fontSize: 12, fontWeight: 700 }}
            onClick={commitDraft}
          >
            Add body
          </button>
        </div>
      </div>
    </>
  )
}
