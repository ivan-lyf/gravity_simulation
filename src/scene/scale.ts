import type { Body, Ink } from '../physics/types'

export const INK_HEX: Record<Ink, string> = {
  ink: '#14130f',
  muted: '#5c584f',
  soft: '#a5a196',
  hollow: '#f4f2ec',
  accent: '#d6301c',
}

// Schematic size from mass: true radii are invisible at au scale.
// Collisions still use the real radius.
export function displayRadius(body: Body): number {
  const base = body.type === 'star' ? 0.34 : 0.13
  // Sixth root keeps a 10⁶ mass range inside one order of magnitude on screen.
  const scaled = base * Math.pow(Math.max(body.mass, 1e-12) / (body.type === 'star' ? 1 : 3e-6), 1 / 6)
  return Math.min(Math.max(scaled, 0.05), 1.2)
}
