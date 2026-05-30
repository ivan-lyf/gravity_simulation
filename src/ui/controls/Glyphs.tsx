import type { PresetKey } from '../../physics/presets'

// Every glyph is raw geometry — no icon font, no emoji.

export const PauseGlyph = ({ height = 11 }: { height?: number }) => (
  <span style={{ display: 'flex', gap: 3 }}>
    <span style={{ width: 3, height, background: 'currentColor' }} />
    <span style={{ width: 3, height, background: 'currentColor' }} />
  </span>
)

export const PlayGlyph = () => (
  <span
    style={{
      width: 0,
      height: 0,
      borderLeft: '10px solid currentColor',
      borderTop: '6px solid transparent',
      borderBottom: '6px solid transparent',
    }}
  />
)

export const StepGlyph = () => (
  <span style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
    <span
      style={{
        width: 0,
        height: 0,
        borderLeft: '8px solid currentColor',
        borderTop: '5px solid transparent',
        borderBottom: '5px solid transparent',
      }}
    />
    <span style={{ width: 2, height: 10, background: 'currentColor' }} />
  </span>
)

/** Orientation gizmo: three lines, lowercase labels, no colour coding. */
export function Gizmo({ size = 72, style }: { size?: number; style?: React.CSSProperties }) {
  const k = size / 72
  const font = size >= 72 ? 9 : 8
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={style}>
      <g stroke="#14130f" strokeWidth={1} fontSize={font} fontFamily="'Helvetica Neue',Helvetica,Arial,sans-serif">
        <line x1={34 * k} y1={38 * k} x2={60 * k} y2={48 * k} />
        <text x={63 * k} y={51 * k} stroke="none" fill="#14130f">
          x
        </text>
        <line x1={34 * k} y1={38 * k} x2={34 * k} y2={12 * k} />
        <text x={31 * k} y={9 * k} stroke="none" fill="#14130f">
          y
        </text>
        <line x1={34 * k} y1={38 * k} x2={10 * k} y2={50 * k} />
        <text x={3 * k} y={54 * k} stroke="none" fill="#14130f">
          z
        </text>
      </g>
    </svg>
  )
}

const THUMBNAILS: Record<PresetKey, (w: number, h: number) => React.ReactNode> = {
  binary: (w, h) => (
    <>
      <ellipse cx={w / 2} cy={h / 2} rx={w * 0.386} ry={h * 0.273} fill="none" stroke="#a5a196" strokeWidth={0.8} />
      <circle cx={w * 0.114} cy={h / 2} r={h * 0.182} fill="#14130f" />
      <circle cx={w * 0.886} cy={h / 2} r={h * 0.136} fill="#14130f" />
    </>
  ),
  solar: (w, h) => (
    <>
      <ellipse cx={w / 2} cy={h / 2} rx={w * 0.205} ry={h * 0.182} fill="none" stroke="#a5a196" strokeWidth={0.8} />
      <ellipse cx={w / 2} cy={h / 2} rx={w * 0.386} ry={h * 0.318} fill="none" stroke="#a5a196" strokeWidth={0.8} />
      <circle cx={w / 2} cy={h / 2} r={h * 0.182} fill="#14130f" />
      <circle cx={w * 0.705} cy={h / 2} r={h * 0.091} fill="#14130f" />
      <circle cx={w * 0.114} cy={h / 2} r={h * 0.091} fill="#14130f" />
    </>
  ),
  figure8: (w, h) => {
    const s = (x: number, y: number) => `${(x / 44) * w},${(y / 22) * h}`
    return (
      <>
        <path
          d={`M${s(22, 11)} C${s(16, 2)} ${s(5, 4)} ${s(6, 11)} C${s(7, 18)} ${s(17, 19)} ${s(22, 11)} C${s(27, 3)} ${s(38, 4)} ${s(39, 11)} C${s(40, 18)} ${s(29, 20)} ${s(22, 11)} Z`}
          fill="none"
          stroke="#a5a196"
          strokeWidth={0.8}
        />
        <circle cx={(6 / 44) * w} cy={(10 / 22) * h} r={h * 0.109} fill="#14130f" />
        <circle cx={(39 / 44) * w} cy={(12 / 22) * h} r={h * 0.109} fill="#14130f" />
        <circle cx={(22 / 44) * w} cy={(11 / 22) * h} r={h * 0.109} fill="#14130f" />
      </>
    )
  },
  galaxy: (w, h) => (
    <>
      <circle cx={w * 0.318} cy={h / 2} r={h * 0.364} fill="none" stroke="#a5a196" strokeWidth={0.8} />
      <circle cx={w * 0.705} cy={h / 2} r={h * 0.273} fill="none" stroke="#a5a196" strokeWidth={0.8} />
      <circle cx={w * 0.318} cy={h / 2} r={h * 0.118} fill="#14130f" />
      <circle cx={w * 0.705} cy={h / 2} r={h * 0.1} fill="#14130f" />
    </>
  ),
}

export function PresetThumbnail({
  preset,
  width = 44,
  height = 22,
}: {
  preset: PresetKey
  width?: number
  height?: number
}) {
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ flex: 'none' }}>
      {THUMBNAILS[preset](width, height)}
    </svg>
  )
}
