import type { Vec3 } from './vec3'

/** The five value swatches in the design. Not a free colour picker. */
export type Ink = 'ink' | 'muted' | 'soft' | 'hollow' | 'accent'

export type BodyType = 'planet' | 'star'

export type Integrator = 'euler' | 'leapfrog'

export interface Body {
  id: number
  name: string
  type: BodyType
  mass: number // M☉
  radius: number // au
  ink: Ink
  pos: Vec3 // au
  vel: Vec3 // au/yr
  pinned: boolean
  /** Flat xyz ring buffer of past positions, oldest first. */
  trail: number[]
}

export interface SimParams {
  G: number // au³·M☉⁻¹·yr⁻²
  dt: number // yr per fixed step
  substeps: number
  softening: number // au
  integrator: Integrator
  maxTrailLength: number // points per body
  trailsVisible: boolean
}

/** Emitted by a step so the status bar can report what happened. */
export type SimEvent =
  | { kind: 'merge'; name: string; absorbed: string }
  | { kind: 'clamp'; name: string }
