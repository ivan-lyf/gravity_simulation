import { describe, expect, it } from 'vitest'
import { auto, group, period, scientific, signed, superscript } from './format'

describe('scientific', () => {
  it('renders real superscripts', () => {
    expect(scientific(5.972e24)).toBe('5.97 × 10²⁴')
    expect(scientific(6.674e-11)).toBe('6.67 × 10⁻¹¹')
  })

  it('carries a rounded mantissa into the next decade', () => {
    expect(scientific(9.999e5)).toBe('1.00 × 10⁶')
  })

  it('handles zero and non-finite input', () => {
    expect(scientific(0)).toBe('0')
    expect(scientific(NaN)).toBe('—')
  })
})

describe('group', () => {
  it('separates thousands with a narrow no-break space', () => {
    expect(group(21400)).toBe('21 400')
    expect(group(29780)).toBe('29 780')
  })

  it('keeps decimals and uses a real minus sign', () => {
    expect(group(-1.42, 3)).toBe('−1.420')
  })
})

describe('auto', () => {
  it('falls back to scientific outside the readable range', () => {
    expect(auto(1234.5)).toBe('1 234.50')
    expect(auto(4.2e-7)).toBe('4.20 × 10⁻⁷')
  })
})

describe('period', () => {
  it('reads in days below two years', () => {
    expect(period(0.9988)).toEqual({ value: '364.8', unit: 'd' })
  })

  it('reads in years above that', () => {
    expect(period(11.86)).toEqual({ value: '11.86', unit: 'yr' })
  })

  it('handles unbound orbits', () => {
    expect(period(null).value).toBe('—')
  })
})

describe('misc', () => {
  it('signs energy drift', () => {
    expect(signed(0.0032)).toBe('+0.0032')
    expect(signed(-0.0032)).toBe('−0.0032')
  })

  it('maps superscript glyphs', () => {
    expect(superscript(-1)).toBe('⁻¹')
  })
})
