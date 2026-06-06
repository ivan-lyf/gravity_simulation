import type { Ink } from '../physics/types'

// Screen-space marks, written once per frame by <Projector> and read by the
// SVG overlay. Kept outside React so the 60 Hz path never re-renders.

export interface BodyMark {
  id: number
  name: string
  x: number
  y: number
  r: number
  ink: Ink
  isStar: boolean
  visible: boolean
  /** Mass-rank, used for the `Fig. n` caption numbers. */
  figure: number
  mass: number
  speedMs: number
  periodDays: number | null
}

export interface VectorMark {
  x1: number
  y1: number
  x2: number
  y2: number
}

export const projection = {
  marks: [] as BodyMark[],
  selected: null as BodyMark | null,
  velocity: null as VectorMark | null,
  ghost: null as { x: number; y: number; r: number; shadowY: number } | null,
  drag: null as (VectorMark & { speedMs: number }) | null,
  pxPerAu: 96,
  width: 0,
  height: 0,
  frame: 0,
}

export type Projection = typeof projection
