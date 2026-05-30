import { useCallback, useRef } from 'react'

interface Tick {
  x: number
  major: boolean
}

interface Props {
  width: number
  height: number
  /** 0–1 along the rule. */
  value: number
  onChange: (value: number) => void
  ticks?: number
  labels?: [string, string]
  ariaLabel: string
}

/** A tick-marked rule with a rectangular handle. Never a rounded track. */
export function TickSlider({ width, height, value, onChange, ticks = 5, labels, ariaLabel }: Props) {
  const ref = useRef<SVGSVGElement>(null)
  const baseline = labels ? height / 2 - 1 : height / 2
  const span = width - 2

  const tickMarks: Tick[] = Array.from({ length: ticks }, (_, index) => ({
    x: 1 + (index / (ticks - 1)) * span,
    major: index % 2 === 0,
  }))

  const pick = useCallback(
    (clientX: number) => {
      const rect = ref.current?.getBoundingClientRect()
      if (!rect) return
      const ratio = (clientX - rect.left - 1) / span
      onChange(Math.min(1, Math.max(0, ratio)))
    },
    [onChange, span],
  )

  const handleX = Math.min(width - 6, Math.max(0, 1 + value * span - 3))

  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="slider"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(value * 100)}
      tabIndex={0}
      style={{ display: 'block', cursor: 'ew-resize', touchAction: 'none' }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        pick(event.clientX)
      }}
      onPointerMove={(event) => {
        if (event.buttons === 1) pick(event.clientX)
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') onChange(Math.max(0, value - 0.02))
        if (event.key === 'ArrowRight') onChange(Math.min(1, value + 0.02))
      }}
    >
      <line x1={1} y1={baseline} x2={width - 1} y2={baseline} stroke="#14130f" strokeWidth={1} />
      <g stroke="#b6b2a6" strokeWidth={1}>
        {tickMarks.map((tick) => (
          <line
            key={tick.x}
            x1={tick.x}
            y1={baseline - (tick.major ? 5 : 4)}
            x2={tick.x}
            y2={baseline + (tick.major ? 5 : 4)}
          />
        ))}
      </g>
      <rect x={handleX} y={baseline - 9} width={6} height={18} fill="#14130f" />
      {labels && (
        <>
          <text x={1} y={height} fontSize={8.5} fill="#737069">
            {labels[0]}
          </text>
          <text x={width - 24} y={height} fontSize={8.5} fill="#737069">
            {labels[1]}
          </text>
        </>
      )}
    </svg>
  )
}
