import type { Body } from './types'
import { cross, dot, length, sub, type Vec3 } from './vec3'

export interface OrbitalElements {
  /** Semi-major axis, au. Negative for hyperbolic paths. */
  a: number
  e: number
  /** Period in years; null when the orbit is not closed. */
  period: number | null
  bound: boolean
}

/** Two-body elements, from the angular momentum and eccentricity vectors. */
export function orbitalElements(body: Body, primary: Body, G: number): OrbitalElements | null {
  if (body.id === primary.id || primary.mass <= 0) return null

  const mu = G * (primary.mass + body.mass)
  const r = sub(body.pos, primary.pos)
  const v = sub(body.vel, primary.vel)
  const rLen = length(r)
  if (rLen === 0 || mu === 0) return null

  const vSq = dot(v, v)
  const energy = vSq / 2 - mu / rLen
  const a = -mu / (2 * energy)

  const h = cross(r, v)
  const hSq = dot(h, h)
  const eSq = Math.max(0, 1 + (2 * energy * hSq) / (mu * mu))
  const e = Math.sqrt(eSq)

  const bound = energy < 0 && a > 0
  return {
    a,
    e,
    bound,
    period: bound ? 2 * Math.PI * Math.sqrt((a * a * a) / mu) : null,
  }
}

/** Samples the Keplerian path for the dashed preview shown while aiming. */
export function predictOrbit(
  pos: Vec3,
  vel: Vec3,
  primary: Body,
  G: number,
  mass = 0,
  samples = 128,
): Vec3[] {
  const mu = G * (primary.mass + mass)
  const r = sub(pos, primary.pos)
  const v = sub(vel, primary.vel)
  const rLen = length(r)
  if (rLen === 0 || mu === 0) return []

  const vSq = dot(v, v)
  const energy = vSq / 2 - mu / rLen
  if (energy >= 0) return [] // escapes; nothing closed to draw
  const a = -mu / (2 * energy)

  // Orbital basis: periapsis direction and the in-plane perpendicular.
  const h = cross(r, v)
  const hLen = length(h)
  if (hLen === 0) return []

  const eVec = {
    x: (v.y * h.z - v.z * h.y) / mu - r.x / rLen,
    y: (v.z * h.x - v.x * h.z) / mu - r.y / rLen,
    z: (v.x * h.y - v.y * h.x) / mu - r.z / rLen,
  }
  const e = length(eVec)
  const b = a * Math.sqrt(Math.max(0, 1 - e * e))

  const px = e > 1e-9 ? { x: eVec.x / e, y: eVec.y / e, z: eVec.z / e } : { x: r.x / rLen, y: r.y / rLen, z: r.z / rLen }
  const hHat = { x: h.x / hLen, y: h.y / hLen, z: h.z / hLen }
  const py = cross(hHat, px)

  const points: Vec3[] = []
  for (let i = 0; i <= samples; i++) {
    const theta = (i / samples) * Math.PI * 2
    const cosE = Math.cos(theta) - e
    const sinE = Math.sin(theta)
    points.push({
      x: primary.pos.x + a * cosE * px.x + b * sinE * py.x,
      y: primary.pos.y + a * cosE * px.y + b * sinE * py.y,
      z: primary.pos.z + a * cosE * px.z + b * sinE * py.z,
    })
  }
  return points
}

/** Circular orbit speed at radius `r` around `mass`. */
export const circularSpeed = (G: number, mass: number, r: number) => Math.sqrt((G * mass) / r)
