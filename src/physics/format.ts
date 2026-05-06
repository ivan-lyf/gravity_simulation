// Textbook-style number formatting: real superscripts, thin-space grouping,
// tabular digits. Used by every readout in the chrome.

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
}

/** Narrow no-break space, so grouped digits never wrap. */
const GROUP_SEP = ' '

export const superscript = (value: number | string): string =>
  String(value)
    .split('')
    .map((char) => SUPERSCRIPTS[char] ?? char)
    .join('')

/** `21400` → `21 400` */
export function group(value: number, decimals = 0): string {
  const fixed = Math.abs(value).toFixed(decimals)
  const [whole, fraction] = fixed.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP_SEP)
  const sign = value < 0 ? '−' : ''
  return fraction ? `${sign}${grouped}.${fraction}` : `${sign}${grouped}`
}

/** `5.97e24` → `5.97 × 10²⁴` */
export function scientific(value: number, significant = 3): string {
  if (value === 0) return '0'
  if (!Number.isFinite(value)) return '—'

  const exponent = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exponent
  const rounded = Number(mantissa.toFixed(significant - 1))
  // Rounding 9.99 up can carry into the next decade.
  const [m, e] = Math.abs(rounded) >= 10 ? [rounded / 10, exponent + 1] : [rounded, exponent]
  return `${m.toFixed(significant - 1)} × 10${superscript(e)}`
}

/** Switches to scientific notation outside a readable range. */
export function auto(value: number, decimals = 2): string {
  const magnitude = Math.abs(value)
  if (magnitude !== 0 && (magnitude >= 1e6 || magnitude < 1e-3)) return scientific(value)
  return group(value, decimals)
}

export const signed = (value: number, decimals = 4): string =>
  `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(decimals)}`

/** Periods read in days below two years, then years. */
export function period(years: number | null): { value: string; unit: string } {
  if (years === null || !Number.isFinite(years)) return { value: '—', unit: '' }
  const days = years * 365.25
  if (days < 730) return { value: group(days, 1), unit: 'd' }
  return { value: group(years, 2), unit: 'yr' }
}
