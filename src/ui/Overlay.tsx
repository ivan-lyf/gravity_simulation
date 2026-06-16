import { useEffect, useRef, useState } from 'react'
import { group, scientific } from '../physics/format'
import { msunToKg } from '../physics/units'
import { projection, type BodyMark } from '../scene/projection'
import { useStore } from '../state/store'
import { Gizmo } from './controls/Glyphs'

// Fixed paper starfield, straight from the design's PaperScene.
const STARS: Array<[number, number, number]> = [
  [42, 58, 0.9], [118, 132, 0.7], [196, 44, 1.1], [262, 178, 0.7], [318, 92, 0.9],
  [388, 36, 0.7], [444, 150, 1.1], [506, 72, 0.7], [572, 124, 0.9], [628, 40, 0.7],
  [694, 168, 1], [752, 88, 0.7], [812, 138, 0.9], [876, 52, 0.7], [908, 196, 0.9],
  [68, 216, 0.7], [152, 292, 0.9], [232, 244, 0.7], [352, 288, 0.8], [470, 216, 0.7],
  [596, 268, 0.9], [716, 232, 0.7], [838, 284, 0.8], [24, 348, 0.7], [286, 356, 0.8],
  [778, 352, 0.7], [922, 316, 0.8],
]

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]

/** Leader line: vertical, then horizontal, away from the viewport edge. */
function leaderPath(mark: BodyMark, width: number) {
  const up = mark.y > 140
  const rightward = mark.x < width - 260
  const startY = mark.y + (up ? -mark.r - 2 : mark.r + 2)
  const turnY = mark.y + (up ? -42 : 42)
  const endX = mark.x + (rightward ? 28 : -28)
  return {
    d: `M${mark.x},${startY} L${mark.x},${turnY} L${endX},${turnY}`,
    labelX: mark.x + (rightward ? 32 : -32),
    labelY: turnY,
    rightward,
  }
}

