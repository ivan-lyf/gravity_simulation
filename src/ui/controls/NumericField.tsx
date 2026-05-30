import { useEffect, useState } from 'react'

interface Props {
  label: string
  /** Formatted for display, e.g. `5.97 × 10²⁴`. */
  display: string
  unit: string
  /** Raw value shown once the field has focus. */
  raw?: number
  onCommit?: (value: number) => void
  minWidth?: number
  unitWidth?: number
  className?: string
}

/** Boxed and unit-labelled; typeset at rest, plain number while editing. */
export function NumericField({
  label,
  display,
  unit,
  raw,
  onCommit,
  minWidth = 74,
  unitWidth = 56,
  className = '',
}: Props) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')

  useEffect(() => {
    if (!editing) setText('')
  }, [editing])

  const readOnly = !onCommit || raw === undefined

  const commit = () => {
    const parsed = Number(text.replace(/[\s ]/g, ''))
    if (Number.isFinite(parsed) && onCommit) onCommit(parsed)
    setEditing(false)
  }

  return (
    <label className={`field-row ${className}`}>
      <span className="row-label">{label}</span>
      <span className="field-group">
        <input
          className="field-box"
          style={{ minWidth }}
          value={editing ? text : display}
          readOnly={readOnly}
          onFocus={() => {
            if (readOnly) return
            setEditing(true)
            setText(String(raw))
          }}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') {
              setEditing(false)
              event.currentTarget.blur()
            }
          }}
        />
        <span className="field-unit" style={{ width: unitWidth }}>
          {unit}
        </span>
      </span>
    </label>
  )
}