export function Overlay() {
  const [, setFrame] = useState(0)
  const raf = useRef(0)
  const tool = useStore((state) => state.tool)
  const draft = useStore((state) => state.draft)

  // The projection is written at 60 Hz; the overlay redraws at ~30.
  useEffect(() => {
    let last = 0
    const loop = (time: number) => {
      if (time - last > 32) {
        last = time
        setFrame((value) => value + 1)
      }
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf.current)
  }, [])

  const { marks, selected, velocity, ghost, drag, width, height } = projection
  if (width === 0) return null

  // Caption the two largest bodies plus whatever is selected.
  const captioned = marks
    .filter((mark) => mark.visible && (mark.figure <= 2 || mark.id === selected?.id))
    .slice(0, 4)

  const stars = marks.filter((mark) => mark.isStar && mark.visible)

  return (
    <div className="overlay">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        <g fill="#14130f">
          {STARS.map(([x, y, r], index) => (
            <circle key={index} cx={(x / 932) * width} cy={(y / 824) * height} r={r} />
          ))}
        </g>

        {/* Star rays, drawn in screen space so they never foreshorten. */}
        <g stroke="#14130f" strokeWidth={1}>
          {stars.flatMap((mark) =>
            RAY_ANGLES.map((angle) => {
              const radians = (angle * Math.PI) / 180
              const inner = mark.r + 10
              const outer = inner + 10
              return (
                <line
                  key={`${mark.id}-${angle}`}
                  x1={mark.x + Math.cos(radians) * inner}
                  y1={mark.y + Math.sin(radians) * inner}
                  x2={mark.x + Math.cos(radians) * outer}
                  y2={mark.y + Math.sin(radians) * outer}
                />
              )
            }),
          )}
        </g>

        {selected && (
          <g>
            <circle cx={selected.x} cy={selected.y} r={selected.r + 13} fill="none" stroke="#d6301c" strokeWidth={1} />
            <g stroke="#d6301c" strokeWidth={1.4}>
              <line x1={selected.x} y1={selected.y - selected.r - 21} x2={selected.x} y2={selected.y - selected.r - 13} />
              <line x1={selected.x} y1={selected.y + selected.r + 13} x2={selected.x} y2={selected.y + selected.r + 21} />
              <line x1={selected.x - selected.r - 21} y1={selected.y} x2={selected.x - selected.r - 13} y2={selected.y} />
              <line x1={selected.x + selected.r + 13} y1={selected.y} x2={selected.x + selected.r + 21} y2={selected.y} />
            </g>
          </g>
        )}

        {velocity && (
          <g>
            <line
              x1={velocity.x1}
              y1={velocity.y1}
              x2={velocity.x2}
              y2={velocity.y2}
              stroke="#d6301c"
              strokeWidth={1.4}
            />
            <Arrowhead x1={velocity.x1} y1={velocity.y1} x2={velocity.x2} y2={velocity.y2} />
          </g>
        )}

        {/* Ghost body and drag vector while placing. */}
        {ghost && (
          <g>
            <ellipse
              cx={ghost.x}
              cy={ghost.shadowY}
              rx={26}
              ry={8}
              fill="none"
              stroke="#d6301c"
              strokeWidth={0.8}
              strokeDasharray="2 3"
            />
            <circle
              cx={ghost.x}
              cy={ghost.y}
              r={ghost.r}
              fill="none"
              stroke="#d6301c"
              strokeWidth={1.4}
              strokeDasharray="3 3"
            />
            <circle cx={ghost.x} cy={ghost.y} r={2.5} fill="#d6301c" />
          </g>
        )}

        {drag && (
          <g>
            <line
              x1={drag.x1}
              y1={drag.y1}
              x2={drag.x2}
              y2={drag.y1}
              stroke="#d6301c"
              strokeWidth={0.9}
              strokeDasharray="3 4"
            />
            <line
              x1={drag.x2}
              y1={drag.y1}
              x2={drag.x2}
              y2={drag.y2}
              stroke="#d6301c"
              strokeWidth={0.9}
              strokeDasharray="3 4"
            />
            <line x1={drag.x1} y1={drag.y1} x2={drag.x2} y2={drag.y2} stroke="#d6301c" strokeWidth={1.6} />
            <Arrowhead x1={drag.x1} y1={drag.y1} x2={drag.x2} y2={drag.y2} />
          </g>
        )}

        <g fill="none" strokeWidth={0.8}>
          {captioned.map((mark) => {
            const leader = leaderPath(mark, width)
            return (
              <path
                key={mark.id}
                d={leader.d}
                stroke={mark.id === selected?.id ? '#d6301c' : '#14130f'}
              />
            )
          })}
        </g>
      </svg>

      {captioned.map((mark) => {
        const leader = leaderPath(mark, width)
        const isSelected = mark.id === selected?.id
        return (
          <div
            key={mark.id}
            className={`caption${isSelected ? ' selected' : ''}`}
            style={{
              left: leader.rightward ? leader.labelX : undefined,
              right: leader.rightward ? undefined : width - leader.labelX,
              top: leader.labelY - 8,
              textAlign: leader.rightward ? 'left' : 'right',
              maxWidth: 200,
            }}
          >
            <b>Fig. {mark.figure}</b> — {mark.name}
            {isSelected ? ', selected' : mark.isStar ? ', star' : ', planet'}
            <br />m = {scientific(msunToKg(mark.mass))} kg
            {isSelected && (
              <>
                <br />|v| = {group(mark.speedMs)} m·s⁻¹
                {mark.periodDays !== null && <br />}
                {mark.periodDays !== null && `T ≈ ${group(mark.periodDays, 1)} d`}
              </>
            )}
          </div>
        )
      })}

      {drag && !draft && (
        <div className="hint-box" style={{ left: Math.min(drag.x2 + 32, width - 240), top: drag.y2 - 38 }}>
          <span style={{ fontWeight: 700 }}>|v| = {group(drag.speedMs)} m·s⁻¹</span>
          <br />
          <span style={{ color: 'var(--ink-label)' }}>Drag to set velocity · Shift+drag for vertical</span>
        </div>
      )}

      {tool === 'add' && !ghost && (
        <div className="hint-box" style={{ left: 24, bottom: 24, top: 'auto' }}>
          <span style={{ fontWeight: 700 }}>Click the reference plane</span>
          <br />
          <span style={{ color: 'var(--ink-label)' }}>then drag outward to aim · esc to cancel</span>
        </div>
      )}

      <Gizmo size={72} style={{ position: 'absolute', right: 14, bottom: 14 }} />
    </div>
  )
}

function Arrowhead({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const size = 13
  const spread = 0.42
  return (
    <path
      d={`M ${x2},${y2} L ${x2 - size * Math.cos(angle - spread)},${y2 - size * Math.sin(angle - spread)} L ${x2 - size * Math.cos(angle + spread)},${y2 - size * Math.sin(angle + spread)} Z`}
      fill="#d6301c"
    />
  )
}
